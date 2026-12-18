import * as THREE from 'three';
import { dirIndexToYaw } from '../shared/puzzles.ts';
import {
  PUZZLE_SYMBOL_META,
  type LogPieceDef,
  type LogResetPadDef,
  type LogSlotDef,
  type MirrorPuzzleDef,
  type PendulumDef,
  type PuzzleSymbol,
  type RotatingPlatformDef,
  type SafePathDef,
  type SceneryPropDef,
  type SequencePuzzleDef,
  type Vec3,
} from '../shared/types.ts';
import { createCogGeometry } from './characters.ts';
import type { SharedMaterials } from './props.ts';
import {
  createMuralTexture,
  createNotchPlaqueTexture,
  createPedestalPlaqueTexture,
  createSignpostTexture,
  type ProceduralTextureSet,
} from './textures.ts';
import { buildExtendedSceneryProp } from './worldProps.ts';

const NOTCH_COLORS: Record<1 | 2 | 3, string> = {
  1: '#f59e0b',
  2: '#14b8a6',
  3: '#ec4899',
};

export interface LogMeshHandle {
  group: THREE.Group;
  ringMats: THREE.MeshStandardMaterial[];
  baseGlow: THREE.Mesh;
}

export function buildLogMesh(def: LogPieceDef, tex: ProceduralTextureSet): LogMeshHandle {
  const group = new THREE.Group();
  const barkMat = new THREE.MeshStandardMaterial({ map: tex.barkColor, roughness: 0.86, metalness: 0, envMapIntensity: 0.38 });
  const endMat = new THREE.MeshStandardMaterial({ color: '#d8b684', roughness: 0.88, metalness: 0, envMapIntensity: 0.38 });
  const cyl = new THREE.Mesh(
    new THREE.CylinderGeometry(def.radius, def.radius * 1.03, def.length, 14),
    [barkMat, endMat, endMat],
  );
  // Orient cylinder along Z axis by default (yawQuarter = 0)
  cyl.rotation.x = Math.PI / 2;
  cyl.castShadow = true;
  cyl.receiveShadow = true;
  group.add(cyl);

  // Brass end caps for clear interactive-object readability vs background timber
  const brass = new THREE.MeshStandardMaterial({ color: '#e0b15a', metalness: 0.82, roughness: 0.26, envMapIntensity: 1.45 });
  for (const sz of [-1, 1]) {
    const cap = new THREE.Mesh(new THREE.TorusGeometry(def.radius * 0.99, 0.04, 6, 14), brass);
    cap.position.z = sz * (def.length / 2 - 0.14);
    group.add(cap);
  }

  // Painted carved notch bands (1, 2, or 3 bands) matching bridge cradle plaques
  const ringMats: THREE.MeshStandardMaterial[] = [];
  const bandColor = NOTCH_COLORS[def.notchMark];
  const spacing = 0.48;
  const startZ = -((def.notchMark - 1) * spacing) / 2;
  for (let i = 0; i < def.notchMark; i++) {
    const mat = new THREE.MeshStandardMaterial({
      color: bandColor,
      emissive: bandColor,
      emissiveIntensity: 0.35,
      roughness: 0.72,
      metalness: 0,
      envMapIntensity: 0.35,
    });
    ringMats.push(mat);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(def.radius * 1.07, def.radius * 1.07, 0.22, 14), mat);
    band.rotation.x = Math.PI / 2;
    band.position.z = startZ + i * spacing;
    group.add(band);
  }

  // Subtle floor ring when lying loose so players spot movable logs right away
  const baseGlow = new THREE.Mesh(
    new THREE.RingGeometry(def.radius * 1.25, def.radius * 1.55, 18),
    new THREE.MeshBasicMaterial({ color: '#fde68a', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
  );
  baseGlow.rotation.x = -Math.PI / 2;
  baseGlow.position.y = -def.radius + 0.04;
  group.add(baseGlow);

  return { group, ringMats, baseGlow };
}

export interface LogSlotMeshHandle {
  group: THREE.Group;
  ghostMat: THREE.MeshStandardMaterial;
  plaqueMat: THREE.MeshBasicMaterial;
  seated: boolean;
  setSeated: (seated: boolean) => void;
}

export function buildLogSlotMesh(def: LogSlotDef): LogSlotMeshHandle {
  const group = new THREE.Group();
  group.position.set(def.pos.x, def.pos.y, def.pos.z);

  const sx = def.axis === 'x' ? def.length : def.width;
  const sz = def.axis === 'z' ? def.length : def.width;
  const iron = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.65, roughness: 0.4, envMapIntensity: 1.2 });
  const color = NOTCH_COLORS[def.requiredNotch];

  // Supporting cradle beams at both ends of the slot
  for (const end of [-1, 1]) {
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(def.axis === 'z' ? sx : 0.32, 0.28, def.axis === 'z' ? 0.32 : sz),
      iron,
    );
    if (def.axis === 'z') beam.position.set(0, -0.18, end * (sz / 2 - 0.12));
    else beam.position.set(end * (sx / 2 - 0.12), -0.18, 0);
    group.add(beam);
  }

  // Translucent ghost outline showing where the log fits and its required orientation
  const ghostMat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.36,
    roughness: 0.35,
  });
  const ghost = new THREE.Mesh(new THREE.BoxGeometry(sx * 0.88, 0.22, sz * 0.94), ghostMat);
  ghost.position.y = -0.1;
  group.add(ghost);

  // Roman numeral + pip plaque facing the player approach (+Z side for Z slots, +X/center otherwise)
  const idleTex = createNotchPlaqueTexture(def.requiredNotch, false);
  const doneTex = createNotchPlaqueTexture(def.requiredNotch, true);
  const plaqueMat = new THREE.MeshBasicMaterial({ map: idleTex });
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.62), plaqueMat);
  if (def.axis === 'z') {
    plaque.position.set(0, 0.42, sz / 2 + 0.15);
  } else {
    plaque.position.set(0, 0.42, sz / 2 + 0.22);
  }
  const plaqueBack = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.68, 0.08), iron);
  plaqueBack.position.copy(plaque.position);
  plaqueBack.position.z -= 0.05;
  group.add(plaqueBack, plaque);

  const handle: LogSlotMeshHandle = {
    group,
    ghostMat,
    plaqueMat,
    seated: false,
    setSeated: (next: boolean) => {
      if (handle.seated === next) return;
      handle.seated = next;
      ghost.visible = !next;
      plaqueMat.map = next ? doneTex : idleTex;
      plaqueMat.needsUpdate = true;
    },
  };
  return handle;
}

