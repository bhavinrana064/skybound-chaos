import * as THREE from 'three';

export interface CosmeticAnchors {
  headAnchor: THREE.Group;
  faceAnchor: THREE.Group;
  torsoAnchor: THREE.Group;
  backAnchor: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
}

export const NEW_COSMETIC_IDS = new Set<string>([
  'winter_beanie',
  'explorer_pith_hat',
  'cosmic_helm_crown',
  'top_workshop_tee',
  'top_explorer_vest',
  'top_winter_sweater',
  'top_clockwork_cuirass',
  'top_cosmic_tunic',
  'bot_canvas_shorts',
  'bot_cargo_pants',
  'bot_denim_work_pants',
  'bot_insulated_trousers',
  'bot_neon_joggers',
  'bot_bronze_greaves',
  'bot_starlight_leggings',
  'foot_workshop_boots',
  'foot_trail_boots',
  'foot_snow_boots',
  'foot_neon_sneakers',
  'foot_clockwork_sabatons',
  'foot_mag_boots',
  'acc_brass_goggles',
  'acc_round_glasses',
  'acc_winter_scarf',
  'acc_cosmic_jetpack',
]);

function makeHairMat(colorHex: string): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.62,
    metalness: 0.05,
  });
}

function makeHairShadeMat(colorHex: string, factor: number): THREE.MeshStandardMaterial {
  const c = new THREE.Color(colorHex).multiplyScalar(factor);
  return new THREE.MeshStandardMaterial({
    color: c,
    roughness: 0.7,
    metalness: 0.04,
  });
}

/**
 * Attaches one of the 7 sculpted hairstyles above the crown so face/eyes stay
 * completely unobstructed across all 10 character silhouettes.
 */
