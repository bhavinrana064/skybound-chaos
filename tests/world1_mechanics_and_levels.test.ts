import assert from 'node:assert/strict';
import test from 'node:test';
import { GameDatabase } from '../server/db.ts';
import { LEVEL_CATALOG, LEVEL_CATALOG_BY_ID, PLAYABLE_LEVEL_IDS } from '../shared/catalog.ts';
import { PLAYABLE_LEVELS, getLevelDef } from '../shared/levels/skyFoundry.ts';
import {
  addPlayerToWorld,
  buildSnapshot,
  createWorldState,
  detachPlayerTraversal,
  getSpawnForCheckpoint,
  resetBreakableWalls,
  stepWorld,
  throwCarriedCrate,
} from '../shared/physics.ts';
import {
  computeThrowVelocity,
  getThrowOrigin,
  isCrateThrowable,
  sampleThrowArc,
} from '../shared/puzzles.ts';
import {
  CRATE_HALF_SIZE,
  MAX_WS_PAYLOAD_BYTES,
  PLAYER_PHYSICS,
  SIM_DT,
  type LevelDef,
  type PlayerInput,
  type SimEvent,
  type SimWorldState,
} from '../shared/types.ts';
import { migrateCampaignSave, parsePlayerInput, validateLevel } from '../shared/validation.ts';

function idleInput(seq = 1, overrides: Partial<PlayerInput> = {}): PlayerInput {
  return {
    seq,
    moveX: 0,
    moveZ: 0,
    camYaw: 0,
    jumpPressed: false,
    jumpHeld: false,
    runHeld: false,
    interactPressed: false,
    respawnHeld: false,
    ...overrides,
  };
}

function stepMany(
  state: SimWorldState,
  level: LevelDef,
  ticks: number,
  inputFn: (t: number) => Record<string, PlayerInput> = () => ({}),
): SimEvent[] {
  const out: SimEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    out.push(...stepWorld(state, level, inputFn(i), SIM_DT));
  }
  return out;
}

const W1_IDS = ['w1-l1', 'w1-l2', 'w1-l3', 'w1-l4', 'w1-l5', 'w1-l6', 'w1-l7', 'w1-l8', 'w1-l9', 'w1-l10'];
const W1_EXPECTED_CPS = [11, 10, 10, 10, 11, 11, 11, 11, 11, 12];
const W1_EXPECTED_NAMES = [
  'Pier Entrance',
  'Cargo Balance',
  'Crane Yard',
  'Tidegate Crossing',
  'Twin Lock Harbor',
  'Container Shuffle',
  'Tugboat Towline',
  'Storm Drain Route',
  'Lighthouse Lift',
  'Harbor Master Finale',
];
const W1_EXPECTED_DIFFICULTIES = [
  'Tutorial',
  'Tutorial+',
  'Very Easy',
  'Very Easy+',
  'Easy-',
  'Easy',
  'Easy+',
  'Easy-Medium-',
  'Easy-Medium',
  'Easy-Medium Finale',
];

test('catalog parity: World 1 names, difficulties, checkpoint counts, strictly increasing difficultyScore 1..50, and w2..w5 unplayable', () => {
  assert.deepEqual(PLAYABLE_LEVEL_IDS, W1_IDS);
  assert.equal(LEVEL_CATALOG.length, 50);

  for (let i = 0; i < LEVEL_CATALOG.length; i++) {
    assert.equal(LEVEL_CATALOG[i].difficultyScore, i + 1, `${LEVEL_CATALOG[i].id} difficultyScore should be ${i + 1}`);
  }

  for (let i = 0; i < W1_IDS.length; i++) {
    const id = W1_IDS[i];
    const cat = LEVEL_CATALOG_BY_ID[id];
    const def = getLevelDef(id);
    assert.ok(cat, `Missing catalog entry ${id}`);
    assert.ok(def, `Missing level def ${id}`);
    assert.equal(cat.playable, true);
    assert.equal(cat.status, 'playable');
    assert.equal(cat.name, W1_EXPECTED_NAMES[i]);
    assert.equal(def.name, W1_EXPECTED_NAMES[i]);
    assert.equal(cat.difficulty, W1_EXPECTED_DIFFICULTIES[i]);
    assert.equal(cat.plannedCheckpoints, W1_EXPECTED_CPS[i]);
    assert.equal(def.checkpoints.length, W1_EXPECTED_CPS[i], `${id} checkpoint count mismatch`);
  }

  for (const entry of LEVEL_CATALOG) {
    if (entry.worldIndex >= 2) {
      assert.equal(entry.playable, false, `${entry.id} must remain unplayable`);
      assert.equal(entry.status, 'in_development');
      assert.equal(entry.geometryRef, null);
      assert.equal(getLevelDef(entry.id), null);
    }
  }
});

