import {addressRecords,inAdalarPilot} from './AdalarPilot.ts';
import {sights} from './Sights.ts';
import {venues,attached,footprint,venueFootprintId,esparkChimney,centralLandmarksById} from './LocalPlaces.ts';
import {validElevationGrid} from './Terrain.ts';
import {centralLandmarks} from './LocalPlaces.ts';
import type {ElevationGrid} from './Terrain.ts';
const {ada,stadyum}=centralLandmarks;
export type P=[number,number];
export type Tags=Record<string,string>;
export type Path={id:number;points:P[];name:string;type:string;width:number;bridge:boolean;tags:Tags};
export type Building={id:number;points:P[];height:number;levels:number;tags:Tags;bounds:number[]};
type OsmElementType='node'|'way'|'relation';
export type POI={id:number;x:number;z:number;name:string;type:string;tags?:Tags;osm?:{type:OsmElementType;id:number}};
export type PlaceLabel={id:number;x:number;z:number;name:string;type:string};
export type MapData={terrain?:ElevationGrid;roads:Path[];trams:Path[];rivers:Path[];waters:P[][];waterIslands?:P[][];parks?:P[][];woods?:P[][];pitches?:{points:P[];type:string}[];trees?:P[];benches?:P[];fountains?:P[];stops?:PlaceLabel[];places?:PlaceLabel[];buildings:Building[];pois:POI[];bounds:number[];downloaded:string;source:string;imported?:boolean};
type Element={type:OsmElementType;id:number;lat?:number;lon?:number;tags?:Tags;geometry?:{lat:number;lon:number}[];members?:{role:string;geometry?:{lat:number;lon:number}[]}[]};
function isSurfaceWaterway(tags:Tags){
  const concealed=(value:string|undefined)=>Boolean(value&&value!=='no'&&value!=='false'&&value!=='0');
  return !concealed(tags.tunnel)&&!concealed(tags.covered)&&tags.location!=='underground';
}
function buildingRings(el:Element,points:P[]){if(points.length>2)return [points];if(el.type!=='relation')return [];const parts=(el.members||[]).filter(m=>m.role==='outer'&&m.geometry?.length).map(m=>m.geometry!.map(p=>project(p.lat,p.lon)));return joinLines(parts).filter(ring=>ring.length>3&&distance(ring[0],ring[ring.length-1])<3);}
export const origin={lat:39.7762,lon:30.5191};
// Urban Eskişehir, including the western and eastern neighborhoods on both sides of Porsuk.
export const bbox=[39.735,30.432,39.819,30.600];
// Keep the last-resort Overpass request small when both bundled copies are unavailable.
const liveBbox=[39.758,30.464,39.7865,30.532];
export const landmarks=[
  {id:'merkez',name:'Merkez · Doktorlar',lat:39.7762,lon:30.5191},
  {id:'kanlikavak',name:'Sümer · Kanlıkavak Parkı',lat:39.7693,lon:30.4958},
  {id:'78-sumer',name:"Sümer · '78 Coffee",lat:39.76782,lon:30.48765},
  {id:'sumer',name:'Sümer Mahallesi',lat:39.7635,lon:30.4916},
  {id:'sazova',name:'Sazova · Masal Şatosu',lat:39.760401,lon:30.473336},
  {id:'gar',name:'TCDD · Eskişehir Garı (YHT)',lat:39.7793015,lon:30.507932},
  {id:'ulus',name:'Ulus Anıtı',lat:39.7806108,lon:30.5113662},
  {id:'ali-ismail',name:'Ali İsmail Korkmaz Anıtı',lat:39.7818821,lon:30.509453},
  {id:'espark',name:'Espark AVM',lat:39.7821019,lon:30.5108597},
  {id:'kentpark-ada',name:'Kentpark · a.d.a',...geographic(...ada.approach)},
  {id:'stadyum',name:'Sazova · Eskişehirspor Stadyumu',...geographic(...stadyum.approach)},
  {id:'hava-sehitligi',name:'Vişnelik · Hava Şehitliği (1921)',lat:39.7674,lon:30.5131},
  {id:'akarbasi',name:'Akarbaşı Mahallesi',...geographic(96.1,1222)},
  {id:'sumer-kizilevler',name:'Sümer · Kızılevler',lat:39.759633,lon:30.485955},
  {id:'anadolu-hastanesi',name:'Akarbaşı · Anadolu Hastanesi',...geographic(-446,991)},
  {id:'yunus-emre-hastanesi',name:'Uluönder · Yunus Emre Devlet Hastanesi',...geographic(-2618,-1041)},
  {id:'esogu-tip',name:'Meşelik · ESOGÜ Tıp Hastanesi',...geographic(-2448,2750)},
  {id:'sehir-hastanesi',name:'71 Evler · Eskişehir Şehir Hastanesi',...geographic(6506,3162)},
  {id:'anadolu-uni',name:'Bağlar · Anadolu Üniversitesi',...geographic(-1615,-1755)},
  {id:'vecihi-hurkus',name:'Tepebaşı · Vecihi Hürkuş Havacılık Parkı',...geographic(-1664,-1175)},
  {id:'millet-bahcesi',name:'Merkez · Eskişehir Millet Bahçesi',...geographic(-518,586)},
  {id:'dede-korkut',name:'Vişnelik · Dede Korkut Parkı',...geographic(-1978,1232)},
  {id:'vega-outlet',name:'Uluönder · VEGA Outlet',...geographic(-3450,-512)},
  {id:'uluonder-goletli',name:'Uluönder Mahallesi',...geographic(-2710,-748)},
  {id:'batikent-parki',name:'Batıkent Mahallesi',...geographic(-4956,-1414)},
  {id:'camlica-mahallesi',name:'Çamlıca Mahallesi',...geographic(-4888,-231)},
] as const;
export function project(lat:number,lon:number):P{return [(lon-origin.lon)*111320*Math.cos(origin.lat*Math.PI/180),(origin.lat-lat)*111320]}
export function geographic(x:number,z:number){return {lat:origin.lat-z/111320,lon:origin.lon+x/(111320*Math.cos(origin.lat*Math.PI/180))}}
export function distance(a:P,b:P){return Math.hypot(a[0]-b[0],a[1]-b[1])}
export function buildingOutline(poly:P[]){const ring=poly.filter((p,i)=>i===0||distance(p,poly[i-1])>.01).slice();if(ring.length>2&&distance(ring[0],ring[ring.length-1])<.01)ring.pop();let area=0;for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length];area+=a[0]*b[1]-b[0]*a[1];}if(area<0)ring.reverse();if(ring.length)ring.push(ring[0]);return ring;}
function footprintArea(points:P[]){let twice=0;for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];twice+=a[0]*b[1]-b[0]*a[1];}return Math.abs(twice)*.5;}
function buildingProfile(tags:Tags,points:P[]){
  const type=(tags.building||'yes').toLowerCase(),area=footprintArea(points),heightTag=parseFloat(tags.height||tags['building:height']||''),levelTag=parseFloat(tags['building:levels']||'');
  if(Number.isFinite(heightTag)&&heightTag>0)return {height:Math.min(200,Math.max(2,heightTag)),levels:Math.max(1,Math.min(50,Math.round(heightTag/3.1)))};
  if(Number.isFinite(levelTag)&&levelTag>0){const levels=Math.min(50,levelTag);return {height:Math.min(160,Math.max(3,levels*3.1)),levels};}
  let levels:number;
  if(['roof','shed','garage','carport','hut','kiosk','service','transformer_tower'].includes(type))levels=1;
  else if(['house','detached','semidetached_house','bungalow','cabin','terrace'].includes(type))levels=area>115?2:1;
  else if(['industrial','warehouse','factory','barn','greenhouse','farm_auxiliary'].includes(type))levels=area>650?2:1;
  else if(['apartments','residential','office','commercial','hotel','retail'].includes(type))levels=area>260?5:area>120?4:3;
  else if(['school','hospital','university','college','public','train_station','mosque','church'].includes(type))levels=area>850?4:area>300?3:2;
  else levels=area<48?1:area<125?2:area<300?3:area<800?4:area<1800?3:2;
  return {height:levels*3.1,levels};
}
function roadWidth(tags:Tags,type:string){const explicit=parseFloat(tags.width||tags['est_width']||'');if(Number.isFinite(explicit)&&explicit>0)return Math.max(1,Math.min(45,explicit));const defaults:Record<string,number>={motorway:21,motorway_link:9,trunk:13,trunk_link:8,primary:10.5,primary_link:7,secondary:8.5,secondary_link:6.5,tertiary:7.2,tertiary_link:6,unclassified:5.8,residential:6,living_street:4.5,service:4,road:5.5,pedestrian:6,footway:1.8,path:1.6,steps:1.5,cycleway:2.2};const fallback=defaults[type]||5.5,lanes=parseFloat(tags.lanes||'');if(Number.isFinite(lanes)&&lanes>0&&!['footway','path','steps','cycleway','pedestrian'].includes(type))return Math.min(36,Math.max(fallback,lanes*3.05+(lanes>2?1.2:.6)));return fallback;}
export function segmentDistance(p:P,a:P,b:P){const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)));return distance(p,[a[0]+t*dx,a[1]+t*dz])}
export function inside(p:P,poly:P[]){let result=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])result=!result;}return result}
export function nearPath(p:P,points:P[]){let best=Infinity;for(let i=1;i<points.length;i++)best=Math.min(best,segmentDistance(p,points[i-1],points[i]));return best}
export function sample(points:P[],d:number){let total=0,lastYaw=0;for(let i=1;i<points.length;i++){const len=distance(points[i-1],points[i]);if(len<1e-6)continue;const yaw=Math.atan2(points[i][0]-points[i-1][0],-(points[i][1]-points[i-1][1]));lastYaw=yaw;if(d<=0||total+len>=d){const t=Math.max(0,Math.min(1,(d-total)/len));return {x:points[i-1][0]+(points[i][0]-points[i-1][0])*t,z:points[i-1][1]+(points[i][1]-points[i-1][1])*t,yaw};}total+=len;}const last=points[points.length-1]||[0,0];return {x:last[0],z:last[1],yaw:lastYaw}}
export function length(points:P[]){return points.slice(1).reduce((sum,p,i)=>sum+distance(p,points[i]),0)}
type MeasuredSegment={a:P;b:P;start:number;end:number;length:number;yaw:number};
const measuredPaths=new WeakMap<readonly P[],{length:number;sample:(meters:number)=>{x:number;z:number;yaw:number}}>();

