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
    for(const [i,feature] of items)map[layer][i]=feature;}}
const {fishSpots}=load('PorsukFish'),spots=fishSpots(map);
const spatial=load('Spatial').sharedSpatial(map);
const {City}=load('City'),{FishingRig}=load('Fishing'),T=require('three');
const city=Object.assign(Object.create(City.prototype),{
  mapData:map,keys:new Set(),clock:0,x:0,z:0,yaw:0,actorYaw:0,speed:0,jump:0,car:{x:0,z:0,yaw:0},
  tramLine:[],traffic:[],walkRoads:[],trafficRoads:[],mission:0,third:true,quality:1,paused:false,
  fishingOffer:0,discovered:new Set(),visitedGuides:new Set()
});
city.initSimulation();
city.x=500;city.z=500;
city.action('f');assert.equal(city.fishingPhase(),'travel');
city.action('f');assert.equal(city.fishingPhase(),'wait',city.message);
assert(spatial.inWater(city.cast.x,city.cast.z,0));
assert(!spatial.inWater(city.x,city.z,0));
const scene=new T.Scene(),rig=new FishingRig(scene);
const step=dt=>{city.update(dt);rig.update(city.cast,city.clock,0)};
city.action('f');assert.equal(city.fishingPhase(),'wait');
for(let i=0;i<100&&city.fishingPhase()==='wait';i++)step(.05);
assert.equal(city.fishingPhase(),'bite');assert(rig.fish.visible);
city.action('f');for(let i=0;i<20;i++)step(.05);
assert.equal(city.fishingPhase(),'caught');assert(rig.fish.visible);
assert(rig.line.geometry.getAttribute('position').array.every(Number.isFinite));
city.action('f');assert.equal(city.fishingPhase(),'release');
for(let i=0;i<16;i++)step(.05);
assert(!city.cast);assert(!rig.root.visible);
city.action('f');assert(city.cast);
city.clock=city.cast.bite+4.1;step(.05);assert(!city.cast);
rig.dispose();
console.log('PASS: F travel, cast, bite, catch, release and timeout');
let displaced=0,kept=0,skipped=0;
for(const r of map.rivers.filter(r=>r.name==='Porsuk Çayı')){
  const path=md.measurePath(r.points);
  for(let d=6;d<path.length-6;d+=14){
    const p=path.sample(d);
    for(const side of [-1,1]){
      const offset=r.width/2+.42;
      const bank=spatial.dryBank(p.x,p.z,p.yaw,side,offset,.32,.32);
      if(!bank){skipped++;continue;}
      if(Math.hypot(bank.x-p.x,bank.z-p.z)>offset+.1)displaced++;
      assert(!spatial.inWater(bank.x,bank.z,.3));kept++;
    }
  }
}
assert(kept>0&&displaced>0);
for(const p of spots)assert(!spatial.dryFootprint(p.x,p.z,1.75,.62));
console.log('PASS: water exclusion', {kept,displaced,skipped});
