import type { Team, Hand } from './types';
import { shuffle } from './tournament.ts';

export type ZoneId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
export const ZONES: ZoneId[] = ['A','B','C','D','E'];
export type Zone = { id: ZoneId; teamIds: string[] };
export type ZoneMatch = { id: string; zone: ZoneId; zoneB?: ZoneId; round: 1|2|3|4; table: number; a: string; b: string; score?: Hand };
export type Tie = { scope: string; ids: string[]; scores: Record<string, number> };
export type ZoneState = { zones: Zone[]; matches: ZoneMatch[]; ties: Tie[] };
export type Row = { id: string; points: number; best: number; played: number; scores: (number|undefined)[] };
export type TieGroup = { scope: string; ids: string[]; start: number };
const patterns = [[[0,1],[2,3]],[[0,2],[1,3]],[[0,3],[1,2]]] as const;
const validScore = (n: number) => Number.isSafeInteger(n) && Math.abs(n) <= 1000000;

export const emergencyMode=(s:ZoneState)=>s.zones.some(z=>z.id==='F');
// En emergencia las zonas completan sus rondas a ritmos independientes.
export function activeZoneRound(s:ZoneState,zone?:ZoneId):number{
 const pending=(ids:ZoneId[])=>[1,2,3].find(r=>s.matches.some(m=>ids.includes(m.zone)&&m.round===r&&!m.score));
 if(!emergencyMode(s))return pending(s.zones.map(z=>z.id))??4;
 if(zone)return pending([zone])??4;
 // Mantener la ronda de las zonas originales hasta que terminen y luego ponerse al día con F.
 return pending(s.zones.filter(z=>z.id!=='F').map(z=>z.id))??pending(['F'])??4;
}
export function canEnterZoneScore(s:ZoneState,m:ZoneMatch):boolean{
 if(m.score)return true;
 if(m.round===4)return s.matches.filter(x=>x.round<4).every(x=>!!x.score);
 return m.round<=activeZoneRound(s,m.zone);
}
export const totalMatches=(s:ZoneState)=>s.zones.length*6+(emergencyMode(s)?s.zones.length/2:s.zones.length);
export const matchInZone=(m:ZoneMatch,z:ZoneId)=>m.zone===z||m.zoneB===z;
// Las etiquetas de zona son metadatos; las parejas determinan a quién pertenece cada punto.
export function matchIncludesZone(s:ZoneState,m:ZoneMatch,z:ZoneId):boolean{
 if(m.round!==4||!emergencyMode(s))return matchInZone(m,z);
 const members=s.zones.find(zone=>zone.id===z)?.teamIds??[];
 return members.includes(m.a)||members.includes(m.b);
}
// La cuarta ronda de emergencia es una sola grilla interzonal, no seis filtros.
export function matchesForRound(s:ZoneState,round:number,zone?:ZoneId):ZoneMatch[]{
 const interzone=round===4&&emergencyMode(s);
 return s.matches.filter(m=>m.round===round&&(interzone||!zone||matchIncludesZone(s,m,zone))).sort((a,b)=>a.table-b.table);
}
export function isInterzoneFinal(s:ZoneState,m:ZoneMatch):boolean{
 return emergencyMode(s)&&m.round===4;
}
export const finalScope=(m:ZoneMatch)=>m.zoneB?m.id+':final':m.zone+':final';
function zoneFixtures(z:Zone,i:number):ZoneMatch[]{
 return patterns.flatMap((pairs,r)=>pairs.map(([a,b],j)=>({
    id:`${z.id}-${r+1}-${j+1}`,zone:z.id,round:(r+1) as 1|2|3,table:i*2+j+1,a:z.teamIds[a],b:z.teamIds[b]
 })));
}
export function addEmergencyZone(s:ZoneState,teams:Team[]):ZoneState{
 if(emergencyMode(s)||s.zones.length!==5)throw Error('Ya existe una zona de emergencia.');
 const existing=new Set(s.zones.flatMap(z=>z.teamIds));
 if(teams.length!==4||new Set(teams.map(t=>t.id)).size!==4||teams.some(t=>existing.has(t.id)))throw Error('Se requieren cuatro parejas nuevas y únicas.');
 if(s.matches.some(m=>m.round===4&&m.score))throw Error('No se puede activar después de confirmar una final de zona.');
 const z:Zone={id:'F',teamIds:shuffle(teams).map(t=>t.id)};
 return {...s,zones:[...s.zones,z],matches:[...s.matches.filter(m=>m.round<4),...zoneFixtures(z,5)],ties:s.ties.filter(t=>t.scope.endsWith(':clasificacion'))};
}
export function createZones(teams: Team[]): ZoneState {
  if (teams.length === 24) return addEmergencyZone(createZones(teams.slice(0,20)),teams.slice(20));
  if (teams.length !== 20 || new Set(teams.map(t=>t.id)).size !== 20) throw new Error('Se requieren 20 o 24 parejas únicas.');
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
      const m=s.matches.find(m=>m.round===i+1&&(m.a===id||m.b===id)&&(i===3&&emergencyMode(s)||matchInZone(m,z.id)));
      return m?.score ? (m.a===id?m.score.a:m.score.b) : undefined;
    });
    const played=scores.filter((x):x is number=>x!==undefined);
    return {id,points:played.reduce((a,b)=>a+b,0),best:played.length?Math.max(...played):0,played:played.length,scores};
  });
}
export function scoreBreakdown(row:Row){
 const qualifying=row.scores.slice(0,3).reduce<number>((sum,n)=>sum+(n??0),0);
 const final=row.scores[3];
 return {qualifying,final,total:final===undefined?undefined:qualifying+final};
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
  const count=emergencyMode(s)?1:2;
  if(r.unresolved.some(g=>g.start<=count&&g.start+g.ids.length-1>count))return;
  return r.rows.slice(0,count).map(r=>r.id);
}
export function finalRank(s:ZoneState,z:Zone){
  if(emergencyMode(s))return;
  const m=s.matches.find(m=>m.zone===z.id&&m.round===4);
  if(!m?.score)return;
  // La final decide la zona; el acumulado se conserva para el podio general.
  return rank(rowsFor(s,z,4).filter(r=>r.id===m.a||r.id===m.b),`${z.id}:final`,s.ties,r=>[r.scores[3]!,0]);
}
export function champions(s:ZoneState): (Row & {zone:ZoneId})[]{
  if(emergencyMode(s))return s.zones.flatMap(z=>{
    const id=finalists(s,z)?.[0];
    const row=qualifyingRank(s,z).rows.find(r=>r.id===id);
    return row?[{...row,zone:z.id}]:[];
  });
  return s.zones.flatMap(z=>{const r=finalRank(s,z);return r&&!r.unresolved.some(g=>g.start===1)?[{...r.rows[0],zone:z.id}]:[];});
}
export const interzoneRank=(s:ZoneState)=>rank(champions(s),'interzonas',s.ties);
export function matchFinalRank(s:ZoneState,m:ZoneMatch){
 if(!m.score||m.round!==4)return;
 const rows=s.zones.flatMap(z=>rowsFor(s,z,4)).filter(r=>r.id===m.a||r.id===m.b);
 return rank(rows,finalScope(m),isInterzoneFinal(s,m)?[]:s.ties,r=>[r.scores[3]!,0]);
}
export function general(s:ZoneState){
  if(!emergencyMode(s))return rank(champions(s),'podio',s.ties);
  // Solo los campeones de zona participan; el podio suma sus cuatro rondas.
  const representatives=champions(s);
  const ids=new Set(representatives.map(r=>r.id));
  // Only valid current representative fixtures may contribute to the final ranking.
  const results=representatives.flatMap(c=>{
    const matches=s.matches.filter(m=>m.round===4&&(m.a===c.id||m.b===c.id));
    if(matches.length!==1)return [];
    const m=matches[0],opponent=m.a===c.id?m.b:m.a;
    if(!m.score||opponent===c.id||!ids.has(opponent))return [];
    const row=rowsFor(s,s.zones.find(z=>z.id===c.zone)!,4).find(r=>r.id===c.id);
    return row?.scores[3]!==undefined?[row]:[];
  });
  return rank(results,'podio:acumulado',s.ties);
}
// Una vez jugada una mesa interzonal, conservar los cruces reales si siguen
// siendo los mismos seis representantes, aunque se modifique su orden previo.
function lockedFinals(s:ZoneState):ZoneMatch[]|undefined{
 if(!emergencyMode(s))return;
 const reps=champions(s),matches=s.matches.filter(m=>m.round===4);
 const ids=new Set(reps.map(r=>r.id));
 const participants=matches.flatMap(m=>[m.a,m.b]);
 if(ids.size!==s.zones.length||matches.length*2!==ids.size||!matches.some(m=>m.score)||
    new Set(participants).size!==ids.size||participants.some(id=>!ids.has(id)))return;
 return matches.map(m=>({...m,zone:reps.find(r=>r.id===m.a)!.zone,zoneB:reps.find(r=>r.id===m.b)!.zone}));
}
export const interzoneFixturesLocked=(s:ZoneState)=>!!lockedFinals(s);
export function pendingTies(s:ZoneState):TieGroup[]{
  const emergency=emergencyMode(s),count=emergency?1:2;
  const pending=s.zones.flatMap(z=>{
    if(!prelimComplete(s,z))return [];
    const first=qualifyingRank(s,z).unresolved.filter(g=>g.start<=count&&g.start+g.ids.length-1>count);
    return [...first,...(finalRank(s,z)?.unresolved.filter(g=>g.start===1)??[])];
  });
  if(emergency){
   if(champions(s).length===s.zones.length&&!interzoneFixturesLocked(s))pending.push(...interzoneRank(s).unresolved);
   if(general(s).rows.length===s.zones.length)pending.push(...general(s).unresolved.filter(g=>g.start<=3));
  }else if(champions(s).length===s.zones.length&&!interzoneFixturesLocked(s))pending.push(...general(s).unresolved.filter(g=>g.start<=3));
  return pending;
}
export function podiumZones(s:ZoneState){
  const g=general(s);
  if(g.rows.length!==s.zones.length||g.unresolved.some(g=>g.start<=3))return undefined;
  return g.rows.slice(0,3);
}
function rebuild(s:ZoneState):ZoneState{
  const matches=s.matches.filter(m=>m.round<4);
  if(emergencyMode(s)){
   const locked=lockedFinals(s);
   if(locked)return {...s,matches:[...matches,...locked]};
   const seeding=interzoneRank(s);
   if(seeding.rows.length===s.zones.length&&!seeding.unresolved.length){
    for(let i=0;i<seeding.rows.length;i+=2){
     const a=seeding.rows[i],b=seeding.rows[i+1],zone=s.zones.find(z=>z.teamIds.includes(a.id))!.id,zoneB=s.zones.find(z=>z.teamIds.includes(b.id))!.id;
     const old=s.matches.find(m=>m.round===4&&((m.a===a.id&&m.b===b.id)||(m.b===a.id&&m.a===b.id)));
     const id='inter-'+[zone,zoneB].sort().join('-');
     matches.push(old?{...old,zone:old.a===a.id?zone:zoneB,zoneB:old.b===b.id?zoneB:zone,table:i/2+1}:{id,zone,zoneB,round:4,table:i/2+1,a:a.id,b:b.id});
    }
   }
   return {...s,matches,ties:s.ties.filter(t=>!t.scope.startsWith('inter-')||matches.some(m=>finalScope(m)===t.scope&&t.ids.includes(m.a)&&t.ids.includes(m.b)))};
  }
  for(const [i,z] of s.zones.entries()){
    const f=finalists(s,z);if(!f)continue;
    const old=s.matches.find(m=>m.zone===z.id&&m.round===4);
    if(old&&f.includes(old.a)&&f.includes(old.b))matches.push(old);
    else matches.push({id:`${z.id}-4`,zone:z.id,round:4,table:i+1,a:f[0],b:f[1]});
  }
  return {...s,matches};
}
/**
 * Recover a unique, complete set of played final fixtures from the correction
 * log plus currently confirmed results. Never overwrite confirmed results or
 * transfer a score to another opponent. Caller must obtain explicit approval.
 */