/** Prepare a map path that is reused across frames. Replace the array when its geometry changes. */
export function measurePath(points:readonly P[]){
  const cached=measuredPaths.get(points);
  if(cached)return cached;
  const segments:MeasuredSegment[]=[];
  let totalLength=0,along=0;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],meters=distance(a,b);
    totalLength+=meters;
    if(meters<1e-6)continue;
    segments.push({a,b,start:along,end:along+meters,length:meters,yaw:Math.atan2(b[0]-a[0],a[1]-b[1])});
    along+=meters;
  }
  const path={
    length:totalLength,
    sample(meters:number){
      let lo=0,hi=segments.length;
      while(lo<hi){
        const mid=(lo+hi)>>>1;
        if(meters<=segments[mid].end)hi=mid;
        else lo=mid+1;
      }
      const segment=segments[lo];
      if(!segment){
        const [x,z]=points[points.length-1]??[0,0];
        return {x,z,yaw:segments.at(-1)?.yaw??0};
      }
      const {a,b,start,length,yaw}=segment;
      const t=Math.max(0,Math.min(1,(meters-start)/length));
      return {x:a[0]+(b[0]-a[0])*t,z:a[1]+(b[1]-a[1])*t,yaw};
    },
  };
  measuredPaths.set(points,path);
  return path;
}
export function joinLines(lines:P[][]){const remaining=lines.filter(l=>l.length>1).map(l=>l.slice()),paths:P[][]=[];while(remaining.length){const line=remaining.pop()!;let changed=true;while(changed){changed=false;for(let i=remaining.length-1;i>=0;i--){const l=remaining[i],start=line[0],end=line[line.length-1];if(distance(end,l[0])<2){line.push(...l.slice(1));}else if(distance(end,l[l.length-1])<2){line.push(...l.slice().reverse().slice(1));}else if(distance(start,l[l.length-1])<2){line.unshift(...l.slice(0,-1));}else if(distance(start,l[0])<2){line.unshift(...l.slice().reverse().slice(0,-1));}else continue;remaining.splice(i,1);changed=true;}}paths.push(line);}return paths.sort((a,b)=>length(b)-length(a))}
export function parseMap(raw:{elements:Element[]},region=bbox):MapData{
if(!Array.isArray(raw.elements))throw Error('Geçerli bir Overpass JSON haritası değil.');
const roads:Path[]=[],trams:Path[]=[],rivers:Path[]=[],waters:P[][]=[],waterIslands:P[][]=[],parks:P[][]=[],woods:P[][]=[],pitches:{points:P[];type:string}[]=[],trees:P[]=[],benches:P[]=[],fountains:P[]=[],stops:PlaceLabel[]=[],places:PlaceLabel[]=[],buildings:Building[]=[],pois:POI[]=[];
const poiIds=new Set<number>(),poiElements=new Set<string>();
const a=project(region[0],region[1]),b=project(region[2],region[3]);
const inBounds=([x,z]:P)=>x>=a[0]&&x<=b[0]&&z>=b[1]&&z<=a[1];
const centroid=(el:Element,points:P[]):P|undefined=>{if(el.lat!==undefined&&el.lon!==undefined)return project(el.lat,el.lon);if(points.length)return points.reduce((v,p)=>[v[0]+p[0]/points.length,v[1]+p[1]/points.length] as P,[0,0] as P);if(el.members?.length){const all=el.members.flatMap(m=>m.geometry||[]).filter(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lon)).map(p=>project(p.lat,p.lon));if(all.length)return all.reduce((v,p)=>[v[0]+p[0]/all.length,v[1]+p[1]/all.length] as P,[0,0] as P);}return undefined;};
for(const el of raw.elements){const t=el.tags||{},points=(el.geometry||[]).filter(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lon)).map(p=>project(p.lat,p.lon));
if(el.type==='relation'&&(t.natural==='water'||t.waterway==='riverbank')){
  for (const [role,rings] of [['outer',waters],['inner',waterIslands]] as const) {
    const pieces=(el.members||[]).filter(m=>m.role===role&&m.geometry).map(m=>m.geometry!.map(p=>project(p.lat,p.lon)));
    for(const ring of joinLines(pieces))if(ring.length>3&&distance(ring[0],ring[ring.length-1])<3)rings.push(ring);
  }
}
if(el.type==='relation'&&(t.natural==='wood'||t.landuse==='forest')){const pieces=(el.members||[]).filter(m=>m.role==='outer'&&m.geometry).map(m=>m.geometry!.map(p=>project(p.lat,p.lon)));for(const ring of joinLines(pieces))if(ring.length>3&&distance(ring[0],ring[ring.length-1])<5){woods.push(ring);parks.push(ring);}}
else if(el.type==='relation'&&(t.leisure==='park'||t.leisure==='garden'||['grass','meadow','recreation_ground'].includes(t.landuse))){const pieces=(el.members||[]).filter(m=>m.role==='outer'&&m.geometry).map(m=>m.geometry!.map(p=>project(p.lat,p.lon)));for(const ring of joinLines(pieces))if(ring.length>3&&distance(ring[0],ring[ring.length-1])<5)parks.push(ring);}
if(t.building&&t.building!=='no'){for(const [ri,ring] of buildingRings(el,points).entries()){const profile=buildingProfile(t,ring),xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);buildings.push({id:el.type==='relation'?-el.id*100-ri:el.id,points:ring,...profile,tags:t,bounds:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]});}}
if(points.length>2&&(t.natural==='wood'||t.natural==='scrub'||t.landuse==='forest'||t.landuse==='orchard')){woods.push(points);parks.push(points);}
else if(points.length>2&&(t.leisure==='park'||t.leisure==='garden'||['grass','meadow','village_green','recreation_ground'].includes(t.landuse)||t.natural==='grassland'))parks.push(points);
if(points.length>2&&['playground','pitch','fitness_station','track','dog_park'].includes(t.leisure))pitches.push({points,type:t.leisure});
if(t.natural==='tree'&&el.lat!==undefined&&el.lon!==undefined)trees.push(project(el.lat,el.lon));
if(t.natural==='tree_row'&&points.length>1){const len=length(points);for(let d=0;d<=len;d+=5.5){const s=sample(points,d);trees.push([s.x,s.z]);}}
if((t.amenity==='bench'||t.leisure==='picnic_table')&&el.lat!==undefined&&el.lon!==undefined)benches.push(project(el.lat,el.lon));
if(t.amenity==='fountain'&&el.lat!==undefined&&el.lon!==undefined)fountains.push(project(el.lat,el.lon));
const name=t['name:tr']||t.name;
if(name&&(t.railway==='tram_stop'||t.public_transport==='station')){const p=centroid(el,points);if(p&&inBounds(p))stops.push({id:el.id,x:p[0],z:p[1],name,type:'tram_stop'});}
if(name&&t.place&&['suburb','neighbourhood','quarter','square','locality'].includes(t.place)){const p=centroid(el,points);if(p&&inBounds(p))places.push({id:el.id,x:p[0],z:p[1],name,type:t.place});}
if(points.length>1){const type=t.highway||t.railway||t.waterway||'';const width=roadWidth(t,type);const path={id:el.id,points,name:name||'',type,width,bridge:!!t.bridge&&t.bridge!=='no',tags:t};if(t.highway&&!['construction','proposed'].includes(t.highway))roads.push(path);if(t.railway==='tram')trams.push(path);if(['river','stream','canal'].includes(t.waterway)&&isSurfaceWaterway(t))rivers.push({...path,width:parseFloat(t.width)||14});if(t.natural==='water'||t.waterway==='riverbank')waters.push(points);}
const placeType=t.shop||t.amenity||t.tourism
  ||(['park','garden','playground','sports_centre','pitch','fitness_station','picnic_site','marina'].includes(t.leisure)?t.leisure:'')
  ||(t.building&&!['yes','apartments','residential','no'].includes(t.building)?t.building:'');
