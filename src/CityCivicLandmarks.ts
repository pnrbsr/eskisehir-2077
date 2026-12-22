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
}

const HOSPITALS: HospitalMarkerSpec[] = [
  { name: 'YUNUS EMRE DEVLET HASTANESİ', shortName: 'İKİ EYLÜL · ACİL', x: -592, z: 391 },
  { name: 'ÖZEL ESKİŞEHİR ANADOLU HASTANESİ', shortName: 'ANADOLU HASTANESİ', x: -456, z: 991 },
  { name: 'ÖZEL ÜMİT VİŞNELİK HASTANESİ', shortName: 'ÜMİT VİŞNELİK', x: -1665, z: 1532 },
  { name: 'ACIBADEM ESKİŞEHİR HASTANESİ', shortName: 'ACIBADEM HASTANESİ', x: -2059, z: -981 },
  { name: 'YUNUS EMRE DEVLET HASTANESİ', shortName: 'YUNUS EMRE DEVLET', x: -2629, z: -1041 },
  { name: 'ESOGÜ TIP FAKÜLTESİ HASTANESİ', shortName: 'ESOGÜ TIP · ACİL', x: -2460, z: 2750 },
  { name: 'ESKİŞEHİR ÖZEL ÜMİT HASTANESİ', shortName: 'ÜMİT BATIKENT', x: -4135, z: -1532 },
  { name: 'ESKİŞEHİR ŞEHİR HASTANESİ', shortName: 'ŞEHİR HASTANESİ', x: 6518, z: 3162 },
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
  ctx.font = 'bold 64px Arial, sans-serif';
  ctx.fillText(title, textCenterX, subtitle ? 96 : 130, maxW);

  if (subtitle) {
    ctx.fillStyle = accent || fg;
    ctx.font = '600 42px Arial, sans-serif';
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

  // Outer crescent
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(192, 170, 82, 0, Math.PI * 2);
  ctx.fill();

  // Inner crescent cutout
  ctx.fillStyle = '#e30a17';
  ctx.beginPath();
  ctx.arc(214, 170, 65, 0, Math.PI * 2);
  ctx.fill();

  // Five-pointed star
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

/**
 * Builds bespoke 3D civic & neighborhood landmarks:
 * 1) Eskişehir Hava Şehitliği (1921) memorial courtyard
 * 2) Sümer · Kızılevler (Kızılyer Konakları) terracotta brick cluster
 * 3) Illuminated Hospital H / ACİL rooftop beacons & entrance totems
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

  // Shared materials
  const marbleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xeae8e1, roughness: 0.42, metalness: 0.08 }));
  const darkMarbleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b3d42, roughness: 0.55, metalness: 0.15 }));
  const stoneMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xbeb9ad, roughness: 0.78 }));
  const bronzeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb08a42, roughness: 0.35, metalness: 0.75 }));
  const poleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd8dce0, roughness: 0.3, metalness: 0.85 }));
  const cypressMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e4328, roughness: 0.85 }));
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.9 }));
  const snowCapMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.85 }));

  // =========================================================================
  // 1. ESKİŞEHİR HAVA ŞEHİTLİĞİ (1921) — [-513.3, 979.6] (Vişnelik / Atatürk Blv.)
  // =========================================================================
  {
    const sx = -513.3;
    const sz = 979.6;
    const sy = ground(sx, sz);
    const memorial = new THREE.Group();
    memorial.position.set(sx, sy, sz);

    // Courtyard travertine base
    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(17.5, 0.38, 17.5)), stoneMat);
    base.position.y = 0.19;
    base.receiveShadow = true;
    memorial.add(base);

    // Low perimeter stone walls (open on East side facing road)
    const wallGeoX = trackGeo(new THREE.BoxGeometry(17.5, 1.05, 0.45));
    const wallGeoZ = trackGeo(new THREE.BoxGeometry(0.45, 1.05, 17.5));
    for (const wz of [-8.55, 8.55]) {
      const w = new THREE.Mesh(wallGeoX, stoneMat);
      w.position.set(0, 0.7, wz);
      w.castShadow = true;
      memorial.add(w);
    }
    const backWall = new THREE.Mesh(wallGeoZ, stoneMat);
    backWall.position.set(-8.55, 0.7, 0);
    backWall.castShadow = true;
    memorial.add(backWall);

    // Central stepped marble obelisk monument
    const step1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 0.42, 4.4)), darkMarbleMat);
    step1.position.set(-2.2, 0.58, 0);
    memorial.add(step1);

    const step2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.45, 3.2)), marbleMat);
    step2.position.set(-2.2, 1.02, 0);
    memorial.add(step2);

    const obelisk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.78, 6.2, 4)), marbleMat);
    obelisk.position.set(-2.2, 4.35, 0);
    obelisk.rotation.y = Math.PI / 4;
    obelisk.castShadow = true;
    memorial.add(obelisk);

    const obeliskCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.34, 0.7, 4)), bronzeMat);
    obeliskCap.position.set(-2.2, 7.8, 0);
    obeliskCap.rotation.y = Math.PI / 4;
    memorial.add(obeliskCap);

    // Commemorative bronze plaque on obelisk front
    const plaque = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 1.1, 0.9)), bronzeMat);
    plaque.position.set(-1.55, 2.25, 0);
    memorial.add(plaque);

    // Flagpole & Turkish flag
    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.1, 10.6, 10)), poleMat);
    pole.position.set(-5.8, 5.4, -5.2);
    pole.castShadow = true;
    memorial.add(pole);

    const flagTex = makeTurkishFlagTexture();
    resources.push(flagTex);
    const flagMat = trackMat(new THREE.MeshStandardMaterial({
      map: flagTex,
      side: THREE.DoubleSide,
      roughness: 0.65,
    }));
    const flag = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.8, 1.85)), flagMat);
    flag.position.set(-4.4, 9.6, -5.2);
    memorial.add(flag);

    // Ordered rows of white marble headstones
    const headGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.92, 0.46));
    const graveBaseGeo = trackGeo(new THREE.BoxGeometry(1.15, 0.16, 0.62));
    for (const rowZ of [-5.2, -3.2, 3.2, 5.2]) {
      for (const gx of [1.2, 3.2, 5.2]) {
        const gBase = new THREE.Mesh(graveBaseGeo, marbleMat);
        gBase.position.set(gx, 0.46, rowZ);
        memorial.add(gBase);
        const head = new THREE.Mesh(headGeo, marbleMat);
        head.position.set(gx - 0.42, 0.92, rowZ);
        head.castShadow = true;
        memorial.add(head);
      }
    }

    // Evergreen cypress trees around perimeter
    const cyConeGeo = trackGeo(new THREE.ConeGeometry(0.85, 5.8, 8));
    const cyTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 1.2, 6));
    for (const [cx, cz] of [
      [-7.2, -7.0], [-7.2, 0], [-7.2, 7.0],
      [0, -7.2], [0, 7.2],
      [7.2, -7.0], [7.2, 7.0],
    ]) {
      const tr = new THREE.Mesh(cyTrunkGeo, trunkMat);
      tr.position.set(cx, 0.9, cz);
      memorial.add(tr);
      const foliage = new THREE.Mesh(cyConeGeo, cypressMat);
      foliage.position.set(cx, 4.1, cz);
      foliage.castShadow = true;
      memorial.add(foliage);
    }

    // Entrance plaque sign facing East (roadside)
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
    const signBoard = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.2, 1.3)), signMat);
    signBoard.position.set(8.6, 2.35, 0);
    signBoard.rotation.y = Math.PI / 2;
    memorial.add(signBoard);

    for (const pz of [-2.4, 2.4]) {
      const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 3.0, 0.24)), darkMarbleMat);
      post.position.set(8.6, 1.5, pz);
      memorial.add(post);
    }

    root.add(memorial);
  }

  // =========================================================================
  // 2. SÜMER · KIZILEVLER (KIZILYER KONAKLARI) — [-2835.7, 1844.2]
  // =========================================================================
  {
    const kx = -2835.7;
    const kz = 1844.2;
    const brickMat1 = trackMat(new THREE.MeshStandardMaterial({ color: 0xa13b2d, roughness: 0.78 }));
    const brickMat2 = trackMat(new THREE.MeshStandardMaterial({ color: 0xb64a38, roughness: 0.76 }));
    const trimMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe9dfd0, roughness: 0.65 }));
    const roofTileMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7b2d22, roughness: 0.72 }));
    const warmWinMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffdf9a }));

    // Place a curated ring of characteristic red-brick Kızılevler konaks
    // checking spatial clearance so we never intrude on any road or existing building!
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

      // Ground stone plinth
      const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bw + 0.3, 1.1, bd + 0.3)), trimMat);
      plinth.position.y = 0.55;
      house.add(plinth);

      // Characteristic red-brick terracotta main facade
      const body = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(bw, bh - 1.1, bd)),
        idx % 2 === 0 ? brickMat1 : brickMat2,
      );
      body.position.y = 1.1 + (bh - 1.1) * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;
      house.add(body);

      // Cream cornice band & pitched roof with winter snow edge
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

      // Warm evening windows on front and back facades
      const cols = 4;
      const rows = Math.max(2, Math.floor((bh - 1.8) / 3.1));
      for (let r = 0; r < rows; r++) {
        const wy = 2.4 + r * 3.05;
        for (let c = 0; c < cols; c++) {
          const wx = -bw * 0.36 + (c / (cols - 1)) * bw * 0.72;
          for (const side of [-1, 1]) {
            const win = new THREE.Mesh(winGeo, warmWinMat);
            win.position.set(wx, wy, side * (bd * 0.5 + 0.04));
            if (side < 0) win.rotation.y = Math.PI;
            house.add(win);
          }
        }
      }
      root.add(house);
    }

    // Neighborhood Kızılevler sign totem (safely off drivable road)
    let tx = kx;
    let tz = kz;
    for (const [ox, oz] of [[0, 0], [8, 0], [-8, 0], [0, 8], [0, -8], [12, 12]]) {
      if (!nearAnyRoad(kx + ox, kz + oz, 2.2)) {
        tx = kx + ox;
        tz = kz + oz;
        break;
      }
    }
    const ky = ground(tx, tz);
    const signGroup = new THREE.Group();
    signGroup.position.set(tx, ky, tz);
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
    const kSign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.4, 1.15)), kSignMat);
    kSign.position.y = 2.7;
    signGroup.add(kSign);
    for (const px of [-1.9, 1.9]) {
      const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.1, 0.12, 3.2, 8)), darkMarbleMat);
      post.position.set(px, 1.6, 0);
      signGroup.add(post);
    }
    root.add(signGroup);
  }

  // =========================================================================
  // 3. 8 VERIFIED ESKİŞEHİR HOSPITALS — ROOFTOP 'H' BEACONS & ENTRANCE TOTEMS
  // =========================================================================
  const hCubeTex = makeHospitalHTexture();
  resources.push(hCubeTex);
  const hCubeMat = trackMat(new THREE.MeshBasicMaterial({ map: hCubeTex }));
  const hCubeGeo = trackGeo(new THREE.BoxGeometry(3.4, 3.4, 3.4));
  const totemPostGeo = trackGeo(new THREE.BoxGeometry(0.32, 4.6, 0.32));
  const redAccentMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xd62828,
    emissive: 0x8b1111,
    emissiveIntensity: 0.65,
    roughness: 0.35,
  }));

  for (const h of HOSPITALS) {
    // Find nearest building height so the glowing H beacon sits cleanly on the roof or mast
    let roofH = 14.5;
    let bx = h.x;
    let bz = h.z;
    const nearby = spatial.buildings.query(h.x, h.z, 45);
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

    // Street-level entrance totem safely off drivable roads
    let tx = h.x;
    let tz = h.z;
    for (const [ox, oz] of [[0, 0], [10, 0], [-10, 0], [0, 10], [0, -10], [14, 14], [-14, 14]]) {
      if (!nearAnyRoad(h.x + ox, h.z + oz, 2.4) && !spatial.blockedBuilding(h.x + ox, h.z + oz, 1.2)) {
        tx = h.x + ox;
        tz = h.z + oz;
        break;
      }
    }
    const ty = ground(tx, tz);
    const totem = new THREE.Group();
    totem.position.set(tx, ty, tz);

    const post = new THREE.Mesh(totemPostGeo, redAccentMat);
    post.position.y = 2.3;
    totem.add(post);

    const hSignTex = makeSignTexture(h.shortName, 'HASTANE · ACİL SERVİS', '#ffffff', '#d62828', '#15202b', '#d62828', 'H');
    resources.push(hSignTex);
    const hSignMat = trackMat(new THREE.MeshBasicMaterial({ map: hSignTex, side: THREE.DoubleSide }));
    const hSign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.8, 1.25)), hSignMat);
    hSign.position.y = 4.15;
    totem.add(hSign);

    root.add(beaconGroup);
    root.add(totem);
  }

  // =========================================================================
  // 4. VECİHİ HÜRKUŞ HAVACILIK VE TEKNOLOJİ PARKI — [-1676, -1175]
  //    Bespoke 3D Display Aircraft on Angled Pylon + Park Sign
  // =========================================================================
  {
    let ax = -1676;
    let az = -1175;
    for (const [ox, oz] of [[0, 0], [10, 0], [-10, 0], [0, 10], [0, -10]]) {
      if (!nearAnyRoad(ax + ox, az + oz, 4.5) && !spatial.blockedBuilding(ax + ox, az + oz, 4.5)) {
        ax += ox;
        az += oz;
        break;
      }
    }
    const ay = ground(ax, az);
    const avGroup = new THREE.Group();
    avGroup.position.set(ax, ay, az);

    const jetMetalMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc9d2dc, roughness: 0.32, metalness: 0.72 }));
    const canopyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1b3048, roughness: 0.15, metalness: 0.85 }));
    const redWingMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd62828, roughness: 0.45, metalness: 0.25 }));

    // Concrete plaza pad & angled pylon
    const pad = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(5.5, 6.0, 0.4, 16)), stoneMat);
    pad.position.y = 0.2;
    pad.receiveShadow = true;
    avGroup.add(pad);

    const pylon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 4.6, 1.4)), darkMarbleMat);
    pylon.position.set(0, 2.3, 0);
    pylon.rotation.x = -0.22;
    pylon.castShadow = true;
    avGroup.add(pylon);

    // Mounted display aircraft tilted upward in climb attitude
    const plane = new THREE.Group();
    plane.position.set(0, 4.6, 0.3);
    plane.rotation.set(-0.24, 0.45, 0.08);

    const fuselage = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.62, 10.5, 12)), jetMetalMat);
    fuselage.rotation.x = Math.PI / 2;
    fuselage.castShadow = true;
    plane.add(fuselage);

    const nose = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.42, 2.2, 12)), redWingMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.z = 6.35;
    plane.add(nose);

    const cockpit = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.46, 10, 8)), canopyMat);
    cockpit.scale.set(0.85, 0.75, 2.1);
    cockpit.position.set(0, 0.42, 2.6);
    plane.add(cockpit);

    const mainWing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.6, 0.18, 2.3)), jetMetalMat);
    mainWing.position.set(0, -0.05, 0.4);
    mainWing.castShadow = true;
    plane.add(mainWing);

    // Wingtip red markings
    for (const side of [-1, 1]) {
      const tip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.2, 2.1)), redWingMat);
      tip.position.set(side * 4.25, -0.04, 0.4);
      plane.add(tip);
    }

    const tailWing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 0.14, 1.15)), jetMetalMat);
    tailWing.position.set(0, 0.15, -4.4);
    plane.add(tailWing);

    const fin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 2.2, 1.65)), redWingMat);
    fin.position.set(0, 1.25, -4.35);
    plane.add(fin);

    avGroup.add(plane);

    // Park entrance sign
    const avSignTex = makeSignTexture(
      'VECİHİ HÜRKUŞ HAVACILIK PARKI',
      'TEPEBAŞI · HAVACILIK VE TEKNOLOJİ PARKI',
      '#13293d',
      '#e63946',
      '#ffffff',
      '#ffb703',
    );
    resources.push(avSignTex);
    const avSignMat = trackMat(new THREE.MeshBasicMaterial({ map: avSignTex, side: THREE.DoubleSide }));
    const avSign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.2, 1.3)), avSignMat);
    avSign.position.set(0, 2.2, 5.2);
    avGroup.add(avSign);
    root.add(avGroup);
  }

  // =========================================================================
  // 5. ANADOLU ÜNİVERSİTESİ YUNUS EMRE KAMPÜSÜ GİRİŞ KAPISI — [-1627, -1765]
  // =========================================================================
  {
    let ux = -1627;
    let uz = -1765;
    for (const [ox, oz] of [[0, 0], [12, 0], [-12, 0], [0, 12], [0, -12]]) {
      if (!nearAnyRoad(ux + ox, uz + oz, 2.6) && !spatial.blockedBuilding(ux + ox, uz + oz, 2.2)) {
        ux += ox;
        uz += oz;
        break;
      }
    }
    const uy = ground(ux, uz);
    const uniGroup = new THREE.Group();
    uniGroup.position.set(ux, uy, uz);
    const uniBlueMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f3b6e, roughness: 0.45, metalness: 0.25 }));

    for (const px of [-3.4, 3.4]) {
      const pillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 5.4, 0.75)), uniBlueMat);
      pillar.position.set(px, 2.7, 0);
      pillar.castShadow = true;
      uniGroup.add(pillar);
    }
    const lintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.8, 1.25, 0.85)), uniBlueMat);
    lintel.position.set(0, 5.2, 0);
    lintel.castShadow = true;
    uniGroup.add(lintel);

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
    const uniSign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(7.2, 1.65)), uniSignMat);
    uniSign.position.set(0, 5.25, 0.46);
    uniGroup.add(uniSign);
    root.add(uniGroup);
  }

  // =========================================================================
  // 6. PHASE 2 NEIGHBORHOOD, PARK & CIVIC TOTEMS
  // =========================================================================
  const phase2Totems: { title: string; sub: string; x: number; z: number; bg: string; border: string; accent: string }[] = [
    { title: 'ESKİŞEHİR MİLLET BAHÇESİ', sub: 'MERKEZ · YEŞİL ALAN VE PARK', x: -527, z: 586, bg: '#1b4332', border: '#95d5b2', accent: '#b7e4c7' },
    { title: 'DEDE KORKUT PARKI', sub: 'TÜRK DÜNYASI · VİŞNELİK / SÜMER', x: -1990, z: 1232, bg: '#1b4332', border: '#95d5b2', accent: '#b7e4c7' },
    { title: 'TEPEBAŞI BELEDİYESİ', sub: 'HOŞNUDİYE · HİZMET BİNASI', x: -1522, z: -823, bg: '#1d3557', border: '#a8dadc', accent: '#f1faee' },
    { title: 'CASSABA MODERN', sub: 'TEPEBAŞI · YAŞAM MERKEZİ', x: -1656, z: -878, bg: '#2b2d42', border: '#ef233c', accent: '#edf2f4' },
    { title: 'ÖZDİLEK ESKİŞEHİR AVM', sub: 'HOŞNUDİYE · ALIŞVERİŞ MERKEZİ', x: -1825, z: -884, bg: '#003049', border: '#f77f00', accent: '#fcbf49' },
    { title: 'VEGA OUTLET AVM', sub: 'ULUÖNDER · ÇAMLICA', x: -3462, z: -512, bg: '#240046', border: '#c77dff', accent: '#e0aaff' },
    { title: 'ULUÖNDER · GÖLETLİ PARK', sub: 'ULUÖNDER MAHALLESİ', x: -2720, z: -748, bg: '#1b4332', border: '#74c69d', accent: '#b7e4c7' },
    { title: 'BATIKENT MAHALLESİ', sub: 'BATIKENT PARKI · TEPEBAŞI', x: -4968, z: -1414, bg: '#1d3557', border: '#90e0ef', accent: '#caf0f8' },
    { title: 'ÇAMLICA MAHALLESİ', sub: 'TEPEBAŞI · ESKİŞEHİR', x: -4898, z: -231, bg: '#2d3a3a', border: '#a3b18a', accent: '#dad7cd' },
  ];

  for (const spec of phase2Totems) {
    let tx = spec.x;
    let tz = spec.z;
    for (const [ox, oz] of [[0, 0], [10, 0], [-10, 0], [0, 10], [0, -10], [14, 14]]) {
      if (!nearAnyRoad(spec.x + ox, spec.z + oz, 2.4) && !spatial.blockedBuilding(spec.x + ox, spec.z + oz, 1.4)) {
        tx = spec.x + ox;
        tz = spec.z + oz;
        break;
      }
    }
    const ty = ground(tx, tz);
    const tGroup = new THREE.Group();
    tGroup.position.set(tx, ty, tz);

    const post = new THREE.Mesh(totemPostGeo, darkMarbleMat);
    post.position.y = 2.1;
    tGroup.add(post);

    const sTex = makeSignTexture(spec.title, spec.sub, spec.bg, spec.border, '#ffffff', spec.accent);
    resources.push(sTex);
    const sMat = trackMat(new THREE.MeshBasicMaterial({ map: sTex, side: THREE.DoubleSide }));
    const board = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.6, 1.2)), sMat);
    board.position.y = 3.9;
    tGroup.add(board);
    root.add(tGroup);
  }

  scene.add(root);
}
