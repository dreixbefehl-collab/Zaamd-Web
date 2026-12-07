import assert from 'node:assert/strict';
import {registerPlayer} from './player-account.mjs';
import {accountRequest} from './player-service.mjs';
import {engine,playCpuFixture} from './friend-cpu-fixture.test.mjs';
import {createCpuSession} from './friend-cpu.mjs';
import {gamerSafeFocus} from './friend-cpu-safefocus.mjs';
import {createGamerProofJob} from './friend-gamer-proof-job.mjs';
function memory(){
 const db=new Map();
 return {db,async get(k){return structuredClone(db.get(k))},async put(k,v){db.set(k,structuredClone(v))},async transaction(fn){const copy=new Map(db);const result=await fn({get:async k=>structuredClone(copy.get(k)),put:async(k,v)=>copy.set(k,structuredClone(v))});db.clear();for(const [k,v] of copy)db.set(k,v);return result}};
}
const now=100000,players=[],reg=await registerPlayer(players,'難易度試験','test password',now),store=memory();
assert.ok(reg.session,JSON.stringify(reg));await store.put('players-v2',players);
const call=(action,input,at,opts={gamerOnly:true})=>accountRequest(store,action,input,at,reg.session,opts);
for(const difficulty of ['NORMAL','HARD'])assert.equal((await call('cpuTicket',{difficulty},now+1000)).body.error,'reward_disabled');
const issued=await call('cpuTicket',{difficulty:'GAMER'},now+2000);
assert.equal(issued.status,200);assert.equal(issued.body.ticket.version,2);
// Unit-level integration at a deliberately reduced budget. Do not treat
// this as a result for full 120k production strength.
const gamerPolicy=b=>gamerSafeFocus(engine,b,{budget:12000}).move;
const cpuFactory=(...a)=>createCpuSession(...a,null,{gamerPolicy});
const playerFactory=(...a)=>createCpuSession(...a,null,{gamerPolicy:b=>gamerSafeFocus(engine,b,{budget:48000}).move});
let sample;
for(let seed=1;seed<=4;seed++){
 const ticket={...issued.body.ticket,seed};
 const proof=playCpuFixture(ticket,{playerDifficulty:'GAMER',playerSeed:888+seed,playerSide:seed%2?'white':'black',playerUnit:['KING','KNIGHT','EMPEROR'][(seed-1)%3],cpuFactory,playerFactory,verify:false});
 console.log(JSON.stringify({seed,won:proof.verdict.won,stats:proof.stats}));
 if(proof.verdict.won){sample={ticket,...proof};break}
}
assert.ok(sample,'No legal winning sample at reduced budget');
const records=await store.get('players-v2');records[0].cpuTicket.seed=sample.ticket.seed;await store.put('players-v2',records);
const at=now+2000+sample.verdict.elapsed+1000;
const auth=await call('cpuProofContext',{id:sample.ticket.id},at);
assert.equal(auth.status,200);
const proofStore=memory();let clock=at;
const job=()=>createGamerProofJob(proofStore,engine,gamerPolicy,()=>clock);
let state=await job().start(auth.body.ticket,sample.events);assert.ok(state.pending);
let slices=0;while(state.pending){assert.ok(++slices<=45);clock+=1000;state=await job().advance(auth.body.ticket)}
assert.equal(state.done,true);assert.equal(state.verdict.won,true);assert.equal(state.verdict.verified,true);
const paid=await call('cpuProofSettle',{id:sample.ticket.id,lease:auth.body.lease,verdict:state.verdict},clock);assert.equal(paid.status,200);assert.equal(paid.body.receipt.awarded,5);
const retry=await call('cpuProofContext',{id:sample.ticket.id},clock+1);assert.deepEqual(retry.body.receipt,paid.body.receipt);
const p=(await store.get('players-v2'))[0];assert.equal(p.chips,5);assert.equal(p.wins,0);assert.equal(p.losses,0);
console.log(JSON.stringify({test:'verified_gamer_reward',slices,awarded:5,balance:p.chips,budget:12000}));
