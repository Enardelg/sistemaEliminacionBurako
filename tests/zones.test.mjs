import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createZones,saveZoneScore,saveTie,qualifyingRank,finalists,finalRank,champions,pendingTies,podiumZones,general,addEmergencyZone,emergencyMode,totalMatches,interzoneRank,matchFinalRank,finalScope,rowsFor,activeZoneRound,canEnterZoneScore} from '../src/zones.ts';
const teams=Array.from({length:20},(_,i)=>({id:'p'+i,name:'Pareja '+i,players:['A'+i,'B'+i]}));
const byZone=(s,z)=>s.matches.filter(m=>m.zone===z.id&&m.round<4);
function regular(s,fn){for(const m of s.matches.filter(x=>x.round<4))s=saveZoneScore(s,m.id,fn(m,s));return s}
function normal(s){return regular(s,(m,s)=>{const z=s.zones.find(z=>z.id===m.zone);return {a:400-z.teamIds.indexOf(m.a)*100,b:400-z.teamIds.indexOf(m.b)*100}})}
test('cinco zonas, 30 partidos todos contra todos, sin repetir rival ni mesa simultánea',()=>{
 const s=createZones(teams);assert.equal(s.zones.length,5);assert.equal(s.matches.length,30);
 assert.equal(new Set(s.zones.flatMap(z=>z.teamIds)).size,20);
 for(const z of s.zones){const ms=byZone(s,z);assert.equal(ms.length,6);assert.equal(new Set(ms.map(m=>[m.a,m.b].sort().join('/'))).size,6);for(const id of z.teamIds)assert.equal(ms.filter(m=>m.a===id||m.b===id).length,3)}
 for(const r of [1,2,3]){const ms=s.matches.filter(m=>m.round===r);assert.equal(new Set(ms.flatMap(m=>[m.a,m.b])).size,20);assert.equal(new Set(ms.map(m=>m.table)).size,10)}
 assert.throws(()=>createZones(teams.slice(1)));
});
test('clasificación por puntos y no victorias; finalistas no antes de tres partidos',()=>{
 let s=createZones(teams),z=s.zones[0];assert.equal(finalists(s,z),undefined);
 const top=z.teamIds[0], rival=z.teamIds[1];for(const m of byZone(s,z)){const score=id=>id===top?300:id===rival?250:100;s=saveZoneScore(s,m.id,{a:score(m.a),b:score(m.b)})}
 assert.deepEqual(finalists(s,z),[top,rival]);assert.equal(qualifyingRank(s,z).rows[0].points,900);
});
test('35 partidos; gana la final aunque tenga menor acumulado; podio solo de campeones',()=>{
 let s=normal(createZones(teams));assert.equal(s.matches.length,35);
 for(const [i,z] of s.zones.entries()){
  const m=s.matches.find(m=>m.zone===z.id&&m.round===4);s=saveZoneScore(s,m.id,{a:100,b:200+i*10});
  const rank=finalRank(s,z);assert.equal(rank.rows[0].id,m.b);assert.ok(rank.rows[0].points<rank.rows[1].points);
  assert.equal(champions(s).find(c=>c.zone===z.id).points,1100+i*10);
 }
 assert.equal(champions(s).length,5);assert.equal(podiumZones(s).length,3);assert.deepEqual(podiumZones(s).map(r=>r.points),[1140,1130,1120]);
 assert.ok(podiumZones(s).every(r=>champions(s).some(c=>c.id===r.id)));
});
test('empate de final con acumulados distintos exige mano extra, incluso si el mejor partido es distinto',()=>{
 let s=normal(createZones(teams));const z=s.zones[0],m=s.matches.find(m=>m.zone===z.id&&m.round===4);
 s=saveZoneScore(s,m.id,{a:500,b:500});
 assert.equal(champions(s).length,0);assert.equal(finalRank(s,z).rows[0].position,1);assert.equal(finalRank(s,z).rows[1].position,1);
 let g=pendingTies(s).find(g=>g.scope==='A:final');assert.ok(g);
 s=saveTie(s,g,{[m.a]:50,[m.b]:50});g=pendingTies(s).find(g=>g.scope==='A:final');assert.ok(g);
 s=saveTie(s,g,{[m.a]:-10,[m.b]:0});assert.equal(champions(s)[0].id,m.b);assert.equal(champions(s)[0].points,1400);
});
test('final con negativos: mayor resultado gana, y una corrección cambia al representante',()=>{
 let s=normal(createZones(teams));const z=s.zones[0],m=s.matches.find(m=>m.zone===z.id&&m.round===4);
 s=saveZoneScore(s,m.id,{a:-200,b:-100});assert.equal(champions(s)[0].id,m.b);
 s=saveZoneScore(s,m.id,{a:50,b:-100});assert.equal(champions(s)[0].id,m.a);
 s=saveZoneScore(s,m.id,{a:0,b:0});assert.equal(champions(s).length,0);assert.ok(pendingTies(s).some(g=>g.scope==='A:final'));
});
test('empate de acumulado se resuelve por mejor puntaje individual',()=>{
 let s=createZones(teams);const z=s.zones[0], [a,b,c,d]=z.teamIds;
 const points={[a]:[300,0,0],[b]:[100,100,100],[c]:[50,50,50],[d]:[20,20,20]};
 for(const m of byZone(s,z))s=saveZoneScore(s,m.id,{a:points[m.a][m.round-1],b:points[m.b][m.round-1]});
 const rows=qualifyingRank(s,z).rows;assert.equal(rows[0].id,a);assert.equal(rows[1].id,b);assert.equal(rows[0].points,rows[1].points);assert.equal(rows[0].best,300);
});
test('empate múltiple en corte exige mano adicional y admite empate repetido sin sumar puntos',()=>{
 let s=createZones(teams),z=s.zones[0];for(const m of byZone(s,z))s=saveZoneScore(s,m.id,{a:100,b:100});
 assert.equal(finalists(s,z),undefined);let g=pendingTies(s).find(g=>g.scope==='A:clasificacion');assert.equal(g.ids.length,4);
 s=saveTie(s,g,Object.fromEntries(g.ids.map((id,i)=>[id,[50,40,40,0][i]])));g=pendingTies(s).find(g=>g.scope==='A:clasificacion');assert.equal(g.ids.length,2);
 const winner=g.ids[0];s=saveTie(s,g,{[winner]:1,[g.ids[1]]:0});assert.ok(finalists(s,z).includes(winner));assert.equal(qualifyingRank(s,z).rows[0].points,300);
});
test('desempate final mantiene acumulado y define campeón',()=>{
 let s=createZones(teams),z=s.zones[0];const [a,b,c,d]=z.teamIds;const p={[a]:100,[b]:100,[c]:20,[d]:10};for(const m of byZone(s,z))s=saveZoneScore(s,m.id,{a:p[m.a],b:p[m.b]});const m=s.matches.find(m=>m.zone===z.id&&m.round===4);s=saveZoneScore(s,m.id,{a:50,b:50});assert.equal(champions(s).length,0);const g=pendingTies(s).find(g=>g.scope==='A:final');s=saveTie(s,g,{[a]:30,[b]:40});assert.equal(champions(s)[0].id,b);assert.equal(champions(s)[0].points,350);
});
test('podio empatado se bloquea hasta mano extra y conserva totales',()=>{
 let s=normal(createZones(teams));for(const m of s.matches.filter(m=>m.round===4))s=saveZoneScore(s,m.id,{a:100,b:90});assert.equal(champions(s).length,5);assert.equal(podiumZones(s),undefined);const g=pendingTies(s).find(g=>g.scope==='podio');assert.equal(g.ids.length,5);s=saveTie(s,g,Object.fromEntries(g.ids.map((id,i)=>[id,50-i])));assert.deepEqual(podiumZones(s).map(r=>r.id),g.ids.slice(0,3));assert.ok(general(s).rows.every(r=>r.points===1300));
});
test('correcciones recalculan y preservan final compatible; invalidan final con nuevos rivales',()=>{
 let s=normal(createZones(teams)),z=s.zones[0],f=s.matches.find(m=>m.zone===z.id&&m.round===4);s=saveZoneScore(s,f.id,{a:100,b:200});const m=byZone(s,z).find(m=>m.a===f.a||m.b===f.a);let revised=saveZoneScore(s,m.id,{a:m.score.a+1,b:m.score.b});assert.deepEqual(revised.matches.find(m=>m.id===f.id).score,f.score??{a:100,b:200});
 const third=z.teamIds[2],x=byZone(s,z).find(m=>m.a===third||m.b===third);revised=saveZoneScore(s,x.id,{a:x.a===third?5000:x.score.a,b:x.b===third?5000:x.score.b});assert.ok(revised.matches.find(m=>m.id===f.id).a===third||revised.matches.find(m=>m.id===f.id).b===third);assert.equal(revised.matches.find(m=>m.id===f.id).score,undefined);assert.deepEqual(s.matches.find(m=>m.id===f.id).score,{a:100,b:200});
});
test('enteros negativos y empates válidos en clasificación; rechaza decimales',()=>{let s=createZones(teams),m=s.matches[0];assert.throws(()=>saveZoneScore(s,m.id,{a:1.5,b:0}));s=saveZoneScore(s,m.id,{a:-100,b:-100});assert.equal(s.matches.find(x=>x.id===m.id).score.a,-100)});


