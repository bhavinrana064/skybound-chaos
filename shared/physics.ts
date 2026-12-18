import {
  advanceSequencePuzzle,
  computeThrowVelocity,
  evaluateLogSnap,
  evaluateWaterSurge,
  getPendulumBobPos,
  getRotatingPlatformSupport,
  getSafeTileId,
  getSafeTileWorldPos,
  getSwingRopeBobPos,
  getThrowOrigin,
  isCrateThrowable,
  isCrusherHittingWall,
  normalizeDirIndex,
  traceMirrorBeam,
} from './puzzles.ts';
import {
  CRATE_HALF_SIZE,
  PLAYER_PHYSICS,
  type CharacterType,
  type CosmeticLoadout,
  type LevelDef,
  type PlayerInput,
  type SimBreakableWallState,
  type SimCrateState,
  type SimEvent,
  type SimGateState,
  type SimLeverState,
  type SimLogState,
  type SimMirrorState,
  type SimMovingPlatformState,
  type SimPendulumState,
  type SimPlateState,
  type SimPlayerState,
  type SimRotatingPlatformState,
  type SimSafeTileState,
  type SimSeesawState,
  type SimSequenceState,
  type SimSweeperState,
  type SimSwingRopeState,
  type SimWaterSurgeState,
  type SimWorldState,
  type Vec3,
  type WorldSnapshot,
} from './types.ts';

interface ColliderBox {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  carryX: number;
  carryY: number;
  carryZ: number;
  conveyorVx: number;
  conveyorVz: number;
  friction: number;
}

export function getSpawnForCheckpoint(level: LevelDef, checkpointIndex: number, slotIndex = 0): Vec3 {
  let base: Vec3 = { ...level.spawn };
  if (checkpointIndex > 0) {
    const cp = level.checkpoints.find((c) => c.index === checkpointIndex);
    if (cp) {
      base = {
        x: cp.pos.x + (cp.spawnOffset?.x ?? 0),
        y: cp.pos.y + (cp.spawnOffset?.y ?? 0.12),
        z: cp.pos.z + (cp.spawnOffset?.z ?? 0.8),
      };
    }
  }
  const offsets: ReadonlyArray<[number, number]> = [
    [0, 0],
    [-1.4, 0.7],
    [1.4, 0.7],
    [0, 1.5],
  ];
  const [ox, oz] = offsets[slotIndex % offsets.length];
  return { x: base.x + ox, y: base.y, z: base.z + oz };
}

export function createWorldState(
  level: LevelDef,
  options?: {
    assistMode?: boolean;
    checkpointIndex?: number;
    reachedCheckpoints?: number[];
    collectedCaches?: string[];
    seatedLogs?: Record<string, string>;
    solvedPuzzles?: string[];
    brokenWalls?: string[];
  },
): SimWorldState {
  const crates: Record<string, SimCrateState> = {};
  for (const c of level.crates) {
    crates[c.id] = {
      id: c.id,
      kind: c.kind,
      x: c.spawn.x,
      y: c.spawn.y,
      z: c.spawn.z,
      vx: 0,
      vy: 0,
      vz: 0,
      carriedBy: null,
      grounded: false,
      respawnTimer: 0,
    };
  }

  const movingPlatforms: Record<string, SimMovingPlatformState> = {};
  for (const mp of level.movingPlatforms) {
    const start = mp.waypoints[0];
    movingPlatforms[mp.id] = {
      id: mp.id,
      x: start.x,
      y: start.y,
      z: start.z,
      dx: 0,
      dy: 0,
      dz: 0,
      segmentIndex: 0,
      pauseTimer: 0,
      active: !mp.requiredSignal,
    };
  }

  const seesaws: Record<string, SimSeesawState> = {};
  for (const ss of level.seesaws) {
    seesaws[ss.id] = { id: ss.id, angle: 0, angularVel: 0 };
  }

  const plates: Record<string, SimPlateState> = {};
  for (const pl of level.plates) {
    plates[pl.id] = { id: pl.id, pressed: false };
  }

  const levers: Record<string, SimLeverState> = {};
  for (const lv of level.levers) {
    levers[lv.id] = { id: lv.id, active: false, remainingSeconds: 0 };
  }

  const gates: Record<string, SimGateState> = {};
  for (const g of level.gates) {
    gates[g.id] = {
      id: g.id,
      open: false,
      latchedOpen: false,
      progress: 0,
      activeCount: 0,
      requiredCount: g.requiredCount,
    };
  }

  const sweepers: Record<string, SimSweeperState> = {};
  for (const sw of level.sweepers) {
    sweepers[sw.id] = { id: sw.id, angle: 0 };
  }

  const seatedMap = options?.seatedLogs ?? {};
  const logSlotById = new Map((level.logSlots ?? []).map((s) => [s.id, s]));
  const logs: Record<string, SimLogState> = {};
  for (const l of level.logs ?? []) {
    const savedSlotId = seatedMap[l.id];
    const savedSlot = savedSlotId ? logSlotById.get(savedSlotId) : undefined;
    if (savedSlot && savedSlot.requiredNotch === l.notchMark) {
      logs[l.id] = {
        id: l.id,
        notchMark: l.notchMark,
        x: savedSlot.pos.x,
        y: savedSlot.pos.y - l.radius * 0.35,
        z: savedSlot.pos.z,
        vx: 0,
        vy: 0,
        vz: 0,
        yawQuarter: savedSlot.axis === 'z' ? 0 : 1,
        carriedBy: null,
        seatedSlotId: savedSlot.id,
        grounded: true,
        respawnTimer: 0,
        mismatchTimer: 0,
      };
    } else {
      logs[l.id] = {
        id: l.id,
        notchMark: l.notchMark,
        x: l.spawn.x,
        y: l.spawn.y,
        z: l.spawn.z,
        vx: 0,
        vy: 0,
        vz: 0,
        yawQuarter: l.initialYawQuarter ?? 0,
        carriedBy: null,
        seatedSlotId: null,
        grounded: false,
        respawnTimer: 0,
        mismatchTimer: 0,
      };
    }
  }

  const solvedSet = new Set(options?.solvedPuzzles ?? []);
  const sequences: Record<string, SimSequenceState> = {};
  for (const sq of level.sequencePuzzles ?? []) {
    const solved = solvedSet.has(sq.id);
    sequences[sq.id] = {
      id: sq.id,
      progress: solved ? sq.sequence.length : 0,
      solved,
      flashSymbol: null,
      flashTimer: 0,
      replayActive: false,
      replayStep: 0,
      replayTimer: 0,
      errorTimer: 0,
    };
  }

  const mirrors: Record<string, SimMirrorState> = {};
  for (const mp of level.mirrorPuzzles ?? []) {
    const mirrorDirs: Record<string, number> = {};
    for (const m of mp.mirrors) {
      mirrorDirs[m.id] = normalizeDirIndex(m.initialDirIndex);
    }
    const traced = traceMirrorBeam(mp, mirrorDirs);
    mirrors[mp.id] = {
      id: mp.id,
      mirrorDirs,
      solved: solvedSet.has(mp.id) || traced.solved,
      beamPoints: traced.points,
    };
  }

  const safeTiles: Record<string, SimSafeTileState> = {};
  for (const sp of level.safePaths ?? []) {
    for (let r = 0; r < sp.rows; r++) {
      const safeSym = sp.safePattern[r];
      for (let c = 0; c < sp.cols; c++) {
        const sym = sp.rowSymbols[r][c];
        const pos = getSafeTileWorldPos(sp, r, c);
        const id = getSafeTileId(sp.id, r, c);
        safeTiles[id] = {
          id,
          pathId: sp.id,
          row: r,
          col: c,
          symbol: sym,
          isSafe: sym === safeSym,
          x: pos.x,
          y: pos.y,
          z: pos.z,
          status: 'solid',
          timer: 0,
        };
      }
    }
  }

  const pendulums: Record<string, SimPendulumState> = {};
  for (const pd of level.pendulums ?? []) {
    const ang = Math.sin(pd.phase ?? 0) * pd.maxAngleRad;
    const bob = getPendulumBobPos(pd, ang);
    pendulums[pd.id] = { id: pd.id, angle: ang, bobX: bob.x, bobY: bob.y, bobZ: bob.z };
  }

  const rotatingPlatforms: Record<string, SimRotatingPlatformState> = {};
  for (const rp of level.rotatingPlatforms ?? []) {
    rotatingPlatforms[rp.id] = {
      id: rp.id,
      angle: rp.initialAngle ?? 0,
      dAngle: 0,
      active: !rp.requiredSignal,
    };
  }

  const brokenSet = new Set(options?.brokenWalls ?? []);
  const breakableWalls: Record<string, SimBreakableWallState> = {};
  for (const bw of level.breakableWalls ?? []) {
    breakableWalls[bw.id] = { id: bw.id, broken: brokenSet.has(bw.id) };
  }

  const swingRopes: Record<string, SimSwingRopeState> = {};
  for (const sr of level.swingRopes ?? []) {
    const ang = Math.sin(sr.phase ?? 0) * sr.maxAngleRad;
    const bob = getSwingRopeBobPos(sr, ang);
    swingRopes[sr.id] = {
      id: sr.id,
      angle: ang,
      angularVel: Math.cos(sr.phase ?? 0) * sr.maxAngleRad * sr.speed,
      bobX: bob.x,
      bobY: bob.y,
      bobZ: bob.z,
      riderId: null,
    };
  }

  const waterSurges: Record<string, SimWaterSurgeState> = {};
  for (const ws of level.waterSurges ?? []) {
    const init = evaluateWaterSurge(ws, 0);
    waterSurges[ws.id] = { id: ws.id, currentY: init.currentY, phase: init.phase };
  }

  const cpIdx = options?.checkpointIndex ?? 0;
  const reached = new Set<number>(options?.reachedCheckpoints ?? []);
  for (let i = 1; i <= cpIdx; i++) reached.add(i);

  return {
    levelId: level.id,
    tick: 0,
    elapsedSeconds: 0,
    assistMode: options?.assistMode === true,
    playerCountForRules: 1,
    currentCheckpointIndex: cpIdx,
    reachedCheckpoints: Array.from(reached).sort((a, b) => a - b),
    collectedCaches: [...(options?.collectedCaches ?? [])],
    signals: {},
    completed: false,
    completionTime: null,
    players: {},
    crates,
    movingPlatforms,
    seesaws,
    plates,
    levers,
    gates,
    sweepers,
    logs,
    sequences,
    mirrors,
    safeTiles,
    pendulums,
    rotatingPlatforms,
    breakableWalls,
    swingRopes,
    waterSurges,
    pings: [],
  };
}

export function addPlayerToWorld(
  state: SimWorldState,
  level: LevelDef,
  info: {
    id: string;
    displayName: string;
    characterType: CharacterType;
    color: string;
    outfitId: string;
    loadout?: CosmeticLoadout;
  },
): SimPlayerState {
  const existing = state.players[info.id];
  if (existing) {
    existing.connected = true;
    existing.displayName = info.displayName;
    existing.characterType = info.characterType;
    existing.color = info.color;
    existing.outfitId = info.outfitId;
    if (info.loadout) existing.loadout = { ...info.loadout };
    return existing;
  }
  const slot = Object.keys(state.players).length;
  const spawn = getSpawnForCheckpoint(level, state.currentCheckpointIndex, slot);
  const player: SimPlayerState = {
    id: info.id,
    displayName: info.displayName,
    characterType: info.characterType,
    color: info.color,
    outfitId: info.outfitId,
    loadout: info.loadout ? { ...info.loadout } : undefined,
    connected: true,
    x: spawn.x,
    y: spawn.y,
    z: spawn.z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: level.spawnYaw,
    grounded: false,
    groundTimer: 0,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    jumpConsumed: false,
    slipping: false,
    carryingCrateId: null,
    carryingLogId: null,
    climbingNetId: null,
    ropeId: null,
    ropeCooldown: 0,
    respawnHoldTimer: 0,
    falls: 0,
    lastAckSeq: 0,
    emote: null,
    emoteTimer: 0,
    activeTicks: 0,
    distanceMoved: 0,
    reachedFinish: false,
    knockbackTimer: 0,
    animState: 'idle',
  };
  state.players[info.id] = player;
  return player;
}

