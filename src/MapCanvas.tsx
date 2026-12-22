import {memo,useEffect,useMemo,useRef,useState} from 'react';
import {geographic,landmarks,project} from './MapData';
import {gondolaStations} from './Gondola';
import type {MapData,P} from './MapData';
import type {State} from './City';
import {missions} from './City';
import {guideStops} from './TouristGuide';
import {sharedSpatial} from './Spatial';
type Bitmap={canvas:HTMLCanvasElement;scale:number};
const bitmaps=new WeakMap<MapData,Bitmap>();
const neighborhoodRadius=750;
function basemap(data:MapData){const saved=bitmaps.get(data);if(saved)return saved;const b=data.bounds,scale=3072/Math.max(b[2]-b[0],b[3]-b[1]),canvas=document.createElement('canvas');canvas.width=Math.ceil((b[2]-b[0])*scale);canvas.height=Math.ceil((b[3]-b[1])*scale);const g=canvas.getContext('2d')!;g.fillStyle='#e7eceb';g.fillRect(0,0,canvas.width,canvas.height);g.setTransform(scale,0,0,scale,-b[0]*scale,-b[1]*scale);g.lineCap='round';g.lineJoin='round';
const path=(points:P[],close=false)=>{g.beginPath();points.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));if(close)g.closePath();};
for(const poly of data.parks||[]){path(poly,true);g.fillStyle='#cde0cb';g.fill();}for(const poly of data.waters){path(poly,true);g.fillStyle='#79b9ce';g.fill();}for(const river of data.rivers){path(river.points);g.strokeStyle='#79b9ce';g.lineWidth=river.width;g.stroke();}for(const island of data.waterIslands??[]){path(island,true);g.fillStyle='#e4eaec';g.fill();}
g.fillStyle='#aeb9b7';for(const building of data.buildings){path(building.points,true);g.fill();}for(const road of data.roads){
  path(road.points);
  g.strokeStyle=road.type==='cycleway'?'#398785':'#fff';
  g.lineWidth=Math.max(1.7,road.width*.65);
  g.stroke();
}g.strokeStyle='#dc792f';g.lineWidth=1.5;for(const tram of data.trams){path(tram.points);g.stroke();}const value={canvas,scale};bitmaps.set(data,value);return value;}

// Cache a 320 m neighbourhood around the rider. Repaint only after leaving its inner area.
function streetMap(data:MapData,x:number,z:number){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=640;
  const g=canvas.getContext('2d')!,world=sharedSpatial(data);
  const bounds=[x-160,z-160,x+160,z+160];
  g.fillStyle='#dce4e1';g.fillRect(0,0,640,640);
  g.setTransform(2,0,0,2,-bounds[0]*2,-bounds[1]*2);
  g.lineCap='round';g.lineJoin='round';
  function area(points:P[],color:string){
    g.beginPath();
    points.forEach(([u,v],i)=>i?g.lineTo(u,v):g.moveTo(u,v));
    g.fillStyle=color;g.fill();
  }
  function segment(a:P,b:P,width:number,color:string){
    g.beginPath();g.moveTo(...a);g.lineTo(...b);
    g.strokeStyle=color;g.lineWidth=width;g.stroke();
  }
  for(const ring of world.parks.query(x,z,160))area(ring,'#b0cdb2');
  for(const ring of world.waters.query(x,z,160))area(ring,'#74b7cd');
  for(const r of world.rivers.query(x,z,160))segment(r.a,r.b,r.width,'#74b7cd');
  for(const ring of world.waterIslands.query(x,z,160))area(ring,'#dce4e1');
  for(const building of world.buildings.query(x,z,160))area(building.points,'#9eafae');
  for(const {a,b,road} of world.roads.query(x,z,160)){
    segment(a,b,Math.max(2,road.width*.78),road.type==='cycleway'?'#30837d':'#fff');
  }
  for(const t of data.trams)for(let i=1;i<t.points.length;i++){
    const a=t.points[i-1],b=t.points[i];
    if(Math.min(a[0],b[0])>bounds[2]||Math.max(a[0],b[0])<bounds[0]||
       Math.min(a[1],b[1])>bounds[3]||Math.max(a[1],b[1])<bounds[1])continue;
    segment(a,b,1.5,'#cf782d');
  }
  return {canvas,scale:2,bounds};
}

