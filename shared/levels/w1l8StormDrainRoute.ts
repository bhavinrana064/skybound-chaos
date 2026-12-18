import type { LevelDef } from '../types.ts';
import { HARBOR_KILL_Y, HARBOR_WATERLINE, cp, craneCrusherPair, dualLockGate, plat, prop, stairs, wall } from './harborBuilders.ts';

const mainGate = dualLockGate({
  id: 'l8_gate_main',
  x: 0,
  baseY: 0.6,
  z: -50.0,
  openingW: 4.8,
  totalSpanW: 19.0,
  signalId: 'l8_sig_main',
  symbol: 'circle',
  frameTitle: 'SEAWALL OVERFLOW GATE',
  hint: 'Carry the Brass Valve Counterweight to Scale A (West) and pull the Upper Sluice Lever (East).',
  lockA: { id: 'l8_la', label: 'Counterwt A', symbol: 'circle', sourceType: 'plate', sourceId: 'l8_p_lock_a' },
  lockB: { id: 'l8_lb', label: 'Sluice Lever B', symbol: 'triangle', sourceType: 'lever', sourceId: 'l8_lv_east' },
  conduitFromA: { x: -4.6, y: 0.6, z: -45.5 },
  conduitFromB: { x: 8.6, y: 0.6, z: -44.0 },
});

const eastCrusher = craneCrusherPair({
  id: 'l8_wall_east',
  x: 22.0,
  baseY: 0.6,
  z: -57.5,
  wallW: 4.6,
  wallH: 4.4,
  wallD: 1.2,
  variant: 'concrete',
  towerSide: 'east',
  jibLength: 10.2,
  leverPos: { x: 19.0, y: 0.6, z: -53.0 },
  leverLabel: 'Overflow Drop Winch',
  symbol: 'diamond',
  flankTotalW: 9.8,
});

/**
 * World 1, Level 1-8: Storm Drain Route ("Easy-Medium-").
 * Multi-tier concrete seawall overflow shaft with periodic water surges (minY -2.8, maxY -0.25),
 * wet low-friction stone decks (friction 0.2), rotating sweepers, steel ladders,
 * and a crane-operated breakable bulkhead. All 11 checkpoints sit safely above max surge height.
 */
