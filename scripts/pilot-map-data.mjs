import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {geographic, inside, project, validateMap} from '../src/MapData.ts';

// Adalar, Odunpazarı and the museum section of Atatürk Bulvarı.
export const bounds = [30.510,39.762,30.526,39.779];
const directory = fileURLToPath(new URL('../map-data/adalar-odunpazari/', import.meta.url));

function centroid(ring) {
  const points=ring.slice(0,-1);
  return points.reduce(([x,z],p)=>[x+p[0]/points.length,z+p[1]/points.length],[0,0]);
}

function ringBounds(ring){
  const xs=ring.map(p=>p[0]), zs=ring.map(p=>p[1]);
  return [Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)];
}

function boundsOverlap(a,b,pad=0){
  return a[0]-pad<b[2]&&a[2]+pad>b[0]&&a[1]-pad<b[3]&&a[3]+pad>b[1];
}

export function enrichHeights(map, collection) {
  if(collection?.type!=='FeatureCollection' || !Array.isArray(collection.features)){
    throw Error('Overture girdisi GeoJSON FeatureCollection olmalı.');
  }
  const [west,south,east,north]=bounds;
  const candidates=map.buildings.filter(building=>{
    const {lat,lon}=geographic(...centroid(building.points));
    return lon>=west&&lon<=east&&lat>=south&&lat<=north&&!building.tags.localModel;
  });
  const protectedIds=new Set([1061164222,273507558,308879113]);
  const matches=new Map();
  const additions=[];
  const pilotBounds=[...project(south,west),...project(north,east)];
  const region=[pilotBounds[0],pilotBounds[3],pilotBounds[2],pilotBounds[1]];
  const existing=map.buildings.map(b=>b.bounds).filter(b=>boundsOverlap(b,region,10));
  const outdoorAreas=[...map.waters,...(map.parks??[])].map(ringBounds).filter(b=>boundsOverlap(b,region));
  const roadBounds=map.roads.flatMap(road=>{
    const pad=road.width/2+1;
    const segments=[];
    for(let i=1;i<road.points.length;i++){
      const box=ringBounds([road.points[i-1],road.points[i]]);
      if(boundsOverlap(box,region,pad))segments.push({box,pad});
    }
    return segments;
  });
  let usable=0, floorsApplied=0, ambiguous=0;
  for(const feature of collection.features){
    const height=feature.properties?.height;
    const floors=feature.properties?.num_floors;
    const hasHeight=Number.isFinite(height)&&height>=2&&height<=150;
    const hasFloors=Number.isInteger(floors)&&floors>=1&&floors<=25;
    if(feature.geometry?.type!=='Polygon')continue;
    const [coordinates,...holes]=feature.geometry.coordinates;
    if(holes.length||coordinates?.length<4)continue;
    const ring=coordinates.map(([lon,lat])=>project(lat,lon));
    const center=centroid(ring);
    if(!center.every(Number.isFinite))continue;
    const {lat,lon}=geographic(...center);
    if(lon<west||lon>east||lat<south||lat>north)continue;
    if(hasHeight||hasFloors)usable++;
    // Require mutual inclusion of footprint centres. Nearby buildings with a
    // shared boundary must not inherit each other's heights.
    const matching=candidates.filter(building=>{
      const [minX,minZ,maxX,maxZ]=building.bounds;
      return center[0]>minX&&center[0]<maxX&&center[1]>minZ&&center[1]<maxZ
        &&inside(center,building.points)&&inside(centroid(building.points),ring);
    });
    if(matching.length===0){
      const box=ringBounds(ring);
      const [x,z,x2,z2]=box;
      if(x2-x<3||z2-z<3||x2-x>90||z2-z>90||x<region[0]||z<region[1]||x2>region[2]||z2>region[3])continue;
      if(existing.some(b=>boundsOverlap(box,b,1.8))||outdoorAreas.some(b=>boundsOverlap(box,b,1))
        ||roadBounds.some(({box:roadBox,pad})=>boundsOverlap(box,roadBox,pad)))continue;
      const levels=hasFloors?floors:2;
      const tags={building:'yes','building:levels':String(levels),source:'Overture Maps'};
      if(feature.id)tags['ref:overture']=feature.id;
      const licenses=[...new Set(feature.properties?.sources?.map(s=>s.license).filter(Boolean)??[])];
      if(licenses.length)tags['source:license']=licenses.join(';');
      if(hasHeight)tags.height=String(height);
      additions.push({id:-28000000000-additions.length,points:ring,bounds:box,height:hasHeight?height:levels*3.1,levels,tags});
      existing.push(box);
      continue;
    }
    if(matching.length!==1){ambiguous++;continue;}
    const building=matching[0];
    if(building.tags.height||protectedIds.has(building.id)||(!hasHeight&&(!hasFloors||building.tags['building:levels'])))continue;
    const list=matches.get(building.id)??[];
    list.push(hasHeight?{height}:{floors});
    matches.set(building.id,list);
  }
  let applied=0;
  const buildings=map.buildings.map(building=>{
    const heights=matches.get(building.id);
    if(!heights)return building;
    if(heights.length!==1){ambiguous++;return building;}
    const update=heights[0];
    if(update.floors){
      floorsApplied++;
      return {...building,tags:{...building.tags,'building:levels':String(update.floors),'source:levels':'Overture Maps'}};
    }
    const height=Math.round(update.height*10)/10;
    applied++;
    return {...building,height,tags:{...building.tags,height:String(height),'source:height':'Overture Maps'}};
  });
  const source=applied||floorsApplied||additions.length?map.source+' · Overture Maps':map.source;
  return {map:validateMap({...map,buildings:[...buildings,...additions],source}),
    counts:{pilotBuildings:candidates.length,input:collection.features.length,usable,applied,floorsApplied,addedFootprints:additions.length,ambiguous}};
}

