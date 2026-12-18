import * as THREE from 'three';
import {
  CRATE_HALF_SIZE,
  PUZZLE_SYMBOL_META,
  type BreakableWallDef,
  type ClimbNetDef,
  type CrateDef,
  type LeverDef,
  type MovingPlatformDef,
  type PlatformDef,
  type PressurePlateDef,
  type SwingRopeDef,
  type WaterSurgeDef,
} from '../shared/types.ts';
import type { CrateVisual, LeverVisual, PlateVisual, SharedMaterials } from './props.ts';
import { createCargoNetTexture, createCrackedWallTexture, type ProceduralTextureSet } from './textures.ts';

export interface BreakableWallVisual {
  root: THREE.Group;
  broken: boolean;
  shatter: () => void;
  reset: () => void;
  update: (dt: number) => void;
}

export interface SwingRopeVisual {
  root: THREE.Group;
  pivot: THREE.Group;
  def: SwingRopeDef;
}

export interface WaterSurgeVisual {
  mesh: THREE.Mesh;
  foamMat: THREE.MeshBasicMaterial;
  mat: THREE.MeshStandardMaterial;
  update: (currentY: number, phase: 'low' | 'warning' | 'high', elapsed: number) => void;
}

const PROP_LABELS: Record<NonNullable<CrateDef['propType']>, string> = {
  crate: 'Crate',
  buoy: 'Buoy',
  fuse: 'Fuse',
  barrel: 'Barrel',
  battery: 'Battery',
  key_cube: 'Key Cube',
  anchor: 'Anchor Weight',
  magnet: 'Magnet',
  lens: 'Prism Lens',
  weight: 'Ballast Weight',
  stone: 'Mooring Stone',
};

export function formatPropLabel(def: Pick<CrateDef, 'label' | 'propType' | 'kind'>): string {
  if (def.label) return def.label;
  if (def.propType && PROP_LABELS[def.propType]) return PROP_LABELS[def.propType];
  return def.kind === 'heavy' ? 'Heavy Crate' : 'Crate';
}

