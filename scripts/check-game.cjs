const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const ts=require('typescript');
const modules={};
function load(name){
  if(modules[name])return modules[name];
  const output=modules[name]={};
  const source=fs.readFileSync(path.join(__dirname,'../src',name+'.ts'),'utf8');
  const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  new Function('exports','require',js)(output,id=>id.startsWith('.')?load(id.replace('./','')):require(id));
  return output;
}
const md=load('MapData');
const {City,missions}=load('City');
const {vehiclesOverlap,vehicleMotionBlocked}=load('Traffic');
const {addVehicleMesh}=load('VehicleMesh');
const {findStreetRoute,placeCategory}=load('Route');
const {computeShopMounts,computeStreetSigns}=load('Signage');
const {guideStops}=load('TouristGuide');
const position=(x,z)=>{const p=md.geographic(x,z);return {lat:p.lat,lon:p.lon}};
const way=(id,tags,points)=>({id,type:'way',tags,geometry:points.map(p=>position(...p))});
// Synthetic geometry tests the importer and physics. It is never used as the playable city.
const elements=[];
for(let i=0;i<10;i++){const outline=[[100+i*20,100],[112+i*20,100],[112+i*20,112],[100+i*20,112],[100+i*20,100]];elements.push(way(i+1,{building:'yes','building:levels':'4'},i%2?outline.reverse():outline));}
for(let i=0;i<6;i++)elements.push(way(100+i,{highway:i%2?'residential':'pedestrian',name:['Adalar Sokak','İsmet İnönü Caddesi','Köprübaşı Caddesi','İki Eylül Caddesi','Deneme Sokak','Deneme Yol'][i]},[[-80+i*12,-80],[-80+i*12,80]]));
elements.push(way(200,{highway:'residential',bridge:'yes',width:'8',name:'Deneme Köprü'},[[15,0],[70,0]]));
elements.push(way(201,{highway:'residential',bridge:'yes',width:'8',name:'Çapraz Köprü'},[[-55,20],[-35,40],[-35,40]]));
elements.push({id:250,type:'node',...position(106,98),tags:{shop:'cafe',name:'Test Kafe'}});
elements.push(way(260,{leisure:'park',name:'Deneme Park'},[[-10,-40],[10,-40],[10,-20],[-10,-20],[-10,-40]]));
elements.push({id:261,type:'node',...position(0,-30),tags:{natural:'tree'}});
elements.push(way(264,{natural:'tree_row'},[[-12,-42],[12,-42]]));
elements.push(way(265,{natural:'wood',name:'Kanlıkavak Korusu'},[[-18,-55],[-2,-55],[-2,-44],[-18,-44],[-18,-55]]));
elements.push(way(266,{leisure:'playground',name:'Kanlıkavak Çocuk Parkı'},[[2,-38],[9,-38],[9,-31],[2,-31],[2,-38]]));
elements.push({id:267,type:'node',...position(-4,-28),tags:{amenity:'bench'}});
elements.push({id:268,type:'node',...position(4,-28),tags:{amenity:'fountain'}});
elements.push({id:262,type:'node',...position(-20,10),tags:{railway:'tram_stop',name:'İsmet İnönü'}});
elements.push({id:263,type:'node',...position(0,0),tags:{place:'neighbourhood',name:'Hoşnudiye'}});
elements.push({id:300,type:'relation',tags:{natural:'water'},members:[{role:'outer',geometry:[[30,-30],[50,-30],[50,30],[30,30],[30,-30]].map(p=>position(...p))}]});
elements.push(way(400,{railway:'tram'},[[-20,-70],[-20,0],[-20,0]]),way(401,{railway:'tram'},[[-20,0],[-20,70]]));
const raw={elements};
const data=md.validateMap(md.parseMap(raw));
assert.equal(data.buildings.length,10);
assert.equal(data.waters.length,1);
assert.equal(data.parks.length,2);
assert.equal(data.woods.length,1,'OSM wood areas must be parsed into woods');
assert(data.trees.length>=5,'OSM tree_row polylines must expand into individual tree coordinates');
assert.equal(data.pitches.length,1,'OSM playgrounds/pitches must be extracted');
assert.equal(data.benches.length,1,'OSM park benches must be extracted');
assert.equal(data.fountains.length,1,'OSM fountains must be extracted');
assert(data.pois.some(p=>p.name==='Kanlıkavak Çocuk Parkı'),'Named OSM park playgrounds/leisure places must be extracted as POIs');
assert.equal(data.stops.length,1);
assert.equal(data.places.length,1);
const shopMounts=computeShopMounts(data);
assert(shopMounts.some(m=>m.poi.name==='Test Kafe'&&!m.freestanding),'Shop sign mount must attach to nearby building wall');
const streetSigns=computeStreetSigns(data);
assert(streetSigns.some(s=>s.name==='İsmet İnönü Caddesi'&&s.isAvenue),'Street signs must classify Turkish avenues');
// Verify expanded bbox covers Merkez, Sümer/Kanlıkavak, and Sazova Masal Şatosu.
for(const lm of md.landmarks){
  const [lx,lz]=md.project(lm.lat,lm.lon);
  assert(lx>data.bounds[0]&&lx<data.bounds[2]&&lz>data.bounds[1]&&lz<data.bounds[3],lm.name+' must lie inside expanded map bounds');
}
assert(guideStops.length>=9,'Tourist guide should include iconic Eskişehir culinary stops');
for(const gs of guideStops){
  const [gx,gz]=md.project(gs.lat,gs.lon);
  assert(gx>data.bounds[0]&&gx<data.bounds[2]&&gz>data.bounds[1]&&gz<data.bounds[3],gs.name+' must lie inside map bounds');
  assert(gs.queueCount>=4,'Popular culinary stops should have waiting crowds');
}
assert.equal(md.joinLines(data.trams.map(t=>t.points)).length,1);
assert(Math.abs(md.project(position(90,30).lat,position(90,30).lon)[0]-90)<.001);
assert(Math.abs(md.sample([[0,0],[10,0]],10.0001).yaw-Math.PI/2)<.001,'sample() must keep final segment yaw at end-of-path rounding');
assert.throws(()=>md.validateMap({...data,buildings:[{...data.buildings[0],height:NaN}]}));
assert.throws(()=>md.validateMap({...data,roads:[]}));

