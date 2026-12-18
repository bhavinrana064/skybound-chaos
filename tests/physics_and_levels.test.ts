import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  ACHIEVEMENTS,
  CHARACTER_TYPES,
  ECONOMY,
  LEVEL_CATALOG,
  OUTFIT_BY_ID,
  OUTFITS,
  PLAYABLE_LEVEL_IDS,
  STARTER_CHARACTER_IDS,
  STARTER_OUTFIT_IDS,
  WORLDS,
} from '../shared/catalog.ts';
import {
  applyItemToLoadout,
  formatCoins,
  loadoutFromLegacyOutfit,
  resolveVisibleCosmetics,
} from '../shared/cosmetics.ts';
import {
  getLevelDef,
  LEGACY_SKY_FOUNDRY_LEVELS,
  LEVEL_W1_L1,
  LEVEL_W1_L2,
  LEVEL_W1_L3,
  LEVEL_W1_L4,
  PLAYABLE_LEVELS,
} from '../shared/levels/skyFoundry.ts';
import {
  addPlayerToWorld,
  buildSnapshot,
  createWorldState,
  markPlayerDisconnected,
  stepWorld,
} from '../shared/physics.ts';
import {
  CRATE_HALF_SIZE,
  DEFAULT_LOADOUT,
  DEFAULT_SETTINGS,
  PLAYER_PHYSICS,
  SIM_DT,
  type LevelDef,
  type PlayerInput,
  type SimEvent,
} from '../shared/types.ts';
import { getSafeTileId, traceMirrorBeam } from '../shared/puzzles.ts';
import { formatCheckpointCounter, formatOnlineStatus, formatSessionStatus } from '../shared/status.ts';
import { mergeSettings, parseClientWsMessage, validateLevel } from '../shared/validation.ts';
import { WORLD_THEMES } from '../shared/worldThemes.ts';

function idleInput(seq: number, overrides: Partial<PlayerInput> = {}): PlayerInput {
  return {
    seq,
    moveX: 0,
    moveZ: 0,
    camYaw: 0,
    jumpPressed: false,
    jumpHeld: false,
    runHeld: false,
    interactPressed: false,
    rotatePressed: false,
    respawnHeld: false,
    ...overrides,
  };
}

function makeSandboxLevel(patch: Partial<LevelDef> = {}): LevelDef {
  return {
    id: 'w1-l1',
    worldId: 'w1',
    code: 'T-1',
    name: 'Sandbox',
    initialObjective: 'Test',
    killY: -10,
    spawn: { x: 0, y: 0.1, z: 0 },
    spawnYaw: 0,
    finish: { pos: { x: 0, y: 0, z: -20 }, radius: 2.0 },
    platforms: [
      { id: 'floor', pos: { x: 0, y: -0.5, z: -10 }, size: { x: 40, y: 1, z: 40 }, style: 'island' },
    ],
    movingPlatforms: [],
    conveyors: [],
    windFans: [],
    seesaws: [],
    crates: [],
    crateResetPads: [],
    plates: [],
    levers: [],
    gates: [],
    sweepers: [],
    checkpoints: [
      { id: 'cp1', index: 1, pos: { x: 0, y: 0, z: -10 }, objectiveAfter: 'Go finish' },
    ],
    coinCaches: [{ id: 'cc1', pos: { x: 6, y: 0.5, z: 0 }, coins: 20, label: 'Test Cache' }],
    tutorials: [],
    landmarks: [],
    conduits: [],
    hints: [],
    ...patch,
  };
}

function runTicks(
  state: ReturnType<typeof createWorldState>,
  level: LevelDef,
  count: number,
  inputFn: (tick: number) => Record<string, PlayerInput>,
): SimEvent[] {
  const all: SimEvent[] = [];
  for (let i = 0; i < count; i++) {
    all.push(...stepWorld(state, level, inputFn(i), SIM_DT));
  }
  return all;
}

test('catalog defines 5 themed worlds, 50 levels, 10 playable (w1-l1..w1-l10), and valid duration/checkpoint progression', () => {
  assert.equal(WORLDS.length, 5);
  assert.deepEqual(
    WORLDS.map((w) => w.name),
    [
      'Harbor & Cargo Docks',
      'Windmill Valley & Highlands',
      'Clockwork & Foundry Factory',
      'Ancient Ruins & Canyon Temples',
      'Skyline Metropolis & Monument Peak',
    ],
  );
  assert.equal(LEVEL_CATALOG.length, 50);
  assert.deepEqual(PLAYABLE_LEVEL_IDS, [
    'w1-l1',
    'w1-l2',
    'w1-l3',
    'w1-l4',
    'w1-l5',
    'w1-l6',
    'w1-l7',
    'w1-l8',
    'w1-l9',
    'w1-l10',
  ]);
  assert.equal(Object.keys(PLAYABLE_LEVELS).length, 10);
  assert.equal(getLevelDef('w2-l1'), null);
  assert.equal(Object.keys(LEGACY_SKY_FOUNDRY_LEVELS).length, 4);
  assert.equal(CHARACTER_TYPES.length, 10);
  assert.equal(STARTER_CHARACTER_IDS.length, 6);
  assert.equal(OUTFITS.length, 59);
  assert.equal(STARTER_OUTFIT_IDS.length, 6);
  assert.equal(ACHIEVEMENTS.length, 10);

  for (const w of WORLDS) {
    assert.ok(WORLD_THEMES[w.id], `Missing theme for ${w.id}`);
    assert.equal(LEVEL_CATALOG.filter((l) => l.worldId === w.id).length, 10);
  }

  const nonPlayable = LEVEL_CATALOG.filter((l) => !l.playable);
  assert.equal(nonPlayable.length, 40);
  for (const entry of nonPlayable) {
    assert.equal(entry.status, 'in_development');
    assert.equal(entry.geometryRef, null);
  }
  const first = LEVEL_CATALOG.find((l) => l.id === 'w1-l1');
  assert.ok(first);
  assert.equal(first.name, 'Pier Entrance');
  assert.equal(first.difficulty, 'Tutorial');
  assert.equal(first.status, 'playable');
  assert.equal(first.plannedCheckpoints, 11);
  assert.ok(first.geometryRef);

  const durationBounds: Record<string, [number, number]> = {
    w1: [6, 11],
    w2: [9, 14],
    w3: [11, 16],
    w4: [13, 18],
    w5: [15, 22],
  };
  for (const entry of LEVEL_CATALOG) {
    const [minM, maxM] = durationBounds[entry.worldId];
    assert.ok(
      entry.estimatedMinutes >= minM && entry.estimatedMinutes <= maxM,
      `${entry.id} estimatedMinutes=${entry.estimatedMinutes} outside [${minM}, ${maxM}]`,
    );
    assert.ok(
      entry.plannedCheckpoints >= 10 && entry.plannedCheckpoints <= 12,
      `${entry.id} plannedCheckpoints=${entry.plannedCheckpoints} should be within [10, 12]`,
    );
    assert.ok(entry.puzzleFocus.length > 4);
    assert.ok(entry.gateConditions.branchA.label.length > 0);
    assert.ok(entry.gateConditions.branchB.label.length > 0);
  }

  // Bloom setting merges cleanly
  assert.equal(mergeSettings(DEFAULT_SETTINGS, { bloom: false }).bloom, false);
  assert.equal(mergeSettings(DEFAULT_SETTINGS, { bloom: true }).bloom, true);
  assert.equal(mergeSettings(DEFAULT_SETTINGS, { bloom: 'yes' }).bloom, DEFAULT_SETTINGS.bloom);
});

