import * as THREE from 'three';
import type { LandmarkDef, SceneryPropDef, WorldThemeSpec } from '../shared/types.ts';
import type { LandmarkVisual, SharedMaterials } from './props.ts';
import type { ProceduralTextureSet } from './textures.ts';

export interface OceanHandle {
  group: THREE.Group;
  applyTheme: (theme: WorldThemeSpec) => void;
  update: (dt: number, elapsed: number, camX: number, camZ: number) => void;
  dispose: () => void;
}

/**
 * Animated sunlit ocean / water plane using a single low-poly quad (no heavy subdivided
 * vertex grid so software WebGL stays fast) with scrolling dual-layer wave normals and
 * shallow-to-deep color blend + horizon sun sparkle.
 */
export function buildOceanSurface(tex: ProceduralTextureSet, isSoftwareGl: boolean): OceanHandle {
  const group = new THREE.Group();
  const geo = new THREE.PlaneGeometry(860, 860, 1, 1);

  const uniforms = {
    uTime: { value: 0 },
    uShallow: { value: new THREE.Color('#16748f') },
    uDeep: { value: new THREE.Color('#093550') },
    uFoam: { value: new THREE.Color('#cde3ec') },
    uSunColor: { value: new THREE.Color('#ffeec2') },
    uSunDir: { value: new THREE.Vector3(0.46, 0.62, -0.64).normalize() },
    uWaveSpeed: { value: 0.42 },
  };

  const mat = isSoftwareGl
    ? new THREE.MeshStandardMaterial({
        color: '#ffffff',
        normalMap: tex.waterNormal,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughness: 0.42,
        metalness: 0.04,
        envMapIntensity: 0.35,
      })
    : new THREE.MeshPhysicalMaterial({
        color: '#ffffff',
        normalMap: tex.waterNormal,
        normalScale: new THREE.Vector2(0.65, 0.65),
        roughness: 0.34,
        metalness: 0.04,
        clearcoat: 0.18,
        clearcoatRoughness: 0.34,
        envMapIntensity: 0.38,
      });

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vOceanWorld;')
      .replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvOceanWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform vec3 uShallow;
        uniform vec3 uDeep;
        uniform vec3 uFoam;
        uniform vec3 uSunColor;
        uniform vec3 uSunDir;
        uniform float uWaveSpeed;
        varying vec3 vOceanWorld;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float distCorridor = length(vec2(vOceanWorld.x * 0.011, (vOceanWorld.z + 78.0) * 0.0055));
        float depthMix = smoothstep(0.28, 1.45, distCorridor);
        float w1 = sin(vOceanWorld.x * 0.18 + uTime * uWaveSpeed * 2.1 + sin(vOceanWorld.z * 0.11));
        float w2 = cos(vOceanWorld.z * 0.22 - uTime * uWaveSpeed * 1.7 + cos(vOceanWorld.x * 0.09));
        float crest = smoothstep(0.76, 1.0, (w1 + w2) * 0.5 + 0.35);
        vec3 baseWater = mix(uShallow, uDeep, depthMix);
        baseWater = mix(baseWater, uFoam, crest * 0.14 * (1.0 - depthMix * 0.6));
        // Gentle solar glint along wave ripples without triggering bloom
        vec3 viewDirW = normalize(cameraPosition - vOceanWorld);
        vec3 halfV = normalize(uSunDir + viewDirW);
        vec3 wNorm = normalize(vec3(w1 * 0.12, 1.0, w2 * 0.12));
        float glint = pow(max(dot(wNorm, halfV), 0.0), 72.0);
        baseWater += uSunColor * glint * 0.18;
        diffuseColor.rgb = baseWater;`,
      );
  };
  mat.customProgramCacheKey = () => `skybound-ocean-${isSoftwareGl ? 'sw' : 'hw'}`;

  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = !isSoftwareGl;
  mesh.renderOrder = -1;
  group.add(mesh);

  // Subtle ambient drifting horizon sparkles / soft depth plane sits right underneath
  let waveSpeed = 0.42;
  let waterY = -3.6;
  group.position.y = waterY;

  return {
    group,
    applyTheme: (theme) => {
      group.visible = theme.water.enabled;
      waterY = theme.water.levelY;
      group.position.y = waterY;
      waveSpeed = theme.water.waveSpeed;
      uniforms.uShallow.value.set(theme.water.shallowColor);
      uniforms.uDeep.value.set(theme.water.deepColor);
      uniforms.uFoam.value.set(theme.water.foamColor);
      uniforms.uSunColor.value.set(theme.water.specularColor);
      uniforms.uSunDir.value.set(theme.sunDir[0], theme.sunDir[1], theme.sunDir[2]).normalize();
      uniforms.uWaveSpeed.value = waveSpeed;
    },
    update: (dt, elapsed, camX, camZ) => {
      if (!group.visible) return;
      uniforms.uTime.value = elapsed;
      tex.waterNormal.offset.x = (tex.waterNormal.offset.x + dt * 0.024 * waveSpeed) % 1;
      tex.waterNormal.offset.y = (tex.waterNormal.offset.y + dt * 0.017 * waveSpeed) % 1;
      // Keep the giant ocean centered around the camera on coarse steps to avoid UV swimming
      group.position.x = Math.round(camX / 25) * 25;
      group.position.z = Math.round(camZ / 25) * 25;
      group.position.y = waterY + Math.sin(elapsed * 0.9) * 0.035;
    },
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

export function updateSkyDomeTheme(skyDome: THREE.Mesh, theme: WorldThemeSpec): void {
  const mat = skyDome.material as THREE.ShaderMaterial;
  if (!mat.uniforms) return;
  if (mat.uniforms.topColor) mat.uniforms.topColor.value.set(theme.skyTop);
  if (mat.uniforms.midColor) mat.uniforms.midColor.value.set(theme.skyMid);
  if (mat.uniforms.horizonColor) mat.uniforms.horizonColor.value.set(theme.skyHorizon);
  if (mat.uniforms.bottomColor) mat.uniforms.bottomColor.value.set(theme.skyBottom);
  if (mat.uniforms.sunColor) mat.uniforms.sunColor.value.set(theme.sunColor);
  if (mat.uniforms.sunDir) {
    mat.uniforms.sunDir.value.set(theme.sunDir[0], theme.sunDir[1], theme.sunDir[2]).normalize();
  }
}

export interface AmbientMotesHandle {
  mesh: THREE.InstancedMesh;
  setColor: (hex: string) => void;
  update: (elapsed: number, cx: number, cy: number, cz: number, visible: boolean) => void;
  dispose: () => void;
}

const _moteDummy = new THREE.Object3D();

export function buildAmbientMotes(count = 72): AmbientMotesHandle {
  const geo = new THREE.OctahedronGeometry(0.065, 0);
  const mat = new THREE.MeshBasicMaterial({
    color: '#dcebf4',
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;

  const seeds: Array<{ ox: number; oy: number; oz: number; sp: number; ph: number; sc: number }> = [];
  for (let i = 0; i < count; i++) {
    const a = i * 2.39996;
    const r = 4 + (i % 13) * 2.4;
    seeds.push({
      ox: Math.cos(a) * r,
      oy: -1.5 + (i % 9) * 1.45,
      oz: Math.sin(a) * r - 6,
      sp: 0.35 + (i % 5) * 0.14,
      ph: i * 0.77,
      sc: 0.65 + (i % 4) * 0.28,
    });
  }

  return {
    mesh,
    setColor: (hex) => {
      mat.color.set(hex);
    },
    update: (elapsed, cx, cy, cz, visible) => {
      mesh.visible = visible;
      if (!visible) return;
      for (let i = 0; i < count; i++) {
        const s = seeds[i];
        _moteDummy.position.set(
          cx + s.ox + Math.sin(elapsed * s.sp + s.ph) * 1.4,
          cy + s.oy + Math.cos(elapsed * s.sp * 0.8 + s.ph) * 0.9,
          cz + s.oz + Math.cos(elapsed * s.sp * 0.6 + s.ph) * 1.1,
        );
        _moteDummy.scale.setScalar(s.sc * (0.75 + 0.25 * Math.sin(elapsed * 1.8 + s.ph)));
        _moteDummy.updateMatrix();
        mesh.setMatrixAt(i, _moteDummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

const CONTAINER_PALETTE: Record<string, string> = {
  red: '#b94132',
  teal: '#1f7a8c',
  navy: '#274c77',
  ochre: '#c98a2e',
  rust: '#9c4a2d',
  green: '#3a7d5c',
};

function makeContainerBox(
  tex: ProceduralTextureSet,
  mats: SharedMaterials,
  colorHex: string,
  w = 4.6,
  h = 2.35,
  d = 2.25,
): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    map: tex.corrugatedColor,
    normalMap: tex.corrugatedNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.76,
    metalness: 0.18,
    envMapIntensity: 0.55,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Corner steel frame castings (distinct industrial silhouette vs puzzle crates)
  const postGeo = new THREE.BoxGeometry(0.18, h + 0.04, 0.18);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(postGeo, mats.iron);
      post.position.set(sx * (w / 2 - 0.08), h / 2, sz * (d / 2 - 0.08));
      g.add(post);
    }
  }
  const railGeo = new THREE.BoxGeometry(w + 0.04, 0.14, 0.16);
  for (const sy of [0.08, h - 0.06]) {
    for (const sz of [-1, 1]) {
      const rail = new THREE.Mesh(railGeo, mats.iron);
      rail.position.set(0, sy, sz * (d / 2 - 0.06));
      g.add(rail);
    }
  }
  // Subtle crisp painted side stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(w * 0.68, 0.24, d + 0.04), mats.cream);
  stripe.position.set(0, h * 0.62, 0);
  g.add(stripe);
  return g;
}

/**
 * Builds composite 3–12 part procedural landmarks for World 1 (Harbor & Cargo Docks)
 * and silhouette landmarks for Worlds 2–5.
 */
export function buildHarborAndWorldLandmark(
  def: LandmarkDef,
  tex: ProceduralTextureSet,
  mats: SharedMaterials,
): LandmarkVisual | null {
  const root = new THREE.Group();
  root.position.set(def.pos.x, def.pos.y, def.pos.z);
  root.rotation.y = def.rotY ?? 0;
  root.scale.setScalar(def.scale ?? 1);
  const spinners: THREE.Object3D[] = [];

  if (def.kind === 'lighthouse') {
    // Stepped stone seawall plinth + waterline foam collar
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 5.2, 4.2, 12), mats.stone);
    plinth.position.y = 1.2;
    plinth.receiveShadow = true;
    root.add(plinth);
    const collar = new THREE.Mesh(
      new THREE.RingGeometry(4.9, 6.2, 20),
      new THREE.MeshBasicMaterial({ color: '#cde3ec', transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false }),
    );
    collar.rotation.x = -Math.PI / 2;
    collar.position.y = -0.3;
    root.add(collar);

    // Tapered striped masonry tower (5 stacked bands: cream & crimson)
    const bandH = 3.2;
    for (let i = 0; i < 5; i++) {
      const rBot = 3.3 - i * 0.34;
      const rTop = 3.3 - (i + 1) * 0.34;
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(rTop, rBot, bandH, 12),
        i % 2 === 0 ? mats.cream : mats.crimson,
      );
      seg.position.y = 3.2 + i * bandH + bandH / 2;
      seg.castShadow = true;
      root.add(seg);
    }

    // Brass observation gallery deck & railing ring
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.0, 0.55, 12), mats.iron);
    deck.position.y = 19.4;
    root.add(deck);
    const rail = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.1, 6, 18), mats.brass);
    rail.rotation.x = Math.PI / 2;
    rail.position.y = 20.15;
    root.add(rail);

    // Glowing amber lantern room
    const lanternMat = new THREE.MeshStandardMaterial({
      color: '#fde047',
      emissive: '#fbbf24',
      emissiveIntensity: 2.3,
      roughness: 0.18,
      envMapIntensity: 0.2,
    });
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.5, 2.4, 10), lanternMat);
    lantern.position.y = 20.9;
    root.add(lantern);

    // Copper-crimson cupola dome + spire
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.9, 2.6, 12), mats.crimson);
    roof.position.y = 23.4;
    root.add(roof);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 2.0, 6), mats.brass);
    spire.position.y = 25.4;
    root.add(spire);

    // Gently rotating dual light-beam cone
    const beamPivot = new THREE.Group();
    beamPivot.position.y = 20.9;
    beamPivot.userData = { spinAxis: 'y', spinSpeed: 0.34 };
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#fef3c7',
      transparent: true,
      opacity: 0.09,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    for (const dir of [-1, 1]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(4.2, 22, 12, 1, true), beamMat);
      cone.rotation.z = dir * (Math.PI / 2);
      cone.position.x = dir * 11.4;
      beamPivot.add(cone);
    }
    root.add(beamPivot);
    spinners.push(beamPivot);
    return { root, spinners };
  }

  if (def.kind === 'tugboat') {
    const hullColor = def.colorVariant === 'teal' ? '#1c4e63' : '#263445';
    const cabinColor = def.colorVariant === 'teal' ? '#d98a2b' : '#c94435';
    const boat = new THREE.Group();
    boat.userData = { bobPhase: (def.pos.x * 0.3 + def.pos.z * 0.2) % 6.28, bobAmp: 0.12 };

    const hullMat = new THREE.MeshStandardMaterial({ color: hullColor, roughness: 0.74, metalness: 0.12, envMapIntensity: 0.5 });
    const keelMat = new THREE.MeshStandardMaterial({ color: '#842820', roughness: 0.84, metalness: 0, envMapIntensity: 0.38 });
    const cabinMat = new THREE.MeshStandardMaterial({ color: cabinColor, roughness: 0.76, metalness: 0, envMapIntensity: 0.4 });
    const glassMat = new THREE.MeshStandardMaterial({ color: '#7dd3fc', roughness: 0.18, metalness: 0.35, envMapIntensity: 0.9, emissive: '#0c4a6e', emissiveIntensity: 0.25 });

    // Lower hull + tapered bow
    const keel = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.9, 7.2), keelMat);
    keel.position.y = 0.05;
    boat.add(keel);
    const hull = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.25, 7.6), hullMat);
    hull.position.y = 0.95;
    hull.castShadow = true;
    boat.add(hull);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(2.65, 2.2, 4), hullMat);
    bow.rotation.y = Math.PI / 4;
    bow.rotation.x = -Math.PI / 2;
    bow.scale.set(1.0, 1.0, 0.48);
    bow.position.set(0, 0.92, -4.65);
    boat.add(bow);

    // Timber working deck & rubber tire fenders
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.16, 6.9), mats.deck);
    deck.position.y = 1.62;
    boat.add(deck);
    const tireGeo = new THREE.TorusGeometry(0.32, 0.14, 6, 10);
    for (const sx of [-1, 1]) {
      for (const tz of [-1.8, 0.2, 2.1]) {
        const tire = new THREE.Mesh(tireGeo, mats.iron);
        tire.rotation.y = Math.PI / 2;
        tire.position.set(sx * 1.92, 0.95, tz);
        boat.add(tire);
      }
    }

    // Two-tier wheelhouse & bridge windows
    const lowerCab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.65, 3.2), mats.cream);
    lowerCab.position.set(0, 2.5, -0.4);
    boat.add(lowerCab);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.35, 2.3), cabinMat);
    bridge.position.set(0, 3.95, -0.6);
    boat.add(bridge);
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.56, 1.9), glassMat);
    win.position.set(0, 4.08, -0.75);
    boat.add(win);

    // Smokestack + mast
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 2.0, 10), cabinMat);
    stack.position.set(0, 4.85, 1.0);
    boat.add(stack);
    const stackTop = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.42, 10), mats.iron);
    stackTop.position.set(0, 5.75, 1.0);
    boat.add(stackTop);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.2, 6), mats.brass);
    mast.position.set(0, 5.65, -0.8);
    boat.add(mast);

    // Subtle waterline foam oval
    const wake = new THREE.Mesh(
      new THREE.RingGeometry(2.5, 3.35, 18),
      new THREE.MeshBasicMaterial({ color: '#cde3ec', transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false }),
    );
    wake.rotation.x = -Math.PI / 2;
    wake.scale.set(0.85, 1.65, 1);
    wake.position.y = 0.08;
    root.add(wake, boat);
    spinners.push(boat);
    return { root, spinners };
  }

  if (def.kind === 'crane_hoist') {
    // Tall yellow-and-slate harbor vertical-hoist tower crane (jib fixed; hoist moves strictly vertically!)
    const yellowMat = new THREE.MeshStandardMaterial({ color: '#d48f1c', roughness: 0.68, metalness: 0.2, envMapIntensity: 0.55 });
    const jibLen = def.jibLength ?? 11.5;

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.4, 4.2, 3.4), mats.concrete);
    plinth.position.y = -1.6;
    root.add(plinth);
    const collar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.1, 2.4), mats.hazard);
    collar.position.y = 0.85;
    root.add(collar);

    // 4-leg lattice mast
    const mastH = 12.6;
    const legGeo = new THREE.BoxGeometry(0.24, mastH, 0.24);
    for (const sx of [-0.62, 0.62]) {
      for (const sz of [-0.62, 0.62]) {
        const leg = new THREE.Mesh(legGeo, yellowMat);
        leg.position.set(sx, mastH / 2 + 1.0, sz);
        root.add(leg);
      }
    }
    const ringGeo = new THREE.BoxGeometry(1.5, 0.18, 1.5);
    for (let y = 3.0; y <= mastH; y += 2.6) {
      const r = new THREE.Mesh(ringGeo, mats.iron);
      r.position.y = y;
      root.add(r);
    }

    // Operator cab & A-frame apex
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.85, 2.1), mats.cream);
    cab.position.set(-0.2, 13.9, 1.15);
    root.add(cab);
    const cabGlass = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.9, 0.12),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.15, metalness: 0.4 }),
    );
    cabGlass.position.set(-0.2, 14.1, 2.18);
    root.add(cabGlass);

    const apex = new THREE.Mesh(new THREE.ConeGeometry(1.05, 3.0, 4), yellowMat);
    apex.rotation.y = Math.PI / 4;
    apex.position.y = 15.8;
    root.add(apex);

    // Horizontal fixed jib extending toward -X (so rotating landmark aims it anywhere)
    const counterLen = 4.8;
    const totalLen = jibLen + counterLen;
    const jib = new THREE.Mesh(new THREE.BoxGeometry(totalLen, 0.85, 1.1), yellowMat);
    jib.position.set(-(jibLen - counterLen) / 2, 14.25, 0);
    root.add(jib);
    const cw = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 1.9), mats.stone);
    cw.position.set(counterLen - 1.1, 13.6, 0);
    root.add(cw);

    // Trolley positioned near jib tip
    const trolleyX = -(jibLen - 1.4);
    const trolley = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.55, 1.35), mats.hazard);
    trolley.position.set(trolleyX, 13.65, 0);
    root.add(trolley);

    // Optional ambient vertical-moving hoist hook (disabled when aligned above a live moving platform)
    if (!def.staticHook) {
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 6.2, 6), mats.iron);
      cable.position.set(trolleyX, 10.4, 0);
      root.add(cable);
      const hookPivot = new THREE.Group();
      hookPivot.position.set(trolleyX, 7.2, 0);
      hookPivot.userData = {
        hoistBaseY: 7.2,
        hoistAmp: 2.3,
        hoistSpeed: 0.9,
        hoistPhase: (def.pos.x + def.pos.z) * 0.15,
        cable,
        cableTopLocalY: 13.5,
      };
      const block = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.8, 0.7), mats.hazard);
      const hook = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.1, 6, 12, Math.PI * 1.4), mats.brass);
      hook.position.y = -0.68;
      hook.rotation.z = Math.PI * 0.8;
      hookPivot.add(block, hook);
      root.add(hookPivot);
      spinners.push(hookPivot);
    }

    return { root, spinners };
  }

  if (def.kind === 'container_stack') {
    const primary = CONTAINER_PALETTE[def.colorVariant ?? 'red'] ?? CONTAINER_PALETTE.red;
    const secondary = def.colorVariant === 'teal' ? CONTAINER_PALETTE.ochre : CONTAINER_PALETTE.teal;
    const c1 = makeContainerBox(tex, mats, primary);
    root.add(c1);
    const c2 = makeContainerBox(tex, mats, secondary);
    c2.position.set(0.35, 2.38, 0.08);
    c2.rotation.y = 0.06;
    root.add(c2);
    return { root, spinners };
  }

  if (def.kind === 'aqueduct') {
    // World 2 stone aqueduct span silhouette with glowing blue water trough
    const deck = new THREE.Mesh(new THREE.BoxGeometry(18, 1.4, 3.2), mats.stone);
    deck.position.y = 9.2;
    root.add(deck);
    const water = new THREE.Mesh(
      new THREE.BoxGeometry(17.8, 0.28, 1.8),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.18, metalness: 0.2 }),
    );
    water.position.y = 9.95;
    root.add(water);
    for (const px of [-6.5, 0, 6.5]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.1, 9.6, 2.8), mats.stone);
      pillar.position.set(px, 4.4, 0);
      root.add(pillar);
    }
    return { root, spinners };
  }

  if (def.kind === 'canyon_temple') {
    // World 4 stepped sandstone pyramid silhouette
    for (let i = 0; i < 4; i++) {
      const sz = 12 - i * 2.4;
      const tier = new THREE.Mesh(new THREE.BoxGeometry(sz, 2.2, sz), mats.sandstone);
      tier.position.y = i * 2.2 + 1.1;
      root.add(tier);
    }
    const shrine = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.8, 3.2), mats.sandstone);
    shrine.position.y = 10.2;
    root.add(shrine);
    const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.95), mats.amberGlow);
    crest.position.y = 12.6;
    root.add(crest);
    return { root, spinners };
  }

  if (def.kind === 'skyscraper') {
    // World 5 glass-and-steel skyscraper tower silhouette
    const glassMat = new THREE.MeshStandardMaterial({ color: '#64a6d8', roughness: 0.14, metalness: 0.65 });
    const tower = new THREE.Mesh(new THREE.BoxGeometry(9.5, 42, 9.5), glassMat);
    tower.position.y = 21;
    root.add(tower);
    const crown = new THREE.Mesh(new THREE.BoxGeometry(7.2, 6, 7.2), mats.steel);
    crown.position.y = 45;
    root.add(crown);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.35, 11, 8), mats.brass);
    spire.position.y = 53.5;
    root.add(spire);
    return { root, spinners };
  }

  if (def.kind === 'liberty_monument') {
    // World 5 stylized original copper-patina monument holding a raised glowing torch and tablet
    const patina = new THREE.MeshStandardMaterial({ color: '#58b4a0', roughness: 0.48, metalness: 0.35 });
    const ped1 = new THREE.Mesh(new THREE.BoxGeometry(9.5, 6, 9.5), mats.stone);
    ped1.position.y = 3;
    const ped2 = new THREE.Mesh(new THREE.BoxGeometry(6.8, 6.5, 6.8), mats.concrete);
    ped2.position.y = 9.25;
    const robe = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.9, 13.5, 10), patina);
    robe.position.y = 19.2;
    const head = new THREE.Mesh(new THREE.SphereGeometry(1.35, 12, 10), patina);
    head.position.y = 27.1;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.54, 7.4, 8), patina);
    arm.position.set(1.9, 28.6, 0);
    arm.rotation.z = -0.18;
    const flame = new THREE.Mesh(new THREE.OctahedronGeometry(1.25), mats.amberGlow);
    flame.position.set(2.55, 33.1, 0);
    const tablet = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.6, 0.45), patina);
    tablet.position.set(-2.0, 23.0, 0.6);
    root.add(ped1, ped2, robe, head, arm, flame, tablet);
    for (let i = -3; i <= 3; i++) {
      const ray = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.35, 5), patina);
      const a = i * 0.34;
      ray.position.set(Math.sin(a) * 1.6, 27.6 + Math.cos(a) * 1.25, 0.35);
      ray.rotation.z = -a;
      root.add(ray);
    }
    return { root, spinners };
  }

  return null;
}

export function buildExtendedSceneryProp(
  def: SceneryPropDef,
  tex: ProceduralTextureSet,
  mats: SharedMaterials,
): THREE.Group | null {
  const g = new THREE.Group();
  g.position.set(def.pos.x, def.pos.y, def.pos.z);
  g.rotation.y = def.rotY ?? 0;
  g.scale.setScalar(def.scale ?? 1);

  switch (def.kind) {
    case 'container': {
      const hex = def.color ? (CONTAINER_PALETTE[def.color] ?? def.color) : CONTAINER_PALETTE.teal;
      g.add(makeContainerBox(tex, mats, hex, 4.2, 2.2, 2.1));
      return g;
    }
    case 'bollard': {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.14, 0.75), mats.iron);
      base.position.y = 0.07;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.62, 10), mats.iron);
      post.position.y = 0.4;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.22, 0.16, 10), mats.brass);
      cap.position.y = 0.74;
      const rope = new THREE.Mesh(
        new THREE.TorusGeometry(0.24, 0.055, 6, 12),
        new THREE.MeshStandardMaterial({ color: '#b5945e', roughness: 0.94, metalness: 0, envMapIntensity: 0.32 }),
      );
      rope.rotation.x = Math.PI / 2;
      rope.position.y = 0.42;
      g.add(base, post, cap, rope);
      return g;
    }
    case 'buoy': {
      const floatBase = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.75, 0.55, 12), mats.crimson);
      floatBase.position.y = 0.15;
      const cage = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.55, 4), mats.cream);
      cage.position.y = 1.15;
      const light = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), mats.amberGlow);
      light.position.y = 2.0;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.95, 1.38, 16),
        new THREE.MeshBasicMaterial({ color: '#cde3ec', transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.05;
      g.add(floatBase, cage, light, ring);
      return g;
    }
    case 'lifebuoy_post': {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.45, 8), mats.timber);
      post.position.y = 0.72;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.11, 8, 14), mats.crimson);
      ring.position.set(0, 1.02, 0.14);
      const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.365, 0.115, 6, 8, Math.PI * 0.45), mats.cream);
      stripe.position.set(0, 1.02, 0.14);
      g.add(post, ring, stripe);
      return g;
    }
    case 'hazard_bumper': {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.36, 0.28), mats.hazard);
      bar.position.y = 0.18;
      g.add(bar);
      return g;
    }
    case 'harbor_winch': {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.3, 1.1), mats.iron);
      frame.position.y = 0.15;
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.95, 12), mats.brass);
      drum.rotation.z = Math.PI / 2;
      drum.position.y = 0.72;
      for (const sx of [-0.62, 0.62]) {
        const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.95, 0.85), mats.iron);
        cheek.position.set(sx, 0.62, 0);
        g.add(cheek);
      }
      g.add(frame, drum);
      return g;
    }
    default:
      return null;
  }
}
