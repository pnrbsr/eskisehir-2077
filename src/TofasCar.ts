import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function createPlateTexture(text = '26 ESK 77'): THREE.CanvasTexture {
  const [c, g] = makeCanvas(384, 86);
  g.fillStyle = '#11161b';
  g.fillRect(0, 0, 384, 86);
  g.fillStyle = '#eff2ed';
  g.fillRect(5, 5, 374, 76);
  g.fillStyle = '#1547ad';
  g.fillRect(5, 5, 42, 76);
  g.fillStyle = '#ffffff';
  g.font = 'bold 22px Arial, sans-serif';
  g.fillText('TR', 11, 69);
  g.fillStyle = '#0c1118';
  g.font = '900 58px Arial, sans-serif';
  g.textAlign = 'center';
  g.fillText(text, 212, 64, 308);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createGaugeTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 320;
  const [c, g] = makeCanvas(w, h);

  g.fillStyle = '#101417';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#2b333a';
  g.lineWidth = 8;
  g.strokeRect(10, 10, w - 20, h - 20);

  const drawDial = (cx: number, cy: number, r: number, maxVal: number, step: number, title: string, unit: string) => {
    g.fillStyle = '#161b20';
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#6c7a86';
    g.lineWidth = 5;
    g.stroke();

    const startA = Math.PI * 0.78;
    const endA = Math.PI * 2.22;
    for (let v = 0; v <= maxVal; v += step) {
      const frac = v / maxVal;
      const a = startA + frac * (endA - startA);
      const major = v % (step * 2) === 0;
      const r0 = r - (major ? 22 : 13);
      const r1 = r - 5;
      g.strokeStyle = frac > 0.8 ? '#ff553b' : '#e6f5dc';
      g.lineWidth = major ? 4 : 2;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      g.stroke();
      if (major) {
        g.fillStyle = frac > 0.8 ? '#ff6a4d' : '#f1f8e9';
        g.font = '700 22px "Segoe UI", Arial, sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const rt = r - 40;
        g.fillText(String(v), cx + Math.cos(a) * rt, cy + Math.sin(a) * rt);
      }
    }
    g.fillStyle = '#b4c9b0';
    g.font = '700 18px "Segoe UI", Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText(title, cx, cy + 44);
    g.fillStyle = '#89a385';
    g.font = '600 15px "Segoe UI", Arial, sans-serif';
    g.fillText(unit, cx, cy + 66);
  };

  // Left: Speedometer (0–200 km/h), Right: Tachometer (0–7 x1000 RPM)
  drawDial(255, 162, 126, 200, 10, 'TOFAŞ', 'km/h');
  drawDial(765, 162, 126, 7, 1, 'DOĞAN SLX', 'x1000 rpm');

  // Center indicator block (Fuel, Temp, Digital clock / Odometer)
  g.fillStyle = '#14191e';
  g.fillRect(420, 42, 184, 236);
  g.strokeStyle = '#39444d';
  g.lineWidth = 3;
  g.strokeRect(420, 42, 184, 236);

  // Classic green-lit indicator icons
  g.fillStyle = '#3fe06d';
  g.font = '800 22px "Segoe UI", Arial, sans-serif';
  g.textAlign = 'center';
  g.fillText('◀   D   ▶', 512, 82);

  g.fillStyle = '#f2c15a';
  g.font = '700 18px "Segoe UI", Arial, sans-serif';
  g.fillText('90°C  ·  3/4', 512, 138);

  // Mechanical odometer box
  g.fillStyle = '#090b0d';
  g.fillRect(444, 182, 136, 44);
  g.strokeStyle = '#55606b';
  g.lineWidth = 2;
  g.strokeRect(444, 182, 136, 44);
  g.fillStyle = '#f0f5ea';
  g.font = '700 24px monospace';
  g.fillText('198426', 512, 206);

  g.fillStyle = '#9bb098';
  g.font = '700 15px "Segoe UI", Arial, sans-serif';
  g.fillText('26 ESK 77', 512, 254);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createRadioTexture(): THREE.CanvasTexture {
  const [c, g] = makeCanvas(512, 144);
  g.fillStyle = '#141619';
  g.fillRect(0, 0, 512, 144);
  g.strokeStyle = '#333940';
  g.lineWidth = 6;
  g.strokeRect(6, 6, 500, 132);

  // Cassette slot
  g.fillStyle = '#0b0c0e';
  g.fillRect(28, 28, 176, 42);
  g.strokeStyle = '#555d66';
  g.lineWidth = 2;
  g.strokeRect(28, 28, 176, 42);

  // Warm amber LCD frequency readout
  g.fillStyle = '#2a1c08';
  g.fillRect(224, 24, 258, 56);
  g.fillStyle = '#ffbb4a';
  g.font = '800 28px monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('ESK FM  98.4', 353, 52);

  // Preset buttons
  for (let i = 0; i < 6; i++) {
    g.fillStyle = '#252a30';
    g.fillRect(28 + i * 76, 94, 64, 26);
    g.fillStyle = '#d4dbe0';
    g.font = '700 16px Arial, sans-serif';
    g.fillText(String(i + 1), 60 + i * 76, 108);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createTrunkBadgeTexture(): THREE.CanvasTexture {
  const [c, g] = makeCanvas(512, 96);
  g.fillStyle = '#181c20';
  g.fillRect(0, 0, 512, 96);
  g.strokeStyle = '#cfd6dc';
  g.lineWidth = 4;
  g.strokeRect(4, 4, 504, 88);
  g.fillStyle = '#f5f8fa';
  g.font = '900 44px "Segoe UI", Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('TOFAŞ  ·  DOĞAN SLX', 256, 50);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface TofasExteriorBuild {
  root: THREE.Group;
  wheels: THREE.Mesh[];
  brake: THREE.MeshBasicMaterial;
  disposables: Array<{ dispose(): void }>;
}

/**
 * Classic 1990s Tofaş Şahin / Doğan SLX 3D exterior sedan with 26 ESK 77 plates,
 * boxy 3-box silhouette, slatted grille, square headlights, and spinning/steering alloy wheels.
 */
export function buildTofasExterior(): TofasExteriorBuild {
  const root = new THREE.Group();
  const wheels: THREE.Mesh[] = [];
  const disposables: Array<{ dispose(): void }> = [];

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4f6f8,
    roughness: 0.24,
    metalness: 0.08,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x181c21, roughness: 0.78, metalness: 0.15 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd5dce3, roughness: 0.22, metalness: 0.88 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x162836,
    roughness: 0.08,
    metalness: 0.18,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.82,
  });
  const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfff8e2 });
  const amberMat = new THREE.MeshBasicMaterial({ color: 0xffa01e });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0x9c161d, emissive: 0x5c0a0f, emissiveIntensity: 0.6 });
  const brake = new THREE.MeshBasicMaterial({ color: 0xff1e24 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x181a1d, roughness: 0.92 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd2d9, roughness: 0.3, metalness: 0.82 });
  const plateTex = createPlateTexture('26 ESK 77');
  const plateMat = new THREE.MeshBasicMaterial({ map: plateTex, toneMapped: false });
  const badgeTex = createTrunkBadgeTexture();
  const badgeMat = new THREE.MeshBasicMaterial({ map: badgeTex });

  disposables.push(
    bodyMat, trimMat, chromeMat, glassMat, headlightMat, amberMat, tailMat, brake,
    tireMat, rimMat, plateTex, plateMat, badgeTex, badgeMat,
  );

  const addBox = (
    parent: THREE.Object3D,
    x: number, y: number, z: number,
    w: number, h: number, d: number,
    mat: THREE.Material,
    cast = true,
  ) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    disposables.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // Lower main boxy sedan body (front is -Z, rear is +Z)
  addBox(root, 0, 0.64, 0.0, 1.72, 0.56, 4.34, bodyMat);
  // Subtle hood crease & trunk deck
  addBox(root, 0, 0.94, -1.48, 1.66, 0.08, 1.32, bodyMat);
  addBox(root, 0, 0.93, 1.56, 1.66, 0.08, 1.14, bodyMat);

  // Classic boxy 3-box greenhouse (cabin)
  addBox(root, 0, 1.24, 0.06, 1.54, 0.54, 2.02, glassMat, false);
  // Roof panel
  addBox(root, 0, 1.52, 0.08, 1.52, 0.07, 1.76, bodyMat);
  // A, B, C pillars (white painted with slight rake on A & C)
  for (const side of [-1, 1]) {
    const aPillar = addBox(root, side * 0.74, 1.24, -0.82, 0.08, 0.58, 0.1, bodyMat);
    aPillar.rotation.x = 0.34;
    addBox(root, side * 0.75, 1.24, 0.08, 0.08, 0.54, 0.12, trimMat);
    const cPillar = addBox(root, side * 0.74, 1.24, 0.95, 0.09, 0.58, 0.24, bodyMat);
    cPillar.rotation.x = -0.26;
    // Side rub-strips & lower rocker panel
    addBox(root, side * 0.87, 0.62, 0.0, 0.04, 0.07, 4.18, trimMat, false);
    addBox(root, side * 0.86, 0.38, 0.0, 0.05, 0.09, 2.2, trimMat, false);
    // Side mirrors
    addBox(root, side * 0.92, 1.04, -0.66, 0.16, 0.1, 0.12, trimMat);
    // Door handles
    for (const hz of [-0.28, 0.48]) {
      addBox(root, side * 0.87, 0.83, hz, 0.04, 0.045, 0.16, trimMat, false);
    }
  }

  // Front & rear classic matte-black Tofaş bumpers
  addBox(root, 0, 0.44, -2.21, 1.78, 0.22, 0.18, trimMat);
  addBox(root, 0, 0.45, 2.21, 1.78, 0.22, 0.18, trimMat);

  // Classic slatted front grille + rectangular halogen headlights + amber corner signals
  addBox(root, 0, 0.74, -2.17, 1.04, 0.23, 0.06, trimMat, false);
  for (let i = -2; i <= 2; i++) {
    addBox(root, 0, 0.74 + i * 0.04, -2.2, 1.0, 0.015, 0.03, chromeMat, false);
  }
  // Center TOFAŞ emblem square
  addBox(root, 0, 0.74, -2.22, 0.12, 0.12, 0.02, chromeMat, false);

  for (const side of [-1, 1]) {
    // Square halogen headlights
    addBox(root, side * 0.62, 0.74, -2.18, 0.32, 0.2, 0.05, headlightMat, false);
    // Amber corner turn signals
    addBox(root, side * 0.82, 0.74, -2.15, 0.09, 0.2, 0.09, amberMat, false);
    // Rear classic rectangular tail-lights (outer amber, middle brake, inner reverse/tail)
    addBox(root, side * 0.62, 0.75, 2.18, 0.44, 0.18, 0.05, tailMat, false);
    addBox(root, side * 0.64, 0.76, 2.205, 0.32, 0.11, 0.02, brake, false);
    addBox(root, side * 0.8, 0.76, 2.205, 0.08, 0.11, 0.02, amberMat, false);
  }

  // Rear chrome exhaust tip & trunk badge
  const exhaustGeo = new THREE.CylinderGeometry(0.038, 0.038, 0.22, 8);
  disposables.push(exhaustGeo);
  const exhaust = new THREE.Mesh(exhaustGeo, chromeMat);
  exhaust.rotation.x = Math.PI / 2;
  exhaust.position.set(-0.56, 0.3, 2.26);
  root.add(exhaust);

  const badgeGeo = new THREE.PlaneGeometry(0.54, 0.095);
  disposables.push(badgeGeo);
  const badge = new THREE.Mesh(badgeGeo, badgeMat);
  badge.position.set(0.42, 0.88, 2.185);
  root.add(badge);

  // Front & rear 26 ESK 77 TR plates
  const plateGeo = new THREE.PlaneGeometry(0.56, 0.125);
  disposables.push(plateGeo);
  const rearPlate = new THREE.Mesh(plateGeo, plateMat);
  rearPlate.position.set(0, 0.64, 2.185);
  const frontPlate = new THREE.Mesh(plateGeo, plateMat);
  frontPlate.position.set(0, 0.46, -2.31);
  frontPlate.rotation.y = Math.PI;
  root.add(rearPlate, frontPlate);

  // 4 classic Tofaş alloy wheels (pivot at hub for steering & spin)
  const tireGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.22, 20);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.23, 14);
  rimGeo.rotateZ(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.24, 0.38, 0.055);
  disposables.push(tireGeo, rimGeo, spokeGeo);

  for (const z of [-1.36, 1.36]) {
    for (const side of [-1, 1]) {
      const wheelMesh = new THREE.Mesh(tireGeo, tireMat);
      wheelMesh.position.set(side * 0.84, 0.35, z);
      wheelMesh.rotation.order = 'YXZ';
      wheelMesh.castShadow = true;
      const rim = new THREE.Mesh(rimGeo, rimMat);
      wheelMesh.add(rim);
      for (let s = 0; s < 3; s++) {
        const spoke = new THREE.Mesh(spokeGeo, trimMat);
        spoke.rotation.x = (s * Math.PI) / 3;
        wheelMesh.add(spoke);
      }
      root.add(wheelMesh);
      wheels.push(wheelMesh);
    }
  }

  return { root, wheels, brake, disposables };
}

