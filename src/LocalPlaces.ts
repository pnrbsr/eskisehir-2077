import type {P,Building} from './MapData';

// Yandex Maps POI 107947196705, projected from 39.783675 N, 30.510623 E.
// Dimensions are estimated from Zeynel Cebeci's Espark photograph on Wikimedia Commons.
export const esparkChimney={
  id:-260051,name:'Kurt Kiremit Fabrikası Bacası',
  x:-725.25,z:-832.12,height:27,radius:1.8,topRadius:1.01,
  approach:[-685.63,-800.97] as P,
};

export const centralLandmarks={
  ecan:{id:271072865,name:'Ecan AVM · Eski Kanatlı',position:[-459.9,-318.38],approach:[-418,-315],height:18.6},
  tasbasi:{id:273506164,name:'Taşbaşı Çarşısı',position:[-99.27,431.98],approach:[-94.84,392.1],height:12.4},
  resadiye:{id:308893738,name:'Reşadiye Camii',position:[-194.7,544.69],approach:[-176,501],height:12.4},
  ada:{id:716028080,name:'a.d.a · İyi Yaşam İçin Ortak Üretim ve İnovasyon Merkezi',position:[2541.67,440.16],approach:[2546,435],height:6.2},
  stadyum:{id:-1421402100,name:'Prof. Dr. Fethi Heper Stadyumu · Eskişehirspor',position:[-4384.99,1536.9],approach:[-4262,1536.9],height:26.5},
} as const;
export const centralLandmarksById=new Map<number,typeof centralLandmarks[keyof typeof centralLandmarks]>(
  Object.values(centralLandmarks).map(place=>[place.id,place]),
);

// Street-facing facade anchors in game metres, independent of OSM POI centroids.
// [id,slug,name,x,z,yaw,width,colour,street,number,kind]
export const venues=[
  [278687614,'ibis','İbis Eskişehir Otel',-532.53,-492.92,-2.909,8,0xbc2031,'','', 'hotel'],
  [-260030,'adimlar','Adımlar Kitap Cafe · Adımlar Kitabevi',-246.1,-144.8,-.652,6.2,0x15625a,'İsmet İnönü 1 Caddesi','17/B','cafe'],
  [-260031,'gloria',"Gloria Jean’s Coffees Adalar",-326.7,-142.9,2.29,7,0x722849,'Porsuk Bulvarı','25/B','cafe'],
  [-260032,'riverside','Riverside Cafe Bistro',-297.7,-124.9,2.13,6,0x14637a,'Porsuk Bulvarı','','cafe'],
  [-260035,'titanik','Titanik Cafe 1985',-222,-85.3,2.006,5.6,0x204673,'Porsuk Bulvarı','','cafe'],
  [4449417191,'travelers','Traveler’s Cafe Bar',-228,-88.1,2.006,5.6,0x8b3d24,'Porsuk Bulvarı','7','pub'],
  [9733293369,'puga','Puga Coffee',-234,-90.9,2.006,5.6,0x9f5620,'Porsuk Bulvarı','','cafe'],
  [7054279344,'marpuc','Marpuç Nargile',-307,-128,2.13,6.4,0x524032,'Porsuk Bulvarı','','cafe'],
  [4545219389,'starbucks-adalar','Starbucks Adalar',-257.07,-93.69,2.567,7,0x005b46,'Porsuk Bulvarı','11–11 B','cafe'],
  [9733299330,'paris','Cafe de Paris',-214.21,-130.67,-.491,6.5,0x7f292e,'Porsuk Bulvarı','10','cafe'],
  [-260036,'aynali','Ayten Usta · Aynalı Kahve',435.7,1306,-1.64,8,0x225549,'Kemal Zeytinoğlu Caddesi','13/A','restaurant'],
  [-260037,'inci','İnci Börek · Odunpazarı',528,1409,-.544,7,0x9a3025,'Kurşunlu Cami Sokak','19','bakery'],
] as const;
export const attached=new Set([278687614,-260030,4545219389,9733299330]);
export const venueIds=new Set<number>(venues.map(v=>v[0]));
export const isLocalKonak=(building:Building)=>building.tags.localModel==='konak'&&building.id>=-300000;
export const venueFootprintId=(venueId:number)=>-90000000000-venueId;
export const stairs={x:277.63,z:1264.595,yaw:-2.176,width:10,count:14,run:.42,rise:.145};
export function stairHeight(x:number,z:number){
  const s=stairs,dx=x-s.x,dz=z-s.z;
  if(Math.abs(dx)>12||Math.abs(dz)>12)return 0;
  const t=Math.sin(s.yaw),c=Math.cos(s.yaw),depth=dx*t+dz*c;
  if(Math.abs(dx*c-dz*t)>s.width/2||depth<0)return 0;
  return Math.max(0,s.count-Math.floor(depth/s.run))*s.rise;
}
export function footprint(id:number,x:number,z:number,yaw:number,w:number,d:number,house:boolean):Building{
  const t=Math.sin(yaw),c=Math.cos(yaw);
  const points:P[]=[[-w/2,0],[w/2,0],[w/2,-d],[-w/2,-d],[-w/2,0]].map(([u,v])=>[x+c*u+t*v,z-t*u+c*v]);
  const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
  return {id,points,bounds:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],
    height:house?6.2:3.7,levels:house?2:1,tags:{building:house?'house':'retail',height:house?'6.2':'3.7',localModel:house?'konak':'cafe'}};
}