export function attachHairStyle(
  hairId: string,
  hairColor: string,
  headAnchor: THREE.Group,
  _backAnchor: THREE.Group,
): void {
  const main = makeHairMat(hairColor);
  const deep = makeHairShadeMat(hairColor, 0.78);
  const tieMat = new THREE.MeshStandardMaterial({ color: '#f0ab3c', roughness: 0.35, metalness: 0.55 });

  switch (hairId) {
    case 'hair_short_curls': {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.39, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.49),
        deep,
      );
      cap.position.y = 0.03;
      headAnchor.add(cap);
      const puffGeo = new THREE.SphereGeometry(0.118, 10, 8);
      const ringCount = 9;
      for (let i = 0; i < ringCount; i++) {
        const a = (i / ringCount) * Math.PI * 2;
        const puff = new THREE.Mesh(puffGeo, main);
        puff.position.set(Math.cos(a) * 0.3, 0.17 + (i % 2) * 0.035, Math.sin(a) * 0.28 - 0.02);
        headAnchor.add(puff);
      }
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        const topPuff = new THREE.Mesh(puffGeo, main);
        topPuff.scale.setScalar(1.08);
        topPuff.position.set(Math.cos(a) * 0.14, 0.31, Math.sin(a) * 0.13 - 0.02);
        headAnchor.add(topPuff);
      }
      break;
    }
    case 'hair_bob': {
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.405, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.5),
        main,
      );
      dome.position.set(0, 0.04, -0.01);
      headAnchor.add(dome);
      // Curved side & back bob curtain leaving the front face cleanly open
      const curtain = new THREE.Mesh(
        new THREE.CylinderGeometry(0.41, 0.445, 0.34, 22, 1, false, Math.PI * 0.34, Math.PI * 1.32),
        deep,
      );
      curtain.position.set(0, -0.1, -0.02);
      headAnchor.add(curtain);
      // Soft side-swept fringe staying high on the forehead
      const bangs = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.095, 0.16), main);
      bangs.position.set(0.02, 0.1, 0.31);
      bangs.rotation.set(0.28, 0, -0.08);
      headAnchor.add(bangs);
      break;
    }
    case 'hair_swept': {
      const base = new THREE.Mesh(
        new THREE.SphereGeometry(0.392, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.49),
        deep,
      );
      base.position.set(0, 0.035, -0.01);
      headAnchor.add(base);
      const crest = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.38, 6, 12), main);
      crest.rotation.set(Math.PI * 0.42, 0.18, -0.32);
      crest.scale.set(1.25, 1.0, 0.78);
      crest.position.set(0.06, 0.31, 0.02);
      headAnchor.add(crest);
      const sweep = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.4, 8), main);
      sweep.rotation.set(-Math.PI * 0.34, 0.22, -0.45);
      sweep.position.set(0.14, 0.32, -0.22);
      headAnchor.add(sweep);
      const sideLock = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.24, 5, 10), main);
      sideLock.rotation.set(Math.PI * 0.4, -0.15, 0.42);
      sideLock.position.set(-0.2, 0.24, -0.06);
      headAnchor.add(sideLock);
      break;
    }
    case 'hair_ponytail': {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.395, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.49),
        main,
      );
      cap.position.y = 0.035;
      headAnchor.add(cap);
      const scrunchy = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.034, 8, 14), tieMat);
      scrunchy.position.set(0, 0.18, -0.37);
      scrunchy.rotation.x = 0.38;
      headAnchor.add(scrunchy);
      const tailUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.26, 6, 10), main);
      tailUpper.position.set(0, 0.09, -0.52);
      tailUpper.rotation.x = 0.72;
      headAnchor.add(tailUpper);
      const tailTip = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.26, 8), deep);
      tailTip.position.set(0, -0.1, -0.63);
      tailTip.rotation.x = Math.PI - 0.28;
      headAnchor.add(tailTip);
      break;
    }
    case 'hair_spiky': {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.39, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.48),
        deep,
      );
      cap.scale.set(1, 0.88, 1);
      cap.position.y = 0.035;
      headAnchor.add(cap);
      const spikes: Array<[number, number, number, number, number, number, number]> = [
        [0, 0.45, 0.08, 0.145, 0.42, 0.2, 0],
        [-0.2, 0.39, 0.05, 0.125, 0.38, 0.16, 0.5],
        [0.2, 0.39, 0.05, 0.125, 0.38, 0.16, -0.5],
        [0, 0.44, -0.14, 0.14, 0.42, -0.38, 0],
        [-0.26, 0.31, -0.12, 0.115, 0.34, -0.28, 0.76],
        [0.26, 0.31, -0.12, 0.115, 0.34, -0.28, -0.76],
        [-0.13, 0.34, 0.22, 0.105, 0.3, 0.52, 0.26],
        [0.13, 0.34, 0.22, 0.105, 0.3, 0.52, -0.26],
      ];
      for (const [x, y, z, r, h, rx, rz] of spikes) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), main);
        cone.position.set(x, y, z);
        cone.rotation.set(rx, 0, rz);
        headAnchor.add(cone);
      }
      break;
    }
    case 'hair_braids': {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.398, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.49),
        main,
      );
      cap.position.y = 0.035;
      headAnchor.add(cap);
      const beadGeo = new THREE.SphereGeometry(0.088, 9, 8);
      for (const side of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          const bead = new THREE.Mesh(beadGeo, i % 2 === 0 ? main : deep);
          bead.scale.set(0.95, 1.12, 0.92);
          bead.position.set(side * (0.42 + i * 0.018), 0.02 - i * 0.11, -0.06 - i * 0.02);
          headAnchor.add(bead);
        }
        const tie = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.024, 7, 12), tieMat);
        tie.rotation.x = Math.PI / 2;
        tie.position.set(side * 0.47, -0.37, -0.12);
        headAnchor.add(tie);
        const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.12, 7), main);
        tuft.rotation.x = Math.PI;
        tuft.position.set(side * 0.475, -0.44, -0.12);
        headAnchor.add(tuft);
      }
      break;
    }
    case 'hair_mohawk': {
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.58), deep);
      ridge.position.set(0, 0.22, -0.04);
      headAnchor.add(ridge);
      for (let i = 0; i < 5; i++) {
        const t = i / 4; // 0 front -> 1 back
        const fin = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.34 - Math.abs(t - 0.35) * 0.12, 6), main);
        fin.scale.set(0.68, 1, 1.3);
        fin.position.set(0, 0.35 - Math.abs(t - 0.35) * 0.08, 0.2 - t * 0.48);
        fin.rotation.x = 0.28 - t * 0.9;
        headAnchor.add(fin);
      }
      break;
    }
  }
}

