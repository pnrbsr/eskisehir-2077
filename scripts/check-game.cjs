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
const {City,missions}=load('City');
const {vehiclesOverlap,vehicleMotionBlocked}=load('Traffic');
const {addVehicleMesh}=load('VehicleMesh');
const {findStreetRoute,placeCategory}=load('Route');
const {computeShopMounts,computeStreetSigns}=load('Signage');
const {guideStops}=load('TouristGuide');
const {gondolaDock,gondolaPose,gondolaDuration,gondolaStations,gondolaTripDuration}=load('Gondola');
const position=(x,z)=>{const p=md.geographic(x,z);return {lat:p.lat,lon:p.lon}};
const way=(id,tags,points)=>({id,type:'way',tags,geometry:points.map(p=>position(...p))});
// Synthetic geometry tests the importer and physics. It is never used as the playable city.
const elements=[];
for(let i=0;i<10;i++){const outline=[[100+i*20,100],[112+i*20,100],[112+i*20,112],[100+i*20,112],[100+i*20,100]];elements.push(way(i+1,{building:'yes','building:levels':'4'},i%2?outline.reverse():outline));}
for(let i=0;i<6;i++)elements.push(way(100+i,{highway:i%2?'residential':'pedestrian',name:['Adalar Sokak','İsmet İnönü Caddesi','Köprübaşı Caddesi','İki Eylül Caddesi','Deneme Sokak','Deneme Yol'][i]},[[-80+i*12,-80],[-80+i*12,80]]));
elements.push(way(200,{highway:'residential',bridge:'yes',width:'8',name:'Deneme Köprü'},[[15,0],[70,0]]));
elements.push(way(201,{highway:'residential',bridge:'yes',width:'8',name:'Çapraz Köprü'},[[-55,20],[-35,40],[-35,40]]));
elements.push({id:250,type:'node',...position(106,98),tags:{shop:'cafe',name:'Test Kafe'}});
elements.push(way(250,{shop:'books',name:'Test Kitapçı'},[[123,103],[129,103],[129,109],[123,109],[123,103]]));
elements.push(way(250,{shop:'books',name:'Tekrarlanan Test Kitapçı'},[[123,103],[129,103],[129,109],[123,109],[123,103]]));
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
const sameOsmNumber=data.pois.filter(p=>p.osm?.id===250);
assert.deepEqual(sameOsmNumber.map(p=>p.osm.type),['node','way'],'Only repeated OSM elements should be dropped');
assert.equal(new Set(sameOsmNumber.map(p=>p.id)).size,2,'Separate source objects need separate game IDs');
assert.equal(sameOsmNumber[0].id,250,'An existing shop must retain its discovery ID');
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
  if(gs.category!=='Gezi')assert(gs.queueCount>=4,'Popular culinary stops should have waiting crowds');
  if(gs.sight)assert(Number.isFinite(gs.sight.frontX)&&Number.isFinite(gs.sight.frontZ));
}
assert.equal(md.joinLines(data.trams.map(t=>t.points)).length,1);
assert(Math.abs(md.project(position(90,30).lat,position(90,30).lon)[0]-90)<.001);
assert(Math.abs(md.sample([[0,0],[10,0]],10.0001).yaw-Math.PI/2)<.001,'sample() must keep final segment yaw at end-of-path rounding');
assert.throws(()=>md.validateMap({...data,buildings:[{...data.buildings[0],height:NaN}]}));
assert.throws(()=>md.validateMap({...data,roads:[]}));