export function buildLogResetPadMesh(def: LogResetPadDef): THREE.Group {
  const group = new THREE.Group();
  group.position.set(def.pos.x, def.pos.y, def.pos.z);
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.88, 1.0, 0.16, 16),
    new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.62, roughness: 0.38, envMapIntensity: 1.2 }),
  );
  base.position.y = 0.08;
  group.add(base);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.62, 0.08, 8, 18),
    new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#f59e0b', emissiveIntensity: 1.85, roughness: 0.25, envMapIntensity: 0.2 }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.18;
  group.add(ring);
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.25, 0.46),
    new THREE.MeshBasicMaterial({ map: createSignpostTexture('RESET LOGS (E)'), side: THREE.DoubleSide }),
  );
  sign.position.set(0, 0.92, 0);
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.07, 0.85, 8),
    new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.58, roughness: 0.4, envMapIntensity: 1.2 }),
  );
  post.position.set(0, 0.45, -0.05);
  group.add(post, sign);
  return group;
}

export interface SequencePuzzleHandle {
  group: THREE.Group;
  pedestals: Array<{
    id: string;
    symbol: PuzzleSymbol;
    topMat: THREE.MeshStandardMaterial;
    ringMat: THREE.MeshStandardMaterial;
    plaqueMat: THREE.MeshBasicMaterial;
    lumaBoost: number;
    lastState: string;
  }>;
  muralMat: THREE.MeshBasicMaterial;
  lastMuralKey: string;
  updateVisual: (
    def: SequencePuzzleDef,
    progress: number,
    solved: boolean,
    flashSymbol: PuzzleSymbol | null,
    errorTimer: number,
    replayActive?: boolean,
    replayStep?: number,
  ) => void;
}

