import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {battleRoyalRequest} from './api.mjs';
import {cards} from './cards-data.mjs';
import {cpuRunKey,previewCpuRunKey,ownerCpuPreviewRequest} from './cpu-service.mjs';
import {BR_BROADCAST_KEY} from './spectator-service.mjs';
import {ARENA_SLOT_KEY,activeArenaSlot,advanceArenaSlot} from '../arena-broadcast.mjs';
import {matchKey,FINISHED_RETENTION_MS,nextBattleRoyalDue,advanceDueBattleRoyal} from './pvp-service.mjs';
const draft={machine:'将',pilot:'bull',counts:[3,3,3],formCounts:[3,3,3]};
function fixture(broadcastEnabled=false,predictionAdmission=null,christmasEvent=false,random=()=>0.4){
 const data=new Map([['players',[{id:'a',name:'Alice',chips:100,ownedFumblezCards:['old']},{id:'b',name:'Bob',chips:0}]]]);
 const tx={get:async k=>structuredClone(data.get(k)),put:async(k,v)=>{data.set(k,structuredClone(v));},delete:async k=>data.delete(k)};
 let serial=0;
 const call=async(actor,action,input,now=0)=>battleRoyalRequest(tx,'players',await tx.get('players'),typeof actor==='string'?{id:actor}:actor,{action,input},now,{random,newId:()=> 'm'+ ++serial,broadcastEnabled,predictionAdmission,christmasEvent});
 return {data,tx,call};
}
test('Worker card module agrees with source data',()=>{
 assert.deepEqual(cards,JSON.parse(readFileSync(new URL('./cards.json',import.meta.url),'utf8')));
});
test('dispatcher rejects unknown actors, client seed/reward fields and forged ownership',async()=>{
 const {tx,call,data}=fixture();
 assert.equal((await call('missing','shop',{mode:'read'})).status,403);
 assert.equal((await battleRoyalRequest(tx,'players',await tx.get('players'),{id:'a'},{action:'cpu',input:{mode:'read'},seed:1},0)).status,400);
 assert.equal((await call('a','cpu',{mode:'read',reward:10000})).status,400);
 assert.equal((await call({id:'a',ownedBattleRoyalPilots:['inma']},'cpu',{mode:'start',draft:{...draft,pilot:'inma'}})).status,400);
 assert.equal(data.get('players')[0].chips,100);
});
test('purchase retry, canonical ownership, independent CPU runs',async()=>{
 const {call,data}=fixture();
 assert.equal((await call('a','cpu',{mode:'start',draft:{...draft,pilot:'inma'}})).status,400);
 for(let i=0;i<2;i++)assert.equal((await call('a','shop',{mode:'exchange',card:'inma'})).status,200);
 assert.equal(data.get('players')[0].chips,50);
 assert.deepEqual(data.get('players')[0].ownedFumblezCards,['old']);
 assert.equal((await call('a','cpu',{mode:'start',draft:{...draft,pilot:'inma'}})).status,200);
 assert.equal((await call('b','cpu',{mode:'start',draft:{...draft,pilot:'inma'}})).status,400);
 assert.equal((await call('b','cpu',{mode:'read'})).body.match,null);
});
test('PvP waits for three humans, freezes CPU, settles winner once and resumes',async()=>{
 const {call,data,tx}=fixture();data.get('players').push({id:'c',name:'Carol',chips:0});
 const cpu=await call('a','cpu',{mode:'start',draft},0);
 await call('a','pvp',{mode:'join',draft},0);
 await call('b','pvp',{mode:'join',draft},100);
 const before=await call('a','pvp',{mode:'read'},10099);
 assert.equal(before.body.kind,'waiting');
 const waiting=await call('a','pvp',{mode:'read'},10100);assert.equal(waiting.body.kind,'waiting');assert.equal(waiting.body.lobby.count,2);assert.equal((await call('a','cpu',{mode:'read'},10100)).body.suspended,false);
 const joined=await call('c','pvp',{mode:'join',draft},10100);assert.equal(joined.body.kind,'match');
 const a=await call('a','pvp',{mode:'read'},10100);
 assert.equal(a.body.kind,'match');assert.equal(a.body.match.ring.length,3);
 assert.equal((await call('a','cpu',{mode:'read'},10101)).body.suspended,true);
 const m=await tx.get(matchKey(a.body.id));
 m.state.battle.winner='a';m.state.window=null;
 await tx.put(matchKey(a.body.id),m);
 for(const id of ['a','b','c','a'])assert.equal((await call(id,'pvp',{mode:'read'},10102)).body.reward.chips,15);
 assert.equal(data.get('players')[0].chips,115);
 assert.equal(data.get('players')[1].chips,0);
 assert.equal((await call('a','pvp',{mode:'ack',matchId:a.body.id},10103)).status,200);
 const resumed=await call('a','cpu',{mode:'read'},10104);
 assert.equal(resumed.body.matchId,cpu.body.matchId);
 assert.equal(resumed.body.suspended,false);
 assert.equal(data.get(cpuRunKey('a')).suspendedAt,null);
});

test('network snapshots expose only participant display names, icon, configured quote and own authenticated ID',async()=>{
 const {call,data}=fixture();
 data.get('players')[0].quoteId='騎:melee';
 const r=await call('a','cpu',{mode:'start',draft},1234);
 assert.equal(r.body.self,'a');assert.equal(r.body.serverNow,1234);
 assert.deepEqual(r.body.profiles.a,{name:'Alice',icon:'guest',comment:'逃げきれん。'});
 assert.equal(Object.keys(r.body.profiles).length,3);
 assert.equal(r.body.profiles.b,undefined);
 for(const p of Object.values(r.body.profiles))assert.deepEqual(Object.keys(p).sort(),['comment','icon','name']);
});

test('both entry modes share the same CPU run, draft, HP and paused selection time',async()=>{
 const {call,data}=fixture();
 const opening=await call('a','cpu',{mode:'start',draft},100);
 const start=opening.body.match.window.deadline;
 const first=await call('a','cpu',{mode:'read'},start);
 const mid=first.body.matchId,w=first.body.match.window;
 assert.equal(w.kind,'target');assert.equal(w.options.target.length,2);
 const target=w.options.target[0];
 assert.equal((await call('a','cpu',{mode:'choose',matchId:mid,windowId:w.id,field:'target',value:target},start+3100)).status,200);
 const paused=await call('a','cpu',{mode:'pause'},start+3400);
 assert.equal(paused.body.paused,true);
 const idle=await call('a','cpu',{mode:'read'},20000);
 assert.deepEqual(idle.body.match,paused.body.match);
 assert.deepEqual(idle.body.draft,draft);
 assert.equal((await call('a','cpu',{mode:'start',draft},20001)).status,409);
 const resumed=await call('a','cpu',{mode:'resume'},21000);
 assert.equal(resumed.body.matchId,mid);
 assert.equal(resumed.body.match.window.id,w.id);
 assert.equal(resumed.body.match.window.deadline,21000+(w.deadline-(start+3400)));
 assert.equal(resumed.body.match.window.submitted.target,target);
 assert.deepEqual(resumed.body.match.players,paused.body.match.players);
 assert.equal(resumed.body.paused,false);
 await call('a','pvp',{mode:'join',draft:{...draft,machine:'騎'}},21001);
 assert.deepEqual(data.get('br:v1:queue').drafts.a,draft);
 await call('a','pvp',{mode:'leave'},21002);
 assert.equal((await call('a','pvp',{mode:'read'},21003)).body.kind,'idle');
 assert.equal((await call('a','cpu',{mode:'read'},21004)).body.matchId,mid);
});

