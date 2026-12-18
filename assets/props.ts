import * as THREE from 'three';
import {
  CRATE_HALF_SIZE,
  PUZZLE_SYMBOL_META,
  type CheckpointDef,
  type CoinCacheDef,
  type ConduitDef,
  type ConveyorDef,
  type CrateDef,
  type CrateResetPadDef,
  type LandmarkDef,
  type LeverDef,
  type MovingPlatformDef,
  type PlatformDef,
  type PressurePlateDef,
  type SeesawDef,
  type SignalGateDef,
  type SweeperDef,
  type Vec3,
  type WindFanDef,
} from '../shared/types.ts';
import { createCogGeometry } from './characters.ts';
import {
  createCheckpointPlaqueTexture,
  createGateLockBoardTexture,
  type ProceduralTextureSet,
} from './textures.ts';
import { buildHarborAndWorldLandmark } from './worldProps.ts';

export interface SharedMaterials {
  brass: THREE.MeshStandardMaterial;
  iron: THREE.MeshStandardMaterial;
  timber: THREE.MeshStandardMaterial;
  piling: THREE.MeshStandardMaterial;
  deck: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  sandstone: THREE.MeshStandardMaterial;
  ice: THREE.MeshStandardMaterial;
  rock: THREE.MeshStandardMaterial;
  hazard: THREE.MeshStandardMaterial;
  cream: THREE.MeshStandardMaterial;
  crimson: THREE.MeshStandardMaterial;
  emeraldGlow: THREE.MeshStandardMaterial;
  amberGlow: THREE.MeshStandardMaterial;
  foam: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createSharedMaterials(tex: ProceduralTextureSet): SharedMaterials {
  const brass = new THREE.MeshStandardMaterial({ color: '#d49d46', metalness: 0.84, roughness: 0.28, envMapIntensity: 1.55 });
  const iron = new THREE.MeshStandardMaterial({ color: '#3a4352', metalness: 0.68, roughness: 0.44, envMapIntensity: 1.25 });
  const timber = new THREE.MeshStandardMaterial({ color: '#82522a', roughness: 0.86, metalness: 0, envMapIntensity: 0.4 });
  const piling = new THREE.MeshStandardMaterial({ color: '#523b27', roughness: 0.92, metalness: 0, envMapIntensity: 0.35 });
  const deck = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: tex.deckColor,
    normalMap: tex.deckNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: tex.deckRoughness,
    roughness: 1.0,
    metalness: 0,
    envMapIntensity: 0.4,
  });
  const stone = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: tex.stoneColor,
    normalMap: tex.stoneNormal,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: tex.stoneRoughness,
    roughness: 1.0,
    metalness: 0,
    envMapIntensity: 0.38,
  });
  const concrete = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: tex.concreteColor,
    normalMap: tex.concreteNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.88,
    metalness: 0,
    envMapIntensity: 0.35,
  });
  const steel = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: tex.steelColor,
    normalMap: tex.steelNormal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: tex.steelRoughness,
    roughness: 1.0,
    metalness: 0.68,
    envMapIntensity: 1.35,
  });
  const sandstone = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: tex.sandstoneColor,
    normalMap: tex.sandstoneNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.88,
    metalness: 0,
    envMapIntensity: 0.38,
  });
  const ice = new THREE.MeshStandardMaterial({
    color: '#d4f0fb',
    map: tex.iceColor,
    roughness: 0.2,
    metalness: 0.05,
    envMapIntensity: 0.7,
  });
  const rock = new THREE.MeshStandardMaterial({ color: '#6e665e', roughness: 0.94, metalness: 0, envMapIntensity: 0.32, flatShading: true });
  const hazard = new THREE.MeshStandardMaterial({ color: '#ffffff', map: tex.hazardColor, roughness: 0.78, metalness: 0, envMapIntensity: 0.4 });
  const cream = new THREE.MeshStandardMaterial({ color: '#dfd4c2', roughness: 0.84, metalness: 0, envMapIntensity: 0.38 });
  const crimson = new THREE.MeshStandardMaterial({ color: '#c23b34', roughness: 0.78, metalness: 0, envMapIntensity: 0.4 });
  const emeraldGlow = new THREE.MeshStandardMaterial({
    color: '#10b981',
    emissive: '#10d992',
    emissiveIntensity: 2.35,
    roughness: 0.22,
    metalness: 0,
    envMapIntensity: 0.2,
  });
  const amberGlow = new THREE.MeshStandardMaterial({
    color: '#f59e0b',
    emissive: '#ffb81c',
    emissiveIntensity: 2.2,
    roughness: 0.22,
    metalness: 0,
    envMapIntensity: 0.2,
  });
  const foam = new THREE.MeshBasicMaterial({
    color: '#cde3ec',
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const all: THREE.Material[] = [
    brass,
    iron,
    timber,
    piling,
    deck,
    stone,
    concrete,
    steel,
    sandstone,
    ice,
    rock,
    hazard,
    cream,
    crimson,
    emeraldGlow,
    amberGlow,
    foam,
  ];
  return {
    brass,
    iron,
    timber,
    piling,
    deck,
    stone,
    concrete,
    steel,
    sandstone,
    ice,
    rock,
    hazard,
    cream,
    crimson,
    emeraldGlow,
    amberGlow,
    foam,
    dispose: () => all.forEach((m) => m.dispose()),
  };
}

export const SKY_FOG_COLOR = '#9ecbe6';

export function buildSkyDome(): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    toneMapped: true,
    uniforms: {
      topColor: { value: new THREE.Color('#145999') },
      midColor: { value: new THREE.Color('#2e86cc') },
      horizonColor: { value: new THREE.Color('#9ecbe6') },
      bottomColor: { value: new THREE.Color('#164e6c') },
      sunColor: { value: new THREE.Color('#fff1d2') },
      sunDir: { value: new THREE.Vector3(0.46, 0.62, -0.64).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 bottomColor;
      uniform vec3 sunColor;
      uniform vec3 sunDir;
      varying vec3 vWorldDir;
      void main() {
        vec3 d = normalize(vWorldDir);
        float h = d.y;
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.28, max(h, 0.0)));
        col = mix(col, topColor, smoothstep(0.24, 0.85, max(h, 0.0)));
        col = mix(col, bottomColor, smoothstep(0.0, -0.32, min(h, 0.0)));
        float sunAmt = max(dot(d, sunDir), 0.0);
        float disc = smoothstep(0.9965, 0.9988, sunAmt);
        col += sunColor * disc * 0.25;
        col += sunColor * pow(sunAmt, 48.0) * 0.12;
        col += sunColor * pow(sunAmt, 8.0) * 0.03;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(340, 24, 16), mat);
}

