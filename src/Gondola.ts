import {distance,joinLines,length,sample} from './MapData';
import type {MapData,P} from './MapData';
import {sharedSpatial} from './Spatial';

export const gondolaDock: P = [-113.7,-88.7];
export const gondolaRoute: P[] = [
  [-120.5,-84.8],[-133,-85.5],[-153,-86],[-174,-92],
  [-195,-99],[-214,-107],[-230,-116],
];
export type GondolaStation={id:number;name:string;dock:P;route:P[];routeLength:number};
const cruise=4.6;
const turnSeconds=2.5;
export const gondolaBoardingRadius=7;
export const mainGondola:GondolaStation={
  id:11944322669,name:'Porsuk Gondol İskelesi',dock:gondolaDock,route:gondolaRoute,routeLength:length(gondolaRoute),
};
export const gondolaTripDuration=(station:GondolaStation)=>2*station.routeLength/cruise+turnSeconds;
export const gondolaDuration=gondolaTripDuration(mainGondola);

export function gondolaPose(elapsed=0,station=mainGondola) {
  const {route,routeLength}=station;
  const legSeconds=routeLength/cruise;
  const gondolaDuration=gondolaTripDuration(station);
  const time=Math.max(0,Math.min(gondolaDuration,elapsed));
  const returning=time>=legSeconds+turnSeconds;
  const turning=time>=legSeconds&&!returning;
  const distance=returning?routeLength-(time-legSeconds-turnSeconds)*cruise:Math.min(routeLength,time*cruise);
  const point=sample(route,distance);
  const from=sample(route,Math.max(0,distance-2));
  const to=sample(route,Math.min(routeLength,distance+2));
  const turn=returning?Math.PI:turning?Math.PI*(time-legSeconds)/turnSeconds:0;
  return {
    x:point.x,z:point.z,yaw:Math.atan2(to.x-from.x,from.z-to.z)+turn,
    speed:turning||time===0||time>=gondolaDuration?0:cruise,
    arrived:time>=gondolaDuration,
  };
}

const cached=new WeakMap<MapData,GondolaStation[]>();

export function gondolaStations(data:MapData){
  const saved=cached.get(data);
  if(saved)return saved;
  const stations:GondolaStation[]=data.pois.some(p=>p.id===mainGondola.id)?[mainGondola]:[];
  const index=sharedSpatial(data);
  const [west,north,east,south]=data.bounds;
  const inBounds=(x:number,z:number)=>x>west+8&&x<east-8&&z>north+8&&z<south-8;
  const navigable=(x:number,z:number)=>inBounds(x,z)&&index.inWater(x,z,0)
    &&!index.bridgeAt(x,z,-.8)&&!index.blockedBuilding(x,z,.12);
  const canSail=(station:GondolaStation)=>{
    const duration=gondolaTripDuration(station);
    for(let t=0;t<=duration;t+=.4){
      const {x,z,yaw}=gondolaPose(t,station), dx=Math.sin(yaw),dz=-Math.cos(yaw);
      for(const forward of [-2.65,0,2.65])for(const side of [-.74,.74]){
        if(!navigable(x+dx*forward-dz*side,z+dz*forward+dx*side))return false;
      }
    }
    return true;
  };
  const porsukWays=data.rivers.filter(r=>r.id===123309384||(r.name||'').toLocaleLowerCase('tr').includes('porsuk'));
  const riverLines=joinLines(porsukWays.map(r=>r.points)).filter(l=>length(l)>80);
  if(!riverLines.length){cached.set(data,stations);return stations;}
  for(const riverPoints of riverLines){
  const riverLength=length(riverPoints);
  for(let along=30;along<riverLength-30;along+=22){
    const origin=sample(riverPoints,along);
    const boat:P=[origin.x,origin.z];
    if(!navigable(...boat)||stations.some(station=>distance(boat,station.route[0])<210))continue;
    let dock:P|undefined;
    for(const side of [-1,1]){
      const nx=side*Math.cos(origin.yaw),nz=side*Math.sin(origin.yaw);
      for(let offset=5;offset<=18;offset+=.75){
        const point:P=[origin.x+nx*offset,origin.z+nz*offset];
        if(index.blockedBuilding(...point,.5))break;
        if(index.staticCollides(...point,.65)||index.bridgeAt(...point,-2))continue;
        const hasAccess=index.roads.query(...point,15).some(segment=>{
          if(segment.road.bridge||['primary','motorway','trunk'].includes(segment.road.type))return false;
          const [ax,az]=segment.a,[bx,bz]=segment.b;
          const dx=bx-ax,dz=bz-az,denominator=dx*dx+dz*dz;
          if(denominator<.01)return false;
          const t=Math.max(0,Math.min(1,((point[0]-ax)*dx+(point[1]-az)*dz)/denominator));
          const target:P=[ax+t*dx,az+t*dz];
          if(distance(point,target)>10)return false;
          for(let u=0;u<=1;u+=.2){
            if(index.staticCollides(point[0]+(target[0]-point[0])*u,point[1]+(target[1]-point[1])*u,.45))return false;
          }
          return true;
        });
        if(hasAccess){dock=point;break;}
      }
      if(dock)break;
    }
    if(!dock)continue;
    const name='Porsuk Gondol İskelesi '+(stations.length+1);
    let found=false;
    for(const metres of [92,64,42]){
      for(const direction of [1,-1]){
        if(along+metres*direction<0||along+metres*direction>riverLength)continue;
        const route:P[]=Array.from({length:Math.ceil(metres/4)+1},(_,i)=>{
          const p=sample(riverPoints,along+Math.min(i*4,metres)*direction);
          return [p.x,p.z];
        });
        const station={id:-260100-stations.length,name,dock,route,routeLength:length(route)};
        if(canSail(station)){stations.push(station);found=true;break;}
      }
      if(found)break;
    }
  }
  }
  cached.set(data,stations);
  return stations;
}
