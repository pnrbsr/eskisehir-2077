const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),ts=require('typescript'),THREE=require('three');
const modules={};function load(name){name=name.replace(/\.ts$/,"");if(modules[name])return modules[name];const out=modules[name]={},source=fs.readFileSync(path.join(__dirname,'../src',name+'.ts'),'utf8'),js=ts.transpileModule(source.replaceAll('import.meta.env','({})'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;new Function('exports','require',js)(out,id=>id.startsWith('.')?load(id.slice(2)):id.startsWith('3d-tiles-renderer')?new Proxy({},{get:()=>class{}}):require(id));return out;}
const {WorldSpatial}=load('Spatial'),md=load('MapData'),{chunkGeometry,splitInstances,collectStaticCells,updateCellVisibility}=load('RenderChunks'),{createSprint,RaceSession,formatTime}=load('Activities');
const {addResidentialWall,residentialStyle}=load('ResidentialFacade');
const data=JSON.parse(fs.readFileSync(path.join(__dirname,'../public/eskisehir-osm.json'),'utf8'));
const buildAt=performance.now(),spatial=new WorldSpatial(data),indexBuildMs=performance.now()-buildAt;
const probes=Array.from({length:600},(_,i)=>{const road=data.roads[i*17%data.roads.length],p=md.sample(road.points,md.length(road.points)*.43);return [p.x,p.z];});
function blocked(buildings,x,z){for(const b of buildings){if(x<b.bounds[0]-.4||x>b.bounds[2]+.4||z<b.bounds[1]-.4||z>b.bounds[3]+.4)continue;if(md.inside([x,z],b.points)||md.nearPath([x,z],b.points)<.4)return true;}return false;}
let at=performance.now();const expected=probes.map(([x,z])=>blocked(data.buildings,x,z)),fullScanMs=performance.now()-at;
let candidates=0;at=performance.now();probes.forEach(([x,z],i)=>{const local=spatial.buildings.query(x,z,.4);candidates+=local.length;assert.equal(blocked(local,x,z),expected[i],'Spatial filtering changed collision behavior');});const indexedScanMs=performance.now()-at,averageCandidates=candidates/probes.length;
assert(averageCandidates<data.buildings.length*.1,'Local queries must avoid city-wide scans');

const tramLine=md.joinLines(data.trams.map(tram=>tram.points))[0];
const tramPath=md.measurePath(tramLine);
assert.equal(tramPath.length,md.length(tramLine));
assert.equal(md.measurePath(tramLine),tramPath,'A fixed tram line should be measured once');
for(const points of [tramLine,[],[[0,0],[2,0],[2,0],[2,3],[2,3]]]){
  const path=md.measurePath(points);
  for(const distance of [-1,0,2,2.5,path.length,path.length+.01]){
    assert.deepEqual(path.sample(distance),md.sample(points,distance));
  }
}
for(const radius of [-1.5,0,.4,1.275]){
  for(const [x,z] of probes){
    const expected=spatial.roads.query(x,z,Math.max(0,radius)).some(({a,b,road})=>
      road.bridge&&md.segmentDistance([x,z],a,b)<road.width/2-radius*.3);
    assert.equal(spatial.bridgeAt(x,z,radius),expected,'Bridge-only lookup must preserve collision and deck height');
  }
}
const tramDistances=Array.from({length:4000},(_,i)=>i*19.371%tramPath.length);
function timeTram(sample){
  let checksum=0;
  const start=performance.now();
  for(const distance of tramDistances)checksum+=sample(distance).x;
  return {ms:Number((performance.now()-start).toFixed(2)),checksum};
}
const linearTram=timeTram(distance=>md.sample(tramLine,distance));
const indexedTram=timeTram(tramPath.sample);
assert.equal(indexedTram.checksum,linearTram.checksum);
console.log('PASS: tram path and bridge equivalence',JSON.stringify({
  samples:tramDistances.length,tramVertices:tramLine.length,linearMs:linearTram.ms,indexedMs:indexedTram.ms,
}));

const positions=[],normals=[],uvs=[];for(let i=0;i<4000;i++){const x=i%100*22,z=Math.floor(i/100)*22;positions.push(x,0,z,x+4,0,z,x,0,z+4);normals.push(0,1,0,0,1,0,0,1,0);uvs.push(0,0,1,0,0,1);}
const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));const chunks=chunkGeometry(geometry);assert(chunks.length>10);assert.equal(chunks.reduce((n,g)=>n+g.getAttribute('position').count,0),positions.length/3,'Chunking must preserve triangles');
const scene=new THREE.Scene(),material=new THREE.MeshBasicMaterial();for(const g of chunks)scene.add(new THREE.Mesh(g,material));const cells=collectStaticCells(scene,new THREE.Group());updateCellVisibility(cells,20,20,210);const visible=cells.filter(c=>c.object.visible).length;assert(visible>0&&visible<chunks.length/3,'Distant geometry should be hidden');
const cityScene=new THREE.Scene();
for(const cell of cells){cityScene.add(cell.object);cell.visible=undefined;}
updateCellVisibility(cells,20,20,210,cityScene);
assert.equal(cityScene.children.length,visible,'Only nearby cells should remain in the render tree');
const distant=cells.find(cell=>cell.object.parent===null);
updateCellVisibility(cells,distant.minX,distant.minZ,210,cityScene);
assert.equal(distant.object.parent,cityScene,'A detached block must return when approaching it');
const instScene=new THREE.Scene(),inst=new THREE.InstancedMesh(new THREE.BoxGeometry(),material,200),matrix=new THREE.Matrix4();inst.position.x=50;for(let i=0;i<200;i++)inst.setMatrixAt(i,matrix.makeTranslation(i*25,0,0));instScene.add(inst);splitInstances(instScene);assert(instScene.children.length>1);assert.equal(instScene.children.reduce((n,c)=>n+c.count,0),200);assert(instScene.children.every(c=>c.matrix.elements[12]===50),'Instance chunking must retain the object transform');

