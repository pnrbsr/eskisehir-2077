import {fishingBank,fishingTarget,phase} from './Fishing';
import type {Cast,FishingPhase} from './Fishing';
import {trafficSeeds} from './MotionData';
import {pedal} from './Bicycle';
import {distance,joinLines,length,measurePath,nearPath,project,sample,segmentDistance} from './MapData';
import type {MapData,P,Path} from './MapData';
import {vehiclesOverlap,vehicleMotionBlocked} from './Traffic';
import type {VehicleBody} from './Traffic';
import {findStreetRoute,roadAllowsCars,carDirection} from './Route';
import type {POI} from './MapData';
import {ThreeRenderer} from './ThreeRenderer';
import {MOON_DIR,targetAngles} from './NightSkyTelescope';
import type {SkyTargetId} from './NightSkyTelescope';
import type {ProjectedLabel} from './ThreeRenderer';
import type {GuideStop} from './TouristGuide';
import {createSprint,RaceSession} from './Activities';
import type {ActivityState} from './Activities';
import {WorldSpatial,sharedSpatial} from './Spatial';
import {gondolaPose,gondolaBoardingRadius,gondolaStations,gondolaTripDuration} from './Gondola';
import type {GondolaStation} from './Gondola';
import {terrainSampler} from './Terrain';
import {stairs,stairHeight} from './LocalPlaces';
export type V3=[number,number,number];
export type Mission={name:string;district:string;x:number;z:number};
export type TramStop={name:string;distance:number;x:number;z:number};
export const missions:Mission[]=[];
export type Destination={poi:POI;point:P;route:P[];meters:number;mode:string};
export type CarModel='modern'|'navy'|'white'|'tofas'|'esbus';
export const CAR_MODELS:{id:CarModel;name:string;short:string;color:V3}[]=[
  {id:'modern',name:'Modern Coupe · Turuncu',short:'Modern Turuncu',color:[1,.405,.012]},
  {id:'navy',name:'Modern Coupe · Gece Mavisi',short:'Gece Mavisi',color:[.11,.24,.44]},
  {id:'white',name:'Modern Coupe · Kar Beyazı',short:'Kar Beyazı',color:[.88,.90,.93]},
  {id:'esbus',name:'Eskişehirspor takım otobüsü',short:'Es-Es otobüsü',color:[.85,.02,.09]},
  {id:'tofas',name:'Tofaş Doğan SLX (Klasik)',short:'Tofaş Doğan SLX',color:[.92,.91,.88]},
];
export type State={fishing?:FishingPhase;fishCm?:number;cycling?:boolean;x:number;z:number;yaw:number;pitch?:number;speed:number;driving:boolean;carModel?:CarModel;onTram?:boolean;onGondola?:boolean;gondolaManual?:boolean;nearGondola?:boolean;gondolaDistance?:number;gondolaName?:string;gondolaSeconds?:number;sledding?:boolean;telescope?:boolean;telescopeZoom?:number;third:boolean;mission:number;distance:number;district:string;neighborhood?:string;message:string;calledCar?:boolean;carDistance:number;carX:number;carZ:number;tramDistance?:number;tramAtStop?:string;tramNextStop?:{name:string;distance:number};tramStopRequested?:boolean;nearbyTramStop?:{name:string;distance:number};cat:boolean;quality:number;audio:boolean;evening?:boolean;activity?:ActivityState;performance?:{fps:number;drawCalls:number;triangles:number;pixelRatio:number};showLabels?:boolean;worldLabels?:ProjectedLabel[];visitedGuides?:string[];target?:{id:number;name:string;x:number;z:number;distance:number;route:P[];mode:string};discovered?:number[];nearby?:POI};
type TrafficCar=VehicleBody&{id:number;road:Path;progress:number;direction:number;speed:number;cruise:number;color:V3};
const stopRadius=14;
const boardingRadius=8.5;
export class City{
  cycling=false;
  bikeTurn=0;
  private beforeRide=true;
  private dismount(){
    this.cycling=false;
    this.bikeTurn=0;
    this.third=this.beforeRide;
    this.speed=0;
  }
  gondolaStops:GondolaStation[]=[];
  activeGondola:GondolaStation|undefined;
  gondolaTime:number|undefined;
  gondolaManual=true;
  allTramLines:P[][]=[];
  get onGondola(){return this.gondolaTime!==undefined;}
  nearestGondola(){
    let nearest:{station:GondolaStation;distance:number}|undefined;
    for(const station of this.gondolaStops||[]){
      const gap=Math.hypot(this.x-station.dock[0],this.z-station.dock[1]);
      if(!nearest||gap<nearest.distance)nearest={station,distance:gap};
    }
    return nearest;
  }
  nearGondola(){
    return !this.onGondola&&!this.driving&&!this.onTram
      &&(this.nearestGondola()?.distance??Infinity)<=gondolaBoardingRadius;
  }
  toggleGondolaMode(){
    if(!this.onGondola)return;
    this.gondolaManual=!this.gondolaManual;
    if(!this.gondolaManual)this.gondolaTime=0;
    this.notice(this.gondolaManual?'Gondol: Manuel kontrol • W/S kürek, A/D yön · E/U en yakın iskeleye in':'Gondol: Otomatik Porsuk turu açıldı.');
  }
  disembarkGondola(){
    const nearest=this.nearestGondola()?.station||this.activeGondola;
    this.gondolaTime=undefined;
    this.activeGondola=undefined;
    this.speed=0;
    this.third=true;
    if(nearest){
      [this.x,this.z]=nearest.dock;
      const boat=gondolaPose(0,nearest);
      this.yaw=this.actorYaw=Math.atan2(boat.x-this.x,-(boat.z-this.z));
      this.notice('★ '+nearest.name+' iskelesine indin.');
    }
    this.refreshDestination();
  }
  cast?:Cast;
  private fishingOffer=0;
  private canFish(){
    return !this.driving&&!this.onTram&&!this.onGondola&&!this.sledding&&!this.cycling&&!this.telescope&&!this.jump&&!this.raceActive();
  }
  fishingPhase():FishingPhase|undefined{
    if(!this.canFish())return;
    if(this.cast)return phase(this.cast,this.clock);
    if(!this.ikiEylul)return;
    if(fishingTarget(this.mapData,this.x,this.z,this.yaw))return 'ready';
    if(this.fishingOffer>this.clock)return 'travel';
  }
  goFishing(){
    if(!this.canFish()){this.notice('Önce yaya moduna geç.');return;}
    const [x,z]=fishingBank;
    if(!this.ikiEylul||this.staticCollides(x,z,.45)||!fishingTarget(this.mapData,x,z,0)){
      this.notice('Bu haritada Porsuk kıyısı bulunamadı.');return;
    }
    this.x=x;this.z=z;this.speed=0;this.keys.clear();
    this.restreamActors();this.refreshDestination();
    this.cast=undefined;this.fishingOffer=0;
    this.fishingAction();
  }
  fishingAction(){
    if(!this.canFish()){this.notice('Olta için yaya moduna geç.');return;}
    const c=this.cast;
    if(c){
      if(c.release!==undefined)return;
      if(c.hooked!==undefined){
        if(this.clock-c.hooked>=.7)c.release=this.clock;
      }else if(this.clock>=c.bite&&this.clock<=c.bite+4){
        c.hooked=this.clock;
      }
      return;
    }
    const p=fishingTarget(this.mapData,this.x,this.z,this.yaw);
    if(!p){
      if(this.fishingOffer>this.clock){this.goFishing();return;}
      this.fishingOffer=this.clock+8;
      this.notice('Porsuk kıyısına gitmek için tekrar F tuşuna bas.');
      return;
    }
    this.messageUntil=0;this.fishingOffer=0;
    this.cast={x:p.x,z:p.z,fromX:this.x,fromZ:this.z,start:this.clock,
      bite:this.clock+2.6+Math.random()*2.2,cm:Math.round(28+Math.random()*15)};
    this.speed=0;
    this.yaw=this.actorYaw=Math.atan2(p.x-this.x,this.z-p.z);
    this.pitch=-.15;
  }
  stopFishing(){this.cast=undefined;this.fishingOffer=0;}
  goToNearestGondola(){
    if(this.onGondola){this.disembarkGondola();return;}
    const nearest=this.nearestGondola();
    if(!nearest){this.notice('Bu haritada gondol iskelesi bulunamadı.');return;}
    const {station}=nearest;
    this.cancelActivities(false);
    this.driving=false;this.onTram=false;this.sledding=false;this.telescope=false;this.third=true;
    [this.x,this.z]=station.dock;
    this.speed=0;
    const boat=gondolaPose(0,station);
    this.yaw=this.actorYaw=Math.atan2(boat.x-this.x,-(boat.z-this.z));
    this.restreamActors();
    this.refreshDestination();
    this.notice('🚣 En yakın iskele: '+station.name+' • U veya E ile gondola bin');
  }
  gondolaAction(){
    if(this.onGondola){
      this.disembarkGondola();
      return;
    }
    const nearest=this.nearestGondola();
    if(this.driving||this.onTram){this.notice('Gondola binmek için önce araçtan in.');return;}
    if(!nearest){this.notice('Bu haritada gondol iskelesi bulunamadı.');return;}
    const {station,distance}=nearest;
    if(distance>gondolaBoardingRadius){
      this.setDestination({id:station.id,x:station.dock[0],z:station.dock[1],name:station.name,type:'attraction'});
      return;
    }
    const boat=gondolaPose(0,station);
    this.cancelActivities(false);
    this.cancelDestination();
    this.activeGondola=station;
    this.gondolaTime=0;
    this.gondolaManual=true;
    this.sledding=false;
    this.third=true;
    this.jump=this.jumpV=this.speed=0;
    this.x=boat.x;
    this.z=boat.z;
    this.actorYaw=this.yaw=boat.yaw;
    this.notice('Porsuk gondolundasın • W/S kürek, A/D yön • E/U en yakın iskeleye in');
  }
  isMuseumCarriageway(road:Path){
    return road.tags.oneway==='yes' && (road.id===274650363 || road.id===372823946);
  }
  nearestTrafficProgress(road:Pick<Path,"points">,x=this.x,z=this.z){
    let progress=0, travelled=0, nearest=Infinity;
    for(let i=1;i<road.points.length;i++){
      const a=road.points[i-1], b=road.points[i], segmentLength=distance(a,b);
      if(segmentLength<.01)continue;
      const offset=((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/segmentLength;
      const clamped=Math.max(0,Math.min(segmentLength,offset)), t=clamped/segmentLength;
      const gap=Math.hypot(a[0]+(b[0]-a[0])*t-x,a[1]+(b[1]-a[1])*t-z);
      if(gap<nearest){nearest=gap;progress=travelled+clamped;}
      travelled+=segmentLength;
    }
    return progress;
  }
  sledding=false;
  telescope=false;
  telescopeZoom=4.2;
  carModel:CarModel=(()=>{try{const v=localStorage.getItem('eskisehir-car-model');if(v==='modern'||v==='navy'||v==='white'||v==='esbus'||v==='tofas')return v;}catch{}return 'modern';})();
  pickup?:{origin:P;car:{x:number;z:number;yaw:number}};
  calledHere(){return !!this.pickup&&this.pickup.car===this.car&&!this.driving&&!this.onTram&&Math.hypot(this.x-this.pickup.origin[0],this.z-this.pickup.origin[1])<12;}
  callCar(){
    if(this.driving||this.onTram||this.gondolaTime!==undefined||this.raceActive())return;
    if(this.calledHere()){
      if(this.playerBodyBlocked(this.carBody())){this.pickup=undefined;this.notice('Araç çevresi dolu. Tekrar çağır.');return;}
      this.pickup=undefined;this.driving=true;this.third=true;this.x=this.car.x;this.z=this.car.z;this.yaw=this.car.yaw;this.speed=0;
      this.refreshDestination();this.notice('W / S gaz ve fren • A / D direksiyon');return;
    }
    const options:{x:number;z:number;yaw:number;score:number;name:string}[]=[];
    for(const {a,b,road} of this.spatialMap().roads.query(this.x,this.z,150)){
      const tags=road.tags||{};
      if(road.width<3.4||road.bridge||['footway','path','steps','pedestrian','cycleway','motorway','construction','track'].includes(road.type)||[tags.access,tags.vehicle,tags.motor_vehicle,tags.motorcar].some(v=>['private','no'].includes(v)))continue;
      const len=distance(a,b);if(len<5.5)continue;
      const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,dir=tags.oneway==='-1'?-1:1;
      const along=(this.x-a[0])*dx+(this.z-a[1])*dz;
      for(const shift of [0,5,-5,10,-10,18,-18])for(const edge of [Math.min(2.8,road.width/2-1.55),0]){
        const d=Math.max(2.7,Math.min(len-2.7,along+shift));
        const x=a[0]+dx*d-dz*edge*dir,z=a[1]+dz*d+dx*edge*dir;
        const range=Math.hypot(x-this.x,z-this.z);
        if(range<(this.carModel==='esbus'?5:3.6)||range>150)continue;
        const forward=(x-this.x)*Math.sin(this.yaw)-(z-this.z)*Math.cos(this.yaw);
        options.push({x,z,yaw:Math.atan2(dx*dir,-dz*dir),score:range+(forward<1?2:0)+(edge?0:1),name:road.name||'Yakın sokak'});
      }
    }
    for(const p of options.sort((a,b)=>a.score-b.score)){
      if(this.playerBodyBlocked(this.carBody(p.x,p.z,p.yaw))||this.tramLine?.length&&nearPath([p.x,p.z],this.tramLine)<4)continue;
      this.car={x:p.x,z:p.z,yaw:p.yaw};this.pickup={origin:[this.x,this.z],car:this.car};
      this.notice(p.name+' · '+Math.round(Math.hypot(this.x-p.x,this.z-p.z))+' m · V ile araca geç');return;
    }
    this.notice('150 m içinde boş yol bulunamadı. Caddeye yaklaş.');
  }
canvas:HTMLCanvasElement;three:ThreeRenderer|null=null;raf=0;manualStep=false;directingSled=false;simTimeMs=1000;stepHooks=new Set<(dt:number)=>void>();keys=new Set<string>();x=-2;z=24;yaw=0;pitch=-.06;speed=0;driving=false;third=false;car={x:4,z:19,yaw:0};mission=0;quality=1;cat=false;audio=false;evening=false;autoWalking=false;showLabels=true;paused=false;jump=0;jumpV=0;clock=0;last=0;report=0;message='';messageUntil=0;drag=false;lastPointer=[0,0];onState:(s:State)=>void;onMenu:()=>void;onMap:()=>void;ctx:AudioContext|null=null;osc:OscillatorNode|null=null;gain:GainNode|null=null;cleanup:(()=>void)[]=[];disposed=false;
mapData:MapData;labels:string[]=[];tramLine:P[]=[];tramStops:TramStop[]=[];trafficRoads:Path[]=[];walkRoads:Path[]=[];traffic:TrafficCar[]=[];tramDistance=0;tramDirection=1;tramSpeed=0;tramStopTimer=0;tramAtStop:TramStop|null=null;tramStopRequested=false;lastTramStopDist=-999;onTram=false;wheelSpin=0;actorYaw=0;spawn={x:0,z:0,yaw:0};carSpawn={x:0,z:0,yaw:0};
destination:Destination|null=null;discovered=new Set<number>();visitedGuides=new Set<string>();onExplore:(id?:number)=>void=()=>{};onGuide:(id?:string)=>void=()=>{};
race:RaceSession|null=null;onActivities:()=>void=()=>{};
spatial:WorldSpatial|null=null;pedCache:{clock:number;roads:Path[];items:{x:number;z:number;yaw:number;color:V3;phase:number;deck?:number}[]}|null=null;
constructor(canvas:HTMLCanvasElement,mapData:MapData,onState:(s:State)=>void,onMenu:()=>void,onMap:()=>void,onExplore:(id?:number)=>void=()=>{},onGuide:(id?:string)=>void=()=>{},onActivities:()=>void=()=>{},private onFrameError:(error:unknown)=>void=console.error){this.onActivities=onActivities;this.onExplore=onExplore;this.onGuide=onGuide;this.canvas=canvas;this.mapData=mapData;this.gondolaStops=gondolaStations(mapData);this.labels=[...new Set(mapData.pois.slice().sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z)).slice(0,96).map(p=>p.name))];this.onState=onState;this.onMenu=onMenu;this.onMap=onMap;this.initSimulation();this.loadProgress();this.three=new ThreeRenderer(canvas,mapData,this.labels,missions.map(m=>[m.x,m.z] as P));this.bindEvents();this.raf=requestAnimationFrame(t=>this.frame(t));}
private ikiEylul?:Path;
initSimulation(){const data=this.mapData;
this.ikiEylul=data.roads.find(r=>r.bridge&&r.id===460330485);
this.allTramLines=joinLines(data.trams.map(t=>t.points)).filter(l=>length(l)>60);
this.tramLine=this.allTramLines.slice().sort((a,b)=>nearPath([0,0],a)-nearPath([0,0],b))[0]||[];
if(this.ikiEylul){
  const crossing=this.allTramLines.filter(line=>nearPath([-72.715,-21.315],line)<.5);
  this.tramLine=crossing.sort((a,b)=>length(b)-length(a))[0]??this.tramLine;
}
this.buildTramStops();
const named=data.roads.filter(r=>r.name&&length(r.points)>20);let spawnRoad=named.filter(r=>/ismet|doktorlar/.test(r.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i').toLowerCase())).sort((a,b)=>nearPath([0,0],a.points)-nearPath([0,0],b.points))[0]||data.roads.slice().sort((a,b)=>nearPath([0,0],a.points)-nearPath([0,0],b.points))[0];let spawn=this.findSafePoint([spawnRoad,...named],false,[0,0]);
this.x=spawn.x;this.z=spawn.z;this.yaw=spawn.yaw;this.actorYaw=spawn.yaw;this.third=true;this.spawn={x:this.x,z:this.z,yaw:this.yaw};
const driveRoads=data.roads.filter(r=>roadAllowsCars(r)&&length(r.points)>20).sort((a,b)=>nearPath([this.x,this.z],a.points)-nearPath([this.x,this.z],b.points));
this.refreshLocalActors(driveRoads);
const cp=this.findSafePoint(driveRoads.length?driveRoads:[spawnRoad],true,[this.x,this.z]);this.car={x:cp.x,z:cp.z,yaw:cp.yaw};this.carSpawn={...this.car};
this.initTraffic();
missions.splice(0,missions.length);const chosen=new Set<number>();for(const [index,needle] of ['adalar','ismet','köprübaşı','iki eylül'].entries()){const match=named.find(r=>r.name.toLocaleLowerCase('tr').includes(needle)&&!chosen.has(r.id))||named.filter(r=>!chosen.has(r.id))[index*3]||spawnRoad;chosen.add(match.id);let p=sample(match.points,length(match.points)/2);for(let d=3;d<length(match.points);d+=3){const candidate=sample(match.points,d);if(!this.collides(candidate.x,candidate.z)){p=candidate;break}}missions.push({name:match.name+' vericisi',district:match.name.toLocaleUpperCase('tr'),x:p.x,z:p.z});}
}
actorAnchor?:P;
/** Traffic and pedestrians only live around the player, so follow them as they travel. */
restreamActors(){if(!this.actorAnchor||Math.hypot(this.x-this.actorAnchor[0],this.z-this.actorAnchor[1])<120)return;this.refreshLocalActors();this.traffic=(this.traffic||[]).filter(c=>Math.hypot(c.x-this.x,c.z-this.z)<250);this.spawnTraffic(70);}
refreshLocalActors(driveRoads?:Path[]){const data=this.mapData;this.actorAnchor=[this.x,this.z];
// Quick spatial prefilter avoids sorting all 12k+ roads on large province maps.
const nearBox=(roads:Path[])=>{const local=roads.filter(r=>r.points.some(p=>Math.abs(p[0]-this.x)<480&&Math.abs(p[1]-this.z)<480));return local.length>=12?local:roads;};
const nearestFirst=(roads:Path[])=>nearBox(roads).map(road=>({road,d:nearPath([this.x,this.z],road.points)})).sort((a,b)=>a.d-b.d).map(e=>e.road);
const dr=driveRoads||nearestFirst(data.roads.filter(r=>roadAllowsCars(r)&&length(r.points)>20));const byName=new Map<string,Path[]>();for(const r of dr.slice(0,60)){if(r.width<5)continue;const key=carDirection(r)?String(r.id):(r.name||String(r.id));const list=byName.get(key)||[];list.push(r);byName.set(key,list);}const joinedTraffic:Path[]=[];for(const [,group] of byName){if(group.length===1){joinedTraffic.push(group[0]);continue;}const merged=joinLines(group.map(r=>r.points));merged.forEach((pts,idx)=>joinedTraffic.push({...group[0],id:group[0].id*100+idx,points:pts}));}this.trafficRoads=nearestFirst(joinedTraffic).slice(0,12);this.walkRoads=nearestFirst(data.roads.filter(r=>(r.type==="pedestrian"||r.type==="footway"||r.name)&&length(r.points)>12)).slice(0,30);}
teleportTo(lat:number,lon:number,label:string){const [tx,tz]=project(lat,lon),b=this.mapData.bounds;if(tx<b[0]+5||tx>b[2]-5||tz<b[1]+5||tz>b[3]-5){this.notice('Bu bölge yüklü harita sınırının dışında.');return false;}const nearbyRoads=this.mapData.roads.filter(r=>length(r.points)>10).sort((a,p)=>nearPath([tx,tz],a.points)-nearPath([tx,tz],p.points));const driveRoads=nearbyRoads.filter(r=>roadAllowsCars(r));try{const spot=this.findSafePoint(nearbyRoads,false,[tx,tz]);this.cancelActivities(false);this.driving=false;this.onTram=false;this.gondolaTime=undefined;this.activeGondola=undefined;this.tramStopRequested=false;this.third=true;this.x=spot.x;this.z=spot.z;this.speed=0;const lookYaw=Math.hypot(tx-spot.x,tz-spot.z)>3?Math.atan2(tx-spot.x,-(tz-spot.z)):spot.yaw;this.yaw=lookYaw;this.actorYaw=lookYaw;try{const cp=this.findSafePoint(driveRoads.length?driveRoads:nearbyRoads,true,[this.x,this.z]);this.car={x:cp.x,z:cp.z,yaw:cp.yaw};}catch{/* Keep car at previous position if pedestrian-only park */}this.refreshLocalActors(driveRoads);this.initTraffic();this.refreshDestination();this.notice(label+' bölgesine geçildi.');return true;}catch{this.notice('Bu bölgede güvenli bir geçiş noktası bulunamadı.');return false;}}
routeToGuideStop(stop:GuideStop){const placed=this.three?.tasteStops?.placed.find(p=>p.stop.id===stop.id);const [gx,gz]=placed?[placed.frontX,placed.frontZ]:project(stop.lat,stop.lon);return this.setDestination({id:stop.poiId,x:gx,z:gz,name:stop.name,type:stop.category==='Gezi'?'attraction':'restaurant'});}
goToGuideStop(stop:GuideStop){this.cancelActivities(false);const placed=this.three?.tasteStops?.placed.find(p=>p.stop.id===stop.id);if(placed){const ox=Math.sin(placed.yaw),oz=Math.cos(placed.yaw);const candidates:[number,number][]=stop.sight?[[placed.frontX,placed.frontZ]]:[[placed.x+ox*5.2,placed.z+oz*5.2],[placed.x+ox*6.8,placed.z+oz*6.8],[placed.frontX,placed.frontZ]];for(const [cx,cz] of candidates){if(!this.staticCollides(cx,cz,.45)){this.driving=false;this.onTram=false;this.gondolaTime=undefined;this.activeGondola=undefined;this.tramStopRequested=false;this.third=true;this.x=cx;this.z=cz;this.speed=0;const view=stop.id==='gondol'?gondolaPose():placed;const look=Math.atan2(view.x-cx,-(view.z-cz));this.yaw=look;this.actorYaw=look;const driveRoads=this.mapData.roads.filter(r=>!['pedestrian','footway','path','steps','cycleway'].includes(r.type)&&length(r.points)>20).sort((a,b)=>nearPath([cx,cz],a.points)-nearPath([cx,cz],b.points));try{const cp=this.findSafePoint(driveRoads,true,[cx,cz]);this.car={x:cp.x,z:cp.z,yaw:cp.yaw};}catch{/* Keep car */}this.refreshLocalActors(driveRoads);this.initTraffic();this.refreshDestination();this.notice('★ '+stop.name+' • '+stop.specialty);return true;}}}return this.teleportTo(stop.lat,stop.lon,stop.name);}
buildTramStops(){this.tramStops=[];const total=length(this.tramLine);if(total<45)return;const projectAlong=(px:number,pz:number)=>{let acc=0,bestD=Infinity,bestDist=0;for(let i=1;i<this.tramLine.length;i++){const a=this.tramLine[i-1],b=this.tramLine[i],len=distance(a,b);if(len<1e-4)continue;const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((px-a[0])*dx+(pz-a[1])*dz)/(dx*dx+dz*dz)));const cx=a[0]+dx*t,cz=a[1]+dz*t,d=Math.hypot(px-cx,pz-cz);if(d<bestD){bestD=d;bestDist=acc+len*t;}acc+=len;}return {dist:bestDist,offset:bestD};};
const raw:TramStop[]=[];for(const st of this.mapData.stops||[]){const proj=projectAlong(st.x,st.z);if(proj.offset<28){const clamped=Math.max(14,Math.min(total-14,proj.dist)),pt=sample(this.tramLine,clamped);raw.push({name:st.name,distance:clamped,x:pt.x,z:pt.z});}}
raw.sort((a,b)=>a.distance-b.distance);for(const st of raw){if(!this.tramStops.some(e=>Math.abs(e.distance-st.distance)<45))this.tramStops.push(st);}
if(this.tramStops.length<2&&total>=80){const step=Math.min(220,Math.max(60,total/4));const named=this.mapData.roads.filter(r=>r.name);let idx=1;for(let d=22;d<=total-22;d+=step){const pt=sample(this.tramLine,d);let label='ESTRAM Durağı '+idx;let best=45;for(const r of named){const rd=nearPath([pt.x,pt.z],r.points);if(rd<best){best=rd;label=r.name;}}this.tramStops.push({name:label,distance:d,x:pt.x,z:pt.z});idx++;}}
}
selectTramLineNearPoint(px:number,pz:number){const best=(this.allTramLines.length?this.allTramLines:joinLines(this.mapData.trams.map(t=>t.points)).filter(l=>length(l)>60)).slice().sort((a,b)=>nearPath([px,pz],a)-nearPath([px,pz],b))[0];if(!best||best===this.tramLine)return false;this.tramLine=best;this.tramCache=undefined;this.buildTramStops();this.tramDistance=0;this.tramDirection=1;this.tramSpeed=0;this.tramStopTimer=0;this.tramAtStop=null;this.lastTramStopDist=-999;return true;}
selectTramLineNear(lat:number,lon:number){const [tx,tz]=project(lat,lon);const best=(this.allTramLines.length?this.allTramLines:joinLines(this.mapData.trams.map(t=>t.points)).filter(l=>length(l)>120)).slice().sort((a,b)=>nearPath([tx,tz],a)-nearPath([tx,tz],b))[0];if(!best)return false;this.tramLine=best;this.tramCache=undefined;this.buildTramStops();this.tramDistance=0;this.tramDirection=1;this.tramSpeed=0;this.tramStopTimer=0;this.tramAtStop=null;this.lastTramStopDist=-999;return true;}
nearestTramCar(){const bodies=this.tramBodiesAt();let best:VehicleBody|null=null,dist=Infinity;for(const b of bodies){const d=Math.hypot(b.x-this.x,b.z-this.z);if(d<dist){dist=d;best=b;}}return best?{car:best,dist}:null;}
nearestTramStopToPlayer(){
  let best:TramStop|null=null,dist=Infinity;
  // Check ALL real citywide ESTRAM stops first so we always find the true nearest stop across every line
  for(const st of this.mapData.stops||[]){
    const d=Math.hypot(st.x-this.x,st.z-this.z);
    if(d<dist){dist=d;best={name:st.name,distance:0,x:st.x,z:st.z};}
  }
  for(const st of this.tramStops||[]){
    const d=Math.hypot(st.x-this.x,st.z-this.z);
    if(d<dist){dist=d;best=st;}
  }
  return best?{stop:best,dist}:null;
}
nextTramStop(){const stops=this.tramStops||[];if(!stops.length)return null;const center=this.tramDistance+11.2,dir=this.tramDirection||1;const ahead=stops.filter(s=>dir>0?s.distance>=center-2:s.distance<=center+2).sort((a,b)=>dir>0?a.distance-b.distance:b.distance-a.distance);const target=ahead[0]||(dir>0?stops[stops.length-1]:stops[0]);return {name:target.name,distance:Math.max(0,Math.round(Math.abs(target.distance-center)))};}
boardTram(){const bodies=this.tramBodiesAt();if(!bodies.length)return false;const mid=bodies[2]||bodies[0];this.onTram=true;this.driving=false;this.third=true;this.tramStopRequested=false;this.x=mid.x;this.z=mid.z;this.speed=this.tramSpeed||0;const heading=mid.yaw+(this.tramDirection<0?Math.PI:0);this.yaw=heading;this.actorYaw=heading;this.notice('ESTRAM tramvayına bindin • Duraklarda E ile in · C kamera · W hızlan');return true;}
tramAction(){
  if(this.driving||this.onTram)return;
  const tram=this.nearestTramCar();
  if(tram&&tram.dist<boardingRadius){this.boardTram();return;}
  const nearest=this.nearestTramStopToPlayer();
  if(!nearest){this.notice('Bu haritada etkin tramvay durağı bulunamadı.');return;}
  const {stop,dist}=nearest;
  if(dist<stopRadius){
    this.selectTramLineNearPoint(stop.x,stop.z);
    const activeStop=(this.tramStops||[]).slice().sort((a,b)=>Math.hypot(a.x-stop.x,a.z-stop.z)-Math.hypot(b.x-stop.x,b.z-stop.z))[0]||stop;
    this.callTramToStop(activeStop);
    return;
  }
  if(this.challengeRunning()){this.notice(stop.name+' · '+Math.round(dist)+' m');return;}
  this.selectTramLineNearPoint(stop.x,stop.z);
  this.setDestination({id:-2600000-Math.abs(Math.round(stop.x+stop.z)),name:'ESTRAM · '+stop.name,type:'tram_stop',x:stop.x,z:stop.z});
}
callTramToStop(stop:TramStop){const total=length(this.tramLine);if(total<35)return false;const maxBase=Math.max(0,total-22.4);const targetBase=Math.max(0,Math.min(maxBase,stop.distance-11.2));const dir=targetBase>=this.tramDistance?1:-1;const approach=Math.max(0,Math.min(maxBase,targetBase-dir*22));this.tramDistance=approach;this.tramDirection=targetBase>=approach?1:-1;this.tramStopTimer=0;this.tramAtStop=null;this.lastTramStopDist=-999;this.notice('ESTRAM tramvayı '+stop.name+' durağına yaklaşıyor…');return true;}
leaveTram(){const bodies=this.tramBodiesAt();const mid=bodies[2]||bodies[0];const center=this.tramDistance+11.2;const nearStop=this.tramAtStop||(this.tramStops||[]).find(s=>Math.abs(s.distance-center)<22)||null;if(!nearStop){this.tramStopRequested=true;const nxt=this.nextTramStop();this.notice('DURACAK TALEBİ • Sonraki durakta'+(nxt?' ('+nxt.name+')':'')+' inebilirsin.');return false;}if(mid){const a=mid.yaw;const candidates:[number,number][]=[[Math.cos(a)*2.55,Math.sin(a)*2.55],[-Math.cos(a)*2.55,-Math.sin(a)*2.55],[Math.cos(a)*3.4,Math.sin(a)*3.4],[-Math.cos(a)*3.4,-Math.sin(a)*3.4],[Math.cos(a)*4.4,Math.sin(a)*4.4],[-Math.cos(a)*4.4,-Math.sin(a)*4.4]];for(const [dx,dz] of candidates){const px=mid.x+dx,pz=mid.z+dz;if(!this.staticCollides(px,pz,.4)){this.onTram=false;this.tramStopRequested=false;this.x=px;this.z=pz;this.speed=0;this.third=true;this.actorYaw=this.yaw;this.notice('★ '+nearStop.name+' durağında indin.');return true;}}}this.tramStopRequested=false;this.notice('Burada inecek boş yer yok. Sonraki durakta tekrar dene.');return false;}
checkGuideVisits(){const stops=this.three?.tasteStops?.placed;if(!stops)return;this.visitedGuides??=new Set();for(const p of stops){if(this.visitedGuides.has(p.stop.id))continue;if(Math.hypot(this.x-p.frontX,this.z-p.frontZ)<14){this.visitedGuides.add(p.stop.id);this.saveProgress();this.notice('★ '+p.stop.name+' ziyaret edildi! • '+p.stop.specialty);}}}
spatialMap(){if(!this.spatial||this.spatial.data!==this.mapData)this.spatial=sharedSpatial(this.mapData);return this.spatial;}
groundOffset(x:number,z:number){return terrainSampler(this.mapData)(x,z)+(this.spatialMap().bridgeAt(x,z,-1.5)?.18:0);}
walkingGroundOffset(x:number,z:number){
  const ground=this.groundOffset(x,z), step=stairHeight(x,z);
  return step>0?Math.max(ground,terrainSampler(this.mapData)(stairs.x,stairs.z)+step):ground;
}
carBody(x=this.car.x,z=this.car.z,yaw=this.car.yaw):VehicleBody{return {x,z,yaw,width:2.55,length:this.carModel==='esbus'?8.12:5};}
bodyStaticBlocked(body:VehicleBody){const r=body.width/2,span=Math.max(0,body.length/2-r),sx=Math.sin(body.yaw),cz=-Math.cos(body.yaw);for(const k of [-span,0,span]){if(this.staticCollides(body.x+sx*k,body.z+cz*k,r))return true;}return false;}
private tramCache?: {line:P[]; base:number; bodies:VehicleBody[]};
private forecasts=new WeakMap<VehicleBody,{at:number;blocked:boolean}>();
tramBodiesAt(base=this.tramDistance||0):VehicleBody[]{if(!this.tramLine?.length)return [];if(this.tramCache?.line===this.tramLine&&this.tramCache.base===base)return this.tramCache.bodies;const path=measurePath(this.tramLine),total=path.length;if(total<35)return [];const bodies=Array.from({length:5},(_,j)=>{const p=path.sample(Math.max(0,Math.min(total,base+j*5.6)));return {...p,width:2.4,length:5.4};});this.tramCache={line:this.tramLine,base,bodies};return bodies;}
trafficPose(road:Path,progress:number,direction:number){const p=measurePath(road.points).sample(progress),yaw=p.yaw+(direction<0?Math.PI:0),offset=this.isMuseumCarriageway(road)?road.width/3:Math.min(1.45,Math.max(0,road.width/2-1.4));return {x:p.x+Math.cos(yaw)*offset,z:p.z+Math.sin(yaw)*offset,yaw,width:2.55,length:5};}
pedestrians(){if(this.pedCache?.clock===this.clock&&this.pedCache.roads===this.walkRoads)return this.pedCache.items;const out:{x:number;z:number;yaw:number;color:V3;phase:number;deck?:number}[]=[];
// Keep both turnarounds beside the railings and away from the entrances.
const bridge=this.ikiEylul;
if(bridge&&Math.abs(this.x+76)<145&&Math.abs(this.z+25)<145){
  const path=measurePath(bridge.points),inset=5,span=path.length-2*inset;
  const coats:V3[]=[[.04,.32,.31],[.85,.47,.075],[.52,.17,.08],[.52,.035,.055],[.74,.72,.63],[.04,.09,.19]];
  for(let i=0;i<8;i++){
    const side=i<4?-1:1,speed=side<0?1.19:1.36;
    const d=(this.clock*speed+(i%4)*span/2+(side<0?0:3.5))%(2*span);
    const back=d>span,along=back?2*span-d:d;
    const p=path.sample(inset+along);
    const turn=Math.min(1,along,span-along);
    const offset=side*(1.72+(back ? .28 : -.28)*turn);
    const x=p.x+Math.cos(p.yaw)*offset,z=p.z+Math.sin(p.yaw)*offset;
    if((x-this.x)**2+(z-this.z)**2<14400)
      out.push({x,z,yaw:p.yaw+(back?Math.PI:0),deck:.24,color:coats[i%6],phase:(this.clock*speed/1.4+i*.37)*Math.PI/3});
  }
}
const walks=(this.walkRoads||[]).slice(0,18);walks.forEach(road=>{if(road===bridge)return;const path=measurePath(road.points),len=path.length;if(len<1)return;const count=road.type==='pedestrian'?Math.min(7,Math.ceil(len/17)):
  ['primary','secondary','tertiary','footway'].includes(road.type)?Math.min(5,Math.ceil(len/44)):1;
for(let j=0;j<count;j++){
const key=Math.abs(road.id)%97,seed=key+7*j;
const d=(this.clock*(.84+seed%6*.093)+key*17+(j%2?len:0)+len*j/count)%(len*2),p=path.sample(d>len?len*2-d:d);const offset=((key+j)%2?1:-1)*(road.type==='pedestrian'?Math.max(.7,road.width*.39-(seed%3)*.55):['footway','path'].includes(road.type)?.55:road.width/2+.7);const x=p.x+Math.cos(p.yaw)*offset,z=p.z+Math.sin(p.yaw)*offset;if(Math.hypot(x-this.x,z-this.z)<120&&!this.spatialMap().nearRail(x,z,1.65)&&!this.blockedBuilding(x,z,.3)&&(road.bridge||!this.spatialMap().inWater(x,z,.25)))out.push({x,z,yaw:p.yaw+(d>len?Math.PI:0),color:([[.45,.05,.08],[.07,.18,.27],[.1,.21,.14],[.65,.32,.08],[.23,.11,.29],[.49,.4,.32]] as V3[])[seed%6],phase:this.clock+seed});}});this.pedCache={clock:this.clock,roads:this.walkRoads,items:out};return out;}
movingObstacles(){return [...(this.traffic||[]),...this.tramBodiesAt(),...this.pedestrians().map(p=>({x:p.x,z:p.z,yaw:0,width:.65,length:.65}))];}
bodyBlocked(body:VehicleBody,ignore=-1){if(this.bodyStaticBlocked(body))return true;if(vehiclesOverlap(body,this.carBody()))return true;if(!this.driving&&vehiclesOverlap(body,{x:this.x,z:this.z,yaw:0,width:.85,length:.85}))return true;return (this.traffic||[]).some(c=>c.id!==ignore&&vehiclesOverlap(body,c))||this.tramBodiesAt().some(t=>vehiclesOverlap(body,t))||this.pedestrians().some(p=>Math.abs(p.x-body.x)<body.length+1&&Math.abs(p.z-body.z)<body.length+1&&vehiclesOverlap(body,{x:p.x,z:p.z,yaw:0,width:.65,length:.65}));}
playerBodyBlocked(body:VehicleBody){return this.bodyStaticBlocked(body)||this.movingObstacles().some(other=>vehiclesOverlap(body,other));}
initTraffic(){this.traffic=[];this.tramDistance=0;this.tramDirection=1;this.tramSpeed=0;this.tramStopTimer=0;this.tramAtStop=null;this.lastTramStopDist=-999;
if(this.ikiEylul&&nearPath([-72.715,-21.315],this.tramLine)<.5){
  const center=this.nearestTrafficProgress({points:this.tramLine},-72.715,-21.315);
  this.tramDistance=Math.max(0,Math.min(length(this.tramLine)-22.4,center-20));
}
this.spawnTraffic(0);}
spawnTraffic(minPlayerDistance:number){const used=new Set(this.traffic.map(c=>c.road.id)),ids=new Set(this.traffic.map(c=>c.id));let id=0;for(const road of this.trafficRoads){if(this.traffic.length>=11)break;if(used.has(road.id)||road.width<5)continue;const len=measurePath(road.points).length;if(len<35)continue;used.add(road.id);const oneWay=carDirection(road),anchor=this.nearestTrafficProgress(road);
// Project a Cycles start pose onto a legal lane, then let live collision logic take over.
const seed=this.ikiEylul?trafficSeeds.find(([x,z])=>
  (x-this.x)**2+(z-this.z)**2<62500&&nearPath([x,z],road.points)<2):undefined;
for(let attempt=seed?-1:0;attempt<5;attempt++){
  const start=attempt===-1?seed:undefined;
  const at=start?this.nearestTrafficProgress(road,start[0],start[1]):anchor;
  const direction=oneWay||(start?Math.sign(Math.cos(measurePath(road.points).sample(at).yaw-start[2])):0)||(attempt%2?-1:1);
  const gap=[55,-38,90,-95,135][attempt];
  const progress=Math.max(6,Math.min(len-6,start?at:anchor-direction*gap));
  if(oneWay&&(direction===1?len-progress:progress)<12)continue;
  const pose=this.trafficPose(road,progress,direction);const away=Math.hypot(pose.x-this.x,pose.z-this.z);if(away<minPlayerDistance||away>=250||this.bodyBlocked(pose))continue;
// Ids are reused so the renderer's car pool stays bounded and colours stay stable.
while(ids.has(id))id++;ids.add(id);this.traffic.push({...pose,id,road,progress,direction,speed:0,cruise:start?.[3]??(4+id%3),color:id%3===0?[.45,.06,.08]:id%3===1?[.12,.29,.38]:[.65,.7,.68]});break;}}}
updateTraffic(dt:number){
const trackLength=measurePath(this.tramLine).length;if(trackLength>35){const maxBase=Math.max(0,trackLength-22.4);if(this.tramStopTimer>0){this.tramStopTimer=Math.max(0,this.tramStopTimer-dt);this.tramSpeed=0;if(this.tramStopTimer===0){this.tramAtStop=null;this.tramStopRequested=false;}}else{const center=this.tramDistance+11.2;const hitStop=(this.tramStops||[]).find(s=>Math.abs(s.distance-center)<2.2&&Math.abs(s.distance-this.lastTramStopDist)>15);if(hitStop){this.tramAtStop=hitStop;this.lastTramStopDist=hitStop.distance;this.tramStopTimer=this.onTram?7:4.2;this.tramSpeed=0;if(this.onTram)this.notice('★ '+hitStop.name+' durağı • İnmek için E’ye bas.');}else{const boost=this.onTram&&(this.keys?.has('w')||this.keys?.has('arrowup'));const cruise=boost?13.5:6.8;const nearStop=(this.tramStops||[]).find(s=>{const delta=(s.distance-center)*this.tramDirection;return delta>0&&delta<20&&Math.abs(s.distance-this.lastTramStopDist)>15;});const spd=nearStop?Math.max(2.4,cruise*(Math.abs(nearStop.distance-center)/20)):cruise;let next=this.tramDistance+this.tramDirection*spd*dt,dir=this.tramDirection;if(next<=0){next=0;dir=1;this.lastTramStopDist=-999;}if(next>=maxBase){next=maxBase;dir=-1;this.lastTramStopDist=-999;}const from=this.tramBodiesAt(),to=this.tramBodiesAt(next);const obstacles=[this.carBody(),...(this.traffic||[]),...(!this.driving&&!this.onTram?[{x:this.x,z:this.z,yaw:0,width:.85,length:.85}]:[])];if(!to.some((body,i)=>vehicleMotionBlocked(from[i],body,p=>obstacles.some(o=>vehiclesOverlap(p,o))))){this.tramDistance=next;this.tramDirection=dir;this.tramSpeed=spd;}else{this.tramSpeed=0;}}}}
for(const car of this.traffic||[]){const total=measurePath(car.road.points).length;let direction=car.direction;const nearEnd=(direction>0&&car.progress>=total-4)||(direction<0&&car.progress<=4);const ahead=Math.max(0,Math.min(total,car.progress+direction*(car.speed*.8+5)));
// Spread predictive braking across frames. Actual motion still checks every 18 cm.
this.forecasts??=new WeakMap();
let forecast=this.forecasts.get(car);
if(!forecast||this.clock>=forecast.at){
  const aheadPose=this.trafficPose(car.road,ahead,direction);
  forecast={at:this.clock+.115+(car.id%5)*.009,blocked:vehicleMotionBlocked(car,aheadPose,p=>this.bodyBlocked(p,car.id),.72)};
  this.forecasts.set(car,forecast);
}
const blockedAhead=forecast.blocked;const desired=blockedAhead||nearEnd?0:car.cruise;car.speed=desired<car.speed?Math.max(0,car.speed-16*dt):Math.min(desired,car.speed+3*dt);let progress=car.progress+direction*car.speed*dt;if(nearEnd&&car.speed<.6){if(carDirection(car.road)){this.traffic=this.traffic.filter(active=>active!==car);this.spawnTraffic(70);continue;}const nextDir=-direction,nextProg=Math.max(2,Math.min(total-2,progress)),turnPose=this.trafficPose(car.road,nextProg,nextDir);if(!this.bodyBlocked(turnPose,car.id)){this.forecasts.delete(car);Object.assign(car,turnPose,{progress:nextProg,direction:nextDir,speed:0});}else{car.speed=0;}continue;}if(progress<2){progress=2;car.speed=0;}if(progress>total-2){progress=total-2;car.speed=0;}const pose=this.trafficPose(car.road,progress,direction);if(vehicleMotionBlocked(car,pose,p=>this.bodyBlocked(p,car.id))){car.speed=0;continue;}Object.assign(car,pose,{progress,direction});}
}
leaveCar(){const a=this.car.yaw,candidates:[[number,number],[number,number],[number,number],[number,number]]=[[Math.cos(a)*3.1,Math.sin(a)*3.1],[-Math.cos(a)*3.1,-Math.sin(a)*3.1],[Math.sin(a)*5,-Math.cos(a)*5],[-Math.sin(a)*5,Math.cos(a)*5]];this.driving=false;for(const [dx,dz] of candidates){const x=this.car.x+dx,z=this.car.z+dz;if(!this.collides(x,z)){this.x=x;this.z=z;this.speed=0;this.third=true;this.actorYaw=this.yaw;this.notice('Yaya modundasın.');return;}}this.driving=true;this.notice('İnmek için boş bir alana geç.');}
findSafePoint(roads:Path[],vehicle=false,anchor:P=[this.x,this.z]){const previous=this.driving;this.driving=vehicle;let best:{x:number;z:number;yaw:number}|null=null,score=Infinity;try{for(const road of roads.slice(0,16)){const len=length(road.points);for(let d=1;d<len;d+=Math.max(2,len/45)){const p=sample(road.points,d),v=Math.hypot(p.x-anchor[0],p.z-anchor[1]);if(v<score&&(!vehicle||Math.hypot(p.x-this.x,p.z-this.z)>5)&&!this.collides(p.x,p.z)){score=v;best=p;}}}if(!best)throw Error(vehicle?'Araç için güvenli yol noktası bulunamadı.':'İnsan karakteri için güvenli başlangıç noktası bulunamadı.');return best;}finally{this.driving=previous;}}
blockedBuilding(x:number,z:number,r:number,minHeight=0){return this.spatialMap().blockedBuilding(x,z,r,minHeight);}
nearbyPlace(radius=16){let result:POI|undefined,best=radius;for(const poi of this.spatialMap().places.query(this.x,this.z,radius)){const d=Math.hypot(poi.x-this.x,poi.z-this.z);if(d<best){best=d;result=poi;}}return result;}
setDestination(poi:POI){const route=findStreetRoute(this.mapData,[this.x,this.z],[poi.x,poi.z],this.driving);if(!route){this.notice('Bu konuma bağlı bir sokak rotası bulunamadı. Başka bir noktadan veya yaya olarak dene.');return false;}this.cancelActivities(false);this.destination={poi,point:route.access,route:route.points,meters:route.meters,mode:this.driving?'Araç':'Yaya'};this.notice(poi.name+' • '+route.meters+' m '+(this.driving?'araç':'yaya')+' rotası hazır.');return true;}
cancelDestination(){this.destination=null;this.notice('Seçili rota kaldırıldı.');}
refreshDestination(){if(!this.destination)return;const poi=this.destination.poi;if(!this.setDestination(poi))this.destination=null;}
visitDestination(){if(!this.destination||Math.hypot(this.x-this.destination.point[0],this.z-this.destination.point[1])>7||this.driving&&Math.abs(this.speed)>3)return;const name=this.destination.poi.name,id=this.destination.poi.id;this.discovered??=new Set();const isNew=!this.discovered.has(id);this.discovered.add(id);this.saveProgress();this.destination=null;this.notice(name+' yakınına ulaştın.'+(isNew?' • +100 keşif puanı':''));}
explorationState(){const d=this.destination;return {target:d?{id:d.poi.id,name:d.poi.name,x:d.point[0],z:d.point[1],distance:Math.round(Math.hypot(this.x-d.point[0],this.z-d.point[1])),route:d.route,mode:d.mode}:undefined,discovered:[...(this.discovered||[])],nearby:!this.driving?this.nearbyPlace():undefined};}
raceActive(){return this.race?.state.phase==='running'||this.race?.state.phase==='countdown';}
challengeRunning(){return this.raceActive();}
driverState(){return {x:this.x,z:this.z,speed:this.speed,driving:this.driving};}
activityState():ActivityState{return {race:this.race?{...this.race.state}:undefined};}
startRace(long=false){if(!this.driving||this.onTram){this.notice('Yarış için önce sarı araca bin.');return false;}try{const track=createSprint(this.mapData,[this.x,this.z],long);this.race=new RaceSession(track,[this.x,this.z]);this.destination=null;this.speed=0;this.notice(track.name+' • '+track.meters+' m • Yarış başlıyor.');return true;}catch(e){this.notice((e as Error).message);return false;}}
cancelActivities(notify=true){this.race=null;if(notify)this.notice('Serbest dolaşıma döndün.');}
recordImpact(speed:number){this.race?.collision(speed);}
updateActivities(dt:number){this.race?.update(dt,this.driverState());}
raceGate(){if(!this.raceActive()||!this.race?.state.next)return undefined;const [x,z]=this.race.state.next,points=this.race.track.points;let yaw=0,best=Infinity;for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],d=segmentDistance([x,z],a,b);if(d<best){best=d;yaw=Math.atan2(b[0]-a[0],-(b[1]-a[1]));}}return {x,z,y:this.groundOffset(x,z),yaw,index:this.race.state.checkpoint+1,total:this.race.state.total};}
loadProgress(){try{const saved=JSON.parse(localStorage.getItem('eskisehir-progress')||'{}');this.mission=Math.max(0,Math.min(4,Math.trunc(Number(saved.mission))||0));if(Array.isArray(saved.discovered))this.discovered=new Set<number>(saved.discovered.filter((v:unknown)=>typeof v==='number'));if(Array.isArray(saved.visited))this.visitedGuides=new Set<string>(saved.visited.filter((v:unknown)=>typeof v==='string'));}catch{/* Browser storage is optional. */}}
saveProgress(){try{localStorage.setItem('eskisehir-progress',JSON.stringify({mission:this.mission,discovered:[...(this.discovered||[])],visited:[...(this.visitedGuides||[])]}));}catch{/* Browser storage is optional. */}}
resetProgress(){this.mission=0;this.discovered=new Set();this.visitedGuides=new Set();this.saveProgress();this.notice('İlerleme sıfırlandı.');}
notice(s:string){this.message=s;this.messageUntil=this.clock+4;}
bindEvents(){const listen=(target:EventTarget,name:string,fn:EventListener)=>{target.addEventListener(name,fn);this.cleanup.push(()=>target.removeEventListener(name,fn))};
listen(window,'keydown',((ev:KeyboardEvent)=>{if((ev.target as HTMLElement).matches('input,textarea'))return;const k=ev.key.toLowerCase();if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k))ev.preventDefault();this.keys.add(k);if(!ev.repeat)this.action(k)}) as EventListener);
listen(window,'keyup',((e:KeyboardEvent)=>{this.keys.delete(e.key.toLowerCase())}) as EventListener);listen(window,'blur',()=>{this.keys.clear();this.drag=false});
let lookPointer:number|undefined;
listen(this.canvas,'pointerdown',((e:PointerEvent)=>{
  if(this.paused||this.drag)return;
  lookPointer=e.pointerId;this.drag=true;this.lastPointer=[e.clientX,e.clientY];this.canvas.setPointerCapture(e.pointerId)}) as EventListener);