function addCrateHelpers(
  root: THREE.Group,
  tex: ProceduralTextureSet,
  throwable: boolean,
): { highlightRing: THREE.Mesh; contactShadow: THREE.Mesh } {
  const highlightRing = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 0.88, 24),
    new THREE.MeshBasicMaterial({
      color: throwable ? '#fde047' : '#fb923c',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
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

  return { highlightRing, contactShadow };
}

/**
 * Specialized silhouettes for non-default `CrateDef.propType` values.
 * Returns null for standard `'crate'` props so Level 1-1 visuals remain untouched.
 */
export function tryBuildSpecializedCrateMesh(
  def: CrateDef,
  tex: ProceduralTextureSet,
  mats: SharedMaterials,
): CrateVisual | null {
  const pt = def.propType;
  if (!pt || pt === 'crate') return null;

  const root = new THREE.Group();
  const s = CRATE_HALF_SIZE;
  const isThrowable = def.throwable ?? def.kind === 'wood';

  if (pt === 'buoy') {
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(s * 0.92, 14, 12),
      new THREE.MeshStandardMaterial({ color: '#d9532f', roughness: 0.72, metalness: 0, envMapIntensity: 0.42 }),
    );
    body.castShadow = true;
    root.add(body);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.96, s * 0.96, 0.22, 14), mats.cream);
    root.add(band);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.22, 10), mats.brass);
    cap.position.y = s * 0.92;
    root.add(cap);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), mats.amberGlow);
    beacon.position.y = s * 1.08;
    root.add(beacon);
  } else if (pt === 'barrel') {
    const drum = new THREE.Mesh(
      new THREE.CylinderGeometry(s * 0.8, s * 0.78, s * 1.92, 14),
      new THREE.MeshStandardMaterial({ color: '#9c5c2d', roughness: 0.84, metalness: 0, envMapIntensity: 0.38 }),
    );
    drum.castShadow = true;
    root.add(drum);
    for (const ry of [-0.34, 0, 0.34]) {
      const hoop = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.84, s * 0.84, 0.08, 14), mats.iron);
      hoop.position.y = ry;
      root.add(hoop);
    }
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.62, s * 0.62, 0.06, 12), mats.brass);
    lid.position.y = s * 0.95;
    root.add(lid);
  } else if (pt === 'fuse') {
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(s * 0.56, s * 0.56, s * 1.78, 12),
      new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#0ea5e9',
        emissiveIntensity: 1.55,
        roughness: 0.25,
        metalness: 0.1,
        envMapIntensity: 0.25,
      }),
    );
    core.rotation.z = Math.PI / 2;
    core.position.y = -0.06;
    core.castShadow = true;
    root.add(core);
    for (const sx of [-1, 1]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.68, s * 0.68, 0.24, 12), mats.brass);
      cap.rotation.z = Math.PI / 2;
      cap.position.set(sx * 0.44, -0.06, 0);
      root.add(cap);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.04, 6, 10), mats.iron);
    ring.position.y = 0.26;
    root.add(ring);
  } else if (pt === 'battery') {
    const caseMesh = new THREE.Mesh(new THREE.BoxGeometry(s * 1.55, s * 1.85, s * 1.35), mats.iron);
    caseMesh.castShadow = true;
    root.add(caseMesh);
    const cell = new THREE.Mesh(new THREE.BoxGeometry(s * 1.62, 0.36, s * 1.05), mats.emeraldGlow);
    cell.position.y = 0.08;
    root.add(cell);
    for (const sx of [-0.22, 0.22]) {
      const term = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.2, 8), mats.brass);
      term.position.set(sx, s * 0.96, 0);
      root.add(term);
    }
  } else if (pt === 'anchor') {
    const block = new THREE.Mesh(new THREE.BoxGeometry(s * 1.6, s * 1.15, s * 1.6), mats.steel);
    block.position.y = -0.18;
    block.castShadow = true;
    root.add(block);
    const fluke = new THREE.Mesh(new THREE.BoxGeometry(s * 1.95, 0.24, 0.36), mats.iron);
    fluke.position.y = -0.22;
    root.add(fluke);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.075, 8, 14), mats.brass);
    ring.position.y = 0.34;
    root.add(ring);
    const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.17), mats.amberGlow);
    jewel.position.y = 0.34;
    root.add(jewel);
  } else if (pt === 'lens') {
    const frame = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.85, s * 0.85, s * 1.75, 8), mats.brass);
    frame.castShadow = true;
    root.add(frame);
    const prism = new THREE.Mesh(
      new THREE.OctahedronGeometry(s * 0.68),
      new THREE.MeshStandardMaterial({
        color: '#fde68a',
        emissive: '#f59e0b',
        emissiveIntensity: 1.9,
        roughness: 0.18,
        metalness: 0.1,
        envMapIntensity: 0.3,
      }),
    );
    root.add(prism);
    for (const sy of [-0.42, 0.42]) {
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.94, s * 0.94, 0.14, 8), mats.iron);
      rim.position.y = sy;
      root.add(rim);
    }
  } else if (pt === 'magnet') {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.14, 8, 14, Math.PI), mats.crimson);
    arch.position.y = 0.08;
    arch.castShadow = true;
    root.add(arch);
    for (const sx of [-0.36, 0.36]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.46, 0.28), mats.crimson);
      leg.position.set(sx, -0.15, 0);
      root.add(leg);
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.3), mats.steel);
      tip.position.set(sx, -0.4, 0);
      root.add(tip);
    }
    const skid = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.12, 0.82), mats.iron);
    skid.position.y = -s + 0.06;
    root.add(skid);
  } else if (pt === 'stone') {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s * 0.96, 0), mats.stone);
    rock.scale.set(1.0, 0.88, 1.0);
    rock.castShadow = true;
    root.add(rock);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.055, 6, 12), mats.brass);
    ring.position.y = s * 0.78;
    root.add(ring);
  } else if (pt === 'weight') {
    // Heavy cast-iron ballast / loft cargo weight (distinct amber toss collar when throwable)
    const body = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.76, s * 0.98, s * 1.48, 10), mats.iron);
    body.position.y = -0.12;
    body.castShadow = true;
    root.add(body);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.92, s * 0.96, 0.22, 10), mats.hazard);
    band.position.y = -0.24;
    root.add(band);
    const handle = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.08, 8, 14, Math.PI),
      isThrowable ? mats.amberGlow : mats.brass,
    );
    handle.position.y = 0.24;
    root.add(handle);
    if (!isThrowable) {
      const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), mats.amberGlow);
      jewel.position.y = 0.34;
      root.add(jewel);
    }
  } else {
    // 'key_cube'
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(s * 1.9, s * 1.9, s * 1.9),
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        map: tex.crateHeavyColor,
        normalMap: tex.crateNormal,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: 0.34,
        metalness: 0.62,
        envMapIntensity: 1.2,
      }),
    );
    body.castShadow = true;
    root.add(body);
    const band = new THREE.Mesh(new THREE.BoxGeometry(s * 1.98, 0.22, s * 1.98), mats.brass);
    root.add(band);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.14, 8), mats.brass);
    collar.position.y = s + 0.04;
    root.add(collar);
    const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.24), mats.amberGlow);
    jewel.position.y = s + 0.3;
    root.add(jewel);
  }

  const { highlightRing, contactShadow } = addCrateHelpers(root, tex, isThrowable);
  return { root, highlightRing, contactShadow };
}

