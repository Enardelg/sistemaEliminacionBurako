import type { Team, Hand } from './types';
import { shuffle } from './tournament.ts';

export type ZoneId = 'A' | 'B' | 'C' | 'D' | 'E';
export const ZONES: ZoneId[] = ['A','B','C','D','E'];
export type Zone = { id: ZoneId; teamIds: string[] };
export type ZoneMatch = { id: string; zone: ZoneId; round: 1|2|3|4; table: number; a: string; b: string; score?: Hand };
export type Tie = { scope: string; ids: string[]; scores: Record<string, number> };
export type ZoneState = { zones: Zone[]; matches: ZoneMatch[]; ties: Tie[] };
export type Row = { id: string; points: number; best: number; played: number; scores: (number|undefined)[] };
export type TieGroup = { scope: string; ids: string[]; start: number };
const patterns = [[[0,1],[2,3]],[[0,2],[1,3]],[[0,3],[1,2]]] as const;
const validScore = (n: number) => Number.isSafeInteger(n) && Math.abs(n) <= 1000000;

export function createZones(teams: Team[]): ZoneState {
  if (teams.length !== 20 || new Set(teams.map(t=>t.id)).size !== 20) throw new Error('Se requieren exactamente 20 parejas únicas.');
  const ids = shuffle(teams).map(t=>t.id);
  const zones = ZONES.map((id,i)=>({id,teamIds:ids.slice(i*4,i*4+4)}));
  const matches: ZoneMatch[] = zones.flatMap((z,i)=>patterns.flatMap((pairs,r)=>pairs.map(([a,b],j)=>({
    id:`${z.id}-${r+1}-${j+1}`, zone:z.id, round:(r+1) as 1|2|3, table:i*2+j+1, a:z.teamIds[a], b:z.teamIds[b]
  }))));
  return {zones,matches,ties:[]};
}
export function rowsFor(s: ZoneState, z: Zone, through=3): Row[] {
  return z.teamIds.map(id=>{
    const scores = Array.from({length:through},(_,i)=>{
      const m=s.matches.find(m=>m.zone===z.id&&m.round===i+1&&(m.a===id||m.b===id));
      return m?.score ? (m.a===id?m.score.a:m.score.b) : undefined;
    });
    const played=scores.filter((x):x is number=>x!==undefined);
    return {id,points:played.reduce((a,b)=>a+b,0),best:played.length?Math.max(...played):0,played:played.length,scores};
  });
}
export function rank(rows: Row[], scope: string, ties: Tie[], criteria: (r:Row)=>[number,number] = r=>[r.points,r.best]) {
  const ordered=[...rows].sort((a,b)=>criteria(b)[0]-criteria(a)[0]||criteria(b)[1]-criteria(a)[1]||a.id.localeCompare(b.id));
  const groups: Row[][]=[];
  for(const r of ordered){
    const last=groups.at(-1);
    if(last&&criteria(last[0])[0]===criteria(r)[0]&&criteria(last[0])[1]===criteria(r)[1])last.push(r);else groups.push([r]);
  }
  // Each extra hand refines only the tied group. Equal extra scores require another hand.
  for(const tie of ties.filter(t=>t.scope===scope)){
    const index=groups.findIndex(g=>g.length>1&&g.length===tie.ids.length&&g.every(r=>tie.ids.includes(r.id)));
    if(index<0)continue;
    const sorted=[...groups[index]].sort((a,b)=>tie.scores[b.id]-tie.scores[a.id]||a.id.localeCompare(b.id));
    const split: Row[][]=[];
    for(const r of sorted){const last=split.at(-1);if(last&&tie.scores[last[0].id]===tie.scores[r.id])last.push(r);else split.push([r]);}
    groups.splice(index,1,...split);
  }
  let start=1; const unresolved:TieGroup[]=[];
  const ranked=groups.flatMap(g=>{const pos=start;start+=g.length;if(g.length>1)unresolved.push({scope,ids:g.map(r=>r.id),start:pos});return g.map(r=>({...r,position:pos}));});
  return {rows:ranked, unresolved};
}
export const qualifyingRank=(s:ZoneState,z:Zone)=>rank(rowsFor(s,z),`${z.id}:clasificacion`,s.ties);
export const prelimComplete=(s:ZoneState,z:Zone)=>s.matches.filter(m=>m.zone===z.id&&m.round<4).every(m=>!!m.score);
export function finalists(s:ZoneState,z:Zone): string[]|undefined{
  if(!prelimComplete(s,z))return;
  const r=qualifyingRank(s,z);
  if(r.unresolved.some(g=>g.start<=2&&g.start+g.ids.length-1>2))return;
  return r.rows.slice(0,2).map(r=>r.id);
}
export function finalRank(s:ZoneState,z:Zone){
  const m=s.matches.find(m=>m.zone===z.id&&m.round===4);
  if(!m?.score)return;
  // La final decide la zona; el acumulado se conserva para el podio general.
  return rank(rowsFor(s,z,4).filter(r=>r.id===m.a||r.id===m.b),`${z.id}:final`,s.ties,r=>[r.scores[3]!,0]);
}
export function champions(s:ZoneState): (Row & {zone:ZoneId})[]{
  return s.zones.flatMap(z=>{const r=finalRank(s,z);return r&&!r.unresolved.some(g=>g.start===1)?[{...r.rows[0],zone:z.id}]:[];});
}
export function general(s:ZoneState){
  const c=champions(s);
  return rank(c,'podio',s.ties);
}
export function pendingTies(s:ZoneState):TieGroup[]{
  const pending=s.zones.flatMap(z=>{
    if(!prelimComplete(s,z))return [];
    const first=qualifyingRank(s,z).unresolved.filter(g=>g.start<=2&&g.start+g.ids.length-1>2);
    return [...first,...(finalRank(s,z)?.unresolved.filter(g=>g.start===1)??[])];
  });
  if(champions(s).length===5)pending.push(...general(s).unresolved.filter(g=>g.start<=3));
  return pending;
}
export function podiumZones(s:ZoneState){
  if(champions(s).length!==5||general(s).unresolved.some(g=>g.start<=3))return undefined;
  return general(s).rows.slice(0,3);
}
function rebuild(s:ZoneState):ZoneState{
  const matches=s.matches.filter(m=>m.round<4);
  for(const [i,z] of s.zones.entries()){
    const f=finalists(s,z);if(!f)continue;
    const old=s.matches.find(m=>m.zone===z.id&&m.round===4);
    if(old&&f.includes(old.a)&&f.includes(old.b))matches.push(old);
    else matches.push({id:`${z.id}-4`,zone:z.id,round:4,table:i+1,a:f[0],b:f[1]});
  }
  return {...s,matches};
}
export function saveZoneScore(s:ZoneState,id:string,score:Hand):ZoneState{
  const match=s.matches.find(m=>m.id===id);
  if(!match||!validScore(score.a)||!validScore(score.b))throw new Error('Ingresá puntajes enteros entre −1.000.000 y 1.000.000.');
  if(match.score?.a===score.a&&match.score?.b===score.b)return s;
  // Any correction invalidates tie decisions derived from that data, never other zones.
  const ties=s.ties.filter(t=>t.scope!=='podio'&&(match.round===4?t.scope!==`${match.zone}:final`:!t.scope.startsWith(match.zone+':')));
  return rebuild({...s,ties,matches:s.matches.map(m=>m.id===id?{...m,score:{...score}}:m)});
}
export function saveTie(s:ZoneState,group:TieGroup,scores:Record<string,number>):ZoneState{
  const active=pendingTies(s).find(g=>g.scope===group.scope&&g.ids.length===group.ids.length&&g.ids.every(id=>group.ids.includes(id)));
  if(!active||!active.ids.every(id=>validScore(scores[id])))throw new Error('Desempate inválido o ya resuelto.');
  return rebuild({...s,ties:[...s.ties,{scope:active.scope,ids:[...active.ids],scores:Object.fromEntries(active.ids.map(id=>[id,scores[id]]))}]});
}
