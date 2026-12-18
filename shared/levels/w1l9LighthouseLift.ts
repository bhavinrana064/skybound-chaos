import type { LevelDef } from '../types.ts';
import { HARBOR_KILL_Y, HARBOR_WATERLINE, cp, craneCrusherPair, craneHoistPair, dualLockGate, plat, prop } from './harborBuilders.ts';

const mainGate = dualLockGate({
  id: 'l9_gate_main',
  x: 0,
  baseY: 4.0,
  z: -37.0,
  openingW: 4.8,
  totalSpanW: 20.0,
  signalId: 'l9_sig_main',
  symbol: 'circle',
  frameTitle: 'BEACON TERRACE GATE',
  hint: 'Place the Lantern Prism Crate on Socket A (West) and pull the Cliffside Hoist Lever (East).',
  lockA: { id: 'l9_la', label: 'Prism A', symbol: 'circle', sourceType: 'plate', sourceId: 'l9_p_lock_a' },
  lockB: { id: 'l9_lb', label: 'Hoist Lever B', symbol: 'triangle', sourceType: 'lever', sourceId: 'l9_lv_east' },
  conduitFromA: { x: -4.6, y: 4.0, z: -32.5 },
  conduitFromB: { x: 9.0, y: 4.0, z: -28.0 },
});

const westCrusher = craneCrusherPair({
  id: 'l9_wall_west',
  x: -22.0,
  baseY: 4.0,
  z: -44.0,
  wallW: 4.6,
  wallH: 4.4,
  wallD: 1.2,
  variant: 'brick',
  towerSide: 'west',
  jibLength: 10.2,
  leverPos: { x: -19.0, y: 4.0, z: -39.6 },
  leverLabel: 'Headland Crane Winch',
  symbol: 'diamond',
  flankTotalW: 9.8,
});

const hoistTier1 = craneHoistPair({
  id: 'l9_hoist_1',
  x: 0,
  z: -10.0,
  lowTopY: 0.0,
  highTopY: 4.0,
  towerSide: 'west',
  towerBaseY: 0.0,
  jibLength: 10.4,
  sizeW: 4.4,
  sizeD: 4.4,
  speed: 3.1,
  pauseSeconds: 2.0,
  symbol: 'circle',
  colorVariant: 'ochre',
});

const hoistTier2 = craneHoistPair({
  id: 'l9_hoist_2',
  x: 22.0,
  z: -93.0,
  lowTopY: 4.0,
  highTopY: 8.0,
  towerSide: 'east',
  towerBaseY: 0.0,
  jibLength: 10.4,
  sizeW: 4.4,
  sizeD: 4.4,
  speed: 3.1,
  pauseSeconds: 2.0,
  symbol: 'triangle',
  colorVariant: 'ochre',
});

const hoistTier3 = craneHoistPair({
  id: 'l9_hoist_tier3',
  x: 0,
  z: -125.0,
  lowTopY: 8.0,
  highTopY: 12.0,
  towerSide: 'north',
  towerBaseY: 3.0,
  jibLength: 10.4,
  sizeW: 4.4,
  sizeD: 4.4,
  speed: 3.1,
  pauseSeconds: 2.0,
  symbol: 'square',
  colorVariant: 'ochre',
});

/**
 * World 1, Level 1-9: Lighthouse Lift ("Easy-Medium").
 * Ascending spiral headland cliff (y = 0 -> 4 -> 8 -> 12 -> 15) wrapping around a
 * central towering lighthouse landmark, with 3 tiers of strictly vertical crane hoists,
 * horizontal sea wind gusts affecting light props, a 3-rune order lock, a crane breakable
 * wall, and a summit cargo net climb. 11 checkpoints.
 */