/**
 * Specialized platform visuals for `'container' | 'beam' | 'net_pad'`.
 * Returns null for all existing platform styles.
 */
export function tryBuildSpecializedPlatformMesh(
  def: PlatformDef,
  tex: ProceduralTextureSet,
  mats: SharedMaterials,
): THREE.Group | null {
  if (def.style !== 'container' && def.style !== 'beam' && def.style !== 'net_pad') return null;

  const g = new THREE.Group();
  g.position.set(def.pos.x, def.pos.y, def.pos.z);
  const { x: w, y: h, z: d } = def.size;

  if (def.style === 'container') {
    const colorHex = def.containerColor ?? '#274c77';
    const bodyMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      map: tex.corrugatedColor,
      normalMap: tex.corrugatedNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.78,
      metalness: 0.18,
      envMapIntensity: 0.5,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Non-slip roof walk deck strip
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w - 0.32, 0.08, d - 0.32), mats.steel);
    roof.position.y = h / 2 - 0.01;
    roof.receiveShadow = true;
    g.add(roof);

    // Corner steel frame castings
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, h + 0.04, 0.22), mats.iron);
        post.position.set(sx * (w / 2 - 0.09), 0, sz * (d / 2 - 0.09));
        g.add(post);
      }
    }
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.24, d + 0.04), mats.cream);
    stripe.position.y = h * 0.14;
    g.add(stripe);
  } else if (def.style === 'beam') {
    const alongZ = d >= w;
    const flangeH = Math.max(0.1, h * 0.28);
    const webH = Math.max(0.12, h - flangeH * 2);
    const topF = new THREE.Mesh(new THREE.BoxGeometry(w, flangeH, d), mats.steel);
    topF.position.y = h / 2 - flangeH / 2;
    topF.receiveShadow = true;
    const botF = new THREE.Mesh(new THREE.BoxGeometry(w, flangeH, d), mats.iron);
    botF.position.y = -h / 2 + flangeH / 2;
    const web = new THREE.Mesh(
      new THREE.BoxGeometry(alongZ ? Math.max(0.22, w * 0.32) : w - 0.1, webH, alongZ ? d - 0.1 : Math.max(0.22, d * 0.32)),
      mats.iron,
    );
    g.add(topF, botF, web);

    for (const sgn of [-1, 1]) {
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(alongZ ? w + 0.06 : 0.28, h + 0.04, alongZ ? 0.28 : d + 0.06),
        mats.hazard,
      );
      if (alongZ) cap.position.z = sgn * (d / 2 - 0.14);
      else cap.position.x = sgn * (w / 2 - 0.14);
      g.add(cap);
    }
  } else {
    // 'net_pad' — horizontal padded cargo landing net
    const rimT = 0.28;
    const ns = new THREE.BoxGeometry(w, h, rimT);
    const ew = new THREE.BoxGeometry(rimT, h, d - rimT * 2);
    const n = new THREE.Mesh(ns, mats.timber);
    n.position.z = -d / 2 + rimT / 2;
    const s = new THREE.Mesh(ns, mats.timber);
    s.position.z = d / 2 - rimT / 2;
    const e = new THREE.Mesh(ew, mats.timber);
    e.position.x = w / 2 - rimT / 2;
    const we = new THREE.Mesh(ew, mats.timber);
    we.position.x = -w / 2 + rimT / 2;
    g.add(n, s, e, we);

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const pad = new THREE.Mesh(new THREE.BoxGeometry(0.46, h + 0.14, 0.46), mats.hazard);
        pad.position.set(sx * (w / 2 - 0.2), 0.04, sz * (d / 2 - 0.2));
        g.add(pad);
      }
    }

    const netTex = createCargoNetTexture();
    netTex.repeat.set(Math.max(1, w / 2.0), Math.max(1, d / 2.0));
    const netPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.max(0.5, w - rimT * 1.4), Math.max(0.5, d - rimT * 1.4)),
      new THREE.MeshStandardMaterial({
        map: netTex,
        transparent: true,
        alphaTest: 0.15,
        roughness: 0.92,
        metalness: 0,
        side: THREE.DoubleSide,
        envMapIntensity: 0.35,
      }),
    );
    netPlane.rotation.x = -Math.PI / 2;
    netPlane.position.y = h / 2 - 0.04;
    netPlane.receiveShadow = true;
    g.add(netPlane);

    const backing = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.max(0.5, w - rimT * 1.6), Math.max(0.5, d - rimT * 1.6)),
      new THREE.MeshStandardMaterial({ color: '#3b4a56', transparent: true, opacity: 0.42, roughness: 0.95, side: THREE.DoubleSide }),
    );
    backing.rotation.x = -Math.PI / 2;
    backing.position.y = h / 2 - 0.08;
    g.add(backing);
  }

  // Optional pilings down to waterline
  if (def.hasPilings && def.style !== 'beam') {
    const waterY = def.waterlineY ?? -3.6;
    const bottomWorldY = def.pos.y - h / 2;
    if (bottomWorldY > waterY - 0.6) {
      const pilingH = Math.max(2.0, bottomWorldY - waterY + 2.0);
      const ox = Math.max(0.35, w / 2 - 0.45);
      const oz = Math.max(0.35, d / 2 - 0.45);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, pilingH, 8), mats.piling);
          pile.position.set(sx * ox, -h / 2 - pilingH / 2 + 0.1, sz * oz);
          g.add(pile);
        }
      }
    }
  }

  return g;
}