test('validateLevel returns 0 errors and 0 warnings across all 10 World 1 levels, and layouts are distinct', () => {
  const signatures = new Set<string>();
  for (const id of W1_IDS) {
    const def = PLAYABLE_LEVELS[id];
    const res = validateLevel(def);
    assert.deepEqual(res.errors, [], `${id} validation errors: ${res.errors.join('; ')}`);
    assert.deepEqual(res.warnings, [], `${id} validation warnings: ${res.warnings.join('; ')}`);

    // Distinct geometry signature check
    const sumX = def.platforms.reduce((a, p) => a + p.pos.x, 0) / def.platforms.length;
    const sumY = def.platforms.reduce((a, p) => a + p.pos.y, 0) / def.platforms.length;
    const sumZ = def.platforms.reduce((a, p) => a + p.pos.z, 0) / def.platforms.length;
    const sig = `${Math.round(sumX)},${Math.round(sumY * 10)},${Math.round(sumZ)},${def.platforms.length}`;
    assert.ok(!signatures.has(sig), `${id} shares identical layout signature ${sig}`);
    signatures.add(sig);

    // Strictly vertical crane hoists & wrecking blocks
    for (const mp of def.movingPlatforms) {
      if (mp.style === 'crane_hoist' || mp.style === 'wrecking_block') {
        const w0 = mp.waypoints[0];
        for (const wp of mp.waypoints) {
          assert.equal(wp.x, w0.x, `${id}/${mp.id} crane hoist moves horizontally in X`);
          assert.equal(wp.z, w0.z, `${id}/${mp.id} crane hoist moves horizontally in Z`);
        }
      }
    }
  }
});

test('idle survival (3s, 0 falls) at spawn and every checkpoint across all 4 co-op slots for w1-l1..w1-l10', () => {
  for (const id of W1_IDS) {
    const def = PLAYABLE_LEVELS[id];
    for (let cpIdx = 0; cpIdx <= def.checkpoints.length; cpIdx++) {
      const state = createWorldState(def, { checkpointIndex: cpIdx });
      for (let slot = 0; slot < 4; slot++) {
        const pid = `p${slot}`;
        addPlayerToWorld(state, def, { id: pid, displayName: pid, characterType: 'bean', color: '#e85d4a', outfitId: 'starter_badge' });
        const sp = getSpawnForCheckpoint(def, cpIdx, slot);
        const p = state.players[pid];
        p.x = sp.x;
        p.y = sp.y;
        p.z = sp.z;
      }
      stepMany(state, def, 180, (t) => ({
        p0: idleInput(t + 1),
        p1: idleInput(t + 1),
        p2: idleInput(t + 1),
        p3: idleInput(t + 1),
      }));
      for (let slot = 0; slot < 4; slot++) {
        const p = state.players[`p${slot}`];
        assert.equal(p.falls, 0, `${id} CP${cpIdx} slot ${slot} fell while idle (y=${p.y.toFixed(2)})`);
        assert.ok(p.y > def.killY + 1, `${id} CP${cpIdx} slot ${slot} dropped near killY`);
      }
    }
  }
});

test('4-player WorldSnapshot stays well under MAX_WS_PAYLOAD_BYTES for all 10 playable levels', () => {
  for (const id of W1_IDS) {
    const def = PLAYABLE_LEVELS[id];
    const state = createWorldState(def);
    for (let slot = 0; slot < 4; slot++) {
      addPlayerToWorld(state, def, {
        id: `player_${slot}`,
        displayName: `Captain_${slot}`,
        characterType: 'bean',
        color: '#e85d4a',
        outfitId: 'starter_badge',
      });
    }
    const snap = buildSnapshot(state);
    const bytes = Buffer.byteLength(JSON.stringify({ type: 'snapshot', snapshot: snap }), 'utf8');
    assert.ok(bytes < MAX_WS_PAYLOAD_BYTES, `${id} 4p snapshot ${bytes} >= ${MAX_WS_PAYLOAD_BYTES}`);
  }
});

