type Vec=[number,number,number];
type Mesh={data:number[]};
const cache=new Map<string,number[]>();
const spow=(x:number,p:number)=>Math.sign(x)*Math.pow(Math.abs(x),p);
function normal(v:Vec):Vec{const d=Math.hypot(...v)||1;return v.map(x=>x/d) as Vec;}
function vertex(m:Mesh,p:Vec,n:Vec,color:Vec,material=2,light=0,pivot?:[number,number]){m.data.push(...p,...n,...color,light,pivot?.[0]||0,pivot?.[1]||0,material);}
function panel(m:Mesh,a:Vec,b:Vec,c:Vec,d:Vec,n:Vec,color:Vec,material=2,light=0,pivot?:[number,number]){for(const p of [a,b,c,a,c,d])vertex(m,p,n,color,material,light,pivot);}
function surface(m:Mesh,fn:(u:number,v:number)=>Vec,nu:number,nv:number,color:Vec,material=2,flip=false){
  const at=(u:number,v:number)=>{const p=fn(u,v),a=fn(Math.min(1,u+.001),v),b=fn(u,Math.min(1,v+.001));const aa=u===1?fn(u-.001,v):p,bb=v===1?fn(u,v-.001):p;const du:Vec=[a[0]-aa[0],a[1]-aa[1],a[2]-aa[2]],dv:Vec=[b[0]-bb[0],b[1]-bb[1],b[2]-bb[2]];let n:Vec=[dv[1]*du[2]-dv[2]*du[1],dv[2]*du[0]-dv[0]*du[2],dv[0]*du[1]-dv[1]*du[0]];if(flip)n=n.map(x=>-x) as Vec;return {p,n:normal(n)};};
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const a=at(i/nu,j/nv),b=at((i+1)/nu,j/nv),c=at((i+1)/nu,(j+1)/nv),d=at(i/nu,(j+1)/nv);for(const q of [a,b,c,a,c,d])vertex(m,q.p,q.n,color,material);}
}
function ellipsoid(m:Mesh,center:Vec,r:Vec,color:Vec,material=2,nu=10,nv=6){surface(m,(u,v)=>{const a=u*Math.PI*2,b=.02+v*(Math.PI-.04);return [center[0]+Math.cos(a)*Math.sin(b)*r[0],center[1]+Math.cos(b)*r[1],center[2]+Math.sin(a)*Math.sin(b)*r[2]]},nu,nv,color,material,true);}
function bodyProfile(v:number){
  const z=-2.24+v*4.48;
  const w=.9+.15*Math.pow(Math.sin(v*Math.PI),.45)+.03*v;
  const bot=.3-.02*Math.sin(v*Math.PI)+.03*v;
  const hood=Math.min(1,v/.28),deck=Math.max(0,(v-.82)/.18);
  const top=.88+.18*(hood*(2-hood))+.02*Math.sin(v*Math.PI)-.09*(deck*deck);
  return {z,w,cy:(bot+top)/2,h:(top-bot)/2};
}
function bodySideX(y:number,z:number){
  const v=Math.max(0,Math.min(1,(z+2.24)/4.48));
  const {w,cy,h}=bodyProfile(v);
  const ny=Math.max(-.98,Math.min(.98,(y-cy)/h));
  const ca=Math.pow(Math.abs(ny),1/.42);
  const sa=Math.sqrt(Math.max(0,1-ca*ca));
  return w*Math.pow(sa,.42);
}
function wheel(m:Mesh,side:number,z:number){
  const centerX=side*.95,cy=.45,pivot:[number,number]=[z,cy],sides=24;
  const point=(x:number,r:number,a:number):Vec=>[centerX+side*x,cy+Math.cos(a)*r,z+Math.sin(a)*r];
  const rings=[[-.12,.37],[-.085,.435],[.105,.435],[.135,.37]];
  for(let ring=1;ring<rings.length;ring++)for(let j=0;j<sides;j++){const a=j*Math.PI*2/sides,b=(j+1)*Math.PI*2/sides;const n:Vec=[0,Math.cos((a+b)/2),Math.sin((a+b)/2)];panel(m,point(rings[ring-1][0],rings[ring-1][1],a),point(rings[ring][0],rings[ring][1],a),point(rings[ring][0],rings[ring][1],b),point(rings[ring-1][0],rings[ring-1][1],b),n,[.035,.041,.046],4,0,pivot);}
  const annulus=(x:number,inner:number,outer:number,col:Vec,mat:number)=>{for(let i=0;i<sides;i++){const a=i*Math.PI*2/sides,b=(i+1)*Math.PI*2/sides;panel(m,point(x,inner,a),point(x,outer,a),point(x,outer,b),point(x,inner,b),[side,0,0],col,mat,0,pivot);}};
  annulus(.136,.29,.375,[.045,.05,.055],4);annulus(.142,.265,.305,[.75,.78,.8],5);annulus(.139,0,.264,[.075,.085,.095],5);
  for(let i=0;i<5;i++){const a=i*Math.PI*2/5,b=a+.17;panel(m,point(.148,.06,a-.12),point(.148,.27,a),point(.148,.27,b),point(.148,.06,b+.12),[side,0,0],[.69,.73,.77],5,0,pivot);}
  annulus(.155,0,.063,[.8,.81,.82],5);
  for(let i=0;i<sides;i++){const a=i*Math.PI*2/sides;panel(m,point(-.07,.437,a),point(.075,.437,a+.035),point(.075,.439,a+.065),point(-.07,.439,a+.03),[0,Math.cos(a),Math.sin(a)],[.018,.021,.024],4,0,pivot);}
}
function build(color:Vec,player:boolean){const m:Mesh={data:[]};
  // Rounded-box (superellipse) lower body with rising hood and tapered nose/tail.
  surface(m,(u,v)=>{const a=u*Math.PI*2,{z,w,cy,h}=bodyProfile(v);return [spow(Math.sin(a),.42)*w,cy+spow(Math.cos(a),.42)*h,z]},32,20,color,2);
  for(const [v,side] of [[0,-1],[1,1]] as [number,number][]){const {z,w,cy,h}=bodyProfile(v);for(let i=0;i<32;i++){const a=i*Math.PI/16,b=(i+1)*Math.PI/16;for(const p of [[0,cy,z],[spow(Math.sin(a),.42)*w,cy+spow(Math.cos(a),.42)*h,z],[spow(Math.sin(b),.42)*w,cy+spow(Math.cos(b),.42)*h,z]] as Vec[])vertex(m,p,[0,0,side],color,2);}}
  // Watertight greenhouse seated cleanly into the beltline (y=1.01 inside top=1.07).
  surface(m,(u,v)=>[(u*2-1)*(.89-.11*v),1.01+.66*v+.035*(1-Math.pow(u*2-1,2)),-.99+.62*v],16,8,[.085,.17,.24],3);
  surface(m,(u,v)=>[(u*2-1)*(.78+.02*Math.sin(v*Math.PI)),1.67+.065*(1-Math.pow(u*2-1,2)),-.37+v*1.28],18,10,color,2);
  surface(m,(u,v)=>[(u*2-1)*(.79+.11*v),1.67-.66*v,.91+v*.53],16,8,[.085,.17,.24],3);
  for(const side of [-1,1]){
    const fn=(u:number,v:number):Vec=>[side*(.9-.12*v),1.01+.66*v,(-.98+2.42*u)*(1-v)+(-.37+1.28*u)*v];
    surface(m,fn,16,8,[.08,.15,.2],3,side<0);
    for(const [u0,u1] of [[0,.04],[.505,.545],[.96,1]])surface(m,(u,v)=>fn(u0+(u1-u0)*u,v),2,8,u0===.505?[.04,.055,.065]:color,2,side<0);
    // Exterior mirrors with connecting stalks, flush rocker panels, and flush door handles.
    panel(m,[side*.89,1.08,-.7],[side*1.02,1.1,-.7],[side*1.02,1.15,-.63],[side*.89,1.13,-.63],[0,0,-1],color,2);
    ellipsoid(m,[side*1.05,1.13,-.66],[.13,.065,.095],color,2);
    panel(m,[side*1.15,1.085,-.72],[side*1.15,1.085,-.61],[side*1.15,1.175,-.61],[side*1.15,1.175,-.72],[side,0,0],[.24,.35,.43],3);
    const rockerX=side*(bodySideX(.38,0)+.012);
    panel(m,[rockerX,.34,-1.02],[rockerX,.34,1.02],[rockerX,.42,1.02],[rockerX,.42,-1.02],[side,0,0],[.1,.12,.14],4);
    for(const hz of [-.32,.32]){
      const handleX=side*(bodySideX(.93,hz)+.014);
      panel(m,[handleX,.91,hz-.09],[handleX,.91,hz+.09],[handleX,.95,hz+.09],[handleX,.95,hz-.09],[side,0,0],[.62,.65,.68],5);
    }
  }
  for(const side of [-1,1])for(const z of [-1.43,1.43])wheel(m,side,z);
  // Headlights, taillights, grille, and rear plate seated cleanly inside the nose/tail profiles.
  for(const x of [-.58,.58]){
    ellipsoid(m,[x,.72,-2.24],[.2,.055,.035],[.88,.96,1],6);
    ellipsoid(m,[x,.8,2.24],[.21,.048,.035],[.9,.035,.065],6);
  }
  panel(m,[-.42,.38,-2.252],[.42,.38,-2.252],[.42,.6,-2.252],[-.42,.6,-2.252],[0,0,-1],[.035,.045,.05],4);
  for(let x=-.36;x<=.38;x+=.09)panel(m,[x,.39,-2.258],[x+.016,.39,-2.258],[x+.016,.59,-2.258],[x,.59,-2.258],[0,0,-1],[.23,.27,.3],5);
  panel(m,[-.28,.47,2.255],[.28,.47,2.255],[.28,.65,2.255],[-.28,.65,2.255],[0,0,1],player?[.94,.96,.95]:[.85,.88,.9],0);
  return m.data;
}