/**
 * Specialized moving platforms: `'container' | 'wrecking_block' | 'raft' | 'flood_basin'`.
 * Returns null for `'default' | 'crane_hoist' | 'barge'`.
 */
export function tryBuildSpecializedMovingPlatformMesh(
  def: MovingPlatformDef,
  tex: ProceduralTextureSet,
  mats: SharedMaterials,
): THREE.Group | null {
  const style = def.style;
  if (style !== 'container' && style !== 'wrecking_block' && style !== 'raft' && style !== 'flood_basin') {
    return null;
  }

  const g = new THREE.Group();
  const { x: w, y: h, z: d } = def.size;

  if (style === 'wrecking_block') {
    const block = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.iron);
    block.castShadow = true;
    block.receiveShadow = true;
    g.add(block);

    const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.42, d + 0.08), mats.hazard);
    band.position.y = -h * 0.18;
    g.add(band);

    const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.28, d * 0.72), mats.steel);
    crown.position.y = h / 2 + 0.14;
    g.add(crown);

    const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.075, 8, 12), mats.brass);
    shackle.position.y = h / 2 + 0.38;
    g.add(shackle);

    const accent = def.symbol ? PUZZLE_SYMBOL_META[def.symbol].color : '#ec4899';
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 10, 8),
      new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 2.2, roughness: 0.22, envMapIntensity: 0.2 }),
    );
    lamp.position.set(0, h / 2 + 0.28, d / 2 - 0.12);
    g.add(lamp);

    if (typeof def.cableTopY === 'number') {
      const cableBaseLocalY = h / 2 + 0.42;
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 1, 8), mats.steel);
      g.add(cable);
      g.userData = { cables: [cable], cableBaseLocalY, cableTopWorldY: def.cableTopY };
    }
  } else if (style === 'container') {
    const colorHex = def.color ?? '#1f7a8c';
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({
        color: colorHex,
        map: tex.corrugatedColor,
        normalMap: tex.corrugatedNormal,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: 0.76,
        metalness: 0.2,
        envMapIntensity: 0.5,
      }),
    );
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w - 0.3, 0.08, d - 0.3), mats.steel);
    roof.position.y = h / 2;
    g.add(roof);
    const railBase = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.22, d + 0.1), mats.hazard);
    railBase.position.y = -h / 2 + 0.11;
    g.add(railBase);
  } else if (style === 'raft') {
    const logCount = Math.max(4, Math.min(7, Math.round(w / 0.72)));
    const logR = Math.max(0.24, Math.min(0.38, h * 0.65));
    const spacing = w / logCount;
    for (let i = 0; i < logCount; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(logR, logR, d, 10), mats.timber);
      log.rotation.x = Math.PI / 2;
      log.position.set(-w / 2 + spacing * (i + 0.5), 0, 0);
      log.receiveShadow = true;
      g.add(log);
    }
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.14, d - 0.25), mats.deck);
    deck.position.y = h / 2 - 0.05;
    deck.receiveShadow = true;
    g.add(deck);
    for (const sz of [-1, 1]) {
      const lash = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.12, 0.22), mats.cream);
      lash.position.set(0, h / 2 + 0.02, sz * (d / 2 - 0.55));
      g.add(lash);
    }
  } else {
    // 'flood_basin' rising pontoon deck
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.deck);
    deck.receiveShadow = true;
    g.add(deck);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.2, d + 0.1), mats.hazard);
    trim.position.y = h / 2 - 0.1;
    g.add(trim);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.65, 10), mats.crimson);
        drum.position.set(sx * (w / 2 - 0.35), -h / 2 - 0.15, sz * (d / 2 - 0.35));
        g.add(drum);
      }
    }
  }

  return g;
}

