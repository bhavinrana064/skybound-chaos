import type { LevelDef } from '../types.ts';
import { LEVEL_W1_L1_HARBOR } from './harborPierEntrance.ts';
import { HARBOR_W1_L2 } from './w1l2CargoBalance.ts';
import { HARBOR_W1_L3 } from './w1l3CraneYard.ts';
import { HARBOR_W1_L4 } from './w1l4TidegateCrossing.ts';
import { HARBOR_W1_L5 } from './w1l5TwinLockHarbor.ts';
import { HARBOR_W1_L6 } from './w1l6ContainerShuffle.ts';
import { HARBOR_W1_L7 } from './w1l7TugboatTowline.ts';
import { HARBOR_W1_L8 } from './w1l8StormDrainRoute.ts';
import { HARBOR_W1_L9 } from './w1l9LighthouseLift.ts';
import { HARBOR_W1_L10 } from './w1l10HarborMasterFinale.ts';

/**
 * Active playable level map and preserved legacy Sky Foundry prototype levels.
 *
 * World 1 (Harbor & Cargo Docks) levels `w1-l1` through `w1-l10` are exported
 * as playable in `PLAYABLE_LEVELS`. Legacy Sky Foundry prototypes remain intact.
 */
export const LEVEL_W1_L1: LevelDef = LEVEL_W1_L1_HARBOR;