export function buildSequencePuzzleRig(def: SequencePuzzleDef, tex: ProceduralTextureSet): SequencePuzzleHandle {
  const group = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ map: tex.stoneColor, roughness: 0.86, metalness: 0, envMapIntensity: 0.38 });
  const iron = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.66, roughness: 0.4, envMapIntensity: 1.25 });
  const brass = new THREE.MeshStandardMaterial({ color: '#d49d46', metalness: 0.82, roughness: 0.28, envMapIntensity: 1.5 });

  const plaqueCache = new Map<string, THREE.CanvasTexture>();
  const getPlaqueTex = (symbol: PuzzleSymbol, state: 'idle' | 'active' | 'done' | 'error'): THREE.CanvasTexture => {
    const key = `${symbol}:${state}`;
    let t = plaqueCache.get(key);
    if (!t) {
      t = createPedestalPlaqueTexture(symbol, state);
      plaqueCache.set(key, t);
    }
    return t;
  };

  const pedestals: SequencePuzzleHandle['pedestals'] = [];
  for (const ped of def.pedestals) {
    const pg = new THREE.Group();
    pg.position.set(ped.pos.x, ped.pos.y, ped.pos.z);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.68, 0.92, 10), stone);
    col.position.y = 0.46;
    col.castShadow = true;
    col.receiveShadow = true;
    pg.add(col);
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.78, 0.1, 10), iron);
    plinth.position.y = 0.05;
    pg.add(plinth);
    const topMat = new THREE.MeshStandardMaterial({ map: tex.symbolIdle[ped.symbol], roughness: 0.78, metalness: 0, envMapIntensity: 0.4 });
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.08, 16), [brass, topMat, brass]);
    cap.position.y = 0.94;
    pg.add(cap);
    const ringMat = new THREE.MeshStandardMaterial({
      color: PUZZLE_SYMBOL_META[ped.symbol].color,
      emissive: PUZZLE_SYMBOL_META[ped.symbol].color,
      emissiveIntensity: 0.95,
      roughness: 0.25,
      envMapIntensity: 0.2,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.06, 8, 18), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.92;
    pg.add(ring);

    // Front-facing vertical rune medallion plaque readable from eye level (+Z)
    const plaqueBack = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.74, 0.08), iron);
    plaqueBack.position.set(0, 0.48, 0.59);
    pg.add(plaqueBack);
    const plaqueMat = new THREE.MeshBasicMaterial({ map: getPlaqueTex(ped.symbol, 'idle') });
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.68), plaqueMat);
    plaque.position.set(0, 0.48, 0.64);
    pg.add(plaque);

    const runeColor = new THREE.Color(PUZZLE_SYMBOL_META[ped.symbol].color);
    const runeLuma = 0.2126 * runeColor.r + 0.7152 * runeColor.g + 0.0722 * runeColor.b;
    const lumaBoost = 0.44 / Math.max(runeLuma, 0.22);
    group.add(pg);
    pedestals.push({ id: ped.id, symbol: ped.symbol, topMat, ringMat, plaqueMat, lumaBoost, lastState: 'idle' });
  }

  // Elevated brass-framed stone tablet (4.4 x 2.05) cleanly visible above pedestals
  const muralGroup = new THREE.Group();
  muralGroup.position.set(def.muralPos.x, def.muralPos.y, def.muralPos.z);
  muralGroup.rotation.y = def.muralYaw;

  const slab = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.05, 0.3), stone);
  slab.position.y = 2.08;
  slab.castShadow = true;
  slab.receiveShadow = true;
  muralGroup.add(slab);

  // Brass top/bottom trim rails and corner finials
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(4.56, 0.12, 0.36), brass);
  topRail.position.y = 3.12;
  muralGroup.add(topRail);
  const botRail = new THREE.Mesh(new THREE.BoxGeometry(4.52, 0.1, 0.36), brass);
  botRail.position.y = 1.04;
  muralGroup.add(botRail);

  for (const sx of [-1.72, 1.72]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.06, 0.36), stone);
    leg.position.set(sx, 0.53, 0);
    leg.castShadow = true;
    muralGroup.add(leg);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.48), iron);
    foot.position.set(sx, 0.07, 0);
    muralGroup.add(foot);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), brass);
    finial.position.set(sx * 1.28, 3.2, 0);
    muralGroup.add(finial);
  }

  const boardTitle = def.mode === 'memory' ? 'Memory Runes' : def.label;
  const initialTex = createMuralTexture(def.sequence, boardTitle, def.mode === 'order', -1, {
    progress: 0,
    solved: false,
    errorFlash: false,
    mode: def.mode,
  });
  const muralMat = new THREE.MeshBasicMaterial({ map: initialTex });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 1.78), muralMat);
  face.position.set(0, 2.08, 0.165);
  muralGroup.add(face);
  group.add(muralGroup);

  if (def.replayPadPos) {
    const rp = new THREE.Group();
    rp.position.set(def.replayPadPos.x, def.replayPadPos.y, def.replayPadPos.z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.78, 0.18, 12), brass);
    base.position.y = 0.09;
    rp.add(base);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 0.42),
      new THREE.MeshBasicMaterial({ map: createSignpostTexture('REPLAY (E)'), side: THREE.DoubleSide }),
    );
    sign.position.set(0, 0.78, 0);
    rp.add(sign);
    group.add(rp);
  }

  const texCache = new Map<string, THREE.CanvasTexture>();
  const initKey = `${def.mode}:0:0:0:-1`;
  texCache.set(initKey, initialTex);

  const handle: SequencePuzzleHandle = {
    group,
    pedestals,
    muralMat,
    lastMuralKey: initKey,
    updateVisual: (d, progress, solved, flashSymbol, errorTimer, replayActive = false, replayStep = 0) => {
      const hasErr = errorTimer > 0;
      for (const p of pedestals) {
        const done = solved || d.sequence.slice(0, progress).includes(p.symbol);
        const flashing = flashSymbol === p.symbol;
        const pState: 'idle' | 'active' | 'done' | 'error' = hasErr
          ? 'error'
          : solved
            ? 'done'
            : flashing
              ? 'active'
              : done
                ? 'done'
                : 'idle';
        if (p.lastState !== pState) {
          p.lastState = pState;
          p.plaqueMat.map = getPlaqueTex(p.symbol, pState);
          p.plaqueMat.needsUpdate = true;
          p.topMat.map = done || flashing ? tex.symbolActive[p.symbol] : tex.symbolIdle[p.symbol];
          p.topMat.needsUpdate = true;
        }
        if (hasErr) {
          p.ringMat.color.set('#ef4444');
          p.ringMat.emissive.set('#ef4444');
          p.ringMat.emissiveIntensity = 4.2;
        } else if (solved) {
          p.ringMat.color.set('#10b981');
          p.ringMat.emissive.set('#10d992');
          p.ringMat.emissiveIntensity = 2.6;
        } else {
          const c = PUZZLE_SYMBOL_META[p.symbol].color;
          p.ringMat.color.set(c);
          p.ringMat.emissive.set(c);
          p.ringMat.emissiveIntensity = flashing
            ? 3.6 * p.lumaBoost
            : done
              ? 2.65 * p.lumaBoost
              : 0.9 * Math.min(p.lumaBoost, 1.15);
        }
      }

      const revealed = d.mode === 'order' || solved;
      // In physics.ts, replayStep is incremented immediately after setting flashSymbol
      const hiIdx =
        d.mode === 'memory' && !revealed && replayActive && flashSymbol !== null
          ? Math.max(0, Math.min(d.sequence.length - 1, replayStep - 1))
          : -1;
      const key = `${d.mode}:${progress}:${solved ? 1 : 0}:${hasErr ? 1 : 0}:${hiIdx}`;
      if (key !== handle.lastMuralKey) {
        let t = texCache.get(key);
        if (!t) {
          t = createMuralTexture(
            d.sequence,
            d.mode === 'memory' ? 'Memory Runes' : d.label,
            revealed,
            hiIdx,
            {
              progress,
              solved,
              errorFlash: hasErr,
              mode: d.mode,
            },
          );
          texCache.set(key, t);
        }
        muralMat.map = t;
        muralMat.needsUpdate = true;
        handle.lastMuralKey = key;
      }
    },
  };
  return handle;
}

