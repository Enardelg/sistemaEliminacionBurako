import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createZones,saveZoneScore,saveTie,qualifyingRank,finalists,finalRank,champions,pendingTies,podiumZones,general} from '../src/zones.ts';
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
