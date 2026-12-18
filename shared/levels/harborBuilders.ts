import {
  CRATE_HALF_SIZE,
  type BreakableWallDef,
  type CheckpointDef,
  type ConduitDef,
  type CrateDef,
  type GateLockCondition,
  type LandmarkDef,
  type LeverDef,
  type MovingPlatformDef,
  type PlatformDef,
  type PlatformStyle,
  type PuzzleSymbol,
  type SignalGateDef,
  type Vec3,
} from '../types.ts';

export const HARBOR_WATERLINE = -3.6;
export const HARBOR_KILL_Y = -5.5;

/** Creates a platform whose walkable top surface sits at exact world `topY`. */
export function plat(
  id: string,
  x: number,
  topY: number,
  z: number,
  w: number,
  d: number,
  style: PlatformStyle = 'pier',
  opts?: {
    h?: number;
    hasPilings?: boolean;
    hasRailings?: PlatformDef['hasRailings'];
    friction?: number;
    containerColor?: string;
    hasUnderside?: boolean;
  },
): PlatformDef {
  const h = opts?.h ?? (style === 'container' ? 2.6 : style === 'beam' ? 0.42 : style === 'net_pad' ? 0.45 : style === 'pier' ? 0.9 : 1.2);
  return {
    id,
    pos: { x, y: topY - h / 2, z },
    size: { x: w, y: h, z: d },
    style,
    hasPilings: opts?.hasPilings ?? (style === 'pier' || style === 'concrete' || style === 'stone'),
    waterlineY: HARBOR_WATERLINE,
    ...(opts?.hasRailings ? { hasRailings: opts.hasRailings } : {}),
    ...(opts?.friction !== undefined ? { friction: opts.friction } : {}),
    ...(opts?.containerColor ? { containerColor: opts.containerColor } : {}),
    ...(opts?.hasUnderside !== undefined ? { hasUnderside: opts.hasUnderside } : {}),
  };
}

/** Creates a solid vertical blocking wall whose bottom rests at `baseY` and top sits at `baseY + h`. */
export function wall(
  id: string,
  x: number,
  baseY: number,
  z: number,
  w: number,
  h: number,
  d: number,
  style: PlatformStyle = 'wall',
  containerColor?: string,
): PlatformDef {
  return {
    id,
    pos: { x, y: baseY + h / 2, z },
    size: { x: w, y: h, z: d },
    style,
    ...(containerColor ? { containerColor } : {}),
  };
}

/** Builds short walkable steps rising from `fromY` to `toY` along -Z (or +Z / +/-X). */
export function stairs(
  prefix: string,
  startX: number,
  fromY: number,
  startZ: number,
  endX: number,
  toY: number,
  endZ: number,
  width: number,
  steps: number,
  style: PlatformStyle = 'step',
): PlatformDef[] {
  const out: PlatformDef[] = [];
  const dx = endX - startX;
  const dz = endZ - startZ;
  const alongZ = Math.abs(dz) >= Math.abs(dx);
  const segLen = Math.hypot(dx, dz) / steps;
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps;
    const topY = fromY + ((i + 1) / steps) * (toY - fromY);
    const sx = alongZ ? width : segLen + 0.14;
    const sz = alongZ ? segLen + 0.14 : width;
    out.push(
      plat(`${prefix}_s${i + 1}`, startX + dx * t, topY, startZ + dz * t, sx, sz, style, {
        h: Math.max(0.55, topY - fromY + 0.45),
        hasPilings: false,
      }),
    );
  }
  return out;
}

/** Creates a checkpoint whose base sits squarely on `topY`. */
export function cp(
  prefix: string,
  index: number,
  x: number,
  topY: number,
  z: number,
  objectiveAfter: string,
  spawnOffset?: Vec3,
): CheckpointDef {
  return {
    id: `${prefix}_cp${index}`,
    index,
    pos: { x, y: topY, z },
    ...(spawnOffset ? { spawnOffset } : {}),
    objectiveAfter,
  };
}