const city=Object.create(City.prototype);
let geometry;
Object.assign(city,{mapData:data,labels:['Test Kafe'],tramLine:[],trafficRoads:[],walkRoads:[],gl:{ARRAY_BUFFER:1,STATIC_DRAW:2,bindBuffer(){},bufferData(t,d){geometry=d}},staticBuffer:{},keys:new Set(),x:0,z:0,yaw:0,actorYaw:0,pitch:0,speed:0,driving:false,third:false,car:{x:0,z:0,yaw:0},mission:0,clock:0,jump:0,jumpV:0,paused:false,quality:1,cat:false});
city.world();
assert(geometry.every(Number.isFinite));
let glassVertices=0,signTriangles=0,diagonalRailVertices=0;
for(let i=0;i<geometry.length;i+=13){
  const x=geometry[i],y=geometry[i+1],z=geometry[i+2],tx=geometry[i+12];
  if(tx===3){const building=data.buildings.find(b=>x>=b.bounds[0]-.4&&x<=b.bounds[2]+.4&&z>=b.bounds[1]-.4&&z<=b.bounds[3]+.4);if(building){glassVertices++;assert(!md.inside([x,z],building.points),'Facade glass must be outside both clockwise and counterclockwise building walls');}}
  if(y>1.04&&y<1.16&&x>-62&&x<-28&&z>14&&z<46){diagonalRailVertices++;assert(md.segmentDistance([x,z],[-55,20],[-35,40])<4.6,'Diagonal bridge handrails must stay aligned with the bridge');}
}
for(let i=0;i<geometry.length;i+=78){
  if(geometry[i+12]!==1)continue;
  signTriangles++;
  const ax=geometry[i],ay=geometry[i+1],az=geometry[i+2],bx=geometry[i+13],bz=geometry[i+15],nx=geometry[i+3],nz=geometry[i+5];
  assert(ay>=2.5&&ay<=3.1,'Shop signs must sit below 2nd-floor window sills');
  assert(!md.inside([ax,az],data.buildings[0].points),'Shop signs must sit outside the building wall');
  // Viewer facing the sign looks along (-nx, 0, -nz), so viewerRight = (-nx,0,-nz) x (0,1,0) = (nz, 0, -nx).
  assert((bx-ax)*nz+(bz-az)*(-nx)>0,'Shop sign UVs must read left-to-right from outside');
}
assert(glassVertices>100,'Building fronts should have visible glass panels');
assert(signTriangles>=1,'Nearby shop POI should emit an outward readable sign');
assert(diagonalRailVertices>10,'Diagonal bridge should emit aligned handrails');
assert(city.third);
assert(!city.cat);
assert(!city.collides(city.x,city.z),'Human spawn must be on traversable ground');
assert(city.collides(106,106),'Building interiors must block movement');
assert(city.collides(99.8,105),'Building edges need a body radius');
assert(city.collides(40,12),'Water must block movement');
assert(!city.collides(40,0),'Mapped bridges must allow crossing');
assert(city.collides(data.bounds[0]-1,0),'Map perimeter must block movement');
assert.equal(missions.length,4);
assert.equal(city.tramLine.length,4);
assert(city.dynamic().data.every(Number.isFinite));
// Oriented static collision: car parallel to building (1.5 m sideways) fits, while head-on (2.2 m) blocks.
assert(!city.bodyStaticBlocked({x:98.5,z:106,yaw:0,width:2.55,length:5}),'Car parallel to wall with 1.5m clearance should not hit phantom side barrier');
assert(city.bodyStaticBlocked({x:97.8,z:106,yaw:Math.PI/2,width:2.55,length:5}),'Car nose facing wall within half-length must be blocked');
// Bridge elevation lifts entities onto bridges.
assert(city.groundOffset(40,0)>.15&&city.groundOffset(-80,0)===0,'Bridge deck should report elevated ground offset');