const city=Object.create(City.prototype);
if(process.argv.includes('--pilot')){
  const source=path.join(__dirname,'../map-data/adalar-odunpazari/eskisehir-pilot.json');
  const pilot=md.validateMap(JSON.parse(fs.readFileSync(source,'utf8')));
  const {terrainSampler,terrainViewpoints}=load('Terrain');
  assert(pilot.terrain,'Pilot needs the real elevation grid');
  const ground=terrainSampler(pilot);
  const game=Object.assign(Object.create(City.prototype),{mapData:pilot});
  const rises=terrainViewpoints.map(({point})=>{
    assert(!game.staticCollides(...point,.4),'Comparison viewpoint must be walkable');
    assert.equal(game.groundOffset(...point),ground(...point));
    return ground(...point);
  });
  assert(rises[2]-rises[0]>25,'Pilot preserves the rise from Atatürk Bulvarı to Kurşunlu');
  for(const drive of [false,true]){
    let start=terrainViewpoints[0].point;
    let meters=0,grade=0;
    for(const view of terrainViewpoints.slice(1)){
      const route=findStreetRoute(pilot,start,view.point,drive);
      assert(route,'Pilot route missing at '+view.name);
      meters+=route.meters;
      start=route.access;
      for(let i=1;i<route.points.length;i++){
        const a=route.points[i-1],b=route.points[i],length=md.distance(a,b);
        const steps=Math.ceil(length*4),yaw=Math.atan2(b[0]-a[0],a[1]-b[1]);
        let previous;
        for(let j=0;steps&&j<=steps;j++){
          const x=a[0]+(b[0]-a[0])*j/steps,z=a[1]+(b[1]-a[1])*j/steps;
          const y=ground(x,z);
          if(previous!==undefined)grade=Math.max(grade,Math.abs(y-previous)/(length/steps));
          previous=y;
          assert(!(drive?game.bodyStaticBlocked(game.carBody(x,z,yaw)):game.staticCollides(x,z,.4)),
            view.name+' route is blocked');
        }
      }
    }
    assert(grade<.18,'Pilot route contains an artificial terrain step');
    console.log('PASS: terrain',drive?'driving':'walking',meters+' m',Math.round(grade*100)+'% peak grade');
  }
}
{
  const sled=Object.assign(Object.create(City.prototype),{
    x:0,z:0,yaw:0,actorYaw:0,clock:0,speed:0,keys:new Set(),car:{yaw:0},
    jump:0,jumpV:0,driving:false,onTram:false,sledding:false,
    restreamActors(){},updateTraffic(){},visitDestination(){},checkGuideVisits(){},updateActivities(){},
    collides(){return false;},
  });
  sled.action('k');
  assert(sled.sledding&&sled.third);
  sled.keys.add('w');
  for(let i=0;i<60;i++)sled.update(1/60);
  assert(sled.speed>4&&sled.z<0);
  sled.keys.clear();
  const coastingStart=sled.z;
  for(let i=0;i<30;i++)sled.update(1/60);
  assert(sled.speed>3&&sled.z<coastingStart-1,'Sled keeps sliding after release');
  sled.keys.add(' ');
  sled.action(' ');
  for(let i=0;i<60;i++)sled.update(1/60);
  assert.equal(sled.speed,0);
  assert.equal(sled.jumpV,0);
  sled.action('k');
  assert(!sled.sledding);
  Object.assign(sled,{mapData:{},bikeTurn:0,third:true,yaw:0});
  sled.keys.clear();
  sled.action('y');
  assert(sled.cycling&&!sled.third);
  sled.keys.add('w');
  for(let i=0;i<180;i++)sled.update(1/60);
  const cruising=sled.speed;
  assert(cruising>4&&cruising<11);
  sled.keys.clear();
  sled.keys.add('d');
  for(let i=0;i<20;i++)sled.update(1/60);
  assert(sled.speed<cruising&&sled.speed>0&&sled.yaw>0);
  sled.keys.clear();
  sled.keys.add(' ');
  sled.action(' ');
  for(let i=0;i<120;i++)sled.update(1/60);
  assert.equal(sled.speed,0);
  assert.equal(sled.jumpV,0);
  sled.keys.clear();
  sled.keys.add('w');
  sled.collides=()=>true;
  sled.update(.05);
  assert.equal(sled.speed,0);
  sled.action('y');
  assert(!sled.cycling&&sled.third);
  const bars=load('Bicycle').bicycleCockpit();
  assert(bars.root.children.length>10);
  bars.dispose();
}
{
  const map=JSON.parse(fs.readFileSync(path.join(__dirname,'../public/eskisehir-osm.json'),'utf8'));
  const game=Object.assign(Object.create(City.prototype),{
    mapData:map,car:{x:0,z:0,yaw:0},clock:0,traffic:[],walkRoads:[],tramLine:[],
  });
  for(const name of ['Batıkent','Çamlıca','Emek','71 Evler','Ihlamurkent']){
    const district=map.places.find(p=>p.name===name);
    assert(district,name+' must be present on the city map');
    const center=[district.x,district.z];
    const roads=map.roads.map(road=>({road,distance:md.nearPath(center,road.points)}));
    assert(roads.filter(({road,distance})=>road.name&&distance<750).length>=3,name+' must have named streets in view');
    const nearest=roads.filter(({distance})=>distance<160).sort((a,b)=>a.distance-b.distance).map(({road})=>road);
    const arrival=game.findSafePoint(nearest,false,center);
    assert(md.distance([arrival.x,arrival.z],[district.x,district.z])<160,name+' must have a nearby safe arrival');
  }
  assert(map.pois.filter(p=>p.tags?.shop&&p.osm).length>300,'The city archive should include traceable OSM shops');
  const loadedMap = md.validateMap(map);
  const loadedGame = Object.assign(Object.create(City.prototype), {mapData:loadedMap});
  const sumerRoad = id => loadedMap.roads.find(road => road.id === id);
  const cimenova = sumerRoad(440857950);
  const darcan = sumerRoad(505355391);
  const muhsin = sumerRoad(137945436);
  const darcanGoal = md.sample(darcan.points, 12);
  const approach = md.sample(muhsin.points, md.distance(muhsin.points[0], cimenova.points[4]) - 8);
  const checkedSumerStreets = [
    440857950, 213118420, 213118321, 213123501,
    136994898, 136994900, 136994903, 213118314, 213118324,
    213118443, 213118172, 213118418, 137945428,
  ];
  for(const id of checkedSumerStreets){
    const road = sumerRoad(id);
    for(let i=1;i<road.points.length;i++){
      const segment = road.points.slice(i-1,i+1);
      const meters = md.length(segment), steps = Math.ceil(meters*4);
      for(let step=0;step<=steps;step++){
        const {x,z,yaw} = md.sample(segment, meters*step/steps);
        assert(!loadedGame.staticCollides(x,z,.4),road.name+' must be walkable');
        assert(!loadedGame.bodyStaticBlocked(loadedGame.carBody(x,z,yaw)),road.name+' must be driveable at '+x+','+z);
      }
    }
    for(const driving of [false,true]){
      const goal = road.points.at(-1);
      const route = findStreetRoute(loadedMap,road.points[0],goal,driving);
      assert(route&&md.distance(route.access,goal)<.1&&route.meters<=Math.ceil(md.length(road.points)),
        road.name+' must have a direct end-to-end route');
    }
  }
  for(const driving of [false,true]){
    for(const [start,goal,limit] of [
      [[approach.x,approach.z],cimenova.points[0],130],
      [[approach.x,approach.z],[darcanGoal.x,darcanGoal.z],90],
      [cimenova.points[0],[darcanGoal.x,darcanGoal.z],195],
    ]){
      const route = findStreetRoute(loadedMap,start,goal,driving);
      assert(route&&route.meters<limit&&md.distance(route.access,goal)<.1,
        'Çimenova must connect directly to Muhsin Ertuğrul and Darcan');
    }
  }
  const stream = loadedMap.rivers.find(river => river.id === 248549846);
  const streamPoint = md.sample(stream.points,md.length(stream.points)-22);
  assert(loadedGame.spatialMap().inWater(streamPoint.x,streamPoint.z,.4),'Sümer stream must still block movement in the channel');
  const akmescit=map.roads.find(road=>road.id===136575558);
  const boulevard=map.roads.find(road=>road.id===262477871);
  const junctionIndex=boulevard.points.findIndex(p=>md.distance(p,akmescit.points[0])<.1);
  assert(junctionIndex>0,'Akmescit must connect to the boulevard');
  const boulevardApproach=boulevard.points[junctionIndex-1], end=akmescit.points.at(-1);
  for(const driving of [false,true]){
    const way=findStreetRoute(map,boulevardApproach,end,driving);
    assert(way&&way.meters<190,'Akmescit must be directly reachable from the boulevard');
    for(let i=1;i<way.points.length;i++){
      const a=way.points[i-1], b=way.points[i];
      const steps=Math.ceil(md.distance(a,b)*4), yaw=Math.atan2(b[0]-a[0],a[1]-b[1]);
      for(let j=0;steps&&j<=steps;j++){
        const x=a[0]+(b[0]-a[0])*j/steps, z=a[1]+(b[1]-a[1])*j/steps;
        assert(!(driving?game.bodyStaticBlocked(game.carBody(x,z,yaw)):game.staticCollides(x,z,.4)),
          'Akmescit route is blocked at '+x+','+z);
      }
    }
  }
  const water=game.spatialMap();
  for(let seconds=0;seconds<=gondolaDuration;seconds+=.1){
    const boat=gondolaPose(seconds);
    for(const offset of [-2.65,0,2.53]){
      const x=boat.x+Math.sin(boat.yaw)*offset, z=boat.z-Math.cos(boat.yaw)*offset;
      assert(water.inWater(x,z,0)&&!water.bridgeAt(x,z,-1),'Gondola must stay in open water');
    }
  }
  assert(!game.staticCollides(...gondolaDock,.4),'Gondola dock must be on reachable land');
  const gondolaStops=gondolaStations(map);
  assert(gondolaStops.length>=12,'Gondolas must cover multiple river reaches');
  assert(gondolaStops.some(stop=>stop.dock[0]<-1700&&stop.dock[0]>-2000));
  assert(gondolaStops.some(stop=>stop.dock[0]>700));
  for(const station of gondolaStops){
    assert(!game.staticCollides(...station.dock,.55),station.name+' must have a dry landing');
    assert(station.routeLength>=40);
    for(let time=0;time<=gondolaTripDuration(station);time+=.2){
      const pose=gondolaPose(time,station);
      assert(water.inWater(pose.x,pose.z,0)&&!water.bridgeAt(pose.x,pose.z,-.8),station.name);
    }
  }
  const rider=Object.assign(Object.create(City.prototype),{
    mapData:map,x:gondolaDock[0],z:gondolaDock[1],gondolaStops:gondolaStations(map),keys:new Set(),clock:0,
    restreamActors(){},updateTraffic(){},checkGuideVisits(){},refreshDestination(){},
  });
  rider.action('e');
  assert(rider.onGondola,'Interact boards at the dock');
  assert(rider.gondolaManual);
  rider.keys.add('w');
  rider.update(.1);
  assert(rider.speed>0&&water.inWater(rider.x,rider.z,0));
  rider.keys.clear();
  rider.action('e');
  assert(!rider.onGondola,'Manual disembark returns to a dock');
  rider.action('e');
  rider.toggleGondolaMode();
  assert(!rider.gondolaManual);
  rider.update(1);
  assert(rider.speed>0&&rider.x<gondolaDock[0]);
  assert(rider.onGondola,'Automatic tour continues until docking');
  rider.update(gondolaDuration);
  assert(!rider.onGondola);
  assert.deepEqual([rider.x,rider.z],gondolaDock);
  assert(!game.staticCollides(45,89,1.275),'The land between the two bridges must stay dry');
  assert(game.spatialMap().inWater(-15,89,.4),'Water alongside the island must remain blocked');
  assert(!map.pois.some(p=>p.id===11944304870),'Duplicate Papağan map entry must be removed');
  const adimlar=map.pois.find(p=>p.id===-260030);
  const adimlarPoint=[adimlar.x,adimlar.z];
  const waterfront=map.roads.find(r=>r.id===213164433);
  const facade=map.buildings.find(b=>b.id===1374861333);
  assert(md.nearPath(adimlarPoint,facade.points)<.6,'Adımlar must stay mounted on the waterfront building');
  assert(md.nearPath(adimlarPoint,waterfront.points)<5,'Adımlar must stay accessible from Porsuk Bulvarı');
  assert(!map.buildings.some(b=>b.id===-89999739970),'Remove the old freestanding Adımlar footprint');
  const oldCanal={id:82369169,points:[[252.52,1229.9],[347.01,1225.8]],name:'DSİ Sulama Kanalı',
    type:'canal',width:14,bridge:false,tags:{tunnel:'yes',layer:'-1'}};
  assert(!md.validateMap({...map,rivers:[...map.rivers,oldCanal]}).rivers.some(r=>r.id===oldCanal.id),
    'Imported maps must also keep buried canals off the surface');
  assert(!game.staticCollides(290.5,1225.52,.45),'OMM street above the canal must stay open');
  const museumTraffic=Object.assign(Object.create(City.prototype),{
    mapData:map,x:-503.7,z:1219,car:{x:-500,z:1200,yaw:0},traffic:[],tramLine:[],clock:0,
  });
  museumTraffic.refreshLocalActors();
  museumTraffic.spawnTraffic(0);
  const boulevardCars=museumTraffic.traffic.filter(car=>museumTraffic.isMuseumCarriageway(car.road));
  assert.deepEqual(boulevardCars.map(car=>car.road.id).sort(),[274650363,372823946]);
  assert(boulevardCars.every(car=>car.direction===1&&!museumTraffic.bodyStaticBlocked(car)));
  const yalbiStart=[56.79,54.57], yalbiEnd=[30.62,132.86];
  for(const driving of [true,false]){
    const crossing=findStreetRoute(map,yalbiStart,yalbiEnd,driving);
    assert(crossing&&crossing.meters<100,'Yalbı should use the two direct bridges');
    for(let i=1;i<crossing.points.length;i++){
      const a=crossing.points[i-1], b=crossing.points[i];
      const steps=Math.ceil(md.distance(a,b)*4);
      for(let j=0;steps&&j<=steps;j++){
        const x=a[0]+(b[0]-a[0])*j/steps,z=a[1]+(b[1]-a[1])*j/steps;
        const yaw=Math.atan2(b[0]-a[0],a[1]-b[1]);
        assert(!(driving?game.bodyStaticBlocked(game.carBody(x,z,yaw)):game.staticCollides(x,z,.4)),
          'Yalbı crossing must stay passable at '+x+','+z);
      }
    }
  }
  const goal=map.pois.find(p=>p.id===10858769964);
  const start=[52.42,65.92];
  const route=findStreetRoute(map,start,[goal.x,goal.z],true);
  assert(route&&md.distance(route.access,[goal.x,goal.z])<10);
  for(let i=1;i<route.points.length;i++){
    const a=route.points[i-1],b=route.points[i],dx=b[0]-a[0],dz=b[1]-a[1];
    const steps=Math.ceil(md.distance(a,b)*4);
    for(let j=0;j<=steps&&steps;j++){
      const body=game.carBody(a[0]+dx*j/steps,a[1]+dz*j/steps,Math.atan2(dx,-dz));
      assert(!game.bodyStaticBlocked(body),'Blocked route at '+body.x+','+body.z);
    }
  }
  for(const {sight,poiId} of guideStops)if(sight){
    assert(loadedMap.pois.some(p=>p.id===poiId));
    assert(!loadedGame.staticCollides(sight.frontX,sight.frontZ,.45),String(poiId));
    for(const drive of [true,false])assert(findStreetRoute(loadedMap,start,[sight.frontX,sight.frontZ],drive));
  }
  const {esparkChimney} = load('LocalPlaces');
  assert(loadedGame.blockedBuilding(esparkChimney.x,esparkChimney.z,.4,15),'The Espark chimney is solid above street level');
  const promenade = loadedMap.roads.find(road => road.id === 718618155);
  assert(md.nearPath(esparkChimney.approach,promenade.points)<.1,'The chimney viewpoint must be on the Espark sidewalk');
  const {centralLandmarks}=load('LocalPlaces');
  const centralPlaces=Object.values(centralLandmarks);
  const landmarks=new Set(centralPlaces.map(place=>place.id));
  const {Scene,Box3}=require('three');
  const scene=new Scene(),resources=[];
  const originalDocument=global.document;
  global.document={createElement:()=>({getContext:()=>({fillRect(){},strokeRect(){},fillText(){},beginPath(){},arc(){},fill(){},stroke(){},lineTo(){},moveTo(){}})})};
  try{
    const {buildLandmarks}=load('CityLandmarks');
    const buildings=loadedMap.buildings.filter(building=>landmarks.has(building.id));
    buildLandmarks(scene,{...loadedMap,buildings,pois:[],roads:[],terrain:undefined},resources);
    const solids=scene.children.filter(mesh=>mesh.material?.vertexColors);
    assert.equal(solids.length,centralPlaces.length,'Each central landmark needs its own batch for culling');
    for(const [i,place] of centralPlaces.entries()){
      const [x,z]=place.position;
      const bounds=new Box3().setFromObject(solids[i]);
      assert(x>=bounds.min.x&&x<=bounds.max.x&&z>=bounds.min.z&&z<=bounds.max.z,
        place.name+' must render at its real footprint');
      assert(bounds.max.y>=(place===centralLandmarks.resadiye?40:place.height),
        place.name+' must retain its street-level silhouette');
    }
  }finally{
    global.document=originalDocument;
    for(const resource of resources)resource.dispose();
  }
  console.log('PASS: Altınışık to Kırım Tatar, '+route.meters+' m and all sightseeing routes');
}
{
  const {ThreeRenderer} = load('ThreeRenderer');
  const {Group} = require('three');
  const renderer=Object.assign(Object.create(ThreeRenderer.prototype),{jet:new Group()});
  const view={playerX:100,playerZ:200,playerYaw:Math.PI/2,eye:[100,2,200]};
  renderer.updateJet({...view,clock:7.9});
  assert(!renderer.jet.visible);
  renderer.updateJet({...view,clock:8});
  renderer.updateJet({...view,clock:15,playerX:700,playerYaw:0});
  assert(renderer.jet.visible&&renderer.jet.position.distanceTo({x:400,y:114,z:200})<.01,
    'Jet must cross in front of its original viewpoint even when the player moves');
  assert(Math.abs(renderer.jet.rotation.y+Math.PI/2)<.01,'Jet nose must face its direction of travel');
  renderer.updateJet({...view,clock:22});
  assert(!renderer.jet.visible);
}
Object.assign(city,{mapData:data,labels:['Test Kafe'],tramLine:[],trafficRoads:[],walkRoads:[],keys:new Set(),x:0,z:0,yaw:0,actorYaw:0,pitch:0,speed:0,driving:false,third:false,car:{x:0,z:0,yaw:0},mission:0,clock:0,jump:0,jumpV:0,paused:false,quality:1,cat:false});
city.initSimulation();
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
const road=(id,points,tags={})=>({id,points,name:'Deneme Sokak '+id,type:'residential',width:7,bridge:false,tags});
const network={...data,waters:[],rivers:[],buildings:[],roads:[road(1001,[[0,0],[100,0]]),road(1002,[[100,0],[100,100]])]};
const streetRoute=findStreetRoute(network,[10,0],[100,90]);
assert(streetRoute&&streetRoute.meters===180,'Routes must follow the connected corner, not a straight diagonal');
assert(streetRoute.points.every((p,i)=>i===0||Math.abs(p[0]-streetRoute.points[i-1][0])<.001||Math.abs(p[1]-streetRoute.points[i-1][1])<.001));
const shortRoute=findStreetRoute(network,[10,2],[40,5]);
assert(shortRoute&&shortRoute.meters===30&&Math.abs(shortRoute.access[0]-40)<.001,'Stops must snap to the road segment, not a distant road endpoint');
const oneWay={...data,waters:[],rivers:[],buildings:[],roads:[road(1003,[[0,0],[100,0]],{oneway:'yes'})]};
assert.equal(findStreetRoute(oneWay,[80,0],[20,0],true),null,'Driving must obey one-way streets');
const roundabout={...oneWay,roads:oneWay.roads.map(road=>({...road,tags:{junction:'roundabout'}}))};
assert.equal(findStreetRoute(roundabout,[80,0],[20,0],true),null,'Roundabouts imply one-way travel');
const twoWayRoundabout={...roundabout,roads:roundabout.roads.map(road=>({...road,tags:{...road.tags,oneway:'no'}}))};
assert.equal(findStreetRoute(twoWayRoundabout,[80,0],[20,0],true).meters,60,'Explicit two-way tags override the default');
assert.equal(findStreetRoute(oneWay,[20,0],[80,0],true).meters,60);
assert.equal(findStreetRoute(oneWay,[80,0],[20,0],false).meters,60,'Walking may use the other direction');
const junction={...data,waters:[],rivers:[],buildings:[],roads:[road(1004,[[0,0],[100,0]],{oneway:'yes'}),road(1005,[[0,0],[0,100]])]};
assert.equal(findStreetRoute(junction,[0,0],[0,80],true).meters,80,'Starting at a junction must permit another outgoing street');
const pedestrianNetwork={...data,waters:[],rivers:[],buildings:[],roads:[road(1006,[[0,0],[100,0]]),{...road(1007,[[100,0],[100,100]]),type:'footway'}]};
assert.equal(findStreetRoute(pedestrianNetwork,[10,0],[100,90],false).access[1],90);
assert.equal(findStreetRoute(pedestrianNetwork,[10,0],[100,90],true).access[1],0,'Cars must target the reachable street, not drive along a footpath');
const disconnected={...data,waters:[],rivers:[],buildings:[],roads:[road(1008,[[0,0],[100,0]]),road(1009,[[200,0],[200,100]])]};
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

