import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir, readFile, readdir, rename, rm, writeFile} from 'node:fs/promises';
import {validateMap} from '../src/MapData.ts';
import {generateInfillBuildings} from './infill-buildings.mjs';

const publicDir = new URL('../public/', import.meta.url);
const output = new URL('map-pack/', publicDir);
const tileDirectory = new URL('tiles/', output);
const source = JSON.parse(await readFile(new URL('eskisehir-osm.json', publicDir), 'utf8'));
const detail = JSON.parse(await readFile(new URL('adalar-odunpazari-detail.json',import.meta.url),'utf8'));
const pilotBuildings = new Map(detail.baseDownloaded===source.downloaded
  ? detail.buildings.map(building=>[building.id,building]):[]);
const buildings=source.buildings.map(building=>{
  const enriched=pilotBuildings.get(building.id);
  pilotBuildings.delete(building.id);
  return enriched??building;
});
const added=[...pilotBuildings.values()];
const baseMap = validateMap({...source,buildings:[...buildings,...added],terrain:detail.terrain,
  source:source.source+(detail.baseDownloaded===source.downloaded&&detail.buildings.length?' · Overture Maps':'')+' · Copernicus DEM'});
const infill = generateInfillBuildings(baseMap);
const expandedBounds = [...baseMap.bounds];
for (const road of baseMap.roads) {
  for (const [rx, rz] of road.points) {
    if (rx - 20 < expandedBounds[0]) expandedBounds[0] = Math.floor(rx - 20);
    if (rz - 20 < expandedBounds[1]) expandedBounds[1] = Math.floor(rz - 20);
    if (rx + 20 > expandedBounds[2]) expandedBounds[2] = Math.ceil(rx + 20);
    if (rz + 20 > expandedBounds[3]) expandedBounds[3] = Math.ceil(rz + 20);
  }
}
const map = validateMap({...baseMap,bounds:expandedBounds,buildings:[...baseMap.buildings,...infill]});
const tileSize = 1024;
const layers = {};
const metadata = {};
const tiles = new Map();

// Keep whole roads and polygons. Their first point owns the feature, even if it crosses a cell.
// The reader restores source order so overlapping features and existing routes behave as before.
for (const [name, layer] of Object.entries(map)) {
  if (!Array.isArray(layer) || name === 'bounds') {
    metadata[name] = layer;
    continue;
  }
  layers[name] = layer.length;
  layer.forEach((feature, index) => {
    const [x, z] = feature.points?.[0] ?? (Array.isArray(feature[0]) ? feature[0]
      : Array.isArray(feature) ? feature : [feature.x, feature.z]);
    assert(Number.isFinite(x) && Number.isFinite(z), 'Missing coordinates in ' + name);
    const cell = [Math.floor(x / tileSize), Math.floor(z / tileSize)];
    const key = cell.join('_');
    if (!tiles.has(key)) tiles.set(key, {cell, layers: {}});
    (tiles.get(key).layers[name] ??= []).push([index, feature]);
  });
}

await mkdir(tileDirectory, {recursive: true});
const manifest = {format: 'eskisehir-map-pack-v1', tileSize, metadata, layers, tiles: []};
const restored = {...metadata};
for (const [name, count] of Object.entries(layers)) restored[name] = Array(count);
for (const [key, tile] of [...tiles].sort(([a], [b]) => a.localeCompare(b))) {
  const payload = JSON.stringify(tile);
  const hash = createHash('sha256').update(payload).digest('hex').slice(0, 16);
  const file = key + '.' + hash + '.json';
  await writeFile(new URL(file, tileDirectory), payload);
  manifest.tiles.push({cell: tile.cell, file});
  for (const [name, entries] of Object.entries(JSON.parse(payload).layers)) {
    for (const [index, feature] of entries) restored[name][index] = feature;
  }
}
assert.deepEqual(restored, map, 'Map pack must preserve every feature and its order');
await writeFile(new URL('manifest.tmp', output), JSON.stringify(manifest));
await rename(new URL('manifest.tmp', output), new URL('manifest.json', output));
const current = new Set(manifest.tiles.map(({file}) => file));
for (const file of await readdir(tileDirectory)) {
  if (/^-?\d+_-?\d+\.[a-f0-9]{16}\.json$/.test(file) && !current.has(file)) {
    await rm(new URL(file, tileDirectory));
  }
}
console.log(`${manifest.tiles.length} tiles, ${layers.buildings} buildings, ${layers.roads} roads. Round trip verified.`);
