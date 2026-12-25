import * as THREE from 'three';
import { terrainSampler } from './Terrain';
import { sharedSpatial } from './Spatial';
import { segmentDistance } from './MapData';
import type { MapData } from './MapData';

interface HospitalMarkerSpec {
  name: string;
  shortName: string;
  x: number;
  z: number;
  hasHelipad?: boolean;
}

const HOSPITALS: HospitalMarkerSpec[] = [
  { name: 'YUNUS EMRE DEVLET HASTANESİ', shortName: 'İKİ EYLÜL · ACİL', x: -592, z: 391 },
  { name: 'ÖZEL ESKİŞEHİR ANADOLU HASTANESİ', shortName: 'ANADOLU HASTANESİ', x: -456, z: 991 },
  { name: 'ÖZEL ÜMİT VİŞNELİK HASTANESİ', shortName: 'ÜMİT VİŞNELİK', x: -1665, z: 1532 },
  { name: 'ACIBADEM ESKİŞEHİR HASTANESİ', shortName: 'ACIBADEM HASTANESİ', x: -2059, z: -981 },
  { name: 'YUNUS EMRE DEVLET HASTANESİ', shortName: 'YUNUS EMRE DEVLET', x: -2629, z: -1041, hasHelipad: true },
  { name: 'ESOGÜ TIP FAKÜLTESİ HASTANESİ', shortName: 'ESOGÜ TIP · ACİL', x: -2460, z: 2750, hasHelipad: true },
  { name: 'ESKİŞEHİR ÖZEL ÜMİT HASTANESİ', shortName: 'ÜMİT BATIKENT', x: -4135, z: -1532 },
  { name: 'ESKİŞEHİR ŞEHİR HASTANESİ', shortName: 'ŞEHİR HASTANESİ', x: 6518, z: 3162, hasHelipad: true },
];

function makeSignTexture(
  title: string,
  subtitle: string,
  bg: string,
  border: string,
  fg: string,
  accent?: string,
  badge?: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 256);
  ctx.strokeStyle = border;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 1004, 236);

  let textCenterX = 512;
  let maxW = 940;
  if (badge) {
    ctx.fillStyle = accent || '#d62828';
    ctx.fillRect(28, 28, 176, 200);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 132px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badge, 116, 134);
    textCenterX = 602;
    maxW = 760;
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = fg;
  ctx.font = 'bold 62px Arial, sans-serif';
  ctx.fillText(title, textCenterX, subtitle ? 96 : 130, maxW);

  if (subtitle) {
    ctx.fillStyle = accent || fg;
    ctx.font = '600 40px Arial, sans-serif';
    ctx.fillText(subtitle, textCenterX, 178, maxW);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeTurkishFlagTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 340;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#e30a17';
  ctx.fillRect(0, 0, 512, 340);

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(192, 170, 82, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#e30a17';
  ctx.beginPath();
  ctx.arc(214, 170, 65, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  const cx = 294;
  const cy = 170;
  const outerR = 34;
  const innerR = 13.5;
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 - Math.PI / 2 - 0.32;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeHospitalHTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#d62828';
  ctx.lineWidth = 20;
  ctx.strokeRect(10, 10, 236, 236);
  ctx.fillStyle = '#d62828';
  ctx.font = 'bold 172px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('H', 128, 138);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeHelipadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#333b44';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#f8c12c';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(128, 128, 108, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 136px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('H', 128, 136);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeClockFaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f8f5ec';
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1b3556';
  ctx.lineWidth = 12;
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    ctx.strokeStyle = '#1b3556';
    ctx.lineWidth = i % 3 === 0 ? 7 : 3;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86);
    ctx.lineTo(128 + Math.cos(a) * 106, 128 + Math.sin(a) * 106);
    ctx.stroke();
  }
  ctx.strokeStyle = '#15202b';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128, 54);
  ctx.moveTo(128, 128);
  ctx.lineTo(182, 148);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds rich, environmentally-adapted 3D civic & neighborhood complexes:
 * 1) Eskişehir Hava Şehitliği (1921) ceremonial plaza, arch gate, obelisk, flag & cypress grove
 * 2) 8 Verified Hospitals — ACİL SERVİS ambulance canopies, 3D 112 ambulances, helipads & beacons
 * 3) Sümer · Kızılevler red-brick konak cluster + neighborhood pocket park
 * 4) Vecihi Hürkuş Havacılık Parkı — 3 display aircraft (jet, twin-prop, helicopter) + museum hangar
 * 5) Anadolu Üniversitesi Yunus Emre Kampüsü — portal gate, clock tower plaza & amphitheater
 * 6) Parks (Millet Bahçesi, Dede Korkut, Uluönder Göletli, Batıkent) — gazebos, fountains & trees
 * 7) Modern AVM & Civic forecourt canopies (Cassaba Modern, Özdilek, VEGA Outlet, Tepebaşı Bel.)
 */
