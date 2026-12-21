import * as THREE from 'three';
import type { MapData } from './MapData';
import { terrainSampler } from './Terrain';

export type SkyTargetId = 'moon' | 'saturn' | 'jupiter' | 'orion';

// All primary celestial targets sit at 40°–52° altitude so they clear downtown Eskişehir rooftops
const MOON_RAW = new THREE.Vector3(0.28, 0.72, -0.64).normalize();
const SATURN_RAW = new THREE.Vector3(-0.34, 0.68, -0.65).normalize();
const JUPITER_RAW = new THREE.Vector3(0.62, 0.65, -0.44).normalize();
const ORION_RAW = new THREE.Vector3(-0.06, 0.71, -0.70).normalize();

export const MOON_DIR: readonly [number, number, number] = [MOON_RAW.x, MOON_RAW.y, MOON_RAW.z];

export function targetAngles(id: SkyTargetId): { yaw: number; pitch: number } {
  const v =
    id === 'saturn' ? SATURN_RAW :
    id === 'jupiter' ? JUPITER_RAW :
    id === 'orion' ? ORION_RAW :
    MOON_RAW;
  const horiz = Math.hypot(v.x, v.z);
  return {
    yaw: Math.atan2(v.x, -v.z),
    pitch: v.y / Math.max(0.001, horiz),
  };
}

interface SkyTarget {
  id: SkyTargetId | 'sirius' | 'pleiades';
  name: string;
  sub: string;
  dir: THREE.Vector3;
  radiusDeg: number;
}

const SIRIUS_RAW = new THREE.Vector3(0.05, 0.56, -0.83).normalize();
const PLEIADES_RAW = new THREE.Vector3(0.46, 0.78, -0.42).normalize();

const SKY_TARGETS: SkyTarget[] = [
  { id: 'moon', name: 'AY · KIŞ DOLUNAYI', sub: '384.400 km · MARE TRANQUILLITATIS & TYCHO', dir: MOON_RAW, radiusDeg: 7.5 },
  { id: 'saturn', name: 'SATÜRN · HALKALI GEZEGEN', sub: '1.4 MİLYAR km · CASSİNİ BÖLÜMÜ', dir: SATURN_RAW, radiusDeg: 7.5 },
  { id: 'jupiter', name: 'JÜPİTER · GAZ DEVİ', sub: '630 MİLYON km · BÜYÜK KIRMIZI LEKE & 4 UYDU', dir: JUPITER_RAW, radiusDeg: 7.5 },
  { id: 'orion', name: 'ORİON TAKIMYILDIZI', sub: 'BETELGEUSE · RİGEL · ORİON KUŞAĞI', dir: ORION_RAW, radiusDeg: 11 },
  { id: 'sirius', name: 'SİRİUS · AKYILDIZ', sub: '8.6 IŞIK YILI · EN PARLAK YILDIZ', dir: SIRIUS_RAW, radiusDeg: 7 },
  { id: 'pleiades', name: 'ÜLKER (PLEİADES)', sub: '444 IŞIK YILI · YEDİ KIZ KARDEŞ', dir: PLEIADES_RAW, radiusDeg: 8 },
];

export function describeSkyTarget(yaw: number, pitch: number): { name: string; sub: string; azDeg: number; altDeg: number } {
  const look = new THREE.Vector3(Math.sin(yaw), pitch, -Math.cos(yaw)).normalize();
  const azDeg = ((Math.atan2(look.x, -look.z) * 180) / Math.PI + 360) % 360;
  const altDeg = Math.round((Math.asin(Math.max(-1, Math.min(1, look.y))) * 180) / Math.PI);

  for (const t of SKY_TARGETS) {
    const angleDeg = (Math.acos(Math.max(-1, Math.min(1, look.dot(t.dir)))) * 180) / Math.PI;
    if (angleDeg <= t.radiusDeg) {
      return { name: t.name, sub: t.sub, azDeg: Math.round(azDeg), altDeg };
    }
  }
  return {
    name: altDeg > 10 ? 'KIŞ GÖKYÜZÜ · 21 ARALIK' : 'ESKİŞEHİR GECE UFUK HATTI',
    sub: '14 SAAT 39 DK · EN UZUN GECE',
    azDeg: Math.round(azDeg),
    altDeg,
  };
}

function makeSeededRand(seedInit: number) {
  let seed = seedInit >>> 0;
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
}