export const LEGACY_LEVEL_W1_L1: LevelDef = {
  id: 'w1-l1',
  worldId: 'w1',
  code: '1-1',
  name: 'Brasswind Dock',
  initialObjective: 'Place the wooden crate on Amber Circle plate (A) to extend the first bridge.',
  killY: -14,
  spawn: { x: 0, y: 0.1, z: 2.5 },
  spawnYaw: 0,
  finish: {
    pos: { x: 0, y: 2.0, z: -237.5 },
    radius: 2.6,
  },
  platforms: [
    // Dock 0: Starting foundry dock (z: -9 to +7, top y = 0)
    {
      id: 'p_start',
      pos: { x: 0, y: -0.75, z: -1 },
      size: { x: 14, y: 1.5, z: 16 },
      style: 'island',
      hasUnderside: true,
      hasRailings: { south: true, east: true, west: true },
    },
    // Scenic side workshop alcove (no spare clutter crate)
    {
      id: 'p_start_east',
      pos: { x: 9.2, y: -0.75, z: -2 },
      size: { x: 4.5, y: 1.5, z: 6.5 },
      style: 'timber',
      hasRailings: { east: true },
    },
    // Dock 1: Timber Log Bridge Yard (z: -31 to -16, top y = 0)
    {
      id: 'p_d1',
      pos: { x: 0, y: -0.75, z: -23.5 },
      size: { x: 16, y: 1.5, z: 15 },
      style: 'island',
      hasUnderside: true,
      hasRailings: { east: true, west: true },
    },
    // Dock 2: Twin-Trigger Foundry Court (z: -52 to -36.6, top y = 0)
    {
      id: 'p_d2',
      pos: { x: 0, y: -0.75, z: -44.3 },
      size: { x: 16, y: 1.5, z: 15.4 },
      style: 'island',
      hasUnderside: true,
      hasRailings: { east: true },
    },
    // Archway frame pillars flanking Gate B
    {
      id: 'p_gate_b_left',
      pos: { x: -4.2, y: 2.1, z: -51.5 },
      size: { x: 3.4, y: 4.2, z: 1.4 },
      style: 'stone',
    },
    {
      id: 'p_gate_b_right',
      pos: { x: 4.2, y: 2.1, z: -51.5 },
      size: { x: 3.4, y: 4.2, z: 1.4 },
      style: 'stone',
    },
    {
      id: 'p_gate_b_lintel',
      pos: { x: 0, y: 4.3, z: -51.5 },
      size: { x: 11.8, y: 1.0, z: 1.6 },
      style: 'stone',
    },
    // Optional West side ledge with hidden coin cache
    {
      id: 'p_opt_step',
      pos: { x: -11.4, y: 0.1, z: -44.5 },
      size: { x: 4.0, y: 1.0, z: 4.0 },
      style: 'step',
    },
    {
      id: 'p_opt_vault',
      pos: { x: -17.6, y: 0.7, z: -44.5 },
      size: { x: 5.5, y: 1.2, z: 6.5 },
      style: 'island',
      hasUnderside: true,
      hasRailings: { west: true, north: true, south: true },
    },
    // Dock 3: Rune Order Court (z: -72 to -58, top y = 0)
    {
      id: 'p_d3',
      pos: { x: 0, y: -0.75, z: -65 },
      size: { x: 15, y: 1.5, z: 14 },
      style: 'island',
      hasUnderside: true,
      hasRailings: { east: true, west: true },
    },
    // Dock 4: Seesaw Launch Deck (z: -89 to -78, top y = 0)
    {
      id: 'p_d4',
      pos: { x: 0, y: -0.75, z: -83.5 },
      size: { x: 12, y: 1.5, z: 11 },
      style: 'island',
      hasUnderside: true,
    },
    // Seesaw landing pier (z: -105.3 to -98.3, top y = 0.25)
    {
      id: 'p_d4_mid',
      pos: { x: 0, y: -0.5, z: -101.8 },
      size: { x: 10, y: 1.5, z: 7.0 },
      style: 'timber',
      hasUnderside: true,
    },
    // Dock 5: Safe-Tile Clue Dock (z: -124 to -111, top y = 2.0)
    {
      id: 'p_d5',
      pos: { x: 0, y: 1.25, z: -117.5 },
      size: { x: 14, y: 1.5, z: 13 },
      style: 'island',
      hasUnderside: true,
      hasRailings: { east: true, west: true },
    },
    // Dock 6: Mirror Relay Court (z: -150.2 to -134.2, top y = 2.0)
    {
      id: 'p_d6',
      pos: { x: 0, y: 1.25, z: -142.2 },
      size: { x: 16, y: 1.5, z: 16 },
      style: 'island',
      hasUnderside: true,
      hasRailings: { east: true, west: true },
    },
    // Dock 7: Pendulum Entry (z: -166.2 to -156.2, top y = 2.0)
    {
      id: 'p_d7',
      pos: { x: 0, y: 1.25, z: -161.2 },
      size: { x: 14, y: 1.5, z: 10 },
      style: 'island',
      hasUnderside: true,
      hasRailings: { west: true },
    },
    // Optional East Outlook off Dock 7
    {
      id: 'p_l1_opt_e_step',
      pos: { x: 10.2, y: 2.1, z: -161.2 },
      size: { x: 3.8, y: 1.0, z: 3.8 },
      style: 'step',
    },
    {
      id: 'p_l1_opt_e',
      pos: { x: 16.0, y: 2.6, z: -161.2 },
      size: { x: 5.2, y: 1.2, z: 5.6 },
      style: 'island',
      hasUnderside: true,
      hasRailings: { east: true, north: true, south: true },
    },
    // Pendulum Bridge (z: -184.2 to -166.2, width 9.8 >= 9.0 frame, top y = 2.0)
    {
      id: 'p_d7_br',
      pos: { x: 0, y: 1.25, z: -175.2 },
      size: { x: 9.8, y: 1.5, z: 18 },
      style: 'timber',
      hasUnderside: true,
    },
    // Dock 8: Rotating Gear Approach (z: -193.2 to -184.2, top y = 2.0)
    {
      id: 'p_d8',
      pos: { x: 0, y: 1.25, z: -188.7 },
      size: { x: 12, y: 1.5, z: 9 },
      style: 'island',
      hasUnderside: true,
    },
    // Dock 9: Frost Crossing Approach (z: -217.2 to -208.2, top y = 2.0)
    {
      id: 'p_d9',
      pos: { x: 0, y: 1.25, z: -212.7 },
      size: { x: 12, y: 1.5, z: 9 },
      style: 'island',
      hasUnderside: true,
    },
    // Slippery Ice Bridge (z: -228.2 to -217.2, top y = 2.0)
    {
      id: 'p_d9_ice',
      pos: { x: 0, y: 1.65, z: -222.7 },
      size: { x: 6.0, y: 0.7, z: 11 },
      style: 'ice',
      friction: 0.14,
    },
    // Dock 10: Victory Bell Island (z: -241.2 to -228.2, top y = 2.0)
    {
      id: 'p_finish',
      pos: { x: 0, y: 1.25, z: -234.7 },
      size: { x: 13, y: 1.5, z: 13 },
      style: 'island',
      hasUnderside: true,
      hasRailings: { north: true, east: true, west: true },
    },
  ],
  movingPlatforms: [
    {
      id: 'mp_lift1',
      size: { x: 4.8, y: 0.6, z: 4.2 },
      waypoints: [
        { x: 0, y: -0.05, z: -108.1 },
        { x: 0, y: 1.7, z: -108.1 },
      ],
      speed: 2.0,
      pauseSeconds: 1.6,
      symbol: 'square',
    },
  ],
  conveyors: [],
  windFans: [],
  seesaws: [
    {
      id: 'ss_1',
      pivot: { x: 0, y: 0.15, z: -93.6 },
      length: 8.6,
      width: 3.6,
      thickness: 0.4,
      axis: 'z',
      maxAngleRad: 0.24,
    },
  ],
  // 2 essential puzzle crates (down from 6)
  crates: [
    { id: 'c_z1_1', spawn: { x: -4.2, y: 0.6, z: -1.5 }, kind: 'wood', label: 'A' },
    { id: 'c_z2_1', spawn: { x: -5.2, y: 0.6, z: -42.5 }, kind: 'wood', label: 'B' },
  ],
  crateResetPads: [
    { id: 'rp_z1', pos: { x: -4.8, y: 0.0, z: 2.8 }, crateIds: ['c_z1_1'], label: 'Dock Crate' },
    { id: 'rp_z2', pos: { x: 0, y: 0.0, z: -42.2 }, crateIds: ['c_z2_1'], label: 'Court Crate' },
  ],
  logs: [
    { id: 'l1_log1', spawn: { x: -4.8, y: 0.36, z: -24.5 }, length: 5.4, radius: 0.34, notchMark: 1, initialYawQuarter: 0, label: 'Log I' },
    { id: 'l1_log2', spawn: { x: 4.4, y: 0.36, z: -25.0 }, length: 5.4, radius: 0.34, notchMark: 2, initialYawQuarter: 1, label: 'Log II' },
    { id: 'l1_log3', spawn: { x: 0.0, y: 0.36, z: -26.8 }, length: 5.4, radius: 0.34, notchMark: 3, initialYawQuarter: 0, label: 'Log III' },
  ],
  logSlots: [
    { id: 'l1_slot1', pos: { x: -1.38, y: 0, z: -33.8 }, length: 5.8, width: 1.38, axis: 'z', requiredNotch: 1, bridgeGroupId: 'l1_logbr', label: 'Slot I' },
    { id: 'l1_slot2', pos: { x: 0, y: 0, z: -33.8 }, length: 5.8, width: 1.38, axis: 'z', requiredNotch: 2, bridgeGroupId: 'l1_logbr', label: 'Slot II' },
    { id: 'l1_slot3', pos: { x: 1.38, y: 0, z: -33.8 }, length: 5.8, width: 1.38, axis: 'z', requiredNotch: 3, bridgeGroupId: 'l1_logbr', label: 'Slot III' },
  ],
  logResetPads: [
    { id: 'lrp_1', pos: { x: -5.4, y: 0, z: -19.2 }, logIds: ['l1_log1', 'l1_log2', 'l1_log3'], label: 'Bridge Logs' },
  ],
  sequencePuzzles: [
    {
      id: 'l1_seq1',
      mode: 'order',
      pedestals: [
        { id: 'l1_p_tri', pos: { x: -4.2, y: 0, z: -66.0 }, symbol: 'triangle', label: 'Triangle Rune' },
        { id: 'l1_p_cir', pos: { x: 0, y: 0, z: -66.0 }, symbol: 'circle', label: 'Circle Rune' },
        { id: 'l1_p_dia', pos: { x: 4.2, y: 0, z: -66.0 }, symbol: 'diamond', label: 'Diamond Rune' },
      ],
      sequence: ['circle', 'diamond', 'triangle'],
      muralPos: { x: -4.8, y: 0, z: -70.6 },
      muralYaw: 0.22,
      signalId: 'sig_seq1',
      symbol: 'diamond',
      label: 'Rune Order',
    },
  ],
  mirrorPuzzles: [
    {
      id: 'l1_mir1',
      emitterPos: { x: -5, y: 3.15, z: -142.5 },
      emitterDirIndex: 2,
      mirrors: [
        { id: 'l1_m1', pos: { x: 0, y: 2.0, z: -142.5 }, initialDirIndex: 4, label: 'West Mirror' },
        { id: 'l1_m2', pos: { x: 5, y: 2.0, z: -142.5 }, initialDirIndex: 6, label: 'East Mirror' },
      ],
      receiverPos: { x: 5, y: 3.15, z: -148.5 },
      maxRange: 30,
      signalId: 'sig_mir1',
      symbol: 'square',
      label: 'Solar Relay',
    },
  ],
  safePaths: [
    {
      id: 'l1_sp1',
      origin: { x: 0, y: 2.0, z: -125.9 },
      rows: 3,
      cols: 3,
      tileSize: 2.8,
      gap: 0.4,
      dirZ: -1,
      safePattern: ['triangle', 'square', 'circle'],
      rowSymbols: [
        ['circle', 'triangle', 'square'],
        ['square', 'diamond', 'triangle'],
        ['diamond', 'square', 'circle'],
      ],
      muralPos: { x: -4.8, y: 2.0, z: -122.2 },
      muralYaw: 0,
      label: 'Safe Tiles',
    },
  ],
  pendulums: [
    { id: 'l1_pend1', pivot: { x: 0, y: 7.0, z: -171.2 }, length: 4.0, bobRadius: 0.85, axis: 'x', maxAngleRad: 0.78, speed: 1.75, phase: 0, knockback: 11 },
    { id: 'l1_pend2', pivot: { x: 0, y: 7.0, z: -179.2 }, length: 4.0, bobRadius: 0.85, axis: 'x', maxAngleRad: 0.78, speed: 1.75, phase: Math.PI, knockback: 11 },
  ],
  rotatingPlatforms: [
    { id: 'l1_rot1', pos: { x: 0, y: 1.7, z: -197.1 }, radius: 3.2, thickness: 0.6, angularSpeed: 0.65, style: 'gear' },
    { id: 'l1_rot2', pos: { x: 0, y: 1.7, z: -204.3 }, radius: 3.2, thickness: 0.6, angularSpeed: -0.72, style: 'gear' },
  ],
  plates: [
    { id: 'pl_a1', pos: { x: -3.2, y: 0.0, z: -6.5 }, radius: 1.35, signalId: 'sig_a', symbol: 'circle', label: 'Plate A' },
    { id: 'pl_b1', pos: { x: -4.5, y: 0.0, z: -47.5 }, radius: 1.35, signalId: 'sig_b', symbol: 'triangle', label: 'Plate B' },
  ],
  levers: [
    { id: 'lv_b1', pos: { x: 4.5, y: 0.0, z: -47.5 }, signalId: 'sig_b', symbol: 'triangle', latchSeconds: 12, label: 'Bridge B Lever' },
  ],
  gates: [
    {
      id: 'g_bridge_a',
      kind: 'bridge',
      pos: { x: 0, y: -0.25, z: -12.5 },
      size: { x: 4.6, y: 0.5, z: 7.0 },
      signalId: 'sig_a',
      symbol: 'circle',
      requiredCount: 1,
      retractAxis: 'z',
      hint: 'Carry the crate with E and set it on Amber Circle plate A.',
    },
    {
      id: 'g_door_b',
      kind: 'door',
      pos: { x: 0, y: 1.9, z: -51.5 },
      size: { x: 5.0, y: 3.8, z: 0.8 },
      signalId: 'sig_b',
      symbol: 'triangle',
      requiredCount: 2,
      soloRequiredCount: 2,
      openOffset: { x: 0, y: 4.2, z: 0 },
      stayOpenOnceSolved: true,
      hint: 'Weight Teal Triangle plate B with the crate, then pull the opposite lever.',
    },
    {
      id: 'g_bridge_b',
      kind: 'bridge',
      pos: { x: 0, y: -0.25, z: -55.0 },
      size: { x: 4.8, y: 0.5, z: 6.2 },
      signalId: 'sig_b',
      symbol: 'triangle',
      requiredCount: 2,
      soloRequiredCount: 2,
      retractAxis: 'z',
      stayOpenOnceSolved: true,
      hint: 'Activate both Teal Triangle triggers to latch the archway bridge open.',
    },
    {
      id: 'g_bridge_seq',
      kind: 'bridge',
      pos: { x: 0, y: -0.25, z: -75.0 },
      size: { x: 4.8, y: 0.5, z: 6.2 },
      signalId: 'sig_seq1',
      symbol: 'diamond',
      requiredCount: 1,
      retractAxis: 'z',
      stayOpenOnceSolved: true,
      hint: 'Activate the three rune pedestals in the order carved on the mural.',
    },
    {
      id: 'g_bridge_mir',
      kind: 'bridge',
      pos: { x: 0, y: 1.75, z: -153.2 },
      size: { x: 4.8, y: 0.5, z: 6.2 },
      signalId: 'sig_mir1',
      symbol: 'square',
      requiredCount: 1,
      retractAxis: 'z',
      stayOpenOnceSolved: true,
      hint: 'Rotate the relay mirrors with E so the beam reaches the glowing crystal receiver.',
    },
  ],
  sweepers: [],
  checkpoints: [
    { id: 'cp_1', index: 1, pos: { x: 0, y: 0.0, z: -18.8 }, spawnOffset: { x: 0, y: 0.1, z: 0.8 }, objectiveAfter: 'Carry and fit the three notched logs (I, II, III) into the bridge cradle slots.' },
    { id: 'cp_2', index: 2, pos: { x: 0, y: 0.0, z: -39.5 }, spawnOffset: { x: 0, y: 0.1, z: 0.8 }, objectiveAfter: 'Weight Teal Triangle plate B and pull the lever to open the archway.' },
    { id: 'cp_3', index: 3, pos: { x: 0, y: 0.0, z: -60.8 }, spawnOffset: { x: 0, y: 0.1, z: 0.8 }, objectiveAfter: 'Read the RUNE ORDER tablet (1 → 3) and press the matching rune pedestals in order.' },
    { id: 'cp_4', index: 4, pos: { x: 0, y: 0.0, z: -80.8 }, spawnOffset: { x: 0, y: 0.1, z: 0.8 }, objectiveAfter: 'Cross the seesaw and ride the rising lift to the upper docks.' },
    { id: 'cp_5', index: 5, pos: { x: 0, y: 2.0, z: -113.8 }, spawnOffset: { x: 0, y: 0.1, z: 0.8 }, objectiveAfter: 'Follow the safe symbol pattern across the floating tiles.' },
    { id: 'cp_6', index: 6, pos: { x: 0, y: 2.0, z: -137.0 }, spawnOffset: { x: 0, y: 0.1, z: 0.8 }, objectiveAfter: 'Aim the two relay mirrors to power the receiver crystal.' },
    { id: 'cp_7', index: 7, pos: { x: 0, y: 2.0, z: -159.0 }, spawnOffset: { x: 0, y: 0.1, z: 0.8 }, objectiveAfter: 'Weave past the swinging foundry pendulums across the timber span.' },
    { id: 'cp_8', index: 8, pos: { x: 0, y: 2.0, z: -187.0 }, spawnOffset: { x: 0, y: 0.1, z: 0.8 }, objectiveAfter: 'Hop across the twin rotating gear platforms.' },
    { id: 'cp_9', index: 9, pos: { x: 0, y: 2.0, z: -211.0 }, spawnOffset: { x: 0, y: 0.1, z: 0.8 }, objectiveAfter: 'Steer steadily across the frosty ice bridge to the summit.' },
    { id: 'cp_10', index: 10, pos: { x: 0, y: 2.0, z: -231.0 }, spawnOffset: { x: 0, y: 0.1, z: 0.8 }, objectiveAfter: 'Ring the Victory Bell to complete Brasswind Dock!' },
  ],
  coinCaches: [
    { id: 'cc_l1_west', pos: { x: -17.6, y: 1.35, z: -44.5 }, coins: 200, label: 'West Outlook Cache' },
    { id: 'cc_l1_east', pos: { x: 16.0, y: 3.25, z: -161.2 }, coins: 200, label: 'Pendulum Perch Cache' },
  ],
  tutorials: [
    {
      id: 'tut_move',
      pos: { x: 0, y: 0, z: 2.5 },
      radius: 4.5,
      title: 'Move & Look',
      body: 'Use WASD or arrows to move, drag or click the view to turn the camera, Shift to run, and Space to jump.',
    },
    {
      id: 'tut_crate',
      pos: { x: -3.6, y: 0, z: -3.5 },
      radius: 4.2,
      title: 'Grab & Weight',
      body: 'Press E beside the wooden crate to lift it, then press E again to drop it onto Amber Circle plate A.',
    },
    {
      id: 'tut_log',
      pos: { x: 0, y: 0, z: -21.5 },
      radius: 4.8,
      title: 'Wooden-Log Bridge',
      body: 'Press E to carry a carved log and F to rotate it 90°. Match its painted bands to cradle slots I, II, and III.',
    },
    {
      id: 'tut_coop',
      pos: { x: 0, y: 0, z: -43.5 },
      radius: 4.5,
      title: 'Twin-Trigger Gate',
      body: 'Solo players can leave the crate on plate B, then pull the lever. With friends, split left and right!',
    },
    {
      id: 'tut_rune',
      pos: { x: 0, y: 0, z: -61.5 },
      radius: 4.8,
      title: 'Rune Order',
      body: 'Read the RUNE ORDER tablet from 1 to 3 (A → C → B), then press E at each matching rune pedestal in order.',
    },
  ],
  scenery: [
    // Dock 0 & East Alcove (varied workshop scenery replacing extra crates)
    { id: 'sc_l1_1', kind: 'anvil_bench', pos: { x: 9.4, y: 0, z: -2.0 }, rotY: -Math.PI / 2 },
    { id: 'sc_l1_2', kind: 'barrel_cluster', pos: { x: 8.8, y: 0, z: 0.4 }, rotY: 0.5 },
    { id: 'sc_l1_3', kind: 'planter', pos: { x: 8.8, y: 0, z: -4.2 }, rotY: 0 },
    { id: 'sc_l1_4', kind: 'lantern_post', pos: { x: 5.8, y: 0, z: 5.2 } },
    { id: 'sc_l1_5', kind: 'lantern_post', pos: { x: -5.8, y: 0, z: 5.2 } },
    { id: 'sc_l1_6', kind: 'rope_post', pos: { x: 5.8, y: 0, z: -7.5 }, rotY: 0.4 },
    { id: 'sc_l1_7', kind: 'signpost', pos: { x: 4.4, y: 0, z: -6.2 }, rotY: -0.3, text: 'DOCK A ->' },
    { id: 'sc_l1_8', kind: 'gear_machinery', pos: { x: 5.6, y: 0, z: 1.5 }, rotY: -0.6 },
    { id: 'sc_l1_9', kind: 'planter', pos: { x: -5.6, y: 0, z: -7.2 } },
    // Dock 1 (Log Bridge Yard)
    { id: 'sc_l1_10', kind: 'timber_beam_rack', pos: { x: -6.6, y: 0, z: -28.0 }, rotY: Math.PI / 2 },
    { id: 'sc_l1_11', kind: 'signpost', pos: { x: 5.2, y: 0, z: -29.0 }, rotY: -0.25, text: 'LOG BRIDGE' },
    { id: 'sc_l1_12', kind: 'barrel_cluster', pos: { x: 6.4, y: 0, z: -18.5 }, rotY: 1.1 },
    { id: 'sc_l1_13', kind: 'lantern_post', pos: { x: 6.6, y: 0, z: -29.5 } },
    // Dock 2 (Twin-Trigger Court)
    { id: 'sc_l1_14', kind: 'gear_machinery', pos: { x: 6.4, y: 0, z: -39.5 }, rotY: -0.4 },
    { id: 'sc_l1_15', kind: 'planter', pos: { x: -6.4, y: 0, z: -38.8 } },
    { id: 'sc_l1_16', kind: 'rope_post', pos: { x: -6.8, y: 0, z: -48.5 } },
    // Dock 3 (Rune Order Court)
    { id: 'sc_l1_17', kind: 'lantern_post', pos: { x: -6.0, y: 0, z: -59.8 } },
    { id: 'sc_l1_18', kind: 'lantern_post', pos: { x: 6.0, y: 0, z: -59.8 } },
    { id: 'sc_l1_19', kind: 'barrel_cluster', pos: { x: 5.8, y: 0, z: -70.0 }, rotY: 0.7 },
    // Dock 4 (Seesaw)
    { id: 'sc_l1_20', kind: 'support_truss', pos: { x: -4.8, y: 0, z: -87.2 }, rotY: 0 },
    { id: 'sc_l1_21', kind: 'support_truss', pos: { x: 4.8, y: 0, z: -87.2 }, rotY: 0 },
    // Dock 5 (Safe Tiles)
    { id: 'sc_l1_22', kind: 'planter', pos: { x: 5.5, y: 2.0, z: -113.5 } },
    { id: 'sc_l1_23', kind: 'signpost', pos: { x: 5.0, y: 2.0, z: -121.8 }, rotY: -0.3, text: 'SAFE PATH' },
    // Dock 6 (Mirrors)
    { id: 'sc_l1_24', kind: 'lantern_post', pos: { x: -6.6, y: 2.0, z: -148.0 } },
    { id: 'sc_l1_25', kind: 'gear_machinery', pos: { x: -6.6, y: 2.0, z: -136.5 }, rotY: 0.8 },
    // Dock 7 & 8 & 9 & Finish
    { id: 'sc_l1_26', kind: 'barrel_cluster', pos: { x: -5.4, y: 2.0, z: -164.0 } },
    { id: 'sc_l1_27', kind: 'rope_post', pos: { x: 4.8, y: 2.0, z: -191.5 } },
    { id: 'sc_l1_28', kind: 'signpost', pos: { x: -4.6, y: 2.0, z: -215.2 }, rotY: 0.35, text: 'ICY SPAN' },
    { id: 'sc_l1_29', kind: 'banner_arch', pos: { x: 0, y: 2.0, z: -233.2 } },
    { id: 'sc_l1_30', kind: 'planter', pos: { x: -4.8, y: 2.0, z: -239.0 } },
    { id: 'sc_l1_31', kind: 'planter', pos: { x: 4.8, y: 2.0, z: -239.0 } },
    { id: 'sc_l1_32', kind: 'hanging_rope', pos: { x: 4.6, y: 2.0, z: -229.6 } },
  ],
  landmarks: [
    { id: 'lm_crane1', kind: 'crane', pos: { x: 22, y: -2.5, z: -22 }, scale: 1.15, rotY: -0.95 },
    { id: 'lm_wind1', kind: 'windmill', pos: { x: -20, y: -2, z: -64 }, scale: 1.35, rotY: 0.5 },
    { id: 'lm_gear1', kind: 'gear_tower', pos: { x: 18, y: -1, z: -96 }, scale: 1.2, rotY: -0.3 },
    { id: 'lm_chim1', kind: 'chimney', pos: { x: -16, y: 0, z: -138 }, scale: 1.1, rotY: 0 },
    { id: 'lm_crane2', kind: 'crane', pos: { x: 20, y: 1, z: -178 }, scale: 1.4, rotY: -2.1 },
    { id: 'lm_gear2', kind: 'gear_tower', pos: { x: -20, y: 1, z: -206 }, scale: 1.3, rotY: 0.6 },
    { id: 'lm_wind2', kind: 'windmill', pos: { x: 18, y: 2, z: -238 }, scale: 1.45, rotY: -0.8 },
    { id: 'lm_isle1', kind: 'floating_islet', pos: { x: -38, y: -6, z: -24 }, scale: 1.8, rotY: 0.4 },
    { id: 'lm_isle2', kind: 'floating_islet', pos: { x: 44, y: -2, z: -120 }, scale: 1.7, rotY: 1.2 },
    { id: 'lm_isle3', kind: 'floating_islet', pos: { x: -36, y: 8, z: -232 }, scale: 2.3, rotY: 2.0 },
  ],
  conduits: [
    {
      signalId: 'sig_a',
      symbol: 'circle',
      points: [{ x: -3.2, y: 0.04, z: -6.5 }, { x: 0, y: 0.04, z: -6.5 }, { x: 0, y: 0.04, z: -9.0 }],
    },
    {
      signalId: 'sig_b',
      symbol: 'triangle',
      points: [{ x: -4.5, y: 0.04, z: -47.5 }, { x: -4.5, y: 0.04, z: -50.6 }, { x: 0, y: 0.04, z: -50.6 }],
    },
    {
      signalId: 'sig_b',
      symbol: 'triangle',
      points: [{ x: 4.5, y: 0.04, z: -47.5 }, { x: 4.5, y: 0.04, z: -50.6 }, { x: 0, y: 0.04, z: -50.6 }],
    },
    {
      signalId: 'sig_seq1',
      symbol: 'diamond',
      points: [{ x: 0, y: 0.04, z: -66.0 }, { x: 0, y: 0.04, z: -71.8 }],
    },
    {
      signalId: 'sig_mir1',
      symbol: 'square',
      points: [{ x: 5, y: 2.04, z: -148.5 }, { x: 0, y: 2.04, z: -148.5 }, { x: 0, y: 2.04, z: -150.0 }],
    },
  ],
  hints: [
    'On the first dock, pick up the wooden crate with E and set it on Amber Circle plate A.',
    'Carry each notched log with E, press F to rotate the sideways Log II, and match 1, 2, or 3 bands to slots I, II, and III.',
    'In the Twin-Trigger Court, drop the crate on Teal Triangle plate B, then pull the lever across from it.',
    'Read the stone tablet left to right: Circle, then Diamond, then Triangle.',
    'Walk smoothly across the seesaw and hop onto the rising lift to reach the upper docks.',
    'Check the mural beside the safe tiles: step on Triangle (row 1), Square (row 2), then Circle (row 3).',
    'Turn the center mirror so the beam shoots straight east (+X), then turn the east mirror north (-Z) into the crystal.',
    'Time your run right after a pendulum swings past, or skirt along the wide outer lane.',
    'Jump near the center line of each rotating gear before its spin pulls you sideways.',
    'On the ice bridge, tap movement gently instead of sharp turns so you glide straight to the Victory Bell.',
  ],
};

