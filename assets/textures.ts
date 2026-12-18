import * as THREE from 'three';
import { PUZZLE_SYMBOL_META, type GateLockCondition, type PuzzleSymbol } from '../shared/types.ts';

export interface ProceduralTextureSet {
  deckColor: THREE.CanvasTexture;
  deckBump: THREE.CanvasTexture;
  deckNormal: THREE.CanvasTexture;
  deckRoughness: THREE.CanvasTexture;
  stoneColor: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  stoneNormal: THREE.CanvasTexture;
  stoneRoughness: THREE.CanvasTexture;
  concreteColor: THREE.CanvasTexture;
  concreteNormal: THREE.CanvasTexture;
  steelColor: THREE.CanvasTexture;
  steelNormal: THREE.CanvasTexture;
  steelRoughness: THREE.CanvasTexture;
  corrugatedColor: THREE.CanvasTexture;
  corrugatedNormal: THREE.CanvasTexture;
  sandstoneColor: THREE.CanvasTexture;
  sandstoneNormal: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;
  crateWoodColor: THREE.CanvasTexture;
  crateHeavyColor: THREE.CanvasTexture;
  crateBump: THREE.CanvasTexture;
  crateNormal: THREE.CanvasTexture;
  hazardColor: THREE.CanvasTexture;
  conveyorColor: THREE.CanvasTexture;
  iceColor: THREE.CanvasTexture;
  barkColor: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  symbolActive: Record<PuzzleSymbol, THREE.CanvasTexture>;
  symbolIdle: Record<PuzzleSymbol, THREE.CanvasTexture>;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finishTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeat = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.max(1, anisotropy);
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Converts a grayscale height canvas into a tileable tangent-space normal map (NoColorSpace).
 * Uses a 3x3 Sobel kernel at up to 256px for crisp relief with tiny startup cost.
 */
function heightCanvasToNormalTexture(
  src: HTMLCanvasElement,
  strength: number,
  aniso: number,
  repeat = true,
): THREE.CanvasTexture {
  const size = Math.min(256, src.width);
  const [tmp, tctx] = makeCanvas(size, size);
  tctx.drawImage(src, 0, 0, size, size);
  const img = tctx.getImageData(0, 0, size, size).data;
  const out = tctx.createImageData(size, size);
  const dst = out.data;
  const mask = size - 1;
  const isPow2 = (size & mask) === 0;
  const sample = (x: number, y: number): number => {
    const wx = isPow2 ? x & mask : ((x % size) + size) % size;
    const wy = isPow2 ? y & mask : ((y % size) + size) % size;
    return img[(wy * size + wx) * 4] / 255;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);
      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);
      const idx = (y * size + x) * 4;
      dst[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  tctx.putImageData(out, 0, 0);
  return finishTexture(tmp, false, aniso, repeat);
}

/**
 * Derives a PBR roughness map where darker crevices in the height canvas stay rougher.
 */
function heightCanvasToRoughnessTexture(
  src: HTMLCanvasElement,
  minRough: number,
  maxRough: number,
  aniso: number,
  repeat = true,
): THREE.CanvasTexture {
  const size = Math.min(256, src.width);
  const [tmp, tctx] = makeCanvas(size, size);
  tctx.drawImage(src, 0, 0, size, size);
  const data = tctx.getImageData(0, 0, size, size);
  const px = data.data;
  for (let i = 0; i < px.length; i += 4) {
    const h = px[i] / 255;
    const r = Math.round((maxRough - h * (maxRough - minRough)) * 255);
    px[i] = r;
    px[i + 1] = r;
    px[i + 2] = r;
    px[i + 3] = 255;
  }
  tctx.putImageData(data, 0, 0);
  return finishTexture(tmp, false, aniso, repeat);
}

function buildConcreteTextures(aniso: number): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const [cc, ctx] = makeCanvas(256, 256);
  const [bc, bctx] = makeCanvas(256, 256);
  const rand = seededRand(404);
  ctx.fillStyle = '#bcb5a8';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#c0c0c0';
  bctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const sz = 2 + rand() * 6;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(82,76,68,0.12)' : 'rgba(242,237,228,0.08)';
    ctx.fillRect(x, y, sz, sz);
    bctx.fillStyle = rand() > 0.5 ? '#a8a8a8' : '#d4d4d4';
    bctx.fillRect(x, y, sz * 0.7, sz * 0.7);
  }
  // Crisp quay expansion joints
  ctx.strokeStyle = 'rgba(62,56,48,0.58)';
  ctx.lineWidth = 3;
  bctx.strokeStyle = '#383838';
  bctx.lineWidth = 3;
  for (const p of [0, 128]) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 256);
    ctx.moveTo(0, p);
    ctx.lineTo(256, p);
    ctx.stroke();
    bctx.beginPath();
    bctx.moveTo(p, 0);
    bctx.lineTo(p, 256);
    bctx.moveTo(0, p);
    bctx.lineTo(256, p);
    bctx.stroke();
  }
  return [finishTexture(cc, true, aniso), heightCanvasToNormalTexture(bc, 2.2, aniso)];
}

