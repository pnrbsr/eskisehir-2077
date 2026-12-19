import * as THREE from 'three';
import type { MapData } from './MapData';
import { terrainSampler } from './Terrain';

export const KARE_KAHVE_POI_ID = -260006;

// Anchored on Erenkuş Sokak No:6 in Kanlıkavak, facing SSE toward the street & Porsuk running corridor
export const KARE_KAHVE_ANCHOR = {
  x: -1859.0,
  z: 838.6,
  yaw: 0.48,
  width: 10.6,
  depth: 6.6,
  height: 3.9,
  frontX: -1855.2,
  frontZ: 846.0,
} as const;

interface SteamWisp {
  mesh: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  phase: number;
}

interface GuestAnim {
  root: THREE.Group;
  head: THREE.Object3D;
  baseYaw: number;
  phase: number;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function createMainSignTexture(): THREE.CanvasTexture {
  const w = 1536;
  const h = 360;
  const [c, g] = makeCanvas(w, h);

  // Matte architectural charcoal-espresso metal backing
  const bg = g.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#1a1816');
  bg.addColorStop(1, '#100e0d');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);

  // Warm subtle brass border
  g.strokeStyle = 'rgba(229, 193, 132, 0.55)';
  g.lineWidth = 5;
  g.strokeRect(18, 18, w - 36, h - 36);

  // Geometric "KARE" (Square) architectural emblem on the left
  const sx = 175;
  const sy = h / 2;
  const boxSize = 186;
  g.strokeStyle = '#fbf4e8';
  g.lineWidth = 12;
  g.strokeRect(sx - boxSize / 2, sy - boxSize / 2, boxSize, boxSize);
  g.strokeStyle = '#e5be7e';
  g.lineWidth = 4;
  g.strokeRect(sx - boxSize / 2 + 18, sy - boxSize / 2 + 18, boxSize - 36, boxSize - 36);

  g.fillStyle = '#fffaf0';
  g.font = '900 92px "Segoe UI", Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('K', sx, sy + 4);

  // Main brand title
  g.shadowColor = 'rgba(255, 210, 140, 0.35)';
  g.shadowBlur = 18;
  g.fillStyle = '#fffaf2';
  g.font = '900 132px "Segoe UI", Arial, sans-serif';
  g.fillText('KARE KAHVE', 880, 142);
  g.shadowBlur = 0;

  g.fillStyle = '#e5be7e';
  g.fillRect(420, 224, 920, 4);