test('expired matchmaking leases cannot create ghost opponents or suspend CPU',async()=>{
 const {call,data}=fixture();data.get('players').push({id:'c',name:'Carol',chips:0});
 const cpu=await call('a','cpu',{mode:'start',draft},0);
 await call('a','pvp',{mode:'join',draft},0);
 const b=await call('b','pvp',{mode:'join',draft},20001);
 assert.equal(b.body.kind,'waiting');assert.equal(b.body.lobby.count,1);assert.equal(b.body.lobby.remainingMs,null);
 assert.equal(data.has('br:v1:member:a'),false);
 assert.equal((await call('a','cpu',{mode:'read'},20002)).body.matchId,cpu.body.matchId);
 assert.equal((await call('a','pvp',{mode:'read'},20003)).body.kind,'idle');
 await call('a','pvp',{mode:'join',draft},20004);
 await call('b','pvp',{mode:'read'},25000);
 const stillWaiting=await call('a','pvp',{mode:'read'},30004);
 assert.equal(stillWaiting.body.kind,'waiting');assert.equal(stillWaiting.body.lobby.count,2);
 await call('c','pvp',{mode:'join',draft},30005);
 const matched=await call('a','pvp',{mode:'read'},30005);
 assert.equal(matched.body.kind,'match');assert.equal(matched.body.match.ring.length,3);
});

test('finished PvP result survives first acknowledgement and cleans up after last without repeating reward',async()=>{
 const {call,data,tx}=fixture();data.get('players').push({id:'c',name:'Carol',chips:0});
 await call('a','pvp',{mode:'join',draft},0);
 await call('b','pvp',{mode:'join',draft},100);
 await call('c','pvp',{mode:'join',draft},10100);
 const a=await call('a','pvp',{mode:'read'},10100),mid=a.body.id,key=matchKey(mid);
 assert.equal((await call('a','pvp',{mode:'ack',matchId:mid},10101)).status,409);
 assert.equal(data.has(key),true);
 const m=await tx.get(key);m.state.battle.winner='a';m.state.window=null;await tx.put(key,m);
 assert.equal((await call('a','pvp',{mode:'ack',matchId:mid},10102)).status,200);
 assert.equal(data.has(key),true);assert.equal(data.get('players')[0].chips,115);
 assert.equal((await call('a','pvp',{mode:'ack',matchId:mid},10103)).status,409);
 // A has already entered another lobby, while B is still reading the result.
 assert.equal((await call('a','pvp',{mode:'join',draft},10104)).body.kind,'waiting');
 const b=await call('b','pvp',{mode:'read'},10105);assert.equal(b.body.match.winner,'a');assert.equal(b.body.reward.chips,15);
 assert.equal((await call('b','pvp',{mode:'ack',matchId:mid},10106)).status,200);
 assert.equal(data.has(key),true); // C still has an unacknowledged result.
 assert.equal((await call('c','pvp',{mode:'ack',matchId:mid},10106)).status,200);
 assert.equal(data.has(key),false);assert.equal(data.has('br:v1:member:a'),false);assert.equal(data.has('br:v1:member:b'),false);assert.equal(data.has('br:v1:member:c'),false);
 assert.equal((await call('a','pvp',{mode:'read'},10107)).body.kind,'waiting');
 assert.equal((await call('b','pvp',{mode:'ack',matchId:mid},10108)).status,409);
 assert.equal(data.get('players')[0].chips,115);assert.equal(data.get('players')[1].chips,0);
});

test('expired settled PvP result releases stale membership and restores frozen CPU without a second reward',async()=>{
 const {call,data,tx}=fixture();data.get('players').push({id:'c',name:'Carol',chips:0});
 await call('a','cpu',{mode:'start',draft},0);
 await call('a','pvp',{mode:'join',draft},0);await call('b','pvp',{mode:'join',draft},100);
 // Advance the CPU selection shortly before PvP launches, as the real UI does.
 // An already expired window would legitimately advance immediately on resume.
 const cpu=await call('a','cpu',{mode:'read'},10000);
 assert.ok(cpu.body.match.window.deadline>10100);
 await call('c','pvp',{mode:'join',draft},10100);
 const a=await call('a','pvp',{mode:'read'},10100),mid=a.body.id,key=matchKey(mid);
 const m=await tx.get(key);m.state.battle.winner='a';m.state.window=null;await tx.put(key,m);
 const finished=10101;
 await call('a','pvp',{mode:'read'},finished);
 assert.equal(data.get('players')[0].chips,115);
 assert.equal((await call('b','pvp',{mode:'read'},finished+FINISHED_RETENTION_MS-1)).body.kind,'match');
 assert.equal(data.has(key),true);
 const idle=await call('a','pvp',{mode:'read'},finished+FINISHED_RETENTION_MS);
 assert.equal(idle.body.kind,'idle');assert.equal(data.has(key),false);
 assert.equal(data.has('br:v1:member:a'),false);assert.equal(data.has('br:v1:member:b'),false);assert.equal(data.has('br:v1:member:c'),false);
 const resumed=await call('a','cpu',{mode:'read'},finished+FINISHED_RETENTION_MS+1);
 assert.equal(resumed.body.matchId,cpu.body.matchId);assert.equal(resumed.body.suspended,false);
 assert.deepEqual(resumed.body.match.players,cpu.body.match.players);
 assert.equal(resumed.body.match.window.id,cpu.body.match.window.id);
 assert.equal(resumed.body.match.window.deadline-(finished+FINISHED_RETENTION_MS+1),cpu.body.match.window.deadline-10100);
 assert.equal(data.get('players')[0].chips,115);
 assert.equal((await call('b','pvp',{mode:'ack',matchId:mid},finished+FINISHED_RETENTION_MS+2)).status,409);
});
test('finished expiry does not remove newer membership of a former participant or expire active matches',async()=>{
 const {call,data,tx}=fixture();data.get('players').push({id:'c',name:'Carol',chips:0});
 await call('a','pvp',{mode:'join',draft},0);await call('b','pvp',{mode:'join',draft},100);
 await call('c','pvp',{mode:'join',draft},10100);
 const a=await call('a','pvp',{mode:'read'},10100),mid=a.body.id,key=matchKey(mid);
 const late=10100+FINISHED_RETENTION_MS+1;
 const active=await call('a','pvp',{mode:'read'},late);
 assert.equal(active.body.kind,'match');assert.equal(data.has(key),true);
 const m=await tx.get(key);m.state.battle.winner='a';m.state.window=null;await tx.put(key,m);
 await call('a','pvp',{mode:'ack',matchId:mid},late+1);
 // A's newer membership must not be deleted when B finally returns.
 await tx.put('br:v1:member:a','newer');
 const result=await call('b','pvp',{mode:'read'},late+1+FINISHED_RETENTION_MS);
 assert.equal(result.body.kind,'idle');assert.equal(data.has(key),false);
 assert.equal(data.get('br:v1:member:a'),'newer');assert.equal(data.has('br:v1:member:b'),false);assert.equal(data.has('br:v1:member:c'),false);
 assert.equal(data.get('players')[0].chips,115);
});

