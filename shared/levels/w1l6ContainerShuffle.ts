import type { LevelDef } from '../types.ts';
import { HARBOR_KILL_Y, HARBOR_WATERLINE, cp, craneCrusherPair, craneHoistPair, dualLockGate, plat, prop, stairs } from './harborBuilders.ts';

const mainGate = dualLockGate({
  id: 'l6_gate_main',
  x: 0,
  baseY: 0,
  z: -45.5,
  openingW: 4.8,
  totalSpanW: 19.0,
  signalId: 'l6_sig_main',
  symbol: 'circle',
  frameTitle: 'TERMINAL B BULKHEAD',
  hint: 'Return the Dockmaster Key Block to Socket A (West) and pull the Drawbridge Winch (East).',
  lockA: { id: 'l6_la', label: 'Key Block A', symbol: 'circle', sourceType: 'plate', sourceId: 'l6_p_lock_a' },
  lockB: { id: 'l6_lb', label: 'Drawbridge B', symbol: 'triangle', sourceType: 'lever', sourceId: 'l6_lv_east' },
  conduitFromA: { x: -4.6, y: 0, z: -41.0 },
  conduitFromB: { x: 8.6, y: 0, z: -38.5 },
});

const eastCrusher = craneCrusherPair({
  id: 'l6_wall_east',
  x: 20.0,
  baseY: 0,
  z: -55.0,
  wallW: 4.6,
  wallH: 4.4,
  wallD: 1.2,
  variant: 'container',
  towerSide: 'east',
  jibLength: 10.2,
  leverPos: { x: 17.0, y: 0, z: -50.6 },
  leverLabel: 'Terminal Rail Drop Winch',
  symbol: 'diamond',
  flankTotalW: 9.8,
});

const summitHoist = craneHoistPair({
  id: 'l6_mp_summit',
  x: 0,
  z: -117.0,
  lowTopY: 5.2,
  highTopY: 7.8,
  towerSide: 'west',
  towerBaseY: 0.0,
  jibLength: 10.5,
  sizeW: 4.4,
  sizeD: 4.4,
  speed: 2.9,
  pauseSeconds: 2.0,
  symbol: 'square',
  colorVariant: 'ochre',
});

/**
 * World 1, Level 1-6: Container Shuffle ("Easy").
 * Stepped multi-tier shipping container maze (y = 0 -> 2.6 -> 5.2 -> 7.8) featuring
 * toggle rail containers, sorting conveyors, narrow steel balance beams, cargo nets,
 * a crane breakable wall, and a vertical crane summit lift. 11 checkpoints.
 */
