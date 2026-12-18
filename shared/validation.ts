import {
  CHARACTER_COLORS,
  CHARACTER_TYPES,
  CLOTHING_COLORS,
  HAIR_COLORS,
  LEVEL_CATALOG_BY_ID,
  OUTFIT_BY_ID,
  PLAYABLE_LEVEL_IDS,
} from './catalog.ts';
import {
  DEFAULT_KEY_BINDINGS,
  DEFAULT_SETTINGS,
  EMOTE_OPTIONS,
  QUICK_CHAT_OPTIONS,
  SAVE_SCHEMA_VERSION,
  type CampaignSaveData,
  type CharacterType,
  type ClientWsMessage,
  type CosmeticLoadoutPatch,
  type EmoteType,
  type LevelDef,
  type PlayerInput,
  type PlayerSettings,
  type QuickChatId,
} from './types.ts';

const VALID_CHAR_TYPES = new Set<string>(CHARACTER_TYPES.map((c) => c.id));
const VALID_COLORS = new Set<string>(CHARACTER_COLORS.map((c) => c.hex.toLowerCase()));
const VALID_HAIR_COLORS = new Set<string>(HAIR_COLORS.map((c) => c.hex.toLowerCase()));
const VALID_CLOTHING_COLORS = new Set<string>(CLOTHING_COLORS.map((c) => c.hex.toLowerCase()));
const VALID_QUICK_CHATS = new Set<string>(QUICK_CHAT_OPTIONS.map((q) => q.id));
const VALID_EMOTES = new Set<string>(EMOTE_OPTIONS.map((e) => e.id));

function stripControlChars(input: string): string {
  // Remove ASCII control characters without touching printable characters
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    if (code >= 32 && code !== 127) out += input[i];
  }
  return out;
}

export function sanitizeDisplayName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = stripControlChars(raw).replace(/\s+/g, ' ').trim();
  if (cleaned.length < 1 || cleaned.length > 20) return null;
  return cleaned;
}

export function validateUsername(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().toLowerCase();
  if (!/^[a-z0-9_.-]{3,24}$/.test(trimmed)) return null;
  return trimmed;
}

export function validatePassword(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  if (raw.length < 8 || raw.length > 128) return null;
  return raw;
}

export function validateRoomCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const normalized = raw.trim().toUpperCase();
  if (!/^[A-Z2-9]{6}$/.test(normalized)) return null;
  return normalized;
}

export function validateCampaignCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const normalized = raw.trim().toUpperCase();
  if (!/^[A-Z2-9]{8}$/.test(normalized)) return null;
  return normalized;
}

export function isValidCharacterType(raw: unknown): raw is CharacterType {
  return typeof raw === 'string' && VALID_CHAR_TYPES.has(raw);
}

export function isValidColor(raw: unknown): raw is string {
  return typeof raw === 'string' && VALID_COLORS.has(raw.toLowerCase());
}

export function isValidOutfitId(raw: unknown): raw is string {
  return typeof raw === 'string' && Object.prototype.hasOwnProperty.call(OUTFIT_BY_ID, raw);
}

export function isValidHairColor(raw: unknown): raw is string {
  return typeof raw === 'string' && VALID_HAIR_COLORS.has(raw.toLowerCase());
}

export function isValidClothingColor(raw: unknown): raw is string {
  return typeof raw === 'string' && VALID_CLOTHING_COLORS.has(raw.toLowerCase());
}

const LOADOUT_ITEM_KEYS = ['hair', 'headwear', 'top', 'bottom', 'footwear', 'accessory', 'fullOutfit'] as const;

