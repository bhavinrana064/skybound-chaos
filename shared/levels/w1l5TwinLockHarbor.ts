import type { LevelDef } from '../types.ts';
import { HARBOR_KILL_Y, HARBOR_WATERLINE, cp, craneCrusherPair, dualLockGate, plat, prop } from './harborBuilders.ts';

const mainGate = dualLockGate({
  id: 'l5_gate_main',
  x: 0,
  baseY: 0,
  z: -46.5,
  openingW: 4.8,
  totalSpanW: 19.0,
  signalId: 'l5_sig_main',
  symbol: 'circle',
  frameTitle: 'CUSTOMS DRYDOCK GATE',
  hint: 'Bring the Sealed Manifest Cube to Socket A (West) and turn the Canal Floodgate Wheel (East).',
  lockA: { id: 'l5_la', label: 'Manifest A', symbol: 'circle', sourceType: 'plate', sourceId: 'l5_p_lock_a' },
  lockB: { id: 'l5_lb', label: 'Floodgate B', symbol: 'triangle', sourceType: 'lever', sourceId: 'l5_lv_east' },
  conduitFromA: { x: -4.6, y: 0, z: -42.0 },
  conduitFromB: { x: 8.6, y: 0, z: -38.5 },
});

const eastCrusher = craneCrusherPair({
  id: 'l5_wall_east',
  x: 18.0,
  baseY: 0,
  z: -54.5,
  wallW: 4.6,
  wallH: 4.4,
  wallD: 1.2,
  variant: 'container',
  towerSide: 'east',
  jibLength: 10.2,
  leverPos: { x: 15.2, y: 0, z: -50.2 },
  leverLabel: 'Customs Crane Winch',
  symbol: 'diamond',
  flankTotalW: 9.8,
});

/**
 * World 1, Level 1-5: Twin Lock Harbor ("Easy-").
 * Parallel twin canal wings, an elevated loft with an explicitly `throwable: true`
 * heavy cargo weight tossed across the open canal gap onto a scale, a crane breakable
 * wall, steel balance beams, and a swinging harbor rope finish. 11 checkpoints.
 */