export interface MirrorPuzzleHandle {
  group: THREE.Group;
  mirrorHeads: Record<string, THREE.Object3D>;
  receiverCrystalMat: THREE.MeshStandardMaterial;
  beamGroup: THREE.Group;
  beamMat: THREE.MeshBasicMaterial;
  lastBeamSig: string;
}

export function buildMirrorPuzzleRig(def: MirrorPuzzleDef): MirrorPuzzleHandle {
  const group = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({ color: '#e0b15a', metalness: 0.82, roughness: 0.2 });
  const iron = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.6, roughness: 0.4 });
  const beamColor = '#fde047';

  const baseY = def.mirrors.length > 0 ? Math.min(...def.mirrors.map((m) => m.pos.y)) : 0;
  const emH = Math.max(0.6, def.emitterPos.y - baseY);

  // Sun-lens emitter
  const em = new THREE.Group();
  em.position.set(def.emitterPos.x, baseY, def.emitterPos.z);
  const emPost = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, emH, 12), iron);
  emPost.position.y = emH / 2;
  em.add(emPost);
  const emOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 12, 10),
    new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#f59e0b', emissiveIntensity: 1.4, roughness: 0.15 }),
  );
  emOrb.position.y = emH;
  em.add(emOrb);
  const emNozzle = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.46, 8), brass);
  emNozzle.rotation.x = -Math.PI / 2;
  emNozzle.position.set(0, emH, -0.42);
  emNozzle.rotation.z = 0;
  const emHead = new THREE.Group();
  emHead.rotation.y = dirIndexToYaw(def.emitterDirIndex);
  emHead.add(emNozzle);
  em.add(emHead);
  group.add(em);

  // Rotatable relay mirrors (each with bright directional arrow pointing along output dir)
  const mirrorHeads: Record<string, THREE.Object3D> = {};
  const glassMat = new THREE.MeshStandardMaterial({ color: '#bae6fd', metalness: 0.75, roughness: 0.08, emissive: '#38bdf8', emissiveIntensity: 0.3 });
  for (const node of def.mirrors) {
    const mg = new THREE.Group();
    mg.position.set(node.pos.x, node.pos.y, node.pos.z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.82, 0.22, 14), iron);
    base.position.y = 0.11;
    mg.add(base);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.06, 6, 18), brass);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.22;
    mg.add(ring);
    const head = new THREE.Group();
    head.position.y = Math.max(0.85, def.emitterPos.y - node.pos.y);
    head.rotation.y = dirIndexToYaw(node.initialDirIndex);
    const frame = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.075, 8, 16), brass);
    head.add(frame);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 14), glassMat);
    glass.rotation.x = Math.PI / 2;
    head.add(glass);
    // Clear forward aiming pointer cone so players read direction instantly
    const arrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.48, 8),
      new THREE.MeshStandardMaterial({ color: '#fde047', emissive: '#f59e0b', emissiveIntensity: 0.8, roughness: 0.2 }),
    );
    arrow.rotation.x = -Math.PI / 2;
    arrow.position.set(0, 0, -0.45);
    head.add(arrow);
    mg.add(head);
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, head.position.y, 10), iron);
    stalk.position.y = head.position.y / 2;
    mg.add(stalk);
    group.add(mg);
    mirrorHeads[node.id] = head;
  }

  // Crystal receiver
  const recH = Math.max(0.6, def.receiverPos.y - baseY);
  const rec = new THREE.Group();
  rec.position.set(def.receiverPos.x, baseY, def.receiverPos.z);
  const recPost = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.62, recH, 10), iron);
  recPost.position.y = recH / 2;
  rec.add(recPost);
  const receiverCrystalMat = new THREE.MeshStandardMaterial({
    color: '#94a3b8',
    emissive: '#334155',
    emissiveIntensity: 0.3,
    roughness: 0.15,
    metalness: 0.2,
  });
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.48), receiverCrystalMat);
  crystal.position.y = recH;
  rec.add(crystal);
  group.add(rec);

  const beamGroup = new THREE.Group();
  const beamMat = new THREE.MeshBasicMaterial({ color: beamColor, transparent: true, opacity: 0.88 });
  group.add(beamGroup);

  return { group, mirrorHeads, receiverCrystalMat, beamGroup, beamMat, lastBeamSig: '' };
}