function buildSteelTextures(aniso: number): [THREE.CanvasTexture, THREE.CanvasTexture, THREE.CanvasTexture] {
  const [cc, ctx] = makeCanvas(256, 256);
  const [bc, bctx] = makeCanvas(256, 256);
  const rand = seededRand(505);
  ctx.fillStyle = '#556270';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#b8b8b8';
  bctx.fillRect(0, 0, 256, 256);
  // Subtle brushed horizontal streaks
  for (let i = 0; i < 180; i++) {
    const y = rand() * 256;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)';
    ctx.fillRect(0, y, 256, 1 + rand() * 1.5);
  }
  // Panel seam + corner rivets
  ctx.strokeStyle = '#2d3748';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 252, 252);
  ctx.strokeRect(128, 2, 126, 126);
  bctx.strokeStyle = '#303030';
  bctx.lineWidth = 4;
  bctx.strokeRect(2, 2, 252, 252);
  for (const x of [14, 114, 142, 242]) {
    for (const y of [14, 114, 142, 242]) {
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.arc(x, y, 3.2, 0, Math.PI * 2);
      ctx.fill();
      bctx.fillStyle = '#ffffff';
      bctx.beginPath();
      bctx.arc(x, y, 3.4, 0, Math.PI * 2);
      bctx.fill();
    }
  }
  return [
    finishTexture(cc, true, aniso),
    heightCanvasToNormalTexture(bc, 2.0, aniso),
    heightCanvasToRoughnessTexture(bc, 0.28, 0.62, aniso),
  ];
}

function buildCorrugatedTextures(aniso: number): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const [cc, ctx] = makeCanvas(256, 256);
  const [bc, bctx] = makeCanvas(256, 256);
  const rand = seededRand(606);
  const ribs = 16;
  const ribW = 256 / ribs;
  for (let i = 0; i < ribs; i++) {
    const x = i * ribW;
    ctx.fillStyle = '#f2f2f2';
    ctx.fillRect(x, 0, ribW * 0.56, 256);
    ctx.fillStyle = '#b9c0c8';
    ctx.fillRect(x + ribW * 0.56, 0, ribW * 0.44, 256);
    bctx.fillStyle = '#ececec';
    bctx.fillRect(x, 0, ribW * 0.52, 256);
    bctx.fillStyle = '#3c3c3c';
    bctx.fillRect(x + ribW * 0.52, 0, ribW * 0.48, 256);
  }
  // Light weathered paint specks & subtle bottom salt/rust wear
  const grad = ctx.createLinearGradient(0, 195, 0, 256);
  grad.addColorStop(0, 'rgba(92,52,32,0)');
  grad.addColorStop(1, 'rgba(92,52,32,0.28)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 195, 256, 61);
  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(rand() * 256, rand() * 256, 4 + rand() * 8, 1.5);
  }
  return [finishTexture(cc, true, aniso), heightCanvasToNormalTexture(bc, 2.8, aniso)];
}

function buildSandstoneTextures(aniso: number): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const [cc, ctx] = makeCanvas(256, 256);
  const [bc, bctx] = makeCanvas(256, 256);
  const rand = seededRand(707);
  ctx.fillStyle = '#d9a870';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#c4c4c4';
  bctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 6) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(154,88,42,0.12)' : 'rgba(255,232,196,0.12)';
    ctx.fillRect(0, y, 256, 3 + rand() * 3);
  }
  ctx.strokeStyle = 'rgba(116,66,32,0.5)';
  ctx.lineWidth = 3;
  bctx.strokeStyle = '#383838';
  bctx.lineWidth = 4;
  for (let r = 0; r < 4; r++) {
    const ry = r * 64;
    ctx.beginPath();
    ctx.moveTo(0, ry);
    ctx.lineTo(256, ry);
    ctx.stroke();
    bctx.beginPath();
    bctx.moveTo(0, ry);
    bctx.lineTo(256, ry);
    bctx.stroke();
    const ox = (r % 2) * 64;
    for (let c = 0; c < 2; c++) {
      const rx = (ox + c * 128) % 256;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx, ry + 64);
      ctx.stroke();
      bctx.beginPath();
      bctx.moveTo(rx, ry);
      bctx.lineTo(rx, ry + 64);
      bctx.stroke();
    }
  }
  return [finishTexture(cc, true, aniso), heightCanvasToNormalTexture(bc, 2.4, aniso)];
}

function buildWaterNormalTexture(aniso: number): THREE.CanvasTexture {
  const size = 256;
  const [bc, bctx] = makeCanvas(size, size);
  const img = bctx.createImageData(size, size);
  const d = img.data;
  const twoPi = Math.PI * 2;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Tileable periodic multi-octave gentle ocean swells
      const h =
        Math.sin(twoPi * (u * 2 + v * 1)) * 0.34 +
        Math.cos(twoPi * (u * 1 - v * 3) + 1.1) * 0.24 +
        Math.sin(twoPi * (u * 5 + v * 4) + 2.3) * 0.14 +
        Math.cos(twoPi * (u * 7 - v * 5) + 0.5) * 0.08 +
        Math.sin(twoPi * (u * 11 + v * 9) + 1.9) * 0.04;
      const val = Math.max(0, Math.min(255, Math.round((h * 0.58 + 0.5) * 255)));
      const idx = (y * size + x) * 4;
      d[idx] = val;
      d[idx + 1] = val;
      d[idx + 2] = val;
      d[idx + 3] = 255;
    }
  }
  bctx.putImageData(img, 0, 0);
  const norm = heightCanvasToNormalTexture(bc, 1.9, aniso, true);
  norm.repeat.set(34, 34);
  return norm;
}

