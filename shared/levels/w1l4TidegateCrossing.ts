import type { LevelDef } from '../types.ts';
import { HARBOR_KILL_Y, HARBOR_WATERLINE, cp, dualLockGate, plat, prop, stairs } from './harborBuilders.ts';

const mainGate = dualLockGate({
  id: 'l4_gate_main',
  x: 0,
  baseY: 0,
  z: -47.5,
  openingW: 4.8,
  totalSpanW: 20.0,
  signalId: 'l4_sig_main',
  symbol: 'circle',
  frameTitle: 'NORTH TIDEGATE',
  hint: 'Place the Brass Sluice Weight on Scale A (West) and turn the East Tidegate Valve Wheel (East).',
  lockA: { id: 'l4_la', label: 'Sluice Wt A', symbol: 'circle', sourceType: 'plate', sourceId: 'l4_p_lock_a' },
  lockB: { id: 'l4_lb', label: 'Valve B', symbol: 'triangle', sourceType: 'lever', sourceId: 'l4_lv_east' },
  conduitFromA: { x: -4.6, y: 0, z: -43.0 },
  conduitFromB: { x: 9.2, y: 0, z: -40.0 },
});

/**
 * World 1, Level 1-4: Tidegate Crossing ("Very Easy+").
 * S-curve canal with crimson valve wheels flooding toggle basins to raise pontoons,
 * swaying harbor barges, thrown buoy/fuse switches, and 10 checkpoints.
 */