city.x=city.car.x+.5;city.z=city.car.z;city.action('e');
assert(city.driving);
assert.equal(city.x,city.car.x);
assert.equal(city.z,city.car.z);
city.keys.add('w');for(let i=0;i<30;i++)city.update(1/60);
assert(city.speed>0);
city.keys.clear();city.speed=0;city.action('e');
assert(!city.driving);
assert(city.third,'Leaving the car should keep the human avatar visible');

const collision=city.collides;
Object.assign(city,{car:{x:10,z:10,yaw:0},x:10,z:10,driving:true});
city.collides=(x,z)=>x>10;
city.leaveCar();
assert(!city.driving&&city.x<10,'Exit should choose the free side');
Object.assign(city,{x:10,z:10,driving:true});city.collides=()=>true;
city.leaveCar();assert(city.driving,'Stay in the car when every exit is blocked');
Object.assign(city,{x:9.5,z:0,driving:true,car:{x:9.5,z:0,yaw:Math.PI/2},speed:25,yaw:Math.PI/2});
city.collides=x=>x>=9.9&&x<=10.1;city.keys.add('w');city.update(.05);
assert(city.x<9.9&&city.speed===0,'Fast movement must not tunnel through a narrow obstacle');
city.keys.clear();city.collides=collision;

// Test oriented bodies and the entire sweep, rather than centers alone.
const body={x:0,z:0,yaw:0,width:2.55,length:5};
assert(vehiclesOverlap(body,{...body,z:4.9}));
assert(!vehiclesOverlap(body,{...body,x:2.9}));
assert(vehiclesOverlap(body,{...body,x:1.5,z:1.5,yaw:Math.PI/2}));
assert(vehicleMotionBlocked({...body,x:-10},{...body,x:10},p=>vehiclesOverlap(p,body)),'A fast crossing must not skip another car');
assert(vehicleMotionBlocked({...body,x:2.3,yaw:0},{...body,x:2.3,yaw:Math.PI/2},p=>vehiclesOverlap(p,body)),'Steering corners must not cut through another car');

