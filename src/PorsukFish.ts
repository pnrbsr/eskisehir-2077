import * as T from 'three';
import {inside,length,measurePath,segmentDistance} from './MapData';
import type {MapData,P} from './MapData';
import {sharedSpatial} from './Spatial';

type Spot={x:number;z:number;dx:number;dz:number};
const spotCache=new WeakMap<MapData,Spot[]>();
export function fishSpots(data:MapData){
  const cached=spotCache.get(data);
  if(cached)return cached;
  const world=sharedSpatial(data),spots:Spot[]=[];
  for(const river of data.rivers){
    if(river.name!=='Porsuk Çayı'||length(river.points)<25)continue;
    const path=measurePath(river.points);
    for(let d=6;d<path.length-4;d+=9){
      const p=path.sample(d);
      if(p.x< -1420||p.x>330||Math.abs(p.z)>520)continue;
      const dx=Math.sin(p.yaw),dz=-Math.cos(p.yaw);
      for(const side of [-1,1]){
        const x=p.x-dz*side*3,z=p.z+dx*side*3;
        const point:P=[x,z];
        if(!world.waters.query(x,z).some(poly=>inside(point,poly)))continue;
        if(world.waterIslands.query(x,z).some(poly=>inside(point,poly)))continue;
        if(world.waterEdges.query(x,z,2.1).some(s=>segmentDistance(point,s.a,s.b)<2.1))continue;
        if(world.roads.query(x,z,12).some(s=>segmentDistance(point,s.a,s.b)<s.road.width/2+2.5))continue;
        if(world.nearRail(x,z,4)||world.blockedBuilding(x,z,2))continue;
        spots.push({x,z,dx:dx*side,dz:dz*side});
      }
    }
  }
  spotCache.set(data,spots);
  return spots;
}

// One small silver fish, longitudinal axis +X. The tail bends independently.
export function fishGeometry(){
  const pos:number[]=[],colors:number[]=[],indices:number[]=[];
  const rings=[[.157,.011],[.109,.042],[.015,.055],[-.07,.039],[-.136,.013]];
  const c=new T.Color();
  for(const [x,r] of rings){
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5,y=Math.cos(a);
      pos.push(x,r*y,r*.6*Math.sin(a));
      c.setHex(y>.3?0x385858:y<-.3?0xe6e1bd:0x9bbcb5);
      colors.push(c.r,c.g,c.b);
    }
  }
  for(let k=0;k<4;k++)for(let i=0;i<10;i++){
    const a=k*10+i,b=k*10+(i+1)%10;
    indices.push(a,b,a+10,b,b+10,a+10);
  }
  for(let i=1;i<9;i++)indices.push(0,i,i+1);
  function fin(a:P,b:P,d:P){
    const i=pos.length/3;
    for(const [x,y] of [a,b,d]){pos.push(x,y,0);colors.push(.14,.215,.185);}
    indices.push(i,i+1,i+2);
  }
  fin([-.128,0],[-.21,.057],[-.187,0]);
  fin([-.128,0],[-.187,0],[-.21,-.057]);
  fin([.035,.048],[-.048,.08],[-.066,.03]);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  return geo;
}

export class PorsukFish {
  private spots:Spot[];
  private fish=new T.Mesh(fishGeometry(),new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.35,metalness:.23}));
  private ripple=new T.Mesh(new T.RingGeometry(.945,1,28),new T.MeshBasicMaterial({color:0xccecea,transparent:true,depthWrite:false}));
  private active?:Spot;
  private next=0;
  private since=-1;
  private start=0;
  private previous=-1;
  private duration=.53;
  private stride=1.15;
  private heading=new T.Vector3();
  constructor(scene:T.Scene,data:MapData,boats:ReadonlyArray<{group:T.Object3D}>=[]){
    this.spots=fishSpots(data).filter(p=>!boats.some(({group})=>
      (group.position.x-p.x)**2+(group.position.z-p.z)**2<16));
    this.fish.visible=this.ripple.visible=false;
    this.ripple.rotation.x=-Math.PI/2;
    this.fish.rotation.order='YXZ';
    scene.add(this.fish,this.ripple);
  }
  update(time:number,camera:T.Camera,speed:number,aboard:boolean){
    if(!this.active){
      if(time<this.next)return;
      if(!aboard&&Math.abs(speed)>2.7){this.since=-1;this.next=time+.45;return;}
      this.next=time+.35;
      const pos=camera.position;
      if(pos.x< -1450||pos.x>365||Math.abs(pos.z)>550){this.since=-1;return;}
      camera.getWorldDirection(this.heading);
      let best=-1,score=Infinity;
      for(let i=0;i<this.spots.length;i++){
        const p=this.spots[i],dx=p.x-pos.x,dz=p.z-pos.z,d2=dx*dx+dz*dz;
        if(d2<16||d2>31*31)continue;
        const forward=dx*this.heading.x+dz*this.heading.z;
        if(forward<Math.sqrt(d2)*.79||Math.abs(pos.y+forward*this.heading.y)>forward*.5)continue;
        const cost=d2+(i===this.previous?145:0);
        if(cost<score){score=cost;best=i;}
      }
      if(best<0){this.since=-1;return;}
      if(this.since<0)this.since=time;
      if(time-this.since<(aboard ? .5 : 1.1))return;
      this.fish.scale.setScalar(1.28);
      this.active=this.spots[best];this.previous=best;
      this.since=-1;this.start=time;
      this.duration=.5+.08*Math.random();
      this.stride=1+Math.random()*.32;
      this.next=time+12+Math.random()*12;
    }
    const p=this.active,t=time-this.start,flight=this.duration;
    // Start and end beneath the surface. Pitch follows the ballistic velocity.
    const travel=this.stride*(t/flight-.5);
    this.fish.visible=t<=flight;
    if(this.fish.visible){
      this.fish.position.set(p.x+p.dx*travel,.025-.135+4.905*t*(flight-t),p.z+p.dz*travel);
      this.fish.rotation.set(0,Math.atan2(-p.dz,p.dx),Math.atan2(9.81*(flight/2-t),this.stride/flight),'YXZ');
      const coords=this.fish.geometry.getAttribute('position');
      const flick=.037*Math.sin(38*t);
      for(let i=50;i<56;i++)coords.setZ(i,coords.getX(i)<-.16?flick:0);
      coords.needsUpdate=true;
    }
    const landing=t>flight-.055;
    const age=landing?t-flight+.055:t;
    const life=landing?1.15:.4;
    this.ripple.visible=age<life;
    if(this.ripple.visible){
      const offset=(landing?1:-1)*this.stride*.4;
      this.ripple.position.set(p.x+p.dx*offset,.04,p.z+p.dz*offset);
      this.ripple.scale.setScalar(.08+.69*age);
      this.ripple.material.opacity=.48*(1-age/life);
    }
    if(t>flight+1.15)this.active=undefined;
  }
  dispose(){
    for(const obj of [this.fish,this.ripple]){
      obj.removeFromParent();obj.material.dispose();obj.geometry.dispose();
    }
  }
}