test('Level 1-1 Pier Entrance passes validation with 11 checkpoints, 2 caches, and 2 crates', () => {
  const res = validateLevel(LEVEL_W1_L1);
  assert.equal(res.valid, true, `w1-l1 failed validation: ${res.errors.join('; ')}`);
  assert.equal(res.errors.length, 0);
  assert.equal(res.warnings.length, 0, `Unexpected w1-l1 warnings: ${res.warnings.join('; ')}`);
  assert.equal(LEVEL_W1_L1.name, 'Pier Entrance');
  assert.equal(LEVEL_W1_L1.checkpoints.length, 11);
  assert.equal(LEVEL_W1_L1.coinCaches.length, 2);
  assert.equal(LEVEL_W1_L1.crates.length, 2);

  // Preserved legacy levels still parse & validate cleanly
  for (const lvl of [LEVEL_W1_L2, LEVEL_W1_L3, LEVEL_W1_L4]) {
    const lr = validateLevel(lvl);
    assert.equal(lr.valid, true, `Legacy ${lvl.id} failed validation: ${lr.errors.join('; ')}`);
  }

  const invalidW2 = makeSandboxLevel({ id: 'w2-l1', worldId: 'w2' });
  const w2Res = validateLevel(invalidW2);
  assert.equal(w2Res.valid, false, 'Worlds 2-5 levels with fewer than 10 checkpoints must fail validation');
});

