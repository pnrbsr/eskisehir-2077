import {inAdalarPilot} from './AdalarPilot';
import * as THREE from 'three';
import { buildingOutline, distance, inside, length, nearPath, sample, segmentDistance } from './MapData';
import type { Building, MapData, P, POI } from './MapData';
import {sharedSpatial} from './Spatial';

export interface SignMount {
  poi: POI;
  x: number;
  y: number;
  z: number;
  yaw: number; // Three.js rotation.y so local +Z faces outward toward street
  width: number;
  height: number;
  freestanding: boolean;
}

export interface StreetSignMount {
  id: string;
  name: string;
  isAvenue: boolean;
  x: number;
  z: number;
  yaw: number;
}

export interface ProjectedLabel {
  key: string;
  name: string;
  badge: string;
  kind: 'shop' | 'stop' | 'landmark' | 'park' | 'taste';
  distance: number;
  x: number; // 0..100 %
  y: number; // 0..100 %
  opacity: number;
  poiId?: number;
  guideId?: string;
}

export function turkishCategory(type: string): { label: string; bg: string; accent: string; fg: string } {
  const t = (type || '').toLowerCase();
  if (['pharmacy'].includes(t)) return { label: 'ECZANE', bg: '#b81d24', accent: '#ffffff', fg: '#ffffff' };
  if (['cafe', 'coffee_shop'].includes(t)) return { label: 'KAFE', bg: '#2b1f1a', accent: '#e09f56', fg: '#fff6e8' };
  if (['restaurant', 'fast_food', 'food_court', 'kebab'].includes(t))
    return { label: 'RESTORAN', bg: '#5a1f24', accent: '#f0b865', fg: '#fff6ea' };
  if (['bakery', 'pastry', 'confectionery'].includes(t))
    return { label: 'FIRIN · PASTANE', bg: '#6e371f', accent: '#f5cb86', fg: '#fff7ec' };
  if (['bar', 'pub'].includes(t)) return { label: 'BAR · BİSTRO', bg: '#1e2438', accent: '#e0894a', fg: '#f7f1e6' };
  if (['supermarket', 'convenience', 'greengrocer', 'butcher'].includes(t))
    return { label: 'MARKET', bg: '#1b473b', accent: '#7ce0b0', fg: '#f5fff9' };
  if (['bank', 'atm'].includes(t)) return { label: 'BANKA', bg: '#183052', accent: '#7bb5f0', fg: '#f4f9ff' };
  if (['museum', 'gallery', 'theatre', 'cinema', 'library', 'attraction'].includes(t))
    return { label: 'KÜLTÜR · SANAT', bg: '#2c274d', accent: '#7ed9e0', fg: '#f6f8ff' };
  if (['park', 'garden'].includes(t)) return { label: 'PARK', bg: '#214734', accent: '#9bd89b', fg: '#f3fff6' };
  if (['clothes', 'shoes', 'jewelry', 'books', 'electronics', 'mobile_phone', 'optician', 'hairdresser', 'beauty'].includes(t))
    return { label: 'MAĞAZA', bg: '#22313b', accent: '#e5b869', fg: '#fffaf0' };
  if (['hospital', 'clinic', 'doctors', 'dentist'].includes(t))
    return { label: 'SAĞLIK', bg: '#1b4d6e', accent: '#80e5ff', fg: '#ffffff' };
  if (['school', 'university', 'college'].includes(t))
    return { label: 'EĞİTİM', bg: '#243c5a', accent: '#e6be6c', fg: '#ffffff' };
  if (['hotel', 'hostel', 'guest_house'].includes(t))
    return { label: 'OTEL', bg: '#2d2938', accent: '#e6c278', fg: '#fff9ee' };
  return { label: 'ESKİŞEHİR', bg: '#21333c', accent: '#73c6cf', fg: '#fff8ec' };
}

