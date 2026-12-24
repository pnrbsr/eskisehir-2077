import * as THREE from 'three';

type Resources = {dispose():void}[];

// Each sign is shared between both sides. Local +Z is the rear.
export function teamSigns(resources:Resources) {
  function sign(text:string, led=false) {
    const canvas=document.createElement('canvas');
    canvas.width=1024;
    canvas.height=144;
    const ctx=canvas.getContext('2d')!;
    ctx.fillStyle=led?'#090e16':'#ce0026';
    ctx.fillRect(0,0,1024,144);
    if(!led){
      ctx.fillStyle='#11131c';
      for(const x of [0,48,96,894,942,990]){
        ctx.beginPath();
        ctx.moveTo(x,0);ctx.lineTo(x+32,0);ctx.lineTo(x-22,144);ctx.lineTo(x-54,144);ctx.fill();
      }
    }
    ctx.font='900 italic 94px Arial, sans-serif';
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.fillStyle=led?'#ffbf41':'white';
    ctx.fillText(text,512,79,led?960:690);
    const map=new THREE.CanvasTexture(canvas);
    map.colorSpace=THREE.SRGBColorSpace;
    map.anisotropy=4;
    const material=new THREE.MeshBasicMaterial({map,toneMapped:false});
    resources.push(map,material);
    return material;
  }
  const name=sign('ESKİŞEHİRSPOR'), motto=sign('KIRMIZI ŞİMŞEKLER');
  const front=sign('26   ES-ES',true), rear=sign('ES-ES   •   1965',true);
  const plane=new THREE.PlaneGeometry();
  resources.push(plane);
  function panel(root:THREE.Group,mat:THREE.Material,x:number,y:number,z:number,w:number,h:number,yaw:number){
    const mesh=new THREE.Mesh(plane,mat);
    mesh.position.set(x,y,z);mesh.scale.set(w,h,1);mesh.rotation.y=yaw;
    root.add(mesh);
  }
  return (root:THREE.Group,car?:number)=>{
    const bus=car===undefined;
    for(const side of [-1,1]){
      panel(root,car===1||car===3?motto:name,side*(bus?1.211:1.194),bus?1.24:1.15,0,bus?5.64:5.19,bus?.58:.47,side*Math.PI/2);
      if(bus||car===(side===1?0:4)){
        panel(root,side===1?rear:front,0,2.63,side*(bus?4.04:2.66),2.18,.36,side===1?0:Math.PI);
      }
    }
  };
}

export function buildTeamBus(resources:Resources){
  const root=new THREE.Group(), wheels:THREE.Mesh[]=[];
  const paint=new THREE.MeshStandardMaterial({color:0xd40828,roughness:.33});
  const black=new THREE.MeshStandardMaterial({color:0x151620});
  const glass=new THREE.MeshStandardMaterial({color:0x193445,roughness:.14,metalness:.25});
  const alloy=new THREE.MeshStandardMaterial({color:0xa4aeba,metalness:.55});
  const light=new THREE.MeshBasicMaterial({color:0xffefbf});
  const brake=new THREE.MeshBasicMaterial({color:0xffffff,vertexColors:true});
  const cube=new THREE.BoxGeometry();
  const tail=cube.clone();
  const colors=[];
  for(let i=0;i<tail.attributes.position.count;i++)colors.push(1,.012,.008);
  tail.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  resources.push(paint,black,glass,alloy,light,brake,cube,tail);
  function box(mat:THREE.Material,x:number,y:number,z:number,w:number,h:number,l:number){
    const part=new THREE.Mesh(mat===brake?tail:cube,mat);
    part.scale.set(w,h,l);part.position.set(x,y,z);part.castShadow=true;root.add(part);
  }
  box(black,0,1.62,0,2.38,2.62,7.98);
  box(paint,0,.68,0,2.4,.48,8);
  box(glass,0,2.16,0,2.4,1.1,8.02);
  box(paint,0,2.91,0,2.42,.16,8);
  box(alloy,0,3.07,.4,1.52,.2,3.4);
  box(paint,0,1.25,-4,2.38,.68,.06);
  box(black,0,.89,-4.04,1.28,.34,.04);
  const tire=new THREE.CylinderGeometry(.45,.45,.26,24).rotateZ(Math.PI/2);
  const rim=new THREE.CylinderGeometry(.28,.28,.28,16).rotateZ(Math.PI/2);
  const hub=new THREE.CylinderGeometry(.13,.13,.30,12).rotateZ(Math.PI/2);
  resources.push(tire,rim,hub);
  for(const s of [-1,1]){
    for(const z of [-3.93,-2.68,-1.34,0,1.34,2.68,3.93])box(black,s*1.202,2.2,z,.012,1.23,.105);
    box(light,s*.91,.87,-4.045,.41,.17,.03);
    box(brake,s*.97,1.07,4.018,.24,.74,.04);
    box(black,s*1.32,2.48,-3.76,.29,.055,.06);
    box(black,s*1.45,2.3,-3.76,.11,.39,.21);
    for(const z of [-2.51,2.51]){
      const wheel=new THREE.Mesh(tire,black);
      wheel.position.set(1.12*s,.45,z);
      wheel.add(new THREE.Mesh(rim,alloy),new THREE.Mesh(hub,paint));
      wheels.push(wheel);root.add(wheel);
    }
  }
  teamSigns(resources)(root);
  return {root,wheels,brake};
}
