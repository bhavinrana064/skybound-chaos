import type { LevelDef } from '../types.ts';
import { HARBOR_KILL_Y, HARBOR_WATERLINE, cp, craneCrusherPair, dualLockGate, plat, prop } from './harborBuilders.ts';

const mainGate = dualLockGate({
  id: 'l7_gate_main',
  x: 4.0,
  baseY: 0,
  z: -44.5,
  openingW: 4.8,
  totalSpanW: 19.0,
  signalId: 'l7_sig_main',
  symbol: 'circle',
  frameTitle: 'MOORING BASIN GATE',
  hint: 'Bring the Iron Anchor Weight to Scale A (West) and engage the Tugboat Capstan Winch (East).',
  lockA: { id: 'l7_la', label: 'Anchor A', symbol: 'circle', sourceType: 'plate', sourceId: 'l7_p_lock_a' },
  lockB: { id: 'l7_lb', label: 'Capstan B', symbol: 'triangle', sourceType: 'lever', sourceId: 'l7_lv_capstan' },
  conduitFromA: { x: -0.6, y: 0, z: -40.0 },
  conduitFromB: { x: 12.6, y: 0, z: -38.0 },
});

const westCrusher = craneCrusherPair({
  id: 'l7_wall_west',
  x: -16.0,
  baseY: 0,
  z: -54.0,
  wallW: 4.6,
  wallH: 4.4,
  wallD: 1.2,
  variant: 'timber',
  towerSide: 'west',
  jibLength: 10.2,
  leverPos: { x: -13.0, y: 0, z: -49.6 },
  leverLabel: 'Quay Crane Winch',
  symbol: 'diamond',
  flankTotalW: 9.8,
});

/**
 * World 1, Level 1-7: Tugboat Towline ("Easy+").
 * Diagonal island archipelago with cruising barges and lashed rafts, chained swing ropes,
 * a brass capstan winch, a buoy tossed onto a floating switch, and a crane breakable wall.
 * 11 checkpoints.
 */