export interface CloudFieldHandle {
  mesh: THREE.InstancedMesh;
  setHighOnly: (highOnly: boolean) => void;
  update: (dt: number) => void;
}

export function buildCloudField(): CloudFieldHandle {
  const count = 72;
  const geo = new THREE.SphereGeometry(1, 10, 8);
  const mat = new THREE.MeshStandardMaterial({
    color: '#e4e2dc',
    roughness: 0.98,
    metalness: 0,
    envMapIntensity: 0.25,
    emissive: '#c8d6e2',
    emissiveIntensity: 0.08,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.receiveShadow = false;
  mesh.castShadow = false;
  mesh.frustumCulled = false;

  const data: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number; speed: number; isHigh: boolean }> = [];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const cluster = Math.floor(i / 3);
    const sub = i % 3;
    const isHigh = cluster % 3 !== 2;
    const angle = cluster * 2.399;
    const dist = isHigh ? 64 + (cluster % 6) * 28 : 26 + (cluster % 6) * 28;
    const cx = Math.cos(angle) * dist + (sub - 1) * (isHigh ? 5.6 : 4.2);
    const cz = Math.sin(angle) * dist - 60 + (sub === 1 ? 1.4 : -0.9);
    const cy = isHigh
      ? 36 + (cluster % 5) * 4.2 + (sub === 1 ? 1.6 : 0)
      : -30 + (cluster % 5) * 3.0 + (sub === 1 ? 1.2 : 0);
    const baseS = sub === 1 ? 6.8 : 4.8;
    const sx = baseS * (1.28 + (i % 3) * 0.14);
    const sy = baseS * 0.38;
    const sz = baseS * 0.92;
    data.push({ x: cx, y: cy, z: cz, sx, sy, sz, speed: 0.45 + (cluster % 4) * 0.16, isHigh });
    dummy.position.set(cx, cy, cz);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;

  let highOnly = false;
  return {
    mesh,
    setHighOnly: (v) => {
      highOnly = v;
    },
    update: (dt: number) => {
      for (let i = 0; i < count; i++) {
        const d = data[i];
        d.x += d.speed * dt;
        if (d.x > 190) d.x = -190;
        dummy.position.set(d.x, highOnly && !d.isHigh ? -200 : d.y, d.z);
        dummy.scale.set(d.sx, d.sy, d.sz);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

export function buildPlatformMesh(def: PlatformDef, tex: ProceduralTextureSet, mats: SharedMaterials): THREE.Group {
  const g = new THREE.Group();
  g.position.set(def.pos.x, def.pos.y, def.pos.z);
  const { x: w, y: h, z: d } = def.size;

  const isDeck = def.style === 'island' || def.style === 'timber' || def.style === 'pier';
  const isIce = def.style === 'ice';
  const isConcrete = def.style === 'concrete';
  const isSteel = def.style === 'steel';
  const isSandstone = def.style === 'sandstone';
  const topMat: THREE.Material = isIce
    ? mats.ice
    : isDeck
      ? mats.deck
      : isConcrete
        ? mats.concrete
        : isSteel
          ? mats.steel
          : isSandstone
            ? mats.sandstone
            : mats.stone;

  // Main deck slab (multi-material: tiled top texture, sturdy architectural fascia sides)
  const slabGeo = new THREE.BoxGeometry(w, h, d);
  if (isDeck || isIce || isConcrete || isSteel || isSandstone) {
    const uv = slabGeo.getAttribute('uv');
    const tile = isIce ? 3.5 : isConcrete ? 5.0 : 4.4;
    const rx = Math.max(1, w / tile);
    const rz = Math.max(1, d / tile);
    // BoxGeometry material group 2 (+Y top face) spans vertex indices 8..11
    for (let i = 8; i < 12; i++) {
      uv.setXY(i, uv.getX(i) * rx, uv.getY(i) * rz);
    }
    uv.needsUpdate = true;
  }
  const sideMat = def.style === 'pier' ? mats.timber : isIce || isConcrete ? mats.stone : isSandstone ? mats.sandstone : mats.iron;
  const slab = new THREE.Mesh(slabGeo, [sideMat, sideMat, topMat, mats.piling, sideMat, sideMat]);
  slab.receiveShadow = true;
  slab.castShadow = def.style !== 'island' && def.style !== 'pier';
  g.add(slab);

  // Perimeter edge curbing (crisp jump-edge visibility)
  if (def.style !== 'wall' && h <= 2.4) {
    const curbH = 0.16;
    const curbT = 0.2;
    const cy = h / 2 - 0.04;
    const curbMat = def.style === 'pier' ? mats.cream : isIce || isConcrete ? mats.brass : isSteel ? mats.hazard : mats.brass;
    const ns = new THREE.BoxGeometry(w + 0.16, curbH, curbT);
    const ew = new THREE.BoxGeometry(curbT, curbH, d + 0.16);
    const n = new THREE.Mesh(ns, curbMat);
    n.position.set(0, cy, -d / 2);
    const s = new THREE.Mesh(ns, curbMat);
    s.position.set(0, cy, d / 2);
    const e = new THREE.Mesh(ew, curbMat);
    e.position.set(w / 2, cy, 0);
    const we = new THREE.Mesh(ew, curbMat);
    we.position.set(-w / 2, cy, 0);
    g.add(n, s, e, we);

    // Corner bollards on large islands
    if (w >= 6 && d >= 6) {
      const postGeo = new THREE.CylinderGeometry(0.18, 0.22, 0.42, 8);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const post = new THREE.Mesh(postGeo, mats.iron);
          post.position.set(sx * (w / 2 - 0.12), h / 2 + 0.16, sz * (d / 2 - 0.12));
          g.add(post);
          const cap = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), mats.brass);
          cap.position.set(post.position.x, h / 2 + 0.4, post.position.z);
          g.add(cap);
        }
      }
    }
  }

  // Optional decorative guard railings along non-jump outer edges
  if (def.hasRailings) {
    const railY = h / 2 + 0.58;
    const addRail = (len: number, px: number, pz: number, alongX: boolean) => {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(alongX ? len : 0.09, 0.09, alongX ? 0.09 : len),
        mats.brass,
      );
      bar.position.set(px, railY, pz);
      g.add(bar);
      const mid = new THREE.Mesh(
        new THREE.BoxGeometry(alongX ? len : 0.06, 0.06, alongX ? 0.06 : len),
        mats.iron,
      );
      mid.position.set(px, railY - 0.25, pz);
      g.add(mid);
    };
    if (def.hasRailings.north) addRail(w - 0.4, 0, -d / 2 + 0.1, true);
    if (def.hasRailings.south) addRail(w - 0.4, 0, d / 2 - 0.1, true);
    if (def.hasRailings.east) addRail(d - 0.4, w / 2 - 0.1, 0, false);
    if (def.hasRailings.west) addRail(d - 0.4, -w / 2 + 0.1, 0, false);
  }

  // Sculpted tapered rock & iron-rib underside for floating sky islands
  if (def.hasUnderside) {
    const radius = Math.min(w, d) * 0.56;
    const depth = Math.max(3.6, Math.min(9.5, (w + d) * 0.26));
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.05, radius * 0.62, depth * 0.55, 7), mats.rock);
    upper.scale.set(w / (radius * 1.9), 1, d / (radius * 1.9));
    upper.position.y = -h / 2 - depth * 0.27;
    g.add(upper);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.6, depth * 0.62, 6), mats.rock);
    tip.rotation.x = Math.PI;
    tip.scale.set(w / (radius * 2.0), 1, d / (radius * 2.0));
    tip.position.y = -h / 2 - depth * 0.8;
    g.add(tip);

    // Buoyancy iron keel ring
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.68, 0.22, 6, 12), mats.iron);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -h / 2 - depth * 0.42;
    g.add(ring);
  }

  // Harbor wooden/concrete pier pilings extending down into the ocean with waterline foam collars
  if (def.hasPilings || def.style === 'pier') {
    const waterY = def.waterlineY ?? -3.6;
    const bottomWorldY = def.pos.y - h / 2;
    if (bottomWorldY > waterY - 0.8) {
      const pilingH = Math.max(2.2, bottomWorldY - waterY + 2.2);
      const pilingGeo = new THREE.CylinderGeometry(0.28, 0.34, pilingH, 8);
      const foamGeo = new THREE.RingGeometry(0.38, 0.72, 12);
      const countX = w >= 12 ? 3 : 2;
      const countZ = d >= 12 ? 3 : 2;
      const ox = Math.max(0.4, w / 2 - 0.55);
      const oz = Math.max(0.4, d / 2 - 0.55);
      const pMat = isConcrete ? mats.concrete : mats.piling;
      const localWaterY = waterY - def.pos.y + 0.06;
      for (let ix = 0; ix < countX; ix++) {
        const px = -ox + (ix / (countX - 1)) * ox * 2;
        for (let iz = 0; iz < countZ; iz++) {
          const isInner = ix > 0 && ix < countX - 1 && iz > 0 && iz < countZ - 1;
          if (isInner) continue;
          const pz = -oz + (iz / (countZ - 1)) * oz * 2;
          const pile = new THREE.Mesh(pilingGeo, pMat);
          pile.position.set(px, -h / 2 - pilingH / 2 + 0.1, pz);
          g.add(pile);
          if (localWaterY < -h / 2 + 0.1) {
            const collar = new THREE.Mesh(foamGeo, mats.foam);
            collar.rotation.x = -Math.PI / 2;
            collar.position.set(px, localWaterY, pz);
            g.add(collar);
          }
        }
      }
      // Cross timber stringer beams beneath wooden piers
      if (w >= 4 && d >= 4) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(w - 0.5, 0.28, 0.28), mats.piling);
        beam.position.set(0, -h / 2 - 0.32, 0);
        g.add(beam);
      }
    }
  }

  void tex;
  return g;
}

