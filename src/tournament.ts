import type { Competition, Hand, Match, Team } from './types';
export function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i=copy.length-1;i>0;i--) { const j=Math.floor(Math.random()*(i+1)); [copy[i],copy[j]]=[copy[j],copy[i]]; }
  return copy;
}
// Drafts allow empty and a leading minus while typing, never invalid characters.
export function integerDraft(value:string, signed=true):boolean {
  return typeof value==='string' && (signed ? /^-?[0-9]*(?![\s\S])/ : /^[0-9]*(?![\s\S])/).test(value);
}
export function parseInteger(
  value: string,
  min = Number.MIN_SAFE_INTEGER,
  max = Number.MAX_SAFE_INTEGER
): number | undefined {
  if (!integerDraft(value, min < 0) || value === '' || value === '-') {
    return undefined;
  }

  const n = Number(value);

  return Number.isSafeInteger(n) && n >= min && n <= max
    ? n
    : undefined;
}
export const validSize = (n:number) => [8,16,32].includes(n);
export function totals(m: Match) { return m.finalScore ?? m.hands.reduce((s,h)=>({a:s.a+h.a,b:s.b+h.b}),{a:0,b:0}); }
export const isDecisiveScore = (a: number, b: number) =>
  Number.isSafeInteger(a) &&
  Number.isSafeInteger(b) &&
  a !== b;
export function outcome(m: Match) {
  if (!m.finalScore && m.hands.length < 4) {
    return undefined;
  }

  const { a, b } = totals(m);

  if (!isDecisiveScore(a, b)) {
    return undefined;
  }

  return {
    winnerId: a > b ? m.teamAId : m.teamBId,
    loserId: a > b ? m.teamBId : m.teamAId,
    winnerScore: Math.max(a, b),
    loserScore: Math.min(a, b)
  };
}
export function stageName(stage:number){return ({5:'Dieciseisavos',4:'Octavos de final',3:'Cuartos de final',2:'Semifinal',1:'Final'} as Record<number,string>)[stage]??`Ronda ${stage}`;}
function pair(ids:string[], competition:Competition, stage:number, offset=0):Match[]{
  if(ids.length!==2**stage || new Set(ids).size!==ids.length) throw new Error('Cantidad de parejas inválida');
  return Array.from({length:ids.length/2},(_,i)=>({id:`${competition}-${stage}-${i+1}`,competition,stage,table:offset+i+1,teamAId:ids[i*2],teamBId:ids[i*2+1],hands:[]}));
}
export function startTournament(teams:Team[]){if(!validSize(teams.length)||new Set(teams.map(t=>t.id)).size!==teams.length) throw new Error('Se requieren 8, 16 o 32 parejas únicas');return pair(shuffle(teams).map(t=>t.id),'principal',Math.log2(teams.length));}
export function ranked(matches:Match[], losers=false){return matches.map(m=>{const o=outcome(m);if(!o)throw new Error('Ronda incompleta');return {id:losers?o.loserId:o.winnerId,score:losers?o.loserScore:o.winnerScore};}).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));}
export function accumulated(matches:Match[],id:string,through=1){
 return matches.filter(m=>m.stage>=through&&outcome(m)&&(m.teamAId===id||m.teamBId===id)).reduce((sum,m)=>sum+(m.teamAId===id?totals(m).a:totals(m).b),0);
}
export function seeded(matches:Match[],round:Match[],losers=false){
 return ranked(round,losers).map(r=>({...r,score:accumulated(matches,r.id,round[0].stage)})).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
}
export function recordHand(
  matches: Match[],
  id: string,
  hand: Hand
): Match[] {
  const m = matches.find(x => x.id === id);

  if (
    !m ||
    m.finalScore ||
    outcome(m) ||
    !Number.isSafeInteger(hand.a) ||
    !Number.isSafeInteger(hand.b)
  ) {
    throw new Error('Mano inválida o partido cerrado');
  }

  const next = matches.map(x =>
    x.id === id
      ? { ...x, hands: [...x.hands, hand] }
      : x
  );

  return advanceCompletedRound(next, m);
}
export function recordFinal(
  matches: Match[],
  id: string,
  score: Hand
): Match[] {
  const m = matches.find(x => x.id === id);

  if (
    !m ||
    matches.filter(x => x.stage === m.stage).every(outcome) ||
    matches.some(x => x.stage < m.stage) ||
    !isDecisiveScore(score.a, score.b)
  ) {
    throw new Error(
      'Resultado inválido: verificá los puntajes, el desempate y que la ronda esté abierta'
    );
  }

  return advanceCompletedRound(
    matches.map(x =>
      x.id === id
        ? { ...x, hands: [], finalScore: { ...score } }
        : x
    ),
    m
  );
}
function advanceCompletedRound(next:Match[],m:Match){
  const active=next.filter(x=>x.stage===m.stage);
  if(!active.every(outcome)||m.stage===1||next.some(x=>x.stage===m.stage-1))return next;
  const main=active.filter(x=>x.competition==='principal'), second=active.filter(x=>x.competition==='segunda');
  const a=pair(seeded(next,main).map(x=>x.id),'principal',m.stage-1);
  const b=pair(seeded(next,second.length?second:main,!second.length).map(x=>x.id),'segunda',m.stage-1,a.length);
  return [...next,...a,...b];
}
export function podium(matches:Match[], competition:Competition){
  const final=matches.find(m=>m.competition===competition&&m.stage===1);const result=final&&outcome(final);
  if(!result)return undefined;
  const semis=matches.filter(m=>m.competition===competition&&m.stage===2);
  return {first:result.winnerId,second:result.loserId,third:ranked(semis,true)[0]?.id};
}