export function releaseCarriedCrate(state: SimWorldState, player: SimPlayerState, events?: SimEvent[]): void {
  if (!player.carryingCrateId) return;
  const crate = state.crates[player.carryingCrateId];
  player.carryingCrateId = null;
  if (!crate) return;
  crate.carriedBy = null;
  const forwardX = -Math.sin(player.yaw);
  const forwardZ = -Math.cos(player.yaw);
  crate.x = player.x + forwardX * (PLAYER_PHYSICS.radius + CRATE_HALF_SIZE + 0.18);
  crate.z = player.z + forwardZ * (PLAYER_PHYSICS.radius + CRATE_HALF_SIZE + 0.18);
  crate.y = player.y + CRATE_HALF_SIZE + 0.08;
  crate.vx = player.vx * 0.45 + forwardX * 1.4;
  crate.vy = Math.max(0.5, player.vy * 0.2);
  crate.vz = player.vz * 0.45 + forwardZ * 1.4;
  events?.push({ type: 'drop', playerId: player.id, crateId: crate.id });
}

export function detachPlayerTraversal(state: SimWorldState, player: SimPlayerState): void {
  player.climbingNetId = null;
  if (player.ropeId) {
    const rope = state.swingRopes[player.ropeId];
    if (rope && rope.riderId === player.id) rope.riderId = null;
    player.ropeId = null;
  }
}

export function throwCarriedCrate(
  state: SimWorldState,
  level: LevelDef,
  player: SimPlayerState,
  power: number,
  events?: SimEvent[],
): void {
  if (!player.carryingCrateId) return;
  const crate = state.crates[player.carryingCrateId];
  const def = level.crates.find((c) => c.id === player.carryingCrateId);
  if (!crate || !def || !isCrateThrowable(def)) {
    releaseCarriedCrate(state, player, events);
    return;
  }
  const clampedPower = Math.max(0, Math.min(1, Number.isFinite(power) ? power : 0.5));
  player.carryingCrateId = null;
  crate.carriedBy = null;
  const origin = getThrowOrigin(player.x, player.y, player.z, player.yaw);
  const vel = computeThrowVelocity(player.yaw, clampedPower, player.vx, player.vz);
  crate.x = origin.x;
  crate.y = origin.y;
  crate.z = origin.z;
  crate.vx = vel.x;
  crate.vy = vel.y;
  crate.vz = vel.z;
  crate.grounded = false;
  events?.push({ type: 'throw', playerId: player.id, crateId: crate.id, power: clampedPower, x: origin.x, y: origin.y, z: origin.z });
}

export function resetBreakableWalls(
  state: SimWorldState,
  level: LevelDef,
  wallIds: string[],
  events?: SimEvent[],
): void {
  const restored: string[] = [];
  let sx = 0;
  let sy = 0;
  let sz = 0;
  for (const wid of wallIds) {
    const bw = state.breakableWalls[wid];
    const def = (level.breakableWalls ?? []).find((w) => w.id === wid);
    if (!bw || !def || !bw.broken) continue;
    bw.broken = false;
    restored.push(wid);
    sx += def.pos.x;
    sy += def.pos.y;
    sz += def.pos.z;
  }
  if (restored.length > 0 && events) {
    events.push({
      type: 'wall_reset',
      wallIds: restored,
      x: sx / restored.length,
      y: sy / restored.length,
      z: sz / restored.length,
    });
  }
}

export function releaseCarriedLog(
  state: SimWorldState,
  level: LevelDef,
  player: SimPlayerState,
  allowSnap: boolean,
  events?: SimEvent[],
): void {
  if (!player.carryingLogId) return;
  const log = state.logs[player.carryingLogId];
  const logDef = (level.logs ?? []).find((l) => l.id === player.carryingLogId);
  player.carryingLogId = null;
  if (!log || !logDef) return;
  log.carriedBy = null;

  const forwardX = -Math.sin(player.yaw);
  const forwardZ = -Math.cos(player.yaw);
  const dropX = player.x + forwardX * (PLAYER_PHYSICS.radius + 1.05);
  const dropZ = player.z + forwardZ * (PLAYER_PHYSICS.radius + 1.05);
  const dropY = player.y + logDef.radius + 0.08;

  if (allowSnap && (level.logSlots?.length ?? 0) > 0) {
    const snap = evaluateLogSnap({
      log,
      dropX,
      dropY: player.y,
      dropZ,
      slots: level.logSlots ?? [],
      allLogs: Object.values(state.logs),
      assistMode: state.assistMode,
    });
    if (snap.status === 'snap') {
      log.seatedSlotId = snap.slot.id;
      log.x = snap.slot.pos.x;
      log.z = snap.slot.pos.z;
      log.y = snap.slot.pos.y - logDef.radius * 0.35;
      log.vx = 0;
      log.vy = 0;
      log.vz = 0;
      log.yawQuarter = snap.slot.axis === 'z' ? 0 : 1;
      log.grounded = true;
      log.mismatchTimer = 0;
      events?.push({
        type: 'log_placed',
        playerId: player.id,
        logId: log.id,
        slotId: snap.slot.id,
        x: snap.slot.pos.x,
        y: snap.slot.pos.y + 0.4,
        z: snap.slot.pos.z,
        notchMark: log.notchMark,
      });
      if (snap.slot.bridgeGroupId) {
        const groupSlots = (level.logSlots ?? []).filter((s) => s.bridgeGroupId === snap.slot.bridgeGroupId);
        const seatedIds = new Set(Object.values(state.logs).map((l) => l.seatedSlotId).filter(Boolean));
        if (groupSlots.length > 0 && groupSlots.every((s) => seatedIds.has(s.id))) {
          const cx = groupSlots.reduce((acc, s) => acc + s.pos.x, 0) / groupSlots.length;
          const cy = groupSlots.reduce((acc, s) => acc + s.pos.y, 0) / groupSlots.length;
          const cz = groupSlots.reduce((acc, s) => acc + s.pos.z, 0) / groupSlots.length;
          events?.push({ type: 'log_bridge_complete', bridgeGroupId: snap.slot.bridgeGroupId, x: cx, y: cy + 0.8, z: cz });
        }
      }
      return;
    }
    if (snap.status === 'mismatch') {
      // Gently set the log back at the player's safe footing so it never drops into the chasm on a wrong guess
      log.x = player.x - forwardX * 0.25;
      log.z = player.z - forwardZ * 0.25;
      log.y = player.y + logDef.radius + 0.14;
      log.vx = -forwardX * 1.1;
      log.vy = 1.6;
      log.vz = -forwardZ * 1.1;
      log.mismatchTimer = 0.9;
      events?.push({
        type: 'log_mismatch',
        playerId: player.id,
        logId: log.id,
        slotId: snap.slot.id,
        reason: snap.reason,
        x: snap.slot.pos.x,
        y: snap.slot.pos.y + 0.6,
        z: snap.slot.pos.z,
      });
      return;
    }
  }

  log.x = player.x + forwardX * (PLAYER_PHYSICS.radius + 0.65);
  log.z = player.z + forwardZ * (PLAYER_PHYSICS.radius + 0.65);
  log.y = dropY;
  log.vx = player.vx * 0.35 + forwardX * 1.0;
  log.vy = Math.max(0.4, player.vy * 0.15);
  log.vz = player.vz * 0.35 + forwardZ * 1.0;
  events?.push({ type: 'log_drop', playerId: player.id, logId: log.id });
}

export function resetLogs(
  state: SimWorldState,
  level: LevelDef,
  logIds: string[],
  triggeredBy: string | null,
  events?: SimEvent[],
  includeSeated = false,
): void {
  const resetDone: string[] = [];
  let sumX = 0;
  let sumY = 0;
  let sumZ = 0;
  for (const lid of logIds) {
    const def = (level.logs ?? []).find((l) => l.id === lid);
    const log = state.logs[lid];
    if (!def || !log) continue;
    if (log.seatedSlotId && !includeSeated) continue;
    if (log.carriedBy && state.players[log.carriedBy]) {
      state.players[log.carriedBy].carryingLogId = null;
    }
    log.carriedBy = null;
    if (includeSeated) log.seatedSlotId = null;
    log.x = def.spawn.x;
    log.y = def.spawn.y + 0.12;
    log.z = def.spawn.z;
    log.vx = 0;
    log.vy = 0;
    log.vz = 0;
    log.yawQuarter = def.initialYawQuarter ?? 0;
    log.respawnTimer = 0;
    log.mismatchTimer = 0;
    resetDone.push(lid);
    sumX += def.spawn.x;
    sumY += def.spawn.y;
    sumZ += def.spawn.z;
  }
  if (resetDone.length > 0 && events) {
    events.push({
      type: 'log_reset',
      playerId: triggeredBy,
      logIds: resetDone,
      x: sumX / resetDone.length,
      y: sumY / resetDone.length,
      z: sumZ / resetDone.length,
    });
  }
}

export function markPlayerDisconnected(state: SimWorldState, playerId: string, events?: SimEvent[], level?: LevelDef): void {
  const player = state.players[playerId];
  if (!player) return;
  releaseCarriedCrate(state, player, events);
  if (player.carryingLogId) {
    if (level) {
      releaseCarriedLog(state, level, player, false, events);
    } else {
      const log = state.logs[player.carryingLogId];
      if (log) {
        log.carriedBy = null;
        log.x = player.x;
        log.y = player.y + 0.5;
        log.z = player.z;
      }
      player.carryingLogId = null;
    }
  }
  detachPlayerTraversal(state, player);
  player.connected = false;
  player.vx = 0;
  player.vz = 0;
}

export function resetCrates(
  state: SimWorldState,
  level: LevelDef,
  crateIds: string[],
  triggeredBy: string | null,
  events?: SimEvent[],
): void {
  const resetDone: string[] = [];
  let sumX = 0;
  let sumY = 0;
  let sumZ = 0;
  for (const cid of crateIds) {
    const def = level.crates.find((c) => c.id === cid);
    const crate = state.crates[cid];
    if (!def || !crate) continue;
    if (crate.carriedBy && state.players[crate.carriedBy]) {
      state.players[crate.carriedBy].carryingCrateId = null;
    }
    crate.carriedBy = null;
    crate.x = def.spawn.x;
    crate.y = def.spawn.y + 0.1;
    crate.z = def.spawn.z;
    crate.vx = 0;
    crate.vy = 0;
    crate.vz = 0;
    crate.respawnTimer = 0;
    resetDone.push(cid);
    sumX += def.spawn.x;
    sumY += def.spawn.y;
    sumZ += def.spawn.z;
  }
  if (resetDone.length > 0 && events) {
    events.push({
      type: 'crate_reset',
      playerId: triggeredBy,
      crateIds: resetDone,
      x: sumX / resetDone.length,
      y: sumY / resetDone.length,
      z: sumZ / resetDone.length,
    });
  }
}

