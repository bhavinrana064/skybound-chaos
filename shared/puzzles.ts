import type {
  BreakableWallDef,
  CrateDef,
  LogSlotDef,
  MirrorPuzzleDef,
  PendulumDef,
  PuzzleSymbol,
  RotatingPlatformDef,
  SafePathDef,
  SequencePuzzleDef,
  SimLogState,
  SimRotatingPlatformState,
  SimSequenceState,
  SwingRopeDef,
  Vec3,
  WaterSurgeDef,
} from './types.ts';

const S = Math.SQRT1_2;

/**
 * Eight compass directions in the XZ plane (45-degree clockwise steps from -Z).
 * 0=-Z, 1=+X-Z, 2=+X, 3=+X+Z, 4=+Z, 5=-X+Z, 6=-X, 7=-X-Z.
 */
export const DIR_8: ReadonlyArray<readonly [number, number]> = [
  [0, -1],
  [S, -S],
  [1, 0],
  [S, S],
  [0, 1],
  [-S, S],
  [-1, 0],
  [-S, -S],
];

export function normalizeDirIndex(index: number): number {
  return ((Math.round(index) % 8) + 8) % 8;
}

export function dirIndexToVec(index: number): readonly [number, number] {
  return DIR_8[normalizeDirIndex(index)];
}

export function dirIndexToYaw(index: number): number {
  const [dx, dz] = dirIndexToVec(index);
  return Math.atan2(-dx, -dz);
}

export function isLogAlignedWithSlot(yawQuarter: 0 | 1 | 2 | 3, slotAxis: 'x' | 'z'): boolean {
  return slotAxis === 'z' ? yawQuarter % 2 === 0 : yawQuarter % 2 === 1;
}

export function notchToRoman(notch: 1 | 2 | 3): string {
  return notch === 1 ? 'I' : notch === 2 ? 'II' : 'III';
}

export function distanceToSlotBoxXZ(x: number, z: number, slot: LogSlotDef): number {
  const halfX = (slot.axis === 'x' ? slot.length : slot.width) / 2;
  const halfZ = (slot.axis === 'z' ? slot.length : slot.width) / 2;
  const cx = Math.max(slot.pos.x - halfX, Math.min(x, slot.pos.x + halfX));
  const cz = Math.max(slot.pos.z - halfZ, Math.min(z, slot.pos.z + halfZ));
  return Math.hypot(x - cx, z - cz);
}

export type LogSnapResult =
  | { status: 'none' }
  | { status: 'snap'; slot: LogSlotDef }
  | { status: 'mismatch'; slot: LogSlotDef; reason: 'notch' | 'rotation' };

/**
 * Evaluates whether a dropped log should snap into an empty nearby bridge cradle slot.
 * Checks distance to the slot's bounding box (not just center) so players can safely place
 * long logs while standing on the dock edge.
 */
export function evaluateLogSnap(opts: {
  log: SimLogState;
  dropX: number;
  dropY: number;
  dropZ: number;
  slots: LogSlotDef[];
  allLogs: SimLogState[];
  assistMode: boolean;
  snapMargin?: number;
}): LogSnapResult {
  const { log, dropX, dropY, dropZ, slots, allLogs, assistMode, snapMargin = 1.6 } = opts;
  const occupied = new Set(allLogs.filter((l) => l.seatedSlotId !== null).map((l) => l.seatedSlotId!));

  let bestSlot: LogSlotDef | null = null;
  let bestDist = snapMargin;
  for (const slot of slots) {
    if (occupied.has(slot.id)) continue;
    if (Math.abs(dropY - slot.pos.y) > 2.4) continue;
    const d = distanceToSlotBoxXZ(dropX, dropZ, slot);
    if (d <= bestDist) {
      bestDist = d;
      bestSlot = slot;
    }
  }
  if (!bestSlot) return { status: 'none' };

  if (log.notchMark !== bestSlot.requiredNotch) {
    return { status: 'mismatch', slot: bestSlot, reason: 'notch' };
  }
  if (!assistMode && !isLogAlignedWithSlot(log.yawQuarter, bestSlot.axis)) {
    return { status: 'mismatch', slot: bestSlot, reason: 'rotation' };
  }
  return { status: 'snap', slot: bestSlot };
}

export function advanceSequencePuzzle(
  def: SequencePuzzleDef,
  state: SimSequenceState,
  symbol: PuzzleSymbol,
): 'noop' | 'step' | 'solved' | 'reset' {
  if (state.solved) return 'noop';
  const expected = def.sequence[state.progress];
  state.flashSymbol = symbol;
  if (symbol === expected) {
    state.progress += 1;
    state.flashTimer = 0.7;
    state.errorTimer = 0;
    state.replayActive = false;
    if (state.progress >= def.sequence.length) {
      state.solved = true;
      return 'solved';
    }
    return 'step';
  }
  state.progress = 0;
  state.flashTimer = 0.45;
  state.errorTimer = 0.9;
  return 'reset';
}

