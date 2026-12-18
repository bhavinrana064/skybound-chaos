import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  ACHIEVEMENTS,
  CHARACTER_BY_ID,
  INITIAL_UNLOCKED_LEVELS,
  OUTFIT_BY_ID,
  STARTER_CHARACTER_IDS,
  STARTER_OUTFIT_IDS,
  getNextLevelEntry,
} from '../shared/catalog.ts';
import {
  applyItemToLoadout,
  formatCoins,
  normalizeLoadout,
  primaryLegacyOutfitId,
  slotToLoadoutKey,
} from '../shared/cosmetics.ts';
import {
  DEFAULT_SETTINGS,
  SAVE_SCHEMA_VERSION,
  type CampaignSaveData,
  type CampaignSummary,
  type CharacterType,
  type CoinTransaction,
  type CosmeticLoadoutPatch,
  type CosmeticSlot,
  type LevelRecord,
  type PlayerSettings,
  type UserProfile,
} from '../shared/types.ts';
import {
  isPlayableLevelId,
  isValidClothingColor,
  isValidHairColor,
  mergeSettings,
  migrateCampaignSave,
  parseSettingsJson,
} from '../shared/validation.ts';
import {
  generateId,
  generateInviteCode,
  generateSessionToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from './security.ts';

interface Migration {
  version: number;
  name: string;
  sql: string;
}

const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'initial_schema',
    sql: `
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        username TEXT UNIQUE,
        password_hash TEXT,
        is_guest INTEGER NOT NULL DEFAULT 1,
        display_name TEXT NOT NULL,
        character_type TEXT NOT NULL DEFAULT 'bean',
        color TEXT NOT NULL DEFAULT '#e85d4a',
        coins INTEGER NOT NULL DEFAULT 0 CHECK (coins >= 0),
        equipped_outfit TEXT NOT NULL DEFAULT 'starter_badge',
        unlocked_levels_json TEXT NOT NULL,
        settings_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sessions (
        token_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

      CREATE TABLE IF NOT EXISTS owned_outfits (
        user_id TEXT NOT NULL,
        outfit_id TEXT NOT NULL,
        acquired_at TEXT NOT NULL,
        PRIMARY KEY (user_id, outfit_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS coin_transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT NOT NULL,
        reward_key TEXT,
        amount INTEGER NOT NULL,
        reason TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
      CREATE UNIQUE INDEX IF NOT EXISTS idx_coin_tx_idempotent
        ON coin_transactions(user_id, reward_key)
        WHERE reward_key IS NOT NULL;
      CREATE INDEX IF NOT EXISTS idx_coin_tx_user ON coin_transactions(user_id, id DESC);

      CREATE TABLE IF NOT EXISTS achievements (
        user_id TEXT NOT NULL,
        achievement_id TEXT NOT NULL,
        unlocked_at TEXT NOT NULL,
        PRIMARY KEY (user_id, achievement_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS level_records (
        user_id TEXT NOT NULL,
        level_id TEXT NOT NULL,
        best_time_seconds REAL NOT NULL,
        best_falls INTEGER NOT NULL,
        optional_cache_found INTEGER NOT NULL DEFAULT 0,
        completions INTEGER NOT NULL DEFAULT 1,
        completed_at TEXT NOT NULL,
        PRIMARY KEY (user_id, level_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS campaigns (
        code TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        owner_id TEXT NOT NULL,
        is_solo INTEGER NOT NULL DEFAULT 0,
        save_version INTEGER NOT NULL,
        save_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS campaign_members (
        campaign_code TEXT NOT NULL,
        user_id TEXT NOT NULL,
        joined_at TEXT NOT NULL,
        PRIMARY KEY (campaign_code, user_id),
        FOREIGN KEY (campaign_code) REFERENCES campaigns(code) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_campaign_members_user ON campaign_members(user_id);
    `,
  },
  {
    version: 2,
    name: 'owned_characters',
    sql: `
      CREATE TABLE IF NOT EXISTS owned_characters (
        user_id TEXT NOT NULL,
        character_id TEXT NOT NULL,
        acquired_at TEXT NOT NULL,
        PRIMARY KEY (user_id, character_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
      INSERT OR IGNORE INTO owned_characters (user_id, character_id, acquired_at)
      SELECT id, 'bean', created_at FROM users
      UNION ALL SELECT id, 'gearbit', created_at FROM users
      UNION ALL SELECT id, 'jelly', created_at FROM users
      UNION ALL SELECT id, 'sprout', created_at FROM users
      UNION ALL SELECT id, 'fox', created_at FROM users
      UNION ALL SELECT id, 'penguin', created_at FROM users;
    `,
  },
  {
    version: 3,
    name: 'equipped_loadout_and_starters',
    sql: `
      ALTER TABLE users ADD COLUMN equipped_loadout_json TEXT;
      INSERT OR IGNORE INTO owned_outfits (user_id, outfit_id, acquired_at)
      SELECT id, 'top_workshop_tee', created_at FROM users
      UNION ALL SELECT id, 'bot_canvas_shorts', created_at FROM users
      UNION ALL SELECT id, 'foot_workshop_boots', created_at FROM users;
    `,
  },
];

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days
const ACHIEVEMENT_BY_ID = new Map(ACHIEVEMENTS.map((a) => [a.id, a]));

