// Most OSM streets carry no width, so the default is often wider than the real gap
// between buildings. Narrow the drawn road, side by side, where a wall is in the way.
import {buildingOutline,distance,inside} from './MapData';
import type {Building,P} from './MapData';
import type {RoadSegment,SpatialGrid} from './Spatial';

/** A centreline vertex with the half width to draw on each side. */
export type RoadPoint={p:P;left:number;right:number;bend:boolean};

// taper: how many metres a side may widen per metre of road.
const step=2,margin=.5,narrowest=1.3,taper=.2;

/** Select the wall whose outward face meets a nearby surface street. */
export function streetFacade(outline:P[],roads:SpatialGrid<RoadSegment>){
  let edge=0,best=Infinity;
  for(let i=1;i<outline.length;i++){
    const a=outline[i-1],b=outline[i],len=distance(a,b);
    if(len<2.5)continue;
    const nx=(b[1]-a[1])/len,nz=(a[0]-b[0])/len;
    const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;
    for(const segment of roads.query(x,z,24)){
      const {a,b,road}=segment;
      if(road.bridge||(road.tags?.tunnel&&road.tags.tunnel!=='no'))continue;
      const dx=b[0]-a[0],dz=b[1]-a[1],lengthSquared=dx*dx+dz*dz;
      if(lengthSquared<.01)continue;
      const along=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/lengthSquared));
      const rx=a[0]+dx*along-x,rz=a[1]+dz*along-z;
      const offset=Math.hypot(rx,rz);
      if(offset>24||rx*nx+rz*nz<offset*.45||offset<.3)continue;
      const score=offset+6*(1-Math.abs((dx*nz-dz*nx)/Math.sqrt(lengthSquared)));
      if(score<best){best=score;edge=i;}
    }
  }
  return edge;
}

/** Distance from `from` along the unit vector `dir` to the first of the walls, or Infinity. */
function wallDistance(from:P,dir:P,walls:P[][]){
  let best=Infinity;
  for(const ring of walls)for(let i=1;i<ring.length;i++){
    const a=ring[i-1],ex=ring[i][0]-a[0],ez=ring[i][1]-a[1],cross=dir[0]*ez-dir[1]*ex;
    if(Math.abs(cross)<1e-9)continue;
    const dx=a[0]-from[0],dz=a[1]-from[1],along=(dx*ez-dz*ex)/cross,edge=(dx*dir[1]-dz*dir[0])/cross;
    if(along>=0&&edge>=0&&edge<=1&&along<best)best=along;
  }
  return best;
}

export function fitRoad(points:P[],width:number,buildings:SpatialGrid<Building>):RoadPoint[]{
  const half=width/2,reach=half+margin,result:RoadPoint[]=[];
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],len=distance(a,b);
    if(len<.02)continue;
    const nx=(b[1]-a[1])/len,nz=-(b[0]-a[0])/len,count=Math.max(1,Math.ceil(len/step));
    const samples=Array.from({length:count+1},(_,k)=>{
      const p:P=[a[0]+(b[0]-a[0])*k/count,a[1]+(b[1]-a[1])*k/count];
      let walls=buildings.query(p[0],p[1],reach).filter(h=>p[0]>=h.bounds[0]-reach&&p[0]<=h.bounds[2]+reach&&p[1]>=h.bounds[1]-reach&&p[1]<=h.bounds[3]+reach).map(h=>buildingOutline(h.points));
      // A street running under or through a building cannot be fitted to it.
      walls=walls.filter(ring=>!inside(p,ring));
      const side=(sign:number)=>Math.max(Math.min(narrowest,half),Math.min(half,wallDistance(p,[nx*sign,nz*sign],walls)-margin));
      return {p,left:side(1),right:side(-1)};
    });
    // Hold the narrowest width over a few metres, then taper, so kerbs do not zigzag.
    const fitted=samples.map((s,k)=>{const near=samples.slice(Math.max(0,k-2),k+3);return {p:s.p,left:Math.min(...near.map(n=>n.left)),right:Math.min(...near.map(n=>n.right)),bend:false}});
    const rise=taper*len/count;
    for(const key of ['left','right'] as const){
      for(let k=1;k<=count;k++)fitted[k][key]=Math.min(fitted[k][key],fitted[k-1][key]+rise);
      for(let k=count-1;k>=0;k--)fitted[k][key]=Math.min(fitted[k][key],fitted[k+1][key]+rise);
    }
    // Only keep the corners of the width profile; a straight full-width road stays two points.
    const corner=(k:number)=>(['left','right'] as const).some(key=>Math.abs(fitted[k-1][key]+fitted[k+1][key]-2*fitted[k][key])>.02);
    const kept=fitted.filter((_,k)=>k===0||k===count||corner(k));
    if(result.length){result[result.length-1].bend=true;}
    result.push(...kept);
  }
  return result;
}