// High-detail photographic lunar surface with soft organic maria, 3D-shaded craters & Tycho rays
function makeMoonTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  const rand = makeSeededRand(20261221);

  // Smooth spherical base tone
  const bg = g.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#9a958b');
  bg.addColorStop(0.5, '#c2bcb0');
  bg.addColorStop(1, '#8d887e');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);

  // Soft mottled highland albedo variation (no hard circles)
  for (let i = 0; i < 420; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 12 + rand() * 48;
    const shade = 145 + Math.floor(rand() * 75);
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(${shade},${shade - 3},${shade - 8},0.16)`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }

  // Dark basaltic lunar seas (layered soft irregular blobs)
  const maria: [number, number, number, number][] = [
    [0.35, 0.39, 95, 0.56],  // Oceanus Procellarum
    [0.44, 0.33, 68, 0.62],  // Mare Imbrium
    [0.54, 0.36, 52, 0.58],  // Mare Serenitatis
    [0.60, 0.47, 60, 0.60],  // Mare Tranquillitatis
    [0.66, 0.56, 44, 0.52],  // Mare Fecunditatis
    [0.46, 0.58, 54, 0.48],  // Mare Nubium
    [0.72, 0.42, 32, 0.56],  // Mare Crisium
  ];
  for (const [fx, fy, rad, alpha] of maria) {
    for (let k = 0; k < 4; k++) {
      const ox = (rand() - 0.5) * rad * 0.55;
      const oy = (rand() - 0.5) * rad * 0.45;
      const r = rad * (0.55 + rand() * 0.55);
      const grad = g.createRadialGradient(fx * w + ox, fy * h + oy, r * 0.1, fx * w + ox, fy * h + oy, r);
      grad.addColorStop(0, `rgba(52, 52, 58, ${alpha * 0.62})`);
      grad.addColorStop(0.65, `rgba(74, 72, 78, ${alpha * 0.36})`);
      grad.addColorStop(1, 'rgba(90, 88, 90, 0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(fx * w + ox, fy * h + oy, r, 0, Math.PI * 2);
      g.fill();
    }
  }

  // Softly shaded impact craters (shadowed bowl + sunlit inner wall + subtle ejecta rim)
  for (let i = 0; i < 240; i++) {
    const cx = rand() * w;
    const cy = 28 + rand() * (h - 56);
    const r = 2.2 + Math.pow(rand(), 2.8) * 24;

    // Outer subtle ejecta halo
    const rim = g.createRadialGradient(cx, cy, r * 0.78, cx, cy, r * 1.45);
    rim.addColorStop(0, 'rgba(235, 230, 218, 0.22)');
    rim.addColorStop(1, 'rgba(235, 230, 218, 0)');
    g.fillStyle = rim;
    g.beginPath();
    g.arc(cx, cy, r * 1.45, 0, Math.PI * 2);
    g.fill();

    // Directional lit crater interior gradient
    const bowl = g.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    bowl.addColorStop(0, 'rgba(42, 42, 48, 0.55)');
    bowl.addColorStop(0.5, 'rgba(135, 131, 124, 0.28)');
    bowl.addColorStop(1, 'rgba(245, 240, 228, 0.42)');
    g.fillStyle = bowl;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fill();
  }

  // Tycho crater & delicate ray system
  const tx = w * 0.52;
  const ty = h * 0.72;
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + (rand() - 0.5) * 0.14;
    const len = 55 + rand() * 85;
    const rg = g.createLinearGradient(tx, ty, tx + Math.cos(a) * len, ty + Math.sin(a) * len);
    rg.addColorStop(0, 'rgba(250, 246, 236, 0.35)');
    rg.addColorStop(1, 'rgba(250, 246, 236, 0)');
    g.strokeStyle = rg;
    g.lineWidth = 1.2 + rand() * 1.5;
    g.beginPath();
    g.moveTo(tx, ty);
    g.lineTo(tx + Math.cos(a) * len, ty + Math.sin(a) * len);
    g.stroke();
  }
  const tychoCore = g.createRadialGradient(tx, ty, 1, tx, ty, 9);
  tychoCore.addColorStop(0, '#f5f0e2');
  tychoCore.addColorStop(1, 'rgba(210, 204, 192, 0)');
  g.fillStyle = tychoCore;
  g.beginPath();
  g.arc(tx, ty, 9, 0, Math.PI * 2);
  g.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeSaturnTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#7d725c');
  grad.addColorStop(0.16, '#c7b085');
  grad.addColorStop(0.32, '#e4cf9f');
  grad.addColorStop(0.45, '#d4ba86');
  grad.addColorStop(0.55, '#f0deb0');
  grad.addColorStop(0.70, '#c6ab7a');
  grad.addColorStop(0.86, '#a58f69');
  grad.addColorStop(1.0, '#6c624f');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSaturnRingTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 32;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0.00, 'rgba(180,162,126,0)');
  grad.addColorStop(0.14, 'rgba(195,176,138,0.42)');
  grad.addColorStop(0.32, 'rgba(232,214,174,0.88)');
  grad.addColorStop(0.56, 'rgba(244,228,190,0.92)');
  grad.addColorStop(0.62, 'rgba(20,18,22,0.12)'); // Cassini Division
  grad.addColorStop(0.68, 'rgba(20,18,22,0.12)');
  grad.addColorStop(0.72, 'rgba(220,202,164,0.78)');
  grad.addColorStop(0.90, 'rgba(192,175,142,0.50)');
  grad.addColorStop(1.00, 'rgba(170,154,122,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 32);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeJupiterTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d')!;
  const bands: [number, string][] = [
    [0.00, '#786c60'], [0.14, '#c8b498'], [0.24, '#a66d48'], [0.34, '#e5d4ba'],
    [0.45, '#b67147'], [0.56, '#ede0ca'], [0.66, '#b86c43'], [0.78, '#d4c0a4'],
    [0.90, '#99826c'], [1.00, '#6a5e52'],
  ];
  const grad = g.createLinearGradient(0, 0, 0, 256);
  for (const [stop, col] of bands) grad.addColorStop(stop, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 256);

  // Great Red Spot
  const rx = 285;
  const ry = 162;
  const spot = g.createRadialGradient(rx, ry, 4, rx, ry, 28);
  spot.addColorStop(0, '#c85232');
  spot.addColorStop(0.65, '#d6744c');
  spot.addColorStop(1, 'rgba(214,116,76,0)');
  g.save();
  g.translate(rx, ry);
  g.scale(1.45, 0.85);
  g.fillStyle = spot;
  g.beginPath();
  g.arc(0, 0, 26, 0, Math.PI * 2);
  g.fill();
  g.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCircularStarTexture(withSpikes = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 1, 64, 64, 60);
  grad.addColorStop(0.0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.18, 'rgba(240,248,255,0.92)');
  grad.addColorStop(0.42, 'rgba(185,216,255,0.32)');
  grad.addColorStop(1.0, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);

  if (withSpikes) {
    const spikeH = g.createLinearGradient(8, 64, 120, 64);
    spikeH.addColorStop(0, 'rgba(255,255,255,0)');
    spikeH.addColorStop(0.5, 'rgba(255,255,255,0.75)');
    spikeH.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = spikeH;
    g.fillRect(8, 62.5, 112, 3);

    const spikeV = g.createLinearGradient(64, 8, 64, 120);
    spikeV.addColorStop(0, 'rgba(255,255,255,0)');
    spikeV.addColorStop(0.5, 'rgba(255,255,255,0.75)');
    spikeV.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = spikeV;
    g.fillRect(62.5, 8, 3, 112);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class NightSkyCelestial {
  readonly skyGroup = new THREE.Group();
  readonly worldGroup = new THREE.Group();
  private readonly disposables: { dispose(): void }[] = [];
  private readonly starMat: THREE.PointsMaterial;
  private readonly brightStarMat: THREE.PointsMaterial;
  private readonly constellationLineMat: THREE.LineBasicMaterial;
  private readonly moonHaloMat: THREE.SpriteMaterial;
  private readonly moonMesh: THREE.Mesh;

  constructor(scene: THREE.Scene, mapData: MapData) {
    this.skyGroup.name = 'NightSkyCelestial';
    this.worldGroup.name = 'ObservatoryTelescopes';

    // 1. Photographic 3D Textured Moon with soft limb glow
    const moonTex = makeMoonTexture();
    const moonGeo = new THREE.SphereGeometry(48, 56, 40);
    const moonMat = new THREE.MeshBasicMaterial({
      map: moonTex,
      color: 0xd6cfc0,
      fog: false,
      depthWrite: false,
    });
    this.moonMesh = new THREE.Mesh(moonGeo, moonMat);
    this.moonMesh.position.copy(MOON_RAW).multiplyScalar(1120);
    this.moonMesh.rotation.y = -Math.PI * 0.44;
    this.moonMesh.renderOrder = -7;
    this.moonMesh.frustumCulled = false;
    this.skyGroup.add(this.moonMesh);
    this.disposables.push(moonTex, moonGeo, moonMat);

    const haloTex = makeCircularStarTexture(false);
    this.moonHaloMat = new THREE.SpriteMaterial({
      map: haloTex,
      color: 0xdbe8ff,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const halo = new THREE.Sprite(this.moonHaloMat);
    halo.position.copy(MOON_RAW).multiplyScalar(1138);
    halo.scale.set(240, 240, 1);
    halo.renderOrder = -8;
    halo.frustumCulled = false;
    this.skyGroup.add(halo);
    this.disposables.push(haloTex, this.moonHaloMat);

    // 2. 3D Saturn with tilted translucent rings & Cassini Division (looks awesome through telescope!)
    const saturnGroup = new THREE.Group();
    saturnGroup.position.copy(SATURN_RAW).multiplyScalar(1100);
    const satTex = makeSaturnTexture();
    const satGeo = new THREE.SphereGeometry(13.5, 36, 28);
    const satMat = new THREE.MeshBasicMaterial({ map: satTex, fog: false, depthWrite: false });
    const satPlanet = new THREE.Mesh(satGeo, satMat);
    satPlanet.renderOrder = -7;
    satPlanet.frustumCulled = false;
    saturnGroup.add(satPlanet);

    const ringTex = makeSaturnRingTexture();
    const ringGeo = new THREE.RingGeometry(18.5, 34.5, 64);
    // Remap ring UVs radially from inner to outer edge
    const rPos = ringGeo.attributes.position;
    const rUv = ringGeo.attributes.uv;
    for (let i = 0; i < rPos.count; i++) {
      const len = Math.hypot(rPos.getX(i), rPos.getY(i));
      rUv.setXY(i, (len - 18.5) / (34.5 - 18.5), 0.5);
    }
    const ringMat = new THREE.MeshBasicMaterial({
      map: ringTex,
      transparent: true,
      side: THREE.DoubleSide,
      fog: false,
      depthWrite: false,
    });
    const rings = new THREE.Mesh(ringGeo, ringMat);
    rings.rotation.x = Math.PI * 0.37;
    rings.rotation.y = 0.28;
    rings.renderOrder = -6;
    rings.frustumCulled = false;
    saturnGroup.add(rings);
    this.skyGroup.add(saturnGroup);
    this.disposables.push(satTex, satGeo, satMat, ringTex, ringGeo, ringMat);

    // 3. 3D Jupiter with cloud bands, Great Red Spot & 4 aligned Galilean moons
    const jupGroup = new THREE.Group();
    jupGroup.position.copy(JUPITER_RAW).multiplyScalar(1100);
    const jupTex = makeJupiterTexture();
    const jupGeo = new THREE.SphereGeometry(17.5, 36, 28);
    const jupMat = new THREE.MeshBasicMaterial({ map: jupTex, fog: false, depthWrite: false });
    const jupPlanet = new THREE.Mesh(jupGeo, jupMat);
    jupPlanet.rotation.y = -Math.PI * 0.6;
    jupPlanet.renderOrder = -7;
    jupPlanet.frustumCulled = false;
    jupGroup.add(jupPlanet);

    const moonDotGeo = new THREE.SphereGeometry(1.5, 12, 10);
    const moonDotMat = new THREE.MeshBasicMaterial({ color: 0xfff4d6, fog: false, depthWrite: false });
    for (const offset of [-36, -24, 27, 44]) {
      const m = new THREE.Mesh(moonDotGeo, moonDotMat);
      m.position.set(offset * 0.85, offset * 0.28, -offset * 0.45);
      m.renderOrder = -7;
      m.frustumCulled = false;
      jupGroup.add(m);
    }
    this.skyGroup.add(jupGroup);
    this.disposables.push(jupTex, jupGeo, jupMat, moonDotGeo, moonDotMat);

    // 4. Crisp circular 3D background starfield (2000 round stars, zero squares!)
    const rand = makeSeededRand(21122026);
    const starCount = 2000;
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const palette = [
      new THREE.Color(0xdbe8ff),
      new THREE.Color(0xffffff),
      new THREE.Color(0xfff1cf),
      new THREE.Color(0xffcfa0),
      new THREE.Color(0xb8d4ff),
    ];
    for (let i = 0; i < starCount; i++) {
      const theta = rand() * Math.PI * 2;
      const y = 0.06 + Math.pow(rand(), 0.72) * 0.93;
      const horiz = Math.sqrt(Math.max(0, 1 - y * y));
      const r = 1175;
      positions[i * 3] = Math.cos(theta) * horiz * r;
      positions[i * 3 + 1] = y * r;
      positions[i * 3 + 2] = Math.sin(theta) * horiz * r;
      const c = palette[Math.floor(rand() * palette.length)];
      const br = 0.45 + rand() * 0.55;
      colors[i * 3] = c.r * br;
      colors[i * 3 + 1] = c.g * br;
      colors[i * 3 + 2] = c.b * br;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const roundStarTex = makeCircularStarTexture(false);
    this.starMat = new THREE.PointsMaterial({
      size: 13,
      map: roundStarTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const bgStars = new THREE.Points(starGeo, this.starMat);
    bgStars.renderOrder = -9;
    bgStars.frustumCulled = false;
    this.skyGroup.add(bgStars);
    this.disposables.push(starGeo, roundStarTex, this.starMat);

    // 5. Bright recognizable constellations (Orion + Sirius + Pleiades) with diffraction spikes & faint guide lines
    const orionStars: [THREE.Vector3, number][] = [
      [new THREE.Vector3(-0.14, 0.78, -0.61).normalize(), 0xffb37a], // 0 Betelgeuse (red-orange supergiant)
      [new THREE.Vector3(0.03, 0.77, -0.64).normalize(), 0xcce4ff],  // 1 Bellatrix
      [new THREE.Vector3(-0.09, 0.72, -0.69).normalize(), 0xe0f0ff], // 2 Alnitak (Belt 1)
      [new THREE.Vector3(-0.06, 0.71, -0.70).normalize(), 0xe8f4ff], // 3 Alnilam (Belt 2)
      [new THREE.Vector3(-0.03, 0.70, -0.71).normalize(), 0xe0f0ff], // 4 Mintaka (Belt 3)
      [new THREE.Vector3(-0.12, 0.63, -0.77).normalize(), 0xd4e8ff], // 5 Saiph
      [new THREE.Vector3(0.04, 0.63, -0.78).normalize(), 0xaad4ff],  // 6 Rigel (blue supergiant)
      [SIRIUS_RAW.clone(), 0xb8e0ff],                                // 7 Sirius
      [PLEIADES_RAW.clone(), 0xbfe0ff],                              // 8 Pleiades cluster
      [new THREE.Vector3(0.47, 0.79, -0.40).normalize(), 0xd2ebff],
      [new THREE.Vector3(0.45, 0.77, -0.44).normalize(), 0xbfe0ff],
      [new THREE.Vector3(0.48, 0.77, -0.41).normalize(), 0xe4f3ff],
      [new THREE.Vector3(0.44, 0.79, -0.42).normalize(), 0xc8e4ff],
    ];
    const bPos = new Float32Array(orionStars.length * 3);
    const bCol = new Float32Array(orionStars.length * 3);
    const tmpC = new THREE.Color();
    for (let i = 0; i < orionStars.length; i++) {
      const [v, hex] = orionStars[i];
      bPos[i * 3] = v.x * 1155;
      bPos[i * 3 + 1] = v.y * 1155;
      bPos[i * 3 + 2] = v.z * 1155;
      tmpC.setHex(hex);
      bCol[i * 3] = tmpC.r;
      bCol[i * 3 + 1] = tmpC.g;
      bCol[i * 3 + 2] = tmpC.b;
    }
    const bGeo = new THREE.BufferGeometry();
    bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
    bGeo.setAttribute('color', new THREE.BufferAttribute(bCol, 3));
    const spikeTex = makeCircularStarTexture(true);
    this.brightStarMat = new THREE.PointsMaterial({
      size: 32,
      map: spikeTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const brightStars = new THREE.Points(bGeo, this.brightStarMat);
    brightStars.renderOrder = -8;
    brightStars.frustumCulled = false;
    this.skyGroup.add(brightStars);
    this.disposables.push(bGeo, spikeTex, this.brightStarMat);

    // Subtle Orion constellation lines (visible only when looking through telescope!)
    const pairs: [number, number][] = [
      [0, 1], [0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6], [5, 6],
    ];
    const lineVerts: number[] = [];
    for (const [a, b] of pairs) {
      const va = orionStars[a][0];
      const vb = orionStars[b][0];
      lineVerts.push(va.x * 1160, va.y * 1160, va.z * 1160, vb.x * 1160, vb.y * 1160, vb.z * 1160);
    }
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(lineVerts, 3));
    this.constellationLineMat = new THREE.LineBasicMaterial({
      color: 0x8cc2ff,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      fog: false,
    });
    const constLines = new THREE.LineSegments(lineGeo, this.constellationLineMat);
    constLines.renderOrder = -9;
    constLines.frustumCulled = false;
    this.skyGroup.add(constLines);
    this.disposables.push(lineGeo, this.constellationLineMat);

    this.skyGroup.visible = false;
    scene.add(this.skyGroup);

    // 6. Physical 3D brass observatory telescopes at 3 scenic Eskişehir stargazing spots
    const ground = terrainSampler(mapData);
    const spots: [number, number][] = [
      [-3882.0, 1118.0], // Sazova · Sabancı Uzay Evi
      [471.0, 1460.0],   // Odunpazarı · Kurşunlu seyir noktası
      [-126.0, -71.0],   // Adalar · Porsuk kıyısı
    ];
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9a84e, roughness: 0.3, metalness: 0.78 });
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.55, metalness: 0.6 });
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0x7fd4ff,
      emissive: 0x2f8ad8,
      emissiveIntensity: 0.9,
      roughness: 0.1,
      metalness: 0.2,
    });
    this.disposables.push(brassMat, darkMetalMat, lensMat);

    const legGeo = new THREE.CylinderGeometry(0.025, 0.03, 1.48, 8);
    const tubeGeo = new THREE.CylinderGeometry(0.11, 0.085, 1.32, 16);
    const hoodGeo = new THREE.CylinderGeometry(0.128, 0.118, 0.24, 16);
    const lensGeo = new THREE.CircleGeometry(0.105, 16);
    this.disposables.push(legGeo, tubeGeo, hoodGeo, lensGeo);

    const moonYaw = Math.atan2(MOON_RAW.x, -MOON_RAW.z);
    for (const [sx, sz] of spots) {
      const g = new THREE.Group();
      g.position.set(sx, ground(sx, sz), sz);
      g.rotation.y = moonYaw;

      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const leg = new THREE.Mesh(legGeo, darkMetalMat);
        leg.position.set(Math.cos(a) * 0.26, 0.68, Math.sin(a) * 0.26);
        leg.rotation.z = Math.cos(a) * 0.24;
        leg.rotation.x = -Math.sin(a) * 0.24;
        g.add(leg);
      }

      const mount = new THREE.Group();
      mount.position.set(0, 1.42, 0);
      mount.rotation.x = 0.65;

      const tube = new THREE.Mesh(tubeGeo, brassMat);
      tube.rotation.x = Math.PI / 2;
      mount.add(tube);

      const hood = new THREE.Mesh(hoodGeo, darkMetalMat);
      hood.rotation.x = Math.PI / 2;
      hood.position.z = -0.68;
      mount.add(hood);

      const lens = new THREE.Mesh(lensGeo, lensMat);
      lens.position.z = -0.805;
      lens.rotation.y = Math.PI;
      mount.add(lens);

      g.add(mount);
      this.worldGroup.add(g);
    }

    scene.add(this.worldGroup);
  }

  update(cameraPos: THREE.Vector3, clock: number, evening: boolean, telescopeZoom = 1) {
    this.skyGroup.visible = evening;
    if (!evening) return;
    this.skyGroup.position.copy(cameraPos);
    this.skyGroup.updateMatrixWorld(true);
    const inTelescope = telescopeZoom > 1.5;
    this.starMat.size = (inTelescope ? 16 : 12) + Math.sin(clock * 2.2) * 1.1;
    this.brightStarMat.size = (inTelescope ? 42 : 28) + Math.cos(clock * 2.7) * 2.4;
    this.constellationLineMat.opacity = inTelescope ? 0.34 : 0.0;
    this.moonHaloMat.opacity = inTelescope ? 0.32 : 0.62;
  }

  dispose() {
    for (const d of this.disposables) d.dispose();
  }
}