/**
 * Specialized plate visuals: `'basket' | 'socket' | 'scale' | 'switch' | 'float_switch'`.
 */
export function tryBuildSpecializedPlateMesh(
  def: PressurePlateDef,
  tex: ProceduralTextureSet,
  mats: SharedMaterials,
): PlateVisual | null {
  const vis = def.visual;
  if (!vis || vis === 'plate') return null;

  const root = new THREE.Group();
  root.position.set(def.pos.x, def.pos.y, def.pos.z);
  const symColor = PUZZLE_SYMBOL_META[def.symbol].color;

  const rimMat = new THREE.MeshStandardMaterial({
    color: symColor,
    emissive: symColor,
    emissiveIntensity: 0.38,
    roughness: 0.32,
    envMapIntensity: 0.25,
  });
  const symbolMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: tex.symbolIdle[def.symbol],
    roughness: 0.78,
    metalness: 0,
    envMapIntensity: 0.4,
  });

  let pad: THREE.Mesh;

  if (vis === 'basket') {
    const r = def.radius;
    const base = new THREE.Mesh(new THREE.BoxGeometry(r * 2.1, 0.18, r * 2.1), mats.iron);
    base.position.y = 0.09;
    root.add(base);
    const wallH = 0.72;
    const wallT = 0.14;
    for (const sgn of [-1, 1]) {
      const wx = new THREE.Mesh(new THREE.BoxGeometry(r * 2.1, wallH, wallT), mats.timber);
      wx.position.set(0, wallH / 2 + 0.1, sgn * r);
      const wz = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, r * 2.1), mats.timber);
      wz.position.set(sgn * r, wallH / 2 + 0.1, 0);
      root.add(wx, wz);
    }
    const rim = new THREE.Mesh(new THREE.BoxGeometry(r * 2.22, 0.12, r * 2.22), rimMat);
    rim.position.y = wallH + 0.12;
    // Hollow-look: use 4 thin rim bars instead of solid box so players see inside the basket
    rim.visible = false;
    root.add(rim);
    for (const sgn of [-1, 1]) {
      const rx = new THREE.Mesh(new THREE.BoxGeometry(r * 2.22, 0.12, 0.16), rimMat);
      rx.position.set(0, wallH + 0.14, sgn * r);
      const rz = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, r * 2.22), rimMat);
      rz.position.set(sgn * r, wallH + 0.14, 0);
      root.add(rx, rz);
    }
    pad = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.78, r * 0.8, 0.12, 16), [mats.brass, symbolMat, mats.iron]);
    pad.position.y = 0.21;
    root.add(pad);
  } else if (vis === 'switch' || vis === 'scale') {
    const r = def.radius;
    const base = new THREE.Mesh(new THREE.BoxGeometry(r * 2.1, 0.18, r * 2.1), mats.iron);
    base.position.y = 0.09;
    root.add(base);
    const collar = new THREE.Mesh(new THREE.BoxGeometry(r * 2.22, 0.08, r * 2.22), vis === 'switch' ? mats.hazard : mats.brass);
    collar.position.y = 0.17;
    root.add(collar);
    pad = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.82, r * 0.85, 0.14, 18), [rimMat, symbolMat, mats.iron]);
    pad.position.y = 0.21;
    root.add(pad);
    if (vis === 'scale') {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.3, 8), mats.iron);
      post.position.set(0, 0.72, -r - 0.18);
      root.add(post);
      const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.14, 14), mats.cream);
      dial.rotation.x = Math.PI / 2;
      dial.position.set(0, 1.38, -r - 0.18);
      root.add(dial);
    }
  } else if (vis === 'float_switch') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(def.radius + 0.16, 0.22, 8, 20), mats.crimson);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.18;
    root.add(ring);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(def.radius - 0.04, 0.07, 8, 20), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.28;
    root.add(rim);
    pad = new THREE.Mesh(new THREE.CylinderGeometry(def.radius - 0.12, def.radius - 0.1, 0.16, 18), [mats.cream, symbolMat, mats.iron]);
    pad.position.y = 0.21;
    root.add(pad);
  } else {
    // 'socket'
    const base = new THREE.Mesh(new THREE.CylinderGeometry(def.radius + 0.22, def.radius + 0.34, 0.22, 8), mats.steel);
    base.position.y = 0.11;
    root.add(base);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(def.radius + 0.06, 0.075, 8, 20), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.22;
    root.add(rim);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const prong = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.16), mats.brass);
      prong.position.set(Math.cos(a) * (def.radius + 0.1), 0.32, Math.sin(a) * (def.radius + 0.1));
      root.add(prong);
    }
    pad = new THREE.Mesh(new THREE.CylinderGeometry(def.radius - 0.06, def.radius - 0.04, 0.14, 16), [mats.brass, symbolMat, mats.iron]);
    pad.position.y = 0.21;
    root.add(pad);
  }

  return { root, pad, symbolMat, rimMat, def };
}

