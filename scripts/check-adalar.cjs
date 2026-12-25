const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const ts=require('typescript');
const modules={};
function load(name){name=name.replace(/\.ts$/,"");
  if(modules[name])return modules[name];
  const output=modules[name]={};
  const source=fs.readFileSync(path.join(__dirname,'../src',name+'.ts'),'utf8');
  const js=ts.transpileModule(source.replaceAll('import.meta.env','({})'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  new Function('exports','require',js)(output,id=>id.startsWith('.')?load(id.replace('./','')):id.startsWith('3d-tiles-renderer')?new Proxy({},{get:()=>class{}}):require(id));
  return output;
}
const md=load('MapData');
const {inAdalarPilot,addressRecords}=load('AdalarPilot');
const {placeBuilding,computeShopMounts}=load('Signage');
const read=file=>JSON.parse(fs.readFileSync(path.join(__dirname,'../public/map-pack',file),'utf8'));
const manifest=read('manifest.json');
const map={...manifest.metadata};
for(const layer of Object.keys(manifest.layers))map[layer]=[];
for(const tile of manifest.tiles){
  for(const [layer,items] of Object.entries(read('tiles/'+tile.file).layers)){
    for(const [i,feature] of items)map[layer][i]=feature;
  }
}
const local=map.pois.filter(p=>inAdalarPilot(p.x,p.z));
const buildings=map.buildings.filter(b=>b.points.some(p=>inAdalarPilot(...p)));
assert(buildings.length>1000&&local.length>100);
assert(!buildings.some(b=>b.tags.source==='eskisehir-infill'));
for(const [id,record] of addressRecords){
  const poi=map.pois.find(p=>p.id===id);
  assert.equal(poi.tags['addr:housenumber'],record.number);
  assert.equal(poi.tags['source:addr'],record.url);
}
const mounts=computeShopMounts(map).filter(m=>inAdalarPilot(m.poi.x,m.poi.z)&&!m.freestanding);
let attached=0;
const rows=local.map(p=>{
  const b=placeBuilding(map,p);
  if(b){
    const address=p.tags?.['addr:housenumber'];
    assert((p.osm?.type==='way'&&p.osm.id===b.id)||md.inside([p.x,p.z],md.buildingOutline(b.points))||
      (address&&address===b.tags['addr:housenumber']&&p.tags['addr:street']===b.tags['addr:street']));
    attached++;
  }
  return [p.id,p.name,p.tags?.['addr:street'],p.tags?.['addr:housenumber'],p.tags?.['source:addr'],b?.id,
    p.osm?'https://www.openstreetmap.org/'+p.osm.type+'/'+p.osm.id:''];
});
for(const m of mounts){
  const b=placeBuilding(map,m.poi);
  assert(b&& !md.inside([m.x,m.z],b.points),m.poi.name+' sign inside building');
}
if(process.argv.includes('--report')){
  rows.unshift(['ID','Mekân','Sokak','No','Adres kaynağı','Otomatik bina eşleşmesi','OSM kaydı']);
  const csv=rows.map(row=>row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(';')).join('\r\n');
  fs.writeFileSync(path.join(__dirname,'../map-data/adalar-kontrol.csv'),'\ufeff'+csv);
}
console.log({places:local.length,buildings:buildings.length,attached,addresses:addressRecords.size,facades:mounts.length});
const {boulevardWalls}=load('PorsukFronts');
const {PorsukFish,fishSpots}=load('PorsukFish');
const THREE=require('three');
const walls= boulevardWalls(map),spots=fishSpots(map);
const sides=Array.from(walls.values()).flatMap(m=>[...m.values()]);
const affected=map.buildings.filter(b=>walls.has(b.id));
console.log({fronts:walls.size,sides:sides.length,byRoad:map.roads.filter(r=>r.name==='Porsuk Bulvarı').map(r=>[r.id,sides.filter(w=>w.roadId===r.id).length]),metres:Math.round(sides.reduce((a,b)=>a+b.length,0)),spots:spots.length,levels:affected.filter(b=>b.tags.height||b.tags['building:levels']||b.tags['building:height']).length});
assert(spots.length>0&&walls.size>0);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(65,16/9,.1,200);
const fish=new PorsukFish(scene,map);
const target=spots.reduce((a,b)=>Math.hypot(a.x+160,a.z+80)<Math.hypot(b.x+160,b.z+80)?a:b);
console.log('near gondola',target);
camera.position.set(target.x,2,target.z+11);camera.lookAt(target.x,0,target.z);
for(let i=0;i<180;i++)fish.update(i/60,camera,3,false);
assert(!fish.active);
let apex=0,jumps=0,wasVisible=false,ring=false;
for(let i=180;i<840;i++){
  fish.update(i/60,camera,0,false);
  if(fish.fish.visible){
    if(!wasVisible)jumps++;
    apex=Math.max(apex,fish.fish.position.y);
  }
  wasVisible=fish.fish.visible;
  ring||=fish.ripple.visible;
}
assert.equal(jumps,1);
assert(apex>.18&&apex<.32&&ring&&!fish.ripple.visible);
fish.dispose();assert.equal(scene.children.length,0);
console.log('PASS: one subtle jump, splash and cooldown, apex',apex);
const {FrontageDetails}=load('FrontageDetails');
const fronts=[];
for(const building of affected){
  const outline=md.buildingOutline(building.points);
  for(const [i,wall] of walls.get(building.id)){
    assert(wall.length>=2.7&&wall.gap>0);
    fronts.push({id:building.id,a:outline[i-1],b:outline[i],height:building.height,base:0,
      shop:wall.walkway,house:false,boulevard:true});
  }
}
for(const limit of [950,2400]){
  const details=new FrontageDetails(scene,fronts,limit);
  for(const f of fronts){
    details.update(...f.a,limit===950?58:85);
    assert(details.mesh.count>0&&details.mesh.count<=limit);
    assert(details.mesh.instanceMatrix.array.every(Number.isFinite));
  }
  details.dispose();
}
assert(spots.some(p=>Math.hypot(p.x+73,p.z+21)<65));
const boatFish=new PorsukFish(scene,map);
for(let i=0;i<=60;i++)boatFish.update(i/60,camera,4.6,true);
assert(boatFish.active);
boatFish.dispose();
console.log('PASS: gondola, bridge fish and both facade budgets');
const stretches=map.roads.filter(r=>r.name==='Porsuk Bulvarı');
assert.equal(stretches.length,4);
for(const b of map.buildings){
  if(b.tags.source!=='eskisehir-infill'||b.bounds[2]<-1450||b.bounds[0]>-40||Math.abs(b.bounds[1])>500)continue;
  assert(!b.points.some(p=>stretches.some(r=>md.nearPath(p,r.points)<r.width/2+22)),'Generated building in corridor');
}
if(process.argv.includes('--report')){
  const report=['Bina ID;Yol ID;Duvar;Cephe uzunluğu (m);Yola mesafe (m);Yükseklik bilgisi;Başlangıç enlem;Başlangıç boylam'];
  for(const b of affected){
    const outline=md.buildingOutline(b.points);
    for(const [i,w] of walls.get(b.id)){
      const {lat,lon}=md.geographic(...outline[i-1]);
      report.push([b.id,w.roadId,i,w.length.toFixed(2),w.gap.toFixed(2),b.tags.height||b.tags['building:height']||b.tags['building:levels']?'Harita kaydı':'Tahmini',lat.toFixed(6),lon.toFixed(6)].join(';'));
    }
  }
  fs.writeFileSync(path.join(__dirname,'../map-data/porsuk-cepheleri.csv'),'\ufeff'+report.join('\r\n'));
}