export const HARBOR_W1_L4: LevelDef = {
  id: 'w1-l4',
  worldId: 'w1',
  code: '1-4',
  name: 'Tidegate Crossing',
  initialObjective: 'Turn the red valve wheel (E) to flood the first lock basin and raise the pontoon.',
  killY: HARBOR_KILL_Y,
  spawn: { x: 0, y: 0.1, z: 3.0 },
  spawnYaw: 0,
  finish: {
    pos: { x: 0, y: 2.4, z: -136.0 },
    radius: 2.7,
  },
  platforms: [
    // Start Quay (x: -7..7, z: -7..7, topY: 0)
    plat('l4_start', 0, 0, 0, 14, 14, 'stone', { hasRailings: { south: true, east: true } }),
    // S-curve West Bend 1 (x: -16..0, z: -24.5..-14.5, topY: 0)
    plat('l4_bend1', -8.0, 0, -19.5, 16.0, 10.0, 'stone'),
    // Floating buoy switch pad
    plat('l4_buoy_pad', -16.8, 0.25, -28.8, 4.0, 4.0, 'net_pad', { hasPilings: true }),
    // West entry link into Hub
    plat('l4_entry_w', -10.0, 0, -36.0, 9.0, 9.0, 'pier'),

    // Central Hub — North Tidegate Plaza (x: -10..10, z: -47.5..-31.5, topY: 0)
    plat('l4_hub', 0, 0, -39.5, 20.0, 16.0, 'concrete'),
    ...mainGate.platforms,

    // --- West Branch (CP2–CP3): Flood Basin & Brass Sluice Weight ---
    plat('l4_w_link', -13.0, 0, -40.0, 7.0, 4.8, 'pier'),
    plat('l4_w_dock', -21.0, 0, -40.0, 11.0, 11.0, 'stone'),
    plat('l4_w_chamber', -21.5, 0, -59.5, 11.6, 12.0, 'concrete', { hasRailings: { west: true, north: true } }),

    // --- East Branch (CP4–CP5): Flood Basin & East Tidegate Valve Wheel ---
    plat('l4_e_link', 13.0, 0, -40.0, 7.0, 4.8, 'pier'),
    plat('l4_e_dock', 21.0, 0, -40.0, 11.0, 11.0, 'stone'),
    plat('l4_e_house', 22.5, 0, -59.5, 12.0, 12.0, 'concrete', { hasRailings: { east: true, north: true } }),

    // --- Post-Gate S-Curve Barge Run (CP6–CP10) ---
    plat('l4_post_gate', 0, 0, -55.5, 12.0, 16.0, 'concrete'),
    // East Canal Island (x: 6..18, z: -87.5..-75.5)
    plat('l4_isl_e', 12.0, 0, -81.5, 12.0, 12.0, 'stone'),
    // Fuse socket landing net off south-west corner of East Canal Island
    plat('l4_fuse_pad', 4.0, 0.35, -87.2, 4.0, 4.0, 'net_pad', { hasPilings: true }),
    // West Canal Island (x: -14.5..-1.5, z: -88..-76)
    plat('l4_isl_w', -8.0, 0, -82.0, 13.0, 12.0, 'stone'),
    // North Sluice Quay (x: -6.5..6.5, z: -115..-103)
    plat('l4_north_quay', 0, 0, -109.0, 13.0, 12.0, 'concrete'),
    // Optional coin cache east jetty off CP9
    plat('l4_cache_e', 10.2, 0, -109.0, 4.2, 4.2, 'pier'),
    // Stairs up to North Tidegate Beacon Deck
    ...stairs('l4_st_final', 0, 0, -115.0, 0, 2.4, -123.0, 5.2, 6),
    plat('l4_finish', 0, 2.4, -131.5, 13.0, 17.0, 'pier', { hasRailings: { north: true, east: true, west: true } }),
  ],
  movingPlatforms: [
    // Intro flood-basin pontoon (topY rises -2.0 -> 0.0 when valve turned)
    {
      id: 'l4_basin_intro',
      size: { x: 5.2, y: 0.55, z: 7.8 },
      waypoints: [
        { x: -2.2, y: -2.25, z: -10.8 },
        { x: -2.2, y: -0.275, z: -10.8 },
      ],
      speed: 2.8,
      pauseSeconds: 0.4,
      requiredSignal: 'l4_sig_valve_intro',
      symbol: 'circle',
      style: 'flood_basin',
      mode: 'toggle',
    },
    // West wing flood-basin pontoon
    {
      id: 'l4_basin_west',
      size: { x: 5.0, y: 0.55, z: 8.4 },
      waypoints: [
        { x: -21.0, y: -2.25, z: -49.6 },
        { x: -21.0, y: -0.275, z: -49.6 },
      ],
      speed: 2.8,
      pauseSeconds: 0.4,
      requiredSignal: 'l4_sig_basin_w',
      symbol: 'diamond',
      style: 'flood_basin',
      mode: 'toggle',
    },
    // East wing flood-basin pontoon
    {
      id: 'l4_basin_east',
      size: { x: 5.0, y: 0.55, z: 8.4 },
      waypoints: [
        { x: 21.0, y: -2.25, z: -49.6 },
        { x: 21.0, y: -0.275, z: -49.6 },
      ],
      speed: 2.8,
      pauseSeconds: 0.4,
      requiredSignal: 'l4_sig_basin_e',
      symbol: 'triangle',
      style: 'flood_basin',
      mode: 'toggle',
    },
    // Post-gate diagonal ferry barge 1 (Post-Gate Quay -> East Canal Island)
    {
      id: 'l4_barge_1',
      size: { x: 5.2, y: 0.55, z: 5.2 },
      waypoints: [
        { x: 0, y: -0.275, z: -66.5 },
        { x: 11.0, y: -0.275, z: -72.8 },
      ],
      speed: 3.4,
      pauseSeconds: 1.9,
      style: 'barge',
    },
    // Diagonal ferry barge 2 (West Canal Island -> North Sluice Quay)
    {
      id: 'l4_barge_run',
      size: { x: 5.2, y: 0.55, z: 5.2 },
      waypoints: [
        { x: -8.0, y: -0.275, z: -90.8 },
        { x: 0, y: -0.275, z: -100.2 },
      ],
      speed: 3.6,
      pauseSeconds: 1.9,
      style: 'barge',
    },
  ],
  conveyors: [],
  windFans: [],
  seesaws: [],
  crates: [
    prop('l4_c_buoy1', -13.2, 0, -22.2, 'wood', { propType: 'buoy', throwable: true, label: 'Canal Buoy' }),
    prop('l4_c_weight', -21.5, 0, -63.0, 'heavy', { propType: 'weight', throwable: false, label: 'Brass Sluice Weight' }),
    prop('l4_c_fuse', 9.2, 0, -83.8, 'wood', { propType: 'fuse', throwable: true, label: 'Sluice Fuse' }),
  ],
  crateResetPads: [
    { id: 'l4_rp_buoy', pos: { x: -13.8, y: 0, z: -17.8 }, crateIds: ['l4_c_buoy1'], label: 'Canal Buoy' },
    { id: 'l4_rp_w', pos: { x: -24.5, y: 0, z: -37.2 }, crateIds: ['l4_c_weight'], label: 'Sluice Weight' },
    { id: 'l4_rp_hub', pos: { x: -7.8, y: 0, z: -43.0 }, crateIds: ['l4_c_weight'], label: 'Sluice Weight' },
    { id: 'l4_rp_fuse', pos: { x: 14.8, y: 0, z: -84.0 }, crateIds: ['l4_c_fuse'], label: 'Sluice Fuse' },
  ],
  plates: [
    {
      id: 'l4_p_buoy1',
      pos: { x: -16.8, y: 0.25, z: -28.8 },
      radius: 1.45,
      signalId: 'l4_sig_canal',
      symbol: 'square',
      label: 'Floating Switch D',
      crateOnly: true,
      latchOncePressed: true,
      visual: 'float_switch',
    },
    {
      id: 'l4_p_lock_a',
      pos: { x: -4.6, y: 0, z: -43.0 },
      radius: 1.25,
      signalId: 'l4_sig_main',
      symbol: 'circle',
      label: 'Sluice Scale A',
      crateOnly: true,
      visual: 'scale',
    },
    {
      id: 'l4_p_fuse',
      pos: { x: 4.0, y: 0.35, z: -87.2 },
      radius: 1.45,
      signalId: 'l4_sig_sbridge',
      symbol: 'diamond',
      label: 'Bridge Socket C',
      crateOnly: true,
      latchOncePressed: true,
      visual: 'socket',
    },
  ],
  levers: [
    {
      id: 'l4_valve_intro',
      pos: { x: -4.6, y: 0, z: -4.6 },
      signalId: 'l4_sig_valve_intro',
      symbol: 'circle',
      latchSeconds: 0,
      label: 'South Basin Valve',
      visual: 'valve',
    },
    {
      id: 'l4_lv_west_basin',
      pos: { x: -24.4, y: 0, z: -43.6 },
      signalId: 'l4_sig_basin_w',
      symbol: 'diamond',
      latchSeconds: 0,
      label: 'West Lock Valve',
      visual: 'valve',
    },
    {
      id: 'l4_lv_east_basin',
      pos: { x: 24.4, y: 0, z: -43.6 },
      signalId: 'l4_sig_basin_e',
      symbol: 'triangle',
      latchSeconds: 0,
      label: 'East Lock Valve',
      visual: 'valve',
    },
    {
      id: 'l4_lv_east',
      pos: { x: 22.5, y: 0, z: -63.0 },
      signalId: 'l4_sig_main',
      symbol: 'triangle',
      latchSeconds: 0,
      label: 'East Tidegate Valve Wheel',
      visual: 'valve',
    },
  ],
  gates: [
    {
      id: 'l4_gate_canal',
      kind: 'bridge',
      pos: { x: -10.0, y: -0.22, z: -28.0 },
      size: { x: 4.4, y: 0.45, z: 7.6 },
      signalId: 'l4_sig_canal',
      symbol: 'square',
      requiredCount: 1,
      retractAxis: 'z',
      stayOpenOnceSolved: true,
      hint: 'Toss the Canal Buoy onto the Floating Switch on the west landing net.',
    },
    mainGate.gate,
    {
      id: 'l4_gate_sbridge',
      kind: 'bridge',
      pos: { x: 2.25, y: -0.22, z: -81.5 },
      size: { x: 8.2, y: 0.45, z: 4.4 },
      signalId: 'l4_sig_sbridge',
      symbol: 'diamond',
      requiredCount: 1,
      retractAxis: 'x',
      stayOpenOnceSolved: true,
      hint: 'Toss the Sluice Fuse onto the socket west of the East Canal Island.',
    },
  ],
  sweepers: [],
  checkpoints: [
    cp('l4', 1, -10.0, 0, -20.5, 'Toss the Canal Buoy onto the west floating switch to extend the drawbridge.'),
    cp('l4', 2, -21.0, 0, -41.0, 'Turn the West Lock Valve to raise the pontoon into the Sluice Chamber.'),
    cp('l4', 3, -21.5, 0, -60.5, 'Carry the Brass Sluice Weight back across the pontoon to Scale A.'),
    cp('l4', 4, 21.0, 0, -41.0, 'Turn the East Lock Valve to raise the pontoon toward the Valve House.'),
    cp('l4', 5, 22.5, 0, -60.5, 'Turn the East Tidegate Valve Wheel, then return to the Hub.'),
    cp('l4', 6, 0, 0, -56.5, 'Board the diagonal canal barge heading toward the East Canal Island.'),
    cp('l4', 7, 12.0, 0, -82.5, 'Toss the Sluice Fuse onto the west socket to span the canal.'),
    cp('l4', 8, -8.0, 0, -83.0, 'Ride the second barge diagonally to the North Sluice Quay.'),
    cp('l4', 9, 0, 0, -110.0, 'Climb the stone steps to the North Tidegate Beacon.'),
    cp('l4', 10, 0, 2.4, -127.0, 'Ring the Tidegate Crossing Victory Bell!'),
  ],
  coinCaches: [
    { id: 'l4_cache_w', pos: { x: -25.2, y: 0, z: -63.0 }, coins: 200, label: 'Sluice Chamber Stash' },
    { id: 'l4_cache_e_jet', pos: { x: 10.6, y: 0, z: -109.0 }, coins: 200, label: 'Tidegate Jetty Cache' },
  ],
  tutorials: [
    {
      id: 'l4_tut_valve',
      pos: { x: -2.0, y: 0, z: -2.0 },
      radius: 5.5,
      title: 'Tidegate Valve Wheels',
      body: 'Turn red valve wheels (E) to flood lock basins and lift submerged pontoons up to walkway level.',
    },
  ],
  landmarks: [
    { id: 'l4_lm_tug1', kind: 'tugboat', pos: { x: 16, y: HARBOR_WATERLINE, z: -16 }, rotY: -0.4, colorVariant: 'red' },
    { id: 'l4_lm_tug2', kind: 'tugboat', pos: { x: -24, y: HARBOR_WATERLINE, z: -98 }, rotY: 0.6, colorVariant: 'teal' },
    { id: 'l4_lm_tug3', kind: 'tugboat', pos: { x: 20, y: HARBOR_WATERLINE, z: -124 }, rotY: -0.9, colorVariant: 'navy' },
    { id: 'l4_lm_lh', kind: 'lighthouse', pos: { x: -19, y: HARBOR_WATERLINE, z: -140 }, scale: 1.1 },
    { id: 'l4_lm_crane', kind: 'crane', pos: { x: 34, y: HARBOR_WATERLINE, z: -28 }, rotY: -0.4 },
    { id: 'l4_lm_cs', kind: 'container_stack', pos: { x: -34, y: HARBOR_WATERLINE, z: -24 }, rotY: 0.3, colorVariant: 'green' },
  ],
  conduits: [
    {
      signalId: 'l4_sig_valve_intro',
      symbol: 'circle',
      points: [
        { x: -4.6, y: 0.05, z: -4.6 },
        { x: -2.2, y: 0.05, z: -6.9 },
      ],
    },
    {
      signalId: 'l4_sig_canal',
      symbol: 'square',
      points: [
        { x: -16.8, y: 0.3, z: -28.8 },
        { x: -12.2, y: 0.05, z: -28.0 },
      ],
    },
    ...mainGate.conduits,
    {
      signalId: 'l4_sig_basin_w',
      symbol: 'diamond',
      points: [
        { x: -24.4, y: 0.05, z: -43.6 },
        { x: -21.0, y: 0.05, z: -45.4 },
      ],
    },
    {
      signalId: 'l4_sig_basin_e',
      symbol: 'triangle',
      points: [
        { x: 24.4, y: 0.05, z: -43.6 },
        { x: 21.0, y: 0.05, z: -45.4 },
      ],
    },
    {
      signalId: 'l4_sig_sbridge',
      symbol: 'diamond',
      points: [
        { x: 4.0, y: 0.4, z: -87.2 },
        { x: 2.25, y: 0.05, z: -83.7 },
      ],
    },
  ],
  scenery: [
    { id: 'l4_sc_s1', kind: 'signpost', pos: { x: 4.0, y: 0, z: -4.8 }, rotY: -0.3, text: 'TURN FLOOD VALVE' },
    { id: 'l4_sc_s2', kind: 'signpost', pos: { x: -7.6, y: 0, z: -35.0 }, rotY: 0.4, text: 'WEST: WEIGHT' },
    { id: 'l4_sc_s3', kind: 'signpost', pos: { x: 7.6, y: 0, z: -35.0 }, rotY: -0.4, text: 'EAST: VALVE' },
    { id: 'l4_sc_s4', kind: 'signpost', pos: { x: 15.2, y: 0, z: -78.5 }, rotY: -0.4, text: '<- TOSS FUSE WEST' },
    { id: 'l4_sc_b1', kind: 'bollard', pos: { x: -5.5, y: 0, z: 5.4 } },
    { id: 'l4_sc_b2', kind: 'bollard', pos: { x: 5.5, y: 0, z: 5.4 } },
    { id: 'l4_sc_lp1', kind: 'lantern_post', pos: { x: -1.5, y: 0, z: -16.5 } },
    { id: 'l4_sc_lp2', kind: 'lantern_post', pos: { x: 4.8, y: 0, z: -50.5 } },
    { id: 'l4_sc_lp3', kind: 'lantern_post', pos: { x: -4.8, y: 0, z: -50.5 } },
    { id: 'l4_sc_lb1', kind: 'lifebuoy_post', pos: { x: 16.5, y: 0, z: -85.0 } },
    { id: 'l4_sc_lb2', kind: 'lifebuoy_post', pos: { x: -12.8, y: 0, z: -86.0 } },
    { id: 'l4_sc_w1', kind: 'harbor_winch', pos: { x: 26.2, y: 0, z: -55.8 }, rotY: -0.6 },
    { id: 'l4_sc_buoy1', kind: 'buoy', pos: { x: 14, y: HARBOR_WATERLINE, z: -52 } },
    { id: 'l4_sc_buoy2', kind: 'buoy', pos: { x: -18, y: HARBOR_WATERLINE, z: -74 } },
  ],
  hints: [
    'Turn the red valve on the starting pier to raise the sunken pontoon bridge.',
    'Toss the Canal Buoy onto the red floating switch ring northwest of Checkpoint 1.',
    'Each canal wing has its own flood-basin valve — turn it once and the pontoon stays raised.',
    'Wait for the diagonal harbor barges to pause at the dock edge before stepping aboard.',
  ],
};