/** Creates a crate/prop resting cleanly on `topY`. */
export function prop(
  id: string,
  x: number,
  topY: number,
  z: number,
  kind: 'wood' | 'heavy',
  opts?: {
    propType?: CrateDef['propType'];
    throwable?: boolean;
    maxRoamRadius?: number;
    label?: string;
  },
): CrateDef {
  return {
    id,
    spawn: { x, y: topY + CRATE_HALF_SIZE + 0.04, z },
    kind,
    ...(opts?.propType ? { propType: opts.propType } : {}),
    ...(opts?.throwable !== undefined ? { throwable: opts.throwable } : {}),
    ...(opts?.maxRoamRadius !== undefined ? { maxRoamRadius: opts.maxRoamRadius } : {}),
    ...(opts?.label ? { label: opts.label } : {}),
  };
}

/**
 * Creates a mid-level dual-lock door gate framed by tall solid flanking walls (h = 5.4m)
 * so players cannot bypass or jump+mantle around it without unlocking both locks.
 */
export function dualLockGate(opts: {
  id: string;
  x: number;
  baseY: number;
  z: number;
  openingW?: number;
  totalSpanW?: number;
  gateH?: number;
  signalId: string;
  symbol?: PuzzleSymbol;
  frameTitle: string;
  hint: string;
  lockA: GateLockCondition;
  lockB: GateLockCondition;
  conduitFromA?: Vec3;
  conduitFromB?: Vec3;
}): { platforms: PlatformDef[]; gate: SignalGateDef; conduits: ConduitDef[] } {
  const openingW = opts.openingW ?? 4.8;
  const totalSpanW = opts.totalSpanW ?? 14.0;
  const gateH = opts.gateH ?? 4.6;
  const wingW = Math.max(2.2, (totalSpanW - openingW) / 2);
  const leftX = opts.x - openingW / 2 - wingW / 2;
  const rightX = opts.x + openingW / 2 + wingW / 2;
  const wallH = gateH + 0.8;
  const platforms: PlatformDef[] = [
    wall(`${opts.id}_wing_l`, leftX, opts.baseY, opts.z, wingW, wallH, 1.35, 'concrete'),
    wall(`${opts.id}_wing_r`, rightX, opts.baseY, opts.z, wingW, wallH, 1.35, 'concrete'),
  ];
  const gate: SignalGateDef = {
    id: opts.id,
    kind: 'door',
    pos: { x: opts.x, y: opts.baseY + gateH / 2, z: opts.z },
    size: { x: openingW, y: gateH, z: 0.9 },
    signalId: opts.signalId,
    symbol: opts.symbol ?? 'circle',
    requiredCount: 2,
    soloRequiredCount: 2,
    openOffset: { x: 0, y: gateH + 0.9, z: 0 },
    stayOpenOnceSolved: true,
    frameTitle: opts.frameTitle,
    hint: opts.hint,
    lockConditions: [opts.lockA, opts.lockB],
  };
  const conduits: ConduitDef[] = [];
  if (opts.conduitFromA) {
    conduits.push({
      signalId: opts.signalId,
      symbol: opts.lockA.symbol,
      points: [
        { x: opts.conduitFromA.x, y: opts.baseY + 0.05, z: opts.conduitFromA.z },
        { x: opts.x - 1.4, y: opts.baseY + 0.05, z: opts.z + 0.6 },
      ],
    });
  }
  if (opts.conduitFromB) {
    conduits.push({
      signalId: opts.signalId,
      symbol: opts.lockB.symbol,
      points: [
        { x: opts.conduitFromB.x, y: opts.baseY + 0.05, z: opts.conduitFromB.z },
        { x: opts.x + 1.4, y: opts.baseY + 0.05, z: opts.z + 0.6 },
      ],
    });
  }
  return { platforms, gate, conduits };
}

type TowerSide = 'east' | 'west' | 'north' | 'south';