export function validateLoadoutPatch(
  raw: unknown,
): { ok: true; patch: CosmeticLoadoutPatch } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Loadout update must be an object.' };
  }
  const obj = raw as Record<string, unknown>;
  const patch: CosmeticLoadoutPatch = {};
  let touched = false;

  for (const key of LOADOUT_ITEM_KEYS) {
    if (obj[key] === undefined) continue;
    touched = true;
    const val = obj[key];
    if (val === null) {
      patch[key] = null;
    } else if (typeof val === 'string' && val.length > 0 && val.length <= 64) {
      patch[key] = val;
    } else {
      return { ok: false, error: `Invalid item value for ${key}.` };
    }
  }

  if (obj.hairColor !== undefined) {
    touched = true;
    if (!isValidHairColor(obj.hairColor)) {
      return { ok: false, error: 'Invalid hair color selection.' };
    }
    patch.hairColor = obj.hairColor.toLowerCase();
  }

  if (obj.topColor !== undefined) {
    touched = true;
    if (obj.topColor === null) {
      patch.topColor = null;
    } else if (isValidClothingColor(obj.topColor)) {
      patch.topColor = obj.topColor.toLowerCase();
    } else {
      return { ok: false, error: 'Invalid top color selection.' };
    }
  }

  if (obj.bottomColor !== undefined) {
    touched = true;
    if (obj.bottomColor === null) {
      patch.bottomColor = null;
    } else if (isValidClothingColor(obj.bottomColor)) {
      patch.bottomColor = obj.bottomColor.toLowerCase();
    } else {
      return { ok: false, error: 'Invalid bottom color selection.' };
    }
  }

  if (!touched) {
    return { ok: false, error: 'No loadout fields were provided.' };
  }
  return { ok: true, patch };
}

export function isPlayableLevelId(raw: unknown): raw is string {
  return typeof raw === 'string' && PLAYABLE_LEVEL_IDS.includes(raw);
}

function clampFinite(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function mergeSettings(base: PlayerSettings, patch: unknown): PlayerSettings {
  if (!patch || typeof patch !== 'object') return { ...base, keyBindings: { ...base.keyBindings } };
  const p = patch as Record<string, unknown>;
  const next: PlayerSettings = {
    mouseSensitivity: clampFinite(p.mouseSensitivity, 0.2, 3.0, base.mouseSensitivity),
    invertY: typeof p.invertY === 'boolean' ? p.invertY : base.invertY,
    cameraShake: typeof p.cameraShake === 'boolean' ? p.cameraShake : base.cameraShake,
    cameraDistance: clampFinite(p.cameraDistance, 5.0, 14.0, base.cameraDistance),
    reducedMotion: typeof p.reducedMotion === 'boolean' ? p.reducedMotion : base.reducedMotion,
    graphicsQuality:
      p.graphicsQuality === 'low' || p.graphicsQuality === 'medium' || p.graphicsQuality === 'high'
        ? p.graphicsQuality
        : base.graphicsQuality,
    shadows: typeof p.shadows === 'boolean' ? p.shadows : base.shadows,
    particles: typeof p.particles === 'boolean' ? p.particles : base.particles,
    bloom: typeof p.bloom === 'boolean' ? p.bloom : base.bloom,
    masterVolume: clampFinite(p.masterVolume, 0, 1, base.masterVolume),
    musicVolume: clampFinite(p.musicVolume, 0, 1, base.musicVolume),
    sfxVolume: clampFinite(p.sfxVolume, 0, 1, base.sfxVolume),
    muted: typeof p.muted === 'boolean' ? p.muted : base.muted,
    showTutorials: typeof p.showTutorials === 'boolean' ? p.showTutorials : base.showTutorials,
    assistMode: typeof p.assistMode === 'boolean' ? p.assistMode : base.assistMode,
    highContrast: typeof p.highContrast === 'boolean' ? p.highContrast : base.highContrast,
    textSize: p.textSize === 'normal' || p.textSize === 'large' ? p.textSize : base.textSize,
    hintDelaySeconds: clampFinite(p.hintDelaySeconds, 5, 120, base.hintDelaySeconds),
    keyBindings: { ...base.keyBindings },
  };
  if (p.keyBindings && typeof p.keyBindings === 'object') {
    const kb = p.keyBindings as Record<string, unknown>;
    (Object.keys(DEFAULT_KEY_BINDINGS) as Array<keyof typeof DEFAULT_KEY_BINDINGS>).forEach((key) => {
      const val = kb[key];
      if (typeof val === 'string' && /^[A-Za-z0-9]{1,20}$/.test(val)) {
        next.keyBindings[key] = val;
      }
    });
  }
  return next;
}

export function parseSettingsJson(raw: string | null | undefined): PlayerSettings {
  if (!raw) return { ...DEFAULT_SETTINGS, keyBindings: { ...DEFAULT_KEY_BINDINGS } };
  try {
    return mergeSettings(DEFAULT_SETTINGS, JSON.parse(raw));
  } catch {
    return { ...DEFAULT_SETTINGS, keyBindings: { ...DEFAULT_KEY_BINDINGS } };
  }
}

export function parsePlayerInput(raw: unknown): PlayerInput | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.seq !== 'number' || !Number.isInteger(r.seq) || r.seq < 0 || r.seq > 1e9) return null;
  const moveX = clampFinite(r.moveX, -1, 1, NaN);
  const moveZ = clampFinite(r.moveZ, -1, 1, NaN);
  const camYaw = clampFinite(r.camYaw, -Math.PI * 100, Math.PI * 100, NaN);
  if (Number.isNaN(moveX) || Number.isNaN(moveZ) || Number.isNaN(camYaw)) return null;
  const throwPressed = r.throwPressed === true;
  const throwPower = throwPressed ? clampFinite(r.throwPower, 0, 1, 0.5) : undefined;
  return {
    seq: r.seq,
    moveX,
    moveZ,
    camYaw,
    jumpPressed: r.jumpPressed === true,
    jumpHeld: r.jumpHeld === true,
    runHeld: r.runHeld === true,
    interactPressed: r.interactPressed === true,
    rotatePressed: r.rotatePressed === true,
    ...(throwPressed ? { throwPressed: true, throwPower } : {}),
    respawnHeld: r.respawnHeld === true,
  };
}