const facadeQuads=[];
addResidentialWall({quad(...vertices){facadeQuads.push(vertices.slice(0,4));}},[0,0],[12,0],6.2,0,[1,1,1],'house',true);
assert(facadeQuads.length<=16,'Window frames and trim must stay inside the facade texture budget');
const front=facadeQuads.filter(quad=>quad.every(p=>p[2]===quad[0][2]));
for(let i=0;i<front.length;i++)for(let j=0;j<i;j++){
  const a=front[i],b=front[j];
  if(a[0][2]!==b[0][2])continue;
  const overlap=axis=>Math.min(Math.max(...a.map(p=>p[axis])),Math.max(...b.map(p=>p[axis])))
    -Math.max(Math.min(...a.map(p=>p[axis])),Math.min(...b.map(p=>p[axis])));
  assert(overlap(0)<=1e-6||overlap(1)<=1e-6,'Facade faces on the same plane must not overlap');
}
for(const id of ['merkez','gar','espark','sumer','78-sumer','kanlikavak']){
  const lm=md.landmarks.find(l=>l.id===id);
  assert.equal(residentialStyle(...md.project(lm.lat,lm.lon),'house',6.2,90,13),'house',id+' needs detailed facades');
}
assert.equal(residentialStyle(...md.project(39.760401,30.473336),'house',6.2,90,13),undefined,'Detail coverage must stay bounded');
console.log('PASS: central and Sümer facade coverage, '+facadeQuads.length+' non-overlapping facade quads');

const store=new Map();global.localStorage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)};
const track={id:'test-track',name:'Test sprint',finish:'Test finish',points:[[0,0],[80,0],[160,0],[240,0]],checkpoints:[[80,0],[160,0],[240,0]],meters:240};
const driver={x:0,z:0,speed:20,driving:true},race=new RaceSession(track,[0,0]);for(let i=0;i<60;i++)race.update(.05,driver);assert.equal(race.state.phase,'running');assert.equal(race.state.elapsed,0);
for(let x=1;x<=240;x++)race.update(.05,{...driver,x});assert.equal(race.state.phase,'finished');assert.equal(race.state.checkpoint,3);assert(race.state.newBest);assert(Math.abs(race.state.elapsed-12)<.001);assert.equal(formatTime(59.999),'01:00.00');assert.equal(formatTime(48.98),'00:48.98');
const penalty=new RaceSession({...track,id:'penalty'},[0,0]);penalty.update(3,driver);penalty.collision(10);penalty.collision(10);assert.equal(penalty.state.penalty,2,'A sustained contact must not add a penalty every frame');assert.equal(penalty.state.damage,20);penalty.update(.9,driver);penalty.collision(50);assert.equal(penalty.state.phase,'failed');
const warp=new RaceSession({...track,id:'warp'},[0,0]);warp.update(3,driver);warp.update(.05,{...driver,x:100});assert.equal(warp.state.phase,'failed');assert.equal(warp.state.best,null,'Teleporting must never create a record');
const reverse=new RaceSession({...track,id:'reverse'},[90,0]);reverse.update(3,{...driver,x:90});for(let x=89;x>=79;x--)reverse.update(.05,{...driver,x});assert.equal(reverse.state.checkpoint,0,'Driving backwards through a checkpoint must not count');
const sprintAt=performance.now(),realSprint=createSprint(data,[0,0],false),planningMs=performance.now()-sprintAt;assert(realSprint.meters>=220&&realSprint.checkpoints.length>=4);assert(realSprint.points.every(p=>p.every(Number.isFinite)));
console.log(JSON.stringify({checks:'spatial collision equivalence, chunk visibility, instance transforms, race countdown/finish/penalties/anti-teleport/direction: PASS',buildings:data.buildings.length,averageNearbyBuildings:Number(averageCandidates.toFixed(1)),fullScanMs:Number(fullScanMs.toFixed(1)),indexedScanMs:Number(indexedScanMs.toFixed(1)),indexBuildMs:Number(indexBuildMs.toFixed(1)),geometryChunks:chunks.length,nearbyChunks:visible,realRaceMeters:realSprint.meters,planningMs:Number(planningMs.toFixed(1))},null,2));