export function createShopSignTexture(name: string, type: string): THREE.CanvasTexture {
  const w = 512;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  const style = turkishCategory(type);

  // Illuminated shop fascia background with subtle gradient
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, style.bg);
  grad.addColorStop(1, '#12181d');
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);

  // Crisp top & bottom accent bar
  g.fillStyle = style.accent;
  g.fillRect(0, 0, w, 7);
  g.fillRect(0, h - 5, w, 5);

  // Subtle side borders
  g.strokeStyle = 'rgba(255,255,255,0.18)';
  g.lineWidth = 3;
  g.strokeRect(8, 12, w - 16, h - 22);

  // Special Turkish Pharmacy "E" badge for Eczane!
  if (style.label === 'ECZANE') {
    g.fillStyle = '#ffffff';
    g.fillRect(20, 24, 62, 78);
    g.fillStyle = '#c41e24';
    g.font = '900 56px "Segoe UI", Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('E', 51, 65);
  }

  // Category pill at top center
  const cx = style.label === 'ECZANE' ? w * 0.56 : w * 0.5;
  const maxTextW = style.label === 'ECZANE' ? w - 120 : w - 42;
  g.fillStyle = style.accent;
  g.font = 'bold 17px "Segoe UI", Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(style.label, cx, 32, maxTextW);

  // Main bold shop name (auto-sized so short & long names both stay super readable!)
  const clean = name.trim();
  let fontSize = clean.length <= 12 ? 46 : clean.length <= 20 ? 38 : 31;
  g.font = `900 ${fontSize}px "Segoe UI", Arial, sans-serif`;
  while (fontSize > 22 && g.measureText(clean).width > maxTextW) {
    fontSize -= 2;
    g.font = `900 ${fontSize}px "Segoe UI", Arial, sans-serif`;
  }
  g.fillStyle = 'rgba(0,0,0,0.45)';
  g.fillText(clean, cx + 2, 82, maxTextW);
  g.fillStyle = style.fg;
  g.fillText(clean, cx, 80, maxTextW);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createStreetSignTexture(name: string, isAvenue: boolean): THREE.CanvasTexture {
  const w = 320;
  const h = 96;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;

  // Classic Turkish street sign: crimson red for Caddesi/Bulvarı, deep blue for Sokak!
  g.fillStyle = isAvenue ? '#9e1f28' : '#16457a';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#ffffff';
  g.lineWidth = 6;
  g.strokeRect(7, 7, w - 14, h - 14);

  const upper = name.toLocaleUpperCase('tr');
  let fs = upper.length <= 16 ? 26 : 21;
  g.font = `800 ${fs}px "Segoe UI", Arial, sans-serif`;
  while (fs > 15 && g.measureText(upper).width > w - 34) {
    fs -= 1;
    g.font = `800 ${fs}px "Segoe UI", Arial, sans-serif`;
  }
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(upper, w / 2, h / 2 + 1, w - 34);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createTramStopTexture(name: string): THREE.CanvasTexture {
  const w = 512;
  const h = 112;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;

  g.fillStyle = '#182730';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#e85a14';
  g.fillRect(0, 0, w, 26);

  g.fillStyle = '#ffffff';
  g.font = '800 16px "Segoe UI", Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('ESTRAM · TRAMVAY DURAĞI', w / 2, 14);

  const upper = name.toLocaleUpperCase('tr');
  g.font = '900 38px "Segoe UI", Arial, sans-serif';
  g.fillText(upper, w / 2, 72, w - 36);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

const pilotMaps=new WeakMap<MapData,boolean>();
function pilotMap(data:MapData){
  let enabled=pilotMaps.get(data);
  if(enabled===undefined){
    enabled=data.roads.some(r=>r.bridge&&r.id===460330485);
    pilotMaps.set(data,enabled);
  }
  return enabled;
}

export function placeBuilding(data:MapData,poi:POI):Building|undefined {
  if(poi.tags?.fixme==='Yaklaşık konum')return;
  const point:P=[poi.x,poi.z];
  const street=poi.tags?.['addr:street'],number=poi.tags?.['addr:housenumber'];
  const pilot=pilotMap(data)&&inAdalarPilot(...point);
  let best:Building|undefined,bestScore=Infinity;
  for(const building of sharedSpatial(data).buildings.query(...point,18)){
    if(pilot&&(building.tags?.source==='eskisehir-infill'||building.tags?.localModel))continue;
    if(poi.osm?.type==='way'&&building.id===poi.osm.id)return building;
    const outline=buildingOutline(building.points);
    const edge=nearPath(point,outline);
    const contains=inside(point,outline);
    const matchesAddress=street&&number&&building.tags?.['addr:street']===street&&building.tags?.['addr:housenumber']===number;
    const score=contains?edge/(edge+1)-2:matchesAddress&&edge<=18?edge/19-1:edge;
    if((contains||matchesAddress&&edge<=18||(!pilot&&edge<=8))&&score<bestScore){
      best=building;
      bestScore=score;
    }
  }
  return best;
}

/** Precomputes street-facing 3D signboard mount positions. */
export function computeShopMounts(data: MapData, modeledPoiIds: ReadonlySet<number> = new Set()): SignMount[] {
  const mounts: SignMount[] = [];
  const usedSlots = new Set<string>();
  const index=sharedSpatial(data);

  const nearestRoadDist = (p: P) => {
    let best = 40;
    for (const s of index.roads.query(p[0],p[1],40)) {
      const d = segmentDistance(p,s.a,s.b);
      if (d < best) best = d;
    }
    return best;
  };

  for (const poi of data.pois) {
    if (modeledPoiIds.has(poi.id) || !poi.name || poi.name.length < 2) continue;
    if([6723756864,4937090319,207891035,1163087853].includes(poi.id))continue;
    if(poi.id===-260006){
      mounts.push({poi,x:poi.x,y:2.2,z:poi.z,yaw:0.51,width:3.2,height:0.85,freestanding:true});
      continue;
    }
    if(poi.tags?.wikidata==='Q6070729'){
      // Street-facing centre of the main station frontage on İstasyon Caddesi.
      mounts.push({poi,x:-964.32,z:-352.67,y:5.8,yaw:0.221,width:13,height:2.1,freestanding:false});
      continue;
    }
    let bestScore = Infinity;
    let chosen: { a: P; b: P; height: number } | null = null;

    const pilot=pilotMap(data)&&inAdalarPilot(poi.x,poi.z);
    const building=placeBuilding(data,poi);
    // A business pin alone cannot justify a facade sign or a freestanding street obstacle.
    if(pilot&&!building&&!['park','attraction','museum'].includes(poi.type))continue;
    if (building) {
      const outline = buildingOutline(building.points);
      for (let i = 1; i < outline.length; i++) {
        const a = outline[i - 1];
        const b = outline[i];
        const len = distance(a, b);
        if (len < 2.6) continue;
        const dPoi = segmentDistance([poi.x, poi.z], a, b);
        if (dPoi > 18) continue;
        const mid: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        const dRoad = nearestRoadDist(mid);
        // Strongly prefer the building wall facing a street over a back alley wall!
        let score = dPoi + dRoad * 1.9;
        const street=poi.tags?.['addr:street'];
        if(pilot&&street){
          // Prefer the exterior side facing the named street. Check only nearby segments.
          const nx=(b[1]-a[1])/len,nz=(a[0]-b[0])/len;
          for(const seg of index.roads.query(...mid,32)){
            if(seg.road.name!==street)continue;
            const dx=seg.b[0]-seg.a[0],dz=seg.b[1]-seg.a[1];
            const u=Math.max(0,Math.min(1,((mid[0]-seg.a[0])*dx+(mid[1]-seg.a[1])*dz)/(dx*dx+dz*dz||1)));
            const facing=(seg.a[0]+u*dx-mid[0])*nx+(seg.a[1]+u*dz-mid[1])*nz;
            const gap=segmentDistance(mid,seg.a,seg.b);
            if(facing>0&&gap<32)score=Math.min(score,dPoi+gap-24);
          }
        }
        if (score < bestScore) {
          bestScore = score;
          chosen = { a, b, height: building.height };
        }
      }
    }

    if (chosen) {
      const { a, b, height } = chosen;
      const len = distance(a, b);
      const dx = (b[0] - a[0]) / len;
      const dz = (b[1] - a[1]) / len;
      const nx = dz;
      const nz = -dx;
      const width = Math.min(5.2, Math.max(2.4, len * 0.62));
      const margin=pilot?width/(2*len):.18;
      const t = Math.max(margin, Math.min(1-margin, ((poi.x - a[0]) * dx + (poi.z - a[1]) * dz) / len));
      const x = a[0] + (b[0] - a[0]) * t + nx * 0.24;
      const z = a[1] + (b[1] - a[1]) * t + nz * 0.24;

      // Avoid stacking two signs on top of the exact same 3m wall slot
      const slot = `${Math.round(x / 3.5)},${Math.round(z / 3.5)}`;
      if (usedSlots.has(slot)) continue;
      usedSlots.add(slot);

      const signY = Math.max(1.2,Math.min(height - 0.55, 3.35));
      // Local +Z faces outward along (nx, 0, nz): Three.js rotation.y = atan2(nx, nz)
      mounts.push({
        poi,
        x,
        y: signY,
        z,
        yaw: Math.atan2(nx, nz),
        width,
        height: 0.92,
        freestanding: false,
      });
    } else if (['park','attraction','museum','cafe','restaurant','coffee_shop'].includes(poi.type)) {
      // Freestanding park/landmark totem sign
      mounts.push({
        poi,
        x: poi.x,
        y: 2.1,
        z: poi.z,
        yaw: 0,
        width: 3.2,
        height: 0.85,
        freestanding: true,
      });
    }
  }
  return mounts;
}

/** Precomputes Turkish street name signposts along named streets. */
export function computeStreetSigns(data: MapData): StreetSignMount[] {
  const signs: StreetSignMount[] = [];
  const placed = new Set<string>();
  const named = data.roads.filter(r => r.name && !r.bridge && length(r.points) > 25);

  for (const road of named) {
    const len = length(road.points);
    const isAvenue = /caddesi|cad\.|bulvarı|blv\./i.test(road.name);
    for (const d of [Math.min(10, len * 0.2), len > 95 ? len * 0.5 : -1]) {
      if (d < 0) continue;
      const p = sample(road.points, d);
      const off = road.width / 2 + 1.15;
      const x = p.x + Math.cos(p.yaw) * off;
      const z = p.z + Math.sin(p.yaw) * off;
      const cell = `${road.name}:${Math.round(x / 45)},${Math.round(z / 45)}`;
      if (placed.has(cell)) continue;
      placed.add(cell);
      signs.push({
        id: `${road.id}_${Math.round(d)}`,
        name: road.name,
        isAvenue,
        x,
        z,
        yaw: -p.yaw,
      });
    }
  }
  return signs;
}