const extra=Array.from({length:4},(_,i)=>({id:'extra'+i,name:'Extra '+i,players:['X'+i,'Y'+i]}));
function emergencyScores(s,top=[600,500,400,300,200,100]){
 return regular(s,(m,s)=>{
  const z=s.zones.find(z=>z.id===m.zone),base=top[s.zones.indexOf(z)];
  return {a:base-z.teamIds.indexOf(m.a)*10,b:base-z.teamIds.indexOf(m.b)*10};
 });
}
test('agregar zona F conserva todas las parejas, mesas y puntajes previos sin reiniciar',()=>{
 let s=createZones(teams);const m=s.matches[0];s=saveZoneScore(s,m.id,{a:400,b:-100});
 const next=addEmergencyZone(s,extra);
 assert.ok(emergencyMode(next));assert.equal(totalMatches(next),39);assert.equal(next.matches.length,36);
 assert.deepEqual(next.zones.slice(0,5),s.zones);assert.deepEqual(next.matches.slice(0,30),s.matches);
 assert.equal(new Set(next.zones.flatMap(z=>z.teamIds)).size,24);
 assert.throws(()=>addEmergencyZone(next,extra));assert.throws(()=>addEmergencyZone(s,extra.slice(1)));
 assert.throws(()=>addEmergencyZone(s,[...extra.slice(0,3),teams[0]]));
 assert.equal(createZones([...teams,...extra]).zones.length,6);
});
test('emergencia: clasifica un campeón por zona y cruza seis por puntaje, incluyendo zona F',()=>{
 // F puede ser el primer campeón y no se fuerza al sexto lugar.
 let s=emergencyScores(addEmergencyZone(createZones(teams),extra),[500,400,300,200,100,600]);
 assert.equal(champions(s).length,6);assert.equal(s.matches.length,39);
 const seed=interzoneRank(s).rows.map(r=>r.id);
 assert.equal(seed[0],s.zones[5].teamIds[0]);
 const finals=s.matches.filter(m=>m.round===4);
 assert.deepEqual(finals.map(m=>[m.a,m.b]),[[seed[0],seed[1]],[seed[2],seed[3]],[seed[4],seed[5]]]);
 assert.equal(finals[0].zone,'F');assert.equal(finals[0].zoneB,'A');
 assert.equal(podiumZones(s),undefined);
 const points=[{a:1200,b:1100},{a:1000,b:900},{a:1500,b:1400}];
 finals.forEach((m,i)=>{s=saveZoneScore(s,m.id,points[i])});
 const pod=podiumZones(s);assert.equal(pod.length,3);
 // Segundo y tercero pueden salir de cualquier mesa, gane o pierda la pareja.
 assert.deepEqual(pod.map(r=>r.id),[seed[4],seed[5],seed[0]]);
 assert.deepEqual(pod.map(r=>r.scores[3]),[1500,1400,1200]);
 assert.equal(general(s).rows.length,6);
 assert.deepEqual(general(s).rows.map(r=>r.scores[3]),[1500,1400,1200,1100,1000,900]);
 assert.equal(rowsFor(s,s.zones[0],4).find(r=>r.id===seed[1]).scores[3],1100);
});
test('emergencia reemplaza finales normales pendientes pero protege las ya disputadas',()=>{
 let s=normal(createZones(teams));assert.equal(s.matches.length,35);
 const next=addEmergencyZone(s,extra);assert.equal(next.matches.length,36);assert.equal(next.matches.filter(m=>m.round===4).length,0);
 const m=s.matches.find(m=>m.round===4);s=saveZoneScore(s,m.id,{a:100,b:200});
 assert.throws(()=>addEmergencyZone(s,extra),/final de zona/);
});
test('emergencia: empate por primer lugar de zona exige mano extra',()=>{
 let s=addEmergencyZone(createZones(teams),extra),z=s.zones[0];
 for(const m of byZone(s,z))s=saveZoneScore(s,m.id,{a:100,b:100});
 assert.equal(finalists(s,z),undefined);
 const g=pendingTies(s).find(g=>g.scope==='A:clasificacion');
 s=saveTie(s,g,Object.fromEntries(g.ids.map((id,i)=>[id,10-i])));
 assert.equal(finalists(s,z).length,1);assert.equal(champions(s)[0].id,g.ids[0]);assert.equal(champions(s)[0].points,300);
});
test('emergencia: empate interzonal bloquea cruces hasta resolución',()=>{
 let s=emergencyScores(addEmergencyZone(createZones(teams),extra),[600,600,400,300,200,100]);
 assert.equal(s.matches.filter(m=>m.round===4).length,0);
 const g=pendingTies(s).find(g=>g.scope==='interzonas');assert.ok(g);
 s=saveTie(s,g,{[g.ids[0]]:1,[g.ids[1]]:0});
 assert.equal(s.matches.filter(m=>m.round===4).length,3);
});
test('emergencia: empate entre distintas mesas solo se resuelve para el podio general',()=>{
 let s=emergencyScores(addEmergencyZone(createZones(teams),extra));
 const [m,n,p]=s.matches.filter(m=>m.round===4);
 s=saveZoneScore(s,m.id,{a:100,b:90});
 assert.equal(general(s).rows.length,2);assert.equal(podiumZones(s),undefined);
 s=saveZoneScore(s,n.id,{a:100,b:70});
 s=saveZoneScore(s,p.id,{a:0,b:0});
 const g=pendingTies(s).find(g=>g.scope==='podio:interzonal');assert.ok(g);
 assert.ok(g.ids.includes(m.a)&&g.ids.includes(n.a));
 assert.equal(podiumZones(s),undefined);
 assert.ok(!pendingTies(s).some(g=>g.scope===finalScope(p)));
 s=saveTie(s,g,{[m.a]:-10,[n.a]:0});
 assert.deepEqual(podiumZones(s).map(r=>r.id),[n.a,m.a,m.b]);
 assert.deepEqual(podiumZones(s).map(r=>r.scores[3]),[100,100,90]);
 assert.equal(general(s).rows.filter(r=>r.scores[3]===0).every(r=>r.position===5),true);
});
test('emergencia: empate en una misma mesa entre dos candidatos al podio no elimina ninguno',()=>{
 let s=emergencyScores(addEmergencyZone(createZones(teams),extra));
 const [m,n,p]=s.matches.filter(m=>m.round===4);
 s=saveZoneScore(s,m.id,{a:100,b:100});
 s=saveZoneScore(s,n.id,{a:90,b:80});
 s=saveZoneScore(s,p.id,{a:-10,b:-20});
 const g=pendingTies(s).find(g=>g.scope==='podio:interzonal');
 assert.deepEqual(new Set(g.ids),new Set([m.a,m.b]));
 s=saveTie(s,g,{[m.a]:10,[m.b]:20});
 assert.deepEqual(podiumZones(s).map(r=>r.id),[m.b,m.a,n.a]);
});
test('emergencia: corregir clasificatoria elimina final incompatible y sus desempates',()=>{
 let s=emergencyScores(addEmergencyZone(createZones(teams),extra));
 const finals=s.matches.filter(m=>m.round===4),m=finals[0];
 s=saveZoneScore(s,m.id,{a:100,b:100});
 s=saveZoneScore(s,finals[1].id,{a:80,b:70});s=saveZoneScore(s,finals[2].id,{a:60,b:50});
 const g=pendingTies(s).find(g=>g.scope==='podio:interzonal');s=saveTie(s,g,{[m.a]:10,[m.b]:0});
 const z=s.zones.find(z=>z.id===m.zone),rival=z.teamIds[1],x=byZone(s,z).find(m=>m.a===rival||m.b===rival);
 s=saveZoneScore(s,x.id,{a:x.a===rival?9000:x.score.a,b:x.b===rival?9000:x.score.b});
 assert.ok(s.matches.filter(m=>m.round===4).some(m=>m.a===rival||m.b===rival));
 assert.ok(!s.matches.some(m=>m.round===4&&(m.a===rival||m.b===rival)&&m.score));
 assert.ok(!s.ties.some(t=>t.scope===g.scope));
});