export const LEVEL_W1_L2: LevelDef = {
  id: 'w1-l2',
  worldId: 'w1',
  code: '1-2',
  name: 'Conveyor Crossing',
  initialObjective: 'Ride the forward conveyor belt and route the crate onto Plate A.',
  killY: -14,
  spawn: { x: 0, y: 0.1, z: 2 },
  spawnYaw: 0,
  finish: {
    pos: { x: 0, y: 4.0, z: -242 },
    radius: 2.6,
  },
  platforms: [
    // Start (z: -6 to +6, top 0)
    {
      id: 'l2_start',
      pos: { x: 0, y: -0.75, z: 0 },
      size: { x: 12, y: 1.5, z: 12 },
      style: 'island',
      hasUnderside: true,
      hasRailings: { south: true, east: true, west: true },
    },
    // Mid 1 (z: -30 to -18, top 0)
    {
      id: 'l2_mid1',
      pos: { x: 0, y: -0.75, z: -24 },
      size: { x: 14, y: 1.5, z: 12 },
      style: 'island',
      hasUnderside: true,
    },
    // Mid 2 (z: -55 to -41, top 0)
    {
      id: 'l2_mid2',
      pos: { x: 0, y: -0.75, z: -48 },
      size: { x: 14, y: 1.5, z: 14 },
      style: 'island',
      hasUnderside: true,
    },
    // Optional east balcony off Mid 2 (top 4.2)
    {
      id: 'l2_opt_balcony',
      pos: { x: 11.5, y: 3.7, z: -48 },
      size: { x: 5.5, y: 1.0, z: 6.5 },
      style: 'timber',
      hasRailings: { east: true, north: true, south: true },
    },
    // High 1: Sweeper + Memory Rune Lock (z: -80 to -62, top 4.0)
    {
      id: 'l2_high',
      pos: { x: 0, y: 3.25, z: -71 },
      size: { x: 16, y: 1.5, z: 18 },
      style: 'island',
      hasUnderside: true,
    },
    // Dock 4: Ice Conveyor Approach (z: -95 to -86, top 4.0)
    {
      id: 'l2_d4',
      pos: { x: 0, y: 3.25, z: -90.5 },
      size: { x: 12, y: 1.5, z: 9 },
      style: 'island',
      hasUnderside: true,
    },
    // Slippery Ice Run flanking conveyor (z: -110 to -95, top 4.0)
    {
      id: 'l2_ice_pad',
      pos: { x: 0, y: 3.65, z: -102.5 },
      size: { x: 7.4, y: 0.7, z: 15 },
      style: 'ice',
      friction: 0.14,
    },
    // Dock 5: Safe-Tile Dock (z: -122 to -110, top 4.0)
    {
      id: 'l2_d5',
      pos: { x: 0, y: 3.25, z: -116 },
      size: { x: 14, y: 1.5, z: 12 },
      style: 'island',
      hasUnderside: true,
    },
    // Dock 6: Rotating Gear Dock (z: -141.2 to -132.2, top 4.0)
    {
      id: 'l2_d6',
      pos: { x: 0, y: 3.25, z: -136.7 },
      size: { x: 12, y: 1.5, z: 9 },
      style: 'island',
      hasUnderside: true,
    },
    // Dock 7: Mirror Relay Court (z: -172.2 to -156.2, top 4.0)
    {
      id: 'l2_d7',
      pos: { x: 0, y: 3.25, z: -164.2 },
      size: { x: 16, y: 1.5, z: 16 },
      style: 'island',
      hasUnderside: true,
      hasRailings: { east: true, west: true },
    },
    // Dock 8: Pendulum Entry (z: -188.2 to -178.2, top 4.0)
    {
      id: 'l2_d8',
      pos: { x: 0, y: 3.25, z: -183.2 },
      size: { x: 14, y: 1.5, z: 10 },
      style: 'island',
      hasUnderside: true,
      hasRailings: { east: true },
    },
    // Optional West cache ledge off Dock 8
    {
      id: 'l2_opt_w_step',
      pos: { x: -10.2, y: 4.1, z: -183.2 },
      size: { x: 3.8, y: 1.0, z: 3.8 },
      style: 'step',
    },
    {
      id: 'l2_opt_w',
      pos: { x: -15.8, y: 4.5, z: -183.2 },
      size: { x: 5.0, y: 1.2, z: 5.4 },
      style: 'island',
      hasUnderside: true,
      hasRailings: { west: true, north: true, south: true },
    },
    // Pendulum Bridge (z: -206.2 to -188.2, width 9.8, top 4.0)
    {
      id: 'l2_d8_br',
      pos: { x: 0, y: 3.25, z: -197.2 },
      size: { x: 9.8, y: 1.5, z: 18 },
      style: 'timber',
      hasUnderside: true,
    },
    // Dock 9: Heavy Crate Shuttle Court (z: -221.2 to -206.2, top 4.0)
    {
      id: 'l2_d9',
      pos: { x: 0, y: 3.25, z: -213.7 },
      size: { x: 14, y: 1.5, z: 15 },
      style: 'island',
      hasUnderside: true,
      hasRailings: { east: true, west: true },
    },
    // Dock 10: Finish (z: -247 to -235, top 4.0)
    {
      id: 'l2_finish',
      pos: { x: 0, y: 3.25, z: -241 },
      size: { x: 12, y: 1.5, z: 12 },
      style: 'island',
      hasUnderside: true,
      hasRailings: { north: true, east: true, west: true },
    },
  ],
  movingPlatforms: [
    {
      id: 'l2_mp1',
      size: { x: 4.6, y: 0.6, z: 4.6 },
      waypoints: [
        { x: 0, y: 3.7, z: -224.8 },
        { x: 0, y: 3.7, z: -231.4 },
      ],
      speed: 2.3,
      pauseSeconds: 1.2,
      requiredSignal: 'l2_sig_c',
      symbol: 'diamond',
    },
  ],
  conveyors: [
    { id: 'l2_conv_fwd', pos: { x: 0, y: -0.35, z: -12 }, size: { x: 4.8, y: 0.7, z: 12.2 }, dirX: 0, dirZ: -1, speed: 4.2 },
    { id: 'l2_conv_side', pos: { x: 0, y: -0.35, z: -38.0 }, size: { x: 9.0, y: 0.7, z: 6.0 }, dirX: 1, dirZ: 0, speed: 3.0 },
    { id: 'l2_conv_ice', pos: { x: 0, y: 3.68, z: -102.5 }, size: { x: 3.2, y: 0.7, z: 14.0 }, dirX: 0, dirZ: -1, speed: 4.6 },
  ],
  windFans: [
    { id: 'l2_fan_main', pos: { x: 0, y: 0.0, z: -58.8 }, radius: 2.7, height: 7.6, liftAccel: 42, requiredSignal: 'l2_sig_b', symbol: 'triangle' },
    { id: 'l2_fan_opt', pos: { x: 5.5, y: 0.0, z: -48.0 }, radius: 2.1, height: 6.4, liftAccel: 42 },
  ],
  seesaws: [],
  // 2 essential crates (down from 4)
  crates: [
    { id: 'l2_c2', spawn: { x: -4.2, y: 0.6, z: -23.0 }, kind: 'wood', label: 'A' },
    { id: 'l2_c4', spawn: { x: -4.6, y: 4.6, z: -212.0 }, kind: 'heavy', label: 'C' },
  ],
  crateResetPads: [
    { id: 'l2_rp1', pos: { x: -4.6, y: 0.0, z: -20.0 }, crateIds: ['l2_c2'], label: 'Belt Crate' },
    { id: 'l2_rp3', pos: { x: -4.6, y: 4.0, z: -208.8 }, crateIds: ['l2_c4'], label: 'Shuttle Crate' },
  ],
  sequencePuzzles: [
    {
      id: 'l2_mem1',
      mode: 'memory',
      pedestals: [
        { id: 'l2_mp_c', pos: { x: -4.5, y: 4.0, z: -74.5 }, symbol: 'circle', label: 'Circle Rune' },
        { id: 'l2_mp_t', pos: { x: 0, y: 4.0, z: -75.8 }, symbol: 'triangle', label: 'Triangle Rune' },
        { id: 'l2_mp_s', pos: { x: 4.5, y: 4.0, z: -74.5 }, symbol: 'square', label: 'Square Rune' },
      ],
      sequence: ['square', 'circle', 'triangle'],
      muralPos: { x: -5.2, y: 4.0, z: -78.2 },
      muralYaw: 0,
      replayPadPos: { x: 5.0, y: 4.0, z: -78.0 },
      signalId: 'l2_sig_mem',
      symbol: 'square',
      label: 'Memory Lock',
    },
  ],
  safePaths: [
    {
      id: 'l2_sp1',
      origin: { x: 0, y: 4.0, z: -123.9 },
      rows: 3,
      cols: 3,
      tileSize: 2.8,
      gap: 0.4,
      dirZ: -1,
      safePattern: ['circle', 'diamond', 'square'],
      rowSymbols: [
        ['square', 'triangle', 'circle'],
        ['diamond', 'circle', 'triangle'],
        ['triangle', 'square', 'diamond'],
      ],
      muralPos: { x: -4.8, y: 4.0, z: -120.2 },
      muralYaw: 0,
      label: 'Tile Key',
    },
  ],
  rotatingPlatforms: [
    { id: 'l2_rot1', pos: { x: 0, y: 3.7, z: -145.1 }, radius: 3.2, thickness: 0.6, angularSpeed: 0.72, style: 'gear' },
    { id: 'l2_rot2', pos: { x: 0, y: 3.7, z: -152.3 }, radius: 3.2, thickness: 0.6, angularSpeed: -0.78, style: 'gear' },
  ],
  mirrorPuzzles: [
    {
      id: 'l2_mir1',
      emitterPos: { x: -5, y: 5.15, z: -162.5 },
      emitterDirIndex: 2,
      mirrors: [
        { id: 'l2_m1', pos: { x: 0, y: 4.0, z: -162.5 }, initialDirIndex: 5, label: 'South Mirror' },
        { id: 'l2_m2', pos: { x: 4, y: 4.0, z: -166.5 }, initialDirIndex: 4, label: 'Corner Mirror' },
      ],
      receiverPos: { x: -3, y: 5.15, z: -166.5 },
      maxRange: 32,
      signalId: 'l2_sig_mir',
      symbol: 'triangle',
      label: 'Prism Lock',
    },
  ],
  pendulums: [
    { id: 'l2_p1', pivot: { x: 0, y: 9.0, z: -193.2 }, length: 4.0, bobRadius: 0.85, axis: 'x', maxAngleRad: 0.78, speed: 1.85, phase: 0, knockback: 11.5 },
    { id: 'l2_p2', pivot: { x: 0, y: 9.0, z: -201.2 }, length: 4.0, bobRadius: 0.85, axis: 'x', maxAngleRad: 0.78, speed: 1.85, phase: Math.PI, knockback: 11.5 },
  ],
  plates: [
    { id: 'l2_pl_a', pos: { x: 4.2, y: 0.0, z: -27.2 }, radius: 1.35, signalId: 'l2_sig_a', symbol: 'circle', label: 'Plate A' },
    { id: 'l2_pl_c', pos: { x: 4.4, y: 4.0, z: -217.2 }, radius: 1.35, signalId: 'l2_sig_c', symbol: 'diamond', label: 'Plate C' },
  ],
  levers: [
    { id: 'l2_lv_b', pos: { x: 0, y: 0.0, z: -52.2 }, signalId: 'l2_sig_b', symbol: 'triangle', latchSeconds: 0, label: 'Turbine Switch' },
  ],
  gates: [
    {
      id: 'l2_g_a',
      kind: 'bridge',
      pos: { x: 0, y: -0.25, z: -32.6 },
      size: { x: 4.8, y: 0.5, z: 5.4 },
      signalId: 'l2_sig_a',
      symbol: 'circle',
      requiredCount: 1,
      retractAxis: 'z',
      hint: 'Drop the crate onto Amber Circle plate A to bridge onto the cross-conveyor.',
    },
    {
      id: 'l2_g_b',
      kind: 'bridge',
      pos: { x: 0, y: -0.25, z: -58.5 },
      size: { x: 6.2, y: 0.5, z: 7.2 },
      signalId: 'l2_sig_b',
      symbol: 'triangle',
      requiredCount: 1,
      retractAxis: 'z',
      stayOpenOnceSolved: true,
      hint: 'Flip the Teal Triangle switch to extend and power the updraft turbine deck.',
    },
    {
      id: 'l2_g_mem',
      kind: 'bridge',
      pos: { x: 0, y: 3.75, z: -83.0 },
      size: { x: 4.8, y: 0.5, z: 6.2 },
      signalId: 'l2_sig_mem',
      symbol: 'square',
      requiredCount: 1,
      retractAxis: 'z',
      stayOpenOnceSolved: true,
      hint: 'Press the Replay pad to watch the memory flash sequence, then repeat it on the pedestals.',
    },
    {
      id: 'l2_g_mir',
      kind: 'bridge',
      pos: { x: 0, y: 3.75, z: -175.2 },
      size: { x: 4.8, y: 0.5, z: 6.2 },
      signalId: 'l2_sig_mir',
      symbol: 'triangle',
      requiredCount: 1,
      retractAxis: 'z',
      stayOpenOnceSolved: true,
      hint: 'Aim the south mirror diagonally (+X-Z) and bounce the beam west into the receiver.',
    },
  ],
  sweepers: [
    { id: 'l2_sw1', pivot: { x: 0, y: 4.65, z: -69.5 }, armLength: 5.0, armRadius: 0.34, angularSpeed: 1.05, knockback: 11, bothSides: true },
  ],
  checkpoints: [
    { id: 'l2_cp1', index: 1, pos: { x: 0, y: 0.0, z: -20.8 }, objectiveAfter: 'Weight Plate A and cross the sideways conveyor belt.' },
    { id: 'l2_cp2', index: 2, pos: { x: 0, y: 0.0, z: -44.0 }, objectiveAfter: 'Flip the Turbine Switch and ride the updraft to the upper deck.' },
    { id: 'l2_cp3', index: 3, pos: { x: 0, y: 4.0, z: -64.8 }, objectiveAfter: 'Hop the sweeper, replay the memory rune pattern, and match it.' },
    { id: 'l2_cp4', index: 4, pos: { x: 0, y: 4.0, z: -88.8 }, objectiveAfter: 'Ride the frosted center belt or skate the icy flank across.' },
    { id: 'l2_cp5', index: 5, pos: { x: 0, y: 4.0, z: -112.8 }, objectiveAfter: 'Check the mural and step only on the safe symbol tiles.' },
    { id: 'l2_cp6', index: 6, pos: { x: 0, y: 4.0, z: -135.0 }, objectiveAfter: 'Hop across the counter-spinning brass gears.' },
    { id: 'l2_cp7', index: 7, pos: { x: 0, y: 4.0, z: -159.0 }, objectiveAfter: 'Bounce the beam diagonally through the two mirrors into the crystal.' },
    { id: 'l2_cp8', index: 8, pos: { x: 0, y: 4.0, z: -181.0 }, objectiveAfter: 'Sprint past the two swinging pendulums.' },
    { id: 'l2_cp9', index: 9, pos: { x: 0, y: 4.0, z: -209.0 }, objectiveAfter: 'Set the heavy crate on Plate C and ride the shuttle north.' },
    { id: 'l2_cp10', index: 10, pos: { x: 0, y: 4.0, z: -237.8 }, objectiveAfter: 'Ring the Victory Bell!' },
  ],
  coinCaches: [
    { id: 'cc_l2_east', pos: { x: 11.8, y: 4.35, z: -48.0 }, coins: 200, label: 'Turbine Loft Cache' },
    { id: 'cc_l2_high', pos: { x: -15.8, y: 5.15, z: -183.2 }, coins: 200, label: 'West Beam Cache' },
  ],
  tutorials: [
    {
      id: 'tut_conv',
      pos: { x: 0, y: 0, z: -2 },
      radius: 4.0,
      title: 'Conveyor Belts',
      body: 'Conveyors carry both players and loose crates smoothly across gaps.',
    },
  ],
  scenery: [
    { id: 'sc_l2_1', kind: 'gear_machinery', pos: { x: -4.4, y: 0, z: 3.6 }, rotY: 0.4 },
    { id: 'sc_l2_2', kind: 'barrel_cluster', pos: { x: 4.5, y: 0, z: 3.2 } },
    { id: 'sc_l2_3', kind: 'signpost', pos: { x: 4.0, y: 0, z: -4.2 }, rotY: -0.3, text: 'BELT WAY ->' },
    { id: 'sc_l2_4', kind: 'lantern_post', pos: { x: -5.5, y: 0, z: -28.0 } },
    { id: 'sc_l2_5', kind: 'anvil_bench', pos: { x: -5.4, y: 0, z: -50.5 }, rotY: Math.PI / 2 },
    { id: 'sc_l2_6', kind: 'planter', pos: { x: -5.4, y: 0, z: -43.0 } },
    { id: 'sc_l2_7', kind: 'support_truss', pos: { x: 6.2, y: 4.0, z: -64.5 } },
    { id: 'sc_l2_8', kind: 'signpost', pos: { x: -4.4, y: 4.0, z: -93.2 }, rotY: 0.3, text: 'ICE BELT' },
    { id: 'sc_l2_9', kind: 'barrel_cluster', pos: { x: 5.4, y: 4.0, z: -119.5 } },
    { id: 'sc_l2_10', kind: 'lantern_post', pos: { x: -4.8, y: 4.0, z: -139.0 } },
    { id: 'sc_l2_11', kind: 'gear_machinery', pos: { x: 6.2, y: 4.0, z: -158.8 }, rotY: -0.7 },
    { id: 'sc_l2_12', kind: 'rope_post', pos: { x: 5.5, y: 4.0, z: -186.0 } },
    { id: 'sc_l2_13', kind: 'banner_arch', pos: { x: 0, y: 4.0, z: -239.2 } },
    { id: 'sc_l2_14', kind: 'planter', pos: { x: 4.5, y: 4.0, z: -244.8 } },
    { id: 'sc_l2_15', kind: 'planter', pos: { x: -4.5, y: 4.0, z: -244.8 } },
  ],
  landmarks: [
    { id: 'l2_lm1', kind: 'gear_tower', pos: { x: -16, y: -2, z: -18 }, scale: 1.3, rotY: 0.4 },
    { id: 'l2_lm2', kind: 'crane', pos: { x: 18, y: 0, z: -40 }, scale: 1.25, rotY: -1.1 },
    { id: 'l2_lm3', kind: 'windmill', pos: { x: -20, y: 3, z: -88 }, scale: 1.5, rotY: 0.8 },
    { id: 'l2_lm4', kind: 'chimney', pos: { x: 18, y: 2, z: -140 }, scale: 1.25, rotY: 0 },
    { id: 'l2_lm5', kind: 'crane', pos: { x: -20, y: 4, z: -200 }, scale: 1.4, rotY: 0.9 },
    { id: 'l2_lm6', kind: 'floating_islet', pos: { x: 26, y: 8, z: -232 }, scale: 2.0, rotY: 1.3 },
  ],
  conduits: [
    { signalId: 'l2_sig_a', symbol: 'circle', points: [{ x: 4.2, y: 0.04, z: -27.2 }, { x: 0, y: 0.04, z: -29.8 }] },
    { signalId: 'l2_sig_b', symbol: 'triangle', points: [{ x: 0, y: 0.04, z: -52.2 }, { x: 0, y: 0.04, z: -54.8 }] },
    { signalId: 'l2_sig_mem', symbol: 'square', points: [{ x: 0, y: 4.04, z: -75.8 }, { x: 0, y: 4.04, z: -79.8 }] },
    { signalId: 'l2_sig_mir', symbol: 'triangle', points: [{ x: -3, y: 4.04, z: -166.5 }, { x: 0, y: 4.04, z: -172.0 }] },
    { signalId: 'l2_sig_c', symbol: 'diamond', points: [{ x: 4.4, y: 4.04, z: -217.2 }, { x: 0, y: 4.04, z: -221.0 }] },
  ],
  hints: [
    'Hop on the forward conveyor, then drop the crate on Plate A.',
    'Angle slightly into the sideways belt or tap jump to stay centered.',
    'Flip the Turbine Switch to power the updraft fan; ride the east fan for a bonus +20 coin cache.',
    'Use the Replay pad on the upper deck—the memory pattern is Square, Circle, Triangle.',
    'The frosted belt moves fast; stay along the middle or skate cleanly down the ice flank.',
    'Safe tile pattern: Circle, then Diamond, then Square.',
    'Aim the gears cleanly before hopping to the mirror court.',
    'Turn the south mirror to point north-east (+X-Z), then point the corner mirror straight west (-X).',
    'Slip past the pendulums and check the west step ledge for the second +20 coin cache.',
    'Set the heavy crate on Plate C to wake the shuttle to the finish.',
  ],
};