export interface CrateVisual {
  root: THREE.Group;
  highlightRing: THREE.Mesh;
  contactShadow: THREE.Mesh;
}

export function buildCrateMesh(def: CrateDef, tex: ProceduralTextureSet, mats: SharedMaterials): CrateVisual {
  const root = new THREE.Group();
  const size = CRATE_HALF_SIZE * 2;
  const mat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: def.kind === 'heavy' ? tex.crateHeavyColor : tex.crateWoodColor,
    normalMap: tex.crateNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: def.kind === 'heavy' ? 0.36 : 0.84,
    metalness: def.kind === 'heavy' ? 0.58 : 0,
    envMapIntensity: def.kind === 'heavy' ? 1.2 : 0.4,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), mat);
  body.castShadow = true;
  body.receiveShadow = true;
  root.add(body);

  // Gleaming brass beacon jewel on heavy Key Cubes so they are unmistakable vs scenery containers
  if (def.kind === 'heavy') {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 0.12, 8), mats.brass);
    collar.position.y = CRATE_HALF_SIZE + 0.05;
    root.add(collar);
    const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), mats.amberGlow);
    jewel.position.y = CRATE_HALF_SIZE + 0.28;
    root.add(jewel);
  }

  // Brass grab handles on opposite sides
  const handleGeo = new THREE.TorusGeometry(0.14, 0.028, 6, 10, Math.PI);
  for (const side of [-1, 1]) {
    const h1 = new THREE.Mesh(handleGeo, mats.brass);
    h1.position.set(side * (CRATE_HALF_SIZE + 0.01), 0, 0);
    h1.rotation.y = Math.PI / 2;
    h1.rotation.z = Math.PI;
    root.add(h1);
  }

  const highlightRing = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 0.88, 24),
    new THREE.MeshBasicMaterial({ color: '#fde047', side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false }),
  );
  highlightRing.rotation.x = -Math.PI / 2;
  highlightRing.position.y = -CRATE_HALF_SIZE + 0.03;
  highlightRing.visible = false;
  root.add(highlightRing);

  const contactShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.72, 16),
    new THREE.MeshBasicMaterial({ map: tex.contactShadow, transparent: true, opacity: 0.42, depthWrite: false }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = -CRATE_HALF_SIZE + 0.02;
  root.add(contactShadow);

  return { root, highlightRing, contactShadow };
}

export function buildCrateResetPadMesh(def: CrateResetPadDef, mats: SharedMaterials): THREE.Group {
  const g = new THREE.Group();
  g.position.set(def.pos.x, def.pos.y, def.pos.z);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.14, 16), mats.iron);
  base.position.y = 0.07;
  g.add(base);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.06, 8, 20), mats.brass);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.15;
  g.add(ring);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.78, 10), mats.iron);
  post.position.set(0, 0.44, -0.58);
  g.add(post);
  const btn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 0.1, 12),
    new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0ea5e9', emissiveIntensity: 1.65, roughness: 0.25, envMapIntensity: 0.25 }),
  );
  btn.position.set(0, 0.88, -0.58);
  g.add(btn);
  return g;
}