export function updateMirrorBeam(handle: MirrorPuzzleHandle, points: Vec3[], solved: boolean): void {
  handle.receiverCrystalMat.color.set(solved ? '#34d399' : '#94a3b8');
  handle.receiverCrystalMat.emissive.set(solved ? '#10b981' : '#334155');
  handle.receiverCrystalMat.emissiveIntensity = solved ? 1.5 : 0.3;
  handle.beamMat.color.set(solved ? '#6ee7b7' : '#fde047');

  const sig = points.map((p) => `${p.x},${p.y},${p.z}`).join('|');
  if (sig === handle.lastBeamSig) return;
  handle.lastBeamSig = sig;

  while (handle.beamGroup.children.length > 0) {
    const ch = handle.beamGroup.children.pop() as THREE.Mesh;
    ch.geometry.dispose();
  }
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < points.length - 1; i++) {
    const a = new THREE.Vector3(points[i].x, points[i].y, points[i].z);
    const b = new THREE.Vector3(points[i + 1].x, points[i + 1].y, points[i + 1].z);
    const len = a.distanceTo(b);
    if (len < 0.05) continue;
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, len, 8), handle.beamMat);
    cyl.position.copy(a).add(b).multiplyScalar(0.5);
    cyl.quaternion.setFromUnitVectors(up, b.sub(a).normalize());
    handle.beamGroup.add(cyl);
  }
}