const key=el.type+':'+el.id;
if(name&&placeType&&!poiElements.has(key)){
  const p=centroid(el,points);
  if(p&&inBounds(p)){
    // Keep existing numeric IDs for discovery saves and curated landmarks.
    const id=poiIds.has(el.id)?-1_000_000_000_000-el.id*3-['node','way','relation'].indexOf(el.type):el.id;
    poiIds.add(id);
    poiElements.add(key);
    pois.push({id,x:p[0],z:p[1],name,type:placeType,tags:t,osm:{type:el.type,id:el.id}});
  }
}
}
if(roads.length<5||buildings.length<10)throw Error('İndirilen harita eksik: yol ve bina verileri bulunamadı.');
return {roads,trams,rivers,waters,waterIslands,parks,woods,pitches,trees,benches,fountains,stops,places,buildings,pois,bounds:[a[0],b[1],b[0],a[1]],downloaded:new Date().toISOString(),source:'© OpenStreetMap contributors · ODbL'};
}
export const mapQuery='[out:json][timeout:60];(way["highway"]('+liveBbox.join(',')+');way["building"]('+liveBbox.join(',')+');relation["building"]('+liveBbox.join(',')+');way["railway"="tram"]('+liveBbox.join(',')+');node["railway"="tram_stop"]('+liveBbox.join(',')+');node["place"]["name"]('+liveBbox.join(',')+');way["waterway"]('+liveBbox.join(',')+');way["natural"="water"]('+liveBbox.join(',')+');relation["natural"="water"]('+liveBbox.join(',')+');way["leisure"~"park|garden|playground|pitch|fitness_station|track|dog_park"]('+liveBbox.join(',')+');relation["leisure"~"park|garden"]('+liveBbox.join(',')+');nwr["leisure"]["name"]('+liveBbox.join(',')+');way["landuse"~"grass|forest|meadow|recreation_ground|orchard|village_green"]('+liveBbox.join(',')+');relation["landuse"~"forest|meadow|grass"]('+liveBbox.join(',')+');way["natural"~"wood|scrub|grassland|tree_row"]('+liveBbox.join(',')+');relation["natural"="wood"]('+liveBbox.join(',')+');node["natural"="tree"]('+liveBbox.join(',')+');node["amenity"~"bench|fountain"]('+liveBbox.join(',')+');node["leisure"="picnic_table"]('+liveBbox.join(',')+');nwr["shop"]["name"]('+liveBbox.join(',')+');nwr["amenity"]["name"]('+liveBbox.join(',')+');nwr["tourism"]["name"]('+liveBbox.join(',')+'););out geom;';

