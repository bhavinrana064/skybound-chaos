import * as THREE from 'three';
import { loadoutFromLegacyOutfit, resolveVisibleCosmetics, serializeLoadoutKey } from '../shared/cosmetics.ts';
import type { CharacterType, CosmeticLoadout, EmoteType, SimPlayerState } from '../shared/types.ts';
import { attachHairStyle, attachNewSlotCosmetic, NEW_COSMETIC_IDS } from './cosmetics3d.ts';

export interface CharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  headAnchor: THREE.Group;
  faceAnchor: THREE.Group;
  torsoAnchor: THREE.Group;
  backAnchor: THREE.Group;
  gearSpinner: THREE.Object3D | null;
  leafPivot: THREE.Object3D | null;
  haloPivot: THREE.Object3D | null;
  tailPivot: THREE.Object3D | null;
  leftWing: THREE.Object3D | null;
  rightWing: THREE.Object3D | null;
  floatMode: boolean;
  contactShadow: THREE.Mesh;
  walkPhase: number;
  squashX: number;
  squashY: number;
  wasGrounded: boolean;
  characterType: CharacterType;
  color: string;
  outfitId: string;
  loadoutKey: string;
  dispose: () => void;
}

export function createCogGeometry(teeth: number, outerR: number, innerR: number, holeR: number, depth: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.2;
    const a2 = a0 + step * 0.32;
    const a3 = a0 + step * 0.62;
    const a4 = a0 + step * 0.74;
    if (i === 0) shape.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    else shape.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    shape.lineTo(Math.cos(a1) * innerR, Math.sin(a1) * innerR);
    shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    shape.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
    shape.lineTo(Math.cos(a4) * innerR, Math.sin(a4) * innerR);
  }
  shape.closePath();
  if (holeR > 0.01) {
    const hole = new THREE.Path();
    hole.absarc(0, 0, holeR, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.16,
    bevelSize: depth * 0.12,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

export function createRoundedBoxGeometry(w: number, h: number, d: number, r: number): THREE.ExtrudeGeometry {
  const hw = w / 2 - r;
  const hh = h / 2 - r;
  const s = new THREE.Shape();
  s.moveTo(-hw, -hh - r);
  s.lineTo(hw, -hh - r);
  s.quadraticCurveTo(hw + r, -hh - r, hw + r, -hh);
  s.lineTo(hw + r, hh);
  s.quadraticCurveTo(hw + r, hh + r, hw, hh + r);
  s.lineTo(-hw, hh + r);
  s.quadraticCurveTo(-hw - r, hh + r, -hw - r, hh);
  s.lineTo(-hw - r, -hh);
  s.quadraticCurveTo(-hw - r, -hh - r, -hw, -hh - r);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: d,
    bevelEnabled: true,
    bevelThickness: r * 0.85,
    bevelSize: r * 0.85,
    bevelSegments: 3,
  });
  geo.center();
  return geo;
}

function addEyes(parent: THREE.Group, z: number, y: number, spacing: number, size: number, glowing = false): void {
  const eyeMat = glowing
    ? new THREE.MeshStandardMaterial({ color: '#67e8f9', emissive: '#22d3ee', emissiveIntensity: 1.4, roughness: 0.15 })
    : new THREE.MeshStandardMaterial({ color: '#141923', roughness: 0.1, metalness: 0.1 });
  const glintMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const eyeGeo = new THREE.SphereGeometry(size, 12, 10);
  const glintGeo = new THREE.SphereGeometry(size * 0.34, 8, 8);

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(side * spacing, y, z);
    parent.add(eye);
    if (!glowing) {
      const glint = new THREE.Mesh(glintGeo, glintMat);
      glint.position.set(side * spacing + size * 0.25, y + size * 0.3, z + size * 0.78);
      parent.add(glint);
    }
  }

  if (!glowing) {
    const cheekMat = new THREE.MeshStandardMaterial({ color: '#f28b82', roughness: 0.75 });
    const cheekGeo = new THREE.SphereGeometry(size * 0.58, 10, 8);
    for (const side of [-1, 1]) {
      const cheek = new THREE.Mesh(cheekGeo, cheekMat);
      cheek.scale.set(1.2, 0.7, 0.5);
      cheek.position.set(side * (spacing + size * 1.15), y - size * 0.85, z - 0.02);
      parent.add(cheek);
    }
  } else {
    // Friendly LED smile bar
    const smile = new THREE.Mesh(new THREE.BoxGeometry(spacing * 1.4, size * 0.35, 0.03), eyeMat);
    smile.position.set(0, y - size * 1.35, z);
    parent.add(smile);
  }
}

