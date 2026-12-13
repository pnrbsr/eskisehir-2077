import * as T from 'three';
import type {MapData} from './MapData';

// Batch the solid parts of each landmark into one static mesh.
function batch(){
  const positions:number[]=[],colors:number[]=[],normals:number[]=[];
  const matrix=new T.Matrix4(),normal=new T.Matrix3(),v=new T.Vector3();
  return {
    add(g:T.BufferGeometry,c:number,obj:T.Object3D){
      obj.updateWorldMatrix(true,false);
      matrix.copy(obj.matrixWorld);normal.getNormalMatrix(matrix);
      const color=new T.Color(c);
      for(let i=0;i<(g.index?.count??g.attributes.position.count);i++){
        const j=g.index?g.index.getX(i):i;
        v.fromBufferAttribute(g.attributes.position,j).applyMatrix4(matrix);
        positions.push(v.x,v.y,v.z);
        v.fromBufferAttribute(g.attributes.normal,j).applyNormalMatrix(normal);
        normals.push(v.x,v.y,v.z);
        colors.push(color.r,color.g,color.b);
      }
      g.dispose();
    },
    finish(){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      return geo;
    }
  };
}

export function buildLandmarks(scene:T.Scene,data:MapData,resources:{dispose():void}[]){
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.66,metalness:.18});
  resources.push(mat);
  let parts=batch();
  const root=new T.Group();
  function place(parent:T.Object3D,x:number,y:number,z:number,angle=0){
    const o=new T.Object3D();o.position.set(x,y,z);o.rotation.y=angle;parent.add(o);return o;
  }
  function box(o:T.Object3D,x:number,y:number,z:number,w:number,h:number,d:number,c:number){
    parts.add(new T.BoxGeometry(w,h,d),c,place(o,x,y,z));
  }
  function oval(o:T.Object3D,x:number,y:number,z:number,w:number,h:number,d:number,c:number){
    const p=place(o,x,y,z);p.scale.set(w,h,d);
    parts.add(new T.SphereGeometry(1,12,8),c,p);
  }
  function label(o:T.Object3D,text:string,w:number,h:number,y:number,z:number,bg:string,fg:string){
    const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=192;
    const ctx=canvas.getContext('2d')!;
    ctx.fillStyle=bg;ctx.fillRect(0,0,1024,192);
    ctx.strokeStyle=fg;ctx.lineWidth=4;ctx.strokeRect(10,10,1004,172);
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 134px Arial';
    ctx.fillStyle=fg;ctx.fillText(text,512,102,948);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    const face=new T.MeshBasicMaterial({map}),geo=new T.PlaneGeometry(w,h);
    resources.push(face,geo,map);
    const sign=new T.Mesh(geo,face);
    o.updateWorldMatrix(true,false);sign.applyMatrix4(o.matrixWorld);
    sign.translateY(y);sign.translateZ(z);scene.add(sign);
  }
  function finish(){
    const geo=parts.finish();resources.push(geo);
    const mesh=new T.Mesh(geo,mat);mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);
    parts=batch();root.clear();
  }
  function figure(parent:T.Object3D,c:number,pose:'relief'|'top'|'open'){
    const dark=pose==='open'?0x40352f:c;
    for(const side of [-1,1]){
      const leg=place(parent,side*.115,.48,side*.058);
      leg.rotation.x=-side*.13;
      parts.add(new T.CylinderGeometry(.112,.077,.88,10),c,leg);
      oval(parent,side*.115,.071,side*.12+.05,.094,.07,.17,dark);
      const arm=place(parent,side*.245,1.25,.065);
      arm.rotation.x=-.48;arm.rotation.z=side*.16;
      parts.add(new T.CylinderGeometry(.091,.068,.4,10),c,arm);
      const open=pose==='open',raised=pose==='top';
      const elbow=place(parent,side*(open?.18:.24),raised?1.26:1.08,open?.32:.23);
      elbow.rotation.x=raised?.57:open?1.48:-.46;
      if(open)elbow.rotation.y=-side*.49;
      parts.add(new T.CylinderGeometry(.065,.075,.4,10),c,elbow);
      oval(parent,side*(open?.085:.22),raised?1.42:open?1.1:.88,open?.525:.32,.078,.055,.106,c);
    }
    const torso=place(parent,0,1.16,0);torso.scale.z=.64;
    parts.add(new T.CylinderGeometry(.266,.197,.59,12),c,torso);
    oval(parent,0,1.42,0,.295,.091,.162,c);
    oval(parent,0,1.51,.01,.089,.125,.086,c);
    oval(parent,0,1.68,.029,.139,.18,.154,c);
    oval(parent,0,1.665,.174,.027,.044,.032,c);
    oval(parent,0,1.78,-.005,.15,.112,.17,dark);
    if(pose==='top'){
      parts.add(new T.CylinderGeometry(.16,.15,.16,16),dark,place(parent,0,1.865,0));
      box(parent,0,1.425,.31,.41,.1,.12,dark);
    }
  }
  for(const p of data.pois){
    if(p.id===4937090319){
      const base=place(root,p.x,0,p.z,.48);
      box(base,0,.14,0,1.82,.26,1.55,0x99948c);
      box(base,0,.53,0,1.54,.55,1.23,0x393c42);
      box(base,0,.85,0,1.65,.1,1.34,0x777570);
      label(base,'ALİ İSMAİL KORKMAZ',1.43,.32,.54,.624,'#222421','#efd7a1');
      const f=place(base,0,.9,-.09);f.scale.setScalar(1.12);
      figure(f,0x977454,'open');
      oval(f,.04,1.208,.52,.07,.085,.132,0x6d5844);
      oval(f,.04,1.29,.595,.056,.056,.062,0x6d5844);
      finish();
    }
    if(p.id===6723756864){
      const base=place(root,p.x,0,p.z);
      for(const [bottom,top,y,h,c] of [[4.5,4.5,.2,.4,0x807c76],[4.1,4.1,.54,.28,0xcfc9bc],
        [3.7,3.7,.81,.26,0xf1eadd],[3.3,3,1.69,1.5,0xbdb5a7],[3.15,3.15,2.53,.18,0xfff6e4],
        [2.38,1.7,4.14,3.1,0xcfc7b5],[1.75,1.22,6.55,1.75,0xe0d8c6],[1.38,1.38,7.5,.18,0xfff6e4]]){
        parts.add(new T.CylinderGeometry(top,bottom,h,40),c,place(base,0,y,0));
      }
      for(let i=0;i<16;i++){
        const a=i*Math.PI/8;
        const rot=place(base,0,0,0,a);
        const f=place(rot,0,2.62,2.42);f.scale.setScalar(1.28+(i%3)*.08);
        figure(f,i%2?0xd6cab2:0xf0e8d9,'relief');
        if(i%4===0)label(rot,'ULUS ANITI',2.15,.61,1.63,3.19,'#413931','#ffdf97');
      }
      const top=place(base,0,7.58,0,.8);top.scale.setScalar(2.1);
      figure(top,0xf0e8d6,'top');finish();
    }
  }
  const mall=data.buildings.find(b=>b.id===207891035);
  if(!mall)return;
  const shape=new T.Shape(mall.points.map(([x,z])=>new T.Vector2(x,-z)));
  const shell=new T.ExtrudeGeometry(shape,{depth:mall.height,bevelEnabled:false});
  shell.rotateX(-Math.PI/2);parts.add(shell,0xb26447,root);
  const roof=new T.ShapeGeometry(shape);roof.rotateX(-Math.PI/2);
  parts.add(roof,0xe9edef,place(root,0,mall.height+.04,0));
  for(let i=1;i<mall.points.length;i++){
    const [x,z]=mall.points[i-1],[u,v]=mall.points[i],len=Math.hypot(u-x,v-z);
    const wall=place(root,(x+u)/2,0,(z+v)/2,Math.atan2(v-z,x-u));
    const h=mall.height;
    box(wall,0,2.48,.06,len,4.75,.14,0x214155);
    box(wall,0,4.94,.32,len,.32,.84,0xd9d6ce);
    box(wall,0,h-.32,.15,len,.6,.4,0x433d3b);
    box(wall,0,h-2,.08,len,1.8,.18,0x31546b);
    const bays=Math.ceil(len/3.2);
    for(let j=0;j<bays;j++){
      const dx=(j+.5)*len/bays-len/2;
      box(wall,dx,2.48,.17,.12,4.8,.17,0xa8afb0);
      box(wall,dx,h-2,.19,.14,1.85,.12,0x9fa8ad);
      if(j%3===0)box(wall,dx,h/2,.22,.54,h,.52,0x894836);
    }
    if(len>45){
      box(wall,0,4,.32,17,8.1,.65,0x173242);
      box(wall,0,4.6,1.55,18,.42,3.5,0xe6e0d4);
      for(let k=-4;k<=4;k++)box(wall,k*1.9,2.26,.7,.13,4.5,.14,0xb5c1c4);
      label(wall,'ESPARK',14,2.85,7,.82,'#a52626','#ffffff');
    }
  }
  finish();
}