export function vehicleGeometry(color:Vec,player=false){const key=color.join(',')+'/'+player;let mesh=cache.get(key);if(!mesh){mesh=build(color,player);cache.set(key,mesh);}return new Float32Array(mesh);}

export function addVehicleMesh(target:Mesh,x:number,z:number,yaw:number,color:Vec,player=false,spin=0){
  const key=color.join(',')+'/'+player;let mesh=cache.get(key);if(!mesh){mesh=build(color,player);cache.set(key,mesh);}
  const c=Math.cos(yaw),s=Math.sin(yaw),wc=Math.cos(spin),ws=Math.sin(spin);
  for(let i=0;i<mesh.length;i+=13){let px=mesh[i],py=mesh[i+1],pz=mesh[i+2],nx=mesh[i+3],ny=mesh[i+4],nz=mesh[i+5];if(mesh[i+11]>.1){const dy=py-mesh[i+11],dz=pz-mesh[i+10];py=mesh[i+11]+dy*wc-dz*ws;pz=mesh[i+10]+dy*ws+dz*wc;const yy=ny;ny=yy*wc-nz*ws;nz=yy*ws+nz*wc;}target.data.push(x+px*c-pz*s,py,z+px*s+pz*c,nx*c-nz*s,ny,nx*s+nz*c,mesh[i+6],mesh[i+7],mesh[i+8],mesh[i+9],0,0,mesh[i+12]);}
}
