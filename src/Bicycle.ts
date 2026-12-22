import * as T from 'three';

export function pedal(speed:number,dt:number,power:boolean,brake:boolean,grade:number){
  const drive=power?3.35*Math.max(0,1-speed/11):0;
  const drag=.18+.009*speed*speed;
  return Math.max(0,Math.min(12,speed+dt*((brake?-6.5:drive)-drag+9.81*Math.max(-.18,Math.min(.18,grade)))));
}

// Dimensions in metres, viewed from the saddle. Each cable follows a fixed bend.
export function bicycleCockpit(){
  const root=new T.Group();
  const hardware=new T.MeshStandardMaterial({color:0x31383d,roughness:.42,metalness:.72});
  const rubber=new T.MeshStandardMaterial({color:0x14191d,roughness:.94});
  const enamel=new T.MeshStandardMaterial({color:0xe47c31,roughness:.32,metalness:.36});
  const chrome=new T.MeshStandardMaterial({color:0xbfc9cc,roughness:.24,metalness:.85});
  const glass=new T.MeshStandardMaterial({color:0x133645,roughness:.14,metalness:.2});
  const wool=new T.MeshStandardMaterial({color:0x26303a,roughness:1});
  const coat=new T.MeshStandardMaterial({color:0x22515a,roughness:.88});
  const materials=[hardware,rubber,enamel,chrome,glass,wool,coat];
  const geometries:T.BufferGeometry[]=[];
  function add(geo:T.BufferGeometry,mat:T.Material,x=0,y=0,z=0){
    geometries.push(geo);
    const mesh=new T.Mesh(geo,mat);
    mesh.position.set(x,y,z);
    root.add(mesh);
    return mesh;
  }
  function tube(points:number[][],r:number,mat:T.Material){
    const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)));
    add(new T.TubeGeometry(curve,18,r,10,false),mat);
  }
  tube([[-.32,.018,.055],[-.185,.018,.03],[-.104,0,0],[.104,0,0],[.185,.018,.03],[.32,.018,.055]],.014,hardware);
  tube([[0,0,0],[0,-.038,.068],[0,-.16,.11]],.022,enamel);
  add(new T.BoxGeometry(.052,.04,.046),hardware);
  for(const side of [-1,1]){
    const grip=add(new T.CylinderGeometry(.021,.021,.125,16),rubber,side*.26,.018,.044);
    // Winter mittens wrapping the brake-side grips, with a ribbed cuff.
    const palm=add(new T.SphereGeometry(1,18,12),wool,side*.257,.033,.052);
    palm.scale.set(.055,.037,.062);
    palm.rotation.y=side*.32;
    const thumb=add(new T.SphereGeometry(1,12,8),rubber,side*.213,.022,.064);
    thumb.scale.set(.021,.021,.038);
    thumb.rotation.y=-side*.47;
    tube([[side*.27,.019,.083],[side*.30,-.012,.125],[side*.38,-.08,.205]],.048,coat);
    tube([[side*.27,.02,.084],[side*.283,.008,.103],[side*.29,0,.11]],.049,rubber);
    grip.rotation.z=Math.PI/2;grip.rotation.y=-side*.18;
    for(const x of [.195,.319]){
      const ring=add(new T.CylinderGeometry(.022,.022,.007,16),enamel,x*side,.018,x*.18-.003);
      ring.rotation.copy(grip.rotation);
    }
    add(new T.BoxGeometry(.024,.035,.052),hardware,side*.17,.014,.017);
    tube([[side*.17,.015,0],[side*.187,.005,-.028],[side*.246,-.008,-.017],[side*.284,-.01,-.008]],.005,chrome);
    tube([[side*.17,.012,0],[side*.128,.018,-.092],[side*.035,-.04,-.124],[-side*.022,-.16,-.045]],.0028,rubber);
    add(new T.CylinderGeometry(.003,.003,.007,8),chrome,side*.014,.021,.006);
  }
  add(new T.CylinderGeometry(.028,.028,.019,20),chrome,-.115,.033,.006);
  add(new T.SphereGeometry(.028,18,9,0,Math.PI*2,0,Math.PI/2),hardware,-.115,.042,.006);
  add(new T.BoxGeometry(.059,.018,.082),rubber,0,.025,-.012).rotation.x=.48;
  add(new T.BoxGeometry(.05,.002,.064),glass,0,.035,-.018).rotation.x=.48;
  let map:T.CanvasTexture|undefined;
  let last=-1;
  const panel=typeof document!=='undefined'?document.createElement('canvas'):undefined;
  if(panel){
    panel.width=128;panel.height=160;
    map=new T.CanvasTexture(panel);map.colorSpace=T.SRGBColorSpace;
    const screen=new T.MeshBasicMaterial({map,toneMapped:false});
    const plane=new T.PlaneGeometry(.045,.057);
    geometries.push(plane);
    const display=new T.Mesh(plane,screen);
    display.position.set(0,.037,-.019);
    display.rotation.x=-Math.PI/2+.48;
    root.add(display);
    root.userData.screen=screen;
  }
  function update(speed:number){
    const kmh=Math.round(speed*3.6);
    if(!panel||!map||kmh===last)return;
    last=kmh;
    const g=panel.getContext('2d')!;
    g.fillStyle='#132f37';g.fillRect(0,0,128,160);
    g.fillStyle='#ffa857';g.fillRect(10,12,108,7);
    g.textAlign='center';g.fillStyle='#e9ffeb';g.font='bold 86px Arial';g.fillText(String(kmh),64,105);
    g.font='bold 26px Arial';g.fillText('km/h',64,140);map.needsUpdate=true;
  }
  return {root,update,dispose(){root.userData.screen?.dispose();map?.dispose();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());}};
}