function buildDeckTextures(aniso: number): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const [cc, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);
  const rand = seededRand(101);

  const plankCount = 8;
  const plankH = 512 / plankCount;
  const palette = ['#b8824c', '#ad7742', '#c18c56', '#a46f3b', '#b37e49'];

  for (let i = 0; i < plankCount; i++) {
    const y = i * plankH;
    ctx.fillStyle = palette[i % palette.length];
    ctx.fillRect(0, y, 512, plankH);
    bctx.fillStyle = '#c8c8c8';
    bctx.fillRect(0, y, 512, plankH);

    // Subtle wood grain streaks
    for (let g = 0; g < 18; g++) {
      const gy = y + 4 + rand() * (plankH - 8);
      ctx.fillStyle = rand() > 0.5 ? 'rgba(92, 55, 24, 0.10)' : 'rgba(255, 232, 198, 0.10)';
      ctx.fillRect(0, gy, 512, 1.5 + rand() * 2);
      bctx.fillStyle = rand() > 0.5 ? '#b4b4b4' : '#d6d6d6';
      bctx.fillRect(0, gy, 512, 1.5);
    }

    // Staggered vertical plank joint
    const jointX = ((i * 173 + 90) % 440) + 36;
    ctx.fillStyle = '#6f4826';
    ctx.fillRect(jointX, y, 4, plankH);
    bctx.fillStyle = '#383838';
    bctx.fillRect(jointX, y, 4, plankH);

    // Brass rivets near joints
    const rivetXs = [jointX - 16, jointX + 20, 20, 492];
    for (const rx of rivetXs) {
      for (const ry of [y + 14, y + plankH - 14]) {
        ctx.fillStyle = '#4f3b22';
        ctx.beginPath();
        ctx.arc(rx, ry, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e0b36a';
        ctx.beginPath();
        ctx.arc(rx - 0.8, ry - 0.8, 3.0, 0, Math.PI * 2);
        ctx.fill();
        bctx.fillStyle = '#ffffff';
        bctx.beginPath();
        bctx.arc(rx, ry, 3.5, 0, Math.PI * 2);
        bctx.fill();
      }
    }

    // Horizontal seam
    ctx.fillStyle = '#6b4523';
    ctx.fillRect(0, y, 512, 4);
    ctx.fillStyle = 'rgba(255, 235, 205, 0.22)';
    ctx.fillRect(0, y + 4, 512, 2);
    bctx.fillStyle = '#2d2d2d';
    bctx.fillRect(0, y, 512, 4);
  }

  return [finishTexture(cc, true, aniso), finishTexture(bc, false, aniso)];
}

function buildStoneTextures(aniso: number): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const [cc, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);
  const rand = seededRand(202);

  ctx.fillStyle = '#6f685e';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#3a3a3a';
  bctx.fillRect(0, 0, 512, 512);

  const rows = 4;
  const cols = 4;
  const rh = 512 / rows;
  const cw = 512 / cols;
  const tones = ['#b4aa9a', '#a99f8f', '#beb4a4', '#a19787'];

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw / 2);
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + offset + 4;
      const y = r * rh + 4;
      const w = cw - 8;
      const h = rh - 8;
      ctx.fillStyle = tones[(r * 3 + c + 4) % tones.length];
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(255,250,240,0.22)';
      ctx.fillRect(x, y, w, 5);
      ctx.fillStyle = 'rgba(60,52,44,0.18)';
      ctx.fillRect(x, y + h - 5, w, 5);

      bctx.fillStyle = '#d4d4d4';
      bctx.fillRect(x, y, w, h);
      for (let s = 0; s < 22; s++) {
        const sx = x + 6 + rand() * (w - 12);
        const sy = y + 6 + rand() * (h - 12);
        ctx.fillStyle = rand() > 0.5 ? 'rgba(90,82,70,0.09)' : 'rgba(255,255,255,0.09)';
        ctx.fillRect(sx, sy, 4 + rand() * 5, 3 + rand() * 4);
      }
    }
  }
  return [finishTexture(cc, true, aniso), finishTexture(bc, false, aniso)];
}

function buildCrateTextures(aniso: number): [THREE.CanvasTexture, THREE.CanvasTexture, THREE.CanvasTexture] {
  const drawCrate = (heavy: boolean): HTMLCanvasElement => {
    const [c, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = heavy ? '#4a5568' : '#b7793d';
    ctx.fillRect(0, 0, 256, 256);

    // Inner recessed planks
    ctx.fillStyle = heavy ? '#3b4454' : '#9c622c';
    ctx.fillRect(28, 28, 200, 200);
    for (let i = 1; i < 4; i++) {
      ctx.fillStyle = heavy ? '#262d38' : '#6c3f18';
      ctx.fillRect(28, 28 + i * 50, 200, 4);
    }

    // Diagonal brace
    ctx.strokeStyle = heavy ? '#d4a24c' : '#cf9050';
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.moveTo(34, 222);
    ctx.lineTo(222, 34);
    ctx.stroke();

    // Outer frame border
    ctx.strokeStyle = heavy ? '#64748b' : '#d69959';
    ctx.lineWidth = 30;
    ctx.strokeRect(15, 15, 226, 226);

    // Iron corner plates
    const corners: Array<[number, number]> = [[0, 0], [216, 0], [0, 216], [216, 216]];
    for (const [cx, cy] of corners) {
      ctx.fillStyle = heavy ? '#eab308' : '#404856';
      ctx.fillRect(cx, cy, 40, 40);
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(cx + 20, cy + 20, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Center diamond stencil
    ctx.fillStyle = heavy ? '#f8d264' : '#f4e4c1';
    ctx.beginPath();
    ctx.moveTo(128, 102);
    ctx.lineTo(154, 128);
    ctx.lineTo(128, 154);
    ctx.lineTo(102, 128);
    ctx.closePath();
    ctx.fill();
    return c;
  };

  const [bc, bctx] = makeCanvas(256, 256);
  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, 256, 256);
  bctx.strokeStyle = '#e0e0e0';
  bctx.lineWidth = 28;
  bctx.strokeRect(15, 15, 226, 226);
  bctx.beginPath();
  bctx.moveTo(34, 222);
  bctx.lineTo(222, 34);
  bctx.stroke();

  return [
    finishTexture(drawCrate(false), true, aniso, false),
    finishTexture(drawCrate(true), true, aniso, false),
    finishTexture(bc, false, aniso, false),
  ];
}

function buildHazardTexture(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#de941e';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#252c38';
  for (let i = -256; i < 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 32, 0);
    ctx.lineTo(i - 96, 256);
    ctx.lineTo(i - 128, 256);
    ctx.closePath();
    ctx.fill();
  }
  return finishTexture(c, true, aniso);
}

function buildConveyorTexture(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#2c3340';
  ctx.fillRect(0, 0, 256, 256);
  // Side rail tread
  ctx.fillStyle = '#40495a';
  ctx.fillRect(0, 0, 22, 256);
  ctx.fillRect(234, 0, 22, 256);
  // Ribs
  ctx.fillStyle = '#1f2530';
  for (let y = 0; y < 256; y += 32) {
    ctx.fillRect(22, y, 212, 6);
  }
  // Directional amber chevrons pointing toward -Y (UV scroll)
  ctx.strokeStyle = '#f4b342';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const cy of [84, 212]) {
    ctx.beginPath();
    ctx.moveTo(64, cy + 22);
    ctx.lineTo(128, cy - 22);
    ctx.lineTo(192, cy + 22);
    ctx.stroke();
  }
  return finishTexture(c, true, aniso);
}

function buildContactShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 62);
  grad.addColorStop(0, 'rgba(18, 24, 38, 0.72)');
  grad.addColorStop(0.55, 'rgba(18, 24, 38, 0.34)');
  grad.addColorStop(1, 'rgba(18, 24, 38, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildSymbolTexture(symbol: PuzzleSymbol, active: boolean, aniso: number): THREE.CanvasTexture {
  const meta = PUZZLE_SYMBOL_META[symbol];
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = active ? '#1b2638' : '#2a303c';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = active ? meta.color : '#6b7280';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(128, 128, 106, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = active ? meta.color : '#cbd5e1';
  if (symbol === 'circle') {
    ctx.beginPath();
    ctx.arc(128, 128, 56, 0, Math.PI * 2);
    ctx.fill();
  } else if (symbol === 'triangle') {
    ctx.beginPath();
    ctx.moveTo(128, 66);
    ctx.lineTo(188, 174);
    ctx.lineTo(68, 174);
    ctx.closePath();
    ctx.fill();
  } else if (symbol === 'diamond') {
    ctx.beginPath();
    ctx.moveTo(128, 64);
    ctx.lineTo(190, 128);
    ctx.lineTo(128, 192);
    ctx.lineTo(66, 128);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillRect(78, 78, 100, 100);
  }

  // Crisp letter code for color-blind clarity
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(meta.code, 128, symbol === 'triangle' ? 140 : 131);

  return finishTexture(c, true, aniso, false);
}

function buildIceTexture(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = seededRand(404);
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#c8f0ff');
  grad.addColorStop(0.5, '#9adbf7');
  grad.addColorStop(1, '#bcebff');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 18; i++) {
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.65)' : 'rgba(56,136,184,0.22)';
    ctx.lineWidth = 1.5 + rand() * 3;
    ctx.beginPath();
    const x = rand() * 256;
    const y = rand() * 256;
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 140, y + (rand() - 0.5) * 140);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 250);
  return finishTexture(c, true, aniso);
}

function buildBarkTexture(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = seededRand(505);
  ctx.fillStyle = '#7c4e2a';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 42; i++) {
    const x = rand() * 256;
    const w = 3 + rand() * 8;
    ctx.fillStyle = i % 3 === 0 ? '#5c361a' : i % 3 === 1 ? '#8f5d35' : '#6c4221';
    ctx.fillRect(x, 0, w, 256);
  }
  return finishTexture(c, true, aniso);
}

