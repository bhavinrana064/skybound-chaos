import type { LevelDef } from '../types.ts';
import { HARBOR_KILL_Y, HARBOR_WATERLINE, cp, craneCrusherPair, craneHoistPair, dualLockGate, plat, prop } from './harborBuilders.ts';

const mainGate = dualLockGate({
  id: 'l3_gate_main',
  x: 0,
  baseY: 0,
  z: -55.0,
  openingW: 4.8,
  totalSpanW: 18.0,
  signalId: 'l3_sig_main',
  symbol: 'circle',
  frameTitle: 'GANTRY YARD LOCK',
  hint: 'Haul the Crane Coupling Core to Socket A (West) and flip the Upper Gantry Switch (East).',
  lockA: { id: 'l3_la', label: 'Core A', symbol: 'circle', sourceType: 'plate', sourceId: 'l3_p_lock_a' },
  lockB: { id: 'l3_lb', label: 'Gantry B', symbol: 'triangle', sourceType: 'lever', sourceId: 'l3_lv_east' },
  conduitFromA: { x: -4.5, y: 0, z: -50.5 },
  conduitFromB: { x: 8.4, y: 0, z: -47.0 },
});

const westCrusher = craneCrusherPair({
  id: 'l3_wall_west',
  x: -22.0,
  baseY: 0,
  z: -59.5,
  wallW: 4.6,
  wallH: 4.4,
  wallD: 1.2,
  variant: 'concrete',
  towerSide: 'west',
  jibLength: 10.0,
  leverPos: { x: -19.2, y: 0, z: -55.2 },
  leverLabel: 'West Crane Drop Winch',
  symbol: 'diamond',
  flankTotalW: 9.6,
});

const finalCrusher = craneCrusherPair({
  id: 'l3_wall_final',
  x: 0,
  baseY: 7.8,
  z: -123.5,
  wallW: 4.6,
  wallH: 4.2,
  wallD: 1.2,
  variant: 'brick',
  towerSide: 'east',
  jibLength: 10.0,
  leverPos: { x: 2.8, y: 7.8, z: -119.5 },
  leverLabel: 'Upper Yard Drop Winch',
  symbol: 'square',
  flankTotalW: 10.0,
});

const eastHoist = craneHoistPair({
  id: 'l3_mp_east',
  x: 20.0,
  z: -55.0,
  lowTopY: 0.0,
  highTopY: 5.2,
  towerSide: 'east',
  towerBaseY: 0.0,
  jibLength: 10.2,
  sizeW: 4.2,
  sizeD: 4.2,
  speed: 3.0,
  pauseSeconds: 2.0,
  symbol: 'triangle',
  colorVariant: 'ochre',
});

const northHoist = craneHoistPair({
  id: 'l3_mp_north',
  x: 0,
  z: -110.5,
  lowTopY: 4.8,
  highTopY: 7.8,
  towerSide: 'west',
  towerBaseY: 0.0,
  jibLength: 10.5,
  sizeW: 4.2,
  sizeD: 4.2,
  speed: 2.8,
  pauseSeconds: 2.0,
  symbol: 'square',
  colorVariant: 'ochre',
});

/**
 * World 1, Level 1-3: Crane Yard ("Very Easy").
 * Multi-tier shipping container yard with strictly vertical crane hoists,
 * two crane-operated breakable barricades, a battery toss onto a padded landing net,
 * and a climbable rope cargo net. 10 checkpoints.
 */