const straight={id:900,points:[[0,-60],[0,60]],name:'Traffic test',type:'residential',width:8,bridge:false,tags:{}};
Object.assign(city,{traffic:[],tramLine:[],driving:false,x:30,z:30,car:{x:0,z:0,yaw:0},clock:0});
city.staticCollides=()=>false;
const npc={...city.trafficPose(straight,20,1),id:1,road:straight,progress:20,direction:1,speed:6,cruise:6,color:[.2,.3,.4]};
city.traffic=[npc];
for(let frame=0;frame<600;frame++){city.updateTraffic(1/60);assert(!vehiclesOverlap(npc,city.carBody()),'NPC must stop for the parked player car');}
assert(npc.progress<60&&npc.speed===0);
const second={...city.trafficPose(straight,8,1),id:2,road:straight,progress:8,direction:1,speed:6,cruise:6,color:[.4,.3,.2]};city.traffic.push(second);
for(let frame=0;frame<600;frame++){city.updateTraffic(1/60);assert(!vehiclesOverlap(npc,second),'Following cars must not overlap');}
// Close-range lookahead: pedestrian 3m ahead (< 6m) must still make NPC brake.
const closeNpc={...city.trafficPose(straight,20,1),id:4,road:straight,progress:20,direction:1,speed:6,cruise:6,color:[.2,.3,.4]};
Object.assign(city,{traffic:[closeNpc],car:{x:80,z:80,yaw:0},x:closeNpc.x,z:closeNpc.z+3.2,driving:false});
city.updateTraffic(1/60);
assert(closeNpc.speed<6,'NPC lookahead must detect obstacles closer than 6m');
// Tram reversal must keep each car index continuous rather than swapping ends across 22.4m.
Object.assign(city,{traffic:[],tramLine:[[-20,-70],[-20,70]],tramStops:[],tramDistance:140-22.4-.05,tramDirection:1,tramStopTimer:0,tramAtStop:null,onTram:false,x:80,z:80,car:{x:80,z:80,yaw:0}});
const tramBefore=city.tramBodiesAt();
city.updateTraffic(.05);
const tramAfter=city.tramBodiesAt();
assert.equal(city.tramDirection,-1,'Tram should reverse at end of track');
for(let j=0;j<5;j++)assert(Math.hypot(tramAfter[j].x-tramBefore[j].x,tramAfter[j].z-tramBefore[j].z)<.5,'Tram reversal must not swap car indices across the train');
// Boarding tram, riding through motion, requesting stop between stations, and alighting at a stop.
const tramStopA={name:'İsmet İnönü',distance:55,x:-20,z:-15};
const tramStopB={name:'Köprübaşı',distance:105,x:-20,z:35};
Object.assign(city,{traffic:[],tramLine:[[-20,-70],[-20,70]],tramStops:[tramStopA,tramStopB],tramDistance:0,tramDirection:1,tramStopTimer:0,tramAtStop:null,tramStopRequested:false,lastTramStopDist:-999,onTram:false,driving:false,x:-17,z:-58,car:{x:80,z:80,yaw:0},keys:new Set()});
city.action('e');
assert(city.onTram,'Pressing E near the tram must board the tram');
const startZ=city.z;
city.update(.5);
assert(city.z>startZ+.5,'Tram must move forward while player is riding inside it');
city.action('e');
assert(city.onTram&&city.tramStopRequested,'Pressing E between stations should request the next stop instead of jumping off mid-track');
// Advance until tram arrives at tramStopA and stops automatically.
for(let step=0;step<140&&!city.tramAtStop;step++)city.update(.1);
assert(city.tramAtStop&&city.tramAtStop.name==='İsmet İnönü','Tram must stop at mapped ESTRAM stations');
city.action('e');
assert(!city.onTram,'Pressing E at a tram stop must let the player disembark onto the platform');
assert(!city.staticCollides(city.x,city.z,.4),'Disembarking from the tram must land on clear ground');
// Wrapped driving camera yaw follow must take the shortest arc across 2*pi.
Object.assign(city,{traffic:[],tramLine:[],driving:true,car:{x:0,z:0,yaw:0},x:0,z:0,yaw:Math.PI*1.9,speed:0,keys:new Set()});
city.update(.05);
assert(city.yaw>Math.PI*1.9,'Driving camera yaw must wrap across 2*pi along the shortest arc');
Object.assign(city,{traffic:[{...body,x:0,z:-6,id:3}],driving:true,car:{x:0,z:0,yaw:0},x:0,z:0,speed:25,yaw:0,keys:new Set(['w']),wheelSpin:0});
city.updateTraffic=()=>{};
for(let i=0;i<10;i++){city.update(.05);assert(!vehiclesOverlap(city.carBody(),city.traffic[0]),'Player car must stop before another vehicle');}
assert(city.speed<1&&city.z>-.93,'The blocked car may inch forward only within the remaining clearance');

