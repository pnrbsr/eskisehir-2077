import * as THREE from 'three';
import type { MapData, P } from './MapData';
import { terrainSampler } from './Terrain';

// Real December 2026 -> 2027 New Year lighting corridors in central Eskişehir:
// 1. Köprübaşı (İki Eylül Cd. bridge over Porsuk) — illuminated LED light tunnel
// 2. Adalar / Porsuk Bulvarı & Göksu Köprüsü — "2027 Mutlu Yıllar" arches & riverside garlands
// 3. Doktorlar Caddesi (İsmet İnönü 1 Blv.) — high-clearance overhead LED garlands (above ESTRAM)
// 4. Ulus Anıtı Plaza — illuminated New Year pine tree & 2027 souvenir photo frame

const KOPRUBASI_TUNNEL: [P, P] = [
  [-70.5, -43.5],
  [-81.6, -7.6],
];

const GOKSU_BRIDGE: [P, P] = [
  [-107.0, -86.3],
  [-131.0, -64.4],
];

const ADALAR_NORTH_PROMENADE: P[] = [
  [-107.0, -86.3],
  [-126.6, -93.4],
  [-156.4, -101.9],
  [-186.7, -112.3],
  [-201.8, -116.4],
  [-220.4, -124.7],
  [-245.8, -140.5],
  [-268.0, -156.5],
];

const ADALAR_SOUTH_PROMENADE: P[] = [
  [-140.0, -56.3],
  [-198.2, -79.4],
  [-266.5, -111.2],
  [-292.8, -127.7],
  [-318.3, -143.8],
];

const ADALAR_FOOTBRIDGE: [P, P] = [
  [-285.9, -137.0],
  [-273.5, -153.9],
];

const DOKTORLAR_CORRIDOR: P[] = [
  [-123.6, -125.5],
  [-184.7, -158.0],
  [-233.5, -182.7],
  [-269.7, -209.6],
  [-336.5, -259.9],
  [-370.2, -286.3],
  [-404.9, -316.2],
  [-448.8, -352.9],
  [-519.4, -408.1],
];

interface BulbPlacement {
  x: number;
  y: number;
  z: number;
  scale: number;
  color: number;
}

