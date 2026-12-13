import {useEffect,useRef,useState} from 'react';
import type {Building,MapData,P} from './MapData';
import './PilotComparison.css';

const center = (building: Building): P => [
  (building.bounds[0]+building.bounds[2])/2,
  (building.bounds[1]+building.bounds[3])/2,
];

export function PilotComparison({data,added,onClose,onVisit}:{
  data:MapData;
  added:Building[];
  onClose:()=>void;
  onVisit:(point:P)=>void;
}){
  const canvas=useRef<HTMLCanvasElement>(null);
  const layers=useRef<{base:HTMLCanvasElement;pilot:HTMLCanvasElement}>(null);
  const [pilotShare,setPilotShare]=useState(100);
  const width=1120,height=820;
  const left=Math.min(...added.map(b=>b.bounds[0]))-70;
  const right=Math.max(...added.map(b=>b.bounds[2]))+70;
  const top=Math.min(...added.map(b=>b.bounds[1]))-70;
  const bottom=Math.max(...added.map(b=>b.bounds[3]))+70;
  const scale=Math.min(width/(right-left),height/(bottom-top));
  const gutterX=(width-(right-left)*scale)/2;
  const gutterY=(height-(bottom-top)*scale)/2;
  const offsetX=gutterX-left*scale,offsetY=gutterY-top*scale;

  useEffect(()=>{
    const base=document.createElement('canvas'),pilot=document.createElement('canvas');
    base.width=pilot.width=width;
    base.height=pilot.height=height;
    const context=base.getContext('2d'), overlay=pilot.getContext('2d');
    if(!context||!overlay)return;
    const draw=(g:CanvasRenderingContext2D,points:P[],fill?:string,stroke?:string,lineWidth=1)=>{
      if(points.length<2)return;
      g.beginPath();
      g.moveTo(...points[0]);
      for(const p of points.slice(1))g.lineTo(...p);
      if(fill){g.closePath();g.fillStyle=fill;g.fill();}
      if(stroke){g.strokeStyle=stroke;g.lineWidth=lineWidth;g.stroke();}
    };
    context.fillStyle='#e8eeeb';
    context.fillRect(0,0,width,height);
    context.setTransform(scale,0,0,scale,offsetX,offsetY);
    for(const park of data.parks??[])draw(context,park,'#c5d7c4');
    for(const water of data.waters)draw(context,water,'#92c3d8');
    for(const island of data.waterIslands??[])draw(context,island,'#e8eeeb');
    for(const road of data.roads)draw(context,road.points,undefined,'#fbfcfa',Math.max(1.8,road.width));
    for(const b of data.buildings){
      if(b.tags.source!=='Overture Maps')draw(context,b.points,'#738587');
    }
    overlay.drawImage(base,0,0);
    overlay.setTransform(scale,0,0,scale,offsetX,offsetY);
    for(const b of added)draw(overlay,b.points,'#e8872b','#7b3a12',1.4/scale);
    layers.current={base,pilot};
  },[added,data,scale,offsetX,offsetY]);

  useEffect(()=>{
    const g=canvas.current?.getContext('2d'), images=layers.current;
    if(!g||!images)return;
    g.drawImage(images.base,0,0);
    const visibleWidth=Math.round(width*pilotShare/100);
    if(visibleWidth)g.drawImage(images.pilot,0,0,visibleWidth,height,0,0,visibleWidth,height);
    if(visibleWidth>0&&visibleWidth<width){
      g.fillStyle='#304556';
      g.fillRect(visibleWidth-1,0,2,height);
    }
  },[added,data,pilotShare]);

  const cluster=added.reduce((best,b)=>{
    const score=(building:Building)=>{
      const [x,z]=center(building);
      return added.filter(other=>{
        const [ox,oz]=center(other);
        return Math.hypot(x-ox,z-oz)<95;
      }).length;
    };
    return score(b)>score(best)?b:best;
  },added[0]);

  return <div className="overlay">
    <section className="pilot-comparison" data-modal role="dialog" aria-modal="true" aria-labelledby="pilot-comparison-title">
      <div className="pilot-heading">
        <h2 id="pilot-comparison-title">Adalar–Odunpazarı karşılaştırması</h2>
        <button type="button" onClick={onClose} aria-label="Karşılaştırmayı kapat">×</button>
      </div>
      <p><span className="pilot-swatch" /> {added.length} yeni Overture bina izi</p>
      <canvas ref={canvas} width={width} height={height} role="img"
        aria-label="Önceki binaları gri ve yeni Overture binalarını turuncu gösteren plan"/>
      <div className="pilot-controls">
        <button type="button" aria-pressed={pilotShare===0} onClick={()=>setPilotShare(0)}>Önceki</button>
        <input type="range" min={0} max={100} value={pilotShare}
          aria-label="Görüntüdeki pilot harita payı" onChange={e=>setPilotShare(Number(e.target.value))}/>
        <button type="button" aria-pressed={pilotShare===100} onClick={()=>setPilotShare(100)}>Overture pilotu</button>
        <button type="button" onClick={()=>onVisit(center(cluster))}>Yeni binaların olduğu sokağa git</button>
      </div>
    </section>
  </div>;
}