const parkedMesh={data:[]},rollingMesh={data:[]};
addVehicleMesh(parkedMesh,0,0,0,[.9,.55,.1],true,0);
addVehicleMesh(rollingMesh,0,0,0,[.9,.55,.1],true,.7);
assert(parkedMesh.data.every(Number.isFinite)&&rollingMesh.data.every(Number.isFinite));
assert.equal(parkedMesh.data.length%13,0);
let curvedNormals=0,wheelsChanged=false;
for(let i=0;i<parkedMesh.data.length;i+=13){const [x,y,z]=parkedMesh.data.slice(i,i+3);assert(Math.abs(x)<=1.28&&Math.abs(z)<=2.31&&y>=0&&y<1.9,'Car geometry must fit its collision body');if(Math.abs(parkedMesh.data[i+3])>.05&&Math.abs(parkedMesh.data[i+4])>.05)curvedNormals++;if(Math.abs(parkedMesh.data[i+1]-rollingMesh.data[i+1])>.001)wheelsChanged=true;}
assert(curvedNormals>500,'Curved panels should use smooth normals');
assert(wheelsChanged,'Wheels must rotate with travel');
const pedestrian=()=>{const actor=Object.create(City.prototype);Object.assign(actor,{keys:new Set(),x:0,z:0,yaw:0,actorYaw:0,speed:0,pitch:0,clock:0,driving:false,paused:false,third:true,jump:0,jumpV:0,car:{x:20,z:20,yaw:0}});actor.collides=()=>false;actor.updateTraffic=()=>{};return actor;};
const turnRight=pedestrian();turnRight.keys.add('d');for(let i=0;i<60;i++)turnRight.update(1/60);
assert(turnRight.yaw>1.8&&turnRight.actorYaw===turnRight.yaw,'D must rotate the camera heading and the woman together');
assert(Math.abs(turnRight.x)<.001&&Math.abs(turnRight.z)<.001,'Turning alone must not strafe');
const walkRight=pedestrian();walkRight.keys=new Set(['w','d']);for(let i=0;i<60;i++)walkRight.update(1/60);
assert(walkRight.x>1&&walkRight.z< -1&&walkRight.yaw>1.8,'W+D must walk along a right-hand curve');
const turnLeft=pedestrian();turnLeft.third=false;turnLeft.keys.add('a');for(let i=0;i<60;i++)turnLeft.update(1/60);
assert(turnLeft.yaw< -1.8&&turnLeft.actorYaw===turnLeft.yaw,'Turning must also work in first-person mode');
const turnArrows=pedestrian();turnArrows.keys.add('arrowright');for(let i=0;i<60;i++)turnArrows.update(1/60);
assert(Math.abs(turnArrows.yaw-turnRight.yaw)<.001,'Arrow keys and D should turn at the same rate');
const womanStanding={data:[]},womanWalking={data:[]},womanJumping={data:[]};
city.woman(womanStanding,0,0,0,0);city.woman(womanWalking,0,0,.3,Math.PI/2);city.woman(womanJumping,0,0,0,0,.5);
assert(womanStanding.data.length>1000&&womanStanding.data.every(Number.isFinite)&&womanWalking.data.every(Number.isFinite));
assert.equal(womanStanding.data.length,womanWalking.data.length);
assert(womanStanding.data.some((v,i)=>Math.abs(v-womanWalking.data[i])>.01),'Woman mesh should turn and animate with movement');
for(let i=1;i<womanStanding.data.length;i+=13)assert(Math.abs(womanJumping.data[i]-womanStanding.data[i]-.5)<.0001,'Jump must lift the entire avatar');
const road=(id,points,tags={})=>({id,points,name:'Deneme Sokak '+id,type:'residential',width:7,bridge:false,tags});
const network={...data,roads:[road(1001,[[0,0],[100,0]]),road(1002,[[100,0],[100,100]])]};
const streetRoute=findStreetRoute(network,[10,0],[100,90]);
assert(streetRoute&&streetRoute.meters===180,'Routes must follow the connected corner, not a straight diagonal');
assert(streetRoute.points.every((p,i)=>i===0||Math.abs(p[0]-streetRoute.points[i-1][0])<.001||Math.abs(p[1]-streetRoute.points[i-1][1])<.001));
const shortRoute=findStreetRoute(network,[10,2],[40,5]);
assert(shortRoute&&shortRoute.meters===30&&Math.abs(shortRoute.access[0]-40)<.001,'Stops must snap to the road segment, not a distant road endpoint');
const oneWay={...data,roads:[road(1003,[[0,0],[100,0]],{oneway:'yes'})]};
assert.equal(findStreetRoute(oneWay,[80,0],[20,0],true),null,'Driving must obey one-way streets');
assert.equal(findStreetRoute(oneWay,[20,0],[80,0],true).meters,60);
assert.equal(findStreetRoute(oneWay,[80,0],[20,0],false).meters,60,'Walking may use the other direction');
const junction={...data,roads:[road(1004,[[0,0],[100,0]],{oneway:'yes'}),road(1005,[[0,0],[0,100]])]};
assert.equal(findStreetRoute(junction,[0,0],[0,80],true).meters,80,'Starting at a junction must permit another outgoing street');
const pedestrianNetwork={...data,roads:[road(1006,[[0,0],[100,0]]),{...road(1007,[[100,0],[100,100]]),type:'footway'}]};
assert.equal(findStreetRoute(pedestrianNetwork,[10,0],[100,90],false).access[1],90);
assert.equal(findStreetRoute(pedestrianNetwork,[10,0],[100,90],true).access[1],0,'Cars must target the reachable street, not drive along a footpath');
const disconnected={...data,roads:[road(1008,[[0,0],[100,0]]),road(1009,[[200,0],[200,100]])]};
assert.equal(findStreetRoute(disconnected,[10,0],[200,90]),null,'Disconnected streets must not get a fabricated route');
assert.equal(placeCategory('cafe'),'Yeme içme');assert.equal(placeCategory('museum'),'Kültür');
const destination={id:808,x:100,z:90,name:'Deneme kafe',type:'cafe',tags:{opening_hours:'Mo-Fr 09:00-18:00'}};
const explorer=Object.create(City.prototype);Object.assign(explorer,{mapData:{...network,pois:[destination]},x:10,z:0,driving:false,speed:0,clock:0,discovered:new Set(),car:{x:500,z:500,yaw:0},mission:0});
assert(explorer.setDestination(destination));assert.equal(explorer.destination.meters,180);
assert.equal(explorer.explorationState().target.name,destination.name);
explorer.visitDestination();assert.equal(explorer.discovered.size,0,'A far-away shop must not count as visited');
Object.assign(explorer,{x:100,z:90});explorer.visitDestination();assert.equal(explorer.discovered.size,1);assert.equal(explorer.destination,null);assert(explorer.message.includes('+100'));
explorer.setDestination(destination);explorer.visitDestination();assert.equal(explorer.discovered.size,1);assert(!explorer.message.includes('+100'),'Revisiting the same place must not award duplicate points');
explorer.setDestination(destination);explorer.cancelDestination();assert.equal(explorer.destination,null);
let inspected;global.document={pointerLockElement:null};explorer.onExplore=id=>inspected=id;explorer.action('e');assert.equal(inspected,808,'E near a shop must open its real place record');
for(const file of ['App.tsx','City.ts','Guide.tsx','TouristGuide.ts']){
  const source=fs.readFileSync(path.join(__dirname,'../src',file),'utf8');
  assert(source.includes('Eskişehir'),file+' must retain Turkish UTF-8 text');
  assert(!/Eski\?ehir|Ba\?lang|s\?n\?r/.test(source),'Broken Turkish text found');
}