export function parseClientWsMessage(raw: unknown): ClientWsMessage | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Record<string, unknown>;
  if (typeof m.type !== 'string') return null;

  switch (m.type) {
    case 'auth':
      if (typeof m.token !== 'string' || m.token.length < 16 || m.token.length > 256) return null;
      return { type: 'auth', token: m.token };
    case 'room:create': {
      const mode = m.mode === 'solo' || m.mode === 'private' ? m.mode : null;
      if (!mode || !isPlayableLevelId(m.levelId)) return null;
      const campaignCode = m.campaignCode !== undefined ? validateCampaignCode(m.campaignCode) ?? undefined : undefined;
      if (m.campaignCode !== undefined && !campaignCode) return null;
      return { type: 'room:create', mode, levelId: m.levelId, campaignCode, assistMode: m.assistMode === true };
    }
    case 'room:join': {
      const roomCode = validateRoomCode(m.roomCode);
      if (!roomCode) return null;
      return { type: 'room:join', roomCode };
    }
    case 'room:resume_campaign': {
      const campaignCode = validateCampaignCode(m.campaignCode);
      const mode = m.mode === 'solo' || m.mode === 'private' ? m.mode : null;
      if (!campaignCode || !mode) return null;
      return { type: 'room:resume_campaign', campaignCode, mode };
    }
    case 'room:leave':
      return { type: 'room:leave' };
    case 'room:ready':
      if (typeof m.ready !== 'boolean') return null;
      return { type: 'room:ready', ready: m.ready };
    case 'room:select_level':
      if (!isPlayableLevelId(m.levelId)) return null;
      return {
        type: 'room:select_level',
        levelId: m.levelId,
        assistMode: typeof m.assistMode === 'boolean' ? m.assistMode : undefined,
      };
    case 'room:start':
      return { type: 'room:start' };
    case 'room:restart_level':
      return { type: 'room:restart_level' };
    case 'input': {
      const input = parsePlayerInput(m.input);
      if (!input) return null;
      return { type: 'input', input };
    }
    case 'ping_world': {
      const x = clampFinite(m.x, -1000, 1000, NaN);
      const y = clampFinite(m.y, -150, 500, NaN);
      const z = clampFinite(m.z, -1000, 1000, NaN);
      if (Number.isNaN(x) || Number.isNaN(y) || Number.isNaN(z)) return null;
      const label = typeof m.label === 'string' ? stripControlChars(m.label).trim().slice(0, 24) : 'Look here';
      return { type: 'ping_world', x, y, z, label: label || 'Look here' };
    }
    case 'quick_chat':
      if (typeof m.id !== 'string' || !VALID_QUICK_CHATS.has(m.id)) return null;
      return { type: 'quick_chat', id: m.id as QuickChatId };
    case 'emote':
      if (typeof m.emote !== 'string' || !VALID_EMOTES.has(m.emote)) return null;
      return { type: 'emote', emote: m.emote as EmoteType };
    case 'latency_ping': {
      const clientTime = clampFinite(m.clientTime, 0, 1e15, NaN);
      if (Number.isNaN(clientTime)) return null;
      return { type: 'latency_ping', clientTime };
    }
    default:
      return null;
  }
}

