import { useEffect, useRef, useState } from 'react';
import { Award, Crown, Medal, Sparkles, Trophy, X, RotateCcw } from 'lucide-react';

export type Celebration = {title:string; subtitle:string; people:{name:string; players?:string; points:number; zone?:string; place:number}[]};
const points=(n:number)=>n.toLocaleString('es-AR');
const COLORS=['#ff9e42','#ffc574','#b29aff','#f0f5ff','#7ce5d0'];
export function Podium({people,animated=false}:{people:Celebration['people'];animated?:boolean}){
 const order=people.length===3?[people[1],people[0],people[2]]:people;
 return <div className={'z-podium'+(animated?' z-podium-animated':'')} data-count={people.length}>
  {order.map(p=><article key={p.place} className={'z-podium-card z-place-'+p.place}>
   <div className="z-podium-emblem">{p.place===1?<Crown aria-hidden="true"/>:p.place===2?<Medal aria-hidden="true"/>:<Award aria-hidden="true"/>}</div>
   <span className="z-podium-position">{p.place}° puesto{p.zone?' · Zona '+p.zone:''}</span>
   <h3>{p.name}</h3>{p.players&&<p>{p.players}</p>}
   <strong className="z-podium-points">{points(p.points)}<small>pts</small></strong>
  </article>)}
 </div>;
}
export default function ZoneCelebration({celebration,onClose}:{celebration:Celebration;onClose:()=>void}){
 const [replay,setReplay]=useState(0), close=useRef<HTMLButtonElement>(null);
 useEffect(()=>{const previous=document.activeElement as HTMLElement|null;close.current?.focus();const prev=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.body.style.overflow=prev;previous?.focus()}},[]);
 useEffect(()=>{const handler=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose();if(e.key==='Tab'){const buttons=close.current?.closest('[role=dialog]')?.querySelectorAll<HTMLButtonElement>('button');if(!buttons?.length)return;const first=buttons[0],last=buttons[buttons.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}};window.addEventListener('keydown',handler);return()=>window.removeEventListener('keydown',handler)},[onClose]);
 return <div className="z-celebration" role="dialog" aria-modal="true" aria-labelledby="z-celebration-title">
  <div key={replay} className="z-celebration-scene">
    <div className="z-confetti" aria-hidden="true">{Array.from({length:68},(_,i)=><i key={i} style={{'--x':((i*137.508)%100)+'%','--delay':(i%12)*.085+'s','--travel':((i%7)-3)*22+'px','--spin':(i%2?1:-1)*(240+i*19)+'deg','--particle':COLORS[i%COLORS.length],'--duration':2.4+(i%9)*.18+'s'} as React.CSSProperties}/>)}</div>
    <div className="z-celebrate-heading"><div className="z-trophy-orbit"><Sparkles className="z-spark left" aria-hidden="true"/><Trophy aria-hidden="true"/><Sparkles className="z-spark right" aria-hidden="true"/></div><p>{celebration.subtitle}</p><h2 id="z-celebration-title">{celebration.title}</h2></div>
    <Podium people={celebration.people} animated/>
  </div>
  <footer className="z-celebrate-actions"><button className="z-btn z-secondary" onClick={()=>setReplay(v=>v+1)}><RotateCcw size={18}/> Repetir festejo</button><button ref={close} className="z-btn z-primary" onClick={onClose}><X size={18}/> Cerrar</button></footer>
 </div>;
}
