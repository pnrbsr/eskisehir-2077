import * as THREE from 'three';
import type { MapData } from './MapData';
import { terrainSampler } from './Terrain';

export const SUMER_78_BUILDING_ID = 1163087853;

// Exact OSM footprint centre and Muhsin Ertuğrul Sokak facade anchor of '78 Coffee Sümer
// Footprint corners: [-2697.71,928.7], [-2688.48,943.8], [-2680.13,938.69], [-2689.36,923.6]
// Front facade (NE, facing Muhsin Ertuğrul Sk.): width 17.68 m, depth 9.78 m, setback to road edge ~7.5 m
export const SUMER_78_ANCHOR = {
  x: -2684.74,
  z: 931.14,
  // Local +Z points NE along (0.853, -0.522) toward Muhsin Ertuğrul Sokak
  // Local +X points NW along (-0.522, -0.853) toward Çimenova Sokak
  yaw: Math.atan2(0.853, -0.522),
  width: 17.68,
  depth: 9.78,
  height: 4.05,
  frontX: -2679.35,
  frontZ: 927.84,
} as const;

interface AnimatedGuest {
  root: THREE.Group;
  head: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  baseYaw: number;
  phase: number;
  chatter: boolean;
}

interface SteamWisp {
  mesh: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  phase: number;
  height: number;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function createMainSignTexture(): THREE.CanvasTexture {
  const w = 2048;
  const h = 448;
  const [c, g] = makeCanvas(w, h);

  // Architectural matte charcoal steel backing with subtle brushed sheen
  const bg = g.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#171a1f');
  bg.addColorStop(0.5, '#121519');
  bg.addColorStop(1, '#0c0e11');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);

  // Subtle warm top backlight edge & brass inlay frame
  const topGlow = g.createLinearGradient(0, 0, 0, 64);
  topGlow.addColorStop(0, 'rgba(255, 206, 132, 0.20)');
  topGlow.addColorStop(1, 'rgba(255, 206, 132, 0)');
  g.fillStyle = topGlow;
  g.fillRect(0, 0, w, 64);

  g.strokeStyle = 'rgba(232, 194, 134, 0.55)';
  g.lineWidth = 6;
  g.strokeRect(24, 24, w - 48, h - 48);

  // Minimalist circular '78 emblem with subtle warm glow halo
  const ex = 264;
  const ey = h / 2;
  const halo = g.createRadialGradient(ex, ey, 40, ex, ey, 165);
  halo.addColorStop(0, 'rgba(255, 214, 145, 0.24)');
  halo.addColorStop(1, 'rgba(255, 214, 145, 0)');
  g.fillStyle = halo;
  g.beginPath();
  g.arc(ex, ey, 165, 0, Math.PI * 2);
  g.fill();