function buildColliders(level: LevelDef, state: SimWorldState): ColliderBox[] {
  const boxes: ColliderBox[] = [];

  for (const p of level.platforms) {
    boxes.push({
      id: p.id,
      minX: p.pos.x - p.size.x / 2,
      maxX: p.pos.x + p.size.x / 2,
      minY: p.pos.y - p.size.y / 2,
      maxY: p.pos.y + p.size.y / 2,
      minZ: p.pos.z - p.size.z / 2,
      maxZ: p.pos.z + p.size.z / 2,
      carryX: 0,
      carryY: 0,
      carryZ: 0,
      conveyorVx: 0,
      conveyorVz: 0,
      friction: p.friction ?? 1,
    });
  }

  for (const mpDef of level.movingPlatforms) {
    const mp = state.movingPlatforms[mpDef.id];
    boxes.push({
      id: mpDef.id,
      minX: mp.x - mpDef.size.x / 2,
      maxX: mp.x + mpDef.size.x / 2,
      minY: mp.y - mpDef.size.y / 2,
      maxY: mp.y + mpDef.size.y / 2,
      minZ: mp.z - mpDef.size.z / 2,
      maxZ: mp.z + mpDef.size.z / 2,
      carryX: mp.dx,
      carryY: mp.dy,
      carryZ: mp.dz,
      conveyorVx: 0,
      conveyorVz: 0,
      friction: 1,
    });
  }

  for (const c of level.conveyors) {
    boxes.push({
      id: c.id,
      minX: c.pos.x - c.size.x / 2,
      maxX: c.pos.x + c.size.x / 2,
      minY: c.pos.y - c.size.y / 2,
      maxY: c.pos.y + c.size.y / 2,
      minZ: c.pos.z - c.size.z / 2,
      maxZ: c.pos.z + c.size.z / 2,
      carryX: 0,
      carryY: 0,
      carryZ: 0,
      conveyorVx: c.dirX * c.speed,
      conveyorVz: c.dirZ * c.speed,
      friction: 0.75,
    });
  }

  for (const gDef of level.gates) {
    const g = state.gates[gDef.id];
    if (gDef.kind === 'bridge') {
      if (g.progress < 0.08) continue;
      const sx = gDef.retractAxis === 'x' ? gDef.size.x * g.progress : gDef.size.x;
      const sz = gDef.retractAxis === 'z' ? gDef.size.z * g.progress : gDef.size.z;
      boxes.push({
        id: gDef.id,
        minX: gDef.pos.x - sx / 2,
        maxX: gDef.pos.x + sx / 2,
        minY: gDef.pos.y - gDef.size.y / 2,
        maxY: gDef.pos.y + gDef.size.y / 2,
        minZ: gDef.pos.z - sz / 2,
        maxZ: gDef.pos.z + sz / 2,
        carryX: 0,
        carryY: 0,
        carryZ: 0,
        conveyorVx: 0,
        conveyorVz: 0,
        friction: 1,
      });
    } else {
      const ox = (gDef.openOffset?.x ?? 0) * g.progress;
      const oy = (gDef.openOffset?.y ?? gDef.size.y + 0.5) * g.progress;
      const oz = (gDef.openOffset?.z ?? 0) * g.progress;
      if (g.progress > 0.92) continue;
      boxes.push({
        id: gDef.id,
        minX: gDef.pos.x + ox - gDef.size.x / 2,
        maxX: gDef.pos.x + ox + gDef.size.x / 2,
        minY: gDef.pos.y + oy - gDef.size.y / 2,
        maxY: gDef.pos.y + oy + gDef.size.y / 2,
        minZ: gDef.pos.z + oz - gDef.size.z / 2,
        maxZ: gDef.pos.z + oz + gDef.size.z / 2,
        carryX: 0,
        carryY: 0,
        carryZ: 0,
        conveyorVx: 0,
        conveyorVz: 0,
        friction: 1,
      });
    }
  }

  // Seated wooden-log bridge slots act as solid walkable deck planks
  const occupiedSlots = new Set(Object.values(state.logs).map((l) => l.seatedSlotId).filter(Boolean));
  for (const slot of level.logSlots ?? []) {
    if (!occupiedSlots.has(slot.id)) continue;
    const sx = (slot.axis === 'x' ? slot.length : slot.width) + 0.16;
    const sz = (slot.axis === 'z' ? slot.length : slot.width) + 0.16;
    boxes.push({
      id: `logslot:${slot.id}`,
      minX: slot.pos.x - sx / 2,
      maxX: slot.pos.x + sx / 2,
      minY: slot.pos.y - 0.65,
      maxY: slot.pos.y,
      minZ: slot.pos.z - sz / 2,
      maxZ: slot.pos.z + sz / 2,
      carryX: 0,
      carryY: 0,
      carryZ: 0,
      conveyorVx: 0,
      conveyorVz: 0,
      friction: 0.95,
    });
  }

  // Non-dropped safe-path puzzle tiles
  for (const sp of level.safePaths ?? []) {
    const half = sp.tileSize / 2;
    for (let r = 0; r < sp.rows; r++) {
      for (let c = 0; c < sp.cols; c++) {
        const tile = state.safeTiles[getSafeTileId(sp.id, r, c)];
        if (!tile || tile.status === 'dropped') continue;
        boxes.push({
          id: `tile:${tile.id}`,
          minX: tile.x - half,
          maxX: tile.x + half,
          minY: tile.y - 0.42,
          maxY: tile.y,
          minZ: tile.z - half,
          maxZ: tile.z + half,
          carryX: 0,
          carryY: 0,
          carryZ: 0,
          conveyorVx: 0,
          conveyorVz: 0,
          friction: 0.95,
        });
      }
    }
  }

  // Intact crane-breakable barricade walls
  for (const bw of level.breakableWalls ?? []) {
    if (state.breakableWalls[bw.id]?.broken) continue;
    boxes.push({
      id: `bw:${bw.id}`,
      minX: bw.pos.x - bw.size.x / 2,
      maxX: bw.pos.x + bw.size.x / 2,
      minY: bw.pos.y - bw.size.y / 2,
      maxY: bw.pos.y + bw.size.y / 2,
      minZ: bw.pos.z - bw.size.z / 2,
      maxZ: bw.pos.z + bw.size.z / 2,
      carryX: 0,
      carryY: 0,
      carryZ: 0,
      conveyorVx: 0,
      conveyorVz: 0,
      friction: 1,
    });
  }

  return boxes;
}

function getSeesawSupportY(
  level: LevelDef,
  state: SimWorldState,
  x: number,
  z: number,
  radius: number,
  currentFeetY: number,
): number | null {
  let best: number | null = null;
  for (const def of level.seesaws) {
    const ss = state.seesaws[def.id];
    const halfLen = def.length / 2;
    const halfW = def.width / 2;
    const localAlong = def.axis === 'z' ? z - def.pivot.z : x - def.pivot.x;
    const localCross = def.axis === 'z' ? x - def.pivot.x : z - def.pivot.z;
    if (Math.abs(localAlong) > halfLen + radius * 0.65) continue;
    if (Math.abs(localCross) > halfW + radius * 0.65) continue;
    // Note: in Three.js, rotating around X by +angle maps (0, 0, z) -> y = -z*sin(angle);
    // rotating around Z by +angle maps (x, 0, 0) -> y = +x*sin(angle).
    // We define yOffset = localAlong * Math.sin(ss.angle) consistently and mirror in renderer.
    const surfaceY = def.pivot.y + def.thickness / 2 + localAlong * Math.sin(ss.angle);
    if (currentFeetY >= surfaceY - 0.65 && (best === null || surfaceY > best)) {
      best = surfaceY;
    }
  }
  return best;
}

function resolveCircleBoxesHorizontal(
  x: number,
  yBottom: number,
  z: number,
  radius: number,
  height: number,
  boxes: ColliderBox[],
): { x: number; z: number } {
  let rx = x;
  let rz = z;
  for (const b of boxes) {
    if (yBottom >= b.maxY - 0.14 || yBottom + height <= b.minY + 0.05) continue;
    const closestX = Math.max(b.minX, Math.min(rx, b.maxX));
    const closestZ = Math.max(b.minZ, Math.min(rz, b.maxZ));
    const dx = rx - closestX;
    const dz = rz - closestZ;
    const distSq = dx * dx + dz * dz;
    if (distSq < radius * radius) {
      if (distSq > 1e-8) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        rx += (dx / dist) * push;
        rz += (dz / dist) * push;
      } else {
        const penLeft = Math.abs(rx - b.minX);
        const penRight = Math.abs(b.maxX - rx);
        const penFront = Math.abs(b.maxZ - rz);
        const penBack = Math.abs(rz - b.minZ);
        const minPen = Math.min(penLeft, penRight, penFront, penBack);
        if (minPen === penLeft) rx = b.minX - radius;
        else if (minPen === penRight) rx = b.maxX + radius;
        else if (minPen === penBack) rz = b.minZ - radius;
        else rz = b.maxZ + radius;
      }
    }
  }
  return { x: rx, z: rz };
}

function wrapAngle(a: number): number {
  let r = (a + Math.PI) % (Math.PI * 2);
  if (r < 0) r += Math.PI * 2;
  return r - Math.PI;
}

function dampAngle(current: number, target: number, rate: number, dt: number): number {
  const diff = wrapAngle(target - current);
  return current + diff * (1 - Math.exp(-rate * dt));
}