  g.fillStyle = '#f0dec2';
  g.font = '700 44px "Segoe UI", Arial, sans-serif';
  g.fillText('SPECIALTY COFFEE  ·  KANLIKAVAK', 880, 286);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createBladeSignTexture(): THREE.CanvasTexture {
  const s = 512;
  const [c, g] = makeCanvas(s, s);
  g.fillStyle = '#171513';
  g.fillRect(0, 0, s, s);
  g.strokeStyle = '#fbf4e8';
  g.lineWidth = 22;
  g.strokeRect(42, 42, s - 84, s - 84);
  g.strokeStyle = '#e5be7e';
  g.lineWidth = 6;
  g.strokeRect(72, 72, s - 144, s - 144);

  g.fillStyle = '#fffaf0';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '900 112px "Segoe UI", Arial, sans-serif';
  g.fillText('KARE', s / 2, s * 0.44);
  g.fillStyle = '#e5be7e';
  g.font = '700 48px "Segoe UI", Arial, sans-serif';
  g.fillText('KAHVE', s / 2, s * 0.68);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createMenuBoardTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 448;
  const [c, g] = makeCanvas(w, h);
  g.fillStyle = '#181614';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#d9b171';
  g.lineWidth = 8;
  g.strokeRect(16, 16, w - 32, h - 32);

  g.textAlign = 'center';
  g.fillStyle = '#f2cc8c';
  g.font = '800 46px "Segoe UI", Arial, sans-serif';
  g.fillText('KARE KAHVE  ·  KANLIKAVAK', w / 2, 74);

  g.fillStyle = 'rgba(217,177,113,0.45)';
  g.fillRect(96, 106, w - 192, 3);

  g.textAlign = 'left';
  g.fillStyle = '#faf4ea';
  g.font = '700 33px "Segoe UI", Arial, sans-serif';
  const left = ['ESPRESSO / CORTADO', 'FLAT WHITE / LATTE', 'V60 · FİLTRE KAHVE', 'MATCHA LATTE', 'SICAK ÇİKOLATA'];
  const right = ['TEREYAĞLI KRUVASAN', 'SAN SEBASTIAN', 'HAVUÇLU KEK', 'GRANOLA BOWL', 'RUN CLUB BULUŞMA'];
  left.forEach((line, i) => g.fillText(line, 64, 166 + i * 54));
  g.fillStyle = '#e8c488';
  right.forEach((line, i) => g.fillText(line, 560, 166 + i * 54));

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createAFrameTexture(): THREE.CanvasTexture {
  const w = 384;
  const h = 512;
  const [c, g] = makeCanvas(w, h);
  g.fillStyle = '#1d1b19';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#e5be7e';
  g.lineWidth = 10;
  g.strokeRect(16, 16, w - 32, h - 32);

  g.textAlign = 'center';
  g.fillStyle = '#ffffff';
  g.font = '900 46px "Segoe UI", Arial, sans-serif';
  g.fillText('KARE KAHVE', w / 2, 84);

  g.fillStyle = '#e5be7e';
  g.font = '700 28px "Segoe UI", Arial, sans-serif';
  g.fillText('KANLIKAVAK RUN CLUB', w / 2, 140);

  g.fillStyle = 'rgba(229,190,126,0.45)';
  g.fillRect(54, 168, w - 108, 3);

  g.fillStyle = '#f8f2e7';
  g.font = '700 30px "Segoe UI", Arial, sans-serif';
  ['• V60 / FİLTRE', '• FLAT WHITE', '• MATCHA LATTE', '• TAZE KRUVASAN'].forEach((t, i) => {
    g.fillText(t, w / 2, 224 + i * 56);
  });

  g.fillStyle = '#e5be7e';
  g.font = '800 26px "Segoe UI", Arial, sans-serif';
  g.fillText('KOŞU SONRASI BURADAYIZ', w / 2, 462);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class KareKahveCafe {
  readonly group = new THREE.Group();
  private disposables: Array<{ dispose(): void }> = [];
  private steam: SteamWisp[] = [];
  private guests: GuestAnim[] = [];
  private bulbMat: THREE.MeshStandardMaterial;
  private flameMat: THREE.MeshStandardMaterial;

  constructor(scene: THREE.Scene, data: MapData, contactShadow: THREE.Texture) {
    const groundY = terrainSampler(data)(KARE_KAHVE_ANCHOR.x, KARE_KAHVE_ANCHOR.z);
    this.group.position.set(KARE_KAHVE_ANCHOR.x, groundY, KARE_KAHVE_ANCHOR.z);
    this.group.rotation.y = KARE_KAHVE_ANCHOR.yaw;

    const W = KARE_KAHVE_ANCHOR.width;
    const D = KARE_KAHVE_ANCHOR.depth;
    const H = KARE_KAHVE_ANCHOR.height;

    const steelMat = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.42, metalness: 0.65 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x8e8b85, roughness: 0.9 });
    const cedarMat = new THREE.MeshStandardMaterial({ color: 0x9c6b43, roughness: 0.78 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x563822, roughness: 0.84 });
    const warmWallMat = new THREE.MeshStandardMaterial({
      color: 0xf4e8d4,
      emissive: 0x6b451c,
      emissiveIntensity: 0.35,
      roughness: 0.85,
    });
    const floorMat = new THREE.MeshStandardMaterial({ color: 0xcab99f, roughness: 0.82 });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf0f6fb, roughness: 0.88 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xdcebf5,
      roughness: 0.08,
      metalness: 0.12,
      transparent: true,
      opacity: 0.28,
    });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd8ae68, roughness: 0.3, metalness: 0.82 });
    const foliageMat = new THREE.MeshStandardMaterial({ color: 0x2f533a, roughness: 0.9 });
    const cupMat = new THREE.MeshStandardMaterial({ color: 0xfbf8f1, roughness: 0.35 });
    const steamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.46, depthWrite: false });
    this.bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff5d8,
      emissive: 0xffc668,
      emissiveIntensity: 2.3,
      roughness: 0.18,
    });
    this.flameMat = new THREE.MeshStandardMaterial({
      color: 0xffb357,
      emissive: 0xff6e1a,
      emissiveIntensity: 2.4,
      roughness: 0.25,
    });

    const signTex = createMainSignTexture();
    const bladeTex = createBladeSignTexture();
    const menuTex = createMenuBoardTexture();
    const aFrameTex = createAFrameTexture();
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: 0xffd592,
      emissiveMap: signTex,
      emissiveIntensity: 0.72,
      roughness: 0.32,
    });
    const bladeMat = new THREE.MeshStandardMaterial({
      map: bladeTex,
      emissive: 0xffd592,
      emissiveMap: bladeTex,
      emissiveIntensity: 0.65,
      roughness: 0.32,
    });
    const menuMat = new THREE.MeshStandardMaterial({
      map: menuTex,
      emissive: 0xffd699,
      emissiveMap: menuTex,
      emissiveIntensity: 0.58,
      roughness: 0.35,
    });
    const aFrameMat = new THREE.MeshStandardMaterial({ map: aFrameTex, roughness: 0.75 });

    this.disposables.push(
      steelMat, concreteMat, cedarMat, darkWoodMat, warmWallMat, floorMat, snowMat, glassMat,
      brassMat, foliageMat, cupMat, steamMat, this.bulbMat, this.flameMat,
      signTex, bladeTex, menuTex, aFrameTex, signMat, bladeMat, menuMat, aFrameMat,
    );

    const addBox = (
      parent: THREE.Object3D,
      x: number, y: number, z: number,
      w: number, h: number, d: number,
      mat: THREE.Material,
      cast = true,
    ) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = cast;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };

    // 1. Concrete foundation plinth & raised wooden terrace deck extending forward
    addBox(this.group, 0, 0.1, -D / 2, W + 0.6, 0.2, D + 0.6, concreteMat, false);
    addBox(this.group, 0, 0.14, 2.15, W + 1.4, 0.18, 4.3, cedarMat, false);
    // Warm interior floor
    addBox(this.group, 0, 0.22, -D / 2, W - 0.3, 0.06, D - 0.3, floorMat, false);

    // 2. Back & Side architectural walls (warm cream interior, concrete + vertical cedar slats exterior)
    addBox(this.group, 0, H / 2 + 0.1, -D + 0.16, W, H, 0.28, concreteMat);
    addBox(this.group, 0, H / 2 + 0.1, -D + 0.34, W - 0.5, H - 0.3, 0.08, warmWallMat, false);
    for (const side of [-1, 1]) {
      // Side concrete rear half + glass front half
      addBox(this.group, side * (W / 2 - 0.14), H / 2 + 0.1, -D * 0.72, 0.26, H, D * 0.56, concreteMat);
      addBox(this.group, side * (W / 2 - 0.02), H / 2 + 0.1, -D * 0.72, 0.08, H - 0.4, D * 0.52, cedarMat, false);
      // Side glass window
      addBox(this.group, side * (W / 2 - 0.08), 1.78, -D * 0.22, 0.06, 3.1, D * 0.42, glassMat, false);
      addBox(this.group, side * (W / 2 - 0.08), 0.38, -D * 0.22, 0.18, 0.36, D * 0.44, steelMat);
      // Corner steel columns
      addBox(this.group, side * (W / 2 - 0.1), H / 2 + 0.1, -0.08, 0.22, H, 0.22, steelMat);
    }

    // 3. Modern cubic flat parapet roof + overhanging slatted wood soffit + snow cap
    addBox(this.group, 0, H + 0.32, -D / 2 + 0.65, W + 1.0, 0.72, D + 1.8, steelMat);
    addBox(this.group, 0, H - 0.05, -D / 2 + 0.65, W + 0.7, 0.1, D + 1.5, cedarMat, false);
    addBox(this.group, 0, H + 0.74, -D / 2 + 0.65, W + 0.84, 0.16, D + 1.64, snowMat, false);

    // 4. Vertical cedar accent ribs on front corners + full floor-to-ceiling black-framed glass facade
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        addBox(this.group, side * (W / 2 - 0.28 - i * 0.16), 1.9, 0.04, 0.08, 3.45, 0.12, cedarMat);
      }
    }
    // Front black steel mullions & transparent glass panes (central wide glass entrance door)
    const mullionXs = [-4.2, -2.5, -0.85, 0.85, 2.5, 4.2];
    for (const mx of mullionXs) {
      addBox(this.group, mx, 1.88, 0.0, 0.09, 3.45, 0.1, steelMat);
    }
    addBox(this.group, 0, 3.56, 0.0, 8.6, 0.12, 0.12, steelMat);
    addBox(this.group, 0, 0.3, 0.0, 8.6, 0.22, 0.14, steelMat);
    // Transparent vitrine glass across front
    addBox(this.group, 0, 1.92, -0.02, 8.4, 3.15, 0.05, glassMat, false);
    // Warm brass door handles
    for (const side of [-1, 1]) {
      addBox(this.group, side * 0.16, 1.32, 0.06, 0.04, 0.72, 0.06, brassMat, false);
    }

    // 5. Crisp backlit KARE KAHVE architectural fascia sign + projecting square blade sign
    const mainSign = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.18, 0.16), signMat);
    mainSign.position.set(0, H + 0.32, 1.62);
    this.group.add(mainSign);
    // Sign backing frame
    addBox(this.group, 0, H + 0.32, 1.52, 6.56, 1.32, 0.12, steelMat, false);

    // Projecting square blade sign on the right corner
    addBox(this.group, W / 2 + 0.52, 3.1, 0.3, 0.9, 0.08, 0.08, steelMat, false);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.1), bladeMat);
    blade.position.set(W / 2 + 0.95, 3.1, 0.3);
    this.group.add(blade);

    // 6. Visible Warm Lit Interior: Espresso Bar, Machine, Menu Board, Pendant Lamps
    // Main coffee bar counter
    addBox(this.group, 0, 0.72, -3.7, 5.8, 1.04, 0.92, darkWoodMat);
    addBox(this.group, 0, 1.26, -3.7, 5.95, 0.08, 1.02, concreteMat, false);
    // 2-group brushed steel espresso machine + grinder
    addBox(this.group, -1.2, 1.56, -3.65, 1.1, 0.56, 0.55, steelMat);
    addBox(this.group, -1.2, 1.62, -3.36, 0.95, 0.18, 0.06, brassMat, false);
    addBox(this.group, -0.25, 1.58, -3.65, 0.28, 0.58, 0.28, steelMat);
    // Pastry glass display case on right of counter
    addBox(this.group, 1.4, 1.52, -3.65, 1.45, 0.48, 0.62, glassMat, false);
    addBox(this.group, 1.4, 1.34, -3.65, 1.32, 0.12, 0.48, cedarMat, false);
    // Illuminated interior menu board on back wall
    const menuMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.95), menuMat);
    menuMesh.position.set(0, 2.55, -D + 0.44);
    this.group.add(menuMesh);

    // Hanging warm Edison pendant globes inside & under front soffit
    const bulbGeo = new THREE.SphereGeometry(0.11, 8, 6);
    const cordGeo = new THREE.CylinderGeometry(0.015, 0.015, 1.05, 5);
    this.disposables.push(bulbGeo, cordGeo);
    for (const px of [-2.4, -0.8, 0.8, 2.4]) {
      const cord = new THREE.Mesh(cordGeo, steelMat);
      cord.position.set(px, 3.25, -2.5);
      const bulb = new THREE.Mesh(bulbGeo, this.bulbMat);
      bulb.position.set(px, 2.72, -2.5);
      this.group.add(cord, bulb);
    }
    for (const px of [-4.0, -2.0, 0, 2.0, 4.0]) {
      const downlight = new THREE.Mesh(bulbGeo, this.bulbMat);
      downlight.scale.set(0.85, 0.45, 0.85);
      downlight.position.set(px, H - 0.1, 1.05);
      this.group.add(downlight);
    }

    // 7. Outdoor Kanlıkavak Runner Terrace: Minimalist Planters, Bistro Tables, Heaters & Steam
    const planterPositions: [number, number, number][] = [
      [-W / 2 - 0.25, 0.48, 2.15],
      [W / 2 + 0.25, 0.48, 2.15],
      [-3.6, 0.48, 4.15],
      [3.6, 0.48, 4.15],
    ];
    for (let i = 0; i < planterPositions.length; i++) {
      const [px, py, pz] = planterPositions[i];
      const alongZ = i < 2;
      addBox(this.group, px, py, pz, alongZ ? 0.48 : 3.2, 0.65, alongZ ? 3.8 : 0.48, steelMat);
      // Evergreen shrubs inside planters
      const count = alongZ ? 4 : 3;
      for (let j = 0; j < count; j++) {
        const offset = (j - (count - 1) / 2) * 0.85;
        const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), foliageMat);
        bush.position.set(px + (alongZ ? 0 : offset), py + 0.48, pz + (alongZ ? offset : 0));
        bush.castShadow = true;
        this.group.add(bush);
      }
    }

    // 4 outdoor wooden bistro tables with chairs & steaming specialty coffee cups
    const tableSpots: [number, number][] = [
      [-3.4, 2.25],
      [-1.7, 2.65],
      [1.7, 2.65],
      [3.4, 2.25],
    ];
    const steamGeo = new THREE.SphereGeometry(0.11, 6, 5);
    const cupGeo = new THREE.CylinderGeometry(0.055, 0.042, 0.12, 8);
    this.disposables.push(steamGeo, cupGeo);

    tableSpots.forEach(([tx, tz], idx) => {
      // Table pedestal + square wooden top ("Kare" motif!)
      addBox(this.group, tx, 0.56, tz, 0.1, 0.72, 0.1, steelMat);
      addBox(this.group, tx, 0.24, tz, 0.52, 0.06, 0.52, steelMat, false);
      addBox(this.group, tx, 0.94, tz, 0.88, 0.07, 0.88, cedarMat);

      // Two chairs flanking the table
      for (const side of [-1, 1]) {
        const cx = tx + side * 0.68;
        addBox(this.group, cx, 0.46, tz, 0.42, 0.06, 0.42, darkWoodMat);
        addBox(this.group, cx + side * 0.18, 0.72, tz, 0.06, 0.46, 0.42, darkWoodMat);
        addBox(this.group, cx, 0.34, tz, 0.36, 0.28, 0.36, steelMat, false);
      }

      // Steaming coffee cups on table
      for (const cxOff of [-0.18, 0.16]) {
        const cup = new THREE.Mesh(cupGeo, cupMat);
        cup.position.set(tx + cxOff, 1.04, tz + (cxOff > 0 ? 0.12 : -0.1));
        this.group.add(cup);
      }
      for (let s = 0; s < 3; s++) {
        const wisp = new THREE.Mesh(steamGeo, steamMat);
        wisp.position.set(tx, 1.2 + s * 0.22, tz);
        this.group.add(wisp);
        this.steam.push({ mesh: wisp, baseX: tx, baseY: 1.15, baseZ: tz, phase: idx * 1.4 + s * 2.1 });
      }
    });

    // 2 pyramid patio heaters (palmiye soba) with warm glowing flame
    for (const hx of [-4.5, 4.5]) {
      addBox(this.group, hx, 0.55, 3.15, 0.52, 0.78, 0.52, steelMat);
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 1.45, 8), steelMat);
      pillar.position.set(hx, 1.62, 3.15);
      const flame = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.42, 8), this.flameMat);
      flame.position.set(hx, 1.75, 3.15);
      const hat = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.22, 8), steelMat);
      hat.position.set(hx, 2.42, 3.15);
      this.group.add(pillar, flame, hat);
    }

    // Sidewalk A-frame chalkboard ("RUN CLUB BULUŞMA")
    const aFrame = new THREE.Group();
    aFrame.position.set(-2.2, 0.22, 4.45);
    aFrame.rotation.y = 0.22;
    const frontBoard = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.02, 0.05), aFrameMat);
    frontBoard.position.set(0, 0.52, 0.14);
    frontBoard.rotation.x = -0.18;
    const backBoard = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.02, 0.05), steelMat);
    backBoard.position.set(0, 0.52, -0.14);
    backBoard.rotation.x = 0.18;
    aFrame.add(frontBoard, backBoard);
    this.group.add(aFrame);

    // 8. Runners & Coffee Guests chatting on the terrace after their Kanlıkavak run!
    const guestSpecs: [number, number, number, number, number][] = [
      [-2.55, 3.25, 0.35, 0x1f5b6b, 0xe87b35],  // Teal running jacket + orange beanie
      [-1.15, 3.45, -0.25, 0x8f2934, 0xf2d06b], // Burgundy winter jacket + yellow beanie
      [0.45, 3.15, 0.18, 0x2a3b4c, 0x5cc4b8],   // Navy jacket + mint beanie
      [2.45, 3.35, -0.45, 0x355c3b, 0xe05d4f],  // Forest green jacket + coral beanie
      [1.25, 1.85, 2.7, 0xc47b2c, 0x262930],    // Ochre puffer facing friend
    ];
    const shadowMat = new THREE.MeshBasicMaterial({ map: contactShadow, transparent: true, opacity: 0.4, depthWrite: false });
    const shadowGeo = new THREE.PlaneGeometry(0.9, 0.9);
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e222b, roughness: 0.88 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xefc3a0, roughness: 0.72 });
    this.disposables.push(shadowMat, shadowGeo, pantsMat, skinMat);

    guestSpecs.forEach(([gx, gz, gyaw, coatHex, hatHex], i) => {
      const root = new THREE.Group();
      root.position.set(gx, 0.23, gz);
      root.rotation.y = gyaw;

      const sh = new THREE.Mesh(shadowGeo, shadowMat);
      sh.rotation.x = -Math.PI / 2;
      sh.position.y = 0.01;
      root.add(sh);

      const coatMat = new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.78 });
      const hatMat = new THREE.MeshStandardMaterial({ color: hatHex, roughness: 0.82 });
      this.disposables.push(coatMat, hatMat);

      for (const lx of [-0.1, 0.1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.72, 7), pantsMat);
        leg.position.set(lx, 0.36, 0);
        leg.castShadow = true;
        root.add(leg);
      }
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.72, 8), coatMat);
      torso.position.y = 1.02;
      torso.castShadow = true;
      root.add(torso);

      const headGroup = new THREE.Group();
      headGroup.position.y = 1.54;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), skinMat);
      const beanie = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.58), hatMat);
      beanie.position.y = 0.04;
      headGroup.add(head, beanie);
      root.add(headGroup);

      this.group.add(root);
      this.guests.push({ root, head: headGroup, baseYaw: gyaw, phase: i * 1.3 });
    });

    scene.add(this.group);
  }

  update(time: number, evening: boolean) {
    const ev = evening ? 1 : 0;
    this.bulbMat.emissiveIntensity = 1.9 + ev * 1.4 + Math.sin(time * 2.4) * 0.08;
    this.flameMat.emissiveIntensity = 2.0 + ev * 1.2 + Math.sin(time * 6.5) * 0.35;

    for (const s of this.steam) {
      const cycle = (time * 0.55 + s.phase) % 1;
      s.mesh.position.set(
        s.baseX + Math.sin(time * 1.4 + s.phase) * 0.08,
        s.baseY + cycle * 0.85,
        s.baseZ + Math.cos(time * 1.2 + s.phase) * 0.06,
      );
      const scale = 0.55 + cycle * 1.15;
      s.mesh.scale.setScalar(scale);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = Math.sin(cycle * Math.PI) * 0.44;
    }

    for (const g of this.guests) {
      g.head.rotation.y = Math.sin(time * 1.1 + g.phase) * 0.22;
      g.root.rotation.y = g.baseYaw + Math.sin(time * 0.5 + g.phase) * 0.05;
    }
  }

  dispose() {
    this.group.parent?.remove(this.group);
    for (const d of this.disposables) d.dispose();
    this.disposables.length = 0;
  }
}