export interface PlateVisual {
  root: THREE.Group;
  pad: THREE.Mesh;
  symbolMat: THREE.MeshStandardMaterial;
  rimMat: THREE.MeshStandardMaterial;
  def: PressurePlateDef;
}

export function buildPressurePlateMesh(
  def: PressurePlateDef,
  tex: ProceduralTextureSet,
  mats: SharedMaterials,
): PlateVisual {
  const root = new THREE.Group();
  root.position.set(def.pos.x, def.pos.y, def.pos.z);

  const bezel = new THREE.Mesh(new THREE.CylinderGeometry(def.radius + 0.18, def.radius + 0.28, 0.16, 20), mats.iron);
  bezel.position.y = 0.08;
  bezel.receiveShadow = true;
  root.add(bezel);

  const rimMat = new THREE.MeshStandardMaterial({
    color: PUZZLE_SYMBOL_META[def.symbol].color,
    emissive: PUZZLE_SYMBOL_META[def.symbol].color,
    emissiveIntensity: 0.35,
    roughness: 0.35,
    envMapIntensity: 0.25,
  });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(def.radius + 0.06, 0.06, 8, 24), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.16;
  root.add(rim);

  const symbolMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: tex.symbolIdle[def.symbol],
    roughness: 0.78,
    metalness: 0,
    envMapIntensity: 0.4,
  });
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(def.radius - 0.04, def.radius - 0.02, 0.14, 20), [
    mats.brass,
    symbolMat,
    mats.iron,
  ]);
  pad.position.y = 0.2;
  pad.receiveShadow = true;
  root.add(pad);

  return { root, pad, symbolMat, rimMat, def };
}

export interface LeverVisual {
  root: THREE.Group;
  armPivot: THREE.Group;
  lampMat: THREE.MeshStandardMaterial;
  timerBar: THREE.Mesh;
  def: LeverDef;
}

export function buildLeverMesh(def: LeverDef, tex: ProceduralTextureSet, mats: SharedMaterials): LeverVisual {
  const root = new THREE.Group();
  root.position.set(def.pos.x, def.pos.y, def.pos.z);

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.28, 0.72), mats.iron);
  base.position.y = 0.14;
  root.add(base);

  const badge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.44, 0.44),
    new THREE.MeshBasicMaterial({ map: tex.symbolActive[def.symbol] }),
  );
  badge.position.set(0, 0.22, 0.37);
  root.add(badge);

  const armPivot = new THREE.Group();
  armPivot.position.set(0, 0.3, 0);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.05, 10), mats.brass);
  rod.position.y = 0.52;
  armPivot.add(rod);
  const knob = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 12, 10),
    new THREE.MeshStandardMaterial({ color: PUZZLE_SYMBOL_META[def.symbol].color, roughness: 0.58, metalness: 0, envMapIntensity: 0.45 }),
  );
  knob.position.y = 1.08;
  armPivot.add(knob);
  armPivot.rotation.z = 0.58;
  root.add(armPivot);

  const lampMat = new THREE.MeshStandardMaterial({
    color: '#94a3b8',
    emissive: PUZZLE_SYMBOL_META[def.symbol].color,
    emissiveIntensity: 0.2,
    roughness: 0.22,
    envMapIntensity: 0.25,
  });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), lampMat);
  lamp.position.set(0, 0.52, -0.34);
  root.add(lamp);

  const timerBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.08, 0.08),
    new THREE.MeshBasicMaterial({ color: PUZZLE_SYMBOL_META[def.symbol].color }),
  );
  timerBar.position.set(0, 1.65, 0);
  timerBar.visible = def.latchSeconds > 0;
  root.add(timerBar);

  return { root, armPivot, lampMat, timerBar, def };
}

export interface GateVisual {
  root: THREE.Group;
  frameRoot?: THREE.Group;
  glowMat: THREE.MeshStandardMaterial;
  def: SignalGateDef;
  updateLocks?: (activeFlags: boolean[], gateOpen: boolean) => void;
}

