export const SAVE_SCHEMA_VERSION = 1;
export const SIM_TICK_RATE = 60;
export const SIM_DT = 1 / SIM_TICK_RATE;
export const SNAPSHOT_RATE = 20;
export const MAX_PLAYERS_PER_ROOM = 4;
export const MAX_WS_PAYLOAD_BYTES = 8192;

/**
 * Shared physics constants — identical across all ten character types
 * so character choice and outfits remain strictly cosmetic.
 */
export const PLAYER_PHYSICS = {
  radius: 0.42,
  height: 1.35,
  walkSpeed: 6.4,
  runSpeed: 9.2,
  groundAccel: 54,
  groundDecel: 48,
  airAccel: 22,
  airDecel: 6,
  gravity: 28,
  maxFallSpeed: 34,
  jumpSpeed: 11.4,
  jumpCutMultiplier: 0.5,
  coyoteTime: 0.12,
  jumpBufferTime: 0.14,
  groundSnapEpsilon: 0.08,
  grabReach: 2.35,
  interactReach: 2.6,
  respawnHoldSeconds: 0.65,
  carrySpeedMultiplier: 0.88,
  carryJumpMultiplier: 0.92,
} as const;

export const CRATE_HALF_SIZE = 0.52;

export type CharacterType =
  | 'bean'
  | 'gearbit'
  | 'jelly'
  | 'sprout'
  | 'fox'
  | 'penguin'
  | 'minibot'
  | 'frog'
  | 'wisp'
  | 'drake';
export type EmoteType = 'wave' | 'cheer' | 'spin' | 'sit';
export type QuickChatId = 'come_here' | 'wait' | 'help' | 'ready' | 'nice';
export type GraphicsQuality = 'low' | 'medium' | 'high';
export type TextSize = 'normal' | 'large';
export type PuzzleSymbol = 'circle' | 'triangle' | 'diamond' | 'square';

export const QUICK_CHAT_OPTIONS: ReadonlyArray<{ id: QuickChatId; label: string; key: string }> = [
  { id: 'come_here', label: 'Come here', key: '1' },
  { id: 'wait', label: 'Wait', key: '2' },
  { id: 'help', label: 'Help', key: '3' },
  { id: 'ready', label: 'Ready', key: '4' },
  { id: 'nice', label: 'Nice!', key: '5' },
];

export const EMOTE_OPTIONS: ReadonlyArray<{ id: EmoteType; label: string }> = [
  { id: 'wave', label: 'Wave' },
  { id: 'cheer', label: 'Cheer' },
  { id: 'spin', label: 'Spin' },
  { id: 'sit', label: 'Sit' },
];

export const PUZZLE_SYMBOL_META: Record<PuzzleSymbol, { color: string; code: string; label: string }> = {
  circle: { color: '#f59e0b', code: 'A', label: 'Amber Circle' },
  triangle: { color: '#14b8a6', code: 'B', label: 'Teal Triangle' },
  diamond: { color: '#ec4899', code: 'C', label: 'Rose Diamond' },
  square: { color: '#3b82f6', code: 'D', label: 'Cobalt Square' },
};

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface KeyBindings {
  forward: string;
  backward: string;
  left: string;
  right: string;
  jump: string;
  interact: string;
  run: string;
  respawn: string;
  ping: string;
  rotate?: string;
}

export interface PlayerSettings {
  mouseSensitivity: number;
  invertY: boolean;
  cameraShake: boolean;
  cameraDistance: number;
  reducedMotion: boolean;
  graphicsQuality: GraphicsQuality;
  shadows: boolean;
  particles: boolean;
  bloom: boolean;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  showTutorials: boolean;
  assistMode: boolean;
  highContrast: boolean;
  textSize: TextSize;
  hintDelaySeconds: number;
  keyBindings: KeyBindings;
}

export const DEFAULT_KEY_BINDINGS: KeyBindings = {
  forward: 'KeyW',
  backward: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  jump: 'Space',
  interact: 'KeyE',
  run: 'ShiftLeft',
  respawn: 'KeyR',
  ping: 'KeyQ',
  rotate: 'KeyF',
};

export const DEFAULT_SETTINGS: PlayerSettings = {
  mouseSensitivity: 1.0,
  invertY: false,
  cameraShake: true,
  cameraDistance: 8.6,
  reducedMotion: false,
  graphicsQuality: 'medium',
  shadows: true,
  particles: true,
  bloom: true,
  masterVolume: 0.75,
  musicVolume: 0.45,
  sfxVolume: 0.85,
  muted: false,
  showTutorials: true,
  assistMode: false,
  highContrast: false,
  textSize: 'normal',
  hintDelaySeconds: 20,
  keyBindings: { ...DEFAULT_KEY_BINDINGS },
};