// Regression checks
const stub=extra=>Object.assign(Object.create(City.prototype),{mapData:data,clock:0,keys:new Set(),traffic:[],tramLine:[],tramStops:[],walkRoads:[],trafficRoads:[],x:0,z:0,yaw:0,speed:0,driving:false,paused:false,onTram:false,mission:0,car:{x:0,z:0,yaw:0}},extra);

// Check the team bus footprint, wheel pivots and both ends of the five-car tram.
{
  const bus=stub({driving:true,carModel:'modern'});
  bus.staticCollides=(_x,z)=>Math.abs(z)>2.5;
  bus.setCarModel('esbus');
  assert.equal(bus.carModel,'modern');
  bus.staticCollides=()=>false;
  bus.setCarModel('esbus');
  assert.equal(bus.carModel,'esbus');
  const THREE=require('three');
  const labels=[];
  const ctx={fillRect(){},beginPath(){},moveTo(){},lineTo(){},fill(){},fillText(text){labels.push(text)}};
  global.document.createElement=()=>({getContext:()=>ctx});
  const disposables=[];
  const model=load('TeamTransit').buildTeamBus(disposables);
  assert.equal(model.wheels.length,4);
  assert.equal(model.wheels.filter(w=>w.position.z<0).length,2);
  assert(new THREE.Box3().setFromObject(model.root).getSize(new THREE.Vector3()).z<=bus.carBody().length);
  const renderer=Object.assign(Object.create(load('ThreeRenderer').ThreeRenderer.prototype),{
    disposables,tramCars:[],tramGroup:new THREE.Group(),createContactShadow:()=>new THREE.Group()
  });
  renderer.buildTram();
  assert.deepEqual(renderer.tramCars.map(c=>c.group.children.filter(m=>m.material?.map?.isCanvasTexture).length),[3,2,2,2,3]);
  assert.equal(labels.filter(t=>t==='ESKİŞEHİRSPOR').length,2);
  disposables.forEach(resource=>resource.dispose());
  delete global.document.createElement;
  bus.setCarModel('modern');
  assert.equal(bus.carBody().length,5);
}

