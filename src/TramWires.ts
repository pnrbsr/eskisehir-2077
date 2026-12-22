import * as T from 'three';
import {measurePath,segmentDistance} from './MapData';
import type {MapData} from './MapData';
import {sharedSpatial} from './Spatial';

// The alignment follows the track data. Support intervals and cantilevers are estimated.
export function tramWires(data:MapData,ground:(x:number,z:number)=>number){
  const world=sharedSpatial(data);
  const beams:T.Matrix4[]=[],posts:T.Vector3[]=[];
  const up=new T.Vector3(0,1,0),work=new T.Object3D();
  function beam(a:T.Vector3,b:T.Vector3,width:number){
    const axis=b.clone().sub(a),length=axis.length();
    if(length<.02)return;
    work.position.lerpVectors(a,b,.5);
    work.scale.set(width,length,width);
    work.quaternion.setFromUnitVectors(up,axis.normalize());
    work.updateMatrix();
    beams.push(work.matrix.clone());
  }
  const at=(x:number,z:number)=>new T.Vector3(x,ground(x,z)+5.55,z);
  for(const line of data.trams){
    if(line.tags?.tunnel==='yes'||line.points.length<2)continue;
    let last=at(...line.points[0]);
    for(let i=1;i<line.points.length;i++){
      const a=line.points[i-1],b=line.points[i];
      const count=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/10);
      for(let j=1;j<=count;j++){
        const next=at(a[0]+(b[0]-a[0])*j/count,a[1]+(b[1]-a[1])*j/count);
        beam(last,next,.032);
        last=next;
      }
    }
    const path=measurePath(line.points);
    for(let d=9;d<path.length;d+=32){
      const p=path.sample(d),wire=at(p.x,p.z);
      const arm=wire.clone().addScaledVector(up,.22);
      const existing=posts.find(q=>q.distanceTo(arm)<5);
      if(existing){
        beam(existing,arm,.073);
        beam(arm,wire,.07);
        continue;
      }
      for(const offset of [2.6,-2.6,3.8,-3.8,5.2,-5.2]){
        const x=p.x+Math.cos(p.yaw)*offset,z=p.z+Math.sin(p.yaw)*offset;
        if(world.nearRail(x,z,2)||world.blockedBuilding(x,z,.55)||world.inWater(x,z,.35))continue;
        if(world.roads.query(x,z,.6).some(s=>segmentDistance([x,z],s.a,s.b)<s.road.width/2+.25))continue;
        const foot=new T.Vector3(x,ground(x,z),z);
        const head=new T.Vector3(x,arm.y,z);
        if(posts.some(q=>q.distanceTo(head)<8))continue;
        posts.push(head);
        beam(foot,head.clone().addScaledVector(up,1.15),.135);
        beam(foot,foot.clone().addScaledVector(up,.88),.24);
        beam(head,arm,.083);
        beam(head.clone().addScaledVector(up,1),head.clone().lerp(arm,.83),.043);
        beam(arm,wire,.07);
        break;
      }
    }
  }
  return beams;
}