export function buildGateMesh(def: SignalGateDef, tex: ProceduralTextureSet, mats: SharedMaterials): GateVisual {
  const root = new THREE.Group();
  root.position.set(def.pos.x, def.pos.y, def.pos.z);
  const accent = PUZZLE_SYMBOL_META[def.symbol].color;
  const glowMat = new THREE.MeshStandardMaterial({
    color: accent,
    emissive: accent,
    emissiveIntensity: 0.4,
    roughness: 0.3,
  });

  const { x: w, y: h, z: d } = def.size;
  if (def.kind === 'bridge') {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.steel);
    deck.receiveShadow = true;
    root.add(deck);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(w - 0.5, 0.08, d - 0.1), mats.deck);
    strip.position.y = h / 2 + 0.02;
    root.add(strip);
    for (const sx of [-w / 2 + 0.12, w / 2 - 0.12]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, d), glowMat);
      rail.position.set(sx, h / 2 + 0.05, 0);
      root.add(rail);
    }
    const badge = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 1.1),
      new THREE.MeshBasicMaterial({ map: tex.symbolActive[def.symbol] }),
    );
    badge.rotation.x = -Math.PI / 2;
    badge.position.y = h / 2 + 0.07;
    root.add(badge);
    return { root, glowMat, def };
  }

  // Sliding heavy door slab
  const door = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.steel);
  door.castShadow = true;
  door.receiveShadow = true;
  root.add(door);
  const hazard = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.62, d + 0.06), mats.hazard);
  hazard.position.y = -h / 2 + 0.34;
  root.add(hazard);
  const rib = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.24, d + 0.08), mats.brass);
  rib.position.y = h * 0.26;
  root.add(rib);
  const emblem = new THREE.Mesh(
    new THREE.CircleGeometry(0.85, 20),
    new THREE.MeshBasicMaterial({ map: tex.symbolActive[def.symbol], side: THREE.DoubleSide }),
  );
  emblem.position.set(0, 0.05, d / 2 + 0.05);
  root.add(emblem);
  const emblemBack = emblem.clone();
  emblemBack.position.z = -d / 2 - 0.05;
  emblemBack.rotation.y = Math.PI;
  root.add(emblemBack);

  // Static architectural jamb pillars & overhead lintel (remains standing when door slides open!)
  const frameRoot = new THREE.Group();
  frameRoot.position.set(def.pos.x, def.pos.y, def.pos.z);
  const pillarW = 1.15;
  const pillarH = h + 1.8;
  for (const sx of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(pillarW, pillarH, Math.max(1.4, d + 0.7)), mats.stone);
    pillar.position.set(sx * (w / 2 + pillarW / 2 - 0.04), 0.9, 0);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    frameRoot.add(pillar);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(pillarW + 0.28, 0.38, Math.max(1.65, d + 0.95)), mats.brass);
    cap.position.set(pillar.position.x, -h / 2 + pillarH + 0.12, 0);
    frameRoot.add(cap);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(w + pillarW * 2 + 0.4, 0.95, Math.max(1.5, d + 0.8)), mats.iron);
  lintel.position.set(0, -h / 2 + pillarH - 0.3, 0);
  frameRoot.add(lintel);

  let updateLocks: ((activeFlags: boolean[], gateOpen: boolean) => void) | undefined;
  const locks = def.lockConditions ?? [];
  if (locks.length > 0) {
    const boardTitle = def.frameTitle ?? 'Harbor Gate';
    const boardMat = new THREE.MeshBasicMaterial({
      map: createGateLockBoardTexture(
        boardTitle,
        locks,
        locks.map(() => false),
        false,
      ),
    });
    const boardW = Math.max(w + 0.8, 6.4);
    const boardH = boardW * (176 / 640);
    const boardY = -h / 2 + pillarH + boardH / 2 + 0.28;
    const backing = new THREE.Mesh(new THREE.BoxGeometry(boardW + 0.28, boardH + 0.24, 0.36), mats.iron);
    backing.position.set(0, boardY, 0);
    frameRoot.add(backing);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(boardW, boardH), boardMat);
    front.position.set(0, boardY, 0.2);
    frameRoot.add(front);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(boardW, boardH), boardMat);
    back.position.set(0, boardY, -0.2);
    back.rotation.y = Math.PI;
    frameRoot.add(back);

    const lampMats: THREE.MeshStandardMaterial[] = [];
    for (let i = 0; i < locks.length; i++) {
      const symColor = PUZZLE_SYMBOL_META[locks[i].symbol].color;
      const lm = new THREE.MeshStandardMaterial({
        color: '#64748b',
        emissive: symColor,
        emissiveIntensity: 0.25,
        roughness: 0.2,
      });
      lampMats.push(lm);
      const sx = locks.length === 2 ? (i === 0 ? -1 : 1) : i - (locks.length - 1) / 2;
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), lm);
      beacon.position.set(sx * (w / 2 + pillarW / 2 - 0.04), -h / 2 + pillarH + 0.72, 0);
      frameRoot.add(beacon);
    }

    let prevKey = '';
    updateLocks = (activeFlags, gateOpen) => {
      const key = `${gateOpen ? '1' : '0'}:${activeFlags.map((f) => (f ? '1' : '0')).join('')}`;
      if (key === prevKey) return;
      prevKey = key;
      const oldMap = boardMat.map;
      boardMat.map = createGateLockBoardTexture(boardTitle, locks, activeFlags, gateOpen);
      boardMat.needsUpdate = true;
      oldMap?.dispose();
      for (let i = 0; i < lampMats.length; i++) {
        const on = Boolean(activeFlags[i]) || gateOpen;
        lampMats[i].color.set(on ? '#10b981' : '#64748b');
        lampMats[i].emissive.set(on ? '#10d992' : PUZZLE_SYMBOL_META[locks[i].symbol].color);
        lampMats[i].emissiveIntensity = on ? 2.8 : 0.45;
      }
    };
  }

  return { root, frameRoot, glowMat, def, updateLocks };
}

export function buildMovingPlatformMesh(def: MovingPlatformDef, mats: SharedMaterials): THREE.Group {
  const g = new THREE.Group();
  const { x: w, y: h, z: d } = def.size;
  const style = def.style ?? 'default';

  if (style === 'barge') {
    // Floating steel-and-timber harbor pontoon barge
    const hull = new THREE.Mesh(new THREE.BoxGeometry(w, h + 0.25, d), mats.steel);
    hull.position.y = -0.12;
    hull.receiveShadow = true;
    g.add(hull);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w - 0.36, 0.08, d - 0.36), mats.deck);
    deck.position.y = h / 2 + 0.02;
    deck.receiveShadow = true;
    g.add(deck);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.2, d + 0.08), mats.hazard);
    stripe.position.y = h / 2 - 0.14;
    g.add(stripe);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.45, 8), mats.brass);
        bollard.position.set(sx * (w / 2 - 0.28), h / 2 + 0.22, sz * (d / 2 - 0.28));
        g.add(bollard);
      }
    }
    return g;
  }

  const deck = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [
    mats.hazard,
    mats.hazard,
    mats.steel,
    mats.iron,
    mats.hazard,
    mats.hazard,
  ]);
  deck.receiveShadow = true;
  g.add(deck);

  const inner = new THREE.Mesh(new THREE.BoxGeometry(w - 0.45, 0.08, d - 0.45), style === 'crane_hoist' ? mats.deck : mats.cream);
  inner.position.y = h / 2 + 0.02;
  inner.receiveShadow = true;
  g.add(inner);

  const accent = def.symbol ? PUZZLE_SYMBOL_META[def.symbol].color : '#f0ab3c';
  const lampMat = new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 2.2, roughness: 0.25, envMapIntensity: 0.2 });
  const spreaderY = h / 2 + 3.45;
  const upAxis = new THREE.Vector3(0, 1, 0);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = sx * (w / 2 - 0.2);
      const pz = sz * (d / 2 - 0.2);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.85, 8), mats.brass);
      post.position.set(px, h / 2 + 0.42, pz);
      g.add(post);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), lampMat);
      bulb.position.set(px, h / 2 + 0.88, pz);
      g.add(bulb);
      if (style === 'crane_hoist') {
        const start = new THREE.Vector3(px, h / 2 + 0.88, pz);
        const end = new THREE.Vector3(0, spreaderY, 0);
        const dir = end.clone().sub(start);
        const slingLen = dir.length();
        const sling = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, slingLen, 6), mats.iron);
        sling.position.copy(start).add(end).multiplyScalar(0.5);
        sling.quaternion.setFromUnitVectors(upAxis, dir.normalize());
        g.add(sling);
      }
    }
  }
  if (style === 'crane_hoist') {
    const spreader = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.48, 0.88), mats.hazard);
    spreader.position.set(0, spreaderY + 0.18, 0);
    g.add(spreader);
    const shackle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.28, 8), mats.brass);
    shackle.position.set(0, spreaderY + 0.5, 0);
    g.add(shackle);
    const mainCable = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 1.0, 8), mats.iron);
    mainCable.position.set(0, spreaderY + 1.0, 0);
    g.add(mainCable);
    g.userData = {
      cables: [mainCable],
      cableBaseLocalY: spreaderY + 0.56,
      cableTopWorldY: def.cableTopY ?? (def.waypoints[1]?.y ?? def.waypoints[0].y) + 8.5,
    };
  }
  return g;
}