export type CosmeticSlot = 'hair' | 'headwear' | 'top' | 'bottom' | 'footwear' | 'accessory' | 'full';
export type CosmeticRarity = 'starter' | 'common' | 'rare' | 'epic' | 'legendary';

export interface CosmeticLoadout {
  hair: string | null;
  hairColor: string;
  headwear: string | null;
  top: string | null;
  topColor: string | null;
  bottom: string | null;
  bottomColor: string | null;
  footwear: string | null;
  accessory: string | null;
  fullOutfit: string | null;
}

export type CosmeticLoadoutPatch = Partial<CosmeticLoadout>;

export const DEFAULT_HAIR_COLOR = '#3b2416';

export const DEFAULT_LOADOUT: CosmeticLoadout = {
  hair: null,
  hairColor: DEFAULT_HAIR_COLOR,
  headwear: null,
  top: null,
  topColor: null,
  bottom: null,
  bottomColor: null,
  footwear: null,
  accessory: null,
  fullOutfit: 'starter_badge',
};

export interface CharacterDef {
  id: CharacterType;
  name: string;
  tagline: string;
  glyph: string;
  price: number;
  starter: boolean;
  rarity?: CosmeticRarity;
  accentColor: string;
}

export interface OutfitDef {
  id: string;
  name: string;
  price: number;
  starter: boolean;
  rarity?: CosmeticRarity;
  slot: CosmeticSlot;
  description: string;
  category: 'head' | 'neck' | 'body' | 'cape' | 'full';
  accentColor: string;
  theme?: string;
  coversHair?: boolean;
  coversHeadwear?: boolean;
  coversEyes?: boolean;
  coversBack?: boolean;
  isEyewear?: boolean;
  isBack?: boolean;
  tintable?: boolean;
  bundleItemIds?: string[];
}

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  bonusCoins: number;
}

export type LevelDifficulty =
  | 'Tutorial'
  | 'Tutorial+'
  | 'Very Easy'
  | 'Very Easy+'
  | 'Easy-'
  | 'Easy'
  | 'Easy+'
  | 'Easy-Medium-'
  | 'Easy-Medium'
  | 'Easy-Medium Finale'
  | 'Medium'
  | 'Medium+'
  | 'Medium-Hard'
  | 'Hard'
  | 'Hard+'
  | 'Expert'
  | 'Expert+';

export interface WorldWaterSpec {
  enabled: boolean;
  levelY: number;
  shallowColor: string;
  deepColor: string;
  foamColor: string;
  specularColor: string;
  waveSpeed: number;
}

export interface WorldThemeSpec {
  worldId: string;
  name: string;
  accentColor: string;
  primaryColor: string;
  secondaryColor: string;
  paletteSwatches: readonly string[];
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  skyBottom: string;
  sunDir: readonly [number, number, number];
  sunColor: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  keyColor: string;
  keyIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  rimColor: string;
  rimIntensity: number;
  exposure: number;
  envIntensity: number;
  bloomStrength: number;
  bloomThreshold: number;
  bloomRadius: number;
  water: WorldWaterSpec;
  ambientParticleColor: string;
}

export interface GateBranchSpec {
  label: string;
  checkpoints: string;
  kind: 'key_object' | 'mechanism';
}

export interface LevelGatePlan {
  hubCheckpoint: number;
  gateName: string;
  branchA: GateBranchSpec;
  branchB: GateBranchSpec;
}

export interface WorldCatalogEntry {
  id: string;
  index: number;
  name: string;
  theme: string;
  difficultyRange: string;
  accentColor: string;
  skyColor: string;
  palette: readonly string[];
  description: string;
  landmarks: readonly string[];
}

export interface LevelCatalogEntry {
  id: string;
  worldId: string;
  worldIndex: number;
  levelIndex: number;
  code: string;
  name: string;
  role: string;
  difficulty: LevelDifficulty;
  difficultyScore: number;
  theme: string;
  palette: readonly string[];
  summary: string;
  puzzleFocus: string;
  playable: boolean;
  status: 'playable' | 'in_development';
  estimatedMinutes: number;
  plannedCheckpoints: number;
  mechanics: string[];
  puzzleIds: string[];
  gateConditions: LevelGatePlan;
  geometryRef: string | null;
  startRef: string;
  finishRef: string;
}

export type PlatformStyle =
  | 'island'
  | 'timber'
  | 'pier'
  | 'stone'
  | 'concrete'
  | 'steel'
  | 'sandstone'
  | 'step'
  | 'wall'
  | 'ice'
  | 'container'
  | 'beam'
  | 'net_pad';

