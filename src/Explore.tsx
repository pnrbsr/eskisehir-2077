import {useEffect,useMemo,useState} from 'react';
import {addressRecords,inAdalarPilot} from './AdalarPilot';
import {geographic} from './MapData';
import type {MapData,POI} from './MapData';
import type {State} from './City';
import {placeCategory} from './Route';
import './Explore.css';
type Props={data:MapData;state:State;focus?:number;onClose:()=>void;onChoose:(p:POI)=>boolean;onCancel:()=>void};
function website(value:string|undefined){if(!value)return null;try{const url=new URL(value.includes('://')?value:'https://'+value);return ['https:','http:'].includes(url.protocol)?url.href:null;}catch{return null;}}
export default function Explore({data,state,focus,onClose,onChoose,onCancel}:Props){
const [detail,setDetail]=useState(focus!==undefined);
const [query,setQuery]=useState(''),[category,setCategory]=useState('Tümü'),[selectedId,setSelectedId]=useState(focus),[routeError,setRouteError]=useState('');
const nearby=useMemo(()=>data.pois.slice().sort((a,b)=>Math.hypot(a.x-state.x,a.z-state.z)-Math.hypot(b.x-state.x,b.z-state.z)),[data,state.x,state.z]);
const selected=data.pois.find(p=>p.id===selectedId)??nearby[0];
useEffect(()=>{const close=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();onClose();}};window.addEventListener('keydown',close,true);return()=>window.removeEventListener('keydown',close,true);},[onClose]);
const search=query.trim().toLocaleLowerCase('tr');
const places=nearby.filter(p=>(category==='Tümü'||(category==='Dükkânlar'?Boolean(p.tags?.shop):placeCategory(p.type)===category))
  &&[p.name,p.tags?.['addr:street'],p.tags?.['addr:housenumber'],p.tags?.['addr:suburb'],p.tags?.['addr:neighbourhood']].filter(Boolean).join(' ').toLocaleLowerCase('tr').includes(search));
const tags=selected?.tags||{},coords=selected?geographic(selected.x,selected.z):null,web=website(tags.website||tags['contact:website']),phone=tags.phone||tags['contact:phone'];
const addressSource=selected&&addressRecords.get(selected.id);
const address=[tags['addr:street'],tags['addr:housenumber'],tags['addr:neighbourhood']||tags['addr:suburb']].filter(Boolean).join(' ');
const commons=tags.wikimedia_commons?.startsWith('File:')?'https://commons.wikimedia.org/wiki/'+encodeURIComponent(tags.wikimedia_commons):null;
const osm=selected?.osm;
const mapLink=osm?`https://www.openstreetmap.org/${osm.type}/${osm.id}`
  :coords?`https://www.openstreetmap.org/?mlat=${coords.lat}&mlon=${coords.lon}#map=19/${coords.lat}/${coords.lon}`:undefined;
