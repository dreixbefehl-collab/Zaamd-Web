import assert from 'node:assert/strict';
import {registerPlayer,monthlyChipCount} from './player-account.mjs';
import {accountRequest,DAILY_CPU_REQUESTS} from './player-service.mjs';
import {settleInterruptions} from './player-integration.mjs';
const now=100000,players=[],reg=await registerPlayer(players,'難易度試験','test password',now),db=new Map([['players-v2',players]]);
assert.ok(reg.session);
const storage={async transaction(fn){const copy=structuredClone(db);const r=await fn({get:async k=>structuredClone(copy.get(k)),put:async(k,v)=>copy.set(k,structuredClone(v))});db.clear();for(const [k,v] of copy)db.set(k,v);return r}};
const call=(action,input,at,options={lightCpu:true},session=reg.session)=>accountRequest(storage,action,input,at,session,options);
const issue=async(difficulty,at,options)=>{const r=await call('cpuTicket',{difficulty},at,options);assert.equal(r.status,200);return r.body.ticket};
const clear=(ticket,at)=>call('cpuClear',{id:ticket.id},at);
const old=await issue('HARD',now+1000,{});
assert.equal(old.version,1);
assert.equal((await clear(old,now+5000)).body.error,'reward_disabled');
const legacy=await call('cpuProofContext',{id:old.id},now+5000);
assert.equal(legacy.status,200);
const paid=await call('cpuProofSettle',{id:old.id,lease:legacy.body.lease,verdict:{verified:true,won:true,difficulty:'HARD',elapsed:4000}},now+5001);
assert.equal(paid.body.receipt.awarded,3);
for(const [i,difficulty] of ['NORMAL','HARD','GAMER'].entries()){
 const at=now+10000+i*10000,t=await issue(difficulty,at);
 assert.equal(t.version,3);
 if(difficulty==='GAMER'){
  assert.equal((await clear(t,at+1)).body.error,'retry_later');
  assert.equal((await call('cpuProofContext',{id:t.id},at+4000)).body.error,'invalid_ticket');
  assert.equal((await call('cpuClear',{id:t.id},at+4000,{lightCpu:true},'0'.repeat(64))).status,401);
  db.set('cpu-reward-budget-v1',{day:0,requests:DAILY_CPU_REQUESTS});
  const r=await clear(t,at+4000);assert.equal(r.body.receipt.awarded,5);assert.equal(r.body.receipt.chips,12);
  assert.deepEqual((await clear(t,at+5000)).body.receipt,r.body.receipt);
 }else{
  assert.equal((await clear(t,at+4000)).body.error,'reward_disabled');
  const p=db.get('players-v2')[0],room={autoMatch:true,game:{},hostReady:true,guestReady:true,playerIds:{host:p.id},matchedAt:at+3000,interruptedCpu:{host:t.id}};
  assert.equal(settleInterruptions({a:room},[p],at+4000),true);
  assert.equal(room.interruptionRewards.host,2);assert.equal(settleInterruptions({a:room},[p],at+4001),false);
 }
}
const p=db.get('players-v2')[0];assert.equal(p.chips,12);assert.equal(p.wins,0);assert.equal(p.losses,0);assert.equal(monthlyChipCount(p,now+40000),12);
assert.equal((await call('cpuTicket',{difficulty:'GAMER'},now+50000)).status,429);
console.log('Light rewards: legacy 3 CHIP, NORMAL/HARD zero win and +2 interruptions, GAMER +5 once, authenticated, budget exhaustion does not block reserved settlement; no replay');
