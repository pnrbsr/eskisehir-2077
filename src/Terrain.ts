import type {MapData,P} from './MapData';

export const terrainViewpoints:{id:string;name:string;point:P;look:P}[]=[
  {id:'bulvar',name:'Atatürk Bulvarı',point:[-503.7,1219],look:[-440,1230]},
  {id:'omm',name:'OMM',point:[272.6,1268.3],look:[290.56,1259.74]},
  {id:'kursunlu',name:'Kurşunlu',point:[552.3,1480.1],look:[570,1460.65]},
];

export type ElevationGrid={
  source:string;
  cols:number;
  rows:number;
  x:number;
  z:number;
  stepX:number;
  stepZ:number;
  baseline:number;
  metres:number[];
};

export function validElevationGrid(grid:ElevationGrid){
  return grid&&typeof grid.source==='string'&&Number.isInteger(grid.cols)&&Number.isInteger(grid.rows)
    &&grid.cols>=2&&grid.rows>=2&&grid.cols*grid.rows<=100000
    &&[grid.x,grid.z,grid.stepX,grid.stepZ,grid.baseline].every(Number.isFinite)&&grid.stepX>0&&grid.stepZ>0
    &&Array.isArray(grid.metres)&&grid.metres.length===grid.cols*grid.rows&&grid.metres.every(Number.isFinite);
}

const noElevation=()=>0;
const samplers=new WeakMap<MapData,(x:number,z:number)=>number>();

export function terrainSampler(data:MapData){
  if(!data.terrain)return noElevation;
  const cached=samplers.get(data);
  if(cached)return cached;
  const {cols,rows,x,z,stepX,stepZ,baseline,metres}=data.terrain;
  // Average neighbouring samples to reduce small spikes from buildings and trees in the DSM.
  const smooth=metres.map((_,index)=>{
    const i=index%cols,j=Math.floor(index/cols);
    let sum=0,count=0;
    for(let row=Math.max(0,j-1);row<=Math.min(rows-1,j+1);row++){
      for(let col=Math.max(0,i-1);col<=Math.min(cols-1,i+1);col++){sum+=metres[row*cols+col];count++;}
    }
    return sum/count;
  });
  const read=(xWorld:number,zWorld:number)=>{
    const p=(xWorld-x)/stepX,q=(zWorld-z)/stepZ;
    if(p<=0||q<=0||p>=cols-1||q>=rows-1)return 0;
    const i=Math.floor(p),j=Math.floor(q),u=p-i,v=q-j,index=j*cols+i;
    const a=smooth[index]*(1-u)+smooth[index+1]*u;
    const b=smooth[index+cols]*(1-u)+smooth[index+cols+1]*u;
    const edge=Math.min(p*stepX,q*stepZ,(cols-1-p)*stepX,(rows-1-q)*stepZ);
    const blend=Math.min(1,edge/180);
    return (a*(1-v)+b*v-baseline)*blend*blend*(3-2*blend);
  };
  samplers.set(data,read);
  return read;
}
