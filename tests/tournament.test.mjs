import assert from 'node:assert/strict';
import {test} from 'node:test';
import {startTournament,recordHand,outcome,ranked,podium,standings,seeded,liveStandings,accumulated} from '../src/tournament.ts';
const teams=n=>Array.from({length:n},(_,i)=>({id:`p${i}`,name:`Pareja ${i}`,players:[`A${i}`,`B${i}`]}));
for(const n of [8,16,32])test(`torneo completo ${n} parejas`,()=>{
 let ms=startTournament(teams(n));const first=Math.log2(n);
 for(let stage=first;stage>=1;stage--){const current=ms.filter(m=>m.stage===stage);current.forEach((m,i)=>{for(let hand=0;hand<4;hand++)ms=recordHand(ms,m.id,{a:2100+i*10,b:1000+i*10});});if(stage>1){const finished=ms.filter(m=>m.stage===stage);for(const c of ['principal','segunda']){const previous=finished.filter(m=>m.competition===c);const expected=seeded(ms,previous.length?previous:finished,c==='segunda'&&!previous.length).map(r=>r.id);const next=ms.filter(m=>m.stage===stage-1&&m.competition===c).flatMap(m=>[m.teamAId,m.teamBId]);assert.deepEqual(next,expected);}}}
 assert.equal(ms.length,n+n/2-2);assert.ok(ms.every(outcome));assert.ok(podium(ms,'principal'));assert.ok(podium(ms,'segunda'));const a=podium(ms,'principal'),b=podium(ms,'segunda');assert.equal(new Set([...Object.values(a),...Object.values(b)]).size,6);
});
test('cuatro manos sin alcanzar objetivo',()=>{let ms=startTournament(teams(16)),id=ms[0].id;for(let i=0;i<3;i++){ms=recordHand(ms,id,{a:100,b:200});assert.equal(outcome(ms[0]),undefined);}ms=recordHand(ms,id,{a:100,b:200});assert.equal(outcome(ms[0]).winnerId,ms[0].teamBId);assert.throws(()=>recordHand(ms,id,{a:1,b:2}));});
test('empate en objetivo y desempate con negativos',()=>{let ms=startTournament(teams(16)),id=ms[0].id;for(let i=0;i<4;i++)ms=recordHand(ms,id,{a:2000,b:2000});assert.equal(outcome(ms[0]),undefined);ms=recordHand(ms,id,{a:50,b:-100});assert.equal(outcome(ms[0]).winnerId,ms[0].teamAId);});
test('ambos superan objetivo',()=>{let ms=startTournament(teams(16));for(let i=0;i<4;i++)ms=recordHand(ms,ms[0].id,{a:2050,b:2300});assert.equal(outcome(ms[0]).winnerId,ms[0].teamBId);});
test('validación de entradas',()=>{assert.throws(()=>startTournament(teams(15)));const ms=startTournament(teams(16));assert.throws(()=>recordHand(ms,ms[0].id,{a:NaN,b:0}));assert.throws(()=>recordHand(ms,ms[0].id,{a:1.5,b:0}));});
test('ranking estrictamente descendente sin prioridad de ganadores y con posiciones',()=>{
 let ms=startTournament(teams(16));const opening=[...ms];opening.forEach((m,i)=>{ms=recordFinal(ms,m.id,i===0?{a:3000,b:2800}:{a:2000+i,b:100+i});});
 const r=standings(ms,'principal',4);assert.equal(r.length,16);assert.equal(r[1].id,opening[0].teamBId);assert.equal(r[1].status,'Pasa a Segunda Chance');assert.deepEqual(r.map(x=>x.position),Array.from({length:16},(_,i)=>i+1));assert.ok(r.every((x,i)=>!i||r[i-1].score>=x.score));
 const second=ms.filter(m=>m.competition==='segunda');assert.deepEqual(second.flatMap(m=>[m.teamAId,m.teamBId]),ranked(opening.map(m=>ms.find(x=>x.id===m.id)),true).map(x=>x.id));assert.equal(r[1].next.competition,'segunda');
 second.forEach((m,i)=>{ms=recordFinal(ms,m.id,{a:2100+i,b:1900-i});});const s=standings(ms,'segunda',3);assert.equal(s.length,8);assert.ok(s.every((x,i)=>!i||s[i-1].score>=x.score));assert.equal(standings(ms,'principal',4)[1].score,2800);assert.equal(standings(ms,'principal').length,16);assert.equal(standings(ms,'segunda').length,8);
});
import {recordFinal,openingGroups,totals} from '../src/tournament.ts';
test('planilla final: torneo completo y distribución por destino',()=>{
 let ms=startTournament(teams(16));const initial=[...ms];
 initial.forEach((m,i)=>{ms=recordFinal(ms,m.id,i===0?{a:3000,b:2900}:{a:2000+i,b:-100+i});});
 const g=openingGroups(ms);assert.equal(g.principal.length,8);assert.equal(g.segunda.length,8);assert.equal(g.pending.length,0);assert.equal(g.segunda[0].position,2);assert.equal(g.segunda[0].id,initial[0].teamBId);assert.throws(()=>recordFinal(ms,initial[0].id,{a:1,b:2}));
 for(let stage=3;stage>=1;stage--)for(const m of ms.filter(x=>x.stage===stage))ms=recordFinal(ms,m.id,{a:1700,b:2000});
 assert.equal(ms.length,22);assert.ok(ms.every(outcome));assert.ok(podium(ms,'principal'));assert.ok(podium(ms,'segunda'));
});
test('planilla final: corrección, empate, negativos y pendientes',()=>{
 let ms=startTournament(teams(16));const id=ms[0].id;assert.throws(()=>recordFinal(ms,id,{a:5,b:5}));assert.throws(()=>recordFinal(ms,id,{a:1.1,b:5}));assert.equal(outcome(recordFinal(ms,id,{a:-100,b:-200})[0]).winnerId,ms[0].teamAId);ms=recordFinal(ms,id,{a:2000,b:-200});assert.deepEqual(totals(ms[0]),{a:2000,b:-200});assert.equal(standings(ms,'principal',4)[0].id,ms[0].teamAId);assert.equal(outcome(recordFinal(ms,id,{a:100,b:200})[0]).winnerId,ms[0].teamBId);ms=recordFinal(ms,id,{a:100,b:2000});assert.equal(outcome(ms[0]).winnerId,ms[0].teamBId);assert.equal(openingGroups(ms).pending.length,14);
});

