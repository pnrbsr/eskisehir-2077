import {segmentDistance,nearPath,inside} from './MapData';
import type {Building,MapData,P,Path,POI} from './MapData';
export type Bounds=[number,number,number,number];
export class SpatialGrid<T>{
  private cells=new Map<string,T[]>();
  private large:{item:T;bounds:number[]}[]=[];
  constructor(entries:T[],bounds:(item:T)=>number[],readonly cellSize=96){for(const item of entries){const b=bounds(item),x0=Math.floor(b[0]/cellSize),x1=Math.floor(b[2]/cellSize),z0=Math.floor(b[1]/cellSize),z1=Math.floor(b[3]/cellSize);if((x1-x0+1)*(z1-z0+1)>256){this.large.push({item,bounds:b});continue;}for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){const key=x+','+z,list=this.cells.get(key)||[];list.push(item);this.cells.set(key,list);}}}
  query(x:number,z:number,radius=0){const cx=Math.floor((x-radius)/this.cellSize),cz=Math.floor((z-radius)/this.cellSize);
    if(!this.large.length&&cx===Math.floor((x+radius)/this.cellSize)&&cz===Math.floor((z+radius)/this.cellSize))return this.cells.get(cx+','+cz)||[];
    const found=new Set<T>();for(let xx=Math.floor((x-radius)/this.cellSize);xx<=Math.floor((x+radius)/this.cellSize);xx++)for(let zz=Math.floor((z-radius)/this.cellSize);zz<=Math.floor((z+radius)/this.cellSize);zz++)for(const item of this.cells.get(xx+','+zz)||[])found.add(item);for(const entry of this.large){const b=entry.bounds;if(x+radius>=b[0]&&x-radius<=b[2]&&z+radius>=b[1]&&z-radius<=b[3])found.add(entry.item);}return [...found];}
}
export type RoadSegment={a:P;b:P;road:Path};
type Segment={a:P;b:P;width:number};
function bounds(points:P[]):Bounds{let x=Infinity,z=Infinity,xx=-Infinity,zz=-Infinity;for(const p of points){x=Math.min(x,p[0]);z=Math.min(z,p[1]);xx=Math.max(xx,p[0]);zz=Math.max(zz,p[1]);}return [x,z,xx,zz];}
function segmentBounds(s:Segment):Bounds{const r=s.width/2+.5;return [Math.min(s.a[0],s.b[0])-r,Math.min(s.a[1],s.b[1])-r,Math.max(s.a[0],s.b[0])+r,Math.max(s.a[1],s.b[1])+r];}
const DRIVABLE_ROAD_TYPES=new Set(['primary','secondary','tertiary','residential','unclassified','living_street','service','primary_link','secondary_link','tertiary_link']);
export class WorldSpatial{
  readonly monument:POI|undefined;
  readonly aliMemorial:POI|undefined;
  readonly tracks:SpatialGrid<{a:P;b:P}>;
  private readonly bridges:SpatialGrid<RoadSegment>;
  private readonly drivableRoads:SpatialGrid<RoadSegment>;
  buildings:SpatialGrid<Building>;roads:SpatialGrid<RoadSegment>;rivers:SpatialGrid<Segment>;waterEdges:SpatialGrid<Segment>;parks:SpatialGrid<P[]>;waters:SpatialGrid<P[]>;waterIslands:SpatialGrid<P[]>;places:SpatialGrid<POI>;
  constructor(readonly data:MapData){this.buildings=new SpatialGrid(data.buildings,b=>b.bounds);const roads:RoadSegment[]=[],rivers:Segment[]=[],waterEdges:Segment[]=[];
    this.tracks=new SpatialGrid((data.trams??[]).flatMap(t=>t.points.slice(1).map((b,i)=>({a:t.points[i],b}))),
      ({a,b})=>[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1])],32);
    this.monument=data.pois?.find(p=>p.id===6723756864);
    this.aliMemorial=data.pois?.find(p=>p.id===4937090319);
    for(const road of data.roads)for(let i=1;i<road.points.length;i++)roads.push({a:road.points[i-1],b:road.points[i],road});
    for(const river of data.rivers)for(let i=1;i<river.points.length;i++)rivers.push({a:river.points[i-1],b:river.points[i],width:river.width});
    for(const poly of [...data.waters,...(data.waterIslands??[])])for(let i=1;i<poly.length;i++)waterEdges.push({a:poly[i-1],b:poly[i],width:0});
    const roadBounds=(s:RoadSegment)=>segmentBounds({a:s.a,b:s.b,width:s.road.width+4});
    this.roads=new SpatialGrid(roads,roadBounds);
    this.bridges=new SpatialGrid(roads.filter(s=>s.road.bridge),roadBounds);
    this.drivableRoads=new SpatialGrid(roads.filter(s=>DRIVABLE_ROAD_TYPES.has(s.road.type)&&s.road.width>=3.4),roadBounds);
    this.rivers=new SpatialGrid(rivers,segmentBounds);this.waterEdges=new SpatialGrid(waterEdges,segmentBounds);this.parks=new SpatialGrid(data.parks??[],bounds);this.waters=new SpatialGrid(data.waters,bounds);this.waterIslands=new SpatialGrid(data.waterIslands??[],bounds);this.places=new SpatialGrid(data.pois,p=>[p.x,p.z,p.x,p.z]);}