const RECOVERABLE_FS_ERROR_CODES = new Set(['EACCES', 'EPERM', 'EROFS']);
const RECOVERABLE_SQLITE_CODES = new Set([8, 14]); // SQLITE_READONLY, SQLITE_CANTOPEN

export function isRecoverableDbPathError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: unknown; errcode?: unknown; message?: unknown };
  if (typeof e.code === 'string' && RECOVERABLE_FS_ERROR_CODES.has(e.code)) return true;
  if (typeof e.errcode === 'number' && RECOVERABLE_SQLITE_CODES.has(e.errcode)) return true;
  if (typeof e.message === 'string' && /SQLITE_(READONLY|CANTOPEN)|permission denied|read-only file system/i.test(e.message)) {
    return true;
  }
  return false;
}

export function buildDatabasePathCandidates(requestedPath: string): string[] {
  if (requestedPath === ':memory:') return [':memory:'];
  const fileName = path.basename(requestedPath) || 'wobble-squad.db';
  const raw = [
    path.resolve(requestedPath),
    path.resolve(process.cwd(), 'data', fileName),
    path.join(os.tmpdir(), 'skybound-chaos', fileName),
  ];
  return Array.from(new Set(raw));
}

export class GameDatabase {
  public readonly dbPath: string;
  private readonly db: DatabaseSync;

  constructor(dbPath: string) {
    const candidates = buildDatabasePathCandidates(dbPath);
    let openedDb: DatabaseSync | null = null;
    let openedPath = dbPath;

    for (let i = 0; i < candidates.length; i++) {
      const candidate = candidates[i];
      let handle: DatabaseSync | null = null;
      try {
        if (candidate !== ':memory:') {
          const dir = path.dirname(candidate);
          fs.mkdirSync(dir, { recursive: true });
          fs.accessSync(dir, fs.constants.W_OK);
          for (const checkPath of [candidate, `${candidate}-wal`, `${candidate}-shm`]) {
            if (fs.existsSync(checkPath)) {
              fs.accessSync(checkPath, fs.constants.W_OK);
            }
          }
        }
        handle = new DatabaseSync(candidate);
        handle.exec('PRAGMA foreign_keys = ON;');
        if (candidate !== ':memory:') {
          handle.exec('PRAGMA journal_mode = WAL;');
        }
        openedDb = handle;
        openedPath = candidate;
        if (i > 0) {
          console.warn(
            `[Skybound Chaos] Database path "${dbPath}" is not writable; using fallback "${candidate}".`,
          );
        }
        break;
      } catch (err) {
        try {
          handle?.close();
        } catch {
          // ignore close error on failed candidate
        }
        if (!isRecoverableDbPathError(err)) {
          throw err;
        }
        console.warn(
          `[Skybound Chaos] Cannot open database at "${candidate}" (${err instanceof Error ? err.message : String(err)}).`,
        );
      }
    }

    if (!openedDb) {
      console.warn(
        `[Skybound Chaos] No writable SQLite path available for "${dbPath}"; falling back to in-memory database.`,
      );
      openedDb = new DatabaseSync(':memory:');
      openedDb.exec('PRAGMA foreign_keys = ON;');
      openedPath = ':memory:';
    }

    this.dbPath = openedPath;
    this.db = openedDb;
    this.runMigrations();
  }