test('PvP reconnect processes at most one expired window and grants full next selection or reveal duration',async()=>{
 const {call,data}=fixture();data.get('players').push({id:'c',name:'Third',chips:0});
 await call('a','pvp',{mode:'join',draft},0);await call('b','pvp',{mode:'join',draft},100);await call('c','pvp',{mode:'join',draft},10100);
 const opening=await call('a','pvp',{mode:'read'},10100),mid=opening.body.id;
 assert.equal(opening.body.match.window.kind,'opening');const start=opening.body.match.window.deadline;
 const first=await call('a','pvp',{mode:'read'},start),w=first.body.match.window;
 assert.equal(w.kind,'target');assert.equal(w.options.target.length,2);
 const selected=await call('a','pvp',{mode:'choose',matchId:mid,windowId:w.id,field:'target',value:'b'},start+3001);
 assert.equal(selected.status,200);
 const late=90000,r=await call('b','pvp',{mode:'read'},late);
 assert.equal(r.body.match.window.kind,'target-showcase');assert.equal(r.body.match.window.deadline,late+1000);
 assert.equal(r.body.match.players.a.spUsed,false);
 const other=await call('a','pvp',{mode:'read'},late+1);
 assert.equal(other.body.match.window.id,r.body.match.window.id);
 const next=await call('a','pvp',{mode:'read'},late+1000);
 assert.equal(next.body.match.window.kind,'stance-turn');assert.equal(next.body.match.window.deadline,late+9000);
 assert.deepEqual(next.body.match.window.options.stance,['attack','defense','sp']);
 assert.equal(data.get('players')[0].chips,100);
});

test('all players offline: deadline runner uses preset allocations, pays winner once and blocks new matches until completion',async()=>{
 const {call,data,tx}=fixture();data.get('players').push({id:'c',name:'Third',chips:0});
 const one={...draft,counts:[9,0,0],defenseCount:0},three={...draft,counts:[0,0,9],defenseCount:0};
 await call('a','pvp',{mode:'join',draft:one},0);await call('b','pvp',{mode:'join',draft:three},100);await call('c','pvp',{mode:'join',draft:three},10100);
 const start=await call('a','pvp',{mode:'read'},10100),mid=start.body.id,key=matchKey(mid);
 assert.equal((await call('a','cpu',{mode:'start',draft},10101)).status,409);
 assert.equal((await call('a','pvp',{mode:'join',draft:three},10102)).body.id,mid);
 assert.equal((await call('a','pvp',{mode:'leave'},10103)).body.id,mid);
 assert.equal(await nextBattleRoyalDue(tx),start.body.match.window.deadline);
 let phases=0,seed=32721;const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 while(data.get(key).state.window&&phases++<2000){
  const at=await nextBattleRoyalDue(tx);assert.ok(Number.isFinite(at));
  await advanceDueBattleRoyal(tx,'players',at,rng);
 }
 const done=data.get(key);assert.equal(done.state.window,null);const winner=done.state.battle.winner;assert.ok(['a','b','c'].includes(winner));
 assert.equal(done.state.battle.players.a.cpu,false);assert.equal(done.reward.chips,15);const paid=data.get('players').map(p=>p.chips);assert.deepEqual(paid,['a','b','c'].map(id=>(id==='a'?100:0)+(id===winner?15:0)));
 const now=done.finishedAt;
 assert.equal((await call('a','pvp',{mode:'read'},now+1)).body.id,mid);
 assert.equal((await call('a','pvp',{mode:'read'},now+2)).body.reward.chips,15);
 assert.deepEqual(data.get('players').map(p=>p.chips),paid);
 await advanceDueBattleRoyal(tx,'players',now+FINISHED_RETENTION_MS,()=>.4);
 assert.equal(data.has(key),false);assert.equal(data.has('br:v1:member:a'),false);assert.equal(data.has('br:v1:member:b'),false);assert.equal(data.has('br:v1:member:c'),false);
 assert.equal(await nextBattleRoyalDue(tx),Infinity);assert.deepEqual(data.get('players').map(p=>p.chips),paid);
});

test('official spectator API hides inputs and account identifiers; participant can watch, nice, and return',async()=>{
 const {call,data,tx}=fixture();
 const players=await tx.get('players');players.push({id:'viewer-account',name:'Carol',chips:20},{id:'c',name:'Third',chips:0});await tx.put('players',players);
 await call('a','pvp',{mode:'join',draft},0);await call('b','pvp',{mode:'join',draft},100);await call('c','pvp',{mode:'join',draft},10100);
 const first=await call('a','pvp',{mode:'read'},10100),mid=first.body.id,key=matchKey(mid);
 assert.equal((await call('viewer-account','spectate',{mode:'read',id:mid},10101)).status,404);
 const broadcast='public-broadcast-1',m=await tx.get(key);m.broadcastId=broadcast;
 await tx.put(key,m);await tx.put(BR_BROADCAST_KEY,{id:broadcast,matchId:mid});
 assert.equal((await call('missing','spectate',{mode:'read',id:broadcast},10101)).status,403);
 assert.equal((await call('viewer-account','spectate',{mode:'choose',id:broadcast},10101)).status,400);
 const start=first.body.match.window.deadline;
 const turn=await call('a','pvp',{mode:'read'},start),w=turn.body.match.window;
 assert.equal(w.kind,'target');
 assert.equal((await call('a','pvp',{mode:'choose',matchId:mid,windowId:w.id,field:'target',value:'b'},start+3001)).status,200);
 const view=await call('a','spectate',{mode:'read',id:broadcast},start+2);
 assert.equal(view.body.self,null);assert.deepEqual(view.body.match.ring,['seat-1','seat-2','seat-3']);
 assert.deepEqual(view.body.match.window.options,{});assert.deepEqual(view.body.match.window.submitted,{});
 assert.equal(view.body.match.players['seat-1'].id,'seat-1');assert.equal(view.body.match.players.a,undefined);
 assert.deepEqual(view.body.profiles['seat-1'],{name:'Alice',icon:'guest',comment:'あいつには借りがある。'});
 assert.equal(view.body.match.players['seat-1'].stance,'attack');
 const nice=await call('a','spectate',{mode:'nice',id:broadcast},start+3);
 assert.equal(nice.body.accepted,true);assert.equal(nice.body.niceRemaining,1);assert.equal(nice.body.nicePending,true);
 assert.equal((await call('viewer-account','spectate',{mode:'nice',id:broadcast},start+4)).body.accepted,false);
 assert.equal((await call('a','pvp',{mode:'read'},start+3005)) .body.match.window.submitted.target,'b');
 const reveal=await call('b','pvp',{mode:'read'},w.deadline);
 assert.equal(reveal.body.match.window.kind,'target-showcase');
 const notice=await call('b','pvp',{mode:'read'},reveal.body.match.window.deadline);
 assert.equal(notice.body.match.window.kind,'social-notice');
 const watching=await call('viewer-account','spectate',{mode:'read',id:broadcast},reveal.body.match.window.deadline+1);
 assert.deepEqual(watching.body.match.window.showcase,notice.body.match.window.showcase);assert.equal(watching.body.nicePending,false);
 assert.deepEqual(watching.body.match.window.options,{});
 assert.equal((await call('a','pvp',{mode:'read'},notice.body.match.window.deadline)).body.match.window.kind,'stance-turn');
 assert.equal(data.get('players')[0].chips,100);assert.equal(data.get('players')[2].chips,20);
});