/**
 * Migrates versioned campaign save payloads forward to SAVE_SCHEMA_VERSION.
 * Returns { ok: false, error } for malformed/unsupported payloads instead of crashing.
 */
export function migrateCampaignSave(
  raw: unknown,
): { ok: true; data: CampaignSaveData; migrated: boolean } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Save data must be an object.' };
  }
  const obj = raw as Record<string, unknown>;
  const rawVersion = obj.schemaVersion === undefined ? 0 : obj.schemaVersion;
  if (typeof rawVersion !== 'number' || !Number.isInteger(rawVersion) || rawVersion < 0) {
    return { ok: false, error: 'Invalid save schema version.' };
  }
  if (rawVersion > SAVE_SCHEMA_VERSION) {
    return { ok: false, error: `Save schema version ${rawVersion} is newer than supported version ${SAVE_SCHEMA_VERSION}.` };
  }

  let migrated = false;
  const levelIdRaw = obj.levelId ?? obj.level; // v0 legacy field name `level`
  if (rawVersion === 0) migrated = true;

  if (typeof levelIdRaw !== 'string' || !Object.prototype.hasOwnProperty.call(LEVEL_CATALOG_BY_ID, levelIdRaw)) {
    return { ok: false, error: 'Save references an unknown level.' };
  }
  const safeLevelId = isPlayableLevelId(levelIdRaw) ? levelIdRaw : 'w1-l1';
  const checkpointIndex =
    typeof obj.checkpointIndex === 'number' && Number.isInteger(obj.checkpointIndex) && obj.checkpointIndex >= 0
      ? Math.min(obj.checkpointIndex, 50)
      : 0;

  const reachedCheckpoints = Array.isArray(obj.reachedCheckpoints)
    ? Array.from(new Set(obj.reachedCheckpoints.filter((n): n is number => typeof n === 'number' && Number.isInteger(n) && n > 0)))
    : checkpointIndex > 0
      ? [checkpointIndex]
      : [];

  const collectedCaches = Array.isArray(obj.collectedCaches)
    ? Array.from(new Set(obj.collectedCaches.filter((s): s is string => typeof s === 'string' && s.length > 0 && s.length <= 64)))
    : [];

  const completedLevels = Array.isArray(obj.completedLevels)
    ? Array.from(new Set(obj.completedLevels.filter((s): s is string => typeof s === 'string' && Object.prototype.hasOwnProperty.call(LEVEL_CATALOG_BY_ID, s))))
    : [];

  const seatedLogs: Record<string, string> = {};
  if (obj.seatedLogs && typeof obj.seatedLogs === 'object' && !Array.isArray(obj.seatedLogs)) {
    let count = 0;
    for (const [k, v] of Object.entries(obj.seatedLogs as Record<string, unknown>)) {
      if (count >= 64) break;
      if (k.length > 0 && k.length <= 64 && typeof v === 'string' && v.length > 0 && v.length <= 64) {
        seatedLogs[k] = v;
        count++;
      }
    }
  }

  const solvedPuzzles = Array.isArray(obj.solvedPuzzles)
    ? Array.from(new Set(obj.solvedPuzzles.filter((s): s is string => typeof s === 'string' && s.length > 0 && s.length <= 64))).slice(0, 64)
    : [];

  const brokenWalls = Array.isArray(obj.brokenWalls)
    ? Array.from(new Set(obj.brokenWalls.filter((s): s is string => typeof s === 'string' && s.length > 0 && s.length <= 64))).slice(0, 64)
    : [];

  return {
    ok: true,
    migrated,
    data: {
      schemaVersion: SAVE_SCHEMA_VERSION,
      levelId: safeLevelId,
      checkpointIndex,
      reachedCheckpoints,
      collectedCaches,
      completedLevels,
      seatedLogs,
      solvedPuzzles,
      brokenWalls,
      assistMode: obj.assistMode === true,
      totalFalls: typeof obj.totalFalls === 'number' && Number.isFinite(obj.totalFalls) && obj.totalFalls >= 0 ? Math.floor(obj.totalFalls) : 0,
      elapsedSeconds:
        typeof obj.elapsedSeconds === 'number' && Number.isFinite(obj.elapsedSeconds) && obj.elapsedSeconds >= 0
          ? obj.elapsedSeconds
          : 0,
      updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
    },
  };
}

