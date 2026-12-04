// Offline test only. Preserve HARD and the current GAMER as references.
// Use deterministic candidate/reply counts instead of device-dependent wall time.
import assert from 'node:assert/strict';
import {createCpuSession} from './friend-cpu.mjs';
import {PROOF_VERSION} from './friend-cpu-replay.mjs';
import {playCpuFixture} from './friend-cpu-fixture.test.mjs';
const source=createCpuSession.toString();
const start=source.indexOf(' function chooseBattle(b,at){'),end=source.indexOf(' function step(',start);
assert.ok(start>=0&&end>start);
const original=source.slice(start,end);
const replacement=mode=>`
 function chooseBattle(b,at){
  if(difficulty!=="GAMER")return baselineBattle(b,at);
  const side=b.turn,enemy=E.other(side),candidates=[];
  for(const a of E.legal(b)){
   const n=E.applyBattle(b,side,a,at,b.revision).state;
   if(!n)continue;
   if(n.result?.winner===side)return a;
   candidates.push({a,n,r:rank(n,side,true)});
  }
  candidates.sort((a,b)=>compare(b.r,a.r));
  if(!candidates.length)return null;
  const shortlist=candidates.slice(0,4);
  // Add HARD's highest-ranked legal action even when not in the GAMER shortlist.
  const hardBest=candidates.reduce((best,c)=>!best||compare(rank(c.n,side),rank(best.n,side))>0?c:best,null);
  if(!shortlist.includes(hardBest))shortlist.push(hardBest);
  const countCores=(s,who)=>s.cells.flat().filter(p=>p.k==="core_2"&&p.side===who).length;
  let chosen=null,best=null;
  for(const c of shortlist){
   let worst=[0,0,0,0];
   if(c.n.result)worst=[-1,0,0,0];
   else for(const reply of E.legal(c.n)){
    // Only replies capable of changing material/crowns or the round limit
    // need an exact transition for this defensive check.
    if(!["melee","shoot","burst","crush","move","merge","suppress","accelerate","revive","core_level"].includes(reply.kind)&&c.n.round<30)continue;
    const n=E.applyBattle(c.n,enemy,reply,c.n.startedAt,c.n.revision).state;
    if(!n)continue;
    const loss=n.result?.winner===enemy?-1:0;
    const crowns=-(n.score[enemy]-c.n.score[enemy]);
    const cores=countCores(n,side)-countCores(c.n,side);
    const pieces=n.cells.flat().filter(p=>p.side===side).reduce((v,p)=>v+material(p),0)-
      c.n.cells.flat().filter(p=>p.side===side).reduce((v,p)=>v+material(p),0);
    const score=[loss,crowns,cores,pieces];
    if(compare(score,worst)<0)worst=score;
    if(loss<0)break;
   }
   const key=${mode===1?'[c.r[0],worst[0],c.r[2],worst[1],worst[2],...c.r.slice(3)]':'[c.r[0],worst[0],c.r[2],worst[1],worst[2],worst[3],...c.r.slice(3)]'};
   if(!best||compare(key,best)>0){best=key;chosen=c.a}
  }
  return chosen??candidates[0].a;
 }
 `;
function factory(mode){
 return Function('return ('+source.slice(0,start)+original.replace('function chooseBattle','function baselineBattle')+replacement(mode)+source.slice(end)+')')();
}
const variants=[['HARD',createCpuSession,'HARD'],['GAMER_current',createCpuSession,'GAMER'],['GAMER_reply_crown',factory(1),'GAMER'],['GAMER_reply_material',factory(2),'GAMER']];
for(const [name,cpuFactory,difficulty] of variants){
 const results=[];
 for(const seed of [201,202,203,204,205,206,207,208,209,210,211,212]){
  const ticket={version:PROOF_VERSION,difficulty,seed};
  const start=performance.now();
  const proof=playCpuFixture(ticket,{cpuFactory,verify:cpuFactory===createCpuSession,playerDifficulty:'HARD',playerSeed:888+seed,playerSide:seed%2?'white':'black',playerUnit:['KING','KNIGHT','EMPEROR'][(seed-201)%3]});
  results.push({seed,won:!proof.verdict.won,...proof.stats,ms:Math.round(performance.now()-start)});
 }
 console.log(JSON.stringify({test:'gamer_reply_experiment',name,games:results.length,wins:results.filter(x=>x.won).length,ownCoreLosses:results.reduce((n,x)=>n+2-x.cpuCores,0),enemyCoreLosses:results.reduce((n,x)=>n+2-x.playerCores,0),totalMs:results.reduce((n,x)=>n+x.ms,0),results}));
}
console.log('Reply experiment complete; production rules and reward verification unchanged.');
