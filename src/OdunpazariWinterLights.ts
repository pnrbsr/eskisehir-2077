import * as THREE from 'three';
import type { MapData, P } from './MapData';
import { terrainSampler } from './Terrain';

// Curated downhill sledding corridor along Kemal Zeytinoğlu Caddesi
// (Kurşunlu hill +28m -> Atlıhan -> Aynalı Kahve -> Tarihî Odunpazarı Evleri +12.4m)
export const ODUNPAZARI_SLED_ROUTE: P[] = [
  [476.4, 1467.4],
  [464.3, 1440.5],
  [459.7, 1422.2],
  [455.8, 1393.9],
  [444.4, 1371.0],
  [436.3, 1337.4],
  [432.4, 1321.2],
  [430.3, 1312.9],
  [429.4, 1299.8],
  [428.9, 1284.9],
  [421.8, 1258.0],
  [414.7, 1231.7],
];

const OMM_LIGHT_CORRIDOR: P[] = [
  [302.0, 1291.0],
  [287.5, 1312.7],
  [268.0, 1297.0],
  [257.2, 1288.1],
  [272.6, 1268.3],
];

interface SteamPuff {
  mesh: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  phase: number;
}

function makeSignTexture(title: string, sub: string, bgHex: string, accentHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const g = c.getContext('2d')!;

  const grad = g.createLinearGradient(0, 0, 0, c.height);
  grad.addColorStop(0, bgHex);
  grad.addColorStop(1, '#160d0b');
  g.fillStyle = grad;
  g.fillRect(0, 0, c.width, c.height);

  g.strokeStyle = accentHex;
  g.lineWidth = 8;
  g.strokeRect(14, 14, c.width - 28, c.height - 28);
  g.strokeStyle = 'rgba(255, 240, 200, 0.35)';
  g.lineWidth = 3;
  g.strokeRect(28, 28, c.width - 56, c.height - 56);

  g.fillStyle = '#fff8e8';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '900 72px "Segoe UI", Arial, sans-serif';
  g.fillText(title, c.width / 2, 102, c.width - 96);

  g.fillStyle = accentHex;
  g.font = '700 42px "Segoe UI", Arial, sans-serif';
  g.fillText(sub, c.width / 2, 184, c.width - 96);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export class OdunpazariWinterLights {
  readonly root = new THREE.Group();
  private readonly disposables: { dispose(): void }[] = [];
  private readonly bulbMat: THREE.MeshStandardMaterial;
  private readonly starMat: THREE.MeshStandardMaterial;
  private readonly garlandLights: THREE.PointLight[] = [];
  private readonly steam: SteamPuff[] = [];
  private readonly ground: (x: number, z: number) => number;

  constructor(scene: THREE.Scene, mapData: MapData) {
    this.ground = terrainSampler(mapData);
    this.root.name = 'OdunpazariWinterLights';

    this.bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d1,
      emissive: 0xffbe55,
      emissiveIntensity: 3.2,
      roughness: 0.22,
    });
    this.starMat = new THREE.MeshStandardMaterial({
      color: 0xffe8a3,
      emissive: 0xffc64d,
      emissiveIntensity: 3.8,
      roughness: 0.18,
      metalness: 0.25,
    });
    const wireMat = new THREE.MeshStandardMaterial({ color: 0x1d2228, roughness: 0.85 });
    const pineMat = new THREE.MeshStandardMaterial({ color: 0x19452c, roughness: 0.86 });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf3f7fb, roughness: 0.82 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3620, roughness: 0.8 });
    const redRoofMat = new THREE.MeshStandardMaterial({ color: 0x8d2226, roughness: 0.72 });
    const creamRoofMat = new THREE.MeshStandardMaterial({ color: 0xf4ead7, roughness: 0.76 });
    const warmWindowMat = new THREE.MeshStandardMaterial({
      color: 0xffe5ad,
      emissive: 0xffb347,
      emissiveIntensity: 2.6,
      roughness: 0.3,
    });
    const steamMat = new THREE.MeshBasicMaterial({
      color: 0xfff6ea,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });

    this.disposables.push(
      this.bulbMat,
      this.starMat,
      wireMat,
      pineMat,
      snowMat,
      woodMat,
      redRoofMat,
      creamRoofMat,
      warmWindowMat,
      steamMat,
    );

    const bulbPlacements: { x: number; y: number; z: number; scale: number; color: number }[] = [];
    const wirePositions: number[] = [];
    const palette = [0xffd27a, 0xfff3d6, 0xff9e44, 0xff5252, 0xffdf8e];

    // Helper to string overhead festive catenary garlands across a street polyline
    const addStreetGarlands = (pts: P[], spacing: number, halfSpan: number) => {
      let carry = 4;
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
          const anchorY = gy + 5.75;
          const sag = 0.72;

          const steps = 12;
          let prev: [number, number, number] | null = null;
          for (let s = 0; s <= steps; s++) {
            const u = s / steps;
            const px = lx + (rx - lx) * u;
            const pz = lz + (rz - lz) * u;
            const py = anchorY - Math.sin(u * Math.PI) * sag;
            if (prev) {
              wirePositions.push(prev[0], prev[1], prev[2], px, py, pz);
            }
            prev = [px, py, pz];
            if (s > 0 && s < steps) {
              bulbPlacements.push({
                x: px,
                y: py - 0.09,
                z: pz,
                scale: s === steps / 2 ? 1.45 : 1.0,
                color: palette[(spanIndex + s) % palette.length],
              });
            }
          }

          // Center hanging illuminated New Year star / snowflake medallion on alternating spans
          if (spanIndex % 2 === 0) {
            this.addHangingStar(cx, anchorY - sag - 0.34, cz, Math.atan2(dx, dz));
          }
          spanIndex++;
          d += spacing;
        }
        carry = d - segLen;
      }
    };

    addStreetGarlands(ODUNPAZARI_SLED_ROUTE, 13.5, 4.35);
    addStreetGarlands(OMM_LIGHT_CORRIDOR, 13.0, 4.2);

    // Build festive New Year Pine Trees at Odunpazarı Konaklar Square & OMM Plaza
    this.addNewYearTree(408.7, 1243.7, 8.4, pineMat, snowMat, woodMat, bulbPlacements);
    this.addNewYearTree(266.6, 1265.3, 7.2, pineMat, snowMat, woodMat, bulbPlacements);
    this.addNewYearTree(438.4, 1284.8, 6.4, pineMat, snowMat, woodMat, bulbPlacements);

    // Build 2 cozy wooden Odunpazarı Yeni Yıl Pazarı stalls at the bottom of the sled hill
    this.addMarketStall(
      423.7,
      1237.7,
      -1.35,
      'ODUNPAZARI YENİ YIL PAZARI',
      'TARÇINLI SICAK SALEP · KESTANE',
      '#6d1d22',
      '#ffd479',
      woodMat,
      redRoofMat,
      creamRoofMat,
      snowMat,
      warmWindowMat,
      steamMat,
      bulbPlacements,
    );
    this.addMarketStall(
      425.2,
      1246.2,
      -1.42,
      'EL SANATLARI & LÜLETAŞI',
      'YENİ YIL HEDİYELİKLERİ · ODUNPAZARI',
      '#1a4333',
      '#f6cf78',
      woodMat,
      redRoofMat,
      creamRoofMat,
      snowMat,
      warmWindowMat,
      steamMat,
      bulbPlacements,
    );

    // Catenary wire lines in 1 draw call
    if (wirePositions.length > 0) {
      const wireGeo = new THREE.BufferGeometry();
      wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wirePositions, 3));
      const wireMatLine = new THREE.LineBasicMaterial({ color: 0x222933 });
      const lines = new THREE.LineSegments(wireGeo, wireMatLine);
      this.root.add(lines);
      this.disposables.push(wireGeo, wireMatLine);
    }

    // All glowing festive bulbs in 1 single InstancedMesh draw call
    const bulbGeo = new THREE.SphereGeometry(0.105, 8, 6);
    const inst = new THREE.InstancedMesh(bulbGeo, this.bulbMat, bulbPlacements.length);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    for (let i = 0; i < bulbPlacements.length; i++) {
      const b = bulbPlacements[i];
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

    // 3 warm tungsten PointLights positioned along the sled & New Year market route
    const lightAnchors: [number, number, number][] = [
      [444.4, 4.6, 1371.0],
      [416.5, 4.8, 1239.0],
      [272.6, 5.2, 1266.0],
    ];
    for (const [lx, ly, lz] of lightAnchors) {
      const pl = new THREE.PointLight(0xffb95e, 18, 42, 1.7);
      pl.position.set(lx, this.ground(lx, lz) + ly, lz);
      this.root.add(pl);
      this.garlandLights.push(pl);
    }

    scene.add(this.root);
  }

  private addHangingStar(x: number, y: number, z: number, yaw: number) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = yaw;

    const ringGeo = new THREE.TorusGeometry(0.36, 0.045, 6, 18);
    const diamondGeo = new THREE.OctahedronGeometry(0.22, 0);
    this.disposables.push(ringGeo, diamondGeo);

    const ring = new THREE.Mesh(ringGeo, this.starMat);
    group.add(ring);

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
    bulbs: { x: number; y: number; z: number; scale: number; color: number }[],
  ) {
    const baseY = this.ground(x, z);
    const tree = new THREE.Group();
    tree.position.set(x, baseY, z);

    const trunkGeo = new THREE.CylinderGeometry(0.28, 0.38, height * 0.22, 10);
    const trunk = new THREE.Mesh(trunkGeo, woodMat);
    trunk.position.y = height * 0.11;
    trunk.castShadow = true;
    tree.add(trunk);
    this.disposables.push(trunkGeo);

    const tiers = 5;
    const ornamentColors = [0xffd46b, 0xff3b3b, 0xfff3d1, 0xff9d3b, 0x5ee6ff];
    for (let t = 0; t < tiers; t++) {
      const frac = t / tiers;
      const radius = (1 - frac * 0.72) * (height * 0.31);
      const coneH = height * 0.28;
      const tierY = height * 0.2 + frac * (height * 0.66);

      const coneGeo = new THREE.ConeGeometry(radius, coneH, 14);
      const cone = new THREE.Mesh(coneGeo, pineMat);
      cone.position.y = tierY + coneH * 0.42;
      cone.castShadow = true;
      tree.add(cone);

      const snowCapGeo = new THREE.ConeGeometry(radius * 0.96, coneH * 0.26, 14);
      const cap = new THREE.Mesh(snowCapGeo, snowMat);
      cap.position.y = tierY + coneH * 0.19;
      tree.add(cap);
      this.disposables.push(coneGeo, snowCapGeo);

      const ringCount = Math.max(6, Math.round(14 - t * 2));
      for (let k = 0; k < ringCount; k++) {
        const a = (k / ringCount) * Math.PI * 2 + t * 0.55;
        const r = radius * 0.86;
        bulbs.push({
          x: x + Math.cos(a) * r,
          y: baseY + tierY + coneH * 0.22 + (k % 2) * 0.18,
          z: z + Math.sin(a) * r,
          scale: 1.35,
          color: ornamentColors[(t + k) % ornamentColors.length],
        });
      }
    }

    // Glowing golden star topper
    const starGeo = new THREE.OctahedronGeometry(0.46, 0);
    const starA = new THREE.Mesh(starGeo, this.starMat);
    starA.position.y = height + 0.24;
    starA.scale.set(1.0, 1.35, 0.42);
    tree.add(starA);

    const starB = new THREE.Mesh(starGeo, this.starMat);
    starB.position.y = height + 0.24;
    starB.rotation.z = Math.PI / 4;
    starB.scale.set(0.88, 0.88, 0.38);
    tree.add(starB);
    this.disposables.push(starGeo);

    this.root.add(tree);
  }

  private addMarketStall(
    x: number,
    z: number,
    yaw: number,
    title: string,
    sub: string,
    signBg: string,
    signAccent: string,
    woodMat: THREE.Material,
    redRoofMat: THREE.Material,
    creamRoofMat: THREE.Material,
    snowMat: THREE.Material,
    warmWindowMat: THREE.Material,
    steamMat: THREE.Material,
    bulbs: { x: number; y: number; z: number; scale: number; color: number }[],
  ) {
    const baseY = this.ground(x, z);
    const g = new THREE.Group();
    g.position.set(x, baseY, z);
    g.rotation.y = yaw;

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    this.disposables.push(boxGeo);
    const addBox = (mat: THREE.Material, px: number, py: number, pz: number, sx: number, sy: number, sz: number, rx = 0) => {
      const m = new THREE.Mesh(boxGeo, mat);
      m.position.set(px, py, pz);
      m.scale.set(sx, sy, sz);
      m.rotation.x = rx;
      m.castShadow = true;
      g.add(m);
      return m;
    };

    // Wooden kiosk body & counter
    addBox(woodMat, 0, 0.62, 0, 3.8, 1.24, 2.3);
    addBox(woodMat, -1.78, 1.65, 0.95, 0.16, 2.1, 0.16);
    addBox(woodMat, 1.78, 1.65, 0.95, 0.16, 2.1, 0.16);
    addBox(woodMat, 0, 1.65, -0.95, 3.76, 2.1, 0.18);
    // Warm glowing interior backwall & counter display
    addBox(warmWindowMat, 0, 1.68, -0.8, 3.3, 1.35, 0.12);
    addBox(creamRoofMat, 0, 1.26, 1.06, 3.96, 0.11, 0.48);

    // Striped festive gable roof + snow layer
    for (let i = 0; i < 7; i++) {
      const stripeX = (i - 3) * (4.2 / 7);
      addBox(i % 2 === 0 ? redRoofMat : creamRoofMat, stripeX, 2.84, 0.12, 4.2 / 7 + 0.02, 0.14, 2.86, 0.16);
    }
    addBox(snowMat, 0, 2.94, 0.08, 4.16, 0.07, 2.74, 0.16);

    // Illuminated stall sign
    const signTex = makeSignTexture(title, sub, signBg, signAccent);
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissiveMap: signTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.95,
      roughness: 0.35,
    });
    const signGeo = new THREE.PlaneGeometry(3.7, 0.72);
    const sign = new THREE.Mesh(signGeo, signMat);
    sign.position.set(0, 2.42, 1.18);
    g.add(sign);
    this.disposables.push(signTex, signMat, signGeo);

    // Eave fairy bulbs in world space
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    for (let i = -4; i <= 4; i++) {
      const lx = i * 0.44;
      const lz = 1.34;
      bulbs.push({
        x: x + lx * c + lz * s,
        y: baseY + 2.58,
        z: z - lx * s + lz * c,
        scale: 1.1,
        color: i % 2 === 0 ? 0xffd778 : 0xff5a52,
      });
    }

    // Rising hot salep / roasted chestnut steam wisps
    const puffGeo = new THREE.SphereGeometry(0.16, 8, 6);
    this.disposables.push(puffGeo);
    for (let p = 0; p < 4; p++) {
      const puff = new THREE.Mesh(puffGeo, steamMat);
      const wx = x + 0.55 * c + 0.95 * s;
      const wz = z - 0.55 * s + 0.95 * c;
      this.root.add(puff);
      this.steam.push({
        mesh: puff,
        baseX: wx,
        baseY: baseY + 1.45,
        baseZ: wz,
        phase: p * 0.25,
      });
    }

    this.root.add(g);
  }

  update(clock: number, playerX: number, playerZ: number, evening: boolean) {
    const dist = Math.hypot(playerX - 375, playerZ - 1340);
    this.root.visible = dist < 420;
    if (!this.root.visible) return;

    const twinkle = Math.sin(clock * 3.1) * 0.25 + Math.cos(clock * 5.3) * 0.12;
    this.bulbMat.emissiveIntensity = (evening ? 3.85 : 1.35) + twinkle;
    this.starMat.emissiveIntensity = (evening ? 4.4 : 1.6) + twinkle * 1.1;

    for (let i = 0; i < this.garlandLights.length; i++) {
      const pl = this.garlandLights[i];
      pl.visible = evening;
      if (evening) {
        pl.intensity = 20 + Math.sin(clock * 2.4 + i * 1.7) * 2.2;
      }
    }

    for (const s of this.steam) {
      const cycle = ((clock * 0.46 + s.phase) % 1 + 1) % 1;
      s.mesh.position.set(
        s.baseX + Math.sin(clock * 1.4 + s.phase * 6) * 0.22,
        s.baseY + cycle * 2.1,
        s.baseZ + Math.cos(clock * 1.1 + s.phase * 5) * 0.18,
      );
      s.mesh.scale.setScalar(0.55 + cycle * 1.45);
      s.mesh.visible = cycle < 0.92;
    }
  }

  dispose() {
    for (const d of this.disposables) d.dispose();
  }
}