/**
 * Specialized lever visuals: `'valve' | 'winch' | 'capstan'`.
 */
export function tryBuildSpecializedLeverMesh(
  def: LeverDef,
  tex: ProceduralTextureSet,
  mats: SharedMaterials,
): LeverVisual | null {
  const vis = def.visual;
  if (!vis || vis === 'lever') return null;

  const root = new THREE.Group();
  root.position.set(def.pos.x, def.pos.y, def.pos.z);
  const symColor = PUZZLE_SYMBOL_META[def.symbol].color;

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.56, 0.3, 12), mats.iron);
  base.position.y = 0.15;
  root.add(base);

  const badge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.44, 0.44),
    new THREE.MeshBasicMaterial({ map: tex.symbolActive[def.symbol] }),
  );
  badge.position.set(0, 0.52, 0.42);
  root.add(badge);

  const armPivot = new THREE.Group();
  if (vis === 'capstan') {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 0.92, 12), mats.brass);
    drum.position.y = 0.72;
    root.add(drum);
    armPivot.position.set(0, 1.12, 0);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.34, 0.2, 12), mats.iron);
    armPivot.add(head);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.85, 8), mats.timber);
      bar.rotation.z = Math.PI / 2;
      bar.rotation.y = a;
      bar.position.set(Math.cos(a) * 0.42, 0, -Math.sin(a) * 0.42);
      armPivot.add(bar);
    }
  } else {
    // 'valve' (crimson wheel) or 'winch' (hazard/brass wheel)
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.95, 0.34), mats.steel);
    stand.position.y = 0.72;
    root.add(stand);
    armPivot.position.set(0, 1.05, 0.24);
    const wheelMat = vis === 'valve' ? mats.crimson : mats.brass;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.075, 8, 18), wheelMat);
    armPivot.add(rim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.16, 10), mats.iron);
    hub.rotation.x = Math.PI / 2;
    armPivot.add(hub);
    for (let i = 0; i < 4; i++) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.88, 6), wheelMat);
      spoke.rotation.z = (i / 4) * Math.PI;
      armPivot.add(spoke);
    }
  }
  root.add(armPivot);

  const lampMat = new THREE.MeshStandardMaterial({
    color: '#94a3b8',
    emissive: symColor,
    emissiveIntensity: 0.25,
    roughness: 0.22,
    envMapIntensity: 0.25,
  });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), lampMat);
  lamp.position.set(0, 1.56, -0.18);
  root.add(lamp);

  const timerBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.09, 0.09),
    new THREE.MeshBasicMaterial({ color: symColor }),
  );
  timerBar.position.set(0, 1.88, 0);
  timerBar.visible = false;
  root.add(timerBar);

  return { root, armPivot, lampMat, timerBar, def };
}

interface DebrisChunk {
  mesh: THREE.Mesh;
  homeX: number;
  homeY: number;
  homeZ: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
}

/**
 * Breakable cracked barricade wall + 8 deterministic tumbling cosmetic debris chunks (no physics colliders).
 */