test('Level 1-1 Pier Entrance mechanics: idle survival, dual-lock hub gate, vertical crane hoist, seesaw tilt, reset pad, and CP1-CP11 finish', () => {
  const world = createWorldState(LEVEL_W1_L1);
  const p = addPlayerToWorld(world, LEVEL_W1_L1, {
    id: 'p1',
    displayName: 'HarborTester',
    characterType: 'bean',
    color: '#e85d4a',
    outfitId: 'starter_badge',
  });

  // 1. Idle survival on starting pier
  runTicks(world, LEVEL_W1_L1, 60, (i) => ({ p1: idleInput(i) }));
  assert.equal(p.grounded, true);
  assert.ok(Math.abs(p.y) < 0.05, `Expected grounded near y=0, got ${p.y}`);
  assert.equal(p.falls, 0);

  // 2. Twin-Lock Harbor Gate requires BOTH Key Cube A and Crane Winch B
  const gate = world.gates.gate_harbor_main;
  assert.equal(gate.open, false);

  // Place ONLY Key Cube on plate_lock_a -> must remain closed
  const plateA = LEVEL_W1_L1.plates.find((pl) => pl.id === 'plate_lock_a')!;
  const keyCube = world.crates.crate_key_cube;
  keyCube.x = plateA.pos.x;
  keyCube.z = plateA.pos.z;
  keyCube.y = plateA.pos.y + CRATE_HALF_SIZE;
  runTicks(world, LEVEL_W1_L1, 10, (i) => ({ p1: idleInput(100 + i) }));
  assert.equal(world.plates.plate_lock_a.pressed, true);
  assert.equal(gate.open, false, 'Gate must stay closed with only Lock A active');

  // Remove Key Cube and pull ONLY Crane Winch B -> must remain closed
  keyCube.x = -23.2;
  keyCube.z = -46.8;
  const leverB = LEVEL_W1_L1.levers.find((lv) => lv.id === 'lever_lock_b')!;
  p.x = leverB.pos.x;
  p.y = leverB.pos.y;
  p.z = leverB.pos.z + 1.0;
  runTicks(world, LEVEL_W1_L1, 5, (i) => ({ p1: idleInput(120 + i, { interactPressed: i === 2 }) }));
  assert.equal(world.plates.plate_lock_a.pressed, false);
  assert.equal(world.levers.lever_lock_b.active, true);
  assert.equal(gate.open, false, 'Gate must stay closed with only Lock B active');

  // Now put Key Cube back on plate_lock_a with lever B active -> gate opens and stays latched
  keyCube.x = plateA.pos.x;
  keyCube.z = plateA.pos.z;
  keyCube.y = plateA.pos.y + CRATE_HALF_SIZE;
  runTicks(world, LEVEL_W1_L1, 90, (i) => ({ p1: idleInput(140 + i) }));
  assert.equal(gate.open, true, 'Gate must open when both locks are active');
  assert.equal(gate.latchedOpen, true);
  assert.ok(gate.progress > 0.85);

  // Use Key Cube reset pad -> Key Cube returns to West Yard spawn, gate remains latched open
  const rp = LEVEL_W1_L1.crateResetPads.find((r) => r.id === 'rp_key_cube')!;
  p.x = rp.pos.x;
  p.y = rp.pos.y;
  p.z = rp.pos.z;
  runTicks(world, LEVEL_W1_L1, 2, (i) => ({ p1: idleInput(240 + i, { interactPressed: i === 0 }) }));
  const keyDef = LEVEL_W1_L1.crates.find((c) => c.id === 'crate_key_cube')!;
  assert.ok(Math.hypot(keyCube.x - keyDef.spawn.x, keyCube.z - keyDef.spawn.z) < 0.05);
  assert.equal(gate.open, true, 'Latched gate must stay open after Key Cube reset');

  // 3. Vertical crane hoist moves strictly along Y (constant X and Z)
  const hoist = world.movingPlatforms.mp_east_crane_hoist;
  const startX = hoist.x;
  const startZ = hoist.z;
  let minY = hoist.y;
  let maxY = hoist.y;
  for (let i = 0; i < 240; i++) {
    stepWorld(world, LEVEL_W1_L1, { p1: idleInput(300 + i) }, SIM_DT);
    assert.ok(Math.abs(hoist.x - startX) < 1e-6, 'Crane hoist X must remain constant');
    assert.ok(Math.abs(hoist.z - startZ) < 1e-6, 'Crane hoist Z must remain constant');
    minY = Math.min(minY, hoist.y);
    maxY = Math.max(maxY, hoist.y);
  }
  assert.ok(maxY - minY > 2.5, `Crane hoist must travel vertically, deltaY=${(maxY - minY).toFixed(2)}`);

  // 4. Seesaw tilts downward under weight on +Z end and opposite on -Z end
  const ssDef = LEVEL_W1_L1.seesaws.find((s) => s.id === 'ss_channel')!;
  p.x = ssDef.pivot.x;
  p.z = ssDef.pivot.z + 2.8;
  p.y = ssDef.pivot.y + ssDef.thickness / 2 + 0.05;
  p.vx = p.vy = p.vz = 0;
  runTicks(world, LEVEL_W1_L1, 40, (i) => ({ p1: idleInput(600 + i) }));
  const anglePos = world.seesaws.ss_channel.angle;
  assert.ok(anglePos < -0.02, `Expected negative angle when standing on +Z end, got ${anglePos}`);
  p.z = ssDef.pivot.z - 2.8;
  p.y = ssDef.pivot.y + ssDef.thickness / 2 + 0.6;
  p.vx = p.vy = p.vz = 0;
  runTicks(world, LEVEL_W1_L1, 75, (i) => ({ p1: idleInput(660 + i) }));
  const angleNeg = world.seesaws.ss_channel.angle;
  assert.ok(angleNeg > 0.02, `Expected positive angle when standing on -Z end, got ${angleNeg}`);

  // 5. Sequential CP1..CP11 activation and finish trigger
  for (const cp of LEVEL_W1_L1.checkpoints) {
    p.x = cp.pos.x;
    p.y = cp.pos.y + 0.05;
    p.z = cp.pos.z;
    p.vx = p.vy = p.vz = 0;
    runTicks(world, LEVEL_W1_L1, 4, (i) => ({ p1: idleInput(800 + cp.index * 10 + i) }));
    assert.equal(world.currentCheckpointIndex, cp.index, `Checkpoint ${cp.index} should activate`);
  }
  assert.equal(world.reachedCheckpoints.length, 11);

  p.x = LEVEL_W1_L1.finish.pos.x;
  p.y = LEVEL_W1_L1.finish.pos.y + 0.05;
  p.z = LEVEL_W1_L1.finish.pos.z;
  const finEvs = runTicks(world, LEVEL_W1_L1, 5, (i) => ({ p1: idleInput(1000 + i) }));
  assert.ok(finEvs.some((e) => e.type === 'level_complete'), 'Finish arch should trigger level_complete');
  assert.equal(world.completed, true);

  // 6. Windmill wheel in assets/props.ts explicitly rotates vertically around Z axis
  const propsSrc = fs.readFileSync(path.resolve('assets/props.ts'), 'utf8');
  assert.match(propsSrc, /wheel\.userData\s*=\s*\{\s*spinAxis:\s*'z'/);
});

test('player moves forward, respects coyote time, jump buffer, and does not repeat-jump on held key', () => {
  const level = makeSandboxLevel({
    platforms: [{ id: 'ledge', pos: { x: 0, y: -0.5, z: 0 }, size: { x: 6, y: 1, z: 4 }, style: 'island' }],
  });
  const world = createWorldState(level);
  const p = addPlayerToWorld(world, level, {
    id: 'p1',
    displayName: 'One',
    characterType: 'bean',
    color: '#e85d4a',
    outfitId: 'starter_badge',
  });

  // Settle on ledge
  runTicks(world, level, 10, (i) => ({ p1: idleInput(i) }));
  assert.equal(p.grounded, true);

  // Hold jump across 80 ticks: should only trigger 1 jump event
  const jumpEvents = runTicks(world, level, 80, (i) => ({
    p1: idleInput(10 + i, { jumpPressed: i === 0, jumpHeld: true }),
  })).filter((e) => e.type === 'jump');
  assert.equal(jumpEvents.length, 1);

  // Land again and walk forward off ledge (ledge ends at z = -2)
  runTicks(world, level, 20, (i) => ({ p1: idleInput(100 + i) }));
  p.x = 0;
  p.z = -2.38;
  p.y = 0;
  p.vz = -6.0;
  p.grounded = true;
  p.coyoteTimer = PLAYER_PHYSICS.coyoteTime;
  // Walk off for 3 ticks (0.05s < 0.12s coyoteTime); ledge ends at z = -2.0, player radius = 0.42
  runTicks(world, level, 3, (i) => ({ p1: idleInput(200 + i, { moveZ: 1, runHeld: true }) }));
  assert.equal(p.grounded, false);
  const coyoteEvs = runTicks(world, level, 2, (i) => ({
    p1: idleInput(210 + i, { jumpPressed: i === 0, jumpHeld: true }),
  }));
  assert.ok(coyoteEvs.some((e) => e.type === 'jump'), 'Coyote jump should succeed shortly after leaving ledge');
  assert.ok(p.vy > 4);
});

test('crate grab uses single-carrier lock, drop works, fall triggers respawn, reset pad restores crates', () => {
  const level = makeSandboxLevel({
    crates: [{ id: 'c1', spawn: { x: 1.0, y: CRATE_HALF_SIZE, z: 0 }, kind: 'wood' }],
    crateResetPads: [{ id: 'rp1', pos: { x: -4.0, y: 0, z: 0 }, crateIds: ['c1'], label: 'Test Crates' }],
  });
  const world = createWorldState(level);
  const p1 = addPlayerToWorld(world, level, {
    id: 'p1',
    displayName: 'One',
    characterType: 'bean',
    color: '#e85d4a',
    outfitId: 'starter_badge',
  });
  const p2 = addPlayerToWorld(world, level, {
    id: 'p2',
    displayName: 'Two',
    characterType: 'gearbit',
    color: '#2aa69a',
    outfitId: 'starter_badge',
  });
  p1.x = 0.2;
  p1.z = 0;
  p2.x = 1.6;
  p2.z = 0;

  runTicks(world, level, 5, (i) => ({ p1: idleInput(i), p2: idleInput(i) }));

  // p1 grabs crate
  runTicks(world, level, 1, () => ({
    p1: idleInput(10, { interactPressed: true }),
    p2: idleInput(10),
  }));
  assert.equal(p1.carryingCrateId, 'c1');
  assert.equal(world.crates.c1.carriedBy, 'p1');

  // p2 tries to steal the same crate — must fail
  runTicks(world, level, 1, () => ({
    p1: idleInput(11),
    p2: idleInput(11, { interactPressed: true }),
  }));
  assert.equal(world.crates.c1.carriedBy, 'p1');
  assert.equal(p2.carryingCrateId, null);

  // p1 disconnects — crate is released
  markPlayerDisconnected(world, 'p1');
  assert.equal(world.crates.c1.carriedBy, null);
  assert.equal(p1.carryingCrateId, null);
  p1.connected = true;

  // Move crate away and press reset pad
  world.crates.c1.x = 12;
  world.crates.c1.z = 12;
  p1.x = -4.0;
  p1.z = 0;
  runTicks(world, level, 1, () => ({ p1: idleInput(12, { interactPressed: true }) }));
  assert.ok(Math.abs(world.crates.c1.x - 1.0) < 0.01);

  // Drop crate into void -> auto respawns
  world.crates.c1.y = level.killY - 5;
  runTicks(world, level, 180, (i) => ({ p1: idleInput(20 + i) }));
  assert.ok(world.crates.c1.y >= 0, 'Fallen crate should respawn above floor');
});

test('pressure plate, timed lever, gate latching, seesaw, conveyor, wind fan, and sweeper work', () => {
  const level = makeSandboxLevel({
    platforms: [{ id: 'floor', pos: { x: 0, y: -0.5, z: 0 }, size: { x: 30, y: 1, z: 30 }, style: 'island' }],
    crates: [{ id: 'c1', spawn: { x: -5, y: CRATE_HALF_SIZE, z: 0 }, kind: 'wood' }],
    plates: [{ id: 'pl1', pos: { x: -5, y: 0, z: 0 }, radius: 1.3, signalId: 's1', symbol: 'circle', label: 'A' }],
    levers: [{ id: 'lv1', pos: { x: -2, y: 0, z: 0 }, signalId: 's1', symbol: 'circle', latchSeconds: 8, label: 'L' }],
    gates: [
      {
        id: 'g1',
        kind: 'bridge',
        pos: { x: 0, y: 0, z: -18 },
        size: { x: 4, y: 0.5, z: 4 },
        signalId: 's1',
        symbol: 'circle',
        requiredCount: 2,
        stayOpenOnceSolved: true,
        hint: 'h',
      },
    ],
    seesaws: [{ id: 'ss1', pivot: { x: 5, y: 0.5, z: 0 }, length: 8, width: 3, thickness: 0.3, axis: 'z', maxAngleRad: 0.3 }],
    conveyors: [{ id: 'cv1', pos: { x: 0, y: 0.1, z: 5 }, size: { x: 8, y: 0.3, z: 3 }, dirX: 1, dirZ: 0, speed: 5 }],
    windFans: [{ id: 'fn1', pos: { x: 10, y: 0, z: 0 }, radius: 2.5, height: 10, liftAccel: 48 }],
    sweepers: [{ id: 'sw1', pivot: { x: 0, y: 0.6, z: -6 }, armLength: 4, armRadius: 0.5, angularSpeed: 2, knockback: 12 }],
  });

  const world = createWorldState(level);
  const p = addPlayerToWorld(world, level, {
    id: 'p1',
    displayName: 'One',
    characterType: 'sprout',
    color: '#63b34d',
    outfitId: 'starter_badge',
  });

  // Crate sits on plate; pull lever to open 2-signal latched bridge
  p.x = -2;
  p.z = 0;
  runTicks(world, level, 5, (i) => ({ p1: idleInput(i, { interactPressed: i === 2 }) }));
  assert.equal(world.plates.pl1.pressed, true);
  assert.equal(world.levers.lv1.active, true);
  assert.equal(world.gates.g1.open, true);
  runTicks(world, level, 90, (i) => ({ p1: idleInput(10 + i) }));
  assert.ok(world.gates.g1.progress > 0.9, 'Bridge should finish extending');

  // Remove crate -> latched gate remains open
  world.crates.c1.x = 12;
  runTicks(world, level, 10, (i) => ({ p1: idleInput(100 + i) }));
  assert.equal(world.gates.g1.open, true);

  // Seesaw tilts when player stands on +Z end
  p.x = 5;
  p.z = 2.8;
  p.y = 0.8;
  p.vx = 0;
  p.vz = 0;
  runTicks(world, level, 45, (i) => ({ p1: idleInput(120 + i) }));
  assert.ok(Math.abs(world.seesaws.ss1.angle) > 0.03, `Expected seesaw to tilt, got ${world.seesaws.ss1.angle}`);

  // Conveyor pushes player in +X
  p.x = -1;
  p.z = 5;
  p.y = 0.35;
  p.vx = 0;
  p.vz = 0;
  runTicks(world, level, 30, (i) => ({ p1: idleInput(200 + i) }));
  assert.ok(p.x > -0.2, `Expected conveyor to move player +X, got ${p.x}`);

  // Wind fan lifts player upward
  p.x = 10;
  p.z = 0;
  p.y = 0.5;
  p.vy = 0;
  runTicks(world, level, 35, (i) => ({ p1: idleInput(240 + i, { jumpHeld: true }) }));
  assert.ok(p.y > 2.0, `Expected wind fan to lift player, got y=${p.y}`);

  // Sweeper rotates continuously
  const snap = buildSnapshot(world);
  assert.ok(snap.sweepers[0].angle > 1.0);
});

test('hold-R respawn ignores brief tap and triggers after respawnHoldSeconds', () => {
  const level = makeSandboxLevel();
  const world = createWorldState(level);
  const p = addPlayerToWorld(world, level, {
    id: 'p1',
    displayName: 'One',
    characterType: 'jelly',
    color: '#3b82d6',
    outfitId: 'starter_badge',
  });
  p.x = 8;
  p.z = -4;

  // Brief tap (5 ticks = 0.08s) must not respawn
  runTicks(world, level, 5, (i) => ({ p1: idleInput(i, { respawnHeld: true }) }));
  runTicks(world, level, 2, (i) => ({ p1: idleInput(10 + i, { respawnHeld: false }) }));
  assert.ok(p.x > 7);

  // Full hold (~50 ticks = 0.83s > 0.65s) respawns to start
  const evs = runTicks(world, level, 50, (i) => ({ p1: idleInput(20 + i, { respawnHeld: true }) }));
  assert.ok(evs.some((e) => e.type === 'manual_respawn'));
  assert.ok(Math.abs(p.x - level.spawn.x) < 0.2);
});

test('checkpoint, optional coin cache, and level completion fire once each', () => {
  const level = makeSandboxLevel();
  const world = createWorldState(level);
  const p = addPlayerToWorld(world, level, {
    id: 'p1',
    displayName: 'One',
    characterType: 'bean',
    color: '#e85d4a',
    outfitId: 'starter_badge',
  });

  // Coin cache
  p.x = 6;
  p.z = 0;
  const cacheEvs = runTicks(world, level, 10, (i) => ({ p1: idleInput(i) })).filter((e) => e.type === 'coin_cache');
  assert.equal(cacheEvs.length, 1);

  // Checkpoint
  p.x = 0;
  p.z = -10;
  const cpEvs = runTicks(world, level, 10, (i) => ({ p1: idleInput(20 + i) })).filter((e) => e.type === 'checkpoint');
  assert.equal(cpEvs.length, 1);
  assert.equal(world.currentCheckpointIndex, 1);

  // Finish
  p.x = 0;
  p.z = -20;
  const finEvs = runTicks(world, level, 10, (i) => ({ p1: idleInput(40 + i) })).filter(
    (e) => e.type === 'level_complete',
  );
  assert.equal(finEvs.length, 1);
  assert.equal(world.completed, true);
});

test('WS message validator rejects forged reward messages and oversized/NaN payloads', () => {
  assert.equal(parseClientWsMessage({ type: 'grant_coins', amount: 9999 }), null);
  assert.equal(parseClientWsMessage({ type: 'room:create', mode: 'solo', levelId: 'w5-l10' }), null);
  assert.equal(parseClientWsMessage({ type: 'room:join', roomCode: 'BAD!' }), null);
  assert.equal(
    parseClientWsMessage({
      type: 'input',
      input: { seq: 1, moveX: Number.NaN, moveZ: 0, camYaw: 0 },
    }),
    null,
  );
  assert.notEqual(parseClientWsMessage({ type: 'room:create', mode: 'solo', levelId: 'w1-l1' }), null);
});

test('session status formatting never mixes Solo with Reconnecting and formats checkpoint counter cleanly', () => {
  assert.equal(
    formatSessionStatus({ isSolo: true, connState: 'connected', rttMs: 28, authenticated: true }).combinedLabel,
    'Solo',
  );
  for (const connState of ['connecting', 'reconnecting', 'disconnected'] as const) {
    const solo = formatSessionStatus({ isSolo: true, connState, rttMs: null, authenticated: false });
    assert.equal(solo.combinedLabel, 'Offline Solo');
    assert.equal(solo.isOfflineSolo, true);
    assert.ok(!solo.combinedLabel.toLowerCase().includes('reconnect'));
  }
  assert.equal(
    formatSessionStatus({ isSolo: false, connState: 'connecting', rttMs: null, authenticated: false }).combinedLabel,
    'Online · Connecting',
  );
  assert.equal(
    formatSessionStatus({ isSolo: false, connState: 'connected', rttMs: 24.4, authenticated: true }).combinedLabel,
    'Online · Connected · 24 ms',
  );
  assert.equal(
    formatSessionStatus({ isSolo: false, connState: 'reconnecting', rttMs: null, authenticated: true }).combinedLabel,
    'Online · Reconnecting',
  );
  assert.equal(
    formatSessionStatus({ isSolo: false, connState: 'disconnected', rttMs: null, authenticated: false }).combinedLabel,
    'Online · Disconnected',
  );

  assert.equal(formatOnlineStatus('connected', 18).label, 'Connected · 18 ms');
  assert.equal(formatOnlineStatus('disconnected', null).label, 'Disconnected');
  assert.equal(formatCheckpointCounter(0, 10), 'Checkpoint 0/10');
  assert.equal(formatCheckpointCounter(3, 10), 'Checkpoint 3/10');
  assert.equal(formatCheckpointCounter(99, 10), 'Checkpoint 10/10');
});

test('wooden-log bridge supports grab, rotate, safe mismatch feedback, snap-and-walk, disconnect drop, respawn, and reset pad', () => {
  const level = makeSandboxLevel({
    platforms: [
      { id: 'south', pos: { x: 0, y: -0.5, z: 0 }, size: { x: 14, y: 1, z: 6 }, style: 'island' },
      { id: 'north', pos: { x: 0, y: -0.5, z: -12 }, size: { x: 14, y: 1, z: 6 }, style: 'island' },
    ],
    logs: [
      { id: 'l1', spawn: { x: -1.5, y: 0.35, z: 0 }, length: 4.4, radius: 0.35, notchMark: 1, initialYawQuarter: 1 },
      { id: 'l2', spawn: { x: 2.0, y: 0.35, z: 0 }, length: 4.4, radius: 0.35, notchMark: 2, initialYawQuarter: 0 },
    ],
    logSlots: [
      {
        id: 's1',
        pos: { x: 0, y: 0, z: -6 },
        length: 6,
        width: 2.6,
        axis: 'z',
        requiredNotch: 1,
        bridgeGroupId: 'bg1',
        signalId: 'bridge_sig',
        symbol: 'circle',
        label: 'Slot I',
      },
    ],
    logResetPads: [{ id: 'lrp1', pos: { x: 5, y: 0, z: 0 }, logIds: ['l1', 'l2'], label: 'Reset Logs' }],
  });
  const world = createWorldState(level);
  const p = addPlayerToWorld(world, level, {
    id: 'p1',
    displayName: 'Builder',
    characterType: 'fox',
    color: '#e85d4a',
    outfitId: 'starter_badge',
  });
  runTicks(world, level, 5, (i) => ({ p1: idleInput(i) }));

  // Grab l1 and drop near slot with wrong rotation (yawQuarter 1 vs axis 'z')
  p.x = -1.2;
  p.z = 0;
  p.yaw = 0;
  const grabEvs = runTicks(world, level, 1, () => ({ p1: idleInput(10, { interactPressed: true }) }));
  assert.ok(grabEvs.some((e) => e.type === 'log_grab' && e.logId === 'l1'));
  assert.equal(p.carryingLogId, 'l1');

  p.x = 0;
  p.z = -1.6;
  p.yaw = 0;
  const rotMismatch = runTicks(world, level, 1, () => ({ p1: idleInput(11, { interactPressed: true }) }));
  assert.ok(rotMismatch.some((e) => e.type === 'log_mismatch' && e.reason === 'rotation'));
  assert.equal(world.logs.l1.seatedSlotId, null);
  assert.ok(world.logs.l1.z > -2.5, 'Mismatched log stays on safe footing');

  // Test notch mismatch with l2 (notch 2 into notch-1 slot)
  runTicks(world, level, 10, (i) => ({ p1: idleInput(20 + i) }));
  world.logs.l1.x = -5;
  world.logs.l1.z = 0;
  p.x = world.logs.l2.x;
  p.z = world.logs.l2.z + 0.5;
  p.yaw = 0;
  runTicks(world, level, 1, () => ({ p1: idleInput(40, { interactPressed: true }) }));
  assert.equal(p.carryingLogId, 'l2');

  // Disconnect releases carried log safely
  markPlayerDisconnected(world, 'p1', undefined, level);
  assert.equal(p.carryingLogId, null);
  assert.equal(world.logs.l2.carriedBy, null);
  p.connected = true;

  // Re-grab l2 and drop into slot I -> notch mismatch
  p.x = world.logs.l2.x;
  p.z = world.logs.l2.z + 0.4;
  runTicks(world, level, 1, () => ({ p1: idleInput(41, { interactPressed: true }) }));
  assert.equal(p.carryingLogId, 'l2');
  p.x = 0;
  p.z = -1.6;
  p.yaw = 0;
  const notchMismatch = runTicks(world, level, 1, () => ({ p1: idleInput(42, { interactPressed: true }) }));
  assert.ok(notchMismatch.some((e) => e.type === 'log_mismatch' && e.reason === 'notch'));

  // Grab l1, rotate 90 degrees to align along Z, and snap into slot I
  world.logs.l2.x = 4;
  world.logs.l2.z = 1;
  world.logs.l1.x = -3;
  world.logs.l1.z = 0;
  world.logs.l1.y = 0.35;
  p.x = -3;
  p.z = 0.4;
  runTicks(world, level, 1, () => ({ p1: idleInput(50, { interactPressed: true }) }));
  assert.equal(p.carryingLogId, 'l1');
  const rotEvs = runTicks(world, level, 1, () => ({ p1: idleInput(51, { rotatePressed: true }) }));
  assert.ok(rotEvs.some((e) => e.type === 'log_rotate' && e.logId === 'l1'));
  assert.equal(world.logs.l1.yawQuarter % 2, 0);

  p.x = 0;
  p.z = -1.6;
  p.yaw = 0;
  const snapEvs = runTicks(world, level, 2, (i) => ({ p1: idleInput(60 + i, { interactPressed: i === 0 }) }));
  assert.ok(snapEvs.some((e) => e.type === 'log_placed' && e.slotId === 's1'));
  assert.ok(snapEvs.some((e) => e.type === 'log_bridge_complete' && e.bridgeGroupId === 'bg1'));
  assert.equal(world.logs.l1.seatedSlotId, 's1');
  assert.ok((world.signals.bridge_sig ?? 0) >= 1);

  // Seated log is a solid walkable surface over the gap
  p.x = 0;
  p.z = -6;
  p.y = 0.1;
  p.vy = 0;
  runTicks(world, level, 30, (i) => ({ p1: idleInput(70 + i) }));
  assert.equal(p.grounded, true);
  assert.ok(p.y > -0.2);

  // Reset pad returns displaced unseated l2 to spawn (without pulling seated l1)
  p.x = 5;
  p.z = 0;
  p.y = 0.05;
  runTicks(world, level, 1, () => ({ p1: idleInput(120, { interactPressed: true }) }));
  assert.ok(Math.abs(world.logs.l2.x - 2.0) < 0.1);
  assert.equal(world.logs.l1.seatedSlotId, 's1');

  // Unseated log dropped into void auto-respawns
  world.logs.l2.y = level.killY - 4;
  runTicks(world, level, 90, (i) => ({ p1: idleInput(130 + i) }));
  assert.ok(world.logs.l2.y >= 0, 'Fallen log should auto-respawn');
});

test('sequence puzzle (order & memory replay), mirror beam relay, and safe-tile crossing work', () => {
  const level = makeSandboxLevel({
    platforms: [{ id: 'floor', pos: { x: 0, y: -0.5, z: -2 }, size: { x: 30, y: 1, z: 12 }, style: 'island' }],
    sequencePuzzles: [
      {
        id: 'sq_ord',
        mode: 'order',
        pedestals: [
          { id: 'ped_a', pos: { x: -8, y: 0, z: 0 }, symbol: 'circle', label: 'A' },
          { id: 'ped_b', pos: { x: -5, y: 0, z: 0 }, symbol: 'triangle', label: 'B' },
        ],
        sequence: ['circle', 'triangle'],
        muralPos: { x: -6.5, y: 1.5, z: -3 },
        muralYaw: 0,
        signalId: 'sig_ord',
        symbol: 'circle',
        label: 'Order Lock',
      },
      {
        id: 'sq_mem',
        mode: 'memory',
        pedestals: [{ id: 'ped_m', pos: { x: -8, y: 0, z: 3 }, symbol: 'square', label: 'M' }],
        sequence: ['square'],
        muralPos: { x: -6.5, y: 1.5, z: 2 },
        muralYaw: 0,
        replayPadPos: { x: -5, y: 0, z: 3 },
        signalId: 'sig_mem',
        symbol: 'square',
        label: 'Memory Lock',
      },
    ],
    mirrorPuzzles: [
      {
        id: 'mp1',
        emitterPos: { x: -4, y: 1, z: -5 },
        emitterDirIndex: 2, // +X
        mirrors: [{ id: 'm1', pos: { x: 0, y: 1, z: -5 }, initialDirIndex: 0, label: 'M1' }],
        receiverPos: { x: 4, y: 1, z: -9 }, // 45-degree diagonal (+X, -Z) = dir 1
        maxRange: 20,
        signalId: 'sig_mir',
        symbol: 'diamond',
        label: 'Sun Lens',
      },
    ],
    safePaths: [
      {
        id: 'sp1',
        origin: { x: 8, y: 0, z: -10 },
        rows: 1,
        cols: 2,
        tileSize: 2.0,
        gap: 0.4,
        dirZ: -1,
        safePattern: ['circle'],
        rowSymbols: [['circle', 'triangle']],
        muralPos: { x: 8, y: 1.5, z: -7 },
        muralYaw: 0,
        label: 'Safe Span',
      },
    ],
  });
  const world = createWorldState(level);
  const p = addPlayerToWorld(world, level, {
    id: 'p1',
    displayName: 'Solver',
    characterType: 'penguin',
    color: '#3b82d6',
    outfitId: 'starter_badge',
  });
  runTicks(world, level, 5, (i) => ({ p1: idleInput(i) }));

  // Wrong pedestal first -> reset
  p.x = -5;
  p.z = 0;
  const resetEvs = runTicks(world, level, 1, () => ({ p1: idleInput(10, { interactPressed: true }) }));
  assert.ok(resetEvs.some((e) => e.type === 'sequence_reset'));
  assert.equal(world.sequences.sq_ord.progress, 0);

  // Correct order -> step then solved
  p.x = -8;
  p.z = 0;
  const stepEvs = runTicks(world, level, 1, () => ({ p1: idleInput(11, { interactPressed: true }) }));
  assert.ok(stepEvs.some((e) => e.type === 'sequence_step'));
  p.x = -5;
  p.z = 0;
  const solveEvs = runTicks(world, level, 2, (i) => ({ p1: idleInput(12 + i, { interactPressed: i === 0 }) }));
  assert.ok(solveEvs.some((e) => e.type === 'sequence_solved'));
  assert.ok((world.signals.sig_ord ?? 0) >= 1);

  // Memory replay pad activates playback
  p.x = -5;
  p.z = 3;
  const repEvs = runTicks(world, level, 1, () => ({ p1: idleInput(20, { interactPressed: true }) }));
  assert.ok(repEvs.some((e) => e.type === 'sequence_replay'));
  assert.equal(world.sequences.sq_mem.replayActive, true);

  // Mirror ray-trace & 45-degree rotation solve
  assert.equal(world.mirrors.mp1.solved, false);
  assert.equal(traceMirrorBeam(level.mirrorPuzzles![0], { m1: 1 }).solved, true);
  p.x = 0;
  p.z = -5;
  const mirEvs = runTicks(world, level, 2, (i) => ({ p1: idleInput(30 + i, { interactPressed: i === 0 }) }));
  assert.ok(mirEvs.some((e) => e.type === 'mirror_rotate' && e.dirIndex === 1));
  assert.ok(mirEvs.some((e) => e.type === 'mirror_solved'));
  assert.equal(world.mirrors.mp1.solved, true);
  assert.ok((world.signals.sig_mir ?? 0) >= 1);

  // Safe tile lights up; decoy tile shakes, drops, and respawns
  const safeId = getSafeTileId('sp1', 0, 0);
  const badId = getSafeTileId('sp1', 0, 1);
  p.x = world.safeTiles[safeId].x;
  p.z = world.safeTiles[safeId].z;
  p.y = 0.05;
  runTicks(world, level, 6, (i) => ({ p1: idleInput(40 + i) }));
  assert.equal(world.safeTiles[safeId].status, 'lit');

  p.x = world.safeTiles[badId].x;
  p.z = world.safeTiles[badId].z;
  p.y = 0.05;
  runTicks(world, level, 5, (i) => ({ p1: idleInput(50 + i) }));
  assert.equal(world.safeTiles[badId].status, 'shaking');
  // Move player off while waiting for decoy to drop & respawn
  p.x = 0;
  p.z = 0;
  p.y = 0.05;
  const dropEvs = runTicks(world, level, 70, (i) => ({ p1: idleInput(60 + i) }));
  assert.ok(dropEvs.some((e) => e.type === 'safe_tile_drop' && e.tileId === badId));
  assert.equal(world.safeTiles[badId].status, 'dropped');
  runTicks(world, level, 180, (i) => ({ p1: idleInput(140 + i) }));
  assert.equal(world.safeTiles[badId].status, 'solid');
});

test('pendulum knocks players back and rotating gear platform carries standing players', () => {
  const level = makeSandboxLevel({
    platforms: [{ id: 'floor', pos: { x: 0, y: -0.5, z: -6 }, size: { x: 10, y: 1, z: 10 }, style: 'island' }],
    pendulums: [
      { id: 'pd1', pivot: { x: 0, y: 3.0, z: -6 }, length: 2.3, bobRadius: 0.9, axis: 'x', maxAngleRad: 0.85, speed: 3.0, knockback: 11 },
    ],
    rotatingPlatforms: [
      { id: 'rp1', pos: { x: 12, y: -0.25, z: 0 }, radius: 3.2, thickness: 0.5, angularSpeed: 1.5, style: 'gear' },
    ],
  });
  const world = createWorldState(level);
  const p = addPlayerToWorld(world, level, {
    id: 'p1',
    displayName: 'Dodger',
    characterType: 'drake',
    color: '#9b59b6',
    outfitId: 'starter_badge',
  });
  p.x = 0;
  p.z = -6;
  p.y = 0.05;
  const hitEvs = runTicks(world, level, 90, (i) => ({ p1: idleInput(i) }));
  assert.ok(hitEvs.some((e) => e.type === 'pendulum_hit'), 'Pendulum should strike player standing in arc');

  // Stand on rotating gear 2m east of center and verify orbital carry
  p.x = 14;
  p.z = 0;
  p.y = 0.05;
  p.vx = 0;
  p.vy = 0;
  p.vz = 0;
  runTicks(world, level, 30, (i) => ({ p1: idleInput(100 + i) }));
  assert.equal(p.grounded, true);
  assert.ok(Math.hypot(p.x - 14, p.z) > 0.5, 'Rotating platform should carry player along arc');
});

test('all 10 character types have identical jump apex and run distance (strictly cosmetic)', () => {
  const level = makeSandboxLevel();
  const results: Array<{ id: string; maxY: number; finalZ: number }> = [];
  for (const ch of CHARACTER_TYPES) {
    const world = createWorldState(level);
    const p = addPlayerToWorld(world, level, {
      id: 'p1',
      displayName: ch.name,
      characterType: ch.id,
      color: ch.accentColor,
      outfitId: 'starter_badge',
    });
    runTicks(world, level, 5, (i) => ({ p1: idleInput(i) }));
    let maxY = p.y;
    for (let i = 0; i < 60; i++) {
      stepWorld(world, level, { p1: idleInput(10 + i, { moveZ: 1, runHeld: true, jumpPressed: i === 5, jumpHeld: i >= 5 && i < 25 }) }, SIM_DT);
      if (p.y > maxY) maxY = p.y;
    }
    results.push({ id: ch.id, maxY, finalZ: p.z });
  }
  const base = results[0];
  for (const r of results) {
    assert.ok(Math.abs(r.maxY - base.maxY) < 1e-9, `${r.id} maxY differed: ${r.maxY} vs ${base.maxY}`);
    assert.ok(Math.abs(r.finalZ - base.finalZ) < 1e-9, `${r.id} finalZ differed: ${r.finalZ} vs ${base.finalZ}`);
  }
});

test('checkpoint progression does not regress or double-emit when revisiting an earlier checkpoint', () => {
  const level = makeSandboxLevel({
    checkpoints: [
      { id: 'cp1', index: 1, pos: { x: 0, y: 0, z: -5 }, objectiveAfter: 'Next' },
      { id: 'cp2', index: 2, pos: { x: 0, y: 0, z: -12 }, objectiveAfter: 'Finish' },
    ],
  });
  const world = createWorldState(level);
  const p = addPlayerToWorld(world, level, {
    id: 'p1',
    displayName: 'Runner',
    characterType: 'wisp',
    color: '#2aa69a',
    outfitId: 'starter_badge',
  });
  p.x = 0;
  p.z = -5;
  assert.equal(runTicks(world, level, 5, (i) => ({ p1: idleInput(i) })).filter((e) => e.type === 'checkpoint').length, 1);
  assert.equal(world.currentCheckpointIndex, 1);

  p.z = -12;
  assert.equal(runTicks(world, level, 5, (i) => ({ p1: idleInput(10 + i) })).filter((e) => e.type === 'checkpoint').length, 1);
  assert.equal(world.currentCheckpointIndex, 2);

  // Backtrack to checkpoint 1: index must remain 2 and no new checkpoint event fires
  p.z = -5;
  const backEvs = runTicks(world, level, 10, (i) => ({ p1: idleInput(20 + i) })).filter((e) => e.type === 'checkpoint');
  assert.equal(backEvs.length, 0);
  assert.equal(world.currentCheckpointIndex, 2);
});

test('shop pricing bands, bundle discounts, economy rewards, coin caches, and Rune Order layouts match spec', () => {
  assert.equal(ECONOMY.checkpointReward, 60);
  assert.equal(ECONOMY.optionalCacheReward, 200);
  assert.equal(ECONOMY.firstCompletionReward, 500);
  assert.equal(ECONOMY.worldCompletionBonus, 2000);
  assert.equal(formatCoins(10000), '10,000');

  const paidChars = CHARACTER_TYPES.filter((c) => !c.starter);
  assert.equal(paidChars.length, 4);
  for (const ch of paidChars) {
    assert.ok(ch.price >= 2500 && ch.price <= 8000, `${ch.id} price ${ch.price} outside 2,500..8,000`);
  }

  const hairs = OUTFITS.filter((o) => o.slot === 'hair');
  assert.equal(hairs.length, 7);
  for (const h of hairs) {
    assert.ok(h.price >= 600 && h.price <= 2000, `${h.id} price ${h.price} outside 600..2,000`);
  }

  for (const o of OUTFITS) {
    if (o.starter) {
      assert.equal(o.price, 0, `Starter ${o.id} must be free`);
      continue;
    }
    if (o.slot === 'headwear' || o.slot === 'top' || o.slot === 'bottom' || o.slot === 'footwear') {
      assert.ok(o.price >= 800 && o.price <= 3000, `${o.id} (${o.slot}) price ${o.price} outside 800..3,000`);
    } else if (o.slot === 'accessory') {
      assert.ok(o.price >= 500 && o.price <= 2500, `${o.id} accessory price ${o.price} outside 500..2,500`);
    } else if (o.slot === 'full') {
      assert.ok(o.price >= 4000 && o.price <= 10000, `${o.id} full/bundle price ${o.price} outside 4,000..10,000`);
    }
    if (o.bundleItemIds && o.bundleItemIds.length > 0) {
      const partSum = o.bundleItemIds.reduce((sum, pid) => {
        const part = OUTFIT_BY_ID[pid];
        assert.ok(part, `Bundle ${o.id} references unknown item ${pid}`);
        return sum + part.price;
      }, 0);
      assert.ok(o.price < partSum, `Bundle ${o.id} (${o.price}) should cost less than parts sum (${partSum})`);
    }
  }

  const allCaches = [LEVEL_W1_L1, LEVEL_W1_L2, LEVEL_W1_L3, LEVEL_W1_L4].flatMap((l) => l.coinCaches);
  assert.equal(allCaches.length, 8);
  for (const c of allCaches) {
    assert.equal(c.coins, 200, `Coin cache ${c.id} should award 200 coins`);
  }

  const l1Seq = LEVEL_W1_L1.sequencePuzzles?.find((s) => s.id === 'l1_seq1');
  assert.ok(l1Seq);
  assert.deepEqual(l1Seq.sequence, ['circle', 'diamond', 'triangle']);
  assert.equal(l1Seq.pedestals.length, 3);

  const l3Seq = LEVEL_W1_L3.sequencePuzzles?.find((s) => s.id === 'l3_seq1');
  assert.ok(l3Seq);
  assert.equal(l3Seq.sequence.length, 4);
  assert.equal(l3Seq.pedestals.length, 4);
});

test('cosmetic loadout helpers enforce anti-clipping, mutual exclusion, bundles, and legacy mapping', () => {
  const capHair = resolveVisibleCosmetics('bean', {
    ...DEFAULT_LOADOUT,
    hair: 'hair_spiky',
    headwear: 'workshop_cap',
  });
  assert.equal(capHair.hair, null);
  assert.ok(capHair.hiddenNotes.includes('Hair tucked under Workshop Cap'));

  const wispBoots = resolveVisibleCosmetics('wisp', {
    ...DEFAULT_LOADOUT,
    footwear: 'foot_trail_boots',
  });
  assert.equal(wispBoots.footwear, null);
  assert.ok(wispBoots.hiddenNotes.some((n) => n.toLowerCase().includes('wisp')));

  const sproutHat = resolveVisibleCosmetics('sprout', {
    ...DEFAULT_LOADOUT,
    headwear: 'aviator_helmet',
  });
  assert.equal(sproutHat.hideSproutLeaf, true);

  const visorGlasses = resolveVisibleCosmetics('bean', {
    ...DEFAULT_LOADOUT,
    headwear: 'neon_visor',
    accessory: 'acc_round_glasses',
  });
  assert.equal(visorGlasses.accessory, null);
  assert.ok(visorGlasses.hiddenNotes.some((n) => n.includes('hidden behind Neon Visor')));

  const armorPack = resolveVisibleCosmetics('gearbit', {
    ...DEFAULT_LOADOUT,
    fullOutfit: 'clockwork_armor',
    accessory: 'explorer_backpack',
  });
  assert.equal(armorPack.accessory, null);
  assert.equal(armorPack.hideBackGear, true);
  assert.ok(armorPack.hiddenNotes.some((n) => n.includes('Clockwork Armor')));

  // Mutual exclusion between fullOutfit and top/bottom, plus bundle expansion
  let l = applyItemToLoadout({ ...DEFAULT_LOADOUT }, 'top_explorer_vest', 'top');
  assert.equal(l.fullOutfit, null);
  assert.equal(l.top, 'top_explorer_vest');
  l = applyItemToLoadout(l, 'bot_cargo_pants', 'bottom');
  assert.equal(l.bottom, 'bot_cargo_pants');
  l = applyItemToLoadout(l, 'clockwork_armor', 'full');
  assert.equal(l.fullOutfit, 'clockwork_armor');
  assert.equal(l.top, null);
  assert.equal(l.bottom, null);
  l = applyItemToLoadout(l, 'bundle_explorer', 'full');
  assert.equal(l.fullOutfit, null);
  assert.equal(l.headwear, 'explorer_pith_hat');
  assert.equal(l.top, 'top_explorer_vest');
  assert.equal(l.bottom, 'bot_cargo_pants');
  assert.equal(l.footwear, 'foot_trail_boots');
  assert.equal(l.accessory, 'explorer_backpack');

  const legacy = loadoutFromLegacyOutfit('workshop_cap');
  assert.equal(legacy.headwear, 'workshop_cap');
  assert.equal(legacy.fullOutfit, null);
});

test('Rune Order (A -> C -> B) resets safely without penalty falls and survives mid-sequence disconnect', () => {
  const level = makeSandboxLevel({
    sequencePuzzles: [
      {
        id: 'rune_acb',
        mode: 'order',
        pedestals: [
          { id: 'pa', pos: { x: -4, y: 0, z: -2 }, symbol: 'circle', label: 'Amber Circle' },
          { id: 'pb', pos: { x: 0, y: 0, z: -2 }, symbol: 'triangle', label: 'Teal Triangle' },
          { id: 'pc', pos: { x: 4, y: 0, z: -2 }, symbol: 'diamond', label: 'Rose Diamond' },
        ],
        sequence: ['circle', 'diamond', 'triangle'],
        muralPos: { x: 0, y: 0, z: -6 },
        muralYaw: 0,
        signalId: 'sig_acb',
        symbol: 'circle',
        label: 'Rune Order',
      },
    ],
  });
  const world = createWorldState(level);
  const p1 = addPlayerToWorld(world, level, {
    id: 'p1',
    displayName: 'One',
    characterType: 'bean',
    color: '#e85d4a',
    outfitId: 'starter_badge',
  });
  const p2 = addPlayerToWorld(world, level, {
    id: 'p2',
    displayName: 'Two',
    characterType: 'fox',
    color: '#2aa69a',
    outfitId: 'starter_badge',
  });
  runTicks(world, level, 4, (i) => ({ p1: idleInput(i), p2: idleInput(i) }));

  // Wrong start (B) resets without causing falls
  p1.x = 0;
  p1.z = -2;
  const bad = runTicks(world, level, 1, () => ({ p1: idleInput(10, { interactPressed: true }), p2: idleInput(10) }));
  assert.ok(bad.some((e) => e.type === 'sequence_reset'));
  assert.equal(world.sequences.rune_acb.progress, 0);
  assert.equal(p1.falls, 0);

  // p1 enters A, then disconnects mid-sequence
  p1.x = -4;
  p1.z = -2;
  runTicks(world, level, 1, () => ({ p1: idleInput(11, { interactPressed: true }), p2: idleInput(11) }));
  assert.equal(world.sequences.rune_acb.progress, 1);
  markPlayerDisconnected(world, 'p1', undefined, level);
  assert.equal(world.sequences.rune_acb.progress, 1);

  // p2 finishes C -> B
  p2.x = 4;
  p2.z = -2;
  runTicks(world, level, 1, () => ({ p2: idleInput(12, { interactPressed: true }) }));
  assert.equal(world.sequences.rune_acb.progress, 2);
  p2.x = 0;
  p2.z = -2;
  const done = runTicks(world, level, 2, (i) => ({ p2: idleInput(13 + i, { interactPressed: i === 0 }) }));
  assert.ok(done.some((e) => e.type === 'sequence_solved'));
  assert.equal(world.sequences.rune_acb.solved, true);
  assert.ok((world.signals.sig_acb ?? 0) >= 1);
  assert.equal(p2.falls, 0);
});