export interface PlatformDef {
  id: string;
  pos: Vec3;
  size: Vec3;
  style: PlatformStyle;
  friction?: number; // 1 = normal, < 0.25 = slippery
  hasUnderside?: boolean;
  hasPilings?: boolean;
  waterlineY?: number;
  hasRailings?: { north?: boolean; south?: boolean; east?: boolean; west?: boolean };
  containerColor?: string;
}

export interface MovingPlatformDef {
  id: string;
  size: Vec3;
  waypoints: Vec3[];
  speed: number;
  pauseSeconds: number;
  requiredSignal?: string;
  requiredCount?: number;
  symbol?: PuzzleSymbol;
  style?: 'default' | 'crane_hoist' | 'barge' | 'container' | 'wrecking_block' | 'raft' | 'flood_basin';
  cableTopY?: number;
  mode?: 'loop' | 'toggle';
  isHeavyCrusher?: boolean;
  color?: string;
}

export interface ConveyorDef {
  id: string;
  pos: Vec3;
  size: Vec3;
  dirX: number;
  dirZ: number;
  speed: number;
}

export interface WindFanDef {
  id: string;
  pos: Vec3; // base center
  radius: number;
  height: number;
  liftAccel: number;
  dirX?: number;
  dirZ?: number;
  pushAccel?: number;
  affectsLightOnly?: boolean;
  requiredSignal?: string;
  symbol?: PuzzleSymbol;
}

export interface SeesawDef {
  id: string;
  pivot: Vec3;
  length: number; // along axis
  width: number;
  thickness: number;
  axis: 'x' | 'z';
  maxAngleRad: number;
  restBias?: number;
  springK?: number;
  stabilizeSignal?: string;
  stabilizeRequiredCount?: number;
}

export type CratePropType =
  | 'crate'
  | 'buoy'
  | 'fuse'
  | 'barrel'
  | 'battery'
  | 'key_cube'
  | 'anchor'
  | 'magnet'
  | 'lens'
  | 'weight'
  | 'stone';

export interface CrateDef {
  id: string;
  spawn: Vec3;
  kind: 'wood' | 'heavy';
  propType?: CratePropType;
  throwable?: boolean;
  maxRoamRadius?: number;
  label?: string;
}

export interface CrateResetPadDef {
  id: string;
  pos: Vec3;
  crateIds: string[];
  breakableWallIds?: string[];
  plateIdsToUnlatch?: string[];
  label: string;
}

export interface PressurePlateDef {
  id: string;
  pos: Vec3;
  radius: number;
  signalId: string;
  symbol: PuzzleSymbol;
  label: string;
  crateOnly?: boolean;
  latchOncePressed?: boolean;
  requiredCrates?: number;
  visual?: 'plate' | 'basket' | 'socket' | 'scale' | 'switch' | 'float_switch';
}

export interface LeverDef {
  id: string;
  pos: Vec3;
  signalId: string;
  symbol: PuzzleSymbol;
  latchSeconds: number; // 0 = permanent toggle, >0 = timed hold
  label: string;
  visual?: 'lever' | 'valve' | 'winch' | 'capstan';
}

export interface GateLockCondition {
  id: string;
  label: string;
  symbol: PuzzleSymbol;
  sourceType: 'plate' | 'lever' | 'sequence' | 'log' | 'wall';
  sourceId: string;
}

export interface SignalGateDef {
  id: string;
  kind: 'bridge' | 'door';
  pos: Vec3; // closed position for door, extended center for bridge
  size: Vec3;
  signalId: string;
  symbol: PuzzleSymbol;
  requiredCount: number;
  soloRequiredCount?: number;
  openOffset?: Vec3; // for doors sliding up/aside
  retractAxis?: 'x' | 'z'; // for bridges extending along axis
  stayOpenOnceSolved?: boolean;
  hint: string;
  frameTitle?: string;
  lockConditions?: GateLockCondition[];
}

export interface SweeperDef {
  id: string;
  pivot: Vec3;
  armLength: number;
  armRadius: number;
  angularSpeed: number;
  knockback: number;
  bothSides?: boolean;
}

export interface CheckpointDef {
  id: string;
  index: number; // 1-based
  pos: Vec3;
  spawnOffset?: Vec3;
  objectiveAfter: string;
}

export interface CoinCacheDef {
  id: string;
  pos: Vec3;
  coins: number;
  label: string;
}

export interface TutorialHintDef {
  id: string;
  pos: Vec3;
  radius: number;
  title: string;
  body: string;
}