test('every breakable wall in w1-l2..w1-l10 resists walk/light crate/idle crusher, shatters on winch drop, and clears doorway', () => {
  for (const id of W1_IDS.slice(1)) {
    const def = PLAYABLE_LEVELS[id];
    for (const bw of def.breakableWalls ?? []) {
      const state = createWorldState(def);
      addPlayerToWorld(state, def, { id: 'p1', displayName: 'QA', characterType: 'bean', color: '#e85d4a', outfitId: 'starter_badge' });
      const p = state.players.p1;
      const wallBaseY = bw.pos.y - bw.size.y / 2;

      // 1. Idle crusher does NOT break wall
      stepMany(state, def, 30, (t) => ({ p1: idleInput(t + 1) }));
      assert.equal(state.breakableWalls[bw.id].broken, false, `${id}/${bw.id} broke while crusher idle`);

      // 2. Walking into wall does NOT break it
      p.x = bw.pos.x;
      p.y = wallBaseY + 0.1;
      p.z = bw.pos.z + bw.size.z / 2 + 1.0;
      stepMany(state, def, 25, (t) => ({ p1: idleInput(t + 100, { moveZ: 1, runHeld: true }) }));
      assert.equal(state.breakableWalls[bw.id].broken, false, `${id}/${bw.id} broke from walking`);

      // 3. Find controlling lever (`<prefix>_lever` for `<prefix>_wall`) & pull it
      const prefix = bw.id.replace(/_wall$/, '');
      const lever = def.levers.find((l) => l.id === `${prefix}_lever`);
      const crusher = def.movingPlatforms.find((m) => m.id === `${prefix}_block`);
      assert.ok(lever && crusher, `${id}/${bw.id} missing matching lever/crusher`);

      p.x = lever.pos.x;
      p.y = lever.pos.y + 0.1;
      p.z = lever.pos.z + 0.8;
      const evs = stepMany(state, def, 1, () => ({ p1: idleInput(200, { interactPressed: true }) }));
      evs.push(...stepMany(state, def, 90, (t) => ({ p1: idleInput(201 + t) })));

      assert.equal(state.breakableWalls[bw.id].broken, true, `${id}/${bw.id} failed to break on crane drop`);
      assert.ok(
        evs.some((e) => e.type === 'wall_broken' && e.wallId === bw.id),
        `${id}/${bw.id} missing wall_broken event`,
      );

      // 4. After timed latch expires (2.2s) + hoist return (~0.8s), crusher bottom sits well above doorway
      stepMany(state, def, 200, (t) => ({ p1: idleInput(300 + t) }));
      const mpState = state.movingPlatforms[crusher.id];
      const crusherBottom = mpState.y - crusher.size.y / 2;
      assert.ok(
        crusherBottom >= wallBaseY + 3.2,
        `${id}/${bw.id} crusher bottom ${crusherBottom.toFixed(2)} obstructs doorway (base ${wallBaseY})`,
      );

      // 5. Reset restores wall cleanly
      resetBreakableWalls(state, def, [bw.id], []);
      assert.equal(state.breakableWalls[bw.id].broken, false);
    }
  }
});