function addBottomShell(
  torsoAnchor: THREE.Group,
  leftLeg: THREE.Group,
  rightLeg: THREE.Group,
  fabric: THREE.Material,
  trim: THREE.Material | null,
  cuffLength: number,
  beltMat: THREE.Material | null = null,
): void {
  // Hip band tucked slightly beneath top hem (r>=0.46) to avoid z-fighting while clearing base torso (r=0.42)
  const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.438, 0.408, 0.19, 24), fabric);
  hips.position.y = -0.25;
  torsoAnchor.add(hips);
  if (beltMat) {
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.028, 8, 24), beltMat);
    belt.rotation.x = Math.PI / 2;
    belt.position.y = -0.165;
    torsoAnchor.add(belt);
  }
  const cuffGeo = new THREE.CylinderGeometry(0.132, 0.126, cuffLength, 12);
  for (const leg of [leftLeg, rightLeg]) {
    const cuff = new THREE.Mesh(cuffGeo, fabric);
    cuff.position.set(0, -0.02 - cuffLength * 0.35, 0.02);
    leg.add(cuff);
    if (trim) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.129, 0.018, 6, 12), trim);
      band.rotation.x = Math.PI / 2;
      band.position.set(0, -0.02 - cuffLength * 0.82, 0.02);
      leg.add(band);
    }
  }
}

function addBootPair(
  leftLeg: THREE.Group,
  rightLeg: THREE.Group,
  upperMat: THREE.Material,
  soleMat: THREE.Material,
  accentMat?: THREE.Material,
  tall = false,
): void {
  const h = tall ? 0.17 : 0.13;
  const upperGeo = new THREE.BoxGeometry(0.245, h, 0.33);
  const soleGeo = new THREE.BoxGeometry(0.26, 0.042, 0.35);
  const toeGeo = new THREE.SphereGeometry(0.118, 10, 8);
  for (const leg of [leftLeg, rightLeg]) {
    const upper = new THREE.Mesh(upperGeo, upperMat);
    upper.position.set(0, -0.145 + (tall ? 0.02 : 0), 0.045);
    leg.add(upper);
    const toe = new THREE.Mesh(toeGeo, upperMat);
    toe.scale.set(1.0, 0.56, 0.72);
    toe.position.set(0, -0.15, 0.185);
    leg.add(toe);
    const sole = new THREE.Mesh(soleGeo, soleMat);
    sole.position.set(0, -0.215, 0.055);
    leg.add(sole);
    if (accentMat) {
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.022, 7, 14), accentMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(0, -0.08 + (tall ? 0.04 : 0), 0.03);
      leg.add(cuff);
    }
  }
}

/**
 * Attaches any newly added mix-and-match cosmetic item (headwear, top, bottom,
 * footwear, accessory). Returns a rotating haloPivot when applicable.
 */