// "Aracı kurtar" must return the car while driving.
const stuck=stub({driving:true,x:100,z:100,car:{x:100,z:100,yaw:0},carSpawn:{x:-60,z:-60,yaw:1}});
stuck.playerBodyBlocked=()=>false;stuck.action('rescue');
assert.deepEqual([stuck.car.x,stuck.x,stuck.z],[-60,-60,-60]);

// No free spot beside the tram: stay aboard instead of being left inside it.
const boxed=stub({onTram:true,tramLine:[[-20,-70],[-20,70]],tramAtStop:{name:'X',distance:20}});
boxed.staticCollides=()=>true;
assert.equal(boxed.leaveTram(),false);assert(boxed.onTram);

// Traffic follows the player, keeps ids unique and bounded, and never appears on top of them.
const lane=(id,x)=>({id,points:[[x,-100],[x,100]],name:'Yol '+id,type:'residential',width:8,bridge:false,tags:{}});
const long={...data,roads:[lane(1,0),lane(2,1000),lane(3,1040)]};
const rover=stub({mapData:long});rover.bodyBlocked=()=>false;rover.refreshLocalActors();rover.initTraffic();
rover.x=30;rover.restreamActors();assert.equal(rover.actorAnchor[0],0,'Small moves must not rebuild actors');
rover.x=1000;rover.restreamActors();
assert(rover.traffic.length>0&&rover.traffic.every(c=>Math.hypot(c.x-1000,c.z)>=70&&Math.hypot(c.x-1000,c.z)<250));
assert.equal(new Set(rover.traffic.map(c=>c.id)).size,rover.traffic.length);
assert(rover.traffic.every(c=>c.id<11));