test('throwing physics: arc preview matches sim, light prop triggers plate, heavy drops, w1-l5 loft weight throws & lands on scale', () => {
  // Check w1-l5 explicitly throwable heavy loft weight vs non-throwable heavy manifest cube
  const l5 = PLAYABLE_LEVELS['w1-l5'];
  const loftDef = l5.crates.find((c) => c.id === 'l5_c_loft_weight')!;
  const manifestDef = l5.crates.find((c) => c.id === 'l5_c_manifest')!;
  assert.equal(isCrateThrowable(loftDef), true);
  assert.equal(isCrateThrowable(manifestDef), false);

  // Sample arc vs actual airborne simulation
  const l2 = PLAYABLE_LEVELS['w1-l2'];
  const state = createWorldState(l2);
  addPlayerToWorld(state, l2, { id: 'p1', displayName: 'QA', characterType: 'bean', color: '#e85d4a', outfitId: 'starter_badge' });
  const p = state.players.p1;
  const buoy = state.crates.l2_c_buoy_intro;
  p.x = -5.5;
  p.y = 0.0;
  p.z = -6.0;
  p.yaw = 0;
  p.carryingCrateId = buoy.id;
  buoy.carriedBy = p.id;

  const origin = getThrowOrigin(p.x, p.y, p.z, p.yaw);
  const vel = computeThrowVelocity(p.yaw, 0.28, 0, 0);
  const arc = sampleThrowArc(origin, vel, PLAYER_PHYSICS.gravity, 6, SIM_DT * 4);

  const evs: SimEvent[] = [];
  throwCarriedCrate(state, l2, p, 0.28, evs);
  assert.ok(evs.some((e) => e.type === 'throw' && e.crateId === buoy.id));
  assert.equal(p.carryingCrateId, null);

  // Step 4 ticks (dot 0) while airborne and compare against arc[0]
  stepMany(state, l2, 4, (t) => ({ p1: idleInput(t + 1) }));
  const err0 = Math.hypot(buoy.x - arc[0].x, buoy.y - arc[0].y, buoy.z - arc[0].z);
  assert.ok(err0 < 0.25, `Throw arc diverged from sim by ${err0.toFixed(3)}m`);

  // Step until landing and confirm intro buoy plate latches
  stepMany(state, l2, 120, (t) => ({ p1: idleInput(10 + t) }));
  assert.equal(state.plates.l2_p_intro.pressed, true, `Thrown buoy landed at z=${buoy.z.toFixed(2)}, expected l2_p_intro at -12.0`);
  assert.equal(state.gates.l2_gate_intro.open, true);

  // Non-throwable heavy prop drops gently instead of throwing
  const ballast = state.crates.l2_c_ballast;
  p.carryingCrateId = ballast.id;
  ballast.carriedBy = p.id;
  const heavyEvs: SimEvent[] = [];
  throwCarriedCrate(state, l2, p, 1.0, heavyEvs);
  assert.ok(heavyEvs.some((e) => e.type === 'drop' && e.crateId === ballast.id), 'Non-throwable heavy ballast must drop gently');
  assert.ok(!heavyEvs.some((e) => e.type === 'throw'), 'Non-throwable heavy ballast must not emit throw event');

  // Out-of-bounds prop auto-respawns
  buoy.y = -20;
  stepMany(state, l2, 120, (t) => ({ p1: idleInput(200 + t) }));
  assert.ok(buoy.y > -2, 'Lost buoy should auto-respawn');

  // w1-l5 loft weight toss across open canal onto Scale D
  const s5 = createWorldState(l5);
  addPlayerToWorld(s5, l5, { id: 'p1', displayName: 'QA', characterType: 'bean', color: '#e85d4a', outfitId: 'starter_badge' });
  const p5 = s5.players.p1;
  const lw = s5.crates.l5_c_loft_weight;
  p5.x = -26.0;
  p5.y = 3.8;
  p5.z = -54.2;
  p5.yaw = 0;
  p5.carryingCrateId = lw.id;
  lw.carriedBy = p5.id;
  const l5Evs: SimEvent[] = [];
  throwCarriedCrate(s5, l5, p5, 0.32, l5Evs);
  assert.ok(l5Evs.some((e) => e.type === 'throw' && e.crateId === lw.id));
  stepMany(s5, l5, 120, (t) => ({ p1: idleInput(t + 1) }));
  assert.equal(s5.plates.l5_p_loft_scale.pressed, true, `w1-l5 loft weight landed at z=${lw.z.toFixed(2)}, y=${lw.y.toFixed(2)}, expected scale at -61.2`);
});