// Footprints from the city archive that intrude into the driving lane in Sümer.
// The segment indices refer to each road's original OSM centreline.
const sumerStreetClearance:Record<number,[building:number,...segments:number[]][]>={
  440857950:[[1163087852,1,2]], // Çimenova
  213118420:[ // Çetinay / Gazioğlu
    [1361466962,0,1],[1361466965,1],[1364245932,2],[1364245925,3],[1364253529,3,4],
    [1364245911,5,6],[1364245910,6,7],[1364245909,7,8,9],[1364245921,10],
  ],
  213123501:[[1163087828,2],[1163087831,2]], // Tekstil
  136994898:[[1364253892,0],[1364245938,5],[1364245946,5]], // Çamlıtepe
  136994900:[[1364245920,1]], // Atatürk
  136994903:[[1364254168,0],[1364245911,0,1,2]], // Yeşilyalı
  213118314:[[1364254167,0],[1364245917,0,1],[1364245918,1]], // Bosnalı
  213118324:[[1364245914,0],[1364245907,0],[1364245910,0,1],[1364245911,1]], // Hacı Ömer
  213118443:[[1361466996,5]], // Akyazı
  213118172:[[1163088955,0],[1163088956,0,1],[1163088957,2,3]], // Gülçiçek
  213118418:[[1163088296,2,3]],
  137945428:[[1361436263,0]], // Durugül
};

