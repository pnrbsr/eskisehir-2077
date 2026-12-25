import {useEffect,useMemo,useRef,useState} from 'react';
import {City,CAR_MODELS,missions} from './City';
import type {CarModel,State} from './City';
import {loadMap,importMap,forgetImportedMap,geographic,landmarks,length,project,sample} from './MapData';
import type {MapData} from './MapData';
import {findStreetRoute} from './Route';
import Explore from './Explore';
import Guide from './Guide';
import MapCanvas,{CityOverview} from './MapCanvas';
import {PilotComparison} from './PilotComparison';
import {terrainViewpoints} from './Terrain';
import {ODUNPAZARI_SLED_ROUTE} from './OdunpazariWinterLights';
import {describeSkyTarget} from './NightSkyTelescope';
import {ActivitiesPanel,ActivitiesHUD} from './ActivitiesUI';
import {guideStops} from './TouristGuide';
import {translateDom,type Language} from './Language';
import './App.css';
import './Mobile.css';
const initial:State={x:0,z:0,yaw:0,speed:0,driving:false,third:true,mission:0,distance:0,district:'ESKİŞEHİR',message:'',carDistance:0,carX:0,carZ:0,cat:false,quality:1,audio:false};
function Radar({s,data,large=false}:{s:State;data:MapData;large?:boolean}){return <MapCanvas state={s} data={data} large={large}/>;}
export default function App(){const canvas=useRef<HTMLCanvasElement>(null),game=useRef<City|null>(null),controller=useRef<AbortController|null>(null),file=useRef<HTMLInputElement>(null);const reelsMode=typeof window!=='undefined'&&new URLSearchParams(window.location.search).get('reels')==='1';const [s,setS]=useState(initial),[data,setData]=useState<MapData|null>(null),[menu,setMenu]=useState(false),[map,setMap]=useState(false),[error,setError]=useState(''),[progress,setProgress]=useState('Harita bağlantısı kuruluyor…'),[retry,setRetry]=useState(0),[renderedMap,setRenderedMap]=useState<MapData|null>(null),[placesOpen,setPlacesOpen]=useState(false),[focus,setFocus]=useState<number|undefined>(),[guideOpen,setGuideOpen]=useState(false),[guideFocus,setGuideFocus]=useState<string|undefined>(),[activitiesOpen,setActivitiesOpen]=useState(false),[reelsBanner,setReelsBanner]=useState<{title:string;subtitle?:string}|null>(null),[missionHudVisible,setMissionHudVisible]=useState(()=>localStorage.getItem('eskisehir-hide-mission')!=='1');
const [language,setLanguage]=useState<Language>(()=>localStorage.getItem('eskisehir-language')==='en'?'en':'tr');
const [mobileRun,setMobileRun]=useState(false);
const [pilotOpen,setPilotOpen]=useState(()=>new URLSearchParams(location.search).get('compare')==='1');
const [showTerrainControls,setShowTerrainControls]=useState(false);
const terrainQuery=new URLSearchParams(location.search);
const flatView=terrainQuery.get('terrain')==='flat';
const terrainView=terrainViewpoints.find(view=>view.id===terrainQuery.get('view'));
function terrainLink(view:string,flat:boolean){
  const query=new URLSearchParams(location.search);
  query.set('view',view);
  query.set('terrain',flat?'flat':'relief');
  query.delete('compare');
  return '?'+query.toString();
}
const addedBuildings=useMemo(()=>data?.buildings.filter(b=>b.tags.source==='Overture Maps')??[],[data]);
const pilotVisible=pilotOpen&&addedBuildings.length>0;
useEffect(()=>{
  if(!pilotVisible)return;
  const escape=(e:KeyboardEvent)=>{
    if(e.key!=='Escape')return;
    e.preventDefault();
    e.stopImmediatePropagation();
    setPilotOpen(false);
  };
  window.addEventListener('keydown',escape,true);
  return ()=>window.removeEventListener('keydown',escape,true);
},[pilotVisible]);
const localizedRoot=useRef<HTMLElement>(null);
useEffect(()=>{localStorage.setItem('eskisehir-language',language);document.documentElement.lang=language},[language]);
useEffect(()=>{if(s.driving||s.onTram||s.sledding||s.cycling){game.current?.keys.delete('shift');setMobileRun(false)}},[s.driving,s.onTram,s.sledding,s.cycling]);
useEffect(()=>{if(language==='en'&&localizedRoot.current)return translateDom(localizedRoot.current)},[language]);
useEffect(()=>{const stop=()=>setMobileRun(false);window.addEventListener('blur',stop);return()=>window.removeEventListener('blur',stop)},[]);
useEffect(()=>{const ac=new AbortController();controller.current=ac;setError('');void loadMap(setProgress,ac.signal).then(d=>{if(!ac.signal.aborted){setShowTerrainControls(!!d.terrain);setData(flatView?{...d,terrain:undefined}:d);}}).catch(e=>{if(!ac.signal.aborted)setError(String(e))});return()=>ac.abort()},[retry,flatView]);
useEffect(()=>{if(!data)return;try{const city=new City(canvas.current!,data,state=>{setS(state);setRenderedMap(data)},()=>{setActivitiesOpen(false);setPlacesOpen(false);setGuideOpen(false);setMap(false);setMenu(v=>!v)},()=>{setActivitiesOpen(false);setPlacesOpen(false);setGuideOpen(false);setMenu(false);setMap(v=>!v)},openExplore,openGuide,openActivities,e=>setError(String(e)));game.current=city;if(reelsMode){city.quality=2;}if(new URLSearchParams(window.location.search).get('time')==='evening'){city.evening=true;}
if(terrainView){
  const [x,z]=terrainView.point;
  if(!city.staticCollides(x,z,.4)){
    city.x=x;city.z=z;
    city.yaw=city.actorYaw=Math.atan2(terrainView.look[0]-x,z-terrainView.look[1]);
    city.pitch=-.05;city.third=true;
    city.restreamActors();
  }
}
const w=window as unknown as Record<string,unknown>;
w.__eskisehirDirector={
  isReady:()=>true,
  getState:()=>({x:city.x,z:city.z,yaw:city.yaw,pitch:city.pitch,speed:city.speed,driving:city.driving,onTram:city.onTram,sledding:city.sledding,third:city.third,clock:city.clock,tramAtStop:city.tramAtStop?.name||null,tramStops:(city.tramStops||[]).map(st=>({name:st.name,distance:st.distance,x:st.x,z:st.z})),tasteStops:(city.three?.tasteStops?.placed||[]).map(p=>({id:p.stop.id,name:p.stop.name,x:p.x,z:p.z,frontX:p.frontX,frontZ:p.frontZ}))}),
  setManualStep:(on:boolean)=>{city.setManualStep(on);},
  stepFrame:(dt=1/60)=>new Promise<void>(resolve=>{city.stepSimulation(dt);requestAnimationFrame(()=>resolve());}),
  setSledding:(on:boolean)=>{city.cancelActivities(false);city.driving=false;city.onTram=false;city.gondolaTime=undefined;city.activeGondola=undefined;city.sledding=on;if(on){city.third=true;city.jump=0;city.jumpV=0;city.actorYaw=city.yaw;}else{city.speed=0;}},
  placeWorld:(px:number,pz:number,lookX?:number,lookZ?:number)=>{city.cancelActivities(false);city.driving=false;city.onTram=false;city.gondolaTime=undefined;city.activeGondola=undefined;city.tramStopRequested=false;city.third=true;city.x=px;city.z=pz;city.speed=0;if(lookX!==undefined&&lookZ!==undefined){const yaw=Math.atan2(lookX-px,-(lookZ-pz));city.yaw=yaw;city.actorYaw=yaw;}city.restreamActors();return true;},
  lookAtWorld:(lx:number,lz:number)=>{const yaw=Math.atan2(lx-city.x,-(lz-city.z));city.yaw=yaw;city.actorYaw=yaw;},
  teleport:(lat:number,lon:number,label='')=>city.teleportTo(lat,lon,label),
  placeAt:(lat:number,lon:number,lookLat?:number,lookLon?:number)=>{const [px,pz]=project(lat,lon);city.cancelActivities(false);city.driving=false;city.onTram=false;city.gondolaTime=undefined;city.activeGondola=undefined;city.tramStopRequested=false;city.third=true;city.x=px;city.z=pz;city.speed=0;if(lookLat!==undefined&&lookLon!==undefined){const [lx,lz]=project(lookLat,lookLon);const yaw=Math.atan2(lx-px,-(lz-pz));city.yaw=yaw;city.actorYaw=yaw;}city.restreamActors();return true;},
  goToGuide:(id:string)=>{const stop=guideStops.find(g=>g.id===id);return stop?city.goToGuideStop(stop):false;},
  goToCastle:(dist=42,angle=0.25,pitch=0.22)=>{const c=city.three?.castlePos||project(39.7654,30.471);const px=c[0]+Math.sin(angle)*dist,pz=c[1]+Math.cos(angle)*dist;city.driving=false;city.onTram=false;city.tramStopRequested=false;city.third=true;city.x=px;city.z=pz;city.speed=0;const yaw=Math.atan2(c[0]-px,-(c[1]-pz));city.yaw=yaw;city.actorYaw=yaw;city.pitch=pitch;return true;},
  routeToGuide:(id:string)=>{const stop=guideStops.find(g=>g.id===id);return stop?city.routeToGuideStop(stop):false;},
  lookAt:(lat:number,lon:number)=>{const [tx,tz]=project(lat,lon);const yaw=Math.atan2(tx-city.x,-(tz-city.z));city.yaw=yaw;city.actorYaw=yaw;},
  lookAtGuide:(id:string)=>{const p=city.three?.tasteStops?.placed.find(item=>item.stop.id===id);if(!p)return false;const yaw=Math.atan2(p.x-city.x,-(p.z-city.z));city.yaw=yaw;city.actorYaw=yaw;return true;},
  setCamera:(opts:{yaw?:number;pitch?:number;third?:boolean})=>{if(opts.yaw!==undefined){city.yaw=opts.yaw;city.actorYaw=opts.yaw;}if(opts.pitch!==undefined)city.pitch=opts.pitch;if(opts.third!==undefined)city.third=opts.third;},
  turnBy:(deltaYaw:number)=>{city.yaw+=deltaYaw;city.actorYaw=city.yaw;},
  glideCamera:(deltaYaw:number,targetPitch:number|null,durationMs:number)=>new Promise<void>(resolve=>{const startYaw=city.yaw,startPitch=city.pitch,endPitch=targetPitch===null||targetPitch===undefined?startPitch:targetPitch,durSec=Math.max(0.1,durationMs/1000);let elapsed=0;const hook=(dt:number)=>{if(city.disposed){city.stepHooks.delete(hook);resolve();return;}elapsed=Math.min(durSec,elapsed+dt);const t=elapsed/durSec,ease=t<0.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;city.yaw=startYaw+deltaYaw*ease;if(!city.sledding)city.actorYaw=city.yaw;city.pitch=startPitch+(endPitch-startPitch)*ease;if(t>=1){city.stepHooks.delete(hook);resolve();}};city.stepHooks.add(hook);}),
  setKeys:(keys:string[])=>{city.keys.clear();for(const k of keys)city.keys.add(k.toLowerCase());},
  boardTram:(stopIndex?:number)=>{const stops=city.tramStops||[];if(stopIndex!==undefined&&stops[stopIndex]){const st=stops[stopIndex];city.tramDistance=Math.max(0,st.distance-11.2);city.tramStopTimer=0;city.tramAtStop=null;}return city.boardTram();},
  useTramLineNear:(lat:number,lon:number)=>city.selectTramLineNear(lat,lon),
  boardTramApproachingStop:(stopName:string,leadMeters=32)=>{const needle=stopName.toLocaleLowerCase('tr');const st=(city.tramStops||[]).find(s=>s.name.toLocaleLowerCase('tr').includes(needle))||city.tramStops[0];if(!st)return false;const total=length(city.tramLine);const maxBase=Math.max(0,total-22.4);const targetBase=Math.max(0,Math.min(maxBase,st.distance-11.2));const startBase=Math.max(0,targetBase-leadMeters);city.tramDirection=targetBase>=startBase?1:-1;city.tramDistance=startBase;city.tramStopTimer=0;city.tramAtStop=null;city.lastTramStopDist=-999;city.boardTram();city.tramStopRequested=true;const bodies=city.tramBodiesAt();const mid=bodies[2]||bodies[0];if(mid){city.x=mid.x;city.z=mid.z;const heading=mid.yaw+(city.tramDirection<0?Math.PI:0);city.yaw=heading;city.actorYaw=heading;}city.restreamActors();return st.name;},
  leaveTram:()=>city.leaveTram(),
  hyperlapseToGuide:(guideId:string,durationMs=7200,opts?:{endDist?:number;pitch?:number;third?:boolean})=>new Promise<boolean>(resolve=>{const placed=city.three?.tasteStops?.placed.find(p=>p.stop.id===guideId);if(!placed){resolve(false);return;}const route=findStreetRoute(city.mapData,[city.x,city.z],[placed.frontX,placed.frontZ],false);if(!route||route.points.length<2){resolve(false);return;}const pts=route.points;const totalLen=length(pts);const endD=Math.max(10,totalLen-(opts?.endDist??2));city.cancelActivities(false);city.driving=false;city.onTram=false;city.sledding=false;city.third=opts?.third??true;city.speed=0;city.autoWalking=true;if(opts?.pitch!==undefined)city.pitch=opts.pitch;const startYaw=Math.atan2(sample(pts,10).x-pts[0][0],-(sample(pts,10).z-pts[0][1]));city.yaw=startYaw;city.actorYaw=startYaw;const durSec=Math.max(1.0,durationMs/1000);let elapsed=0;const hook=(dt:number)=>{if(city.disposed){city.autoWalking=false;city.stepHooks.delete(hook);resolve(false);return;}elapsed=Math.min(durSec,elapsed+dt);const u=elapsed/durSec;const ease=u<0.5?2*u*u:1-Math.pow(-2*u+2,2)/2;const dist=ease*endD;const cur=sample(pts,dist);const ahead=sample(pts,Math.min(totalLen,dist+16));city.x=cur.x;city.z=cur.z;city.speed=0;const lookTarget=u>0.90?[placed.x,placed.z]:[ahead.x,ahead.z];const lookYaw=Math.atan2(lookTarget[0]-cur.x,-(lookTarget[1]-cur.z));const diff=Math.atan2(Math.sin(lookYaw-city.yaw),Math.cos(lookYaw-city.yaw));city.yaw+=diff*Math.min(1,dt*14);city.actorYaw=city.yaw;if(u>=1){city.stepHooks.delete(hook);city.autoWalking=false;city.speed=0;const finalYaw=Math.atan2(placed.x-city.x,-(placed.z-city.z));city.yaw=finalYaw;city.actorYaw=finalYaw;city.pitch=0.04;resolve(true);}};city.stepHooks.add(hook);}),
  sledOdunpazariRoute:(durationMs=10500,opts?:{pitch?:number;startFrac?:number;endFrac?:number;lookTarget?:[number,number]})=>new Promise<boolean>(resolve=>{
    const points=ODUNPAZARI_SLED_ROUTE;
    const total=length(points);
    const startFraction=Math.max(0,Math.min(.9,opts?.startFrac??0));
    const endFraction=Math.max(startFraction+.05,Math.min(1,opts?.endFrac??1));
    const startDistance=total*startFraction;
    const span=total*(endFraction-startFraction);
    const start=sample(points,startDistance);
    const next=sample(points,startDistance+8);
    const pitch=opts?.pitch??.025;
    city.cancelActivities(false);
    city.driving=false;
    city.onTram=false;
    city.gondolaTime=undefined;
    city.activeGondola=undefined;
    city.sledding=true;
    city.directingSled=true;
    city.third=true;
    city.autoWalking=false;
    city.x=start.x;
    city.z=start.z;
    city.speed=0;
    city.jump=city.jumpV=0;
    city.yaw=city.actorYaw=Math.atan2(next.x-start.x,start.z-next.z);
    city.pitch=pitch;
    city.restreamActors();
    const duration=Math.max(1,durationMs/1000);
    let elapsed=0;
    const hook=(dt:number)=>{
      if(city.disposed||!city.sledding){
        city.directingSled=false;
        city.stepHooks.delete(hook);
        resolve(false);
        return;
      }
      elapsed=Math.min(duration,elapsed+dt);
      const done=duration-elapsed<1e-8;
      const progress=done?1:elapsed/duration;
      // Ramp in and out of a steady descent with continuous speed at both joins.
      const ramp=.15;
      const travel=progress<ramp?progress**2/(2*ramp):
        progress>1-ramp?1-ramp-(1-progress)**2/(2*ramp):progress-ramp/2;
      const distance=startDistance+span*travel/(1-ramp);
      const position=sample(points,distance);
      const behind=sample(points,Math.max(0,distance-2));
      const ahead=sample(points,Math.min(total,distance+9));
      const heading=Math.atan2(ahead.x-behind.x,behind.z-ahead.z);
      const carveEnvelope=Math.sin(progress*Math.PI);
      const carve=Math.sin(progress*Math.PI*3.2)*.52*carveEnvelope;
      const x=position.x+Math.cos(heading)*carve;
      const z=position.z+Math.sin(heading)*carve;
      const blocked=city.staticCollides(x,z,.55);
      const nextX=blocked?position.x:x,nextZ=blocked?position.z:z;
      const dx=nextX-city.x,dz=nextZ-city.z;
      const moved=Math.hypot(dx,dz);
      city.x=nextX;
      city.z=nextZ;
      city.speed=done?0:Math.min(13.5,moved/Math.max(.004,dt));
      const actorHeading=moved>.002?Math.atan2(dx,-dz):heading;
      const actorTurn=Math.atan2(Math.sin(actorHeading-city.actorYaw),Math.cos(actorHeading-city.actorYaw));
      city.actorYaw+=actorTurn*Math.min(1,dt*10);
      let cameraHeading=heading+Math.sin(progress*Math.PI*1.6)*.07*carveEnvelope;
      if(opts?.lookTarget&&progress>.88){
        const [lookX,lookZ]=opts.lookTarget;
        const endHeading=Math.atan2(lookX-nextX,nextZ-lookZ);
        const turn=Math.atan2(Math.sin(endHeading-cameraHeading),Math.cos(endHeading-cameraHeading));
        cameraHeading+=turn*((progress-.88)/.12);
      }
      const cameraTurn=Math.atan2(Math.sin(cameraHeading-city.yaw),Math.cos(cameraHeading-city.yaw));
      city.yaw+=cameraTurn*Math.min(1,dt*5.5);
      city.pitch=pitch+carveEnvelope*.02;
      if(done){
        city.stepHooks.delete(hook);
        city.directingSled=false;
        resolve(true);
      }
    };
    city.stepHooks.add(hook);
  }),
  enterCar:()=>{city.driving=true;city.onTram=false;city.third=true;city.x=city.car.x;city.z=city.car.z;city.yaw=city.car.yaw;city.speed=0;return true;},
  placeCar:(px:number,pz:number,yaw:number)=>{city.cancelActivities(false);city.onTram=false;city.gondolaTime=undefined;city.activeGondola=undefined;city.sledding=false;city.car={x:px,z:pz,yaw};city.x=px;city.z=pz;city.yaw=yaw;city.actorYaw=yaw;city.speed=0;city.driving=true;city.restreamActors();return true;},
  leaveCar:()=>city.leaveCar(),
  setCarModel:(model:CarModel)=>{city.setCarModel(model);},
  setLabels:(on:boolean)=>{city.showLabels=on;},
  setQuality:(q:number)=>{city.quality=Math.max(0,Math.min(2,q));},
  setAtmosphere:(mode:'day'|'evening')=>{city.evening=mode==='evening';if(!city.evening)city.telescope=false;},
  setTelescope:(on:boolean,zoom=4.2)=>{city.telescope=on;if(on){city.evening=true;city.driving=false;city.onTram=false;city.sledding=false;city.third=false;city.speed=0;city.telescopeZoom=Math.max(2.0,Math.min(25.0,zoom));}else{city.pitch=Math.min(.35,city.pitch);}},
  aimAtMoon:()=>{city.aimAtMoon();},
  aimAtSkyTarget:(id:'moon'|'saturn'|'jupiter'|'orion')=>{city.aimAtSkyTarget(id);},
  setBanner:(title:string,subtitle?:string)=>setReelsBanner({title,subtitle}),
  clearBanner:()=>setReelsBanner(null),
  openGuide:(id?:string)=>openGuide(id),
  closeModals:()=>{setMenu(false);setMap(false);setPlacesOpen(false);setGuideOpen(false);setActivitiesOpen(false);},
};
setError('');}catch(e){setError(String(e))}return()=>{delete (window as unknown as Record<string,unknown>).__eskisehirDirector;game.current?.destroy();game.current=null}},[data]);
useEffect(()=>{if(game.current){game.current.paused=menu||map||placesOpen||guideOpen||activitiesOpen||pilotVisible;if(menu||map||placesOpen||guideOpen||activitiesOpen||pilotVisible)game.current.keys.clear()}},[menu,map,placesOpen,guideOpen,activitiesOpen,pilotVisible,data]);
const modalOpen=menu||map||placesOpen||guideOpen||activitiesOpen||pilotVisible;
useEffect(()=>{
  if(!modalOpen)return;

  setMobileRun(false);
  const shell=canvas.current?.parentElement, viewport=window.visualViewport;
  if(!shell||!viewport)return;
  const fit=()=>{shell.style.setProperty('--visible-height',viewport.height+'px');shell.style.setProperty('--visible-top',viewport.offsetTop+'px')};
  fit();viewport.addEventListener('resize',fit);viewport.addEventListener('scroll',fit);
  return()=>{viewport.removeEventListener('resize',fit);viewport.removeEventListener('scroll',fit);shell.style.removeProperty('--visible-height');shell.style.removeProperty('--visible-top')};
},[modalOpen]);
const act=(k:string)=>game.current?.action(k);
function openExplore(id?:number){setActivitiesOpen(false);setFocus(id);setMap(false);setMenu(false);setGuideOpen(false);setPlacesOpen(v=>id===undefined?!v:true);}
function openGuide(id?:string){setActivitiesOpen(false);setGuideFocus(id);setMap(false);setMenu(false);setPlacesOpen(false);setGuideOpen(v=>id===undefined?!v:true);}
function openActivities(){setMenu(false);setMap(false);setPlacesOpen(false);setGuideOpen(false);setActivitiesOpen(v=>!v);}
async function importFile(f:File){try{controller.current?.abort();setError('');setProgress('Harita dosyası okunuyor…');const d=await importMap(await f.text());setData(d)}catch(e){setError(String(e))}}
function download(){if(!data)return;const url=URL.createObjectURL(new Blob([JSON.stringify({format:'eskisehir-osm-v1',...data,imported:undefined})],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='eskisehir-osm-merkez.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
const touch=(k:string,label:string)=><button aria-label={label.length>1?label:({w:"İleri",a:"Sola dön",s:"Geri",d:"Sağa dön"} as Record<string,string>)[k]||label} onContextMenu={e=>e.preventDefault()} onLostPointerCapture={()=>game.current?.keys.delete(k)} onPointerDown={e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);game.current?.keys.add(k);if(k===' ')act(k)}} onPointerUp={e=>{game.current?.keys.delete(k);if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId)}} onPointerCancel={()=>game.current?.keys.delete(k)}>{label}</button>;
const gps=geographic(s.x,s.z);
const tramLabel=(s.tramDistance??999)<8.5?'Tramvaya bin':s.nearbyTramStop?'Tramvayı çağır':'Tramvay durağına rota';
const gondolaLabel=s.onGondola?'İskeleye in':s.nearGondola?'Gondola bin':'En yakın iskele';
const skyInfo=s.telescope?describeSkyTarget(s.yaw,s.pitch??0):null;
const fishingActive=s.fishing&&s.fishing!=='ready'&&s.fishing!=='travel';
const openFishing=()=>{
  const city=game.current;
  if(!city)return;
  setMenu(false);
  city.paused=false;
  if(city.cast)return;
  if(city.fishingPhase()==='ready')city.fishingAction();
  else city.goFishing();
};
const content=<main ref={localizedRoot} className={'game-shell winter '+(reelsMode?'reels-mode ':'')+(s.telescope?'telescope-active ':'')+(s.cycling?'cycling ':'')+(s.speed>2?'travelling ':'')+(modalOpen?'modal-open ':'')+(s.activity?.race?'activity-running':'')}><canvas className="world" ref={canvas} aria-label="Gerçek Eskişehir sokak verileriyle 3D kış sahnesi"/><input ref={file} type="file" accept=".json,application/json" hidden onChange={e=>{if(e.target.files?.[0])void importFile(e.target.files[0]);e.target.value=''}}/>
{data&&renderedMap===data&&!error&&<><div className="vignette"/>
{s.cycling&&!modalOpen&&<div className="ride-info">
  <div><strong>{s.speed}</strong> km/h</div>
  <span>{s.district}</span>
  <button onClick={()=>act('y')}><kbd>Y</kbd> Bisikletten in</button>
</div>}
{s.telescope&&skyInfo&&<div className="telescope-overlay" aria-label="Teleskop görünümü"><div className="telescope-ring"/><div className="telescope-reticle" aria-hidden="true"><span className="tr-h"/><span className="tr-v"/><span className="tr-c"/></div><div className="telescope-hud-top"><span>🔭 TELESKOP · {(s.telescopeZoom??4.2).toFixed(1)}×</span><b>AZ {skyInfo.azDeg}° · ALT {skyInfo.altDeg}°</b></div><div className="telescope-hud-bottom"><strong>{skyInfo.name}</strong><span>{skyInfo.sub}</span>{!reelsMode&&<div className="telescope-actions"><button type="button" onClick={()=>{if(game.current)game.current.telescopeZoom=Math.min(25.0,game.current.telescopeZoom*1.28)}}>+ Yakınlaştır</button><button type="button" onClick={()=>{if(game.current)game.current.telescopeZoom=Math.max(2.0,game.current.telescopeZoom/1.28)}}>− Uzaklaştır</button><button type="button" onClick={()=>game.current?.aimAtSkyTarget('moon')}>🌕 Ay</button><button type="button" onClick={()=>game.current?.aimAtSkyTarget('saturn')}>🪐 Satürn</button><button type="button" onClick={()=>game.current?.aimAtSkyTarget('jupiter')}>🟠 Jüpiter</button><button type="button" onClick={()=>game.current?.aimAtSkyTarget('orion')}>✨ Orion</button><button type="button" onClick={()=>act('o')}>O · Çık</button></div>}</div></div>}
{reelsMode&&reelsBanner&&<div className="reels-banner"><strong>{reelsBanner.title}</strong>{reelsBanner.subtitle&&<span>{reelsBanner.subtitle}</span>}</div>}
{!menu&&!map&&!placesOpen&&!guideOpen&&!activitiesOpen&&s.showLabels!==false&&s.worldLabels&&s.worldLabels.length>0&&<div className="world-labels" aria-hidden="true">{s.worldLabels.map(lbl=><button key={lbl.key} type="button" className={'world-label '+lbl.kind} style={{left:lbl.x+'%',top:lbl.y+'%',opacity:lbl.opacity}} onClick={()=>{if(lbl.guideId)openGuide(lbl.guideId);else if(lbl.poiId!==undefined)openExplore(lbl.poiId);}}><span className="wl-badge">{lbl.badge}</span><strong translate="no">{lbl.name}</strong><small>{lbl.distance} m</small></button>)}</div>}
<button className="mobile-menu" onClick={()=>setMenu(true)} aria-label="Oyun menüsünü aç">☰ Menü</button><div className="mobile-quick-bar" aria-label="Hızlı araçlar"><button type="button" onClick={()=>act('n')} aria-label="Gece / Gündüz">{s.evening?'☀':'☾'}</button><button type="button" aria-pressed={!!s.telescope} onClick={()=>act('o')} aria-label="Teleskop">🔭</button>{!s.driving&&!s.onTram&&!s.onGondola&&<button type="button" aria-pressed={!!s.sledding} onClick={()=>act('k')} aria-label="Kızak">🛷</button>}</div><nav className="city-actions" aria-label="Şehir işlemleri"><button className="explore-launch" onClick={()=>openExplore()}><kbd>I</kbd> YERLERİ KEŞFET <span>{s.discovered?.length||0} keşif</span></button><button className="guide-launch" onClick={()=>openGuide()}><kbd>P</kbd> ★ TURİST & LEZZET REHBERİ <span>{s.visitedGuides?.length||0}/{guideStops.length}</span></button><button className="activities-launch" onClick={openActivities}><kbd>J</kbd> YARIŞLAR</button>{!s.driving&&!s.onTram&&!s.onGondola&&<button className="call-car" onClick={()=>act('v')}><kbd>V</kbd><span className="desk-lbl">{s.calledCar?'ARACA GEÇ · '+Math.round(s.carDistance)+' m':'ARACI ÇAĞIR'}</span><span className="mob-lbl">🚗 {s.calledCar?'Araca geç':'Araç'}</span></button>}{!s.driving&&!s.onTram&&!s.onGondola&&<button className="call-tram" onClick={()=>act('t')}><span className="desk-lbl">{tramLabel}</span><span className="mob-lbl">🚋 Tramvay</span></button>}{!s.driving&&!s.onTram&&!s.onGondola&&<button className="call-tram" onClick={()=>game.current?.goToNearestGondola()}><kbd>U</kbd><span className="desk-lbl"> EN YAKIN İSKELE</span><span className="mob-lbl">🚣 İskele</span></button>}</nav><header className="game-title"><div className="title-line"><h1>ESKİŞEHİR <em>KIŞ</em></h1><span className="edition">ŞEHİR ROTASI</span></div><div className="district"><span/> {s.neighborhood?s.neighborhood+' · ':''}{s.district}</div></header>
{s.fishing&&!modalOpen&&!reelsMode&&<div className={'fishing-bar '+s.fishing}>
  <button type="button" onClick={()=>act('f')} disabled={s.fishing==='wait'||s.fishing==='release'}>
    <kbd>F</kbd><span aria-live="polite">{s.fishing==='ready'?'Olta at':s.fishing==='travel'?'Porsuk kıyısına git':s.fishing==='wait'?'Şamandırayı izle…':s.fishing==='bite'?'Balık vurdu! Çek':s.fishing==='caught'?s.fishCm+' cm · Suya bırak':'Suya dönüyor…'}</span>
  </button>
  {s.fishing!=='ready'&&<button aria-label="Oltayı kaldır" onClick={()=>game.current?.stopFishing()}>×</button>}
</div>}
{s.message&&<div className="notice" role="status">{s.message}</div>}
<div className="top-right"><button className="minimap" onClick={()=>setMap(true)} aria-label="Gerçek Eskişehir haritasını aç"><span className="north">K ↑</span><Radar s={s} data={data}/><span className="map-key">M · HARİTA</span></button><div className="weather">{s.evening?'19:30':'14:26'} <span>/</span> {s.evening?'−3°C':'−2°C'} <b>{s.evening?'☾':'☀'}</b> {s.evening?'AKŞAM':'AÇIK'} · KAR <span className="fps-indicator">{s.performance?.fps||'—'} FPS</span></div><div className="top-buttons"><button className="language-toggle" onClick={()=>setLanguage(l=>l==='tr'?'en':'tr')}>{language==='tr'?'🇬🇧 English':'🇹🇷 Türkçe'}</button><button onClick={()=>act('n')}>{s.evening?'N · GÜNDÜZ':'N · AKŞAM'}</button><button onClick={()=>act('o')}>{s.telescope?'O · TELESKOP KAPAT':'O · TELESKOP'}</button><button onClick={()=>{const idx=CAR_MODELS.findIndex(m=>m.id===(s.carModel||'modern'));game.current?.setCarModel(CAR_MODELS[(idx+1)%CAR_MODELS.length].id)}}>🚗 {(CAR_MODELS.find(m=>m.id===(s.carModel||'modern'))||CAR_MODELS[0]).short.toLocaleUpperCase('tr')}</button><button onClick={()=>act('l')}>{s.showLabels===false?'L · ETİKET KAPALI':'L · ETİKET AÇIK'}</button><button onClick={()=>act('b')}>{s.audio?'SES AÇIK':'SES KAPALI'}</button><button onClick={()=>setMenu(true)}>H · MENÜ</button>{addedBuildings.length>0&&<button onClick={()=>setPilotOpen(true)}>HARİTAYI KARŞILAŞTIR</button>}{showTerrainControls&&<a className="terrain-toggle" href={terrainLink(terrainView?.id??'omm',!flatView)}>{flatView?'Eğimli arazi':'Düz zemin'}</a>}</div></div>

{!menu&&!map&&!placesOpen&&!guideOpen&&!activitiesOpen&&<><div className="crosshair" aria-hidden="true"/>{s.onGondola?<div className="tram-hud"><div className="tram-hud-bar"><span>PORSUK GONDOLU · {s.gondolaManual!==false?'MANUEL':'OTOMATİK'}</span><b>{s.speed} KM/SA</b></div><div className="tram-hud-stop"><button onClick={()=>game.current?.toggleGondolaMode()}>{s.gondolaManual!==false?'Otomatik Tur':'Manuel Kürek'}</button><button onClick={()=>act('u')}><kbd>U</kbd> EN YAKIN İSKELEYE İN</button></div><small>W/S kürek · A/D yön · E/U en yakın iskeleye in</small></div>:s.nearGondola?<button className="interaction" onClick={()=>act('u')}><kbd>U</kbd> GONDOLA BİN <span>{s.gondolaName}</span></button>:s.onTram?<div className="tram-hud"><div className="tram-hud-bar"><span>ESTRAM · ES-ES</span><b>{s.speed} KM/SA</b></div><div className="tram-hud-stop">{s.tramAtStop?<><strong>★ DURAKTA: {s.tramAtStop}</strong><button onClick={()=>act('e')}><kbd>E</kbd> DURAKTA İN</button></>:<><strong>SONRAKİ: {s.tramNextStop?.name||'Hat sonu'} {s.tramNextStop&&<em>· {s.tramNextStop.distance} m</em>}</strong><button className={s.tramStopRequested?'requested':''} onClick={()=>act('e')}><kbd>E</kbd> {s.tramStopRequested?'DURACAK YANDI ✓':'SONRAKİ DURAKTA İN'}</button></>}</div><small>W hızlan · C kabin / dış kamera · Fareyle etrafa bak</small></div>:s.driving?<div className="speedometer"><strong>{s.speed.toString().padStart(2,'0')}</strong><span>KM/SA</span><div className="speed-bars">{Array.from({length:14},(_,i)=><i key={i} className={i<s.speed/9?'lit':''}/>)}</div><small><b>{s.speed>0?'D':'N'}</b> &nbsp; 26 ESK 77</small></div>:(s.tramDistance??999)<8.5?<button className="interaction tram-prompt" onClick={()=>act('t')}><kbd>T</kbd> ESTRAM TRAMVAYA BİN <span>{s.tramAtStop||'ESTRAM HATTI'}</span></button>:s.carDistance<7&&!s.nearbyTramStop?<button className="interaction" onClick={()=>act('e')}><kbd>E</kbd> ARACA BİN <span>26 ESK 77</span></button>:s.nearbyTramStop&&<button className="interaction tram-prompt" onClick={()=>act('t')}><kbd>T</kbd> TRAMVAYI DURAĞA ÇAĞIR <span>{s.nearbyTramStop.name} · {s.nearbyTramStop.distance} m</span></button>}
{missionHudVisible&&s.distance<8&&s.mission<4&&<button className="interact-mission" onClick={()=>act('e')}><kbd>E</kbd> VERİCİYİ ETKİNLEŞTİR</button>}
{missionHudVisible?<>{s.target?<section className="mission-card destination-card"><button className="mission-close" onClick={()=>{setMissionHudVisible(false);localStorage.setItem('eskisehir-hide-mission','1')}} aria-label="Görev kartını gizle">×</button><div className="mission-label">⌖ SEÇİLİ DURAK <b>{s.target.mode}</b></div><h2>{s.target.name} <span>· {s.target.distance} m</span></h2><p>Sokak rotasını ve turkuaz hedefi takip et. Ulaşınca keşif puanı kazanırsın.</p><button onClick={()=>game.current?.cancelDestination()}>ROTAYI KALDIR ×</button></section>:<section className={'mission-card '+(s.mission===4?'completed':'')}><button className="mission-close" onClick={()=>{setMissionHudVisible(false);localStorage.setItem('eskisehir-hide-mission','1')}} aria-label="Görev kartını gizle">×</button><div className="mission-label"><span className="hex">⌖</span> KIŞ ROTASI <b>{s.mission} / 4</b></div><h2>{s.mission===4?'Eskişehir turu tamamlandı.':missions[s.mission]?.name||'Rota hazırlanıyor…'} {s.mission<4&&<span>· {s.distance} m</span>}</h2><div className="mission-track">{[0,1,2,3].map(i=><span key={i} className={i<s.mission?'done':i===s.mission?'current':''}/>)}</div><p>{s.mission===4?'Şehri serbestçe keşfetmeye devam edebilirsin.':s.distance<8?'Vericiye ulaştın. E ile bağlantıyı kur.':'Haritadaki turkuaz hedefi bul. Köprülerden geç, kıyıda kal.'}</p></section>}</>:<button className="mission-restore" onClick={()=>{setMissionHudVisible(true);localStorage.removeItem('eskisehir-hide-mission')}}>⌖ KIŞ ROTASINI GÖSTER</button>}
{s.nearby&&!s.nearGondola&&!s.onGondola&&!s.driving&&!s.onTram&&s.carDistance>=7&&(s.tramDistance??999)>=8.5&&!s.nearbyTramStop&&!(s.distance<8&&s.mission<4)&&<button className="nearby-place" onClick={()=>openExplore(s.nearby!.id)}><kbd>E</kbd><span>{s.nearby.name}<small>Yer bilgisini aç</small></span>↗</button>}<div className="player-mode"><span>⬡</span> {s.onGondola?'GONDOL':s.onTram?'ESTRAM TRAMVAY':s.driving?'ARAÇ':s.sledding?'KIZAK':'YAYA'} / {s.third?'3. ŞAHIS':'1. ŞAHIS'}</div>
<ActivitiesHUD state={s} onOpen={openActivities} onCancel={()=>game.current?.cancelActivities()}/><div className="controls">{!s.driving&&!s.onTram&&!s.onGondola&&!s.telescope&&<button onClick={()=>act('y')}><kbd>Y</kbd> Bisiklet</button>}<span><kbd>W/S</kbd> {s.driving?'Gaz / Fren':s.sledding?'İt / Fren':'Yürü'} <kbd>A/D</kbd> {s.driving?'Direksiyon':'Dön'}</span><button onClick={()=>act('e')}><kbd>E</kbd> Araç / Etkileşim</button><button onClick={()=>{const idx=CAR_MODELS.findIndex(m=>m.id===(s.carModel||'modern'));game.current?.setCarModel(CAR_MODELS[(idx+1)%CAR_MODELS.length].id)}}>🚗 {(CAR_MODELS.find(m=>m.id===(s.carModel||'modern'))||CAR_MODELS[0]).short}</button><button onClick={()=>act('c')}><kbd>C</kbd> Kamera</button><button onClick={()=>act('o')} aria-pressed={!!s.telescope}><kbd>O</kbd> {s.telescope?'Teleskoptan çık':'Teleskop'}</button>{!s.onTram&&!s.driving&&<button onClick={()=>act('k')} aria-pressed={!!s.sledding}><kbd>K</kbd> {s.sledding?'Kızağı bırak':'Kızak'}</button>}{!s.sledding&&<span><kbd>SHIFT</kbd> Koş / Hızlan</span>}<span><kbd>Space</kbd> {s.driving||s.sledding?'Fren':'Zıpla'}</span><button onClick={()=>setMenu(true)}><kbd>H</kbd> Menü</button></div>
<div className={'mobile-controls'+(s.driving?' drive-pad':'')}>
  {s.driving?<div className="dpad">{touch('s','Geri')}{touch('shift','Hızlan')}{touch('a','←')}{touch('d','→')}</div>:
  !s.onTram&&<div className="dpad">{touch('w','↑')}<div>{touch('a','↶')}{touch('s','↓')}{touch('d','↷')}</div></div>}
  <div className="mobile-actions">
     {s.cycling?<>{touch('w','Pedal')}{touch(' ','Fren')}</>:<>
    <button onClick={()=>act('c')}>Kamera</button>
    {s.onGondola?<button onClick={()=>act('u')}>{gondolaLabel}</button>:s.onTram?touch('w','Hızlan'):s.sledding?<>
      <button aria-pressed="true" onClick={()=>act('k')}>Kızağı bırak</button>
      {touch(' ','Fren')}
    </>:<>
      <button onClick={()=>act('e')}>{s.nearGondola?'Gondol':s.driving?'İn':s.carDistance<7?'Bin':'Etkileş'}</button>
      {s.driving?touch('w','Gaz'):<button type="button" className={mobileRun?'is-active':''} aria-pressed={mobileRun} onClick={()=>setMobileRun(active=>{if(active)game.current?.keys.delete('shift');else game.current?.keys.add('shift');return !active})}>{mobileRun?'Koşuyor':'Koş'}</button>}
      {touch(' ',s.driving?'Fren':'Zıpla')}
    </>}</>}
  </div>
</div></>}
{activitiesOpen&&<ActivitiesPanel onCall={()=>{setActivitiesOpen(false);game.current?.callCar()}} state={s} onClose={()=>setActivitiesOpen(false)} onRace={long=>game.current?.startRace(long)||false} onCancel={()=>game.current?.cancelActivities()}/>} {placesOpen&&<Explore key={focus??"browse"} data={data} state={s} focus={focus} onClose={()=>setPlacesOpen(false)} onChoose={p=>game.current?.setDestination(p)||false} onCancel={()=>game.current?.cancelDestination()}/>}{guideOpen&&<Guide state={s} focusId={guideFocus} onClose={()=>setGuideOpen(false)} onRoute={st=>game.current?.routeToGuideStop(st)||false} onGo={st=>game.current?.goToGuideStop(st)||false}/>}<a className="attribution" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors · ODbL</a>
{showTerrainControls&&map&&<nav className="terrain-viewpoints" aria-label="Arazi karşılaştırma noktaları">{terrainViewpoints.map(view=><a key={view.id} href={terrainLink(view.id,flatView)}>{view.name}</a>)}</nav>}
{pilotVisible&&<PilotComparison data={data} added={addedBuildings} onClose={()=>setPilotOpen(false)} onVisit={([x,z])=>{
  setPilotOpen(false);
  const {lat,lon}=geographic(x,z);
  game.current?.teleportTo(lat,lon,'Overture pilotu');
}}/>}
{(menu||map)&&<div key={map?"map":"menu"} className="overlay"><div className={map?'panel map-panel':'panel'}><button className="panel-close" onClick={()=>{setMenu(false);setMap(false)}} aria-label="Kapat">×</button><div className="panel-eyebrow">ESKİŞEHİR / ŞEHİR HARİTASI</div><h2>{map?'Eskişehir haritası.':'Şehre devam.'}</h2>{map?<><CityOverview state={s} data={data} onGo={(lat,lon,name)=>{if(game.current?.teleportTo(lat,lon,name)){game.current.paused=false;setMap(false)}}}/><div className="settings">{landmarks.map(lm=><button key={lm.id} onClick={()=>{setMap(false);if(game.current){game.current.paused=false;game.current.teleportTo(lm.lat,lm.lon,lm.name)}}}>{lm.name.toLocaleUpperCase('tr')} ↗</button>)}</div><div className="legend"><span><i className="taste"/> Lezzet Durağı</span><span><i className="cyan"/> Hedef</span><span><i className="pink"/> Araç</span><span><i/> Sen</span></div><small>{gps.lat.toFixed(5)}° N / {gps.lon.toFixed(5)}° E · Kuzey yukarı</small></>:<>
<button type="button" className="fishing-entry" onClick={openFishing}>
  <span aria-hidden="true">🎣</span>
  <span><strong>{fishingActive?'Balık tutmaya devam et':'Porsuk’ta balık tut'}</strong>
    <small>{fishingActive?'Oltana dön':s.driving||s.onTram||s.onGondola||s.sledding||s.cycling||s.telescope?'Önce yaya moduna geç.':s.fishing==='ready'?'Buradan olta at':'Kıyıya git ve olta at'}</small>
  </span>
  <span aria-hidden="true">→</span>
</button>
<div className="mobile-shortcuts">
<button className="language-toggle" onClick={()=>setLanguage(l=>l==='tr'?'en':'tr')}>{language==='tr'?'🇬🇧 English':'🇹🇷 Türkçe'}</button>
<button onClick={()=>{setMenu(false);if(game.current){game.current.paused=false;act('n')}}}>{s.evening?'☀ Gündüz Modu':'☾ Gece Modu'}</button>
<button onClick={()=>{setMenu(false);if(game.current){game.current.paused=false;act('o')}}}>🔭 Teleskop</button>
{!s.driving&&!s.onTram&&!s.onGondola&&<button onClick={()=>{setMenu(false);if(game.current){game.current.paused=false;act('k')}}}>🛷 {s.sledding?'Kızağı bırak':'Kızak'}</button>}
<button onClick={()=>openExplore()}>Yerleri keşfet</button>
<button onClick={()=>openGuide()}>Lezzet rehberi</button>
<button onClick={openActivities}>Yarışlar</button>
<button onClick={()=>{setMenu(false);setMap(true)}}>Harita</button>
<button onClick={()=>act('l')}>Etiketler · {s.showLabels===false?'Kapalı':'Açık'}</button>
{!s.driving&&!s.onTram&&<button onClick={()=>{setMenu(false);game.current?.tramAction()}}><kbd>T</kbd> {tramLabel}</button>}
{!s.driving&&!s.onTram&&!s.onGondola&&<button onClick={()=>{setMenu(false);if(game.current){game.current.paused=false;game.current.goToNearestGondola()}}}>🚣 En yakın iskeleye git</button>}
{!s.driving&&!s.onTram&&<button onClick={()=>{setMenu(false);game.current?.callCar()}}> {s.calledCar?'Araca geç':'Aracı çağır'}</button>}
<button onClick={()=>{setMenu(false);if(game.current){game.current.paused=false;act('g')}}}>{s.cat?'Kediyi bırak':'Kediyi çağır'}</button>
{s.cat&&<button onClick={()=>{setMenu(false);if(game.current){game.current.paused=false;act('pet')}}}>Kediyi sev</button>}
</div><p className="mobile-help">Yürümek için oklara bas, etrafına bakmak için ekranı sürükle. Araçta sol elinle yön ver, sağ elinle gaz ve freni kontrol et.</p><p className="desktop-help">Eskişehir mahallelerini gerçek yol ve bina izleri boyunca gez. Başlangıç karakterin kadın; A/D ile karakter ve kamera birlikte döner.</p><div className="guide-grid"><div><kbd>W / S</kbd><span>İleri / geri yürü · araçta gaz / fren</span></div><div><kbd>A / D</kbd><span>Karakter ve kamerayı döndür · araçta direksiyon</span></div><div><kbd>FARE</kbd><span>Sürükleyerek bak · çift tıkla kilitle</span></div><div><kbd>E</kbd><span>Bin, durup in / vericiyi etkinleştir</span></div><div><kbd>C</kbd><span>Birinci / üçüncü şahıs kamera</span></div><div><kbd>SHIFT</kbd><span>Koş / araçta hızlan</span></div><div><kbd>SPACE</kbd><span>Zıpla / el freni</span></div><div><kbd>F</kbd><span>Olta at · Çek · Suya bırak</span></div><div><kbd>G</kbd><span>İsteğe bağlı kedi eşlikçisi / sev</span></div><div><kbd>I</kbd><span>Dükkânlar, bilgiler ve keşif rotaları</span></div><div><kbd>J</kbd><span>Kontrol noktalı yarışlar ve yerel süre rekorları</span></div><div><kbd>M / Q / B</kbd><span>Harita / grafik / ses</span></div></div><div className="settings">
{!s.driving&&!s.onTram&&!s.onGondola&&!s.telescope&&<button onClick={()=>{setMenu(false);if(game.current){game.current.paused=false;act('y')}}}>{s.cycling?'Bisikletten in':'Bisiklete bin'}</button>}
{CAR_MODELS.map(cm=><button key={cm.id} aria-pressed={(s.carModel||'modern')===cm.id} style={(s.carModel||'modern')===cm.id?{background:'#ffcf7d',color:'#102a38',fontWeight:800}:undefined} onClick={()=>game.current?.setCarModel(cm.id)}>{cm.id==='esbus'?'🚌':'🚗'} ARAÇ: {cm.short.toLocaleUpperCase('tr')}{(s.carModel||'modern')===cm.id?' ✓':''}</button>)}{landmarks.map(lm=><button key={lm.id} onClick={()=>{setMenu(false);if(game.current){game.current.paused=false;game.current.teleportTo(lm.lat,lm.lon,lm.name)}}}>GİT: {lm.name.toLocaleUpperCase('tr')}</button>)}<button onClick={()=>act('q')}>GRAFİK: {['DÜŞÜK','ORTA','YÜKSEK'][s.quality]}</button><button onClick={()=>game.current?.toggleAudio()}>SES: {s.audio?'AÇIK':'KAPALI'}</button><button onClick={()=>{setMenu(false);if(game.current){game.current.paused=false;game.current.action('rescue')}}}>ARACI KURTAR</button><button onClick={()=>{setMenu(false);if(game.current){game.current.paused=false;game.current.action('r')}}}>BAŞLANGICA DÖN</button><button onClick={download}>HARİTAYI DOSYAYA İNDİR</button><button onClick={()=>file.current?.click()}>HARİTA DOSYASI AÇ</button>{data.imported&&<button onClick={()=>{void forgetImportedMap().then(()=>window.location.reload())}}>VARSAYILAN HARİTAYA DÖN</button>}<button onClick={()=>{if(window.confirm(language==='en'?'Reset missions, discoveries and food stamps?':'Görevler, keşifler ve lezzet mühürleri sıfırlansın mı?'))game.current?.resetProgress()}}>İLERLEMEYİ SIFIRLA</button></div><div className="map-facts"><b>{data.buildings.length.toLocaleString('tr')} bina · {data.roads.length.toLocaleString('tr')} yol · {(data.parks||[]).length} park · {data.pois.length} kayıtlı yer</b><small>{data.source} · {new Date(data.downloaded).toLocaleDateString('tr-TR')}<br/>{(data.terrain?.source.startsWith('Copernicus DEM GLO-30')||data.source.includes('Copernicus DEM'))&&<>Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.<br/></>}Haritadan bir mahalle seçerek sokak adlarını görebilir ve o bölgeye gidebilirsin.</small></div></>}<button className="resume" onClick={()=>{setMenu(false);setMap(false)}}>ŞEHRE DÖN <span>↗</span></button></div></div>}
</> }
{(!data||renderedMap!==data)&&!error&&<div className="startup-mark" aria-label="Eskişehir kış oyunu"><strong>ESKİŞEHİR <em>KIŞ</em></strong></div>}{error&&<div className="overlay loading-overlay"><div className="panel loader"><div className="panel-eyebrow">ESKİŞEHİR / KIŞ ROTASI</div><h2>{error?'Harita yüklenemedi.':'Gerçek şehir yükleniyor.'}</h2><p role="status">{error||progress}</p>{!error&&<div className="loading-line"><i/></div>}<div className="load-facts"><span>01 / Merkez, Porsuk kıyısı, Sümer ve Kanlıkavak</span><span>02 / Sazova Parkı ve 3D Masal Şatosu</span><span>03 / ESTRAM rayları · Eskişehirspor tramvayı</span></div><small>Eskişehir haritası sonraki açılışlar için tarayıcıya kaydedilir.</small><div className="settings">{error&&<button onClick={()=>{setData(null);setRenderedMap(null);setRetry(v=>v+1)}}>TEKRAR DENE</button>}<button onClick={()=>file.current?.click()}>OVERPASS JSON / HARİTA DOSYASI AÇ</button></div><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors · ODbL</a></div></div>}
</main>;return content}