  g.strokeStyle = '#fbf5ea';
  g.lineWidth = 11;
  g.beginPath();
  g.arc(ex, ey, 126, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = 'rgba(232, 185, 116, 0.5)';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(ex, ey, 110, 0, Math.PI * 2);
  g.stroke();

  g.fillStyle = '#fffbf2';
  g.font = '900 108px "Segoe UI", Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText("'78", ex - 4, ey + 6);

  // Sculpted backlit brand title
  g.shadowColor = 'rgba(255, 204, 125, 0.45)';
  g.shadowBlur = 22;
  g.fillStyle = '#fffaf2';
  g.font = '900 164px "Segoe UI", Arial, sans-serif';
  g.fillText("'78 COFFEE", 1140, 174);
  g.shadowBlur = 0;

  // Fine brass divider rule
  g.fillStyle = '#e5b66e';
  g.fillRect(620, 272, 1040, 5);

  g.fillStyle = '#f2dec0';
  g.font = '700 54px "Segoe UI", Arial, sans-serif';
  g.fillText('ROASTERY  ·  SÜMER  ·  NO:24', 1140, 344);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createDoorDecalTexture(): THREE.CanvasTexture {
  const s = 512;
  const [c, g] = makeCanvas(s, s);
  g.clearRect(0, 0, s, s);

  g.strokeStyle = 'rgba(255, 252, 245, 0.92)';
  g.lineWidth = 10;
  g.beginPath();
  g.arc(s / 2, s * 0.42, 118, 0, Math.PI * 2);
  g.stroke();

  g.fillStyle = 'rgba(255, 252, 245, 0.95)';
  g.font = '900 96px "Segoe UI", Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText("'78", s / 2 - 4, s * 0.43);

  g.font = '700 34px "Segoe UI", Arial, sans-serif';
  g.fillText('COFFEE ROASTERY', s / 2, s * 0.72);

  g.fillStyle = '#181b1f';
  g.fillRect(s / 2 - 96, s * 0.80, 192, 56);
  g.strokeStyle = '#e8b974';
  g.lineWidth = 4;
  g.strokeRect(s / 2 - 96, s * 0.80, 192, 56);
  g.fillStyle = '#f8d994';
  g.font = '800 30px "Segoe UI", Arial, sans-serif';
  g.fillText('AÇIK · 00:00', s / 2, s * 0.80 + 30);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createInteriorMenuTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 448;
  const [c, g] = makeCanvas(w, h);
  g.fillStyle = '#16181c';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#d4a666';
  g.lineWidth = 8;
  g.strokeRect(14, 14, w - 28, h - 28);

  g.textAlign = 'center';
  g.fillStyle = '#f5d292';
  g.font = '800 44px "Segoe UI", Arial, sans-serif';
  g.fillText("'78 COFFEE ROASTERY  ·  SÜMER", w / 2, 76);

  g.fillStyle = 'rgba(212,166,102,0.5)';
  g.fillRect(110, 108, w - 220, 3);

  g.textAlign = 'left';
  g.fillStyle = '#faf5eb';
  g.font = '700 32px "Segoe UI", Arial, sans-serif';
  const left = ['ESPRESSO / DOUBLE', 'AMERICANO', 'FLAT WHITE / CORTADO', 'LATTE / CAPPUCCINO', 'V60 · CHEMEX · AEROPRESS'];
  const right = ['SÜT REÇELLİ CHEESECAKE', 'EV YAPIMI BROWNIE', 'AMERICAN COOKIE', 'TARÇINLI SICAK SALEP', 'MATCHA LATTE · CHAI'];
  left.forEach((line, i) => g.fillText(line, 64, 168 + i * 54));
  g.fillStyle = '#e8c488';
  right.forEach((line, i) => g.fillText(line, 548, 168 + i * 54));

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createTotemSignTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 704;
  const [c, g] = makeCanvas(w, h);
  g.fillStyle = '#13161a';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#e5be82';
  g.lineWidth = 10;
  g.strokeRect(18, 18, w - 36, h - 36);

  g.strokeStyle = '#faf5ec';
  g.lineWidth = 10;
  g.beginPath();
  g.arc(w / 2, 206, 114, 0, Math.PI * 2);
  g.stroke();

  g.fillStyle = '#fffaf2';
  g.font = '900 104px "Segoe UI", Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText("'78", w / 2 - 4, 212);

  g.fillStyle = '#ffffff';
  g.font = '800 54px "Segoe UI", Arial, sans-serif';
  g.fillText('COFFEE', w / 2, 392);

  g.fillStyle = '#e8b974';
  g.font = '700 32px "Segoe UI", Arial, sans-serif';
  g.fillText('ROASTERY · SÜMER', w / 2, 456);

  g.fillStyle = 'rgba(255,255,255,0.22)';
  g.fillRect(88, 506, w - 176, 3);

  g.fillStyle = '#f7e5c6';
  g.font = '700 28px "Segoe UI", Arial, sans-serif';
  g.fillText('MUHSİN ERTUĞRUL SK.', w / 2, 562);
  g.fillText('NO: 24  ·  00:00', w / 2, 610);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createChalkboardTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 640;
  const [c, g] = makeCanvas(w, h);
  g.fillStyle = '#181c1e';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#b6834e';
  g.lineWidth = 24;
  g.strokeRect(12, 12, w - 24, h - 24);
  g.strokeStyle = 'rgba(248,236,210,0.45)';
  g.lineWidth = 3;
  g.strokeRect(36, 36, w - 72, h - 72);

  g.textAlign = 'center';
  g.fillStyle = '#f2c472';
  g.font = '800 36px "Segoe UI", Arial, sans-serif';
  g.fillText('★ AKŞAM KAHVESİ ★', w / 2, 108);

  g.fillStyle = '#ffffff';
  g.font = '900 48px "Segoe UI", Arial, sans-serif';
  g.fillText("'78 COFFEE SÜMER", w / 2, 180);

  g.fillStyle = 'rgba(242,196,114,0.6)';
  g.fillRect(88, 214, w - 176, 3);

  g.fillStyle = '#f7f1e5';
  g.font = '700 36px "Segoe UI", Arial, sans-serif';
  g.fillText('V60 · CHEMEX', w / 2, 286);
  g.fillText('FLAT WHITE · LATTE', w / 2, 352);
  g.fillText('SÜT REÇELLİ CHEESECAKE', w / 2, 418, w - 96);
  g.fillText('SICAK SALEP & COOKIE', w / 2, 484, w - 96);

  g.fillStyle = '#a5e0cc';
  g.font = '700 30px "Segoe UI", Arial, sans-serif';
  g.fillText('HOŞ GELDİNİZ · 00:00', w / 2, 560);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createBrickWallTexture(): THREE.CanvasTexture {
  const s = 512;
  const [c, g] = makeCanvas(s, s);
  g.fillStyle = '#c5b7a5';
  g.fillRect(0, 0, s, s);
  const rows = 16;
  const cols = 8;
  const rh = s / rows;
  const cw = s / cols;
  const shades = ['#9d583c', '#8f4f35', '#a86446', '#7d442e', '#99573b', '#874b33'];
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const idx = Math.abs(r * 13 + col * 7) % shades.length;
      g.fillStyle = shades[idx];
      g.fillRect(col * cw + off + 2, r * rh + 2, cw - 4, rh - 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1.5);
  tex.needsUpdate = true;
  return tex;
}

function createWarmHaloTexture(): THREE.CanvasTexture {
  const s = 128;
  const [c, g] = makeCanvas(s, s);
  const gr = g.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
  gr.addColorStop(0, 'rgba(255, 245, 210, 0.98)');
  gr.addColorStop(0.28, 'rgba(255, 198, 108, 0.65)');
  gr.addColorStop(0.65, 'rgba(255, 160, 68, 0.18)');
  gr.addColorStop(1, 'rgba(255, 140, 48, 0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Vertex-colored static mesh batcher for crisp shadows and minimal draw calls
function makeBatch() {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const matrix = new THREE.Matrix4();
  const normalMat = new THREE.Matrix3();
  const v = new THREE.Vector3();

  const add = (
    geo: THREE.BufferGeometry,
    hex: number,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
    sx = 1,
    sy = 1,
    sz = 1,
  ) => {
    const obj = new THREE.Object3D();
    obj.position.set(x, y, z);
    obj.rotation.set(rx, ry, rz);
    obj.scale.set(sx, sy, sz);
    obj.updateMatrix();
    matrix.copy(obj.matrix);
    normalMat.getNormalMatrix(matrix);
    const col = new THREE.Color(hex);
    const count = geo.index ? geo.index.count : geo.attributes.position.count;
    for (let i = 0; i < count; i++) {
      const idx = geo.index ? geo.index.getX(i) : i;
      v.fromBufferAttribute(geo.attributes.position, idx).applyMatrix4(matrix);
      positions.push(v.x, v.y, v.z);
      v.fromBufferAttribute(geo.attributes.normal, idx).applyNormalMatrix(normalMat);
      normals.push(v.x, v.y, v.z);
      colors.push(col.r, col.g, col.b);
    }
    geo.dispose();
  };

  const box = (x: number, y: number, z: number, w: number, h: number, d: number, hex: number, rx = 0, ry = 0, rz = 0) =>
    add(new THREE.BoxGeometry(w, h, d), hex, x, y, z, rx, ry, rz);

  const cyl = (
    x: number,
    y: number,
    z: number,
    rt: number,
    rb: number,
    h: number,
    hex: number,
    segs = 10,
    rx = 0,
    ry = 0,
    rz = 0,
  ) => add(new THREE.CylinderGeometry(rt, rb, h, segs), hex, x, y, z, rx, ry, rz);

  const finish = () => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return geo;
  };

  return { add, box, cyl, finish };
}

const COATS = [0x263447, 0x7b4c34, 0x3b4d3e, 0x5c2434, 0x2c323b, 0xa87a3d, 0x483b54, 0x214a52];
const SCARVES = [0xe8c47a, 0xd85341, 0xf2ece1, 0x2b6e78, 0xc77732, 0x6b3a4f];

export class Sumer78Cafe {
  readonly group: THREE.Group;
  private guests: AnimatedGuest[] = [];
  private wisps: SteamWisp[] = [];
  private lights: THREE.PointLight[] = [];
  private bulbMat: THREE.MeshStandardMaterial;
  private flameMat: THREE.MeshStandardMaterial;
  private signMat: THREE.MeshStandardMaterial;
  private menuMat: THREE.MeshStandardMaterial;
  private interiorLightMat: THREE.MeshStandardMaterial;
  private disposables: { dispose(): void }[] = [];
  private scene: THREE.Scene;

  constructor(scene: THREE.Scene, data: MapData, contactShadowTex: THREE.Texture) {
    this.scene = scene;
    const { x, z, yaw, width: W, depth: D, height: H } = SUMER_78_ANCHOR;
    const groundY = terrainSampler(data)(x, z);

    this.group = new THREE.Group();
    this.group.position.set(x, groundY + 0.04, z);
    this.group.rotation.y = yaw;

    const b = makeBatch();
    const steel = 0x1b1f25;
    const steelLight = 0x323842;
    const plaster = 0xebe4d7;
    const plasterWarm = 0xe1d7c6;
    const brickAccent = 0x99583c;
    const roofMetal = 0x262c36;
    const oak = 0xc18e58;
    const oakDark = 0x7b512e;
    const deckWood = 0x69452a;
    const cedar = 0x9b6439;
    const snow = 0xedf2f7;
    const slate = 0x3a3f47;
    const marble = 0xeee8dc;
    const cushion = 0xd9cbb4;
    const hedgeDark = 0x264230;
    const hedgeMid = 0x32553d;
    const birchBark = 0xc9c2b8;
    const brass = 0xd9a854;
    const chrome = 0xcfd6de;
    const cupWhite = 0xf6f1e8;

    // =========================================================================
    // 1. REAL ARCHITECTURAL PAVILION & OPEN 3D INTERIOR SHELL (17.68m x 9.78m)
    // =========================================================================
    // Basalt foundation plinth
    b.box(0, 0.11, -D / 2, W + 0.24, 0.22, D + 0.24, 0x272b31);

    // Warm indoor oak plank floor & bright warm interior plaster ceiling
    b.box(0, 0.22, -D / 2, W - 0.3, 0.06, D - 0.3, oak);
    b.box(0, H - 0.28, -D / 2, W - 0.3, 0.12, D - 0.3, 0x3a2e25); // exposed dark timber interior ceiling
    // Interior exposed ceiling beams
    for (let bx = -7.2; bx <= 7.25; bx += 2.4) {
      b.box(bx, H - 0.42, -D / 2, 0.14, 0.2, D - 0.5, oakDark);
    }

    // Solid exterior/interior rear wall (SW, lz = -D) & SE side wall (lx = -W/2)
    b.box(0, H / 2, -D + 0.16, W, H, 0.32, plaster);
    b.box(-W / 2 + 0.18, H / 2, -D / 2, 0.36, H, D, plaster);
    // Warm architectural sandstone/brick corner pilasters framing the glass conservatory
    b.box(-W / 2 + 0.42, H / 2, -0.22, 0.84, H, 0.48, brickAccent);
    b.box(W / 2 - 0.24, H / 2, -D + 0.24, 0.48, H, 0.48, brickAccent);
    // Low perimeter knee wall under side glass & subtle plaster trim
    b.box(0, 0.34, -0.04, W - 0.4, 0.24, 0.18, slate);
    b.box(W / 2 - 0.04, 0.34, -D / 2, 0.18, 0.24, D - 0.4, slate);

    // Architectural Sloped Standing-Seam Roof (authentic Sümer detached pavilion silhouette!)
    // Cantilevered matte-black fascia & warm cedar soffit
    b.box(0.18, H - 0.14, -D / 2 + 0.48, W + 0.9, 0.46, D + 1.15, steel);
    b.box(0.18, H - 0.40, 0.44, W + 0.6, 0.08, 1.05, cedar);
    // Gently pitched dark-anthracite standing-seam roof slopes (ridge along length at lz = -D/2)
    const ridgeH = 1.15;
    const slopeHalfD = D / 2 + 0.65;
    const slopeLen = Math.hypot(slopeHalfD, ridgeH);
    const slopeAng = Math.atan2(ridgeH, slopeHalfD);
    // Front roof slope (+Z)
    b.box(0.18, H + ridgeH * 0.52, -D / 2 + 0.42 + slopeHalfD * 0.5, W + 0.8, 0.14, slopeLen, roofMetal, slopeAng);
    b.box(0.18, H + ridgeH * 0.52 + 0.09, -D / 2 + 0.42 + slopeHalfD * 0.5, W + 0.65, 0.09, slopeLen - 0.22, snow, slopeAng);
    // Rear roof slope (-Z)
    b.box(0.18, H + ridgeH * 0.52, -D / 2 + 0.42 - slopeHalfD * 0.5, W + 0.8, 0.14, slopeLen, roofMetal, -slopeAng);
    b.box(0.18, H + ridgeH * 0.52 + 0.09, -D / 2 + 0.42 - slopeHalfD * 0.5, W + 0.65, 0.09, slopeLen - 0.22, snow, -slopeAng);
    // Standing-seam metal roof ribs & ridge cap
    b.box(0.18, H + ridgeH + 0.08, -D / 2 + 0.42, W + 0.85, 0.16, 0.24, steel);
    for (let sx = -8.2; sx <= 8.5; sx += 1.2) {
      b.box(sx, H + ridgeH * 0.52 + 0.14, -D / 2 + 0.42 + slopeHalfD * 0.5, 0.06, 0.07, slopeLen - 0.1, steelLight, slopeAng);
    }
    // Gable end triangles (filled cleanly with dark vertical steel/wood louvers)
    for (const gx of [-W / 2 - 0.18, W / 2 + 0.52]) {
      b.box(gx, H + 0.36, -D / 2 + 0.42, 0.16, 0.72, D * 0.58, steel);
      b.box(gx, H + 0.78, -D / 2 + 0.42, 0.16, 0.44, D * 0.28, steel);
    }
    // Stainless steel specialty coffee roaster exhaust flue on left roof slope
    b.cyl(-5.8, H + 1.15, -5.2, 0.20, 0.22, 2.2, chrome, 14);
    b.cyl(-5.8, H + 2.30, -5.2, 0.36, 0.16, 0.24, steelLight, 14);

    // Slim architectural black-aluminum glass mullions (leaving center double doors wide open!)
    const frontMullions = [-8.1, -6.2, -4.3, -2.4, -1.05, 1.05, 2.4, 4.3, 6.2, 8.1];
    for (const mx of frontMullions) {
      b.box(mx, 1.98, 0.04, 0.085, 3.44, 0.11, steel);
    }
    b.box(0, 3.66, 0.04, W - 0.4, 0.10, 0.12, steel); // upper transom
    b.box(0, 2.86, 0.04, W - 0.4, 0.06, 0.10, steel); // architectural transom bar
    // Brass double-door pull handles at center entrance
    b.cyl(-0.14, 1.24, 0.12, 0.02, 0.02, 0.58, brass, 8);
    b.cyl(0.14, 1.24, 0.12, 0.02, 0.02, 0.58, brass, 8);

    // Vertical cedar architectural louver accents flanking the pavilion edges
    for (const sx of [-8.38, -8.18, 8.22, 8.42, 8.62]) {
      b.box(sx, 1.98, 0.10, 0.09, 3.38, 0.14, cedar);
    }
    // Çimenova corner glass mullions
    for (const mz of [-0.6, -2.7, -4.8, -6.9, -9.0]) {
      b.box(W / 2 + 0.02, 1.98, mz, 0.11, 3.44, 0.085, steel);
    }
    b.box(W / 2 + 0.02, 2.86, -D / 2, 0.10, 0.06, D - 0.5, steel);

    // =========================================================================
    // 2. REAL 3D INTERIOR: ROASTERY BREW BAR, ESPRESSO MACHINE, ROASTER & SEATING
    // =========================================================================
    // Main Light-Oak & Marble Brew Bar Counter (left-center, clearly visible through front glass!)
    const barZ = -3.45;
    b.box(-3.6, 0.70, barZ, 5.4, 0.94, 0.95, oak);
    // Vertical slatted wood front paneling on brew bar
    for (let sx = -6.15; sx <= -1.0; sx += 0.22) {
      b.box(sx, 0.70, barZ + 0.49, 0.09, 0.88, 0.06, oakDark);
    }
    b.box(-3.6, 1.20, barZ, 5.56, 0.08, 1.06, marble); // crisp marble counter top

    // Matte-Black 2-Group La Marzocco Style Espresso Machine on Brew Bar!
    b.box(-4.6, 1.54, barZ - 0.04, 0.96, 0.58, 0.56, steel);
    b.box(-4.6, 1.48, barZ + 0.25, 0.82, 0.18, 0.08, chrome); // chrome front panel
    b.cyl(-4.85, 1.38, barZ + 0.28, 0.055, 0.045, 0.12, chrome, 8); // group head 1
    b.cyl(-4.35, 1.38, barZ + 0.28, 0.055, 0.045, 0.12, chrome, 8); // group head 2
    for (let ci = 0; ci < 5; ci++) {
      b.cyl(-4.95 + ci * 0.17, 1.89, barZ - 0.04, 0.048, 0.04, 0.10, cupWhite, 8); // warm cups on top
    }
    // Coffee grinder with glass bean hopper next to espresso machine
    b.box(-3.75, 1.42, barZ - 0.02, 0.24, 0.36, 0.30, steelLight);
    b.cyl(-3.75, 1.72, barZ - 0.02, 0.12, 0.06, 0.26, 0x4b2f1c, 10);

    // Wooden V60 Pour-Over Dripper Bar (center of counter!)
    b.box(-2.85, 1.28, barZ + 0.12, 0.96, 0.06, 0.28, oakDark);
    for (const vx of [-3.15, -2.85, -2.55]) {
      b.cyl(vx, 1.42, barZ + 0.12, 0.065, 0.075, 0.18, 0x3b2314, 10); // glass server
      b.add(new THREE.ConeGeometry(0.08, 0.12, 10), cupWhite, vx, 1.56, barZ + 0.12, Math.PI); // ceramic V60 cone
    }

    // Illuminated Glass Pastry Display Case on right side of brew bar (cheesecakes & brownies!)
    b.box(-1.62, 1.50, barZ + 0.04, 1.26, 0.52, 0.64, 0xd8c8ae);
    b.box(-1.62, 1.76, barZ + 0.04, 1.28, 0.04, 0.66, steel);
    b.cyl(-1.92, 1.36, barZ + 0.12, 0.16, 0.16, 0.12, 0xf2c97a, 12); // süt reçelli cheesecake!
    b.box(-1.55, 1.34, barZ + 0.12, 0.26, 0.09, 0.22, 0x4b2919); // brownie tray
    b.cyl(-1.24, 1.34, barZ + 0.12, 0.11, 0.11, 0.06, 0xb87b42, 10); // cookies

    // Back-Wall Coffee Roastery Shelving & Retail Bean Bags (lz = -6.2)
    b.box(-3.6, 0.68, -6.15, 5.6, 0.90, 0.65, oakDark);
    b.box(-3.6, 1.15, -6.15, 5.7, 0.07, 0.72, oak);
    for (const sy of [1.65, 2.15, 2.65]) {
      b.box(-3.6, sy, -6.32, 4.8, 0.06, 0.34, oak);
      for (let bi = 0; bi < 10; bi++) {
        const bx = -5.7 + bi * 0.46;
        const bagCol = [0x1c1e22, 0xe8dfd0, 0xb87742, 0x264b46][bi % 4];
        b.box(bx, sy + 0.16, -6.30, 0.16, 0.26, 0.12, bagCol);
      }
    }

    // Specialty Drum Coffee Roaster Machine in the left roastery corner!
    b.box(-7.2, 0.85, -4.6, 1.35, 1.25, 1.75, 0x24282f);
    b.cyl(-7.2, 1.52, -4.5, 0.46, 0.46, 1.25, 0x1a1d22, 14, Math.PI / 2); // roaster drum
    b.cyl(-7.2, 1.15, -3.55, 0.56, 0.54, 0.24, brass, 14); // brass cooling tray
    b.cyl(-7.2, 2.85, -5.0, 0.16, 0.18, 2.35, chrome, 10); // interior exhaust stack

    // Barista standing behind the brew bar preparing evening espresso!
    b.cyl(-3.3, 1.05, -4.35, 0.17, 0.20, 0.76, 0x1b1d21, 10); // black apron torso
    b.cyl(-3.3, 1.56, -4.35, 0.14, 0.14, 0.26, 0xc99679, 10); // head
    b.cyl(-3.3, 1.68, -4.35, 0.15, 0.15, 0.12, 0x2a221d, 10); // cap/hair

    // Indoor Oak Seating Area & Window Banquette (right wing, lx: +1.8 .. +7.8, visible through glass!)
    b.box(4.8, 0.48, -1.15, 5.2, 0.12, 0.56, oak); // window-side bench
    b.box(4.8, 0.58, -1.15, 5.0, 0.10, 0.48, cushion);
    for (const [ix, iz] of [[2.8, -2.35], [4.9, -2.35], [7.0, -2.35], [3.8, -5.1], [6.4, -5.1]] as [number, number][]) {
      b.cyl(ix, 0.82, iz, 0.52, 0.52, 0.06, oak, 14);
      b.cyl(ix, 0.52, iz, 0.05, 0.05, 0.60, steel, 8);
      b.cyl(ix - 0.14, 0.90, iz + 0.08, 0.05, 0.04, 0.10, cupWhite, 8);
      b.cyl(ix + 0.14, 0.90, iz - 0.06, 0.05, 0.04, 0.10, cupWhite, 8);
      // Indoor chairs
      for (const s of [-1, 1]) {
        b.box(ix + s * 0.72, 0.52, iz, 0.42, 0.05, 0.42, oak);
        b.box(ix + s * 0.90, 0.76, iz, 0.05, 0.44, 0.40, oak);
      }
    }
    // Seated indoor guests visible through the warm transparent glass!
    for (const [gx, gz, coat] of [[2.8, -1.15, 0x3b4d3e], [4.9, -1.15, 0x6b2737], [6.4, -4.3, 0x2a3c54]] as [number, number, number][]) {
      b.cyl(gx, 0.94, gz, 0.16, 0.20, 0.58, coat, 10);
      b.add(new THREE.SphereGeometry(0.14, 10, 8), 0xc99679, gx, 1.38, gz);
      b.add(new THREE.SphereGeometry(0.145, 10, 6), 0x26201c, gx, 1.44, gz, 1, 0.75, 1);
    }

    // 8 Industrial Conical Matte-Black Hanging Pendant Lamps inside the café!
    const indoorLampSpots: [number, number][] = [
      [-5.2, -3.4], [-3.5, -3.4], [-1.8, -3.4],
      [2.6, -2.2], [4.9, -2.2], [7.0, -2.2],
      [3.8, -5.0], [6.4, -5.0],
    ];
    for (const [lx, lz] of indoorLampSpots) {
      b.cyl(lx, 3.15, lz, 0.015, 0.015, 1.15, steel, 6); // cord
      b.add(new THREE.ConeGeometry(0.22, 0.18, 12), steel, lx, 2.54, lz); // conical matte-black shade
    }

    // =========================================================================
    // 3. FRONT WINTER GARDEN TERRACE (5.4m deep, well clear of Muhsin Ertuğrul Sk.)
    // =========================================================================
    // Cedar plank deck & light travertine flagstone entry pathway
    b.box(0, 0.055, 2.72, W - 0.3, 0.11, 5.28, deckWood);
    for (let px = -7.8; px <= 7.8; px += 0.95) {
      b.box(px, 0.112, 2.72, 0.03, 0.01, 5.2, 0x4c301c); // subtle deck plank grooves
    }
    b.box(0, 0.08, 2.95, 2.65, 0.075, 5.75, 0xb2aba0); // stone walkway to entrance
    for (let pz = 0.6; pz <= 5.4; pz += 0.95) {
      b.box(0, 0.12, pz, 2.62, 0.012, 0.04, 0x847e75); // paver joints
    }

    // Sleek Architectural Black-Steel & Cedar Garden Pergola
    const pergolaPosts: [number, number][] = [
      [-8.0, 0.55], [-4.2, 0.55], [-1.75, 0.55], [1.75, 0.55], [4.2, 0.55], [8.0, 0.55],
      [-8.0, 4.78], [-4.2, 4.78], [-1.75, 4.78], [1.75, 4.78], [4.2, 4.78], [8.0, 4.78],
    ];
    for (const [px, pz] of pergolaPosts) {
      b.box(px, 1.55, pz, 0.11, 2.98, 0.11, steel);
    }
    b.box(0, 3.04, 4.78, 16.15, 0.13, 0.13, steel);
    b.box(0, 3.04, 0.55, 16.15, 0.13, 0.13, steel);
    b.box(-8.0, 3.04, 2.66, 0.13, 0.13, 4.35, steel);
    b.box(8.0, 3.04, 2.66, 0.13, 0.13, 4.35, steel);
    // Warm cedar pergola louvers overhead
    for (let rx = -7.6; rx <= 7.65; rx += 0.78) {
      b.box(rx, 3.12, 2.66, 0.065, 0.11, 4.38, cedar);
      if (Math.abs(rx) > 1.8) {
        b.box(rx, 3.19, 2.66, 0.055, 0.035, 4.2, snow);
      }
    }

    // Refined Architectural Perimeter Planter Walls & Trimmed Layered Boxwood Hedges (NO green egg blobs!)
    for (const side of [-1, 1]) {
      // Front cedar & anthracite planter wall along Muhsin Ertuğrul Sk.
      b.box(side * 5.05, 0.36, 5.26, 6.4, 0.62, 0.50, slate);
      b.box(side * 5.05, 0.38, 5.26, 6.16, 0.44, 0.54, cedar);
      b.box(side * 5.05, 0.69, 5.26, 6.46, 0.06, 0.54, steel); // crisp coping trim
      // Structured rectangular architectural boxwood hedge with layered snow dusting
      b.box(side * 5.05, 0.90, 5.26, 6.08, 0.38, 0.36, hedgeDark);
      b.box(side * 5.05, 0.98, 5.26, 5.96, 0.24, 0.40, hedgeMid);
      b.box(side * 5.05, 1.11, 5.26, 5.88, 0.06, 0.34, snow);

      // Side terrace planter wall + boxwood hedge
      b.box(side * 8.45, 0.36, 2.75, 0.50, 0.62, 4.75, slate);
      b.box(side * 8.45, 0.38, 2.75, 0.54, 0.44, 4.50, cedar);
      b.box(side * 8.45, 0.90, 2.75, 0.36, 0.38, 4.45, hedgeDark);
      b.box(side * 8.45, 1.11, 2.75, 0.34, 0.06, 4.35, snow);
    }

    // 4 Sculpted Ornamental Winter Birch / Olive Trees in Matte-Black Corner Planters
    const treeSpots: [number, number][] = [[-7.45, 4.45], [-2.15, 4.45], [2.15, 4.45], [7.45, 4.45]];
    for (const [tx, tz] of treeSpots) {
      b.box(tx, 0.36, tz, 0.66, 0.56, 0.66, steel);
      b.box(tx, 0.66, tz, 0.58, 0.06, 0.58, snow);
      // Slender forked winter birch trunks & fine branches
      b.cyl(tx, 1.38, tz, 0.045, 0.065, 1.52, birchBark, 8);
      b.cyl(tx - 0.14, 2.15, tz + 0.08, 0.022, 0.036, 0.85, birchBark, 6, 0.18, 0, 0.34);
      b.cyl(tx + 0.15, 2.22, tz - 0.06, 0.020, 0.034, 0.88, birchBark, 6, -0.14, 0, -0.32);
      b.cyl(tx + 0.04, 2.35, tz + 0.12, 0.018, 0.028, 0.72, birchBark, 6, 0.28, 0, -0.10);
      // Delicate snow-dusted winter twigs / sparse olive foliage puffs
      for (const [ox, oy, oz] of [[-0.24, 2.48, 0.12], [0.24, 2.54, -0.10], [0.02, 2.66, 0.16], [-0.08, 2.34, -0.14]]) {
        b.add(new THREE.DodecahedronGeometry(0.18, 0), hedgeMid, tx + ox, oy, tz + oz);
        b.add(new THREE.DodecahedronGeometry(0.13, 0), snow, tx + ox, oy + 0.09, tz + oz);
      }
    }

    // Low Pathway Bollard Lantern Posts flanking the stone entry walk
    for (const [bx, bz] of [[-1.52, 5.18], [1.52, 5.18], [-1.52, 2.45], [1.52, 2.45]] as [number, number][]) {
      b.box(bx, 0.42, bz, 0.13, 0.68, 0.13, steel);
      b.box(bx, 0.80, bz, 0.16, 0.05, 0.16, steel);
    }

    // Outdoor Window-Side Cushioned Oak Benches & 6 Bistro Tables with Steaming Coffee & Table Lanterns
    for (const bx of [-5.2, 5.2]) {
      b.box(bx, 0.45, 0.82, 3.8, 0.09, 0.56, oak);
      b.box(bx, 0.54, 0.82, 3.6, 0.09, 0.48, cushion);
      b.box(bx, 0.24, 0.82, 3.5, 0.40, 0.42, steel);
    }
    const tableSpots: [number, number][] = [
      [-6.3, 2.15], [-4.1, 2.15], [-5.2, 3.72],
      [4.1, 2.15], [6.3, 2.15], [5.2, 3.72],
    ];
    for (const [tx, tz] of tableSpots) {
      b.cyl(tx, 0.78, tz, 0.46, 0.46, 0.055, oak, 16);
      b.cyl(tx, 0.43, tz, 0.04, 0.04, 0.68, steel, 8);
      b.cyl(tx, 0.11, tz, 0.26, 0.28, 0.04, steel, 10);
      // Coffee cups, black '78 takeaway cup, cheesecake plate
      b.cyl(tx - 0.15, 0.86, tz + 0.09, 0.05, 0.038, 0.10, cupWhite, 8);
      b.cyl(tx + 0.16, 0.87, tz - 0.08, 0.048, 0.038, 0.12, steel, 8);
      b.cyl(tx + 0.02, 0.82, tz - 0.18, 0.10, 0.08, 0.022, marble, 10);
      // Modern slim metal & oak bistro chairs
      for (const side of [-1, 1]) {
        const cx = tx + side * 0.66;
        b.box(cx, 0.46, tz, 0.40, 0.045, 0.40, oak);
        b.box(cx + side * 0.17, 0.70, tz, 0.045, 0.42, 0.38, oak);
        for (const lx of [-0.15, 0.15]) {
          for (const lz of [-0.15, 0.15]) {
            b.box(cx + lx, 0.25, tz + lz, 0.032, 0.40, 0.032, steel);
          }
        }
      }
    }

    // 2 High-End Turkish Pyramid Glass-Tube Flame Patio Heaters (matte-black pyramid cage + chrome hood!)
    const heaterSpots: [number, number][] = [[-2.75, 2.85], [2.75, 2.85]];
    for (const [hx, hz] of heaterSpots) {
      b.box(hx, 0.46, hz, 0.56, 0.74, 0.56, steel); // lower propane housing
      b.box(hx, 0.84, hz, 0.60, 0.05, 0.60, steelLight);
      // 4 angled pyramid corner struts up to reflector hood
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        b.box(hx + sx * 0.21, 1.56, hz + sz * 0.21, 0.032, 1.44, 0.032, steel, -sz * 0.08, 0, sx * 0.08);
      }
      b.box(hx, 2.30, hz, 0.64, 0.06, 0.64, chrome); // polished steel heat reflector top
    }

    // Freestanding Corner Totem Frame at Muhsin Ertuğrul / Çimenova corner
    const totemX = 8.55;
    const totemZ = 5.22;
    b.box(totemX, 1.45, totemZ, 0.94, 2.72, 0.16, steel);

    const archGeo = b.finish();
    const archMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.68,
      metalness: 0.18,
    });
    const archMesh = new THREE.Mesh(archGeo, archMat);
    archMesh.castShadow = true;
    archMesh.receiveShadow = true;
    this.group.add(archMesh);
    this.disposables.push(archGeo, archMat);

    // =========================================================================
    // 4. INTERIOR TEXTURED BRICK BACK WALL, MENU BOARD & TRANSPARENT GLASS PANES
    // =========================================================================
    const brickTex = createBrickWallTexture();
    const brickMat = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.88 });
    const backBrickGeo = new THREE.PlaneGeometry(W - 0.9, H - 0.5);
    const backBrick = new THREE.Mesh(backBrickGeo, brickMat);
    backBrick.position.set(0, H / 2, -D + 0.34);
    this.group.add(backBrick);