import {integerDraft,parseInteger} from '../src/tournament.ts';
test('entrada entera estricta: escritura y pegado',()=>{
 for(const v of ['','-','0','123','-123','0005'])assert.equal(integerDraft(v),true,v);
 for(const v of ['abc','1a2','1e3','1.5','1,5','+1','--1','1-2',' 1','1 ','1\n','1\t','１２','−2','Infinity','<script>','1/2']){assert.equal(integerDraft(v),false,v);assert.equal(parseInteger(v),undefined,v);}
 for(const v of ['','-','999999999999999999999'])assert.equal(parseInteger(v),undefined,v);
 assert.equal(parseInteger('0'),0);assert.equal(parseInteger('-100000'),-100000);assert.equal(parseInteger('100000'),100000);assert.equal(parseInteger('100001'),100001);assert.equal(parseInteger('-100001'),-100001);
});
test('temporizador: enteros positivos en rango, sin coerción',()=>{
 for(const v of ['','0','-1','121','1.5','1e2','30 min',' 30'])assert.equal(parseInteger(v,1,120),undefined,v);
 assert.equal(integerDraft('-',false),false);assert.equal(parseInteger('1',1,120),1);assert.equal(parseInteger('120',1,120),120);
});
test('motor rechaza entradas no enteras aunque se evada la interfaz',()=>{
 const ms=startTournament(teams(16)),id=ms[0].id;
 for(const a of ['123','abc',NaN,Infinity,1.5,Number.MAX_SAFE_INTEGER+1,Number.MIN_SAFE_INTEGER-1,null,undefined])assert.throws(()=>recordFinal(ms,id,{a,b:0}));
});

