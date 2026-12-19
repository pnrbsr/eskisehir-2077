import * as THREE from 'three';
import { buildingOutline, distance, length, nearPath, project, segmentDistance } from './MapData';
import type { MapData, P } from './MapData';
import { guideStops } from './TouristGuide';
import {terrainSampler} from './Terrain';
import type { GuideStop } from './TouristGuide';
import { SUMER_78_ANCHOR, SUMER_78_BUILDING_ID } from './Sumer78Cafe';
import { KARE_KAHVE_ANCHOR, KARE_KAHVE_POI_ID } from './KareKahve';

export interface PlacedGuideStop {
  stop: GuideStop;
  facadePoiId?: number;
  x: number;
  z: number;
  yaw: number; // Three.js rotation.y where local +Z points outward to the street
  frontX: number; // sidewalk spot right in front of the shop
  frontZ: number;
}

interface WaitingPerson {
  root: THREE.Group;
  head: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  baseYaw: number;
  phase: number;
  chatter: boolean;
}

interface SteamPuff {
  mesh: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  phase: number;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function createHeritageSignTexture(stop: GuideStop): THREE.CanvasTexture {
  const w = 512;
  const h = 160;
  const [c, g] = makeCanvas(w, h);

  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, stop.bg);
  grad.addColorStop(1, '#121010');
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);

  // Ornamental brass/gold double border
  g.strokeStyle = stop.accent;
  g.lineWidth = 5;
  g.strokeRect(8, 8, w - 16, h - 16);
  g.strokeStyle = 'rgba(255,235,190,0.35)';
  g.lineWidth = 2;
  g.strokeRect(16, 16, w - 32, h - 32);

  // Top badge: ★ ESKİŞEHİR LEZZET DURAĞI · {since}
  g.fillStyle = stop.accent;
  g.font = '800 17px "Segoe UI", Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(`★  ${stop.since.toLocaleUpperCase('tr')}  ·  ${stop.area.toLocaleUpperCase('tr')}  ★`, w / 2, 36, w - 48);

  // Main restaurant name
  let fs = stop.name.length <= 18 ? 44 : stop.name.length <= 25 ? 36 : 30;
  g.font = `900 ${fs}px "Segoe UI", Arial, sans-serif`;
  while (fs > 22 && g.measureText(stop.name).width > w - 48) {
    fs -= 2;
    g.font = `900 ${fs}px "Segoe UI", Arial, sans-serif`;
  }
  g.fillStyle = 'rgba(0,0,0,0.5)';
  g.fillText(stop.name, w / 2 + 2, 86, w - 48);
  g.fillStyle = '#fff9ee';
  g.fillText(stop.name, w / 2, 84, w - 48);

  // Signature dish line
  g.fillStyle = stop.accent;
  g.font = '700 19px "Segoe UI", Arial, sans-serif';
  g.fillText(stop.specialty.toLocaleUpperCase('tr'), w / 2, 128, w - 52);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createAwningTexture(colA: string, colB: string): THREE.CanvasTexture {
  const [c, g] = makeCanvas(256, 128);
  const stripes = 8;
  const sw = 256 / stripes;
  for (let i = 0; i < stripes; i++) {
    g.fillStyle = i % 2 === 0 ? colA : colB;
    g.fillRect(i * sw, 0, sw, 128);
  }
  // Subtle fabric weave & bottom shadow trim
  g.fillStyle = 'rgba(0,0,0,0.16)';
  g.fillRect(0, 110, 256, 18);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(2, 1);
  tex.needsUpdate = true;
  return tex;
}