function rayCircleHitXZ(
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  cx: number,
  cz: number,
  radius: number,
  maxDist: number,
): number | null {
  const fx = cx - ox;
  const fz = cz - oz;
  const proj = fx * dx + fz * dz;
  if (proj <= 0.35 || proj > maxDist) return null;
  const perpSq = fx * fx + fz * fz - proj * proj;
  if (perpSq <= radius * radius) return proj;
  return null;
}

/**
 * Deterministic 2D XZ ray-trace for sun-lens mirror relay puzzles.
 * Each mirror displays an aimed directional chevron and redirects an incoming beam
 * cleanly along its current 45-degree compass direction.
 */
export function traceMirrorBeam(
  def: MirrorPuzzleDef,
  mirrorDirs: Record<string, number>,
): { points: Vec3[]; solved: boolean } {
  const y = def.emitterPos.y;
  const points: Vec3[] = [
    {
      x: Math.round(def.emitterPos.x * 100) / 100,
      y: Math.round(y * 100) / 100,
      z: Math.round(def.emitterPos.z * 100) / 100,
    },
  ];
  const visited = new Set<string>();
  let ox = def.emitterPos.x;
  let oz = def.emitterPos.z;
  let [dx, dz] = dirIndexToVec(def.emitterDirIndex);
  let remaining = Math.max(4, def.maxRange);
  const receiverRadius = def.receiverRadius ?? 1.1;
  let solved = false;

  for (let bounce = 0; bounce < 8; bounce++) {
    const recT = rayCircleHitXZ(ox, oz, dx, dz, def.receiverPos.x, def.receiverPos.z, receiverRadius, remaining);
    let bestMirrorId: string | null = null;
    let bestMirrorX = 0;
    let bestMirrorZ = 0;
    let bestMirrorT = Infinity;

    for (const m of def.mirrors) {
      if (visited.has(m.id)) continue;
      const t = rayCircleHitXZ(ox, oz, dx, dz, m.pos.x, m.pos.z, 1.05, remaining);
      if (t !== null && t < bestMirrorT) {
        bestMirrorT = t;
        bestMirrorId = m.id;
        bestMirrorX = m.pos.x;
        bestMirrorZ = m.pos.z;
      }
    }

    if (recT !== null && (bestMirrorId === null || recT <= bestMirrorT)) {
      points.push({
        x: Math.round(def.receiverPos.x * 100) / 100,
        y: Math.round(y * 100) / 100,
        z: Math.round(def.receiverPos.z * 100) / 100,
      });
      solved = true;
      break;
    }

    if (bestMirrorId !== null) {
      points.push({
        x: Math.round(bestMirrorX * 100) / 100,
        y: Math.round(y * 100) / 100,
        z: Math.round(bestMirrorZ * 100) / 100,
      });
      visited.add(bestMirrorId);
      remaining = Math.max(2, remaining - bestMirrorT);
      ox = bestMirrorX;
      oz = bestMirrorZ;
      const dir = mirrorDirs[bestMirrorId] ?? 0;
      [dx, dz] = dirIndexToVec(dir);
    } else {
      points.push({
        x: Math.round((ox + dx * remaining) * 100) / 100,
        y: Math.round(y * 100) / 100,
        z: Math.round((oz + dz * remaining) * 100) / 100,
      });
      break;
    }
  }

  return { points, solved };
}

export function getSafeTileId(pathId: string, row: number, col: number): string {
  return `${pathId}_r${row}_c${col}`;
}

export function getSafeTileWorldPos(def: SafePathDef, row: number, col: number): Vec3 {
  const stride = def.tileSize + def.gap;
  const dirZ = def.dirZ ?? -1;
  return {
    x: def.origin.x + (col - (def.cols - 1) / 2) * stride,
    y: def.origin.y,
    z: def.origin.z + row * stride * dirZ,
  };
}

export function getPendulumBobPos(def: PendulumDef, angle: number): Vec3 {
  if (def.axis === 'x') {
    return {
      x: def.pivot.x + Math.sin(angle) * def.length,
      y: def.pivot.y - Math.cos(angle) * def.length,
      z: def.pivot.z,
    };
  }
  return {
    x: def.pivot.x,
    y: def.pivot.y - Math.cos(angle) * def.length,
    z: def.pivot.z + Math.sin(angle) * def.length,
  };
}

export function getRotatingPlatformSupport(
  def: RotatingPlatformDef,
  sim: SimRotatingPlatformState,
  x: number,
  z: number,
  radius: number,
  currentFeetY: number,
): { topY: number; carryX: number; carryZ: number; friction: number } | null {
  const rx = x - def.pos.x;
  const rz = z - def.pos.z;
  const dist = Math.hypot(rx, rz);
  if (dist > def.radius + radius * 0.45) return null;
  const topY = def.pos.y + def.thickness / 2;
  if (currentFeetY < topY - 0.35) return null;
  const c = Math.cos(sim.dAngle);
  const s = Math.sin(sim.dAngle);
  // Matches Three.js rotation.y = +angle convention
  const nx = rx * c + rz * s;
  const nz = -rx * s + rz * c;
  return {
    topY,
    carryX: nx - rx,
    carryZ: nz - rz,
    friction: def.style === 'ice' ? 0.16 : 0.95,
  };
}