function clearSumerStreet(building:Building,road:Path,segments:number[]):Building{
  const outline=buildingOutline(building.points).slice(0,-1);
  let points=outline;
  for(const i of segments){
    const a=road.points[i],b=road.points[i+1];
    if(!a||!b||!outline.some(p=>segmentDistance(p,a,b)<8))continue;
    const len=distance(a,b);
    if(len<.01)continue;
    const signed=(p:P)=>((p[0]-a[0])*(b[1]-a[1])-(p[1]-a[1])*(b[0]-a[0]))/len;
    const side=outline.reduce((sum,p)=>sum+signed(p),0)<0?-1:1;
    const clearance=(p:P)=>side*signed(p)-2.8;
    if(points.every(p=>clearance(p)>=-1e-8))continue;
    const clipped:P[]=[];
    for(let j=0;j<points.length;j++){
      const from=points[j],to=points[(j+1)%points.length],d0=clearance(from),d1=clearance(to);
      if(d0>=0)clipped.push(from);
      if((d0>=0)!==(d1>=0)&&d0!==0&&d1!==0){
        const t=d0/(d0-d1);
        clipped.push([from[0]+(to[0]-from[0])*t,from[1]+(to[1]-from[1])*t]);
      }
    }
    if(clipped.length>=3&&footprintArea([...clipped,clipped[0]])>5)points=clipped;
  }
  if(points===outline)return building;
  const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
  return {...building,points:[...points,points[0]],bounds:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]};
}