export interface ConveyorVisual {
  root: THREE.Group;
  beltTex: THREE.CanvasTexture;
  speed: number;
}

export function buildConveyorMesh(def: ConveyorDef, tex: ProceduralTextureSet, mats: SharedMaterials): ConveyorVisual {
  const root = new THREE.Group();
  root.position.set(def.pos.x, def.pos.y, def.pos.z);
  const { x: w, y: h, z: d } = def.size;

  const alongZ = Math.abs(def.dirZ) >= Math.abs(def.dirX);
  const beltTex = tex.conveyorColor.clone();
  beltTex.needsUpdate = true;
  if (alongZ) {
    beltTex.repeat.set(1, Math.max(1, d / 3));
  } else {
    beltTex.rotation = Math.PI / 2;
    beltTex.center.set(0.5, 0.5);
    beltTex.repeat.set(1, Math.max(1, w / 3));
  }

  const beltMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: beltTex, roughness: 0.86, metalness: 0, envMapIntensity: 0.35 });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [
    mats.iron,
    mats.iron,
    beltMat,
    mats.iron,
    mats.iron,
    mats.iron,
  ]);
  frame.receiveShadow = true;
  root.add(frame);

  // Brass side guards
  const guardLen = alongZ ? d : w;
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(alongZ ? 0.16 : guardLen, 0.18, alongZ ? guardLen : 0.16),
      mats.brass,
    );
    rail.position.set(alongZ ? side * (w / 2) : 0, h / 2 + 0.05, alongZ ? 0 : side * (d / 2));
    root.add(rail);
  }

  const dirSign = alongZ ? Math.sign(def.dirZ) : -Math.sign(def.dirX);
  return { root, beltTex, speed: def.speed * dirSign * 0.42 };
}

export interface WindFanVisual {
  root: THREE.Group;
  rotor: THREE.Group;
  stream: THREE.Mesh;
  def: WindFanDef;
}

export function buildWindFanMesh(def: WindFanDef, mats: SharedMaterials): WindFanVisual {
  const root = new THREE.Group();
  root.position.set(def.pos.x, def.pos.y, def.pos.z);

  const shroud = new THREE.Mesh(new THREE.TorusGeometry(def.radius, 0.24, 10, 24), mats.iron);
  shroud.rotation.x = Math.PI / 2;
  shroud.position.y = 0.2;
  root.add(shroud);

  const brassRim = new THREE.Mesh(new THREE.TorusGeometry(def.radius - 0.16, 0.08, 8, 24), mats.brass);
  brassRim.rotation.x = Math.PI / 2;
  brassRim.position.y = 0.34;
  root.add(brassRim);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(def.radius - 0.1, def.radius, 0.24, 20), mats.iron);
  base.position.y = 0.06;
  root.add(base);

  const rotor = new THREE.Group();
  rotor.position.y = 0.28;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 0.25, 12), mats.brass);
  rotor.add(hub);
  const bladeGeo = new THREE.BoxGeometry(def.radius * 0.85, 0.05, 0.42);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const b = new THREE.Mesh(bladeGeo, mats.cream);
    b.position.set(Math.cos(a) * def.radius * 0.46, 0, Math.sin(a) * def.radius * 0.46);
    b.rotation.y = -a;
    b.rotation.x = 0.28;
    rotor.add(b);
  }
  root.add(rotor);

  const stream = new THREE.Mesh(
    new THREE.CylinderGeometry(def.radius * 0.85, def.radius * 0.72, def.height, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: '#e0f2fe',
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  stream.position.y = def.height / 2 + 0.3;
  root.add(stream);

  return { root, rotor, stream, def };
}

export interface SeesawVisual {
  root: THREE.Group;
  beamPivot: THREE.Group;
  def: SeesawDef;
}

export function buildSeesawMesh(def: SeesawDef, mats: SharedMaterials): SeesawVisual {
  const root = new THREE.Group();
  root.position.set(def.pivot.x, def.pivot.y, def.pivot.z);

  // Fulcrum A-frame piers extending downward so seesaws look anchored over water/piers
  for (const side of [-1, 1]) {
    const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.56, 4.6, 6), mats.iron);
    if (def.axis === 'z') pier.position.set(side * (def.width / 2 + 0.36), -2.2, 0);
    else pier.position.set(0, -2.2, side * (def.width / 2 + 0.36));
    root.add(pier);
  }
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, def.width + 1.1, 12), mats.brass);
  if (def.axis === 'z') axle.rotation.z = Math.PI / 2;
  else axle.rotation.x = Math.PI / 2;
  root.add(axle);

  const beamPivot = new THREE.Group();
  const sx = def.axis === 'z' ? def.width : def.length;
  const sz = def.axis === 'z' ? def.length : def.width;
  const plank = new THREE.Mesh(new THREE.BoxGeometry(sx, def.thickness, sz), mats.deck);
  plank.receiveShadow = true;
  plank.castShadow = true;
  beamPivot.add(plank);

  const band = new THREE.Mesh(
    new THREE.BoxGeometry(def.axis === 'z' ? sx + 0.08 : 0.7, def.thickness + 0.08, def.axis === 'z' ? 0.7 : sz + 0.08),
    mats.brass,
  );
  beamPivot.add(band);

  for (const end of [-1, 1]) {
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(def.axis === 'z' ? sx + 0.05 : 0.55, def.thickness + 0.05, def.axis === 'z' ? 0.55 : sz + 0.05),
      mats.hazard,
    );
    if (def.axis === 'z') cap.position.z = end * (def.length / 2 - 0.25);
    else cap.position.x = end * (def.length / 2 - 0.25);
    beamPivot.add(cap);
  }

  root.add(beamPivot);
  return { root, beamPivot, def };
}

export interface SweeperVisual {
  root: THREE.Group;
  armPivot: THREE.Group;
}

