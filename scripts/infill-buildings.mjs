import { inside, segmentDistance, distance } from '../src/MapData.ts';

function makeRand(seedInit) {
  let s = seedInit >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

class FastGrid {
  constructor(cellSize = 64) {
    this.cellSize = cellSize;
    this.cells = new Map();
    this.large = [];
  }
  add(bounds, item) {
    const x0 = Math.floor(bounds[0] / this.cellSize);
    const x1 = Math.floor(bounds[2] / this.cellSize);
    const z0 = Math.floor(bounds[1] / this.cellSize);
    const z1 = Math.floor(bounds[3] / this.cellSize);
    if ((x1 - x0 + 1) * (z1 - z0 + 1) > 128) { this.large.push({bounds,item}); return; }
    for (let x = x0; x <= x1; x++) {
      for (let z = z0; z <= z1; z++) {
        const key = x + ',' + z;
        let list = this.cells.get(key);
        if (!list) { list = []; this.cells.set(key, list); }
        list.push(item);
      }
    }
  }
  query(x, z, r) {
    const x0 = Math.floor((x - r) / this.cellSize);
    const x1 = Math.floor((x + r) / this.cellSize);
    const z0 = Math.floor((z - r) / this.cellSize);
    const z1 = Math.floor((z + r) / this.cellSize);
    const out = [];
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const list = this.cells.get(cx + ',' + cz);
        if (list) for (const item of list) out.push(item);
      }
    }
    for (const {bounds,item} of this.large) {
      if(x+r>=bounds[0] && z+r>=bounds[1] && x-r<=bounds[2] && z-r<=bounds[3])out.push(item);
    }
    return out;
  }
}

function polyBounds(pts) {
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (const p of pts) {
    if (p[0] < minX) minX = p[0];
    if (p[1] < minZ) minZ = p[1];
    if (p[0] > maxX) maxX = p[0];
    if (p[1] > maxZ) maxZ = p[1];
  }
  return [minX, minZ, maxX, maxZ];
}

function boxesOverlap(a, b, pad = 0) {
  return a[0] - pad <= b[2] && a[2] + pad >= b[0] && a[1] - pad <= b[3] && a[3] + pad >= b[1];
}

/**
 * Deterministically generates street-aligned residential infill buildings
 * along empty neighborhood streets where OSM has no mapped footprints.
 */