export interface LandmarkDef {
  id: string;
  kind:
    | 'crane'
    | 'crane_hoist'
    | 'gear_tower'
    | 'chimney'
    | 'arch_post'
    | 'windmill'
    | 'floating_islet'
    | 'lighthouse'
    | 'tugboat'
    | 'container_stack'
    | 'aqueduct'
    | 'canyon_temple'
    | 'skyscraper'
    | 'liberty_monument';
  pos: Vec3;
  scale?: number;
  rotY?: number;
  colorVariant?: 'red' | 'teal' | 'navy' | 'ochre' | 'rust' | 'green';
  /** Optional world-Y top where a vertical hoist cable originates (matches crane_hoist) */
  jibLength?: number;
  /** Disable ambient vertical hook bob when aligned directly above a live moving platform */
  staticHook?: boolean;
}

export interface ConduitDef {
  points: Vec3[];
  signalId: string;
  symbol: PuzzleSymbol;
}

export interface LogPieceDef {
  id: string;
  spawn: Vec3;
  length: number;
  radius: number;
  notchMark: 1 | 2 | 3;
  initialYawQuarter?: 0 | 1 | 2 | 3; // 0/2 aligns along Z, 1/3 aligns along X
  label?: string;
}

export interface LogSlotDef {
  id: string;
  pos: Vec3; // bridge surface top center
  length: number;
  width: number;
  axis: 'x' | 'z';
  requiredNotch: 1 | 2 | 3;
  bridgeGroupId?: string;
  signalId?: string;
  symbol?: PuzzleSymbol;
  label: string;
}

export interface LogResetPadDef {
  id: string;
  pos: Vec3;
  logIds: string[];
  label: string;
}

export interface SequencePedestalDef {
  id: string;
  pos: Vec3;
  symbol: PuzzleSymbol;
  label: string;
}

export interface SequencePuzzleDef {
  id: string;
  mode: 'order' | 'memory';
  pedestals: SequencePedestalDef[];
  sequence: PuzzleSymbol[];
  muralPos: Vec3;
  muralYaw: number;
  replayPadPos?: Vec3;
  signalId: string;
  symbol: PuzzleSymbol;
  label: string;
}

export interface MirrorNodeDef {
  id: string;
  pos: Vec3;
  initialDirIndex: number; // 0..7 in 45-degree steps: 0=-Z, 1=+X-Z, 2=+X, 3=+X+Z, 4=+Z, 5=-X+Z, 6=-X, 7=-X-Z
  label: string;
}

export interface MirrorPuzzleDef {
  id: string;
  emitterPos: Vec3;
  emitterDirIndex: number; // 0..7
  mirrors: MirrorNodeDef[];
  receiverPos: Vec3;
  receiverRadius?: number;
  maxRange: number;
  signalId: string;
  symbol: PuzzleSymbol;
  label: string;
}

export interface SafePathDef {
  id: string;
  origin: Vec3; // center of the grid along X, center of row 0 along Z, top surface Y
  rows: number;
  cols: number;
  tileSize: number;
  gap: number;
  dirZ?: -1 | 1;
  safePattern: PuzzleSymbol[];
  rowSymbols: PuzzleSymbol[][];
  muralPos: Vec3;
  muralYaw: number;
  label: string;
}

export interface PendulumDef {
  id: string;
  pivot: Vec3;
  length: number;
  bobRadius: number;
  axis: 'x' | 'z';
  maxAngleRad: number;
  speed: number;
  phase?: number;
  knockback: number;
}

export interface RotatingPlatformDef {
  id: string;
  pos: Vec3;
  radius: number;
  thickness: number;
  angularSpeed: number;
  initialAngle?: number;
  style?: 'gear' | 'timber' | 'ice';
  requiredSignal?: string;
  symbol?: PuzzleSymbol;
}

export interface BreakableWallDef {
  id: string;
  pos: Vec3;
  size: Vec3;
  variant?: 'concrete' | 'brick' | 'timber' | 'container';
  minImpactSpeed?: number;
  signalId?: string;
  label?: string;
}

export interface ClimbNetDef {
  id: string;
  pos: Vec3; // horizontal center (x, z); y unused in favor of minY/maxY
  minY: number;
  maxY: number;
  width: number;
  depth?: number;
  facingAxis?: 'x' | 'z';
  exitOffsetX?: number;
  exitOffsetZ?: number;
  style?: 'net' | 'ladder';
}

export interface SwingRopeDef {
  id: string;
  pivot: Vec3;
  length: number;
  axis: 'x' | 'z';
  maxAngleRad: number;
  speed: number;
  phase?: number;
}

