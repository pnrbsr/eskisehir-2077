import * as T from 'three';

type Tree=[number,number,number];
type Resource={dispose():void};

// One reusable cutout for the fine growth beyond each solid limb.
function growth(evergreen:boolean){
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=512;
  const g=canvas.getContext('2d')!;
  let seed=evergreen?371:577;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  g.lineCap='round';
  function stroke(x:number,y:number,u:number,v:number,w:number,color:string){
    g.strokeStyle=color;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();
  }
  function fork(x:number,y:number,a:number,len:number,depth:number){
    const u=x+Math.sin(a)*len,v=y-Math.cos(a)*len;
    stroke(x,y,u,v,1.25+depth*1.08,depth>2?'#4c4138':'#695442');
    if(depth>=3)stroke(x-1,y-2,u-1,v-2,depth*.49,'#dadfdf');
    if(depth===0){
      if(random()<.62)for(let i=0;i<6;i++){
        const px=u+random()*16-8,py=v+random()*16-8;
        stroke(px,py,px+random()*8-4,py+6,3,random()<.5?'#975e2e':'#c68e49');
      }
      return;
    }
    fork(u,v,a*.73+(random()-.5)*.57,len*.75,depth-1);
    for(const sign of [-1,1]){
      const t=.48+random()*.48;
      fork(x+(u-x)*t,y+(v-y)*t,a*.72+sign*(.31+random()*.87),len*(.54+random()*.29),depth-1);
    }
  }
  if(evergreen){
    for(let row=0;row<19;row++){
      const y=480-row*24,span=36+row*10;
      for(const side of [-1,1]){
        const end=256+span*side;
        stroke(256,y,end,y-43,6,'#423f32');
        for(let i=0;i<80;i++){
          const t=random(),x=256+side*span*t,v=y-t*43;
          const color=['#182f29','#314939','#425e48','#52684e'][i%4];
          stroke(x,v,x+side*random()*31,v-8-random()*46,4+random()*6,color);
          if(random()<.24)stroke(x,v-21,x+side*10,v-33,5,'#cad6dc');
        }
      }
    }
    stroke(256,512,256,24,7,'#384434');
  }else fork(256,511,0,131,6);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

export function winterTrees(scene:T.Scene,resources:Resource[],trees:Tree[],evergreen:boolean,ground:(x:number,z:number)=>number){
  if(!trees.length)return;
  const positions:number[]=[],colors:number[]=[],indices:number[]=[];
  const leaves:number[]=[],uv:number[]=[],leafIndices:number[]=[];
  const V=T.Vector3;
  function limb(a:T.Vector3,b:T.Vector3,base:number,end:number,n:number){
    const axis=b.clone().sub(a).normalize(),x=axis.clone().cross(new V(0,0,1)).normalize(),z=axis.clone().cross(x);
    const start=positions.length/3;
    for(let i=0;i<n;i++){
      const angle=i*Math.PI*2/n;
      const dir=x.clone().multiplyScalar(Math.cos(angle)).addScaledVector(z,Math.sin(angle));
      const tone=new T.Color(i%3===0?0x493b32:0x675445);
      positions.push(...a.clone().addScaledVector(dir,base).toArray(),...b.clone().addScaledVector(dir,end).toArray());
      colors.push(...tone.toArray(),...tone.toArray());
      const j=start+2*i,k=start+2*((i+1)%n);
      indices.push(j,k,j+1,k,k+1,j+1);
    }
  }
  function spray(a:T.Vector3,b:T.Vector3,across:T.Vector3){
    const j=leaves.length/3;
    for(const p of [a,b])for(const side of [-1,1])leaves.push(...p.clone().addScaledVector(across,side).toArray());
    uv.push(0,0,1,0,0,1,1,1);
    leafIndices.push(j,j+1,j+2,j+1,j+3,j+2);
  }
  const height=evergreen?7.5:6.2;
  limb(new V(0,-.22,0),new V(0,2.6,0),.24,.14,9);
  limb(new V(0,2.6,0),new V(0,height,0),.14,.025,7);
  const count=evergreen?27:12;
  for(let i=0;i<count;i++){
    const t=i/count,angle=i*2.4;
    const axis=new V(Math.cos(angle),0,Math.sin(angle)),side=new V(-axis.z,0,axis.x);
    const anchor=new V(0,evergreen?1.85+5.5*t:2.36+3.58*t,0);
    const reach=evergreen?2.1-1.68*t:1.44-.99*t;
    const joint=anchor.clone().addScaledVector(axis,reach*.74);
    joint.y+=evergreen?-.18:.68+.2*Math.sin(i*13);
    limb(anchor,joint,evergreen?.048:.092-.05*t,.023,5);
    const tip=joint.clone().addScaledVector(axis,reach*(evergreen?.48:1.22));
    tip.y+=evergreen?.23:2.5+.55*Math.cos(i*8);
    const width=evergreen?reach*.57:1.65;
    const start=evergreen?anchor:joint.clone().lerp(anchor,.12);
    spray(start,tip,side.clone().multiplyScalar(width));
    spray(start,tip,evergreen?new V(0,width*.69,0):axis.clone().multiplyScalar(width*.72));
  }
  const wood=new T.BufferGeometry(),crown=new T.BufferGeometry();
  wood.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  wood.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  wood.setIndex(indices);wood.computeVertexNormals();
  crown.setAttribute('position',new T.Float32BufferAttribute(leaves,3));
  crown.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  crown.setIndex(leafIndices);crown.computeVertexNormals();
  const map=growth(evergreen);
  const bark=new T.MeshLambertMaterial({vertexColors:true});
  const foliage=new T.MeshLambertMaterial({map,side:T.DoubleSide,alphaTest:.31});
  const trunks=new T.InstancedMesh(wood,bark,trees.length),crowns=new T.InstancedMesh(crown,foliage,trees.length);
  const dummy=new T.Object3D();
  trees.forEach(([x,z,s],i)=>{
    dummy.position.set(x,ground(x,z),z);
    dummy.rotation.y=x*.73+z*.093;
    dummy.scale.set(s,s*(.94+.12*Math.sin(z)),s);
    dummy.updateMatrix();
    trunks.setMatrixAt(i,dummy.matrix);
    crowns.setMatrixAt(i,dummy.matrix);
  });
  trunks.castShadow=crowns.castShadow=trunks.receiveShadow=crowns.receiveShadow=true;
  scene.add(trunks,crowns);
  resources.push(map,wood,crown,bark,foliage);
}