export function buildSweeperMesh(def: SweeperDef, mats: SharedMaterials): SweeperVisual {
  const root = new THREE.Group();
  root.position.set(def.pivot.x, def.pivot.y, def.pivot.z);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.8, 1.35, 16), mats.hazard);
  hub.castShadow = true;
  root.add(hub);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.66, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), mats.brass);
  cap.position.y = 0.67;
  root.add(cap);

  const armPivot = new THREE.Group();
  const dirs = def.bothSides ? [0, Math.PI] : [0];
  for (const offset of dirs) {
    const arm = new THREE.Group();
    arm.rotation.y = offset;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(def.armRadius, def.armRadius, def.armLength, 12), mats.crimson);
    pole.rotation.z = Math.PI / 2;
    pole.position.x = def.armLength / 2;
    pole.castShadow = true;
    arm.add(pole);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(def.armRadius * 1.25, 12, 10), mats.brass);
    tip.position.x = def.armLength;
    arm.add(tip);
    armPivot.add(arm);
  }
  root.add(armPivot);
  return { root, armPivot };
}

export type CheckpointStatus = 'idle' | 'reached' | 'active';

export interface CheckpointVisual {
  root: THREE.Group;
  flag: THREE.Mesh;
  halo: THREE.Mesh;
  lanternMat: THREE.MeshStandardMaterial;
  flagMat: THREE.MeshStandardMaterial;
  plaqueMat: THREE.MeshBasicMaterial;
  status: CheckpointStatus;
  setState: (next: CheckpointStatus) => void;
  index: number;
}

export function buildCheckpointMesh(def: CheckpointDef, mats: SharedMaterials): CheckpointVisual {
  const root = new THREE.Group();
  root.position.set(def.pos.x, def.pos.y, def.pos.z);

  const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.3, 0.14, 16), mats.iron);
  pad.position.y = 0.07;
  root.add(pad);

  const halo = new THREE.Mesh(
    new THREE.RingGeometry(1.22, 1.56, 24),
    new THREE.MeshBasicMaterial({
      color: '#34d399',
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.16;
  halo.visible = false;
  root.add(halo);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 3.2, 10), mats.brass);
  mast.position.set(0.95, 1.65, 0);
  mast.castShadow = true;
  root.add(mast);

  const lanternMat = new THREE.MeshStandardMaterial({
    color: '#94a3b8',
    emissive: '#f59e0b',
    emissiveIntensity: 0.25,
    roughness: 0.2,
  });
  const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.28), lanternMat);
  lantern.position.set(0.95, 3.42, 0);
  root.add(lantern);

  const flagMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.88, metalness: 0, envMapIntensity: 0.38, side: THREE.DoubleSide });
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.56), flagMat);
  flag.position.set(0.38, 1.65, 0);
  root.add(flag);

  const texIdle = createCheckpointPlaqueTexture(def.index, 'idle');
  const texReached = createCheckpointPlaqueTexture(def.index, 'reached');
  const texActive = createCheckpointPlaqueTexture(def.index, 'active');
  const plaqueMat = new THREE.MeshBasicMaterial({ map: texIdle, side: THREE.DoubleSide });
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.44), plaqueMat);
  plaque.position.set(0.95, 1.15, 0.16);
  const plaqueBack = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.5, 0.06), mats.iron);
  plaqueBack.position.set(0.95, 1.15, 0.12);
  root.add(plaqueBack, plaque);

  const vis: CheckpointVisual = {
    root,
    flag,
    halo,
    lanternMat,
    flagMat,
    plaqueMat,
    status: 'idle',
    setState: (next: CheckpointStatus) => {
      if (vis.status === next) return;
      vis.status = next;
      halo.visible = next === 'active';
      plaqueMat.map = next === 'active' ? texActive : next === 'reached' ? texReached : texIdle;
      plaqueMat.needsUpdate = true;
      if (next === 'active') {
        lanternMat.color.set('#10b981');
        lanternMat.emissive.set('#10d992');
        lanternMat.emissiveIntensity = 2.6;
        flagMat.color.set('#0f9f72');
      } else if (next === 'reached') {
        lanternMat.color.set('#14b8a6');
        lanternMat.emissive.set('#0ea57a');
        lanternMat.emissiveIntensity = 1.2;
        flagMat.color.set('#0d9488');
      } else {
        lanternMat.color.set('#94a3b8');
        lanternMat.emissive.set('#f59e0b');
        lanternMat.emissiveIntensity = 0.25;
        flagMat.color.set('#64748b');
      }
    },
    index: def.index,
  };
  return vis;
}

export interface CoinCacheVisual {
  root: THREE.Group;
  spinner: THREE.Group;
  id: string;
}

export function buildCoinCacheMesh(def: CoinCacheDef, mats: SharedMaterials): CoinCacheVisual {
  const root = new THREE.Group();
  root.position.set(def.pos.x, def.pos.y, def.pos.z);

  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 0.28, 12), mats.iron);
  ped.position.y = 0.14;
  root.add(ped);

  const spinner = new THREE.Group();
  spinner.position.y = 1.05;
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#f5bd1f',
    emissive: '#f59e0b',
    emissiveIntensity: 0.75,
    metalness: 0.88,
    roughness: 0.18,
    envMapIntensity: 1.5,
  });
  const coin = new THREE.Mesh(createCogGeometry(8, 0.48, 0.36, 0.12, 0.16), goldMat);
  spinner.add(coin);
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.18), mats.emeraldGlow);
  spinner.add(gem);
  root.add(spinner);

  return { root, spinner, id: def.id };
}

export interface FinishArchVisual {
  root: THREE.Group;
  halo: THREE.Object3D;
  bell: THREE.Object3D;
}

export function buildFinishArchMesh(pos: Vec3, mats: SharedMaterials): FinishArchVisual {
  const root = new THREE.Group();
  root.position.set(pos.x, pos.y, pos.z);

  const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.55, 0.18, 24), mats.brass);
  pad.position.y = 0.09;
  root.add(pad);
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.2, 24), mats.emeraldGlow);
  inner.position.y = 0.1;
  root.add(inner);

  for (const sx of [-2.4, 2.4]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.85, 5.2, 0.95), mats.stone);
    pillar.position.set(sx, 2.6, -1.2);
    pillar.castShadow = true;
    root.add(pillar);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.42, 1.25), mats.brass);
    cap.position.set(sx, 5.3, -1.2);
    root.add(cap);
  }

  const arch = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.34, 10, 24, Math.PI), mats.brass);
  arch.position.set(0, 5.2, -1.2);
  root.add(arch);

  const halo = new THREE.Mesh(createCogGeometry(12, 1.45, 1.18, 0.85, 0.18), mats.amberGlow);
  halo.position.set(0, 6.2, -1.2);
  root.add(halo);

  const bell = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.85, 14), mats.brass);
  bell.position.set(0, 5.4, -1.2);
  root.add(bell);

  return { root, halo, bell };
}