export const HARBOR_W1_L9: LevelDef = {
  id: 'w1-l9',
  worldId: 'w1',
  code: '1-9',
  name: 'Lighthouse Lift',
  initialObjective: 'Ride the first vertical cliffside crane hoist up to Beacon Terrace.',
  killY: HARBOR_KILL_Y,
  spawn: { x: 0, y: 0.1, z: 3.0 },
  spawnYaw: 0,
  finish: {
    pos: { x: -20.0, y: 15.0, z: -87.5 },
    radius: 2.7,
  },
  platforms: [
    // Tier 0: Start Cove
    plat('l9_start', 0, 0, 0, 14, 14, 'stone', { hasRailings: { south: true, east: true } }),
    ...(hoistTier1.pylon ? [hoistTier1.pylon] : []),

    // Tier 1 (y = 4.0): Beacon Terrace Plaza
    plat('l9_hub', 0, 4.0, -25.0, 20.0, 24.4, 'concrete'),
    ...mainGate.platforms,

    // --- West Wing (CP3–CP4): Smash Wall, Wind Gust & Lantern Prism Crate ---
    plat('l9_w_link', -13.0, 4.0, -28.0, 7.0, 5.0, 'stone'),
    plat('l9_w_cliff', -21.0, 4.0, -29.0, 11.0, 11.0, 'stone'),
    plat('l9_w_corr', -22.0, 4.0, -44.0, 9.8, 19.4, 'concrete'),
    ...westCrusher.platforms,
    plat('l9_w_vault', -22.0, 4.0, -59.0, 12.0, 12.0, 'stone', { hasRailings: { west: true, north: true } }),

    // --- East Wing (CP5–CP6): 3-Pedestal Rune Sequence & Cliffside Hoist Lever ---
    plat('l9_e_link', 13.0, 4.0, -28.0, 7.0, 5.0, 'stone'),
    plat('l9_e_cliff', 21.0, 4.0, -29.0, 11.0, 11.0, 'stone'),
    plat('l9_e_rune_deck', 22.0, 4.0, -45.5, 13.0, 22.0, 'concrete'),
    plat('l9_e_bluff', 22.0, 4.0, -68.5, 12.0, 12.0, 'stone', { hasRailings: { east: true, north: true } }),

    // --- Post-Gate Ascending Spiral Around Central Lighthouse (0, -104) ---
    plat('l9_post_gate', 0, 4.0, -50.0, 12.0, 26.0, 'stone'),
    plat('l9_wind_deck', 0, 4.0, -69.0, 12.0, 12.6, 'concrete'),
    // Fuse socket landing net off east side (carried by horizontal sea wind!)
    plat('l9_fuse_net', 8.8, 4.2, -79.2, 4.2, 4.2, 'net_pad', { hasPilings: true }),

    // Spiral Q1 (South of Lighthouse, y = 4.0) -> East Hoist Tier 2
    plat('l9_sp_q1', 0, 4.0, -87.0, 12.0, 11.0, 'stone'),
    plat('l9_sp_q1_e', 14.0, 4.0, -87.0, 16.0, 6.4, 'pier'),
    ...(hoistTier2.pylon ? [hoistTier2.pylon] : []),

    // Spiral Q2 (East of Lighthouse, y = 8.0) -> North Hoist Tier 3
    plat('l9_sp_q2', 22.0, 8.0, -105.5, 11.4, 20.0, 'stone'),
    plat('l9_sp_q2_n', 12.0, 8.0, -120.5, 18.0, 10.6, 'pier'),
    ...(hoistTier3.pylon ? [hoistTier3.pylon] : []),

    // Spiral Q3 (North-West of Lighthouse, y = 12.0) -> Summit Cargo Net
    plat('l9_sp_q3', -10.0, 12.0, -124.5, 15.0, 11.0, 'stone'),
    plat('l9_sp_q3_w', -20.0, 12.0, -110.5, 9.6, 19.0, 'pier'),

    // Spiral Summit (West of Lighthouse Crown, y = 15.0)
    plat('l9_summit', -20.0, 15.0, -91.5, 13.0, 19.0, 'stone', { h: 4.0, hasRailings: { west: true, south: true } }),
  ],
  movingPlatforms: [hoistTier1.movingPlatform, hoistTier2.movingPlatform, hoistTier3.movingPlatform, westCrusher.crusher],
  conveyors: [],
  windFans: [
    // Horizontal sea wind gust in west corridor (affects light props only — heavy Prism Crate walks right through!)
    { id: 'l9_wind_1', pos: { x: -24.5, y: 4.0, z: -36.5 }, radius: 4.2, height: 4.5, liftAccel: 0, dirX: 1, dirZ: 0, pushAccel: 12, affectsLightOnly: true },
    // Horizontal cross-breeze on spiral fuse terrace aiding east throws
    { id: 'l9_wind_2', pos: { x: 2.0, y: 4.0, z: -76.0 }, radius: 4.8, height: 4.5, liftAccel: 0, dirX: 1, dirZ: -0.2, pushAccel: 8, affectsLightOnly: true },
  ],
  seesaws: [],
  crates: [
    prop('l9_c_prism', -22.0, 4.0, -62.0, 'heavy', { propType: 'lens', throwable: false, label: 'Lantern Prism Crate' }),
    prop('l9_c_fuse', 3.4, 4.0, -72.8, 'wood', { propType: 'fuse', throwable: true, label: 'Beacon Fuse' }),
  ],
  crateResetPads: [
    {
      id: 'l9_rp_west',
      pos: { x: -25.0, y: 4.0, z: -39.6 },
      crateIds: ['l9_c_prism'],
      breakableWallIds: [westCrusher.wallDef.id],
      label: 'Prism & Barricade',
    },
    { id: 'l9_rp_hub', pos: { x: -7.8, y: 4.0, z: -32.5 }, crateIds: ['l9_c_prism'], label: 'Lantern Prism' },
    { id: 'l9_rp_fuse', pos: { x: -3.6, y: 4.0, z: -71.5 }, crateIds: ['l9_c_fuse'], label: 'Beacon Fuse' },
  ],
  plates: [
    {
      id: 'l9_p_lock_a',
      pos: { x: -4.6, y: 4.0, z: -32.5 },
      radius: 1.3,
      signalId: 'l9_sig_main',
      symbol: 'circle',
      label: 'Prism Socket A',
      crateOnly: true,
      visual: 'socket',
    },
    {
      id: 'l9_p_fuse',
      pos: { x: 8.8, y: 4.2, z: -79.2 },
      radius: 1.6,
      signalId: 'l9_sig_spiral',
      symbol: 'diamond',
      label: 'Spiral Socket C',
      crateOnly: true,
      latchOncePressed: true,
      visual: 'socket',
    },
  ],
  levers: [
    westCrusher.lever,
    {
      id: 'l9_lv_east',
      pos: { x: 22.0, y: 4.0, z: -71.5 },
      signalId: 'l9_sig_main',
      symbol: 'triangle',
      latchSeconds: 0,
      label: 'Cliffside Hoist Lever',
      visual: 'winch',
    },
  ],
  gates: [
    mainGate.gate,
    {
      id: 'l9_gate_east',
      kind: 'bridge',
      pos: { x: 22.0, y: 3.78, z: -59.5 },
      size: { x: 4.6, y: 0.45, z: 6.4 },
      signalId: 'l9_sig_seq_e',
      symbol: 'square',
      requiredCount: 1,
      retractAxis: 'z',
      stayOpenOnceSolved: true,
      hint: 'Activate the three carved rune pedestals in mural order: Circle, Triangle, Diamond.',
    },
    {
      id: 'l9_gate_spiral',
      kind: 'bridge',
      pos: { x: 0, y: 3.78, z: -78.4 },
      size: { x: 4.6, y: 0.45, z: 6.6 },
      signalId: 'l9_sig_spiral',
      symbol: 'diamond',
      requiredCount: 1,
      retractAxis: 'z',
      stayOpenOnceSolved: true,
      hint: 'Toss the Beacon Fuse toward the east landing net socket, letting the sea breeze carry it.',
    },
  ],
  sweepers: [],
  sequencePuzzles: [
    {
      id: 'l9_seq_east',
      mode: 'order',
      pedestals: [
        { id: 'l9_ped_a', pos: { x: 18.2, y: 4.0, z: -46.0 }, symbol: 'circle', label: 'Circle Rune' },
        { id: 'l9_ped_b', pos: { x: 22.0, y: 4.0, z: -46.0 }, symbol: 'triangle', label: 'Triangle Rune' },
        { id: 'l9_ped_c', pos: { x: 25.8, y: 4.0, z: -46.0 }, symbol: 'diamond', label: 'Diamond Rune' },
      ],
      sequence: ['circle', 'triangle', 'diamond'],
      muralPos: { x: 22.0, y: 4.0, z: -52.5 },
      muralYaw: 0,
      signalId: 'l9_sig_seq_e',
      symbol: 'square',
      label: 'Headland Rune Lock',
    },
  ],
  breakableWalls: [westCrusher.wallDef],
  climbNets: [
    {
      id: 'l9_net_summit',
      pos: { x: -20.0, y: 0, z: -101.2 },
      minY: 12.0,
      maxY: 15.0,
      width: 4.2,
      facingAxis: 'z',
      exitOffsetZ: 1.3,
      style: 'net',
    },
  ],
  checkpoints: [
    cp('l9', 1, 0, 4.0, -17.5, 'Advance into Beacon Terrace Hub and unlock both seals.'),
    cp('l9', 2, 0, 4.0, -28.0, 'Head West for the Lantern Prism (A) and East for the Rune Lock (B).'),
    cp('l9', 3, -21.0, 4.0, -30.0, 'Turn the Headland Crane Winch to smash the cracked brick wall.'),
    cp('l9', 4, -22.0, 4.0, -58.5, 'Carry the heavy Lantern Prism Crate back through the sea breeze to Socket A.'),
    cp('l9', 5, 21.0, 4.0, -30.0, 'Press the three rune pedestals in mural order: Circle, Triangle, Diamond.'),
    cp('l9', 6, 22.0, 4.0, -67.5, 'Pull the Cliffside Hoist Lever, then return to Beacon Terrace Hub.'),
    cp('l9', 7, 0, 4.0, -51.5, 'Cross to the wind deck and toss the Beacon Fuse east onto Socket C.'),
    cp('l9', 8, 0, 4.0, -87.5, 'Follow the east pier around the lighthouse to Crane Hoist Tier 2.'),
    cp('l9', 9, 22.0, 8.0, -106.0, 'Circle north behind the lighthouse to Crane Hoist Tier 3.'),
    cp('l9', 10, -10.0, 12.0, -125.0, 'Cross west and climb the cargo net onto the Beacon Summit cliff.'),
    cp('l9', 11, -20.0, 15.0, -96.0, 'Ring the Lighthouse Lift Victory Bell beside the towering beacon!'),
  ],
  coinCaches: [
    { id: 'l9_cache_w', pos: { x: -25.8, y: 4.0, z: -62.0 }, coins: 200, label: 'Prism Alcove Stash' },
    { id: 'l9_cache_q2', pos: { x: 25.5, y: 8.0, z: -98.0 }, coins: 200, label: 'Mid-Cliff Gale Cache' },
  ],
  tutorials: [
    {
      id: 'l9_tut_wind',
      pos: { x: 0, y: 4.0, z: -69.0 },
      radius: 5.5,
      title: 'Horizontal Sea Wind Gusts',
      body: 'Cross-winds drift lightweight thrown props eastward, while heavy cargo like the Lantern Prism holds steady.',
    },
  ],
  landmarks: [
    hoistTier1.landmark,
    hoistTier2.landmark,
    hoistTier3.landmark,
    westCrusher.landmark,
    // Iconic central towering lighthouse surrounded by the ascending spiral!
    { id: 'l9_lm_center_lh', kind: 'lighthouse', pos: { x: 0, y: HARBOR_WATERLINE, z: -104 }, scale: 1.5 },
    { id: 'l9_lm_tug1', kind: 'tugboat', pos: { x: 18, y: HARBOR_WATERLINE, z: -10 }, rotY: -0.5, colorVariant: 'teal' },
    { id: 'l9_lm_tug2', kind: 'tugboat', pos: { x: -34, y: HARBOR_WATERLINE, z: -96 }, rotY: 0.4, colorVariant: 'red' },
    { id: 'l9_lm_cs', kind: 'container_stack', pos: { x: 38, y: HARBOR_WATERLINE, z: -56 }, rotY: -0.3, colorVariant: 'navy' },
  ],
  conduits: [
    ...mainGate.conduits,
    westCrusher.conduit,
    {
      signalId: 'l9_sig_spiral',
      symbol: 'diamond',
      points: [
        { x: 8.8, y: 4.25, z: -79.2 },
        { x: 2.3, y: 4.05, z: -78.4 },
      ],
    },
  ],
  scenery: [
    { id: 'l9_sc_s1', kind: 'signpost', pos: { x: 4.2, y: 0, z: -4.8 }, rotY: -0.3, text: 'HOIST TIER 1' },
    { id: 'l9_sc_s2', kind: 'signpost', pos: { x: -7.6, y: 4.0, z: -24.0 }, rotY: 0.45, text: 'WEST: PRISM CRATE' },
    { id: 'l9_sc_s3', kind: 'signpost', pos: { x: 7.6, y: 4.0, z: -24.0 }, rotY: -0.45, text: 'EAST: RUNE LOCK' },
    { id: 'l9_sc_s4', kind: 'signpost', pos: { x: -16.8, y: 12.0, z: -103.5 }, rotY: -0.3, text: 'CLIMB TO SUMMIT' },
    { id: 'l9_sc_b1', kind: 'bollard', pos: { x: -5.4, y: 0, z: 5.4 } },
    { id: 'l9_sc_b2', kind: 'bollard', pos: { x: 5.4, y: 0, z: 5.4 } },
    { id: 'l9_sc_lp1', kind: 'lantern_post', pos: { x: 6.0, y: 4.0, z: -16.0 } },
    { id: 'l9_sc_lp2', kind: 'lantern_post', pos: { x: -6.0, y: 4.0, z: -16.0 } },
    { id: 'l9_sc_lp3', kind: 'lantern_post', pos: { x: -15.2, y: 15.0, z: -87.5 } },
    { id: 'l9_sc_lp4', kind: 'lantern_post', pos: { x: -24.8, y: 15.0, z: -87.5 } },
    { id: 'l9_sc_lb1', kind: 'lifebuoy_post', pos: { x: 25.0, y: 8.0, z: -112.0 } },
  ],
  hints: [
    'Ride all three vertical crane hoists as they circle upward around the central lighthouse.',
    'The heavy Lantern Prism Crate ignores horizontal sea wind gusts — carry it right past the west fan.',
    'Activate the east rune pedestals in order: Circle (A), Triangle (B), then Diamond (C).',
    'At the northwest tier, climb the cargo net facing south onto the Beacon Summit cliff.',
  ],
};
