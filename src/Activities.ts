import {distance,length,nearPath,sample,segmentDistance} from './MapData';
import type {MapData,P} from './MapData';
import {findStreetRoute} from './Route';

export type SprintTrack={id:string;name:string;finish:string;points:P[];checkpoints:P[];meters:number};
export type RaceState={phase:'countdown'|'running'|'finished'|'failed';name:string;finish:string;elapsed:number;penalty:number;damage:number;countdown:number;checkpoint:number;total:number;route:P[];next:P|null;meters:number;best:number|null;newBest:boolean;message:string};
export type ActivityState={race?:RaceState};
export type Driver={x:number;z:number;speed:number;driving:boolean};
const driveable=(data:MapData)=>data.roads.filter(r=>!['pedestrian','footway','path','steps','cycleway','motorway','motorway_link'].includes(r.type)&&r.width>=5&&!['no','private'].includes(r.tags?.access)&&r.tags?.motor_vehicle!=='no'&&length(r.points)>25);

export function createSprint(data:MapData,start:P,long=false):SprintTrack{
  const target=long?1500:650;
  const candidates=driveable(data).map(road=>{const p=sample(road.points,length(road.points)*.6);return {road,point:[p.x,p.z] as P,rank:Math.abs(Math.hypot(p.x-start[0],p.z-start[1])-target*.65)};}).filter(c=>distance(start,c.point)>150).sort((a,b)=>a.rank-b.rank).slice(0,14);
  let best:{road:string;points:P[];meters:number;score:number}|null=null;
  for(const candidate of candidates){const route=findStreetRoute(data,start,candidate.point,true);if(!route||route.meters<220||route.meters>target*2.5)continue;const score=Math.abs(route.meters-target);if(!best||score<best.score)best={road:candidate.road.name||'Bitiş noktası',points:route.points,meters:route.meters,score};if(score<target*.15)break;}
  if(!best)throw Error('Bu konumda bağlı bir yarış parkuru bulunamadı. Ana caddeye geçip tekrar dene.');
  const total=length(best.points),count=Math.min(16,Math.max(4,Math.ceil(total/90))),checkpoints:P[]=[];
  for(let i=1;i<=count;i++){const p=sample(best.points,total*i/count);checkpoints.push([p.x,p.z]);}
  const first=best.points[0],last=checkpoints[checkpoints.length-1];
  return {id:[Math.round(first[0]/10),Math.round(first[1]/10),Math.round(last[0]/10),Math.round(last[1]/10),long?'long':'short'].join('-'),name:long?'Uzun Rota':'Kent Sprinti',finish:best.road,points:best.points,checkpoints,meters:Math.round(total)};
}

export class RaceSession{
  state:RaceState;previous:P;time=0;lastCollision=-10;track:SprintTrack;directions:P[];
  constructor(track:SprintTrack,start:P){this.track=track;this.previous=start;this.directions=track.checkpoints.map(p=>{let best=Infinity,dir:P=[0,-1];for(let i=1;i<track.points.length;i++){const a=track.points[i-1],b=track.points[i],d=segmentDistance(p,a,b),len=distance(a,b);if(d<best&&len>.01){best=d;dir=[(b[0]-a[0])/len,(b[1]-a[1])/len];}}return dir;});let best:number|null=null;try{const saved=Number(localStorage.getItem('esk-race-'+track.id));if(Number.isFinite(saved)&&saved>0)best=saved;}catch{/* Browser storage is optional. */}
    this.state={phase:'countdown',name:track.name,finish:track.finish,elapsed:0,penalty:0,damage:0,countdown:3,checkpoint:0,total:track.checkpoints.length,route:track.points,next:track.checkpoints[0],meters:track.meters,best,newBest:false,message:'Kontrol noktalarını sırayla geç.'};}
  collision(impact:number){if(this.state.phase!=='running'||impact<2||this.time-this.lastCollision<.8)return;this.lastCollision=this.time;this.state.damage=Math.min(100,this.state.damage+Math.max(2,Math.round(impact*2)));this.state.penalty+=2;if(this.state.damage>=100)this.fail('Araç hasarı sınırı aşıldı.');}
  fail(message:string){if(['finished','failed'].includes(this.state.phase))return;this.state.phase='failed';this.state.message=message;this.state.next=null;}
  update(dt:number,driver:Driver){const s=this.state;if(['finished','failed'].includes(s.phase))return;this.time+=dt;if(!driver.driving){this.fail('Yarış sırasında araçtan indin.');return;}
    const current:P=[driver.x,driver.z];if(distance(this.previous,current)>Math.max(12,Math.abs(driver.speed)*dt*3+2)){this.fail('Konum değiştirildi; bu deneme sayılmadı.');return;}
    if(s.phase==='countdown'){s.countdown=Math.max(0,s.countdown-dt);if(s.countdown<.00001)s.countdown=0;this.previous=current;if(s.countdown<=0){s.phase='running';s.message='Başla!';}return;}
    s.elapsed+=dt;if(nearPath(current,this.track.points)>40)s.message='Parkur dışındasın. Haritadaki çizgiye dön.';else s.message='Sonraki sarı kapıya ilerle.';
    while(s.checkpoint<s.total){const p=this.track.checkpoints[s.checkpoint],dir=this.directions[s.checkpoint],before=(this.previous[0]-p[0])*dir[0]+(this.previous[1]-p[1])*dir[1],after=(current[0]-p[0])*dir[0]+(current[1]-p[1])*dir[1];if(before>.5||after<-.1||segmentDistance(p,this.previous,current)>3.5)break;s.checkpoint++;s.next=this.track.checkpoints[s.checkpoint]||null;}
    this.previous=current;
    if(s.checkpoint===s.total){s.phase='finished';s.message='Sprint tamamlandı!';const result=s.elapsed+s.penalty;s.newBest=s.best===null||result<s.best;if(s.newBest){s.best=result;try{localStorage.setItem('esk-race-'+this.track.id,String(result));}catch{/* Optional. */}}}
  }
}

export function formatTime(seconds:number){const cs=Math.round(Math.max(0,seconds)*100);return Math.floor(cs/6000).toString().padStart(2,'0')+':'+Math.floor(cs%6000/100).toString().padStart(2,'0')+'.'+(cs%100).toString().padStart(2,'0');}