test('new PvP reserves the sole arena slot only when enabled and free; releases at finish',async()=>{
 const {call,data,tx}=fixture(true);
 data.get('players').push({id:'c',name:'Third',chips:0});
  await call('a','pvp',{mode:'join',draft},0);await call('b','pvp',{mode:'join',draft},100);
  await call('c','pvp',{mode:'join',draft},10100);
 const started=await call('a','pvp',{mode:'read'},10100),mid=started.body.id,bid=started.body.broadcastId;
 assert.ok(bid&&bid!==mid);assert.deepEqual(data.get(BR_BROADCAST_KEY),{id:bid,matchId:mid});
 const slot=data.get(ARENA_SLOT_KEY);assert.equal(slot.kind,'BATTLEROYAL');
 assert.deepEqual(activeArenaSlot({},10101,slot),slot);
 assert.deepEqual(advanceArenaSlot({},10101,new Set(),slot),slot);
 assert.equal((await call('b','spectate',{mode:'read',id:bid},10101)).status,200);
 const m=await tx.get(matchKey(mid));m.state.battle.winner='a';m.state.window=null;await tx.put(matchKey(mid),m);
 await call('a','pvp',{mode:'read'},10102);
 assert.equal(data.get(ARENA_SLOT_KEY),null);
 assert.equal((await call('b','spectate',{mode:'read',id:bid},10103)).body.finished,true);
 await call('a','pvp',{mode:'ack',matchId:mid},10104);await call('b','pvp',{mode:'ack',matchId:mid},10105);
 assert.ok(data.has(BR_BROADCAST_KEY));
 await call('c','pvp',{mode:'ack',matchId:mid},10106);
 assert.equal(data.has(BR_BROADCAST_KEY),false);
});
test('existing broadcast is never displaced by a new PvP match',async()=>{
 for(const kind of ['CPU','FUMBLEZ','BATTLEROYAL']){
  const {call,data,tx}=fixture(true),prior={kind,id:'prior',startedAt:0};await tx.put(ARENA_SLOT_KEY,prior);
  data.get('players').push({id:'c',name:'Third',chips:0});
  await call('a','pvp',{mode:'join',draft},0);await call('b','pvp',{mode:'join',draft},100);
  await call('c','pvp',{mode:'join',draft},10100);
  const started=await call('a','pvp',{mode:'read'},10100);
  assert.equal(started.body.kind,'match');assert.equal(started.body.broadcastId,undefined);
  assert.deepEqual(data.get(ARENA_SLOT_KEY),prior);assert.equal(data.has(BR_BROADCAST_KEY),false);
 }
});

import {commitPredictionStake,predictionKey} from './prediction.mjs';
test('broadcast finish settles predictions through both participant reads and offline deadline runner',async()=>{
 for(const offline of [false,true]){
  const {call,data,tx}=fixture(true);
  data.get('players').push({id:'c',name:'Third',chips:0});
  await call('a','pvp',{mode:'join',draft},0);await call('b','pvp',{mode:'join',draft},100);
  await call('c','pvp',{mode:'join',draft},10100);
  const a=await call('a','pvp',{mode:'read'},10100),mid=a.body.id,bid=a.body.broadcastId;
  assert.equal((await commitPredictionStake(tx,'players','a',bid,{seat:'seat-1',amount:20},10101,{admissionOpen:true})).ok,true);
  const m=await tx.get(matchKey(mid));m.state.battle.winner='a';m.state.window=null;await tx.put(matchKey(mid),m);
  if(offline)await advanceDueBattleRoyal(tx,'players',a.body.match.window.deadline,()=>.4);
  else await call('a','pvp',{mode:'read'},10102);
  assert.equal(data.get('players')[0].chips,115);assert.equal(data.get('players')[0].expect,20);
  assert.equal(data.get(predictionKey(bid)).settled.winningSeat,'seat-1');
  const at=data.get(matchKey(mid)).finishedAt;
  await call('a','pvp',{mode:'ack',matchId:mid},at+1);await call('b','pvp',{mode:'ack',matchId:mid},at+2);
  assert.ok(data.has(matchKey(mid)));
  await call('c','pvp',{mode:'ack',matchId:mid},at+3);
  assert.equal(data.has(matchKey(mid)),false);assert.equal(data.get('players')[0].chips,115);assert.equal(data.get('players')[0].expect,20);
  assert.ok(data.get(predictionKey(bid)).settled);
 }
});
test('failed prediction settlement retains terminal evidence after all three participants acknowledge',async()=>{
 const {call,data,tx}=fixture(true);
 const players=await tx.get('players');players.push({id:'viewer',name:'Viewer',chips:50});await tx.put('players',players);
 data.get('players').push({id:'c',name:'Third',chips:0});
  await call('a','pvp',{mode:'join',draft},0);await call('b','pvp',{mode:'join',draft},100);
  await call('c','pvp',{mode:'join',draft},10100);
 const a=await call('a','pvp',{mode:'read'},10100),mid=a.body.id,bid=a.body.broadcastId;
 assert.equal((await commitPredictionStake(tx,'players','viewer',bid,{seat:'seat-1',amount:20},10101,{admissionOpen:true})).ok,true);
 await tx.put('players',(await tx.get('players')).filter(p=>p.id!=='viewer'));
 const m=await tx.get(matchKey(mid));m.state.battle.winner='a';m.state.window=null;await tx.put(matchKey(mid),m);
 await call('a','pvp',{mode:'ack',matchId:mid},10102);await call('b','pvp',{mode:'ack',matchId:mid},10103);
 assert.ok(data.has(matchKey(mid)));
 await call('c','pvp',{mode:'ack',matchId:mid},10104);
 assert.equal(data.has(matchKey(mid)),false);
 const ledger=data.get(predictionKey(bid));assert.equal(ledger.settled,null);assert.equal(ledger.pendingReason,'missing_account');assert.deepEqual(ledger.finish,{winner:'a',finishedAt:10102});
 assert.equal(data.get('players')[0].chips,115);
});

test('authenticated API retries pending credit before a shop write, never loses restored balance',async()=>{
 const {call,data,tx}=fixture();
 const {newPrediction,placePrediction,PREDICTION_PENDING_KEY}=await import('./prediction.mjs');
 const actor=data.get('players')[0],r=placePrediction(newPrediction('old-broadcast',['a','b']),actor,{seat:'seat-1',amount:20},1000,{active:true});
 await tx.put('players',[r.player,data.get('players')[1]]);
 await tx.put(predictionKey('old-broadcast'),{...r.ledger,finish:{winner:'a',finishedAt:1100},pendingReason:'missing_account'});
 await tx.put(PREDICTION_PENDING_KEY,['old-broadcast']);
 assert.equal((await call('missing','shop',{mode:'read'},2000)).status,403);
 assert.equal(data.get('players')[0].chips,80);
 assert.equal((await call('a','shop',{mode:'exchange',card:'inma'},2001)).status,200);
 assert.equal(data.get('players')[0].chips,50);
 assert.equal(data.get('players')[0].expect,20);
 assert.deepEqual(data.get(PREDICTION_PENDING_KEY),[]);
 await call('a','shop',{mode:'read'},62001);
 assert.equal(data.get('players')[0].expect,20);
});

test('private prediction receipts remain readable after match cleanup; other accounts see no historical stake',async()=>{
 const {call,data,tx}=fixture(true);
 data.get('players').push({id:'c',name:'Third',chips:0});
 await call('a','pvp',{mode:'join',draft},0);await call('b','pvp',{mode:'join',draft},100);
 await call('c','pvp',{mode:'join',draft},10100);
 const a=await call('a','pvp',{mode:'read'},10100),mid=a.body.id,bid=a.body.broadcastId;
 const before=await call('a','prediction',{mode:'read',id:bid},10101);
 assert.equal(before.status,200);assert.equal(before.body.open,false);assert.equal(before.body.receipt.accepted,false);assert.equal(before.body.receipt.wallet.chips,100);
 assert.equal((await call('a','prediction',{mode:'stake',id:bid,seat:'seat-1',amount:20},10101)).status,400);
 assert.equal((await commitPredictionStake(tx,'players','a',bid,{seat:'seat-1',amount:20},10101,{admissionOpen:true})).ok,true);
 const active=await call('a','prediction',{mode:'read',id:bid},10102);
 assert.equal(active.body.receipt.outcome,'ACTIVE');assert.equal(active.body.receipt.wallet.chips,80);
 assert.equal((await call('b','prediction',{mode:'read',id:bid},10102)).body.receipt.accepted,false);
 const m=await tx.get(matchKey(mid));m.state.battle.winner='a';m.state.window=null;await tx.put(matchKey(mid),m);
 await call('a','pvp',{mode:'ack',matchId:mid},10103);await call('b','pvp',{mode:'ack',matchId:mid},10104);
 assert.ok(data.has(matchKey(mid)));await call('c','pvp',{mode:'ack',matchId:mid},10105);
 assert.equal(data.has(matchKey(mid)),false);
 const receipt=await call('a','prediction',{mode:'read',id:bid},10105);
 assert.equal(receipt.status,200);assert.equal(receipt.body.receipt.outcome,'CORRECT');assert.deepEqual(receipt.body.receipt.credit,{chip:20,expect:20});
 assert.equal(receipt.body.receipt.wallet.chips,115);
 const latest=await call('a','prediction',{mode:'read'},10106);
 assert.deepEqual(latest.body,receipt.body);
 const otherLatest=await call('b','prediction',{mode:'read'},10106);
 assert.equal(otherLatest.body.id,null);assert.equal(otherLatest.body.receipt.accepted,false);
 assert.equal((await call('b','prediction',{mode:'read',actor:'a'},10106)).status,400);
 assert.equal((await call('b','prediction',{mode:'read',id:bid},10105)).status,404);
 assert.equal((await call('b','prediction',{mode:'read',id:'unknown'},10105)).status,404);
 assert.equal((await call('missing','prediction',{mode:'read',id:bid},10105)).status,403);
 assert.equal((await call('a','prediction',{mode:'read',id:bid,actor:'b'},10105)).status,400);
});