export interface LevelValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

function isFiniteVec(v: { x: number; y: number; z: number }): boolean {
  return Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);
}

/**
 * Validates that a level meets the prompt's requirements before it can be shipped as playable:
 * valid start, route geometry, checkpoints, finish, crate reset coverage, and solo-solvable signals.
 */
export function validateLevel(level: LevelDef): LevelValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!LEVEL_CATALOG_BY_ID[level.id]) {
    errors.push(`Level ${level.id} is missing from LEVEL_CATALOG.`);
  }
  if (!isFiniteVec(level.spawn)) errors.push('Spawn coordinate is non-finite.');
  if (!isFiniteVec(level.finish.pos) || level.finish.radius <= 0) errors.push('Finish pad is invalid.');
  if (level.platforms.length < 2) errors.push('Level must contain at least 2 platforms.');
  if (level.worldId !== 'w1' && level.checkpoints.length < 10) {
    errors.push(`World 2-5 levels must contain at least 10 checkpoints (got ${level.checkpoints.length}).`);
  } else if (level.checkpoints.length < 2) {
    errors.push('Level must contain at least 2 checkpoints.');
  }
  if (level.gates.length < 2) errors.push('Level must contain at least 2 puzzle gates/bridges.');

  const isSupportedByStatic = (pt: { x: number; y: number; z: number }, maxAbove: number): boolean =>
    level.platforms.some((p) => {
      const top = p.pos.y + p.size.y / 2;
      return (
        Math.abs(pt.x - p.pos.x) <= p.size.x / 2 + 0.05 &&
        Math.abs(pt.z - p.pos.z) <= p.size.z / 2 + 0.05 &&
        pt.y >= top - 0.25 &&
        pt.y <= top + maxAbove
      );
    });

  if (!isSupportedByStatic(level.spawn, 2.5)) errors.push('Spawn point is not supported by a static platform.');
  if (!isSupportedByStatic(level.finish.pos, 1.5)) errors.push('Finish pad is not supported by a static platform.');

  // Verify unique sequential checkpoint indices and platform support
  const cpIndices = level.checkpoints.map((c) => c.index).sort((a, b) => a - b);
  for (let i = 0; i < cpIndices.length; i++) {
    if (cpIndices[i] !== i + 1) {
      errors.push(`Checkpoint indices must be sequential starting at 1 (got ${cpIndices.join(', ')}).`);
      break;
    }
  }
  for (const cp of level.checkpoints) {
    if (!isSupportedByStatic(cp.pos, 1.2)) {
      errors.push(`Checkpoint ${cp.id} (#${cp.index}) is not supported by a static platform.`);
    }
  }

  // Verify every crate has a reset pad
  const resetCovered = new Set(level.crateResetPads.flatMap((r) => r.crateIds));
  for (const crate of level.crates) {
    if (!resetCovered.has(crate.id)) {
      warnings.push(`Crate ${crate.id} has no manual reset pad.`);
    }
  }

  // Verify logs & log slots
  const logs = level.logs ?? [];
  const logSlots = level.logSlots ?? [];
  const logResetCovered = new Set((level.logResetPads ?? []).flatMap((r) => r.logIds));
  for (const log of logs) {
    if (!logResetCovered.has(log.id)) {
      errors.push(`Log ${log.id} has no manual reset pad.`);
    }
  }
  for (const slot of logSlots) {
    const hasMatch = logs.some((l) => l.notchMark === slot.requiredNotch);
    if (!hasMatch) {
      errors.push(`Log slot ${slot.id} requires notch ${slot.requiredNotch}, but no matching log exists.`);
    }
  }

  // Verify sequence puzzles
  for (const seq of level.sequencePuzzles ?? []) {
    if (seq.sequence.length === 0) {
      errors.push(`Sequence puzzle ${seq.id} has an empty target sequence.`);
    }
    for (const sym of seq.sequence) {
      if (!seq.pedestals.some((p) => p.symbol === sym)) {
        errors.push(`Sequence puzzle ${seq.id} requires symbol ${sym}, missing from pedestals.`);
      }
    }
    for (let i = 0; i < seq.pedestals.length; i++) {
      for (let j = i + 1; j < seq.pedestals.length; j++) {
        const a = seq.pedestals[i];
        const b = seq.pedestals[j];
        const dist = Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
        if (dist < 1.2) {
          errors.push(`Sequence puzzle ${seq.id} pedestals ${a.id} and ${b.id} overlap (${dist.toFixed(2)}m apart).`);
        }
      }
    }
  }

  // Verify safe paths have at least one safe tile per row
  for (const sp of level.safePaths ?? []) {
    if (sp.safePattern.length !== sp.rows || sp.rowSymbols.length !== sp.rows) {
      errors.push(`Safe path ${sp.id} row dimensions do not match safePattern.`);
      continue;
    }
    for (let r = 0; r < sp.rows; r++) {
      if (sp.rowSymbols[r].length !== sp.cols) {
        errors.push(`Safe path ${sp.id} row ${r} has ${sp.rowSymbols[r].length} cols, expected ${sp.cols}.`);
      }
      if (!sp.rowSymbols[r].includes(sp.safePattern[r])) {
        errors.push(`Safe path ${sp.id} row ${r} lacks safe symbol ${sp.safePattern[r]}.`);
      }
    }
  }

  // Verify breakable walls, reset pad wall refs, climb nets, swing ropes, water surges & multi-crate plates
  const breakableWalls = level.breakableWalls ?? [];
  const wallIds = new Set(breakableWalls.map((w) => w.id));
  for (const bw of breakableWalls) {
    if (!isFiniteVec(bw.pos) || !isFiniteVec(bw.size) || bw.size.x <= 0 || bw.size.y <= 0 || bw.size.z <= 0) {
      errors.push(`Breakable wall ${bw.id} has invalid geometry.`);
    }
  }
  for (const rp of level.crateResetPads) {
    for (const wid of rp.breakableWallIds ?? []) {
      if (!wallIds.has(wid)) {
        errors.push(`Reset pad ${rp.id} references missing breakable wall "${wid}".`);
      }
    }
  }
  for (const net of level.climbNets ?? []) {
    if (!isFiniteVec(net.pos) || net.maxY <= net.minY || net.width <= 0) {
      errors.push(`Climb net ${net.id} has invalid bounds.`);
    }
  }
  for (const rope of level.swingRopes ?? []) {
    if (!isFiniteVec(rope.pivot) || rope.length <= 0) {
      errors.push(`Swing rope ${rope.id} has invalid geometry.`);
    }
  }
  for (const surge of level.waterSurges ?? []) {
    if (!isFiniteVec(surge.pos) || surge.maxY < surge.minY || surge.period <= 0) {
      errors.push(`Water surge ${surge.id} has invalid bounds.`);
    }
  }
  for (const pl of level.plates) {
    if ((pl.requiredCrates ?? 1) > level.crates.length) {
      errors.push(`Plate ${pl.id} requires ${pl.requiredCrates} crates, but level only defines ${level.crates.length}.`);
    }
  }

  // Verify every gate's signal has enough solo-compatible triggers
  for (const gate of level.gates) {
    const plates = level.plates.filter((p) => p.signalId === gate.signalId);
    const levers = level.levers.filter((l) => l.signalId === gate.signalId);
    const slotSources = logSlots.filter((s) => s.signalId === gate.signalId).length;
    const seqSources = (level.sequencePuzzles ?? []).filter((s) => s.signalId === gate.signalId).length;
    const mirrorSources = (level.mirrorPuzzles ?? []).filter((m) => m.signalId === gate.signalId).length;
    const wallSources = breakableWalls.filter((w) => w.signalId === gate.signalId).length;
    const permanentOrTimedLevers = levers.filter((l) => l.latchSeconds === 0 || l.latchSeconds >= 5);
    const permanentPuzzleSources = slotSources + seqSources + mirrorSources + wallSources;
    const latchingPlates = plates.filter((p) => p.latchOncePressed).length;
    const nonLatchingPlates = plates.length - latchingPlates;
    const soloReq = gate.soloRequiredCount ?? gate.requiredCount;
    const totalSources = plates.length + levers.length + permanentPuzzleSources;
    if (totalSources < gate.requiredCount) {
      errors.push(`Gate ${gate.id} requires ${gate.requiredCount} triggers on ${gate.signalId}, only ${totalSources} exist.`);
    }
    const maxSoloHold =
      latchingPlates +
      Math.min(nonLatchingPlates, level.crates.length) +
      permanentOrTimedLevers.length +
      permanentPuzzleSources +
      (nonLatchingPlates > level.crates.length ? 1 : 0);
    if (maxSoloHold < soloReq) {
      errors.push(`Gate ${gate.id} may not be solo-solvable (needs ${soloReq}, maxSoloHold ${maxSoloHold}).`);
    }
    for (const lc of gate.lockConditions ?? []) {
      const exists =
        (lc.sourceType === 'plate' && level.plates.some((p) => p.id === lc.sourceId)) ||
        (lc.sourceType === 'lever' && level.levers.some((l) => l.id === lc.sourceId)) ||
        (lc.sourceType === 'sequence' && (level.sequencePuzzles ?? []).some((s) => s.id === lc.sourceId)) ||
        (lc.sourceType === 'log' && logSlots.some((s) => s.id === lc.sourceId)) ||
        (lc.sourceType === 'wall' && wallIds.has(lc.sourceId));
      if (!exists) {
        errors.push(`Gate ${gate.id} lock condition ${lc.id} references missing ${lc.sourceType} "${lc.sourceId}".`);
      }
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}