function makeNeonBannerTexture(title: string, sub: string, accentHex = '#ffd778', bgHex = '#0d1b34'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const g = c.getContext('2d')!;

  const grad = g.createLinearGradient(0, 0, c.width, c.height);
  grad.addColorStop(0, bgHex);
  grad.addColorStop(0.5, '#17294a');
  grad.addColorStop(1, bgHex);
  g.fillStyle = grad;
  g.fillRect(0, 0, c.width, c.height);

  g.strokeStyle = accentHex;
  g.lineWidth = 10;
  g.strokeRect(14, 14, c.width - 28, c.height - 28);
  g.strokeStyle = 'rgba(255, 245, 215, 0.45)';
  g.lineWidth = 3;
  g.strokeRect(30, 30, c.width - 60, c.height - 60);

  g.shadowColor = accentHex;
  g.shadowBlur = 18;
  g.fillStyle = '#fffaf0';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '900 84px "Segoe UI", Arial, sans-serif';
  g.fillText(title, c.width / 2, 102, c.width - 88);

  g.shadowBlur = 10;
  g.fillStyle = accentHex;
  g.font = '700 42px "Segoe UI", Arial, sans-serif';
  g.fillText(sub, c.width / 2, 186, c.width - 88);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export class CenterNewYearLights {
  readonly root = new THREE.Group();
  private readonly disposables: { dispose(): void }[] = [];
  private readonly bulbMat: THREE.MeshStandardMaterial;
  private readonly tubeMat: THREE.MeshStandardMaterial;
  private readonly iceTubeMat: THREE.MeshStandardMaterial;
  private readonly starMat: THREE.MeshStandardMaterial;
  private readonly bannerMats: THREE.MeshStandardMaterial[] = [];
  private readonly pointLights: THREE.PointLight[] = [];
  private readonly ground: (x: number, z: number) => number;

  constructor(scene: THREE.Scene, mapData: MapData) {
    this.ground = terrainSampler(mapData);
    this.root.name = 'CenterNewYearLights';

    this.bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff6dc,
      emissive: 0xffc65c,
      emissiveIntensity: 3.4,
      roughness: 0.2,
    });
    this.tubeMat = new THREE.MeshStandardMaterial({
      color: 0xfff2c6,
      emissive: 0xffbe4f,
      emissiveIntensity: 2.6,
      roughness: 0.25,
      metalness: 0.15,
    });
    this.iceTubeMat = new THREE.MeshStandardMaterial({
      color: 0xe6f6ff,
      emissive: 0x8ad8ff,
      emissiveIntensity: 2.4,
      roughness: 0.22,
      metalness: 0.15,
    });
    this.starMat = new THREE.MeshStandardMaterial({
      color: 0xffebb3,
      emissive: 0xffca54,
      emissiveIntensity: 3.8,
      roughness: 0.18,
      metalness: 0.25,
    });
    const frameMetalMat = new THREE.MeshStandardMaterial({ color: 0x202938, roughness: 0.65, metalness: 0.45 });
    const pineMat = new THREE.MeshStandardMaterial({ color: 0x17442a, roughness: 0.86 });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf3f7fb, roughness: 0.82 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x56321d, roughness: 0.82 });

    this.disposables.push(
      this.bulbMat,
      this.tubeMat,
      this.iceTubeMat,
      this.starMat,
      frameMetalMat,
      pineMat,
      snowMat,
      woodMat,
    );

    const bulbs: BulbPlacement[] = [];
    const wirePositions: number[] = [];
    const warmPalette = [0xffd87c, 0xfff5dc, 0xffae4a, 0x9be2ff, 0xffe49b];

    // 1. Köprübaşı Illuminated LED Light Tunnel
    this.addLightTunnel(KOPRUBASI_TUNNEL[0], KOPRUBASI_TUNNEL[1], 4.2, 4.7, 11, frameMetalMat, bulbs, wirePositions);

    // 2. Adalar / Porsuk Bulvarı "2027 Mutlu Yıllar" arches & riverside garlands
    this.addFestiveArch(
      [-119.0, -75.4],
      Math.atan2(GOKSU_BRIDGE[1][0] - GOKSU_BRIDGE[0][0], GOKSU_BRIDGE[1][1] - GOKSU_BRIDGE[0][1]),
      5.1,
      5.4,
      '2027 MUTLU YILLAR',
      'ADALAR · PORSUK BULVARI',
      frameMetalMat,
      bulbs,
    );
    this.addFestiveArch(
      [-190.0, -96.5],
      Math.atan2(-266.5 - -140.0, -111.2 - -56.3),
      4.4,
      4.9,
      '2027 · ESKİŞEHİR',
      'PORSUK KIYISI · YENİ YIL',
      frameMetalMat,
      bulbs,
    );
    this.addStreetGarlands(ADALAR_NORTH_PROMENADE, 15.0, 3.6, 5.4, 0.55, warmPalette, bulbs, wirePositions);
    this.addStreetGarlands(ADALAR_SOUTH_PROMENADE, 15.5, 3.8, 5.4, 0.58, warmPalette, bulbs, wirePositions);
    this.addLightTunnel(ADALAR_FOOTBRIDGE[0], ADALAR_FOOTBRIDGE[1], 2.5, 3.8, 6, frameMetalMat, bulbs, wirePositions, false);

    // 3. Doktorlar Caddesi (İsmet İnönü 1 Blv.) overhead garlands (high clearance for ESTRAM)
    this.addStreetGarlands(DOKTORLAR_CORRIDOR, 18.0, 5.4, 6.8, 0.65, warmPalette, bulbs, wirePositions);
    this.addFestiveArch(
      [-355.0, -274.5],
      Math.atan2(-404.9 - -336.5, -316.2 - -259.9),
      5.6,
      6.7,
      '2027 MUTLU YILLAR',
      'DOKTORLAR CADDESİ · ESKİŞEHİR',
      frameMetalMat,
      bulbs,
    );

    // 4. Ulus Anıtı New Year Pine Trees (flanking the monument, never blocking it) & human-scale 2027 Photo Frame
    this.addNewYearTree(-653.5, -477.5, 5.8, pineMat, snowMat, woodMat, bulbs);
    this.addNewYearTree(-670.5, -504.5, 5.8, pineMat, snowMat, woodMat, bulbs);
    this.addRoundaboutLightRing(-661.7, -491.0, 14.5, bulbs, wirePositions);
    this.addPhotoFrame(-636.0, -478.0, Math.atan2(-634.0 - -636.0, -468.0 - -478.0), frameMetalMat, bulbs);

    // Build all catenary wires in 1 draw call
    if (wirePositions.length > 0) {
      const wireGeo = new THREE.BufferGeometry();
      wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wirePositions, 3));
      const wireLineMat = new THREE.LineBasicMaterial({ color: 0x222a38 });
      this.root.add(new THREE.LineSegments(wireGeo, wireLineMat));
      this.disposables.push(wireGeo, wireLineMat);
    }

    // Build all glowing LED bulbs in 1 single InstancedMesh draw call
    const bulbGeo = new THREE.SphereGeometry(0.11, 8, 6);
    const inst = new THREE.InstancedMesh(bulbGeo, this.bulbMat, bulbs.length);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    for (let i = 0; i < bulbs.length; i++) {
      const b = bulbs[i];
      dummy.position.set(b.x, b.y, b.z);
      dummy.scale.setScalar(b.scale);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      col.setHex(b.color);
      inst.setColorAt(i, col);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    this.root.add(inst);
    this.disposables.push(bulbGeo, inst);

    // 4 warm tungsten PointLights — one per festive hub (active only in evening mode)
    const anchors: [number, number, number][] = [
      [-76.0, 4.4, -25.5],   // Köprübaşı light tunnel
      [-156.0, 4.8, -88.0],  // Adalar / Göksu
      [-355.0, 5.8, -274.5], // Doktorlar Caddesi
      [-653.0, 7.5, -485.0], // Ulus Anıtı monument & New Year plaza
    ];
    for (const [lx, ly, lz] of anchors) {
      const pl = new THREE.PointLight(0xffc366, 22, 52, 1.65);
      pl.position.set(lx, this.ground(lx, lz) + ly, lz);
      this.root.add(pl);
      this.pointLights.push(pl);
    }

    scene.add(this.root);
  }

  private addLightTunnel(
    start: P,
    end: P,
    halfSpan: number,
    archHeight: number,
    ribCount: number,
    metalMat: THREE.Material,
    bulbs: BulbPlacement[],
    wirePositions: number[],
    withHeaderSigns = true,
  ) {
    const dx = end[0] - start[0];
    const dz = end[1] - start[1];
    const len = Math.hypot(dx, dz);
    if (len < 1) return;
    const ux = dx / len;
    const uz = dz / len;
    const nx = -uz;
    const nz = ux;
    const yaw = Math.atan2(ux, uz);

    const postGeo = new THREE.CylinderGeometry(0.08, 0.09, 2.35, 8);
    const archGeo = new THREE.TorusGeometry(halfSpan, 0.085, 8, 28, Math.PI);
    this.disposables.push(postGeo, archGeo);

    const ribPoints: [number, number, number][][] = [];
    const arcSamples = 14;
    const palette = [0xffe08a, 0xfff8e6, 0xa3e4ff, 0xffbc57];

    for (let r = 0; r < ribCount; r++) {
      const t = ribCount > 1 ? r / (ribCount - 1) : 0.5;
      const cx = start[0] + dx * t;
      const cz = start[1] + dz * t;
      const gy = this.ground(cx, cz);
      const springY = gy + Math.max(2.1, archHeight - halfSpan);

      const ribGroup = new THREE.Group();
      ribGroup.position.set(cx, gy, cz);
      ribGroup.rotation.y = yaw;

      // Side support posts
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(postGeo, metalMat);
        post.position.set(side * halfSpan, 1.18, 0);
        ribGroup.add(post);
      }

      // Glowing semicircular LED arch rib
      const arch = new THREE.Mesh(archGeo, r % 2 === 0 ? this.tubeMat : this.iceTubeMat);
      arch.position.set(0, springY - gy, 0);
      ribGroup.add(arch);
      this.root.add(ribGroup);

      // Sample world points along this arch for dense fairy bulbs + longitudinal stringers
      const pts: [number, number, number][] = [];
      for (let s = 0; s <= arcSamples; s++) {
        const a = (s / arcSamples) * Math.PI;
        const localX = Math.cos(a) * halfSpan;
        const localY = springY + Math.sin(a) * halfSpan;
        const wx = cx + nx * localX;
        const wz = cz + nz * localX;
        pts.push([wx, localY, wz]);
        bulbs.push({
          x: wx,
          y: localY - 0.06,
          z: wz,
          scale: s === arcSamples / 2 ? 1.45 : 1.05,
          color: palette[(r + s) % palette.length],
        });
      }
      ribPoints.push(pts);
    }

    // Connect ribs longitudinally with glowing curtain lines + intermediate bulbs
    for (let r = 1; r < ribPoints.length; r++) {
      for (let s = 1; s < arcSamples; s += 2) {
        const p0 = ribPoints[r - 1][s];
        const p1 = ribPoints[r][s];
        wirePositions.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2]);
        bulbs.push({
          x: (p0[0] + p1[0]) * 0.5,
          y: (p0[1] + p1[1]) * 0.5 - 0.08,
          z: (p0[2] + p1[2]) * 0.5,
          scale: 0.92,
          color: (r + s) % 3 === 0 ? 0xa3e4ff : 0xffe296,
        });
      }
    }

    if (withHeaderSigns) {
      this.addBannerSign(start[0], this.ground(start[0], start[1]) + archHeight + 0.55, start[1], yaw, '2027 MUTLU YILLAR', 'KÖPRÜBAŞI IŞIKLI TÜNEL', 5.2, 1.05);
      this.addBannerSign(end[0], this.ground(end[0], end[1]) + archHeight + 0.55, end[1], yaw + Math.PI, '2027 MUTLU YILLAR', 'KÖPRÜBAŞI · ESKİŞEHİR', 5.2, 1.05);
    }
  }

  private addFestiveArch(
    center: P,
    yaw: number,
    halfSpan: number,
    height: number,
    title: string,
    sub: string,
    metalMat: THREE.Material,
    bulbs: BulbPlacement[],
  ) {
    const [cx, cz] = center;
    const gy = this.ground(cx, cz);
    const g = new THREE.Group();
    g.position.set(cx, gy, cz);
    g.rotation.y = yaw;

    const postGeo = new THREE.CylinderGeometry(0.11, 0.13, height, 10);
    const beamGeo = new THREE.BoxGeometry(halfSpan * 2 + 0.4, 0.18, 0.18);
    this.disposables.push(postGeo, beamGeo);

    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(postGeo, metalMat);
      post.position.set(side * halfSpan, height * 0.5, 0);
      g.add(post);

      const glowStrip = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, height * 0.85, 6), this.tubeMat);
      glowStrip.position.set(side * (halfSpan - 0.14), height * 0.5, 0);
      g.add(glowStrip);
      this.disposables.push(glowStrip.geometry);
    }

    const beam = new THREE.Mesh(beamGeo, this.tubeMat);
    beam.position.set(0, height, 0);
    g.add(beam);
    this.root.add(g);

    this.addBannerSign(cx, gy + height + 0.65, cz, yaw, title, sub, Math.min(6.4, halfSpan * 1.45), 1.25);

    // Crown bulbs along top bar
    const nx = -Math.cos(yaw);
    const nz = Math.sin(yaw);
    for (let i = -5; i <= 5; i++) {
      const offset = (i / 5) * halfSpan;
      bulbs.push({
        x: cx + nx * offset,
        y: gy + height - 0.12,
        z: cz + nz * offset,
        scale: 1.35,
        color: i % 2 === 0 ? 0xffd778 : 0x9be2ff,
      });
    }
  }

  private addBannerSign(
    x: number,
    y: number,
    z: number,
    yaw: number,
    title: string,
    sub: string,
    width: number,
    height: number,
  ) {
    const tex = makeNeonBannerTexture(title, sub);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 1.15,
      roughness: 0.3,
    });
    const geo = new THREE.PlaneGeometry(width, height);
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = yaw;

    const front = new THREE.Mesh(geo, mat);
    front.position.z = 0.03;
    group.add(front);

    const back = new THREE.Mesh(geo, mat);
    back.position.z = -0.03;
    back.rotation.y = Math.PI;
    group.add(back);

    this.root.add(group);
    this.bannerMats.push(mat);
    this.disposables.push(tex, mat, geo);
  }

  private addStreetGarlands(
    pts: P[],
    spacing: number,
    halfSpan: number,
    anchorHeight: number,
    sag: number,
    palette: number[],
    bulbs: BulbPlacement[],
    wirePositions: number[],
  ) {
    let carry = 5;
    let spanIndex = 0;
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1];
      const [bx, bz] = pts[i];
      const segLen = Math.hypot(bx - ax, bz - az);
      if (segLen < 1) continue;
      const dx = (bx - ax) / segLen;
      const dz = (bz - az) / segLen;
      const nx = -dz;
      const nz = dx;

      let d = carry;
      while (d <= segLen) {
        const cx = ax + dx * d;
        const cz = az + dz * d;
        const gy = this.ground(cx, cz);
        const lx = cx - nx * halfSpan;
        const lz = cz - nz * halfSpan;
        const rx = cx + nx * halfSpan;
        const rz = cz + nz * halfSpan;
        const anchorY = gy + anchorHeight;

        const steps = 10;
        let prev: [number, number, number] | null = null;
        for (let s = 0; s <= steps; s++) {
          const u = s / steps;
          const px = lx + (rx - lx) * u;
          const pz = lz + (rz - lz) * u;
          const py = anchorY - Math.sin(u * Math.PI) * sag;
          if (prev) wirePositions.push(prev[0], prev[1], prev[2], px, py, pz);
          prev = [px, py, pz];
          if (s > 0 && s < steps) {
            bulbs.push({
              x: px,
              y: py - 0.09,
              z: pz,
              scale: s === steps / 2 ? 1.45 : 1.0,
              color: palette[(spanIndex + s) % palette.length],
            });
          }
        }

        if (spanIndex % 2 === 0) {
          this.addHangingStar(cx, anchorY - sag - 0.38, cz, Math.atan2(dx, dz));
        }
        spanIndex++;
        d += spacing;
      }
      carry = d - segLen;
    }
  }

  private addHangingStar(x: number, y: number, z: number, yaw: number) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = yaw;

    const ringGeo = new THREE.TorusGeometry(0.42, 0.05, 6, 18);
    const diamondGeo = new THREE.OctahedronGeometry(0.24, 0);
    this.disposables.push(ringGeo, diamondGeo);

    group.add(new THREE.Mesh(ringGeo, this.starMat));

    const core = new THREE.Mesh(diamondGeo, this.starMat);
    core.scale.set(1.15, 1.45, 0.45);
    group.add(core);

    const cross = new THREE.Mesh(diamondGeo, this.starMat);
    cross.rotation.z = Math.PI / 4;
    cross.scale.set(0.95, 0.95, 0.4);
    group.add(cross);

    this.root.add(group);
  }

  private addNewYearTree(
    x: number,
    z: number,
    height: number,
    pineMat: THREE.Material,
    snowMat: THREE.Material,
    woodMat: THREE.Material,
    bulbs: BulbPlacement[],
  ) {
    const baseY = this.ground(x, z);
    const tree = new THREE.Group();
    tree.position.set(x, baseY, z);

    const trunkGeo = new THREE.CylinderGeometry(0.3, 0.42, height * 0.2, 10);
    const trunk = new THREE.Mesh(trunkGeo, woodMat);
    trunk.position.y = height * 0.1;
    trunk.castShadow = true;
    tree.add(trunk);
    this.disposables.push(trunkGeo);

    const tiers = 5;
    const ornamentColors = [0xffd875, 0xff4545, 0xfff5db, 0x7ce0ff, 0xffa742];
    for (let t = 0; t < tiers; t++) {
      const frac = t / tiers;
      const radius = (1 - frac * 0.72) * (height * 0.31);
      const coneH = height * 0.28;
      const tierY = height * 0.18 + frac * (height * 0.68);

      const coneGeo = new THREE.ConeGeometry(radius, coneH, 14);
      const cone = new THREE.Mesh(coneGeo, pineMat);
      cone.position.y = tierY + coneH * 0.42;
      cone.castShadow = true;
      tree.add(cone);

      const snowCapGeo = new THREE.ConeGeometry(radius * 0.96, coneH * 0.25, 14);
      const cap = new THREE.Mesh(snowCapGeo, snowMat);
      cap.position.y = tierY + coneH * 0.19;
      tree.add(cap);
      this.disposables.push(coneGeo, snowCapGeo);

      const ringCount = Math.max(6, Math.round(16 - t * 2));
      for (let k = 0; k < ringCount; k++) {
        const a = (k / ringCount) * Math.PI * 2 + t * 0.55;
        const r = radius * 0.87;
        bulbs.push({
          x: x + Math.cos(a) * r,
          y: baseY + tierY + coneH * 0.22 + (k % 2) * 0.2,
          z: z + Math.sin(a) * r,
          scale: 1.4,
          color: ornamentColors[(t + k) % ornamentColors.length],
        });
      }
    }

    const starGeo = new THREE.OctahedronGeometry(0.54, 0);
    const starA = new THREE.Mesh(starGeo, this.starMat);
    starA.position.y = height + 0.28;
    starA.scale.set(1.0, 1.4, 0.44);
    tree.add(starA);

    const starB = new THREE.Mesh(starGeo, this.starMat);
    starB.position.y = height + 0.28;
    starB.rotation.z = Math.PI / 4;
    starB.scale.set(0.9, 0.9, 0.38);
    tree.add(starB);
    this.disposables.push(starGeo);

    this.root.add(tree);
  }

  private addRoundaboutLightRing(
    cx: number,
    cz: number,
    radius: number,
    bulbs: BulbPlacement[],
    wirePositions: number[],
  ) {
    const segs = 32;
    const palette = [0xffd87c, 0xfff5dc, 0x9be2ff, 0xffb347];
    let prev: [number, number, number] | null = null;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const wx = cx + Math.cos(a) * radius;
      const wz = cz + Math.sin(a) * radius;
      const wy = this.ground(wx, wz) + 1.15;
      if (prev) wirePositions.push(prev[0], prev[1], prev[2], wx, wy, wz);
      prev = [wx, wy, wz];
      if (i < segs) {
        bulbs.push({
          x: wx,
          y: wy + 0.06,
          z: wz,
          scale: i % 4 === 0 ? 1.3 : 0.95,
          color: palette[i % palette.length],
        });
      }
    }
  }

  private addPhotoFrame(x: number, z: number, yaw: number, metalMat: THREE.Material, bulbs: BulbPlacement[]) {
    const baseY = this.ground(x, z);
    const g = new THREE.Group();
    g.position.set(x, baseY, z);
    g.rotation.y = yaw;

    const w = 2.2;
    const h = 2.15;
    const baseGeo = new THREE.BoxGeometry(w + 0.4, 0.24, 0.6);
    const pillarGeo = new THREE.BoxGeometry(0.14, h, 0.14);
    const topGeo = new THREE.BoxGeometry(w + 0.14, 0.16, 0.14);
    this.disposables.push(baseGeo, pillarGeo, topGeo);

    const base = new THREE.Mesh(baseGeo, metalMat);
    base.position.set(0, 0.12, 0);
    g.add(base);

    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(pillarGeo, this.tubeMat);
      p.position.set(side * (w * 0.5), 0.24 + h * 0.5, 0);
      g.add(p);
    }

    const top = new THREE.Mesh(topGeo, this.tubeMat);
    top.position.set(0, 0.24 + h, 0);
    g.add(top);

    const bot = new THREE.Mesh(topGeo, this.iceTubeMat);
    bot.position.set(0, 0.28, 0);
    g.add(bot);

    this.root.add(g);

    this.addBannerSign(x, baseY + h + 0.62, z, yaw, '2027 · ESKİŞEHİR', 'ULUS ANITI · MUTLU YILLAR', 2.45, 0.58);

    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    for (let i = -3; i <= 3; i++) {
      const lx = (i / 3) * (w * 0.5);
      bulbs.push({
        x: x + lx * c,
        y: baseY + h + 0.24,
        z: z - lx * s,
        scale: 1.0,
        color: i % 2 === 0 ? 0xffd778 : 0x9be2ff,
      });
    }
  }

  update(clock: number, playerX: number, playerZ: number, evening: boolean) {
    const dist = Math.hypot(playerX - -320, playerZ - -230);
    this.root.visible = dist < 950;
    if (!this.root.visible) return;

    const twinkle = Math.sin(clock * 3.0) * 0.28 + Math.cos(clock * 5.1) * 0.14;
    this.bulbMat.emissiveIntensity = (evening ? 4.0 : 1.4) + twinkle;
    this.tubeMat.emissiveIntensity = (evening ? 3.1 : 1.1) + twinkle * 0.6;
    this.iceTubeMat.emissiveIntensity = (evening ? 2.9 : 1.0) - twinkle * 0.5;
    this.starMat.emissiveIntensity = (evening ? 4.5 : 1.65) + twinkle * 1.1;

    const bannerIntensity = evening ? 1.35 : 0.72;
    for (const m of this.bannerMats) m.emissiveIntensity = bannerIntensity;

    for (let i = 0; i < this.pointLights.length; i++) {
      const pl = this.pointLights[i];
      pl.visible = evening;
      if (evening) {
        pl.intensity = 24 + Math.sin(clock * 2.3 + i * 1.6) * 2.5;
      }
    }
  }

  dispose() {
    for (const d of this.disposables) d.dispose();
  }
}