export interface WaterSurgeDef {
  id: string;
  pos: Vec3; // horizontal center (x, z); y unused in favor of minY/maxY
  size: { x: number; z: number };
  minY: number;
  maxY: number;
  period: number;
  phase?: number;
}

export type SceneryPropKind =
  | 'barrel_cluster'
  | 'rope_post'
  | 'timber_beam_rack'
  | 'gear_machinery'
  | 'signpost'
  | 'planter'
  | 'support_truss'
  | 'hanging_rope'
  | 'lantern_post'
  | 'anvil_bench'
  | 'banner_arch'
  | 'container'
  | 'bollard'
  | 'buoy'
  | 'lifebuoy_post'
  | 'hazard_bumper'
  | 'harbor_winch';

export interface SceneryPropDef {
  id: string;
  kind: SceneryPropKind;
  pos: Vec3;
  rotY?: number;
  scale?: number;
  text?: string;
  color?: string;
}

export interface LevelDef {
  id: string;
  worldId: string;
  code: string;
  name: string;
  initialObjective: string;
  killY: number;
  gravityMultiplier?: number;
  spawn: Vec3;
  spawnYaw: number;
  finish: {
    pos: Vec3;
    radius: number;
    requiredSignal?: string;
    symbol?: PuzzleSymbol;
  };
  platforms: PlatformDef[];
  movingPlatforms: MovingPlatformDef[];
  conveyors: ConveyorDef[];
  windFans: WindFanDef[];
  seesaws: SeesawDef[];
  crates: CrateDef[];
  crateResetPads: CrateResetPadDef[];
  plates: PressurePlateDef[];
  levers: LeverDef[];
  gates: SignalGateDef[];
  sweepers: SweeperDef[];
  checkpoints: CheckpointDef[];
  coinCaches: CoinCacheDef[];
  tutorials: TutorialHintDef[];
  landmarks: LandmarkDef[];
  conduits: ConduitDef[];
  hints: string[];
  logs?: LogPieceDef[];
  logSlots?: LogSlotDef[];
  logResetPads?: LogResetPadDef[];
  sequencePuzzles?: SequencePuzzleDef[];
  mirrorPuzzles?: MirrorPuzzleDef[];
  safePaths?: SafePathDef[];
  pendulums?: PendulumDef[];
  rotatingPlatforms?: RotatingPlatformDef[];
  scenery?: SceneryPropDef[];
  breakableWalls?: BreakableWallDef[];
  climbNets?: ClimbNetDef[];
  swingRopes?: SwingRopeDef[];
  waterSurges?: WaterSurgeDef[];
}

export interface PlayerInput {
  seq: number;
  moveX: number; // -1..1 (right)
  moveZ: number; // -1..1 (forward; +1 moves along camera forward)
  camYaw: number; // radians, 0 looks toward -Z
  jumpPressed: boolean; // edge trigger
  jumpHeld: boolean;
  runHeld: boolean;
  interactPressed: boolean; // edge trigger
  rotatePressed?: boolean; // edge trigger (rotate carried log 90 deg)
  throwPressed?: boolean; // edge trigger (release charged throw of carried throwable)
  throwPower?: number; // 0..1 normalized charge
  respawnHeld: boolean;
}

export interface SimPlayerState {
  id: string;
  displayName: string;
  characterType: CharacterType;
  color: string;
  outfitId: string;
  loadout?: CosmeticLoadout;
  connected: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  grounded: boolean;
  groundTimer: number;
  coyoteTimer: number;
  jumpBufferTimer: number;
  jumpConsumed: boolean;
  slipping: boolean;
  carryingCrateId: string | null;
  carryingLogId: string | null;
  climbingNetId?: string | null;
  ropeId?: string | null;
  ropeCooldown?: number;
  respawnHoldTimer: number;
  falls: number;
  lastAckSeq: number;
  emote: EmoteType | null;
  emoteTimer: number;
  activeTicks: number;
  distanceMoved: number;
  reachedFinish: boolean;
  knockbackTimer: number;
  animState: 'idle' | 'walk' | 'run' | 'jump' | 'fall' | 'slip' | 'carry' | 'celebrate';
}

export interface SimCrateState {
  id: string;
  kind: 'wood' | 'heavy';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  carriedBy: string | null;
  grounded: boolean;
  respawnTimer: number;
}

export interface SimMovingPlatformState {
  id: string;
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  dz: number;
  segmentIndex: number;
  pauseTimer: number;
  active: boolean;
}

export interface SimSeesawState {
  id: string;
  angle: number;
  angularVel: number;
}

