import type { LevelDef } from '../types.ts';
import { HARBOR_KILL_Y, HARBOR_WATERLINE, cp, craneCrusherPair, craneHoistPair, dualLockGate, plat, prop } from './harborBuilders.ts';

const mainGate = dualLockGate({
  id: 'l10_gate_main',
  x: 0,
  baseY: 0,
  z: -53.5,
  openingW: 5.2,
  totalSpanW: 22.0,
  signalId: 'l10_sig_main',
  symbol: 'circle',
  frameTitle: 'HARBOR MASTER SEA GATE',
  hint: 'Haul the Master Signal Weight to Socket A (West) and turn the Twin-Tower Crane Winch (East).',
  lockA: { id: 'l10_la', label: 'Master Wt A', symbol: 'circle', sourceType: 'plate', sourceId: 'l10_p_lock_a' },
  lockB: { id: 'l10_lb', label: 'Twin-Tower B', symbol: 'triangle', sourceType: 'lever', sourceId: 'l10_lv_east' },
  conduitFromA: { x: -5.2, y: 0, z: -48.5 },
  conduitFromB: { x: 9.8, y: 0, z: -44.0 },
});

const westCrusher = craneCrusherPair({
  id: 'l10_wall_west',
  x: -22.0,
  baseY: 0,
  z: -68.0,
  wallW: 4.6,
  wallH: 4.4,
  wallD: 1.2,
  variant: 'concrete',
  towerSide: 'west',
  jibLength: 10.2,
  leverPos: { x: -19.0, y: 0, z: -63.6 },
  leverLabel: 'West Drydock Winch',
  symbol: 'diamond',
  flankTotalW: 9.8,
});

const eastCrusher = craneCrusherPair({
  id: 'l10_wall_east',
  x: 22.0,
  baseY: 0,
  z: -61.0,
  wallW: 4.6,
  wallH: 4.4,
  wallD: 1.2,
  variant: 'container',
  towerSide: 'east',
  jibLength: 10.2,
  leverPos: { x: 19.0, y: 0, z: -56.6 },
  leverLabel: 'East Drydock Winch',
  symbol: 'square',
  flankTotalW: 9.8,
});

const finalCrusher = craneCrusherPair({
  id: 'l10_wall_final',
  x: 0,
  baseY: 3.6,
  z: -148.5,
  wallW: 4.8,
  wallH: 4.4,
  wallD: 1.2,
  variant: 'brick',
  towerSide: 'east',
  jibLength: 10.4,
  leverPos: { x: 3.2, y: 3.6, z: -144.0 },
  leverLabel: 'Sea Wall Breach Winch',
  symbol: 'diamond',
  flankTotalW: 11.4,
});

const megaHoist = craneHoistPair({
  id: 'l10_mp_mega',
  x: 0,
  z: -160.0,
  lowTopY: 3.6,
  highTopY: 8.6,
  towerSide: 'west',
  towerBaseY: 0.0,
  jibLength: 10.6,
  sizeW: 4.8,
  sizeD: 4.8,
  speed: 3.2,
  pauseSeconds: 2.2,
  symbol: 'circle',
  colorVariant: 'ochre',
});

/**
 * World 1, Level 1-10: Harbor Master Finale ("Easy-Medium Finale").
 * Grand dry-dock combining thrown fuse & buoy, toggle rail container, seesaw, cargo net,
 * twin steel balance beams, chained swing ropes, three crane-operated breakable walls,
 * the dual-lock Harbor Master Sea Gate, a vertical mega-crane ascent, and the anchored
 * exit flagship deck finish. 12 checkpoints. Clearing unlocks World 2 (w2-l1).
 */