export function stepWorld(
  state: SimWorldState,
  level: LevelDef,
  inputs: Record<string, PlayerInput | undefined>,
  dt: number,
): SimEvent[] {
  const events: SimEvent[] = [];
  if (state.completed) {
    // Tick celebration emotes & pings gently
    for (const p of Object.values(state.players)) {
      p.animState = 'celebrate';
      if (p.emoteTimer > 0) {
        p.emoteTimer = Math.max(0, p.emoteTimer - dt);
        if (p.emoteTimer === 0) p.emote = null;
      }
    }
    state.pings = state.pings.filter((pg) => {
      pg.ttl -= dt;
      return pg.ttl > 0;
    });
    return events;
  }

  state.tick += 1;
  state.elapsedSeconds += dt;
  const gravity = PLAYER_PHYSICS.gravity * (level.gravityMultiplier ?? 1);
  const connectedPlayers = Object.values(state.players).filter((p) => p.connected);
  state.playerCountForRules = Math.max(1, connectedPlayers.length);

  // 1. Decay world pings
  if (state.pings.length > 0) {
    state.pings = state.pings.filter((pg) => {
      pg.ttl -= dt;
      return pg.ttl > 0;
    });
  }

  // 2. Tick timed levers
  for (const lvDef of level.levers) {
    const lv = state.levers[lvDef.id];
    if (lv.active && lvDef.latchSeconds > 0) {
      const bonus = state.assistMode ? 1.45 : 1;
      lv.remainingSeconds = Math.max(0, lv.remainingSeconds - dt / bonus);
      if (lv.remainingSeconds <= 0) {
        lv.active = false;
        events.push({ type: 'lever_toggle', playerId: '', leverId: lv.id, active: false, label: lvDef.label });
      }
    }
  }

  // 3. Recompute signals from plates + levers
  const signals: Record<string, number> = {};
  for (const plDef of level.plates) {
    const pl = state.plates[plDef.id];
    const reqCrates = plDef.requiredCrates ?? 1;
    const isCatch =
      plDef.visual === 'basket' ||
      plDef.visual === 'socket' ||
      plDef.visual === 'switch' ||
      plDef.visual === 'float_switch';
    let pressed = Boolean(pl.latched);
    let crateCount = 0;
    const crateRad = plDef.radius + (isCatch ? 0.55 : 0.25);
    const crateDy = isCatch ? 1.15 : 0.55;
    for (const c of Object.values(state.crates)) {
      if (c.carriedBy || c.respawnTimer > 0) continue;
      const dx = c.x - plDef.pos.x;
      const dz = c.z - plDef.pos.z;
      const bottom = c.y - CRATE_HALF_SIZE;
      if (
        dx * dx + dz * dz <= crateRad * crateRad &&
        (Math.abs(bottom - plDef.pos.y) <= crateDy || (isCatch && Math.abs(c.y - (plDef.pos.y + 0.45)) <= crateDy))
      ) {
        crateCount += 1;
      }
    }
    pl.crateCount = crateCount;
    if (!pressed && crateCount >= reqCrates) {
      pressed = true;
    }
    if (!pressed && !plDef.crateOnly && reqCrates <= 1) {
      for (const p of connectedPlayers) {
        const dx = p.x - plDef.pos.x;
        const dz = p.z - plDef.pos.z;
        if (dx * dx + dz * dz <= (plDef.radius + 0.15) ** 2 && Math.abs(p.y - plDef.pos.y) <= 0.7) {
          pressed = true;
          break;
        }
      }
    }
    if (pressed && plDef.latchOncePressed) {
      pl.latched = true;
    }
    if (pressed !== pl.pressed) {
      pl.pressed = pressed;
      events.push({ type: 'plate_change', plateId: pl.id, pressed });
    }
    if (pressed) signals[plDef.signalId] = (signals[plDef.signalId] ?? 0) + 1;
  }
  for (const lvDef of level.levers) {
    if (state.levers[lvDef.id].active) {
      signals[lvDef.signalId] = (signals[lvDef.signalId] ?? 0) + 1;
    }
  }
  const seatedSlots = new Set(Object.values(state.logs).map((l) => l.seatedSlotId).filter(Boolean));
  for (const slot of level.logSlots ?? []) {
    if (slot.signalId && seatedSlots.has(slot.id)) {
      signals[slot.signalId] = (signals[slot.signalId] ?? 0) + 1;
    }
  }
  for (const sqDef of level.sequencePuzzles ?? []) {
    if (state.sequences[sqDef.id]?.solved) {
      signals[sqDef.signalId] = (signals[sqDef.signalId] ?? 0) + 1;
    }
  }
  for (const mpDef of level.mirrorPuzzles ?? []) {
    if (state.mirrors[mpDef.id]?.solved) {
      signals[mpDef.signalId] = (signals[mpDef.signalId] ?? 0) + 1;
    }
  }
  for (const bwDef of level.breakableWalls ?? []) {
    if (bwDef.signalId && state.breakableWalls[bwDef.id]?.broken) {
      signals[bwDef.signalId] = (signals[bwDef.signalId] ?? 0) + 1;
    }
  }
  state.signals = signals;

  // 4. Update gates/bridges
  for (const gDef of level.gates) {
    const g = state.gates[gDef.id];
    const req = state.playerCountForRules === 1 ? (gDef.soloRequiredCount ?? gDef.requiredCount) : gDef.requiredCount;
    const count = signals[gDef.signalId] ?? 0;
    g.requiredCount = req;
    g.activeCount = count;
    const met = count >= req;
    if (met && gDef.stayOpenOnceSolved) g.latchedOpen = true;
    const nextOpen = g.latchedOpen || met;
    if (nextOpen !== g.open) {
      g.open = nextOpen;
      events.push({ type: 'gate_change', gateId: g.id, open: nextOpen, kind: gDef.kind });
    }
    const target = g.open ? 1 : 0;
    const speed = gDef.kind === 'bridge' ? 2.4 : 3.0;
    if (g.progress < target) g.progress = Math.min(target, g.progress + speed * dt);
    else if (g.progress > target) g.progress = Math.max(target, g.progress - speed * dt);
  }

  // 5. Update moving platforms (loop or toggle) & heavy crusher wall impacts
  for (const mpDef of level.movingPlatforms) {
    const mp = state.movingPlatforms[mpDef.id];
    mp.dx = 0;
    mp.dy = 0;
    mp.dz = 0;
    const reqCount = mpDef.requiredCount ?? 1;
    mp.active = !mpDef.requiredSignal || (signals[mpDef.requiredSignal] ?? 0) >= reqCount;
    if (mpDef.waypoints.length < 2) continue;

    if (mpDef.mode === 'toggle') {
      const target = mp.active ? mpDef.waypoints[1] : mpDef.waypoints[0];
      const tx = target.x - mp.x;
      const ty = target.y - mp.y;
      const tz = target.z - mp.z;
      const dist = Math.hypot(tx, ty, tz);
      const step = mpDef.speed * (state.assistMode && !mpDef.isHeavyCrusher ? 0.85 : 1) * dt;
      if (dist <= step || dist < 1e-4) {
        mp.dx = target.x - mp.x;
        mp.dy = target.y - mp.y;
        mp.dz = target.z - mp.z;
        mp.x = target.x;
        mp.y = target.y;
        mp.z = target.z;
      } else {
        mp.dx = (tx / dist) * step;
        mp.dy = (ty / dist) * step;
        mp.dz = (tz / dist) * step;
        mp.x += mp.dx;
        mp.y += mp.dy;
        mp.z += mp.dz;
      }
    } else {
      if (!mp.active) continue;
      if (mp.pauseTimer > 0) {
        mp.pauseTimer = Math.max(0, mp.pauseTimer - dt);
        continue;
      }
      const nextIdx = (mp.segmentIndex + 1) % mpDef.waypoints.length;
      const target = mpDef.waypoints[nextIdx];
      const tx = target.x - mp.x;
      const ty = target.y - mp.y;
      const tz = target.z - mp.z;
      const dist = Math.hypot(tx, ty, tz);
      const step = mpDef.speed * (state.assistMode ? 0.8 : 1) * dt;
      if (dist <= step || dist < 1e-4) {
        mp.dx = target.x - mp.x;
        mp.dy = target.y - mp.y;
        mp.dz = target.z - mp.z;
        mp.x = target.x;
        mp.y = target.y;
        mp.z = target.z;
        mp.segmentIndex = nextIdx;
        mp.pauseTimer = mpDef.pauseSeconds * (state.assistMode ? 1.25 : 1);
      } else {
        mp.dx = (tx / dist) * step;
        mp.dy = (ty / dist) * step;
        mp.dz = (tz / dist) * step;
        mp.x += mp.dx;
        mp.y += mp.dy;
        mp.z += mp.dz;
      }
    }

    if (mpDef.isHeavyCrusher && (level.breakableWalls?.length ?? 0) > 0 && dt > 1e-6) {
      const speed = Math.hypot(mp.dx, mp.dy, mp.dz) / dt;
      const box = {
        minX: mp.x - mpDef.size.x / 2,
        maxX: mp.x + mpDef.size.x / 2,
        minY: mp.y - mpDef.size.y / 2,
        maxY: mp.y + mpDef.size.y / 2,
        minZ: mp.z - mpDef.size.z / 2,
        maxZ: mp.z + mpDef.size.z / 2,
      };
      for (const bwDef of level.breakableWalls ?? []) {
        const bw = state.breakableWalls[bwDef.id];
        if (!bw || bw.broken) continue;
        if (isCrusherHittingWall(bwDef, box, speed)) {
          bw.broken = true;
          events.push({ type: 'wall_broken', wallId: bwDef.id, x: bwDef.pos.x, y: bwDef.pos.y, z: bwDef.pos.z });
        }
      }
    }
  }

  // 6. Update seesaws based on player & crate torque
  for (const def of level.seesaws) {
    const ss = state.seesaws[def.id];
    const stabilized =
      Boolean(def.stabilizeSignal) &&
      (signals[def.stabilizeSignal!] ?? 0) >= (def.stabilizeRequiredCount ?? 1);
    let torque = stabilized ? 0 : (def.restBias ?? 0);
    const halfLen = def.length / 2;
    const halfW = def.width / 2;
    if (!stabilized) {
      for (const p of connectedPlayers) {
        const along = def.axis === 'z' ? p.z - def.pivot.z : p.x - def.pivot.x;
        const cross = def.axis === 'z' ? p.x - def.pivot.x : p.z - def.pivot.z;
        if (Math.abs(along) <= halfLen && Math.abs(cross) <= halfW + 0.3 && Math.abs(p.y - def.pivot.y) <= 2.4) {
          // Weight on positive `along` dips positive end downward -> negative angle
          torque -= (along / halfLen) * 1.15;
        }
      }
      for (const c of Object.values(state.crates)) {
        if (c.carriedBy) continue;
        const along = def.axis === 'z' ? c.z - def.pivot.z : c.x - def.pivot.x;
        const cross = def.axis === 'z' ? c.x - def.pivot.x : c.z - def.pivot.z;
        if (Math.abs(along) <= halfLen && Math.abs(cross) <= halfW + 0.3 && Math.abs(c.y - def.pivot.y) <= 2.6) {
          torque -= (along / halfLen) * (c.kind === 'heavy' ? 1.3 : 0.75);
        }
      }
    }
    const springK = stabilized ? 14 : (def.springK ?? 4.2);
    const damping = stabilized ? 7.5 : 5.4;
    const angularAcc = torque * 2.1 - ss.angle * springK - ss.angularVel * damping;
    ss.angularVel += angularAcc * dt;
    ss.angle += ss.angularVel * dt;
    if (ss.angle > def.maxAngleRad) {
      ss.angle = def.maxAngleRad;
      if (ss.angularVel > 0) ss.angularVel = 0;
    } else if (ss.angle < -def.maxAngleRad) {
      ss.angle = -def.maxAngleRad;
      if (ss.angularVel < 0) ss.angularVel = 0;
    }
  }

  // 7. Update sweepers, pendulums, swing ropes, water surges, rotating platforms, sequence timers & safe tiles
  const sweeperSpeedMult = state.assistMode ? 0.62 : 1;
  for (const swDef of level.sweepers) {
    state.sweepers[swDef.id].angle += swDef.angularSpeed * sweeperSpeedMult * dt;
  }

  for (const pdDef of level.pendulums ?? []) {
    const pd = state.pendulums[pdDef.id];
    pd.angle = Math.sin(state.elapsedSeconds * pdDef.speed * sweeperSpeedMult + (pdDef.phase ?? 0)) * pdDef.maxAngleRad;
    const bob = getPendulumBobPos(pdDef, pd.angle);
    pd.bobX = bob.x;
    pd.bobY = bob.y;
    pd.bobZ = bob.z;
  }

  for (const srDef of level.swingRopes ?? []) {
    const sr = state.swingRopes[srDef.id];
    const phase = state.elapsedSeconds * srDef.speed * (state.assistMode ? 0.82 : 1) + (srDef.phase ?? 0);
    const amp = sr.riderId ? srDef.maxAngleRad * 1.12 : srDef.maxAngleRad;
    sr.angle = Math.sin(phase) * amp;
    sr.angularVel = Math.cos(phase) * amp * srDef.speed;
    const bob = getSwingRopeBobPos(srDef, sr.angle);
    sr.bobX = bob.x;
    sr.bobY = bob.y;
    sr.bobZ = bob.z;
  }

  for (const wsDef of level.waterSurges ?? []) {
    const ws = state.waterSurges[wsDef.id];
    const effPeriod = state.assistMode ? wsDef.period * 1.25 : wsDef.period;
    const evalRes = evaluateWaterSurge({ ...wsDef, period: effPeriod }, state.elapsedSeconds);
    ws.currentY = evalRes.currentY;
    ws.phase = evalRes.phase;
  }

  for (const rpDef of level.rotatingPlatforms ?? []) {
    const rp = state.rotatingPlatforms[rpDef.id];
    rp.active = !rpDef.requiredSignal || (signals[rpDef.requiredSignal] ?? 0) > 0;
    rp.dAngle = rp.active ? rpDef.angularSpeed * (state.assistMode ? 0.72 : 1) * dt : 0;
    rp.angle += rp.dAngle;
  }

  for (const sqDef of level.sequencePuzzles ?? []) {
    const sq = state.sequences[sqDef.id];
    if (sq.errorTimer > 0) sq.errorTimer = Math.max(0, sq.errorTimer - dt);
    if (sq.flashTimer > 0) {
      sq.flashTimer = Math.max(0, sq.flashTimer - dt);
      if (sq.flashTimer === 0 && !sq.replayActive) sq.flashSymbol = null;
    }
    if (sq.replayActive) {
      sq.replayTimer -= dt;
      if (sq.replayTimer <= 0) {
        if (sq.replayStep < sqDef.sequence.length) {
          sq.flashSymbol = sqDef.sequence[sq.replayStep];
          sq.flashTimer = 0.62;
          sq.replayStep += 1;
          sq.replayTimer = 0.85;
        } else {
          sq.replayActive = false;
          sq.flashSymbol = null;
        }
      }
    }
  }

  for (const tile of Object.values(state.safeTiles)) {
    if (tile.status === 'shaking') {
      tile.timer -= dt;
      if (tile.timer <= 0) {
        tile.status = 'dropped';
        tile.timer = 2.6;
        events.push({ type: 'safe_tile_drop', tileId: tile.id, x: tile.x, y: tile.y, z: tile.z });
      }
    } else if (tile.status === 'dropped') {
      tile.timer -= dt;
      if (tile.timer <= 0) {
        tile.status = 'solid';
        tile.timer = 0;
      }
    }
  }

  const staticBoxes = buildColliders(level, state);

  // 8. Step uncarried crates (so they can also act as step-on boxes!)
  const crateList = Object.values(state.crates);
  for (const c of crateList) {
    if (c.carriedBy) continue;
    if (c.respawnTimer > 0) {
      c.respawnTimer -= dt;
      if (c.respawnTimer <= 0) {
        resetCrates(state, level, [c.id], null, events);
      }
      continue;
    }

    // Wind fans lift crates & apply optional horizontal sea gusts
    for (const fan of level.windFans) {
      if (fan.requiredSignal && (signals[fan.requiredSignal] ?? 0) === 0) continue;
      const dx = c.x - fan.pos.x;
      const dz = c.z - fan.pos.z;
      if (dx * dx + dz * dz <= fan.radius * fan.radius && c.y >= fan.pos.y - 0.5 && c.y <= fan.pos.y + fan.height) {
        const liftMult = c.kind === 'heavy' ? 0.62 : 0.92;
        if (fan.liftAccel) c.vy += fan.liftAccel * liftMult * dt;
        if (fan.pushAccel && (!fan.affectsLightOnly || c.kind === 'wood')) {
          const pushMult = c.kind === 'heavy' ? 0.22 : 1.0;
          c.vx += (fan.dirX ?? 0) * fan.pushAccel * pushMult * dt;
          c.vz += (fan.dirZ ?? 0) * fan.pushAccel * pushMult * dt;
        }
      }
    }

    c.vy = Math.max(-PLAYER_PHYSICS.maxFallSpeed, c.vy - gravity * dt);
    const prevBottom = c.y - CRATE_HALF_SIZE;
    c.x += c.vx * dt;
    c.z += c.vz * dt;

    const horiz = resolveCircleBoxesHorizontal(c.x, prevBottom + 0.08, c.z, CRATE_HALF_SIZE, CRATE_HALF_SIZE * 2, staticBoxes);
    c.x = horiz.x;
    c.z = horiz.z;

    c.y += c.vy * dt;
    c.grounded = false;
    let convVx = 0;
    let convVz = 0;

    for (const b of staticBoxes) {
      if (c.x + CRATE_HALF_SIZE <= b.minX || c.x - CRATE_HALF_SIZE >= b.maxX) continue;
      if (c.z + CRATE_HALF_SIZE <= b.minZ || c.z - CRATE_HALF_SIZE >= b.maxZ) continue;
      const newBottom = c.y - CRATE_HALF_SIZE;
      if (prevBottom >= b.maxY - 0.25 && newBottom <= b.maxY && c.vy <= 0.1) {
        c.y = b.maxY + CRATE_HALF_SIZE;
        c.vy = 0;
        c.grounded = true;
        c.x += b.carryX;
        c.y += b.carryY;
        c.z += b.carryZ;
        convVx = b.conveyorVx;
        convVz = b.conveyorVz;
      }
    }

    // Crate resting on seesaw
    const ssY = getSeesawSupportY(level, state, c.x, c.z, CRATE_HALF_SIZE, prevBottom);
    if (ssY !== null && c.y - CRATE_HALF_SIZE <= ssY && c.vy <= 1.0) {
      c.y = ssY + CRATE_HALF_SIZE;
      c.vy = 0;
      c.grounded = true;
    }

    // Crate stacking on other crates
    for (const other of crateList) {
      if (other.id === c.id || other.carriedBy) continue;
      const overlapX = CRATE_HALF_SIZE * 2 - Math.abs(c.x - other.x);
      const overlapZ = CRATE_HALF_SIZE * 2 - Math.abs(c.z - other.z);
      if (overlapX > 0.08 && overlapZ > 0.08) {
        const otherTop = other.y + CRATE_HALF_SIZE;
        if (prevBottom >= otherTop - 0.25 && c.y - CRATE_HALF_SIZE <= otherTop && c.vy <= 0) {
          c.y = otherTop + CRATE_HALF_SIZE;
          c.vy = 0;
          c.grounded = true;
        }
      }
    }

    if (c.grounded) {
      if (Math.abs(convVx) > 0.01 || Math.abs(convVz) > 0.01) {
        c.vx += (convVx - c.vx) * Math.min(1, 10 * dt);
        c.vz += (convVz - c.vz) * Math.min(1, 10 * dt);
      } else {
        const damp = Math.exp(-10 * dt);
        c.vx *= damp;
        c.vz *= damp;
      }
    } else {
      const damp = Math.exp(-1.5 * dt);
      c.vx *= damp;
      c.vz *= damp;
    }

    // Gentle catch settle when a thrown prop lands inside a basket/socket/switch plate
    if (c.grounded) {
      for (const plDef of level.plates) {
        if (plDef.visual !== 'basket' && plDef.visual !== 'socket' && plDef.visual !== 'switch' && plDef.visual !== 'float_switch') {
          continue;
        }
        const dx = c.x - plDef.pos.x;
        const dz = c.z - plDef.pos.z;
        if (dx * dx + dz * dz <= (plDef.radius + 0.35) ** 2 && Math.abs(c.y - CRATE_HALF_SIZE - plDef.pos.y) <= 1.05) {
          c.vx *= 0.4;
          c.vz *= 0.4;
        }
      }
    }

    const cDef = level.crates.find((cd) => cd.id === c.id);
    const maxRoam = cDef?.maxRoamRadius ?? 60;
    const roamDist = cDef ? Math.hypot(c.x - cDef.spawn.x, c.z - cDef.spawn.z) : 0;
    if (c.y < level.killY || roamDist > maxRoam) {
      c.respawnTimer = 0.95;
    }
  }

  // 8b. Step uncarried, unseated wooden logs
  const logList = Object.values(state.logs);
  for (const log of logList) {
    if (log.mismatchTimer > 0) log.mismatchTimer = Math.max(0, log.mismatchTimer - dt);
    if (log.carriedBy || log.seatedSlotId) continue;
    const logDef = (level.logs ?? []).find((l) => l.id === log.id);
    if (!logDef) continue;
    if (log.respawnTimer > 0) {
      log.respawnTimer -= dt;
      if (log.respawnTimer <= 0) {
        resetLogs(state, level, [log.id], null, events, false);
      }
      continue;
    }
    log.vy = Math.max(-PLAYER_PHYSICS.maxFallSpeed, log.vy - gravity * dt);
    const prevBottom = log.y - logDef.radius;
    log.x += log.vx * dt;
    log.z += log.vz * dt;
    const horiz = resolveCircleBoxesHorizontal(log.x, prevBottom + 0.08, log.z, logDef.radius * 0.95, logDef.radius * 2, staticBoxes);
    log.x = horiz.x;
    log.z = horiz.z;
    log.y += log.vy * dt;
    log.grounded = false;
    for (const b of staticBoxes) {
      if (log.x + logDef.radius <= b.minX || log.x - logDef.radius >= b.maxX) continue;
      if (log.z + logDef.radius <= b.minZ || log.z - logDef.radius >= b.maxZ) continue;
      if (prevBottom >= b.maxY - 0.3 && log.y - logDef.radius <= b.maxY && log.vy <= 0.1) {
        log.y = b.maxY + logDef.radius;
        log.vy = 0;
        log.grounded = true;
        log.x += b.carryX + b.conveyorVx * dt;
        log.y += b.carryY;
        log.z += b.carryZ + b.conveyorVz * dt;
      }
    }
    const damp = Math.exp((log.grounded ? -10 : -1.5) * dt);
    log.vx *= damp;
    log.vz *= damp;
    if (log.y < level.killY) {
      log.respawnTimer = 0.85;
    }
  }

  // Build dynamic crate boxes for players to stand on (stacking)
  const crateBoxes: ColliderBox[] = crateList
    .filter((c) => !c.carriedBy && c.respawnTimer <= 0)
    .map((c) => ({
      id: `crate:${c.id}`,
      minX: c.x - CRATE_HALF_SIZE,
      maxX: c.x + CRATE_HALF_SIZE,
      minY: c.y - CRATE_HALF_SIZE,
      maxY: c.y + CRATE_HALF_SIZE,
      minZ: c.z - CRATE_HALF_SIZE,
      maxZ: c.z + CRATE_HALF_SIZE,
      carryX: 0,
      carryY: 0,
      carryZ: 0,
      conveyorVx: 0,
      conveyorVz: 0,
      friction: 0.9,
    }));

  const playerIds = Object.keys(state.players).sort();

  // 9. Step each connected player
  for (let pIdx = 0; pIdx < playerIds.length; pIdx++) {
    const p = state.players[playerIds[pIdx]];
    if (!p.connected) continue;
    const inp = inputs[p.id];
    if (inp) {
      p.lastAckSeq = Math.max(p.lastAckSeq, inp.seq);
    }

    const prevX = p.x;
    const prevY = p.y;
    const prevZ = p.z;
    const wasGrounded = p.grounded;
    const preLandVy = p.vy;

    if (p.emoteTimer > 0) {
      p.emoteTimer = Math.max(0, p.emoteTimer - dt);
      if (p.emoteTimer === 0) p.emote = null;
    }
    if (p.knockbackTimer > 0) {
      p.knockbackTimer = Math.max(0, p.knockbackTimer - dt);
    }
    if ((p.ropeCooldown ?? 0) > 0) {
      p.ropeCooldown = Math.max(0, (p.ropeCooldown ?? 0) - dt);
    }

    // Hold-R respawn with anti-accidental-tap duration
    if (inp?.respawnHeld) {
      p.respawnHoldTimer += dt;
      if (p.respawnHoldTimer >= PLAYER_PHYSICS.respawnHoldSeconds) {
        p.respawnHoldTimer = 0;
        detachPlayerTraversal(state, p);
        releaseCarriedCrate(state, p, events);
        releaseCarriedLog(state, level, p, false, events);
        const sp = getSpawnForCheckpoint(level, state.currentCheckpointIndex, pIdx);
        p.x = sp.x;
        p.y = sp.y;
        p.z = sp.z;
        p.vx = 0;
        p.vy = 0;
        p.vz = 0;
        p.yaw = level.spawnYaw;
        events.push({ type: 'manual_respawn', playerId: p.id });
        continue;
      }
    } else {
      p.respawnHoldTimer = Math.max(0, p.respawnHoldTimer - dt * 2.5);
    }

    // Charged throw release (hold-E on throwable crate/prop)
    if (inp?.throwPressed && p.carryingCrateId) {
      throwCarriedCrate(state, level, p, inp.throwPower ?? 0.65, events);
    }

    // Rotate carried log 90 degrees (edge-triggered F)
    if (inp?.rotatePressed && p.carryingLogId) {
      const log = state.logs[p.carryingLogId];
      if (log && log.carriedBy === p.id) {
        log.yawQuarter = ((log.yawQuarter + 1) % 4) as 0 | 1 | 2 | 3;
        events.push({ type: 'log_rotate', playerId: p.id, logId: log.id, yawQuarter: log.yawQuarter });
      }
    }

    // Contextual interact (edge-triggered E): release crate/log/rope OR pull lever OR reset pad OR rune/mirror OR grab
    if (inp?.interactPressed) {
      if (p.ropeId) {
        const rid = p.ropeId;
        detachPlayerTraversal(state, p);
        p.ropeCooldown = 0.55;
        p.vy = 5.5;
        events.push({ type: 'rope_release', playerId: p.id, ropeId: rid });
      } else if (p.carryingCrateId) {
        releaseCarriedCrate(state, p, events);
      } else if (p.carryingLogId) {
        releaseCarriedLog(state, level, p, true, events);
      } else {
        let handled = false;

        // Check levers
        let bestLeverDist: number = PLAYER_PHYSICS.interactReach;
        let bestLever: (typeof level.levers)[number] | null = null;
        for (const lvDef of level.levers) {
          const d = Math.hypot(p.x - lvDef.pos.x, p.y - lvDef.pos.y, p.z - lvDef.pos.z);
          if (d <= bestLeverDist) {
            bestLeverDist = d;
            bestLever = lvDef;
          }
        }
        if (bestLever) {
          const lv = state.levers[bestLever.id];
          if (bestLever.latchSeconds > 0) {
            lv.active = true;
            lv.remainingSeconds = bestLever.latchSeconds;
          } else {
            lv.active = !lv.active;
          }
          events.push({ type: 'lever_toggle', playerId: p.id, leverId: lv.id, active: lv.active, label: bestLever.label });
          handled = true;
        }

        // Check crate reset pads (plus optional breakable wall / unlatch resets)
        if (!handled) {
          for (const rp of level.crateResetPads) {
            const d = Math.hypot(p.x - rp.pos.x, p.y - rp.pos.y, p.z - rp.pos.z);
            if (d <= PLAYER_PHYSICS.interactReach) {
              if (rp.crateIds.length > 0) resetCrates(state, level, rp.crateIds, p.id, events);
              if (rp.breakableWallIds && rp.breakableWallIds.length > 0) {
                resetBreakableWalls(state, level, rp.breakableWallIds, events);
              }
              for (const pid of rp.plateIdsToUnlatch ?? []) {
                const pl = state.plates[pid];
                if (pl) {
                  pl.latched = false;
                  pl.pressed = false;
                }
              }
              handled = true;
              break;
            }
          }
        }

        // Check log reset pads
        if (!handled) {
          for (const rp of level.logResetPads ?? []) {
            const d = Math.hypot(p.x - rp.pos.x, p.y - rp.pos.y, p.z - rp.pos.z);
            if (d <= PLAYER_PHYSICS.interactReach) {
              resetLogs(state, level, rp.logIds, p.id, events, false);
              handled = true;
              break;
            }
          }
        }

        // Check sequence/memory puzzle replay pads & pedestals
        if (!handled) {
          for (const sqDef of level.sequencePuzzles ?? []) {
            const sq = state.sequences[sqDef.id];
            if (sqDef.replayPadPos) {
              const dr = Math.hypot(p.x - sqDef.replayPadPos.x, p.y - sqDef.replayPadPos.y, p.z - sqDef.replayPadPos.z);
              if (dr <= PLAYER_PHYSICS.interactReach) {
                sq.replayActive = true;
                sq.replayStep = 0;
                sq.replayTimer = 0.05;
                events.push({ type: 'sequence_replay', puzzleId: sqDef.id, playerId: p.id });
                handled = true;
                break;
              }
            }
            for (const ped of sqDef.pedestals) {
              const dp = Math.hypot(p.x - ped.pos.x, p.y - ped.pos.y, p.z - ped.pos.z);
              if (dp <= PLAYER_PHYSICS.interactReach) {
                const outcome = advanceSequencePuzzle(sqDef, sq, ped.symbol);
                if (outcome === 'step') {
                  events.push({
                    type: 'sequence_step',
                    puzzleId: sqDef.id,
                    playerId: p.id,
                    progress: sq.progress,
                    total: sqDef.sequence.length,
                    x: ped.pos.x,
                    y: ped.pos.y + 1.0,
                    z: ped.pos.z,
                  });
                } else if (outcome === 'solved') {
                  events.push({
                    type: 'sequence_solved',
                    puzzleId: sqDef.id,
                    playerId: p.id,
                    x: ped.pos.x,
                    y: ped.pos.y + 1.2,
                    z: ped.pos.z,
                  });
                } else if (outcome === 'reset') {
                  events.push({
                    type: 'sequence_reset',
                    puzzleId: sqDef.id,
                    playerId: p.id,
                    x: ped.pos.x,
                    y: ped.pos.y + 1.0,
                    z: ped.pos.z,
                  });
                }
                handled = true;
                break;
              }
            }
            if (handled) break;
          }
        }

        // Check rotatable mirror nodes
        if (!handled) {
          for (const mpDef of level.mirrorPuzzles ?? []) {
            const mp = state.mirrors[mpDef.id];
            for (const node of mpDef.mirrors) {
              const dm = Math.hypot(p.x - node.pos.x, p.y - node.pos.y, p.z - node.pos.z);
              if (dm <= PLAYER_PHYSICS.interactReach) {
                const nextDir = normalizeDirIndex((mp.mirrorDirs[node.id] ?? 0) + 1);
                mp.mirrorDirs[node.id] = nextDir;
                const wasSolved = mp.solved;
                const traced = traceMirrorBeam(mpDef, mp.mirrorDirs);
                mp.beamPoints = traced.points;
                if (traced.solved) mp.solved = true;
                events.push({ type: 'mirror_rotate', puzzleId: mpDef.id, mirrorId: node.id, playerId: p.id, dirIndex: nextDir });
                if (!wasSolved && mp.solved) {
                  events.push({
                    type: 'mirror_solved',
                    puzzleId: mpDef.id,
                    playerId: p.id,
                    x: mpDef.receiverPos.x,
                    y: mpDef.receiverPos.y + 0.8,
                    z: mpDef.receiverPos.z,
                  });
                }
                handled = true;
                break;
              }
            }
            if (handled) break;
          }
        }

        // Check grabbable crates (not already carried by another player!)
        if (!handled) {
          let bestDist: number = PLAYER_PHYSICS.grabReach;
          let bestCrate: SimCrateState | null = null;
          for (const c of crateList) {
            if (c.carriedBy !== null || c.respawnTimer > 0) continue;
            const d = Math.hypot(p.x - c.x, p.y + 0.6 - c.y, p.z - c.z);
            if (d <= bestDist) {
              bestDist = d;
              bestCrate = c;
            }
          }
          if (bestCrate) {
            bestCrate.carriedBy = p.id;
            p.carryingCrateId = bestCrate.id;
            events.push({ type: 'grab', playerId: p.id, crateId: bestCrate.id });
            handled = true;
          }
        }

        // Check grabbable unseated wooden logs
        if (!handled) {
          let bestDist: number = PLAYER_PHYSICS.grabReach + 0.65;
          let bestLog: SimLogState | null = null;
          for (const log of logList) {
            if (log.carriedBy !== null || log.seatedSlotId !== null || log.respawnTimer > 0) continue;
            const d = Math.hypot(p.x - log.x, p.y + 0.5 - log.y, p.z - log.z);
            if (d <= bestDist) {
              bestDist = d;
              bestLog = log;
            }
          }
          if (bestLog) {
            bestLog.carriedBy = p.id;
            p.carryingLogId = bestLog.id;
            events.push({ type: 'log_grab', playerId: p.id, logId: bestLog.id, notchMark: bestLog.notchMark });
            handled = true;
          }
        }

        // Check swinging harbor ropes
        if (!handled && (p.ropeCooldown ?? 0) <= 0) {
          for (const srDef of level.swingRopes ?? []) {
            const sr = state.swingRopes[srDef.id];
            if (!sr || sr.riderId) continue;
            const d = Math.hypot(p.x - sr.bobX, p.y + 0.8 - sr.bobY, p.z - sr.bobZ);
            if (d <= 2.25) {
              sr.riderId = p.id;
              p.ropeId = srDef.id;
              p.climbingNetId = null;
              p.grounded = false;
              events.push({ type: 'rope_grab', playerId: p.id, ropeId: srDef.id });
              break;
            }
          }
        }
      }
    }

    // Camera-relative movement direction (camYaw = 0 looks toward -Z, +right is +X)
    const rawMx = inp ? inp.moveX : 0;
    const rawMz = inp ? inp.moveZ : 0;
    const mag = Math.hypot(rawMx, rawMz);
    const normX = mag > 1 ? rawMx / mag : rawMx;
    const normZ = mag > 1 ? rawMz / mag : rawMz;
    const camYaw = inp ? inp.camYaw : p.yaw;
    const sinY = Math.sin(camYaw);
    const cosY = Math.cos(camYaw);
    const wishX = normX * cosY - normZ * sinY;
    const wishZ = -normX * sinY - normZ * cosY;

    const carrying = p.carryingCrateId !== null || p.carryingLogId !== null;
    const carryingHeavy =
      p.carryingCrateId !== null &&
      level.crates.find((c) => c.id === p.carryingCrateId)?.kind === 'heavy';
    const hasMove = Math.hypot(wishX, wishZ) > 0.05;

    // Auto-grab nearby swing rope when jumping airborne (empty-handed)
    if (!p.ropeId && !carrying && !p.grounded && (p.ropeCooldown ?? 0) <= 0 && inp?.jumpHeld) {
      for (const srDef of level.swingRopes ?? []) {
        const sr = state.swingRopes[srDef.id];
        if (!sr || sr.riderId) continue;
        const d = Math.hypot(p.x - sr.bobX, p.y + 0.8 - sr.bobY, p.z - sr.bobZ);
        if (d <= 1.85) {
          sr.riderId = p.id;
          p.ropeId = srDef.id;
          p.climbingNetId = null;
          events.push({ type: 'rope_grab', playerId: p.id, ropeId: srDef.id });
          break;
        }
      }
    }

    // Active swing rope riding
    if (p.ropeId) {
      const srDef = (level.swingRopes ?? []).find((r) => r.id === p.ropeId);
      const sr = srDef ? state.swingRopes[srDef.id] : undefined;
      if (!srDef || !sr) {
        p.ropeId = null;
      } else {
        p.x = sr.bobX;
        p.y = sr.bobY - 1.15;
        p.z = sr.bobZ;
        p.vx = 0;
        p.vy = 0;
        p.vz = 0;
        p.grounded = false;
        p.coyoteTimer = 0;
        if (hasMove) {
          p.yaw = dampAngle(p.yaw, Math.atan2(-wishX, -wishZ), 10, dt);
        }
        if (inp?.jumpPressed) {
          const rid = srDef.id;
          sr.riderId = null;
          p.ropeId = null;
          p.ropeCooldown = 0.55;
          let lx = hasMove ? wishX : -Math.sin(p.yaw);
          let lz = hasMove ? wishZ : -Math.cos(p.yaw);
          if (!hasMove && Math.abs(sr.angularVel) > 0.15) {
            const sgn = sr.angularVel >= 0 ? 1 : -1;
            lx = srDef.axis === 'x' ? sgn : 0;
            lz = srDef.axis === 'z' ? sgn : 0;
          }
          const lLen = Math.hypot(lx, lz) || 1;
          const launchSpeed = 9.2 + Math.min(3.0, Math.abs(sr.angularVel) * srDef.length * 0.45);
          p.vx = (lx / lLen) * launchSpeed;
          p.vz = (lz / lLen) * launchSpeed;
          p.vy = 9.0;
          p.jumpConsumed = true;
          events.push({ type: 'rope_release', playerId: p.id, ropeId: rid });
        } else {
          p.animState = 'jump';
          const moved = Math.hypot(p.x - prevX, p.z - prevZ);
          if (moved < 3) p.distanceMoved += moved;
          continue;
        }
      }
    }

    // Climbable cargo net / ladder adapter
    if ((level.climbNets?.length ?? 0) > 0 && !carryingHeavy) {
      let activeNet = p.climbingNetId ? (level.climbNets ?? []).find((n) => n.id === p.climbingNetId) ?? null : null;
      const isInNet = (n: NonNullable<LevelDef['climbNets']>[number]): boolean => {
        const hx = (n.facingAxis === 'x' ? (n.depth ?? 0.65) : n.width) / 2 + 0.55;
        const hz = (n.facingAxis === 'x' ? n.width : (n.depth ?? 0.65)) / 2 + 0.55;
        return Math.abs(p.x - n.pos.x) <= hx && Math.abs(p.z - n.pos.z) <= hz && p.y >= n.minY - 0.3 && p.y <= n.maxY + 0.15;
      };
      if (activeNet && !isInNet(activeNet)) {
        p.climbingNetId = null;
        activeNet = null;
      }
      if (!activeNet && (normZ > 0.25 || inp?.jumpHeld)) {
        for (const n of level.climbNets ?? []) {
          if (p.y <= n.maxY - 0.2 && isInNet(n)) {
            activeNet = n;
            p.climbingNetId = n.id;
            break;
          }
        }
      }
      if (activeNet) {
        if (inp?.jumpPressed && normZ <= 0.1) {
          p.climbingNetId = null;
          p.vy = 8.4;
          p.vx = wishX * 5.2;
          p.vz = wishZ * 5.2;
          p.grounded = false;
          p.jumpConsumed = true;
          events.push({ type: 'jump', playerId: p.id, x: p.x, y: p.y, z: p.z });
        } else {
          const climbSpeed = normZ > 0.15 || inp?.jumpHeld ? 5.2 : normZ < -0.15 ? -4.2 : 0;
          p.vy = climbSpeed;
          p.vx = normX * 2.6 * cosY;
          p.vz = -normX * 2.6 * sinY;
          p.x += p.vx * dt;
          p.z += p.vz * dt;
          p.y = Math.max(activeNet.minY, p.y + p.vy * dt);
          p.grounded = false;
          p.coyoteTimer = 0;
          if (p.y >= activeNet.maxY - 0.18 && (normZ > 0.1 || inp?.jumpHeld)) {
            p.y = activeNet.maxY + 0.08;
            p.x += activeNet.exitOffsetX ?? 0;
            p.z += activeNet.exitOffsetZ ?? -0.95;
            p.vy = 0;
            p.vx = 0;
            p.vz = 0;
            p.grounded = true;
            p.climbingNetId = null;
            events.push({ type: 'mantle', playerId: p.id, x: p.x, y: p.y, z: p.z });
          } else if (p.y <= activeNet.minY + 0.05 && normZ < -0.25) {
            p.climbingNetId = null;
          } else {
            p.animState = Math.abs(climbSpeed) > 0.2 ? 'walk' : 'idle';
            if (p.carryingCrateId) {
              const crate = state.crates[p.carryingCrateId];
              if (crate) {
                crate.x = p.x;
                crate.y = p.y + 1.55;
                crate.z = p.z;
                crate.vx = 0;
                crate.vy = 0;
                crate.vz = 0;
              }
            }
            const moved = Math.hypot(p.x - prevX, p.z - prevZ);
            if (moved < 3) p.distanceMoved += moved;
            continue;
          }
        }
      }
    }

    const maxSpeed =
      (inp?.runHeld ? PLAYER_PHYSICS.runSpeed : PLAYER_PHYSICS.walkSpeed) *
      (carrying ? PLAYER_PHYSICS.carrySpeedMultiplier : 1);
    if (hasMove && p.knockbackTimer <= 0.1) {
      p.activeTicks += 1;
      const targetYaw = Math.atan2(-wishX, -wishZ);
      p.yaw = dampAngle(p.yaw, targetYaw, p.grounded ? 14 : 7, dt);
      p.emote = null;
      p.emoteTimer = 0;
    }

    const frictionFactor = p.slipping ? 0.18 : 1;
    const accel = p.grounded
      ? (hasMove ? PLAYER_PHYSICS.groundAccel : PLAYER_PHYSICS.groundDecel) * frictionFactor
      : hasMove
        ? PLAYER_PHYSICS.airAccel
        : PLAYER_PHYSICS.airDecel;

    const targetVx = p.knockbackTimer > 0.12 ? p.vx : wishX * maxSpeed;
    const targetVz = p.knockbackTimer > 0.12 ? p.vz : wishZ * maxSpeed;
    const dvx = targetVx - p.vx;
    const dvz = targetVz - p.vz;
    const maxDelta = accel * dt;
    const dvLen = Math.hypot(dvx, dvz);
    if (dvLen <= maxDelta || dvLen < 1e-6) {
      p.vx = targetVx;
      p.vz = targetVz;
    } else {
      p.vx += (dvx / dvLen) * maxDelta;
      p.vz += (dvz / dvLen) * maxDelta;
    }

    // Coyote time & jump input buffer (edge-triggered, no accidental repeated jumps!)
    if (p.grounded) {
      p.coyoteTimer = PLAYER_PHYSICS.coyoteTime;
    } else {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }

    if (inp?.jumpPressed && !p.jumpConsumed) {
      p.jumpBufferTimer = PLAYER_PHYSICS.jumpBufferTime;
    } else {
      p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
    }
    if (!inp?.jumpHeld) {
      p.jumpConsumed = false;
    }

    if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0) {
      p.vy = PLAYER_PHYSICS.jumpSpeed * (carrying ? PLAYER_PHYSICS.carryJumpMultiplier : 1);
      p.grounded = false;
      p.coyoteTimer = 0;
      p.jumpBufferTimer = 0;
      p.jumpConsumed = true;
      p.emote = null;
      events.push({ type: 'jump', playerId: p.id, x: p.x, y: p.y, z: p.z });
    }

    // Variable jump height cut when releasing jump early while ascending
    if (p.vy > 2.5 && !inp?.jumpHeld) {
      p.vy *= Math.pow(PLAYER_PHYSICS.jumpCutMultiplier, dt * 12);
    }

    // Wind fans updraft
    for (const fan of level.windFans) {
      if (fan.requiredSignal && (signals[fan.requiredSignal] ?? 0) === 0) continue;
      const dx = p.x - fan.pos.x;
      const dz = p.z - fan.pos.z;
      if (dx * dx + dz * dz <= (fan.radius + PLAYER_PHYSICS.radius * 0.4) ** 2 && p.y >= fan.pos.y - 0.6 && p.y <= fan.pos.y + fan.height) {
        const jumpBoost = inp?.jumpHeld ? 1.18 : 1.0;
        p.vy += fan.liftAccel * jumpBoost * dt;
        if (p.vy > 10.5) p.vy = 10.5;
        p.grounded = false;
      }
    }

    p.vy = Math.max(-PLAYER_PHYSICS.maxFallSpeed, p.vy - gravity * dt);

    // Move horizontally & push against uncarried crates gently
    p.x += p.vx * dt;
    p.z += p.vz * dt;

    for (const c of crateList) {
      if (c.carriedBy !== null || c.respawnTimer > 0) continue;
      if (p.y >= c.y + CRATE_HALF_SIZE - 0.16 || p.y + PLAYER_PHYSICS.height <= c.y - CRATE_HALF_SIZE + 0.05) continue;
      const minSep = PLAYER_PHYSICS.radius + CRATE_HALF_SIZE;
      const dx = p.x - c.x;
      const dz = p.z - c.z;
      if (Math.abs(dx) < minSep && Math.abs(dz) < minSep) {
        const ox = minSep - Math.abs(dx);
        const oz = minSep - Math.abs(dz);
        const pushRatio = c.kind === 'heavy' ? 0.3 : 0.55;
        if (ox < oz) {
          const sign = dx >= 0 ? 1 : -1;
          c.vx -= sign * ox * 14 * pushRatio;
          p.x += sign * ox * (1 - pushRatio * 0.5);
        } else {
          const sign = dz >= 0 ? 1 : -1;
          c.vz -= sign * oz * 14 * pushRatio;
          p.z += sign * oz * (1 - pushRatio * 0.5);
        }
      }
    }

    const resolvedH = resolveCircleBoxesHorizontal(
      p.x,
      prevY,
      p.z,
      PLAYER_PHYSICS.radius,
      PLAYER_PHYSICS.height,
      staticBoxes,
    );
    p.x = resolvedH.x;
    p.z = resolvedH.z;

    // Ledge grab & mantle adapter (when airborne and pushing into a reachable ledge with clear headroom)
    if (!wasGrounded && !p.climbingNetId && !p.ropeId && !carryingHeavy && p.vy < 4.5 && p.vy > -12 && hasMove) {
      const wLen = Math.hypot(wishX, wishZ) || 1;
      const dx = wishX / wLen;
      const dz = wishZ / wLen;
      const probeX = p.x + dx * (PLAYER_PHYSICS.radius + 0.34);
      const probeZ = p.z + dz * (PLAYER_PHYSICS.radius + 0.34);
      for (const b of staticBoxes) {
        if (b.id.startsWith('bw:')) continue;
        if (probeX < b.minX || probeX > b.maxX || probeZ < b.minZ || probeZ > b.maxZ) continue;
        const ledgeRise = b.maxY - p.y;
        if (ledgeRise < 0.25 || ledgeRise > 1.35) continue;
        const landX = Math.max(b.minX + 0.35, Math.min(b.maxX - 0.35, probeX + dx * 0.25));
        const landZ = Math.max(b.minZ + 0.35, Math.min(b.maxZ - 0.35, probeZ + dz * 0.25));
        const blocked = staticBoxes.some(
          (o) =>
            o !== b &&
            landX + 0.3 > o.minX &&
            landX - 0.3 < o.maxX &&
            landZ + 0.3 > o.minZ &&
            landZ - 0.3 < o.maxZ &&
            b.maxY + 0.15 < o.maxY &&
            b.maxY + 1.25 > o.minY,
        );
        if (!blocked) {
          p.x = landX;
          p.z = landZ;
          p.y = b.maxY + 0.06;
          p.vy = 0;
          p.vx *= 0.3;
          p.vz *= 0.3;
          p.grounded = true;
          events.push({ type: 'mantle', playerId: p.id, x: p.x, y: p.y, z: p.z });
          break;
        }
      }
    }

    // Move vertically & resolve ground/ceiling (including crate tops)
    p.y += p.vy * dt;
    let groundedNow = false;
    let surfaceFriction = 1;
    let carryX = 0;
    let carryY = 0;
    let carryZ = 0;
    let convVx = 0;
    let convVz = 0;

    const allVerticalBoxes = staticBoxes.concat(crateBoxes);
    for (const b of allVerticalBoxes) {
      if (p.x + PLAYER_PHYSICS.radius * 0.85 <= b.minX || p.x - PLAYER_PHYSICS.radius * 0.85 >= b.maxX) continue;
      if (p.z + PLAYER_PHYSICS.radius * 0.85 <= b.minZ || p.z - PLAYER_PHYSICS.radius * 0.85 >= b.maxZ) continue;
      const stepTolerance = wasGrounded ? 0.32 : 0.22;
      if (prevY >= b.maxY - stepTolerance && p.y <= b.maxY + (wasGrounded ? PLAYER_PHYSICS.groundSnapEpsilon : 0) && p.vy <= 0.6) {
        p.y = b.maxY;
        p.vy = 0;
        groundedNow = true;
        surfaceFriction = b.friction;
        carryX = b.carryX;
        carryY = b.carryY;
        carryZ = b.carryZ;
        convVx = b.conveyorVx;
        convVz = b.conveyorVz;
      } else if (prevY + PLAYER_PHYSICS.height <= b.minY + 0.15 && p.y + PLAYER_PHYSICS.height >= b.minY && p.vy > 0) {
        p.y = b.minY - PLAYER_PHYSICS.height;
        p.vy = 0;
      }
    }

    // Seesaw surface support
    const ssY = getSeesawSupportY(level, state, p.x, p.z, PLAYER_PHYSICS.radius, prevY);
    if (ssY !== null && p.y <= ssY + 0.18 && p.vy <= 1.2) {
      p.y = ssY;
      p.vy = 0;
      groundedNow = true;
      surfaceFriction = 0.9;
    }

    // Rotating gear platform support (carries player around arc)
    for (const rpDef of level.rotatingPlatforms ?? []) {
      const rp = state.rotatingPlatforms[rpDef.id];
      const sup = getRotatingPlatformSupport(rpDef, rp, p.x, p.z, PLAYER_PHYSICS.radius, prevY);
      if (sup && p.y <= sup.topY + (wasGrounded ? 0.12 : 0.04) && p.vy <= 0.6) {
        p.y = sup.topY;
        p.vy = 0;
        groundedNow = true;
        surfaceFriction = sup.friction;
        carryX = sup.carryX;
        carryY = 0;
        carryZ = sup.carryZ;
      }
    }

    p.grounded = groundedNow;
    p.slipping = groundedNow && surfaceFriction < 0.3;
    if (groundedNow) {
      p.x += carryX + convVx * dt;
      p.y += carryY;
      p.z += carryZ + convVz * dt;
      p.groundTimer += dt;
      if (!wasGrounded && preLandVy < -4.5) {
        events.push({ type: 'land', playerId: p.id, x: p.x, y: p.y, z: p.z, impactSpeed: Math.abs(preLandVy) });
      }
    } else {
      p.groundTimer = 0;
    }

    // Rotating sweeper collision
    if (p.knockbackTimer <= 0) {
      for (const swDef of level.sweepers) {
        const sw = state.sweepers[swDef.id];
        if (Math.abs(p.y + 0.55 - swDef.pivot.y) > swDef.armRadius + 0.55) continue;
        const dirs = swDef.bothSides ? [0, Math.PI] : [0];
        for (const offset of dirs) {
          const ang = sw.angle + offset;
          const ax = Math.cos(ang);
          const az = Math.sin(ang);
          const relX = p.x - swDef.pivot.x;
          const relZ = p.z - swDef.pivot.z;
          const proj = Math.max(0.5, Math.min(swDef.armLength, relX * ax + relZ * az));
          const cx = swDef.pivot.x + ax * proj;
          const cz = swDef.pivot.z + az * proj;
          const dist = Math.hypot(p.x - cx, p.z - cz);
          if (dist < PLAYER_PHYSICS.radius + swDef.armRadius) {
            const tangentSign = swDef.angularSpeed >= 0 ? 1 : -1;
            const tx = -az * tangentSign;
            const tz = ax * tangentSign;
            const kb = swDef.knockback * (state.assistMode ? 0.72 : 1);
            p.vx = tx * kb;
            p.vz = tz * kb;
            p.vy = 6.2;
            p.grounded = false;
            p.knockbackTimer = 0.42;
            events.push({ type: 'sweeper_hit', playerId: p.id, x: p.x, y: p.y + 0.6, z: p.z });
            break;
          }
        }
      }

      // Swinging pendulum collision
      for (const pdDef of level.pendulums ?? []) {
        const pd = state.pendulums[pdDef.id];
        const dx = p.x - pd.bobX;
        const dy = p.y + 0.65 - pd.bobY;
        const dz = p.z - pd.bobZ;
        if (Math.hypot(dx, dy, dz) < PLAYER_PHYSICS.radius + pdDef.bobRadius) {
          const swingVel = Math.cos(state.elapsedSeconds * pdDef.speed * sweeperSpeedMult + (pdDef.phase ?? 0));
          const dir = swingVel >= 0 ? 1 : -1;
          const kb = pdDef.knockback * (state.assistMode ? 0.72 : 1);
          p.vx = pdDef.axis === 'x' ? dir * kb : (dx >= 0 ? 1 : -1) * kb * 0.5;
          p.vz = pdDef.axis === 'z' ? dir * kb : (dz >= 0 ? 1 : -1) * kb * 0.5;
          p.vy = 5.8;
          p.grounded = false;
          p.knockbackTimer = 0.45;
          events.push({ type: 'pendulum_hit', playerId: p.id, x: p.x, y: p.y + 0.7, z: p.z });
          break;
        }
      }
    }

    // Safe-path tile step activation
    if (p.grounded && (level.safePaths?.length ?? 0) > 0) {
      for (const sp of level.safePaths ?? []) {
        if (Math.abs(p.y - sp.origin.y) > 0.35) continue;
        const half = sp.tileSize * 0.48;
        for (let r = 0; r < sp.rows; r++) {
          for (let c = 0; c < sp.cols; c++) {
            const tile = state.safeTiles[getSafeTileId(sp.id, r, c)];
            if (!tile || tile.status !== 'solid') continue;
            if (Math.abs(p.x - tile.x) <= half && Math.abs(p.z - tile.z) <= half) {
              if (tile.isSafe) {
                tile.status = 'lit';
                events.push({ type: 'safe_tile_ok', tileId: tile.id, x: tile.x, y: tile.y + 0.25, z: tile.z });
              } else {
                tile.status = 'shaking';
                tile.timer = state.assistMode ? 0.78 : 0.52;
              }
            }
          }
        }
      }
    }

    // Sync carried crate position
    if (p.carryingCrateId) {
      const crate = state.crates[p.carryingCrateId];
      if (crate && crate.carriedBy === p.id) {
        const fx = -Math.sin(p.yaw);
        const fz = -Math.cos(p.yaw);
        crate.x = p.x + fx * 0.78;
        crate.z = p.z + fz * 0.78;
        crate.y = p.y + 1.05;
        crate.vx = 0;
        crate.vy = 0;
        crate.vz = 0;
      } else {
        p.carryingCrateId = null;
      }
    }

    // Sync carried wooden log position overhead (keeping sightline clear)
    if (p.carryingLogId) {
      const log = state.logs[p.carryingLogId];
      if (log && log.carriedBy === p.id) {
        const fx = -Math.sin(p.yaw);
        const fz = -Math.cos(p.yaw);
        log.x = p.x + fx * 0.32;
        log.z = p.z + fz * 0.32;
        log.y = p.y + 1.56;
        log.vx = 0;
        log.vy = 0;
        log.vz = 0;
      } else {
        p.carryingLogId = null;
      }
    }

    // Fall into void or submerged by storm-drain water surge -> respawn at latest checkpoint (no coin penalty!)
    let submerged = false;
    for (const wsDef of level.waterSurges ?? []) {
      const ws = state.waterSurges[wsDef.id];
      if (!ws) continue;
      if (
        Math.abs(p.x - wsDef.pos.x) <= wsDef.size.x / 2 &&
        Math.abs(p.z - wsDef.pos.z) <= wsDef.size.z / 2 &&
        p.y < ws.currentY - 0.35
      ) {
        submerged = true;
        break;
      }
    }
    if (p.y < level.killY || submerged) {
      p.falls += 1;
      detachPlayerTraversal(state, p);
      releaseCarriedCrate(state, p, events);
      releaseCarriedLog(state, level, p, false, events);
      const sp = getSpawnForCheckpoint(level, state.currentCheckpointIndex, pIdx);
      p.x = sp.x;
      p.y = sp.y;
      p.z = sp.z;
      p.vx = 0;
      p.vy = 0;
      p.vz = 0;
      p.yaw = level.spawnYaw;
      events.push({ type: 'fall_respawn', playerId: p.id });
    } else {
      const moved = Math.hypot(p.x - prevX, p.z - prevZ);
      if (moved < 3) p.distanceMoved += moved;
    }

    // Checkpoints
    for (const cp of level.checkpoints) {
      const d = Math.hypot(p.x - cp.pos.x, p.y - cp.pos.y, p.z - cp.pos.z);
      if (d <= 2.4 && !state.reachedCheckpoints.includes(cp.index)) {
        state.reachedCheckpoints.push(cp.index);
        state.reachedCheckpoints.sort((a, b) => a - b);
        if (cp.index > state.currentCheckpointIndex) {
          state.currentCheckpointIndex = cp.index;
        }
        events.push({ type: 'checkpoint', index: cp.index, playerId: p.id, x: cp.pos.x, y: cp.pos.y + 1.2, z: cp.pos.z });
      }
    }

    // Optional hidden coin caches
    for (const cc of level.coinCaches) {
      if (state.collectedCaches.includes(cc.id)) continue;
      const d = Math.hypot(p.x - cc.pos.x, p.y + 0.5 - cc.pos.y, p.z - cc.pos.z);
      if (d <= 1.85) {
        state.collectedCaches.push(cc.id);
        events.push({
          type: 'coin_cache',
          cacheId: cc.id,
          playerId: p.id,
          coins: cc.coins,
          x: cc.pos.x,
          y: cc.pos.y,
          z: cc.pos.z,
          label: cc.label,
        });
      }
    }

    // Finish pad
    const finishUnlocked = !level.finish.requiredSignal || (signals[level.finish.requiredSignal] ?? 0) > 0;
    const distFin = Math.hypot(p.x - level.finish.pos.x, p.y - level.finish.pos.y, p.z - level.finish.pos.z);
    if (finishUnlocked && distFin <= level.finish.radius) {
      p.reachedFinish = true;
    }

    // Animation state classification
    const hSpeed = Math.hypot(p.vx, p.vz);
    if (!p.grounded) {
      p.animState = p.vy > 0.8 ? 'jump' : 'fall';
    } else if (p.slipping && hSpeed > 1.2) {
      p.animState = 'slip';
    } else if (carrying) {
      p.animState = 'carry';
    } else if (hSpeed > 7.4) {
      p.animState = 'run';
    } else if (hSpeed > 0.45) {
      p.animState = 'walk';
    } else {
      p.animState = 'idle';
    }
  }

  // 10. Soft player-to-player bounce separation
  for (let i = 0; i < connectedPlayers.length; i++) {
    for (let j = i + 1; j < connectedPlayers.length; j++) {
      const a = connectedPlayers[i];
      const b = connectedPlayers[j];
      if (Math.abs(a.y - b.y) > PLAYER_PHYSICS.height) continue;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const minSep = PLAYER_PHYSICS.radius * 2;
      const dist = Math.hypot(dx, dz);
      if (dist > 1e-4 && dist < minSep) {
        const push = (minSep - dist) * 0.5;
        const nx = dx / dist;
        const nz = dz / dist;
        a.x -= nx * push;
        a.z -= nz * push;
        b.x += nx * push;
        b.z += nz * push;
      }
    }
  }

  // 11. Level completion (any player reaches finish when solo, or all connected reach finish — or 1 finishes and pulls squad cleanly!)
  // Wait: in co-op, letting the squad finish as soon as at least half (or 1 if someone is far behind?) — wait: best co-op UX:
  // all connected players reach finish, OR wait — if a single player is stuck they can still walk/respawn; let's check:
  // "finish levels together" -> complete when every connected player has reached the finish pad!
  if (connectedPlayers.length > 0 && connectedPlayers.every((p) => p.reachedFinish)) {
    state.completed = true;
    state.completionTime = state.elapsedSeconds;
    events.push({
      type: 'level_complete',
      completionTime: state.elapsedSeconds,
      optionalCaches: state.collectedCaches.length,
      totalCaches: level.coinCaches.length,
    });
  }

  return events;
}