    const menuTex = createInteriorMenuTexture();
    this.menuMat = new THREE.MeshStandardMaterial({
      map: menuTex,
      emissive: 0xffe4b2,
      emissiveMap: menuTex,
      emissiveIntensity: 0.72,
      roughness: 0.35,
    });
    const menuGeo = new THREE.PlaneGeometry(4.2, 1.82);
    const menuMesh = new THREE.Mesh(menuGeo, this.menuMat);
    menuMesh.position.set(-3.6, 2.58, -6.58);
    this.group.add(menuMesh);

    // Real Semi-Transparent Reflective Architectural Glass Curtain Walls!
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xdaf0ff,
      transparent: true,
      opacity: 0.22,
      roughness: 0.08,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      depthWrite: false,
    });
    const frontGlassGeo = new THREE.PlaneGeometry(W - 0.6, 3.24);
    const frontGlass = new THREE.Mesh(frontGlassGeo, glassMat);
    frontGlass.position.set(0, 2.02, 0.04);
    this.group.add(frontGlass);

    const sideGlassGeo = new THREE.PlaneGeometry(D - 0.7, 3.24);
    const sideGlass = new THREE.Mesh(sideGlassGeo, glassMat);
    sideGlass.position.set(W / 2 + 0.02, 2.02, -D / 2);
    sideGlass.rotation.y = Math.PI / 2;
    this.group.add(sideGlass);

    // Crisp Etched Glass '78 Door Decal & AÇIK Badge on Center Glass Door
    const decalTex = createDoorDecalTexture();
    const decalMat = new THREE.MeshBasicMaterial({
      map: decalTex,
      transparent: true,
      depthWrite: false,
    });
    const decalGeo = new THREE.PlaneGeometry(1.42, 1.42);
    const decalMesh = new THREE.Mesh(decalGeo, decalMat);
    decalMesh.position.set(0, 1.82, 0.08);
    this.group.add(decalMesh);

    this.disposables.push(
      brickTex, brickMat, backBrickGeo, menuTex, this.menuMat, menuGeo,
      glassMat, frontGlassGeo, sideGlassGeo, decalTex, decalMat, decalGeo,
    );

    // =========================================================================
    // 5. ULTRA-CRISP 2048px BACKLIT '78 COFFEE SIGNAGE, TOTEM & CHALKBOARD
    // =========================================================================
    const signTex = createMainSignTexture();
    this.signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: 0xfff3de,
      emissiveMap: signTex,
      emissiveIntensity: 0.85,
      roughness: 0.26,
    });
    const steelMat = new THREE.MeshStandardMaterial({ color: steel, roughness: 0.38, metalness: 0.68 });
    const signBackGeo = new THREE.BoxGeometry(6.6, 1.38, 0.22);
    const signFaceGeo = new THREE.PlaneGeometry(6.42, 1.28);
    const signBack = new THREE.Mesh(signBackGeo, steelMat);
    signBack.position.set(0, H + 0.14, 0.94);
    signBack.castShadow = true;
    this.group.add(signBack);
    const signFace = new THREE.Mesh(signFaceGeo, this.signMat);
    signFace.position.set(0, H + 0.14, 1.06);
    this.group.add(signFace);

    const sideSignGeo = new THREE.PlaneGeometry(4.4, 0.88);
    const sideSign = new THREE.Mesh(sideSignGeo, this.signMat);
    sideSign.position.set(W / 2 + 0.65, H - 0.14, -D / 2 + 0.45);
    sideSign.rotation.y = Math.PI / 2;
    this.group.add(sideSign);

    const totemTex = createTotemSignTexture();
    const totemMat = new THREE.MeshStandardMaterial({
      map: totemTex,
      emissive: 0xfff0d4,
      emissiveMap: totemTex,
      emissiveIntensity: 0.75,
      roughness: 0.28,
    });
    const totemFaceGeo = new THREE.PlaneGeometry(0.84, 1.24);
    const tf1 = new THREE.Mesh(totemFaceGeo, totemMat);
    tf1.position.set(totemX, 2.08, totemZ + 0.09);
    this.group.add(tf1);
    const tf2 = new THREE.Mesh(totemFaceGeo, totemMat);
    tf2.position.set(totemX, 2.08, totemZ - 0.09);
    tf2.rotation.y = Math.PI;
    this.group.add(tf2);

    const chalkTex = createChalkboardTexture();
    const chalkMat = new THREE.MeshStandardMaterial({
      map: chalkTex,
      emissive: 0xffe4b2,
      emissiveMap: chalkTex,
      emissiveIntensity: 0.28,
      roughness: 0.78,
    });
    const chalkGeo = new THREE.BoxGeometry(0.74, 1.06, 0.07);
    const chalkGroup = new THREE.Group();
    chalkGroup.position.set(1.88, 0.54, 5.52);
    chalkGroup.rotation.y = -0.26;
    const cb1 = new THREE.Mesh(chalkGeo, chalkMat);
    cb1.rotation.x = -0.15;
    cb1.castShadow = true;
    chalkGroup.add(cb1);
    const cb2 = new THREE.Mesh(chalkGeo, steelMat);
    cb2.position.z = -0.22;
    cb2.rotation.x = 0.15;
    chalkGroup.add(cb2);
    this.group.add(chalkGroup);

    this.disposables.push(
      signTex, this.signMat, steelMat, signBackGeo, signFaceGeo, sideSignGeo,
      totemTex, totemMat, totemFaceGeo, chalkTex, chalkMat, chalkGeo,
    );

    // =========================================================================
    // 6. DELICATE GLOWING FAIRY STRING LIGHTS, INDOOR PENDANT BULBS, TABLE CANDLES & PYRAMID FLAMES
    // =========================================================================
    this.bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff2cc,
      emissive: 0xffb347,
      emissiveIntensity: 3.6,
      roughness: 0.12,
    });
    this.interiorLightMat = new THREE.MeshStandardMaterial({
      color: 0xfff5d8,
      emissive: 0xffc668,
      emissiveIntensity: 4.0,
      roughness: 0.15,
    });
    this.flameMat = new THREE.MeshStandardMaterial({
      color: 0xff9a38,
      emissive: 0xff5a12,
      emissiveIntensity: 4.5,
      roughness: 0.15,
    });

    const bulbGeo = new THREE.SphereGeometry(0.042, 7, 6);
    const bulbPositions: [number, number, number][] = [];
    // 3 crisscrossing festoon rows under the pergola
    for (const rowZ of [1.45, 2.70, 3.95]) {
      for (let i = 0; i < 16; i++) {
        const t = i / 15;
        const bx = -7.6 + t * 15.2;
        const sag = Math.sin(((t * 4) % 1) * Math.PI) * 0.15;
        bulbPositions.push([bx, 2.94 - sag, rowZ]);
      }
    }
    // 4 pathway bollard lantern cores
    for (const [bx, bz] of [[-1.52, 5.18], [1.52, 5.18], [-1.52, 2.45], [1.52, 2.45]] as [number, number][]) {
      bulbPositions.push([bx, 0.72, bz]);
    }
    // 6 warm glowing table candle lanterns
    for (const [tx, tz] of tableSpots) {
      bulbPositions.push([tx, 0.87, tz]);
    }
    const bulbs = new THREE.InstancedMesh(bulbGeo, this.bulbMat, bulbPositions.length);
    const dummy = new THREE.Object3D();
    bulbPositions.forEach(([bx, by, bz], idx) => {
      dummy.position.set(bx, by, bz);
      dummy.updateMatrix();
      bulbs.setMatrixAt(idx, dummy.matrix);
    });
    bulbs.instanceMatrix.needsUpdate = true;
    this.group.add(bulbs);

    // Indoor hanging pendant bulbs + glowing soft halo sprites
    const haloTex = createWarmHaloTexture();
    const haloMat = new THREE.SpriteMaterial({
      map: haloTex,
      color: 0xffcb78,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const inBulbGeo = new THREE.SphereGeometry(0.075, 8, 6);
    for (const [lx, lz] of indoorLampSpots) {
      const ib = new THREE.Mesh(inBulbGeo, this.interiorLightMat);
      ib.position.set(lx, 2.42, lz);
      this.group.add(ib);
      const sp = new THREE.Sprite(haloMat);
      sp.position.set(lx, 2.40, lz);
      sp.scale.set(0.85, 0.85, 1);
      this.group.add(sp);
    }
    // Soft warm glow halos on select outdoor fairy bulbs & heaters for dreamy bokeh warmth
    for (let i = 0; i < bulbPositions.length; i += 3) {
      const [bx, by, bz] = bulbPositions[i];
      const sp = new THREE.Sprite(haloMat);
      sp.position.set(bx, by, bz);
      sp.scale.set(0.42, 0.42, 1);
      this.group.add(sp);
    }

    // Recessed warm soffit downlights under the front eave
    const stripGeo = new THREE.BoxGeometry(W - 0.5, 0.04, 0.07);
    const strip = new THREE.Mesh(stripGeo, this.bulbMat);
    strip.position.set(0, H - 0.44, 0.52);
    this.group.add(strip);

    // Pyramid Patio Heater glowing vertical flame tubes
    const flameGeo = new THREE.CylinderGeometry(0.065, 0.085, 1.18, 10);
    for (const [hx, hz] of heaterSpots) {
      const flame = new THREE.Mesh(flameGeo, this.flameMat);
      flame.position.set(hx, 1.48, hz);
      this.group.add(flame);
      const sp = new THREE.Sprite(haloMat);
      sp.position.set(hx, 1.68, hz);
      sp.scale.set(1.15, 1.45, 1);
      this.group.add(sp);
    }

    this.disposables.push(
      this.bulbMat, this.interiorLightMat, this.flameMat,
      bulbGeo, inBulbGeo, stripGeo, flameGeo, haloTex, haloMat,
    );

    // =========================================================================
    // 7. ANIMATED EVENING COFFEE GUESTS & RISING COFFEE / ROASTER STEAM
    // =========================================================================
    const headGeo = new THREE.SphereGeometry(0.145, 12, 10);
    const hatGeo = new THREE.SphereGeometry(0.155, 12, 8);
    const torsoGeo = new THREE.CylinderGeometry(0.165, 0.22, 0.72, 12);
    const legGeo = new THREE.CylinderGeometry(0.065, 0.058, 0.66, 8);
    const armGeo = new THREE.CylinderGeometry(0.052, 0.048, 0.54, 8);
    const scarfGeo = new THREE.TorusGeometry(0.12, 0.042, 6, 14);
    const cupGeo = new THREE.CylinderGeometry(0.045, 0.036, 0.11, 8);
    const shadowGeo = new THREE.PlaneGeometry(0.85, 0.85);
    shadowGeo.rotateX(-Math.PI / 2);

    const skinMat = new THREE.MeshStandardMaterial({ color: 0xc99679, roughness: 0.68 });
    const legMat = new THREE.MeshStandardMaterial({ color: 0x1e242e, roughness: 0.86 });
    const cupMat = new THREE.MeshStandardMaterial({ color: cupWhite, roughness: 0.3 });
    const shadowMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const coatMats = COATS.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.82 }));
    const scarfMats = SCARVES.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }));

    this.disposables.push(
      headGeo, hatGeo, torsoGeo, legGeo, armGeo, scarfGeo, cupGeo, shadowGeo,
      skinMat, legMat, cupMat, shadowMat, ...coatMats, ...scarfMats,
    );

    const guestSpecs: { x: number; z: number; yaw: number; chatter: boolean; hasCup: boolean }[] = [
      { x: -3.45, z: 2.95, yaw: Math.PI * 0.42, chatter: true, hasCup: true },
      { x: -2.15, z: 3.32, yaw: -Math.PI * 0.62, chatter: true, hasCup: true },
      { x: 3.45, z: 2.95, yaw: -Math.PI * 0.44, chatter: true, hasCup: true },
      { x: 2.22, z: 3.38, yaw: Math.PI * 0.58, chatter: true, hasCup: true },
      { x: -0.95, z: 1.55, yaw: Math.PI * 0.92, chatter: false, hasCup: false },
      { x: 5.95, z: 3.65, yaw: -Math.PI * 0.55, chatter: true, hasCup: true },
      { x: -5.95, z: 3.65, yaw: Math.PI * 0.52, chatter: true, hasCup: true },
    ];

    guestSpecs.forEach((spec, idx) => {
      const person = new THREE.Group();
      const sc = 0.93 + ((idx * 29) % 13) * 0.011;
      person.position.set(spec.x, 0.11, spec.z);
      person.rotation.y = spec.yaw;
      person.scale.setScalar(sc);

      const coatMat = coatMats[idx % coatMats.length];
      const scarfMat = scarfMats[idx % scarfMats.length];

      for (const sx of [-0.095, 0.095]) {
        const leg = new THREE.Mesh(legGeo, legMat);
        leg.position.set(sx, 0.34, 0);
        leg.castShadow = true;
        person.add(leg);
      }
      const torso = new THREE.Mesh(torsoGeo, coatMat);
      torso.position.y = 0.98;
      torso.castShadow = true;
      person.add(torso);

      const scarf = new THREE.Mesh(scarfGeo, scarfMat);
      scarf.position.y = 1.35;
      scarf.rotation.x = Math.PI / 2;
      person.add(scarf);

      const leftArm = new THREE.Mesh(armGeo, coatMat);
      leftArm.position.set(-0.23, 1.02, 0.04);
      leftArm.rotation.x = -0.24;
      leftArm.castShadow = true;
      person.add(leftArm);

      const rightArm = new THREE.Mesh(armGeo, coatMat);
      rightArm.position.set(0.23, 1.02, 0.06);
      rightArm.rotation.x = spec.hasCup ? -0.78 : -0.24;
      rightArm.castShadow = true;
      person.add(rightArm);

      if (spec.hasCup) {
        const cup = new THREE.Mesh(cupGeo, cupMat);
        cup.position.set(0.23, 0.92, 0.30);
        person.add(cup);
      }

      const headGroup = new THREE.Group();
      headGroup.position.y = 1.54;
      const head = new THREE.Mesh(headGeo, skinMat);
      head.castShadow = true;
      headGroup.add(head);
      const hat = new THREE.Mesh(hatGeo, idx % 2 === 0 ? scarfMat : legMat);
      hat.position.y = 0.08;
      hat.scale.set(1.02, 0.72, 1.02);
      headGroup.add(hat);
      person.add(headGroup);

      const sh = new THREE.Mesh(shadowGeo, shadowMat);
      sh.position.y = 0.02;
      person.add(sh);

      this.group.add(person);
      this.guests.push({
        root: person,
        head: headGroup,
        leftArm,
        rightArm,
        baseYaw: spec.yaw,
        phase: idx * 1.43,
        chatter: spec.chatter,
      });
    });

    // Gentle rising coffee cup & roastery stack steam wisps
    const steamGeo = new THREE.SphereGeometry(0.16, 7, 5);
    const steamMat = new THREE.MeshBasicMaterial({
      color: 0xfff5e8,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    });
    this.disposables.push(steamGeo, steamMat);

    const steamSources: [number, number, number, number][] = [
      [-4.1, 0.96, 2.15, 1.0],
      [4.1, 0.96, 2.15, 1.0],
      [5.2, 0.96, 3.72, 0.95],
      [-5.8, H + 2.42, -5.2, 2.8],
      [-5.8, H + 2.42, -5.2, 2.8],
    ];
    steamSources.forEach(([sx, sy, sz, sh], idx) => {
      const puff = new THREE.Mesh(steamGeo, steamMat);
      puff.position.set(sx, sy, sz);
      this.group.add(puff);
      this.wisps.push({ mesh: puff, baseX: sx, baseY: sy, baseZ: sz, phase: idx * 0.42, height: sh });
    });

    // =========================================================================
    // 8. 3 WARM AMBER POINT LIGHTS (Interior Brew Bar + Left & Right Winter Garden)
    // =========================================================================
    const lightPositions: [number, number, number, number][] = [
      [0.0, 3.15, -2.6, 22],   // Warm glowing interior roastery light pouring out through glass!
      [-4.0, 2.78, 2.85, 24],  // Left winter garden pergola glow
      [4.0, 2.78, 2.85, 24],   // Right winter garden pergola glow
    ];
    for (const [lx, ly, lz, dist] of lightPositions) {
      const pl = new THREE.PointLight(0xffb454, 22, dist, 1.3);
      pl.position.set(lx, ly, lz);
      pl.visible = false;
      this.group.add(pl);
      this.lights.push(pl);
    }

    scene.add(this.group);
  }

  update(clock: number, playerX: number, playerZ: number, evening: boolean) {
    const dist = Math.hypot(SUMER_78_ANCHOR.x - playerX, SUMER_78_ANCHOR.z - playerZ);
    const active = dist < 85;
    const baseIntensity = evening ? 38 : 16;
    this.lights.forEach((pl, idx) => {
      pl.visible = active;
      if (active) {
        const boost = idx === 0 ? 1.25 : 1.0;
        pl.intensity = baseIntensity * boost + Math.sin(clock * 2.1 + idx) * 1.4;
      }
    });

    this.bulbMat.emissiveIntensity = (evening ? 4.6 : 2.8) + Math.sin(clock * 2.5) * 0.25;
    this.interiorLightMat.emissiveIntensity = evening ? 4.8 : 3.0;
    this.flameMat.emissiveIntensity = (evening ? 5.2 : 3.4) + Math.sin(clock * 6.5) * 0.55;
    this.signMat.emissiveIntensity = evening ? 1.05 : 0.68;
    this.menuMat.emissiveIntensity = evening ? 0.92 : 0.55;

    if (!active) return;

    for (const g of this.guests) {
      const t = clock + g.phase;
      g.head.rotation.y = Math.sin(t * (g.chatter ? 1.3 : 0.7)) * (g.chatter ? 0.34 : 0.22);
      g.head.rotation.x = Math.sin(t * 1.8) * 0.07;
      g.root.rotation.y = g.baseYaw + Math.sin(t * 0.5) * 0.05;
      const gesture = g.chatter ? Math.sin(t * 2.2) * 0.16 : Math.sin(t * 1.0) * 0.05;
      g.leftArm.rotation.x = -0.24 + gesture;
    }

    for (const w of this.wisps) {
      const cycle = ((clock * 0.36 + w.phase) % 1 + 1) % 1;
      w.mesh.position.set(
        w.baseX + Math.sin(clock * 1.1 + w.phase * 6) * 0.16 + cycle * 0.22,
        w.baseY + cycle * w.height,
        w.baseZ + cycle * 0.14,
      );
      const sc = 0.38 + cycle * (w.height > 2 ? 1.8 : 0.72);
      w.mesh.scale.setScalar(sc);
      w.mesh.visible = cycle < 0.92;
    }
  }

  dispose() {
    this.scene.remove(this.group);
    for (const d of this.disposables) d.dispose();
  }
}