const endLook=((e:PointerEvent)=>{if(e.pointerId===lookPointer){this.drag=false;lookPointer=undefined;}}) as EventListener;
for(const event of ['pointerup','pointercancel','lostpointercapture'])listen(this.canvas,event,endLook);
listen(this.canvas,'pointermove',((e:PointerEvent)=>{if(this.paused)return;const maxP=this.telescope?1.15:.55,scale=this.telescope?1/Math.max(1,this.telescopeZoom*.72):1;if(document.pointerLockElement===this.canvas){this.yaw+=e.movementX*.003*scale;this.pitch=Math.max(-.65,Math.min(maxP,this.pitch-e.movementY*.002*scale));}else if(this.drag&&lookPointer===e.pointerId){this.yaw+=(e.clientX-this.lastPointer[0])*.005*scale;this.pitch=Math.max(-.65,Math.min(maxP,this.pitch-(e.clientY-this.lastPointer[1])*.003*scale));this.lastPointer=[e.clientX,e.clientY];}}) as EventListener);
listen(this.canvas,'wheel',((e:WheelEvent)=>{if(!this.telescope||this.paused)return;e.preventDefault();const factor=e.deltaY>0?0.84:1.19;this.telescopeZoom=Math.max(2.0,Math.min(25.0,this.telescopeZoom*factor));}) as EventListener);
listen(this.canvas,'dblclick',()=>{Promise.resolve(this.canvas.requestPointerLock?.()).catch(()=>this.notice('Fareyi sürükleyerek de etrafa bakabilirsin.'))});
}
action(k:string){if(k==='h'||k==='escape'){if(document.pointerLockElement)document.exitPointerLock();this.onMenu();return}if(k==='m'){this.onMap();return}if(k==='i'||k==='ı'){if(document.pointerLockElement)document.exitPointerLock();this.onExplore();return;}if(k==='p'){if(document.pointerLockElement)document.exitPointerLock();this.onGuide();return;}if(k==='j'){if(document.pointerLockElement)document.exitPointerLock();this.onActivities();return;}if(this.paused&&!['q','b','l'].includes(k))return;
if(k==='f'&&this.ikiEylul){this.fishingAction();return;}
if(this.cast&&['e','y','k','o','u','t','v','r',' ','c'].includes(k))this.stopFishing();
if(k==='y'){
  if(this.cycling){this.dismount();return;}
  if(this.onTram||this.driving||this.onGondola||this.telescope||this.jump>0||this.raceActive())return;
  this.beforeRide=this.third;
  this.sledding=false;this.cycling=true;this.third=false;
  this.pitch=-.105;this.actorYaw=this.yaw;this.speed=0;
  this.notice('Bisiklet · W pedal · A/D yön · S fren · Y in');
  return;
}
if(this.cycling){
  if(k===' '||k==='c')return;
  if(['r','v','t','u','e','k','o'].includes(k))this.dismount();
}
if(k==='u'||(k==='e'&&(this.gondolaTime!==undefined||this.nearGondola()))){this.gondolaAction();return;}
if(this.gondolaTime!==undefined&&!['c','b','l','q','r'].includes(k))return;
if(k==='t'){this.tramAction();return;}
if(k==='e'){if(this.onTram){this.leaveTram();this.refreshDestination();return;}const p=missions[this.mission];if(p&&Math.hypot(this.x-p.x,this.z-p.z)<8&&Math.abs(this.speed)<3){this.mission++;this.saveProgress();this.notice(this.mission===4?'KIŞ ROTASI TAMAMLANDI • Eskişehir turu bitti.':'VERİCİ AKTİF • Sonraki sinyal haritada.');return}
if(this.driving){if(Math.abs(this.speed)>3){this.notice('İnmek için önce dur.');return}this.leaveCar();this.refreshDestination();}
else{const nearTram=this.nearestTramCar();if(nearTram&&nearTram.dist<boardingRadius){this.boardTram();return;}if(Math.hypot(this.x-this.car.x,this.z-this.car.z)<7){this.pickup=undefined;this.driving=true;this.third=true;this.x=this.car.x;this.z=this.car.z;this.speed=0;this.yaw=this.car.yaw;const cm=CAR_MODELS.find(m=>m.id===this.carModel)||CAR_MODELS[0];this.notice(cm.name+' • W/S gaz-fren • A/D direksiyon'+(this.carModel==='tofas'?' • C iç kamera':' • H menüden araç değiştir'));this.refreshDestination();return;}const nearStop=this.nearestTramStopToPlayer();if(nearStop&&nearStop.dist<stopRadius){this.callTramToStop(nearStop.stop);return;}const place=this.nearbyPlace();if(place){if(document.pointerLockElement)document.exitPointerLock();this.onExplore(place.id);}else this.notice('I ile yerleri, P ile lezzet duraklarını aç · Tramvaya veya araca yaklaş.');}}
if(k==='c'){this.third=!this.third;if(this.driving)this.notice(this.third?'Dış kamera':this.carModel==='tofas'?'Tofaş İç Kamera • A/D direksiyon, C ile çık':'1. Şahıs Sürüş Kamerası');}
if(k==='k'){
  if(this.driving||this.onTram){this.notice('Kızak için araçtan veya tramvaydan in.');return;}
  if(this.jump>0){this.notice('Kızağa binmek için yere in.');return;}
  this.sledding=!this.sledding;
  this.speed=0;
  if(this.sledding){this.third=true;this.jumpV=0;this.actorYaw=this.yaw;}
  this.notice(this.sledding?'Kızak • W ile it, A/D ile dön, S veya Space ile frenle.':'Kızağı bıraktın.');
  return;
}
if(k==='g'){this.cat=!this.cat;this.notice(this.cat?'Kedi eşlikçisi açıldı. Oyuncun insan karakteri.':'Kediyi yere bıraktın.');}
if(k==='pet'||k==='f')this.notice(this.cat?'Mırrr… Kedi seni sevdi. ♥':'Kedi eşlikçisi kapalı. G ile çağırabilirsin.');
if(k==='r'){this.cancelActivities(false);const carFree=!this.playerBodyBlocked(this.carBody(this.carSpawn.x,this.carSpawn.z,this.carSpawn.yaw));if(this.driving&&!carFree){this.notice('Başlangıç noktası şu an dolu, biraz bekle.');return;}this.x=this.spawn.x;this.z=this.spawn.z;if(carFree)this.car={...this.carSpawn};this.driving=false;this.onTram=false;this.gondolaTime=undefined;this.activeGondola=undefined;this.tramStopRequested=false;this.yaw=this.spawn.yaw;this.speed=0;this.notice('Başlangıç noktasına döndün.');}
if(k==='v'){this.callCar();return;}
if(k==='rescue'){this.cancelActivities(false);if(this.playerBodyBlocked(this.carBody(this.carSpawn.x,this.carSpawn.z,this.carSpawn.yaw))){this.notice('Araç başlangıç noktası şu an dolu.');return;}this.car={...this.carSpawn};if(this.driving){this.x=this.car.x;this.z=this.car.z;this.yaw=this.car.yaw;this.speed=0;}this.notice('Araç yola alındı.');}
if(k==='q'){this.quality=(this.quality+1)%3;this.notice('Grafik kalitesi: '+['DÜŞÜK','ORTA','YÜKSEK'][this.quality]);}
if(k==='l'){this.showLabels=!this.showLabels;this.notice(this.showLabels?'Yer ve dükkân etiketleri açık.':'Yer etiketleri gizlendi.');}
if(k==='n'){this.evening=!this.evening;if(!this.evening)this.telescope=false;this.notice(this.evening?'Akşam kış atmosferi açıldı · 21 Aralık En Uzun Gece':'Gündüz kış atmosferine dönüldü · 14:26');}
if(k==='o'){
  this.telescope=!this.telescope;
  if(this.telescope){
    this.evening=true;
    this.driving=false;this.onTram=false;this.sledding=false;this.third=false;this.speed=0;
    this.telescopeZoom=4.2;
    this.aimAtMoon();
    this.notice('Teleskop açık · Fareyle gökyüzünü tara, W/S veya tekerlekle yakınlaştır · O ile çık');
  }else{
    this.pitch=Math.min(.35,this.pitch);
    this.notice('Teleskop kapatıldı.');
  }
  return;
}
if(k===' '&&!this.driving&&!this.onTram&&!this.sledding&&this.jump===0)this.jumpV=4;
if(k==='b')this.toggleAudio();
}
toggleAudio(){this.audio=!this.audio;if(this.audio&&!this.ctx){try{this.ctx=new AudioContext();this.osc=this.ctx.createOscillator();this.gain=this.ctx.createGain();this.osc.type='sawtooth';this.osc.frequency.value=45;this.gain.gain.value=.008;this.osc.connect(this.gain);this.gain.connect(this.ctx.destination);this.osc.start();}catch{this.audio=false;this.notice('Ses bu tarayıcıda kullanılamıyor.')}}if(this.ctx?.state==='suspended')void this.ctx.resume();if(this.gain)this.gain.gain.value=this.audio?.008:0;}
staticCollides(x:number,z:number,r:number){return this.spatialMap().staticCollides(x,z,r);}
collides(x:number,z:number){
  if(this.driving)return this.playerBodyBlocked(this.carBody(x,z));
  if(this.sledding){
    const dx=Math.sin(this.actorYaw)*.5,dz=-Math.cos(this.actorYaw)*.5;
    if(this.staticCollides(x+dx,z+dz,.46)||this.staticCollides(x-dx,z-dz,.46))return true;
  }else if(this.staticCollides(x,z,.4))return true;
  const body=this.sledding?{x,z,yaw:this.actorYaw,width:1,length:1.85}:{x,z,yaw:0,width:.8,length:.8};
  return [this.carBody(),...this.movingObstacles()].some(other=>vehiclesOverlap(body,other));
}
update(dt:number){if(this.paused)return;
if(this.cycling&&(this.driving||this.third||this.onTram||this.onGondola||this.telescope||this.sledding)){
  this.cycling=false;this.bikeTurn=0;
}
if(this.driving||this.onTram)this.sledding=false;this.clock+=dt;const k=this.keys;const locked=this.race?.state.phase==='countdown';const up=!locked&&(k.has('w')||k.has('arrowup')),down=!locked&&(k.has('s')||k.has('arrowdown')),left=!locked&&(k.has('a')||k.has('arrowleft')),right=!locked&&(k.has('d')||k.has('arrowright'));
if(this.cast){
  const c=this.cast;
  if(!this.canFish()||up||down||left||right||this.x!==c.fromX||this.z!==c.fromZ)this.stopFishing();
  else if(c.release!==undefined&&this.clock-c.release>.75){
    this.notice(c.cm+' cm · Balığı Porsuk’a geri bıraktın.');
    this.stopFishing();
  }else if(c.hooked===undefined&&this.clock>c.bite+4){
    this.notice('Balık kaçtı. F ile yeniden dene.');
    this.stopFishing();
  }else{
    this.updateTraffic(dt);
    this.speed=0;
    return;
  }
}
if(this.gondolaTime!==undefined){
  if(this.gondolaManual){
    const accel=(up?5.4:down?-4.6:0);
    this.speed=(this.speed+accel*dt)*Math.pow(up||down?.88:.35,dt);
    this.speed=Math.max(-3.0,Math.min(6.4,this.speed));
    const turn=(right?1:0)-(left?1:0);
    if(turn){
      this.actorYaw+=turn*dt*1.35;
      this.yaw+=turn*dt*1.35;
    }
    const nx=this.x+Math.sin(this.actorYaw)*this.speed*dt;
    const nz=this.z-Math.cos(this.actorYaw)*this.speed*dt;
    const sp=this.spatialMap();
    const canSailAt=(px:number,pz:number)=>sp.inWater(px,pz,0)&&!sp.blockedBuilding(px,pz,.4);
    if(canSailAt(nx,nz)){this.x=nx;this.z=nz;}
    else if(canSailAt(nx,this.z)){this.x=nx;this.speed*=.75;}
    else if(canSailAt(this.x,nz)){this.z=nz;this.speed*=.75;}
    else{this.speed*=-.25;}
  }else{
    this.gondolaTime+=dt;
    const boat=gondolaPose(this.gondolaTime,this.activeGondola);
    if(boat.arrived){
      this.disembarkGondola();
      return;
    }else{
      this.x=boat.x;this.z=boat.z;this.speed=boat.speed;this.actorYaw=boat.yaw;
      const turn=(right?1:0)-(left?1:0);
      if(turn)this.yaw+=turn*dt*1.6;
      else if(!this.drag){
        const difference=Math.atan2(Math.sin(boat.yaw-this.yaw),Math.cos(boat.yaw-this.yaw));
        this.yaw+=difference*Math.min(1,dt*2);
      }
    }
  }
  this.restreamActors();
  this.updateTraffic(dt);
  this.checkGuideVisits();
  return;
}
if(this.onTram){this.updateTraffic(dt);const bodies=this.tramBodiesAt(),mid=bodies[2]||bodies[0];if(mid){this.x=mid.x;this.z=mid.z;this.speed=this.tramSpeed||0;const turn=(right?1:0)-(left?1:0);if(turn)this.yaw+=turn*dt*1.6;else if(!this.drag){const heading=mid.yaw+(this.tramDirection<0?Math.PI:0);const yd=Math.atan2(Math.sin(heading-this.yaw),Math.cos(heading-this.yaw));this.yaw+=yd*Math.min(1,dt*1.8);}this.actorYaw=this.yaw;}this.restreamActors();this.visitDestination();this.checkGuideVisits();this.updateActivities(dt);if(this.osc&&this.gain){this.osc.frequency.value=55+Math.abs(this.speed)*3;this.gain.gain.value=this.audio?.009:0;}return;}
if(this.sledding&&this.directingSled){
  this.restreamActors();
  this.updateTraffic(dt);
  return;
}
if(this.telescope){
  const zoomDir=(up?1:0)-(down?1:0);
  if(zoomDir)this.telescopeZoom=Math.max(2.0,Math.min(25.0,this.telescopeZoom*Math.pow(2.2,zoomDir*dt)));
  const pan=(right?1:0)-(left?1:0);
  if(pan){this.yaw+=pan*dt*(.45/Math.max(1,this.telescopeZoom*.55));this.actorYaw=this.yaw;}
  this.speed=0;
  this.restreamActors();
  this.updateTraffic(dt);
  return;
}
let nx=this.x,nz=this.z;const previousCarYaw=this.car.yaw;
if(this.driving){const bus=this.carModel==='esbus';this.speed+=(up?(bus?6:12):down?-17:0)*dt;this.speed*=Math.pow(k.has(' ')? .08:up||down?.96:.45,dt);this.speed=Math.max(-9,Math.min(bus?20:k.has('shift')?36:25,this.speed));this.car.yaw+=((right?1:0)-(left?1:0))*dt*Math.min(bus?.87:1.5,Math.abs(this.speed)*(bus?.085:.12))*Math.sign(this.speed||1);nx+=Math.sin(this.car.yaw)*this.speed*dt;nz-=Math.cos(this.car.yaw)*this.speed*dt;const yawDiff=Math.atan2(Math.sin(this.car.yaw-this.yaw),Math.cos(this.car.yaw-this.yaw));this.yaw+=yawDiff*Math.min(1,dt*2);}
else if(this.cycling){
  const dx=Math.sin(this.yaw)*2,dz=-Math.cos(this.yaw)*2;
  const grade=this.mapData.terrain?(this.groundOffset(this.x,this.z)-this.groundOffset(this.x+dx,this.z+dz))/2:0;
  this.speed=pedal(this.speed,dt,up,down||k.has(' '),grade);
  this.bikeTurn+=((Number(right)-Number(left))-this.bikeTurn)*(1-Math.exp(-9*dt));
  this.yaw+=this.bikeTurn*dt*(1.85-.075*this.speed);
  this.actorYaw=this.yaw;
  nx+=Math.sin(this.yaw)*this.speed*dt;
  nz-=Math.cos(this.yaw)*this.speed*dt;
}
else if(this.sledding){
  const braking=down||k.has(' ');
  const fdx=Math.sin(this.actorYaw)*1.6,fdz=-Math.cos(this.actorYaw)*1.6;
  const slopeDrop=this.mapData?.terrain?(this.groundOffset(this.x,this.z)-this.groundOffset(this.x+fdx,this.z+fdz))/1.6:0;
  const slopePush=Math.max(-3.2,Math.min(7.2,slopeDrop*25));
  this.speed=Math.max(0,Math.min(14,this.speed+(braking?-12.5:(up?5.2:-1.05)+slopePush)*dt));
  const turn=(right?1:0)-(left?1:0);
  this.yaw+=turn*dt*(.78+Math.min(this.speed*.09,.72));
  const yawDelta=Math.atan2(Math.sin(this.yaw-this.actorYaw),Math.cos(this.yaw-this.actorYaw));
  this.actorYaw+=yawDelta*Math.min(1,dt*(this.speed<.4?10:4.5));
  nx+=Math.sin(this.actorYaw)*this.speed*dt;
  nz-=Math.cos(this.actorYaw)*this.speed*dt;
}
else{const forward=(up?1:0)-(down?1:0),turn=(right?1:0)-(left?1:0),v=k.has('shift')?8:4;this.yaw+=turn*dt*1.9;this.actorYaw=this.yaw;nx+=Math.sin(this.yaw)*forward*v*dt;nz-=Math.cos(this.yaw)*forward*v*dt;this.speed=Math.abs(forward)*v;}
if(this.driving&&vehicleMotionBlocked(this.carBody(this.x,this.z,previousCarYaw),this.carBody(nx,nz),body=>this.playerBodyBlocked(body))){this.recordImpact(Math.abs(this.speed));this.car.yaw=previousCarYaw;this.speed=0;nx=this.x;nz=this.z;this.notice('Çarpışma • Önündeki alan kapalı.');}
const sx=this.x,sz=this.z,steps=Math.max(1,Math.ceil(Math.hypot(nx-sx,nz-sz)/.3));for(let step=1;step<=steps;step++){const tx=sx+(nx-sx)*step/steps,tz=sz+(nz-sz)*step/steps;if(!this.collides(tx,tz)){this.x=tx;this.z=tz;}else if(this.driving){this.recordImpact(Math.abs(this.speed));this.speed=0;this.notice('Çarpışma • Araç, bina veya kıyı sınırı.');break;}else if(this.sledding||this.cycling){this.speed=0;break;}else{if(!this.collides(tx,this.z))this.x=tx;if(!this.collides(this.x,tz))this.z=tz;break;}}
if(this.driving){this.wheelSpin=(this.wheelSpin||0)-(Math.hypot(this.x-sx,this.z-sz)*Math.sign(this.speed))/.435;this.car.x=this.x;this.car.z=this.z;}if(this.jumpV||this.jump){this.jumpV-=10*dt;this.jump=Math.max(0,this.jump+this.jumpV*dt);if(!this.jump)this.jumpV=0;}
this.restreamActors();
this.updateTraffic(dt);
this.visitDestination();
this.checkGuideVisits();
this.updateActivities(dt);
if(this.osc&&this.gain){this.osc.frequency.value=40+Math.abs(this.speed)*4;this.gain.gain.value=this.audio?(this.driving?.012:.002):0;}
}
setManualStep(on:boolean){
  if(this.manualStep===on)return;
  this.manualStep=on;
  this.report=0;
  if(on){cancelAnimationFrame(this.raf);this.raf=0;}
  else if(!this.disposed&&!this.raf){this.last=0;this.raf=requestAnimationFrame(n=>this.frame(n));}
}
stepSimulation(dt:number){
  if(this.disposed)return;
  for(const fn of [...this.stepHooks])fn(dt);
  this.simTimeMs+=dt*1000;
  this.renderStep(dt,this.simTimeMs);
}
frame(t:number){
  if(this.disposed||this.manualStep)return;
  try{this.drawFrame(t)}catch(error){
    console.error('Eskişehir render',error);
    this.onFrameError(error);
  }
}
private pausedFrame=0;
private drawFrame(t:number){
  if(this.paused&&this.pausedFrame&&t-this.pausedFrame<250){
    this.last=t;
    this.raf=requestAnimationFrame(n=>this.frame(n));
    return;
  }
  this.pausedFrame=this.paused?t:0;
  const elapsed=this.last?Math.max(0,(t-this.last)/1000):.016;
  const dt=Math.min(.05,elapsed);
  this.last=t;
  for(const fn of [...this.stepHooks])fn(dt);
  this.renderStep(dt,t);
  if(!this.manualStep)this.raf=requestAnimationFrame(n=>this.frame(n));
}
private renderStep(dt:number,t:number){this.update(dt);
let eye:V3,target:V3;const sy=Math.sin(this.yaw),cy=Math.cos(this.yaw),gy=this.driving||this.onTram||this.onGondola||this.sledding?this.groundOffset(this.x,this.z):this.walkingGroundOffset(this.x,this.z);
if(this.onTram){const bodies=this.tramBodiesAt(),front=bodies[this.tramDirection>0?4:0]||bodies[0];if(this.third){const back=14;eye=[this.x-sy*back,5.4+gy,this.z+cy*back];target=[this.x+sy*10,2.1+gy+this.pitch*10,this.z-cy*10];}else if(front){const h=front.yaw+(this.tramDirection<0?Math.PI:0),fx=Math.sin(h),fz=-Math.cos(h);eye=[front.x+fx*2.9,2.15,front.z+fz*2.9];target=[eye[0]+sy*18,eye[1]+this.pitch*15,eye[2]-cy*18];}else{eye=[this.x,2.2,this.z];target=[this.x+sy*15,2.2+this.pitch*15,this.z-cy*15];}}
else if(this.third){const back=this.driving?(this.carModel==='esbus'?11:6.65)+Math.min(1.15,Math.abs(this.speed)*.035):this.sledding?4.9:5;eye=[this.x-sy*back,(this.driving?(this.carModel==='esbus'?5:3.05):this.sledding?2.45:3.1+this.jump)+gy,this.z+cy*back];target=[this.x+sy*8,1.5+gy+this.pitch*10,this.z-cy*8];}
else if(this.driving){const sc=Math.sin(this.car.yaw),cc=Math.cos(this.car.yaw);eye=this.carModel==='esbus'?[this.x-.55*cc+3.2*sc,2.15+gy,this.z-.55*sc-3.2*cc]:[this.x-.38*cc-.08*sc,1.25+gy,this.z-.38*sc+.08*cc];target=[eye[0]+sy*15,eye[1]+this.pitch*15,eye[2]-cy*15];}
else if(this.telescope){eye=[this.x,32+gy,this.z];target=[this.x+sy*15,eye[1]+this.pitch*15,this.z-cy*15];}
else{eye=[this.x,(this.cycling?1.62:this.sledding?1.28:1.85)+this.jump+gy,this.z];target=[this.x+sy*15,eye[1]+this.pitch*15,this.z-cy*15];}
if(this.cast){
  eye=[this.x,1.65+gy,this.z];
  target=[this.cast.x,.16,this.cast.z];
}else if(this.third){const start:V3=[this.x,eye[1],this.z];for(let step=.15;step<=1;step+=.1){const cx=start[0]+(eye[0]-start[0])*step,cz=start[2]+(eye[2]-start[2])*step;if(this.blockedBuilding(cx,cz,.25,eye[1]-terrainSampler(this.mapData)(cx,cz)-.3)){eye=[start[0]+(eye[0]-start[0])*Math.max(.12,step-.12),eye[1],start[2]+(eye[2]-start[2])*Math.max(.12,step-.12)];break;}}}
if(this.three){
  const cx=this.x+Math.cos(this.yaw)*.7,cz=this.z+Math.sin(this.yaw)*.7;
  const cm=CAR_MODELS.find(m=>m.id===this.carModel)||CAR_MODELS[0];
  const cars:import('./ThreeRenderer').RenderCar[]=[{id:'player-'+this.carModel,x:this.car.x,y:this.groundOffset(this.car.x,this.car.z),z:this.car.z,yaw:this.car.yaw,color:cm.color,player:true,model:this.carModel,steering:this.driving?Number(this.keys.has('d')||this.keys.has('arrowright'))-Number(this.keys.has('a')||this.keys.has('arrowleft')):0,braking:this.driving&&(this.keys.has('s')||this.keys.has('arrowdown')||this.keys.has(' ')),spin:this.wheelSpin||0,visible:!this.driving||this.third}];
  for(const car of this.traffic||[]){if(Math.hypot(car.x-this.x,car.z-this.z)<320)cars.push({id:'npc-'+car.id,x:car.x,y:this.groundOffset(car.x,car.z),z:car.z,yaw:car.yaw,color:car.color,player:false,spin:-car.progress*car.direction/.435,visible:true});}
  const tram=this.tramBodiesAt().map((p,j)=>({x:p.x,z:p.z,yaw:p.yaw,headlightFront:j===4&&this.tramDirection>0,headlightBack:j===0&&this.tramDirection<0}));
  const peds=this.pedestrians().map(w=>({x:w.x,y:w.deck??this.groundOffset(w.x,w.z),z:w.z,yaw:w.yaw,phase:w.phase,color:w.color}));
  const mp=missions[this.mission];
  this.three.render({eye,target,cast:this.cast,bikeTurn:this.cycling?this.bikeTurn:undefined,playerX:this.x,playerY:this.jump+gy,playerZ:this.z,playerYaw:this.yaw,actorYaw:this.actorYaw,playerMoving:(this.speed>1||this.autoWalking)&&!this.onGondola,onGondola:this.onGondola,gondolaTime:this.gondolaTime,gondolaStationId:this.activeGondola?.id,sledding:this.sledding,showWoman:!this.cast&&!this.driving&&!this.onTram&&this.third&&!this.telescope,showCat:!this.cast&&this.cat&&!this.onTram&&!this.onGondola&&!this.telescope,catPos:[cx,this.groundOffset(cx,cz),cz],clock:this.clock,dt,quality:this.quality,evening:this.evening,telescopeZoom:this.telescope?this.telescopeZoom:1,cockpit:this.driving&&!this.third,speed:this.speed,fastMoving:this.autoWalking,cars,tram,pedestrians:peds,missionPos:this.challengeRunning()?null:mp?[mp.x,mp.z]:null,routePoints:this.raceActive()?this.race!.state.route:this.destination?.route||null,destinationPoint:this.raceActive()?this.race!.state.next:this.destination?.point||null,raceGate:this.raceGate()});
}
if(!this.report||t-this.report>120){this.report=t;const p=missions[this.mission];const bestName=this.spatialMap().roadName(this.x,this.z);let hood='',hoodDist=650;for(const pl of this.mapData.places||[]){const d=Math.hypot(pl.x-this.x,pl.z-this.z);if(d<hoodDist){hoodDist=d;hood=pl.name;}}const worldLabels=this.three&&this.showLabels&&!this.cycling?this.three.projectLabels(this.x,this.z):[];const nearTram=this.nearestTramCar();const nearStop=this.nearestTramStopToPlayer();const gondola=this.nearestGondola();this.onState({fishing:this.fishingPhase(),fishCm:this.cast?.cm,cycling:this.cycling,...this.explorationState(),activity:this.activityState(),performance:this.three?.performanceStats,x:this.x,z:this.z,yaw:this.yaw,pitch:this.pitch,speed:Math.round(Math.abs(this.speed)*3.6),driving:this.driving,carModel:this.carModel,onTram:this.onTram,onGondola:this.onGondola,gondolaManual:this.gondolaManual,nearGondola:this.nearGondola(),gondolaDistance:gondola?.distance,gondolaName:this.activeGondola?.name??gondola?.station.name,gondolaSeconds:this.gondolaTime===undefined?undefined:Math.ceil(gondolaTripDuration(this.activeGondola!)-this.gondolaTime),sledding:this.sledding,telescope:this.telescope,telescopeZoom:this.telescopeZoom,third:this.third,mission:this.mission,distance:p?Math.round(Math.hypot(p.x-this.x,p.z-this.z)):0,district:bestName.toLocaleUpperCase('tr'),neighborhood:hood?hood.toLocaleUpperCase('tr'):undefined,message:this.clock<this.messageUntil?this.message:'',calledCar:this.calledHere(),carDistance:Math.hypot(this.x-this.car.x,this.z-this.car.z),carX:this.car.x,carZ:this.car.z,tramDistance:nearTram?nearTram.dist:999,tramAtStop:this.tramAtStop?.name,tramNextStop:this.nextTramStop()||undefined,tramStopRequested:this.tramStopRequested,nearbyTramStop:nearStop&&nearStop.dist<stopRadius?{name:nearStop.stop.name,distance:Math.round(nearStop.dist)}:undefined,cat:this.cat,quality:this.quality,audio:this.audio,evening:this.evening,showLabels:this.showLabels,worldLabels,visitedGuides:[...(this.visitedGuides||[])]});}}
setCarModel(model:CarModel){
  const previous=this.carModel;
  this.carModel=model;
  if(model==='esbus'&&previous!==model){
    const body=this.carBody();
    if(this.playerBodyBlocked(body)||(!this.driving&&vehiclesOverlap(body,{x:this.x,z:this.z,yaw:0,width:.85,length:.85}))){
      this.carModel=previous;
      this.notice('Otobüs için yeterli alan yok. Aracı açık bir yola al.');
      return;
    }
  }
  try{localStorage.setItem('eskisehir-car-model',model);}catch{}const cm=CAR_MODELS.find(m=>m.id===model)||CAR_MODELS[0];this.notice('Araç seçildi: '+cm.name);}
aimAtMoon(){this.aimAtSkyTarget('moon');}
aimAtSkyTarget(id:SkyTargetId){const {yaw,pitch}=targetAngles(id);this.yaw=yaw;this.actorYaw=yaw;this.pitch=pitch;if(id==='saturn'||id==='jupiter')this.telescopeZoom=Math.max(this.telescopeZoom,6.5);else if(id==='orion')this.telescopeZoom=2.6;else this.telescopeZoom=Math.min(5.2,Math.max(3.6,this.telescopeZoom));}
destroy(){this.disposed=true;cancelAnimationFrame(this.raf);this.cleanup.forEach(fn=>fn());if(document.pointerLockElement===this.canvas)document.exitPointerLock();this.osc?.stop();void this.ctx?.close();this.three?.dispose();this.three=null;}
}