function attachOutfit(
  outfitId: string,
  headAnchor: THREE.Group,
  torsoAnchor: THREE.Group,
  backAnchor: THREE.Group,
  tintColor: string | null = null,
): THREE.Object3D | null {
  const brass = new THREE.MeshStandardMaterial({ color: '#e0b15a', metalness: 0.82, roughness: 0.22 });
  const darkLeather = new THREE.MeshStandardMaterial({ color: '#4c3524', roughness: 0.82 });
  let haloPivot: THREE.Object3D | null = null;

  switch (outfitId) {
    case 'starter_badge': {
      const belt = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.04, 8, 24), darkLeather);
      belt.rotation.x = Math.PI / 2;
      belt.position.y = -0.1;
      torsoAnchor.add(belt);
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.07), brass);
      buckle.position.set(0, -0.1, 0.42);
      torsoAnchor.add(buckle);
      break;
    }
    case 'starter_paper_hat': {
      const paper = new THREE.MeshStandardMaterial({ color: '#f5efe2', roughness: 0.88 });
      const trim = new THREE.MeshStandardMaterial({ color: '#3b82d6', roughness: 0.8 });
      const crown = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.3, 4), paper);
      crown.rotation.y = Math.PI / 4;
      crown.scale.set(1.4, 1, 0.72);
      crown.position.y = 0.31;
      headAnchor.add(crown);
      const fold = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.09, 0.28), trim);
      fold.position.y = 0.18;
      headAnchor.add(fold);
      break;
    }
    case 'starter_bandana': {
      const cloth = new THREE.MeshStandardMaterial({ color: '#d14b3f', roughness: 0.85 });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.048, 8, 24), cloth);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.1;
      torsoAnchor.add(ring);
      const bib = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.22, 3), cloth);
      bib.rotation.x = Math.PI;
      bib.position.set(0, -0.01, 0.45);
      torsoAnchor.add(bib);
      break;
    }
    case 'workshop_cap': {
      const navy = new THREE.MeshStandardMaterial({ color: '#365578', roughness: 0.78 });
      const lens = new THREE.MeshStandardMaterial({ color: '#7dd3fc', metalness: 0.3, roughness: 0.12 });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.395, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), navy);
      dome.position.y = 0.045;
      headAnchor.add(dome);
      const capBand = new THREE.Mesh(new THREE.TorusGeometry(0.392, 0.02, 8, 24), navy);
      capBand.rotation.x = Math.PI / 2;
      capBand.position.y = 0.048;
      headAnchor.add(capBand);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.415, 0.042, 20, 1, false, -Math.PI * 0.34, Math.PI * 0.68), navy);
      brim.position.set(0, 0.055, 0.15);
      headAnchor.add(brim);
      for (const sx of [-0.14, 0.14]) {
        const goggleRim = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.023, 8, 16), brass);
        goggleRim.position.set(sx, 0.2, 0.338);
        goggleRim.rotation.x = -0.26;
        headAnchor.add(goggleRim);
        const glass = new THREE.Mesh(new THREE.CircleGeometry(0.078, 14), lens);
        glass.position.set(sx, 0.2, 0.35);
        glass.rotation.x = -0.26;
        headAnchor.add(glass);
      }
      break;
    }
    case 'cloud_explorer_scarf': {
      const skyCloth = new THREE.MeshStandardMaterial({ color: '#4cb5d6', roughness: 0.85 });
      const stripe = new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.85 });
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.068, 10, 24), skyCloth);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.11;
      torsoAnchor.add(collar);
      for (let i = 0; i < 2; i++) {
        const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.05), i === 0 ? skyCloth : stripe);
        tail.position.set(i === 0 ? -0.09 : 0.08, -0.04, -0.17);
        tail.rotation.x = 0.38;
        tail.rotation.z = i === 0 ? 0.18 : -0.14;
        backAnchor.add(tail);
      }
      break;
    }
    case 'tiny_gear_armor': {
      const copper = new THREE.MeshStandardMaterial({ color: '#c97b42', metalness: 0.72, roughness: 0.28 });
      for (const sx of [-0.38, 0.38]) {
        const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), copper);
        pauldron.position.set(sx, 0.16, 0);
        pauldron.rotation.z = -sx * 0.9;
        torsoAnchor.add(pauldron);
      }
      const belt = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.055, 8, 20), copper);
      belt.rotation.x = Math.PI / 2;
      belt.position.y = -0.08;
      torsoAnchor.add(belt);
      const shield = new THREE.Mesh(createCogGeometry(8, 0.26, 0.2, 0.06, 0.06), brass);
      shield.position.set(0, 0.05, -0.12);
      backAnchor.add(shield);
      break;
    }
    case 'neon_visor': {
      const frame = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.6, roughness: 0.28 });
      const glow = new THREE.MeshStandardMaterial({ color: '#22d3ee', emissive: '#06b6d4', emissiveIntensity: 1.5, roughness: 0.12 });
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.425, 0.425, 0.15, 24, 1, true, -Math.PI * 0.42, Math.PI * 0.84), glow);
      band.position.y = -0.2;
      headAnchor.add(band);
      const cap = new THREE.Mesh(new THREE.TorusGeometry(0.425, 0.028, 8, 24), frame);
      cap.rotation.x = Math.PI / 2;
      cap.position.y = -0.125;
      headAnchor.add(cap);
      break;
    }
    case 'frost_explorer_suit': {
      const parka = new THREE.MeshStandardMaterial({ color: '#4d82a8', roughness: 0.82 });
      const fur = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.96 });
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.4, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), parka);
      hood.position.y = 0.045;
      headAnchor.add(hood);
      const ruff = new THREE.Mesh(new THREE.TorusGeometry(0.395, 0.072, 10, 24), fur);
      ruff.rotation.x = Math.PI / 2;
      ruff.position.y = 0.055;
      headAnchor.add(ruff);
      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.18), parka);
      pack.position.set(0, 0.02, -0.18);
      backAnchor.add(pack);
      break;
    }
    case 'aurora_cape': {
      const capeMat = new THREE.MeshStandardMaterial({ color: '#2dd4bf', emissive: '#14b8a6', emissiveIntensity: 0.25, roughness: 0.45, side: THREE.DoubleSide });
      const cape = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.72, 10, 1, true, Math.PI * 0.65, Math.PI * 0.7), capeMat);
      cape.position.set(0, -0.1, -0.18);
      cape.rotation.x = 0.22;
      backAnchor.add(cape);
      const clasp = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), brass);
      clasp.position.set(0, 0.16, 0.36);
      torsoAnchor.add(clasp);
      break;
    }
    case 'cosmic_star_suit': {
      const indigo = new THREE.MeshStandardMaterial({ color: '#312e81', metalness: 0.5, roughness: 0.3 });
      const starMat = new THREE.MeshStandardMaterial({ color: '#fde68a', emissive: '#fbbf24', emissiveIntensity: 1.2, roughness: 0.15 });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.04, 8, 24), indigo);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.12;
      torsoAnchor.add(ring);
      haloPivot = new THREE.Group();
      haloPivot.position.y = 0.42;
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2;
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.075), starMat);
        star.position.set(Math.cos(ang) * 0.36, 0, Math.sin(ang) * 0.36);
        haloPivot.add(star);
      }
      headAnchor.add(haloPivot);
      break;
    }
    case 'golden_foundry_outfit': {
      const gold = new THREE.MeshStandardMaterial({ color: '#f5c542', metalness: 0.92, roughness: 0.16 });
      const crimson = new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.72, side: THREE.DoubleSide });
      const crownBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.14, 16), gold);
      crownBase.position.y = 0.23;
      headAnchor.add(crownBase);
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.18, 6), gold);
        spike.position.set(Math.cos(ang) * 0.25, 0.35, Math.sin(ang) * 0.25);
        headAnchor.add(spike);
      }
      const sash = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.055, 8, 22), gold);
      sash.rotation.set(Math.PI * 0.35, 0, Math.PI * 0.25);
      torsoAnchor.add(sash);
      const mantle = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.65, 10, 1, true, Math.PI * 0.7, Math.PI * 0.6), crimson);
      mantle.position.set(0, -0.08, -0.18);
      backAnchor.add(mantle);
      break;
    }
    case 'master_inventor_set': {
      const velvet = new THREE.MeshStandardMaterial({ color: '#27272a', roughness: 0.78 });
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 20), velvet);
      brim.position.y = 0.17;
      headAnchor.add(brim);
      const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.23, 0.42, 18), velvet);
      hat.position.y = 0.39;
      headAnchor.add(hat);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.09, 18), brass);
      band.position.y = 0.25;
      headAnchor.add(band);
      // Twin brass clockwork wing cogs on back
      haloPivot = new THREE.Group();
      for (const sx of [-0.28, 0.28]) {
        const wing = new THREE.Mesh(createCogGeometry(9, 0.24, 0.18, 0.05, 0.05), brass);
        wing.position.set(sx, 0.08, -0.14);
        wing.rotation.y = sx > 0 ? -0.35 : 0.35;
        haloPivot.add(wing);
      }
      backAnchor.add(haloPivot);
      break;
    }
    case 'builders_overalls': {
      const denim = new THREE.MeshStandardMaterial({ color: tintColor ?? '#335c85', roughness: 0.84 });
      const bib = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.08), denim);
      bib.position.set(0, -0.06, 0.425);
      torsoAnchor.add(bib);
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.13, 0.08), darkLeather);
      pouch.position.set(0, -0.11, 0.465);
      torsoAnchor.add(pouch);
      const waist = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.048, 8, 24), denim);
      waist.rotation.x = Math.PI / 2;
      waist.position.y = -0.16;
      torsoAnchor.add(waist);
      for (const sx of [-0.15, 0.15]) {
        const strap = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.03, 6, 18), denim);
        strap.rotation.y = Math.PI / 2;
        strap.position.set(sx, 0.06, 0);
        strap.scale.set(1.52, 0.78, 1);
        torsoAnchor.add(strap);
        const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.04, 10), brass);
        btn.rotation.x = Math.PI / 2;
        btn.position.set(sx, 0.05, 0.465);
        torsoAnchor.add(btn);
      }
      break;
    }
    case 'explorer_backpack': {
      const canvas = new THREE.MeshStandardMaterial({ color: '#5b7a38', roughness: 0.88 });
      const bedroll = new THREE.MeshStandardMaterial({ color: '#e9d8b4', roughness: 0.9 });
      const pack = new THREE.Mesh(createRoundedBoxGeometry(0.44, 0.46, 0.24, 0.05), canvas);
      pack.position.set(0, 0.02, -0.21);
      backAnchor.add(pack);
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.48, 12), bedroll);
      roll.rotation.z = Math.PI / 2;
      roll.position.set(0, 0.29, -0.21);
      backAnchor.add(roll);
      const lantern = new THREE.Mesh(
        new THREE.SphereGeometry(0.065, 10, 8),
        new THREE.MeshStandardMaterial({ color: '#fde68a', emissive: '#f59e0b', emissiveIntensity: 1.1, roughness: 0.2 }),
      );
      lantern.position.set(0.2, -0.12, -0.31);
      backAnchor.add(lantern);
      const harness = new THREE.Mesh(new THREE.TorusGeometry(0.465, 0.024, 7, 24), darkLeather);
      harness.rotation.x = Math.PI / 2;
      harness.position.y = -0.02;
      torsoAnchor.add(harness);
      break;
    }
    case 'aviator_helmet': {
      const leather = new THREE.MeshStandardMaterial({ color: '#7c4521', roughness: 0.72 });
      const fleece = new THREE.MeshStandardMaterial({ color: '#f5ebd6', roughness: 0.95 });
      const amber = new THREE.MeshStandardMaterial({ color: '#fbbf24', metalness: 0.25, roughness: 0.12 });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.39, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), leather);
      dome.position.y = 0.08;
      headAnchor.add(dome);
      for (const side of [-1, 1]) {
        const flap = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.24, 0.17), leather);
        flap.position.set(side * 0.375, 0.02, -0.02);
        flap.rotation.z = side * -0.14;
        headAnchor.add(flap);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.026, 8, 16), brass);
        rim.position.set(side * 0.15, 0.24, 0.355);
        rim.rotation.set(-0.34, side * 0.36, 0);
        headAnchor.add(rim);
        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.082, 14), amber);
        lens.position.set(side * 0.154, 0.244, 0.367);
        lens.rotation.set(-0.34, side * 0.36, 0);
        headAnchor.add(lens);
      }
      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.388, 0.032, 7, 22), fleece);
      trim.rotation.x = Math.PI / 2;
      trim.position.y = 0.09;
      headAnchor.add(trim);
      break;
    }
    case 'frog_raincoat': {
      const green = new THREE.MeshStandardMaterial({ color: '#22a952', roughness: 0.28, metalness: 0.05, side: THREE.DoubleSide });
      const white = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.25 });
      const pupil = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.1 });
      const yellow = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.35 });
      const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.445, 0.495, 0.4, 24, 1, true), green);
      coat.position.y = -0.07;
      torsoAnchor.add(coat);
      for (const by of [0.04, -0.09, -0.21]) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), yellow);
        b.position.set(0, by, 0.46 + (0.04 - by) * 0.12);
        torsoAnchor.add(b);
      }
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.398, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), green);
      hood.position.y = 0.045;
      headAnchor.add(hood);
      for (const sx of [-0.18, 0.18]) {
        const bump = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), green);
        bump.position.set(sx, 0.36, 0.08);
        headAnchor.add(bump);
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), white);
        eye.position.set(sx, 0.37, 0.15);
        headAnchor.add(eye);
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), pupil);
        p.position.set(sx, 0.37, 0.21);
        headAnchor.add(p);
      }
      break;
    }
    case 'clockwork_armor': {
      const bronze = new THREE.MeshStandardMaterial({ color: '#b56e35', metalness: 0.78, roughness: 0.26 });
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.462, 0.445, 0.38, 16), bronze);
      plate.position.y = -0.05;
      torsoAnchor.add(plate);
      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.095),
        new THREE.MeshStandardMaterial({ color: '#fde047', emissive: '#f59e0b', emissiveIntensity: 1.2, roughness: 0.15 }),
      );
      core.position.set(0, -0.01, 0.465);
      torsoAnchor.add(core);
      for (const sx of [-0.45, 0.45]) {
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), bronze);
        p.position.set(sx, 0.12, 0);
        p.rotation.z = -sx * 0.85;
        torsoAnchor.add(p);
      }
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.36), brass);
      crest.position.set(0, 0.31, 0);
      headAnchor.add(crest);
      haloPivot = new THREE.Group();
      const cog = new THREE.Mesh(createCogGeometry(10, 0.32, 0.24, 0.07, 0.06), brass);
      cog.position.set(0, 0.06, -0.2);
      haloPivot.add(cog);
      backAnchor.add(haloPivot);
      break;
    }
    case 'neon_jacket': {
      const synth = new THREE.MeshStandardMaterial({ color: tintColor ?? '#111827', roughness: 0.42, metalness: 0.28, side: THREE.DoubleSide });
      const cyan = new THREE.MeshStandardMaterial({ color: '#22d3ee', emissive: '#06b6d4', emissiveIntensity: 1.45, roughness: 0.15 });
      const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.476, 0.35, 24, 1, true, Math.PI * 0.16, Math.PI * 1.68), synth);
      shell.position.y = -0.06;
      torsoAnchor.add(shell);
      const hem = new THREE.Mesh(new THREE.TorusGeometry(0.474, 0.018, 7, 24, Math.PI * 1.68), cyan);
      hem.rotation.set(Math.PI / 2, 0, Math.PI * 0.66);
      hem.position.y = -0.23;
      torsoAnchor.add(hem);
      // Popped open collar tucked behind & around the sides so the front face stays completely unobstructed
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.466, 0.45, 0.085, 24, 1, true, Math.PI * 0.24, Math.PI * 1.52), synth);
      collar.position.y = 0.15;
      torsoAnchor.add(collar);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.466, 0.02, 7, 24, Math.PI * 1.52), cyan);
      rim.rotation.set(Math.PI / 2, 0, Math.PI * 0.74);
      rim.position.y = 0.19;
      torsoAnchor.add(rim);
      for (const side of [-1, 1]) {
        const theta = side * Math.PI * 0.16;
        const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.35, 0.036), cyan);
        lapel.position.set(Math.sin(theta) * 0.464, -0.06, Math.cos(theta) * 0.464);
        lapel.rotation.y = theta;
        torsoAnchor.add(lapel);
      }
      const backBar = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.055, 0.04), cyan);
      backBar.position.set(0, 0.04, -0.145);
      backAnchor.add(backBar);
      break;
    }
    case 'winter_parka': {
      const coatMat = new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.85, side: THREE.DoubleSide });
      const fur = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.96 });
      const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.49, 0.4, 24, 1, true), coatMat);
      coat.position.y = -0.07;
      torsoAnchor.add(coat);
      const hem = new THREE.Mesh(new THREE.TorusGeometry(0.488, 0.048, 8, 24), fur);
      hem.rotation.x = Math.PI / 2;
      hem.position.y = -0.265;
      torsoAnchor.add(hem);
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.4, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), coatMat);
      hood.position.y = 0.045;
      headAnchor.add(hood);
      const ruff = new THREE.Mesh(new THREE.TorusGeometry(0.395, 0.072, 9, 24), fur);
      ruff.rotation.x = Math.PI / 2;
      ruff.position.y = 0.058;
      headAnchor.add(ruff);
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), fur);
      pom.position.y = 0.46;
      headAnchor.add(pom);
      break;
    }
    case 'dragon_hoodie': {
      const red = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.78, side: THREE.DoubleSide });
      const spikeMat = new THREE.MeshStandardMaterial({ color: '#fbbf24', roughness: 0.45 });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.448, 0.478, 0.39, 24, 1, true), red);
      body.position.y = -0.07;
      torsoAnchor.add(body);
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.4, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), red);
      hood.position.y = 0.05;
      headAnchor.add(hood);
      for (let i = 0; i < 4; i++) {
        const ang = -0.35 + i * 0.42;
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.16, 5), spikeMat);
        sp.position.set(0, 0.34 + Math.cos(ang) * 0.1, Math.sin(ang) * 0.24 - 0.08);
        sp.rotation.x = -ang * 0.9;
        headAnchor.add(sp);
      }
      for (const sx of [-0.1, 0.1]) {
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.2, 6), spikeMat);
        cord.position.set(sx, 0.0, 0.458);
        torsoAnchor.add(cord);
      }
      break;
    }
    case 'ice_cape': {
      const iceMat = new THREE.MeshPhysicalMaterial({
        color: '#7dd3fc',
        emissive: '#38bdf8',
        emissiveIntensity: 0.28,
        roughness: 0.12,
        clearcoat: 0.9,
        transparent: true,
        opacity: 0.86,
        side: THREE.DoubleSide,
      });
      const cape = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.78, 7, 1, true, Math.PI * 0.62, Math.PI * 0.76), iceMat);
      cape.position.set(0, -0.1, -0.18);
      cape.rotation.x = 0.24;
      backAnchor.add(cape);
      for (const side of [-1, 1]) {
        const shard = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 5), iceMat);
        shard.position.set(side * 0.36, 0.24, -0.06);
        shard.rotation.z = side * -0.55;
        torsoAnchor.add(shard);
      }
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.095), iceMat);
      gem.position.set(0, 0.16, 0.37);
      torsoAnchor.add(gem);
      break;
    }
    case 'royal_cape': {
      const velvet = new THREE.MeshStandardMaterial({ color: '#6d28d9', roughness: 0.78, side: THREE.DoubleSide });
      const ermine = new THREE.MeshStandardMaterial({ color: '#fafaf9', roughness: 0.95 });
      const ruby = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#b91c1c', emissiveIntensity: 0.4, roughness: 0.15 });
      const cape = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.8, 12, 1, true, Math.PI * 0.62, Math.PI * 0.76), velvet);
      cape.position.set(0, -0.12, -0.18);
      cape.rotation.x = 0.22;
      backAnchor.add(cape);
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.075, 9, 24), ermine);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.11;
      torsoAnchor.add(collar);
      const brooch = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.024, 8, 16), brass);
      brooch.position.set(0, 0.11, 0.485);
      torsoAnchor.add(brooch);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.068), ruby);
      gem.position.set(0, 0.11, 0.505);
      torsoAnchor.add(gem);
      break;
    }
    case 'galaxy_suit': {
      const voidMat = new THREE.MeshStandardMaterial({ color: '#1e1b4b', metalness: 0.55, roughness: 0.25 });
      const nebula = new THREE.MeshStandardMaterial({ color: '#a78bfa', emissive: '#7c3aed', emissiveIntensity: 1.0, roughness: 0.2 });
      const star = new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#facc15', emissiveIntensity: 1.3 });
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.06, 8, 22), voidMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.12;
      torsoAnchor.add(collar);
      const pack = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.42, 12), voidMat);
      pack.position.set(0, 0.04, -0.18);
      backAnchor.add(pack);
      haloPivot = new THREE.Group();
      haloPivot.position.y = 0.34;
      haloPivot.rotation.z = 0.22;
      const saturn = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.025, 6, 28), nebula);
      saturn.rotation.x = Math.PI / 2;
      haloPivot.add(saturn);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.065), star);
        s.position.set(Math.cos(a) * 0.48, 0, Math.sin(a) * 0.48);
        haloPivot.add(s);
      }
      headAnchor.add(haloPivot);
      break;
    }
    case 'golden_inventor': {
      const gold = new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.9, roughness: 0.15 });
      const teal = new THREE.MeshStandardMaterial({ color: '#0f766e', roughness: 0.55, side: THREE.DoubleSide });
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 18), gold);
      brim.position.y = 0.18;
      headAnchor.add(brim);
      const bowler = new THREE.Mesh(new THREE.SphereGeometry(0.27, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), gold);
      bowler.position.y = 0.19;
      headAnchor.add(bowler);
      const lens = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.024, 8, 16), gold);
      lens.position.set(0.13, 0.28, 0.24);
      headAnchor.add(lens);
      const mantle = new THREE.Mesh(new THREE.ConeGeometry(0.44, 0.68, 10, 1, true, Math.PI * 0.66, Math.PI * 0.68), teal);
      mantle.position.set(0, -0.08, -0.18);
      backAnchor.add(mantle);
      haloPivot = new THREE.Group();
      for (const sx of [-0.32, 0.32]) {
        const vane = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.04), gold);
        vane.position.set(sx, 0.12, -0.18);
        vane.rotation.z = sx > 0 ? 0.32 : -0.32;
        haloPivot.add(vane);
      }
      backAnchor.add(haloPivot);
      break;
    }
  }
  return haloPivot;
}

