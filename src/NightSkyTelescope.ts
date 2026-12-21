import * as THREE from 'three';
import type { MapData } from './MapData';
import { terrainSampler } from './Terrain';

// Shared celestial direction for the 21 December Longest Night Moon (NNE sky, ~28° altitude so it clears rooftops)
const MOON_RAW = new THREE.Vector3(0.34, 0.48, -0.81).normalize();
export const MOON_DIR: readonly [number, number, number] = [MOON_RAW.x, MOON_RAW.y, MOON_RAW.z];

// Notable winter solstice night-sky targets for live telescope HUD readout
interface SkyTarget {
  name: string;
  sub: string;
  dir: THREE.Vector3;
  radiusDeg: number;
}

const SKY_TARGETS: SkyTarget[] = [
  {
    name: 'AY · KIŞ DOLUNAYI',
    sub: '384.400 km · MARE TRANQUILLITATIS',
    dir: MOON_RAW.clone(),
    radiusDeg: 7.5,
  },
  {
    name: 'ORİON TAKIMYILDIZI',
    sub: 'BETELGEUSE · RİGEL · ORİON KUŞAĞI',
    dir: new THREE.Vector3(-0.42, 0.44, -0.79).normalize(),
    radiusDeg: 11,
  },
  {
    name: 'SİRİUS · AKYILDIZ',
    sub: '8.6 IŞIK YILI · EN PARLAK YILDIZ',
    dir: new THREE.Vector3(-0.18, 0.28, -0.94).normalize(),
    radiusDeg: 8,
  },
  {
    name: 'ÜLKER (PLEİADES)',
    sub: '444 IŞIK YILI · YEDİ KIZ KARDEŞ',
    dir: new THREE.Vector3(0.14, 0.56, -0.82).normalize(),
    radiusDeg: 9,
  },
];

export function describeSkyTarget(yaw: number, pitch: number): { name: string; sub: string; azDeg: number; altDeg: number } {
  // Camera look vector in Three.js world space matches City.ts: (sin(yaw), pitch, -cos(yaw)) normalized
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
    name: altDeg > 6 ? 'KIŞ GÖKYÜZÜ · 21 ARALIK' : 'ESKİŞEHİR GECE UFUK HATTI',
    sub: '14 SAAT 39 DK · EN UZUN GECE',
    azDeg: Math.round(azDeg),
    altDeg,
  };
}

function makeMoonTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;

  // Base warm lunar regolith calibrated for photographic crater contrast under evening exposure
  const baseGrad = g.createLinearGradient(0, 0, w, 0);
  baseGrad.addColorStop(0, '#968f82');
  baseGrad.addColorStop(0.5, '#c8c0b0');
  baseGrad.addColorStop(1, '#968f82');
  g.fillStyle = baseGrad;
  g.fillRect(0, 0, w, h);

  // Subtle surface grain
  let seed = 20261221;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };

  for (let i = 0; i < 2400; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 1 + rand() * 5;
    const v = 185 + Math.floor(rand() * 55);
    g.fillStyle = `rgba(${v},${v - 3},${v - 10},0.16)`;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }

  // Iconic dark basaltic lunar maria (seas)
  const maria: [number, number, number, number, number][] = [
    [0.34, 0.38, 105, 78, 0.42], // Oceanus Procellarum
    [0.44, 0.34, 68, 56, 0.46],  // Mare Imbrium
    [0.54, 0.36, 52, 46, 0.44],  // Mare Serenitatis
    [0.60, 0.48, 62, 50, 0.45],  // Mare Tranquillitatis
    [0.66, 0.56, 42, 34, 0.4],   // Mare Fecunditatis
    [0.46, 0.58, 56, 40, 0.36],  // Mare Nubium
    [0.72, 0.43, 30, 26, 0.42],  // Mare Crisium
  ];
  for (const [fx, fy, rx, ry, alpha] of maria) {
    const grad = g.createRadialGradient(fx * w, fy * h, rx * 0.12, fx * w, fy * h, rx);
    grad.addColorStop(0, `rgba(54, 52, 60, ${Math.min(0.75, alpha * 1.45)})`);
    grad.addColorStop(0.68, `rgba(76, 72, 78, ${Math.min(0.55, alpha * 1.0)})`);
    grad.addColorStop(1, 'rgba(110, 106, 102, 0)');
    g.save();
    g.translate(fx * w, fy * h);
    g.scale(1, ry / rx);
    g.fillStyle = grad;
    g.beginPath();
    g.arc(0, 0, rx, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  // Prominent impact craters with shadow + sunlit rim
  for (let i = 0; i < 110; i++) {
    const cx = rand() * w;
    const cy = 36 + rand() * (h - 72);
    const r = 3 + Math.pow(rand(), 2.2) * 26;
    g.fillStyle = 'rgba(78, 76, 82, 0.32)';
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = 'rgba(215, 209, 196, 0.36)';
    g.beginPath();
    g.arc(cx + r * 0.14, cy + r * 0.1, r * 0.8, 0, Math.PI * 2);
    g.fill();

    g.strokeStyle = 'rgba(255, 250, 236, 0.48)';
    g.lineWidth = Math.max(1, r * 0.1);
    g.beginPath();
    g.arc(cx, cy, r, -Math.PI * 0.75, Math.PI * 0.25);
    g.stroke();
  }

  // Bright Tycho crater with ejecta rays in the southern highlands
  const tx = w * 0.51;
  const ty = h * 0.74;
  g.strokeStyle = 'rgba(255, 252, 240, 0.28)';
  for (let r = 0; r < 14; r++) {
    const a = (r / 14) * Math.PI * 2 + 0.2;
    const len = 45 + (r % 3) * 32;
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(tx, ty);
    g.lineTo(tx + Math.cos(a) * len, ty + Math.sin(a) * len);
    g.stroke();
  }
  g.fillStyle = '#fff9ea';
  g.beginPath();
  g.arc(tx, ty, 8, 0, Math.PI * 2);
  g.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeGlowSpriteTexture(inner: string, mid: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(128, 128, 4, 128, 128, 126);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.32, mid);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class NightSkyCelestial {
  readonly skyGroup = new THREE.Group();
  readonly worldGroup = new THREE.Group();
  private readonly disposables: { dispose(): void }[] = [];
  private readonly starMat: THREE.PointsMaterial;
  private readonly moonHaloMat: THREE.SpriteMaterial;
  private readonly moonMesh: THREE.Mesh;

  constructor(scene: THREE.Scene, mapData: MapData) {
    this.skyGroup.name = 'NightSkyCelestial';
    this.worldGroup.name = 'ObservatoryTelescopes';

    // 1. High-res 3D Textured Moon positioned on the sky sphere (dist 1120m)
    const moonTex = makeMoonTexture();
    const moonGeo = new THREE.SphereGeometry(52, 48, 36);
    const moonMat = new THREE.MeshBasicMaterial({
      map: moonTex,
      color: 0xd8d0be,
      fog: false,
      depthWrite: false,
    });
    this.moonMesh = new THREE.Mesh(moonGeo, moonMat);
    this.moonMesh.position.copy(MOON_RAW).multiplyScalar(1120);
    // Rotate so Mare Tranquillitatis & Tycho face the viewer in Eskişehir
    this.moonMesh.rotation.y = -Math.PI * 0.42;
    this.moonMesh.renderOrder = -7;
    this.moonMesh.frustumCulled = false;
    this.skyGroup.add(this.moonMesh);
    this.disposables.push(moonTex, moonGeo, moonMat);

    // Soft glowing lunar halo behind the moon
    const haloTex = makeGlowSpriteTexture('rgba(255, 248, 224, 0.72)', 'rgba(182, 210, 255, 0.22)');
    this.moonHaloMat = new THREE.SpriteMaterial({
      map: haloTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const halo = new THREE.Sprite(this.moonHaloMat);
    halo.position.copy(MOON_RAW).multiplyScalar(1135);
    halo.scale.set(290, 290, 1);
    halo.renderOrder = -8;
    halo.frustumCulled = false;
    this.skyGroup.add(halo);
    this.disposables.push(haloTex, this.moonHaloMat);

    // 2. Crisp 3D Winter Starfield + Constellations (2200 stars, 1 draw call)
    const starCount = 2200;
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    let seed = 21122026;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };
    const starPalette = [
      new THREE.Color(0xdbe8ff), // blue-white
      new THREE.Color(0xffffff), // pure white
      new THREE.Color(0xfff1cf), // warm gold
      new THREE.Color(0xffd2a1), // amber giant
      new THREE.Color(0xb8d4ff), // Sirius blue
    ];

    // Seed notable winter stars first (Orion, Sirius, Pleiades)
    const featured: [THREE.Vector3, number][] = [
      [new THREE.Vector3(-0.42, 0.44, -0.79).normalize(), 3], // Betelgeuse
      [new THREE.Vector3(-0.37, 0.34, -0.86).normalize(), 4], // Rigel
      [new THREE.Vector3(-0.40, 0.39, -0.83).normalize(), 0], // Orion belt 1
      [new THREE.Vector3(-0.39, 0.38, -0.84).normalize(), 0], // Orion belt 2
      [new THREE.Vector3(-0.38, 0.37, -0.85).normalize(), 0], // Orion belt 3
      [new THREE.Vector3(-0.18, 0.28, -0.94).normalize(), 4], // Sirius
      [new THREE.Vector3(0.14, 0.56, -0.82).normalize(), 4],  // Pleiades cluster
      [new THREE.Vector3(0.15, 0.57, -0.81).normalize(), 0],
      [new THREE.Vector3(0.13, 0.55, -0.82).normalize(), 4],
      [new THREE.Vector3(0.16, 0.55, -0.81).normalize(), 0],
    ];

    let idx = 0;
    for (const [v, ci] of featured) {
      positions[idx * 3] = v.x * 1160;
      positions[idx * 3 + 1] = v.y * 1160;
      positions[idx * 3 + 2] = v.z * 1160;
      const c = starPalette[ci];
      colors[idx * 3] = c.r;
      colors[idx * 3 + 1] = c.g;
      colors[idx * 3 + 2] = c.b;
      idx++;
    }

    for (; idx < starCount; idx++) {
      const theta = rand() * Math.PI * 2;
      const y = 0.08 + Math.pow(rand(), 0.72) * 0.91;
      const horiz = Math.sqrt(Math.max(0, 1 - y * y));
      const r = 1170;
      positions[idx * 3] = Math.cos(theta) * horiz * r;
      positions[idx * 3 + 1] = y * r;
      positions[idx * 3 + 2] = Math.sin(theta) * horiz * r;
      const c = starPalette[Math.floor(rand() * starPalette.length)];
      const brightness = 0.55 + rand() * 0.45;
      colors[idx * 3] = c.r * brightness;
      colors[idx * 3 + 1] = c.g * brightness;
      colors[idx * 3 + 2] = c.b * brightness;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const starSpriteTex = makeGlowSpriteTexture('rgba(255,255,255,1)', 'rgba(210,230,255,0.45)');
    this.starMat = new THREE.PointsMaterial({
      size: 11,
      map: starSpriteTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const stars = new THREE.Points(starGeo, this.starMat);
    stars.renderOrder = -9;
    stars.frustumCulled = false;
    this.skyGroup.add(stars);
    this.disposables.push(starGeo, starSpriteTex, this.starMat);

    this.skyGroup.visible = false;
    scene.add(this.skyGroup);

    // 3. Place 3 physical 3D brass observatory telescopes at scenic Eskişehir stargazing spots
    const ground = terrainSampler(mapData);
    const spots: [number, number][] = [
      [-3882.0, 1118.0], // Sazova · Sabancı Uzay Evi
      [471.0, 1460.0],   // Odunpazarı · Kurşunlu seyir noktası
      [-126.0, -71.0],   // Adalar · Porsuk / Göksu köprüsü açık kıyısı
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
      mount.rotation.x = 0.42; // Aimed upward toward the Moon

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
    // Keep stars crisp and bright both wide-angle and through telescope
    const zoomScale = telescopeZoom > 1.5 ? 1.55 : 1.15;
    this.starMat.size = (14.5 + Math.sin(clock * 2.2) * 1.4) * zoomScale;
    this.moonHaloMat.opacity = telescopeZoom > 2 ? 0.5 : 0.85;
  }

  dispose() {
    for (const d of this.disposables) d.dispose();
  }
}
