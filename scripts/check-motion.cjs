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
const data=JSON.parse(fs.readFileSync(path.join(__dirname,'../public/eskisehir-osm.json'),'utf8'));
const city=Object.create(City.prototype);
Object.assign(city,{mapData:data,labels:['Test Kafe'],tramLine:[],trafficRoads:[],walkRoads:[],keys:new Set(),x:0,z:0,yaw:0,actorYaw:0,pitch:0,speed:0,driving:false,third:false,car:{x:0,z:0,yaw:0},mission:0,clock:0,jump:0,jumpV:0,paused:false,quality:1,cat:false});
city.initSimulation();
assert(md.nearPath([-72.715,-21.315],city.tramLine)<.5);
assert(city.tramStops.length>0);
assert(city.traffic.length<=11&&city.traffic.some(c=>!Number.isInteger(c.cruise)));
const initial=city.tramDistance;
city.x=-76;city.z=-25;
const times=[];
for(let i=0;i<1200;i++){
 const start=performance.now();
 city.clock+=1/60;city.updateTraffic(1/60);
 const people=city.pedestrians();
 for(const p of people)p.deck??city.groundOffset(p.x,p.z);
 if(i>=200)times.push(performance.now()-start);
}
times.sort((a,b)=>a-b);
console.log({median:times[500],p95:times[950],people:city.pedestrians().length,traffic:city.traffic.length});
assert.notEqual(initial,city.tramDistance);
const pedestrians=city.pedestrians().filter(p=>p.deck).map(p=>({...p,y:p.deck}));
assert.equal(pedestrians.length,8);
for(const p of pedestrians){
  assert(city.spatialMap().bridgeAt(p.x,p.z));
  assert(!city.spatialMap().nearRail(p.x,p.z,1.65));
}
// Traverse the full deck, including both entrances, at different crowd phases.
const deck=md.measurePath(city.ikiEylul.points);
for(const direction of [1,-1])for(const lateral of [-.45,0,.45]){
  for(let i=0;i<=200;i++){
    city.clock+=.05;
    const p=deck.sample(deck.length*(direction===1?i:200-i)/200);
    city.x=p.x+Math.cos(p.yaw)*lateral;
    city.z=p.z+Math.sin(p.yaw)*lateral;
    assert(!city.collides(city.x,city.z),'Blocked at '+JSON.stringify([direction,lateral,i,city.x,city.z]));
    for(const walker of city.pedestrians().filter(w=>w.deck!==undefined)){
      assert(!city.spatialMap().nearRail(walker.x,walker.z,1.65));
    }
  }
}
console.log('PASS: both directions, three walking lines, 1206 collision checks');
const THREE=require('three'),{ThreeRenderer}=load('ThreeRenderer');
const camera=new THREE.PerspectiveCamera(65,16/9,.1,300);
camera.position.set(-76,16,15);
camera.lookAt(-76,0,-25);
const renderer=Object.assign(Object.create(ThreeRenderer.prototype),{
  camera,scene:new THREE.Scene(),textures:{contactShadow:new THREE.Texture()},disposables:[],
  batches:[],walkFrustum:new THREE.Frustum(),walkMatrix:new THREE.Matrix4(),
  walkBounds:new THREE.Sphere(new THREE.Vector3(),1.15),coat:new THREE.Color(),budget:{scale:1},
});
const state={playerX:-76,playerZ:-25,pedestrians,quality:1};
renderer.drawWalkers(state,false);
assert(renderer.batches.length>0&&renderer.batches.length<=11);
assert(renderer.batches.every(b=>b.mesh.count===8));
console.log('PASS: 8 bridge walkers in',renderer.batches.length,'instanced batches');
camera.lookAt(-76,16,40);
renderer.drawWalkers(state,true);
assert(renderer.batches.every(b=>!b.mesh.visible));
const {PorsukMotion}=load('PorsukMotion');
THREE.TextureLoader.prototype.load=()=>new THREE.Texture();
const water=new THREE.MeshPhysicalMaterial(),river=new PorsukMotion(renderer.scene,water);
const shader={...THREE.ShaderLib.physical,uniforms:{}};
water.onBeforeCompile(shader);
assert(shader.vertexShader.includes('porsukUV=')&&shader.fragmentShader.includes('vec2 slope=mix'));
river.ready=true;
river.update(-76,-25,9.875,1);
assert.equal(river.frame.value.y,1);
assert(river.markers.instanceMatrix.array.every(Number.isFinite));
river.update(-76,-25,10,0);
assert.equal(river.frame.value.z,0);
river.update(500,500,20,1);
assert(!river.markers.visible);
river.dispose();
console.log('PASS: water shader hooks, animation boundary and distance/quality fallback');