export function buildCharacterRig(
  type: CharacterType,
  colorHex: string,
  outfitId: string,
  shadowTexture: THREE.Texture,
  loadout?: CosmeticLoadout,
): CharacterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();
  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();
  const headAnchor = new THREE.Group();
  const faceAnchor = new THREE.Group();
  const torsoAnchor = new THREE.Group();
  const backAnchor = new THREE.Group();

  // Internal visual meshes face +Z, so rotate bodyPivot by PI so yaw=0 faces -Z (forward)!
  const facing = new THREE.Group();
  facing.rotation.y = Math.PI;
  bodyPivot.add(facing);

  const baseColor = new THREE.Color(colorHex);
  const darkColor = baseColor.clone().multiplyScalar(0.62);
  const limbMat = new THREE.MeshStandardMaterial({ color: darkColor, roughness: 0.62 });
  let gearSpinner: THREE.Object3D | null = null;
  let leafPivot: THREE.Object3D | null = null;
  let antennaPivot: THREE.Group | null = null;
  let hornsPivot: THREE.Group | null = null;
  let tailPivot: THREE.Object3D | null = null;
  let leftWing: THREE.Object3D | null = null;
  let rightWing: THREE.Object3D | null = null;
  let floatMode = false;

  if (type === 'bean') {
    const bodyMat = new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.45, metalness: 0.04 });
    const pts = [
      new THREE.Vector2(0.0, 0.24),
      new THREE.Vector2(0.28, 0.26),
      new THREE.Vector2(0.42, 0.48),
      new THREE.Vector2(0.41, 0.88),
      new THREE.Vector2(0.35, 1.14),
      new THREE.Vector2(0.18, 1.29),
      new THREE.Vector2(0.0, 1.32),
    ];
    const hull = new THREE.Mesh(new THREE.LatheGeometry(pts, 22), bodyMat);
    hull.castShadow = true;
    hull.receiveShadow = true;
    facing.add(hull);

    // Cream oval face patch
    const face = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 16, 12),
      new THREE.MeshStandardMaterial({ color: '#fdf3e3', roughness: 0.72 }),
    );
    face.scale.set(1.02, 0.82, 0.35);
    face.position.set(0, 0.9, 0.32);
    facing.add(face);
    addEyes(facing, 0.41, 0.93, 0.11, 0.046, false);

    headAnchor.position.set(0, 1.16, 0);
    faceAnchor.position.set(0, 0.93, 0.41);
    torsoAnchor.position.set(0, 0.62, 0);
    backAnchor.position.set(0, 0.66, -0.34);
  } else if (type === 'gearbit') {
    const metalMat = new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.28, metalness: 0.48 });
    const chassis = new THREE.Mesh(createRoundedBoxGeometry(0.68, 0.88, 0.56, 0.09), metalMat);
    chassis.position.y = 0.74;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    facing.add(chassis);

    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.28, 0.08),
      new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.14, metalness: 0.3 }),
    );
    visor.position.set(0, 0.9, 0.33);
    facing.add(visor);
    addEyes(facing, 0.37, 0.92, 0.12, 0.045, true);

    // Antenna with glowing tip
    const brass = new THREE.MeshStandardMaterial({ color: '#e0b15a', metalness: 0.85, roughness: 0.2 });
    antennaPivot = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.22, 8), brass);
    stem.position.set(0, 1.32, 0);
    antennaPivot.add(stem);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 10, 10),
      new THREE.MeshStandardMaterial({ color: '#fde047', emissive: '#f59e0b', emissiveIntensity: 1.2, roughness: 0.2 }),
    );
    bulb.position.set(0, 1.44, 0);
    antennaPivot.add(bulb);
    facing.add(antennaPivot);

    // Spinning brass back cog
    gearSpinner = new THREE.Mesh(createCogGeometry(8, 0.24, 0.18, 0.05, 0.07), brass);
    gearSpinner.position.set(0, 0.74, -0.37);
    facing.add(gearSpinner);

    headAnchor.position.set(0, 1.18, 0);
    faceAnchor.position.set(0, 0.92, 0.38);
    torsoAnchor.position.set(0, 0.64, 0);
    torsoAnchor.scale.set(1.06, 1, 1.04);
    backAnchor.position.set(0, 0.68, -0.34);
  } else if (type === 'jelly') {
    // Scalloped translucent gumdrop blob (uses alpha blending instead of costly transmission pass)
    const jellyMat = new THREE.MeshPhysicalMaterial({
      color: baseColor,
      roughness: 0.14,
      metalness: 0.0,
      clearcoat: 0.92,
      clearcoatRoughness: 0.1,
      transparent: true,
      opacity: 0.86,
    });
    const pts = [
      new THREE.Vector2(0.0, 0.22),
      new THREE.Vector2(0.45, 0.26),
      new THREE.Vector2(0.47, 0.44),
      new THREE.Vector2(0.4, 0.78),
      new THREE.Vector2(0.32, 1.08),
      new THREE.Vector2(0.16, 1.24),
      new THREE.Vector2(0.0, 1.28),
    ];
    const dome = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), jellyMat);
    dome.castShadow = true;
    facing.add(dome);

    // Inner darker suspended core spheres for unmistakable silhouette
    const coreMat = new THREE.MeshStandardMaterial({ color: darkColor, roughness: 0.25 });
    const core1 = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 12), coreMat);
    core1.position.set(0, 0.62, -0.02);
    facing.add(core1);
    const core2 = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), coreMat);
    core2.position.set(0.11, 0.82, 0.05);
    facing.add(core2);

    // Wavy skirt droplet nubs
    const nubGeo = new THREE.SphereGeometry(0.11, 10, 8);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const nub = new THREE.Mesh(nubGeo, jellyMat);
      nub.position.set(Math.cos(ang) * 0.36, 0.28, Math.sin(ang) * 0.36);
      facing.add(nub);
    }

    addEyes(facing, 0.34, 0.84, 0.12, 0.052, false);
    headAnchor.position.set(0, 1.12, 0);
    faceAnchor.position.set(0, 0.84, 0.35);
    torsoAnchor.position.set(0, 0.6, 0);
    torsoAnchor.scale.set(1.09, 1, 1.09);
    backAnchor.position.set(0, 0.62, -0.34);
  } else {
    // Sprout: terracotta planter body + botanical bulb + twin curved leaves + flower bud
    const clayMat = new THREE.MeshStandardMaterial({ color: '#c46a42', roughness: 0.82 });
    const soilMat = new THREE.MeshStandardMaterial({ color: '#422c1e', roughness: 0.96 });
    const potPts = [
      new THREE.Vector2(0.0, 0.22),
      new THREE.Vector2(0.24, 0.22),
      new THREE.Vector2(0.36, 0.62),
      new THREE.Vector2(0.41, 0.64),
      new THREE.Vector2(0.41, 0.72),
      new THREE.Vector2(0.33, 0.72),
    ];
    const pot = new THREE.Mesh(new THREE.LatheGeometry(potPts, 18), clayMat);
    pot.castShadow = true;
    pot.receiveShadow = true;
    facing.add(pot);

    const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.04, 16), soilMat);
    soil.position.y = 0.71;
    facing.add(soil);

    const headMat = new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.5 });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 14), headMat);
    head.scale.set(1.0, 0.92, 0.96);
    head.position.y = 0.96;
    head.castShadow = true;
    facing.add(head);

    addEyes(facing, 0.3, 0.96, 0.11, 0.045, false);

    // Twin sculpted leaves + flower bud
    leafPivot = new THREE.Group();
    leafPivot.position.set(0, 1.24, 0);
    const leafMat = new THREE.MeshStandardMaterial({ color: '#4ea843', roughness: 0.45 });
    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, 0);
    leafShape.quadraticCurveTo(0.16, 0.12, 0.28, 0.32);
    leafShape.quadraticCurveTo(0.08, 0.28, 0, 0);
    const leafGeo = new THREE.ExtrudeGeometry(leafShape, { depth: 0.025, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01 });
    for (const side of [-1, 1]) {
      const leaf = new THREE.Mesh(leafGeo, leafMat);
      leaf.scale.x = side;
      leaf.rotation.z = side * -0.22;
      leaf.rotation.y = side * 0.25;
      leafPivot.add(leaf);
    }
    const bud = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 10, 10),
      new THREE.MeshStandardMaterial({ color: '#fde047', roughness: 0.35 }),
    );
    bud.position.y = 0.12;
    leafPivot.add(bud);
    facing.add(leafPivot);

    headAnchor.position.set(0, 1.15, 0);
    faceAnchor.position.set(0, 0.96, 0.31);
    torsoAnchor.position.set(0, 0.62, 0);
    backAnchor.position.set(0, 0.66, -0.32);
  }

  // Override / build the 6 newly added original species when selected
  if (type === 'fox' || type === 'penguin' || type === 'frog' || type === 'minibot' || type === 'wisp' || type === 'drake') {
    while (facing.children.length > 0) {
      facing.remove(facing.children[0]);
    }
    leafPivot = null;
    gearSpinner = null;
    antennaPivot = null;
    hornsPivot = null;
    const creamMat = new THREE.MeshStandardMaterial({ color: '#fdf3e3', roughness: 0.72 });

    if (type === 'fox') {
      const furMat = new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.58 });
      const earTipMat = new THREE.MeshStandardMaterial({ color: '#27201c', roughness: 0.6 });
      const pts = [
        new THREE.Vector2(0.0, 0.24),
        new THREE.Vector2(0.3, 0.28),
        new THREE.Vector2(0.39, 0.54),
        new THREE.Vector2(0.34, 0.82),
        new THREE.Vector2(0.37, 1.02),
        new THREE.Vector2(0.24, 1.24),
        new THREE.Vector2(0.0, 1.28),
      ];
      const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), furMat);
      body.castShadow = true;
      facing.add(body);
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 12), creamMat);
      belly.scale.set(0.95, 1.15, 0.45);
      belly.position.set(0, 0.62, 0.27);
      facing.add(belly);
      const snout = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.28, 12), creamMat);
      snout.rotation.x = Math.PI / 2;
      snout.position.set(0, 0.9, 0.42);
      facing.add(snout);
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), earTipMat);
      nose.position.set(0, 0.92, 0.55);
      facing.add(nose);
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.36, 6), furMat);
        ear.position.set(side * 0.2, 1.32, 0.02);
        ear.rotation.z = side * -0.26;
        facing.add(ear);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.16, 6), earTipMat);
        tip.position.set(side * 0.24, 1.44, 0.02);
        tip.rotation.z = side * -0.26;
        facing.add(tip);
        const inner = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 5), creamMat);
        inner.position.set(side * 0.19, 1.29, 0.07);
        inner.rotation.z = side * -0.26;
        facing.add(inner);
      }
      tailPivot = new THREE.Group();
      tailPivot.position.set(0, 0.44, -0.34);
      const tail = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), furMat);
      tail.scale.set(0.85, 0.9, 1.9);
      tail.position.set(0, 0.06, -0.26);
      tail.rotation.x = 0.28;
      tailPivot.add(tail);
      const tailTip = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.24, 10), creamMat);
      tailTip.rotation.x = -Math.PI / 2 + 0.28;
      tailTip.position.set(0, 0.13, -0.56);
      tailPivot.add(tailTip);
      facing.add(tailPivot);
      addEyes(facing, 0.34, 0.99, 0.12, 0.044, false);
      headAnchor.position.set(0, 1.16, 0);
      faceAnchor.position.set(0, 0.99, 0.35);
      torsoAnchor.position.set(0, 0.62, 0);
      backAnchor.position.set(0, 0.66, -0.34);
    } else if (type === 'penguin') {
      const coatMat = new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.38 });
      const whiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.6 });
      const beakMat = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.4 });
      const pts = [
        new THREE.Vector2(0.0, 0.22),
        new THREE.Vector2(0.36, 0.26),
        new THREE.Vector2(0.45, 0.56),
        new THREE.Vector2(0.4, 0.9),
        new THREE.Vector2(0.33, 1.14),
        new THREE.Vector2(0.18, 1.28),
        new THREE.Vector2(0.0, 1.3),
      ];
      const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), coatMat);
      body.castShadow = true;
      facing.add(body);
      const apron = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), whiteMat);
      apron.scale.set(0.95, 1.3, 0.42);
      apron.position.set(0, 0.68, 0.29);
      facing.add(apron);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 8), beakMat);
      beak.rotation.x = Math.PI / 2 + 0.12;
      beak.position.set(0, 0.9, 0.42);
      facing.add(beak);
      addEyes(facing, 0.35, 0.99, 0.12, 0.045, false);
      limbMat.color.copy(baseColor).multiplyScalar(0.8);
      headAnchor.position.set(0, 1.16, 0);
      faceAnchor.position.set(0, 0.99, 0.36);
      torsoAnchor.position.set(0, 0.62, 0);
      torsoAnchor.scale.set(1.04, 1, 1.04);
      backAnchor.position.set(0, 0.66, -0.37);
    } else if (type === 'frog') {
      const frogMat = new THREE.MeshPhysicalMaterial({ color: baseColor, roughness: 0.3, clearcoat: 0.45 });
      const bellyMat = new THREE.MeshStandardMaterial({ color: '#ecfccb', roughness: 0.68 });
      const white = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.2 });
      const pupil = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.1 });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.45, 20, 16), frogMat);
      body.scale.set(1.06, 1.1, 0.98);
      body.position.y = 0.72;
      body.castShadow = true;
      facing.add(body);
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), bellyMat);
      belly.scale.set(0.98, 0.9, 0.4);
      belly.position.set(0, 0.64, 0.32);
      facing.add(belly);
      const smile = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.02, 6, 14, Math.PI), pupil);
      smile.rotation.z = Math.PI;
      smile.position.set(0, 0.88, 0.41);
      facing.add(smile);
      for (const side of [-1, 1]) {
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), frogMat);
        dome.position.set(side * 0.21, 1.19, 0.09);
        facing.add(dome);
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), white);
        eye.position.set(side * 0.21, 1.2, 0.18);
        facing.add(eye);
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), pupil);
        p.position.set(side * 0.21, 1.2, 0.26);
        facing.add(p);
      }
      headAnchor.position.set(0, 1.16, 0);
      faceAnchor.position.set(0, 1.2, 0.25);
      faceAnchor.scale.set(1.45, 1.12, 1);
      torsoAnchor.position.set(0, 0.62, 0);
      torsoAnchor.scale.set(1.12, 1, 1.06);
      backAnchor.position.set(0, 0.66, -0.38);
    } else if (type === 'minibot') {
      const shellMat = new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.25, metalness: 0.55 });
      const brass = new THREE.MeshStandardMaterial({ color: '#e0b15a', metalness: 0.82, roughness: 0.22 });
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.35, 0.44, 16), shellMat);
      torso.position.y = 0.52;
      torso.castShadow = true;
      facing.add(torso);
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.045, 8, 18), brass);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.74;
      facing.add(collar);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 14), shellMat);
      head.position.y = 1.02;
      head.castShadow = true;
      facing.add(head);
      const screen = new THREE.Mesh(
        new THREE.SphereGeometry(0.31, 16, 12),
        new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.12, metalness: 0.3 }),
      );
      screen.scale.set(0.95, 0.7, 0.5);
      screen.position.set(0, 1.02, 0.22);
      facing.add(screen);
      addEyes(facing, 0.37, 1.04, 0.11, 0.042, true);
      for (const side of [-1, 1]) {
        const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12), brass);
        dial.rotation.z = Math.PI / 2;
        dial.position.set(side * 0.36, 1.02, 0);
        facing.add(dial);
      }
      gearSpinner = new THREE.Group();
      gearSpinner.position.set(0, 1.4, 0);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.16, 8), brass);
      gearSpinner.add(mast);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.06), brass);
      blade.position.y = 0.09;
      gearSpinner.add(blade);
      facing.add(gearSpinner);
      headAnchor.position.set(0, 1.2, 0);
      faceAnchor.position.set(0, 1.04, 0.38);
      torsoAnchor.position.set(0, 0.6, 0);
      backAnchor.position.set(0, 0.62, -0.32);
    } else if (type === 'wisp') {
      floatMode = true;
      const wispMat = new THREE.MeshPhysicalMaterial({
        color: baseColor,
        emissive: baseColor,
        emissiveIntensity: 0.28,
        roughness: 0.18,
        clearcoat: 0.85,
        transparent: true,
        opacity: 0.82,
      });
      const pts = [
        new THREE.Vector2(0.42, 0.36),
        new THREE.Vector2(0.4, 0.66),
        new THREE.Vector2(0.36, 0.96),
        new THREE.Vector2(0.24, 1.22),
        new THREE.Vector2(0.0, 1.32),
      ];
      const shroud = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), wispMat);
      shroud.castShadow = true;
      facing.add(shroud);
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 12, 10),
        new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#e0f2fe', emissiveIntensity: 1.1, roughness: 0.2 }),
      );
      core.position.set(0, 0.72, 0);
      facing.add(core);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const tendril = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 8), wispMat);
        tendril.rotation.x = Math.PI;
        tendril.position.set(Math.cos(a) * 0.32, 0.28, Math.sin(a) * 0.32);
        facing.add(tendril);
      }
      addEyes(facing, 0.35, 0.9, 0.11, 0.056, false);
      headAnchor.position.set(0, 1.15, 0);
      faceAnchor.position.set(0, 0.9, 0.36);
      torsoAnchor.position.set(0, 0.64, 0);
      backAnchor.position.set(0, 0.66, -0.34);
    } else if (type === 'drake') {
      const scaleMat = new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.42 });
      const bellyMat = new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.68 });
      const hornMat = new THREE.MeshStandardMaterial({ color: '#f5e6c8', roughness: 0.38 });
      const wingMat = new THREE.MeshStandardMaterial({ color: darkColor, roughness: 0.48, side: THREE.DoubleSide });
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.42, 8, 16), scaleMat);
      body.position.y = 0.76;
      body.castShadow = true;
      facing.add(body);
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.27, 12, 10), bellyMat);
      belly.scale.set(0.9, 1.25, 0.42);
      belly.position.set(0, 0.66, 0.27);
      facing.add(belly);
      const snout = new THREE.Mesh(createRoundedBoxGeometry(0.3, 0.18, 0.22, 0.05), scaleMat);
      snout.position.set(0, 0.9, 0.38);
      facing.add(snout);
      hornsPivot = new THREE.Group();
      for (const side of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.24, 7), hornMat);
        horn.position.set(side * 0.18, 1.28, -0.02);
        horn.rotation.z = side * -0.32;
        horn.rotation.x = -0.22;
        hornsPivot.add(horn);
      }
      facing.add(hornsPivot);
      for (let i = 0; i < 3; i++) {
        const ridge = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.14, 5), hornMat);
        ridge.position.set(0, 0.92 - i * 0.2, -0.36);
        ridge.rotation.x = -Math.PI / 2;
        facing.add(ridge);
      }
      const makeWing = (side: number): THREE.Group => {
        const piv = new THREE.Group();
        piv.position.set(side * 0.32, 0.86, -0.22);
        const w = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.38, 3), wingMat);
        w.rotation.z = side * -Math.PI / 2;
        w.scale.set(1.2, 1, 0.22);
        w.position.set(side * 0.2, 0.05, -0.05);
        piv.add(w);
        return piv;
      };
      leftWing = makeWing(-1);
      rightWing = makeWing(1);
      facing.add(leftWing, rightWing);
      tailPivot = new THREE.Group();
      tailPivot.position.set(0, 0.42, -0.32);
      const tSeg = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.48, 8), scaleMat);
      tSeg.rotation.x = -Math.PI / 2 + 0.18;
      tSeg.position.set(0, 0.05, -0.24);
      tailPivot.add(tSeg);
      const spade = new THREE.Mesh(new THREE.OctahedronGeometry(0.095), hornMat);
      spade.scale.set(1.1, 0.35, 1.3);
      spade.position.set(0, 0.1, -0.48);
      tailPivot.add(spade);
      facing.add(tailPivot);
      addEyes(facing, 0.33, 1.01, 0.12, 0.046, false);
      headAnchor.position.set(0, 1.18, 0);
      faceAnchor.position.set(0, 1.01, 0.34);
      torsoAnchor.position.set(0, 0.62, 0);
      backAnchor.position.set(0, 0.66, -0.34);
    }
  }

  // Expressive arms & legs (identical proportions for consistent visual readability)
  const armGeo =
    type === 'gearbit'
      ? new THREE.BoxGeometry(0.16, 0.3, 0.16)
      : type === 'penguin'
        ? new THREE.BoxGeometry(0.09, 0.34, 0.22)
        : new THREE.CapsuleGeometry(0.09, 0.16, 6, 10);
  const legGeo =
    type === 'gearbit'
      ? new THREE.BoxGeometry(0.2, 0.22, 0.26)
      : type === 'penguin' || type === 'frog'
        ? new THREE.BoxGeometry(0.22, 0.12, 0.3)
        : new THREE.CapsuleGeometry(0.11, 0.1, 6, 10);

  const lArmMesh = new THREE.Mesh(armGeo, limbMat);
  lArmMesh.position.y = -0.14;
  lArmMesh.castShadow = true;
  leftArm.position.set(-0.44, 0.78, 0);
  leftArm.add(lArmMesh);

  const rArmMesh = new THREE.Mesh(armGeo, limbMat);
  rArmMesh.position.y = -0.14;
  rArmMesh.castShadow = true;
  rightArm.position.set(0.44, 0.78, 0);
  rightArm.add(rArmMesh);

  const footMat = type === 'penguin' ? new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.45 }) : limbMat;
  const lLegMesh = new THREE.Mesh(legGeo, footMat);
  lLegMesh.position.set(0, -0.12, 0.03);
  lLegMesh.castShadow = true;
  leftLeg.position.set(-0.17, 0.24, 0);
  leftLeg.add(lLegMesh);

  const rLegMesh = new THREE.Mesh(legGeo, footMat);
  rLegMesh.position.set(0, -0.12, 0.03);
  rLegMesh.castShadow = true;
  rightLeg.position.set(0.17, 0.24, 0);
  rightLeg.add(rLegMesh);

  if (floatMode) {
    leftLeg.visible = false;
    rightLeg.visible = false;
  }

  facing.add(leftArm, rightArm, leftLeg, rightLeg, headAnchor, faceAnchor, torsoAnchor, backAnchor);

  const effective = loadout ?? loadoutFromLegacyOutfit(outfitId);
  const vis = resolveVisibleCosmetics(type, effective);
  if (leafPivot) leafPivot.visible = !vis.hideSproutLeaf;
  if (antennaPivot) antennaPivot.visible = !vis.hideAntenna;
  if (hornsPivot) hornsPivot.visible = !vis.hideHorns;
  if (gearSpinner && type === 'minibot') gearSpinner.visible = !vis.hideAntenna;
  if (gearSpinner && type === 'gearbit') gearSpinner.visible = !vis.hideBackGear;

  const anchors = { headAnchor, faceAnchor, torsoAnchor, backAnchor, leftLeg, rightLeg };
  let haloPivot: THREE.Object3D | null = null;
  const attachPiece = (id: string | null, tint: string | null = null) => {
    if (!id) return;
    const h = NEW_COSMETIC_IDS.has(id)
      ? attachNewSlotCosmetic(id, tint, anchors)
      : attachOutfit(id, headAnchor, torsoAnchor, backAnchor, tint);
    if (h && !haloPivot) haloPivot = h;
  };

  if (vis.hair) {
    attachHairStyle(vis.hair, effective.hairColor, headAnchor, backAnchor);
  }
  attachPiece(vis.headwear);
  attachPiece(vis.fullOutfit);
  attachPiece(vis.top, effective.topColor);
  attachPiece(vis.bottom, effective.bottomColor);
  if (!floatMode) {
    attachPiece(vis.footwear);
  }
  attachPiece(vis.accessory);

  // Soft radial contact shadow grounded beneath actor
  const contactShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.56, 20),
    new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, opacity: 0.45, depthWrite: false }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  return {
    root,
    bodyPivot,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    headAnchor,
    faceAnchor,
    torsoAnchor,
    backAnchor,
    gearSpinner,
    leafPivot,
    haloPivot,
    tailPivot,
    leftWing,
    rightWing,
    floatMode,
    contactShadow,
    walkPhase: 0,
    squashX: 1,
    squashY: 1,
    wasGrounded: true,
    characterType: type,
    color: colorHex,
    outfitId,
    loadoutKey: serializeLoadoutKey(effective),
    dispose: () => {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
          else m.material.dispose();
        }
      });
    },
  };
}

