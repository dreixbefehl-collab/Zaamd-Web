import assert from 'node:assert/strict';
import {registerPlayer} from './player-account.mjs';
import {accountRequest} from './player-service.mjs';
import {verifyCpuReplay,seededRandom} from './friend-cpu-replay.mjs';
import {createCpuSession} from './friend-cpu.mjs';
import {engine,winningFixture} from './friend-cpu-fixture.test.mjs';
const now=100000,players=[];
const registered=await registerPlayer(players,'統合試験','test password',now);
const session=registered.session;
const db=new Map([['players-v2',players]]);
const storage={async transaction(fn){const copy=structuredClone(db);const result=await fn({get:async k=>structuredClone(copy.get(k)),put:async(k,v)=>copy.set(k,structuredClone(v))});db.clear();for(const [k,v] of copy)db.set(k,v);return result}};
const call=(action,input={},at=now)=>accountRequest(storage,action,input,at,session);
const fixture=winningFixture('NORMAL',{timeoutRps:true,setupWaitMs:10*60_000,playerThinkMs:15000});
assert.ok(fixture.verdict.elapsed>=600000,'Long setup and real legal victory required');
console.log(JSON.stringify({test:'long_cpu_match',elapsedMs:fixture.verdict.elapsed,events:fixture.events.length,bytes:Buffer.byteLength(JSON.stringify(fixture.events))}));
const issued=await call('cpuTicket',{difficulty:fixture.ticket.difficulty});
assert.equal(issued.status,200);
// Test-only deterministic seed, not a client parameter or production API.
db.get('players-v2')[0].cpuTicket.seed=fixture.ticket.seed;
const id=issued.body.ticket.id,finish=now+fixture.verdict.elapsed+1000;
const ctx=await call('cpuProofContext',{id},finish);
assert.equal(ctx.status,200);
const verdict=verifyCpuReplay(engine,ctx.body.ticket,fixture.events);
assert.equal(verdict.verified,true);assert.equal(verdict.won,true);
const settled=await call('cpuProofSettle',{id,lease:ctx.body.lease,verdict},finish+1);
assert.equal(settled.status,200);assert.equal(settled.body.receipt.awarded,1);
assert.equal((await call('cpuProofContext',{id},finish+2)).body.receipt.chips,1);
const p=(await call('profile',{},finish+3)).body.player;
assert.equal(p.chips,1);assert.equal(p.wins,0);assert.equal(p.losses,0);
assert.equal((await call('exchangeIcon',{icon:'king'},finish+4)).body.error,'insufficient_chips');
console.log('Real legal CPU win after automatic RPS timeout -> replay -> authenticated account transaction -> persisted reward passed');

// A phone may deliver a CPU tick several seconds late. A genuine victory
// must still settle, but a proof that deliberately times out the CPU must not.
const slow=winningFixture('GAMER',{cpuTickDelayMs:4500});
assert.ok(slow.events.some((e,i)=>i>0&&e[1]==='step'&&e[0]-slow.events[i-1][0]>=4500));
const start=finish+5000;
const slowIssued=await call('cpuTicket',{difficulty:'GAMER'},start);
assert.equal(slowIssued.status,200);
db.get('players-v2')[0].cpuTicket.seed=slow.ticket.seed;
const slowId=slowIssued.body.ticket.id,slowFinish=start+slow.verdict.elapsed+1000;
const slowCtx=await call('cpuProofContext',{id:slowId},slowFinish);
assert.equal(slowCtx.status,200);
const slowVerdict=verifyCpuReplay(engine,slowCtx.body.ticket,slow.events);
assert.equal(slowVerdict.verified,true);assert.equal(slowVerdict.won,true);
const cpu=createCpuSession(engine,seededRandom(slow.ticket.seed),0,'GAMER',true);
let last=null,checked=false;
for(let i=0;i<slow.events.length;i++){
 const e=slow.events[i];
 const v=e[1]==='step'?cpu.step(e[0],e[2]):cpu.request(e[2],e[3],e[0]);
 if(v?.body?.game)last=v.body.game;
 const b=last?.battle;
 if(b&&!b.result&&b.turn===(last.white==='host'?'black':'white')){
  const skipped=[...slow.events.slice(0,i+1),[Math.max(b.deadline,e[0]+9000),'step',false]];
  assert.equal(verifyCpuReplay(engine,slow.ticket,skipped).reason,'missing_cpu_tick');
  checked=true;break;
 }
}
assert.ok(checked,'CPU starvation regression must exercise CPU turn');
const slowSettled=await call('cpuProofSettle',{id:slowId,lease:slowCtx.body.lease,verdict:slowVerdict},slowFinish+1);
assert.equal(slowSettled.status,200);
assert.equal(slowSettled.body.receipt.awarded,5);
assert.equal(slowSettled.body.receipt.chips,6);
assert.equal((await call('cpuProofContext',{id:slowId},slowFinish+2)).body.receipt.chips,6);
console.log(JSON.stringify({test:'delayed_gamer_win',awarded:5,events:slow.events.length,elapsedMs:slowVerdict.elapsed,cpuTickDelayMs:4500}));