export function isCrateThrowable(def: Pick<CrateDef, 'kind' | 'throwable'>): boolean {
  return def.throwable ?? def.kind === 'wood';
}

export function getThrowOrigin(x: number, y: number, z: number, yaw: number): Vec3 {
  return {
    x: x - Math.sin(yaw) * 0.85,
    y: y + 1.12,
    z: z - Math.cos(yaw) * 0.85,
  };
}

export function computeThrowVelocity(yaw: number, power: number, playerVx = 0, playerVz = 0): Vec3 {
  const p = Math.max(0, Math.min(1, Number.isFinite(power) ? power : 0.5));
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const horizSpeed = 7.4 + p * 9.2;
  const vy = 5.8 + p * 4.8;
  return {
    x: fx * horizSpeed + playerVx * 0.22,
    y: vy,
    z: fz * horizSpeed + playerVz * 0.22,
  };
}

/**
 * Samples a ballistic arc using the exact airborne drag & gravity integration used in stepWorld.
 */
export function sampleThrowArc(
  origin: Vec3,
  vel: Vec3,
  gravity: number,
  steps = 12,
  dtStep = 0.068,
): Vec3[] {
  const pts: Vec3[] = [];
  const substeps = 4;
  const h = dtStep / substeps;
  const drag = Math.exp(-1.5 * h);
  let x = origin.x;
  let y = origin.y;
  let z = origin.z;
  let vx = vel.x;
  let vy = vel.y;
  let vz = vel.z;
  for (let i = 0; i < steps; i++) {
    for (let s = 0; s < substeps; s++) {
      vy = Math.max(-34, vy - gravity * h);
      x += vx * h;
      z += vz * h;
      y += vy * h;
      vx *= drag;
      vz *= drag;
    }
    pts.push({ x, y, z });
  }
  return pts;
}

export function getSwingRopeBobPos(def: Pick<SwingRopeDef, 'pivot' | 'length' | 'axis'>, angle: number): Vec3 {
  if (def.axis === 'x') {
    return {
      x: def.pivot.x + Math.sin(angle) * def.length,
      y: def.pivot.y - Math.cos(angle) * def.length,
      z: def.pivot.z,
    };
  }
  return {
    x: def.pivot.x,
    y: def.pivot.y - Math.cos(angle) * def.length,
    z: def.pivot.z + Math.sin(angle) * def.length,
  };
}

export function isCrusherHittingWall(
  wall: BreakableWallDef,
  box: { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number },
  speed: number,
): boolean {
  const minSpeed = wall.minImpactSpeed ?? 1.2;
  if (speed < minSpeed) return false;
  const pad = 0.35;
  const wMinX = wall.pos.x - wall.size.x / 2 - pad;
  const wMaxX = wall.pos.x + wall.size.x / 2 + pad;
  const wMinY = wall.pos.y - wall.size.y / 2 - pad;
  const wMaxY = wall.pos.y + wall.size.y / 2 + pad;
  const wMinZ = wall.pos.z - wall.size.z / 2 - pad;
  const wMaxZ = wall.pos.z + wall.size.z / 2 + pad;
  return (
    box.maxX >= wMinX &&
    box.minX <= wMaxX &&
    box.maxY >= wMinY &&
    box.minY <= wMaxY &&
    box.maxZ >= wMinZ &&
    box.minZ <= wMaxZ
  );
}

export function evaluateWaterSurge(
  def: Pick<WaterSurgeDef, 'minY' | 'maxY' | 'period' | 'phase'>,
  elapsedSeconds: number,
): { currentY: number; phase: 'low' | 'warning' | 'high' } {
  const period = Math.max(2, def.period);
  const raw = ((elapsedSeconds + (def.phase ?? 0)) % period + period) % period;
  const u = raw / period;
  const span = def.maxY - def.minY;
  if (u < 0.42) {
    return { currentY: def.minY, phase: 'low' };
  }
  if (u < 0.58) {
    const t = (u - 0.42) / 0.16;
    return { currentY: def.minY + span * 0.14 * t, phase: 'warning' };
  }
  if (u < 0.68) {
    const t = (u - 0.58) / 0.10;
    const frac = 0.14 + 0.86 * t;
    return { currentY: def.minY + span * frac, phase: frac >= 0.35 ? 'high' : 'warning' };
  }
  if (u < 0.82) {
    return { currentY: def.maxY, phase: 'high' };
  }
  const t = (u - 0.82) / 0.18;
  const frac = 1 - t;
  return { currentY: def.minY + span * frac, phase: frac <= 0.2 ? 'low' : 'high' };
}