const SYMBOL_SHORT_NAME: Record<PuzzleSymbol, string> = {
  circle: 'CIRCLE',
  triangle: 'TRIANGLE',
  diamond: 'DIAMOND',
  square: 'SQUARE',
};

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawSymbolShape(ctx: CanvasRenderingContext2D, symbol: PuzzleSymbol, cx: number, cy: number, r: number, color: string): void {
  const meta = PUZZLE_SYMBOL_META[symbol];
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = Math.max(3, r * 0.16);
  ctx.lineJoin = 'round';
  if (symbol === 'circle') {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Subtle inner accessibility ring
    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.lineWidth = Math.max(2, r * 0.08);
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
    ctx.stroke();
  } else if (symbol === 'triangle') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 1.02);
    ctx.lineTo(cx + r * 1.06, cy + r * 0.84);
    ctx.lineTo(cx - r * 1.06, cy + r * 0.84);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = Math.max(2, r * 0.08);
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.62);
    ctx.lineTo(cx + r * 0.68, cy + r * 0.58);
    ctx.lineTo(cx - r * 0.68, cy + r * 0.58);
    ctx.closePath();
    ctx.stroke();
  } else if (symbol === 'diamond') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 1.06);
    ctx.lineTo(cx + r * 1.06, cy);
    ctx.lineTo(cx, cy + r * 1.06);
    ctx.lineTo(cx - r * 1.06, cy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = Math.max(2, r * 0.08);
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.68);
    ctx.lineTo(cx + r * 0.68, cy);
    ctx.lineTo(cx, cy + r * 0.68);
    ctx.lineTo(cx - r * 0.68, cy);
    ctx.closePath();
    ctx.stroke();
  } else {
    const s = r * 1.72;
    drawRoundedRect(ctx, cx - s / 2, cy - s / 2, s, s, r * 0.14);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.lineWidth = Math.max(2, r * 0.08);
    const ins = s * 0.68;
    drawRoundedRect(ctx, cx - ins / 2, cy - ins / 2, ins, ins, r * 0.08);
    ctx.stroke();
  }
  ctx.fillStyle = '#0b1120';
  ctx.font = `900 ${Math.round(r * 0.92)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(meta.code, cx, symbol === 'triangle' ? cy + r * 0.24 : cy + 2);
  ctx.restore();
}

export function createCheckpointPlaqueTexture(index: number, status: 'idle' | 'reached' | 'active'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(192, 96);
  ctx.fillStyle = status === 'active' ? '#065f46' : status === 'reached' ? '#1f4e5f' : '#1e293b';
  ctx.fillRect(0, 0, 192, 96);
  ctx.strokeStyle = status === 'active' ? '#34d399' : status === 'reached' ? '#6ee7b7' : '#d4a259';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 184, 88);
  ctx.fillStyle = status === 'active' ? '#e2f5ec' : '#ebeef2';
  ctx.font = 'bold 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`CP ${index}`, 96, 48);
  return finishTexture(c, true, 4, false);
}

export function createNotchPlaqueTexture(notch: 1 | 2 | 3, seated: boolean): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(192, 128);
  const colors = { 1: '#f59e0b', 2: '#14b8a6', 3: '#ec4899' } as const;
  const roman = notch === 1 ? 'I' : notch === 2 ? 'II' : 'III';
  ctx.fillStyle = seated ? '#064e3b' : '#1e293b';
  ctx.fillRect(0, 0, 192, 128);
  ctx.strokeStyle = seated ? '#34d399' : colors[notch];
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 182, 118);
  ctx.fillStyle = '#fef3c7';
  ctx.font = 'bold 58px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(roman, 96, 48);
  // 1-3 clear pips below numeral for instant color-independent matching
  const pipW = 28;
  const gap = 14;
  const totalW = notch * pipW + (notch - 1) * gap;
  const startX = 96 - totalW / 2;
  ctx.fillStyle = seated ? '#6ee7b7' : colors[notch];
  for (let i = 0; i < notch; i++) {
    ctx.fillRect(startX + i * (pipW + gap), 88, pipW, 18);
  }
  return finishTexture(c, true, 2, false);
}

export function createPedestalPlaqueTexture(
  symbol: PuzzleSymbol,
  state: 'idle' | 'active' | 'done' | 'error',
): THREE.CanvasTexture {
  const meta = PUZZLE_SYMBOL_META[symbol];
  const [c, ctx] = makeCanvas(256, 256);
  const bg =
    state === 'error'
      ? '#3f1219'
      : state === 'done'
        ? '#064e3b'
        : state === 'active'
          ? '#2c2210'
          : '#141c28';
  const border =
    state === 'error'
      ? '#f87171'
      : state === 'done'
        ? '#34d399'
        : state === 'active'
          ? '#fde047'
          : meta.color;

  ctx.fillStyle = '#0b1018';
  ctx.fillRect(0, 0, 256, 256);
  drawRoundedRect(ctx, 10, 10, 236, 236, 28);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = state === 'active' ? 14 : 10;
  ctx.stroke();

  drawSymbolShape(ctx, symbol, 128, 106, 60, state === 'error' ? '#fca5a5' : meta.color);

  ctx.fillStyle = state === 'done' ? '#a7f3d0' : '#f8fafc';
  ctx.font = '800 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(SYMBOL_SHORT_NAME[symbol], 128, 210);
  return finishTexture(c, true, 2, false);
}

export interface MuralRenderOptions {
  progress?: number;
  solved?: boolean;
  errorFlash?: boolean;
  subtitle?: string;
  mode?: 'order' | 'memory';
}

export function createMuralTexture(
  symbols: PuzzleSymbol[],
  title: string,
  revealed: boolean,
  activeHighlightIndex = -1,
  opts?: MuralRenderOptions,
): THREE.CanvasTexture {
  const W = 1024;
  const H = 448;
  const progress = Math.max(0, opts?.progress ?? 0);
  const solved = Boolean(opts?.solved);
  const errorFlash = Boolean(opts?.errorFlash);

  const [c, ctx] = makeCanvas(W, H);

  // Carved dark slate gradient
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  if (solved) {
    grad.addColorStop(0, '#0c2f26');
    grad.addColorStop(1, '#081d18');
  } else if (errorFlash) {
    grad.addColorStop(0, '#3a131a');
    grad.addColorStop(1, '#200a0f');
  } else {
    grad.addColorStop(0, '#222b3a');
    grad.addColorStop(0.55, '#171e29');
    grad.addColorStop(1, '#121822');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle horizontal stone bands
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let y = 24; y < H; y += 36) {
    ctx.fillRect(22, y, W - 44, 6);
  }

  // Double brass/status frame
  const outerBorder = solved ? '#34d399' : errorFlash ? '#f87171' : '#e0a94c';
  const innerBorder = solved ? '#059669' : errorFlash ? '#b91c1c' : '#7c5922';
  drawRoundedRect(ctx, 14, 14, W - 28, H - 28, 22);
  ctx.strokeStyle = outerBorder;
  ctx.lineWidth = 12;
  ctx.stroke();

  drawRoundedRect(ctx, 30, 30, W - 60, H - 60, 14);
  ctx.strokeStyle = innerBorder;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Corner brass rivets
  for (const [rx, ry] of [
    [48, 48],
    [W - 48, 48],
    [48, H - 48],
    [W - 48, H - 48],
  ]) {
    ctx.fillStyle = outerBorder;
    ctx.beginPath();
    ctx.arc(rx, ry, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(rx, ry, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bold header title
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 48px sans-serif';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillText(title.toUpperCase(), W / 2 + 2, 74);
  ctx.fillStyle = '#ede4d0';
  ctx.fillText(title.toUpperCase(), W / 2, 71);

  // Status / instruction subtitle
  let subtitle = opts?.subtitle;
  let subColor = '#f5cb69';
  if (solved) {
    subtitle = 'UNLOCKED!';
    subColor = '#6ee7b7';
  } else if (errorFlash) {
    subtitle = 'TRY AGAIN — RESET';
    subColor = '#fca5a5';
  } else if (!subtitle) {
    if (revealed) {
      const codes = symbols.map((s) => PUZZLE_SYMBOL_META[s].code).join(' → ');
      subtitle = `${codes}   ·   PRESS RUNES (E)`;
      subColor = '#f5cb69';
    } else {
      subtitle = 'PRESS REPLAY (E) TO WATCH ORDER';
      subColor = '#93c5fd';
    }
  }
  ctx.font = '800 24px sans-serif';
  ctx.fillStyle = subColor;
  ctx.fillText(subtitle, W / 2, 118);

  // Divider line
  ctx.strokeStyle = 'rgba(224, 169, 76, 0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(72, 142);
  ctx.lineTo(W - 72, 142);
  ctx.stroke();

  // Numbered rune medallion cards + directional arrows
  const count = Math.max(1, symbols.length);
  const gap = count >= 4 ? 48 : 72;
  const cardW = Math.min(242, Math.floor((880 - (count - 1) * gap) / count));
  const cardH = 236;
  const cardY = 160;
  const totalW = count * cardW + (count - 1) * gap;
  const startX = (W - totalW) / 2;
  const symR = count >= 4 ? 44 : 52;

  for (let i = 0; i < symbols.length; i++) {
    const sym = symbols[i];
    const x = startX + i * (cardW + gap);
    const cx = x + cardW / 2;
    const isDone = solved || i < progress;
    const isReplayHi = i === activeHighlightIndex;
    const isNext = !solved && !errorFlash && revealed && i === progress;
    const showThis = revealed || isDone || isReplayHi;

    drawRoundedRect(ctx, x, cardY, cardW, cardH, 20);
    ctx.fillStyle = errorFlash
      ? '#2d0f16'
      : isDone
        ? '#073b2d'
        : isReplayHi || isNext
          ? '#2a2110'
          : '#0e141f';
    ctx.fill();
    ctx.strokeStyle = errorFlash
      ? '#f87171'
      : isDone
        ? '#34d399'
        : isReplayHi
          ? '#fde047'
          : isNext
            ? '#f5b83d'
            : '#475569';
    ctx.lineWidth = isReplayHi || isNext || isDone ? 7 : 4;
    ctx.stroke();

    // Top numbered badge (turns into checkmark when completed)
    const badgeY = cardY + 32;
    ctx.beginPath();
    ctx.arc(cx, badgeY, 21, 0, Math.PI * 2);
    ctx.fillStyle = isDone ? '#10b981' : isReplayHi || isNext ? '#f5b83d' : '#1e293b';
    ctx.fill();
    ctx.strokeStyle = isDone ? '#a7f3d0' : isReplayHi || isNext ? '#fef3c7' : '#64748b';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = isDone || isReplayHi || isNext ? '#0b1120' : '#f8fafc';
    ctx.font = '900 24px sans-serif';
    ctx.fillText(isDone ? '✓' : `${i + 1}`, cx, badgeY + 1);

    // Center symbol
    const symY = cardY + 126;
    if (showThis) {
      drawSymbolShape(ctx, sym, cx, symY, symR, PUZZLE_SYMBOL_META[sym].color);
    } else {
      ctx.beginPath();
      ctx.arc(cx, symY, symR * 0.85, 0, Math.PI * 2);
      ctx.fillStyle = '#1e293b';
      ctx.fill();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.font = '900 54px sans-serif';
      ctx.fillText('?', cx, symY + 3);
    }

    // Bottom short shape label
    ctx.font = `800 ${count >= 4 ? 20 : 22}px sans-serif`;
    ctx.fillStyle = isDone ? '#a7f3d0' : showThis ? '#e2e8f0' : '#64748b';
    ctx.fillText(showThis ? SYMBOL_SHORT_NAME[sym] : 'HIDDEN', cx, cardY + 208);

    // Directional arrow to next card
    if (i < symbols.length - 1) {
      const ax = x + cardW + gap / 2;
      const ay = cardY + cardH / 2 + 2;
      const aw = gap * 0.34;
      ctx.fillStyle = errorFlash ? '#f87171' : isDone ? '#34d399' : '#f5c542';
      ctx.beginPath();
      ctx.moveTo(ax - aw, ay - 9);
      ctx.lineTo(ax + aw * 0.1, ay - 9);
      ctx.lineTo(ax + aw * 0.1, ay - 20);
      ctx.lineTo(ax + aw, ay);
      ctx.lineTo(ax + aw * 0.1, ay + 20);
      ctx.lineTo(ax + aw * 0.1, ay + 9);
      ctx.lineTo(ax - aw, ay + 9);
      ctx.closePath();
      ctx.fill();
    }
  }

  return finishTexture(c, true, 4, false);
}

export function createSignpostTexture(text: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 192);
  ctx.fillStyle = '#3b2414';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#c99546';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 176);
  const label = text.slice(0, 18);
  ctx.font = '800 46px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(15, 9, 4, 0.72)';
  ctx.fillText(label, 258, 100, 464);
  ctx.fillStyle = '#f5e8c4';
  ctx.fillText(label, 256, 97, 464);
  return finishTexture(c, true, 4, false);
}

export function createGateLockBoardTexture(
  title: string,
  locks: ReadonlyArray<GateLockCondition>,
  states: ReadonlyArray<boolean>,
  gateOpen: boolean,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(640, 176);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 640, 176);
  ctx.strokeStyle = gateOpen ? '#34d399' : '#f0ab3c';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 628, 164);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = gateOpen ? '#6ee7b7' : '#f0d370';
  ctx.font = '900 28px sans-serif';
  ctx.fillText(gateOpen ? `${title.toUpperCase()} — OPEN` : title.toUpperCase(), 320, 42);

  const count = Math.max(1, locks.length);
  const padX = 24;
  const gap = 18;
  const cardW = (640 - padX * 2 - gap * (count - 1)) / count;
  for (let i = 0; i < locks.length; i++) {
    const lk = locks[i];
    const active = Boolean(states[i]) || gateOpen;
    const x = padX + i * (cardW + gap);
    const y = 74;
    const h = 76;
    const meta = PUZZLE_SYMBOL_META[lk.symbol];

    ctx.fillStyle = active ? '#0d3b2e' : '#1e293b';
    ctx.fillRect(x, y, cardW, h);
    ctx.strokeStyle = active ? '#34d399' : meta.color;
    ctx.lineWidth = 4;
    ctx.strokeRect(x, y, cardW, h);

    // Code badge circle
    ctx.fillStyle = active ? '#10b981' : meta.color;
    ctx.beginPath();
    ctx.arc(x + 36, y + h / 2, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 24px sans-serif';
    ctx.fillText(active ? '✓' : meta.code, x + 36, y + h / 2 + 1);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#e8ecf0';
    ctx.font = '800 21px sans-serif';
    ctx.fillText(lk.label.slice(0, 18), x + 70, y + 28);
    ctx.fillStyle = active ? '#6ee7b7' : '#fbbf24';
    ctx.font = '800 17px sans-serif';
    ctx.fillText(active ? 'UNLOCKED' : 'LOCKED', x + 70, y + 54);
    ctx.textAlign = 'center';
  }
  return finishTexture(c, true, 4, false);
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const [deckColor, deckBump] = buildDeckTextures(maxAnisotropy);
  const deckNormal = heightCanvasToNormalTexture(deckBump.image as HTMLCanvasElement, 2.2, maxAnisotropy);
  const deckRoughness = heightCanvasToRoughnessTexture(deckBump.image as HTMLCanvasElement, 0.78, 0.94, maxAnisotropy);

  const [stoneColor, stoneBump] = buildStoneTextures(maxAnisotropy);
  const stoneNormal = heightCanvasToNormalTexture(stoneBump.image as HTMLCanvasElement, 2.6, maxAnisotropy);
  const stoneRoughness = heightCanvasToRoughnessTexture(stoneBump.image as HTMLCanvasElement, 0.8, 0.95, maxAnisotropy);

  const [concreteColor, concreteNormal] = buildConcreteTextures(maxAnisotropy);
  const [steelColor, steelNormal, steelRoughness] = buildSteelTextures(maxAnisotropy);
  const [corrugatedColor, corrugatedNormal] = buildCorrugatedTextures(maxAnisotropy);
  const [sandstoneColor, sandstoneNormal] = buildSandstoneTextures(maxAnisotropy);
  const waterNormal = buildWaterNormalTexture(maxAnisotropy);

  const [crateWoodColor, crateHeavyColor, crateBump] = buildCrateTextures(maxAnisotropy);
  const crateNormal = heightCanvasToNormalTexture(crateBump.image as HTMLCanvasElement, 2.4, maxAnisotropy, false);

  const hazardColor = buildHazardTexture(maxAnisotropy);
  const conveyorColor = buildConveyorTexture(maxAnisotropy);
  const iceColor = buildIceTexture(maxAnisotropy);
  const barkColor = buildBarkTexture(maxAnisotropy);
  const contactShadow = buildContactShadowTexture();

  const symbols: PuzzleSymbol[] = ['circle', 'triangle', 'diamond', 'square'];
  const symbolActive = {} as Record<PuzzleSymbol, THREE.CanvasTexture>;
  const symbolIdle = {} as Record<PuzzleSymbol, THREE.CanvasTexture>;
  for (const s of symbols) {
    symbolActive[s] = buildSymbolTexture(s, true, maxAnisotropy);
    symbolIdle[s] = buildSymbolTexture(s, false, maxAnisotropy);
  }

  const all: THREE.Texture[] = [
    deckColor,
    deckBump,
    deckNormal,
    deckRoughness,
    stoneColor,
    stoneBump,
    stoneNormal,
    stoneRoughness,
    concreteColor,
    concreteNormal,
    steelColor,
    steelNormal,
    steelRoughness,
    corrugatedColor,
    corrugatedNormal,
    sandstoneColor,
    sandstoneNormal,
    waterNormal,
    crateWoodColor,
    crateHeavyColor,
    crateBump,
    crateNormal,
    hazardColor,
    conveyorColor,
    iceColor,
    barkColor,
    contactShadow,
    ...Object.values(symbolActive),
    ...Object.values(symbolIdle),
  ];

  return {
    deckColor,
    deckBump,
    deckNormal,
    deckRoughness,
    stoneColor,
    stoneBump,
    stoneNormal,
    stoneRoughness,
    concreteColor,
    concreteNormal,
    steelColor,
    steelNormal,
    steelRoughness,
    corrugatedColor,
    corrugatedNormal,
    sandstoneColor,
    sandstoneNormal,
    waterNormal,
    crateWoodColor,
    crateHeavyColor,
    crateBump,
    crateNormal,
    hazardColor,
    conveyorColor,
    iceColor,
    barkColor,
    contactShadow,
    symbolActive,
    symbolIdle,
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}

export function createCrackedWallTexture(
  variant: 'concrete' | 'brick' | 'timber' | 'container' = 'concrete',
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const palettes = {
    concrete: { base: '#7f8791', block: '#6d7580', mortar: '#4c535c', crack: '#1c2026' },
    brick: { base: '#965445', block: '#7f4437', mortar: '#523028', crack: '#1d1311' },
    timber: { base: '#7b5332', block: '#664326', mortar: '#3f2816', crack: '#1b1109' },
    container: { base: '#9c4c38', block: '#823b2b', mortar: '#4d2118', crack: '#1a0e0b' },
  } as const;
  const pal = palettes[variant];

  ctx.fillStyle = pal.base;
  ctx.fillRect(0, 0, size, size);

  if (variant === 'timber') {
    ctx.fillStyle = pal.mortar;
    for (let y = 0; y < size; y += 32) {
      ctx.fillRect(0, y, size, 3);
      ctx.fillStyle = y % 64 === 0 ? pal.block : pal.base;
      ctx.fillRect(0, y + 3, size, 29);
      ctx.fillStyle = pal.mortar;
    }
  } else if (variant === 'container') {
    for (let x = 0; x < size; x += 24) {
      ctx.fillStyle = x % 48 === 0 ? pal.block : pal.base;
      ctx.fillRect(x, 0, 14, size);
      ctx.fillStyle = pal.mortar;
      ctx.fillRect(x + 14, 0, 3, size);
    }
  } else {
    const rowH = 32;
    const colW = 64;
    for (let r = 0; r < size / rowH; r++) {
      const off = (r % 2) * (colW / 2);
      for (let c = -1; c <= size / colW; c++) {
        ctx.fillStyle = (r + c) % 3 === 0 ? pal.block : pal.base;
        ctx.fillRect(c * colW + off + 2, r * rowH + 2, colW - 4, rowH - 4);
      }
    }
    ctx.fillStyle = pal.mortar;
    for (let y = 0; y < size; y += rowH) ctx.fillRect(0, y, size, 3);
  }

  // Yellow-black hazard warning trim at top and bottom so breakable barricades read clearly
  const stripeH = 18;
  for (const sy of [0, size - stripeH]) {
    ctx.fillStyle = '#d49a2a';
    ctx.fillRect(0, sy, size, stripeH);
    ctx.fillStyle = '#20242b';
    for (let x = -stripeH; x < size + stripeH; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, sy);
      ctx.lineTo(x + 14, sy);
      ctx.lineTo(x + 2, sy + stripeH);
      ctx.lineTo(x - 12, sy + stripeH);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Bold radiating fracture lines + subtle bright impact highlight
  const drawCrack = (pts: ReadonlyArray<[number, number]>, width: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach(([px, py], i) => {
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  };

  const cracks: ReadonlyArray<ReadonlyArray<[number, number]>> = [
    [[128, 124], [108, 92], [116, 62], [88, 28]],
    [[128, 124], [156, 98], [182, 106], [218, 66]],
    [[128, 124], [92, 144], [64, 136], [30, 178]],
    [[128, 124], [150, 158], [140, 192], [174, 228]],
    [[128, 124], [106, 174], [86, 212], [96, 236]],
    [[108, 92], [74, 84], [52, 60]],
    [[156, 98], [164, 64], [184, 34]],
    [[150, 158], [192, 162], [226, 188]],
  ];
  for (const pts of cracks) {
    drawCrack(pts.map(([x, y]) => [x + 1.5, y + 1.5]), 5.5, 'rgba(225, 230, 236, 0.25)');
    drawCrack(pts, 4.5, pal.crack);
  }
  // Central fracture pit
  ctx.fillStyle = pal.crack;
  ctx.beginPath();
  ctx.arc(128, 124, 11, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createCargoNetTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const step = 32;
  ctx.lineCap = 'round';
  for (let i = 0; i <= size; i += step) {
    // Drop shadow strand
    ctx.strokeStyle = '#5c4022';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
    // Braided hemp highlight
    ctx.strokeStyle = '#c49b63';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(i - 1, 0);
    ctx.lineTo(i - 1, size);
    ctx.moveTo(0, i - 1);
    ctx.lineTo(size, i - 1);
    ctx.stroke();
  }
  // Knots at intersections
  ctx.fillStyle = '#8b6236';
  for (let y = 0; y <= size; y += step) {
    for (let x = 0; x <= size; x += step) {
      ctx.beginPath();
      ctx.arc(x, y, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}
