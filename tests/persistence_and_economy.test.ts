import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  GameDatabase,
  buildDatabasePathCandidates,
  isRecoverableDbPathError,
} from '../server/db.ts';
import { SAVE_SCHEMA_VERSION } from '../shared/types.ts';
import { migrateCampaignSave } from '../shared/validation.ts';

function makeTempDbPath(): { dir: string; dbPath: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wobble-db-test-'));
  return { dir, dbPath: path.join(dir, 'test.db') };
}

test('migrations run cleanly on fresh DB and persist across close/reopen', () => {
  const { dir, dbPath } = makeTempDbPath();
  try {
    const db1 = new GameDatabase(dbPath);
    assert.equal(db1.getSchemaVersion(), 3);
    db1.close();

    const db2 = new GameDatabase(dbPath);
    assert.equal(db2.getSchemaVersion(), 3);
    db2.close();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('accounts hash passwords with scrypt, reject wrong passwords, hash session tokens, and upgrade guests', () => {
  const { dir, dbPath } = makeTempDbPath();
  try {
    const db = new GameDatabase(dbPath);
    const reg = db.registerUser('alice_sky', 'StrongPass123!', 'Alice');
    assert.equal(reg.ok, true);
    if (!reg.ok) return;

    // Duplicate username rejected
    const dup = db.registerUser('alice_sky', 'OtherPass123!', 'Alice2');
    assert.equal(dup.ok, false);

    // Wrong password rejected
    assert.equal(db.authenticateUser('alice_sky', 'WrongPass123!'), null);
    assert.ok(db.authenticateUser('alice_sky', 'StrongPass123!'));

    // Session token works, logout revokes it
    const token = db.createSession(reg.profile.id);
    assert.equal(db.getUserIdByToken(token), reg.profile.id);

    // Raw DB must never contain plaintext password or plaintext session token
    const raw = new DatabaseSync(dbPath, { readOnly: true });
    const userRow = raw.prepare('SELECT password_hash FROM users WHERE id = ?').get(reg.profile.id) as {
      password_hash: string;
    };
    assert.ok(!userRow.password_hash.includes('StrongPass123!'));
    const sessRow = raw.prepare('SELECT token_hash FROM sessions WHERE user_id = ?').get(reg.profile.id) as {
      token_hash: string;
    };
    assert.notEqual(sessRow.token_hash, token);
    raw.close();

    db.deleteSession(token);
    assert.equal(db.getUserIdByToken(token), null);

    // Guest upgrade preserves coins
    const guest = db.createGuestUser('TempBot');
    assert.equal(guest.isGuest, true);
    db.grantRewardIdempotent(guest.id, 'cp:w1-l1:1', 10, 'Checkpoint 1');
    const linked = db.linkGuestAccount(guest.id, 'saved_bot', 'AnotherPass99!');
    assert.equal(linked.ok, true);
    if (linked.ok) {
      assert.equal(linked.profile.isGuest, false);
      assert.equal(linked.profile.coins, 10);
      assert.equal(linked.profile.username, 'saved_bot');
    }
    db.close();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('coin rewards are idempotent and outfit purchases/equips are strictly validated', () => {
  const { dir, dbPath } = makeTempDbPath();
  try {
    const db = new GameDatabase(dbPath);
    const user = db.createGuestUser('Shopper');
    assert.equal(user.coins, 0);
    assert.equal(user.ownedOutfits.length, 6);
    assert.equal(user.ownedCharacters.length, 6);

    // Idempotent grant: first grants, second is ignored
    const r1 = db.grantRewardIdempotent(user.id, 'clear:w1-l1', 900, 'First clear 1-1');
    const r2 = db.grantRewardIdempotent(user.id, 'clear:w1-l1', 900, 'Duplicate clear 1-1');
    assert.equal(r1.granted, true);
    assert.equal(r1.newBalance, 900);
    assert.equal(r2.granted, false);
    assert.equal(r2.newBalance, 900);

    // Cannot equip unowned outfit
    assert.equal(db.equipOutfit(user.id, 'workshop_cap').ok, false);

    // Cannot buy outfit above balance
    assert.equal(db.purchaseOutfit(user.id, 'master_inventor_set').ok, false);

    // Buy Workshop Cap (900) — also unlocks `dressed_to_wobble` (+100 bonus)
    const buy = db.purchaseOutfit(user.id, 'workshop_cap');
    assert.equal(buy.ok, true);
    if (buy.ok) {
      assert.ok(buy.profile.ownedOutfits.includes('workshop_cap'));
      assert.ok(buy.profile.achievements.includes('dressed_to_wobble'));
      assert.equal(buy.profile.coins, 100);
    }

    // Double purchase rejected
    assert.equal(db.purchaseOutfit(user.id, 'workshop_cap').ok, false);

    // Equip succeeds after purchase and updates loadout headwear slot
    const eq = db.equipOutfit(user.id, 'workshop_cap');
    assert.equal(eq.ok, true);
    if (eq.ok) {
      assert.equal(eq.profile.equippedLoadout.headwear, 'workshop_cap');
    }

    // Invalid negative reward rejected
    assert.throws(() => db.grantRewardIdempotent(user.id, 'bad', -10, 'cheat'));
    db.close();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('versioned save migration upgrades v0 saves and rejects corrupt or future-version saves', () => {
  const { dir, dbPath } = makeTempDbPath();
  try {
    const db = new GameDatabase(dbPath);
    const user = db.createGuestUser('Migrator');
    const created = db.createCampaign(user.id, 'w1-l1', true);

    // Simulate v0 legacy save using `level` instead of `levelId` and no `schemaVersion`
    db.overwriteRawCampaignSaveForTest(
      created.code,
      0,
      JSON.stringify({ level: 'w1-l2', checkpointIndex: 2, totalFalls: 3 }),
    );
    const loaded = db.getCampaignByCode(created.code);
    assert.equal(loaded.ok, true);
    if (loaded.ok) {
      assert.equal(loaded.migrated, true);
      assert.equal(loaded.save.schemaVersion, SAVE_SCHEMA_VERSION);
      assert.equal(loaded.save.levelId, 'w1-l2');
      assert.equal(loaded.save.checkpointIndex, 2);
      assert.deepEqual(loaded.save.reachedCheckpoints, [2]);
    }
    const unplayableMig = migrateCampaignSave({ schemaVersion: 1, levelId: 'w2-l1', checkpointIndex: 0 });
    assert.equal(unplayableMig.ok, true);
    if (unplayableMig.ok) {
      assert.equal(unplayableMig.data.levelId, 'w1-l1');
    }

    // Corrupt JSON rejected cleanly
    db.overwriteRawCampaignSaveForTest(created.code, 1, '{not-valid-json');
    assert.equal(db.getCampaignByCode(created.code).ok, false);

    // Future schema version rejected cleanly
    assert.equal(migrateCampaignSave({ schemaVersion: 99, levelId: 'w1-l1' }).ok, false);
    assert.equal(migrateCampaignSave({ schemaVersion: 1, levelId: 'nonexistent-level' }).ok, false);
    db.close();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('profile, settings, outfits, level records, and campaigns persist across database restart', () => {
  const { dir, dbPath } = makeTempDbPath();
  try {
    const db1 = new GameDatabase(dbPath);
    const reg = db1.registerUser('persist_hero', 'PersistPass99!', 'Hero');
    assert.equal(reg.ok, true);
    if (!reg.ok) return;
    db1.updateProfile(reg.profile.id, { characterType: 'sprout', color: '#2aa69a' });
    db1.updateSettings(reg.profile.id, { muted: true, assistMode: true, highContrast: true });
    db1.grantRewardIdempotent(reg.profile.id, 'seed', 1000, 'Test reward');
    db1.purchaseOutfit(reg.profile.id, 'workshop_cap');
    db1.equipOutfit(reg.profile.id, 'workshop_cap');
    const rec = db1.recordLevelCompletion(reg.profile.id, 'w1-l1', 124.5, 1, true);
    assert.equal(rec.unlockedNext, 'w1-l2');
    const camp = db1.createCampaign(reg.profile.id, 'w1-l2', false);
    db1.saveCampaign(camp.code, { ...camp.save, checkpointIndex: 2, reachedCheckpoints: [1, 2] });
    db1.close();

    // Reopen fresh instance
    const db2 = new GameDatabase(dbPath);
    const loaded = db2.authenticateUser('persist_hero', 'PersistPass99!');
    assert.ok(loaded);
    assert.equal(loaded.characterType, 'sprout');
    assert.equal(loaded.color, '#2aa69a');
    assert.equal(loaded.equippedLoadout.headwear, 'workshop_cap');
    assert.equal(loaded.coins, 200); // 1,000 - 900 + 100 medal bonus
    assert.equal(loaded.settings.muted, true);
    assert.equal(loaded.settings.assistMode, true);
    assert.equal(loaded.settings.highContrast, true);
    assert.ok(loaded.unlockedLevels.includes('w1-l2'));
    assert.equal(loaded.records['w1-l1'].bestTimeSeconds, 124.5);

    const list = db2.listUserCampaigns(loaded.id);
    assert.equal(list.length, 1);
    assert.equal(list[0].checkpointIndex, 2);
    db2.close();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('character purchases are validated, idempotent, persisted, and checkpoint coins are granted once per player', () => {
  const { dir, dbPath } = makeTempDbPath();
  try {
    const db1 = new GameDatabase(dbPath);
    const u1 = db1.createGuestUser('Collector');
    const u2 = db1.createGuestUser('Buddy');

    // Starter character already owned
    assert.equal(db1.ownsCharacter(u1.id, 'fox'), true);
    assert.equal(db1.purchaseCharacter(u1.id, 'fox').ok, false);

    // Locked character cannot be bought without coins
    assert.equal(db1.ownsCharacter(u1.id, 'frog'), false);
    assert.equal(db1.purchaseCharacter(u1.id, 'frog').ok, false);

    // Checkpoint coin is granted once per player per checkpoint per level
    assert.equal(db1.grantRewardIdempotent(u1.id, 'cp:w1-l1:1', 60, 'CP 1/10').granted, true);
    assert.equal(db1.grantRewardIdempotent(u1.id, 'cp:w1-l1:1', 60, 'CP 1/10 repeat').granted, false);
    assert.equal(db1.grantRewardIdempotent(u1.id, 'cp:w1-l1:1', 60, 'CP 1/10 respawn').granted, false);
    assert.equal(db1.grantRewardIdempotent(u2.id, 'cp:w1-l1:1', 60, 'CP 1/10 buddy').granted, true);

    db1.grantRewardIdempotent(u1.id, 'seed_frog', 2440, 'Bonus');
    const bought = db1.purchaseCharacter(u1.id, 'frog');
    assert.equal(bought.ok, true);
    if (bought.ok) {
      assert.equal(bought.profile.coins, 0);
      assert.ok(bought.profile.ownedCharacters.includes('frog'));
    }
    // Duplicate purchase rejected
    assert.equal(db1.purchaseCharacter(u1.id, 'frog').ok, false);
    db1.close();

    // Persists across restart
    const db2 = new GameDatabase(dbPath);
    assert.equal(db2.ownsCharacter(u1.id, 'frog'), true);
    const prof = db2.getUserProfile(u1.id);
    assert.ok(prof && prof.ownedCharacters.includes('frog'));
    assert.equal(db2.grantRewardIdempotent(u1.id, 'cp:w1-l1:1', 10, 'CP 1/10 after restart').granted, false);
    db2.close();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('migration v1 to v2 creates owned_characters and backfills 6 starter characters for existing users', () => {
  const { dir, dbPath } = makeTempDbPath();
  try {
    // Initialize DB then roll back to v1 shape to simulate pre-update database
    const seed = new GameDatabase(dbPath);
    const legacy = seed.createGuestUser('LegacyBot');
    seed.close();

    const raw = new DatabaseSync(dbPath);
    raw.exec(
      'DROP TABLE owned_characters; ALTER TABLE users DROP COLUMN equipped_loadout_json; DELETE FROM schema_migrations WHERE version >= 2;',
    );
    raw.close();

    const upgraded = new GameDatabase(dbPath);
    assert.equal(upgraded.getSchemaVersion(), 3);
    const prof = upgraded.getUserProfile(legacy.id);
    assert.ok(prof);
    assert.equal(prof.ownedCharacters.length, 6);
    for (const id of ['bean', 'gearbit', 'jelly', 'sprout', 'fox', 'penguin']) {
      assert.ok(prof.ownedCharacters.includes(id), `Expected ${id} backfilled`);
    }
    upgraded.close();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('migration v2 to v3 backfills 3 new starter pieces, equipLoadout validates slots, and bundles unlock atomically', () => {
  const { dir, dbPath } = makeTempDbPath();
  try {
    const seed = new GameDatabase(dbPath);
    const u = seed.createGuestUser('V2Player');
    seed.close();

    const raw = new DatabaseSync(dbPath);
    raw.exec(`
      ALTER TABLE users DROP COLUMN equipped_loadout_json;
      DELETE FROM owned_outfits WHERE outfit_id IN ('top_workshop_tee', 'bot_canvas_shorts', 'foot_workshop_boots');
      DELETE FROM schema_migrations WHERE version >= 3;
    `);
    raw.close();

    const db = new GameDatabase(dbPath);
    assert.equal(db.getSchemaVersion(), 3);
    const prof = db.getUserProfile(u.id);
    assert.ok(prof);
    for (const id of ['top_workshop_tee', 'bot_canvas_shorts', 'foot_workshop_boots']) {
      assert.ok(prof.ownedOutfits.includes(id), `Expected ${id} backfilled in v3`);
    }

    // Reject unowned, wrong-slot, and invalid-color loadout patches
    assert.equal(db.equipLoadout(u.id, { hair: 'hair_spiky' }).ok, false);
    assert.equal(db.equipLoadout(u.id, { hair: 'top_workshop_tee' }).ok, false);
    assert.equal(db.equipLoadout(u.id, { hairColor: '#zzzzzz' }).ok, false);

    // Valid mix-and-match persists across restart and clears fullOutfit
    const eq = db.equipLoadout(u.id, {
      top: 'top_workshop_tee',
      bottom: 'bot_canvas_shorts',
      footwear: 'foot_workshop_boots',
      hairColor: '#22b8cf',
      topColor: '#c93b3b',
    });
    assert.equal(eq.ok, true);
    if (eq.ok) {
      assert.equal(eq.profile.equippedLoadout.fullOutfit, null);
      assert.equal(eq.profile.equippedLoadout.top, 'top_workshop_tee');
      assert.equal(eq.profile.equippedLoadout.hairColor, '#22b8cf');
      assert.equal(eq.profile.equippedLoadout.topColor, '#c93b3b');
    }

    // Atomic bundle purchase (bundle_explorer = 4,500) unlocks all 5 included pieces
    db.grantRewardIdempotent(u.id, 'bundle_seed', 4500, 'Test bundle grant');
    const bought = db.purchaseOutfit(u.id, 'bundle_explorer');
    assert.equal(bought.ok, true);
    if (bought.ok) {
      for (const part of [
        'bundle_explorer',
        'explorer_pith_hat',
        'top_explorer_vest',
        'bot_cargo_pants',
        'foot_trail_boots',
        'explorer_backpack',
      ]) {
        assert.ok(bought.profile.ownedOutfits.includes(part), `Missing bundle item ${part}`);
      }
      assert.equal(bought.profile.coins, 100); // 4,500 - 4,500 + 100 first-outfit bonus
    }
    db.close();

    const reopened = new GameDatabase(dbPath);
    const persisted = reopened.getUserProfile(u.id);
    assert.ok(persisted);
    assert.equal(persisted.equippedLoadout.top, 'top_workshop_tee');
    assert.equal(persisted.equippedLoadout.topColor, '#c93b3b');
    assert.ok(persisted.ownedOutfits.includes('explorer_backpack'));
    reopened.close();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('database path fallback helpers include writable cwd/data and tmpdir candidates and classify permission errors', () => {
  assert.deepEqual(buildDatabasePathCandidates(':memory:'), [':memory:']);

  const candidates = buildDatabasePathCandidates('/app/data/wobble-squad.sqlite');
  assert.equal(candidates[0], '/app/data/wobble-squad.sqlite');
  assert.equal(candidates[1], path.resolve(process.cwd(), 'data', 'wobble-squad.sqlite'));
  assert.equal(candidates[2], path.join(os.tmpdir(), 'skybound-chaos', 'wobble-squad.sqlite'));

  assert.equal(isRecoverableDbPathError({ code: 'EACCES', message: "EACCES: permission denied, mkdir '/app/data'" }), true);
  assert.equal(isRecoverableDbPathError({ code: 'EROFS', message: 'read-only file system' }), true);
  assert.equal(isRecoverableDbPathError({ code: 'EPERM', message: 'operation not permitted' }), true);
  assert.equal(isRecoverableDbPathError({ errcode: 14, message: 'unable to open database file' }), true);
  assert.equal(isRecoverableDbPathError({ errcode: 8, message: 'attempt to write a readonly database' }), true);
  assert.equal(isRecoverableDbPathError(new Error('SQLITE_CORRUPT: database disk image is malformed')), false);
});