function computeCraneTowerPlacement(
  hookX: number,
  hookZ: number,
  towerSide: TowerSide,
  jibLength: number,
): { tx: number; tz: number; rotY: number } {
  const reach = jibLength - 1.4;
  if (towerSide === 'east') return { tx: hookX + reach, tz: hookZ, rotY: 0 };
  if (towerSide === 'west') return { tx: hookX - reach, tz: hookZ, rotY: Math.PI };
  if (towerSide === 'north') return { tx: hookX, tz: hookZ - reach, rotY: Math.PI / 2 };
  return { tx: hookX, tz: hookZ + reach, rotY: -Math.PI / 2 };
}

/**
 * Strictly vertical-hoist tower crane + aligned moving platform + grounded concrete pylon.
 * Note: `lowTopY` and `highTopY` are exact walkable deck top Y elevations.
 */
export function craneHoistPair(opts: {
  id: string;
  x: number;
  z: number;
  lowTopY: number;
  highTopY: number;
  towerSide: TowerSide;
  towerBaseY?: number;
  jibLength?: number;
  sizeW?: number;
  sizeD?: number;
  speed?: number;
  pauseSeconds?: number;
  requiredSignal?: string;
  symbol?: PuzzleSymbol;
  mode?: 'loop' | 'toggle';
  colorVariant?: LandmarkDef['colorVariant'];
  skipPylon?: boolean;
}): { movingPlatform: MovingPlatformDef; landmark: LandmarkDef; pylon: PlatformDef | null } {
  const jibLength = opts.jibLength ?? 10.2;
  const h = 0.55;
  const w = opts.sizeW ?? 4.0;
  const d = opts.sizeD ?? 4.0;
  const towerBaseY = opts.towerBaseY ?? Math.max(opts.lowTopY - 0.5, opts.highTopY - 10.0);
  const { tx, tz, rotY } = computeCraneTowerPlacement(opts.x, opts.z, opts.towerSide, jibLength);
  const cableTopY = towerBaseY + 13.5;

  return {
    movingPlatform: {
      id: opts.id,
      size: { x: w, y: h, z: d },
      waypoints: [
        { x: opts.x, y: opts.lowTopY - h / 2, z: opts.z },
        { x: opts.x, y: opts.highTopY - h / 2, z: opts.z },
      ],
      speed: opts.speed ?? 3.1,
      pauseSeconds: opts.pauseSeconds ?? 1.8,
      ...(opts.requiredSignal ? { requiredSignal: opts.requiredSignal } : {}),
      ...(opts.symbol ? { symbol: opts.symbol } : {}),
      ...(opts.mode ? { mode: opts.mode } : {}),
      style: 'crane_hoist',
      cableTopY,
    },
    landmark: {
      id: `${opts.id}_tower`,
      kind: 'crane_hoist',
      pos: { x: tx, y: towerBaseY, z: tz },
      rotY,
      jibLength,
      staticHook: true,
      colorVariant: opts.colorVariant ?? 'ochre',
    },
    pylon: opts.skipPylon
      ? null
      : plat(`${opts.id}_pylon`, tx, towerBaseY, tz, 3.6, 3.6, 'concrete', { h: 1.6, hasPilings: true }),
  };
}

/**
 * Strictly vertical heavy-crusher crane drop paired with a cracked breakable wall and timed winch lever.
 * Pulling the lever drops the wrecking block vertically through the wall to shatter it, then automatically
 * hoists the block back above doorway height so it never obstructs passage.
 */