export const HARBOR_W1_L3: LevelDef = {
  id: 'w1-l3',
  worldId: 'w1',
  code: '1-3',
  name: 'Crane Yard',
  initialObjective: 'Toss the industrial battery onto the padded landing net east of the drawbridge.',
  killY: HARBOR_KILL_Y,
  spawn: { x: 0, y: 0.1, z: 3.0 },
  spawnYaw: 0,
  finish: {
    pos: { x: 0, y: 7.8, z: -140.5 },
    radius: 2.7,
  },
  platforms: [
    // Start Apron & Entry Apron
    plat('l3_start', 0, 0, 0, 14, 14, 'concrete', { hasRailings: { south: true, west: true } }),
    plat('l3_start_walk', 0, 0, -10.5, 6.4, 8.0, 'concrete'),
    plat('l3_entry', 0, 0, -18.5, 12.0, 10.0, 'concrete'),
    // Padded landing net target for battery toss
    plat('l3_bat_net', 8.8, 0.5, -24.5, 4.6, 4.6, 'net_pad', { hasPilings: true }),

    // Gatehouse Yard & Hub
    plat('l3_cp1_yard', 0, 0, -34.0, 13.0, 10.0, 'concrete'),
    plat('l3_hub', 0, 0, -47.0, 18.0, 16.0, 'concrete'),
    ...mainGate.platforms,

    // --- West Branch (CP2–CP3): Crane Breakable Wall #1 ---
    plat('l3_w_link', -11.5, 0, -47.0, 6.4, 5.0, 'concrete'),
    plat('l3_w_yard', -20.0, 0, -47.0, 12.0, 11.0, 'concrete'),
    plat('l3_w_corr', -22.0, 0, -59.5, 9.6, 15.0, 'concrete'),
    ...westCrusher.platforms,
    plat('l3_w_vault', -22.0, 0, -72.0, 11.0, 11.0, 'pier', { hasRailings: { west: true, north: true } }),

    // --- East Branch (CP4–CP5): Vertical Crane Hoist & Stacked Container Catwalk ---
    plat('l3_e_link', 11.5, 0, -47.0, 6.4, 5.0, 'concrete'),
    plat('l3_e_yard', 19.5, 0, -47.0, 11.0, 11.0, 'concrete'),
    ...(eastHoist.pylon ? [eastHoist.pylon] : []),
    plat('l3_e_cont_low', 20.0, 2.6, -61.5, 5.6, 8.6, 'container', { h: 2.6, containerColor: '#274c77', hasPilings: true }),
    plat('l3_e_cont_hi', 20.0, 5.2, -61.5, 5.6, 8.6, 'container', { h: 2.6, containerColor: '#1f7a8c' }),
    plat('l3_e_upper', 20.0, 5.2, -70.5, 10.6, 10.0, 'steel', { hasRailings: { east: true, north: true } }),
    // Optional soft drop-down net pad back toward hub
    plat('l3_e_drop_net', 12.5, 2.0, -61.5, 4.4, 4.4, 'net_pad', { hasPilings: true }),

    // --- Post-Gate Route (CP6–CP10) ---
    plat('l3_post_gate', 0, 0, -63.0, 12.0, 16.0, 'concrete'),
    // Climbable stacked container terrace (topY: 4.0, net climbs south face z = -71)
    plat('l3_cont_terrace', 0, 4.0, -76.5, 11.0, 11.0, 'container', { h: 4.0, containerColor: '#c98a2e', hasPilings: true }),
    // Container-top hops
    plat('l3_hop_1', -3.2, 4.4, -86.5, 5.0, 6.2, 'container', { h: 4.4, containerColor: '#1f7a8c', hasPilings: true }),
    plat('l3_hop_2', 2.8, 4.8, -94.0, 5.0, 6.2, 'container', { h: 4.8, containerColor: '#b94132', hasPilings: true }),
    // CP8 Deck
    plat('l3_cp8_deck', 0, 4.8, -103.0, 11.4, 10.0, 'concrete'),
    ...(northHoist.pylon ? [northHoist.pylon] : []),
    // Upper Crane Yard Deck & Final Breakable Wall
    plat('l3_upper_yard', 0, 7.8, -120.5, 10.0, 16.0, 'concrete'),
    ...finalCrusher.platforms,
    // Finish Pier
    plat('l3_finish_deck', 0, 7.8, -136.0, 12.4, 15.0, 'pier', { hasRailings: { north: true, east: true, west: true } }),
  ],
  movingPlatforms: [eastHoist.movingPlatform, northHoist.movingPlatform, westCrusher.crusher, finalCrusher.crusher],
  conveyors: [],
  windFans: [],
  seesaws: [],
  crates: [
    prop('l3_c_bat', 3.6, 0, -19.8, 'wood', { propType: 'battery', throwable: true, label: 'Yard Battery' }),
    prop('l3_c_core', -22.0, 0, -75.0, 'heavy', { propType: 'key_cube', throwable: false, label: 'Crane Coupling Core' }),
  ],
  crateResetPads: [
    { id: 'l3_rp_intro', pos: { x: 4.4, y: 0, z: -16.0 }, crateIds: ['l3_c_bat'], label: 'Yard Battery' },
    {
      id: 'l3_rp_west',
      pos: { x: -25.2, y: 0, z: -55.0 },
      crateIds: ['l3_c_core'],
      breakableWallIds: [westCrusher.wallDef.id],
      label: 'Core & Barricade',
    },
    { id: 'l3_rp_hub', pos: { x: -7.2, y: 0, z: -50.5 }, crateIds: ['l3_c_core'], label: 'Coupling Core' },
    {
      id: 'l3_rp_final',
      pos: { x: -3.2, y: 7.8, z: -119.5 },
      crateIds: [],
      breakableWallIds: [finalCrusher.wallDef.id],
      label: 'Upper Barricade',
    },
  ],
  plates: [
    {
      id: 'l3_p_bat',
      pos: { x: 8.8, y: 0.5, z: -24.5 },
      radius: 1.5,
      signalId: 'l3_sig_intro',
      symbol: 'circle',
      label: 'Battery Socket A',
      crateOnly: true,
      latchOncePressed: true,
      visual: 'socket',
    },
    {
      id: 'l3_p_lock_a',
      pos: { x: -4.5, y: 0, z: -50.5 },
      radius: 1.25,
      signalId: 'l3_sig_main',
      symbol: 'circle',
      label: 'Core Socket A',
      crateOnly: true,
      visual: 'socket',
    },
  ],
  levers: [
    westCrusher.lever,
    finalCrusher.lever,
    {
      id: 'l3_lv_east',
      pos: { x: 20.0, y: 5.2, z: -73.8 },
      signalId: 'l3_sig_main',
      symbol: 'triangle',
      latchSeconds: 0,
      label: 'Upper Gantry Switch',
      visual: 'winch',
    },
  ],
  gates: [
    {
      id: 'l3_gate_intro',
      kind: 'bridge',
      pos: { x: 0, y: -0.22, z: -26.25 },
      size: { x: 4.4, y: 0.45, z: 6.2 },
      signalId: 'l3_sig_intro',
      symbol: 'circle',
      requiredCount: 1,
      retractAxis: 'z',
      stayOpenOnceSolved: true,
      hint: 'Toss the Yard Battery onto the east landing net socket.',
    },
    mainGate.gate,
  ],
  sweepers: [],
  breakableWalls: [westCrusher.wallDef, finalCrusher.wallDef],
  climbNets: [
    {
      id: 'l3_net_climb',
      pos: { x: 0, y: 0, z: -70.65 },
      minY: 0,
      maxY: 4.0,
      width: 4.2,
      facingAxis: 'z',
      exitOffsetZ: -1.15,
      style: 'net',
    },
  ],
  checkpoints: [
    cp('l3', 1, 0, 0, -34.5, 'Enter Gantry Yard Hub and unlock both seals on the Gantry Yard Lock.'),
    cp('l3', 2, -19.5, 0, -48.0, 'Turn the crane drop winch to smash the cracked concrete barricade ahead.'),
    cp('l3', 3, -22.0, 0, -73.0, 'Carry the Crane Coupling Core back through the breach to Socket A.'),
    cp('l3', 4, 19.5, 0, -48.0, 'Ride the vertical crane hoist up to the stacked container catwalk.'),
    cp('l3', 5, 20.0, 5.2, -71.0, 'Turn the Upper Gantry Switch, then ride back down to the Hub.'),
    cp('l3', 6, 0, 0, -64.0, 'Climb the rope cargo net onto the stacked ochre container terrace.'),
    cp('l3', 7, 0, 4.0, -78.0, 'Hop across the shipping container roofs to the North Hoist deck.'),
    cp('l3', 8, 0, 4.8, -104.0, 'Ride the north vertical crane hoist to the upper gantry yard.'),
    cp('l3', 9, 0, 7.8, -118.0, 'Drop the heavy crane block through the cracked brick barricade.'),
    cp('l3', 10, 0, 7.8, -133.5, 'Ring the Crane Yard Victory Bell!'),
  ],
  coinCaches: [
    { id: 'l3_cache_e', pos: { x: 12.5, y: 2.0, z: -61.5 }, coins: 200, label: 'Rigger Net Stash' },
    { id: 'l3_cache_w', pos: { x: -25.5, y: 0, z: -74.5 }, coins: 200, label: 'Vault Gasket Cache' },
  ],
  tutorials: [
    {
      id: 'l3_tut_smash',
      pos: { x: -20.0, y: 0, z: -53.5 },
      radius: 5.5,
      title: 'Crane-Smashed Barricades',
      body: 'Cracked walls with hazard trim cannot be pushed by hand. Turn the Crane Drop Winch (E) to smash them with the heavy iron block.',
    },
    {
      id: 'l3_tut_net',
      pos: { x: 0, y: 0, z: -68.0 },
      radius: 4.5,
      title: 'Rope Cargo Nets',
      body: 'Walk into the hanging rope net and hold W or Space to climb straight onto the container roof.',
    },
  ],
  landmarks: [
    eastHoist.landmark,
    northHoist.landmark,
    westCrusher.landmark,
    finalCrusher.landmark,
    { id: 'l3_lm_cs1', kind: 'container_stack', pos: { x: -16, y: HARBOR_WATERLINE, z: -12 }, rotY: 0.15, colorVariant: 'red' },
    { id: 'l3_lm_cs2', kind: 'container_stack', pos: { x: 18, y: HARBOR_WATERLINE, z: -18 }, rotY: -0.25, colorVariant: 'teal' },
    { id: 'l3_lm_cs3', kind: 'container_stack', pos: { x: 16, y: HARBOR_WATERLINE, z: -92 }, rotY: 0.4, colorVariant: 'navy' },
    { id: 'l3_lm_tug', kind: 'tugboat', pos: { x: -18, y: HARBOR_WATERLINE, z: -132 }, rotY: 0.9, colorVariant: 'ochre' },
    { id: 'l3_lm_lh', kind: 'lighthouse', pos: { x: 22, y: HARBOR_WATERLINE, z: -146 }, scale: 1.0 },
  ],
  conduits: [
    {
      signalId: 'l3_sig_intro',
      symbol: 'circle',
      points: [
        { x: 8.8, y: 0.55, z: -24.5 },
        { x: 2.2, y: 0.05, z: -26.25 },
      ],
    },
    ...mainGate.conduits,
    westCrusher.conduit,
    finalCrusher.conduit,
  ],
  scenery: [
    { id: 'l3_sc_s1', kind: 'signpost', pos: { x: -4.2, y: 0, z: -15.5 }, rotY: 0.3, text: 'TOSS BATTERY EAST' },
    { id: 'l3_sc_s2', kind: 'signpost', pos: { x: -7.0, y: 0, z: -42.5 }, rotY: 0.45, text: 'WEST: SMASH CORE' },
    { id: 'l3_sc_s3', kind: 'signpost', pos: { x: 7.0, y: 0, z: -42.5 }, rotY: -0.45, text: 'EAST: CRANE HOIST' },
    { id: 'l3_sc_s4', kind: 'signpost', pos: { x: -4.0, y: 0, z: -68.5 }, rotY: 0.25, text: 'CLIMB NET' },
    { id: 'l3_sc_c1', kind: 'container', pos: { x: -4.6, y: 0, z: -2.0 }, rotY: Math.PI / 2, color: '#b94132', scale: 0.72 },
    { id: 'l3_sc_b1', kind: 'bollard', pos: { x: 5.5, y: 0, z: 5.2 } },
    { id: 'l3_sc_b2', kind: 'bollard', pos: { x: -5.5, y: 0, z: 5.2 } },
    { id: 'l3_sc_lp1', kind: 'lantern_post', pos: { x: 5.4, y: 0, z: -31.0 } },
    { id: 'l3_sc_lp2', kind: 'lantern_post', pos: { x: -5.4, y: 0, z: -31.0 } },
    { id: 'l3_sc_hb1', kind: 'hazard_bumper', pos: { x: 16.5, y: 0, z: -51.8 } },
    { id: 'l3_sc_hb2', kind: 'hazard_bumper', pos: { x: -4.2, y: 4.8, z: -107.2 } },
    { id: 'l3_sc_w1', kind: 'harbor_winch', pos: { x: 23.8, y: 5.2, z: -68.0 }, rotY: -0.8 },
    { id: 'l3_sc_lb1', kind: 'lifebuoy_post', pos: { x: 5.2, y: 7.8, z: -138.0 } },
  ],
  hints: [
    'Hold E with the Yard Battery to arc it onto the padded net socket east of the first gap.',
    'Turn the Crane Drop Winch in the west yard to smash the cracked barricade and claim the Coupling Core.',
    'Step onto the east vertical crane hoist when it lowers, then flip the switch at the end of the container catwalk.',
    'Walk straight into the hanging rope net north of the gate and hold W or Space to climb up.',
  ],
};
