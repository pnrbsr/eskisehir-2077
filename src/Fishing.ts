import * as T from 'three';
import {fishGeometry,fishSpots} from './PorsukFish';
import type {MapData} from './MapData';
import {sharedSpatial} from './Spatial';

export type Cast={x:number;z:number;fromX:number;fromZ:number;start:number;bite:number;hooked?:number;release?:number;cm:number};
export type FishingPhase='ready'|'wait'|'bite'|'caught'|'release'|'travel';
export const fishingBank=[-155,-69] as const;

export function fishingTarget(data:MapData,x:number,z:number,yaw:number){
  if(x< -1450||x>365||Math.abs(z)>550)return;
  const world=sharedSpatial(data);
  if(world.bridgeAt(x,z)||world.nearRail(x,z,1.8))return;
  let best=Infinity,target:{x:number;z:number}|undefined;
  for(const p of fishSpots(data)){
    const dx=p.x-x,dz=p.z-z,d2=dx*dx+dz*dz;
    if(d2<20||d2>22*22)continue;
    const d=Math.sqrt(d2);
    const cost=Math.abs(d-8)+4*(1-(dx*Math.sin(yaw)-dz*Math.cos(yaw))/d);
    if(cost>=best)continue;
    let open=true;
    for(let i=1;i<d;i++){
      const a=x+dx*i/d,b=z+dz*i/d;
      if(world.blockedBuilding(a,b,.15)||world.bridgeAt(a,b)||world.nearRail(a,b,1.4)){open=false;break;}
    }
    if(open){best=cost;target=p;}
  }
  return target;
}

export function phase(c:Cast,clock:number):FishingPhase{
  if(c.release!==undefined)return 'release';
  if(c.hooked!==undefined)return 'caught';
  return clock<c.bite?'wait':'bite';
}

export class FishingRig{
  private root=new T.Group();
  private rod=new T.Mesh(new T.CylinderGeometry(.012,.027,1,8),new T.MeshStandardMaterial({color:0x744527}));
  private line=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3()]),new T.LineBasicMaterial({color:0xe0eeee,transparent:true,opacity:.8}));
  private float=new T.Mesh(new T.SphereGeometry(.098,12,8),new T.MeshStandardMaterial({color:0xff5625,emissive:0x9c2400}));
  private ring=new T.Mesh(new T.RingGeometry(.91,1,32),new T.MeshBasicMaterial({color:0xe3fffa,transparent:true,depthWrite:false}));
  private fish=new T.Mesh(fishGeometry(),new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.35}));
  private tip=new T.Vector3();
  constructor(scene:T.Scene){
    this.line.frustumCulled=false;
    this.ring.rotation.x=-Math.PI/2;
    this.root.add(this.rod,this.float,this.line,this.fish,this.ring);
    scene.add(this.root);
  }
  update(c:Cast|undefined,clock:number,ground:number){
    this.root.visible=!!c;
    if(!c)return;
    const dx=c.x-c.fromX,dz=c.z-c.fromZ,d=Math.hypot(dx,dz),sx=dx/d,sz=dz/d;
    const t=clock-c.start,cast=Math.min(1,t/.62),biting=phase(c,clock)==='bite';
    const pull=c.hooked===undefined?0:Math.min(1,(clock-c.hooked)/.7);
    const release=c.release===undefined?0:Math.min(1,(clock-c.release)/.7);
    const point=(along:number,right:number,y:number,v:T.Vector3)=>v.set(c.fromX+sx*along-sz*right,y,c.fromZ+sz*along+sx*right);
    const base=point(.32,.32,ground+1.08,this.rod.position);
    point(2.25,.35,ground+1.65+.48*(1-cast)+.32*pull+.035*Math.sin(clock*3),this.tip);
    this.rod.scale.y=base.distanceTo(this.tip);
    this.rod.lookAt(this.tip);this.rod.rotateX(Math.PI/2);
    base.lerp(this.tip,.5);
    const along=(2.25+cast*(d-2.25))*(1-pull)+pull*(2.6+release*(d-2.6));
    const surface=.12+(biting?.12*Math.sin(18*clock):.025*Math.sin(4*clock));
    const y=(1-cast)*(ground+1.7)+cast*surface+cast*(1-cast)*3+pull*(1-release)*(ground+1.1+release*1.6);
    const end=point(along,0,y,this.float.position);
    this.float.visible=!pull;
    this.float.scale.set(1,biting?1.65:1.18,1);
    const attr=this.line.geometry.getAttribute('position');
    attr.setXYZ(0,this.tip.x,this.tip.y,this.tip.z);attr.setXYZ(1,end.x,end.y,end.z);attr.needsUpdate=true;
    this.line.visible=c.release===undefined;
    const ripple=(t*(biting?2.2:.8))%1;
    point(d,0,.048,this.ring.position);
    this.ring.visible=cast===1&&(!pull||release>.85);
    this.ring.scale.setScalar(.12+ripple*(biting?.65:.36));
    this.ring.material.opacity=(1-ripple)*(biting?.85:.46);
    // A brief breach announces a bite. The same fish is reeled in and released.
    const leap=(clock-c.bite)/.64;
    this.fish.visible=pull>0||(leap>=0&&leap<1);
    this.fish.scale.setScalar(c.cm/37);
    if(pull>0)this.fish.position.copy(end);
    else point(d,.5-leap, .04+1.32*leap*(1-leap),this.fish.position);
    this.fish.rotation.set(0,Math.atan2(sz,-sx),pull?.13*Math.sin(clock*14):.6-1.2*leap,'YXZ');
  }
  dispose(){
    this.root.removeFromParent();
    for(const item of [this.rod,this.line,this.float,this.fish,this.ring]){
      item.geometry.dispose();item.material.dispose();
    }
  }
}
