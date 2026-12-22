import {segmentDistance,measurePath} from './MapData';
import type {MapData,P,Path} from './MapData';
import {sharedSpatial,SpatialGrid} from './Spatial';
import type {WorldSpatial} from './Spatial';

const vehicle = new Set(['primary','secondary','tertiary','unclassified','residential','service','living_street','trunk','road']);
function carriageway(road:Path){
  return !road.bridge && (vehicle.has(road.type)||road.type.endsWith('_link'));
}

export function crossingStripes(road:Path,world:WorldSpatial){
  const marks=road.tags['crossing:markings'], kind=road.tags.crossing;
  const stripes:[P,P][]=[];
  if(road.bridge||marks==='no'||kind==='unmarked'||!(marks==='yes'||marks==='zebra'||kind==='marked'||kind==='zebra'))return stripes;
  const path=measurePath(road.points);
  for(let offset=.42;offset<path.length-.42;offset+=.82){
    const {x,z}=path.sample(offset);
    if(!world.roads.query(x,z).some(s=>carriageway(s.road)&&segmentDistance([x,z],s.a,s.b)<s.road.width/2-.3))continue;
    const a=path.sample(offset-.22),b=path.sample(offset+.22);
    stripes.push([[a.x,a.z],[b.x,b.z]]);
  }
  return stripes;
}

// A stop node often describes a point on the rail, not the shelter footprint.
export function tramShelters(data:MapData){
  const world=sharedSpatial(data);
  const segments=data.trams.flatMap(t=>t.points.slice(1).map((b,i)=>({a:t.points[i],b})));
  const tracks=new SpatialGrid(segments,({a,b})=>[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1])]);
  const placed:{x:number;z:number;yaw:number;name:string}[]=[];
  for(const stop of data.stops??[]){
    let best=20, yaw=0, cx=0, cz=0;
    for(const {a,b} of tracks.query(stop.x,stop.z,20)){
      const dx=b[0]-a[0], dz=b[1]-a[1], len2=dx*dx+dz*dz;
      if(!len2)continue;
      const t=Math.max(0,Math.min(1,((stop.x-a[0])*dx+(stop.z-a[1])*dz)/len2));
      const x=a[0]+t*dx,z=a[1]+t*dz,d=Math.hypot(x-stop.x,z-stop.z);
      if(d>=best)continue;
      best=d;cx=x;cz=z;yaw=Math.atan2(dx,-dz);
    }
    if(best===20)continue;
    const side=(stop.x-cx)*Math.cos(yaw)+(stop.z-cz)*Math.sin(yaw)>0?-1:1;
    search: for(const offset of [3.25,4.5,6,7.5,9])for(const dir of [side,-side]){
      const angle=yaw+(dir<0?Math.PI:0), nx=Math.cos(angle),nz=Math.sin(angle);
      const x=cx-offset*nx,z=cz-offset*nz;
      if(placed.some(s=>Math.hypot(s.x-x,s.z-z)<5.5))continue;
      const clear=[-2.4,-1.2,0,1.2,2.4].every(d=>{
        const px=x-d*nz,pz=z+d*nx;
        return !world.blockedBuilding(px,pz,1.1)&&!world.inWater(px,pz,1)
          &&!tracks.query(px,pz,2.6).some(s=>segmentDistance([px,pz],s.a,s.b)<2.6)
          &&!world.roads.query(px,pz,1).some(s=>carriageway(s.road)&&segmentDistance([px,pz],s.a,s.b)<s.road.width/2+.85);
      });
      if(clear){placed.push({x,z,yaw:angle,name:stop.name});break search;}
    }
  }
  return placed;
}