export const HARBOR_W1_L7: LevelDef = {
  id: 'w1-l7',
  worldId: 'w1',
  code: '1-7',
  name: 'Tugboat Towline',
  initialObjective: 'Toss the mooring buoy onto the floating switch east of the pier to lower the bridge.',
  killY: HARBOR_KILL_Y,
  spawn: { x: 0, y: 0.1, z: 3.0 },
  spawnYaw: 0,
  finish: {
    pos: { x: 0, y: 1.2, z: -122.0 },
    radius: 2.7,
  },
  platforms: [
    // Start Pier
    plat('l7_start', 0, 0, 0, 14, 14, 'pier', { hasRailings: { south: true, west: true } }),
    // Floating buoy switch pad east
    plat('l7_buoy_net', 8.0, 0.25, -10.8, 4.0, 4.0, 'net_pad', { hasPilings: true }),

    // South Mooring Pier & Hub
    plat('l7_entry', 2.0, 0, -18.5, 13.0, 10.0, 'pier'),
    plat('l7_hub', 4.0, 0, -34.5, 19.0, 22.0, 'concrete'),
    ...mainGate.platforms,

    // --- West Branch (CP3–CP4): Quay Wall Smash & Iron Anchor Weight ---
    plat('l7_w_link', -8.0, 0, -38.0, 7.0, 5.0, 'pier'),
    plat('l7_w_quay', -15.5, 0, -38.5, 11.0, 11.0, 'pier'),
    plat('l7_w_corr', -16.0, 0, -54.0, 9.8, 19.0, 'stone'),
    ...westCrusher.platforms,
    plat('l7_w_vault', -16.0, 0, -69.0, 11.4, 12.0, 'pier', { hasRailings: { west: true, north: true } }),

    // --- East Branch (CP5–CP6): Raft Ferry & Tugboat Capstan Winch ---
    plat('l7_e_isl1', 23.0, 0, -38.0, 11.0, 11.0, 'pier'),
    plat('l7_e_capstan_isl', 26.0, 0, -61.5, 12.0, 12.0, 'stone', { hasRailings: { east: true, north: true } }),

    // --- Post-Gate Diagonal Channel & Chained Swing Ropes (CP7–CP11) ---
    plat('l7_post_gate', 4.0, 0, -53.0, 12.0, 17.0, 'concrete'),
    // Mid-Channel Rope Islet (CP8, z: -77..-67)
    plat('l7_isl_8', -6.0, 0.8, -72.0, 11.0, 10.6, 'pier'),
    // Towline Relay Islet (CP9, z: -94..-84, x: -11..-1; reached via Swing Rope #1 along Z)
    plat('l7_isl_9', -6.0, 0.8, -89.0, 11.0, 10.6, 'stone'),
    // East Drift Islet (CP10, x: 5..16, z: -94.5..-84.5; reached via Swing Rope #2 along X)
    plat('l7_isl_10', 10.5, 0.8, -89.5, 11.0, 10.6, 'pier'),
    // North Towline Finish Pier (CP11, z: -126..-108)
    plat('l7_finish', 0, 1.2, -117.0, 14.0, 19.0, 'pier', { hasRailings: { north: true, east: true, west: true } }),
  ],
  movingPlatforms: [
    // East raft ferry: Hub east edge (x=13.5) -> East Raft Island (x=17.5)
    {
      id: 'l7_raft_e',
      size: { x: 4.8, y: 0.55, z: 4.8 },
      waypoints: [
        { x: 15.0, y: -0.275, z: -38.0 },
        { x: 16.5, y: -0.275, z: -38.0 },
      ],
      speed: 2.0,
      pauseSeconds: 1.5,
      style: 'raft',
    },
    // East barge ferry: CP5 island -> CP6 Capstan Mooring
    {
      id: 'l7_barge_e',
      size: { x: 5.0, y: 0.55, z: 5.0 },
      waypoints: [
        { x: 23.5, y: -0.275, z: -46.2 },
        { x: 25.5, y: -0.275, z: -53.0 },
      ],
      speed: 3.2,
      pauseSeconds: 1.8,
      style: 'barge',
    },
    // Post-gate diagonal cruising raft: CP7 -> CP8
    {
      id: 'l7_raft_mid',
      size: { x: 5.2, y: 0.55, z: 5.2 },
      waypoints: [
        { x: 2.0, y: -0.2, z: -63.5 },
        { x: -4.8, y: 0.35, z: -65.5 },
      ],
      speed: 3.4,
      pauseSeconds: 1.9,
      style: 'raft',
    },
    // Final cruising diagonal barge: CP10 -> Finish Pier
    {
      id: 'l7_barge_final',
      size: { x: 5.2, y: 0.55, z: 5.2 },
      waypoints: [
        { x: 9.2, y: 0.55, z: -97.6 },
        { x: 1.2, y: 0.85, z: -104.8 },
      ],
      speed: 3.6,
      pauseSeconds: 2.0,
      style: 'barge',
    },
    westCrusher.crusher,
  ],
  conveyors: [],
  windFans: [],
  seesaws: [],
  crates: [
    prop('l7_c_buoy', 3.6, 0, -4.4, 'wood', { propType: 'buoy', throwable: true, label: 'Mooring Buoy' }),
    prop('l7_c_anchor', -16.0, 0, -72.0, 'heavy', { propType: 'anchor', throwable: false, label: 'Iron Anchor Weight' }),
  ],
  crateResetPads: [
    { id: 'l7_rp_buoy', pos: { x: 4.8, y: 0, z: -1.8 }, crateIds: ['l7_c_buoy'], label: 'Mooring Buoy' },
    {
      id: 'l7_rp_w',
      pos: { x: -19.2, y: 0, z: -49.6 },
      crateIds: ['l7_c_anchor'],
      breakableWallIds: [westCrusher.wallDef.id],
      label: 'Anchor & Barricade',
    },
    { id: 'l7_rp_hub', pos: { x: -3.6, y: 0, z: -40.0 }, crateIds: ['l7_c_anchor'], label: 'Anchor Weight' },
  ],
  plates: [
    {
      id: 'l7_buoy_float',
      pos: { x: 8.0, y: 0.25, z: -10.8 },
      radius: 1.5,
      signalId: 'l7_sig_intro',
      symbol: 'circle',
      label: 'Mooring Float Switch A',
      crateOnly: true,
      latchOncePressed: true,
      visual: 'float_switch',
    },
    {
      id: 'l7_p_lock_a',
      pos: { x: -0.6, y: 0, z: -40.0 },
      radius: 1.3,
      signalId: 'l7_sig_main',
      symbol: 'circle',
      label: 'Anchor Scale A',
      crateOnly: true,
      visual: 'scale',
    },
  ],
  levers: [
    westCrusher.lever,
    {
      id: 'l7_lv_capstan',
      pos: { x: 26.0, y: 0, z: -64.8 },
      signalId: 'l7_sig_main',
      symbol: 'triangle',
      latchSeconds: 0,
      label: 'Tugboat Capstan Winch',
      visual: 'capstan',
    },
  ],
  gates: [
    {
      id: 'l7_gate_intro',
      kind: 'bridge',
      pos: { x: 1.0, y: -0.22, z: -10.25 },
      size: { x: 4.4, y: 0.45, z: 7.2 },
      signalId: 'l7_sig_intro',
      symbol: 'circle',
      requiredCount: 1,
      retractAxis: 'z',
      stayOpenOnceSolved: true,
      hint: 'Toss the Mooring Buoy onto the floating switch east of the pier.',
    },
    mainGate.gate,
  ],
  sweepers: [],
  breakableWalls: [westCrusher.wallDef],
  swingRopes: [
    {
      id: 'l7_rope_1',
      pivot: { x: -6.0, y: 6.2, z: -80.5 },
      length: 4.0,
      axis: 'z',
      maxAngleRad: 0.68,
      speed: 2.0,
    },
    {
      id: 'l7_rope_2',
      pivot: { x: 2.2, y: 6.2, z: -89.2 },
      length: 4.0,
      axis: 'x',
      maxAngleRad: 0.7,
      speed: 2.0,
      phase: 1.0,
    },
  ],
  checkpoints: [
    cp('l7', 1, 2.0, 0, -19.5, 'Enter the Mooring Basin Hub and unlock both seals.'),
    cp('l7', 2, 4.0, 0, -30.5, 'Head West for the Iron Anchor Weight and East across the rafts for the Capstan.'),
    cp('l7', 3, -15.5, 0, -39.5, 'Turn the quay crane winch to smash the cracked timber barricade.'),
    cp('l7', 4, -16.0, 0, -68.5, 'Haul the Iron Anchor Weight back to Scale A in the Hub.'),
    cp('l7', 5, 23.0, 0, -39.0, 'Board the east barge north to the Capstan Mooring island.'),
    cp('l7', 6, 26.0, 0, -61.0, 'Turn the Tugboat Capstan Winch, then ride back to the Hub.'),
    cp('l7', 7, 4.0, 0, -54.0, 'Cross the channel on the cruising lashed raft toward the Rope Islet.'),
    cp('l7', 8, -6.0, 0.8, -73.0, 'Swing north on the harbor rope to the Relay Islet.'),
    cp('l7', 9, -6.0, 0.8, -90.0, 'Swing east on the second harbor rope to the Drift Islet.'),
    cp('l7', 10, 10.5, 0.8, -90.5, 'Ride the final diagonal barge to the North Towline Pier.'),
    cp('l7', 11, 0, 1.2, -113.0, 'Ring the Tugboat Towline Victory Bell!'),
  ],
  coinCaches: [
    { id: 'l7_cache_w', pos: { x: -19.8, y: 0, z: -72.0 }, coins: 200, label: 'Anchor Locker Stash' },
    { id: 'l7_cache_e', pos: { x: 29.8, y: 0, z: -64.5 }, coins: 200, label: 'Capstan Coil Cache' },
  ],
  tutorials: [
    {
      id: 'l7_tut_chain',
      pos: { x: -6.0, y: 0.8, z: -73.0 },
      radius: 4.5,
      title: 'Chained Rope Swings',
      body: 'Swing north onto the Relay Islet, catch your breath at Checkpoint 9, then grab the eastbound rope.',
    },
  ],
  landmarks: [
    westCrusher.landmark,
    { id: 'l7_lm_tug1', kind: 'tugboat', pos: { x: -14, y: HARBOR_WATERLINE, z: -120 }, rotY: 0.15, colorVariant: 'red' },
    { id: 'l7_lm_tug2', kind: 'tugboat', pos: { x: 15, y: HARBOR_WATERLINE, z: -120 }, rotY: -0.2, colorVariant: 'teal' },
    { id: 'l7_lm_tug3', kind: 'tugboat', pos: { x: 38, y: HARBOR_WATERLINE, z: -50 }, rotY: -1.1, colorVariant: 'ochre' },
    { id: 'l7_lm_tug4', kind: 'tugboat', pos: { x: -22, y: HARBOR_WATERLINE, z: -88 }, rotY: 0.85, colorVariant: 'navy' },
    { id: 'l7_lm_lh', kind: 'lighthouse', pos: { x: 0, y: HARBOR_WATERLINE, z: -140 }, scale: 1.15 },
    { id: 'l7_lm_cs', kind: 'container_stack', pos: { x: -20, y: HARBOR_WATERLINE, z: -16 }, rotY: 0.35, colorVariant: 'green' },
  ],
  conduits: [
    {
      signalId: 'l7_sig_intro',
      symbol: 'circle',
      points: [
        { x: 8.0, y: 0.3, z: -10.8 },
        { x: 3.2, y: 0.05, z: -10.25 },
      ],
    },
    ...mainGate.conduits,
    westCrusher.conduit,
  ],
  scenery: [
    { id: 'l7_sc_s1', kind: 'signpost', pos: { x: -3.8, y: 0, z: -4.8 }, rotY: 0.3, text: 'TOSS BUOY -> EAST' },
    { id: 'l7_sc_s2', kind: 'signpost', pos: { x: -3.2, y: 0, z: -33.0 }, rotY: 0.45, text: 'WEST: ANCHOR' },
    { id: 'l7_sc_s3', kind: 'signpost', pos: { x: 11.2, y: 0, z: -33.0 }, rotY: -0.45, text: 'EAST: CAPSTAN' },
    { id: 'l7_sc_s4', kind: 'signpost', pos: { x: -1.8, y: 0.8, z: -92.5 }, rotY: -0.25, text: 'SWING EAST ->' },
    { id: 'l7_sc_b1', kind: 'bollard', pos: { x: -5.4, y: 0, z: 5.4 } },
    { id: 'l7_sc_b2', kind: 'bollard', pos: { x: 5.4, y: 0, z: 5.4 } },
    { id: 'l7_sc_lp1', kind: 'lantern_post', pos: { x: 6.5, y: 0, z: -15.5 } },
    { id: 'l7_sc_lp2', kind: 'lantern_post', pos: { x: -2.5, y: 0, z: -15.5 } },
    { id: 'l7_sc_rp1', kind: 'rope_post', pos: { x: 5.4, y: 1.2, z: -119.5 } },
    { id: 'l7_sc_rp2', kind: 'rope_post', pos: { x: -5.4, y: 1.2, z: -119.5 } },
    { id: 'l7_sc_lb1', kind: 'lifebuoy_post', pos: { x: 14.5, y: 0.8, z: -92.0 } },
    { id: 'l7_sc_buoy1', kind: 'buoy', pos: { x: 18, y: HARBOR_WATERLINE, z: -72 } },
    { id: 'l7_sc_buoy2', kind: 'buoy', pos: { x: -14, y: HARBOR_WATERLINE, z: -102 } },
  ],
  hints: [
    'Toss the Mooring Buoy onto the floating red switch ring east of the starting pier.',
    'Turn the brass Quay Crane Winch in the west wing to drop the iron block through the timber barricade.',
    'Ride the east raft and barge north to turn the Tugboat Capstan Winch.',
    'Both swing ropes reach right up to the island edges — hold Space when jumping toward the knot, then tap Space to leap.',
  ],
};
