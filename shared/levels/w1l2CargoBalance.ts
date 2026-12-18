import type { LevelDef } from '../types.ts';
import { HARBOR_KILL_Y, HARBOR_WATERLINE, cp, dualLockGate, plat, prop, stairs } from './harborBuilders.ts';

const mainGate = dualLockGate({
  id: 'l2_gate_main',
  x: 0,
  baseY: 0,
  z: -41.0,
  openingW: 4.8,
  totalSpanW: 18.0,
  signalId: 'l2_sig_main',
  symbol: 'circle',
  frameTitle: 'BALLAST QUAY GATE',
  hint: 'Place the Lead Ballast Block on Scale A (West) and load 3 barrels into the Basket (East).',
  lockA: { id: 'l2_la', label: 'Ballast A', symbol: 'circle', sourceType: 'plate', sourceId: 'l2_p_lock_a' },
  lockB: { id: 'l2_lb', label: '3 Barrels B', symbol: 'triangle', sourceType: 'plate', sourceId: 'l2_basket_east' },
  conduitFromA: { x: -4.5, y: 0, z: -36.5 },
  conduitFromB: { x: 8.2, y: 0, z: -32.0 },
});

/**
 * World 1, Level 1-2: Cargo Balance ("Tutorial+").
 * Asymmetric cargo basin focusing on weight-sensitive seesaws, charged object throwing,
 * a 3-barrel counterweight basket, and the Lead Ballast Block. 10 checkpoints.
 */