return <div className="overlay exploration-overlay"><section className="exploration" aria-label="Eskişehir yerlerini keşfet"><button className="panel-close" onClick={onClose} aria-label="Keşfi kapat">×</button>
<header className="exploration-heading"><div><div className="panel-eyebrow">ESKİŞEHİR / YEREL KAYITLAR</div><h2>Bir sonraki durağın.</h2></div><div className="discovery-score"><b>{state.discovered?.length||0}</b><span>KEŞFEDİLEN YER</span><small>{(state.discovered?.length||0)*100} XP</small></div></header>
<div className="exploration-body" data-detail={detail}><aside className="exploration-list"><input type="search" enterKeyHint="search" onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur()}} value={query} onChange={e=>setQuery(e.target.value)} aria-label="Dükkân veya sokak ara" placeholder="Dükkân veya sokak ara…"/><div className="place-categories">{['Tümü','Dükkânlar','Yeme içme','Kültür','Diğer'].map(c=><button key={c} className={category===c?'selected':''} onClick={()=>setCategory(c)}>{c}</button>)}</div><div className="places-count">{places.length} kayıt · yakından uzağa</div><div className="place-results">{places.slice(0,100).map(p=><button key={p.id+'-'+p.name} className={selected?.id===p.id?'selected':''} onClick={()=>{setSelectedId(p.id);setDetail(true);setRouteError('')}}><span className="result-icon">{state.discovered?.includes(p.id)?'✓':placeCategory(p.type)==='Yeme içme'?'☕':'⌖'}</span><span><strong translate="no">{p.name}</strong><small>{placeCategory(p.type)} · {Math.round(Math.hypot(p.x-state.x,p.z-state.z))} m</small></span><b>↗</b></button>)}{!places.length&&<p className="place-empty">Bu aramayla eşleşen kayıt yok. Kayıtsız işletmeler gösterilmiyor.</p>}</div></aside>
<article key={selected?.id} className="place-detail"><button className="list-back" onClick={()=>setDetail(false)}>← Yerlere dön</button>{selected&&coords?<><div className="place-type">{placeCategory(selected.type)} <span>{state.discovered?.includes(selected.id)?'✓ KEŞFEDİLDİ':'YENİ DURAK'}</span></div><h3 translate="no">{selected.name}</h3><p className="place-distance">Kuş uçuşu {Math.round(Math.hypot(selected.x-state.x,selected.z-state.z))} m · {state.driving?'Araç':'Yaya'} rotası oluşturulacak</p><dl><div><dt>ADRES</dt><dd>{address||'Bu kayıtta adres bilgisi yok.'}</dd></div>{(inAdalarPilot(selected.x,selected.z)||addressSource)&&<div><dt>KONUM</dt><dd>{selected.osm?.type==='way'?'Haritadaki alanın merkezi':selected.osm?'Harita noktası':'Yaklaşık konum'} · <span>Giriş doğrulanmadı</span></dd></div>}<div><dt>ÇALIŞMA SAATLERİ</dt><dd>{tags.opening_hours||'Bu kayıtta çalışma saatleri yok.'}</dd></div>{tags.cuisine&&<div><dt>MUTFAK</dt><dd>{tags.cuisine.replaceAll(';',' · ')}</dd></div>}{phone&&<div><dt>TELEFON</dt><dd><a href={'tel:'+phone.replace(/[^+0-9]/g,'')}>{phone}</a></dd></div>}</dl>
<div className="place-links">{addressSource&&<a href={addressSource.url} target="_blank" rel="noreferrer">Adres kaynağı ↗</a>}{web&&<a href={web} target="_blank" rel="noreferrer">Kayıtlı web sitesi ↗</a>}{commons&&<a href={commons} target="_blank" rel="noreferrer">Kayıtlı fotoğrafı aç ↗</a>}<a href={mapLink} target="_blank" rel="noreferrer">{osm?'OpenStreetMap kaydını aç':'Haritadaki konumu aç'} ↗</a></div>
{tags.fixme==='Yaklaşık konum'&&<p className="place-distance">Bu kaydın konumu yaklaşık.</p>}<div className="route-explanation">Rota, mevcut sokak bağlantılarından hesaplanır. Hedef, kaydın yakınındaki ulaşılabilir yol noktasıdır. Yakınına ulaştığında keşif puanı kazanırsın.</div>{routeError&&<p className="place-route-error" role="status">{routeError}</p>}<button className="resume" onClick={()=>{if(onChoose(selected))onClose();else setRouteError('Bu başlangıçtan bağlı bir sokak rotası bulunamadı. Yaya olarak veya başka bir noktadan dene.')}}>BU YERE ROTA OLUŞTUR <span>↗</span></button>{state.target&&<button className="cancel-route" onClick={onCancel}>Mevcut rotayı kaldır</button>}
</>:<p>Bu haritada adlandırılmış bir işletme veya kültür noktası bulunamadı.</p>}</article></div>
<footer className="exploration-source"><span>© OpenStreetMap contributors · {new Date(data.downloaded).toLocaleDateString('tr-TR')}</span><span>Bilgiler harita kayıtlarıdır; açık olma durumu canlı doğrulanmaz.</span></footer>
</section></div>;
}