export function animateCharacterRig(
  rig: CharacterRig,
  animState: SimPlayerState['animState'],
  emote: EmoteType | null,
  grounded: boolean,
  horizSpeed: number,
  dt: number,
  time: number,
  reducedMotion: boolean,
): void {
  const wobbleScale = reducedMotion ? 0.25 : 1;

  // Detect jump takeoff / landing for squash & stretch
  if (rig.wasGrounded && !grounded && animState === 'jump') {
    rig.squashX = 0.85;
    rig.squashY = 1.2;
  } else if (!rig.wasGrounded && grounded) {
    rig.squashX = 1.24;
    rig.squashY = 0.76;
  }
  rig.wasGrounded = grounded;

  rig.squashX = THREE.MathUtils.damp(rig.squashX, 1, 14, dt);
  rig.squashY = THREE.MathUtils.damp(rig.squashY, 1, 14, dt);

  const breathe = Math.sin(time * 3.1) * 0.025 * wobbleScale;
  rig.bodyPivot.scale.set(rig.squashX - breathe * 0.5, rig.squashY + breathe, rig.squashX - breathe * 0.5);

  if (rig.gearSpinner) {
    if (rig.characterType === 'minibot') rig.gearSpinner.rotation.y += dt * (4.2 + horizSpeed * 0.75);
    else rig.gearSpinner.rotation.z += dt * (1.8 + horizSpeed * 0.45);
  }
  if (rig.leafPivot) rig.leafPivot.rotation.z = Math.sin(time * 3.6 + rig.walkPhase) * 0.14 * wobbleScale;
  if (rig.haloPivot) rig.haloPivot.rotation.y += dt * 1.4;
  if (rig.tailPivot) rig.tailPivot.rotation.y = Math.sin(time * (4.5 + horizSpeed * 0.9)) * 0.36 * wobbleScale;
  if (rig.leftWing && rig.rightWing) {
    const flap = Math.sin(time * (grounded ? 4.2 : 14.5)) * (grounded ? 0.16 : 0.48) * wobbleScale;
    rig.leftWing.rotation.y = -0.25 + flap;
    rig.rightWing.rotation.y = 0.25 - flap;
  }

  // Advance gait strictly by traveled speed so feet never skate
  rig.walkPhase += horizSpeed * dt * 2.15;

  let targetBodyY = rig.floatMode ? 0.1 + Math.sin(time * 3.2) * 0.08 * wobbleScale : 0;
  let targetLeanX = 0;
  let targetRollZ = 0;
  let lArmX = 0;
  let rArmX = 0;
  let lArmZ = 0.16;
  let rArmZ = -0.16;
  let lLegX = 0;
  let rLegX = 0;

  if (emote === 'wave') {
    rArmX = -2.4;
    rArmZ = -0.45 + Math.sin(time * 12) * 0.45 * wobbleScale;
  } else if (emote === 'cheer' || animState === 'celebrate') {
    lArmX = -2.5;
    rArmX = -2.5;
    lArmZ = 0.35;
    rArmZ = -0.35;
    targetBodyY = Math.abs(Math.sin(time * 7.5)) * 0.24 * wobbleScale;
  } else if (emote === 'spin') {
    rig.bodyPivot.rotation.y += dt * 9 * wobbleScale;
    lArmZ = 1.2;
    rArmZ = -1.2;
  } else if (emote === 'sit') {
    targetBodyY = -0.18;
    lLegX = -1.1;
    rLegX = -1.1;
  } else {
    rig.bodyPivot.rotation.y = THREE.MathUtils.damp(rig.bodyPivot.rotation.y, 0, 12, dt);
    if (animState === 'walk' || animState === 'run') {
      const amp = animState === 'run' ? 0.9 : 0.58;
      const swing = Math.sin(rig.walkPhase) * amp;
      lLegX = swing;
      rLegX = -swing;
      lArmX = -swing * 0.85;
      rArmX = swing * 0.85;
      targetBodyY = Math.abs(Math.cos(rig.walkPhase)) * (animState === 'run' ? 0.11 : 0.06) * wobbleScale;
      targetLeanX = (animState === 'run' ? -0.16 : -0.07) * wobbleScale;
      targetRollZ = Math.sin(rig.walkPhase) * (animState === 'run' ? 0.12 : 0.06) * wobbleScale;
    } else if (animState === 'carry') {
      const swing = Math.sin(rig.walkPhase) * Math.min(0.6, horizSpeed * 0.1);
      lLegX = swing;
      rLegX = -swing;
      lArmX = -2.1;
      rArmX = -2.1;
      lArmZ = -0.25;
      rArmZ = 0.25;
      targetLeanX = -0.06 * wobbleScale;
    } else if (animState === 'jump') {
      lArmX = -1.2;
      rArmX = -1.2;
      lLegX = -0.35;
      rLegX = 0.35;
    } else if (animState === 'fall') {
      lArmX = -2.2 + Math.sin(time * 16) * 0.3 * wobbleScale;
      rArmX = -2.2 - Math.sin(time * 16) * 0.3 * wobbleScale;
      lArmZ = 0.5;
      rArmZ = -0.5;
    } else if (animState === 'slip') {
      lArmZ = 1.1 + Math.sin(time * 18) * 0.3;
      rArmZ = -1.1 - Math.sin(time * 18) * 0.3;
      targetLeanX = 0.22;
    } else {
      // Idle gentle wobble
      lArmZ = 0.16 + Math.sin(time * 2.4) * 0.04 * wobbleScale;
      rArmZ = -0.16 - Math.sin(time * 2.4) * 0.04 * wobbleScale;
    }
  }

  const k = 16;
  rig.bodyPivot.position.y = THREE.MathUtils.damp(rig.bodyPivot.position.y, targetBodyY, k, dt);
  rig.bodyPivot.rotation.x = THREE.MathUtils.damp(rig.bodyPivot.rotation.x, targetLeanX, k, dt);
  rig.bodyPivot.rotation.z = THREE.MathUtils.damp(rig.bodyPivot.rotation.z, targetRollZ, k, dt);
  rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, lArmX, k, dt);
  rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, rArmX, k, dt);
  rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, lArmZ, k, dt);
  rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, rArmZ, k, dt);
  rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, lLegX, k, dt);
  rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, rLegX, k, dt);
}