test('prediction admission is server-only and evaluated against current match inside transaction',async()=>{
 // Test-only policy, not a production prediction window.
 const policy=({match,now})=>match.state.window?.kind==='opening'&&now<match.state.window.deadline;
 const {call,data,tx}=fixture(true,policy);
 data.get('players').push({id:'c',name:'Third',chips:0});
 await call('a','pvp',{mode:'join',draft},0);await call('b','pvp',{mode:'join',draft},100);
 await call('c','pvp',{mode:'join',draft},10100);
 const a=await call('a','pvp',{mode:'read'},10100),bid=a.body.broadcastId;
 const players=await tx.get('players');players.push({id:'viewer',name:'Viewer',chips:50});await tx.put('players',players);
 const input={mode:'stake',id:bid,seat:'seat-1',amount:20};
 assert.equal((await call('a','prediction',{mode:'read',id:bid},10101)).body.open,true);
 assert.equal((await call('missing','prediction',input,10101)).status,403);
 assert.equal((await call('a','prediction',{...input,admissionOpen:true},10101)).status,400);
 assert.equal((await call('a','prediction',input,10101)).status,200);
 assert.equal(data.get('players')[0].chips,80);
 assert.equal((await call('a','prediction',{mode:'read',id:bid},10102)).body.open,false);
 assert.equal((await call('viewer','prediction',{mode:'read',id:bid},a.body.match.window.deadline)).body.open,false);
 assert.equal((await call('a','prediction',input,10102)).body.error,'already_predicted');
 assert.equal((await call('viewer','prediction',input,a.body.match.window.deadline)).body.error,'closed');
 assert.equal(data.get('players').find(p=>p.id==='viewer').chips,50);
 assert.equal(data.get('players')[0].chips,80);
 assert.equal(data.get(matchKey(a.body.id)).state.social.pending.length,1);
});

test('nine simultaneous three-player offline matches finish, settle once, and respect the eight-match alarm limit',async()=>{
 const {call,data,tx}=fixture();
 const players=Array.from({length:27},(_,i)=>({id:'load-'+i,name:'Load'+i,chips:0}));
 await tx.put('players',players);
 const mids=[];
 for(let i=0;i<27;i++){
  const r=await call(players[i].id,'pvp',{mode:'join',draft:{...draft,counts:[[3,3,3],[5,2,2],[2,5,2],[2,2,5]][i%4],defenseCount:i%11}},100);
  assert.equal(r.status,200);
  if(i%3===2){assert.equal(r.body.kind,'match');assert.equal(r.body.match.ring.length,3);mids.push(r.body.id);}
 }
 assert.equal(new Set(mids).size,9);
 let seed=20261219;const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const first=await nextBattleRoyalDue(tx);
 const initial=mids.map(id=>data.get(matchKey(id)).state.window.id);
 assert.equal(await advanceDueBattleRoyal(tx,'players',first,rng),8);
 assert.equal(mids.filter((id,i)=>data.get(matchKey(id)).state.window.id!==initial[i]).length,8);
 assert.equal(await nextBattleRoyalDue(tx),first);
 assert.equal(await advanceDueBattleRoyal(tx,'players',first,rng),1);
 let alarms=2,phases=9;
 while(mids.some(id=>data.get(matchKey(id)).state.window)){
  assert.ok(alarms<12000,'all offline matches must finish');
  const at=await nextBattleRoyalDue(tx);assert.ok(Number.isFinite(at));
  const count=await advanceDueBattleRoyal(tx,'players',at,rng);assert.ok(count>=1&&count<=8);alarms++;phases+=count;
 }
 const finished=mids.map(id=>data.get(matchKey(id)));
 assert.ok(finished.every(m=>m.state.battle.winner&&m.reward&&Number.isSafeInteger(m.finishedAt)));
 const winners=new Set(finished.map(m=>m.state.battle.winner));
 assert.equal(winners.size,9);
 const after=await tx.get('players');
 for(const p of after)assert.equal(p.chips,winners.has(p.id)?15:0);
 const cleanup=Math.max(...finished.map(m=>m.finishedAt))+FINISHED_RETENTION_MS;
 assert.equal(await advanceDueBattleRoyal(tx,'players',cleanup,rng),8);
 assert.equal(await advanceDueBattleRoyal(tx,'players',cleanup,rng),1);
 assert.equal(await nextBattleRoyalDue(tx),Infinity);
 assert.ok(mids.every(id=>!data.has(matchKey(id))));
 assert.ok(players.every(p=>!data.has('br:v1:member:'+p.id)));
 assert.deepEqual(await tx.get('players'),after);
 console.log('Offline load fixture: 27 players, 9 three-player matches, '+alarms+' alarm batches, '+phases+' phases, 9 once-only rewards.');
});

import {livePredictionAdmission} from './prediction.mjs';
test('live prediction is open during battle including later result phases, closes at authoritative winner before presentation finishes',async()=>{
 const {call,data,tx}=fixture(true,livePredictionAdmission);
 data.get('players').push({id:'c',name:'Third',chips:0});
 await call('a','pvp',{mode:'join',draft},0);await call('b','pvp',{mode:'join',draft},100);
 await call('c','pvp',{mode:'join',draft},10100);
 const a=await call('a','pvp',{mode:'read'},10100),bid=a.body.broadcastId,key=matchKey(a.body.id);
 const players=await tx.get('players');players.push({id:'viewer',name:'Viewer',chips:50},{id:'late',name:'Late',chips:50});await tx.put('players',players);
 let state=await tx.get(key);let now=10101;
 for(let i=0;i<12&&state.state.window.kind!=='result';i++){now=state.state.window.deadline;await call('a','pvp',{mode:'read'},now);state=await tx.get(key);}
 assert.equal(state.state.window.kind,'result');assert.equal(state.state.battle.winner,null);
 for(const id of ['a','viewer']){assert.equal((await call(id,'prediction',{mode:'read',id:bid},now)).body.open,true);assert.equal((await call(id,'prediction',{mode:'stake',id:bid,seat:'seat-1',amount:5},now)).status,200);}
 assert.equal((await call('a','prediction',{mode:'stake',id:bid,seat:'seat-1',amount:5},now)).body.error,'already_predicted');
 state=await tx.get(key);state.state.battle.winner='a';await tx.put(key,state);
 assert.equal((await call('late','prediction',{mode:'stake',id:bid,seat:'seat-1',amount:5},now)).body.error,'closed');assert.equal((await call('late','prediction',{mode:'read',id:bid},now)).status,404);
 assert.equal(data.get('players').find(p=>p.id==='late').chips,50);
 assert.equal((await call('a','prediction',{mode:'read',id:bid},now)).body.receipt.accepted,true);
});