test('parkour mechanics: climb net, swing rope attach/release/detach, ledge mantle skips bw, seesaw tilt, and water surge respawn', () => {
  // 1. Climb net in w1-l3
  const l3 = PLAYABLE_LEVELS['w1-l3'];
  const s3 = createWorldState(l3);
  addPlayerToWorld(s3, l3, { id: 'p1', displayName: 'QA', characterType: 'bean', color: '#e85d4a', outfitId: 'starter_badge' });
  const p3 = s3.players.p1;
  p3.x = 0;
  p3.y = 0;
  p3.z = -70.4;
  stepMany(s3, l3, 90, (t) => ({ p1: idleInput(t + 1, { moveZ: 1, jumpHeld: true }) }));
  assert.ok(p3.y >= 3.8, `Player failed to climb l3_net_climb (y=${p3.y.toFixed(2)})`);

  // 2. Swing rope attach & launch in w1-l5 + clean detach
  const l5 = PLAYABLE_LEVELS['w1-l5'];
  const s5 = createWorldState(l5);
  addPlayerToWorld(s5, l5, { id: 'p1', displayName: 'QA', characterType: 'bean', color: '#e85d4a', outfitId: 'starter_badge' });
  const p5 = s5.players.p1;
  const rope = s5.swingRopes.l5_rope_final;
  p5.x = rope.bobX;
  p5.y = rope.bobY - 0.8;
  p5.z = rope.bobZ;
  p5.grounded = false;
  stepMany(s5, l5, 2, (t) => ({ p1: idleInput(t + 1, { jumpHeld: true }) }));
  assert.equal(p5.ropeId, 'l5_rope_final');
  stepMany(s5, l5, 1, () => ({ p1: idleInput(10, { jumpPressed: true, moveZ: 1 }) }));
  assert.equal(p5.ropeId, null);
  assert.ok(p5.vy > 5 && p5.vz < -5, 'Rope release should launch player forward & upward');

  // Detach helper clears rope cleanly on disconnect/respawn
  s5.swingRopes.l5_rope_final.riderId = p5.id;
  p5.ropeId = 'l5_rope_final';
  p5.climbingNetId = 'l5_net_loft';
  detachPlayerTraversal(s5, p5);
  assert.equal(p5.ropeId, null);
  assert.equal(p5.climbingNetId, null);
  assert.equal(s5.swingRopes.l5_rope_final.riderId, null);

  // 3. Seesaw tilt under weight in w1-l2
  const l2 = PLAYABLE_LEVELS['w1-l2'];
  const s2 = createWorldState(l2);
  addPlayerToWorld(s2, l2, { id: 'p1', displayName: 'QA', characterType: 'bean', color: '#e85d4a', outfitId: 'starter_badge' });
  const p2 = s2.players.p1;
  p2.x = -18.5;
  p2.y = 0.2;
  p2.z = -37.2; // south (+Z) end of l2_ss_west
  stepMany(s2, l2, 60, (t) => ({ p1: idleInput(t + 1) }));
  assert.ok(Math.abs(s2.seesaws.l2_ss_west.angle) > 0.04, 'Seesaw should tilt under player weight');

  // 4. Water surge respawns submerged player in w1-l8
  const l8 = PLAYABLE_LEVELS['w1-l8'];
  const s8 = createWorldState(l8);
  addPlayerToWorld(s8, l8, { id: 'p1', displayName: 'QA', characterType: 'bean', color: '#e85d4a', outfitId: 'starter_badge' });
  const p8 = s8.players.p1;
  // Advance to peak high tide (period 10.5, 0.72 * 10.5 = 7.56s)
  s8.elapsedSeconds = 7.5;
  p8.x = 0;
  p8.y = -1.1;
  p8.z = -16.5;
  const evs8 = stepMany(s8, l8, 10, (t) => ({ p1: idleInput(t + 1) }));
  assert.ok(evs8.some((e) => e.type === 'fall_respawn'), 'Submerged player should respawn on high tide');
  assert.ok(p8.y > 0.4, 'Respawned player should return to safe high rim');
});

