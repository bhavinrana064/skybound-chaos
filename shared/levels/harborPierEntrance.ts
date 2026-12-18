import type { LevelDef } from '../types.ts';

/**
 * World 1, Level 1-1: Pier Entrance ("Harbor & Cargo Docks").
 *
 * Hub-and-spoke sunlit harbor layout built entirely on the existing physics
 * engine and interactive mechanisms:
 * - Starting Pier -> Drawbridge intro puzzle (`c_z1_1` + `plate_intro`) -> CP1
 * - Central Harbor Hub (`z = -31.5`) guarding the Twin-Lock Harbor Gate (`gate_harbor_main`)
 *   - Branch A (West Cargo Pier, CP2–CP3): retrieve the glowing heavy Key Cube (`crate_key_cube`)
 *     and place it on `plate_lock_a`.
 *   - Branch B (East Crane Pier, CP4–CP5): cross the harbor seesaw, ride the vertical-hoist
 *     tower crane platform (`mp_east_crane_hoist`), and pull the permanent Harbor Crane Winch (`lever_lock_b`).
 * - Post-Gate North Breakwater & Lighthouse Route (CP6–CP11): seesaw crossing, Signal Wharf
 *   rune order puzzle (`l1_seq1`), ferry cargo barge, breakwater boom & sorting conveyor,
 *   causeway seesaw, final vertical crane lift, and the Lighthouse Terrace Victory Bell.
 *
 * Ocean surface sits at y = -3.6; killY = -5.5 triggers respawn on splash.
 * Only 2 essential puzzle crates (`c_z1_1` wood intro crate, `crate_key_cube` heavy key cube).
 */