function createChalkboardTexture(stop: GuideStop): THREE.CanvasTexture {
  const [c, g] = makeCanvas(256, 256);
  g.fillStyle = '#1b211f';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#9c6e44';
  g.lineWidth = 14;
  g.strokeRect(7, 7, 242, 242);
  g.strokeStyle = 'rgba(255,245,220,0.45)';
  g.lineWidth = 2;
  g.strokeRect(20, 20, 216, 216);

  g.fillStyle = '#f2c76e';
  g.font = '800 20px "Segoe UI", Arial, sans-serif';
  g.textAlign = 'center';
  g.fillText('★ MEŞHUR LEZZET ★', 128, 56, 196);

  const parts = stop.menuLine.split('·').map(s => s.trim());
  g.fillStyle = '#f6f2e6';
  g.font = '700 22px "Segoe UI", Arial, sans-serif';
  parts.forEach((line, idx) => {
    g.fillText(line, 128, 108 + idx * 38, 196);
  });

  g.fillStyle = '#9cd9c8';
  g.font = '700 16px "Segoe UI", Arial, sans-serif';
  g.fillText('SICAK SERVİS · HOŞ GELDİNİZ', 128, 224, 196);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createWarmVitrineTexture(stop: GuideStop): THREE.CanvasTexture {
  const [c, g] = makeCanvas(512, 256);
  // Warm dark timber frame
  g.fillStyle = '#2d1f18';
  g.fillRect(0, 0, 512, 256);

  const drawWindow = (x: number, y: number, w: number, h: number) => {
    const gr = g.createLinearGradient(x, y, x, y + h);
    gr.addColorStop(0, '#5a391e');
    gr.addColorStop(0.45, '#f2bd6b');
    gr.addColorStop(0.85, '#b86c2c');
    gr.addColorStop(1, '#4a2b17');
    g.fillStyle = gr;
    g.fillRect(x, y, w, h);

    // Warm hanging pendant lamps inside shop window
    for (const lx of [x + w * 0.3, x + w * 0.7]) {
      g.fillStyle = '#2a1d15';
      g.fillRect(lx - 2, y, 4, 34);
      const glow = g.createRadialGradient(lx, y + 40, 2, lx, y + 40, 34);
      glow.addColorStop(0, 'rgba(255,250,220,0.95)');
      glow.addColorStop(1, 'rgba(255,200,110,0)');
      g.fillStyle = glow;
      g.beginPath();
      g.arc(lx, y + 40, 34, 0, Math.PI * 2);
      g.fill();
    }

    // Subtle interior counter / copper tray silhouette
    g.fillStyle = 'rgba(58,34,20,0.55)';
    g.fillRect(x, y + h * 0.68, w, h * 0.32);

    // Window pane dividers
    g.strokeStyle = '#3a271d';
    g.lineWidth = 6;
    g.strokeRect(x, y, w, h);
    g.beginPath();
    g.moveTo(x + w / 2, y);
    g.lineTo(x + w / 2, y + h);
    g.stroke();
  };

  drawWindow(18, 22, 186, 198);
  // Central warm open-looking glass door
  drawWindow(218, 18, 76, 232);
  g.fillStyle = '#e5bc64';
  g.fillRect(280, 126, 7, 28); // brass door handle
  // Subtle "AÇIK" sign on glass door
  g.fillStyle = stop.bg;
  g.fillRect(232, 92, 48, 24);
  g.fillStyle = '#fff5d8';
  g.font = 'bold 14px Arial, sans-serif';
  g.textAlign = 'center';
  g.fillText('AÇIK', 256, 109);

  drawWindow(308, 22, 186, 198);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const COAT_PALETTE = [0x8b5a3c, 0x1e354d, 0x3b4d38, 0x6b2236, 0x2d333b, 0xb8863d, 0x4b3d54, 0x234c54];
const SCARF_PALETTE = [0xd94b3d, 0xe8c47a, 0x2c6e7a, 0xf2ece1, 0xc77732, 0x5c3347];

export class TasteStops3D {
  placed: PlacedGuideStop[] = [];
  private people: WaitingPerson[] = [];
  private steam: SteamPuff[] = [];
  private warmLights: THREE.PointLight[] = [];
  private disposables: { dispose(): void }[] = [];
  private scene: THREE.Scene;

  constructor(scene: THREE.Scene, data: MapData, castlePos: P | null, contactShadowTex: THREE.Texture) {
    this.scene = scene;
    const b = data.bounds;

    // 2 reusable warm street PointLights dynamically move to the 2 closest taste stops for rich golden illumination!
    for (let i = 0; i < 2; i++) {
      const pl = new THREE.PointLight(0xffb55a, 16, 20, 1.5);
      pl.visible = false;
      scene.add(pl);
      this.warmLights.push(pl);
    }

    const roads = data.roads.filter(r => length(r.points) > 10);
    const nearestRoadDist = (p: P) => {
      let best = 60;
      for (const r of roads) {
        const a = r.points[0];
        if (Math.abs(a[0] - p[0]) > 180 && Math.abs(a[1] - p[1]) > 180) continue;
        const d = nearPath(p, r.points);
        if (d < best) best = d;
      }
      return best;
    };

    // Shared geometries for tables, chairs, patio heaters, waiting customers & steam puffs
    const headGeo = new THREE.SphereGeometry(0.145, 10, 8);
    const hatGeo = new THREE.SphereGeometry(0.155, 10, 6);
    const torsoGeo = new THREE.CylinderGeometry(0.17, 0.23, 0.72, 10);
    const legGeo = new THREE.CylinderGeometry(0.068, 0.06, 0.66, 7);
    const armGeo = new THREE.CylinderGeometry(0.055, 0.05, 0.56, 7);
    const scarfGeo = new THREE.TorusGeometry(0.12, 0.045, 6, 12);
    const tableTopGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.06, 14);
    const tableLegGeo = new THREE.CylinderGeometry(0.05, 0.14, 0.76, 8);
    const chairSeatGeo = new THREE.BoxGeometry(0.4, 0.05, 0.4);
    const chairBackGeo = new THREE.BoxGeometry(0.4, 0.42, 0.05);
    const heaterPostGeo = new THREE.CylinderGeometry(0.05, 0.18, 1.85, 10);
    const heaterGlowGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.42, 12);
    const heaterCapGeo = new THREE.ConeGeometry(0.48, 0.22, 14);
    const steamGeo = new THREE.SphereGeometry(0.28, 7, 5);
    const shadowGeo = new THREE.PlaneGeometry(0.85, 0.85);
    shadowGeo.rotateX(-Math.PI / 2);

    const skinMat = new THREE.MeshStandardMaterial({ color: 0xc99679, roughness: 0.7 });
    const legMat = new THREE.MeshStandardMaterial({ color: 0x1e242e, roughness: 0.88 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6f472d, roughness: 0.75 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x262e34, roughness: 0.4, metalness: 0.75 });
    const heaterGlowMat = new THREE.MeshStandardMaterial({
      color: 0xff8a2b,
      emissive: 0xff5a12,
      emissiveIntensity: 3.0,
      roughness: 0.25,
    });
    const steamMat = new THREE.MeshBasicMaterial({
      color: 0xf4f8fc,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    const cupMat = new THREE.MeshStandardMaterial({ color: 0xe8482c, roughness: 0.3 });
    const shadowMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });

    this.disposables.push(
      headGeo,
      hatGeo,
      torsoGeo,
      legGeo,
      armGeo,
      scarfGeo,
      tableTopGeo,
      tableLegGeo,
      chairSeatGeo,
      chairBackGeo,
      heaterPostGeo,
      heaterGlowGeo,
      heaterCapGeo,
      steamGeo,
      shadowGeo,
      skinMat,
      legMat,
      woodMat,
      metalMat,
      heaterGlowMat,
      steamMat,
      cupMat,
      shadowMat,
    );

    const coatMats = COAT_PALETTE.map(c => {
      const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.82 });
      this.disposables.push(m);
      return m;
    });
    const scarfMats = SCARF_PALETTE.map(c => {
      const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 });
      this.disposables.push(m);
      return m;
    });

    for (let sIdx = 0; sIdx < guideStops.length; sIdx++) {
      const stop = guideStops[sIdx];
      let [px, pz] = project(stop.lat, stop.lon);
      if (px < b[0] + 15 || px > b[2] - 15 || pz < b[1] + 15 || pz > b[3] - 15) continue;
      if(stop.sight){
        const {x,z,frontX,frontZ}=stop.sight;
        this.placed.push({stop,x,z,frontX,frontZ,yaw:Math.atan2(frontX-x,frontZ-z)});
        continue;
      }
      if(stop.id==='78-sumer'){
        this.placed.push({
          stop,
          facadePoiId: SUMER_78_BUILDING_ID,
          x: SUMER_78_ANCHOR.x,
          z: SUMER_78_ANCHOR.z,
          yaw: SUMER_78_ANCHOR.yaw,
          frontX: SUMER_78_ANCHOR.frontX,
          frontZ: SUMER_78_ANCHOR.frontZ,
        });
        continue;
      }
      if(stop.id==='kare-kahve'){
        this.placed.push({
          stop,
          facadePoiId: KARE_KAHVE_POI_ID,
          x: KARE_KAHVE_ANCHOR.x,
          z: KARE_KAHVE_ANCHOR.z,
          yaw: KARE_KAHVE_ANCHOR.yaw,
          frontX: KARE_KAHVE_ANCHOR.frontX,
          frontZ: KARE_KAHVE_ANCHOR.frontZ,
        });
        continue;
      }

      // Try to snap onto an actual matching OSM POI if present nearby
      const keyWord = stop.name.split(' ')[0].toLocaleLowerCase('tr');
      const matchedPoi = (stop.mapPoiId === undefined ? undefined : data.pois.find(p=>p.id===stop.mapPoiId))
        ?? data.pois.find(p=>p.name===stop.name && Math.hypot(p.x-px,p.z-pz)<120) ?? data.pois.find(
        p => p.name.toLocaleLowerCase('tr').includes(keyWord) && Math.hypot(p.x - px, p.z - pz) < 120,
      );
      if (matchedPoi) {
        px = matchedPoi.x;
        pz = matchedPoi.z;
      }

      let mountX = px;
      let mountZ = pz;
      let yaw = 0;
      let freestanding = false;

      if (stop.id === 'sazova-sato' && castlePos) {
        // Place Sazova warm café pavilion & tourist crowd on the plaza right in front of Masal Şatosu!
        mountX = castlePos[0] + 13.5;
        mountZ = castlePos[1] + 15.5;
        yaw = -0.35;
        freestanding = true;
      } else {
        // Find best street-facing building wall within 26 m
        let bestScore = Infinity;
        let chosen: { a: P; b: P } | null = null;
        for (const bld of data.buildings) {
          if (
            px < bld.bounds[0] - 26 ||
            px > bld.bounds[2] + 26 ||
            pz < bld.bounds[1] - 26 ||
            pz > bld.bounds[3] + 26
          ) {
            continue;
          }
          const outline = buildingOutline(bld.points);
          for (let i = 1; i < outline.length; i++) {
            const a = outline[i - 1];
            const q = outline[i];
            const len = distance(a, q);
            if (len < 4.2) continue;
            const dPoi = segmentDistance([px, pz], a, q);
            if (dPoi > 26) continue;
            const mid: P = [(a[0] + q[0]) / 2, (a[1] + q[1]) / 2];
            const score = dPoi + nearestRoadDist(mid) * 1.8;
            if (score < bestScore) {
              bestScore = score;
              chosen = { a, b: q };
            }
          }
        }

        if (chosen) {
          const { a, b: q } = chosen;
          const len = distance(a, q);
          const dx = (q[0] - a[0]) / len;
          const dz = (q[1] - a[1]) / len;
          const nx = dz;
          const nz = -dx;
          const t = Math.max(0.25, Math.min(0.75, ((px - a[0]) * dx + (pz - a[1]) * dz) / len));
          mountX = a[0] + (q[0] - a[0]) * t + nx * 0.14;
          mountZ = a[1] + (q[1] - a[1]) * t + nz * 0.14;
          yaw = Math.atan2(nx, nz);
        } else {
          // Park / waterfront freestanding café kiosk (e.g., Kanlıkavak Parkı)
          freestanding = true;
          yaw = 0.4;
        }
      }

      const group = new THREE.Group();
      group.position.set(mountX, 0.06+terrainSampler(data)(mountX,mountZ), mountZ);
      group.rotation.y = yaw;

      // 1. Warm Glowing Vitrine Facade (or Full Wooden Café Pavilion if freestanding in park)
      const vitrineTex = createWarmVitrineTexture(stop);
      const vitrineMat = new THREE.MeshStandardMaterial({
        map: vitrineTex,
        emissive: 0xffd28a,
        emissiveMap: vitrineTex,
        emissiveIntensity: 0.75,
        roughness: 0.22,
      });
      const signTex = createHeritageSignTexture(stop);
      const signMat = new THREE.MeshStandardMaterial({
        map: signTex,
        emissive: 0xffffff,
        emissiveMap: signTex,
        emissiveIntensity: 0.52,
        roughness: 0.3,
      });
      const awningTex = createAwningTexture(stop.awningA, stop.awningB);
      const awningMat = new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.82 });
      const chalkTex = createChalkboardTexture(stop);
      const chalkMat = new THREE.MeshStandardMaterial({ map: chalkTex, roughness: 0.85 });
      const ledMat = new THREE.MeshStandardMaterial({
        color: 0xfff3d4,
        emissive: 0xffcc70,
        emissiveIntensity: 2.5,
      });
      this.disposables.push(vitrineTex, vitrineMat, signTex, signMat, awningTex, awningMat, chalkTex, chalkMat, ledMat);

      if (freestanding) {
        // Charming timber-and-stone Eskişehir winter park café pavilion
        const kioskGeo = new THREE.BoxGeometry(6.2, 3.6, 3.6);
        const roofGeo = new THREE.ConeGeometry(4.8, 1.5, 4);
        const roofMat = new THREE.MeshStandardMaterial({ color: 0x7c3e30, roughness: 0.85 });
        this.disposables.push(kioskGeo, roofGeo, roofMat);
        const kiosk = new THREE.Mesh(kioskGeo, woodMat);
        kiosk.position.set(0, 1.8, -1.8);
        kiosk.castShadow = true;
        kiosk.receiveShadow = true;
        group.add(kiosk);

        const kRoof = new THREE.Mesh(roofGeo, roofMat);
        kRoof.position.set(0, 4.3, -1.8);
        kRoof.rotation.y = Math.PI / 4;
        kRoof.castShadow = true;
        group.add(kRoof);
      }

      const vitrineGeo = new THREE.PlaneGeometry(5.8, 2.75);
      this.disposables.push(vitrineGeo);
      const vitrine = new THREE.Mesh(vitrineGeo, vitrineMat);
      vitrine.position.set(0, 1.4, 0.08);
      group.add(vitrine);

      // 2. Heritage Illuminated Signboard Cabinet
      const signBoxGeo = new THREE.BoxGeometry(6.1, 1.25, 0.24);
      const signFaceGeo = new THREE.PlaneGeometry(5.96, 1.14);
      this.disposables.push(signBoxGeo, signFaceGeo);
      const signBox = new THREE.Mesh(signBoxGeo, metalMat);
      signBox.position.set(0, 3.45, 0.16);
      signBox.castShadow = true;
      group.add(signBox);

      const signFace = new THREE.Mesh(signFaceGeo, signMat);
      signFace.position.set(0, 3.45, 0.29);
      group.add(signFace);

      // 3. Striped Fabric Awning + Warm Glowing Under-Awning LED Strip
      const awningGeo = new THREE.BoxGeometry(6.2, 0.12, 1.55);
      const valanceGeo = new THREE.BoxGeometry(6.2, 0.24, 0.06);
      const ledGeo = new THREE.BoxGeometry(5.6, 0.06, 0.08);
      this.disposables.push(awningGeo, valanceGeo, ledGeo);

      const awning = new THREE.Mesh(awningGeo, awningMat);
      awning.position.set(0, 2.72, 0.8);
      awning.rotation.x = 0.22;
      awning.castShadow = true;
      group.add(awning);

      const valance = new THREE.Mesh(valanceGeo, awningMat);
      valance.position.set(0, 2.48, 1.54);
      group.add(valance);

      const ledBar = new THREE.Mesh(ledGeo, ledMat);
      ledBar.position.set(0, 2.66, 0.55);
      group.add(ledBar);

      // 4. Sidewalk A-Frame Chalkboard Menu Stand
      const boardGeo = new THREE.BoxGeometry(0.72, 1.05, 0.08);
      this.disposables.push(boardGeo);
      const chalkGroup = new THREE.Group();
      chalkGroup.position.set(-2.25, 0.52, 1.65);
      chalkGroup.rotation.y = 0.32;
      const b1 = new THREE.Mesh(boardGeo, chalkMat);
      b1.rotation.x = -0.16;
      b1.castShadow = true;
      chalkGroup.add(b1);
      const b2 = new THREE.Mesh(boardGeo, woodMat);
      b2.position.z = -0.22;
      b2.rotation.x = 0.16;
      chalkGroup.add(b2);
      group.add(chalkGroup);

      // 5. Outdoor Winter Bistro Tables, Chairs & Iconic Turkish Glowing "Palmiye Soba" Patio Heater!
      if (stop.hasTables) {
        for (const tx of [-1.75, 2.05]) {
          const tz = tx < 0 ? 2.55 : 2.15;
          const top = new THREE.Mesh(tableTopGeo, woodMat);
          top.position.set(tx, 0.78, tz);
          top.castShadow = true;
          group.add(top);

          const leg = new THREE.Mesh(tableLegGeo, metalMat);
          leg.position.set(tx, 0.38, tz);
          group.add(leg);

          // Tiny steaming tea cup / plate on table
          const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.1, 8), cupMat);
          this.disposables.push(cup.geometry);
          cup.position.set(tx + 0.14, 0.85, tz - 0.06);
          group.add(cup);

          for (const side of [-1, 1]) {
            const seat = new THREE.Mesh(chairSeatGeo, woodMat);
            seat.position.set(tx + side * 0.62, 0.45, tz);
            seat.castShadow = true;
            group.add(seat);
            const back = new THREE.Mesh(chairBackGeo, woodMat);
            back.position.set(tx + side * 0.8, 0.66, tz);
            back.rotation.y = Math.PI / 2;
            group.add(back);
          }
        }

        // Glowing Turkish Palmiye Soba patio heater!
        const hx = 0.95;
        const hz = 1.95;
        const hPost = new THREE.Mesh(heaterPostGeo, metalMat);
        hPost.position.set(hx, 0.92, hz);
        hPost.castShadow = true;
        group.add(hPost);

        const hGlow = new THREE.Mesh(heaterGlowGeo, heaterGlowMat);
        hGlow.position.set(hx, 1.98, hz);
        group.add(hGlow);

        const hCap = new THREE.Mesh(heaterCapGeo, metalMat);
        hCap.position.set(hx, 2.28, hz);
        hCap.castShadow = true;
        group.add(hCap);
      }

      // 6. Real People Waiting in Line & Chatting Outside the Shop!
      const count = stop.queueCount;
      for (let i = 0; i < count; i++) {
        const isChatPair = i >= count - 2;
        let cx: number;
        let cz: number;
        let faceYaw: number;

        if (isChatPair) {
          // Two friends warming up & chatting near the patio heater / table
          const side = i === count - 2 ? -1 : 1;
          cx = 1.25 + side * 0.52;
          cz = 2.65 + (side > 0 ? 0.15 : -0.1);
          faceYaw = side < 0 ? Math.PI * 0.48 : -Math.PI * 0.52;
        } else {
          // Authentic waiting queue snaking gently from the entrance door!
          cx = -0.15 - i * 0.32 + Math.sin(i * 1.7 + sIdx) * 0.16;
          cz = 1.45 + i * 0.72;
          faceYaw = Math.PI + (Math.sin(i * 2.1) * 0.22); // Facing the glowing shop entrance!
        }

        const person = new THREE.Group();
        const scale = 0.92 + ((i * 37 + sIdx * 19) % 15) * 0.011;
        person.position.set(cx, 0, cz);
        person.rotation.y = faceYaw;
        person.scale.setScalar(scale);

        const coatMat = coatMats[(i + sIdx * 3) % coatMats.length];
        const scarfMat = scarfMats[(i * 2 + sIdx) % scarfMats.length];

        // Legs
        for (const sx of [-0.1, 0.1]) {
          const leg = new THREE.Mesh(legGeo, legMat);
          leg.position.set(sx, 0.34, 0);
          leg.castShadow = true;
          person.add(leg);
        }
        // Winter coat torso
        const torso = new THREE.Mesh(torsoGeo, coatMat);
        torso.position.y = 0.98;
        torso.castShadow = true;
        person.add(torso);

        // Winter scarf
        const scarf = new THREE.Mesh(scarfGeo, scarfMat);
        scarf.position.y = 1.35;
        scarf.rotation.x = Math.PI / 2;
        person.add(scarf);

        // Arms
        const leftArm = new THREE.Mesh(armGeo, coatMat);
        leftArm.position.set(-0.24, 1.02, 0.04);
        leftArm.rotation.x = -0.22;
        leftArm.castShadow = true;
        person.add(leftArm);

        const rightArm = new THREE.Mesh(armGeo, coatMat);
        rightArm.position.set(0.24, 1.02, 0.04);
        rightArm.rotation.x = -0.22;
        rightArm.castShadow = true;
        person.add(rightArm);

        // Head + beanie/hair
        const headGroup = new THREE.Group();
        headGroup.position.y = 1.54;
        const head = new THREE.Mesh(headGeo, skinMat);
        head.castShadow = true;
        headGroup.add(head);
        const hat = new THREE.Mesh(hatGeo, (i + sIdx) % 2 === 0 ? scarfMat : legMat);
        hat.position.y = 0.08;
        hat.scale.set(1.02, 0.72, 1.02);
        headGroup.add(hat);
        person.add(headGroup);

        // Ground contact shadow
        const sh = new THREE.Mesh(shadowGeo, shadowMat);
        sh.position.y = 0.02;
        person.add(sh);

        group.add(person);
        this.people.push({
          root: person,
          head: headGroup,
          leftArm,
          rightArm,
          baseYaw: faceYaw,
          phase: i * 1.37 + sIdx * 2.1,
          chatter: isChatPair,
        });
      }

      // 7. Rising Warm Kitchen Steam / Grill Aroma Wisps
      if (stop.hasSteam) {
        for (let p = 0; p < 5; p++) {
          const puff = new THREE.Mesh(steamGeo, steamMat);
          const bx = -0.4 + p * 0.28;
          const by = 3.2;
          const bz = 0.45;
          puff.position.set(bx, by, bz);
          group.add(puff);
          this.steam.push({ mesh: puff, baseX: bx, baseY: by, baseZ: bz, phase: p * 1.25 + sIdx });
        }
      }

      scene.add(group);

      // Compute world sidewalk spot right in front of the shop for routing/teleport/labels
      const outX = Math.sin(yaw);
      const outZ = Math.cos(yaw);
      this.placed.push({
        stop,
        facadePoiId: matchedPoi && Math.hypot(mountX-matchedPoi.x,mountZ-matchedPoi.z)<18
          ? matchedPoi.id : undefined,
        x: mountX,
        z: mountZ,
        yaw,
        frontX: mountX + outX * 4.2,
        frontZ: mountZ + outZ * 4.2,
      });
    }
  }

  update(clock: number, playerX: number, playerZ: number) {
    // Animate waiting customers (shifting weight, turning heads, warming hands)
    for (const p of this.people) {
      const t = clock + p.phase;
      p.head.rotation.y = Math.sin(t * (p.chatter ? 1.35 : 0.75)) * (p.chatter ? 0.36 : 0.25);
      p.head.rotation.x = Math.sin(t * 1.9) * 0.08;
      p.root.rotation.y = p.baseYaw + Math.sin(t * 0.55) * 0.06;
      const gesture = p.chatter ? Math.sin(t * 2.4) * 0.22 : Math.sin(t * 1.1) * 0.06;
      p.leftArm.rotation.x = -0.25 + gesture;
      p.rightArm.rotation.x = -0.25 - gesture;
    }

    // Animate rising kitchen steam wisps
    for (const s of this.steam) {
      const cycle = ((clock * 0.42 + s.phase) % 1 + 1) % 1;
      s.mesh.position.set(
        s.baseX + Math.sin(clock * 1.2 + s.phase) * 0.35 + cycle * 0.5,
        s.baseY + cycle * 3.2,
        s.baseZ + cycle * 0.35,
      );
      const sc = 0.55 + cycle * 1.65;
      s.mesh.scale.setScalar(sc);
      s.mesh.visible = cycle < 0.92;
    }

    // Move the 2 real warm tungsten PointLights to the 2 closest taste stops!
    const nearest = this.placed
      .map(p => ({ p, d: Math.hypot(p.frontX - playerX, p.frontZ - playerZ) }))
      .filter(e => !e.p.stop.sight && e.d < 65)
      .sort((a, b) => a.d - b.d)
      .slice(0, this.warmLights.length);

    for (let i = 0; i < this.warmLights.length; i++) {
      const light = this.warmLights[i];
      if (i < nearest.length) {
        const spot = nearest[i].p;
        const outX = Math.sin(spot.yaw);
        const outZ = Math.cos(spot.yaw);
        light.position.set(spot.x + outX * 2.2, 2.75, spot.z + outZ * 2.2);
        light.visible = true;
      } else {
        light.visible = false;
      }
    }
  }

  dispose() {
    for (const pl of this.warmLights) this.scene.remove(pl);
    for (const d of this.disposables) d.dispose();
  }
}
