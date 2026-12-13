import {readFileSync,writeFileSync,renameSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import {bbox,parseMap,validateMap} from '../src/MapData.ts';
import {sights} from '../src/Sights.ts';

// Read the zlib-compressed dense OSM blocks produced by province-archive.py.
function integer(reader){
  let n=0,scale=1;
  for(let i=0;i<10;i++){
    const b=reader.buf[reader.pos++];
    if(b===undefined) throw Error('Truncated PBF');
    n+=(b&127)*scale;
    if(b<128)return n;
    scale*=128;
  }
  throw Error('Invalid varint');
}
function fields(buf){
  const r={buf,pos:0},result={};
  while(r.pos<buf.length){
    const key=integer(r),wire=key&7;
    let value;
    if(wire===0)value=integer(r);
    else if(wire===2){
      const size=integer(r);
      value=buf.subarray(r.pos,r.pos+size);
      r.pos+=size;
    }else throw Error('Unknown wire type '+wire);
    (result[key>>3]??=[]).push(value);
  }
  return result;
}
function unpack(buf,delta=false){
  if(!buf)return [];
  const r={buf,pos:0},values=[];
  let sum=0;
  while(r.pos<buf.length){
    const n=integer(r);
    values.push(delta?(sum+=n%2?-(n+1)/2:n/2):n);
  }
  return values;
}
const [south,west,north,east]=bbox;
const within=({lat,lon})=>lat>=south&&lat<=north&&lon>=west&&lon<=east;
const nodes=new Map(),ways=new Map(),elements=[];
const data=readFileSync(new URL('../map-data/TR-26/eskisehir.osm.pbf',import.meta.url));
const counts={node:0,way:0,relation:0};
for(let pos=0;pos<data.length;){
  const size=data.readUInt32BE(pos);pos+=4;
  const head=fields(data.subarray(pos,pos+size));pos+=size;
  const len=head[3][0],blob=fields(data.subarray(pos,pos+len));pos+=len;
  if(head[1][0].toString()!=='OSMData')continue;
  const block=fields(blob[1]?.[0]??inflateSync(blob[3][0]));
  const strings=fields(block[1][0])[1].map(s=>s.toString());
  const unit=(block[17]?.[0]??100)/1e9;
  if(block[19]?.[0]||block[20]?.[0])throw Error('Unsupported coordinate offset');
  for(const raw of block[2]){
    const group=fields(raw);
    if(group[1])throw Error('Dense nodes expected');
    for(const packed of group[2]??[]){
      const d=fields(packed),ids=unpack(d[1][0],true),lat=unpack(d[8][0],true),lon=unpack(d[9][0],true),kv=unpack(d[10]?.[0]);
      counts.node+=ids.length;
      let k=0;
      ids.forEach((id,i)=>{
        const point={lat:lat[i]*unit,lon:lon[i]*unit};
        nodes.set(id,point);
        const start=k;
        while(k<kv.length&&kv[k])k+=2;
        if(k>start&&within(point)){
          const tags={};
          for(let j=start;j<k;j+=2)tags[strings[kv[j]]]=strings[kv[j+1]];
          elements.push({type:'node',id,...point,tags});
        }
        k++;
      });
    }
    for(const field of [3,4])for(const item of group[field]??[]){
      const f=fields(item),type=field===3?'way':'relation',id=f[1][0];
      counts[type]++;
      const keys=unpack(f[2]?.[0]),vals=unpack(f[3]?.[0]);
      const tags=Object.fromEntries(keys.map((key,i)=>[strings[key],strings[vals[i]]]));
      if(field===3){
        const geometry=unpack(f[8]?.[0],true).map(ref=>nodes.get(ref));
        if(geometry.some(p=>!p)||!geometry.some(within))continue;
        ways.set(id,geometry);
        if(keys.length)elements.push({type,id,tags,geometry});
      }else if(tags.type==='multipolygon'){
        const roles=unpack(f[8]?.[0]),types=unpack(f[10]?.[0]);
        const members=unpack(f[9]?.[0],true).map((ref,i)=>({role:strings[roles[i]],geometry:types[i]===1?ways.get(ref):undefined})).filter(m=>m.geometry);
        if(members.length)elements.push({type,id,tags,members});
      }
    }
  }
}
const expected=JSON.parse(readFileSync(new URL('../map-data/TR-26/archive.json',import.meta.url))).counts;
for(const key in counts)if(counts[key]!==expected[key])throw Error('Incomplete '+key);
const map=validateMap(parseMap({elements}));
for(const [id,key,name,,x,z] of sights){
  const existing=map.pois.find(p=>p.id===id);
  if(existing)existing.name=name;
  else map.pois.push({id,name,x,z,type:key==='luletasi'?'museum':'attraction'});
}
console.log(counts,map.buildings.length,map.roads.length,map.pois.length,map.waters.length);
console.log(map.pois.filter(p=>/kare|kanlıkavak|yht|eskişehir gar/i.test(p.name)||(/cafe|restaurant/.test(p.type)&&Math.hypot(p.x+1800,p.z-650)<650)).map(p=>[p.name,p.x,p.z]));
if(process.argv.includes('--write')){
  const target=new URL('../public/eskisehir-osm.json',import.meta.url);
  const text=JSON.stringify({format:'eskisehir-osm-v1',...map},(_,v)=>typeof v==='number'&&!Number.isInteger(v)?Math.round(v*100)/100:v);
  validateMap(JSON.parse(text));
  const tmp=new URL(target.href+'.part');
  writeFileSync(tmp,text);
  renameSync(tmp,target);
}
