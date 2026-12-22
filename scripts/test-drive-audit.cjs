const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const modules = {};
function load(name) {
  name = name.replace(/\.ts$/, '');
  if (modules[name]) return modules[name];
  const out = (modules[name] = {});
  const source = fs.readFileSync(path.join(__dirname, '../src', name + '.ts'), 'utf8');
  const js = ts.transpileModule(source.replaceAll('import.meta.env', '({})'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  new Function('exports', 'require', js)(out, id =>
    id.startsWith('.') ? load(id.slice(2)) : id.startsWith('3d-tiles-renderer') ? new Proxy({}, { get: () => class {} }) : require(id),
  );
  return out;
}

const { WorldSpatial } = load('Spatial');
const { validateMap, distance } = load('MapData');

const publicDir = path.join(__dirname, '../public');
const packDir = path.join(publicDir, 'map-pack');
const manifest = JSON.parse(fs.readFileSync(path.join(packDir, 'manifest.json'), 'utf8'));
const rawMap = { ...manifest.metadata };
for (const [layer, count] of Object.entries(manifest.layers)) rawMap[layer] = Array(count);
for (const { file } of manifest.tiles) {
  const tile = JSON.parse(fs.readFileSync(path.join(packDir, 'tiles', file), 'utf8'));
  for (const [layer, entries] of Object.entries(tile.layers)) {
    for (const [index, feature] of entries) rawMap[layer][index] = feature;
  }
}
const map = validateMap(rawMap);

const t0 = performance.now();
const spatial = new WorldSpatial(map);
const spatialMs = performance.now() - t0;

function carPoints(x, z, yaw, width = 1.9, length = 4.3) {
  const sx = Math.sin(yaw), cz = -Math.cos(yaw);
  const rx = Math.cos(yaw), rz = Math.sin(yaw);
  const hw = width * 0.48, hl = length * 0.48;
  return [
    [x, z],
    [x + sx * hl + rx * hw, z + cz * hl + rz * hw],
    [x + sx * hl - rx * hw, z + cz * hl - rz * hw],
    [x - sx * hl + rx * hw, z - cz * hl + rz * hw],
    [x - sx * hl - rx * hw, z - cz * hl - rz * hw],
  ];
}

function diagnosePoint(x, z, yaw) {
  const pts = carPoints(x, z, yaw);
  for (const [px, pz] of pts) {
    if (!spatial.staticCollides(px, pz, 0.25)) continue;
    const b = map.bounds;
    if (px < b[0] + 2 || px > b[2] - 2 || pz < b[1] + 2 || pz > b[3] - 2) return 'bounds';
    if (spatial.blockedBuilding(px, pz, 0.25)) return 'building';
    if (spatial.inWater(px, pz, 0.25)) return spatial.bridgeAt(x, z, 0) ? 'bridge_edge_water' : 'water';
    return 'other';
  }
  return null;
}

// 1. Road Enterability & Drivability Audit
const DRIVABLE = new Set(['primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street']);
const roadStats = {
  totalRoads: 0,
  totalSamples: 0,
  blockedSamples: 0,
  blockedRoads: 0,
  reasons: { building: 0, water: 0, bridge_edge_water: 0, bounds: 0, other: 0 },
  examples: [],
};

for (const road of map.roads) {
  if (!DRIVABLE.has(road.type) || road.width < 3.4) continue;
  roadStats.totalRoads++;
  let roadBlocked = false;
  for (let i = 1; i < road.points.length; i++) {
    const a = road.points[i - 1], b = road.points[i];
    const len = distance(a, b);
    if (len < 3) continue;
    const yaw = Math.atan2(b[0] - a[0], -(b[1] - a[1]));
    const steps = Math.max(1, Math.min(8, Math.floor(len / 20)));
    for (let s = 0; s < steps; s++) {
      const f = (s + 0.5) / steps;
      const x = a[0] + (b[0] - a[0]) * f;
      const z = a[1] + (b[1] - a[1]) * f;
      roadStats.totalSamples++;
      const reason = diagnosePoint(x, z, yaw);
      if (reason) {
        roadStats.blockedSamples++;
        roadStats.reasons[reason]++;
        if (!roadBlocked) {
          roadBlocked = true;
          roadStats.blockedRoads++;
          if (roadStats.examples.length < 15) {
            roadStats.examples.push({
              road: road.name || '(unnamed)',
              type: road.type,
              bridge: road.bridge,
              width: road.width,
              reason,
              pos: [Math.round(x), Math.round(z)],
            });
          }
        }
      }
    }
  }
}

// 2. Neighborhood Building Coverage Audit
const hoods = [];
for (const pl of map.places || []) {
  const bNearby = spatial.buildings.query(pl.x, pl.z, 450);
  const rNearby = spatial.roads.query(pl.x, pl.z, 450);
  const resSegments = rNearby.filter(s => ['residential', 'living_street', 'tertiary', 'unclassified'].includes(s.road.type));
  let emptySegs = 0;
  for (const s of resSegments) {
    const mx = (s.a[0] + s.b[0]) * 0.5;
    const mz = (s.a[1] + s.b[1]) * 0.5;
    const nearB = spatial.buildings.query(mx, mz, 28);
    if (nearB.length === 0) emptySegs++;
  }
  const emptyPct = resSegments.length ? Math.round((emptySegs / resSegments.length) * 100) : 0;
  hoods.push({
    name: pl.name,
    type: pl.type,
    pos: [Math.round(pl.x), Math.round(pl.z)],
    buildings450m: bNearby.length,
    roadSegs450m: resSegments.length,
    emptyRoadSegs: emptySegs,
    emptyPct,
  });
}
hoods.sort((a, b) => b.emptyRoadSegs - a.emptyRoadSegs);

console.log('=== ESKISEHIR 2077 TEST-DRIVE & COVERAGE AUDIT ===');
console.log(`Map: ${map.buildings.length} buildings, ${map.roads.length} roads, ${(map.places || []).length} places | Spatial build: ${spatialMs.toFixed(1)} ms`);
console.log('\n--- 1. DRIVABLE ROAD ACCESS AUDIT ---');
console.log(`Drivable roads: ${roadStats.totalRoads} | Samples: ${roadStats.totalSamples}`);
console.log(`Blocked roads: ${roadStats.blockedRoads} (${((roadStats.blockedRoads / Math.max(1, roadStats.totalRoads)) * 100).toFixed(1)}%)`);
console.log(`Blocked samples: ${roadStats.blockedSamples} (${((roadStats.blockedSamples / Math.max(1, roadStats.totalSamples)) * 100).toFixed(2)}%)`);
console.log('Reasons:', roadStats.reasons);
console.log('Sample blocked roads:', roadStats.examples);

console.log('\n--- 2. MOST EMPTY NEIGHBORHOODS (roads with 0 buildings within 28m) ---');
for (const h of hoods.slice(0, 20)) {
  console.log(`${h.name.padEnd(24)} | bld=${String(h.buildings450m).padStart(4)} | resSegs=${String(h.roadSegs450m).padStart(4)} | empty=${String(h.emptyRoadSegs).padStart(4)} (${h.emptyPct}%) | pos=${h.pos.join(',')}`);
}
