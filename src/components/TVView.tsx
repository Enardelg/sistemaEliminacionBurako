import {useEffect,useState} from 'react';
import type {ReactNode} from 'react';
import {liveStandings,outcome,stageName,totals,podium} from '../tournament';
import type {Match,Team} from '../types';
const fmt=(n:number|undefined)=>n===undefined?'—':n.toLocaleString('es-AR');
export default function TVView({matches,teams,onExit,onFullscreen}:{matches:Match[];teams:Map<string,Team>;onExit:()=>void;onFullscreen:()=>void}){
 const [page,setPage]=useState(0),[auto,setAuto]=useState(false),[compact,setCompact]=useState(()=>innerWidth<800||innerHeight<600);
 useEffect(()=>{const resize=()=>setCompact(innerWidth<800||innerHeight<600);window.addEventListener('resize',resize);return()=>window.removeEventListener('resize',resize)},[]);
 const rows=liveStandings(matches),pages:{title:string;body:ReactNode}[]=[];
 for(const cup of ['principal','segunda'] as const){
 const title=cup==='principal'?'Copa Principal':'Segunda Chance';
 const all=matches.filter(m=>m.competition===cup),stage=Math.min(...all.map(m=>m.stage)),group=all.filter(m=>m.stage===stage),size=compact?1:4;
 for(let i=0;i<group.length;i+=size)pages.push({title:`${title} · ${stageName(stage)} · Mesas`,body:<div className="tv-matches">{group.slice(i,i+size).map(m=><article key={m.id}><h3>Mesa {m.table} · {outcome(m)?'Finalizada':'Pendiente'}</h3>{[m.teamAId,m.teamBId].map((id,j)=><div className="tv-team" key={id}><div><b>{teams.get(id)?.name}</b><small>{teams.get(id)?.players.join(' · ')}</small></div><strong>{outcome(m)?fmt(j?totals(m).b:totals(m).a):'—'}</strong></div>)}{outcome(m)&&<p>Gana: {teams.get(outcome(m)!.winnerId)?.name}</p>}</article>)}</div>});
 const p=podium(matches,cup);if(p)pages.push({title:`${title} · Podio definitivo`,body:<div className="tv-matches">{[p.first,p.second,p.third].map((id,i)=><article key={id}><h3>{i+1}.º puesto</h3><b>{teams.get(id)?.name}</b><p>{teams.get(id)?.players.join(' · ')}</p></article>)}</div>});
 }
 const groups=[{title:'Copa Principal · siguen en competencia',rows:rows.filter(r=>r.cup==='principal'&&!r.eliminated&&!r.awaitingOpening)},{title:'Segunda Chance · clasificación',rows:rows.filter(r=>r.cup==='segunda'&&!r.eliminated)},{title:'Pendientes de primera ronda',rows:rows.filter(r=>r.awaitingOpening)},{title:'Parejas eliminadas',rows:rows.filter(r=>r.eliminated)},{title:'Ranking general por puntos (no es el podio)',rows}];
 for(const g of groups){const size=compact?2:6;for(let i=0;i<g.rows.length;i+=size)pages.push({title:g.title,body:<div className="tv-ranking">{g.rows.slice(i,i+size).map((r,j)=><article key={r.id}><strong>{r.lastScore===undefined?'—':i+j+1}</strong><div><b>{teams.get(r.id)?.name}</b><small>{teams.get(r.id)?.players.join(' · ')}</small></div><strong>{fmt(r.lastScore===undefined?undefined:r.score)}</strong><div>{r.status}{r.opponentId&&<small>Mesa {r.table} · {teams.get(r.opponentId)?.name}</small>}</div></article>)}</div>});}
 const count=Math.max(1,pages.length),current=page%count;
 useEffect(()=>{if(!auto)return;const id=window.setInterval(()=>setPage(p=>(p+1)%count),12000);return()=>window.clearInterval(id)},[auto,count]);
 return <div className="tv-shell"><header className="tv-header"><b>CODE COFFEE · BURAKO</b><span>{matches.filter(outcome).length} de {matches.length} mesas asignadas finalizadas</span></header><div className="tv-controls"><button onClick={onExit}>Administrar</button><button onClick={onFullscreen}>Pantalla completa</button><button onClick={()=>setAuto(v=>!v)}>{auto?'Pausar rotación':'Rotación automática'}</button></div><main className="tv-content"><h1>{pages[current]?.title??'Esperando sorteo'}</h1>{pages[current]?.body}</main><footer className="tv-controls"><button onClick={()=>setPage((current+count-1)%count)}>Anterior</button><b>{current+1} / {count}</b><button onClick={()=>setPage((current+1)%count)}>Siguiente</button></footer></div>;
}

