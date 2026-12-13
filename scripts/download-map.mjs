import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {bbox,parseMap,validateMap} from '../src/MapData.ts';

const output=new URL('../public/eskisehir-osm.json',import.meta.url);
const inputIndex=process.argv.indexOf('--input');
const endpoints=[
  'https://overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];

const [south,west,north,east]=bbox;
const midLon=Number(((west+east)/2).toFixed(4));
const fullBox=bbox.join(',');
const westBox=[south,west,north,midLon].join(',');
const eastBox=[south,midLon,north,east].join(',');

const batches=[
  {name:'Batı binalar (Sazova · Sümer · Kanlıkavak)',query:`[out:json][timeout:45];(way["building"](${westBox});relation["building"](${westBox}););out geom;`},
  {name:'Doğu binalar (Merkez · Adalar · Köprübaşı)',query:`[out:json][timeout:45];(way["building"](${eastBox});relation["building"](${eastBox}););out geom;`},
  {name:'Yollar, tramvay ve Porsuk suyu',query:`[out:json][timeout:45];(way["highway"](${fullBox});way["railway"="tram"](${fullBox});node["railway"="tram_stop"](${fullBox});node["place"]["name"](${fullBox});way["waterway"](${fullBox});way["natural"="water"](${fullBox});relation["natural"="water"](${fullBox}););out geom;`},
  {name:'Parklar, korular, ağaçlar, banklar ve çeşmeler',query:`[out:json][timeout:45];(way["leisure"~"park|garden|playground|pitch|fitness_station|track|dog_park"](${fullBox});relation["leisure"~"park|garden"](${fullBox});way["landuse"~"grass|forest|meadow|recreation_ground|orchard|village_green"](${fullBox});relation["landuse"~"forest|meadow|grass"](${fullBox});way["natural"~"wood|scrub|grassland|tree_row"](${fullBox});relation["natural"="wood"](${fullBox});node["natural"="tree"](${fullBox});node["amenity"~"bench|fountain"](${fullBox});node["leisure"="picnic_table"](${fullBox}););out geom;`},
  {name:'Dükkanlar, turistik yerler ve park isimleri',query:`[out:json][timeout:45];(nwr["shop"]["name"](${fullBox});nwr["amenity"]["name"](${fullBox});nwr["tourism"]["name"](${fullBox});nwr["leisure"]["name"](${fullBox}););out geom;`},
];

const sleep=ms=>new Promise(r=>setTimeout(r,ms));

async function fetchBatch(batch){
  for(let attempt=0;attempt<2;attempt++){
    for(const endpoint of endpoints){
      try{
        const response=await fetch(endpoint,{
          method:'POST',
          headers:{'Content-Type':'application/x-www-form-urlencoded','User-Agent':'eskisehir-2077/1.0'},
          body:'data='+encodeURIComponent(batch.query),
          signal:AbortSignal.timeout(55000),
        });
        if(!response.ok)throw Error('HTTP '+response.status+' '+response.statusText);
        const text=await response.text();
        if(!text.trimStart().startsWith('{'))throw Error('JSON yerine metin döndü');
        const raw=JSON.parse(text);
        if(raw.remark)throw Error('Overpass remark: '+raw.remark);
        if(!Array.isArray(raw.elements))throw Error('Geçersiz Overpass yanıtı');
        console.log(`  ✓ ${batch.name}: ${raw.elements.length} öğe (${new URL(endpoint).hostname})`);
        return raw.elements;
      }catch(error){
        console.error(`  ✗ ${batch.name} [${new URL(endpoint).hostname}]:`,error?.message||error);
      }
    }
    if(attempt===0)await sleep(3000);
  }
  throw Error(`Parça indirilemedi: ${batch.name}`);
}

function roundCoords(value){
  if(typeof value==='number')return Number.isInteger(value)?value:Math.round(value*100)/100;
  if(Array.isArray(value))return value.map(roundCoords);
  if(value&&typeof value==='object'){
    const out={};
    for(const [k,v] of Object.entries(value))out[k]=roundCoords(v);
    return out;
  }
  return value;
}

let data;
if(inputIndex>=0){
  const path=process.argv[inputIndex+1];
  if(!path)throw Error('--input için bir JSON dosyası belirt.');
  const raw=JSON.parse(await readFile(path,'utf8'));
  data=validateMap(raw.format==='eskisehir-osm-v1'?raw:parseMap(raw));
}else{
  console.log('Eskişehir OSM haritası parçalar halinde indiriliyor...');
  const merged=new Map();
  for(const batch of batches){
    const elements=await fetchBatch(batch);
    for(const el of elements){
      const key=`${el.type}:${el.id}`;
      const prev=merged.get(key);
      if(!prev||(el.geometry&&!prev.geometry)||(el.members&&!prev.members))merged.set(key,el);
    }
    await sleep(1200);
  }
  data=validateMap(roundCoords(parseMap({elements:[...merged.values()]})));
}

if(data){
  await mkdir(new URL('../public/',import.meta.url),{recursive:true});
  const json=JSON.stringify({format:'eskisehir-osm-v1',...data});
  await writeFile(output,json,'utf8');
  const mb=(Buffer.byteLength(json,'utf8')/(1024*1024)).toFixed(2);
  console.log(`${data.buildings.length} bina, ${data.roads.length} yol, ${data.trams.length} ray, ${data.parks?.length||0} park, ${data.woods?.length||0} koru, ${data.trees?.length||0} ağaç, ${data.benches?.length||0} bank, ${data.pois.length} yer kaydedildi (${mb} MB).`);
  console.log(fileURLToPath(output));
}else{
  console.error('Harita indirilemedi. Gerçek veri alınmadığı için dosya oluşturulmadı.');
  process.exitCode=1;
}
