import { useEffect, useMemo, useState } from 'react';
import { project } from './MapData';
import type { State } from './City';
import { guideStops } from './TouristGuide';
import type { GuideCategory, GuideStop } from './TouristGuide';
import './Guide.css';

type Props = {
  state: State;
  focusId?: string;
  onClose: () => void;
  onRoute: (stop: GuideStop) => boolean;
  onGo: (stop: GuideStop) => boolean;
};

export default function Guide({ state, focusId, onClose, onRoute, onGo }: Props) {
  const [detail,setDetail]=useState(!!focusId);
  const [category, setCategory] = useState<'Tümü' | GuideCategory>('Tümü');
  const [selected, setSelected] = useState<GuideStop>(guideStops[0]);
  const [routeError, setRouteError] = useState('');

  const enriched = useMemo(
    () =>
      guideStops
        .map(stop => {
          const [x, z] = project(stop.lat, stop.lon);
          const dist = Math.round(Math.hypot(x - state.x, z - state.z));
          return { stop, dist };
        })
        .sort((a, b) => a.dist - b.dist),
    [state.x, state.z],
  );

  useEffect(() => {
    const match = focusId ? guideStops.find(s => s.id === focusId) : enriched[0]?.stop;
    if (match) setSelected(match);
  }, [focusId, enriched]);

  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', close, true);
    return () => window.removeEventListener('keydown', close, true);
  }, [onClose]);

  const visited = state.visitedGuides || [];
  const filtered = enriched.filter(e => category === 'Tümü' || e.stop.category === category);
  const selectedDist = enriched.find(e => e.stop.id === selected.id)?.dist ?? 0;

  return (
    <div className="overlay guide-overlay">
      <section className="guide-modal" aria-label="Eskişehir Turist ve Lezzet Rehberi">
        <button className="panel-close" onClick={onClose} aria-label="Rehberi kapat">
          ×
        </button>

        <header className="guide-heading">
          <div>
            <div className="panel-eyebrow">ESKİŞEHİR / TURİST & LEZZET REHBERİ</div>
            <h2>Meşhur duraklar.</h2>
          </div>
          <div className="guide-passport">
            <b>
              {visited.length} / {guideStops.length}
            </b>
            <span>ŞEHİR PASAPORTU</span>
            <small>{visited.length === guideStops.length ? '★ TÜM DURAKLAR TAMAM' : 'Yaklaşarak mühür topla'}</small>
          </div>
        </header>

        <div className="guide-body" data-detail={detail}>
          <aside className="guide-sidebar">
            <div className="guide-tabs">
              {(['Tümü', 'Lezzet', 'Tatlı & Kafe', 'Gezi'] as const).map(tab => (
                <button
                  key={tab}
                  className={category === tab ? 'selected' : ''}
                  onClick={() => {setCategory(tab);setRouteError('');const first=enriched.find(e=>tab==='Tümü'||e.stop.category===tab);if(first)setSelected(first.stop)}}
                >
                  {tab}
                </button>
              ))}
            </div>
            <div className="guide-list">
              {filtered.map(({ stop, dist }) => {
                const isDone = visited.includes(stop.id);
                return (
                  <button
                    key={stop.id}
                    className={selected.id === stop.id ? 'selected' : ''}
                    onClick={() => {
                      setSelected(stop);setDetail(true);
                      setRouteError('');
                    }}
                  >
                    <span className={'guide-pin ' + (isDone ? 'done' : '')}>{isDone ? '✓' : '★'}</span>
                    <span>
                      <strong>{stop.name}</strong>
                      <small>
                        {stop.specialty} · {dist} m
                      </small>
                    </span>
                    <b>↗</b>
                  </button>
                );
              })}
            </div>
          </aside>

          <article key={selected.id} className="guide-detail"><button className="list-back" onClick={()=>setDetail(false)}>← Duraklara dön</button>
            <div className="guide-meta">
              <span className="guide-tag" style={{ background: selected.bg, color: selected.accent }}>
                ★ {selected.category.toLocaleUpperCase('tr')} · {selected.since}
              </span>
              <span className="guide-status">
                {visited.includes(selected.id) ? '✓ ZİYARET EDİLDİ' : `${selectedDist} m UZAKLIKTA`}
              </span>
            </div>

            <h3>{selected.name}</h3>
            <div className="guide-area">{selected.area}</div>

            <div className="guide-specialty-box" style={{ borderLeftColor: selected.bg }}>
              <small>{selected.category==='Gezi'?'GEZİ DURAĞI':'MEŞHUR LEZZET / DENEYİM'}</small>
              <strong>{selected.specialty}</strong>
              <div className="guide-menu-line">{selected.menuLine}</div>
            </div>

            <p className="guide-tip">{selected.tip}</p>

            {selected.category!=='Gezi'&&<div className="guide-crowd">
              <span>●</span> Kapı önünde <b>{selected.queueCount} kişi</b> sırada bekliyor · Palmiye soba ve sıcak servis açık
            </div>}

            {routeError && (
              <p className="place-route-error" role="status">
                {routeError}
              </p>
            )}

            <div className="guide-actions">
              <button
                className="guide-btn-primary"
                onClick={() => {
                  if (onRoute(selected)) onClose();
                  else setRouteError('Bu noktadan bağlı sokak rotası bulunamadı; doğrudan durağa gidebilirsin.');
                }}
              >
                SOKAK ROTASI ÇİZ <span>↗</span>
              </button>
              <button
                className="guide-btn-go"
                onClick={() => {
                  if (onGo(selected)) onClose();
                  else setRouteError('Bu durak mevcut harita sınırının dışında.');
                }}
              >
                DURAĞIN ÖNÜNE GİT <span>★</span>
              </button>
            </div>
          </article>
        </div>

        <footer className="exploration-source">
          <span>Eskişehir’in en popüler lezzet ve gezi durakları · Haritada altın yıldızlarla işaretli</span>
          <span>P tuşuyla her zaman açabilirsin</span>
        </footer>
      </section>
    </div>
  );
}
