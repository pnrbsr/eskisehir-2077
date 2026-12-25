import {buildingOutline,distance,inside} from './MapData';
import type {MapData,P} from './MapData';
import {sharedSpatial} from './Spatial';

export type BoulevardWall={roadId:number;gap:number;walkway:boolean;length:number};

// An outline is counterclockwise in map coordinates. Its right normal faces outside.
// Test the sightline to each nearby section instead of decorating a whole bounding box.
export function boulevardWalls(data:MapData){
  const world=sharedSpatial(data);
  const result=new Map<number,Map<number,BoulevardWall>>();
  const candidates=new Set<import('./MapData').Building>();
  for(const road of data.roads){
    if(road.name!=='Porsuk Bulvarı')continue;
    for(let i=1;i<road.points.length;i++){
      const a=road.points[i-1],b=road.points[i];
      for(const building of world.buildings.query((a[0]+b[0])/2,(a[1]+b[1])/2,distance(a,b)/2+30))
        candidates.add(building);
    }
  }
  for(const building of candidates){
    const tags=building.tags;
    if(tags.localModel||tags.source==='eskisehir-infill'||building.height<3||
      ['roof','shed','garage','garages','industrial','warehouse','construction','ruins'].includes(tags.building))continue;
    const outline=buildingOutline(building.points);
    const walls=new Map<number,BoulevardWall>();
    for(let i=1;i<outline.length;i++){
      const a=outline[i-1],b=outline[i],len=distance(a,b);
      if(len<2.7)continue;
      const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;
      const nx=(b[1]-a[1])/len,nz=(a[0]-b[0])/len;
      for(const seg of world.roads.query(x,z,28)){
        if(seg.road.name!=='Porsuk Bulvarı')continue;
        const dx=seg.b[0]-seg.a[0],dz=seg.b[1]-seg.a[1];
        const t=Math.max(0,Math.min(1,((x-seg.a[0])*dx+(z-seg.a[1])*dz)/(dx*dx+dz*dz||1)));
        const rx=seg.a[0]+dx*t-x,rz=seg.a[1]+dz*t-z;
        const gap=Math.hypot(rx,rz);
        if(gap<1||gap>seg.road.width/2+19||nx*rx+nz*rz<gap*.74||gap>=(walls.get(i)?.gap??Infinity))continue;
        const nearby=world.buildings.query(x,z,gap);
        let clear=true;
        for(let s=.5;s<gap-.25;s+=1){
          const p:P=[x+rx*s/gap,z+rz*s/gap];
          if(nearby.some(other=>p[0]>=other.bounds[0]&&p[0]<=other.bounds[2]&&p[1]>=other.bounds[1]&&p[1]<=other.bounds[3]&&inside(p,other.points))){
            clear=false;break;
          }
        }
        if(clear)walls.set(i,{roadId:seg.road.id,gap,walkway:seg.road.type==='pedestrian',length:len});
      }
    }
    if(walls.size)result.set(building.id,walls);
  }
  return result;
}