  private runMigrations(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at TEXT NOT NULL
      );
    `);
    const applied = new Set<number>(
      (this.db.prepare('SELECT version FROM schema_migrations').all() as Array<{ version: number }>).map(
        (r) => Number(r.version),
      ),
    );
    for (const mig of MIGRATIONS) {
      if (applied.has(mig.version)) continue;
      this.inTransaction(() => {
        this.db.exec(mig.sql);
        this.db
          .prepare('INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)')
          .run(mig.version, mig.name, new Date().toISOString());
      });
    }
  }

  public getSchemaVersion(): number {
    const row = this.db.prepare('SELECT MAX(version) AS v FROM schema_migrations').get() as { v: number | null };
    return Number(row?.v ?? 0);
  }

  public inTransaction<T>(fn: () => T): T {
    this.db.exec('BEGIN IMMEDIATE;');
    try {
      const res = fn();
      this.db.exec('COMMIT;');
      return res;
    } catch (err) {
      try {
        this.db.exec('ROLLBACK;');
      } catch {
        // Ignore rollback errors if connection already aborted
      }
      throw err;
    }
  }

  public close(): void {
    this.db.close();
  }

  private seedStarterOutfits(userId: string, now: string): void {
    const stmt = this.db.prepare(
      'INSERT OR IGNORE INTO owned_outfits (user_id, outfit_id, acquired_at) VALUES (?, ?, ?)',
    );
    for (const oid of STARTER_OUTFIT_IDS) {
      stmt.run(userId, oid, now);
    }
  }

  private seedStarterCharacters(userId: string, now: string): void {
    const stmt = this.db.prepare(
      'INSERT OR IGNORE INTO owned_characters (user_id, character_id, acquired_at) VALUES (?, ?, ?)',
    );
    for (const cid of STARTER_CHARACTER_IDS) {
      stmt.run(userId, cid, now);
    }
  }

  public createGuestUser(displayName = 'Explorer'): UserProfile {
    const now = new Date().toISOString();
    const id = generateId('usr');
    this.inTransaction(() => {
      this.db
        .prepare(
          `INSERT INTO users (id, username, password_hash, is_guest, display_name, character_type, color, coins, equipped_outfit, unlocked_levels_json, settings_json, created_at, updated_at)
           VALUES (?, NULL, NULL, 1, ?, 'bean', '#e85d4a', 0, 'starter_badge', ?, ?, ?, ?)`,
        )
        .run(id, displayName, JSON.stringify(INITIAL_UNLOCKED_LEVELS), JSON.stringify(DEFAULT_SETTINGS), now, now);
      this.seedStarterOutfits(id, now);
      this.seedStarterCharacters(id, now);
    });
    return this.getUserProfile(id)!;
  }

  public registerUser(
    username: string,
    password: string,
    displayName: string,
  ): { ok: true; profile: UserProfile } | { ok: false; error: string } {
    const existing = this.db.prepare('SELECT id FROM users WHERE username = ?').get(username);
    if (existing) {
      return { ok: false, error: 'That username is already taken.' };
    }
    const now = new Date().toISOString();
    const id = generateId('usr');
    const pwHash = hashPassword(password);
    this.inTransaction(() => {
      this.db
        .prepare(
          `INSERT INTO users (id, username, password_hash, is_guest, display_name, character_type, color, coins, equipped_outfit, unlocked_levels_json, settings_json, created_at, updated_at)
           VALUES (?, ?, ?, 0, ?, 'bean', '#e85d4a', 0, 'starter_badge', ?, ?, ?, ?)`,
        )
        .run(id, username, pwHash, displayName, JSON.stringify(INITIAL_UNLOCKED_LEVELS), JSON.stringify(DEFAULT_SETTINGS), now, now);
      this.seedStarterOutfits(id, now);
      this.seedStarterCharacters(id, now);
    });
    return { ok: true, profile: this.getUserProfile(id)! };
  }

  public linkGuestAccount(
    userId: string,
    username: string,
    password: string,
  ): { ok: true; profile: UserProfile } | { ok: false; error: string } {
    const user = this.db.prepare('SELECT is_guest FROM users WHERE id = ?').get(userId) as
      | { is_guest: number }
      | undefined;
    if (!user) return { ok: false, error: 'Account not found.' };
    if (!user.is_guest) return { ok: false, error: 'This profile is already a registered account.' };
    const conflict = this.db.prepare('SELECT id FROM users WHERE username = ?').get(username);
    if (conflict) return { ok: false, error: 'That username is already taken.' };
    const pwHash = hashPassword(password);
    this.db
      .prepare('UPDATE users SET username = ?, password_hash = ?, is_guest = 0, updated_at = ? WHERE id = ?')
      .run(username, pwHash, new Date().toISOString(), userId);
    return { ok: true, profile: this.getUserProfile(userId)! };
  }

  public authenticateUser(username: string, password: string): UserProfile | null {
    const row = this.db
      .prepare('SELECT id, password_hash FROM users WHERE username = ?')
      .get(username) as { id: string; password_hash: string | null } | undefined;
    if (!row || !row.password_hash) return null;
    if (!verifyPassword(password, row.password_hash)) return null;
    return this.getUserProfile(row.id);
  }

  public createSession(userId: string): string {
    const token = generateSessionToken();
    const tokenHash = hashToken(token);
    const now = new Date();
    const expires = new Date(now.getTime() + SESSION_TTL_MS);
    this.db
      .prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
      .run(tokenHash, userId, now.toISOString(), expires.toISOString());
    return token;
  }

  public getUserIdByToken(token: string): string | null {
    const tokenHash = hashToken(token);
    const row = this.db
      .prepare('SELECT user_id, expires_at FROM sessions WHERE token_hash = ?')
      .get(tokenHash) as { user_id: string; expires_at: string } | undefined;
    if (!row) return null;
    if (Date.parse(row.expires_at) <= Date.now()) {
      this.db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
      return null;
    }
    return row.user_id;
  }

  public deleteSession(token: string): void {
    this.db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
  }

  public getUserProfile(userId: string): UserProfile | null {
    const row = this.db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as
      | {
          id: string;
          username: string | null;
          is_guest: number;
          display_name: string;
          character_type: CharacterType;
          color: string;
          coins: number;
          equipped_outfit: string;
          equipped_loadout_json: string | null;
          unlocked_levels_json: string;
          settings_json: string;
          created_at: string;
        }
      | undefined;
    if (!row) return null;

    const ownedCharacters = (
      this.db.prepare('SELECT character_id FROM owned_characters WHERE user_id = ? ORDER BY acquired_at ASC').all(userId) as Array<{
        character_id: string;
      }>
    ).map((r) => r.character_id);

    const ownedOutfits = (
      this.db.prepare('SELECT outfit_id FROM owned_outfits WHERE user_id = ? ORDER BY acquired_at ASC').all(userId) as Array<{
        outfit_id: string;
      }>
    ).map((r) => r.outfit_id);

    const achievements = (
      this.db.prepare('SELECT achievement_id FROM achievements WHERE user_id = ?').all(userId) as Array<{
        achievement_id: string;
      }>
    ).map((r) => r.achievement_id);

    const recordRows = this.db.prepare('SELECT * FROM level_records WHERE user_id = ?').all(userId) as Array<{
      level_id: string;
      best_time_seconds: number;
      best_falls: number;
      optional_cache_found: number;
      completions: number;
      completed_at: string;
    }>;
    const records: Record<string, LevelRecord> = {};
    for (const r of recordRows) {
      records[r.level_id] = {
        levelId: r.level_id,
        bestTimeSeconds: Number(r.best_time_seconds),
        bestFalls: Number(r.best_falls),
        optionalCacheFound: Boolean(r.optional_cache_found),
        completions: Number(r.completions),
        completedAt: r.completed_at,
      };
    }

    let unlockedLevels: string[] = [...INITIAL_UNLOCKED_LEVELS];
    try {
      const parsed = JSON.parse(row.unlocked_levels_json);
      if (Array.isArray(parsed)) unlockedLevels = parsed.filter((s): s is string => typeof s === 'string');
    } catch {
      unlockedLevels = [...INITIAL_UNLOCKED_LEVELS];
    }

    let parsedLoadout: unknown = null;
    if (row.equipped_loadout_json) {
      try {
        parsedLoadout = JSON.parse(row.equipped_loadout_json);
      } catch {
        parsedLoadout = null;
      }
    }
    const equippedLoadout = normalizeLoadout(parsedLoadout, row.equipped_outfit);

    return {
      id: row.id,
      username: row.username,
      isGuest: Boolean(row.is_guest),
      displayName: row.display_name,
      characterType: row.character_type,
      color: row.color,
      coins: Number(row.coins),
      ownedCharacters,
      ownedOutfits,
      equippedOutfit: row.equipped_outfit,
      equippedLoadout,
      unlockedLevels,
      achievements,
      records,
      settings: parseSettingsJson(row.settings_json),
      createdAt: row.created_at,
    };
  }

  public updateProfile(
    userId: string,
    patch: { displayName?: string; characterType?: CharacterType; color?: string },
  ): UserProfile | null {
    const current = this.getUserProfile(userId);
    if (!current) return null;
    const displayName = patch.displayName ?? current.displayName;
    const characterType = patch.characterType ?? current.characterType;
    const color = patch.color ?? current.color;
    this.db
      .prepare('UPDATE users SET display_name = ?, character_type = ?, color = ?, updated_at = ? WHERE id = ?')
      .run(displayName, characterType, color, new Date().toISOString(), userId);
    return this.getUserProfile(userId);
  }

  public updateSettings(userId: string, patch: unknown): PlayerSettings | null {
    const current = this.getUserProfile(userId);
    if (!current) return null;
    const merged = mergeSettings(current.settings, patch);
    this.db
      .prepare('UPDATE users SET settings_json = ?, updated_at = ? WHERE id = ?')
      .run(JSON.stringify(merged), new Date().toISOString(), userId);
    return merged;
  }

  public grantRewardIdempotent(
    userId: string,
    rewardKey: string,
    amount: number,
    reason: string,
  ): { granted: boolean; newBalance: number } {
    if (!Number.isInteger(amount) || amount <= 0 || amount > 5000) {
      throw new Error('Invalid reward amount.');
    }
    return this.inTransaction(() => {
      const exists = this.db
        .prepare('SELECT id FROM coin_transactions WHERE user_id = ? AND reward_key = ?')
        .get(userId, rewardKey);
      if (exists) {
        const bal = this.db.prepare('SELECT coins FROM users WHERE id = ?').get(userId) as { coins: number };
        return { granted: false, newBalance: Number(bal?.coins ?? 0) };
      }
      this.db
        .prepare('INSERT INTO coin_transactions (user_id, reward_key, amount, reason, created_at) VALUES (?, ?, ?, ?, ?)')
        .run(userId, rewardKey, amount, reason, new Date().toISOString());
      this.db
        .prepare('UPDATE users SET coins = coins + ?, updated_at = ? WHERE id = ?')
        .run(amount, new Date().toISOString(), userId);
      const bal = this.db.prepare('SELECT coins FROM users WHERE id = ?').get(userId) as { coins: number };
      return { granted: true, newBalance: Number(bal.coins) };
    });
  }

  public unlockAchievement(
    userId: string,
    achievementId: string,
  ): { unlocked: boolean; bonusCoins: number; newBalance: number } {
    const def = ACHIEVEMENT_BY_ID.get(achievementId);
    if (!def) return { unlocked: false, bonusCoins: 0, newBalance: this.getUserProfile(userId)?.coins ?? 0 };
    const existing = this.db
      .prepare('SELECT achievement_id FROM achievements WHERE user_id = ? AND achievement_id = ?')
      .get(userId, achievementId);
    if (existing) {
      return { unlocked: false, bonusCoins: 0, newBalance: this.getUserProfile(userId)?.coins ?? 0 };
    }
    this.db
      .prepare('INSERT OR IGNORE INTO achievements (user_id, achievement_id, unlocked_at) VALUES (?, ?, ?)')
      .run(userId, achievementId, new Date().toISOString());
    if (def.bonusCoins > 0) {
      const res = this.grantRewardIdempotent(userId, `ach:${achievementId}`, def.bonusCoins, `Achievement: ${def.name}`);
      return { unlocked: true, bonusCoins: res.granted ? def.bonusCoins : 0, newBalance: res.newBalance };
    }
    return { unlocked: true, bonusCoins: 0, newBalance: this.getUserProfile(userId)?.coins ?? 0 };
  }

  public purchaseOutfit(
    userId: string,
    outfitId: string,
  ): { ok: true; profile: UserProfile } | { ok: false; error: string } {
    const outfit = OUTFIT_BY_ID[outfitId];
    if (!outfit) return { ok: false, error: 'Outfit not found.' };
    if (outfit.starter) return { ok: false, error: 'Starter outfits are already owned.' };

    const result = this.inTransaction< { ok: true } | { ok: false; error: string } >(() => {
      const already = this.db
        .prepare('SELECT outfit_id FROM owned_outfits WHERE user_id = ? AND outfit_id = ?')
        .get(userId, outfitId);
      if (already) return { ok: false, error: 'You already own this outfit.' };
      const row = this.db.prepare('SELECT coins FROM users WHERE id = ?').get(userId) as { coins: number } | undefined;
      if (!row) return { ok: false, error: 'Account not found.' };
      if (Number(row.coins) < outfit.price) {
        return { ok: false, error: `Need ${formatCoins(outfit.price)} coins (you have ${formatCoins(Number(row.coins))}).` };
      }
      const now = new Date().toISOString();
      this.db
        .prepare('UPDATE users SET coins = coins - ?, updated_at = ? WHERE id = ?')
        .run(outfit.price, now, userId);
      this.db
        .prepare('INSERT INTO owned_outfits (user_id, outfit_id, acquired_at) VALUES (?, ?, ?)')
        .run(userId, outfitId, now);
      if (outfit.bundleItemIds && outfit.bundleItemIds.length > 0) {
        const partStmt = this.db.prepare(
          'INSERT OR IGNORE INTO owned_outfits (user_id, outfit_id, acquired_at) VALUES (?, ?, ?)',
        );
        for (const partId of outfit.bundleItemIds) {
          if (OUTFIT_BY_ID[partId]) {
            partStmt.run(userId, partId, now);
          }
        }
      }
      this.db
        .prepare('INSERT INTO coin_transactions (user_id, reward_key, amount, reason, created_at) VALUES (?, NULL, ?, ?, ?)')
        .run(userId, -outfit.price, `Purchased ${outfit.name}`, now);
      return { ok: true };
    });

    if (!result.ok) return result;
    this.unlockAchievement(userId, 'dressed_to_wobble');
    return { ok: true, profile: this.getUserProfile(userId)! };
  }

  public ownsCharacter(userId: string, characterId: CharacterType): boolean {
    const def = CHARACTER_BY_ID[characterId];
    if (!def) return false;
    if (def.starter) return true;
    const row = this.db
      .prepare('SELECT character_id FROM owned_characters WHERE user_id = ? AND character_id = ?')
      .get(userId, characterId);
    return Boolean(row);
  }

  public purchaseCharacter(
    userId: string,
    characterId: CharacterType,
  ): { ok: true; profile: UserProfile } | { ok: false; error: string } {
    const charDef = CHARACTER_BY_ID[characterId];
    if (!charDef) return { ok: false, error: 'Character not found.' };
    if (charDef.starter) return { ok: false, error: 'Starter characters are already available.' };

    const result = this.inTransaction<{ ok: true } | { ok: false; error: string }>(() => {
      const already = this.db
        .prepare('SELECT character_id FROM owned_characters WHERE user_id = ? AND character_id = ?')
        .get(userId, characterId);
      if (already) return { ok: false, error: 'You already own this character.' };
      const row = this.db.prepare('SELECT coins FROM users WHERE id = ?').get(userId) as { coins: number } | undefined;
      if (!row) return { ok: false, error: 'Account not found.' };
      if (Number(row.coins) < charDef.price) {
        return { ok: false, error: `Need ${formatCoins(charDef.price)} coins (you have ${formatCoins(Number(row.coins))}).` };
      }
      const now = new Date().toISOString();
      this.db
        .prepare('UPDATE users SET coins = coins - ?, updated_at = ? WHERE id = ?')
        .run(charDef.price, now, userId);
      this.db
        .prepare('INSERT INTO owned_characters (user_id, character_id, acquired_at) VALUES (?, ?, ?)')
        .run(userId, characterId, now);
      this.db
        .prepare('INSERT INTO coin_transactions (user_id, reward_key, amount, reason, created_at) VALUES (?, NULL, ?, ?, ?)')
        .run(userId, -charDef.price, `Unlocked ${charDef.name}`, now);
      return { ok: true };
    });

    if (!result.ok) return result;
    return { ok: true, profile: this.getUserProfile(userId)! };
  }

  public ownsOutfit(userId: string, outfitId: string): boolean {
    const def = OUTFIT_BY_ID[outfitId];
    if (!def) return false;
    if (def.starter) return true;
    const owned = this.db
      .prepare('SELECT outfit_id FROM owned_outfits WHERE user_id = ? AND outfit_id = ?')
      .get(userId, outfitId);
    if (owned) return true;
    if (def.bundleItemIds && def.bundleItemIds.length > 0) {
      return def.bundleItemIds.every((partId) => this.ownsOutfit(userId, partId));
    }
    return false;
  }

  public equipOutfit(
    userId: string,
    outfitId: string,
  ): { ok: true; profile: UserProfile } | { ok: false; error: string } {
    const def = OUTFIT_BY_ID[outfitId];
    if (!def) return { ok: false, error: 'Outfit not found.' };
    if (!this.ownsOutfit(userId, outfitId)) {
      return { ok: false, error: 'Unlock this cosmetic before equipping it.' };
    }
    const profile = this.getUserProfile(userId);
    if (!profile) return { ok: false, error: 'Account not found.' };
    const nextLoadout = applyItemToLoadout(profile.equippedLoadout, outfitId, def.slot);
    const legacy = def.bundleItemIds?.length ? primaryLegacyOutfitId(nextLoadout) : outfitId;
    this.db
      .prepare('UPDATE users SET equipped_outfit = ?, equipped_loadout_json = ?, updated_at = ? WHERE id = ?')
      .run(legacy, JSON.stringify(nextLoadout), new Date().toISOString(), userId);
    return { ok: true, profile: this.getUserProfile(userId)! };
  }

  public equipLoadout(
    userId: string,
    patch: CosmeticLoadoutPatch,
  ): { ok: true; profile: UserProfile } | { ok: false; error: string } {
    const profile = this.getUserProfile(userId);
    if (!profile) return { ok: false, error: 'Account not found.' };

    const slotEntries: Array<{ key: keyof CosmeticLoadoutPatch; slot: CosmeticSlot }> = [
      { key: 'hair', slot: 'hair' },
      { key: 'headwear', slot: 'headwear' },
      { key: 'top', slot: 'top' },
      { key: 'bottom', slot: 'bottom' },
      { key: 'footwear', slot: 'footwear' },
      { key: 'accessory', slot: 'accessory' },
      { key: 'fullOutfit', slot: 'full' },
    ];

    for (const { key, slot } of slotEntries) {
      const val = patch[key];
      if (val === undefined || val === null) continue;
      if (typeof val !== 'string' || !Object.prototype.hasOwnProperty.call(OUTFIT_BY_ID, val)) {
        return { ok: false, error: 'Unknown cosmetic item.' };
      }
      const def = OUTFIT_BY_ID[val];
      if (def.slot !== slot) {
        return { ok: false, error: `${def.name} cannot be equipped in the ${slot} slot.` };
      }
      if (!this.ownsOutfit(userId, val)) {
        return { ok: false, error: `Unlock ${def.name} before equipping it.` };
      }
    }

    if (patch.hairColor !== undefined && !isValidHairColor(patch.hairColor)) {
      return { ok: false, error: 'Invalid hair color selection.' };
    }
    if (patch.topColor !== undefined && patch.topColor !== null && !isValidClothingColor(patch.topColor)) {
      return { ok: false, error: 'Invalid top color selection.' };
    }
    if (patch.bottomColor !== undefined && patch.bottomColor !== null && !isValidClothingColor(patch.bottomColor)) {
      return { ok: false, error: 'Invalid bottom color selection.' };
    }

    let next = { ...profile.equippedLoadout };
    if (patch.hairColor !== undefined) next.hairColor = patch.hairColor.toLowerCase();
    if (patch.topColor !== undefined) next.topColor = patch.topColor ? patch.topColor.toLowerCase() : null;
    if (patch.bottomColor !== undefined) next.bottomColor = patch.bottomColor ? patch.bottomColor.toLowerCase() : null;

    // Apply fullOutfit first if explicitly set, then individual slot updates
    if (patch.fullOutfit !== undefined) {
      next = applyItemToLoadout(next, patch.fullOutfit, 'full');
    }
    for (const { key, slot } of slotEntries) {
      if (key === 'fullOutfit') continue;
      const val = patch[key];
      if (val === undefined) continue;
      if (val === null) {
        next[slotToLoadoutKey(slot)] = null;
      } else {
        next = applyItemToLoadout(next, val, slot);
      }
    }

    const legacy = primaryLegacyOutfitId(next);
    this.db
      .prepare('UPDATE users SET equipped_outfit = ?, equipped_loadout_json = ?, updated_at = ? WHERE id = ?')
      .run(legacy, JSON.stringify(next), new Date().toISOString(), userId);
    return { ok: true, profile: this.getUserProfile(userId)! };
  }

  public recordLevelCompletion(
    userId: string,
    levelId: string,
    timeSeconds: number,
    falls: number,
    optionalCacheFound: boolean,
  ): { isPersonalBest: boolean; bestTimeSeconds: number; unlockedNext: string | null } {
    return this.inTransaction(() => {
      const now = new Date().toISOString();
      const existing = this.db
        .prepare('SELECT best_time_seconds, best_falls, optional_cache_found, completions FROM level_records WHERE user_id = ? AND level_id = ?')
        .get(userId, levelId) as
        | { best_time_seconds: number; best_falls: number; optional_cache_found: number; completions: number }
        | undefined;
      let isPersonalBest = false;
      let bestTime = timeSeconds;
      if (!existing) {
        isPersonalBest = true;
        this.db
          .prepare(
            'INSERT INTO level_records (user_id, level_id, best_time_seconds, best_falls, optional_cache_found, completions, completed_at) VALUES (?, ?, ?, ?, ?, 1, ?)',
          )
          .run(userId, levelId, timeSeconds, falls, optionalCacheFound ? 1 : 0, now);
      } else {
        bestTime = Math.min(Number(existing.best_time_seconds), timeSeconds);
        isPersonalBest = timeSeconds < Number(existing.best_time_seconds);
        const bestFalls = Math.min(Number(existing.best_falls), falls);
        const cache = existing.optional_cache_found || optionalCacheFound ? 1 : 0;
        this.db
          .prepare(
            'UPDATE level_records SET best_time_seconds = ?, best_falls = ?, optional_cache_found = ?, completions = completions + 1, completed_at = ? WHERE user_id = ? AND level_id = ?',
          )
          .run(bestTime, bestFalls, cache, now, userId, levelId);
      }

      // Unlock next level in catalog
      const next = getNextLevelEntry(levelId);
      let unlockedNext: string | null = null;
      const userRow = this.db.prepare('SELECT unlocked_levels_json FROM users WHERE id = ?').get(userId) as {
        unlocked_levels_json: string;
      };
      const unlocked = new Set<string>(JSON.parse(userRow.unlocked_levels_json));
      unlocked.add(levelId);
      if (next && !unlocked.has(next.id)) {
        unlocked.add(next.id);
        unlockedNext = next.id;
      }
      this.db
        .prepare('UPDATE users SET unlocked_levels_json = ?, updated_at = ? WHERE id = ?')
        .run(JSON.stringify(Array.from(unlocked)), now, userId);

      return { isPersonalBest, bestTimeSeconds: bestTime, unlockedNext };
    });
  }

  public getTransactions(userId: string, limit = 30): CoinTransaction[] {
    const safeLimit = Math.max(1, Math.min(100, limit));
    const rows = this.db
      .prepare('SELECT id, amount, reason, created_at FROM coin_transactions WHERE user_id = ? ORDER BY id DESC LIMIT ?')
      .all(userId, safeLimit) as Array<{ id: number; amount: number; reason: string; created_at: string }>;
    return rows.map((r) => ({
      id: Number(r.id),
      amount: Number(r.amount),
      reason: r.reason,
      createdAt: r.created_at,
    }));
  }

  public createCampaign(
    ownerId: string,
    levelId: string,
    isSolo: boolean,
    assistMode = false,
    name?: string,
  ): { code: string; save: CampaignSaveData } {
    const safeLevel = isPlayableLevelId(levelId) ? levelId : 'w1-l1';
    const now = new Date().toISOString();
    let code = generateInviteCode(8);
    while (this.db.prepare('SELECT code FROM campaigns WHERE code = ?').get(code)) {
      code = generateInviteCode(8);
    }
    const save: CampaignSaveData = {
      schemaVersion: SAVE_SCHEMA_VERSION,
      levelId: safeLevel,
      checkpointIndex: 0,
      reachedCheckpoints: [],
      collectedCaches: [],
      completedLevels: [],
      assistMode,
      totalFalls: 0,
      elapsedSeconds: 0,
      updatedAt: now,
    };
    const label = (name ?? (isSolo ? 'Solo Run' : 'Squad Campaign')).slice(0, 32);
    this.inTransaction(() => {
      this.db
        .prepare(
          'INSERT INTO campaigns (code, name, owner_id, is_solo, save_version, save_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        )
        .run(code, label, ownerId, isSolo ? 1 : 0, SAVE_SCHEMA_VERSION, JSON.stringify(save), now, now);
      this.db
        .prepare('INSERT OR IGNORE INTO campaign_members (campaign_code, user_id, joined_at) VALUES (?, ?, ?)')
        .run(code, ownerId, now);
    });
    return { code, save };
  }

  public addCampaignMember(code: string, userId: string): void {
    this.db
      .prepare('INSERT OR IGNORE INTO campaign_members (campaign_code, user_id, joined_at) VALUES (?, ?, ?)')
      .run(code, userId, new Date().toISOString());
  }

  public getCampaignByCode(
    code: string,
  ): { ok: true; code: string; name: string; isSolo: boolean; save: CampaignSaveData; migrated: boolean } | { ok: false; error: string } {
    const row = this.db.prepare('SELECT code, name, is_solo, save_json FROM campaigns WHERE code = ?').get(code) as
      | { code: string; name: string; is_solo: number; save_json: string }
      | undefined;
    if (!row) return { ok: false, error: 'Campaign code not found.' };
    let parsed: unknown;
    try {
      parsed = JSON.parse(row.save_json);
    } catch {
      return { ok: false, error: 'Campaign save file is corrupted (invalid JSON).' };
    }
    const migrated = migrateCampaignSave(parsed);
    if (!migrated.ok) return { ok: false, error: migrated.error };
    if (migrated.migrated) {
      this.saveCampaign(code, migrated.data);
    }
    return {
      ok: true,
      code: row.code,
      name: row.name,
      isSolo: Boolean(row.is_solo),
      save: migrated.data,
      migrated: migrated.migrated,
    };
  }

  public saveCampaign(code: string, save: CampaignSaveData): void {
    const now = new Date().toISOString();
    const stamped: CampaignSaveData = { ...save, schemaVersion: SAVE_SCHEMA_VERSION, updatedAt: now };
    this.db
      .prepare('UPDATE campaigns SET save_version = ?, save_json = ?, updated_at = ? WHERE code = ?')
      .run(SAVE_SCHEMA_VERSION, JSON.stringify(stamped), now, code);
  }

  public listUserCampaigns(userId: string): CampaignSummary[] {
    const rows = this.db
      .prepare(
        `SELECT c.code, c.name, c.is_solo, c.save_json, c.updated_at
         FROM campaigns c
         INNER JOIN campaign_members m ON m.campaign_code = c.code
         WHERE m.user_id = ?
         ORDER BY c.updated_at DESC
         LIMIT 20`,
      )
      .all(userId) as Array<{ code: string; name: string; is_solo: number; save_json: string; updated_at: string }>;
    const list: CampaignSummary[] = [];
    for (const r of rows) {
      try {
        const res = migrateCampaignSave(JSON.parse(r.save_json));
        if (!res.ok) continue;
        list.push({
          code: r.code,
          name: r.name,
          levelId: res.data.levelId,
          checkpointIndex: res.data.checkpointIndex,
          completedLevels: res.data.completedLevels,
          isSolo: Boolean(r.is_solo),
          updatedAt: r.updated_at,
        });
      } catch {
        // Skip corrupt entries rather than crashing listing
      }
    }
    return list;
  }

  /** Exposed strictly for tests simulating legacy/corrupt save rows. */
  public overwriteRawCampaignSaveForTest(code: string, saveVersion: number, rawJson: string): void {
    this.db
      .prepare('UPDATE campaigns SET save_version = ?, save_json = ? WHERE code = ?')
      .run(saveVersion, rawJson, code);
  }
}