export interface SimPlateState {
  id: string;
  pressed: boolean;
  latched?: boolean;
  crateCount?: number;
}

export interface SimLeverState {
  id: string;
  active: boolean;
  remainingSeconds: number;
}

export interface SimGateState {
  id: string;
  open: boolean;
  latchedOpen: boolean;
  progress: number; // 0 closed, 1 open
  activeCount: number;
  requiredCount: number;
}

export interface SimSweeperState {
  id: string;
  angle: number;
}

export interface SimLogState {
  id: string;
  notchMark: 1 | 2 | 3;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yawQuarter: 0 | 1 | 2 | 3;
  carriedBy: string | null;
  seatedSlotId: string | null;
  grounded: boolean;
  respawnTimer: number;
  mismatchTimer: number;
}

export interface SimSequenceState {
  id: string;
  progress: number;
  solved: boolean;
  flashSymbol: PuzzleSymbol | null;
  flashTimer: number;
  replayActive: boolean;
  replayStep: number;
  replayTimer: number;
  errorTimer: number;
}

export interface SimMirrorState {
  id: string;
  mirrorDirs: Record<string, number>;
  solved: boolean;
  beamPoints: Vec3[];
}

export interface SimSafeTileState {
  id: string;
  pathId: string;
  row: number;
  col: number;
  symbol: PuzzleSymbol;
  isSafe: boolean;
  x: number;
  y: number;
  z: number;
  status: 'solid' | 'shaking' | 'dropped' | 'lit';
  timer: number;
}

export interface SimPendulumState {
  id: string;
  angle: number;
  bobX: number;
  bobY: number;
  bobZ: number;
}

export interface SimRotatingPlatformState {
  id: string;
  angle: number;
  dAngle: number;
  active: boolean;
}

export interface SimBreakableWallState {
  id: string;
  broken: boolean;
}

export interface SimSwingRopeState {
  id: string;
  angle: number;
  angularVel: number;
  bobX: number;
  bobY: number;
  bobZ: number;
  riderId: string | null;
}

export interface SimWaterSurgeState {
  id: string;
  currentY: number;
  phase: 'low' | 'warning' | 'high';
}

export interface SimPing {
  id: string;
  playerId: string;
  displayName: string;
  color: string;
  x: number;
  y: number;
  z: number;
  label: string;
  ttl: number;
}

export interface SimWorldState {
  levelId: string;
  tick: number;
  elapsedSeconds: number;
  assistMode: boolean;
  playerCountForRules: number;
  currentCheckpointIndex: number;
  reachedCheckpoints: number[];
  collectedCaches: string[];
  signals: Record<string, number>;
  completed: boolean;
  completionTime: number | null;
  players: Record<string, SimPlayerState>;
  crates: Record<string, SimCrateState>;
  movingPlatforms: Record<string, SimMovingPlatformState>;
  seesaws: Record<string, SimSeesawState>;
  plates: Record<string, SimPlateState>;
  levers: Record<string, SimLeverState>;
  gates: Record<string, SimGateState>;
  sweepers: Record<string, SimSweeperState>;
  logs: Record<string, SimLogState>;
  sequences: Record<string, SimSequenceState>;
  mirrors: Record<string, SimMirrorState>;
  safeTiles: Record<string, SimSafeTileState>;
  pendulums: Record<string, SimPendulumState>;
  rotatingPlatforms: Record<string, SimRotatingPlatformState>;
  breakableWalls: Record<string, SimBreakableWallState>;
  swingRopes: Record<string, SimSwingRopeState>;
  waterSurges: Record<string, SimWaterSurgeState>;
  pings: SimPing[];
}

