import * as T from 'three';
import {SpatialGrid} from './Spatial';
import type {P} from './MapData';

export type Front={a:P;b:P;base:number;height:number;shop:boolean;id:number;house:boolean;boulevard?:boolean};

// A fixed-size batch keeps window fittings and street furniture local even on province maps.
export class FrontageDetails {
  private grid:SpatialGrid<Front>;
  private geometry=new T.BoxGeometry();
  private material=new T.MeshStandardMaterial({roughness:.74,metalness:.13});
  private mesh:T.InstancedMesh;
  private transform=new T.Object3D();
  private tint=new T.Color();
  private lastX=Infinity;
  private lastZ=Infinity;
  private radius=0;
  constructor(scene:T.Scene,fronts:Front[],private limit:number){
    this.grid=new SpatialGrid(fronts,f=>[Math.min(f.a[0],f.b[0]),Math.min(f.a[1],f.b[1]),Math.max(f.a[0],f.b[0]),Math.max(f.a[1],f.b[1])],48);
    this.mesh=new T.InstancedMesh(this.geometry,this.material,limit);
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.mesh.count=0;
    this.mesh.receiveShadow=true;
    this.mesh.castShadow=true;
    scene.add(this.mesh);
  }
  update(x:number,z:number,radius:number){
    if(radius===this.radius&&Math.hypot(x-this.lastX,z-this.lastZ)<10)return;
    this.lastX=x;this.lastZ=z;this.radius=radius;
    const m=this.mesh,t=this.transform;
    m.count=0;
    const nearby=this.grid.query(x,z,radius).map(f=>({f,d:Math.hypot((f.a[0]+f.b[0])/2-x,(f.a[1]+f.b[1])/2-z)}))
      .filter(e=>e.d<radius).sort((a,b)=>a.d-b.d);
    for(const {f,d} of nearby){
      if(m.count>=this.limit)break;
      const {a,b,base,height:h,shop,house}=f;
      const len=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len;
      const id=Math.abs(f.id);
      t.rotation.y=Math.atan2(-dz,dx);
      const box=(u:number,y:number,out:number,w:number,height:number,depth:number,color:number)=>{
        if(m.count>=this.limit)return;
        t.position.set(a[0]+dx*u+dz*out,base+y,a[1]+dz*u-dx*out);
        t.scale.set(w,height,depth);
        t.updateMatrix();
        m.setMatrixAt(m.count,t.matrix);
        m.setColorAt(m.count++,this.tint.setHex(color));
      };
      const trim=house?0x604537:[0xbeb7a7,0xe1dacf,0xaba69e,0xd2cabe][id%4];
      const steel=house?0x513e33:0x495056;
      box(len/2,h-.11,.056,len,.2,.24,trim);
      box(len/2,h+.018,.085,len+.06,.065,.31,0xdce6ec);
      box(.16,h*.49,.085,.085,h*.98,.094,steel);
      if(!shop)box(len/2,.21,.02,len,.42,.08,house?0x756455:0x777676);
      else{
        const bays=Math.max(1,Math.round(len/6));
        box(len/2,3.06,.09,len,.12,.24,trim);
        for(let j=0;j<=bays;j++){
          const u=.075+j*(len-.15)/bays;
          box(u,1.5,.06,.15,3,.16,steel);
          box(u,.245,.08,.21,.49,.21,0x514e4b);
          if(j===bays)continue;
          const mid=(j+.5)*len/bays;
          box(mid,.115,.14,len/bays*.26,.12,.32,0x88847c);
          box(mid-len/bays*.08,1.03,.066,.036,.46,.07,0xd7c09c);
        }
      }
      // Reuse the existing instance budget. All trim is on the wall side of the pavement.
      if(f.boulevard&&d<55){
        const metal=[0x244846,0x594135,0x324550,0x4c3936][id%4];
        box(len-.16,h*.49,.085,.085,h*.98,.094,metal);
        box(len/2,h-.34,.08,len,.09,.26,metal);
        if(shop&&len>=4){
          const bays=Math.max(1,Math.round(len/6)),w=len/bays;
          for(let j=0;j<bays;j++){
            const u=(j+.5)*w;
            box(u,2.43,.08,w-.16,.095,.2,metal);
            box(u,.37,.09,w*.85,.12,.18,trim);
            for(const side of [-1,1])box(u+side*w*.29,1.42,.09,.055,2.02,.12,metal);
          }
        }
        if(!house&&len>5.5&&h>=6.1){
          const baseY=shop?3.1:0;
          const floors=Math.max(1,Math.min(8,Math.round((h-baseY)/2.85)));
          const bays=Math.min(7,Math.round(len/3)),w=Math.min(3.45,len/bays*.92);
          const center=(id%bays+.5)*len/bays;
          for(let level=shop?0:1;level<Math.min(5,floors);level++){
            const y=baseY+level*(h-baseY)/floors;
            box(center,y+.07,.33,w,.14,.72,trim);
            box(center,y+.96,.67,w,.06,.065,metal);
            for(const side of [-1,1]){
              box(center+side*(w/2-.035),y+.53,.67,.055,.85,.055,metal);
              box(center+side*(w/2-.035),y+.96,.34,.055,.055,.68,metal);
            }
            if(d<32){
              box(center,y+.55,.67,w,.04,.04,metal);
              for(const side of [-1,0,1])box(center+side*w*.24,y+.53,.67,.032,.85,.032,metal);
              if((id+level)%3===0){
                box(center,y+.29,.48,w*.55,.26,.27,0x99543a);
                box(center,y+.5,.48,w*.5,.2,.23,0x385744);
              }
            }
          }
        }
        continue;
      }
      const start=shop?3.1:0;
      if(d>radius*.82||h-start<2.5)continue;
      const levels=Math.min(8,Math.max(1,Math.round((h-start)/3.05)));
      for(let level=0;level<levels;level++){
        const y=start+(h-start)*level/levels;
        if(level>0)box(len/2,y,.034,len,.092,.118,trim);
        if(house||level===0||len<7||level>4||(level+id)%3!==0)continue;
        // Side-mounted compressor and slatted grille below the window line.
        const u=len-.8;
        box(u,y+.62,.22,.84,.54,.41,0xb7b6ac);
        for(let k=0;k<5;k++)box(u-.07,y+.44+.088*k,.432,.57,.043,.025,0x545859);
        box(u+.405,y+.35,.12,.038,.62,.06,steel);
      }
    }
    m.instanceMatrix.needsUpdate=true;
    if(m.instanceColor)m.instanceColor.needsUpdate=true;
    m.computeBoundingSphere();
  }
  dispose(){
    this.mesh.removeFromParent();
    this.mesh.dispose();
    this.geometry.dispose();
    this.material.dispose();
  }
}