export function craneCrusherPair(opts: {
  id: string;
  x: number;
  baseY: number;
  z: number;
  wallW?: number;
  wallH?: number;
  wallD?: number;
  variant?: BreakableWallDef['variant'];
  towerSide: TowerSide;
  jibLength?: number;
  leverPos: Vec3;
  leverLabel?: string;
  symbol?: PuzzleSymbol;
  wallSignalId?: string;
  flankTotalW?: number;
  flankAxis?: 'x' | 'z';
  skipPylon?: boolean;
}): {
  wallDef: BreakableWallDef;
  crusher: MovingPlatformDef;
  lever: LeverDef;
  landmark: LandmarkDef;
  platforms: PlatformDef[];
  conduit: ConduitDef;
} {
  const wallW = opts.wallW ?? 4.6;
  const wallH = opts.wallH ?? 4.4;
  const wallD = opts.wallD ?? 1.2;
  const jibLength = opts.jibLength ?? 10.2;
  const towerBaseY = opts.baseY;
  const { tx, tz, rotY } = computeCraneTowerPlacement(opts.x, opts.z, opts.towerSide, jibLength);
  const blockH = 1.9;
  const parkY = opts.baseY + wallH + 2.3;
  const smashY = opts.baseY + 1.15;
  const sigDrop = `${opts.id}_drop`;

  const platforms: PlatformDef[] = [];
  if (!opts.skipPylon) {
    platforms.push(plat(`${opts.id}_pylon`, tx, towerBaseY, tz, 3.6, 3.6, 'concrete', { h: 1.6, hasPilings: true }));
  }
  if (opts.flankTotalW && opts.flankTotalW > wallW) {
    const axis = opts.flankAxis ?? 'x';
    if (axis === 'x') {
      const wing = (opts.flankTotalW - wallW) / 2;
      platforms.push(
        wall(`${opts.id}_fl_l`, opts.x - wallW / 2 - wing / 2, opts.baseY, opts.z, wing, wallH + 0.8, wallD + 0.25, 'concrete'),
        wall(`${opts.id}_fl_r`, opts.x + wallW / 2 + wing / 2, opts.baseY, opts.z, wing, wallH + 0.8, wallD + 0.25, 'concrete'),
      );
    } else {
      const wing = (opts.flankTotalW - wallD) / 2;
      platforms.push(
        wall(`${opts.id}_fl_l`, opts.x, opts.baseY, opts.z - wallD / 2 - wing / 2, wallW + 0.25, wallH + 0.8, wing, 'concrete'),
        wall(`${opts.id}_fl_r`, opts.x, opts.baseY, opts.z + wallD / 2 + wing / 2, wallW + 0.25, wallH + 0.8, wing, 'concrete'),
      );
    }
  }

  return {
    wallDef: {
      id: `${opts.id}_wall`,
      pos: { x: opts.x, y: opts.baseY + wallH / 2, z: opts.z },
      size: { x: wallW, y: wallH, z: wallD },
      variant: opts.variant ?? 'concrete',
      minImpactSpeed: 1.2,
      ...(opts.wallSignalId ? { signalId: opts.wallSignalId } : {}),
      label: 'Cracked Barricade',
    },
    crusher: {
      id: `${opts.id}_block`,
      size: { x: Math.min(3.2, Math.max(2.2, wallW - 0.8)), y: blockH, z: Math.max(1.8, Math.min(2.8, wallD + 0.8)) },
      waypoints: [
        { x: opts.x, y: parkY, z: opts.z },
        { x: opts.x, y: smashY, z: opts.z },
      ],
      speed: 7.2,
      pauseSeconds: 0.4,
      requiredSignal: sigDrop,
      symbol: opts.symbol ?? 'diamond',
      style: 'wrecking_block',
      cableTopY: towerBaseY + 13.5,
      mode: 'toggle',
      isHeavyCrusher: true,
    },
    lever: {
      id: `${opts.id}_lever`,
      pos: { ...opts.leverPos },
      signalId: sigDrop,
      symbol: opts.symbol ?? 'diamond',
      latchSeconds: 2.2,
      label: opts.leverLabel ?? 'Crane Drop Winch',
      visual: 'winch',
    },
    landmark: {
      id: `${opts.id}_tower`,
      kind: 'crane_hoist',
      pos: { x: tx, y: towerBaseY, z: tz },
      rotY,
      jibLength,
      staticHook: true,
      colorVariant: 'rust',
    },
    platforms,
    conduit: {
      signalId: sigDrop,
      symbol: opts.symbol ?? 'diamond',
      points: [
        { x: opts.leverPos.x, y: opts.leverPos.y + 0.05, z: opts.leverPos.z },
        { x: opts.x, y: opts.baseY + 0.05, z: opts.z + (opts.leverPos.z >= opts.z ? wallD / 2 + 0.4 : -(wallD / 2 + 0.4)) },
      ],
    },
  };
}