export function buildCivicLandmarks(
  scene: THREE.Scene,
  data: MapData,
  resources: { dispose(): void }[],
) {
  const ground = terrainSampler(data);
  const spatial = sharedSpatial(data);
  const nearAnyRoad = (x: number, z: number, pad: number) =>
    spatial.roads.query(x, z, pad + 10).some(
      (s) => segmentDistance([x, z], s.a, s.b) < s.road.width * 0.5 + pad,
    );

  const findClearSpot = (cx: number, cz: number, roadPad: number, bldPad: number, offsets: [number, number][]) => {
    for (const [ox, oz] of offsets) {
      const tx = cx + ox;
      const tz = cz + oz;
      if (!nearAnyRoad(tx, tz, roadPad) && !spatial.blockedBuilding(tx, tz, bldPad)) {
        return [tx, tz] as const;
      }
    }
    return [cx, cz] as const;
  };

  const root = new THREE.Group();
  root.name = 'CivicLandmarks';

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    resources.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    resources.push(m);
    return m;
  };

  // Shared PBR materials
  const marbleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xeceae3, roughness: 0.4, metalness: 0.08 }));
  const darkMarbleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x353940, roughness: 0.52, metalness: 0.16 }));
  const stoneMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc4bfb3, roughness: 0.78 }));
  const pavingMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x9fa3a8, roughness: 0.85 }));
  const bronzeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb68d40, roughness: 0.32, metalness: 0.78 }));
  const poleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd8dce0, roughness: 0.28, metalness: 0.85 }));
  const cypressMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1d4429, roughness: 0.86 }));
  const pineMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x275434, roughness: 0.85 }));
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4b3626, roughness: 0.9 }));
  const woodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7c5032, roughness: 0.78 }));
  const snowCapMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.85 }));
  const glassMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6ea8c9, roughness: 0.15, metalness: 0.7, transparent: true, opacity: 0.72 }));
  const waterMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2c8ca8, roughness: 0.12, metalness: 0.35 }));
  const warmGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffe4a1 }));
  const whiteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf5f7fa, roughness: 0.35, metalness: 0.12 }));
  const redAccentMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xd62828,
    emissive: 0x8b1111,
    emissiveIntensity: 0.55,
    roughness: 0.35,
  }));
  const blueBeaconMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x2196f3 }));
  const redBeaconMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xff2a2a }));
  const tireMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.9 }));

  // Shared reusable geometries
  const cyConeGeo = trackGeo(new THREE.ConeGeometry(0.85, 5.8, 8));
  const cyTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 1.2, 6));
  const pineConeLow = trackGeo(new THREE.ConeGeometry(1.75, 3.2, 8));
  const pineConeTop = trackGeo(new THREE.ConeGeometry(1.2, 2.6, 8));
  const benchSeatGeo = trackGeo(new THREE.BoxGeometry(2.0, 0.12, 0.55));
  const benchBackGeo = trackGeo(new THREE.BoxGeometry(2.0, 0.45, 0.09));
  const benchLegGeo = trackGeo(new THREE.BoxGeometry(0.1, 0.48, 0.45));
  const lampPostGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.09, 3.8, 8));
  const lampGlobeGeo = trackGeo(new THREE.SphereGeometry(0.24, 8, 8));

  const addPineTree = (parent: THREE.Object3D, x: number, z: number, scale = 1) => {
    const t = new THREE.Group();
    t.position.set(x, 0, z);
    t.scale.setScalar(scale);
    const tr = new THREE.Mesh(cyTrunkGeo, trunkMat);
    tr.position.y = 0.6;
    t.add(tr);
    const c1 = new THREE.Mesh(pineConeLow, pineMat);
    c1.position.y = 2.4;
    c1.castShadow = true;
    t.add(c1);
    const c2 = new THREE.Mesh(pineConeTop, pineMat);
    c2.position.y = 4.1;
    c2.castShadow = true;
    t.add(c2);
    parent.add(t);
  };

  const addBench = (parent: THREE.Object3D, x: number, z: number, yaw = 0) => {
    const worldPoint=parent.localToWorld(new THREE.Vector3(x,0,z));
    if(!spatial.dryFootprint(worldPoint.x,worldPoint.z,2,.64))return;
    const b = new THREE.Group();
    b.position.set(x, 0, z);
    b.rotation.y = yaw;
    const seat = new THREE.Mesh(benchSeatGeo, woodMat);
    seat.position.y = 0.48;
    b.add(seat);
    const back = new THREE.Mesh(benchBackGeo, woodMat);
    back.position.set(0, 0.78, -0.24);
    b.add(back);
    for (const lx of [-0.78, 0.78]) {
      const leg = new THREE.Mesh(benchLegGeo, darkMarbleMat);
      leg.position.set(lx, 0.24, 0);
      b.add(leg);
    }
    parent.add(b);
  };

  const addLamp = (parent: THREE.Object3D, x: number, z: number) => {
    const worldPoint=parent.localToWorld(new THREE.Vector3(x,0,z));
    if(!spatial.dryFootprint(worldPoint.x,worldPoint.z,.45,.45))return;
    const post = new THREE.Mesh(lampPostGeo, darkMarbleMat);
    post.position.set(x, 1.9, z);
    parent.add(post);
    const globe = new THREE.Mesh(lampGlobeGeo, warmGlowMat);
    globe.position.set(x, 3.9, z);
    parent.add(globe);
  };

  const addAmbulance = (parent: THREE.Object3D, x: number, z: number, yaw = 0) => {
    const amb = new THREE.Group();
    amb.position.set(x, 0, z);
    amb.rotation.y = yaw;

    // Main body & cab
    const box = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.15, 1.85, 3.65)), whiteMat);
    box.position.set(0, 1.32, -0.55);
    box.castShadow = true;
    amb.add(box);

    const cab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.05, 1.42, 1.75)), whiteMat);
    cab.position.set(0, 1.08, 2.05);
    cab.castShadow = true;
    amb.add(cab);

    // Windshield
    const wind = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.88, 0.65, 0.14)), glassMat);
    wind.position.set(0, 1.38, 2.86);
    wind.rotation.x = -0.22;
    amb.add(wind);

    // Signature 112 red stripe around sides
    const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 0.28, 3.7)), redAccentMat);
    stripe.position.set(0, 1.15, -0.55);
    amb.add(stripe);

    // Emergency lightbar (red + blue)
    const barL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.65, 0.18, 0.28)), redBeaconMat);
    barL.position.set(-0.42, 2.34, 1.15);
    amb.add(barL);
    const barR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.65, 0.18, 0.28)), blueBeaconMat);
    barR.position.set(0.42, 2.34, 1.15);
    amb.add(barR);

    // Wheels
    const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.38, 0.38, 0.26, 10));
    wheelGeo.rotateZ(Math.PI / 2);
    for (const [wx, wz] of [[-1.02, -1.55], [1.02, -1.55], [-1.02, 1.85], [1.02, 1.85]]) {
      const w = new THREE.Mesh(wheelGeo, tireMat);
      w.position.set(wx, 0.38, wz);
      amb.add(w);
    }
    parent.add(amb);
  };

  // =========================================================================
  // 1. ESKİŞEHİR HAVA ŞEHİTLİĞİ (1921) — [-513.3, 979.6]
  //    Ceremonial Marble Plaza, Stone Entrance Arch Gate, Obelisk, Flag & Cypresses
  // =========================================================================
  {
    const sx = -513.3;
    const sz = 979.6;
    const sy = ground(sx, sz);
    const memorial = new THREE.Group();
    memorial.position.set(sx, sy, sz);

    // Outer landscaped apron & inner travertine ceremonial courtyard
    const outerPad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(22.5, 0.24, 21.5)), pavingMat);
    outerPad.position.y = 0.12;
    outerPad.receiveShadow = true;
    memorial.add(outerPad);

    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(19.0, 0.42, 18.5)), stoneMat);
    base.position.y = 0.21;
    base.receiveShadow = true;
    memorial.add(base);

    // Central ceremonial marble walkway from East arch to obelisk
    const walkway = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11.5, 0.08, 3.2)), marbleMat);
    walkway.position.set(3.2, 0.44, 0);
    memorial.add(walkway);

    // Low perimeter stone walls with marble capstones
    const wallGeoX = trackGeo(new THREE.BoxGeometry(19.0, 1.1, 0.48));
    const wallGeoZ = trackGeo(new THREE.BoxGeometry(0.48, 1.1, 18.5));
    for (const wz of [-9.05, 9.05]) {
      const w = new THREE.Mesh(wallGeoX, stoneMat);
      w.position.set(0, 0.72, wz);
      w.castShadow = true;
      memorial.add(w);
    }
    const backWall = new THREE.Mesh(wallGeoZ, stoneMat);
    backWall.position.set(-9.25, 0.72, 0);
    backWall.castShadow = true;
    memorial.add(backWall);

    // Ceremonial Stone Entrance Arch Gate on East side
    for (const pz of [-2.8, 2.8]) {
      const col = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 4.1, 0.75)), marbleMat);
      col.position.set(9.2, 2.25, pz);
      col.castShadow = true;
      memorial.add(col);
      addLamp(memorial, 9.9, pz);
    }
    const archBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.85, 1.1, 6.6)), darkMarbleMat);
    archBeam.position.set(9.2, 4.45, 0);
    archBeam.castShadow = true;
    memorial.add(archBeam);

    const signTex = makeSignTexture(
      'ESKİŞEHİR HAVA ŞEHİTLİĞİ',
      '1921 · ŞEHİTLERİMİZİ RAHMET VE MİNNETLE ANIYORUZ',
      '#1e242b',
      '#c8a252',
      '#ffffff',
      '#e6c87a',
    );
    resources.push(signTex);
    const signMat = trackMat(new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide }));
    const signBoard = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.8, 1.35)), signMat);
    signBoard.position.set(9.66, 4.45, 0);
    signBoard.rotation.y = Math.PI / 2;
    memorial.add(signBoard);

    // Central stepped marble obelisk monument + wreath plinth + ground uplights
    const step1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, 0.45, 5.2)), darkMarbleMat);
    step1.position.set(-3.2, 0.62, 0);
    memorial.add(step1);

    const step2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 0.48, 3.8)), marbleMat);
    step2.position.set(-3.2, 1.08, 0);
    memorial.add(step2);

    const obelisk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.35, 0.88, 6.8, 4)), marbleMat);
    obelisk.position.set(-3.2, 4.72, 0);
    obelisk.rotation.y = Math.PI / 4;
    obelisk.castShadow = true;
    memorial.add(obelisk);

    const obeliskCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.38, 0.85, 4)), bronzeMat);
    obeliskCap.position.set(-3.2, 8.52, 0);
    obeliskCap.rotation.y = Math.PI / 4;
    memorial.add(obeliskCap);

    // Bronze aviation wings emblem & commemorative plaque
    const plaque = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 1.25, 1.0)), bronzeMat);
    plaque.position.set(-2.48, 2.45, 0);
    memorial.add(plaque);

    const wreathStand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.55, 1.6)), marbleMat);
    wreathStand.position.set(-0.2, 0.68, 0);
    memorial.add(wreathStand);

    // Warm ceremonial uplight housings
    for (const [ux, uz] of [[-1.6, -1.5], [-1.6, 1.5], [-4.8, -1.5], [-4.8, 1.5]]) {
      const up = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.18, 0.32)), warmGlowMat);
      up.position.set(ux, 0.92, uz);
      memorial.add(up);
    }

    // Tall Flagpole & Turkish flag
    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.11, 11.4, 10)), poleMat);
    pole.position.set(-6.6, 5.9, -5.6);
    pole.castShadow = true;
    memorial.add(pole);

    const flagTex = makeTurkishFlagTexture();
    resources.push(flagTex);
    const flagMat = trackMat(new THREE.MeshStandardMaterial({
      map: flagTex,
      side: THREE.DoubleSide,
      roughness: 0.65,
    }));
    const flag = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.0, 2.0)), flagMat);
    flag.position.set(-5.1, 10.4, -5.6);
    memorial.add(flag);

    // Ordered rows of 16 white marble headstones
    const headGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.98, 0.48));
    const graveBaseGeo = trackGeo(new THREE.BoxGeometry(1.25, 0.18, 0.66));
    for (const rowZ of [-6.0, -3.8, 3.8, 6.0]) {
      for (const gx of [0.6, 2.5, 4.4, 6.3]) {
        const gBase = new THREE.Mesh(graveBaseGeo, marbleMat);
        gBase.position.set(gx, 0.5, rowZ);
        memorial.add(gBase);
        const head = new THREE.Mesh(headGeo, marbleMat);
        head.position.set(gx - 0.46, 0.98, rowZ);
        head.castShadow = true;
        memorial.add(head);
      }
    }

    // Dense evergreen cypress grove around perimeter
    for (const [cx, cz] of [
      [-8.0, -7.6], [-8.0, -3.5], [-8.0, 0], [-8.0, 3.5], [-8.0, 7.6],
      [-2.5, -7.8], [3.0, -7.8], [7.8, -7.6],
      [-2.5, 7.8], [3.0, 7.8], [7.8, 7.6],
    ]) {
      const tr = new THREE.Mesh(cyTrunkGeo, trunkMat);
      tr.position.set(cx, 0.9, cz);
      memorial.add(tr);
      const foliage = new THREE.Mesh(cyConeGeo, cypressMat);
      foliage.position.set(cx, 4.1, cz);
      foliage.castShadow = true;
      memorial.add(foliage);
    }

    root.add(memorial);
  }

  // =========================================================================
  // 2. SÜMER · KIZILEVLER (KIZILYER KONAKLARI) — [-2835.7, 1844.2]
  //    Red-Brick Konak Cluster + Neighborhood Pocket Park & Entrance Monument
  // =========================================================================
  {
    const kx = -2835.7;
    const kz = 1844.2;
    const brickMat1 = trackMat(new THREE.MeshStandardMaterial({ color: 0xa13b2d, roughness: 0.78 }));
    const brickMat2 = trackMat(new THREE.MeshStandardMaterial({ color: 0xb64a38, roughness: 0.76 }));
    const trimMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe9dfd0, roughness: 0.65 }));
    const roofTileMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7b2d22, roughness: 0.72 }));

    const candidates: [number, number, number, number, number, number][] = [
      [-2856, 1824, 15, 11.5, 10.5, 0.08],
      [-2832, 1818, 16, 12.2, 10.5, -0.05],
      [-2808, 1826, 14.5, 11.0, 10.0, 0.12],
      [-2858, 1854, 15.5, 12.6, 10.5, -0.06],
      [-2810, 1858, 15, 11.8, 10.5, 0.04],
      [-2842, 1876, 16, 12.0, 10.5, 0.0],
      [-2816, 1880, 14.5, 11.2, 10.0, -0.08],
      [-2874, 1840, 14, 10.8, 10.0, 0.15],
    ];

    const winGeo = trackGeo(new THREE.PlaneGeometry(1.35, 1.55));
    for (let idx = 0; idx < candidates.length; idx++) {
      const [bx, bz, bw, bh, bd, yaw] = candidates[idx];
      if (nearAnyRoad(bx, bz, Math.max(bw, bd) * 0.55 + 2.5)) continue;
      if (spatial.blockedBuilding(bx, bz, Math.max(bw, bd) * 0.48)) continue;

      const by = ground(bx, bz);
      const house = new THREE.Group();
      house.position.set(bx, by, bz);
      house.rotation.y = yaw;

      const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bw + 0.3, 1.1, bd + 0.3)), trimMat);
      plinth.position.y = 0.55;
      house.add(plinth);

      const body = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(bw, bh - 1.1, bd)),
        idx % 2 === 0 ? brickMat1 : brickMat2,
      );
      body.position.y = 1.1 + (bh - 1.1) * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;
      house.add(body);

      const cornice = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bw + 0.55, 0.38, bd + 0.55)), trimMat);
      cornice.position.y = bh;
      house.add(cornice);

      const roof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(Math.max(bw, bd) * 0.72, 2.6, 4)), roofTileMat);
      roof.position.y = bh + 1.3;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      house.add(roof);

      const snow = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(Math.max(bw, bd) * 0.52, 1.4, 4)), snowCapMat);
      snow.position.y = bh + 1.98;
      snow.rotation.y = Math.PI / 4;
      house.add(snow);

      const cols = 4;
      const rows = Math.max(2, Math.floor((bh - 1.8) / 3.1));
      for (let r = 0; r < rows; r++) {
        const wy = 2.4 + r * 3.05;
        for (let c = 0; c < cols; c++) {
          const wx = -bw * 0.36 + (c / (cols - 1)) * bw * 0.72;
          for (const side of [-1, 1]) {
            const win = new THREE.Mesh(winGeo, warmGlowMat);
            win.position.set(wx, wy, side * (bd * 0.5 + 0.04));
            if (side < 0) win.rotation.y = Math.PI;
            house.add(win);
          }
        }
      }
      root.add(house);
    }

    // Kızılevler pocket park & brick entrance monument
    const [tx, tz] = findClearSpot(kx, kz, 3.2, 3.2, [[0, 0], [8, 0], [-8, 0], [0, 8], [0, -8], [14, 10]]);
    const ky = ground(tx, tz);
    const kPark = new THREE.Group();
    kPark.position.set(tx, ky, tz);

    const kPad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.0, 0.25, 6.5)), stoneMat);
    kPad.position.y = 0.125;
    kPark.add(kPad);

    const kWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, 2.6, 0.65)), brickMat1);
    kWall.position.set(0, 1.4, -1.4);
    kWall.castShadow = true;
    kPark.add(kWall);

    const kCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.5, 0.24, 0.85)), trimMat);
    kCap.position.set(0, 2.75, -1.4);
    kPark.add(kCap);

    const kSignTex = makeSignTexture(
      'SÜMER · KIZILEVLER',
      'KIZILYER KONAKLARI · ESKİŞEHİR',
      '#7a261c',
      '#f2d6b3',
      '#ffffff',
      '#f7d9a8',
    );
    resources.push(kSignTex);
    const kSignMat = trackMat(new THREE.MeshBasicMaterial({ map: kSignTex, side: THREE.DoubleSide }));
    const kSign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.6, 1.2)), kSignMat);
    kSign.position.set(0, 1.7, -1.04);
    kPark.add(kSign);

    addBench(kPark, -2.0, 1.5, 0);
    addBench(kPark, 2.0, 1.5, 0);
    addLamp(kPark, -3.8, -1.8);
    addLamp(kPark, 3.8, -1.8);
    addPineTree(kPark, -3.8, 1.6, 0.85);
    addPineTree(kPark, 3.8, 1.6, 0.85);
    root.add(kPark);
  }

  // =========================================================================
  // 3. 8 VERIFIED HOSPITALS — ACİL SERVİS CANOPY, 112 AMBULANCE, HELIPAD & BEACON
  // =========================================================================
  const hCubeTex = makeHospitalHTexture();
  const helipadTex = makeHelipadTexture();
  resources.push(hCubeTex, helipadTex);
  const hCubeMat = trackMat(new THREE.MeshBasicMaterial({ map: hCubeTex }));
  const helipadMat = trackMat(new THREE.MeshBasicMaterial({ map: helipadTex }));
  const hCubeGeo = trackGeo(new THREE.BoxGeometry(3.4, 3.4, 3.4));
  const helipadGeo = trackGeo(new THREE.CylinderGeometry(5.2, 5.4, 0.35, 24));
  const acilFasciaTex = makeSignTexture('ACİL SERVİS · EMERGENCY', '112 AMBULANS GİRİŞİ', '#d62828', '#ffffff', '#ffffff', '#ffd166', 'H');
  resources.push(acilFasciaTex);
  const acilFasciaMat = trackMat(new THREE.MeshBasicMaterial({ map: acilFasciaTex, side: THREE.DoubleSide }));
  const totemPostGeo = trackGeo(new THREE.BoxGeometry(0.32, 4.6, 0.32));

  for (const h of HOSPITALS) {
    let roofH = 14.5;
    let bx = h.x;
    let bz = h.z;
    const nearby = spatial.buildings.query(h.x, h.z, 55);
    let bestD = Infinity;
    for (const b of nearby) {
      const cx = (b.bounds[0] + b.bounds[2]) * 0.5;
      const cz = (b.bounds[1] + b.bounds[3]) * 0.5;
      const d = Math.hypot(cx - h.x, cz - h.z);
      if (d < bestD) {
        bestD = d;
        roofH = Math.max(10, b.height);
        bx = cx;
        bz = cz;
      }
    }

    const by = ground(bx, bz);
    const beaconGroup = new THREE.Group();
    beaconGroup.position.set(bx, by, bz);

    // Rooftop support mast + glowing H cube
    const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 3.2, 8)), poleMat);
    mast.position.y = roofH + 1.6;
    beaconGroup.add(mast);

    const hCube = new THREE.Mesh(hCubeGeo, hCubeMat);
    hCube.position.y = roofH + 4.4;
    beaconGroup.add(hCube);

    // Rooftop Helipad for major regional campuses
    if (h.hasHelipad) {
      const pad = new THREE.Mesh(helipadGeo, [darkMarbleMat, helipadMat, darkMarbleMat]);
      pad.position.set(6.5, roofH + 0.25, 0);
      beaconGroup.add(pad);
    }
    root.add(beaconGroup);

    // Street-level ACİL SERVİS Ambulance Canopy + 112 Ambulance + Hospital Totem
    const [tx, tz] = findClearSpot(h.x, h.z, 3.4, 2.2, [
      [0, 0], [12, 0], [-12, 0], [0, 12], [0, -12], [16, 14], [-16, 14], [16, -14], [-16, -14],
    ]);
    const ty = ground(tx, tz);
    const entry = new THREE.Group();
    entry.position.set(tx, ty, tz);

    // Paved emergency apron
    const apron = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.5, 0.18, 7.2)), pavingMat);
    apron.position.y = 0.09;
    apron.receiveShadow = true;
    entry.add(apron);

    // Covered ACİL SERVİS portico canopy
    const canopyRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.2, 0.65, 5.0)), whiteMat);
    canopyRoof.position.set(0, 4.15, 0);
    canopyRoof.castShadow = true;
    entry.add(canopyRoof);

    const redBand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.3, 0.25, 5.1)), redAccentMat);
    redBand.position.set(0, 3.85, 0);
    entry.add(redBand);

    for (const [px, pz] of [[-3.6, -2.1], [3.6, -2.1], [-3.6, 2.1], [3.6, 2.1]]) {
      const col = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.18, 4.0, 8)), whiteMat);
      col.position.set(px, 2.0, pz);
      entry.add(col);
    }

    // Illuminated ACİL SERVİS front fascia
    const acilBoard = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(7.2, 1.1)), acilFasciaMat);
    acilBoard.position.set(0, 4.3, 2.56);
    entry.add(acilBoard);

    // Parked 3D 112 Ambulance under canopy
    addAmbulance(entry, 0, 0, Math.PI / 2);

    // Hospital Nameplate Totem & courtyard evergreens flanking entrance
    const post = new THREE.Mesh(totemPostGeo, redAccentMat);
    post.position.set(5.4, 2.3, 2.2);
    entry.add(post);

    const hSignTex = makeSignTexture(h.shortName, 'HASTANE · ACİL SERVİS', '#ffffff', '#d62828', '#15202b', '#d62828', 'H');
    resources.push(hSignTex);
    const hSignMat = trackMat(new THREE.MeshBasicMaterial({ map: hSignTex, side: THREE.DoubleSide }));
    const hSign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.8, 1.25)), hSignMat);
    hSign.position.set(5.4, 4.15, 2.2);
    entry.add(hSign);

    addPineTree(entry, -5.2, -2.6, 0.85);
    addPineTree(entry, 5.2, -2.6, 0.85);
    root.add(entry);
  }

  // =========================================================================
  // 4. VECİHİ HÜRKUŞ HAVACILIK VE TEKNOLOJİ PARKI — [-1676, -1175]
  //    Full Open-Air Aviation Park: Fighter Jet, Twin-Prop Transport, Helicopter & Hangar
  // =========================================================================
  {
    const [ax, az] = findClearSpot(-1676, -1175, 5.0, 5.0, [[0, 0], [12, 0], [-12, 0], [0, 12], [0, -12]]);
    const ay = ground(ax, az);
    const avPark = new THREE.Group();
    avPark.position.set(ax, ay, az);

    const jetMetalMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc9d2dc, roughness: 0.3, metalness: 0.75 }));
    const oliveMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4b5d44, roughness: 0.65, metalness: 0.25 }));
    const canopyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1b3048, roughness: 0.14, metalness: 0.88 }));

    // Main circular tarmac exhibition plaza
    const plaza = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(18, 18.6, 0.28, 28)), pavingMat);
    plaza.position.y = 0.14;
    plaza.receiveShadow = true;
    avPark.add(plaza);

    // 4A. Supersonic Fighter Jet on angled display pylon (Center)
    const pylon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.0, 4.8, 1.5)), darkMarbleMat);
    pylon.position.set(0, 2.4, 0);
    pylon.rotation.x = -0.22;
    pylon.castShadow = true;
    avPark.add(pylon);

    const jet = new THREE.Group();
    jet.position.set(0, 4.8, 0.3);
    jet.rotation.set(-0.24, 0.45, 0.08);
    const jFuse = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.62, 11.2, 12)), jetMetalMat);
    jFuse.rotation.x = Math.PI / 2;
    jFuse.castShadow = true;
    jet.add(jFuse);
    const jNose = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.42, 2.4, 12)), redAccentMat);
    jNose.rotation.x = Math.PI / 2;
    jNose.position.z = 6.8;
    jet.add(jNose);
    const jCockpit = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.48, 10, 8)), canopyMat);
    jCockpit.scale.set(0.85, 0.75, 2.2);
    jCockpit.position.set(0, 0.44, 2.7);
    jet.add(jCockpit);
    const jWing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.8, 0.18, 2.5)), jetMetalMat);
    jWing.position.set(0, -0.05, 0.4);
    jWing.castShadow = true;
    jet.add(jWing);
    for (const side of [-1, 1]) {
      const tip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 0.2, 2.2)), redAccentMat);
      tip.position.set(side * 4.3, -0.04, 0.4);
      jet.add(tip);
    }
    const jTail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.9, 0.14, 1.2)), jetMetalMat);
    jTail.position.set(0, 0.15, -4.7);
    jet.add(jTail);
    const jFin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 2.3, 1.75)), redAccentMat);
    jFin.position.set(0, 1.3, -4.65);
    jet.add(jFin);
    avPark.add(jet);

    // 4B. Twin-Engine Propeller Transport Aircraft (West pad)
    const prop = new THREE.Group();
    prop.position.set(-10.5, 1.65, -3.5);
    prop.rotation.y = 0.65;
    const pFuse = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.75, 0.85, 10.5, 12)), whiteMat);
    pFuse.rotation.x = Math.PI / 2;
    pFuse.castShadow = true;
    prop.add(pFuse);
    const pWing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12.2, 0.22, 2.0)), jetMetalMat);
    pWing.position.set(0, 0.35, 0.6);
    pWing.castShadow = true;
    prop.add(pWing);
    for (const side of [-1, 1]) {
      const eng = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.36, 1.8, 8)), darkMarbleMat);
      eng.rotation.x = Math.PI / 2;
      eng.position.set(side * 2.6, 0.22, 1.4);
      prop.add(eng);
      const blade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.8, 0.12, 0.08)), redAccentMat);
      blade.position.set(side * 2.6, 0.22, 2.35);
      prop.add(blade);
    }
    const pFin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 2.2, 1.6)), redAccentMat);
    pFin.position.set(0, 1.35, -4.5);
    prop.add(pFin);
    avPark.add(prop);

    // 4C. Display Helicopter (East pad)
    const heli = new THREE.Group();
    heli.position.set(10.2, 1.25, -3.0);
    heli.rotation.y = -0.55;
    const hBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 1.7, 4.4)), oliveMat);
    hBody.castShadow = true;
    heli.add(hBody);
    const hGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 1.0, 1.2)), canopyMat);
    hGlass.position.set(0, 0.15, 2.1);
    heli.add(hGlass);
    const hBoom = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.5, 4.6)), oliveMat);
    hBoom.position.set(0, 0.25, -4.2);
    heli.add(hBoom);
    const hMast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.15, 0.8, 8)), darkMarbleMat);
    hMast.position.set(0, 1.2, 0.2);
    heli.add(hMast);
    const rotor1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 0.08, 0.28)), darkMarbleMat);
    rotor1.position.set(0, 1.62, 0.2);
    heli.add(rotor1);
    const rotor2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.08, 7.2)), darkMarbleMat);
    rotor2.position.set(0, 1.62, 0.2);
    heli.add(rotor2);
    avPark.add(heli);

    // 4D. Curved-Roof Aviation Museum Hangar Pavilion (North side)
    const hangar = new THREE.Group();
    hangar.position.set(0, 0.28, -12.8);
    const hArch = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(4.8, 4.8, 12.0, 16, 1, false, 0, Math.PI)),
      jetMetalMat,
    );
    hArch.rotation.z = Math.PI / 2;
    hArch.castShadow = true;
    hangar.add(hArch);
    const hFront = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(8.8, 3.8)), glassMat);
    hFront.position.set(0, 2.0, 4.82);
    hangar.add(hFront);
    avPark.add(hangar);

    // Park entrance sign, lamps, benches & trees
    const avSignTex = makeSignTexture(
      'VECİHİ HÜRKUŞ HAVACILIK PARKI',
      'TEPEBAŞI · HAVACILIK VE TEKNOLOJİ MÜZESİ',
      '#13293d',
      '#e63946',
      '#ffffff',
      '#ffb703',
    );
    resources.push(avSignTex);
    const avSignMat = trackMat(new THREE.MeshBasicMaterial({ map: avSignTex, side: THREE.DoubleSide }));
    const avSign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(6.0, 1.5)), avSignMat);
    avSign.position.set(0, 2.6, 16.5);
    avPark.add(avSign);
    for (const px of [-2.8, 2.8]) {
      const p = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 3.3, 0.28)), darkMarbleMat);
      p.position.set(px, 1.65, 16.5);
      avPark.add(p);
    }
    for (const [bx, bz, yaw] of [[-7, 11, 0.4], [7, 11, -0.4], [-13, 5, 1.1], [13, 5, -1.1]]) {
      addBench(avPark, bx, bz, yaw);
      addLamp(avPark, bx * 1.1, bz * 1.1);
    }
    for (const [tx, tz] of [[-15, -12], [15, -12], [-16, 8], [16, 8]]) {
      addPineTree(avPark, tx, tz, 1.15);
    }
    root.add(avPark);
  }

  // =========================================================================
  // 5. ANADOLU ÜNİVERSİTESİ YUNUS EMRE KAMPÜSÜ — [-1627, -1765]
  //    Grand Campus Gate, Clock Tower Plaza, Amphitheater Steps & Tree Boulevard
  // =========================================================================
  {
    const [ux, uz] = findClearSpot(-1627, -1765, 4.0, 4.0, [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]]);
    const uy = ground(ux, uz);
    const uni = new THREE.Group();
    uni.position.set(ux, uy, uz);
    const uniBlueMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f3b6e, roughness: 0.42, metalness: 0.25 }));

    // Paved campus plaza
    const uPlaza = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(20, 0.26, 18)), stoneMat);
    uPlaza.position.y = 0.13;
    uPlaza.receiveShadow = true;
    uni.add(uPlaza);

    // Grand multi-pillar university portal
    for (const px of [-4.4, -3.2, 3.2, 4.4]) {
      const pillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 5.8, 0.68)), uniBlueMat);
      pillar.position.set(px, 2.9, 6.2);
      pillar.castShadow = true;
      uni.add(pillar);
    }
    const lintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.2, 1.45, 0.95)), uniBlueMat);
    lintel.position.set(0, 5.7, 6.2);
    lintel.castShadow = true;
    uni.add(lintel);

    const uniSignTex = makeSignTexture(
      'ANADOLU ÜNİVERSİTESİ',
      'YUNUS EMRE KAMPÜSÜ · ESKİŞEHİR',
      '#0f3b6e',
      '#ffffff',
      '#ffffff',
      '#9ec5fe',
    );
    resources.push(uniSignTex);
    const uniSignMat = trackMat(new THREE.MeshBasicMaterial({ map: uniSignTex, side: THREE.DoubleSide }));
    const uniSign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(8.8, 1.65)), uniSignMat);
    uniSign.position.set(0, 5.72, 6.72);
    uni.add(uniSign);

    // Central Campus Clock Tower (11.5m tall with 4 clock faces)
    const clockTex = makeClockFaceTexture();
    resources.push(clockTex);
    const clockMat = trackMat(new THREE.MeshBasicMaterial({ map: clockTex }));

    const towerBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, 1.4, 2.8)), marbleMat);
    towerBase.position.set(0, 0.9, -2.0);
    uni.add(towerBase);

    const towerShaft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 8.2, 1.9)), marbleMat);
    towerShaft.position.set(0, 5.5, -2.0);
    towerShaft.castShadow = true;
    uni.add(towerShaft);

    const towerTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 2.1, 2.2)), uniBlueMat);
    towerTop.position.set(0, 10.4, -2.0);
    uni.add(towerTop);

    const clockFaceGeo = trackGeo(new THREE.CircleGeometry(0.76, 18));
    for (const [fx, fz, ry] of [[0, -0.88, 0], [0, -3.12, Math.PI], [1.12, -2.0, Math.PI / 2], [-1.12, -2.0, -Math.PI / 2]]) {
      const cf = new THREE.Mesh(clockFaceGeo, clockMat);
      cf.position.set(fx, 10.4, fz);
      cf.rotation.y = ry;
      uni.add(cf);
    }

    // Stepped student amphitheater benches & tree avenue
    for (let s = 0; s < 3; s++) {
      const step = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.5 - s * 1.2, 0.42, 0.85)), marbleMat);
      step.position.set(0, 0.42 + s * 0.42, -6.2 - s * 0.9);
      uni.add(step);
    }
    for (const side of [-1, 1]) {
      addPineTree(uni, side * 7.8, 3.8, 1.1);
      addPineTree(uni, side * 7.8, -1.8, 1.15);
      addPineTree(uni, side * 7.8, -6.5, 1.05);
      addBench(uni, side * 5.6, 1.2, side * Math.PI / 2);
      addLamp(uni, side * 5.8, 4.0);
      addLamp(uni, side * 5.8, -2.0);
    }
    root.add(uni);
  }

  // =========================================================================
  // 6. FULL 3D PARK ENVIRONMENTS — GAZEBOS (KAMERİYE), FOUNTAINS, BENCHES & TREES
  // =========================================================================
  const parks3D = [
    { title: 'ESKİŞEHİR MİLLET BAHÇESİ', sub: 'MERKEZ · ŞEHİR PARKI VE YEŞİL ALAN', x: -527, z: 586 },
    { title: 'DEDE KORKUT PARKI', sub: 'TÜRK DÜNYASI · VİŞNELİK / SÜMER', x: -1990, z: 1232 },
    { title: 'ULUÖNDER · GÖLETLİ PARK', sub: 'ULUÖNDER MAHALLESİ', x: -2720, z: -748 },
    { title: 'BATIKENT PARKI', sub: 'BATIKENT MAHALLESİ · TEPEBAŞI', x: -4968, z: -1414 },
  ];

  for (const pk of parks3D) {
    const [px, pz] = findClearSpot(pk.x, pk.z, 4.5, 4.5, [[0, 0], [12, 0], [-12, 0], [0, 12], [0, -12]]);
    const py = ground(px, pz);
    const pGroup = new THREE.Group();
    pGroup.position.set(px, py, pz);

    // Circular stone park plaza with decorative tiered fountain
    const pad = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(11.5, 12.0, 0.22, 24)), stoneMat);
    pad.position.y = 0.11;
    pad.receiveShadow = true;
    pGroup.add(pad);

    const basinRim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.4, 3.6, 0.65, 20)), marbleMat);
    basinRim.position.y = 0.45;
    pGroup.add(basinRim);
    const water = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.05, 3.05, 0.55, 20)), waterMat);
    water.position.y = 0.52;
    pGroup.add(water);
    const spout = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.45, 1.85, 12)), marbleMat);
    spout.position.y = 1.25;
    pGroup.add(spout);

    // Two octagonal wooden gazebos (kameriye) with snow-dusted roofs
    for (const [gx, gz] of [[-7.2, -5.8], [7.2, -5.8]]) {
      const gaz = new THREE.Group();
      gaz.position.set(gx, 0.22, gz);
      const gFloor = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.5, 2.6, 0.22, 8)), woodMat);
      gFloor.position.y = 0.11;
      gaz.add(gFloor);
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.1, 2.7, 6)), woodMat);
        post.position.set(Math.cos(a) * 2.1, 1.45, Math.sin(a) * 2.1);
        gaz.add(post);
      }
      const gRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.9, 1.45, 8)), woodMat);
      gRoof.position.y = 3.5;
      gRoof.castShadow = true;
      gaz.add(gRoof);
      const gSnow = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.2, 0.85, 8)), snowCapMat);
      gSnow.position.y = 3.92;
      gaz.add(gSnow);
      pGroup.add(gaz);
    }

    // Benches, warm park lamps & surrounding pines
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      addBench(pGroup, Math.cos(a) * 5.8, Math.sin(a) * 5.8, -a + Math.PI / 2);
      addLamp(pGroup, Math.cos(a) * 8.2, Math.sin(a) * 8.2);
    }
    for (const [tx, tz] of [[-9.8, 3.2], [9.8, 3.2], [-4.5, -10.2], [4.5, -10.2], [0, -11.0]]) {
      addPineTree(pGroup, tx, tz, 1.15);
    }

    // Park entrance archway sign
    const pSignTex = makeSignTexture(pk.title, pk.sub, '#1b4332', '#95d5b2', '#ffffff', '#b7e4c7');
    resources.push(pSignTex);
    const pSignMat = trackMat(new THREE.MeshBasicMaterial({ map: pSignTex, side: THREE.DoubleSide }));
    const pSign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.2, 1.3)), pSignMat);
    pSign.position.set(0, 2.8, 10.6);
    pGroup.add(pSign);
    for (const sx of [-2.4, 2.4]) {
      const col = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 3.5, 0.28)), woodMat);
      col.position.set(sx, 1.75, 10.6);
      pGroup.add(col);
    }
    root.add(pGroup);
  }

  // =========================================================================
  // 7. MODERN AVM & CIVIC FORECOURT CANOPIES (Tepebaşı Bel., Cassaba, Özdilek, VEGA, Çamlıca)
  // =========================================================================
  const modernForecourts = [
    { title: 'TEPEBAŞI BELEDİYESİ', sub: 'HOŞNUDİYE · HİZMET BİNASI', x: -1522, z: -823, bg: '#1d3557', border: '#a8dadc', accent: '#f1faee', accentHex: 0x3b82f6 },
    { title: 'CASSABA MODERN', sub: 'TEPEBAŞI · YAŞAM MERKEZİ', x: -1656, z: -878, bg: '#2b2d42', border: '#ef233c', accent: '#edf2f4', accentHex: 0xef233c },
    { title: 'ÖZDİLEK ESKİŞEHİR AVM', sub: 'HOŞNUDİYE · ALIŞVERİŞ MERKEZİ', x: -1825, z: -884, bg: '#003049', border: '#f77f00', accent: '#fcbf49', accentHex: 0xf77f00 },
    { title: 'VEGA OUTLET AVM', sub: 'ULUÖNDER · ÇAMLICA', x: -3462, z: -512, bg: '#240046', border: '#c77dff', accent: '#e0aaff', accentHex: 0x9d4edd },
    { title: 'ÇAMLICA MAHALLESİ', sub: 'TEPEBAŞI · ESKİŞEHİR', x: -4898, z: -231, bg: '#2d3a3a', border: '#a3b18a', accent: '#dad7cd', accentHex: 0x588157 },
  ];

  for (const spec of modernForecourts) {
    const [tx, tz] = findClearSpot(spec.x, spec.z, 3.2, 2.4, [[0, 0], [10, 0], [-10, 0], [0, 10], [0, -10], [14, 14]]);
    const ty = ground(tx, tz);
    const fc = new THREE.Group();
    fc.position.set(tx, ty, tz);

    const accentMat = trackMat(new THREE.MeshStandardMaterial({
      color: spec.accentHex,
      emissive: spec.accentHex,
      emissiveIntensity: 0.35,
      roughness: 0.35,
    }));

    // Stone forecourt plaza + modern glass-and-steel entrance canopy
    const pad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.6, 0.2, 6.2)), stoneMat);
    pad.position.y = 0.1;
    fc.add(pad);

    const canopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.6, 0.4, 4.0)), glassMat);
    canopy.position.set(0, 4.1, 0);
    fc.add(canopy);

    const trimStrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.7, 0.18, 4.1)), accentMat);
    trimStrip.position.set(0, 3.88, 0);
    fc.add(trimStrip);

    for (const [px, pz] of [[-3.4, -1.6], [3.4, -1.6], [-3.4, 1.6], [3.4, 1.6]]) {
      const col = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 3.9, 8)), poleMat);
      col.position.set(px, 1.95, pz);
      fc.add(col);
    }

    const sTex = makeSignTexture(spec.title, spec.sub, spec.bg, spec.border, '#ffffff', spec.accent);
    resources.push(sTex);
    const sMat = trackMat(new THREE.MeshBasicMaterial({ map: sTex, side: THREE.DoubleSide }));
    const board = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.6, 1.4)), sMat);
    board.position.set(0, 4.65, 2.08);
    fc.add(board);

    addBench(fc, -2.4, 2.3, 0);
    addBench(fc, 2.4, 2.3, 0);
    addPineTree(fc, -4.4, -2.2, 0.85);
    addPineTree(fc, 4.4, -2.2, 0.85);
    root.add(fc);
  }

  scene.add(root);
}