export function recoverableInterzoneFinals(s:ZoneState,teams:Team[],history:string[]):ZoneMatch[]|undefined{
 if(!emergencyMode(s))return;
 const reps=champions(s),ids=new Set(reps.map(r=>r.id));
 if(ids.size!==s.zones.length)return;
 const current=s.matches.filter(m=>m.round===4&&m.score);
 if(current.length===s.zones.length/2)return;
 const occupied=new Set(current.flatMap(m=>[m.a,m.b]));
 if(occupied.size!==current.length*2||[...occupied].some(id=>!ids.has(id)))return;
 const candidates:ZoneMatch[]=[];
 const seen=new Set<string>();
 for(const log of [...history].reverse()){
  const marker=' · Finales invalidadas: ';
  if(!log.includes(marker))continue;
  for(const detail of log.split(marker)[1].split('; ')){
   const parsed=/^(inter-([A-F])-([A-F])) (.+) (-?\d+) \/ (.+) (-?\d+)$/.exec(detail.trim());
   if(!parsed)continue;
   const [,id,za,zb,nameA,rawA,nameB,rawB]=parsed;
   const lookup=(name:string)=>reps.filter(r=>[za,zb].includes(r.zone)&&teams.find(t=>t.id===r.id)?.name===name);
   const a=lookup(nameA),b=lookup(nameB),score={a:Number(rawA),b:Number(rawB)};
   if(a.length!==1||b.length!==1||a[0].zone===b[0].zone||a[0].id===b[0].id||
     occupied.has(a[0].id)||occupied.has(b[0].id)||!validScore(score.a)||!validScore(score.b)||seen.has(id))continue;
   seen.add(id);
   candidates.push({id,zone:a[0].zone,zoneB:b[0].zone,round:4,table:0,a:a[0].id,b:b[0].id,score});
  }
 }
 const solutions:ZoneMatch[][]=[];
 function search(chosen:ZoneMatch[],used:Set<string>,start:number){
  if(used.size===ids.size){solutions.push(chosen);return;}
  for(let i=start;i<candidates.length;i++){const m=candidates[i];if(used.has(m.a)||used.has(m.b))continue;
    search([...chosen,m],new Set([...used,m.a,m.b]),i+1);
  }
 }
 search([],occupied,0);
 if(solutions.length!==1||!solutions[0].length)return;
 const oldTables=new Set(current.map(m=>m.table)),available=Array.from({length:s.zones.length/2},(_,i)=>i+1).filter(t=>!oldTables.has(t));
 if(available.length!==solutions[0].length)return;
 return solutions[0].map((m,i)=>({...m,table:available[i]}));
}
export function recoverInterzoneFinals(s:ZoneState,teams:Team[],history:string[]):ZoneState{
 const recovered=recoverableInterzoneFinals(s,teams,history);
 if(!recovered)throw Error('No existe una recuperación inequívoca de las finales registradas.');
 const confirmed=s.matches.filter(m=>m.round===4&&m.score);
 const next={...s,matches:[...s.matches.filter(m=>m.round<4),...[...confirmed,...recovered].sort((a,b)=>a.table-b.table)],
   ties:s.ties.filter(t=>t.scope!=='podio'&&t.scope!=='podio:interzonal'&&t.scope!=='podio:acumulado')};
 return rebuild(next);
}
export function saveZoneScore(s:ZoneState,id:string,score:Hand):ZoneState{
  const match=s.matches.find(m=>m.id===id);
  if(!match||!validScore(score.a)||!validScore(score.b))throw new Error('Ingresá puntajes enteros entre −1.000.000 y 1.000.000.');
  if(emergencyMode(s)&&!canEnterZoneScore(s,match))throw Error('Completá las rondas anteriores de esta zona antes de cargar el resultado.');
  if(match.score?.a===score.a&&match.score?.b===score.b)return s;
  // Any correction invalidates tie decisions derived from that data, never other zones.
  const ties=s.ties.filter(t=>t.scope!=='podio'&&t.scope!=='podio:interzonal'&&t.scope!=='podio:acumulado'&&(match.round===4?t.scope!==finalScope(match):!t.scope.startsWith(match.zone+':')&&t.scope!=='interzonas'));
  return rebuild({...s,ties,matches:s.matches.map(m=>m.id===id?{...m,score:{...score}}:m)});
}
export function saveTie(s:ZoneState,group:TieGroup,scores:Record<string,number>):ZoneState{
  const active=pendingTies(s).find(g=>g.scope===group.scope&&g.ids.length===group.ids.length&&g.ids.every(id=>group.ids.includes(id)));
  if(!active||!active.ids.every(id=>validScore(scores[id])))throw new Error('Desempate inválido o ya resuelto.');
  return rebuild({...s,ties:[...s.ties,{scope:active.scope,ids:[...active.ids],scores:Object.fromEntries(active.ids.map(id=>[id,scores[id]]))}]});
}