export interface SafeTileHandle {
  mesh: THREE.Group;
  baseY: number;
  topMat: THREE.MeshStandardMaterial;
  rimMat: THREE.MeshStandardMaterial;
  symbol: PuzzleSymbol;
}

export function buildSafePathMural(def: SafePathDef, tex: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  g.position.set(def.muralPos.x, def.muralPos.y, def.muralPos.z);
  g.rotation.y = def.muralYaw;
  const stone = new THREE.MeshStandardMaterial({ map: tex.stoneColor, roughness: 0.85 });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.85, 0.28), stone);
  slab.position.y = 1.65;
  g.add(slab);
  for (const sx of [-1.5, 1.5]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.9, 0.32), stone);
    leg.position.set(sx, 0.45, 0);
    g.add(leg);
  }
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(3.5, 1.54),
    new THREE.MeshBasicMaterial({ map: createMuralTexture(def.safePattern, 'Safe Path Order', true) }),
  );
  face.position.set(0, 1.65, 0.16);
  g.add(face);
  return g;
}

export function buildSafeTileMesh(tileSize: number, symbol: PuzzleSymbol, pos: Vec3, isSafe: boolean, tex: ProceduralTextureSet): SafeTileHandle {
  const mesh = new THREE.Group();
  mesh.position.set(pos.x, pos.y, pos.z);
  void isSafe;
  const rimMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.8, metalness: 0, envMapIntensity: 0.38 });
  const topMat = new THREE.MeshStandardMaterial({ map: tex.symbolIdle[symbol], roughness: 0.78, metalness: 0, envMapIntensity: 0.4 });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(tileSize, 0.36, tileSize), [rimMat, rimMat, topMat, rimMat, rimMat, rimMat]);
  slab.position.y = -0.18;
  slab.receiveShadow = true;
  mesh.add(slab);
  return { mesh, baseY: pos.y, topMat, rimMat, symbol };
}

export interface PendulumMeshHandle {
  pivot: THREE.Group;
  frame: THREE.Group;
}

export function buildPendulumMesh(def: PendulumDef, tex: ProceduralTextureSet): PendulumMeshHandle {
  const frame = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.65, roughness: 0.38 });
  const hazard = new THREE.MeshStandardMaterial({ map: tex.hazardColor, roughness: 0.38 });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(def.axis === 'x' ? 9.0 : 1.0, 0.48, def.axis === 'z' ? 9.0 : 1.0), iron);
  beam.position.set(def.pivot.x, def.pivot.y, def.pivot.z);
  frame.add(beam);
  // Twin side stanchions grounding the overhead pendulum bar
  const legH = def.length + def.bobRadius + 1.2;
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.42, legH, 0.42), iron);
    if (def.axis === 'x') post.position.set(def.pivot.x + s * 4.3, def.pivot.y - legH / 2, def.pivot.z);
    else post.position.set(def.pivot.x, def.pivot.y - legH / 2, def.pivot.z + s * 4.3);
    frame.add(post);
  }

  const pivot = new THREE.Group();
  pivot.position.set(def.pivot.x, def.pivot.y, def.pivot.z);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, def.length, 8), iron);
  rod.position.y = -def.length / 2;
  pivot.add(rod);
  const bob = new THREE.Mesh(new THREE.CylinderGeometry(def.bobRadius, def.bobRadius, 0.65, 16), hazard);
  bob.rotation.x = def.axis === 'x' ? Math.PI / 2 : 0;
  bob.rotation.z = def.axis === 'z' ? Math.PI / 2 : 0;
  bob.position.y = -def.length;
  bob.castShadow = true;
  pivot.add(bob);
  return { pivot, frame };
}

