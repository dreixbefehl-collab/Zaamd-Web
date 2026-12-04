// Offline experiment only: compare priority orders, then validate on unused seeds.
// No production AI changes, no public routes, no chip awards.
import assert from 'node:assert/strict';
import {createCpuSession} from './friend-cpu.mjs';
import {PROOF_VERSION} from './friend-cpu-replay.mjs';
import {playCpuFixture} from './friend-cpu-fixture.test.mjs';
const source=createCpuSession.toString();
const marker='return [hard[0],-immediateLoss,hard[1],-maxCrownLoss,hard[2],-maxCoreLoss,-coreDanger,\n   ...hard.slice(3,7),corePressure,approach,...hard.slice(7)];';
assert.equal(source.split(marker).length,2);
const variants=[
 ['HARD',null],
 ['GAMER_current',null],
 ['HARD_plus_core_tiebreak','return [hard[0],-immediateLoss,...hard.slice(1,10),-maxCoreLoss,-coreDanger,corePressure,approach,...hard.slice(10)];'],
 ['HARD_plus_core_attack','return [hard[0],-immediateLoss,...hard.slice(1,7),corePressure,-maxCoreLoss,-coreDanger,approach,...hard.slice(7)];'],
 ['HARD_plus_core_defense','return [hard[0],-immediateLoss,hard[1],hard[2],-maxCoreLoss,...hard.slice(3,7),-coreDanger,corePressure,approach,...hard.slice(7)];'],
 ['HARD_plus_core_balance','return [hard[0],-immediateLoss,hard[1],hard[2],hard[3],hard[4],hard[5],hard[6],corePressure-maxCoreLoss*2-coreDanger,approach,...hard.slice(7)];']
];
function evaluate(name,replacement,seeds){
 const cpuFactory=replacement?Function('return ('+source.replace(marker,replacement)+')')():createCpuSession;
 const difficulty=name==='HARD'?'HARD':'GAMER';
 const results=[];
 for(const seed of seeds){
  const ticket={version:PROOF_VERSION,difficulty,seed};
  const start=performance.now();
  const proof=playCpuFixture(ticket,{cpuFactory,verify:!replacement,playerDifficulty:'HARD',playerSeed:888+seed,playerSide:seed%2?'white':'black',playerUnit:['KING','KNIGHT','EMPEROR'][(seed-1)%3]});
  results.push({seed,won:!proof.verdict.won,...proof.stats,ms:Math.round(performance.now()-start)});
 }
 return {name,games:results.length,wins:results.filter(x=>x.won).length,ownCoreLosses:results.reduce((n,x)=>n+2-x.cpuCores,0),enemyCoreLosses:results.reduce((n,x)=>n+2-x.playerCores,0),results};
}
const training=Array.from({length:18},(_,i)=>i+1);
const holdout=Array.from({length:18},(_,i)=>i+101);
const rows=variants.map(([name,replacement])=>evaluate(name,replacement,training));
for(const row of rows)console.log(JSON.stringify({test:'gamer_priority_training',...row}));
const better=(a,b)=>b.wins-a.wins||a.ownCoreLosses-b.ownCoreLosses||b.enemyCoreLosses-a.enemyCoreLosses;
const finalists=rows.filter(x=>x.name!=='HARD'&&x.name!=='GAMER_current').sort(better).slice(0,2).map(x=>x.name);
for(const [name,replacement] of variants.filter(([name])=>name==='HARD'||name==='GAMER_current'||finalists.includes(name))){
 console.log(JSON.stringify({test:'gamer_priority_holdout',...evaluate(name,replacement,holdout)}));
}
console.log('GAMER priority experiment completed; adoption requires reviewing both sets');