export function validateMap(value:unknown):MapData{
const data=value as MapData;
if(data?.terrain!==undefined&&!validElevationGrid(data.terrain))throw Error('Arazi yükseklik ızgarası geçersiz.');
const finite=(n:unknown)=>typeof n==='number'&&Number.isFinite(n);
const point=(p:unknown)=>Array.isArray(p)&&p.length===2&&p.every(finite);
const points=(p:unknown,min:number)=>Array.isArray(p)&&p.length>=min&&p.every(point);
if(!data||!Array.isArray(data.bounds)||data.bounds.length!==4||!data.bounds.every(finite)||data.bounds[0]>=data.bounds[2]||data.bounds[1]>=data.bounds[3])throw Error('Harita sınırları geçerli değil.');
if(!Array.isArray(data.roads)||data.roads.length<5||!Array.isArray(data.buildings)||data.buildings.length<10)throw Error('Harita yol ve bina verilerini içermiyor.');
for(const group of [data.roads,data.trams,data.rivers]){if(!Array.isArray(group)||group.some(p=>!points(p.points,2)||!finite(p.width)||p.width<=0||typeof p.name!=='string'))throw Error('Haritadaki yol veya ray verisi bozuk.');}
if(data.buildings.some(b=>!points(b.points,3)||!finite(b.height)||b.height<1||b.height>200||!Array.isArray(b.bounds)||b.bounds.length!==4||!b.bounds.every(finite)))throw Error('Haritadaki bina verisi bozuk.');
if(!Array.isArray(data.waters)||!data.waters.every(p=>points(p,3))||!Array.isArray(data.pois)||data.pois.some(p=>!finite(p.x)||!finite(p.z)||typeof p.name!=='string'))throw Error('Haritadaki su veya yer bilgisi bozuk.');
if(data.waterIslands!==undefined&&(!Array.isArray(data.waterIslands)||!data.waterIslands.every(p=>points(p,4))))throw Error('Haritadaki ada sınırları bozuk.');
if(data.parks!==undefined&&(!Array.isArray(data.parks)||!data.parks.every(p=>points(p,3))))throw Error('Haritadaki park verisi bozuk.');
if(data.trees!==undefined&&(!Array.isArray(data.trees)||!data.trees.every(point)))throw Error('Haritadaki ağaç verisi bozuk.');
if(!Number.isFinite(Date.parse(data.downloaded)))throw Error('Haritanın kayıt tarihi geçerli değil.');
const sumerCorrections=new Map<number,{road:Path;segments:number[]}[]>();
for(const road of data.roads){
  for(const [id,...segments] of sumerStreetClearance[road.id]??[]){
    const corrections=sumerCorrections.get(id)??[];
    corrections.push({road,segments});
    sumerCorrections.set(id,corrections);
  }
}
const pilot=data.roads.some(r=>r.bridge&&r.id===460330485);
const boulevard=pilot?data.roads.filter(r=>r.name==='Porsuk Bulvarı'):[];
const buildings=data.buildings
  // Keep generated scenery out of the pilot, including older cached map packs.
  .filter(b=>!pilot||b.tags?.source!=='eskisehir-infill'||!b.points.some(([x,z])=>inAdalarPilot(x,z)||
    (x>=-1450&&x<=-40&&Math.abs(z)<500&&boulevard.some(r=>nearPath([x,z],r.points)<r.width/2+22))))
  .filter(building=>building.id!==-89999739970||building.tags?.localModel!=='cafe')
  .map(building=>{
    let footprint=building;
    for(const {road,segments} of sumerCorrections.get(building.id)??[]){
      footprint=clearSumerStreet(footprint,road,segments);
    }
    const landmark=centralLandmarksById.get(footprint.id);
    const profile=landmark?{height:landmark.height,levels:Math.round(landmark.height/3.1)}
      :buildingProfile(footprint.tags||{},footprint.points);
    return {...footprint,...profile};
  });
const roads=data.roads.map(road=>({...road,width:roadWidth(road.tags||{},road.type)}));
// The mapped southern bridge ends several metres before the mapped riverbank.
// Carry its deck to the Yalbı junction so both the render and collision reach dry ground.
const yalbiApproach=roads.find(road=>road.id===748656569);
if(yalbiApproach&&!roads.some(road=>road.id===-260050)){
  const junction=yalbiApproach.points.findIndex(([x,z])=>Math.hypot(x-30.62,z-132.86)<.15);
  if(junction===2&&Math.hypot(yalbiApproach.points[0][0]-32.93,yalbiApproach.points[0][1]-124.78)<.15){
    roads.push({...yalbiApproach,id:-260050,points:yalbiApproach.points.slice(0,junction+1),bridge:true});
    yalbiApproach.points=yalbiApproach.points.slice(junction);
  }
}
const waters=[...new Map(data.waters.map(ring=>[JSON.stringify(ring),ring])).values()];
const hasPapagan=data.pois.some(p=>p.id===4244682597);
const pois=data.pois.filter(p=>!hasPapagan||p.id!==11944304870).map(p=>p.tags?.wikidata==='Q6070729'
  ? {...p,name:'TCDD Eskişehir Garı · YHT İstasyonu',x:-955.48,z:-345.26}
  : p.id===207891035 && p.type==='mall' ? {...p,x:-708,z:-662}
  : centralLandmarksById.has(p.id) ? {...p,name:centralLandmarksById.get(p.id)!.name} : p);
if(buildings.some(building=>building.id===ada.id)){
  const [x,z]=ada.position;
  const poi={id:ada.id,name:ada.name,x,z,type:'attraction',tags:{tourism:'attraction',name:ada.name}};
  const index=pois.findIndex(place=>place.id===ada.id);
  if(index===-1)pois.push(poi);else pois[index]={...pois[index],...poi};
}
const [ux,uz]=project(39.7806108,30.5113662);
const [ax,az]=project(39.7818821,30.509453);
if(buildings.some(b=>b.id===207891035)){
  const {id,name,x,z,height,radius}=esparkChimney;
  const tags={building:'yes',height:String(height),man_made:'chimney',historic:'yes',name};
  if(!buildings.some(b=>b.id===id)){
    const points=Array.from({length:20},(_,i):P=>{
      const angle=i*Math.PI/10;
      return [x+radius*Math.cos(angle),z+radius*Math.sin(angle)];
    });
    buildings.push({id,points:[...points,points[0]],height,levels:Math.round(height/3.1),tags,
      bounds:[x-radius,z-radius,x+radius,z+radius]});
  }
  if(!pois.some(p=>p.id===id))pois.push({id,name,x,z,type:'attraction',tags});
}
if(data.buildings.some(b=>b.id===207891035)&&!pois.some(p=>p.id===4937090319)){
  pois.push({id:4937090319,x:ax,z:az,name:'Ali İsmail Korkmaz Anıtı',type:'attraction',tags:{historic:'memorial'}});
}
if(data.stops?.some(s=>s.name.startsWith('Ulus Anıtı'))&&!pois.some(p=>p.id===6723756864)){
  pois.push({id:6723756864,x:ux,z:uz,name:'Ulus Anıtı',type:'attraction',tags:{historic:'memorial',memorial:'statue',wikidata:'Q65220056'}});
}
// The street is mapped, but the archive has no door coordinates for No. 6.
if(roads.some(r=>r.name==='Erenkuş Sokak')&&!pois.some(p=>p.name==='Kare Kahve'&&Math.hypot(p.x+1850,p.z-840)<160)){
  pois.push({id:-260006,x:-1859,z:840,name:'Kare Kahve',type:'cafe',tags:{amenity:'cafe','addr:street':'Erenkuş Sokak','addr:housenumber':'6','addr:neighbourhood':'Kırmızıtoprak','addr:postcode':'26020','addr:district':'Odunpazarı',fixme:'Yaklaşık konum'}});
}
if(buildings.some(b=>b.id===1061164222)&&buildings.some(b=>b.id===278687614)){
  for(const [id,,name,x,z,yaw,w,,street,no,type] of venues){
    let p=pois.find(p=>p.id===id);
    if(!p){p={id,name,x,z,type};pois.push(p);}
    if(id===-260030){p={...p,x,z};pois[pois.findIndex(place=>place.id===id)]=p;}
    p.name=name;
    p.tags={...p.tags,...street&&{'addr:street':street},...no&&{'addr:housenumber':no}};
    if(id===-260037)p.tags.fixme='Yaklaşık konum';
    if(!attached.has(id)&&!buildings.some(b=>b.id===venueFootprintId(id)))
      buildings.push(footprint(venueFootprintId(id),x,z,yaw,w,4.6,z>1200));
  }
}
// Fill only guide entries missing from the bundled city. Preserve source coordinates on import.
if(buildings.some(b=>b.id===stadyum.id)){
  const legacy=pois.find(p=>p.id===14214021);
  for(let i=pois.length-1;i>=0;i--){
    if([14214021,1066324699].includes(pois[i].id))pois.splice(i,1);
  }
  const [x,z]=stadyum.position;
  if(!pois.some(p=>p.id===stadyum.id))pois.push({...legacy,id:stadyum.id,name:stadyum.name,x,z,type:'stadium'});
}
if(buildings.some(b=>b.id===207891035)){
  const types=new Map<number,string>([[-260041,'library'],[-260050,'memorial'],[-260052,'attraction'],[1376629467,'neighbourhood']]);
  for(const [id,,name,,x,z] of sights){
    const type=types.get(id);
    if(!type||pois.some(p=>p.id===id))continue;
    if(x<data.bounds[0]||z<data.bounds[1]||x>data.bounds[2]||z>data.bounds[3])continue;
    pois.push({id,name,x,z,type,tags:{source:'Eskişehir 2077 · şehir rehberi',fixme:'Yaklaşık konum'}});
  }
}
const rivers=data.rivers.filter(r=>isSurfaceWaterway(r.tags??{})).map(river=>
  // The generic 14 m width reaches into the parallel Çimenova–Darcan approach.
  river.id===248549846&&river.type==='stream'&&!river.tags?.width&&river.width===14
    ? {...river,width:8}
    : river);
if(pilot)for(const [i,poi] of pois.entries()){
  const record=addressRecords.get(poi.id);
  if(!record)continue;
  pois[i]={...poi,tags:{...poi.tags,'addr:street':record.street,'addr:housenumber':record.number,
    'addr:neighbourhood':record.district,'source:addr':record.url}};
}
return {...data,buildings,roads,waters,pois,rivers};
}
async function database(){return new Promise<IDBDatabase>((resolve,reject)=>{let done=false;const r=indexedDB.open('eskisehir-city-map',1);const timeout=setTimeout(()=>{done=true;reject(Error('Harita önbelleği yanıt vermedi.'))},2500);r.onupgradeneeded=()=>r.result.createObjectStore('maps');r.onsuccess=()=>{clearTimeout(timeout);if(done)r.result.close();else resolve(r.result)};r.onerror=()=>{clearTimeout(timeout);reject(r.error)};r.onblocked=()=>{clearTimeout(timeout);done=true;reject(Error('Harita önbelleği başka sekmede açık.'))}})}
async function cached(keys=['center-v6']){try{const db=await database();return await new Promise<MapData|null>(resolve=>{const tx=db.transaction('maps','readonly'),store=tx.objectStore('maps');const next=(i:number)=>{if(i>=keys.length){resolve(null);return;}const r=store.get(keys[i]);r.onsuccess=()=>{try{if(r.result)resolve(validateMap(r.result));else next(i+1)}catch{next(i+1)}};r.onerror=()=>next(i+1)};next(0);tx.oncomplete=()=>db.close()})}catch{return null}}
async function cache(data:MapData,key='center-v6'){try{const db=await database();await new Promise<void>((resolve,reject)=>{const tx=db.transaction('maps','readwrite');tx.objectStore('maps').put(data,key);tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>{db.close();reject(tx.error)}})}catch{/* Online play also works when browser storage is unavailable. */}}
export async function loadMap(progress:(s:string)=>void,signal:AbortSignal):Promise<MapData>{
progress('İndirilmiş Eskişehir haritası kontrol ediliyor…');
// A map the player opened themselves wins over the bundled one until they discard it.
const own=await cached(['imported']);if(signal.aborted)throw new DOMException('Aborted','AbortError');if(own)return own;
try {
  const {loadMapPack}=await import('./MapPack.ts');
  const raw=await loadMapPack(
    document.baseURI,
    signal,
    key=>cached([key]),
    (key,value)=>cache(validateMap(value),key),
  );
  const data=validateMap(raw);
  void cache(data);
  return data;
} catch (error) {
  if (signal.aborted) throw error;
  // Older deployments and failed tile requests can still use the original archive.
}
try{const response=await fetch(new URL('./eskisehir-osm.json',document.baseURI),{signal});if(response.ok&&response.headers.get('content-type')?.includes('json')){const raw=await response.json();const data=validateMap(raw.format==='eskisehir-osm-v1'?raw:parseMap(raw));await cache(data);return data;}}catch(e){if(signal.aborted)throw e;}
const saved=await cached(['center-v6']);if(signal.aborted)throw new DOMException('Aborted','AbortError');if(saved)return saved;
const endpoints=['https://overpass-api.de/api/interpreter','https://overpass.private.coffee/api/interpreter'];
for(let i=0;i<endpoints.length;i++){if(signal.aborted)throw new DOMException('Aborted','AbortError');progress(i===0?'Eskişehir Merkez, Kanlıkavak ağaçları, parklar ve Sazova indiriliyor…':'İlk harita kaynağı yanıt vermedi. Yedek kaynağa bağlanılıyor…');const controller=new AbortController();const abort=()=>controller.abort();signal.addEventListener('abort',abort,{once:true});const timeout=setTimeout(()=>controller.abort(),65000);
try{const response=await fetch(endpoints[i]+'?data='+encodeURIComponent(mapQuery),{signal:controller.signal});if(!response.ok)throw Error('HTTP '+response.status);const text=await response.text();if(!text.trimStart().startsWith('{'))throw Error('Harita sunucusu veri yerine hata döndürdü.');const raw=JSON.parse(text);if(raw.remark)throw Error(raw.remark);const data=validateMap(parseMap(raw,liveBbox));progress('Eskişehir, Kanlıkavak ve Sazova 3D sahneye dönüştürülüyor…');await cache(data);return data;}catch(e){if(signal.aborted)throw e;console.warn('Map source unavailable',endpoints[i],e);}finally{clearTimeout(timeout);signal.removeEventListener('abort',abort);}}
const legacy=await cached(['center-v5','center-v4','center-v3','center-v2','center-v1']);if(legacy)return legacy;
throw Error('Harita kaynakları şu anda yanıt vermiyor. Yeniden deneyebilir veya indirilmiş bir harita dosyasını açabilirsin.');
}
export async function importMap(text:string){const raw=JSON.parse(text);const map={...validateMap(raw.format==='eskisehir-osm-v1'?raw:parseMap(raw)),imported:true};await cache(map,'imported');return map;}
export async function forgetImportedMap(){try{const db=await database();await new Promise<void>(resolve=>{const tx=db.transaction('maps','readwrite');tx.objectStore('maps').delete('imported');tx.oncomplete=tx.onerror=()=>{db.close();resolve()}})}catch{/* Nothing stored without browser storage. */}}