export function buildSnapshot(state: SimWorldState): WorldSnapshot {
  return {
    tick: state.tick,
    serverTime: Date.now(),
    levelId: state.levelId,
    elapsedSeconds: state.elapsedSeconds,
    currentCheckpointIndex: state.currentCheckpointIndex,
    reachedCheckpoints: [...state.reachedCheckpoints],
    collectedCaches: [...state.collectedCaches],
    signals: { ...state.signals },
    completed: state.completed,
    completionTime: state.completionTime,
    players: Object.values(state.players).map((p) => ({
      id: p.id,
      displayName: p.displayName,
      characterType: p.characterType,
      color: p.color,
      outfitId: p.outfitId,
      loadout: p.loadout ? { ...p.loadout } : undefined,
      connected: p.connected,
      x: Math.round(p.x * 1000) / 1000,
      y: Math.round(p.y * 1000) / 1000,
      z: Math.round(p.z * 1000) / 1000,
      vx: Math.round(p.vx * 100) / 100,
      vy: Math.round(p.vy * 100) / 100,
      vz: Math.round(p.vz * 100) / 100,
      yaw: Math.round(p.yaw * 1000) / 1000,
      grounded: p.grounded,
      slipping: p.slipping,
      carryingCrateId: p.carryingCrateId,
      carryingLogId: p.carryingLogId,
      ...(p.ropeId ? { ropeId: p.ropeId } : {}),
      respawnHoldTimer: Math.round(p.respawnHoldTimer * 100) / 100,
      falls: p.falls,
      lastAckSeq: p.lastAckSeq,
      emote: p.emote,
      animState: p.animState,
      reachedFinish: p.reachedFinish,
    })),
    crates: Object.values(state.crates).map((c) => ({
      id: c.id,
      x: Math.round(c.x * 1000) / 1000,
      y: Math.round(c.y * 1000) / 1000,
      z: Math.round(c.z * 1000) / 1000,
      vx: Math.round(c.vx * 100) / 100,
      vy: Math.round(c.vy * 100) / 100,
      vz: Math.round(c.vz * 100) / 100,
      carriedBy: c.carriedBy,
    })),
    movingPlatforms: Object.values(state.movingPlatforms).map((m) => ({
      id: m.id,
      x: Math.round(m.x * 1000) / 1000,
      y: Math.round(m.y * 1000) / 1000,
      z: Math.round(m.z * 1000) / 1000,
      active: m.active,
    })),
    seesaws: Object.values(state.seesaws).map((s) => ({
      id: s.id,
      angle: Math.round(s.angle * 1000) / 1000,
    })),
    plates: Object.values(state.plates).map((pl) =>
      pl.crateCount && pl.crateCount > 0 ? { id: pl.id, pressed: pl.pressed, crateCount: pl.crateCount } : { id: pl.id, pressed: pl.pressed },
    ),
    levers: Object.values(state.levers).map((lv) => ({
      id: lv.id,
      active: lv.active,
      remainingSeconds: Math.round(lv.remainingSeconds * 10) / 10,
    })),
    gates: Object.values(state.gates).map((g) => ({
      id: g.id,
      open: g.open,
      progress: Math.round(g.progress * 1000) / 1000,
      activeCount: g.activeCount,
      requiredCount: g.requiredCount,
    })),
    sweepers: Object.values(state.sweepers).map((sw) => ({
      id: sw.id,
      angle: Math.round(sw.angle * 1000) / 1000,
    })),
    logs: Object.values(state.logs).map((l) => ({
      id: l.id,
      x: Math.round(l.x * 100) / 100,
      y: Math.round(l.y * 100) / 100,
      z: Math.round(l.z * 100) / 100,
      yawQuarter: l.yawQuarter,
      carriedBy: l.carriedBy,
      seatedSlotId: l.seatedSlotId,
      mismatchTimer: Math.round(l.mismatchTimer * 100) / 100,
    })),
    sequences: Object.values(state.sequences).map((sq) => ({
      id: sq.id,
      progress: sq.progress,
      solved: sq.solved,
      flashSymbol: sq.flashSymbol,
      replayActive: sq.replayActive,
      replayStep: sq.replayStep,
      errorTimer: Math.round(sq.errorTimer * 100) / 100,
    })),
    mirrors: Object.values(state.mirrors).map((m) => ({
      id: m.id,
      mirrorDirs: { ...m.mirrorDirs },
      solved: m.solved,
      beamPoints: m.beamPoints,
    })),
    safeTiles: Object.values(state.safeTiles).map((t) => ({
      id: t.id,
      status: t.status,
    })),
    pendulums: Object.values(state.pendulums).map((pd) => ({
      id: pd.id,
      angle: Math.round(pd.angle * 1000) / 1000,
    })),
    rotatingPlatforms: Object.values(state.rotatingPlatforms).map((rp) => ({
      id: rp.id,
      angle: Math.round(rp.angle * 1000) / 1000,
      active: rp.active,
    })),
    ...(Object.keys(state.breakableWalls).length > 0
      ? { breakableWalls: Object.values(state.breakableWalls).map((w) => ({ id: w.id, broken: w.broken })) }
      : {}),
    ...(Object.keys(state.swingRopes).length > 0
      ? {
          swingRopes: Object.values(state.swingRopes).map((r) => ({
            id: r.id,
            angle: Math.round(r.angle * 1000) / 1000,
            riderId: r.riderId,
          })),
        }
      : {}),
    ...(Object.keys(state.waterSurges).length > 0
      ? {
          waterSurges: Object.values(state.waterSurges).map((w) => ({
            id: w.id,
            currentY: Math.round(w.currentY * 100) / 100,
            phase: w.phase,
          })),
        }
      : {}),
    pings: state.pings.map((pg) => ({ ...pg })),
  };
}