export const LEVEL_W1_L3: LevelDef = {
  id: 'w1-l3',
  worldId: 'w1',
  code: '1-3',
  name: 'Counterweight Court',
  initialObjective: 'Flip Relay A (West), Relay B (East), and weight Plate C (North) in the hub.',
  killY: -14,
  spawn: { x: 0, y: 0.1, z: 3 },
  spawnYaw: 0,
  finish: {
    pos: { x: 0, y: 1.0, z: -228 },
    radius: 2.6,
  },
  platforms: [
    {
      id: 'l3_start',
      pos: { x: 0, y: -0.75, z: 1 },
      size: { x: 10, y: 1.5, z: 10 },
      style: 'island',
      hasUnderside: true,
      hasRailings: { south: true },
    },
    { id: 'l3_conn', pos: { x: 0, y: -0.4, z: -8 }, size: { x: 5.2, y: 0.8, z: 8.5 }, style: 'timber' },
    // Grand central hub (z: -36 to -12, top 0)
    {
      id: 'l3_hub',
      pos: { x: 0, y: -0.75, z: -24 },
      size: { x: 18, y: 1.5, z: 24 },
      style: 'island',
      hasUnderside: true,
    },
    // West & East counterweight wings (top 0.75)
    {
      id: 'l3_west',
      pos: { x: -20.5, y: 0.0, z: -24 },
      size: { x: 9, y: 1.5, z: 10 },
      style: 'island',
      hasUnderside: true,
      hasRailings: { west: true, north: true, south: true },
    },
    {
      id: 'l3_east',
      pos: { x: 20.5, y: 0.0, z: -24 },
      size: { x: 9, y: 1.5, z: 10 },
      style: 'island',
      hasUnderside: true,
      hasRailings: { east: true, north: true, south: true },
    },
    // Optional NE perch
    {
      id: 'l3_opt',
      pos: { x: 20.5, y: 4.0, z: -38 },
      size: { x: 6, y: 1.0, z: 6 },
      style: 'timber',
      hasRailings: { north: true, east: true, west: true },
    },
    // Intermediate pier (z: -52.5 to -43.5, top 0.5)
    {
      id: 'l3_mid_north',
      pos: { x: 0, y: -0.25, z: -48 },
      size: { x: 10, y: 1.5, z: 9 },
      style: 'timber',
      hasUnderside: true,
    },
    { id: 'l3_door_left', pos: { x: -3.6, y: 2.3, z: -48.0 }, size: { x: 2.4, y: 3.6, z: 1.2 }, style: 'stone' },
    { id: 'l3_door_right', pos: { x: 3.6, y: 2.3, z: -48.0 }, size: { x: 2.4, y: 3.6, z: 1.2 }, style: 'stone' },
    { id: 'l3_door_lintel', pos: { x: 0, y: 4.5, z: -48.0 }, size: { x: 9.6, y: 0.9, z: 1.4 }, style: 'stone' },
    // Dock 3: Two-Log Bridge Yard (z: -74 to -59, top 1.0)
    {
      id: 'l3_d3',
      pos: { x: 0, y: 0.25, z: -66.5 },
      size: { x: 15, y: 1.5, z: 15 },
      style: 'island',
      hasUnderside: true,
      hasRailings: { east: true, west: true },
    },
    // Dock 4: Prism Mirror Relay (z: -95.6 to -79.6, top 1.0)
    {
      id: 'l3_d4',
      pos: { x: 0, y: 0.25, z: -87.6 },
      size: { x: 16, y: 1.5, z: 16 },
      style: 'island',
      hasUnderside: true,
      hasRailings: { east: true, west: true },
    },
    // Dock 5: Gear Approach (z: -110.6 to -101.6, top 1.0)
    {
      id: 'l3_d5',
      pos: { x: 0, y: 0.25, z: -106.1 },
      size: { x: 12, y: 1.5, z: 9 },
      style: 'island',
      hasUnderside: true,
    },
    // Dock 6: Pendulum Entry (z: -135.6 to -125.6, top 1.0)
    {
      id: 'l3_d6',
      pos: { x: 0, y: 0.25, z: -130.6 },
      size: { x: 14, y: 1.5, z: 10 },
      style: 'island',
      hasUnderside: true,
      hasRailings: { east: true },
    },
    // Optional West cache off Dock 6
    { id: 'l3_opt_w_step', pos: { x: -10.2, y: 1.1, z: -130.6 }, size: { x: 3.8, y: 1.0, z: 3.8 }, style: 'step' },
    {
      id: 'l3_opt_w',
      pos: { x: -15.8, y: 1.5, z: -130.6 },
      size: { x: 5.0, y: 1.2, z: 5.4 },
      style: 'island',
      hasUnderside: true,
      hasRailings: { west: true, north: true, south: true },
    },
    // Pendulum Bridge (z: -153.6 to -135.6, width 9.8, top 1.0)
    {
      id: 'l3_d6_br',
      pos: { x: 0, y: 0.25, z: -144.6 },
      size: { x: 9.8, y: 1.5, z: 18 },
      style: 'timber',
      hasUnderside: true,
    },
    // Dock 7: Rune Order Lock (z: -167.6 to -153.6, top 1.0)
    {
      id: 'l3_d7',
      pos: { x: 0, y: 0.25, z: -160.6 },
      size: { x: 15, y: 1.5, z: 14 },
      style: 'island',
      hasUnderside: true,
    },
    // Dock 8: Safe-Tile Court (z: -185.6 to -173.6, top 1.0)
    {
      id: 'l3_d8',
      pos: { x: 0, y: 0.25, z: -179.6 },
      size: { x: 14, y: 1.5, z: 12 },
      style: 'island',
      hasUnderside: true,
    },
    // Dock 9: Ice Walkway Approach (z: -204.8 to -195.8, top 1.0)
    {
      id: 'l3_d9',
      pos: { x: 0, y: 0.25, z: -200.3 },
      size: { x: 12, y: 1.5, z: 9 },
      style: 'island',
      hasUnderside: true,
    },
    // Ice Walkway (z: -221.8 to -204.8, top 1.0)
    {
      id: 'l3_d9_ice',
      pos: { x: 0, y: 0.65, z: -213.3 },
      size: { x: 6.0, y: 0.7, z: 17 },
      style: 'ice',
      friction: 0.14,
    },
    // Dock 10: Finish (z: -233.8 to -221.8, top 1.0)
    {
      id: 'l3_finish',
      pos: { x: 0, y: 0.25, z: -227.8 },
      size: { x: 12, y: 1.5, z: 12 },
      style: 'island',
      hasUnderside: true,
      hasRailings: { north: true, east: true, west: true },
    },
  ],
  movingPlatforms: [],
  conveyors: [],
  windFans: [
    { id: 'l3_fan_opt', pos: { x: 20.5, y: 0.75, z: -28.0 }, radius: 2.0, height: 6.2, liftAccel: 42 },
  ],
  seesaws: [
    { id: 'l3_ss_w', pivot: { x: -12.5, y: 0.35, z: -24 }, length: 7.4, width: 3.4, thickness: 0.4, axis: 'x', maxAngleRad: 0.22 },
    { id: 'l3_ss_e', pivot: { x: 12.5, y: 0.35, z: -24 }, length: 7.4, width: 3.4, thickness: 0.4, axis: 'x', maxAngleRad: 0.22 },
  ],
  // 1 essential crate (down from 4)
  crates: [
    { id: 'l3_cn1', spawn: { x: -4.2, y: 0.6, z: -31.0 }, kind: 'heavy', label: 'C' },
  ],
  crateResetPads: [
    { id: 'l3_rpn', pos: { x: 4.0, y: 0.0, z: -30.5 }, crateIds: ['l3_cn1'], label: 'Court Crate' },
  ],
  logs: [
    { id: 'l3_log1', spawn: { x: -3.8, y: 1.4, z: -67.2 }, length: 5.4, radius: 0.38, notchMark: 1, initialYawQuarter: 1, label: 'Timber I' },
    { id: 'l3_log2', spawn: { x: 4.4, y: 1.4, z: -67.8 }, length: 5.4, radius: 0.38, notchMark: 2, initialYawQuarter: 0, label: 'Timber II' },
  ],
  logSlots: [
    { id: 'l3_slot1', pos: { x: -0.9, y: 1.0, z: -76.8 }, length: 5.8, width: 1.85, axis: 'z', requiredNotch: 1, bridgeGroupId: 'l3_logbr', label: 'Slot I' },
    { id: 'l3_slot2', pos: { x: 0.9, y: 1.0, z: -76.8 }, length: 5.8, width: 1.85, axis: 'z', requiredNotch: 2, bridgeGroupId: 'l3_logbr', label: 'Slot II' },
  ],
  logResetPads: [
    { id: 'l3_lrp', pos: { x: -5.0, y: 1.0, z: -62.2 }, logIds: ['l3_log1', 'l3_log2'], label: 'Court Logs' },
  ],
  mirrorPuzzles: [
    {
      id: 'l3_mir1',
      emitterPos: { x: -5, y: 2.15, z: -85.0 },
      emitterDirIndex: 2,
      mirrors: [
        { id: 'l3_m1', pos: { x: -1, y: 1.0, z: -85.0 }, initialDirIndex: 0, label: 'West Mirror' },
        { id: 'l3_m2', pos: { x: 3, y: 1.0, z: -89.0 }, initialDirIndex: 2, label: 'North Mirror' },
      ],
      receiverPos: { x: 3, y: 2.15, z: -94.0 },
      maxRange: 32,
      signalId: 'l3_sig_mir',
      symbol: 'square',
      label: 'Courtyard Relay',
    },
  ],
  rotatingPlatforms: [
    { id: 'l3_rot1', pos: { x: 0, y: 0.7, z: -114.5 }, radius: 3.2, thickness: 0.6, angularSpeed: 0.74, style: 'gear' },
    { id: 'l3_rot2', pos: { x: 0, y: 0.7, z: -121.7 }, radius: 3.2, thickness: 0.6, angularSpeed: -0.78, style: 'gear' },
  ],
  pendulums: [
    { id: 'l3_p1', pivot: { x: 0, y: 6.0, z: -140.6 }, length: 4.0, bobRadius: 0.85, axis: 'x', maxAngleRad: 0.78, speed: 1.85, phase: 0, knockback: 11.5 },
    { id: 'l3_p2', pivot: { x: 0, y: 6.0, z: -148.6 }, length: 4.0, bobRadius: 0.85, axis: 'x', maxAngleRad: 0.78, speed: 1.85, phase: Math.PI, knockback: 11.5 },
  ],
  sequencePuzzles: [
    {
      id: 'l3_seq1',
      mode: 'order',
      pedestals: [
        { id: 'l3_ps_d', pos: { x: -5.1, y: 1.0, z: -161.5 }, symbol: 'diamond', label: 'Diamond Rune' },
        { id: 'l3_ps_s', pos: { x: -1.7, y: 1.0, z: -161.5 }, symbol: 'square', label: 'Square Rune' },
        { id: 'l3_ps_t', pos: { x: 1.7, y: 1.0, z: -161.5 }, symbol: 'triangle', label: 'Triangle Rune' },
        { id: 'l3_ps_c', pos: { x: 5.1, y: 1.0, z: -161.5 }, symbol: 'circle', label: 'Circle Rune' },
      ],
      sequence: ['triangle', 'square', 'diamond', 'circle'],
      muralPos: { x: -4.8, y: 1.0, z: -165.8 },
      muralYaw: 0.2,
      signalId: 'l3_sig_seq',
      symbol: 'circle',
      label: 'Rune Order',
    },
  ],
  safePaths: [
    {
      id: 'l3_sp1',
      origin: { x: 0, y: 1.0, z: -187.5 },
      rows: 3,
      cols: 3,
      tileSize: 2.8,
      gap: 0.4,
      dirZ: -1,
      safePattern: ['diamond', 'circle', 'triangle'],
      rowSymbols: [
        ['circle', 'diamond', 'square'],
        ['square', 'triangle', 'circle'],
        ['triangle', 'square', 'diamond'],
      ],
      muralPos: { x: -4.8, y: 1.0, z: -183.8 },
      muralYaw: 0,
      label: 'Court Key',
    },
  ],
  plates: [
    { id: 'l3_plc', pos: { x: 0, y: 0.0, z: -33.5 }, radius: 1.4, signalId: 'l3_sig_c', symbol: 'diamond', label: 'North Lock C' },
  ],
  levers: [
    { id: 'l3_lva', pos: { x: -20.5, y: 0.75, z: -26.2 }, signalId: 'l3_sig_a', symbol: 'circle', latchSeconds: 0, label: 'Relay A' },
    { id: 'l3_lvb', pos: { x: 20.5, y: 0.75, z: -26.2 }, signalId: 'l3_sig_b', symbol: 'triangle', latchSeconds: 0, label: 'Relay B' },
  ],
  gates: [
    {
      id: 'l3_g_1',
      kind: 'bridge',
      pos: { x: 0, y: 0.0, z: -39.8 },
      size: { x: 4.8, y: 0.5, z: 7.8 },
      signalId: 'l3_sig_a',
      symbol: 'circle',
      requiredCount: 1,
      retractAxis: 'z',
      stayOpenOnceSolved: true,
      hint: 'Cross the West seesaw and flip Amber Circle Relay A.',
    },
    {
      id: 'l3_g_2',
      kind: 'bridge',
      pos: { x: 0, y: 0.65, z: -55.8 },
      size: { x: 4.8, y: 0.5, z: 7.0 },
      signalId: 'l3_sig_b',
      symbol: 'triangle',
      requiredCount: 1,
      retractAxis: 'z',
      stayOpenOnceSolved: true,
      hint: 'Cross the East seesaw and flip Teal Triangle Relay B.',
    },
    {
      id: 'l3_g_door',
      kind: 'door',
      pos: { x: 0, y: 2.3, z: -48.0 },
      size: { x: 4.8, y: 3.6, z: 0.8 },
      signalId: 'l3_sig_c',
      symbol: 'diamond',
      requiredCount: 1,
      openOffset: { x: 0, y: 4.0, z: 0 },
      stayOpenOnceSolved: true,
      hint: 'Place the heavy crate on Rose Diamond plate C at the north edge of the hub.',
    },
    {
      id: 'l3_g_mir',
      kind: 'bridge',
      pos: { x: 0, y: 0.75, z: -98.6 },
      size: { x: 4.8, y: 0.5, z: 6.2 },
      signalId: 'l3_sig_mir',
      symbol: 'square',
      requiredCount: 1,
      retractAxis: 'z',
      stayOpenOnceSolved: true,
      hint: 'Route the beam diagonally north-east, then straight north into the receiver.',
    },
    {
      id: 'l3_g_seq',
      kind: 'bridge',
      pos: { x: 0, y: 0.75, z: -170.6 },
      size: { x: 4.8, y: 0.5, z: 6.2 },
      signalId: 'l3_sig_seq',
      symbol: 'circle',
      requiredCount: 1,
      retractAxis: 'z',
      stayOpenOnceSolved: true,
      hint: 'Activate the four rune pedestals in the order carved on the RUNE ORDER tablet.',
    },
  ],
  sweepers: [],
  checkpoints: [
    { id: 'l3_cp1', index: 1, pos: { x: 0, y: 0.0, z: -15.5 }, objectiveAfter: 'Flip West Relay A & East Relay B, then place the heavy crate on Plate C.' },
    { id: 'l3_cp2', index: 2, pos: { x: 0, y: 0.5, z: -46.2 }, objectiveAfter: 'Pass through the north archway to the timber yard.' },
    { id: 'l3_cp3', index: 3, pos: { x: 0, y: 1.0, z: -61.8 }, objectiveAfter: 'Rotate and fit the two heavy bridge logs into slots I and II.' },
    { id: 'l3_cp4', index: 4, pos: { x: 0, y: 1.0, z: -82.4 }, objectiveAfter: 'Aim the prism mirrors into the crystal receiver.' },
    { id: 'l3_cp5', index: 5, pos: { x: 0, y: 1.0, z: -104.4 }, objectiveAfter: 'Cross the two counter-rotating gears.' },
    { id: 'l3_cp6', index: 6, pos: { x: 0, y: 1.0, z: -128.4 }, objectiveAfter: 'Cross the pendulum span (optional ledge lies to the west).' },
    { id: 'l3_cp7', index: 7, pos: { x: 0, y: 1.0, z: -156.4 }, objectiveAfter: 'Read the 4-symbol RUNE ORDER tablet and press the runes in order.' },
    { id: 'l3_cp8', index: 8, pos: { x: 0, y: 1.0, z: -176.4 }, objectiveAfter: 'Follow the safe symbol tiles to the north pier.' },
    { id: 'l3_cp9', index: 9, pos: { x: 0, y: 1.0, z: -198.6 }, objectiveAfter: 'Glide straight across the long frosty walkway.' },
    { id: 'l3_cp10', index: 10, pos: { x: 0, y: 1.0, z: -224.6 }, objectiveAfter: 'Ring the Victory Bell!' },
  ],
  coinCaches: [
    { id: 'cc_l3_ne', pos: { x: 20.5, y: 4.65, z: -38.0 }, coins: 200, label: 'East Spire Cache' },
    { id: 'cc_l3_west', pos: { x: -15.8, y: 2.15, z: -130.6 }, coins: 200, label: 'West Pendulum Cache' },
  ],
  tutorials: [],
  scenery: [
    { id: 'sc_l3_1', kind: 'lantern_post', pos: { x: -3.6, y: 0, z: 4.4 } },
    { id: 'sc_l3_2', kind: 'lantern_post', pos: { x: 3.6, y: 0, z: 4.4 } },
    { id: 'sc_l3_3', kind: 'signpost', pos: { x: -6.8, y: 0, z: -21.0 }, rotY: 0.9, text: '<- RELAY A' },
    { id: 'sc_l3_4', kind: 'signpost', pos: { x: 6.8, y: 0, z: -21.0 }, rotY: -0.9, text: 'RELAY B ->' },
    { id: 'sc_l3_5', kind: 'barrel_cluster', pos: { x: -23.0, y: 0.75, z: -21.0 } },
    { id: 'sc_l3_6', kind: 'anvil_bench', pos: { x: 23.0, y: 0.75, z: -21.0 }, rotY: -Math.PI / 2 },
    { id: 'sc_l3_7', kind: 'timber_beam_rack', pos: { x: 5.8, y: 1.0, z: -71.5 }, rotY: Math.PI / 2 },
    { id: 'sc_l3_8', kind: 'planter', pos: { x: -6.2, y: 1.0, z: -93.0 } },
    { id: 'sc_l3_9', kind: 'gear_machinery', pos: { x: 5.0, y: 1.0, z: -108.6 }, rotY: -0.5 },
    { id: 'sc_l3_10', kind: 'rope_post', pos: { x: 5.6, y: 1.0, z: -133.5 } },
    { id: 'sc_l3_11', kind: 'barrel_cluster', pos: { x: 5.8, y: 1.0, z: -165.0 } },
    { id: 'sc_l3_12', kind: 'signpost', pos: { x: 4.4, y: 1.0, z: -202.8 }, rotY: -0.35, text: 'ICE WALK' },
    { id: 'sc_l3_13', kind: 'banner_arch', pos: { x: 0, y: 1.0, z: -226.2 } },
    { id: 'sc_l3_14', kind: 'planter', pos: { x: -4.6, y: 1.0, z: -231.5 } },
    { id: 'sc_l3_15', kind: 'planter', pos: { x: 4.6, y: 1.0, z: -231.5 } },
  ],
  landmarks: [
    { id: 'l3_lm1', kind: 'gear_tower', pos: { x: -24, y: -2, z: -40 }, scale: 1.5, rotY: 0.7 },
    { id: 'l3_lm2', kind: 'windmill', pos: { x: 28, y: 0, z: -14 }, scale: 1.4, rotY: -0.9 },
    { id: 'l3_lm3', kind: 'crane', pos: { x: -18, y: 1, z: -86 }, scale: 1.35, rotY: 0.4 },
    { id: 'l3_lm4', kind: 'chimney', pos: { x: 20, y: 0, z: -148 }, scale: 1.2, rotY: 0 },
    { id: 'l3_lm5', kind: 'windmill', pos: { x: -20, y: 2, z: -198 }, scale: 1.45, rotY: 0.6 },
    { id: 'l3_lm6', kind: 'floating_islet', pos: { x: 22, y: 7, z: -228 }, scale: 2.0, rotY: 1.7 },
  ],
  conduits: [
    { signalId: 'l3_sig_a', symbol: 'circle', points: [{ x: -8.5, y: 0.04, z: -24 }, { x: -4.5, y: 0.04, z: -35.8 }] },
    { signalId: 'l3_sig_b', symbol: 'triangle', points: [{ x: 8.5, y: 0.04, z: -24 }, { x: 4.5, y: 0.04, z: -35.8 }] },
    { signalId: 'l3_sig_c', symbol: 'diamond', points: [{ x: 0, y: 0.04, z: -33.5 }, { x: 0, y: 0.04, z: -35.8 }] },
    { signalId: 'l3_sig_mir', symbol: 'square', points: [{ x: 3, y: 1.04, z: -94.0 }, { x: 0, y: 1.04, z: -95.4 }] },
    { signalId: 'l3_sig_seq', symbol: 'circle', points: [{ x: 0, y: 1.04, z: -161.5 }, { x: 0, y: 1.04, z: -167.4 }] },
  ],
  hints: [
    'In co-op, split up across the West and East seesaws to flip both relays at once.',
    'Drop the single heavy crate on Plate C to latch the north archway door open.',
    'Press F while carrying Timber I to rotate it straight, then lock both logs into slots I and II.',
    'Turn the west mirror north-east (+X-Z) and the north mirror straight north (-Z).',
    'Ride the rotating gears steadily toward the pendulum gate.',
    'From Checkpoint 6, hop west across the step stone for a bonus +20 coin cache.',
    'Vault rune order: Triangle, Square, then Diamond.',
    'Safe tile pattern: Diamond, Circle, then Triangle.',
    'On the long ice walkway, aim dead center before tapping forward.',
    'Cross into the final court and ring the Victory Bell!',
  ],
};

