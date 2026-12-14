import * as T from 'three';
import {buildingOutline,nearPath,segmentDistance} from './MapData';
import {terrainSampler} from './Terrain';
import {venues,stairs,attached,isLocalKonak,esparkChimney,centralLandmarks} from './LocalPlaces';
import type {Building,MapData,P} from './MapData';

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
  const ground=terrainSampler(data);
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.66,metalness:.18});
  resources.push(mat);
  let parts=batch();
  const root=new T.Group();
  function place(parent:T.Object3D,x:number,y:number,z:number,angle=0){
    const o=new T.Object3D();o.position.set(x,y+(parent===root?ground(x,z):0),z);o.rotation.y=angle;parent.add(o);return o;
  }
  function box(o:T.Object3D,x:number,y:number,z:number,w:number,h:number,d:number,c:number){
    parts.add(new T.BoxGeometry(w,h,d),c,place(o,x,y,z));
  }
  function oval(o:T.Object3D,x:number,y:number,z:number,w:number,h:number,d:number,c:number){
    const p=place(o,x,y,z);p.scale.set(w,h,d);
    parts.add(new T.SphereGeometry(1,12,8),c,p);
  }
  function label(o:T.Object3D,text:string,w:number,h:number,y:number,z:number,bg:string|null,fg:string){
    const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=192;
    const ctx=canvas.getContext('2d')!;
    if(bg){
      ctx.fillStyle=bg;ctx.fillRect(0,0,1024,192);
      ctx.strokeStyle=fg;ctx.lineWidth=4;ctx.strokeRect(10,10,1004,172);
    }
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 134px Arial';
    ctx.fillStyle=fg;ctx.fillText(text,512,102,948);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    const face=new T.MeshBasicMaterial({map,transparent:bg===null,alphaTest:bg===null?.25:0}),geo=new T.PlaneGeometry(w,h);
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
  function buildingShell(building:Building,wallColor:number,roofColor:number){
    const outline=buildingOutline(building.points);
    const [minX,minZ,maxX,maxZ]=building.bounds;
    const x0=(minX+maxX)/2,z0=(minZ+maxZ)/2;
    const base=place(root,x0,0,z0);
    const shape=new T.Shape(outline.map(([x,z])=>new T.Vector2(x-x0,z0-z)));
    const body=new T.ExtrudeGeometry(shape,{depth:building.height,bevelEnabled:false});
    body.rotateX(-Math.PI/2);
    parts.add(body,wallColor,base);
    const roof=new T.ShapeGeometry(shape);
    roof.rotateX(-Math.PI/2);
    parts.add(roof,roofColor,place(base,0,building.height+.025,0));
    return outline.slice(1).map((b,i)=>{
      const a=outline[i];
      return {a,b,length:Math.hypot(b[0]-a[0],b[1]-a[1]),
        wall:place(base,(a[0]+b[0])/2-x0,0,(a[1]+b[1])/2-z0,Math.atan2(b[1]-a[1],a[0]-b[0]))};
    });
  }
  function arch(o:T.Object3D,x:number,y:number,z:number,w:number,h:number,color:number){
    box(o,x,y+(h-w/2)/2,z,w,h-w/2,.13,color);
    oval(o,x,y+h-w/2,z,w/2,w/2,.075,color);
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
  const timber=0x563322;
  function konak(o:T.Object3D,w:number,d:number,seed:number){
    const paint=[0xf8e7c7,0xca7155,0xe6b557,0x95bcb8,0xa2af76,0xe49c85][seed%6];
    box(o,0,3.1,-d/2,w,6.2,d,paint);
    for(const side of [-1,1]){
      const roof=place(o,0,6.79,-d/2+side*d/4);
      roof.rotation.x=side*.31;
      box(roof,0,0,0,w+.85,.23,d*.56+.42,0x99442e);
      box(roof,0,.135,0,w+.76,.07,d*.53,.0+0xe1e6e7);
      box(o,side*(w/2-.1),3.08,.04,.2,6.2,.18,timber);
    }
    box(o,0,3.1,.05,w,.23,.21,timber);
    box(o,0,4.63,.39,w*.62,2.96,.9,paint);
    box(o,0,6.11,.47,w*.65,.22,1.2,timber);
    box(o,0,3.28,.47,w*.65,.22,1,timber);
    for(const i of [-1,0,1]){
      box(o,i*1.36,4.74,.86,1.07,1.99,.13,timber);
      box(o,i*1.36,4.74,.94,.82,1.72,.05,i===0?0xe7ba77:0x405063);
      box(o,i*1.36,4.9,.98,.89,.1,.07,timber);
    }
    box(o,0,1.39,.08,1.62,2.78,.2,timber);
    for(const i of [-1,1])box(o,i*2.46,1.72,.07,1.42,1.69,.16,0x394452);
    box(o,w*.29,7,-d*.55,.64,2.15,.7,0x9a543d);
  }
  for(const b of data.buildings){
    if(!isLocalKonak(b))continue;
    const [a,q]=b.points;
    konak(place(root,(a[0]+q[0])/2,0,(a[1]+q[1])/2,Math.atan2(a[1]-q[1],q[0]-a[0])),8,7,-b.id);
    finish();
  }
  for(const [id,key,name,x,z,yaw,w,color] of venues){
    if(!data.pois.some(p=>p.id===id))continue;
    const o=place(root,x,0,z,yaw);
    if(key==='ibis'){
      for(const a of [0,Math.PI]){
        const side=place(root,-526.57,0,-489.64,yaw+a);
        box(side,0,22.3,5.58,8.2,5.2,.5,color);
        label(side,'ibis',7,4.6,22.3,5.86,'#c61c32','#ffffff');
        box(side,0,2.1,5.49,7,4.2,.28,0x213840);
        box(side,0,4.2,6.55,10,.48,3,color);
        label(side,'ibis ESKİŞEHİR',7,1,4.35,8.1,'#b70f30','#ffffff');
        for(let i=-4;i<=4;i++)box(side,i*4.9,11,5.4,.24,21,.25,0xc0a18c);
      }
    }else{
      if(z>1200)konak(o,w,4.6,Math.abs(id));
      else if(!attached.has(id))box(o,0,1.85,-2.3,w,3.7,4.6,timber);
      box(o,0,1.49,.19,w-.2,2.86,.2,0x24323a);
      for(const side of [-1,1]){
        box(o,side*w*.292,1.48,.32,w*.32,2.05,.1,0xd9a263);
        for(let j=0;j<3;j++){
          box(o,side*w*.292,.65+j*.57,.41,w*.32,.09,.16,timber);
          if(key==='adimlar')for(let k=0;k<12;k++)box(o,side*w*.292+(k-5.5)*.19,.91+j*.57,.41,.16,.34+.06*(k%3),.1,[0x63402d,0x2f5763,0x953a25,0xe2cd90][(j+k)%4]);
        }
        box(o,side*.73,1.36,.38,.13,2.72,.16,timber);
      }
      box(o,0,3.17,.27,w,.91,.47,color);
      label(o,key==='adimlar'?'ADIMLAR KİTAP CAFE':name,w-.18,.85,3.17,.53,'#'+color.toString(16).padStart(6,'0'),'#fff4db');
      const awning=place(o,0,2.67,.86);awning.rotation.x=.19;
      for(let i=0;i<11;i++)box(awning,(i-5)*w/11,0,0,w/11,.12,1.14,i%2?0xf0dbb1:color);
    }
    finish();
  }
  if(data.pois.some(p=>p.id===3683087002)){
    const ship=place(root,-3906.61,0,1480.5);
    oval(ship,0,.45,0,10.4,2.2,3.3,0x683823);
    box(ship,0,2.3,0,16,.28,4.6,0xc28a49);
    for(const x of [-5,0,5]){
      const h=x===0?14:11;
      box(ship,x,h/2,0,.22,h,.22,0x57331e);
      for(const y of [h-2,h-5.4]){
        box(ship,x,y+1.45,0,5,.13,.14,0x77442c);
        oval(ship,x,y,.15,2.25,1.7,.46,0xffebc2);
      }
    }
    for(const side of [-1,1])for(let i=-6;i<=6;i+=2)
      box(ship,i,2.7,side*2.2,.12,.8,.12,0x804826);
    finish();
  }
  if(data.buildings.some(b=>b.id===305533162)){
    const dome=place(root,-3886,6.2,1132);
    oval(dome,0,0,0,11,8,11,0x57809a);
    for(let i=0;i<10;i++){
      const rib=place(dome,0,0,0,i*Math.PI/10);
      oval(rib,0,0,0,11.1,8.1,.1,0xcddce5);
    }
    finish();
  }
  if(data.buildings.some(b=>b.id===1061164222)){
    const s=stairs,entry=place(root,s.x,0,s.z,s.yaw);
    for(let i=0;i<s.count;i++){
      const h=(s.count-i)*s.rise;
      box(entry,0,h/2,(i+.5)*s.run,s.width,h,s.run,i%2?0xb1ada7:0xc2bdb5);
    }
    box(entry,0,3.7,.1,7,3.4,.28,0x273e48);
    label(entry,'OMM',4,1.25,6,.23,'#513320','#fff5d8');
    const museum=place(root,290.56,9.3,1259.74);
    for(let k=0;k<3;k++){
      const level=place(museum,0,k*3,0,k*.27-.35);
      const w=26-k*4,d=23-k*4;
      box(level,0,1.5,0,w,3,d,0x503929);
      for(let j=0;j<8;j++)for(const side of [-1,1]){
        box(level,0,j*.375,side*d/2,w+1,.26,.46,0xdba674);
        box(level,side*w/2,j*.375+.14,0,.46,.26,d+1,0xb77b50);
      }
    }
    finish();
  }
  if(data.buildings.some(b=>b.id===308879113)){
    const mosque=place(root,570,9.3,1460.65);
    oval(mosque,0,0,0,10,7,10,0x71838a);
    parts.add(new T.CylinderGeometry(.87,1.28,23,12),0xe2d0af,place(mosque,10,2,8));
    parts.add(new T.CylinderGeometry(1.65,1.1,1.2,12),0xf7e6c8,place(mosque,10,9,8));
    parts.add(new T.ConeGeometry(1.1,6,12),0x435866,place(mosque,10,16.5,8));
    finish();
  }
  if(data.buildings.some(b=>b.id===271072740)){
    const hall=place(root,-494.35,0,-587.75,2.284);
    box(hall,0,3.1,0,66,6.2,.48,0x9a5035);
    for(let i=-6;i<=6;i++){
      box(hall,i*5,2,.26,3.8,3.6,.14,0x233541);
      oval(hall,i*5,3.7,.29,1.9,1.25,.12,0x253747);
      box(hall,i*5,2.45,.42,.14,4.85,.14,0xd5ae78);
      box(hall,i*5,3.66,.42,3.8,.12,.14,0xd5ae78);
    }
    label(hall,'HALLER GENÇLİK MERKEZİ',12,1.45,5.52,.53,'#4b261c','#ffe2a0');
    finish();
  }
  const archaeology = data.buildings.find(b=>b.id===273507558);
  if(archaeology){
    // Overlay the museum's white entrance frame on the boulevard-facing wing.
    const facade=place(root,-505.4,0,1190.4,.069);
    box(facade,0,3.12,.51,34,6.2,.45,0xe4e0d8);
    box(facade,0,3.12,.77,29.2,4.75,.17,0x283d43);
    for(let i=-4;i<=4;i++)box(facade,i*3.12,3.12,.91,.11,4.75,.15,0x5e7071);
    for(const side of [-1,1])box(facade,side*16.4,3.4,1.24,1.2,6.8,2.15,0xeeeae0);
    box(facade,0,6.45,1.24,34,1.1,2.15,0xeeeae0);
    box(facade,0,1.66,1.02,4.4,3.3,.15,0x435458);
    label(facade,'ETİ ARKEOLOJİ MÜZESİ',13,1.15,6.43,2.34,'#eae6dc','#453f39');
    box(root,-503.7,.055,1203,21,.11,24,0xa69f91);
    for(let x=-513;x<=-494;x+=2.4)box(root,x,.116,1203,.035,.013,23.9,0x817d75);
    for(let z=1192;z<=1214;z+=2.4)box(root,-503.7,.117,z,20.9,.013,.035,0x817d75);
    finish();
  }
  const westbound=data.roads.find(r=>r.id===274650363);
  const eastbound=data.roads.find(r=>r.id===372823946);
  if(westbound&&eastbound){
    function roadZ(points:MapData['roads'][number]['points'],x:number){
      for(let i=1;i<points.length;i++){
        const [ax,az]=points[i-1], [bx,bz]=points[i];
        if(ax!==bx && x>=Math.min(ax,bx)&&x<=Math.max(ax,bx))return az+(bz-az)*(x-ax)/(bx-ax);
      }
      return undefined;
    }
    const connections=data.roads.filter(r=>r!==westbound&&r!==eastbound&&nearPath([-540,1243],r.points)<140);
    for(let x=-656;x<-440;x+=5){
      const north=roadZ(westbound.points,x),south=roadZ(eastbound.points,x);
      if(north===undefined||south===undefined)continue;
      const z=(north+south)/2, width=south-north-(westbound.width+eastbound.width)/2-3.6;
      if(width<2||connections.some(r=>nearPath([x,z],r.points)<r.width/2+4.5))continue;
      box(root,x,.11,z,5,.22,width,0x8d9290);
      box(root,x,.235,z,4.99,.03,width-.36,0xbac2b3);
      if((x+656)%20===0){
        parts.add(new T.CylinderGeometry(.1,.16,3.6,8),0x655142,place(root,x,2,z));
        const forks=place(root,x,3.38,z);
        for(const side of [-1,1]){
          const branch=place(forks,side*.36,.25,0);
          branch.rotation.z=-side*.52;
          parts.add(new T.CylinderGeometry(.035,.085,1.72,6),0x655142,branch);
          oval(branch,0,.83,0,.15,.62,.13,0x8b7b66);
        }
      }
    }
    finish();
  }
  const ecan=data.buildings.find(b=>b.id===centralLandmarks.ecan.id);
  if(ecan){
    const walls=buildingShell(ecan,0xcbba9a,0x777776);
    const entryPoint:P=[-433.2,-316];
    const entrance=walls.reduce((best,edge)=>segmentDistance(entryPoint,edge.a,edge.b)<
      segmentDistance(entryPoint,best.a,best.b)?edge:best);
    for(const edge of walls){
      const {wall,length}=edge;
      if(length<3)continue;
      for(const [y,h,d] of [[5.4,.38,.48],[6.02,.26,.64],[16.55,.32,.72],[17.18,.46,1.08]]){
        box(wall,0,y,.12,length,h,d,0xded0b4);
      }
      for(let y=.76;y<16.5;y+=.79)box(wall,0,y,.018,length,.022,.031,0xb8a88b);
      const bays=edge===entrance?1:Math.max(1,Math.floor(length/6.5));
      const spacing=length/bays;
      for(let i=0;i<bays;i++){
        const x=(i+.5)*spacing-length/2;
        const w=Math.min(spacing*.62,edge===entrance?5.8:3.6);
        box(wall,x,2.05,.06,w,3.65,.15,0x314650);
        for(const side of [-1,1]){
          box(wall,x+side*(w/2+.18),11.53,.18,.34,10.1,.39,0xdccd9f);
        }
        arch(wall,x,6.77,.23,w,8.9,0x426470);
        box(wall,x,10.65,.34,.11,7.7,.13,0xb3af9f);
        for(const y of [8.8,11.1,13.4])box(wall,x,y,.34,w,.12,.13,0xb3af9f);
      }
    }
    const wall=entrance.wall;
    box(wall,0,4.12,.65,9.1,.55,1.5,0x6d634f);
    box(wall,0,3.85,.7,9.25,.1,1.55,0xc0ab86);
    label(wall,'ECAN',7.8,1.8,5.25,1.43,null,'#f9f5f0');
    label(wall,'ALIŞVERİŞ MERKEZİ',8.3,.55,4.09,1.43,null,'#f9f5f0');
    finish();
  }

  const bazaar=data.buildings.find(b=>b.id===centralLandmarks.tasbasi.id);
  if(bazaar){
    const walls=buildingShell(bazaar,0xc6aa89,0x8e5847);
    const streetPoint:P=[-94.84,392.1];
    const entrance=walls.reduce((best,edge)=>segmentDistance(streetPoint,edge.a,edge.b)<
      segmentDistance(streetPoint,best.a,best.b)?edge:best);
    const canvasColors=[0x7c3236,0xccaa68,0x59745b,0x9a6847];
    for(const {wall,length} of walls){
      box(wall,0,3.85,.1,length,.34,.34,0xdfc9a7);
      box(wall,0,8,.16,length,.27,.46,0xd5b89a);
      const bays=Math.max(1,Math.round(length/5.1));
      const spacing=length/bays;
      for(let i=0;i<bays;i++){
        const x=(i+.5)*spacing-length/2;
        const w=spacing*.84;
        const plaster=[0xc9b197,0xc7a58b,0xd3c0a1,0xcab197][Math.floor(i/2)%4];
        box(wall,x,7.93,.047,spacing-.1,8.15,.1,plaster);
        box(wall,x-spacing/2+.07,7.9,.14,.14,8.15,.22,0xe0ccb1);
        box(wall,x,1.53,.08,w,2.88,.2,0x433932);
        box(wall,x,1.63,.21,w-.4,2.47,.16,0x8d7950);
        const dividers=i%3===0?[0]:[-w*.24,w*.24];
        for(const divider of dividers)box(wall,x+divider,1.54,.32,.12,2.92,.13,0xb8a68a);
        box(wall,x,3.18,.21,w,.54,.29,0x55453a);
        const awning=place(wall,x,2.91,.78);
        awning.rotation.x=.23;
        for(let stripe=0;stripe<7;stripe++){
          box(awning,w*(stripe-3)/7,0,0,w/7,.095,1.23,stripe%2?0xe0cba7:canvasColors[i%4]);
        }
        for(const y of [5.85,9.92]){
          box(wall,x,y,.12,w*.58,2,.19,0x745c4b);
          box(wall,x,y,.24,w*.49,1.74,.12,0x40535c);
          box(wall,x,y-.99,.3,w*.64,.13,.37,0xe7cba4);
        }
      }
    }
    label(entrance.wall,'TAŞBAŞI ÇARŞISI',10,1.16,4.72,.33,'#513d32','#fbebcb');
    finish();
  }

  const resadiye=data.buildings.find(b=>b.id===centralLandmarks.resadiye.id);
  if(resadiye){
    const stone=0xc8977e,trim=0xd7be96,lead=0x61767e,glass=0x384a51;
    const walls=buildingShell(resadiye,stone,0x9a7e74);
    const frontPoint:P=[-199,519];
    const front=walls.reduce((best,edge)=>segmentDistance(frontPoint,edge.a,edge.b)<
      segmentDistance(frontPoint,best.a,best.b)?edge:best);
    const [cx,cz]=centralLandmarks.resadiye.position;
    const shrine=place(root,cx,0,cz,front.wall.rotation.y);
    const dome=(parent:T.Object3D,x:number,y:number,z:number,r:number,rise:number)=>{
      const cap=place(parent,x,y,z);
      cap.scale.set(r,rise,r);
      parts.add(new T.SphereGeometry(1,28,12,0,Math.PI*2,0,Math.PI/2),lead,cap);
    };
    box(shrine,0,14,0,25,4,24,stone);
    const gable=new T.Shape().moveTo(-8,12.45).quadraticCurveTo(-4.7,15.2,0,16.05)
      .quadraticCurveTo(4.7,15.2,8,12.45).closePath();
    parts.add(new T.ShapeGeometry(gable),trim,place(shrine,0,0,12.045));
    for(let i=-3;i<=3;i++)arch(shrine,i*1.76,12.62,12.13,.82,2.78-Math.abs(i)*.46,glass);
    parts.add(new T.CylinderGeometry(10.6,10.8,3.45,36),stone,place(shrine,0,17.65,0));
    dome(shrine,0,19.3,0,10.75,7.1);
    parts.add(new T.ConeGeometry(.16,1.34,10),0xb99b54,place(shrine,0,27.06,0));
    for(let i=0;i<16;i++){
      const window=place(shrine,0,0,0,2*Math.PI*i/16);
      arch(window,0,16.62,10.61,.87,2.21,glass);
    }
    for(const sideX of [-1,1])for(const sideZ of [-1,1])dome(shrine,sideX*11.5,15.8,sideZ*9.9,2.75,1.82);
    for(const {wall,length} of walls){
      box(wall,0,1.12,.06,length,.3,.26,trim);
      box(wall,0,8.81,.16,length,.23,.36,trim);
      for(let x=-length/2+3.2;x<length/2-1.7;x+=3.55){
        for(const y of [3.05,6.24]){
          arch(wall,x,y,.07,1.35,2.2,trim);
          arch(wall,x,y+.16,.145,1.02,1.89,glass);
        }
      }
    }
    for(let x=-9;x<=9;x+=4.5)dome(front.wall,x,12.4,-2.65,2.35,1.56);
    arch(front.wall,0,0,.21,3.2,4.55,trim);
    arch(front.wall,0,.12,.3,2.5,3.95,0x4b3b32);
    for(const x of [-front.length*.39,front.length*.39]){
      const tower=place(front.wall,x,0,-2.7);
      box(tower,0,3.35,0,3.45,6.7,3.45,trim);
      parts.add(new T.CylinderGeometry(.94,1.31,28,18),trim,place(tower,0,19.4,0));
      for(const y of [18.6,27.6]){
        parts.add(new T.CylinderGeometry(1.92,1.12,.65,18),0xe0ccb0,place(tower,0,y,0));
        parts.add(new T.CylinderGeometry(1.82,1.92,.29,18),0xd8c6ae,place(tower,0,y+.47,0));
      }
      parts.add(new T.ConeGeometry(1.02,7.7,18),lead,place(tower,0,37.15,0));
      parts.add(new T.ConeGeometry(.1,.83,8),0xbb9b50,place(tower,0,41.34,0));
    }
    finish();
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

  const {id,x,z,height,radius,topRadius}=esparkChimney;
  if(!data.buildings.some(building=>building.id===id))return;
  const base=place(root,x,0,z);
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=512;
  const ctx=canvas.getContext('2d')!;
  ctx.fillStyle='#665047';
  ctx.fillRect(0,0,512,512);
  const brickColors=['#93674f','#a57355','#81523d','#a17a60','#8d5d48','#9c6248'];
  for(let row=0;row<64;row++){
    for(let col=-1;col<32;col++){
      ctx.fillStyle=brickColors[Math.abs((row*29+col*17+row*col*3)%brickColors.length)];
      ctx.fillRect(col*16+(row%2)*8,row*8,15,7);
    }
  }
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  texture.wrapT=T.RepeatWrapping;
  texture.repeat.y=4;
  const brick=new T.MeshStandardMaterial({map:texture,roughness:.94});
  const shaft=new T.CylinderGeometry(topRadius,radius,height,40,1,true);
  const mesh=new T.Mesh(shaft,brick);
  mesh.position.set(x,ground(x,z)+height/2,z);
  mesh.castShadow=true;mesh.receiveShadow=true;
  scene.add(mesh);
  resources.push(texture,brick,shaft);

  for(let band=1;band<=11;band++){
    const y=height*band/12;
    const r=radius+(topRadius-radius)*y/height+.022;
    parts.add(new T.CylinderGeometry(r-.005,r+.005,.23,40,1,true),0x3f3835,place(base,0,y,0));
  }
  const rim=new T.LatheGeometry([
    new T.Vector2(topRadius+.025,-.24),new T.Vector2(topRadius+.045,0),
    new T.Vector2(topRadius-.16,0),new T.Vector2(topRadius-.16,-.72),
  ],40);
  parts.add(rim,0x875942,place(base,0,height,0));
  parts.add(new T.CylinderGeometry(topRadius-.14,topRadius-.14,.06,40),0x271c18,place(base,0,height-.71,0));
  finish();
}