import {reviseFinal} from '../src/tournament.ts';
test('corrección histórica conserva cruces compatibles y no modifica originales',()=>{
 let ms=startTournament(teams(16));for(const [i,m] of ms.entries())ms=recordFinal(ms,m.id,{a:3000-i*100,b:1000-i*10});
 const first=ms[0];const q=ms.find(m=>m.stage===3&&m.competition==='principal');ms=recordFinal(ms,q.id,{a:2000,b:1000});
 const snap=JSON.stringify(ms);const r=reviseFinal(ms,first.id,{a:3001,b:1000});assert.equal(JSON.stringify(ms),snap);assert.equal(r.invalidated.length,0);assert.equal(r.changedFixtures,0);assert.deepEqual(totals(r.matches.find(m=>m.id===q.id)),{a:2000,b:1000});
 const changed=reviseFinal(ms,first.id,{a:900,b:2000});assert.ok(changed.changedFixtures>0);assert.ok(changed.invalidated.some(m=>m.id===q.id));assert.equal(openingGroups(changed.matches).segunda.some(x=>x.id===first.teamAId),true);assert.equal(openingGroups(changed.matches).principal.some(x=>x.id===first.teamBId),true);
});
test('edición de final terminada recalcula podio y conserva otras mesas',()=>{
 let ms=startTournament(teams(16));for(let stage=4;stage>=1;stage--)for(const m of ms.filter(m=>m.stage===stage))ms=recordFinal(ms,m.id,{a:2000,b:1000});
 const final=ms.find(m=>m.stage===1&&m.competition==='segunda');const r=reviseFinal(ms,final.id,{a:-5,b:2000});assert.equal(podium(r.matches,'segunda').first,final.teamBId);assert.deepEqual(podium(r.matches,'principal'),podium(ms,'principal'));assert.equal(r.invalidated.length,0);assert.throws(()=>reviseFinal(ms,final.id,{a:5,b:5}));
});
test('reordenamiento invierte A/B y conserva el resultado de los mismos rivales',()=>{
 let ms=startTournament(teams(16));for(const [i,m] of ms.entries())ms=recordFinal(ms,m.id,{a:3000-i*100,b:1000-i*10});
 const first=ms[0],q=ms.find(m=>m.stage===3&&m.competition==='principal');ms=recordFinal(ms,q.id,{a:2300,b:1400});
 const r=reviseFinal(ms,first.id,{a:2850,b:1000});const updated=r.matches.find(m=>m.id===q.id);assert.equal(updated.teamAId,q.teamBId);assert.equal(updated.teamBId,q.teamAId);assert.deepEqual(totals(updated),{a:1400,b:2300});assert.equal(r.invalidated.length,0);assert.ok(r.changedFixtures>0);
});
test('sin mínimo obligatorio y cruces independientes por puntaje real, no orden de carga',()=>{
 let ms=startTournament(teams(16));const first=[...ms];
 for(const score of [{a:100,b:40},{a:1999,b:1900}])assert.ok(outcome(recordFinal(ms,first[0].id,score)[0]));assert.throws(()=>recordFinal(ms,first[0].id,{a:2000,b:2000}));
 const w=[2300,3100,2000,2900,2500,2800,2200,2600],l=[400,1000,700,1800,900,1500,600,1200];
 for(const i of [5,2,7,1,6,0,4,3])ms=recordFinal(ms,first[i].id,{a:w[i],b:l[i]});
 const ids=(c,stage)=>ms.filter(m=>m.competition===c&&m.stage===stage).flatMap(m=>[m.teamAId,m.teamBId]);
 assert.deepEqual(ids('principal',3),[1,3,5,7,4,0,6,2].map(i=>first[i].teamAId));
 assert.deepEqual(ids('segunda',3),[3,5,7,1,4,2,6,0].map(i=>first[i].teamBId));
 for(const c of ['principal','segunda']){const q=ms.filter(m=>m.stage===3&&m.competition===c);for(const i of [2,0,3,1])ms=recordFinal(ms,q[i].id,{a:[2200,3000,2100,2800][i],b:100});if(c==='segunda'){for(const cup of ['principal','segunda']){const x=ms.filter(m=>m.stage===3&&m.competition===cup);assert.deepEqual(ids(cup,2),[...x].sort((a,b)=>accumulated(ms,b.teamAId,3)-accumulated(ms,a.teamAId,3)||a.teamAId.localeCompare(b.teamAId)).map(m=>m.teamAId));}}}
 assert.deepEqual(reviseFinal(ms,first[0].id,{a:100,b:40}).after,{a:100,b:40});
});

test('acumulado decide cruces, no supervivencia; incluye primera ronda en segunda chance',()=>{let ms=startTournament(teams(16));const first=[...ms];first.forEach((m,i)=>{ms=recordFinal(ms,m.id,{a:8000-i*800,b:7000-i*800})});const q=ms.filter(m=>m.stage===3);q.forEach((m,i)=>{ms=recordFinal(ms,m.id,{a:2000+i*100,b:1900+i*100})});const principal=q.filter(m=>m.competition==='principal');assert.equal(ms.find(m=>m.stage===2&&m.competition==='principal').teamAId,principal[0].teamAId);const loser=principal[0].teamBId;const row=liveStandings(ms).find(r=>r.id===loser);assert.equal(row.status,'Eliminada');assert.equal(row.score,9100);assert.equal(liveStandings(ms).length,16);const second=q.find(m=>m.competition==='segunda');assert.equal(accumulated(ms,second.teamAId),9400);});