// Ranking de puntos, independiente del avance eliminatorio. Cada pareja aparece
// una vez por competición, y conserva su resultado histórico al cambiar de cuadro.
export function standings(matches:Match[], competition:Competition, stage?:number){
  const opening=Math.max(0,...matches.map(m=>m.stage));
  const selected=matches.filter(m=>m.competition===competition&&(stage===undefined||m.stage===stage));
  const latest=new Map<string,Match>();
  for(const m of selected)for(const id of [m.teamAId,m.teamBId]){
    const previous=latest.get(id);
    if(!previous||m.stage<previous.stage)latest.set(id,m);
  }
  const rows=[...latest].map(([id,m])=>{
    const result=outcome(m),sum=totals(m),score=id===m.teamAId?sum.a:sum.b;
    const won=result?.winnerId===id;
    const status=!result?(m.hands.length?'En juego':'Por jugar'):won?(m.stage===1?'Campeones':`Clasifica a ${stageName(m.stage-1)}`):m.stage===1?'Subcampeones':competition==='principal'&&m.stage===opening?'Pasa a Segunda Chance':'Eliminada';
    const next=matches.find(n=>n.stage===m.stage-1&&(n.teamAId===id||n.teamBId===id));
    return {id,score,stage:m.stage,table:m.table,hands:m.hands.length,finished:!!result,status,next,opponentId:next?(next.teamAId===id?next.teamBId:next.teamAId):undefined};
  }).sort((a,b)=>Number(b.finished)-Number(a.finished)||b.score-a.score||a.id.localeCompare(b.id));
  return rows.map((row,i)=>({...row,position:i+1}));
}

// Clasificación por destino: no altera los puestos del ranking general.
export function openingGroups(matches:Match[]){
 const opening=Math.max(0,...matches.map(m=>m.stage));
 const rows=standings(matches,'principal',opening);
 return {principal:rows.filter(r=>r.finished&&r.status!=='Pasa a Segunda Chance'),segunda:rows.filter(r=>r.status==='Pasa a Segunda Chance'),pending:rows.filter(r=>!r.finished)};
}