async function testLoading(){
  global.document={baseURI:'https://game.example/'};
  global.indexedDB={open(){const request={};setTimeout(()=>request.onerror?.(),0);return request;}};
  const originalFetch=global.fetch,originalWarn=console.warn;
  try{
    const requests=[];console.warn=()=>{};
    global.fetch=async url=>{requests.push(String(url));if(requests.length===1)return new Response('',{status:404});if(requests.length===2)return new Response('<html>Server error</html>');return new Response(JSON.stringify(raw),{headers:{'content-type':'application/json'}});};
    const loaded=await md.loadMap(()=>{},new AbortController().signal);
    assert.equal(loaded.buildings.length,10);
    assert.equal(requests.length,3,'A bad source must fall back to the other independent source');
    assert(!requests.some(url=>url.includes('kumi.systems')),'Do not retry a duplicate service alias');
    requests.length=0;
    global.fetch=async url=>{requests.push(String(url));return new Response(JSON.stringify({format:'eskisehir-osm-v1',...data}),{headers:{'content-type':'application/json'}});};
    await md.loadMap(()=>{},new AbortController().signal);
    assert.equal(requests.length,1,'Bundled maps must work without contacting Overpass');
    const aborted=new AbortController();aborted.abort();
    global.fetch=async()=>{throw new DOMException('Aborted','AbortError')};
    await assert.rejects(md.loadMap(()=>{},aborted.signal),{name:'AbortError'});
  }finally{global.fetch=originalFetch;console.warn=originalWarn;}
}
testLoading().then(()=>console.log('PASS: geometry, vehicle collisions, female avatar and steering, facade orientation, street routes and one-way rules, place interaction and discovery, loading fallback, UTF-8 and cancellation. Live city download is not part of these tests.')).catch(error=>{console.error(error);process.exitCode=1;});