export function buildBreakableWallMesh(def: BreakableWallDef, mats: SharedMaterials): BreakableWallVisual {
  const root = new THREE.Group();
  root.position.set(def.pos.x, def.pos.y, def.pos.z);
  const { x: w, y: h, z: d } = def.size;
  const variant = def.variant ?? 'concrete';

  const crackTex = createCrackedWallTexture(variant);
  const intactMat = new THREE.MeshStandardMaterial({
    map: crackTex,
    roughness: variant === 'container' ? 0.72 : 0.88,
    metalness: variant === 'container' ? 0.22 : 0,
    envMapIntensity: 0.38,
  });
  const intact = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), intactMat);
  intact.castShadow = true;
  intact.receiveShadow = true;
  root.add(intact);

  // Subtle brass target diamond on front & back so players spot crane-smash points immediately
  const emblemMat = mats.hazard;
  const emblem = new THREE.Mesh(new THREE.BoxGeometry(Math.min(1.4, w * 0.36), Math.min(0.32, h * 0.12), d + 0.08), emblemMat);
  emblem.position.y = h / 2 - 0.18;
  root.add(emblem);

  const chunkMat =
    variant === 'timber'
      ? mats.timber
      : variant === 'brick'
        ? mats.crimson
        : variant === 'container'
          ? mats.steel
          : mats.concrete;

  const chunks: DebrisChunk[] = [];
  const cols = 4;
  const rows = 2;
  const cw = (w / cols) * 0.88;
  const ch = (h / rows) * 0.88;
  const cd = Math.max(0.45, d * 0.88);
  let idx = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const hx = -w / 2 + (c + 0.5) * (w / cols);
      const hy = -h / 2 + (r + 0.5) * (h / rows);
      const hz = ((idx % 2) * 2 - 1) * 0.12;
      const m = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, cd), chunkMat);
      m.position.set(hx, hy, hz);
      m.visible = false;
      root.add(m);
      const dirX = c < 2 ? -1 : 1;
      const dirZ = idx % 2 === 0 ? 1 : -1;
      chunks.push({
        mesh: m,
        homeX: hx,
        homeY: hy,
        homeZ: hz,
        vx: dirX * (2.6 + (c % 2) * 1.8),
        vy: 3.4 + r * 2.4 + (idx % 3) * 0.8,
        vz: dirZ * (2.8 + ((idx + 1) % 3) * 1.1),
        rx: (dirZ * 3.8),
        ry: (dirX * 4.4),
      });
      idx += 1;
    }
  }

  let broken = false;
  let debrisTimer = 0;
  const DEBRIS_LIFE = 2.6;

  const shatter = () => {
    if (broken) return;
    broken = true;
    debrisTimer = DEBRIS_LIFE;
    intact.visible = false;
    emblem.visible = false;
    for (const chObj of chunks) {
      chObj.mesh.visible = true;
      chObj.mesh.position.set(chObj.homeX, chObj.homeY, chObj.homeZ);
      chObj.mesh.rotation.set(0, 0, 0);
      chObj.mesh.scale.setScalar(1);
    }
  };

  const reset = () => {
    broken = false;
    debrisTimer = 0;
    intact.visible = true;
    emblem.visible = true;
    for (const chObj of chunks) {
      chObj.mesh.visible = false;
    }
  };

  const update = (dt: number) => {
    if (!broken || debrisTimer <= 0) return;
    debrisTimer = Math.max(0, debrisTimer - dt);
    const t = DEBRIS_LIFE - debrisTimer;
    const scale = debrisTimer < 0.75 ? Math.max(0.01, debrisTimer / 0.75) : 1;
    const floorLocalY = -h / 2 + ch * 0.35;
    for (const chObj of chunks) {
      const ny = Math.max(floorLocalY, chObj.homeY + chObj.vy * t - 0.5 * 19 * t * t);
      chObj.mesh.position.set(chObj.homeX + chObj.vx * t, ny, chObj.homeZ + chObj.vz * t);
      chObj.mesh.rotation.set(chObj.rx * t, chObj.ry * t, chObj.rx * 0.5 * t);
      chObj.mesh.scale.setScalar(scale);
      if (debrisTimer <= 0) chObj.mesh.visible = false;
    }
  };

  return {
    root,
    get broken() {
      return broken;
    },
    shatter,
    reset,
    update,
  };
}

/**
 * Climbable rope cargo net or riveted steel ladder.
 */