export const HARBOR_W1_L2: LevelDef = {
  id: 'w1-l2',
  worldId: 'w1',
  code: '1-2',
  name: 'Cargo Balance',
  initialObjective: 'Grab the channel buoy (E) and hold E to toss it onto Switch A across the water.',
  killY: HARBOR_KILL_Y,
  spawn: { x: 0, y: 0.1, z: 3.0 },
  spawnYaw: 0,
  finish: {
    pos: { x: 0, y: 2.8, z: -129.0 },
    radius: 2.7,
  },
  platforms: [
    // Starting Timber Pier (x: -7..7, z: -7..7, topY: 0)
    plat('l2_start', 0, 0, 0, 14, 14, 'pier', { hasRailings: { south: true, east: true } }),
    // West toss target bollard pier (x: -7.5..-3.5, z: -14..-10, topY: 0.35)
    plat('l2_intro_target', -5.5, 0.35, -12.0, 4.0, 4.0, 'concrete'),
    // Entry Quay (x: -6..6, z: -24..-14, topY: 0)
    plat('l2_entry', 0, 0, -19.0, 12, 10, 'pier'),
    plat('l2_entry_walk', 0, 0, -24.6, 6.2, 3.6, 'pier'),

    // Central Hub — Ballast Quay Plaza (x: -9..9, z: -41..-25, topY: 0)
    plat('l2_hub', 0, 0, -33.0, 18, 16, 'concrete'),
    ...mainGate.platforms,

    // --- West Branch (CP2–CP3): Seesaw & Lead Ballast Block ---
    plat('l2_w_link', -11.5, 0, -32.0, 6.4, 4.4, 'pier'),
    plat('l2_w_deck1', -18.5, 0, -32.0, 9.6, 10.6, 'pier', { hasRailings: { west: true, south: true } }),
    plat('l2_w_mid', -18.5, 0, -48.5, 9.6, 8.6, 'pier'),
    ...stairs('l2_st_w', -23.0, 0, -48.5, -28.6, 1.2, -48.5, 4.2, 4),
    plat('l2_w_vault', -33.5, 1.2, -47.5, 10.6, 10.6, 'stone', { hasRailings: { west: true, north: true, south: true } }),

    // --- East Branch (CP4–CP5): 3-Barrel Counterweight Basket ---
    plat('l2_e_link', 11.5, 0, -32.0, 6.4, 4.4, 'pier'),
    plat('l2_e_deck1', 19.0, 0, -32.0, 10.4, 10.6, 'pier', { hasRailings: { south: true } }),
    plat('l2_e_turn', 26.8, 0, -33.5, 7.2, 4.8, 'pier'),
    plat('l2_e_run', 29.8, 0, -39.8, 5.2, 9.6, 'pier'),
    plat('l2_e_gantry', 30.8, 0, -49.0, 11.4, 11.4, 'concrete', { hasRailings: { east: true, north: true } }),
    // Raised barrel shelf connected smoothly via steps
    ...stairs('l2_st_e', 36.2, 0, -49.0, 39.2, 1.0, -49.0, 3.2, 3),
    plat('l2_e_shelf', 41.2, 1.0, -49.0, 4.4, 4.8, 'pier'),

    // --- Post-Gate North Route (CP6–CP10) ---
    plat('l2_post_gate', 0, 0, -49.0, 11.0, 16.0, 'pier'),
    plat('l2_n_isl7', -5.5, 0.8, -70.0, 11.4, 10.4, 'stone'),
    plat('l2_n_bend', 10.0, 1.6, -72.0, 8.6, 12.0, 'pier'),
    plat('l2_n_fuse_pier', 8.0, 1.6, -84.5, 11.2, 14.0, 'concrete'),
    // Raised fuse socket target island
    plat('l2_fuse_target', 14.8, 2.0, -93.8, 3.8, 3.8, 'net_pad', { hasPilings: true }),
    // Upper Weigh Terrace (x: -7..7, z: -109..-99, topY: 1.8)
    plat('l2_n_terrace', 0, 1.8, -104.0, 14.0, 10.0, 'stone'),
    // Optional coin cache west ledge off CP9
    plat('l2_cache_ledge_w', -10.4, 1.8, -104.0, 4.2, 4.2, 'pier'),
    // Final Summit Quay (x: -6.5..6.5, z: -132.5..-117.5, topY: 2.8)
    plat('l2_summit', 0, 2.8, -125.0, 13.0, 15.0, 'pier', { hasRailings: { north: true, east: true, west: true } }),
  ],
  movingPlatforms: [],
  conveyors: [],
  windFans: [],
  seesaws: [
    // West branch seesaw (z: -44.8..-36.4, connects l2_w_deck1 to l2_w_mid)
    { id: 'l2_ss_west', pivot: { x: -18.5, y: -0.1, z: -40.7 }, length: 8.6, width: 3.4, thickness: 0.45, axis: 'z', maxAngleRad: 0.22 },
    // North causeway seesaw 1 (z: -65.2..-56.8)
    { id: 'l2_ss_n1', pivot: { x: -2.2, y: 0.35, z: -61.0 }, length: 8.8, width: 3.6, thickness: 0.45, axis: 'z', maxAngleRad: 0.22, restBias: 0.05 },
    // North causeway seesaw 2 (x: 0..6, bridges l2_n_isl7 x=0.2 to l2_n_bend x=5.7)
    { id: 'l2_ss_n2', pivot: { x: 3.0, y: 1.15, z: -70.0 }, length: 6.4, width: 3.6, thickness: 0.45, axis: 'x', maxAngleRad: 0.22, restBias: -0.05 },
    // Final gentle seesaw (z: -117.6..-108.8)
    { id: 'l2_ss_n3', pivot: { x: 0, y: 2.25, z: -113.2 }, length: 9.0, width: 3.8, thickness: 0.45, axis: 'z', maxAngleRad: 0.2 },
  ],
  crates: [
    prop('l2_c_buoy_intro', -3.6, 0, -4.6, 'wood', { propType: 'buoy', throwable: true, label: 'Channel Buoy' }),
    prop('l2_c_ballast', -35.8, 1.2, -46.8, 'heavy', { propType: 'weight', throwable: false, label: 'Lead Ballast Block' }),
    prop('l2_b1', 21.8, 0, -34.2, 'wood', { propType: 'barrel', throwable: true, label: 'Cargo Barrel' }),
    prop('l2_b2', 34.4, 0, -46.0, 'wood', { propType: 'barrel', throwable: true, label: 'Cargo Barrel' }),
    prop('l2_b3', 41.2, 1.0, -49.0, 'wood', { propType: 'barrel', throwable: true, label: 'Cargo Barrel' }),
    prop('l2_c_fuse', 10.6, 1.6, -88.8, 'wood', { propType: 'fuse', throwable: true, label: 'Drawbridge Fuse' }),
  ],
  crateResetPads: [
    { id: 'l2_rp_intro', pos: { x: -5.4, y: 0, z: -3.2 }, crateIds: ['l2_c_buoy_intro'], label: 'Channel Buoy' },
    { id: 'l2_rp_west', pos: { x: -21.2, y: 0, z: -47.0 }, crateIds: ['l2_c_ballast'], label: 'Ballast Block' },
    { id: 'l2_rp_hub', pos: { x: -7.2, y: 0, z: -36.5 }, crateIds: ['l2_c_ballast'], label: 'Ballast Block' },
    { id: 'l2_rp_east', pos: { x: 26.8, y: 0, z: -51.2 }, crateIds: ['l2_b1', 'l2_b2', 'l2_b3'], label: 'Cargo Barrels' },
    { id: 'l2_rp_fuse', pos: { x: 5.0, y: 1.6, z: -87.5 }, crateIds: ['l2_c_fuse'], label: 'Drawbridge Fuse' },
  ],
  plates: [
    {
      id: 'l2_p_intro',
      pos: { x: -5.5, y: 0.35, z: -12.0 },
      radius: 1.45,
      signalId: 'l2_sig_intro',
      symbol: 'circle',
      label: 'Buoy Switch A',
      crateOnly: true,
      latchOncePressed: true,
      visual: 'switch',
    },
    {
      id: 'l2_p_lock_a',
      pos: { x: -4.5, y: 0, z: -36.5 },
      radius: 1.25,
      signalId: 'l2_sig_main',
      symbol: 'circle',
      label: 'Ballast Scale A',
      crateOnly: true,
      visual: 'scale',
    },
    {
      id: 'l2_basket_east',
      pos: { x: 30.8, y: 0, z: -52.2 },
      radius: 1.75,
      signalId: 'l2_sig_main',
      symbol: 'triangle',
      label: 'Counterweight Basket (3)',
      crateOnly: true,
      latchOncePressed: true,
      requiredCrates: 3,
      visual: 'basket',
    },
    {
      id: 'l2_p_fuse',
      pos: { x: 14.8, y: 2.0, z: -93.8 },
      radius: 1.45,
      signalId: 'l2_sig_final',
      symbol: 'diamond',
      label: 'Fuse Socket C',
      crateOnly: true,
      latchOncePressed: true,
      visual: 'socket',
    },
  ],
  levers: [],
  gates: [
    {
      id: 'l2_gate_intro',
      kind: 'bridge',
      pos: { x: 0, y: -0.22, z: -10.5 },
      size: { x: 4.4, y: 0.45, z: 7.4 },
      signalId: 'l2_sig_intro',
      symbol: 'circle',
      requiredCount: 1,
      retractAxis: 'z',
      stayOpenOnceSolved: true,
      hint: 'Toss the Channel Buoy onto Switch A to extend the bridge.',
    },
    mainGate.gate,
    {
      id: 'l2_gate_final',
      kind: 'bridge',
      pos: { x: 4.2, y: 1.45, z: -95.2 },
      size: { x: 4.4, y: 0.45, z: 8.2 },
      signalId: 'l2_sig_final',
      symbol: 'diamond',
      requiredCount: 1,
      retractAxis: 'z',
      stayOpenOnceSolved: true,
      hint: 'Toss the Drawbridge Fuse onto Socket C on the east landing net.',
    },
  ],
  sweepers: [],
  checkpoints: [
    cp('l2', 1, 0, 0, -19.5, 'Enter Ballast Quay Hub and unlock both seals on the Ballast Quay Gate.'),
    cp('l2', 2, -18.5, 0, -33.0, 'Balance across the west timber seesaw to reach the Ballast Vault.'),
    cp('l2', 3, -33.5, 1.2, -49.0, 'Carry the Lead Ballast Block back across the seesaw to Scale A.'),
    cp('l2', 4, 19.0, 0, -33.0, 'Bring the cargo barrel east to the Counterweight Gantry.'),
    cp('l2', 5, 30.8, 0, -48.5, 'Load all 3 barrels into the Counterweight Basket, then return to the Hub.'),
    cp('l2', 6, 0, 0, -50.5, 'Cross the twin seesaw causeway toward the Fuse Pier.'),
    cp('l2', 7, -5.5, 0.8, -71.0, 'Cross the eastbound seesaw plank to the Fuse Pier.'),
    cp('l2', 8, 8.0, 1.6, -85.5, 'Toss the Drawbridge Fuse onto the raised east socket to extend the final bridge.'),
    cp('l2', 9, 0, 1.8, -105.0, 'Balance across the final quay seesaw to reach the Victory Bell.'),
    cp('l2', 10, 0, 2.8, -121.0, 'Ring the Ballast Quay Victory Bell!'),
  ],
  coinCaches: [
    { id: 'l2_cache_w', pos: { x: -36.5, y: 1.2, z: -50.8 }, coins: 200, label: 'Vault Buoy Stash' },
    { id: 'l2_cache_n', pos: { x: -10.8, y: 1.8, z: -104.0 }, coins: 200, label: 'Weighmaster Cache' },
  ],
  tutorials: [
    {
      id: 'l2_tut_throw',
      pos: { x: 0, y: 0, z: 1.0 },
      radius: 5.5,
      title: 'Tossing Light Cargo',
      body: 'Press E to grab the buoy. Tap E to drop gently, or hold E to aim an arc and release to throw it onto Switch A.',
    },
    {
      id: 'l2_tut_basket',
      pos: { x: 30.8, y: 0, z: -48.5 },
      radius: 5.0,
      title: 'Counterweight Basket',
      body: 'Drop or toss all 3 wooden barrels inside the slatted basket to latch Lock B permanently.',
    },
  ],
  landmarks: [
    { id: 'l2_lm_tug1', kind: 'tugboat', pos: { x: 18, y: HARBOR_WATERLINE, z: -10 }, rotY: -0.6, colorVariant: 'teal' },
    { id: 'l2_lm_tug2', kind: 'tugboat', pos: { x: -24, y: HARBOR_WATERLINE, z: -86 }, rotY: 0.7, colorVariant: 'red' },
    { id: 'l2_lm_lh', kind: 'lighthouse', pos: { x: 18, y: HARBOR_WATERLINE, z: -134 }, scale: 1.05 },
    { id: 'l2_lm_cs1', kind: 'container_stack', pos: { x: 24, y: HARBOR_WATERLINE, z: -68 }, rotY: 0.3, colorVariant: 'ochre' },
    { id: 'l2_lm_crane', kind: 'crane', pos: { x: -34, y: HARBOR_WATERLINE, z: -22 }, rotY: 0.5 },
  ],
  conduits: [
    {
      signalId: 'l2_sig_intro',
      symbol: 'circle',
      points: [
        { x: -5.5, y: 0.4, z: -12.0 },
        { x: -2.2, y: 0.05, z: -10.5 },
      ],
    },
    ...mainGate.conduits,
    {
      signalId: 'l2_sig_final',
      symbol: 'diamond',
      points: [
        { x: 14.8, y: 2.05, z: -93.8 },
        { x: 6.4, y: 1.65, z: -95.2 },
      ],
    },
  ],
  scenery: [
    { id: 'l2_sc_sign1', kind: 'signpost', pos: { x: 4.5, y: 0, z: -4.8 }, rotY: -0.35, text: '<- TOSS BUOY TO A' },
    { id: 'l2_sc_sign2', kind: 'signpost', pos: { x: -7.2, y: 0, z: -28.0 }, rotY: 0.45, text: 'WEST: BALLAST' },
    { id: 'l2_sc_sign3', kind: 'signpost', pos: { x: 7.2, y: 0, z: -28.0 }, rotY: -0.45, text: 'EAST: 3 BARRELS' },
    { id: 'l2_sc_b1', kind: 'bollard', pos: { x: -5.8, y: 0, z: 5.5 } },
    { id: 'l2_sc_b2', kind: 'bollard', pos: { x: 5.8, y: 0, z: 5.5 } },
    { id: 'l2_sc_lp1', kind: 'lantern_post', pos: { x: 6.2, y: 0, z: -16.0 } },
    { id: 'l2_sc_lp2', kind: 'lantern_post', pos: { x: -6.2, y: 0, z: -16.0 } },
    { id: 'l2_sc_lp3', kind: 'lantern_post', pos: { x: 34.5, y: 0, z: -53.2 } },
    { id: 'l2_sc_lb1', kind: 'lifebuoy_post', pos: { x: -14.8, y: 0, z: -28.5 } },
    { id: 'l2_sc_lb2', kind: 'lifebuoy_post', pos: { x: 15.2, y: 0, z: -28.5 } },
    { id: 'l2_sc_rp1', kind: 'rope_post', pos: { x: 5.4, y: 2.8, z: -128.0 } },
    { id: 'l2_sc_rp2', kind: 'rope_post', pos: { x: -5.4, y: 2.8, z: -128.0 } },
    { id: 'l2_sc_hb1', kind: 'hazard_bumper', pos: { x: 2.8, y: 0, z: -6.4 } },
    { id: 'l2_sc_winch', kind: 'harbor_winch', pos: { x: 34.8, y: 0, z: -44.0 }, rotY: -0.7 },
  ],
  hints: [
    'Hold E while holding the Channel Buoy to see the yellow throw arc, then release toward Switch A.',
    'The Lead Ballast Block is heavy and cannot be thrown — carry it straight back over the west seesaw to Scale A.',
    'Find the third wooden barrel up the short steps on the far east shelf behind the basket.',
    'Stand near the north-east edge of the Fuse Pier and hold E to toss the fuse onto the raised landing-net socket.',
  ],
};