// Progress survives a reload.
const saved=new Map();global.localStorage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
stub({mission:3,discovered:new Set([5]),visitedGuides:new Set(['a'])}).saveProgress();
const restored=stub();restored.loadProgress();
assert.deepEqual([restored.mission,[...restored.discovered],[...restored.visitedGuides]],[3,[5],['a']]);
restored.resetProgress();assert.equal(restored.mission,0);
saved.set('eskisehir-progress','{bozuk');stub().loadProgress();
delete global.localStorage;

// Translation must never rewrite fragments of names.
const {translateText}=load('Language');
for(const name of ['Karamel Eczanesi','Hayrettin Karaca Parkı','Eskişehir Kültür Merkezi','Eses İnci Börek','Clean Car'])assert.equal(translateText(name),name);
assert.equal(translateText('GİT: '),'GO TO: ');
assert.equal(translateText('★ Sazova · Masal Şatosu'),'★ Sazova · Fairy Tale Castle');
assert.equal(translateText('120 m UZAKLIKTA'),'120 m AWAY');
assert.equal(translateText('Grafik kalitesi: ORTA'),'Graphics quality: MEDIUM');

// Drawn streets narrow only on the side where a wall intrudes.
const {fitRoad,streetFacade}=load('RoadFit'),{SpatialGrid}=load('Spatial');
const wallAt={points:[[25,1.5],[35,1.5],[35,8],[25,8],[25,1.5]],bounds:[25,1.5,35,8]};
const fitted=fitRoad([[0,0],[60,0]],6,new SpatialGrid([wallAt],b=>b.bounds));
const narrowed=fitted.filter(v=>Math.min(v.left,v.right)<3);
assert(narrowed.some(v=>Math.min(v.left,v.right)===1.3)&&narrowed.every(v=>Math.max(v.left,v.right)===3),'Only the side facing the wall narrows');
assert(fitted[0].left===3&&fitted[0].right===3);
for(let i=1;i<fitted.length;i++)for(const key of ['left','right'])assert(Math.abs(fitted[i][key]-fitted[i-1][key])<=.2*md.distance(fitted[i].p,fitted[i-1].p)+1e-9,'Widths must taper');
assert.equal(fitRoad([[0,0],[40,0]],6,new SpatialGrid([],b=>b.bounds)).length,2,'Open roads must not gain vertices');
const storefront=md.buildingOutline([[0,0],[14,0],[14,10],[0,10],[0,0]]);
const street={a:[-8,15],b:[22,15],road:road(9001,[[-8,15],[22,15]])};
const tunnel={a:[-8,-2],b:[22,-2],road:road(9002,[[-8,-2],[22,-2]],{tunnel:'yes'})};
const frontage=streetFacade(storefront,new SpatialGrid([street,tunnel],()=>[-8,-2,22,15]));
assert(frontage>0&&storefront[frontage-1][1]===10&&storefront[frontage][1]===10,
  'A nearer tunnel must not turn the back wall into a storefront');