export function buildConduitMesh(def: ConduitDef): { group: THREE.Group; mat: THREE.MeshStandardMaterial; signalId: string } {
  const group = new THREE.Group();
  const color = PUZZLE_SYMBOL_META[def.symbol].color;
  const mat = new THREE.MeshStandardMaterial({
    color: '#475569',
    emissive: color,
    emissiveIntensity: 0.1,
    roughness: 0.4,
  });
  for (let i = 0; i < def.points.length - 1; i++) {
    const a = def.points[i];
    const b = def.points[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.05) continue;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, len), mat);
    seg.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    seg.lookAt(b.x, b.y, b.z);
    group.add(seg);
  }
  return { group, mat, signalId: def.signalId };
}

export interface LandmarkVisual {
  root: THREE.Group;
  spinners: THREE.Object3D[];
}

export function buildLandmarkMesh(
  def: LandmarkDef,
  mats: SharedMaterials,
  tex?: ProceduralTextureSet,
): LandmarkVisual {
  if (tex) {
    const built = buildHarborAndWorldLandmark(def, tex, mats);
    if (built) return built;
  }

  const root = new THREE.Group();
  root.position.set(def.pos.x, def.pos.y, def.pos.z);
  root.rotation.y = def.rotY ?? 0;
  const s = def.scale ?? 1;
  root.scale.setScalar(s);
  const spinners: THREE.Object3D[] = [];

  if (def.kind === 'crane') {
    const rock = new THREE.Mesh(new THREE.ConeGeometry(2.6, 5.5, 6), mats.rock);
    rock.rotation.x = Math.PI;
    rock.position.y = -2.7;
    root.add(rock);
    const mast = new THREE.Mesh(new THREE.BoxGeometry(1.1, 14, 1.1), mats.iron);
    mast.position.y = 7;
    root.add(mast);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.8, 1.9), mats.brass);
    cab.position.y = 14;
    root.add(cab);
    const boomGroup = new THREE.Group();
    boomGroup.position.y = 14.6;
    boomGroup.userData = { spinAxis: 'y', spinSpeed: 0.08 };
    const boom = new THREE.Mesh(new THREE.BoxGeometry(12, 0.75, 0.75), mats.hazard);
    boom.position.x = -2.5;
    boomGroup.add(boom);
    const weight = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.6, 1.6), mats.stone);
    weight.position.set(3.4, -0.3, 0);
    boomGroup.add(weight);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 5.5, 6), mats.iron);
    cable.position.set(-7.6, -2.8, 0);
    boomGroup.add(cable);
    const hook = new THREE.Mesh(new THREE.ConeGeometry(0.65, 0.9, 10), mats.brass);
    hook.position.set(-7.6, -5.8, 0);
    boomGroup.add(hook);
    root.add(boomGroup);
    spinners.push(boomGroup);
  } else if (def.kind === 'windmill') {
    const rock = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.0, 4.5, 8), mats.rock);
    rock.position.y = -2.2;
    root.add(rock);
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 2.2, 10, 8), mats.stone);
    tower.position.y = 5;
    root.add(tower);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.8, 2.2, 8), mats.crimson);
    roof.position.y = 11.1;
    root.add(roof);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.65, 8), mats.brass);
    hub.rotation.x = Math.PI / 2;
    hub.position.set(0, 8.6, 1.5);
    root.add(hub);
    // Vertical wheel rotating around Z axis (facing forward like a real windmill, never a flat fan)
    const wheel = new THREE.Group();
    wheel.position.set(0, 8.6, 1.68);
    wheel.userData = { spinAxis: 'z', spinSpeed: 0.56 };
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const spar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 5.4, 0.16), mats.timber);
      spar.position.set(Math.sin(a) * 2.5, Math.cos(a) * 2.5, 0);
      spar.rotation.z = -a;
      wheel.add(spar);
      const sail = new THREE.Mesh(new THREE.BoxGeometry(1.25, 3.8, 0.06), mats.cream);
      sail.position.set(Math.sin(a) * 2.9 + Math.cos(a) * 0.65, Math.cos(a) * 2.9 - Math.sin(a) * 0.65, 0.06);
      sail.rotation.z = -a;
      wheel.add(sail);
    }
    root.add(wheel);
    spinners.push(wheel);
  } else if (def.kind === 'gear_tower') {
    const rock = new THREE.Mesh(new THREE.ConeGeometry(2.8, 5.6, 6), mats.rock);
    rock.rotation.x = Math.PI;
    rock.position.y = -2.8;
    root.add(rock);
    const col = new THREE.Mesh(new THREE.BoxGeometry(2.2, 12, 2.2), mats.stone);
    col.position.y = 6;
    root.add(col);
    const g1 = new THREE.Mesh(createCogGeometry(12, 3.1, 2.5, 0.7, 0.45), mats.brass);
    g1.position.set(0, 7.5, 1.4);
    g1.userData = { spinAxis: 'z', spinSpeed: 0.45 };
    root.add(g1);
    const g2 = new THREE.Mesh(createCogGeometry(8, 2.0, 1.55, 0.45, 0.4), mats.iron);
    g2.position.set(3.4, 10.6, 1.4);
    g2.userData = { spinAxis: 'z', spinSpeed: -0.68 };
    root.add(g2);
    spinners.push(g1, g2);
  } else if (def.kind === 'chimney') {
    const rock = new THREE.Mesh(new THREE.ConeGeometry(2.2, 4.5, 6), mats.rock);
    rock.rotation.x = Math.PI;
    rock.position.y = -2.2;
    root.add(rock);
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.2, 2.8), mats.stone);
    base.position.y = 1.6;
    root.add(base);
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.25, 9, 10), mats.crimson);
    stack.position.y = 7.5;
    root.add(stack);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.55, 10), mats.brass);
    band.position.y = 11.7;
    root.add(band);
  } else {
    // Distant floating islet silhouette
    const rock = new THREE.Mesh(new THREE.ConeGeometry(3.4, 7.2, 6), mats.rock);
    rock.rotation.x = Math.PI;
    root.add(rock);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.4, 0.9, 6), mats.stone);
    cap.position.y = 4.0;
    root.add(cap);
    const hut = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.0, 2.2), mats.cream);
    hut.position.y = 5.4;
    root.add(hut);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.9, 1.4, 4), mats.timber);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 7.1;
    root.add(roof);
  }

  return { root, spinners };
}