test('prediction board preserves opening order and profile, even after HUNT changes live seats',async()=>{
 const {call,tx}=fixture(true,livePredictionAdmission);
 const ps=await tx.get('players');ps.push({id:'c',name:'Carol',chips:10},{id:'d',name:'Dan',chips:10});await tx.put('players',ps);
 for(const id of ['a','b','c'])await call(id,'pvp',{mode:'join',draft},100);
 const a=await call('a','pvp',{mode:'read'},10100),bid=a.body.broadcastId,key=matchKey(a.body.id);
 const first=(await call('a','prediction',{mode:'read',id:bid},10101)).body;
 assert.equal(first.predictionBoard.length,3);assert.equal(first.match,undefined);assert.equal(first.open,true);
 assert.ok(first.predictionBoard.every(p=>Object.keys(p).sort().join(',')==='icon,name,seat'));
 const state=await tx.get(key);const ring=state.state.battle.ring;[ring[1],ring[2]]=[ring[2],ring[1]];await tx.put(key,state);
 const changed=await tx.get('players');changed[0].name='Renamed';await tx.put('players',changed);
 const later=(await call('a','prediction',{mode:'read',id:bid},10102)).body;
 assert.equal(later.match,undefined);assert.deepEqual(later.predictionBoard,first.predictionBoard);
 const pick=first.predictionBoard.find(p=>p.name==='Carol');const result=await call('a','prediction',{mode:'stake',id:bid,seat:pick.seat,amount:5},10103);assert.equal(result.status,200);assert.equal(result.body.receipt.stake.seat,pick.seat);
});

test('live spectator read permanently closes prediction before any board is disclosed',async()=>{
 const {call,tx,data}=fixture(true,livePredictionAdmission);
 const ps=await tx.get('players');ps.push({id:'viewer',name:'Viewer',chips:50});await tx.put('players',ps);
 data.get('players').push({id:'c',name:'Third',chips:0});
 await call('a','pvp',{mode:'join',draft},0);await call('b','pvp',{mode:'join',draft},100);
 await call('c','pvp',{mode:'join',draft},10100);
 const a=await call('a','pvp',{mode:'read'},10100),id=a.body.broadcastId;
 const before=await call('viewer','prediction',{mode:'read',id},10101);assert.equal(before.body.open,true);assert.equal(before.body.match,undefined);assert.equal(before.body.predictionBoard.length,3);
 assert.equal((await call('viewer','spectate',{mode:'read',id},10102)).status,200);
 const after=await call('viewer','prediction',{mode:'read',id},10103);assert.equal(after.body.open,false);assert.equal(after.body.predictionBoard,undefined);
 assert.equal((await call('viewer','prediction',{mode:'stake',id,seat:'seat-1',amount:5},10104)).body.error,'closed');assert.equal(data.get('players').find(p=>p.id==='viewer').chips,50);
});


test('deck API: account-owned configuration, frozen run, mixed lobby and spectator privacy',async()=>{
 const {call,tx}=fixture(true,livePredictionAdmission);
 const ps=await tx.get('players');ps.push({id:'viewer',name:'Viewer',chips:50},{id:'third',name:'Third',chips:0});await tx.put('players',ps);
 const starter=(await call('a','shop',{mode:'deck-read'})).body.deck;
 assert.equal(starter.length,12);
 const ids=['oath','oath','inma','inma','shield','shield','gil','gil','emperor','emperor','arkin','fan'];
 assert.equal((await call('a','shop',{mode:'deck-save',deck:ids})).status,400);
 assert.equal((await call('a','shop',{mode:'exchange',card:'inma'})).status,200);
 assert.equal((await call('a','shop',{mode:'deck-save',deck:ids})).status,200);
 assert.deepEqual((await call('a','shop',{mode:'deck-read'})).body.deck,ids);
 assert.deepEqual((await call('b','shop',{mode:'deck-read'})).body.deck,starter);
 assert.equal((await tx.get('players'))[0].chips,50);
 const newDraft={...draft,deck:ids};
 assert.equal((await call('b','cpu',{mode:'start',draft:newDraft})).status,400);
 const c=await call('a','cpu',{mode:'start',draft:newDraft},0);
 assert.equal(c.status,200);assert.equal(c.body.match.rulesVersion,2);
 assert.deepEqual(c.body.draft.deck,ids);
 assert.equal((await call('a','cpu',{mode:'pause'},100)).body.paused,true);
 await call('a','pvp',{mode:'join',draft:newDraft},200);
 await call('b','pvp',{mode:'join',draft},300);
 await call('third','pvp',{mode:'join',draft},10300);
 const a=await call('a','pvp',{mode:'read'},10300);
 assert.equal(a.body.kind,'match');assert.equal(a.body.match.rulesVersion,2);
 assert.equal(a.body.match.players.a.deck.main.pilot,'bull');
 assert.equal(a.body.match.players.b.deck.remaining,12);
 assert.equal((await call('a','cpu',{mode:'read'},10301)).body.suspended,true);
 const bid=a.body.broadcastId;
 const pred=await call('viewer','prediction',{mode:'read',id:bid},10301);
 assert.equal(pred.body.open,true);assert.equal(pred.body.match,undefined);
 const spec=await call('viewer','spectate',{mode:'read',id:bid},10302);
 assert.equal(spec.status,200);assert.equal(spec.body.match.rulesVersion,2);
 assert.ok(spec.body.match.ring.every(id=>/^seat-/.test(id)));
 assert.ok(Object.values(spec.body.match.players).every(p=>!Object.hasOwn(p.deck,'drawPile')));
 assert.deepEqual(spec.body.match.window.options,{});
 assert.deepEqual(spec.body.match.window.submitted,{});
 assert.equal((await call('viewer','prediction',{mode:'read',id:bid},10303)).body.open,false);
 let m=await tx.get(matchKey(a.body.id));
 // Advance actual phases to first attack selection, with no client RNG or state edits.
 for(let i=0;i<8&&m.state.window.kind!=='attack-target';i++){
  await call('a','pvp',{mode:'read'},m.state.window.deadline);
  m=await tx.get(matchKey(a.body.id));
 }
 assert.equal(m.state.window.kind,'attack-target');
 const turn=m.state.battle.turn,other=m.state.target,at=m.state.window.openedAt+m.state.window.attentionMs;
 const turnView=await call(turn,'pvp',{mode:'read'},at);
 const otherView=await call(other,'pvp',{mode:'read'},at);
 assert.ok(turnView.body.match.window.options.attack.includes('machine'));
 assert.ok(turnView.body.match.window.options.attack.some(k=>k.startsWith('sub-')));
 assert.deepEqual(otherView.body.match.window.options,{});
 const live=await call('viewer','spectate',{mode:'read',id:bid},at);
 assert.ok(/^seat-/.test(live.body.match.target));
 assert.ok(/^seat-/.test(live.body.match.window.target));
 assert.equal((await call(turn,'pvp',{mode:'choose',matchId:a.body.id,windowId:m.state.window.id,field:'attack',value:'main'},at)).status,409);
 const chosen=turnView.body.match.window.options.attack.find(k=>k.startsWith('sub-'));
 assert.equal((await call(turn,'pvp',{mode:'choose',matchId:a.body.id,windowId:m.state.window.id,field:'attack',value:chosen},at)).status,200);
 m=await tx.get(matchKey(a.body.id));await call(turn,'pvp',{mode:'read'},m.state.window.deadline);
 m=await tx.get(matchKey(a.body.id));assert.equal(m.state.window.kind,'lock-on');
 const locked=await call('viewer','spectate',{mode:'read',id:bid},m.state.window.openedAt);
 assert.ok(/^seat-/.test(locked.body.match.window.showcase.id));
 assert.ok(/^seat-/.test(locked.body.match.window.showcase.target));
 assert.equal(locked.body.match.window.showcase.key,chosen);
});