export function buildRotatingPlatformMesh(def: RotatingPlatformDef, tex: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  g.position.set(def.pos.x, def.pos.y, def.pos.z);
  const bronze = new THREE.MeshStandardMaterial({ color: '#9c6838', metalness: 0.68, roughness: 0.34 });
  const teeth = Math.max(10, Math.round(def.radius * 3.2));
  const cog = new THREE.Mesh(createCogGeometry(teeth, def.radius * 1.06, def.radius * 0.9, def.radius * 0.2, def.thickness), bronze);
  cog.rotation.x = -Math.PI / 2;
  cog.receiveShadow = true;
  cog.castShadow = true;
  g.add(cog);

  const deckMat =
    def.style === 'ice'
      ? new THREE.MeshStandardMaterial({ map: tex.iceColor, roughness: 0.14 })
      : new THREE.MeshStandardMaterial({ map: tex.deckColor, roughness: 0.84, metalness: 0, envMapIntensity: 0.4 });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(def.radius * 0.88, def.radius * 0.88, def.thickness * 0.35, 20), deckMat);
  disc.position.y = def.thickness * 0.42;
  disc.receiveShadow = true;
  g.add(disc);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(def.radius * 0.22, def.radius * 0.26, def.thickness * 0.9, 12), bronze);
  hub.position.y = def.thickness * 0.3;
  g.add(hub);
  return g;
}

