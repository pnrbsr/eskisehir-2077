export type VehicleBody={x:number;z:number;yaw:number;width:number;length:number};

/** Oriented rectangles, using the same heading and dimensions as the rendered car. */
export function vehiclesOverlap(a:VehicleBody,b:VehicleBody,gap=.08){
  const dx=b.x-a.x,dz=b.z-a.z;
  const bound=(a.width+a.length+b.width+b.length)*.5+gap;
  if(Math.abs(dx)>bound||Math.abs(dz)>bound)return false;
  const radiusA=Math.hypot(a.width,a.length)/2,radiusB=Math.hypot(b.width,b.length)/2;
  if(Math.hypot(dx,dz)>radiusA+radiusB+gap)return false;
  const ar=[Math.cos(a.yaw),Math.sin(a.yaw)],af=[Math.sin(a.yaw),-Math.cos(a.yaw)];
  const br=[Math.cos(b.yaw),Math.sin(b.yaw)],bf=[Math.sin(b.yaw),-Math.cos(b.yaw)];
  for(const axis of [ar,af,br,bf]){
    const project=(v:number[])=>Math.abs(v[0]*axis[0]+v[1]*axis[1]);
    const limit=project(ar)*a.width/2+project(af)*a.length/2+project(br)*b.width/2+project(bf)*b.length/2+gap;
    if(Math.abs(dx*axis[0]+dz*axis[1])>limit)return false;
  }
  return true;
}

/** Check the whole motion, including corner sweeps during steering. */
export function vehicleMotionBlocked(from:VehicleBody,to:VehicleBody,blocked:(body:VehicleBody)=>boolean,spacing=.18){
  const delta=Math.atan2(Math.sin(to.yaw-from.yaw),Math.cos(to.yaw-from.yaw));
  const travel=Math.hypot(to.x-from.x,to.z-from.z)+Math.abs(delta)*Math.hypot(to.width,to.length)/2;
  const steps=Math.max(1,Math.ceil(travel/spacing));
  for(let i=1;i<=steps;i++){
    const t=i/steps;
    if(blocked({...to,x:from.x+(to.x-from.x)*t,z:from.z+(to.z-from.z)*t,yaw:from.yaw+delta*t}))return true;
  }
  return false;
}