export type SimEvent =
  | { type: 'jump'; playerId: string; x: number; y: number; z: number }
  | { type: 'land'; playerId: string; x: number; y: number; z: number; impactSpeed: number }
  | { type: 'grab'; playerId: string; crateId: string }
  | { type: 'drop'; playerId: string; crateId: string }
  | { type: 'throw'; playerId: string; crateId: string; power: number; x: number; y: number; z: number }
  | { type: 'wall_broken'; wallId: string; x: number; y: number; z: number }
  | { type: 'wall_reset'; wallIds: string[]; x: number; y: number; z: number }
  | { type: 'rope_grab'; playerId: string; ropeId: string }
  | { type: 'rope_release'; playerId: string; ropeId: string }
  | { type: 'mantle'; playerId: string; x: number; y: number; z: number }
  | { type: 'crate_reset'; playerId: string | null; crateIds: string[]; x: number; y: number; z: number }
  | { type: 'log_grab'; playerId: string; logId: string; notchMark: 1 | 2 | 3 }
  | { type: 'log_drop'; playerId: string; logId: string }
  | { type: 'log_rotate'; playerId: string; logId: string; yawQuarter: 0 | 1 | 2 | 3 }
  | { type: 'log_placed'; playerId: string; logId: string; slotId: string; x: number; y: number; z: number; notchMark: 1 | 2 | 3 }
  | { type: 'log_mismatch'; playerId: string; logId: string; slotId: string; reason: 'notch' | 'rotation'; x: number; y: number; z: number }
  | { type: 'log_reset'; playerId: string | null; logIds: string[]; x: number; y: number; z: number }
  | { type: 'log_bridge_complete'; bridgeGroupId: string; x: number; y: number; z: number }
  | { type: 'sequence_step'; puzzleId: string; playerId: string; progress: number; total: number; x: number; y: number; z: number }
  | { type: 'sequence_reset'; puzzleId: string; playerId: string; x: number; y: number; z: number }
  | { type: 'sequence_solved'; puzzleId: string; playerId: string; x: number; y: number; z: number }
  | { type: 'sequence_replay'; puzzleId: string; playerId: string }
  | { type: 'mirror_rotate'; puzzleId: string; mirrorId: string; playerId: string; dirIndex: number }
  | { type: 'mirror_solved'; puzzleId: string; playerId: string; x: number; y: number; z: number }
  | { type: 'safe_tile_ok'; tileId: string; x: number; y: number; z: number }
  | { type: 'safe_tile_drop'; tileId: string; x: number; y: number; z: number }
  | { type: 'pendulum_hit'; playerId: string; x: number; y: number; z: number }
  | { type: 'lever_toggle'; playerId: string; leverId: string; active: boolean; label: string }
  | { type: 'plate_change'; plateId: string; pressed: boolean }
  | { type: 'gate_change'; gateId: string; open: boolean; kind: 'bridge' | 'door' }
  | { type: 'sweeper_hit'; playerId: string; x: number; y: number; z: number }
  | { type: 'fall_respawn'; playerId: string }
  | { type: 'manual_respawn'; playerId: string }
  | { type: 'checkpoint'; index: number; playerId: string; x: number; y: number; z: number }
  | { type: 'coin_cache'; cacheId: string; playerId: string; coins: number; x: number; y: number; z: number; label: string }
  | { type: 'level_complete'; completionTime: number; optionalCaches: number; totalCaches: number };

export interface WorldSnapshot {
  tick: number;
  serverTime: number;
  levelId: string;
  elapsedSeconds: number;
  currentCheckpointIndex: number;
  reachedCheckpoints: number[];
  collectedCaches: string[];
  signals: Record<string, number>;
  completed: boolean;
  completionTime: number | null;
  players: Array<{
    id: string;
    displayName: string;
    characterType: CharacterType;
    color: string;
    outfitId: string;
    loadout?: CosmeticLoadout;
    connected: boolean;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    yaw: number;
    grounded: boolean;
    slipping: boolean;
    carryingCrateId: string | null;
    carryingLogId: string | null;
    ropeId?: string;
    respawnHoldTimer: number;
    falls: number;
    lastAckSeq: number;
    emote: EmoteType | null;
    animState: SimPlayerState['animState'];
    reachedFinish: boolean;
  }>;
  crates: Array<{
    id: string;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    carriedBy: string | null;
  }>;
  movingPlatforms: Array<{ id: string; x: number; y: number; z: number; active: boolean }>;
  seesaws: Array<{ id: string; angle: number }>;
  plates: Array<{ id: string; pressed: boolean; crateCount?: number }>;
  levers: Array<{ id: string; active: boolean; remainingSeconds: number }>;
  gates: Array<{ id: string; open: boolean; progress: number; activeCount: number; requiredCount: number }>;
  sweepers: Array<{ id: string; angle: number }>;
  logs: Array<{
    id: string;
    x: number;
    y: number;
    z: number;
    yawQuarter: 0 | 1 | 2 | 3;
    carriedBy: string | null;
    seatedSlotId: string | null;
    mismatchTimer: number;
  }>;
  sequences: Array<{
    id: string;
    progress: number;
    solved: boolean;
    flashSymbol: PuzzleSymbol | null;
    replayActive: boolean;
    replayStep?: number;
    errorTimer: number;
  }>;
  mirrors: Array<{
    id: string;
    mirrorDirs: Record<string, number>;
    solved: boolean;
    beamPoints: Vec3[];
  }>;
  safeTiles: Array<{
    id: string;
    status: 'solid' | 'shaking' | 'dropped' | 'lit';
  }>;
  pendulums: Array<{ id: string; angle: number }>;
  rotatingPlatforms: Array<{ id: string; angle: number; active: boolean }>;
  breakableWalls?: Array<{ id: string; broken: boolean }>;
  swingRopes?: Array<{ id: string; angle: number; riderId: string | null }>;
  waterSurges?: Array<{ id: string; currentY: number; phase: 'low' | 'warning' | 'high' }>;
  pings: SimPing[];
}