export const LEVEL_W1_L4: LevelDef = {
  id: 'w1-l4',
  worldId: 'w1',
  code: '1-4',
  name: 'Updraft Spires',
  initialObjective: 'Ride the first updraft turbine and ascend across the sky spires.',
  killY: -14,
  spawn: { x: 0, y: 0.1, z: 2.5 },
  spawnYaw: 0,
  finish: {
    pos: { x: 0, y: 11.0, z: -236.5 },
    radius: 2.6,
  },
  platforms: [
    // Start (z: -6 to +6, top 0)
    {
      id: 'l4_start',
      pos: { x: 0, y: -0.75, z: 0 },
      size: { x: 12, y: 1.5, z: 12 },
      style: 'island',
      hasUnderside: true,
      hasRailings: { south: true },
    },
    // Support deck beneath fan 1 (z: -11.2 to -6, top 0)
    { id: 'l4_fan1_pad', pos: { x: 0, y: -0.4, z: -8.6 }, size: { x: 6.2, y: 0.8, z: 5.4 }, style: 'timber' },
    // Tier 1 (z: -26.5 to -13.5, top 3.0)
    {
      id: 'l4_tier1',
      pos: { x: 0, y: 2.25, z: -20 },
      size: { x: 13, y: 1.5, z: 13 },
      style: 'island',
      hasUnderside: true,
    },
    // Tier 2 (z: -53 to -39, top 6.0)
    {
      id: 'l4_tier2',
      pos: { x: 0, y: 5.25, z: -46 },
      size: { x: 15, y: 1.5, z: 14 },
      style: 'island',
      hasUnderside: true,
    },
    // Tier 3 (z: -71 to -61, top 9.0) — Rotating Gear launch
    {
      id: 'l4_tier3',
      pos: { x: 0, y: 8.25, z: -66 },
      size: { x: 12, y: 1.5, z: 10 },
      style: 'island',
      hasUnderside: true,
    },
    // Dock 4: Memory Rune Lock (4-symbol) (z: -102 to -86, top 9.0)
    {
      id: 'l4_d4',
      pos: { x: 0, y: 8.25, z: -94 },
      size: { x: 16, y: 1.5, z: 16 },
      style: 'island',
      hasUnderside: true,
      hasRailings: { east: true, west: true },
    },
    // Dock 5: Pendulum Entry (z: -118 to -108, top 9.0)
    {
      id: 'l4_d5',
      pos: { x: 0, y: 8.25, z: -113 },
      size: { x: 13, y: 1.5, z: 10 },
      style: 'island',
      hasUnderside: true,
    },
    // Pendulum Skywalk (z: -136 to -118, width 9.8, top 9.0)
    {
      id: 'l4_d5_br',
      pos: { x: 0, y: 8.25, z: -127 },
      size: { x: 9.8, y: 1.5, z: 18 },
      style: 'timber',
      hasUnderside: true,
    },
    // Support pad for fan 3 lifting 9.0 -> 11.0 (z: -142 to -136, top 9.0)
    { id: 'l4_fan3_pad', pos: { x: 0, y: 8.6, z: -139 }, size: { x: 6.4, y: 0.8, z: 6.2 }, style: 'timber' },
    // Dock 6: Mirror Relay Spire (z: -162 to -144, top 11.0)
    {
      id: 'l4_d6',
      pos: { x: 0, y: 10.25, z: -153 },
      size: { x: 16, y: 1.5, z: 18 },
      style: 'island',
      hasUnderside: true,
      hasRailings: { east: true, west: true },
    },
    // Dock 7: Safe-Tile Launch (z: -178 to -168, top 11.0)
    {
      id: 'l4_d7',
      pos: { x: 0, y: 10.25, z: -173 },
      size: { x: 14, y: 1.5, z: 10 },
      style: 'island',
      hasUnderside: true,
    },
    // Dock 8: Ice Deck (z: -201.4 to -191.4, top 11.0) — 4-row safe path spans -178 to -191.4
    {
      id: 'l4_d8',
      pos: { x: 0, y: 10.25, z: -196.4 },
      size: { x: 13, y: 1.5, z: 10 },
      style: 'island',
      hasUnderside: true,
      hasRailings: { east: true },
    },
    // Optional West cache off Dock 8
    { id: 'l4_opt_w_step', pos: { x: -9.8, y: 11.1, z: -196.4 }, size: { x: 3.8, y: 1.0, z: 3.8 }, style: 'step' },
    {
      id: 'l4_opt_w',
      pos: { x: -15.4, y: 11.5, z: -196.4 },
      size: { x: 5.0, y: 1.2, z: 5.4 },
      style: 'island',
      hasUnderside: true,
      hasRailings: { west: true, north: true, south: true },
    },
    // Ice span (z: -209.4 to -201.4, top 11.0)
    {
      id: 'l4_d8_ice',
      pos: { x: 0, y: 10.65, z: -205.4 },
      size: { x: 6.2, y: 0.7, z: 8.0 },
      style: 'ice',
      friction: 0.14,
    },
    // Dock 9: Summit Twin-Lock (z: -221.4 to -209.4, top 11.0)
    // Wait: let's keep generous room for Finish beyond! Dock 9 z -221.4..-209.4, bridge -221.4..-228.4, finish -228.4..-239.4
    {
      id: 'l4_d9',
      pos: { x: 0, y: 10.25, z: -215.4 },
      size: { x: 14, y: 1.5, z: 12 },
      style: 'island',
      hasUnderside: true,
    },
    // Optional Crown perch off Dock 9 (top 13.7)
    {
      id: 'l4_opt_crown',
      pos: { x: -13.0, y: 13.2, z: -215.4 },
      size: { x: 5.5, y: 1.0, z: 5.5 },
      style: 'timber',
      hasRailings: { west: true, north: true, south: true },
    },
    // Dock 10: Finish (z: -240.4 to -228.4, top 11.0) — finish pos updated below via l4_finish
    {
      id: 'l4_finish',
      pos: { x: 0, y: 10.25, z: -234.4 },
      size: { x: 12, y: 1.5, z: 12 },
      style: 'island',
      hasUnderside: true,
      hasRailings: { north: true, east: true, west: true },
    },
  ],
  movingPlatforms: [
    {
      id: 'l4_mp_1',
      size: { x: 4.8, y: 0.6, z: 4.8 },
      waypoints: [
        { x: -3.2, y: 2.95, z: -30.5 },
        { x: 3.2, y: 5.55, z: -35.5 },
      ],
      speed: 2.4,
      pauseSeconds: 1.3,
      symbol: 'square',
    },
  ],
  conveyors: [],
  windFans: [
    { id: 'l4_fan1', pos: { x: 0, y: 0.0, z: -8.6 }, radius: 2.8, height: 6.4, liftAccel: 44 },
    { id: 'l4_fan2', pos: { x: 0, y: 6.0, z: -56.5 }, radius: 2.8, height: 6.5, liftAccel: 44, requiredSignal: 'l4_sig_a', symbol: 'circle' },
    { id: 'l4_fan3', pos: { x: 0, y: 9.0, z: -139.0 }, radius: 2.8, height: 5.6, liftAccel: 44 },
    { id: 'l4_fan_opt', pos: { x: -6.0, y: 11.0, z: -215.4 }, radius: 2.0, height: 5.8, liftAccel: 44 },
  ],
  seesaws: [],
  // 1 essential crate (down from 3)
  crates: [
    { id: 'l4_c3', spawn: { x: 4.2, y: 11.6, z: -213.8 }, kind: 'heavy', label: 'B' },
  ],
  crateResetPads: [
    { id: 'l4_rp2', pos: { x: 0, y: 11.0, z: -212.0 }, crateIds: ['l4_c3'], label: 'Summit Crate' },
  ],
  rotatingPlatforms: [
    { id: 'l4_rot1', pos: { x: 0, y: 8.7, z: -74.9 }, radius: 3.2, thickness: 0.6, angularSpeed: 0.78, style: 'gear' },
    { id: 'l4_rot2', pos: { x: 0, y: 8.7, z: -82.1 }, radius: 3.2, thickness: 0.6, angularSpeed: -0.82, style: 'gear' },
  ],
  sequencePuzzles: [
    {
      id: 'l4_mem1',
      mode: 'memory',
      pedestals: [
        { id: 'l4_mp_c', pos: { x: -5.2, y: 9.0, z: -95.0 }, symbol: 'circle', label: 'Circle Rune' },
        { id: 'l4_mp_t', pos: { x: -1.8, y: 9.0, z: -96.2 }, symbol: 'triangle', label: 'Triangle Rune' },
        { id: 'l4_mp_d', pos: { x: 1.8, y: 9.0, z: -96.2 }, symbol: 'diamond', label: 'Diamond Rune' },
        { id: 'l4_mp_s', pos: { x: 5.2, y: 9.0, z: -95.0 }, symbol: 'square', label: 'Square Rune' },
      ],
      sequence: ['diamond', 'circle', 'square', 'triangle'],
      muralPos: { x: -5.2, y: 9.0, z: -100.2 },
      muralYaw: 0,
      replayPadPos: { x: 5.0, y: 9.0, z: -100.0 },
      signalId: 'l4_sig_mem',
      symbol: 'diamond',
      label: 'Spire Memory',
    },
  ],
  pendulums: [
    { id: 'l4_p1', pivot: { x: 0, y: 14.0, z: -123.0 }, length: 4.0, bobRadius: 0.85, axis: 'x', maxAngleRad: 0.8, speed: 1.9, phase: 0, knockback: 12 },
    { id: 'l4_p2', pivot: { x: 0, y: 14.0, z: -131.0 }, length: 4.0, bobRadius: 0.85, axis: 'x', maxAngleRad: 0.8, speed: 1.9, phase: Math.PI, knockback: 12 },
  ],
  mirrorPuzzles: [
    {
      id: 'l4_mir1',
      emitterPos: { x: -5, y: 12.15, z: -149.0 },
      emitterDirIndex: 2,
      mirrors: [
        { id: 'l4_m1', pos: { x: 0, y: 11.0, z: -149.0 }, initialDirIndex: 4, label: 'Entry Mirror' },
        { id: 'l4_m2', pos: { x: 4, y: 11.0, z: -153.0 }, initialDirIndex: 2, label: 'East Mirror' },
        { id: 'l4_m3', pos: { x: 0, y: 11.0, z: -157.0 }, initialDirIndex: 6, label: 'Apex Mirror' },
      ],
      receiverPos: { x: 0, y: 12.15, z: -160.8 },
      maxRange: 38,
      signalId: 'l4_sig_mir',
      symbol: 'square',
      label: 'Crown Relay',
    },
  ],
  safePaths: [
    {
      id: 'l4_sp1',
      origin: { x: 0, y: 11.0, z: -179.9 },
      rows: 4,
      cols: 3,
      tileSize: 2.8,
      gap: 0.4,
      dirZ: -1,
      safePattern: ['square', 'triangle', 'diamond', 'circle'],
      rowSymbols: [
        ['circle', 'square', 'triangle'],
        ['triangle', 'diamond', 'square'],
        ['square', 'circle', 'diamond'],
        ['diamond', 'triangle', 'circle'],
      ],
      muralPos: { x: -4.8, y: 11.0, z: -176.2 },
      muralYaw: 0,
      label: 'Sky Key',
    },
  ],
  plates: [
    { id: 'l4_plb', pos: { x: 4.2, y: 11.0, z: -218.5 }, radius: 1.35, signalId: 'l4_sig_b', symbol: 'triangle', label: 'Summit Plate B' },
  ],
  levers: [
    { id: 'l4_lva', pos: { x: 4.2, y: 6.0, z: -50.2 }, signalId: 'l4_sig_a', symbol: 'circle', latchSeconds: 0, label: 'Fan Switch A' },
    { id: 'l4_lvb', pos: { x: -3.2, y: 11.0, z: -218.5 }, signalId: 'l4_sig_b', symbol: 'triangle', latchSeconds: 10, label: 'Summit Lever B' },
  ],
  gates: [
    {
      id: 'l4_g_fan2',
      kind: 'bridge',
      pos: { x: 0, y: 5.7, z: -56.2 },
      size: { x: 6.4, y: 0.6, z: 6.8 },
      signalId: 'l4_sig_a',
      symbol: 'circle',
      requiredCount: 1,
      retractAxis: 'z',
      stayOpenOnceSolved: true,
      hint: 'Flip Amber Circle Fan Switch A to power the second updraft spire.',
    },
    {
      id: 'l4_g_mem',
      kind: 'bridge',
      pos: { x: 0, y: 8.75, z: -105.0 },
      size: { x: 4.8, y: 0.5, z: 6.2 },
      signalId: 'l4_sig_mem',
      symbol: 'diamond',
      requiredCount: 1,
      retractAxis: 'z',
      stayOpenOnceSolved: true,
      hint: 'Replay the 4-rune memory sequence and repeat it on the pedestals.',
    },
    {
      id: 'l4_g_mir',
      kind: 'bridge',
      pos: { x: 0, y: 10.75, z: -165.0 },
      size: { x: 4.8, y: 0.5, z: 6.2 },
      signalId: 'l4_sig_mir',
      symbol: 'square',
      requiredCount: 1,
      retractAxis: 'z',
      stayOpenOnceSolved: true,
      hint: 'Chain all three mirrors into the north receiver crystal.',
    },
    {
      id: 'l4_g_fin',
      kind: 'bridge',
      pos: { x: 0, y: 10.75, z: -224.9 },
      size: { x: 4.8, y: 0.5, z: 7.2 },
      signalId: 'l4_sig_b',
      symbol: 'triangle',
      requiredCount: 2,
      soloRequiredCount: 2,
      retractAxis: 'z',
      stayOpenOnceSolved: true,
      hint: 'Drop the heavy crate on Summit Plate B, then pull Summit Lever B.',
    },
  ],
  sweepers: [
    { id: 'l4_sw1', pivot: { x: 0, y: 3.65, z: -20 }, armLength: 4.8, armRadius: 0.34, angularSpeed: 1.2, knockback: 11.5, bothSides: true },
    { id: 'l4_sw2', pivot: { x: 0, y: 6.65, z: -46 }, armLength: 5.0, armRadius: 0.34, angularSpeed: -1.25, knockback: 11.5, bothSides: true },
  ],
  checkpoints: [
    { id: 'l4_cp1', index: 1, pos: { x: 0, y: 3.0, z: -16.2 }, objectiveAfter: 'Hop the bumper and ride the rising shuttle to Tier 2.' },
    { id: 'l4_cp2', index: 2, pos: { x: 0, y: 6.0, z: -41.8 }, objectiveAfter: 'Flip Fan Switch A and glide up to Tier 3.' },
    { id: 'l4_cp3', index: 3, pos: { x: 0, y: 9.0, z: -63.8 }, objectiveAfter: 'Cross the two high-altitude rotating gears.' },
    { id: 'l4_cp4', index: 4, pos: { x: 0, y: 9.0, z: -88.8 }, objectiveAfter: 'Press Replay and match the 4-rune memory sequence.' },
    { id: 'l4_cp5', index: 5, pos: { x: 0, y: 9.0, z: -110.8 }, objectiveAfter: 'Cross the pendulum skywalk and ride the updraft to the crown spire.' },
    { id: 'l4_cp6', index: 6, pos: { x: 0, y: 11.0, z: -146.8 }, objectiveAfter: 'Chain the three relay mirrors to energize the north crystal.' },
    { id: 'l4_cp7', index: 7, pos: { x: 0, y: 11.0, z: -170.8 }, objectiveAfter: 'Follow the 4-row safe tile key across the sky gap.' },
    { id: 'l4_cp8', index: 8, pos: { x: 0, y: 11.0, z: -194.2 }, objectiveAfter: 'Cross the frosty bridge (optional ledge to the west) to the summit.' },
    { id: 'l4_cp9', index: 9, pos: { x: 0, y: 11.0, z: -212.2 }, objectiveAfter: 'Weight Summit Plate B and pull Summit Lever B to latch the final bridge.' },
    { id: 'l4_cp10', index: 10, pos: { x: 0, y: 11.0, z: -231.2 }, objectiveAfter: 'Ring the Victory Bell to conquer Sky Foundry!' },
  ],
  coinCaches: [
    { id: 'cc_l4_west', pos: { x: -15.4, y: 12.15, z: -196.4 }, coins: 200, label: 'Cloud Ledge Cache' },
    { id: 'cc_l4_crown', pos: { x: -13.0, y: 14.35, z: -215.4 }, coins: 200, label: 'Cloud Crown Cache' },
  ],
  tutorials: [],
  scenery: [
    { id: 'sc_l4_1', kind: 'lantern_post', pos: { x: -4.4, y: 0, z: 4.4 } },
    { id: 'sc_l4_2', kind: 'lantern_post', pos: { x: 4.4, y: 0, z: 4.4 } },
    { id: 'sc_l4_3', kind: 'gear_machinery', pos: { x: 4.6, y: 0, z: -3.5 }, rotY: -0.5 },
    { id: 'sc_l4_4', kind: 'barrel_cluster', pos: { x: -4.8, y: 3.0, z: -24.5 } },
    { id: 'sc_l4_5', kind: 'anvil_bench', pos: { x: -5.2, y: 6.0, z: -49.5 }, rotY: Math.PI / 2 },
    { id: 'sc_l4_6', kind: 'planter', pos: { x: 4.8, y: 9.0, z: -69.2 } },
    { id: 'sc_l4_7', kind: 'support_truss', pos: { x: -6.4, y: 9.0, z: -89.0 } },
    { id: 'sc_l4_8', kind: 'rope_post', pos: { x: 5.0, y: 9.0, z: -116.0 } },
    { id: 'sc_l4_9', kind: 'gear_machinery', pos: { x: -6.2, y: 11.0, z: -158.0 }, rotY: 0.6 },
    { id: 'sc_l4_10', kind: 'barrel_cluster', pos: { x: 5.4, y: 11.0, z: -175.8 } },
    { id: 'sc_l4_11', kind: 'signpost', pos: { x: 4.8, y: 11.0, z: -199.5 }, rotY: -0.35, text: 'SUMMIT ICE' },
    { id: 'sc_l4_12', kind: 'banner_arch', pos: { x: 0, y: 11.0, z: -233.0 } },
    { id: 'sc_l4_13', kind: 'planter', pos: { x: -4.5, y: 11.0, z: -238.0 } },
    { id: 'sc_l4_14', kind: 'planter', pos: { x: 4.5, y: 11.0, z: -238.0 } },
  ],
  landmarks: [
    { id: 'l4_lm1', kind: 'windmill', pos: { x: -16, y: 2, z: -12 }, scale: 1.5, rotY: 0.3 },
    { id: 'l4_lm2', kind: 'crane', pos: { x: 18, y: 5, z: -42 }, scale: 1.4, rotY: -1.4 },
    { id: 'l4_lm3', kind: 'gear_tower', pos: { x: 18, y: 9, z: -90 }, scale: 1.6, rotY: -0.5 },
    { id: 'l4_lm4', kind: 'chimney', pos: { x: -18, y: 9, z: -136 }, scale: 1.3, rotY: 0 },
    { id: 'l4_lm5', kind: 'windmill', pos: { x: 20, y: 11, z: -184 }, scale: 1.55, rotY: -0.7 },
    { id: 'l4_lm6', kind: 'floating_islet', pos: { x: -24, y: 16, z: -230 }, scale: 2.2, rotY: 1.1 },
  ],
  conduits: [
    { signalId: 'l4_sig_a', symbol: 'circle', points: [{ x: 4.2, y: 6.04, z: -50.2 }, { x: 0, y: 6.04, z: -52.8 }] },
    { signalId: 'l4_sig_mem', symbol: 'diamond', points: [{ x: 0, y: 9.04, z: -96.2 }, { x: 0, y: 9.04, z: -101.8 }] },
    { signalId: 'l4_sig_mir', symbol: 'square', points: [{ x: 0, y: 11.04, z: -160.8 }, { x: 0, y: 11.04, z: -161.8 }] },
    { signalId: 'l4_sig_b', symbol: 'triangle', points: [{ x: 4.2, y: 11.04, z: -218.5 }, { x: 0, y: 11.04, z: -221.2 }] },
  ],
  hints: [
    'Hold Jump briefly inside an updraft fan to climb faster and steer onto Tier 1.',
    'Flip Fan Switch A to power the second turbine; Assist Mode slows sweepers if desired.',
    'Time your leaps across the two high-altitude brass gears.',
    'Spire memory order: Diamond, Circle, Square, then Triangle.',
    'Cross the pendulum skywalk and float up the third updraft fan to the mirror spire.',
    'Point the entry mirror north-east (+X-Z), the east mirror north-west (-X-Z), and the apex mirror straight north (-Z).',
    'Four-row safe path: Square, Triangle, Diamond, then Circle.',
    'Check the west stepping ledge off Checkpoint 8 for a +20 coin cache before crossing the ice.',
    'Drop the heavy crate on Summit Plate B, then pull Summit Lever B—and ride the west fan for the Cloud Crown cache!',
    'Cross the latched bridge and ring the Victory Bell!',
  ],
};

export const LEGACY_SKY_FOUNDRY_LEVELS: Record<string, LevelDef> = {
  'w1-l1': LEGACY_LEVEL_W1_L1,
  'w1-l2': LEVEL_W1_L2,
  'w1-l3': LEVEL_W1_L3,
  'w1-l4': LEVEL_W1_L4,
};

export const PLAYABLE_LEVELS: Record<string, LevelDef> = {
  'w1-l1': LEVEL_W1_L1,
  'w1-l2': HARBOR_W1_L2,
  'w1-l3': HARBOR_W1_L3,
  'w1-l4': HARBOR_W1_L4,
  'w1-l5': HARBOR_W1_L5,
  'w1-l6': HARBOR_W1_L6,
  'w1-l7': HARBOR_W1_L7,
  'w1-l8': HARBOR_W1_L8,
  'w1-l9': HARBOR_W1_L9,
  'w1-l10': HARBOR_W1_L10,
};

export function getLevelDef(levelId: string): LevelDef | null {
  return PLAYABLE_LEVELS[levelId] ?? null;
}