// Rebuild only dependent rounds; retain results for identical pairings, even if
// the table number or the A/B orientation changes. Never mutate the input.
export function reviseFinal(matches:Match[],id:string,score:Hand){
 const original=matches.find(m=>m.id===id);
 if (
  !original ||
  !outcome(original) ||
  !isDecisiveScore(score.a, score.b)
) {
  throw new Error(
    'Corrección inválida: verificá los puntajes y el desempate'
  );
}
 let next=matches.filter(m=>m.stage>=original.stage).map(m=>m.id===id?{...m,hands:[],finalScore:{...score}}:m);
 const retained=new Set<string>();
 for(let stage=original.stage;stage>1;stage--){
  const current=next.filter(m=>m.stage===stage);
  if(!current.length||!current.every(outcome))break;
  const generated=advanceCompletedRound(next,current[0]).filter(m=>m.stage===stage-1);
  next=[...next,...generated.map(m=>{
   const old=matches.find(x=>x.stage===m.stage&&x.competition===m.competition&&((x.teamAId===m.teamAId&&x.teamBId===m.teamBId)||(x.teamAId===m.teamBId&&x.teamBId===m.teamAId)));
   if(!old)return m;
   retained.add(old.id);
   const flip=old.teamAId!==m.teamAId;
   const orient=(h:Hand)=>flip?{a:h.b,b:h.a}:{...h};
   return {...m,hands:old.hands.map(orient),finalScore:old.finalScore?orient(old.finalScore):undefined};
  })];
 }
 const invalidated=matches.filter(m=>m.stage<original.stage&&!retained.has(m.id)&&(m.finalScore||m.hands.length));
 const changedFixtures=matches.filter(m=>m.stage<original.stage&&(!retained.has(m.id)||!next.some(n=>n.id===m.id&&n.teamAId===m.teamAId&&n.teamBId===m.teamBId))).length;
 return {matches:next,invalidated,changedFixtures,before:totals(original),after:{...score}};
}

// One current row per pair, including opening losers and eliminated participants.
export function liveStandings(matches:Match[]){
 const opening=Math.max(0,...matches.map(m=>m.stage));
 const ids=[...new Set(matches.flatMap(m=>[m.teamAId,m.teamBId]))];
 return ids.map(id=>{
  const played=matches.filter(m=>m.teamAId===id||m.teamBId===id).sort((a,b)=>a.stage-b.stage);
  const m=played[0], last=played.find(x=>outcome(x)), result=outcome(m);
  const won=result?.winnerId===id;
  const transfer=!!result&&!won&&m.stage===opening;
  const cup=transfer?'segunda':m.competition;
  const awaitingOpening=!result&&m.stage===opening;
  const status=awaitingOpening?'Pendiente de primera ronda':!result?'Pendiente de jugar':won?(m.stage===1?'Campeones':`Clasifica a ${stageName(m.stage-1)}`):transfer?'Pasa a Segunda Chance':m.stage===1?'Subcampeones':'Eliminada';
  return {id,cup,status,awaitingOpening,stage:m.stage,table:m.table,score:accumulated(matches,id),lastScore:last?(last.teamAId===id?totals(last).a:totals(last).b):undefined,opponentId:!result?(m.teamAId===id?m.teamBId:m.teamAId):undefined,eliminated:status==='Eliminada',finished:!!result};
 }).sort((a,b)=>Number(a.lastScore===undefined)-Number(b.lastScore===undefined)||b.score-a.score||a.id.localeCompare(b.id)).map((r,i)=>({...r,position:r.lastScore===undefined?undefined:i+1}));
}

// Resultados de una ronda concreta. Los puestos son por puntaje de esa ronda,
// no por supervivencia ni por podio. El acumulado incluye la primera ronda
// incluso para Segunda Chance y nunca incluye rondas posteriores.
export function roundResults(matches: Match[], competition: Competition, stage: number) {
  const rows = standings(matches, competition, stage);
  const round = matches.filter(m => m.competition === competition && m.stage === stage);
  return rows.map(r => {
    const match = round.find(m => m.teamAId === r.id || m.teamBId === r.id)!;
    return {
      ...r,
      position: r.finished ? r.position : undefined,
      score: r.finished ? r.score : undefined,
      accumulated: accumulated(matches, r.id, stage),
      rivalId: match.teamAId === r.id ? match.teamBId : match.teamAId,
      status: r.status === 'Eliminada' ? `Eliminada en ${stageName(stage)}` : r.status
    };
  });
}