async function testLoading(){
  global.document={baseURI:'https://game.example/'};
  global.indexedDB={open(){const request={};setTimeout(()=>request.onerror?.(),0);return request;}};
  const originalFetch=global.fetch,originalWarn=console.warn;
  try{
    const requests=[];console.warn=()=>{};
    global.fetch=async url=>{requests.push(String(url));if(requests.length<=2)return new Response('',{status:404});if(requests.length===3)return new Response('<html>Server error</html>');return new Response(JSON.stringify(raw),{headers:{'content-type':'application/json'}});};
    const loaded=await md.loadMap(()=>{},new AbortController().signal);
    assert.equal(loaded.buildings.length,10);
    assert.equal(requests.length,4,'A bad source must fall back to the other independent source');
    assert(!requests.some(url=>url.includes('kumi.systems')),'Do not retry a duplicate service alias');
    requests.length=0;
    global.fetch=async url=>{requests.push(String(url));return new Response(JSON.stringify({format:'eskisehir-osm-v1',...data}),{headers:{'content-type':'application/json'}});};
    await md.loadMap(()=>{},new AbortController().signal);
    assert.deepEqual(requests,['https://game.example/map-pack/manifest.json','https://game.example/eskisehir-osm.json'],'Bundled maps must work without contacting Overpass');

    const metadata={},layers={},tileLayers={};
    for(const [name,value] of Object.entries(data)){
      if(name==='bounds'||!Array.isArray(value))metadata[name]=value;
      else { layers[name]=value.length;tileLayers[name]=value.map((feature,index)=>[index,feature]); }
    }
    const file='0_0.0123456789abcdef.json';
    const manifest={format:'eskisehir-map-pack-v1',metadata,layers,tiles:[{file}]};
    requests.length=0;
    global.fetch=async url=>{
      requests.push(String(url));
      const payload=String(url).endsWith('/manifest.json')?manifest:{layers:tileLayers};
      return Response.json(payload);
    };
    const packed=await md.loadMap(()=>{},new AbortController().signal);
    assert.deepEqual(packed,md.validateMap(data));
    assert.deepEqual(requests,['https://game.example/map-pack/manifest.json','https://game.example/map-pack/tiles/'+file]);
    const aborted=new AbortController();aborted.abort();
    global.fetch=async()=>{throw new DOMException('Aborted','AbortError')};
    await assert.rejects(md.loadMap(()=>{},aborted.signal),{name:'AbortError'});
  }finally{global.fetch=originalFetch;console.warn=originalWarn;}
}
testLoading().then(()=>console.log('PASS: geometry, vehicle collisions, steering, rescue, progress, translation, street routes and one-way rules, place interaction and discovery, loading fallback, UTF-8 and cancellation. Live city download is not part of these tests.')).catch(error=>{console.error(error);process.exitCode=1;});
