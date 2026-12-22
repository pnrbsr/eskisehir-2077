import {distance} from './MapData.ts';
import type {P} from './MapData';

type Vertex=[number,number,number];
type FacadeBatch={quad:(a:Vertex,b:Vertex,c:Vertex,d:Vertex,n:Vertex,ua:P,ub:P,uc:P,ud:P,tint:Vertex)=>void};
export const residentialTiles={plaster:0,timber:1,window:2,door:3,apartment:4,base:5} as const;

export function residentialStyle(x:number,z:number,kind:string,height:number,area:number,span:number){
  const center=x>=-1800&&x<=930&&z>=-1560&&z<=1720;
  const sumer=x>=-3320&&x<-1800&&z>=35&&z<=2180;
  const westPhase2=x>=-5550&&x<-1800&&z>=-2150&&z<=520;
  if((!center&&!sumer&&!westPhase2)||height<3.8||area>770||span>48)return;
  const residential=['yes','house','detached','semidetached_house','bungalow','terrace','apartments','residential'];
  if(!residential.includes(kind))return;
  if(kind!=='apartments'&&height<=11&&area<=230&&span<=27)return 'house';
  if(height<=26)return 'apartment';
}

export function addResidentialWall(batch:FacadeBatch,a:P,b:P,height:number,base:number,tint:Vertex,style:'house'|'apartment',front:boolean){
  const length=distance(a,b),dx=(b[0]-a[0])/length,dz=(b[1]-a[1])/length;
  const normal:Vertex=[dz,0,-dx];
  const {plaster,timber,window,door,apartment,base:baseTile}=residentialTiles;
  const point=(u:number,y:number,depth:number):Vertex=>[a[0]+dx*u+normal[0]*depth,y,a[1]+dz*u+normal[2]*depth];
  const tileQuad=(p0:Vertex,p1:Vertex,p2:Vertex,p3:Vertex,n:Vertex,tile:number,color:Vertex)=>{
    const x=tile%4,y=Math.floor(tile/4);
    const u0=(x+3/256)/4,u1=(x+253/256)/4,v0=1-(y+253/256)/2,v1=1-(y+3/256)/2;
    batch.quad(p0,p1,p2,p3,n,[u1,v0],[u0,v0],[u0,v1],[u1,v1],color);
  };
  const face=(left:number,right:number,bottom:number,top:number,depth:number,tile:number)=>{
    tileQuad(point(right,bottom,depth),point(left,bottom,depth),point(left,top,depth),point(right,top,depth),normal,tile,tint);
  };
  if(!front||length<2.7){
    const plinth=Math.min(.42,height);
    if(base===0)face(0,length,0,plinth,0,baseTile);
    face(0,length,Math.max(base,plinth),height,0,plaster);
    return;
  }
  const house=style==='house';
  const floors=Math.max(1,Math.min(house?3:8,Math.round((height-base)/2.85)));
  const floorHeight=(height-base)/floors;
  const bays=Math.max(1,Math.min(house?5:7,Math.round(length/(house?2.2:3))));
  const center=Math.floor(bays/2);
  for(let level=0;level<floors;level++){
    const bottom=base+level*floorHeight,top=bottom+floorHeight;
    for(let bay=0;bay<bays;bay++){
      const left=length*bay/bays,right=length*(bay+1)/bays;
      const projects=house&&level===floors-1&&level>0&&length>=4.8&&bay===center;
      const depth=projects?.32:0;
      const entrance=level===0&&base===0&&bay===center;
      face(left,right,bottom,top,depth,entrance?door:house?window:apartment);
      if(!projects)continue;
      tileQuad(point(left,bottom,depth),point(left,bottom,0),point(left,top,0),point(left,top,depth),[-dx,0,-dz],timber,tint);
      tileQuad(point(right,bottom,0),point(right,bottom,depth),point(right,top,depth),point(right,top,0),[dx,0,dz],timber,tint);
      tileQuad(point(right,bottom,0),point(left,bottom,0),point(left,bottom,depth),point(right,bottom,depth),[0,-1,0],timber,tint);
      tileQuad(point(left,top,0),point(right,top,0),point(right,top,depth),point(left,top,depth),[0,1,0],timber,tint);
    }
  }
}