export const HARBOR_W1_L5: LevelDef = {
  id: 'w1-l5',
  worldId: 'w1',
  code: '1-5',
  name: 'Twin Lock Harbor',
  initialObjective: 'Cross the entry causeway into the Twin Lock Hub and open the Customs Drydock Gate.',
  killY: HARBOR_KILL_Y,
  spawn: { x: 0, y: 0.1, z: 3.0 },
  spawnYaw: 0,
  finish: {
    pos: { x: 0, y: 0.8, z: -121.0 },
    radius: 2.7,
  },
  platforms: [
    // Start Quay & Intro Pier
    plat('l5_start', 0, 0, 0, 14, 14, 'pier', { hasRailings: { south: true, east: true, west: true } }),
    plat('l5_intro_beam', 0, 0, -10.0, 2.2, 6.4, 'beam'),
    plat('l5_entry', 0, 0, -18.0, 12.0, 10.0, 'concrete'),

    // Twin Lock Hub (x: -9.5..9.5, z: -46.5..-24.5, topY: 0)
    plat('l5_hub', 0, 0, -35.5, 19.0, 24.0, 'concrete'),
    ...mainGate.platforms,

    // --- West Parallel Canal Wing (CP3–CP5): Loft Weight Toss & Sealed Manifest Cube ---
    plat('l5_w_link', -12.0, 0, -38.5, 6.2, 5.0, 'pier'),
    plat('l5_w_dock', -16.5, 0, -40.5, 10.6, 12.0, 'concrete'),
    plat('l5_w_lower_run', -16.5, 0, -52.0, 9.6, 12.0, 'pier'),
    // Elevated Warehouse Loft directly west of lower run (topY: 3.8, climbed via cargo net on east face)
    plat('l5_w_loft', -26.0, 3.8, -50.5, 9.2, 9.2, 'container', { h: 3.8, containerColor: '#274c77', hasPilings: true }),
    // Open-canal target scale pier ~6.2m north of loft edge (topY: 2.2)
    plat('l5_loft_scale_pier', -26.0, 2.2, -61.8, 5.8, 5.8, 'concrete'),
    // Lower Manifest Vault (reached across bridge unlocked by loft weight scale)
    plat('l5_w_vault', -16.5, 0, -72.0, 11.4, 12.0, 'stone', { hasRailings: { west: true, north: true } }),

    // --- East Parallel Canal Wing (CP6–CP7): Crane Breakable Wall & Floodgate Wheel ---
    plat('l5_e_link', 12.0, 0, -38.5, 6.2, 5.0, 'pier'),
    plat('l5_e_dock', 18.0, 0, -40.5, 11.0, 12.0, 'concrete'),
    plat('l5_e_corr', 18.0, 0, -54.5, 9.8, 16.0, 'concrete'),
    ...eastCrusher.platforms,
    plat('l5_e_chamber', 18.0, 0, -68.5, 11.4, 12.0, 'stone', { hasRailings: { east: true, north: true } }),

    // --- Post-Gate Drydock & Rope Swing (CP8–CP11) ---
    plat('l5_post_gate', 0, 0, -55.5, 12.0, 18.0, 'concrete'),
    // Twin parallel steel balance beams across drydock basin
    plat('l5_beam_l', -2.4, 0.5, -67.8, 1.35, 7.6, 'beam'),
    plat('l5_beam_r', 2.4, 0.5, -67.8, 1.35, 7.6, 'beam'),
    plat('l5_beam_deck', 0, 1.0, -76.5, 12.0, 10.6, 'concrete'),
    // Buoy throw gate to reach rope takeoff pier
    plat('l5_post_buoy_net', -8.8, 1.4, -85.0, 4.0, 4.0, 'net_pad', { hasPilings: true }),
    plat('l5_rope_takeoff', 0, 1.0, -95.0, 11.4, 12.0, 'pier'),
    // Landing & Finish Pier (south edge z = -106.0, gap = 5.0m across swing rope)
    plat('l5_finish', 0, 0.8, -115.5, 13.0, 19.0, 'pier', { hasRailings: { north: true, east: true, west: true } }),
  ],
  movingPlatforms: [eastCrusher.crusher],
  conveyors: [],
  windFans: [],
  seesaws: [],
  crates: [
    // Explicitly throwable heavy cargo weight on the West Loft!
    prop('l5_c_loft_weight', -26.0, 3.8, -51.8, 'heavy', {
      propType: 'weight',
      throwable: true,
      label: 'Loft Cargo Weight',
    }),
    prop('l5_c_manifest', -16.5, 0, -75.0, 'heavy', {
      propType: 'key_cube',
      throwable: false,
      label: 'Sealed Manifest Cube',
    }),
    prop('l5_c_buoy_post', -3.6, 1.0, -79.2, 'wood', {
      propType: 'buoy',
      throwable: true,
      label: 'Drydock Buoy',
    }),
  ],
  crateResetPads: [
    { id: 'l5_rp_loft', pos: { x: -29.0, y: 3.8, z: -48.5 }, crateIds: ['l5_c_loft_weight'], label: 'Loft Cargo Weight' },
    { id: 'l5_rp_west', pos: { x: -19.8, y: 0, z: -55.0 }, crateIds: ['l5_c_manifest'], label: 'Manifest Cube' },
    { id: 'l5_rp_hub', pos: { x: -7.6, y: 0, z: -42.0 }, crateIds: ['l5_c_manifest'], label: 'Manifest Cube' },
    {
      id: 'l5_rp_east',
      pos: { x: 21.2, y: 0, z: -50.2 },
      crateIds: [],
      breakableWallIds: [eastCrusher.wallDef.id],
      label: 'East Barricade',
    },
    { id: 'l5_rp_buoy', pos: { x: -4.2, y: 1.0, z: -74.5 }, crateIds: ['l5_c_buoy_post'], label: 'Drydock Buoy' },
  ],
  plates: [
    {
      id: 'l5_p_loft_scale',
      pos: { x: -26.0, y: 2.2, z: -61.2 },
      radius: 1.75,
      signalId: 'l5_sig_loft',
      symbol: 'square',
      label: 'Canal Loft Scale D',
      crateOnly: true,
      latchOncePressed: true,
      visual: 'scale',
    },
    {
      id: 'l5_p_lock_a',
      pos: { x: -4.6, y: 0, z: -42.0 },
      radius: 1.25,
      signalId: 'l5_sig_main',
      symbol: 'circle',
      label: 'Manifest Socket A',
      crateOnly: true,
      visual: 'socket',
    },
    {
      id: 'l5_p_post_buoy',
      pos: { x: -8.8, y: 1.4, z: -85.0 },
      radius: 1.5,
      signalId: 'l5_sig_rope_bridge',
      symbol: 'diamond',
      label: 'Drydock Switch C',
      crateOnly: true,
      latchOncePressed: true,
      visual: 'float_switch',
    },
  ],
  levers: [
    eastCrusher.lever,
    {
      id: 'l5_lv_east',
      pos: { x: 18.0, y: 0, z: -71.8 },
      signalId: 'l5_sig_main',
      symbol: 'triangle',
      latchSeconds: 0,
      label: 'Canal Floodgate Wheel',
      visual: 'valve',
    },
  ],
  gates: [
    {
      id: 'l5_gate_loft',
      kind: 'bridge',
      pos: { x: -16.5, y: -0.22, z: -62.0 },
      size: { x: 4.8, y: 0.45, z: 8.6 },
      signalId: 'l5_sig_loft',
      symbol: 'square',
      requiredCount: 1,
      retractAxis: 'z',
      stayOpenOnceSolved: true,
      hint: 'Climb the west loft net and toss the Loft Cargo Weight across the gap onto Scale D.',
    },
    mainGate.gate,
    {
      id: 'l5_gate_rope_bridge',
      kind: 'bridge',
      pos: { x: 0, y: 0.78, z: -85.4 },
      size: { x: 4.4, y: 0.45, z: 7.8 },
      signalId: 'l5_sig_rope_bridge',
      symbol: 'diamond',
      requiredCount: 1,
      retractAxis: 'z',
      stayOpenOnceSolved: true,
      hint: 'Toss the Drydock Buoy onto the west floating switch to extend the walkway.',
    },
  ],
  sweepers: [],
  breakableWalls: [eastCrusher.wallDef],
  climbNets: [
    {
      id: 'l5_net_loft',
      pos: { x: -21.1, y: 0, z: -50.5 },
      minY: 0,
      maxY: 3.8,
      width: 4.0,
      facingAxis: 'x',
      exitOffsetX: -1.3,
      exitOffsetZ: 0,
      style: 'net',
    },
  ],
  swingRopes: [
    {
      id: 'l5_rope_final',
      pivot: { x: 0, y: 6.2, z: -103.5 },
      length: 4.0,
      axis: 'z',
      maxAngleRad: 0.68,
      speed: 2.0,
    },
  ],
  checkpoints: [
    cp('l5', 1, 0, 0, -19.0, 'Enter the Twin Lock Hub and inspect both parallel canal wings.'),
    cp('l5', 2, 0, 0, -30.0, 'Unlock the Customs Drydock Gate via the West Loft (A) and East Lock (B).'),
    cp('l5', 3, -16.5, 0, -41.5, 'Climb the rope cargo net onto the west warehouse loft.'),
    cp('l5', 4, -26.0, 3.8, -49.5, 'Grab the Loft Cargo Weight and hold E to toss it north onto the canal scale.'),
    cp('l5', 5, -16.5, 0, -73.0, 'Carry the Sealed Manifest Cube back along the flat canal pier to Socket A.'),
    cp('l5', 6, 18.0, 0, -41.5, 'Drop the heavy crane block through the east container barricade.'),
    cp('l5', 7, 18.0, 0, -69.5, 'Turn the Canal Floodgate Wheel, then return to the Hub.'),
    cp('l5', 8, 0, 0, -56.5, 'Balance across either parallel steel beam over the drydock basin.'),
    cp('l5', 9, 0, 1.0, -77.5, 'Toss the Drydock Buoy onto the west floating switch to extend the bridge.'),
    cp('l5', 10, 0, 1.0, -96.0, 'Grab the swinging harbor rope and press Space to leap onto the finish pier.'),
    cp('l5', 11, 0, 0.8, -112.0, 'Ring the Twin Lock Harbor Victory Bell!'),
  ],
  coinCaches: [
    { id: 'l5_cache_w', pos: { x: -20.2, y: 0, z: -75.0 }, coins: 200, label: 'Customs Manifest Stash' },
    { id: 'l5_cache_e', pos: { x: 21.8, y: 0, z: -71.5 }, coins: 200, label: 'East Lock Vault Cache' },
  ],
  tutorials: [
    {
      id: 'l5_tut_loft',
      pos: { x: -26.0, y: 3.8, z: -49.5 },
      radius: 4.8,
      title: 'Throwable Loft Weight',
      body: 'This glowing-handled cargo weight is specially rigged for tossing. Stand near the north edge and hold E to arc it onto Scale D below.',
    },
    {
      id: 'l5_tut_rope',
      pos: { x: 0, y: 1.0, z: -96.0 },
      radius: 5.0,
      title: 'Swinging Harbor Ropes',
      body: 'Jump toward the glowing rope knot while holding Space (or tap E near it) to grab on, then press Space at the forward peak to leap.',
    },
  ],
  landmarks: [
    eastCrusher.landmark,
    { id: 'l5_lm_tug1', kind: 'tugboat', pos: { x: -16, y: HARBOR_WATERLINE, z: -14 }, rotY: 0.35, colorVariant: 'navy' },
    { id: 'l5_lm_tug2', kind: 'tugboat', pos: { x: 18, y: HARBOR_WATERLINE, z: -16 }, rotY: -0.45, colorVariant: 'ochre' },
    { id: 'l5_lm_cs1', kind: 'container_stack', pos: { x: -38, y: HARBOR_WATERLINE, z: -40 }, rotY: 0.0, colorVariant: 'red' },
    { id: 'l5_lm_cs2', kind: 'container_stack', pos: { x: 34, y: HARBOR_WATERLINE, z: -40 }, rotY: 0.0, colorVariant: 'teal' },
    { id: 'l5_lm_crane', kind: 'crane', pos: { x: -18, y: HARBOR_WATERLINE, z: -102 }, rotY: 0.4 },
    { id: 'l5_lm_lh', kind: 'lighthouse', pos: { x: 20, y: HARBOR_WATERLINE, z: -126 }, scale: 1.05 },
  ],
  conduits: [
    {
      signalId: 'l5_sig_loft',
      symbol: 'square',
      points: [
        { x: -26.0, y: 2.25, z: -61.2 },
        { x: -18.8, y: 0.05, z: -62.0 },
      ],
    },
    ...mainGate.conduits,
    eastCrusher.conduit,
    {
      signalId: 'l5_sig_rope_bridge',
      symbol: 'diamond',
      points: [
        { x: -8.8, y: 1.45, z: -85.0 },
        { x: -2.2, y: 1.05, z: -85.4 },
      ],
    },
  ],
  scenery: [
    { id: 'l5_sc_s1', kind: 'signpost', pos: { x: -4.2, y: 0, z: -4.8 }, rotY: 0.25, text: 'TWIN LOCK HARBOR' },
    { id: 'l5_sc_s2', kind: 'signpost', pos: { x: -7.2, y: 0, z: -34.0 }, rotY: 0.45, text: 'WEST: LOFT TOSS' },
    { id: 'l5_sc_s3', kind: 'signpost', pos: { x: 7.2, y: 0, z: -34.0 }, rotY: -0.45, text: 'EAST: SMASH WALL' },
    { id: 'l5_sc_s4', kind: 'signpost', pos: { x: 4.0, y: 1.0, z: -99.5 }, rotY: -0.25, text: 'SWING ACROSS' },
    { id: 'l5_sc_b1', kind: 'bollard', pos: { x: -5.4, y: 0, z: 5.4 } },
    { id: 'l5_sc_b2', kind: 'bollard', pos: { x: 5.4, y: 0, z: 5.4 } },
    { id: 'l5_sc_lp1', kind: 'lantern_post', pos: { x: 5.0, y: 0, z: -15.5 } },
    { id: 'l5_sc_lp2', kind: 'lantern_post', pos: { x: -5.0, y: 0, z: -15.5 } },
    { id: 'l5_sc_lp3', kind: 'lantern_post', pos: { x: 4.6, y: 0.8, z: -118.0 } },
    { id: 'l5_sc_lp4', kind: 'lantern_post', pos: { x: -4.6, y: 0.8, z: -118.0 } },
    { id: 'l5_sc_lb1', kind: 'lifebuoy_post', pos: { x: -4.8, y: 0, z: -59.0 } },
    { id: 'l5_sc_hb1', kind: 'hazard_bumper', pos: { x: -26.0, y: 3.8, z: -54.7 } },
    { id: 'l5_sc_w1', kind: 'harbor_winch', pos: { x: 14.0, y: 0, z: -65.5 }, rotY: 0.6 },
  ],
  hints: [
    'Climb the cargo net on the east wall of the blue west loft to reach the throwable Loft Cargo Weight.',
    'The Loft Cargo Weight is thrown just like a light crate — aim north and hold E to land it on Scale D.',
    'Turn the Customs Crane Winch in the east canal wing to drop the wrecking block through the container barricade.',
    'Jump toward the swinging rope with Space held or press E near the glowing knot, then tap Space at peak swing.',
  ],
};
