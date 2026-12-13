import {mkdir, readFile, writeFile, rename} from 'node:fs/promises';
import {gzipSync, gunzipSync} from 'node:zlib';
import {setTimeout as pause} from 'node:timers/promises';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const dir = new URL('../map-data/TR-26/', import.meta.url);
const file = name => new URL(name, dir);
const servers = ['https://overpass-api.de/api/interpreter','https://overpass.private.coffee/api/interpreter'];
const area = 'area(3600223421)->.province;';
const tooLarge = /runtime error: Query timed out|out of memory|Query run out of memory|HTTP 413|Eksik veri/i;
const unavailable = /HTTP (?:429|50[0234])|Unix_Socket|at capacity|queue is full|too busy|rate.limit|timeout|terminated|ECONNRESET|fetch failed/i;
const disabled=new Set();

async function attempt(query) {
  const errors=[];
  for(const server of servers) {
    if(disabled.has(server)) continue;
    console.log('  İstek gönderiliyor — '+new URL(server).hostname);
    try {
      const response=await fetch(server,{
        method:'POST', body:new URLSearchParams({data:query}),
        headers:{'User-Agent':'Eskisehir-2077/1.0 (province map export)'},
        signal:AbortSignal.timeout(105000)
      });
      const body=await response.text();
      if(!response.ok || !body.trimStart().startsWith('{')) {
        const detail=(body.match(/<remark[^>]*>([\s\S]*?)<\/remark>/i)?.[1] || body.slice(0,1600))
          .replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,300);
        throw Error((response.ok?'XML/HTML':'HTTP '+response.status)+' '+detail);
      }
      let data;
      try {data=JSON.parse(body);} catch {throw Error('Eksik veri: JSON yarıda kesildi');}
      if(data.remark || !data.elements?.length) throw Error(data.remark || 'Boş yanıt');
      return data;
    } catch(e) {
      const msg=new URL(server).hostname+' '+(e.cause?.message || e.message);
      console.warn('  '+msg);
      errors.push(msg);
      if(/Unix_Socket|open64: 2/.test(msg)) disabled.add(server);
    }
  }
  throw Error(errors.join(' / '));
}

async function request(query) {
  for(let retry=0;;retry++){
    try {return await attempt(query);}
    catch(error){
      if(tooLarge.test(error.message)||!unavailable.test(error.message)||retry===2||disabled.size===servers.length) throw error;
      const seconds=(/HTTP 429/.test(error.message)?30:8)*2**retry;
      console.log('Sunucu meşgul. Aynı istek '+seconds+' saniye sonra tekrarlanacak.');
      await pause(seconds*1000);
    }
  }
}

async function save(name,bytes) {
  await writeFile(file(name+'.part'),bytes);
  await rename(file(name+'.part'),file(name));
}

// Split large responses, keeping the province filter on every subdivision.
// Geometry is not clipped. Merge adjacent extracts by OSM type and id on import.
async function extract(kind,box,id,depth=0) {
  const name=kind+'-'+id+'.json.gz';
  try {
    const cached=JSON.parse(gunzipSync(await readFile(file(name))).toString());
    if(Array.isArray(cached.elements)){
      console.log('Kayıtlı parça kullanılıyor:',name);
      return [{name,box,count:cached.elements.length}];
    }
  } catch(e) {if(e.code!=='ENOENT') throw e;}
  const filter='('+box.join(',')+')';
  async function split(){
    const [s,w,n,east]=box;
    const mid=(s+n)/2,lon=(w+east)/2;
    const halves=(east-w)*.77>n-s?[[s,w,n,lon],[s,lon,n,east]]:[[s,w,mid,east],[mid,w,n,east]];
    const parts=[];
    for(const [i,b] of halves.entries()) parts.push(...await extract(kind,b,id+'-'+i,depth+1));
    return parts;
  }
  try {
    if(await readFile(file(name+'.split'),'utf8')==='size') return split();
  } catch(e){if(e.code!=='ENOENT') throw e;}
  console.log('İndiriliyor:',name);
  let data;
  try {
    await pause(1800);
    data=await request('[out:json][timeout:85];'+area+kind+filter+'(area.province);out '+(kind==='node'?'body':'geom')+' qt;out count;');
    const count=data.elements.pop();
    if(count?.type!=='count'||Number(count.tags.total)!==data.elements.length) throw Error('Eksik veri '+name);
  } catch(e) {
    if(depth>=6 || !tooLarge.test(e.message) || /parse error|static error/i.test(e.message)) throw e;
    console.log('Parça ikiye bölünüyor:',name);
    await save(name+'.split','size');
    return split();
  }
  console.log(name,data.elements.length);
  await save(name,gzipSync(JSON.stringify(data)));
  return [{name,box,count:data.elements.length}];
}

async function main() {
  await mkdir(dir,{recursive:true});
  let rel;
  try {rel=JSON.parse(await readFile(file('boundary.json'),'utf8'));} catch(e){if(e.code!=='ENOENT') throw e;}
  if(!rel?.bounds || rel.id!==223421 || rel.tags?.['ISO3166-2']!=='TR-26'){
    const boundary=await request('[out:json][timeout:60];rel(223421);out geom;'+area+'.province out ids;');
    rel=boundary.elements.find(e=>e.type==='relation');
    if(!rel?.bounds || rel.tags?.['ISO3166-2']!=='TR-26' || !boundary.elements.some(e=>e.type==='area')) throw Error('Eskişehir il sınırı doğrulanamadı');
    await save('boundary.json',JSON.stringify(rel));
  }
  console.log('Eskişehir il sınırı hazır.',rel.id);
  const {minlat,minlon,maxlat,maxlon}=rel.bounds;
  const parts=[];
  const boxes=[];
  const lat=[minlat,39.48,39.72,39.82,maxlat],lon=[minlon,30.41,30.62,31.25,maxlon];
  for(let y=0;y<4;y++)for(let x=0;x<4;x++){
    boxes.push({id:'26-r'+y+'c'+x,box:[lat[y],lon[x],lat[y+1],lon[x+1]],center:y===2&&x===1});
  }
  boxes.sort((a,b)=>Number(b.center)-Number(a.center));
  const kinds=['node','way','rel'];
  for(const [i,b] of boxes.entries()){
    console.log('Bölge '+(i+1)+'/'+boxes.length+(b.center?' · Merkez ve Kanlıkavak':''));
    for(const kind of kinds) parts.push(...await extract(kind,b.box,b.id));
  }
  for(const kind of kinds) {
    if(!parts.some(p=>p.name.startsWith(kind+'-')&&p.count>0)) throw Error('Eksik katman '+kind);
  }
  await save('manifest.json',JSON.stringify({source:'© OpenStreetMap contributors · ODbL',relation:rel.id,parts},null,2));
  console.log('İndirme tamamlandı. map-data/TR-26/manifest.json');
}
function archive(){
  console.log('Geofabrik Türkiye arşivinden Eskişehir çıkarılacak (~626 MB indirme).');
  const result=spawnSync('python',['-u',fileURLToPath(new URL('./province-archive.py',import.meta.url))],{stdio:'inherit'});
  if(result.error) console.error(result.error.message);
  process.exitCode=result.status??1;
}
if(process.argv.includes('--archive')) archive();
else main().catch(error=>{
  if(unavailable.test(error.message)) archive();
  else {console.error(error.message);process.exitCode=1;}
});