export function CityOverview({state,data,onGo}:{state:State;data:MapData;onGo:(lat:number,lon:number,name:string)=>void}){
  const districts=useMemo(()=>(data.places??[]).filter(p=>['suburb','neighbourhood','quarter'].includes(p.type))
    .sort((a,b)=>a.name.localeCompare(b.name,'tr')),[data]);
  const [districtId,setDistrictId]=useState('');
  const district=districts.find(p=>String(p.id)===districtId);
  return <>
    <div className="map-neighborhood">
      <select aria-label="Haritada mahalle seç" value={districtId} onChange={e=>setDistrictId(e.target.value)}>
        <option value="">Tüm şehir</option>
        {districts.map(p=><option key={p.id} value={p.id} translate="no">{p.name}</option>)}
      </select>
      <button disabled={!district} onClick={()=>{
        if(!district)return;
        const {lat,lon}=geographic(district.x,district.z);
        onGo(lat,lon,district.name);
      }}>Mahalleye git ↗</button>
    </div>
    <div className="full-map"><MapCanvas state={state} data={data} large focus={district}/></div>
  </>;
}

function MapCanvas({state,data,large=false,focus}:{state:State;data:MapData;large?:boolean;focus?:{x:number;z:number;name:string}}){const ref=useRef<HTMLCanvasElement>(null),current=useRef(state),redraw=useRef<()=>void>(()=>{});current.current=state;
useEffect(()=>{const canvas=ref.current!;let local:ReturnType<typeof streetMap>|undefined;
const draw=()=>{
  const s=current.current;
  if(!large&&(!local||Math.abs(s.x-local.bounds[0]-160)>72||Math.abs(s.z-local.bounds[1]-160)>72)){
    local=streetMap(data,s.x,s.z);
  }
  const bitmap=local??basemap(data),b=local?.bounds??data.bounds,w=canvas.clientWidth||200,h=canvas.clientHeight||200,dpr=Math.min(1.5,window.devicePixelRatio||1);if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}const g=canvas.getContext('2d')!;g.setTransform(dpr,0,0,dpr,0,0);g.fillStyle='#e7eceb';g.fillRect(0,0,w,h);const view=focus?[focus.x-neighborhoodRadius,focus.z-neighborhoodRadius,focus.x+neighborhoodRadius,focus.z+neighborhoodRadius]:large?b:[s.x-85,s.z-85,s.x+85,s.z+85],k=Math.min(w/(view[2]-view[0]),h/(view[3]-view[1])),ox=(w-(view[2]-view[0])*k)/2,oy=(h-(view[3]-view[1])*k)/2;
const x0=Math.max(view[0],b[0]),z0=Math.max(view[1],b[1]),x1=Math.min(view[2],b[2]),z1=Math.min(view[3],b[3]);if(x1>x0&&z1>z0)g.drawImage(bitmap.canvas,(x0-b[0])*bitmap.scale,(z0-b[1])*bitmap.scale,(x1-x0)*bitmap.scale,(z1-z0)*bitmap.scale,ox+(x0-view[0])*k,oy+(z0-view[1])*k,(x1-x0)*k,(z1-z0)*k);
g.translate(ox-view[0]*k,oy-view[1]*k);g.scale(k,k);const point=(x:number,z:number,r:number,color:string)=>{g.beginPath();g.arc(x,z,r/k,0,Math.PI*2);g.fillStyle=color;g.fill();};const line=(points:P[],color:string,width:number)=>{if(points.length<2)return;g.beginPath();points.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.strokeStyle=color;g.lineWidth=width/k;g.stroke();};const label=(x:number,z:number,text:string,color:string)=>{g.font='bold '+(large?10:8)/k+'px Arial';g.lineWidth=3/k;g.strokeStyle='#f8fbf6';g.strokeText(text,x+7/k,z+3/k);g.fillStyle=color;g.fillText(text,x+7/k,z+3/k);};
if(focus||!large){
  g.beginPath();
  g.rect(view[0],view[1],view[2]-view[0],view[3]-view[1]);
  g.clip();
  const labels:P[]=[],seen=new Set<string>();
  for(const stop of data.stops??[]){
    if(stop.x<view[0]||stop.x>view[2]||stop.z<view[1]||stop.z>view[3])continue;
    point(stop.x,stop.z,4,'#fff');
    point(stop.x,stop.z,2.6,'#b65316');
    if(seen.has(stop.name)||labels.some(([x,z])=>Math.abs(x-stop.x)<110/k&&Math.abs(z-stop.z)<16/k))continue;
    if(stop.x+stop.name.length*6/k>view[2])continue;
    label(stop.x,stop.z,stop.name,'#8b3a0a');
    labels.push([stop.x,stop.z]);
    seen.add(stop.name);
  }
  if(focus){
  g.rect(view[0],view[1],view[2]-view[0],view[3]-view[1]);
  g.clip();
  const segments=sharedSpatial(data).roads.query(focus.x,focus.z,neighborhoodRadius);

  const named=segments.filter(({road})=>road.name).sort((a,b)=>b.road.width-a.road.width);
  for(const {a,b,road} of named){
    const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;
    if(seen.has(road.name)||x<view[0]+25/k||x>view[2]-90/k||z<view[1]+10/k||z>view[3]-10/k
      ||labels.some(([px,pz])=>Math.abs(px-x)<105/k&&Math.abs(pz-z)<17/k))continue;
    label(x,z,road.name,'#344e57');
    labels.push([x,z]);
    seen.add(road.name);
  }
}
}
if(large)for(const lm of landmarks){const [x,z]=project(lm.lat,lm.lon);point(x,z,4,'#245e8e');if(!focus)label(x,z,lm.name,'#245e8e');}for(const stop of guideStops){const [x,z]=project(stop.lat,stop.lon);point(x,z,large?4:2.8,s.visitedGuides?.includes(stop.id)?'#337957':'#ae4b38');if(large&&!focus)label(x,z,stop.name,'#8e4d37');}
for(const station of gondolaStations(data)){
  point(...station.dock,large?4:3,'#008782');
}
for(const p of missions)point(p.x,p.z,large?3:2.3,'#7ba3a1');if(s.target){line(s.target.route,'#087c82',large?2.5:1.7);point(s.target.x,s.target.z,large?5:4,'#087c82');}if(s.activity?.race){line(s.activity.race.route,'#d58e20',large?3:2);if(s.activity.race.next)point(...s.activity.race.next,large?5:4,'#e4ad31');}
const visited=new Set(s.discovered);for(const p of large?data.pois:sharedSpatial(data).places.query(s.x,s.z,85))if(visited.has(p.id))point(p.x,p.z,large?2.5:1.8,'#bc7836');point(s.carX,s.carZ,large?4:3.2,'#dd8b20');g.save();g.translate(s.x,s.z);g.rotate(s.yaw);g.beginPath();g.moveTo(0,-6/k);g.lineTo(4/k,5/k);g.lineTo(0,2/k);g.lineTo(-4/k,5/k);g.closePath();g.fillStyle='#153d55';g.strokeStyle='#fff';g.lineWidth=1/k;g.fill();g.stroke();g.restore();};redraw.current=draw;const observer=new ResizeObserver(draw);observer.observe(canvas);draw();return()=>{observer.disconnect();redraw.current=()=>{}};},[data,large,focus]);
useEffect(()=>redraw.current(),[state]);return <canvas ref={ref} className="radar-svg" role="img" aria-label={focus?focus.name+' mahalle haritası':'Eskişehir haritası, araç ve seçili rota'}/>;}
export default memo(MapCanvas);