test('deck spectator remaps lethal credit and ordered score changes',async()=>{
 const {call,tx}=fixture(true,livePredictionAdmission);
 const ps=await tx.get('players');ps.push({id:'viewer',name:'Viewer',chips:50},{id:'third',name:'Third',chips:0});await tx.put('players',ps);
 const deck=(await call('a','shop',{mode:'deck-read'})).body.deck;
 await call('a','pvp',{mode:'join',draft:{...draft,deck}},0);
 await call('b','pvp',{mode:'join',draft},100);
 await call('third','pvp',{mode:'join',draft},10100);
 const a=await call('a','pvp',{mode:'read'},10100),key=matchKey(a.body.id),m=await tx.get(key);
 // Projection-only fixture: events emitted by ordered KO resolution.
 m.state.battle.events=[{kind:'damage',id:'b',amount:50,reason:'normal-pilot',lethal:true,credit:'a',simultaneous:false},{kind:'ko',killer:'a',victim:'b',changes:[{id:'a',delta:1},{id:'b',delta:-1}]},{kind:'ko',killer:null,victim:'a',changes:[{id:'a',delta:-1}]}];
 await tx.put(key,m);
 const x=await call('viewer','spectate',{mode:'read',id:a.body.broadcastId},10101);
 assert.equal(x.status,200);
 const [damage,ko,self]=x.body.match.events;
 assert.equal(damage.credit,'seat-1');assert.equal(damage.id,'seat-2');
 assert.deepEqual(ko.changes,[{id:'seat-1',delta:1},{id:'seat-2',delta:-1}]);
 assert.equal(self.killer,null);assert.deepEqual(self.changes,[{id:'seat-1',delta:-1}]);
});

test('old CPU run preserves active battle and migrates at rewarded next boundary',async()=>{
 const {call,tx}=fixture();
 const ids=['oath','oath','shield','shield','gil','gil','emperor','emperor','arkin','fan','bull','jake'];
 assert.equal((await call('a','shop',{mode:'deck-save',deck:ids})).status,200);
 const started=await call('a','cpu',{mode:'start',draft},100);
 assert.equal(started.body.match.rulesVersion,1);
 assert.equal((await call('a','cpu',{mode:'read'},100)).body.match.rulesVersion,1);
 assert.equal((await call('a','cpu',{mode:'next',matchId:started.body.matchId},101)).status,409);
 const key=cpuRunKey('a'),r=await tx.get(key);
 assert.equal(r.draft.deck,undefined);
 // Settled match fixture, not a second reward grant.
 r.match.state.battle.winner='a';r.match.state.window=null;r.match.finishedAt=200;
 r.match.reward={chips:2};r.run={...r.run,size:3,wins:1};r.last={id:r.match.id,won:true,chips:2};
 await tx.put(key,r);
 const next=await call('a','cpu',{mode:'next',matchId:started.body.matchId},201);
 assert.equal(next.status,200);assert.equal(next.body.match.rulesVersion,2);
 assert.equal(next.body.run.wins,1);assert.equal(next.body.match.ring.length,3);
 assert.deepEqual(next.body.draft.deck,ids);assert.equal(next.body.draft.machine,draft.machine);assert.equal(next.body.draft.pilot,draft.pilot);
 assert.equal((await tx.get('players'))[0].chips,100);
 assert.equal((await call('a','cpu',{mode:'next',matchId:started.body.matchId},202)).status,409);
});

test('earned CPU receipt survives lost result, end, reload, cross-account and repeat acknowledgement',async()=>{
 const {call,data,tx}=fixture(false,null,true),time=Date.parse('2026-12-21T22:59:00+09:00');
 const a=await call('a','cpu',{mode:'start',draft},time),m=await tx.get(cpuRunKey('a'));m.match.state.battle.winner='a';m.match.state.window=null;await tx.put(cpuRunKey('a'),m);
 const paid=await call('a','cpu',{mode:'read'},time+120000);
 assert.deepEqual(paid.body.goldenNotices,['2026-12-21']);assert.equal(data.get('players')[0].chips,108);
 await call('a','cpu',{mode:'end'},time+120001);
 assert.equal(data.has(cpuRunKey('a')),false);
 assert.deepEqual((await call('a','shop',{mode:'read'},time+120002)).body.goldenNotices,['2026-12-21']);
 assert.deepEqual((await call('b','shop',{mode:'read'},time+120002)).body.goldenNotices,[]);
 assert.equal((await call('b','golden',{mode:'ack',day:'2026-12-21'},time+120003)).status,400);
 assert.equal((await call('a','golden',{mode:'ack',day:'2026-12-23'},time+120003)).status,400);
 assert.equal((await call('a','golden',{mode:'ack',day:'2026-12-21',amount:5},time+120003)).status,400);
 for(let i=0;i<2;i++)assert.equal((await call('a','golden',{mode:'ack',day:'2026-12-21'},time+120004+i)).status,200);
 assert.deepEqual((await call('a','shop',{mode:'read'},time+120006)).body.goldenNotices,[]);
 assert.equal(data.get('players')[0].chips,108);assert.equal(data.get('players')[1].chips,0);
});
test('earned PvP receipts persist after all three acknowledge and match is deleted',async()=>{
 const {call,data,tx}=fixture(false,null,true),time=Date.parse('2026-12-21T21:00:00+09:00');
 data.get('players').push({id:'c',name:'Third',chips:0});
 await call('a','pvp',{mode:'join',draft},time);await call('b','pvp',{mode:'join',draft},time+100);await call('c','pvp',{mode:'join',draft},time+10100);
 const a=await call('a','pvp',{mode:'read'},time+10100),mid=a.body.id,m=await tx.get(matchKey(mid));m.state.battle.winner='a';m.state.window=null;await tx.put(matchKey(mid),m);
 for(const id of ['a','b'])assert.deepEqual((await call(id,'pvp',{mode:'ack',matchId:mid},time+10101)).body.goldenNotices,['2026-12-21']);
 assert.ok(data.has(matchKey(mid)));assert.deepEqual((await call('c','pvp',{mode:'ack',matchId:mid},time+10101)).body.goldenNotices,['2026-12-21']);
 assert.equal(data.has(matchKey(mid)),false);
 assert.deepEqual(data.get('players').map(p=>p.chips),[120,5,5]);
 for(const id of ['a','b','c'])assert.deepEqual((await call(id,'shop',{mode:'read'},time+10102)).body.goldenNotices,['2026-12-21']);
});