/**
 * First-person Tofaş Şahin / Doğan SLX interior cockpit ("İç Kamera")
 * Synced directly to the player's car position, yaw, pitch, steering angle, and speed.
 */
export class TofasCockpit {
  readonly root = new THREE.Group();
  private wheelPivot = new THREE.Group();
  private speedNeedle = new THREE.Group();
  private rpmNeedle = new THREE.Group();
  private charmPivot = new THREE.Group();
  private gaugeMat: THREE.MeshStandardMaterial;
  private radioMat: THREE.MeshStandardMaterial;
  private smoothSteer = 0;
  private disposables: Array<{ dispose(): void }> = [];

  constructor(scene: THREE.Scene) {
    this.root.visible = false;

    const dashMat = new THREE.MeshStandardMaterial({ color: 0x191d22, roughness: 0.82 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x262c33, roughness: 0.72 });
    const hoodMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4f6f8,
      roughness: 0.24,
      metalness: 0.08,
      clearcoat: 0.85,
    });
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.88 });
    const headlinerMat = new THREE.MeshStandardMaterial({ color: 0xd8d5cc, roughness: 0.92 });
    const needleMat = new THREE.MeshBasicMaterial({ color: 0xff4c24 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd2d8de, roughness: 0.25, metalness: 0.85 });
    const mirrorGlassMat = new THREE.MeshStandardMaterial({ color: 0x6f8fa3, roughness: 0.12, metalness: 0.8 });
    const nazarBlueMat = new THREE.MeshStandardMaterial({ color: 0x0f4ec9, roughness: 0.2 });
    const nazarWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const nazarCoreMat = new THREE.MeshBasicMaterial({ color: 0x091326 });

    const gaugeTex = createGaugeTexture();
    const radioTex = createRadioTexture();
    this.gaugeMat = new THREE.MeshStandardMaterial({
      map: gaugeTex,
      emissive: 0xb7ffaa,
      emissiveMap: gaugeTex,
      emissiveIntensity: 0.55,
      roughness: 0.35,
    });
    this.radioMat = new THREE.MeshStandardMaterial({
      map: radioTex,
      emissive: 0xffb84d,
      emissiveMap: radioTex,
      emissiveIntensity: 0.5,
      roughness: 0.4,
    });

    this.disposables.push(
      dashMat, trimMat, hoodMat, pillarMat, headlinerMat, needleMat, chromeMat,
      mirrorGlassMat, nazarBlueMat, nazarWhiteMat, nazarCoreMat,
      gaugeTex, radioTex, this.gaugeMat, this.radioMat,
    );

    const addBox = (
      parent: THREE.Object3D,
      x: number, y: number, z: number,
      w: number, h: number, d: number,
      mat: THREE.Material,
    ) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      this.disposables.push(geo);
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      parent.add(m);
      return m;
    };

    // 1. White boxy Tofaş hood visible through the windshield + resting wiper blades
    addBox(this.root, 0, 0.95, -1.52, 1.62, 0.08, 1.28, hoodMat);
    addBox(this.root, 0, 0.995, -1.52, 0.96, 0.015, 1.22, hoodMat);
    for (const wx of [-0.36, 0.24]) {
      const wiper = addBox(this.root, wx, 1.01, -0.98, 0.48, 0.018, 0.025, pillarMat);
      wiper.rotation.y = 0.08;
    }

    // 2. Classic Tofaş Dashboard ("Göğüs") & Center Console
    addBox(this.root, 0, 0.91, -0.78, 1.58, 0.24, 0.42, dashMat);
    // Top dash pad lip
    addBox(this.root, 0, 1.03, -0.82, 1.56, 0.04, 0.34, trimMat);
    // Instrument cluster binnacle hood in front of driver (left-hand drive: x = -0.38)
    addBox(this.root, -0.38, 1.08, -0.78, 0.56, 0.16, 0.24, dashMat);
    addBox(this.root, -0.38, 1.165, -0.78, 0.58, 0.028, 0.26, trimMat);

    // Gauge cluster panel + live animated needles
    const gaugeGeo = new THREE.PlaneGeometry(0.46, 0.145);
    this.disposables.push(gaugeGeo);
    const gaugePanel = new THREE.Mesh(gaugeGeo, this.gaugeMat);
    gaugePanel.position.set(-0.38, 1.07, -0.652);
    gaugePanel.rotation.x = -0.14;
    this.root.add(gaugePanel);

    const makeNeedle = (pivot: THREE.Group, x: number) => {
      pivot.position.set(x, 1.07, -0.644);
      pivot.rotation.x = -0.14;
      const nGeo = new THREE.BoxGeometry(0.008, 0.052, 0.004);
      this.disposables.push(nGeo);
      const nMesh = new THREE.Mesh(nGeo, needleMat);
      nMesh.position.y = 0.022;
      pivot.add(nMesh);
      this.root.add(pivot);
    };
    makeNeedle(this.speedNeedle, -0.50);
    makeNeedle(this.rpmNeedle, -0.26);

    // Center console: dual air vents + classic cassette/FM radio + hazard button
    addBox(this.root, 0.12, 0.92, -0.64, 0.36, 0.28, 0.22, dashMat);
    for (const vx of [0.04, 0.2]) {
      addBox(this.root, vx, 1.01, -0.53, 0.12, 0.06, 0.02, pillarMat);
    }
    const radioGeo = new THREE.PlaneGeometry(0.28, 0.08);
    this.disposables.push(radioGeo);
    const radioMesh = new THREE.Mesh(radioGeo, this.radioMat);
    radioMesh.position.set(0.12, 0.91, -0.525);
    this.root.add(radioMesh);

    // Gear shifter knob on lower center tunnel
    const stickGeo = new THREE.CylinderGeometry(0.012, 0.015, 0.26, 8);
    const knobGeo = new THREE.SphereGeometry(0.032, 10, 8);
    this.disposables.push(stickGeo, knobGeo);
    const stick = new THREE.Mesh(stickGeo, chromeMat);
    stick.position.set(0.04, 0.66, -0.32);
    stick.rotation.x = 0.16;
    const knob = new THREE.Mesh(knobGeo, dashMat);
    knob.position.set(0.04, 0.79, -0.3);
    this.root.add(stick, knob);

    // 3. Classic 3-Spoke Tofaş Steering Wheel (rotates smoothly with steering!)
    const colGeo = new THREE.CylinderGeometry(0.032, 0.038, 0.22, 10);
    this.disposables.push(colGeo);
    const col = new THREE.Mesh(colGeo, dashMat);
    col.position.set(-0.38, 0.97, -0.56);
    col.rotation.x = Math.PI / 2 - 0.34;
    this.root.add(col);

    this.wheelPivot.position.set(-0.38, 1.01, -0.45);
    this.wheelPivot.rotation.x = -0.34;

    const rimGeo = new THREE.TorusGeometry(0.168, 0.018, 10, 28);
    this.disposables.push(rimGeo);
    const rim = new THREE.Mesh(rimGeo, dashMat);
    this.wheelPivot.add(rim);

    // Horn pad + 3 classic Tofaş spokes
    addBox(this.wheelPivot, 0, 0, 0.008, 0.105, 0.075, 0.032, trimMat);
    addBox(this.wheelPivot, 0, 0, 0.026, 0.036, 0.02, 0.006, chromeMat);
    addBox(this.wheelPivot, -0.095, -0.01, 0, 0.12, 0.026, 0.018, dashMat);
    addBox(this.wheelPivot, 0.095, -0.01, 0, 0.12, 0.026, 0.018, dashMat);
    addBox(this.wheelPivot, 0, -0.095, 0, 0.032, 0.13, 0.018, dashMat);
    this.root.add(this.wheelPivot);

    // 4. Windshield Frame: A-pillars, upper headliner, sun visors, rear-view mirror + nazar boncuğu!
    for (const side of [-1, 1]) {
      const aPillar = addBox(this.root, side * 0.77, 1.3, -0.66, 0.075, 0.78, 0.085, pillarMat);
      aPillar.rotation.x = 0.42;
      // Side door sills framing peripheral vision
      addBox(this.root, side * 0.8, 0.96, -0.15, 0.06, 0.12, 1.15, dashMat);
    }
    // Roof header bar + sun visors
    addBox(this.root, 0, 1.56, -0.52, 1.62, 0.09, 0.24, headlinerMat);
    addBox(this.root, -0.4, 1.51, -0.49, 0.42, 0.025, 0.14, trimMat);
    addBox(this.root, 0.4, 1.51, -0.49, 0.42, 0.025, 0.14, trimMat);

    // Rear-view mirror
    addBox(this.root, 0, 1.48, -0.58, 0.022, 0.09, 0.022, pillarMat);
    addBox(this.root, 0, 1.42, -0.57, 0.22, 0.062, 0.024, dashMat);
    const mirrorFace = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.05), mirrorGlassMat);
    mirrorFace.position.set(0, 1.42, -0.556);
    this.root.add(mirrorFace);

    // Hanging blue Nazar Boncuğu (Turkish evil-eye charm) that sways gently when turning!
    this.charmPivot.position.set(0, 1.39, -0.57);
    addBox(this.charmPivot, 0, -0.045, 0, 0.005, 0.09, 0.005, chromeMat);
    const discGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.008, 14);
    discGeo.rotateX(Math.PI / 2);
    const whiteGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.01, 12);
    whiteGeo.rotateX(Math.PI / 2);
    const coreGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.012, 10);
    coreGeo.rotateX(Math.PI / 2);
    this.disposables.push(discGeo, whiteGeo, coreGeo);
    const bead = new THREE.Mesh(discGeo, nazarBlueMat);
    bead.position.y = -0.105;
    const whiteRing = new THREE.Mesh(whiteGeo, nazarWhiteMat);
    whiteRing.position.y = -0.105;
    const core = new THREE.Mesh(coreGeo, nazarCoreMat);
    core.position.y = -0.105;
    this.charmPivot.add(bead, whiteRing, core);
    this.root.add(this.charmPivot);

    scene.add(this.root);
  }

  update(
    visible: boolean,
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch: number,
    steering: number,
    speedMs: number,
    dt: number,
    evening: boolean,
  ) {
    this.root.visible = visible;
    if (!visible) return;

    this.root.position.set(x, y, z);
    this.root.rotation.order = 'YXZ';
    this.root.rotation.y = -yaw;
    this.root.rotation.x = pitch;

    // Smooth steering wheel turn (up to ~95 deg) & playful nazar charm sway
    const targetSteer = Math.max(-1, Math.min(1, steering));
    this.smoothSteer += (targetSteer - this.smoothSteer) * (1 - Math.exp(-10 * dt));
    this.wheelPivot.rotation.z = -this.smoothSteer * 1.65;
    this.charmPivot.rotation.z = this.smoothSteer * 0.28;

    // Live speedometer (0-200 km/h) & tachometer needles
    const kmh = Math.min(200, Math.abs(speedMs) * 3.6);
    const startAngle = 2.15;
    const sweep = 4.3;
    this.speedNeedle.rotation.z = startAngle - (kmh / 200) * sweep;
    const rpmFrac = Math.min(1, 0.14 + ((kmh % 45) / 45) * 0.65 + (kmh > 2 ? 0.12 : 0));
    this.rpmNeedle.rotation.z = startAngle - rpmFrac * sweep;

    // Brighter warm classic instrument backlight at night!
    this.gaugeMat.emissiveIntensity = evening ? 1.15 : 0.45;
    this.radioMat.emissiveIntensity = evening ? 1.05 : 0.42;
  }

  dispose() {
    this.root.parent?.remove(this.root);
    for (const d of this.disposables) d.dispose();
    this.disposables.length = 0;
  }
}
