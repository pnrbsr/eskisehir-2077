import {sharedSpatial} from './Spatial';
import {distance} from './MapData';
import type {MapData,P,Path} from './MapData';
type Edge={to:number;cost:number;segment?:Segment};
type Segment={from:number;to:number;a:P;b:P;cost:number;forward:boolean;reverse:boolean;clear?:boolean};
type Graph={points:P[];edges:Edge[][];segments:Segment[]};
const cached=new WeakMap<MapData,{walk?:Graph;drive?:Graph}>();
const pedestrianRoads=new Set(['footway','path','steps','pedestrian','cycleway','corridor']);
function directionTag(road:Path,driving:boolean){
  const tags=road.tags||{};
  if(!driving)return tags['oneway:foot']||'no';
  return tags['oneway:motorcar']||tags['oneway:motor_vehicle']||tags.oneway
    ||(road.type==='motorway'||tags.junction==='roundabout'?'yes':'no');
}
export function carDirection(road:Path){
  const value=directionTag(road,true);
  return value==='-1'?-1:['yes','1','true'].includes(value)?1:0;
}
export function roadAllowsCars(road:Path){const t=road.tags||{};const forbidden=new Set(['no','private','permit','customers','delivery','agricultural','forestry']);if(forbidden.has(t.access)||forbidden.has(t.vehicle)||forbidden.has(t.motor_vehicle)||forbidden.has(t.motorcar)||['construction','proposed','abandoned','platform'].includes(road.type))return false;if(pedestrianRoads.has(road.type)&&!['yes','designated'].includes(t.motor_vehicle))return false;if(road.type==='service'&&['driveway','parking_aisle','emergency_access'].includes(t.service)&&!['yes','designated'].includes(t.motor_vehicle))return false;return true;}
function graph(data:MapData,driving:boolean){let entry=cached.get(data);if(!entry){entry={};cached.set(data,entry);}const key=driving?'drive':'walk';if(entry[key])return entry[key]!;
const points:P[]=[],edges:Graph['edges']=[],segments:Segment[]=[],ids=new Map<string,number>();
const node=(p:P)=>{const key=Math.round(p[0]*5)+','+Math.round(p[1]*5);let id=ids.get(key);if(id===undefined){id=points.length;ids.set(key,id);points.push(p);edges.push([]);}return id;};
for(const road of data.roads){const tags=road.tags||{};if(driving?!roadAllowsCars(road):['no','private'].includes(tags.access)||tags.foot==='no')continue;if(!driving&&['motorway','motorway_link','trunk','trunk_link'].includes(road.type))continue;const bounds=data.bounds;
const oneWay=directionTag(road,driving),forward=oneWay!=='-1',reverse=!['yes','1','true'].includes(oneWay);
for(let i=1;i<road.points.length;i++){const a=road.points[i-1],b=road.points[i];if([a,b].some(p=>p[0]<bounds[0]+2||p[0]>bounds[2]-2||p[1]<bounds[1]+2||p[1]>bounds[3]-2))continue;const from=node(a),to=node(b),cost=distance(a,b);if(cost<.01)continue;const segment={from,to,a,b,cost,forward,reverse};if(forward)edges[from].push({to,cost,segment});if(reverse)edges[to].push({to:from,cost,segment});segments.push(segment);}}
return entry[key]={points,edges,segments};}
class Queue{items:{id:number;cost:number}[]=[];push(item:{id:number;cost:number}){const a=this.items;a.push(item);let i=a.length-1;while(i>0){const p=(i-1)>>1;if(a[p].cost<=item.cost)break;a[i]=a[p];i=p;}a[i]=item;}pop(){const a=this.items,first=a[0],last=a.pop();if(a.length&&last){let i=0;while(i*2+1<a.length){let child=i*2+1;if(child+1<a.length&&a[child+1].cost<a[child].cost)child++;if(a[child].cost>=last.cost)break;a[i]=a[child];i=child;}a[i]=last;}return first;}}
export function findStreetRoute(data:MapData,start:P,goal:P,driving=false){const g=graph(data,driving);if(!g.segments.length)return null;const index=sharedSpatial(data);
const radius=driving?1.275:.4;
function clear(s:Segment){
  if(s.clear!==undefined)return s.clear;
  const steps=Math.ceil(s.cost/(driving?1:.55));
  const dx=(s.b[0]-s.a[0])/s.cost,dz=(s.b[1]-s.a[1])/s.cost;
  const span=driving?2.5-radius:0;
  for(let i=-1;i<=steps+1;i++){
    const k=i<0?-span:i>steps?s.cost+span:s.cost*i/steps;
    if(index.staticCollides(s.a[0]+dx*k,s.a[1]+dz*k,radius))return s.clear=false;
  }
  return s.clear=true;
}
const nearest=(p:P)=>{let best=Infinity,result:{segment:Segment;t:number;point:P}|null=null;for(const segment of g.segments){const {a,b}=segment,dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz)));const point:P=[a[0]+dx*t,a[1]+dz*t],d=distance(p,point);if(d<best&&clear(segment)){best=d;result={segment,t,point};}}return result;};const source=nearest(start),target=nearest(goal);
if(!source||!target||distance(source.point,start)>(driving?14:10))return null;
const from=g.points.length,to=from+1,points=[...g.points,source.point,target.point],extra=new Map<number,Edge[]>();const add=(a:number,b:number,cost:number)=>{const list=extra.get(a)||[];list.push({to:b,cost});extra.set(a,list);};
if(source.segment.forward)add(from,source.segment.to,(1-source.t)*source.segment.cost);if(source.segment.reverse)add(from,source.segment.from,source.t*source.segment.cost);if(target.segment.forward)add(target.segment.from,to,target.t*target.segment.cost);if(target.segment.reverse)add(target.segment.to,to,(1-target.t)*target.segment.cost);if(source.segment===target.segment){const delta=target.t-source.t;if(delta>=0&&source.segment.forward||delta<=0&&source.segment.reverse)add(from,to,Math.abs(delta)*source.segment.cost);}
if(source.t<.000001)add(from,source.segment.from,0);if(source.t>.999999)add(from,source.segment.to,0);if(target.t<.000001)add(target.segment.from,to,0);if(target.t>.999999)add(target.segment.to,to,0);
const costs=new Float64Array(points.length);costs.fill(Infinity);costs[from]=0;const previous=new Int32Array(points.length);previous.fill(-1);const queue=new Queue();queue.push({id:from,cost:0});
while(queue.items.length){const current=queue.pop();if(current.cost>costs[current.id]+distance(points[current.id],target.point))continue;if(current.id===to)break;for(const edge of [...(g.edges[current.id]||[]),...(extra.get(current.id)||[])]){const cost=costs[current.id]+edge.cost;if(cost<costs[edge.to]&&(!edge.segment||clear(edge.segment))){costs[edge.to]=cost;previous[edge.to]=current.id;queue.push({id:edge.to,cost:cost+distance(points[edge.to],target.point)});}}}
if(!Number.isFinite(costs[to]))return null;const route:P[]=[];for(let id=to;id!==-1;id=previous[id])route.push(points[id]);route.reverse();return {points:route,access:target.point,meters:Math.round(costs[to])};}

export function placeCategory(type:string){if(['cafe','restaurant','fast_food','bakery','confectionery','ice_cream','bar','pub','food_court'].includes(type))return 'Yeme içme';if(['museum','gallery','attraction','artwork','theatre','cinema','library'].includes(type))return 'Kültür';return 'Diğer';}