export function attachNewSlotCosmetic(
  itemId: string,
  tintColor: string | null,
  anchors: CosmeticAnchors,
): THREE.Object3D | null {
  const { headAnchor, faceAnchor, torsoAnchor, backAnchor, leftLeg, rightLeg } = anchors;
  const brass = new THREE.MeshStandardMaterial({ color: '#e0b15a', metalness: 0.82, roughness: 0.22 });
  const leather = new THREE.MeshStandardMaterial({ color: '#4c3524', roughness: 0.82 });

  switch (itemId) {
    // ── Headwear ─────────────────────────────────────────────────────────────
    case 'winter_beanie': {
      const knit = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.9 });
      const rib = new THREE.MeshStandardMaterial({ color: '#e0f2fe', roughness: 0.92 });
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.395, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.5),
        knit,
      );
      dome.position.y = 0.05;
      headAnchor.add(dome);
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.392, 0.064, 10, 24), rib);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = 0.065;
      headAnchor.add(cuff);
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), rib);
      pom.position.y = 0.48;
      headAnchor.add(pom);
      return null;
    }
    case 'explorer_pith_hat': {
      const khaki = new THREE.MeshStandardMaterial({ color: '#d4b483', roughness: 0.82 });
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.365, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.5),
        khaki,
      );
      dome.position.y = 0.085;
      headAnchor.add(dome);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.54, 0.06, 24), khaki);
      brim.position.y = 0.095;
      headAnchor.add(brim);
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.368, 0.028, 7, 22), leather);
      strap.rotation.x = Math.PI / 2;
      strap.position.y = 0.145;
      headAnchor.add(strap);
      const button = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.04, 10), khaki);
      button.position.y = 0.455;
      headAnchor.add(button);
      return null;
    }
    case 'cosmic_helm_crown': {
      const indigo = new THREE.MeshStandardMaterial({ color: '#3730a3', metalness: 0.65, roughness: 0.24 });
      const starMat = new THREE.MeshStandardMaterial({
        color: '#fde68a',
        emissive: '#fbbf24',
        emissiveIntensity: 1.25,
        roughness: 0.15,
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.036, 8, 22), indigo);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.2;
      headAnchor.add(ring);
      const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.095), starMat);
      crest.position.set(0, 0.28, 0.34);
      headAnchor.add(crest);
      const haloPivot = new THREE.Group();
      haloPivot.position.y = 0.4;
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.06), starMat);
        s.position.set(Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34);
        haloPivot.add(s);
      }
      headAnchor.add(haloPivot);
      return haloPivot;
    }

    // ── Tops ─────────────────────────────────────────────────────────────────
    case 'top_workshop_tee': {
      const cotton = new THREE.MeshStandardMaterial({
        color: tintColor ?? '#3b82f6',
        roughness: 0.86,
        side: THREE.DoubleSide,
      });
      const collarMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.85 });
      const shirt = new THREE.Mesh(new THREE.CylinderGeometry(0.448, 0.468, 0.34, 24, 1, true), cotton);
      shirt.position.y = -0.05;
      torsoAnchor.add(shirt);
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.445, 0.03, 8, 24), collarMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.11;
      torsoAnchor.add(collar);
      return null;
    }
    case 'top_explorer_vest': {
      const canvas = new THREE.MeshStandardMaterial({
        color: tintColor ?? '#b48a54',
        roughness: 0.85,
        side: THREE.DoubleSide,
      });
      const vest = new THREE.Mesh(
        new THREE.CylinderGeometry(0.452, 0.472, 0.35, 24, 1, true, Math.PI * 0.14, Math.PI * 1.72),
        canvas,
      );
      vest.position.y = -0.05;
      torsoAnchor.add(vest);
      for (const sx of [-0.19, 0.19]) {
        const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.06), leather);
        pocket.position.set(sx, -0.09, 0.44);
        pocket.rotation.y = sx * 1.1;
        torsoAnchor.add(pocket);
        const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.13, 0.05), canvas);
        lapel.position.set(sx * 0.92, 0.06, 0.43);
        torsoAnchor.add(lapel);
      }
      return null;
    }
    case 'top_winter_sweater': {
      const wool = new THREE.MeshStandardMaterial({
        color: tintColor ?? '#b91c1c',
        roughness: 0.92,
        side: THREE.DoubleSide,
      });
      const stripe = new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.9 });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.452, 0.476, 0.36, 24, 1, true), wool);
      body.position.y = -0.05;
      torsoAnchor.add(body);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.462, 0.472, 0.095, 24, 1, true), stripe);
      band.position.y = -0.01;
      torsoAnchor.add(band);
      const turtle = new THREE.Mesh(new THREE.TorusGeometry(0.445, 0.052, 9, 24), stripe);
      turtle.rotation.x = Math.PI / 2;
      turtle.position.y = 0.115;
      torsoAnchor.add(turtle);
      return null;
    }
    case 'top_clockwork_cuirass': {
      const bronze = new THREE.MeshStandardMaterial({ color: '#b56e35', metalness: 0.78, roughness: 0.25 });
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.462, 0.448, 0.35, 16), bronze);
      plate.position.y = -0.05;
      torsoAnchor.add(plate);
      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.026, 8, 20), brass);
      trim.rotation.x = Math.PI / 2;
      trim.position.y = 0.115;
      torsoAnchor.add(trim);
      const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 12), brass);
      dial.rotation.x = Math.PI / 2;
      dial.position.set(0, -0.01, 0.458);
      torsoAnchor.add(dial);
      return null;
    }
    case 'top_cosmic_tunic': {
      const silk = new THREE.MeshStandardMaterial({
        color: tintColor ?? '#4338ca',
        metalness: 0.38,
        roughness: 0.32,
        side: THREE.DoubleSide,
      });
      const starTrim = new THREE.MeshStandardMaterial({
        color: '#fde68a',
        emissive: '#f59e0b',
        emissiveIntensity: 0.55,
        roughness: 0.22,
      });
      const tunic = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.485, 0.36, 24, 1, true), silk);
      tunic.position.y = -0.055;
      torsoAnchor.add(tunic);
      const hem = new THREE.Mesh(new THREE.TorusGeometry(0.482, 0.024, 8, 24), starTrim);
      hem.rotation.x = Math.PI / 2;
      hem.position.y = -0.23;
      torsoAnchor.add(hem);
      const sash = new THREE.Mesh(new THREE.TorusGeometry(0.465, 0.03, 7, 24), starTrim);
      sash.position.y = -0.05;
      sash.rotation.set(Math.PI * 0.36, 0, Math.PI * 0.2);
      torsoAnchor.add(sash);
      return null;
    }

    // ── Bottoms ──────────────────────────────────────────────────────────────
    case 'bot_canvas_shorts': {
      const khaki = new THREE.MeshStandardMaterial({ color: tintColor ?? '#9a8468', roughness: 0.88 });
      addBottomShell(torsoAnchor, leftLeg, rightLeg, khaki, null, 0.11, leather);
      return null;
    }
    case 'bot_cargo_pants': {
      const olive = new THREE.MeshStandardMaterial({ color: tintColor ?? '#5f6f52', roughness: 0.86 });
      addBottomShell(torsoAnchor, leftLeg, rightLeg, olive, leather, 0.17, leather);
      for (const side of [-1, 1]) {
        const leg = side < 0 ? leftLeg : rightLeg;
        const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.1), leather);
        pocket.position.set(side * 0.13, -0.08, 0.02);
        leg.add(pocket);
      }
      return null;
    }
    case 'bot_denim_work_pants': {
      const denim = new THREE.MeshStandardMaterial({ color: tintColor ?? '#2f527a', roughness: 0.84 });
      const stitch = new THREE.MeshStandardMaterial({ color: '#d8a44e', roughness: 0.65 });
      addBottomShell(torsoAnchor, leftLeg, rightLeg, denim, stitch, 0.18, leather);
      return null;
    }
    case 'bot_insulated_trousers': {
      const slate = new THREE.MeshStandardMaterial({ color: tintColor ?? '#334155', roughness: 0.78 });
      const fleece = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.94 });
      addBottomShell(torsoAnchor, leftLeg, rightLeg, slate, fleece, 0.18, fleece);
      return null;
    }
    case 'bot_neon_joggers': {
      const dark = new THREE.MeshStandardMaterial({ color: tintColor ?? '#111827', roughness: 0.48 });
      const glow = new THREE.MeshStandardMaterial({
        color: '#22d3ee',
        emissive: '#06b6d4',
        emissiveIntensity: 1.35,
        roughness: 0.15,
      });
      addBottomShell(torsoAnchor, leftLeg, rightLeg, dark, glow, 0.17, glow);
      return null;
    }
    case 'bot_bronze_greaves': {
      const bronze = new THREE.MeshStandardMaterial({ color: '#9c5a2b', metalness: 0.76, roughness: 0.28 });
      addBottomShell(torsoAnchor, leftLeg, rightLeg, bronze, brass, 0.18, brass);
      return null;
    }
    case 'bot_starlight_leggings': {
      const indigo = new THREE.MeshStandardMaterial({
        color: tintColor ?? '#312e81',
        metalness: 0.42,
        roughness: 0.3,
      });
      const gold = new THREE.MeshStandardMaterial({
        color: '#fde68a',
        emissive: '#fbbf24',
        emissiveIntensity: 0.65,
      });
      addBottomShell(torsoAnchor, leftLeg, rightLeg, indigo, gold, 0.18, gold);
      return null;
    }

    // ── Footwear ─────────────────────────────────────────────────────────────
    case 'foot_workshop_boots': {
      const boot = new THREE.MeshStandardMaterial({ color: '#5c3d28', roughness: 0.82 });
      const sole = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.9 });
      addBootPair(leftLeg, rightLeg, boot, sole);
      return null;
    }
    case 'foot_trail_boots': {
      const tan = new THREE.MeshStandardMaterial({ color: '#8b5e34', roughness: 0.82 });
      const sole = new THREE.MeshStandardMaterial({ color: '#292524', roughness: 0.92 });
      addBootPair(leftLeg, rightLeg, tan, sole, brass, true);
      return null;
    }
    case 'foot_snow_boots': {
      const navy = new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.78 });
      const sole = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.85 });
      const fur = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.96 });
      addBootPair(leftLeg, rightLeg, navy, sole, fur, true);
      return null;
    }
    case 'foot_neon_sneakers': {
      const upper = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.42 });
      const sole = new THREE.MeshStandardMaterial({
        color: '#22d3ee',
        emissive: '#06b6d4',
        emissiveIntensity: 1.25,
        roughness: 0.18,
      });
      const pink = new THREE.MeshStandardMaterial({
        color: '#f472b6',
        emissive: '#ec4899',
        emissiveIntensity: 0.75,
      });
      addBootPair(leftLeg, rightLeg, upper, sole, pink, false);
      return null;
    }
    case 'foot_clockwork_sabatons': {
      const bronze = new THREE.MeshStandardMaterial({ color: '#b56e35', metalness: 0.8, roughness: 0.24 });
      addBootPair(leftLeg, rightLeg, bronze, brass, brass, true);
      return null;
    }
    case 'foot_mag_boots': {
      const alloy = new THREE.MeshStandardMaterial({ color: '#312e81', metalness: 0.65, roughness: 0.24 });
      const thruster = new THREE.MeshStandardMaterial({
        color: '#a78bfa',
        emissive: '#7c3aed',
        emissiveIntensity: 1.3,
        roughness: 0.15,
      });
      addBootPair(leftLeg, rightLeg, alloy, thruster, brass, true);
      return null;
    }

    // ── Accessories ──────────────────────────────────────────────────────────
    case 'acc_brass_goggles': {
      const amber = new THREE.MeshStandardMaterial({
        color: '#fbbf24',
        metalness: 0.25,
        roughness: 0.12,
        transparent: true,
        opacity: 0.78,
      });
      for (const sx of [-0.12, 0.12]) {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.022, 8, 16), brass);
        rim.position.set(sx, 0, 0.055);
        faceAnchor.add(rim);
        const glass = new THREE.Mesh(new THREE.CircleGeometry(0.072, 14), amber);
        glass.position.set(sx, 0, 0.062);
        faceAnchor.add(glass);
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.028, 0.03), leather);
      bridge.position.set(0, 0.01, 0.058);
      faceAnchor.add(bridge);
      return null;
    }
    case 'acc_round_glasses': {
      const wire = new THREE.MeshStandardMaterial({ color: '#1f2937', metalness: 0.7, roughness: 0.25 });
      const glassMat = new THREE.MeshStandardMaterial({
        color: '#bae6fd',
        roughness: 0.08,
        metalness: 0.15,
        transparent: true,
        opacity: 0.42,
      });
      for (const sx of [-0.115, 0.115]) {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.013, 7, 16), wire);
        rim.position.set(sx, 0, 0.052);
        faceAnchor.add(rim);
        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.068, 14), glassMat);
        lens.position.set(sx, 0, 0.056);
        faceAnchor.add(lens);
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.014, 0.016), wire);
      bridge.position.set(0, 0.015, 0.052);
      faceAnchor.add(bridge);
      return null;
    }
    case 'acc_winter_scarf': {
      const knit = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.92 });
      const cream = new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.92 });
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.435, 0.072, 10, 24), knit);
      wrap.rotation.x = Math.PI / 2;
      wrap.position.y = 0.115;
      torsoAnchor.add(wrap);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.3, 0.06), knit);
      tail.position.set(0.14, -0.06, 0.46);
      tail.rotation.set(-0.22, 0.18, -0.1);
      torsoAnchor.add(tail);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.07, 0.065), cream);
      stripe.position.set(0.145, -0.14, 0.485);
      stripe.rotation.set(-0.22, 0.18, -0.1);
      torsoAnchor.add(stripe);
      return null;
    }
    case 'acc_cosmic_jetpack': {
      const hull = new THREE.MeshStandardMaterial({ color: '#312e81', metalness: 0.62, roughness: 0.24 });
      const glow = new THREE.MeshStandardMaterial({
        color: '#c084fc',
        emissive: '#9333ea',
        emissiveIntensity: 1.45,
        roughness: 0.15,
      });
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.14), brass);
      frame.position.set(0, 0.06, -0.12);
      backAnchor.add(frame);
      for (const sx of [-0.14, 0.14]) {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.44, 12), hull);
        tank.position.set(sx, 0.06, -0.2);
        backAnchor.add(tank);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), brass);
        cap.position.set(sx, 0.28, -0.2);
        backAnchor.add(cap);
        const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.092, 0.16, 10), glow);
        nozzle.position.set(sx, -0.2, -0.2);
        backAnchor.add(nozzle);
      }
      return null;
    }
    default:
      return null;
  }
}