export interface CampaignSaveData {
  schemaVersion: number;
  levelId: string;
  checkpointIndex: number;
  reachedCheckpoints: number[];
  collectedCaches: string[];
  completedLevels: string[];
  seatedLogs?: Record<string, string>;
  solvedPuzzles?: string[];
  brokenWalls?: string[];
  assistMode: boolean;
  totalFalls: number;
  elapsedSeconds: number;
  updatedAt: string;
}

export interface LevelRecord {
  levelId: string;
  bestTimeSeconds: number;
  bestFalls: number;
  optionalCacheFound: boolean;
  completions: number;
  completedAt: string;
}

export interface CoinTransaction {
  id: number;
  amount: number;
  reason: string;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  username: string | null;
  isGuest: boolean;
  displayName: string;
  characterType: CharacterType;
  color: string;
  coins: number;
  ownedCharacters: string[];
  ownedOutfits: string[];
  equippedOutfit: string;
  equippedLoadout: CosmeticLoadout;
  unlockedLevels: string[];
  achievements: string[];
  records: Record<string, LevelRecord>;
  settings: PlayerSettings;
  createdAt: string;
}

export interface CampaignSummary {
  code: string;
  name: string;
  levelId: string;
  checkpointIndex: number;
  completedLevels: string[];
  isSolo: boolean;
  updatedAt: string;
}

export interface LobbyPlayer {
  id: string;
  displayName: string;
  characterType: CharacterType;
  color: string;
  outfitId: string;
  loadout?: CosmeticLoadout;
  ready: boolean;
  isHost: boolean;
  connected: boolean;
}

export interface RoomStatePayload {
  roomCode: string;
  campaignCode: string;
  isSolo: boolean;
  phase: 'lobby' | 'playing' | 'results';
  levelId: string;
  checkpointIndex: number;
  assistMode: boolean;
  hostId: string;
  players: LobbyPlayer[];
  maxPlayers: number;
}

export interface RewardGrantNotice {
  amount: number;
  reason: string;
  newBalance: number;
  achievementId?: string;
}

export interface LevelResultsSummary {
  levelId: string;
  levelName: string;
  completionTime: number;
  falls: number;
  checkpointsReached: number;
  totalCheckpoints: number;
  optionalCachesFound: number;
  totalOptionalCaches: number;
  isPersonalBest: boolean;
  bestTimeSeconds: number | null;
  coinsEarned: number;
  nextLevelId: string | null;
  nextLevelPlayable: boolean;
  afkSkippedReward: boolean;
}

export type ClientWsMessage =
  | { type: 'auth'; token: string }
  | { type: 'room:create'; mode: 'solo' | 'private'; levelId: string; campaignCode?: string; assistMode?: boolean }
  | { type: 'room:join'; roomCode: string }
  | { type: 'room:resume_campaign'; campaignCode: string; mode: 'solo' | 'private' }
  | { type: 'room:leave' }
  | { type: 'room:ready'; ready: boolean }
  | { type: 'room:select_level'; levelId: string; assistMode?: boolean }
  | { type: 'room:start' }
  | { type: 'room:restart_level' }
  | { type: 'input'; input: PlayerInput }
  | { type: 'ping_world'; x: number; y: number; z: number; label?: string }
  | { type: 'quick_chat'; id: QuickChatId }
  | { type: 'emote'; emote: EmoteType }
  | { type: 'latency_ping'; clientTime: number };

export type ServerWsMessage =
  | { type: 'auth:ok'; playerId: string }
  | { type: 'error'; code: string; message: string }
  | { type: 'room:state'; room: RoomStatePayload }
  | { type: 'room:closed'; reason: string }
  | { type: 'snapshot'; snapshot: WorldSnapshot }
  | { type: 'events'; events: SimEvent[] }
  | { type: 'quick_chat'; playerId: string; displayName: string; color: string; id: QuickChatId; label: string; timestamp: number }
  | { type: 'reward'; reward: RewardGrantNotice }
  | { type: 'results'; results: LevelResultsSummary }
  | { type: 'profile:sync'; coins: number; unlockedLevels: string[]; achievements: string[] }
  | { type: 'latency_pong'; clientTime: number; serverTime: number };