export function buildSceneryProp(
  def: SceneryPropDef,
  tex: ProceduralTextureSet,
  mats?: SharedMaterials,
): THREE.Group {
  if (mats) {
    const ext = buildExtendedSceneryProp(def, tex, mats);
    if (ext) return ext;
  }
  const g = new THREE.Group();
  g.position.set(def.pos.x, def.pos.y, def.pos.z);
  g.rotation.y = def.rotY ?? 0;
  g.scale.setScalar(def.scale ?? 1);

  const woodMuted = new THREE.MeshStandardMaterial({ color: '#7a573a', roughness: 0.88, metalness: 0, envMapIntensity: 0.38 });
  const darkIron = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.55, roughness: 0.46, envMapIntensity: 1.2 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: '#ad8c5a', roughness: 0.94, metalness: 0, envMapIntensity: 0.32 });
  const brassMuted = new THREE.MeshStandardMaterial({ color: '#b99352', metalness: 0.68, roughness: 0.36, envMapIntensity: 1.35 });

  switch (def.kind) {
    case 'barrel_cluster': {
      const coords: Array<[number, number, number]> = [[0, 0, 1], [0.76, 0.22, 0.92], [0.3, 0.82, 0.88]];
      for (const [bx, bz, s] of coords) {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * s, 0.34 * s, 0.95 * s, 10), woodMuted);
        b.position.set(bx, 0.47 * s, bz);
        b.castShadow = true;
        g.add(b);
        for (const hy of [0.24, 0.72]) {
          const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.33 * s, 0.025, 5, 10), darkIron);
          hoop.rotation.x = Math.PI / 2;
          hoop.position.set(bx, hy * s, bz);
          g.add(hoop);
        }
      }
      break;
    }
    case 'rope_post': {
      for (const sx of [-0.95, 0.95]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.05, 8), woodMuted);
        p.position.set(sx, 0.52, 0);
        g.add(p);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), brassMuted);
        cap.position.set(sx, 1.06, 0);
        g.add(cap);
      }
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.9, 6), ropeMat);
      rope.rotation.z = Math.PI / 2;
      rope.position.y = 0.78;
      g.add(rope);
      break;
    }
    case 'timber_beam_rack': {
      for (const sx of [-0.85, 0.85]) {
        const stand = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.9, 0.75), darkIron);
        stand.position.set(sx, 0.45, 0);
        g.add(stand);
      }
      for (let i = 0; i < 3; i++) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.22, 0.22), woodMuted);
        beam.position.set(0, 0.24 + i * 0.26, (i - 1) * 0.14);
        g.add(beam);
      }
      break;
    }
    case 'gear_machinery': {
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.95, 0.95), darkIron);
      box.position.y = 0.47;
      g.add(box);
      const cog = new THREE.Mesh(createCogGeometry(8, 0.48, 0.36, 0.09, 0.12), brassMuted);
      cog.position.set(0, 0.55, 0.52);
      g.add(cog);
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.2, 8), darkIron);
      pipe.position.set(-0.3, 1.35, -0.2);
      g.add(pipe);
      break;
    }
    case 'signpost': {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, 1.92, 8), woodMuted);
      post.position.y = 0.96;
      g.add(post);
      const board = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.68, 0.1), woodMuted);
      board.position.set(0, 1.65, 0.11);
      g.add(board);
      const face = new THREE.Mesh(
        new THREE.PlaneGeometry(1.75, 0.6),
        new THREE.MeshBasicMaterial({ map: createSignpostTexture(def.text ?? 'WORKSHOP') }),
      );
      face.position.set(0, 1.65, 0.17);
      g.add(face);
      break;
    }
    case 'planter': {
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.56, 0.42, 0.56, 10),
        new THREE.MeshStandardMaterial({ color: '#9c5b3c', roughness: 0.9, metalness: 0, envMapIntensity: 0.35 }),
      );
      pot.position.y = 0.28;
      g.add(pot);
      const bushMat = new THREE.MeshStandardMaterial({ color: '#468040', roughness: 0.82, metalness: 0, envMapIntensity: 0.38 });
      const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.46, 10, 8), bushMat);
      b1.position.set(0, 0.78, 0);
      g.add(b1);
      const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 8), new THREE.MeshStandardMaterial({ color: '#5b9c50', roughness: 0.8, metalness: 0, envMapIntensity: 0.38 }));
      b2.position.set(0.26, 0.94, 0.1);
      g.add(b2);
      break;
    }
    case 'support_truss': {
      for (const sx of [-0.45, 0.45]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.8, 0.18), darkIron);
        col.position.set(sx, 1.4, 0);
        g.add(col);
      }
      for (let i = 0; i < 3; i++) {
        const brace = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.1, 0.1), darkIron);
        brace.position.set(0, 0.5 + i * 0.9, 0);
        brace.rotation.z = i % 2 === 0 ? 0.55 : -0.55;
        g.add(brace);
      }
      break;
    }
    case 'hanging_rope': {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.08, 6, 12), ropeMat);
      coil.rotation.x = Math.PI / 2;
      coil.position.y = 0.08;
      g.add(coil);
      const hook = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.03, 5, 10, Math.PI * 1.4), darkIron);
      hook.position.set(0.2, 0.12, 0.25);
      g.add(hook);
      break;
    }
    case 'lantern_post': {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 2.9, 8), darkIron);
      pole.position.y = 1.45;
      g.add(pole);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.09, 0.09), darkIron);
      arm.position.set(0.34, 2.75, 0);
      g.add(arm);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 10, 8),
        new THREE.MeshStandardMaterial({ color: '#fbbf24', emissive: '#f59e0b', emissiveIntensity: 2.1, roughness: 0.22, envMapIntensity: 0.2 }),
      );
      bulb.position.set(0.65, 2.48, 0);
      g.add(bulb);
      break;
    }
    case 'anvil_bench': {
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.16, 0.72), woodMuted);
      top.position.y = 0.78;
      g.add(top);
      for (const sx of [-0.65, 0.65]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.78, 0.62), woodMuted);
        leg.position.set(sx, 0.39, 0);
        g.add(leg);
      }
      const anvil = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.28, 0.28), darkIron);
      anvil.position.set(0, 1.0, 0);
      g.add(anvil);
      break;
    }
    case 'banner_arch': {
      for (const sx of [-2.9, 2.9]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.4, 8), woodMuted);
        p.position.set(sx, 2.2, 0);
        g.add(p);
      }
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.28, 0.28), woodMuted);
      lintel.position.set(0, 4.25, 0);
      g.add(lintel);
      const cloth = new THREE.Mesh(
        new THREE.PlaneGeometry(3.8, 0.68),
        new THREE.MeshStandardMaterial({ color: '#a64b0a', roughness: 0.9, metalness: 0, envMapIntensity: 0.35, side: THREE.DoubleSide }),
      );
      cloth.position.set(0, 3.78, 0);
      g.add(cloth);
      break;
    }
  }
  void tex;
  return g;
}