test('emergencia en ronda 3: conserva 25 resultados y no bloquea A–E por los pendientes de F',()=>{
 let s=createZones(teams);
 const preliminary=s.matches.filter(m=>m.round<=2);
 for(const m of preliminary)s=saveZoneScore(s,m.id,{a:400,b:100});
 for(const m of s.matches.filter(m=>m.round===3).slice(0,5))s=saveZoneScore(s,m.id,{a:400,b:100});
 const old=s;
 s=addEmergencyZone(s,extra);
 assert.equal(s.matches.filter(m=>m.score).length,25);
 assert.deepEqual(s.matches.filter(m=>m.zone!=='F'),old.matches.filter(m=>m.round<4));
 assert.equal(activeZoneRound(s),3);assert.equal(activeZoneRound(s,'F'),1);
 const pending=s.matches.find(m=>m.zone!=='F'&&m.round===3&&!m.score);
 const f2=s.matches.find(m=>m.zone==='F'&&m.round===2);
 assert.equal(canEnterZoneScore(s,pending),true);assert.equal(canEnterZoneScore(s,f2),false);
 assert.throws(()=>saveZoneScore(s,f2.id,{a:20,b:10}),/rondas anteriores/);
 s=saveZoneScore(s,pending.id,{a:200,b:100});
 assert.equal(s.matches.filter(m=>m.score).length,26);
 for(const m of s.matches.filter(m=>m.zone==='F'&&m.round===1))s=saveZoneScore(s,m.id,{a:30,b:20});
 assert.equal(activeZoneRound(s,'F'),2);assert.equal(canEnterZoneScore(s,f2),true);
 assert.equal(s.matches.filter(m=>m.round===4).length,0);
});

test('emergencia: ranking ignora desempates del formato anterior y recalcula al corregir un resultado',()=>{
 let s=emergencyScores(addEmergencyZone(createZones(teams),extra));
 const [m,n,p]=s.matches.filter(m=>m.round===4);
 s=saveZoneScore(s,m.id,{a:100,b:90});s=saveZoneScore(s,n.id,{a:80,b:70});s=saveZoneScore(s,p.id,{a:100,b:50});
 s={...s,ties:[...s.ties,{scope:'podio',ids:[m.a,p.a],scores:{[m.a]:50,[p.a]:0}}]};
 assert.equal(podiumZones(s),undefined);
 s=saveZoneScore(s,p.id,{a:110,b:50});
 assert.deepEqual(podiumZones(s).map(r=>r.id),[p.a,m.a,m.b]);
});