export function buildClimbNetMesh(def: ClimbNetDef, mats: SharedMaterials): THREE.Group {
  const g = new THREE.Group();
  const h = Math.max(1.0, def.maxY - def.minY);
  const cy = (def.minY + def.maxY) / 2;
  g.position.set(def.pos.x, cy, def.pos.z);
  if (def.facingAxis === 'x') g.rotation.y = Math.PI / 2;

  if (def.style === 'ladder') {
    const railX = Math.max(0.35, Math.min(0.65, def.width * 0.36));
    for (const sx of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, h + 0.3, 8), mats.steel);
      rail.position.set(sx * railX, 0.1, 0);
      g.add(rail);
    }
    const rungs = Math.max(3, Math.round(h / 0.48));
    for (let i = 0; i <= rungs; i++) {
      const ry = -h / 2 + (i / rungs) * h;
      const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, railX * 2, 8), mats.hazard);
      rung.rotation.z = Math.PI / 2;
      rung.position.y = ry;
      g.add(rung);
    }
  } else {
    const netTex = createCargoNetTexture();
    netTex.repeat.set(Math.max(1, def.width / 1.8), Math.max(1, h / 1.8));
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(def.width, h),
      new THREE.MeshStandardMaterial({
        map: netTex,
        transparent: true,
        alphaTest: 0.15,
        roughness: 0.92,
        metalness: 0,
        side: THREE.DoubleSide,
        envMapIntensity: 0.35,
      }),
    );
    g.add(plane);

    const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, def.width + 0.35, 10), mats.timber);
    topBar.rotation.z = Math.PI / 2;
    topBar.position.y = h / 2;
    g.add(topBar);

    const botBar = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, def.width + 0.2, 8), mats.iron);
    botBar.rotation.z = Math.PI / 2;
    botBar.position.y = -h / 2;
    g.add(botBar);

    for (const sx of [-1, 1]) {
      const cleat = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), mats.brass);
      cleat.position.set(sx * (def.width / 2), h / 2, 0);
      g.add(cleat);
    }
  }

  return g;
}

/**
 * Swinging harbor rope suspended from an overhead steel gantry beam with knot grip bob.
 */
export function buildSwingRopeMesh(def: SwingRopeDef, mats: SharedMaterials): SwingRopeVisual {
  const root = new THREE.Group();
  root.position.set(def.pivot.x, def.pivot.y, def.pivot.z);

  const span = 6.2;
  const beam = new THREE.Mesh(
    new THREE.BoxGeometry(def.axis === 'z' ? span + 0.4 : 0.36, 0.36, def.axis === 'z' ? 0.36 : span + 0.4),
    mats.steel,
  );
  root.add(beam);

  const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.26, 10), mats.brass);
  mount.position.y = -0.2;
  root.add(mount);

  // Twin vertical steel gantry legs extending solidly down to the harbor waterline
  const legH = Math.max(def.length + 3.0, def.pivot.y - -4.0);
  for (const sgn of [-1, 1]) {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.46), mats.hazard);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, legH, 8), mats.iron);
    if (def.axis === 'z') {
      cap.position.x = sgn * (span / 2);
      leg.position.set(sgn * (span / 2), -legH / 2, 0);
    } else {
      cap.position.z = sgn * (span / 2);
      leg.position.set(0, -legH / 2, sgn * (span / 2));
    }
    root.add(cap, leg);
  }

  const pivot = new THREE.Group();
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, def.length, 8), mats.timber);
  rope.position.y = -def.length / 2;
  pivot.add(rope);

  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), mats.amberGlow);
  knot.position.y = -def.length;
  pivot.add(knot);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.065, 8, 16), mats.cream);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -def.length;
  pivot.add(ring);

  root.add(pivot);
  return { root, pivot, def };
}

/**
 * Periodic storm-drain water surge slab with foam warning edge.
 */
export function buildWaterSurgeMesh(def: WaterSurgeDef): WaterSurgeVisual {
  const mat = new THREE.MeshStandardMaterial({
    color: '#1b6f8a',
    emissive: '#0c3b4d',
    emissiveIntensity: 0.25,
    roughness: 0.28,
    metalness: 0.08,
    transparent: true,
    opacity: 0.82,
    envMapIntensity: 0.5,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(def.size.x, 0.55, def.size.z), mat);
  mesh.position.set(def.pos.x, def.minY - 0.275, def.pos.z);

  const foamMat = new THREE.MeshBasicMaterial({
    color: '#d8f1f8',
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });
  const foam = new THREE.Mesh(new THREE.PlaneGeometry(def.size.x - 0.1, def.size.z - 0.1), foamMat);
  foam.rotation.x = -Math.PI / 2;
  foam.position.y = 0.29;
  mesh.add(foam);

  const update = (currentY: number, phase: 'low' | 'warning' | 'high', elapsed: number) => {
    mesh.position.y = currentY - 0.275;
    if (phase === 'warning') {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 14);
      foamMat.opacity = 0.35 + pulse * 0.45;
      foamMat.color.set('#fde68a');
      mat.color.set('#22809c');
    } else if (phase === 'high') {
      foamMat.opacity = 0.55;
      foamMat.color.set('#e0f4fa');
      mat.color.set('#145a73');
    } else {
      foamMat.opacity = 0.2;
      foamMat.color.set('#cde8f2');
      mat.color.set('#1b6f8a');
    }
  };

  return { mesh, foamMat, mat, update };
}