const {City}=load('City');
const caller=Object.assign(Object.create(City.prototype),{mapData:data,clock:0,walkRoads:[],traffic:[],tramLine:[],x:0,z:0,yaw:0,car:{x:300,z:0,yaw:0},keys:new Set()});
caller.action('v');
assert(caller.calledHere(),'No pickup near downtown');
assert(!caller.playerBodyBlocked(caller.carBody()));
const parked=caller.car;
caller.traffic=[caller.carBody()];
caller.action('v');
assert(!caller.driving,'Occupied pickup must prevent entry');
caller.action('v');
assert.notEqual(caller.car,parked);
assert(!caller.playerBodyBlocked(caller.carBody()));
caller.action('v');
assert(caller.driving&&caller.x===caller.car.x&&caller.z===caller.car.z);
console.log('PASS: downtown pickup, blocked arrival, alternate parking and entry');
const {tramShelters,crossingStripes}=load('StreetDetails');
const shelters=tramShelters(data);
const marked=data.roads.filter(r=>crossingStripes(r,spatial).length);
console.log('Street coverage',shelters.length,new Set(shelters.map(s=>s.name)).size,marked.length);
assert(shelters.length>40);
for(const s of shelters){
  assert(data.trams.every(t=>md.nearPath([s.x,s.z],t.points)>=2.6));
  assert(!spatial.blockedBuilding(s.x,s.z,1));
}
assert(marked.length>2&&marked.every(r=>r.tags.crossing!=='unmarked'));
const {FrameBudget,pixelRatio}=load('FrameBudget');
const budget=new FrameBudget();
let now=0;
for(let i=0;i<180;i++)budget.update(now+=40,true);
assert.equal(budget.scale,.6);
for(let i=0;i<1000;i++)budget.update(now+=16,true);
assert.equal(budget.scale,1);
assert.equal(pixelRatio(390,844,3,true,1,budget.scale),1.25);
assert(pixelRatio(3840,2160,2,false,2,1)**2*3840*2160<=3800001);
const {tramWires}=load('TramWires');
const beams=tramWires(data,()=>0);
assert(beams.length>data.trams.length);
const posts=beams.filter(m=>m.elements[5]>6);
assert(posts.length>10);
for(const m of posts){
  const x=m.elements[12],z=m.elements[14];
  assert(!spatial.nearRail(x,z,2)&&!spatial.blockedBuilding(x,z,.55)&&!spatial.inWater(x,z,.35));
}
const {FrontageDetails}=load('FrontageDetails');
const testScene=new THREE.Scene();
const fixtures=new FrontageDetails(testScene,[{a:[-10,0],b:[10,0],id:1,shop:true,height:12,base:0,house:false}],15);
fixtures.update(0,0,60);
assert.equal(testScene.children[0].count,15);
fixtures.update(150,0,60);
assert.equal(testScene.children[0].count,0);
fixtures.dispose();
assert.equal(testScene.children.length,0);
const {carDirection}=load('Route');
for(const [tags,dir] of [[{oneway:'-1'},-1],[{oneway:'yes'},1],[{junction:'roundabout'},1],[{oneway:'yes','oneway:motorcar':'no'},0]]){
  assert.equal(carDirection({tags}),dir);
}
console.log('PASS: rail clearance, local facade budget, one-way direction',posts.length,'tram supports');