blockedBuilding(x:number,z:number,r:number,minHeight=0){const {monument,aliMemorial}=this;if(aliMemorial&&minHeight<3&&Math.hypot(x-aliMemorial.x,z-aliMemorial.z)<1+r)return true;if(monument&&minHeight<10&&Math.hypot(x-monument.x,z-monument.z)<4.4+r)return true;for(const b of this.buildings.query(x,z,r)){if(b.height<=minHeight)continue;if(x<b.bounds[0]-r||x>b.bounds[2]+r||z<b.bounds[1]-r||z>b.bounds[3]+r)continue;if(inside([x,z],b.points)||nearPath([x,z],b.points)<r)return true;}return false;}
onDrivableRoad(x:number,z:number){return this.drivableRoads.query(x,z,2.4).some(s=>segmentDistance([x,z],s.a,s.b)<Math.min(2.15,s.road.width*.44));}
staticCollides(x:number,z:number,r:number){const b=this.data.bounds;if(x<b[0]+2||x>b[2]-2||z<b[1]+2||z>b[3]-2)return true;
if(this.onDrivableRoad(x,z))return false;
if(this.blockedBuilding(x,z,r))return true;
if(this.bridgeAt(x,z,r))return false;
return this.inWater(x,z,r);
}
// Circumscribed footprint covers both ends and corners at every yaw.
dryFootprint(x:number,z:number,width:number,depth:number){
  return !this.inWater(x,z,Math.hypot(width,depth)/2+.12);
}
dryBank(x:number,z:number,yaw:number,side:number,offset:number,width:number,depth:number){
  const nx=Math.cos(yaw)*side,nz=Math.sin(yaw)*side;
  for(let d=offset;d<=offset+14;d+=.8){
    const bx=x+nx*d,bz=z+nz*d;
    if(!this.dryFootprint(bx,bz,width,depth))continue;
    if(this.blockedBuilding(bx,bz,1.15)||this.nearRail(bx,bz,2.25)||
      this.roads.query(bx,bz,2).some(s=>segmentDistance([bx,bz],s.a,s.b)<s.road.width/2+.6))return;
    return {x:bx,z:bz};
  }
}
inWater(x:number,z:number,r:number){
const onIsland=this.waterIslands.query(x,z).some(poly=>inside([x,z],poly));
if(!onIsland&&this.waters.query(x,z).some(poly=>inside([x,z],poly)))return true;
if(this.waterEdges.query(x,z,r).some(s=>segmentDistance([x,z],s.a,s.b)<r))return true;
return !onIsland&&this.rivers.query(x,z,r).some(s=>segmentDistance([x,z],s.a,s.b)<s.width/2+r);
}
  nearRail(x:number,z:number,r:number){
    return this.tracks.query(x,z,r).some(s=>segmentDistance([x,z],s.a,s.b)<r);
  }
  bridgeAt(x:number,z:number,radius=0){return this.bridges.query(x,z,Math.max(0,radius)).some(s=>segmentDistance([x,z],s.a,s.b)<s.road.width/2-radius*.3);}
  roadName(x:number,z:number){for(const radius of [25,75,180]){let name='',best=radius;for(const s of this.roads.query(x,z,radius)){if(!s.road.name)continue;const d=segmentDistance([x,z],s.a,s.b);if(d<best){best=d;name=s.road.name;}}if(name)return name;}return 'ESKİŞEHİR';}
}
const shared=new WeakMap<MapData,WorldSpatial>();
export function sharedSpatial(data:MapData){let index=shared.get(data);if(!index){index=new WorldSpatial(data);shared.set(data,index);}return index;}