test('past paid days are not replayed or credited; a newly completed match is rewarded and displayed',async()=>{
 const {call,data,tx}=fixture(false,null,true),at=Date.parse('2026-12-23T19:00:00+09:00');
 const ps=await tx.get('players');ps[0].christmasPlayDays2026=['2026-12-21'];await tx.put('players',ps);
 assert.deepEqual((await call('a','shop',{mode:'read'},at)).body.goldenNotices,[]);
 assert.equal(data.get('players')[0].chips,100);
 await call('a','cpu',{mode:'start',draft},at);
 const m=await tx.get(cpuRunKey('a'));m.match.state.battle.winner='a';m.match.state.window=null;await tx.put(cpuRunKey('a'),m);
 const result=await call('a','cpu',{mode:'read'},at+1000);
 assert.equal(result.body.goldenBalance,108);assert.deepEqual(result.body.goldenNotices,['2026-12-23']);
 assert.deepEqual(data.get('players')[0].christmasPlayDays2026,['2026-12-21','2026-12-23']);
});
test('actual deck engine completes CPU match from initial state and pays first daily play regardless of winner',async()=>{
 let seed=32721;const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const {call,data}=fixture(false,null,true,random);
 const deck=['oath','oath','shield','shield','gil','gil','emperor','emperor','arkin','fan','bull','jake'];
 let at=Date.parse('2026-12-23T21:00:00+09:00');
 let r=await call('a','cpu',{mode:'start',draft:{...draft,deck}},at);
 assert.equal(r.status,200);assert.equal(r.body.match.rulesVersion,2);
 for(let i=0;r.body.match?.window&&i<2000;i++){at=Math.max(at+1,r.body.match.window.deadline+1);r=await call('a','cpu',{mode:'read'},at);assert.equal(r.status,200);}
 assert.ok(r.body.match?.winner&&!r.body.match.window,'actual engine reached terminal result');
 const expected=100+5+(r.body.last.won?2:0);
 assert.equal(data.get('players')[0].chips,expected);assert.equal(r.body.goldenBalance,expected);assert.deepEqual(r.body.goldenNotices,['2026-12-23']);
 assert.equal((await call('a','cpu',{mode:'read'},at+1)).body.goldenBalance,expected);
});

test('authenticated shop response always identifies only the caller even outside seasonal event',async()=>{
 const {call}=fixture();
 assert.equal((await call('a','shop',{mode:'read'})).body.self,'a');
 assert.equal((await call('b','shop',{mode:'read'})).body.self,'b');
 assert.equal((await call('unknown','shop',{mode:'read'})).status,403);
});

// Public server flag applies to all new deck matches; saved matches keep their rules.
test('public speed flow applies to new CPU and PvP deck matches, never client flags',async()=>{
 const {tx,data}=fixture();const d={...draft,deck:cards.pilots.filter(p=>!p.chipPrice).map(p=>p.id)};assert.equal(d.deck.length,12);
 let serial=0;const call=async(id,action,input,now,enabled=true)=>battleRoyalRequest(tx,'players',await tx.get('players'),{id},{action,input},now,{random:()=>.4,newId:()=> 'speed'+ ++serial,speedFlowEnabled:enabled});
 const old=await call('a','cpu',{mode:'start',draft:d},0,false);assert.equal(old.status,200);
 const oldRead=await call('a','cpu',{mode:'read'},1);assert.equal(oldRead.body.match.cpuDifficulty,undefined);
 assert.equal(data.get(cpuRunKey('a')).match.state.speedReroll,false);
 const b=await call('b','cpu',{mode:'start',draft:d},2);assert.equal(b.status,200);assert.equal(b.body.match.cpuDifficulty,'NORMAL');
 await call('a','cpu',{mode:'end'},3);const a=await call('a','cpu',{mode:'start',draft:d},4);
 assert.equal(a.body.match.cpuDifficulty,'NORMAL');assert.equal(data.get(cpuRunKey('a')).match.state.speedReroll,true);
 assert.equal((await call('b','cpu',{mode:'read',speedFlowEnabled:true},5)).status,400);
 data.get('players').push({id:'c',name:'Third',chips:0});
 await call('a','pvp',{mode:'join',draft:d},100);await call('b','pvp',{mode:'join',draft:d},101);await call('c','pvp',{mode:'join',draft:d},10101);
 const p=await call('a','pvp',{mode:'read'},10101);assert.equal(p.body.kind,'match');
 const m=await tx.get(matchKey(p.body.id));assert.equal(m.state.speedReroll,true);assert.equal(m.state.instantChoices,true);assert.equal(p.body.match.cpuDifficulty,undefined);
 const same=await call('b','pvp',{mode:'read'},10102,false);assert.equal(same.body.id,p.body.id);assert.equal((await tx.get(matchKey(p.body.id))).state.speedReroll,true);
});

test('unified CPU candidate requires a trusted server option; existing matches and balances remain unchanged',async()=>{
 const d={...draft,deck:cards.pilots.filter(p=>!p.chipPrice).map(p=>p.id)};
 const {tx,data}=fixture();let serial=0;
 const call=(actor,input,enabled=false,now=0)=>battleRoyalRequest(tx,'players',data.get('players'),{id:actor},{action:'cpu',input},now,{random:()=>.4,newId:()=> 'candidate'+ ++serial,unifiedCpuCandidate:enabled});
 assert.equal((await call('a',{mode:'start',draft:{...d,unifiedCombat:true}})).status,400);
 const old=await call('a',{mode:'start',draft:d});
 assert.equal(old.status,200);assert.equal(old.body.match.unifiedCombat,undefined);
 const continued=await call('a',{mode:'read'},true,1);
 assert.equal(continued.body.matchId,old.body.matchId);assert.equal(continued.body.match.unifiedCombat,undefined);
 const candidate=await call('b',{mode:'start',draft:d},true);
 assert.equal(candidate.status,200);assert.equal(candidate.body.match.ring.length,3);assert.equal(candidate.body.match.unifiedCombat,true);
 assert.equal(data.get(cpuRunKey('b')).match.state.speedReroll,false);
 const resumed=await call('b',{mode:'read'},false,1);
 assert.equal(resumed.body.matchId,candidate.body.matchId);assert.equal(resumed.body.match.unifiedCombat,true);
 assert.deepEqual(data.get('players').map(p=>p.chips),[100,0]);
});

test('owner preview CPU is pinned and isolated from live runs, membership, wallet and ranking',async()=>{
 const {tx,data}=fixture();const id='a'.repeat(32),other='b'.repeat(32);
 const live={sentinel:'live CPU'},member={sentinel:'live PvP'};
 data.set('rear-line-preview-owner-v1',{id});data.set(cpuRunKey(id),live);data.set('br:v1:member:'+id,member);
 const players=structuredClone(data.get('players'));const snapshot=structuredClone(data);
 const d={...draft,deck:cards.pilots.filter(p=>!p.chipPrice).map(p=>p.id)};
 let serial=0;const call=(actor,input,now=0)=>ownerCpuPreviewRequest(tx,actor,input,now,{cards,allowedPilots:d.deck,playerKey:'players',random:()=>.4,newId:()=> 'preview'+ ++serial,christmasEvent:true});
 for(const actor of [null,{id:other}])assert.equal((await call(actor,{mode:'read'})).status,403);
 assert.equal((await call({id},{mode:'ranking'})).status,404);
 assert.equal((await call({id},{mode:'start',draft})).status,400);
 const start=await call({id},{mode:'start',draft:d});
 assert.equal(start.status,200);assert.equal(start.body.match.unifiedCombat,true);assert.equal(start.body.match.ring.length,3);
 const key=previewCpuRunKey(id),r=await tx.get(key);
 assert.equal(r.match.goldenStartedAt,undefined);
 r.match.state.battle.winner=id;r.match.state.window=null;await tx.put(key,r);
 const end=await call({id},{mode:'read'},100);
 assert.equal(end.status,200);assert.equal(end.body.last.won,true);assert.equal(end.body.last.chips,0);assert.equal(end.body.run.wins,1);
 assert.equal((await call({id},{mode:'read'},101)).body.run.wins,1);
 const next=await call({id},{mode:'next',matchId:start.body.matchId},102);
 assert.equal(next.status,200);assert.equal(next.body.run.wins,1);assert.notEqual(next.body.matchId,start.body.matchId);
 assert.equal((await call({id},{mode:'end'},103)).status,200);assert.equal(data.has(key),false);
 assert.deepEqual(data.get('players'),players);assert.deepEqual(data,snapshot);
});