export function generateInfillBuildings(map) {
  const rand = makeRand(262077);
  const bGrid = new FastGrid(64);
  const rGrid = new FastGrid(64);
  const blockPolyGrid = new FastGrid(128);
  const corridorGrid = new FastGrid(64);

  for (const b of map.buildings) bGrid.add(b.bounds, b.bounds);
  for (const road of map.roads) {
    for (let i = 1; i < road.points.length; i++) {
      const a = road.points[i - 1], b = road.points[i];
      const pad = road.width * 0.5 + 4;
      rGrid.add([
        Math.min(a[0], b[0]) - pad,
        Math.min(a[1], b[1]) - pad,
        Math.max(a[0], b[0]) + pad,
        Math.max(a[1], b[1]) + pad,
      ], { a, b, halfW: road.width * 0.5 });
    }
  }
  // Reserve rail corridors and boarding areas even where tracks leave the street.
  for(const {x,z} of map.stops || []){
    const bounds=[x-7,z-7,x+7,z+7];
    bGrid.add(bounds,bounds);
  }
  for(const track of map.trams || []){
    for(let i=1;i<track.points.length;i++){
      const a=track.points[i-1],b=track.points[i];
      corridorGrid.add(polyBounds([a,b]),{a,b,halfW:1.6});
    }
  }
  for (const river of map.rivers || []) {
    for (let i = 1; i < river.points.length; i++) {
      const a = river.points[i - 1], b = river.points[i];
      const pad = river.width * 0.5 + 10;
      corridorGrid.add([
        Math.min(a[0], b[0]) - pad,
        Math.min(a[1], b[1]) - pad,
        Math.max(a[0], b[0]) + pad,
        Math.max(a[1], b[1]) + pad,
      ], { a, b, halfW: river.width * 0.5 });
    }
  }
  for (const poly of [...(map.waters || []), ...(map.parks || []), ...(map.woods || []), ...(map.pitches || []).map(p => p.points)]) {
    if (!poly || poly.length < 3) continue;
    blockPolyGrid.add(polyBounds(poly), poly);
  }

  const [minX, minZ, maxX, maxZ] = map.bounds;
  const INFILL_ROADS = new Set(['residential', 'living_street', 'tertiary', 'unclassified', 'secondary']);
  const added = [];
  let nextId = -80000001;

  for (const road of map.roads) {
    if (!INFILL_ROADS.has(road.type) || road.bridge) continue;
    for (let i = 1; i < road.points.length; i++) {
      const a = road.points[i - 1], b = road.points[i];
      const len = distance(a, b);
      if (len < 16) continue;
      const dx = (b[0] - a[0]) / len;
      const dz = (b[1] - a[1]) / len;
      const nx = -dz;
      const nz = dx;

      // Phase 1 (Merkez, Odunpazarı, Akarbaşı, Vişnelik, Sümer / Kızılevler)
      // & Phase 2 (Bağlar, Yenibağlar, Anadolu Üniv., Uluönder, Batıkent, Çamlıca)
      const midX = (a[0] + b[0]) * 0.5;
      const midZ = (a[1] + b[1]) * 0.5;
      const distMid = Math.hypot(midX, midZ);
      const inPhase1Priority =
        distMid < 2400 ||
        (midX > -3400 && midX < -1700 && midZ > 900 && midZ < 2450);
      const inPhase2Priority =
        midX > -5600 && midX < -400 && midZ > -2250 && midZ < 650;
      const inHighPriority = inPhase1Priority || inPhase2Priority;

      // Only infill along secondary boulevards inside priority districts
      if (road.type === 'secondary' && !inHighPriority) continue;

      const step = inPhase1Priority ? 16 : inPhase2Priority ? 18 : 24;
      const count = Math.floor((len - 8) / step);
      for (let k = 0; k <= count; k++) {
        const along = 8 + k * step + (rand() - 0.5) * 2.5;
        if (along > len - 6) continue;
        const rx = a[0] + dx * along;
        const rz = a[1] + dz * along;

        for (const side of [-1, 1]) {
          const w = 11.5 + rand() * 5.0; // along road
          const d = 9.0 + rand() * 3.5;  // depth away from road
          const offset = road.width * 0.5 + 4.8 + d * 0.5;
          const cx = rx + nx * side * offset;
          const cz = rz + nz * side * offset;

          // Keep strictly inside city bounds with margin
          if (cx < minX + 35 || cx > maxX - 35 || cz < minZ + 35 || cz > maxZ - 35) continue;

          // Build oriented rectangle footprint
          const hw = w * 0.5, hd = d * 0.5;
          const pts = [
            [cx - dx * hw - nx * hd, cz - dz * hw - nz * hd],
            [cx + dx * hw - nx * hd, cz + dz * hw - nz * hd],
            [cx + dx * hw + nx * hd, cz + dz * hw + nz * hd],
            [cx - dx * hw + nx * hd, cz - dz * hw + nz * hd],
          ];
          pts.push(pts[0]);
          const bnd = polyBounds(pts);
          const checkR = Math.hypot(hw, hd) + 3.5;

          // Skip if an existing OSM or infill building is already nearby
          const nearB = bGrid.query(cx, cz, checkR + 2.5);
          const padB = inPhase1Priority ? 2.4 : 3.8;
          if (nearB.some(ob => boxesOverlap(bnd, ob, padB))) continue;

          // Separating axes of the padded footprint and each nearby road segment.
          const nearR = rGrid.query(cx, cz, checkR + 6);
          let hitsRoad = false;
          for (const {a,b,halfW} of nearR) {
            const u=hw+halfW+3.2,v=hd+halfW+3.2;
            const ax=(a[0]-cx)*dx+(a[1]-cz)*dz, az=(a[0]-cx)*nx+(a[1]-cz)*nz;
            const bx=(b[0]-cx)*dx+(b[1]-cz)*dz, bz=(b[0]-cx)*nx+(b[1]-cz)*nz;
            if(Math.min(ax,bx)>u||Math.max(ax,bx)<-u||Math.min(az,bz)>v||Math.max(az,bz)<-v)continue;
            if(Math.abs(ax*bz-az*bx)>u*Math.abs(bz-az)+v*Math.abs(bx-ax))continue;
            hitsRoad=true;
            break;
          }
          if (hitsRoad) continue;

          // Keep the entire footprint clear of water and rails
          const nearCorridor = corridorGrid.query(cx, cz, checkR + 8);
          if (nearCorridor.some(seg => segmentDistance([cx, cz], seg.a, seg.b) < seg.halfW + checkR + 2)) continue;

          // Skip if inside water, park, wood, or sports pitch
          const nearPoly = blockPolyGrid.query(cx, cz, checkR);
          if (nearPoly.some(poly => inside([cx, cz], poly) || pts.some(p => inside(p, poly)))) continue;

          // Realistic Eskişehir neighborhood height: 3–5 floors closer to center, 2–4 in outer districts
          const distCenter = Math.hypot(cx, cz);
          const levels = distCenter < 3500
            ? (3 + Math.floor(rand() * 3))  // 3–5 levels
            : (2 + Math.floor(rand() * 3)); // 2–4 levels
          const height = Number((levels * 3.1).toFixed(1));
          const bType = levels >= 3 ? 'apartments' : 'residential';

          const building = {
            id: nextId--,
            points: pts.map(p => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100]),
            height,
            levels,
            tags: { building: bType, 'building:levels': String(levels), source: 'eskisehir-infill' },
            bounds: bnd.map(v => Math.round(v * 100) / 100),
          };
          added.push(building);
          bGrid.add(building.bounds, building.bounds);
        }
      }
    }
  }
  return added;
}