test('planillas finales: recorrido completo y podios para 8, 16 y 32 parejas',()=>{for(const n of [8,16,32]){let ms=startTournament(teams(n));for(let stage=Math.log2(n);stage>=1;stage--)for(const m of ms.filter(x=>x.stage===stage))ms=recordFinal(ms,m.id,{a:2200,b:-100});assert.equal(ms.length,n+n/2-2);assert.ok(ms.every(outcome));const p=podium(ms,'principal'),s=podium(ms,'segunda');assert.equal(new Set([...Object.values(p),...Object.values(s)]).size,6);assert.equal(liveStandings(ms).length,n);}});
test('corrección no duplica acumulado y mantiene pendientes sin puesto',()=>{let ms=startTournament(teams(8));const m=ms[0];assert.ok(liveStandings(ms).every(r=>r.awaitingOpening&&r.position===undefined));ms=recordFinal(ms,m.id,{a:2200,b:-100});let r=liveStandings(ms);assert.equal(r[0].id,m.teamAId);assert.equal(r[1].id,m.teamBId);assert.equal(r[1].score,-100);assert.equal(r[2].position,undefined);const fixed=reviseFinal(ms,m.id,{a:2500,b:-50}).matches;assert.equal(accumulated(fixed,m.teamAId),2500);assert.equal(accumulated(fixed,m.teamBId),-50);assert.equal(liveStandings(fixed).filter(r=>r.awaitingOpening).length,6);assert.equal(accumulated(ms,m.teamAId),2200);});

import {roundResults} from '../src/tournament.ts';
for (const n of [8,16,32]) test(`historial de resultados por copa y ronda: ${n} parejas`, () => {
  let ms = startTournament(teams(n));
  const opening = Math.log2(n);
  const snapshots = new Map();
  for (let stage = opening; stage >= 1; stage--) {
    const fixtures = ms.filter(m => m.stage === stage);
    for (const cup of ['principal','segunda']) {
      const pending = roundResults(ms,cup,stage);
      assert.ok(pending.every(r => r.score === undefined && r.position === undefined));
    }
    fixtures.forEach((m,i) => {
      ms = recordFinal(ms,m.id,{a:900+i*5,b:-50+i});
    });
    for (const cup of ['principal','segunda']) {
      const rows = roundResults(ms,cup,stage);
      const group = fixtures.filter(m => m.competition === cup);
      assert.equal(rows.length,2*group.length);
      assert.ok(rows.every((r,i) => r.position === i+1 && r.finished));
      assert.ok(rows.every((r,i) => !i || rows[i-1].score >= r.score));
      for (const m of group) {
        const a = rows.find(r => r.id === m.teamAId), b = rows.find(r => r.id === m.teamBId);
        assert.equal(a.rivalId,b.id); assert.equal(b.rivalId,a.id);
        assert.ok(a.status.startsWith(stage === 1 ? 'Campeones' : 'Clasifica'));
        assert.ok(b.status.startsWith(stage === 1 ? 'Subcampeones' : stage === opening ? 'Pasa a Segunda Chance' : 'Eliminada en '));
        assert.equal(a.accumulated,accumulated(ms,a.id,stage));
        assert.equal(b.accumulated,accumulated(ms,b.id,stage));
      }
      // The next-round fixture is allowed to change, but displayed data is frozen.
      snapshots.set(`${cup}:${stage}`,rows.map(({next,opponentId,...r})=>r));
    }
  }
  for (const [key,expected] of snapshots) {
    const [cup,stage] = key.split(':');
    assert.deepEqual(roundResults(ms,cup,Number(stage)).map(({next,opponentId,...r})=>r),expected);
  }
  const q = ms.find(m => m.stage === opening-1 && m.competition === 'segunda');
  const sameWinner = reviseFinal(ms,q.id,{a:totals(q).a+1,b:totals(q).b}).matches;
  assert.equal(roundResults(sameWinner,'segunda',q.stage).find(r=>r.id===q.teamAId).score,totals(q).a+1);
});
test('resultados parciales: sin confundir cero con pendiente ni perder acumulado anterior',()=>{
  let ms = startTournament(teams(16));
  for (const m of [...ms]) ms=recordFinal(ms,m.id,{a:200,b:100});
  const q = ms.find(m=>m.stage===3 && m.competition==='segunda');
  ms=recordFinal(ms,q.id,{a:0,b:-2});
  const rows=roundResults(ms,'segunda',3);
  assert.equal(rows.find(r=>r.id===q.teamAId).score,0);
  assert.equal(rows.find(r=>r.id===q.teamAId).accumulated,100);
  assert.equal(rows.find(r=>r.id===q.teamBId).accumulated,98);
  assert.ok(rows.filter(r=>!r.finished).every(r=>r.position===undefined && r.score===undefined && r.accumulated===100));
});