export const HARBOR_W1_L8: LevelDef = {
  id: 'w1-l8',
  worldId: 'w1',
  code: '1-8',
  name: 'Storm Drain Route',
  initialObjective: 'Wait for the storm surge to drain, then cross the first overflow basin to Checkpoint 1.',
  killY: HARBOR_KILL_Y,
  spawn: { x: 0, y: 0.7, z: 3.0 },
  spawnYaw: 0,
  finish: {
    pos: { x: 0, y: 6.2, z: -135.0 },
    radius: 2.7,
  },
  platforms: [
    // High Start Seawall Rim (topY: 0.6, safely above max surge -0.25)
    plat('l8_start', 0, 0.6, 0, 14, 14, 'concrete', { hasRailings: { south: true, east: true, west: true } }),
    // Stairs down into Surge Basin A (topY: -1.1)
    ...stairs('l8_st_in1', 0, 0.6, -7.0, 0, -1.1, -11.2, 5.4, 4, 'concrete'),
    plat('l8_basin_a', 0, -1.1, -16.5, 9.2, 11.4, 'stone', { h: 1.4, friction: 0.28 }),
    // Flanking seawall channel baffles (open north/south view)
    wall('l8_baffle_a_l', -5.4, -1.8, -16.5, 1.4, 4.4, 12.0, 'concrete'),
    wall('l8_baffle_a_r', 5.4, -1.8, -16.5, 1.4, 4.4, 12.0, 'concrete'),
    // Stairs back up to safe CP1 Rim
    ...stairs('l8_st_out1', 0, -1.1, -21.8, 0, 0.6, -26.0, 5.4, 4, 'concrete'),

    // Safe CP1 Rim & Overflow Hub (topY: 0.6)
    plat('l8_cp1_rim', 0, 0.6, -30.5, 13.0, 9.6, 'concrete'),
    plat('l8_hub', 0, 0.6, -42.5, 19.0, 15.6, 'concrete'),
    ...mainGate.platforms,

    // --- West Branch (CP3–CP4): Wet Low-Friction Stone Deck & Sweeper ---
    plat('l8_w_link', -12.5, 0.6, -44.0, 7.0, 5.0, 'concrete'),
    plat('l8_w_rim', -20.5, 0.6, -44.5, 11.0, 11.0, 'concrete'),
    // Slick wet stone deck (friction: 0.2) guarded by rotating sweeper
    plat('l8_w_slick', -21.5, 0.6, -57.5, 10.6, 15.6, 'stone', { friction: 0.2 }),
    plat('l8_w_vault', -21.5, 0.6, -71.0, 11.4, 12.0, 'concrete', { hasRailings: { west: true, north: true } }),

    // --- East Branch (CP5–CP6): Crane Breakable Bulkhead & Sluice Lever ---
    plat('l8_e_link', 12.5, 0.6, -44.0, 7.0, 5.0, 'concrete'),
    plat('l8_e_rim', 21.0, 0.6, -44.5, 11.0, 11.0, 'concrete'),
    plat('l8_e_corr', 22.0, 0.6, -57.5, 9.8, 16.0, 'concrete'),
    ...eastCrusher.platforms,
    plat('l8_e_vault', 22.0, 0.6, -71.0, 11.4, 12.0, 'concrete', { hasRailings: { east: true, north: true } }),

    // --- Post-Gate Overflow Shaft & Ladder Ascent (CP7–CP11) ---
    plat('l8_post_gate', 0, 0.6, -58.0, 12.0, 16.0, 'concrete'),
    // Surge Basin B (topY: -1.1) with flanking seawalls
    ...stairs('l8_st_in2', 0, 0.6, -66.0, 0, -1.1, -70.0, 5.4, 4, 'concrete'),
    plat('l8_basin_b', 0, -1.1, -75.0, 9.4, 10.8, 'stone', { h: 1.4, friction: 0.24 }),
    wall('l8_baffle_b_l', -5.6, -1.8, -75.0, 1.4, 4.4, 11.4, 'concrete'),
    wall('l8_baffle_b_r', 5.6, -1.8, -75.0, 1.4, 4.4, 11.4, 'concrete'),
    ...stairs('l8_st_out2', 0, -1.1, -80.0, 0, 0.6, -84.0, 5.4, 4, 'concrete'),

    // Lower Overflow Rim (CP8, topY: 0.6)
    plat('l8_cp8_rim', 0, 0.6, -88.5, 12.0, 9.6, 'concrete'),
    // Mid-Shaft Tier (topY: 3.4, climbed via steel ladder 1 on south face z = -93.3)
    plat('l8_mid_tier', 0, 3.4, -101.0, 12.0, 15.4, 'stone', { h: 4.0, friction: 0.2 }),
    // Upper Shaft Tier (topY: 6.2, climbed via steel ladder 2 on south face z = -108.7)
    plat('l8_upper_tier', 0, 6.2, -114.5, 12.0, 11.6, 'concrete', { h: 6.8 }),
    // Retractable steel crest bridge (l8_gate_crest) spans z = -120.3..-123.5 to Seawall Crest Finish
    plat('l8_finish', 0, 6.2, -131.5, 13.0, 16.0, 'concrete', { h: 6.8, hasRailings: { north: true, east: true, west: true } }),
  ],
  movingPlatforms: [eastCrusher.crusher],
  conveyors: [],
  windFans: [],
  seesaws: [],
  crates: [
    prop('l8_c_weight', -21.5, 0.6, -74.0, 'heavy', { propType: 'weight', throwable: false, label: 'Brass Valve Counterweight' }),
  ],
  crateResetPads: [
    { id: 'l8_rp_w', pos: { x: -24.2, y: 0.6, z: -47.8 }, crateIds: ['l8_c_weight'], label: 'Valve Counterweight' },
    { id: 'l8_rp_hub', pos: { x: -7.8, y: 0.6, z: -45.5 }, crateIds: ['l8_c_weight'], label: 'Valve Counterweight' },
    {
      id: 'l8_rp_e',
      pos: { x: 25.0, y: 0.6, z: -53.0 },
      crateIds: [],
      breakableWallIds: [eastCrusher.wallDef.id],
      label: 'Overflow Bulkhead',
    },
  ],
  plates: [
    {
      id: 'l8_p_lock_a',
      pos: { x: -4.6, y: 0.6, z: -45.5 },
      radius: 1.3,
      signalId: 'l8_sig_main',
      symbol: 'circle',
      label: 'Counterweight Scale A',
      crateOnly: true,
      visual: 'scale',
    },
  ],
  levers: [
    eastCrusher.lever,
    {
      id: 'l8_lv_east',
      pos: { x: 22.0, y: 0.6, z: -74.0 },
      signalId: 'l8_sig_main',
      symbol: 'triangle',
      latchSeconds: 0,
      label: 'Upper Sluice Crane Lever',
      visual: 'valve',
    },
    {
      id: 'l8_lv_crest',
      pos: { x: 3.4, y: 6.2, z: -118.2 },
      signalId: 'l8_sig_crest',
      symbol: 'square',
      latchSeconds: 0,
      label: 'Crest Bridge Valve',
      visual: 'valve',
    },
  ],
  gates: [
    mainGate.gate,
    {
      id: 'l8_gate_crest',
      kind: 'bridge',
      pos: { x: 0, y: 5.98, z: -121.9 },
      size: { x: 5.6, y: 0.45, z: 3.6 },
      signalId: 'l8_sig_crest',
      symbol: 'square',
      requiredCount: 1,
      retractAxis: 'z',
      stayOpenOnceSolved: true,
      hint: 'Turn the Crest Bridge Valve (E) on the upper seawall tier to extend the bridge.',
    },
  ],
  sweepers: [
    { id: 'l8_sw_1', pivot: { x: -21.5, y: 1.25, z: -57.5 }, armLength: 4.0, armRadius: 0.34, angularSpeed: 1.1, knockback: 9.5, bothSides: true },
    { id: 'l8_sw_2', pivot: { x: 0, y: 4.05, z: -102.5 }, armLength: 4.2, armRadius: 0.34, angularSpeed: -1.15, knockback: 9.5, bothSides: true },
  ],
  breakableWalls: [eastCrusher.wallDef],
  climbNets: [
    {
      id: 'l8_lad_1',
      pos: { x: 0, y: 0, z: -93.0 },
      minY: 0.6,
      maxY: 3.4,
      width: 1.8,
      facingAxis: 'z',
      exitOffsetZ: -1.15,
      style: 'ladder',
    },
    {
      id: 'l8_lad_2',
      pos: { x: 0, y: 0, z: -108.4 },
      minY: 3.4,
      maxY: 6.2,
      width: 1.8,
      facingAxis: 'z',
      exitOffsetZ: -1.15,
      style: 'ladder',
    },
  ],
  waterSurges: [
    { id: 'l8_surge_a', pos: { x: 0, y: 0, z: -16.5 }, size: { x: 9.4, z: 12.2 }, minY: -2.8, maxY: -0.25, period: 10.5, phase: 0 },
    { id: 'l8_surge_final', pos: { x: 0, y: 0, z: -75.0 }, size: { x: 9.6, z: 11.8 }, minY: -2.8, maxY: -0.25, period: 10.0, phase: 3.5 },
  ],
  checkpoints: [
    cp('l8', 1, 0, 0.6, -29.5, 'Enter the Seawall Overflow Hub and unlock both seals.'),
    cp('l8', 2, 0, 0.6, -38.5, 'Head West across the slick deck (A) and East to smash the bulkhead (B).'),
    cp('l8', 3, -20.5, 0.6, -45.5, 'Hop the rotating sweeper across the wet stone deck to the vault.'),
    cp('l8', 4, -21.5, 0.6, -70.5, 'Carry the Brass Valve Counterweight carefully back over the wet stone to Scale A.'),
    cp('l8', 5, 21.0, 0.6, -45.5, 'Turn the overflow drop winch to shatter the cracked concrete bulkhead.'),
    cp('l8', 6, 22.0, 0.6, -70.5, 'Turn the Upper Sluice Crane Lever, then return to the Hub.'),
    cp('l8', 7, 0, 0.6, -59.5, 'Wait for the second storm surge to recede, then sprint across the drain basin.'),
    cp('l8', 8, 0, 0.6, -88.0, 'Climb the steel ladder onto the mid-shaft seawall tier.'),
    cp('l8', 9, 0, 3.4, -96.5, 'Jump over the rotating boom on the slick mid-shaft deck and climb the upper ladder.'),
    cp('l8', 10, 0, 6.2, -114.5, 'Turn the crest valve to extend the bridge to the Seawall Crest Finish.'),
    cp('l8', 11, 0, 6.2, -127.0, 'Ring the Storm Drain Route Victory Bell!'),
  ],
  coinCaches: [
    { id: 'l8_cache_w', pos: { x: -25.2, y: 0.6, z: -74.0 }, coins: 200, label: 'Drain Vault Stash' },
    { id: 'l8_cache_e', pos: { x: 25.6, y: 0.6, z: -74.0 }, coins: 200, label: 'Sluice Crest Cache' },
  ],
  tutorials: [
    {
      id: 'l8_tut_surge',
      pos: { x: 0, y: 0.6, z: 0 },
      radius: 5.8,
      title: 'Periodic Water Surges',
      body: 'Watch the foam line in the sunken concrete basins. Wait when the water pulses gold, then dash across once it drains.',
    },
  ],
  landmarks: [
    eastCrusher.landmark,
    { id: 'l8_lm_lh', kind: 'lighthouse', pos: { x: -20, y: HARBOR_WATERLINE, z: -138 }, scale: 1.2 },
    { id: 'l8_lm_crane', kind: 'crane', pos: { x: -34, y: HARBOR_WATERLINE, z: -48 }, rotY: 0.5 },
    { id: 'l8_lm_cs1', kind: 'container_stack', pos: { x: 18, y: HARBOR_WATERLINE, z: -18 }, rotY: -0.2, colorVariant: 'navy' },
    { id: 'l8_lm_tug', kind: 'tugboat', pos: { x: 20, y: HARBOR_WATERLINE, z: -124 }, rotY: -0.8, colorVariant: 'rust' },
  ],
  conduits: [
    ...mainGate.conduits,
    eastCrusher.conduit,
    {
      signalId: 'l8_sig_crest',
      symbol: 'square',
      points: [
        { x: 3.4, y: 6.25, z: -118.2 },
        { x: 2.2, y: 6.25, z: -120.2 },
      ],
    },
  ],
  scenery: [
    { id: 'l8_sc_s1', kind: 'signpost', pos: { x: -4.2, y: 0.6, z: -4.8 }, rotY: 0.25, text: 'WAIT FOR LOW TIDE' },
    { id: 'l8_sc_s2', kind: 'signpost', pos: { x: -7.2, y: 0.6, z: -40.0 }, rotY: 0.45, text: 'WEST: SLICK DECK' },
    { id: 'l8_sc_s3', kind: 'signpost', pos: { x: 7.2, y: 0.6, z: -40.0 }, rotY: -0.45, text: 'EAST: SMASH WALL' },
    { id: 'l8_sc_s4', kind: 'signpost', pos: { x: -3.2, y: 0.6, z: -91.2 }, rotY: 0.2, text: 'CLIMB LADDER' },
    { id: 'l8_sc_b1', kind: 'bollard', pos: { x: -5.4, y: 0.6, z: 5.4 } },
    { id: 'l8_sc_b2', kind: 'bollard', pos: { x: 5.4, y: 0.6, z: 5.4 } },
    { id: 'l8_sc_lp1', kind: 'lantern_post', pos: { x: 4.8, y: 0.6, z: -27.5 } },
    { id: 'l8_sc_lp2', kind: 'lantern_post', pos: { x: -4.8, y: 0.6, z: -27.5 } },
    { id: 'l8_sc_lp3', kind: 'lantern_post', pos: { x: 4.8, y: 6.2, z: -132.0 } },
    { id: 'l8_sc_lp4', kind: 'lantern_post', pos: { x: -4.8, y: 6.2, z: -132.0 } },
    { id: 'l8_sc_hb1', kind: 'hazard_bumper', pos: { x: -17.5, y: 0.6, z: -49.5 } },
    { id: 'l8_sc_lb1', kind: 'lifebuoy_post', pos: { x: 4.5, y: 0.6, z: -64.5 } },
  ],
  hints: [
    'All checkpoint rims stay dry during high tide. Cross sunken drain basins right after the water drops.',
    'The dark wet stone decks are slippery — release WASD early and hop smoothly over the rotating sweeper.',
    'Turn the East Overflow Drop Winch to smash the concrete bulkhead and access the Upper Sluice Lever.',
    'Walk directly against the yellow-rung steel ladders and hold W or Space to climb to the upper seawall.',
  ],
};
