// Full legal games: difficulty comparison and real reward settlement.
import assert from 'node:assert/strict';
import {registerPlayer} from './player-account.mjs';
import {accountRequest} from './player-service.mjs';
import {verifyCpuReplay,PROOF_VERSION} from './friend-cpu-replay.mjs';
import {engine,playCpuFixture} from './friend-cpu-fixture.test.mjs';
const now=100000,players=[];
const registration=await registerPlayer(players,'難易度試験','test password',now);
const db=new Map([['players-v2',players]]);
const storage={async transaction(fn){const copy=structuredClone(db);const result=await fn({get:async k=>structuredClone(copy.get(k)),put:async(k,v)=>copy.set(k,structuredClone(v))});db.clear();for(const [k,v] of copy)db.set(k,v);return result}};
const call=(action,input={},at=now)=>accountRequest(storage,action,input,at,registration.session);
let at=now,balance=0;
for(const [difficulty,reward] of [['NORMAL',1],['HARD',3],['GAMER',5]]){
 let winner=null;let playerWins=0;const samples=[];
 // Identical opponent policy and starting seeds for the three difficulty levels.
 for(const seed of [1,2,3,4,5,6]){
  const ticket={version:PROOF_VERSION,difficulty,seed};
  const start=performance.now(),proof=playCpuFixture(ticket,{playerDifficulty:'HARD'});
  samples.push({seed,playerWon:proof.verdict.won,events:proof.events.length,elapsedMs:Math.round(performance.now()-start),...proof.stats});
  if(proof.verdict.won){playerWins++;winner??={ticket,...proof}}
 }
 console.log(JSON.stringify({test:'difficulty_sample',difficulty,playerPolicy:'HARD',games:samples.length,cpuWins:samples.length-playerWins,playerWins,samples}));
 if(difficulty!=='NORMAL'){
  const varied=[];
  for(let seed=7;seed<=18;seed++){
   const ticket={version:PROOF_VERSION,difficulty,seed};
   const proof=playCpuFixture(ticket,{playerDifficulty:'HARD',playerSeed:888+seed,playerSide:seed%2?'white':'black',playerUnit:['KING','KNIGHT','EMPEROR'][(seed-7)%3]});
   varied.push({seed,playerWon:proof.verdict.won,...proof.stats});
   if(proof.verdict.won)winner??={ticket,...proof};
  }
  console.log(JSON.stringify({test:'difficulty_varied',difficulty,games:varied.length,cpuWins:varied.filter(x=>!x.playerWon).length,cpuCoreLosses:varied.reduce((n,x)=>n+2-x.cpuCores,0),playerCoreLosses:varied.reduce((n,x)=>n+2-x.playerCores,0),samples:varied}));
 }
 // Stronger test player and alternate setups are used ONLY to find a real legal winning proof.
 // A loss in the comparison sample must not count as an implementation failure.
 for(let seed=1;!winner&&seed<=24;seed++){
  const ticket={version:PROOF_VERSION,difficulty,seed};
  const proof=playCpuFixture(ticket,{playerDifficulty:'GAMER',playerSeed:888+seed,playerSide:seed%2?'white':'black',playerUnit:['KING','KNIGHT','EMPEROR'][(seed-1)%3]});
  if(proof.verdict.won)winner={ticket,...proof};
 }
 assert.ok(winner,'No legal winning proof found for '+difficulty);
 const issued=await call('cpuTicket',{difficulty},at);
 assert.equal(issued.status,200);
 // Test storage only: production ticket seed remains random and client cannot set it.
 db.get('players-v2')[0].cpuTicket.seed=winner.ticket.seed;
 const id=issued.body.ticket.id;at+=winner.verdict.elapsed+1000;
 const ctx=await call('cpuProofContext',{id},at);
 assert.equal(ctx.status,200);
 const start=performance.now(),verdict=verifyCpuReplay(engine,ctx.body.ticket,winner.events);
 const replayMs=Math.round(performance.now()-start);
 assert.equal(verdict.verified,true);assert.equal(verdict.won,true);
 const result=await call('cpuProofSettle',{id,lease:ctx.body.lease,verdict},at+1);
 assert.equal(result.status,200);assert.equal(result.body.receipt.awarded,reward);
 balance+=reward;assert.equal(result.body.receipt.chips,balance);
 const repeated=await call('cpuProofContext',{id},at+2);
 assert.equal(repeated.body.receipt.chips,balance);
 const p=(await call('profile',{},at+3)).body.player;
 assert.equal(p.chips,balance);assert.equal(p.wins,0);assert.equal(p.losses,0);
 console.log(JSON.stringify({test:'verified_cpu_reward',difficulty,awarded:reward,balance,replayMs,proofBytes:Buffer.byteLength(JSON.stringify(winner.events)),events:winner.events.length,gameMs:verdict.elapsed}));
 at+=2000;
}
assert.equal(balance,9);
console.log('All three difficulty rewards verified using complete legal wins; no ranking impact');