export async function sampleElevation(request=fetch) {
  const [west,south,east,north]=bounds;
  const cols=17, rows=24;
  const samples=Array.from({length:cols*rows},(_,i)=>[
    west+(east-west)*(i%cols)/(cols-1),
    south+(north-south)*Math.floor(i/cols)/(rows-1),
  ]);
  const metres=[];
  for(let index=0;index<samples.length;index+=80){
    const batch=samples.slice(index,index+80);
    const url=new URL('https://api.open-meteo.com/v1/elevation');
    url.searchParams.set('latitude',batch.map(([,lat])=>lat.toFixed(6)).join(','));
    url.searchParams.set('longitude',batch.map(([lon])=>lon.toFixed(6)).join(','));
    const response=await request(url,{signal:AbortSignal.timeout(12_000)});
    if(!response.ok)throw Error('Yükseklik API HTTP '+response.status);
    const {elevation}=await response.json();
    if(elevation?.length!==batch.length||!elevation.every(Number.isFinite)){
      throw Error('Yükseklik verisi eksik veya geçersiz.');
    }
    metres.push(...elevation);
  }
  return {bounds,cols,rows,metres,source:'Copernicus DEM GLO-90 via Open-Meteo'};
}

async function main(){
  const {values}=parseArgs({options:{buildings:{type:'string'},terrain:{type:'string'},elevation:{type:'boolean'},bundle:{type:'boolean'}}});
  if(!values.buildings&&!values.elevation)throw Error('En az bir girdi seç: --buildings <geojson> veya --elevation');
  if(values.bundle&&(!values.buildings||!values.terrain))throw Error('--bundle için bina ve arazi girdileri gerekli.');
  await mkdir(directory,{recursive:true});
  if(values.buildings){
    const base=validateMap(JSON.parse(await readFile(new URL('../public/eskisehir-osm.json',import.meta.url),'utf8')));
    const {map,counts}=enrichHeights(base,JSON.parse(await readFile(values.buildings,'utf8')));
    console.log(JSON.stringify(counts));
    if(!counts.applied&&!counts.floorsApplied&&!counts.addedFootprints)throw Error('Pilot haritaya güvenle eklenebilecek bina verisi bulunamadı.');
    if(values.terrain){
      const grid=JSON.parse(await readFile(values.terrain,'utf8'));
      const [x,z]=project(grid.north,grid.west);
      const [nextX,nextZ]=project(grid.north+grid.latitudeStep,grid.west+grid.longitudeStep);
      map.terrain={...grid,x,z,stepX:nextX-x,stepZ:nextZ-z,baseline:790};
      validateMap(map);
    }
    await writeFile(join(directory,'eskisehir-pilot.json'),JSON.stringify({...map,format:'eskisehir-osm-v1'}));
    if(values.bundle){
      const baseBuildings=new Map(base.buildings.map(building=>[building.id,building]));
      const buildings=map.buildings.filter(building=>building.tags.source==='Overture Maps'
        || building.tags['source:height']!==baseBuildings.get(building.id)?.tags['source:height']
        || building.tags['source:levels']!==baseBuildings.get(building.id)?.tags['source:levels']);
      await writeFile(new URL('adalar-odunpazari-detail.json',import.meta.url),JSON.stringify({
        baseDownloaded:base.downloaded,buildings,terrain:map.terrain
      }));
    }
  }
  if(values.elevation){
    const grid=await sampleElevation();
    await writeFile(join(directory,'elevation.json'),JSON.stringify(grid));
    console.log(`${grid.metres.length} DEM örneği, ${Math.min(...grid.metres)}–${Math.max(...grid.metres)} m`);
  }
}

if(import.meta.main)main().catch(error=>{
  console.error(error.message);
  if(error.cause) console.error(error.cause.message);
  process.exitCode=1;
});