test('dual-lock gate order independence (A->B and B->A) and checkpoint/finish completion for w1-l2..w1-l10', () => {
  const activateLock = (state: SimWorldState, def: LevelDef, sourceType: string, sourceId: string, usedCrates: Set<string>) => {
    if (sourceType === 'lever') {
      state.levers[sourceId].active = true;
    } else if (sourceType === 'plate') {
      const pl = def.plates.find((x) => x.id === sourceId)!;
      const req = pl.requiredCrates ?? 1;
      const crates = Object.values(state.crates).filter((c) => !usedCrates.has(c.id)).slice(0, req);
      for (let i = 0; i < crates.length; i++) {
        const c = crates[i];
        usedCrates.add(c.id);
        c.carriedBy = null;
        c.x = pl.pos.x + (i === 0 ? 0 : i === 1 ? -0.35 : 0.35);
        c.y = pl.pos.y + CRATE_HALF_SIZE;
        c.z = pl.pos.z + (i === 0 ? 0 : 0.25);
        c.vx = c.vy = c.vz = 0;
      }
    } else if (sourceType === 'wall') {
      state.breakableWalls[sourceId].broken = true;
    } else if (sourceType === 'sequence') {
      state.sequences[sourceId].solved = true;
    }
  };

  for (const id of W1_IDS.slice(1)) {
    const def = PLAYABLE_LEVELS[id];
    const mainGate = def.gates.find((g) => (g.lockConditions?.length ?? 0) === 2);
    assert.ok(mainGate, `${id} missing dual-lock gate`);
    const [lcA, lcB] = mainGate.lockConditions!;

    for (const order of [[lcA, lcB], [lcB, lcA]] as const) {
      const st = createWorldState(def);
      const usedCrates = new Set<string>();
      addPlayerToWorld(st, def, { id: 'p1', displayName: 'QA', characterType: 'bean', color: '#e85d4a', outfitId: 'starter_badge' });
      stepMany(st, def, 5);
      assert.equal(st.gates[mainGate.id].open, false);

      activateLock(st, def, order[0].sourceType, order[0].sourceId, usedCrates);
      stepMany(st, def, 5);
      assert.equal(st.gates[mainGate.id].open, false, `${id} gate opened with only 1 lock (${order[0].id})`);

      activateLock(st, def, order[1].sourceType, order[1].sourceId, usedCrates);
      stepMany(st, def, 5);
      assert.equal(st.gates[mainGate.id].open, true, `${id} gate failed to open in order ${order[0].id}->${order[1].id}`);
    }

    // Sequential checkpoint progression & finish
    const st = createWorldState(def);
    addPlayerToWorld(st, def, { id: 'p1', displayName: 'QA', characterType: 'bean', color: '#e85d4a', outfitId: 'starter_badge' });
    const p = st.players.p1;
    for (const c of def.checkpoints) {
      p.x = c.pos.x;
      p.y = c.pos.y + 0.1;
      p.z = c.pos.z;
      stepMany(st, def, 2);
      assert.ok(st.reachedCheckpoints.includes(c.index), `${id} CP${c.index} did not trigger`);
    }
    p.x = def.finish.pos.x;
    p.y = def.finish.pos.y + 0.1;
    p.z = def.finish.pos.z;
    stepMany(st, def, 3);
    assert.equal(st.completed, true, `${id} finish did not complete level`);
  }
});

test('input clamping, campaign save brokenWalls migration, and clearing w1-l10 unlocks w2-l1 while keeping it unplayable', () => {
  const low = parsePlayerInput({ seq: 1, moveX: 0, moveZ: 0, camYaw: 0, throwPressed: true, throwPower: -5 });
  const high = parsePlayerInput({ seq: 2, moveX: 0, moveZ: 0, camYaw: 0, throwPressed: true, throwPower: 9 });
  const bad = parsePlayerInput({ seq: 3, moveX: 0, moveZ: 0, camYaw: 0, throwPressed: true, throwPower: Number.NaN });
  assert.equal(low?.throwPower, 0);
  assert.equal(high?.throwPower, 1);
  assert.equal(bad?.throwPower, 0.5);

  const migrated = migrateCampaignSave({
    levelId: 'w1-l3',
    checkpointIndex: 3,
    brokenWalls: ['l3_wall_west_wall', 123, 'l3_wall_west_wall'],
  });
  assert.equal(migrated.ok, true);
  if (migrated.ok) {
    assert.deepEqual(migrated.data.brokenWalls, ['l3_wall_west_wall']);
  }

  const db = new GameDatabase(':memory:');
  try {
    const guest = db.createGuestUser('HarborMasterQA');
    const res = db.recordLevelCompletion(guest.id, 'w1-l10', 180, 0, true);
    assert.equal(res.unlockedNext, 'w2-l1', 'Completing w1-l10 should unlock w2-l1');
    const reloaded = db.getUserProfile(guest.id);
    assert.ok(reloaded?.unlockedLevels.includes('w2-l1'), 'w2-l1 should be persisted in unlockedLevels');
    assert.equal(LEVEL_CATALOG_BY_ID['w2-l1'].playable, false, 'w2-l1 must remain marked unplayable');
  } finally {
    db.close();
  }
});