export const HARBOR_W1_L10: LevelDef = {
  id: 'w1-l10',
  worldId: 'w1',
  code: '1-10',
  name: 'Harbor Master Finale',
  initialObjective: 'Toss the drydock fuse onto the west socket to open the grand entrance bridge.',
  killY: HARBOR_KILL_Y,
  spawn: { x: 0, y: 0.1, z: 3.0 },
  spawnYaw: 0,
  finish: {
    pos: { x: 0, y: 8.6, z: -178.5 },
    radius: 2.9,
  },
  platforms: [
    // Start Pier
    plat('l10_start', 0, 0, 0, 15, 14, 'concrete', { hasRailings: { south: true, east: true } }),
    plat('l10_fuse_net', -7.8, 0.35, -10.8, 4.0, 4.0, 'net_pad', { hasPilings: true }),

    // Entry Apron & Rail Track
    plat('l10_entry', 0, 0, -19.0, 13.0, 10.0, 'concrete'),
    plat('l10_rail_bed', 5.0, -2.0, -27.8, 19.0, 5.4, 'steel', { h: 0.45, hasPilings: true }),

    // Grand Harbor Master Hub
    plat('l10_hub', 0, 0, -42.5, 22.0, 22.0, 'concrete'),
    ...mainGate.platforms,

    // --- West Wing (CP3–CP4): Seesaw + Crane Wall #1 + Master Signal Weight ---
    plat('l10_w_link', -14.5, 0, -44.0, 7.2, 5.0, 'pier'),
    plat('l10_w_dock', -22.0, 0, -45.0, 11.4, 11.0, 'concrete'),
    plat('l10_w_corr', -22.0, 0, -68.0, 9.8, 19.0, 'concrete'),
    ...westCrusher.platforms,
    plat('l10_w_vault', -22.0, 0, -83.0, 11.6, 12.0, 'stone', { hasRailings: { west: true, north: true } }),

    // --- East Wing (CP5–CP6): Crane Wall #2 + Twin-Tower Crane Winch ---
    plat('l10_e_link', 14.5, 0, -44.0, 7.2, 5.0, 'pier'),
    plat('l10_e_dock', 22.0, 0, -45.0, 11.4, 11.0, 'concrete'),
    plat('l10_e_corr', 22.0, 0, -61.0, 9.8, 22.0, 'concrete'),
    ...eastCrusher.platforms,
    plat('l10_e_tower', 22.0, 0, -77.0, 11.6, 12.0, 'stone', { hasRailings: { east: true, north: true } }),

    // --- Post-Gate Grand Drydock Gauntlet (CP7–CP12) ---
    plat('l10_post_gate', 0, 0, -62.5, 12.0, 18.0, 'concrete'),
    // Container Bastion (topY: 3.6, climbed via cargo net on south face z = -71.5)
    plat('l10_bastion', 0, 3.6, -77.0, 12.0, 11.0, 'container', { h: 3.6, containerColor: '#274c77', hasPilings: true }),
    // Twin Narrow Steel Balance Beams
    plat('l10_beam_1', -2.5, 3.6, -86.0, 1.3, 7.2, 'beam'),
    plat('l10_beam_2', 2.5, 3.6, -86.0, 1.3, 7.2, 'beam'),
    // Beam Pier (CP9)
    plat('l10_beam_pier', 0, 3.6, -94.5, 11.4, 10.0, 'stone'),
    // Mid Swing Islet (between Swing Rope 1 & Swing Rope 2)
    plat('l10_mid_rope_isl', 0, 3.6, -110.0, 10.4, 9.8, 'pier'),
    // Buoy Pier (CP10)
    plat('l10_buoy_pier', 0, 3.6, -126.0, 12.0, 12.0, 'concrete'),
    plat('l10_buoy_net', 8.4, 3.95, -135.0, 4.0, 4.0, 'net_pad', { hasPilings: true }),
    // Finale Bulkhead Deck (CP11 + Crane Wall #3)
    plat('l10_bulkhead', 0, 3.6, -148.0, 11.4, 19.0, 'concrete'),
    ...finalCrusher.platforms,
    ...(megaHoist.pylon ? [megaHoist.pylon] : []),
    // Anchored Exit Flagship Deck (CP12 + Victory Bell!)
    plat('l10_flagship_deck', 0, 8.6, -173.0, 14.0, 21.0, 'pier', { hasRailings: { north: true, east: true, west: true } }),
  ],
  movingPlatforms: [
    // Toggle rail container bridging Entry Apron -> Hub
    {
      id: 'l10_rail_intro',
      size: { x: 5.8, y: 2.0, z: 8.2 },
      waypoints: [
        { x: 9.2, y: -1.0, z: -27.8 },
        { x: 0, y: -1.0, z: -27.8 },
      ],
      speed: 4.8,
      pauseSeconds: 0.4,
      requiredSignal: 'l10_sig_rail',
      symbol: 'square',
      style: 'container',
      mode: 'toggle',
      color: '#1f7a8c',
    },
    westCrusher.crusher,
    eastCrusher.crusher,
    finalCrusher.crusher,
    megaHoist.movingPlatform,
  ],
  conveyors: [],
  windFans: [],
  seesaws: [
    { id: 'l10_ss_west', pivot: { x: -22.0, y: -0.1, z: -54.5 }, length: 8.8, width: 3.6, thickness: 0.45, axis: 'z', maxAngleRad: 0.2 },
  ],
  crates: [
    prop('l10_c_fuse', -3.6, 0, -4.4, 'wood', { propType: 'fuse', throwable: true, label: 'Drydock Fuse' }),
    prop('l10_c_master', -22.0, 0, -86.0, 'heavy', { propType: 'key_cube', throwable: false, label: 'Master Signal Weight' }),
    prop('l10_c_buoy', 3.4, 3.6, -129.2, 'wood', { propType: 'buoy', throwable: true, label: 'Harbor Master Buoy' }),
  ],
  crateResetPads: [
    { id: 'l10_rp_fuse', pos: { x: -5.2, y: 0, z: -2.0 }, crateIds: ['l10_c_fuse'], label: 'Drydock Fuse' },
    {
      id: 'l10_rp_w',
      pos: { x: -25.0, y: 0, z: -63.6 },
      crateIds: ['l10_c_master'],
      breakableWallIds: [westCrusher.wallDef.id],
      label: 'Weight & West Wall',
    },
    { id: 'l10_rp_hub', pos: { x: -8.6, y: 0, z: -48.5 }, crateIds: ['l10_c_master'], label: 'Master Signal Weight' },
    {
      id: 'l10_rp_e',
      pos: { x: 25.0, y: 0, z: -56.6 },
      crateIds: [],
      breakableWallIds: [eastCrusher.wallDef.id],
      label: 'East Wall',
    },
    { id: 'l10_rp_buoy', pos: { x: 4.4, y: 3.6, z: -124.5 }, crateIds: ['l10_c_buoy'], label: 'Harbor Master Buoy' },
    {
      id: 'l10_rp_final',
      pos: { x: -3.4, y: 3.6, z: -144.0 },
      crateIds: [],
      breakableWallIds: [finalCrusher.wallDef.id],
      label: 'Finale Bulkhead',
    },
  ],
  plates: [
    {
      id: 'l10_p_fuse',
      pos: { x: -7.8, y: 0.35, z: -10.8 },
      radius: 1.5,
      signalId: 'l10_sig_intro',
      symbol: 'circle',
      label: 'Entrance Socket A',
      crateOnly: true,
      latchOncePressed: true,
      visual: 'socket',
    },
    {
      id: 'l10_p_lock_a',
      pos: { x: -5.2, y: 0, z: -48.5 },
      radius: 1.35,
      signalId: 'l10_sig_main',
      symbol: 'circle',
      label: 'Master Socket A',
      crateOnly: true,
      visual: 'socket',
    },
    {
      id: 'l10_p_buoy',
      pos: { x: 8.4, y: 3.95, z: -135.0 },
      radius: 1.5,
      signalId: 'l10_sig_buoy',
      symbol: 'diamond',
      label: 'Bulkhead Float Switch C',
      crateOnly: true,
      latchOncePressed: true,
      visual: 'float_switch',
    },
  ],
  levers: [
    {
      id: 'l10_lv_rail',
      pos: { x: 4.6, y: 0, z: -21.8 },
      signalId: 'l10_sig_rail',
      symbol: 'square',
      latchSeconds: 0,
      label: 'Drydock Rail Winch',
      visual: 'winch',
    },
    westCrusher.lever,
    eastCrusher.lever,
    finalCrusher.lever,
    {
      id: 'l10_lv_east',
      pos: { x: 22.0, y: 0, z: -80.0 },
      signalId: 'l10_sig_main',
      symbol: 'triangle',
      latchSeconds: 0,
      label: 'Twin-Tower Crane Winch',
      visual: 'capstan',
    },
  ],
  gates: [
    {
      id: 'l10_gate_intro',
      kind: 'bridge',
      pos: { x: 0, y: -0.22, z: -10.5 },
      size: { x: 4.6, y: 0.45, z: 7.4 },
      signalId: 'l10_sig_intro',
      symbol: 'circle',
      requiredCount: 1,
      retractAxis: 'z',
      stayOpenOnceSolved: true,
      hint: 'Toss the Drydock Fuse onto the west landing net socket.',
    },
    mainGate.gate,
    {
      id: 'l10_gate_buoy',
      kind: 'bridge',
      pos: { x: 0, y: 3.38, z: -135.25 },
      size: { x: 4.6, y: 0.45, z: 7.2 },
      signalId: 'l10_sig_buoy',
      symbol: 'diamond',
      requiredCount: 1,
      retractAxis: 'z',
      stayOpenOnceSolved: true,
      hint: 'Toss the Harbor Master Buoy onto the east floating switch.',
    },
  ],
  sweepers: [],
  breakableWalls: [westCrusher.wallDef, eastCrusher.wallDef, finalCrusher.wallDef],
  climbNets: [
    {
      id: 'l10_net_post',
      pos: { x: 0, y: 0, z: -71.2 },
      minY: 0,
      maxY: 3.6,
      width: 4.4,
      facingAxis: 'z',
      exitOffsetZ: -1.15,
      style: 'net',
    },
  ],
  swingRopes: [
    {
      id: 'l10_rope_1',
      pivot: { x: 0, y: 9.0, z: -102.3 },
      length: 4.0,
      axis: 'z',
      maxAngleRad: 0.7,
      speed: 2.0,
    },
    {
      id: 'l10_rope_2',
      pivot: { x: 0, y: 9.0, z: -117.5 },
      length: 4.0,
      axis: 'z',
      maxAngleRad: 0.7,
      speed: 2.0,
      phase: 1.4,
    },
  ],
  checkpoints: [
    cp('l10', 1, 0, 0, -20.0, 'Turn the Drydock Rail Winch to slide the container into the Hub crossing.'),
    cp('l10', 2, 0, 0, -37.5, 'Unlock both seals on the Harbor Master Sea Gate.'),
    cp('l10', 3, -22.0, 0, -46.0, 'Cross the west seesaw and drop the crane block through the concrete wall.'),
    cp('l10', 4, -22.0, 0, -82.5, 'Haul the Master Signal Weight back across the seesaw to Socket A.'),
    cp('l10', 5, 22.0, 0, -46.0, 'Turn the East Drydock Winch to smash the container barricade.'),
    cp('l10', 6, 22.0, 0, -76.5, 'Engage the Twin-Tower Crane Winch, then return to the Grand Hub.'),
    cp('l10', 7, 0, 0, -63.5, 'Climb the rope cargo net up onto the blue Container Bastion.'),
    cp('l10', 8, 0, 3.6, -78.0, 'Cross either narrow steel balance beam to the Swing Rope Pier.'),
    cp('l10', 9, 0, 3.6, -95.5, 'Chain both swinging harbor ropes across the drydock channel.'),
    cp('l10', 10, 0, 3.6, -127.0, 'Toss the Harbor Master Buoy onto the east floating switch.'),
    cp('l10', 11, 0, 3.6, -142.5, 'Smash the final brick bulkhead and board the vertical mega-crane hoist.'),
    cp('l10', 12, 0, 8.6, -167.5, 'Ring the Flagship Victory Bell to complete World 1 and unlock World 2!'),
  ],
  coinCaches: [
    { id: 'l10_cache_w', pos: { x: -25.8, y: 0, z: -86.0 }, coins: 200, label: 'Admiral Signal Stash' },
    { id: 'l10_cache_e', pos: { x: 25.8, y: 0, z: -80.0 }, coins: 200, label: 'Twin-Tower Vault Cache' },
  ],
  tutorials: [
    {
      id: 'l10_tut_finale',
      pos: { x: 0, y: 0, z: 0 },
      radius: 5.5,
      title: 'World 1 Finale',
      body: 'Every harbor skill counts in the grand dry-dock. Clear the Harbor Master Sea Gate and board the flagship to unlock World 2.',
    },
  ],
  landmarks: [
    westCrusher.landmark,
    eastCrusher.landmark,
    finalCrusher.landmark,
    megaHoist.landmark,
    // Grand anchored exit tugboats & harbor lighthouse flanking the flagship finish
    { id: 'l10_lm_flag_l', kind: 'tugboat', pos: { x: -16, y: HARBOR_WATERLINE, z: -176 }, rotY: 0.1, scale: 1.45, colorVariant: 'red' },
    { id: 'l10_lm_flag_r', kind: 'tugboat', pos: { x: 16, y: HARBOR_WATERLINE, z: -176 }, rotY: -0.1, scale: 1.45, colorVariant: 'navy' },
    { id: 'l10_lm_lh', kind: 'lighthouse', pos: { x: 0, y: HARBOR_WATERLINE, z: -198 }, scale: 1.4 },
    { id: 'l10_lm_cs1', kind: 'container_stack', pos: { x: -20, y: HARBOR_WATERLINE, z: -16 }, rotY: 0.15, colorVariant: 'red' },
    { id: 'l10_lm_cs2', kind: 'container_stack', pos: { x: 22, y: HARBOR_WATERLINE, z: -16 }, rotY: -0.15, colorVariant: 'ochre' },
    { id: 'l10_lm_cs3', kind: 'container_stack', pos: { x: -18, y: HARBOR_WATERLINE, z: -112 }, rotY: 0.25, colorVariant: 'teal' },
  ],
  conduits: [
    {
      signalId: 'l10_sig_intro',
      symbol: 'circle',
      points: [
        { x: -7.8, y: 0.4, z: -10.8 },
        { x: -2.3, y: 0.05, z: -10.5 },
      ],
    },
    {
      signalId: 'l10_sig_rail',
      symbol: 'square',
      points: [
        { x: 4.6, y: 0.05, z: -21.8 },
        { x: 4.6, y: 0.05, z: -23.9 },
      ],
    },
    ...mainGate.conduits,
    westCrusher.conduit,
    eastCrusher.conduit,
    finalCrusher.conduit,
    {
      signalId: 'l10_sig_buoy',
      symbol: 'diamond',
      points: [
        { x: 8.4, y: 4.0, z: -135.0 },
        { x: 2.3, y: 3.65, z: -135.25 },
      ],
    },
  ],
  scenery: [
    { id: 'l10_sc_s1', kind: 'signpost', pos: { x: 4.2, y: 0, z: -4.8 }, rotY: -0.3, text: '<- TOSS FUSE WEST' },
    { id: 'l10_sc_s2', kind: 'signpost', pos: { x: -8.6, y: 0, z: -38.5 }, rotY: 0.45, text: 'WEST: KEY WEIGHT' },
    { id: 'l10_sc_s3', kind: 'signpost', pos: { x: 8.6, y: 0, z: -38.5 }, rotY: -0.45, text: 'EAST: TWIN-TOWER' },
    { id: 'l10_sc_s4', kind: 'signpost', pos: { x: -4.6, y: 8.6, z: -165.0 }, rotY: 0.25, text: 'HARBOR FLAGSHIP' },
    { id: 'l10_sc_b1', kind: 'bollard', pos: { x: -5.8, y: 0, z: 5.4 } },
    { id: 'l10_sc_b2', kind: 'bollard', pos: { x: 5.8, y: 0, z: 5.4 } },
    { id: 'l10_sc_lp1', kind: 'lantern_post', pos: { x: 5.2, y: 0, z: -16.0 } },
    { id: 'l10_sc_lp2', kind: 'lantern_post', pos: { x: -5.2, y: 0, z: -16.0 } },
    { id: 'l10_sc_lp3', kind: 'lantern_post', pos: { x: 5.8, y: 8.6, z: -176.0 } },
    { id: 'l10_sc_lp4', kind: 'lantern_post', pos: { x: -5.8, y: 8.6, z: -176.0 } },
    { id: 'l10_sc_rp1', kind: 'rope_post', pos: { x: 5.8, y: 8.6, z: -181.5 } },
    { id: 'l10_sc_rp2', kind: 'rope_post', pos: { x: -5.8, y: 8.6, z: -181.5 } },
    { id: 'l10_sc_hb1', kind: 'hazard_bumper', pos: { x: 0, y: 3.6, z: -82.0 } },
    { id: 'l10_sc_lb1', kind: 'lifebuoy_post', pos: { x: 4.5, y: 3.6, z: -110.0 } },
  ],
  hints: [
    'Toss the Drydock Fuse onto the west socket, then turn the rail winch at Checkpoint 1 to slide the teal container.',
    'Both the west and east drydock wings contain a crane-operated breakable wall — turn each brass winch to smash through.',
    'After climbing the cargo net and crossing either steel beam, swing across both harbor ropes to the Buoy Pier.',
    'Smash the final brick bulkhead, ride the vertical mega-crane hoist up, and ring the Flagship Victory Bell.',
  ],
};