export const LEVEL_W1_L1_HARBOR: LevelDef = {
  id: 'w1-l1',
  worldId: 'w1',
  code: '1-1',
  name: 'Pier Entrance',
  initialObjective: 'Place the wooden crate on Amber Circle plate (A) to lower the pier drawbridge.',
  killY: -5.5,
  spawn: { x: 0, y: 0.1, z: 2.5 },
  spawnYaw: 0,
  finish: {
    pos: { x: 0, y: 5.0, z: -163.2 },
    radius: 2.7,
  },
  platforms: [
    // Starting Timber Pier (x: -8..8, z: -8.5..8.5, top y = 0)
    // Title & showcase zone (x: -2..4, z: -0.5..6) kept completely clear of props.
    {
      id: 'p_start',
      pos: { x: 0, y: -0.6, z: 0 },
      size: { x: 16, y: 1.2, z: 17 },
      style: 'pier',
      hasPilings: true,
      hasRailings: { south: true, east: true, west: true },
    },
    // Entry Quay after drawbridge (z: -20.7..-15.3, top y = 0)
    {
      id: 'p_entry',
      pos: { x: 0, y: -0.6, z: -18.0 },
      size: { x: 10.4, y: 1.2, z: 5.4 },
      style: 'pier',
      hasPilings: true,
    },
    // Gangway into Central Hub (z: -24.3..-20.5, top y = 0)
    {
      id: 'p_entry_walk',
      pos: { x: 0, y: -0.6, z: -22.4 },
      size: { x: 5.6, y: 1.2, z: 3.8 },
      style: 'pier',
      hasPilings: true,
    },
    // Central Harbor Hub Plaza (x: -9..9, z: -39..-24, top y = 0)
    {
      id: 'p_hub',
      pos: { x: 0, y: -0.6, z: -31.5 },
      size: { x: 18, y: 1.2, z: 15 },
      style: 'concrete',
      hasPilings: true,
    },
    // Solid concrete seawalls flanking the Twin-Lock Harbor Gate so players cannot bypass it
    {
      id: 'p_hub_wall_l',
      pos: { x: -6.1, y: 2.0, z: -39.0 },
      size: { x: 6.2, y: 4.0, z: 1.2 },
      style: 'concrete',
    },
    {
      id: 'p_hub_wall_r',
      pos: { x: 6.1, y: 2.0, z: -39.0 },
      size: { x: 6.2, y: 4.0, z: 1.2 },
      style: 'concrete',
    },

    // --- Branch A: West Cargo Pier (CP2–CP3, Key Cube) ---
    {
      id: 'p_west_bridge',
      pos: { x: -12.5, y: -0.6, z: -30.5 },
      size: { x: 7.4, y: 1.2, z: 4.0 },
      style: 'pier',
      hasPilings: true,
    },
    {
      id: 'p_west_dock1',
      pos: { x: -20.6, y: -0.6, z: -30.5 },
      size: { x: 9.2, y: 1.2, z: 10.4 },
      style: 'pier',
      hasPilings: true,
      hasRailings: { west: true, south: true },
    },
    {
      id: 'p_west_walk',
      pos: { x: -21.0, y: -0.6, z: -38.4 },
      size: { x: 4.4, y: 1.2, z: 5.8 },
      style: 'pier',
      hasPilings: true,
    },
    {
      id: 'p_west_yard',
      pos: { x: -21.0, y: -0.6, z: -46.0 },
      size: { x: 11.0, y: 1.2, z: 10.0 },
      style: 'concrete',
      hasPilings: true,
      hasRailings: { north: true, west: true, east: true },
    },

    // --- Branch B: East Crane Pier (CP4–CP5, Vertical Hoist + Winch Lever) ---
    {
      id: 'p_east_dock1',
      pos: { x: 22.0, y: -0.6, z: -30.5 },
      size: { x: 9.6, y: 1.2, z: 10.6 },
      style: 'pier',
      hasPilings: true,
      hasRailings: { east: true, south: true },
    },
    {
      id: 'p_east_gantry',
      pos: { x: 22.0, y: 4.1, z: -45.0 },
      size: { x: 9.2, y: 1.0, z: 8.4 },
      style: 'steel',
      hasPilings: true,
      hasRailings: { north: true, east: true, west: true },
    },

    // --- Post-Gate Route: North Channel, Signal Wharf, Breakwater & Lighthouse (CP6–CP11) ---
    {
      id: 'p_channel_6',
      pos: { x: 0, y: -0.6, z: -45.8 },
      size: { x: 9.2, y: 1.2, z: 12.8 },
      style: 'pier',
      hasPilings: true,
      hasRailings: { east: true, west: true },
    },
    {
      id: 'p_quay_7',
      pos: { x: 0, y: -0.6, z: -66.3 },
      size: { x: 11.0, y: 1.2, z: 10.6 },
      style: 'pier',
      hasPilings: true,
      hasRailings: { west: true },
    },
    // Optional East Coin Cache #1 stepping piers
    {
      id: 'p_cache1_step',
      pos: { x: 7.4, y: -0.1, z: -66.3 },
      size: { x: 3.0, y: 1.2, z: 3.0 },
      style: 'pier',
      hasPilings: true,
    },
    {
      id: 'p_cache1',
      pos: { x: 11.6, y: 0.4, z: -66.3 },
      size: { x: 3.8, y: 1.2, z: 3.8 },
      style: 'steel',
      hasPilings: true,
      hasRailings: { north: true, south: true, east: true },
    },
    // Floating pontoon between Quay 7 and Signal Wharf
    {
      id: 'p_pontoon_7b',
      pos: { x: 0, y: -0.6, z: -74.9 },
      size: { x: 5.2, y: 1.2, z: 3.8 },
      style: 'pier',
      hasPilings: true,
    },
    // Signal Wharf (CP8 + Rune Order Puzzle)
    {
      id: 'p_wharf_8',
      pos: { x: 0, y: -0.6, z: -85.0 },
      size: { x: 14.4, y: 1.2, z: 13.6 },
      style: 'concrete',
      hasPilings: true,
      hasRailings: { east: true, west: true },
    },
    // Breakwater Deck (CP9 + Rotating Cargo Boom)
    {
      id: 'p_breakwater_9',
      pos: { x: 0, y: -0.6, z: -118.5 },
      size: { x: 12.0, y: 1.2, z: 12.0 },
      style: 'concrete',
      hasPilings: true,
    },
    // Lighthouse Causeway (CP10)
    {
      id: 'p_causeway_10',
      pos: { x: 0, y: -0.6, z: -144.8 },
      size: { x: 11.0, y: 1.2, z: 9.6 },
      style: 'pier',
      hasPilings: true,
      hasRailings: { east: true },
    },
    // Optional West Coin Cache #2 stepping piers
    {
      id: 'p_cache2_step',
      pos: { x: -7.3, y: -0.6, z: -144.8 },
      size: { x: 3.0, y: 1.2, z: 3.0 },
      style: 'pier',
      hasPilings: true,
    },
    {
      id: 'p_cache2',
      pos: { x: -11.4, y: -0.6, z: -144.8 },
      size: { x: 3.8, y: 1.2, z: 3.8 },
      style: 'pier',
      hasPilings: true,
      hasRailings: { north: true, south: true, west: true },
    },
    // Raised Lighthouse Terrace (CP11 + Finish Arch, top y = 5.0)
    {
      id: 'p_finish_11',
      pos: { x: 0, y: 4.4, z: -161.2 },
      size: { x: 14.4, y: 1.2, z: 12.2 },
      style: 'stone',
      hasPilings: true,
      hasRailings: { north: true, east: true, west: true },
    },
  ],
  movingPlatforms: [
    // East Branch Vertical Crane Hoist (strictly vertical along Y)
    {
      id: 'mp_east_crane_hoist',
      size: { x: 4.4, y: 0.5, z: 4.4 },
      waypoints: [
        { x: 22.0, y: -0.25, z: -38.4 },
        { x: 22.0, y: 4.35, z: -38.4 },
      ],
      speed: 2.3,
      pauseSeconds: 1.8,
      symbol: 'triangle',
      style: 'crane_hoist',
      cableTopY: 13.6,
    },
    // Harbor Ferry Cargo Barge between Signal Wharf and Breakwater
    {
      id: 'mp_ferry_barge',
      size: { x: 4.8, y: 0.6, z: 5.2 },
      waypoints: [
        { x: 0, y: -0.3, z: -101.6 },
        { x: 0, y: -0.3, z: -109.5 },
      ],
      speed: 2.6,
      pauseSeconds: 1.5,
      style: 'barge',
    },
    // Final Lighthouse Vertical Crane Lift (strictly vertical along Y)
    {
      id: 'mp_lighthouse_lift',
      size: { x: 4.6, y: 0.5, z: 4.6 },
      waypoints: [
        { x: 0, y: -0.25, z: -152.3 },
        { x: 0, y: 4.75, z: -152.3 },
      ],
      speed: 2.4,
      pauseSeconds: 1.8,
      symbol: 'circle',
      style: 'crane_hoist',
      cableTopY: 13.6,
    },
  ],
  conveyors: [
    // Cargo sorting conveyor boosting gently north from Breakwater toward Causeway
    {
      id: 'cv_breakwater',
      pos: { x: 0, y: -0.25, z: -128.0 },
      size: { x: 4.4, y: 0.5, z: 7.0 },
      dirX: 0,
      dirZ: -1,
      speed: 3.0,
    },
  ],
  windFans: [],
  seesaws: [
    // East Branch approach seesaw plank (spans x: 9.3..16.7)
    {
      id: 'ss_east_approach',
      pivot: { x: 13.0, y: -0.17, z: -30.5 },
      length: 7.4,
      width: 3.4,
      thickness: 0.34,
      axis: 'x',
      maxAngleRad: 0.24,
    },
    // Post-gate channel crossing seesaw (spans z: -60.5..-52.7)
    {
      id: 'ss_channel',
      pivot: { x: 0, y: -0.17, z: -56.6 },
      length: 7.8,
      width: 3.4,
      thickness: 0.34,
      axis: 'z',
      maxAngleRad: 0.25,
    },
    // Causeway approach seesaw (spans z: -139.5..-132.1)
    {
      id: 'ss_causeway',
      pivot: { x: 0, y: -0.17, z: -135.8 },
      length: 7.4,
      width: 3.4,
      thickness: 0.34,
      axis: 'z',
      maxAngleRad: 0.24,
    },
  ],
  // Only 2 puzzle crates total (zero decorative box clutter)
  crates: [
    { id: 'c_z1_1', spawn: { x: -4.2, y: 0.6, z: -1.5 }, kind: 'wood', label: 'Dock Crate' },
    { id: 'crate_key_cube', spawn: { x: -23.2, y: 0.6, z: -46.8 }, kind: 'heavy', label: 'Key Cube' },
  ],
  crateResetPads: [
    { id: 'rp_z1', pos: { x: -5.8, y: 0, z: 2.2 }, crateIds: ['c_z1_1'], label: 'Dock Crate' },
    { id: 'rp_key_cube', pos: { x: -17.8, y: 0, z: -47.8 }, crateIds: ['crate_key_cube'], label: 'Key Cube' },
  ],
  plates: [
    {
      id: 'plate_intro',
      pos: { x: -4.2, y: 0, z: -5.8 },
      radius: 1.35,
      signalId: 'sig_intro',
      symbol: 'circle',
      label: 'Pier Drawbridge Plate A',
    },
    {
      id: 'plate_lock_a',
      pos: { x: -4.8, y: 0, z: -35.2 },
      radius: 1.45,
      signalId: 'harbor_main_gate',
      symbol: 'circle',
      label: 'Key Cube Socket A',
    },
  ],
  levers: [
    {
      id: 'lever_lock_b',
      pos: { x: 22.0, y: 4.6, z: -47.0 },
      signalId: 'harbor_main_gate',
      symbol: 'triangle',
      latchSeconds: 0,
      label: 'Harbor Crane Winch B',
    },
  ],
  sequencePuzzles: [
    {
      id: 'l1_seq1',
      mode: 'order',
      pedestals: [
        { id: 'l1_ped_c', pos: { x: -3.8, y: 0, z: -85.8 }, symbol: 'circle', label: 'Circle Beacon' },
        { id: 'l1_ped_d', pos: { x: 0, y: 0, z: -85.8 }, symbol: 'diamond', label: 'Diamond Beacon' },
        { id: 'l1_ped_t', pos: { x: 3.8, y: 0, z: -85.8 }, symbol: 'triangle', label: 'Triangle Beacon' },
      ],
      sequence: ['circle', 'diamond', 'triangle'],
      muralPos: { x: 0, y: 0, z: -89.8 },
      muralYaw: 0,
      signalId: 'sig_wharf_bridge',
      symbol: 'diamond',
      label: 'Harbor Signal Runes',
    },
  ],
  gates: [
    // Intro drawbridge (stays open while c_z1_1 weights plate_intro so c_z1_1 stays at the starter pier)
    {
      id: 'gate_intro_bridge',
      kind: 'bridge',
      pos: { x: 0, y: -0.25, z: -11.9 },
      size: { x: 4.8, y: 0.5, z: 7.0 },
      signalId: 'sig_intro',
      symbol: 'circle',
      requiredCount: 1,
      retractAxis: 'z',
      stayOpenOnceSolved: false,
      hint: 'Grab the wooden crate with E and drop it on Amber Circle plate (A) to hold the drawbridge down.',
    },
    // Central Twin-Lock Harbor Gate: requires BOTH Lock A (Key Cube plate) AND Lock B (Crane Winch lever)
    {
      id: 'gate_harbor_main',
      kind: 'door',
      pos: { x: 0, y: 2.2, z: -39.0 },
      size: { x: 5.8, y: 4.4, z: 1.1 },
      signalId: 'harbor_main_gate',
      symbol: 'circle',
      requiredCount: 2,
      soloRequiredCount: 2,
      openOffset: { x: 0, y: -4.5, z: 0 },
      stayOpenOnceSolved: true,
      frameTitle: 'Twin-Lock Harbor Gate',
      lockConditions: [
        { id: 'lk_a', label: 'Key Cube A', symbol: 'circle', sourceType: 'plate', sourceId: 'plate_lock_a' },
        { id: 'lk_b', label: 'Crane Winch B', symbol: 'triangle', sourceType: 'lever', sourceId: 'lever_lock_b' },
      ],
      hint: 'Complete both harbor wings: bring the heavy Key Cube from the West Pier to Socket A, and pull the Crane Winch lever atop the East Crane Pier.',
    },
    // Signal Wharf drawbridge beyond the rune puzzle
    {
      id: 'gate_wharf_bridge',
      kind: 'bridge',
      pos: { x: 0, y: -0.25, z: -95.2 },
      size: { x: 4.8, y: 0.5, z: 6.8 },
      signalId: 'sig_wharf_bridge',
      symbol: 'diamond',
      requiredCount: 1,
      retractAxis: 'z',
      stayOpenOnceSolved: true,
      hint: 'Read the harbor signal board and activate the three beacons in order: Circle, Diamond, Triangle.',
    },
  ],
  sweepers: [
    // Gentle single-arm swinging cargo boom on the breakwater deck
    {
      id: 'sw_breakwater',
      pivot: { x: 0, y: 0.85, z: -119.8 },
      armLength: 3.8,
      armRadius: 0.28,
      angularSpeed: 1.0,
      knockback: 9.0,
      bothSides: false,
    },
  ],
  checkpoints: [
    {
      id: 'cp_01',
      index: 1,
      pos: { x: 0, y: 0, z: -18.0 },
      objectiveAfter: 'Enter the Central Harbor Hub and inspect the Twin-Lock Harbor Gate (West: Key Cube A, East: Crane Winch B).',
    },
    {
      id: 'cp_02',
      index: 2,
      pos: { x: -20.4, y: 0, z: -29.8 },
      objectiveAfter: 'Continue north along the West Cargo Pier to retrieve the heavy Key Cube.',
    },
    {
      id: 'cp_03',
      index: 3,
      pos: { x: -19.2, y: 0, z: -43.5 },
      objectiveAfter: 'Carry the glowing Key Cube back to the Hub and place it on Key Cube Socket A.',
    },
    {
      id: 'cp_04',
      index: 4,
      pos: { x: 21.6, y: 0, z: -28.8 },
      objectiveAfter: 'Ride the vertical crane hoist platform up to the East Crane Gantry.',
    },
    {
      id: 'cp_05',
      index: 5,
      pos: { x: 22.0, y: 4.6, z: -42.8 },
      objectiveAfter: 'Pull Harbor Crane Winch B, then ride back down to the Central Harbor Hub.',
    },
    {
      id: 'cp_06',
      index: 6,
      pos: { x: 0, y: 0, z: -47.8 },
      objectiveAfter: 'Cross the tilting harbor seesaw plank toward the Signal Wharf.',
    },
    {
      id: 'cp_07',
      index: 7,
      pos: { x: 0, y: 0, z: -64.8 },
      objectiveAfter: 'Hop the pontoon north to Signal Wharf (optional coin cache on the east containers).',
    },
    {
      id: 'cp_08',
      index: 8,
      pos: { x: 0, y: 0, z: -81.0 },
      objectiveAfter: 'Match the rune order board (Circle, Diamond, Triangle) to extend the wharf bridge.',
    },
    {
      id: 'cp_09',
      index: 9,
      pos: { x: 0, y: 0, z: -114.8 },
      objectiveAfter: 'Leap the swinging cargo boom and ride the conveyor onto the causeway seesaw.',
    },
    {
      id: 'cp_10',
      index: 10,
      pos: { x: 0, y: 0, z: -142.8 },
      objectiveAfter: 'Ride the lighthouse vertical crane lift up to the finish terrace (optional west cache).',
    },
    {
      id: 'cp_11',
      index: 11,
      pos: { x: 0, y: 5.0, z: -157.2 },
      objectiveAfter: 'Ring the Victory Bell beneath the lighthouse to complete 1-1 Pier Entrance!',
    },
  ],
  coinCaches: [
    { id: 'cache_harbor_1', pos: { x: 11.6, y: 1.0, z: -66.3 }, coins: 200, label: 'Quay Container Cache' },
    { id: 'cache_harbor_2', pos: { x: -11.4, y: 0, z: -144.8 }, coins: 200, label: 'Breakwater Buoy Cache' },
  ],
  tutorials: [
    {
      id: 'tut_harbor_move',
      pos: { x: 0, y: 0, z: 1.5 },
      radius: 4.5,
      title: 'Welcome to Pier Entrance',
      body: 'Use WASD to move, Space to jump, and press E near the wooden crate to pick it up and set it on plate A.',
    },
    {
      id: 'tut_harbor_hub',
      pos: { x: 0, y: 0, z: -29.0 },
      radius: 4.8,
      title: 'Twin-Lock Harbor Gate',
      body: 'Unlock both sides in either order: fetch the Key Cube from the West Pier (A) and pull the Crane Winch on the East Pier (B).',
    },
  ],
  scenery: [
    // Starting pier harbor dressing (strictly outside x: -2..4, z: -0.5..6)
    { id: 'sc_h_sign_start', kind: 'signpost', pos: { x: 5.2, y: 0, z: -5.6 }, rotY: -0.35, text: 'PIER ENTRANCE' },
    { id: 'sc_h_bollard_1', kind: 'bollard', pos: { x: 6.2, y: 0, z: 5.8 } },
    { id: 'sc_h_bollard_2', kind: 'bollard', pos: { x: -6.2, y: 0, z: 5.8 } },
    { id: 'sc_h_lifebuoy_1', kind: 'lifebuoy_post', pos: { x: 6.6, y: 0, z: -1.8 }, rotY: -Math.PI / 2 },
    { id: 'sc_h_lantern_1', kind: 'lantern_post', pos: { x: -6.6, y: 0, z: -6.8 } },
    { id: 'sc_h_lantern_2', kind: 'lantern_post', pos: { x: 6.6, y: 0, z: -6.8 } },
    { id: 'sc_h_barrels_1', kind: 'barrel_cluster', pos: { x: 5.6, y: 0, z: 2.2 }, rotY: 0.4 },
    { id: 'sc_h_rope_1', kind: 'rope_post', pos: { x: -6.6, y: 0, z: -2.2 }, rotY: Math.PI / 2 },

    // Entry quay
    { id: 'sc_h_bollard_3', kind: 'bollard', pos: { x: -4.2, y: 0, z: -16.2 } },
    { id: 'sc_h_bollard_4', kind: 'bollard', pos: { x: 4.2, y: 0, z: -16.2 } },

    // Central Hub directional signage & harbor gear
    { id: 'sc_h_sign_a', kind: 'signpost', pos: { x: -6.8, y: 0, z: -27.2 }, rotY: 0.3, text: 'A: KEY CUBE' },
    { id: 'sc_h_sign_b', kind: 'signpost', pos: { x: 6.8, y: 0, z: -27.2 }, rotY: -0.3, text: 'B: CRANE WINCH' },
    { id: 'sc_h_winch_hub', kind: 'harbor_winch', pos: { x: 5.8, y: 0, z: -35.8 }, rotY: -0.5 },
    { id: 'sc_h_lantern_hub_l', kind: 'lantern_post', pos: { x: -7.8, y: 0, z: -35.8 } },
    { id: 'sc_h_lantern_hub_r', kind: 'lantern_post', pos: { x: 7.8, y: 0, z: -35.8 } },
    { id: 'sc_h_bumper_w', kind: 'hazard_bumper', pos: { x: -8.6, y: 0, z: -27.5 }, rotY: Math.PI / 2 },
    { id: 'sc_h_bumper_e', kind: 'hazard_bumper', pos: { x: 8.6, y: 0, z: -27.5 }, rotY: Math.PI / 2 },

    // West Cargo Pier (Branch A) — container tucked along outer west rail so the south camera line stays clear
    { id: 'sc_h_cont_w1', kind: 'container', pos: { x: -23.85, y: 0, z: -30.5 }, rotY: Math.PI / 2, color: 'teal' },
    { id: 'sc_h_lifebuoy_w', kind: 'lifebuoy_post', pos: { x: -17.4, y: 0, z: -34.2 }, rotY: 0 },
    { id: 'sc_h_cont_w2', kind: 'container', pos: { x: -21.4, y: 0, z: -49.5 }, rotY: 0, color: 'red' },
    { id: 'sc_h_winch_w', kind: 'harbor_winch', pos: { x: -16.8, y: 0, z: -44.8 }, rotY: Math.PI / 2 },
    { id: 'sc_h_barrels_w', kind: 'barrel_cluster', pos: { x: -24.6, y: 0, z: -43.5 } },

    // East Crane Pier (Branch B) — container tucked along outer east rail so the south camera line stays clear
    { id: 'sc_h_cont_e1', kind: 'container', pos: { x: 25.4, y: 0, z: -30.5 }, rotY: Math.PI / 2, color: 'ochre' },
    { id: 'sc_h_barrels_e', kind: 'barrel_cluster', pos: { x: 18.6, y: 0, z: -34.2 }, rotY: -0.6 },
    { id: 'sc_h_winch_e', kind: 'harbor_winch', pos: { x: 25.0, y: 4.6, z: -46.8 }, rotY: Math.PI / 2 },
    { id: 'sc_h_lantern_e', kind: 'lantern_post', pos: { x: 18.4, y: 4.6, z: -47.8 } },

    // Post-gate route props
    { id: 'sc_h_bollard_6', kind: 'bollard', pos: { x: -3.6, y: 0, z: -50.8 } },
    { id: 'sc_h_bollard_6b', kind: 'bollard', pos: { x: 3.6, y: 0, z: -50.8 } },
    { id: 'sc_h_lifebuoy_7', kind: 'lifebuoy_post', pos: { x: -4.4, y: 0, z: -66.2 }, rotY: Math.PI / 2 },
    { id: 'sc_h_sign_wharf', kind: 'signpost', pos: { x: -5.2, y: 0, z: -80.4 }, rotY: 0.3, text: 'RUNE WHARF' },
    { id: 'sc_h_lantern_8l', kind: 'lantern_post', pos: { x: -5.8, y: 0, z: -90.0 } },
    { id: 'sc_h_lantern_8r', kind: 'lantern_post', pos: { x: 5.8, y: 0, z: -90.0 } },
    { id: 'sc_h_barrels_9', kind: 'barrel_cluster', pos: { x: -4.6, y: 0, z: -122.4 } },
    { id: 'sc_h_winch_9', kind: 'harbor_winch', pos: { x: 4.4, y: 0, z: -122.8 }, rotY: -0.4 },
    { id: 'sc_h_sign_lh', kind: 'signpost', pos: { x: 4.2, y: 0, z: -147.2 }, rotY: -0.35, text: 'LIGHTHOUSE' },
    { id: 'sc_h_lantern_11l', kind: 'lantern_post', pos: { x: -5.8, y: 5.0, z: -156.4 } },
    { id: 'sc_h_lantern_11r', kind: 'lantern_post', pos: { x: 5.8, y: 5.0, z: -156.4 } },
    { id: 'sc_h_planter_11l', kind: 'planter', pos: { x: -5.6, y: 5.0, z: -165.4 } },
    { id: 'sc_h_planter_11r', kind: 'planter', pos: { x: 5.6, y: 5.0, z: -165.4 } },

    // Floating ocean channel buoys at waterline y = -3.6
    { id: 'sc_h_buoy_1', kind: 'buoy', pos: { x: -9.5, y: -3.6, z: -18.5 } },
    { id: 'sc_h_buoy_2', kind: 'buoy', pos: { x: 9.8, y: -3.6, z: -18.5 } },
    { id: 'sc_h_buoy_3', kind: 'buoy', pos: { x: 8.6, y: -3.6, z: -56.5 } },
    { id: 'sc_h_buoy_4', kind: 'buoy', pos: { x: -10.4, y: -3.6, z: -104.0 } },
    { id: 'sc_h_buoy_5', kind: 'buoy', pos: { x: 10.6, y: -3.6, z: -135.5 } },
  ],
  landmarks: [
    // Iconic striped harbor lighthouse rising directly behind the finish terrace
    { id: 'lm_h_lighthouse', kind: 'lighthouse', pos: { x: 0, y: -3.3, z: -179.0 }, scale: 1.55 },

    // Bobbing tugboats flanking the entrance and channel (visible right on the title screen!)
    { id: 'lm_h_tug_1', kind: 'tugboat', pos: { x: -14.5, y: -3.6, z: -10.5 }, rotY: 0.48, colorVariant: 'red' },
    { id: 'lm_h_tug_2', kind: 'tugboat', pos: { x: 15.5, y: -3.6, z: -14.0 }, rotY: -0.62, colorVariant: 'teal' },
    { id: 'lm_h_tug_3', kind: 'tugboat', pos: { x: -13.5, y: -3.6, z: -58.0 }, rotY: 0.32, colorVariant: 'red' },
    { id: 'lm_h_tug_4', kind: 'tugboat', pos: { x: 14.2, y: -3.6, z: -106.0 }, rotY: -2.6, colorVariant: 'teal' },

    // Functional vertical-hoist tower cranes aligned directly over the two live lift platforms
    { id: 'lm_h_crane_east', kind: 'crane_hoist', pos: { x: 28.6, y: 0, z: -38.4 }, rotY: 0, jibLength: 8.0, staticHook: true },
    { id: 'lm_h_crane_lh', kind: 'crane_hoist', pos: { x: 6.6, y: 0, z: -152.3 }, rotY: 0, jibLength: 8.0, staticHook: true },

    // Ambient vista cranes with strictly vertical bobbing hoist hooks
    { id: 'lm_h_crane_v1', kind: 'crane_hoist', pos: { x: -24.0, y: -1.4, z: -21.5 }, rotY: Math.PI - 0.25, jibLength: 8.5 },
    { id: 'lm_h_crane_v2', kind: 'crane_hoist', pos: { x: 19.5, y: -1.4, z: -55.0 }, rotY: 0.25, jibLength: 10.5 },

    // Stacked container docks in the surrounding harbor basin (never blocking player paths)
    { id: 'lm_h_cstack_1', kind: 'container_stack', pos: { x: -31.0, y: -2.8, z: -36.0 }, rotY: 0.2, colorVariant: 'navy' },
    { id: 'lm_h_cstack_2', kind: 'container_stack', pos: { x: 24.0, y: -2.8, z: -84.0 }, rotY: -0.35, colorVariant: 'teal' },
    { id: 'lm_h_cstack_3', kind: 'container_stack', pos: { x: -22.5, y: -2.8, z: -92.0 }, rotY: 0.5, colorVariant: 'red' },

    // Distant coastal headland windmill (vertical-rotating sails around Z axis)
    { id: 'lm_h_windmill', kind: 'windmill', pos: { x: -26.0, y: -1.5, z: -132.0 }, rotY: 0.55, scale: 1.25 },
  ],
  conduits: [
    // Intro plate -> drawbridge
    {
      signalId: 'sig_intro',
      symbol: 'circle',
      points: [
        { x: -4.2, y: 0.04, z: -5.8 },
        { x: -4.2, y: 0.04, z: -8.1 },
        { x: 0, y: 0.04, z: -8.1 },
      ],
    },
    // Hub Lock A socket -> Twin-Lock Harbor Gate
    {
      signalId: 'harbor_main_gate',
      symbol: 'circle',
      points: [
        { x: -4.8, y: 0.04, z: -35.2 },
        { x: -4.8, y: 0.04, z: -38.1 },
        { x: -1.8, y: 0.04, z: -38.1 },
      ],
    },
    // Hub east entry marker -> Twin-Lock Harbor Gate (Lock B)
    {
      signalId: 'harbor_main_gate',
      symbol: 'triangle',
      points: [
        { x: 8.4, y: 0.04, z: -30.5 },
        { x: 8.4, y: 0.04, z: -38.1 },
        { x: 1.8, y: 0.04, z: -38.1 },
      ],
    },
    // Signal Wharf rune puzzle -> drawbridge
    {
      signalId: 'sig_wharf_bridge',
      symbol: 'diamond',
      points: [
        { x: 0, y: 0.04, z: -85.8 },
        { x: 0, y: 0.04, z: -91.5 },
      ],
    },
  ],
  hints: [
    'Pick up the wooden dock crate with E and drop it on Amber Circle plate (A) to hold the drawbridge down.',
    'From the Central Harbor Hub, take both wings in either order: West Pier for Key Cube A, East Pier for Crane Winch B.',
    'On the West Cargo Pier, grab the glowing brass-ringed Key Cube and carry it back to Socket A in the Hub.',
    'On the East Crane Pier, cross the seesaw plank and ride the vertical crane hoist straight up to the gantry.',
    'Pull Harbor Crane Winch B once (it stays latched permanently), then return down the hoist to the Hub.',
    'Walk smoothly across the tilting seesaw plank north of the gate—pause near the center to steady the tilt.',
    'Check the east stepping piers at Checkpoint 7 for a hidden +200 coin cache before hopping the pontoon.',
    'Signal Wharf rune order: Amber Circle (left), Rose Diamond (center), then Teal Triangle (right).',
    'Jump cleanly over the rotating cargo boom, then ride the sorting conveyor onto the causeway seesaw.',
    'Grab the optional +200 coin cache west of Checkpoint 10, then board the vertical crane lift up to the lighthouse.',
    'Step into the glowing Victory Bell arch to finish 1-1 Pier Entrance!',
  ],
};