export const HARBOR_W1_L6: LevelDef = {
  id: 'w1-l6',
  worldId: 'w1',
  code: '1-6',
  name: 'Container Shuffle',
  initialObjective: 'Turn the rail winch (E) to slide the teal shipping container into the crossing gap.',
  killY: HARBOR_KILL_Y,
  spawn: { x: 0, y: 0.1, z: 3.0 },
  spawnYaw: 0,
  finish: {
    pos: { x: 0, y: 7.8, z: -135.5 },
    radius: 2.7,
  },
  platforms: [
    // Start Apron (x: -7..7, z: -7..7, topY: 0)
    plat('l6_start', 0, 0, 0, 14, 14, 'concrete', { hasRailings: { south: true, west: true } }),
    // Rail track sleeper beneath intro sliding container
    plat('l6_rail_bed_a', 5.0, -2.0, -11.2, 19.0, 5.2, 'steel', { h: 0.45, hasPilings: true }),

    // Entry Apron & Hub
    plat('l6_entry', 0, 0, -20.5, 13.0, 10.0, 'concrete'),
    plat('l6_hub', 0, 0, -35.5, 19.0, 21.0, 'concrete'),
    ...mainGate.platforms,

    // --- West Branch (CP3–CP4): Conveyor Lane & Stepped Container Stairs ---
    plat('l6_w_link', -12.5, 0, -38.5, 7.0, 5.0, 'concrete'),
    plat('l6_w_yard', -19.5, 0, -39.5, 11.0, 11.0, 'concrete'),
    plat('l6_w_conv_bed', -20.0, -0.45, -49.5, 5.6, 10.0, 'steel', { h: 0.6, hasPilings: true }),
    // Smooth wide side return ramp + steps up to Tier 1 container roof (so heavy Key Block walks back easily)
    plat('l6_w_mid', -20.0, 0, -56.0, 10.0, 5.0, 'concrete'),
    ...stairs('l6_st_w', -20.0, 0, -58.5, -20.0, 2.6, -65.0, 4.4, 6),
    plat('l6_w_vault', -20.0, 2.6, -71.0, 11.4, 12.0, 'container', { h: 2.6, containerColor: '#b94132', hasPilings: true }),
    // Flat bypass walkway beside the conveyor on the east side for returning with the heavy block
    plat('l6_w_return', -14.8, 0, -49.5, 3.8, 12.0, 'pier'),

    // --- East Branch (CP5–CP6): Rail Yard & Crane Breakable Wall ---
    plat('l6_e_link', 12.5, 0, -38.5, 7.0, 5.0, 'concrete'),
    plat('l6_e_yard', 19.5, 0, -39.5, 11.0, 11.0, 'concrete'),
    plat('l6_e_corr', 20.0, 0, -55.0, 9.8, 18.0, 'concrete'),
    ...eastCrusher.platforms,
    plat('l6_e_vault', 20.0, 0, -69.5, 11.4, 12.0, 'stone', { hasRailings: { east: true, north: true } }),

    // --- Post-Gate Stepped Multi-Tier Container Maze (CP7–CP11) ---
    plat('l6_post_gate', 0, 0, -53.5, 12.4, 16.0, 'concrete'),
    // Tier 1 Container Block (topY: 2.6, climbed via net on south face z = -61.5)
    plat('l6_tier1', 0, 2.6, -68.5, 12.0, 14.0, 'container', { h: 2.6, containerColor: '#274c77', hasPilings: true }),
    // Twin balance beams across gap z = -75.5..-82.5
    plat('l6_beam_1', -2.6, 2.6, -79.0, 1.35, 7.2, 'beam'),
    plat('l6_beam_2', 2.6, 2.6, -79.0, 1.35, 7.2, 'beam'),
    // Tier 1 Landing Apron feeding Tier 2 net climb
    plat('l6_t1_apron', 0, 2.6, -85.5, 11.0, 6.2, 'steel', { hasPilings: true }),
    // Tier 2 Container Terrace (topY: 5.2, climbed via net at z = -88.6)
    plat('l6_tier2', 0, 5.2, -94.0, 12.0, 11.0, 'container', { h: 5.2, containerColor: '#c98a2e', hasPilings: true }),
    // Optional coin cache east ledge off Tier 2 (reached by tossing the Rail Battery onto the socket)
    plat('l6_cache_ledge_e', 11.6, 5.2, -94.0, 4.4, 4.4, 'container', { h: 5.2, containerColor: '#3a7d5c', hasPilings: true }),
    // Tier 2 Shuffle Deck (after top rail container bridging z = -99.5..-105.5)
    plat('l6_tier2_b', 0, 5.2, -110.0, 12.0, 9.6, 'concrete'),
    ...(summitHoist.pylon ? [summitHoist.pylon] : []),
    // Tier 3 Terminal B Roof Finish (topY: 7.8)
    plat('l6_finish', 0, 7.8, -129.0, 13.0, 19.0, 'container', { h: 7.8, containerColor: '#1f7a8c', hasPilings: true }),
  ],
  movingPlatforms: [
    // Intro toggle rail container sliding from east parking (x=8.5) into crossing (x=0)
    {
      id: 'l6_rail_a',
      size: { x: 5.8, y: 2.0, z: 8.6 },
      waypoints: [
        { x: 9.2, y: -1.0, z: -11.2 },
        { x: 0, y: -1.0, z: -11.2 },
      ],
      speed: 4.8,
      pauseSeconds: 0.4,
      requiredSignal: 'l6_sig_rail_a',
      symbol: 'circle',
      style: 'container',
      mode: 'toggle',
      color: '#1f7a8c',
    },
    // Upper looping rail container (x: -4 <-> +4 at z = -102.4, topY = 5.2)
    {
      id: 'l6_rail_top',
      size: { x: 6.2, y: 2.2, z: 5.8 },
      waypoints: [
        { x: -3.2, y: 4.1, z: -102.4 },
        { x: 3.2, y: 4.1, z: -102.4 },
      ],
      speed: 3.4,
      pauseSeconds: 1.8,
      style: 'container',
      color: '#b94132',
    },
    eastCrusher.crusher,
    summitHoist.movingPlatform,
  ],
  conveyors: [
    {
      id: 'l6_conv_w',
      pos: { x: -20.0, y: -0.05, z: -49.5 },
      size: { x: 4.8, y: 0.25, z: 9.6 },
      dirX: 0,
      dirZ: 1, // pushes south gently; easy to run/jump north, and return via l6_w_return!
      speed: 2.8,
    },
  ],
  windFans: [],
  seesaws: [],
  crates: [
    prop('l6_c_key', -20.0, 2.6, -73.8, 'heavy', { propType: 'key_cube', throwable: false, label: 'Dockmaster Key Block' }),
    prop('l6_c_bat', 4.0, 5.2, -90.5, 'wood', { propType: 'battery', throwable: true, label: 'Rail Battery' }),
  ],
  crateResetPads: [
    { id: 'l6_rp_w', pos: { x: -23.0, y: 0, z: -42.5 }, crateIds: ['l6_c_key'], label: 'Key Block' },
    { id: 'l6_rp_hub', pos: { x: -7.6, y: 0, z: -41.0 }, crateIds: ['l6_c_key'], label: 'Key Block' },
    {
      id: 'l6_rp_e',
      pos: { x: 23.0, y: 0, z: -50.6 },
      crateIds: [],
      breakableWallIds: [eastCrusher.wallDef.id],
      label: 'East Barricade',
    },
    { id: 'l6_rp_bat', pos: { x: 4.0, y: 5.2, z: -97.0 }, crateIds: ['l6_c_bat'], label: 'Rail Battery' },
  ],
  plates: [
    {
      id: 'l6_p_lock_a',
      pos: { x: -4.6, y: 0, z: -41.0 },
      radius: 1.25,
      signalId: 'l6_sig_main',
      symbol: 'circle',
      label: 'Bulkhead Socket A',
      crateOnly: true,
      visual: 'socket',
    },
    {
      id: 'l6_p_bonus',
      pos: { x: 11.6, y: 5.2, z: -94.0 },
      radius: 1.5,
      signalId: 'l6_sig_bonus',
      symbol: 'square',
      label: 'Bonus Bridge Socket',
      crateOnly: true,
      latchOncePressed: true,
      visual: 'socket',
    },
  ],
  levers: [
    {
      id: 'l6_lv_intro',
      pos: { x: 4.5, y: 0, z: -4.6 },
      signalId: 'l6_sig_rail_a',
      symbol: 'circle',
      latchSeconds: 0,
      label: 'Rail Container Winch',
      visual: 'winch',
    },
    eastCrusher.lever,
    {
      id: 'l6_lv_east',
      pos: { x: 20.0, y: 0, z: -72.8 },
      signalId: 'l6_sig_main',
      symbol: 'triangle',
      latchSeconds: 0,
      label: 'Container Stack Drawbridge',
      visual: 'winch',
    },
  ],
  gates: [
    mainGate.gate,
    {
      id: 'l6_gate_cache',
      kind: 'bridge',
      pos: { x: 7.7, y: 4.98, z: -94.0 },
      size: { x: 3.8, y: 0.45, z: 3.0 },
      signalId: 'l6_sig_bonus',
      symbol: 'square',
      requiredCount: 1,
      retractAxis: 'x',
      stayOpenOnceSolved: true,
      hint: 'Toss the Rail Battery onto the east socket to extend the stacktop cache bridge.',
    },
  ],
  sweepers: [],
  breakableWalls: [eastCrusher.wallDef],
  climbNets: [
    {
      id: 'l6_net_t2',
      pos: { x: 0, y: 0, z: -61.2 },
      minY: 0,
      maxY: 2.6,
      width: 4.4,
      facingAxis: 'z',
      exitOffsetZ: -1.15,
      style: 'net',
    },
    {
      id: 'l6_net_t3',
      pos: { x: 0, y: 0, z: -88.2 },
      minY: 2.6,
      maxY: 5.2,
      width: 4.4,
      facingAxis: 'z',
      exitOffsetZ: -1.15,
      style: 'net',
    },
  ],
  checkpoints: [
    cp('l6', 1, 0, 0, -21.5, 'Enter Terminal B Hub and unlock both seals on the bulkhead.'),
    cp('l6', 2, 0, 0, -31.5, 'Head West for the Dockmaster Key Block and East for the Drawbridge Winch.'),
    cp('l6', 3, -19.5, 0, -40.5, 'Cross the sorting lane and climb the container steps to the Key Block.'),
    cp('l6', 4, -20.0, 2.6, -70.0, 'Carry the Dockmaster Key Block down the steps and back along the side pier.'),
    cp('l6', 5, 19.5, 0, -40.5, 'Turn the rail drop winch to shatter the east container barricade.'),
    cp('l6', 6, 20.0, 0, -69.0, 'Pull the Container Stack Drawbridge winch, then return to the Hub.'),
    cp('l6', 7, 0, 0, -54.5, 'Climb the rope cargo net onto the first container tier.'),
    cp('l6', 8, 0, 2.6, -69.5, 'Cross either steel balance beam and climb the second cargo net.'),
    cp('l6', 9, 0, 5.2, -94.0, 'Step onto the sliding red rail container when it aligns.'),
    cp('l6', 10, 0, 5.2, -110.5, 'Ride the vertical crane hoist up to the Terminal B roof.'),
    cp('l6', 11, 0, 7.8, -126.5, 'Ring the Container Shuffle Victory Bell!'),
  ],
  coinCaches: [
    { id: 'l6_cache_e_top', pos: { x: 12.2, y: 5.2, z: -94.0 }, coins: 200, label: 'Stacktop Rigger Cache' },
    { id: 'l6_cache_w', pos: { x: -23.5, y: 2.6, z: -74.0 }, coins: 200, label: 'Red Box Stash' },
  ],
  tutorials: [
    {
      id: 'l6_tut_rail',
      pos: { x: 0, y: 0, z: 0 },
      radius: 5.5,
      title: 'Rail-Mounted Containers',
      body: 'Turn the brass rail winch (E) to slide the moored container sideways into position as a sturdy bridge.',
    },
  ],
  landmarks: [
    eastCrusher.landmark,
    summitHoist.landmark,
    { id: 'l6_lm_cs1', kind: 'container_stack', pos: { x: -16, y: HARBOR_WATERLINE, z: -12 }, rotY: 0.1, colorVariant: 'ochre' },
    { id: 'l6_lm_cs2', kind: 'container_stack', pos: { x: 22, y: HARBOR_WATERLINE, z: -14 }, rotY: -0.2, colorVariant: 'red' },
    { id: 'l6_lm_cs3', kind: 'container_stack', pos: { x: -18, y: HARBOR_WATERLINE, z: -88 }, rotY: 0.25, colorVariant: 'green' },
    { id: 'l6_lm_cs4', kind: 'container_stack', pos: { x: 20, y: HARBOR_WATERLINE, z: -110 }, rotY: -0.15, colorVariant: 'navy' },
    { id: 'l6_lm_tug', kind: 'tugboat', pos: { x: 20, y: HARBOR_WATERLINE, z: -134 }, rotY: -0.7, colorVariant: 'teal' },
  ],
  conduits: [
    {
      signalId: 'l6_sig_rail_a',
      symbol: 'circle',
      points: [
        { x: 4.5, y: 0.05, z: -4.6 },
        { x: 4.5, y: 0.05, z: -6.9 },
      ],
    },
    ...mainGate.conduits,
    eastCrusher.conduit,
  ],
  scenery: [
    { id: 'l6_sc_s1', kind: 'signpost', pos: { x: -4.0, y: 0, z: -4.8 }, rotY: 0.25, text: 'SPIN RAIL WINCH' },
    { id: 'l6_sc_s2', kind: 'signpost', pos: { x: -7.2, y: 0, z: -34.0 }, rotY: 0.45, text: 'WEST: KEY BLOCK' },
    { id: 'l6_sc_s3', kind: 'signpost', pos: { x: 7.2, y: 0, z: -34.0 }, rotY: -0.45, text: 'EAST: SMASH WALL' },
    { id: 'l6_sc_s4', kind: 'signpost', pos: { x: -14.8, y: 0, z: -54.8 }, rotY: 0.0, text: 'RETURN WALKWAY' },
    { id: 'l6_sc_b1', kind: 'bollard', pos: { x: -5.5, y: 0, z: 5.4 } },
    { id: 'l6_sc_b2', kind: 'bollard', pos: { x: 5.5, y: 0, z: 5.4 } },
    { id: 'l6_sc_lp1', kind: 'lantern_post', pos: { x: 5.0, y: 0, z: -17.5 } },
    { id: 'l6_sc_lp2', kind: 'lantern_post', pos: { x: -5.0, y: 0, z: -17.5 } },
    { id: 'l6_sc_hb1', kind: 'hazard_bumper', pos: { x: 0, y: 2.6, z: -75.0 } },
    { id: 'l6_sc_hb2', kind: 'hazard_bumper', pos: { x: 4.5, y: 5.2, z: -99.0 } },
    { id: 'l6_sc_lb1', kind: 'lifebuoy_post', pos: { x: 5.4, y: 7.8, z: -132.0 } },
    { id: 'l6_sc_w1', kind: 'harbor_winch', pos: { x: -5.0, y: 7.8, z: -132.0 }, rotY: 0.5 },
  ],
  hints: [
    'Turn the rail winch on the right side of the starting apron to slide the teal container across the gap.',
    'When carrying the heavy Dockmaster Key Block back, use the flat wooden return walkway beside the conveyor.',
    'Drop the east crane wrecking block to smash the container barricade before reaching the drawbridge winch.',
    'Climb both rope cargo nets on the north container stack and balance along either steel beam between them.',
  ],
};
