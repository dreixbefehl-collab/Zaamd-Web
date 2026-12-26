import test from 'node:test';import assert from 'node:assert/strict';
import {cards} from './cards-data.mjs';import {starterDeck} from './pilot-deck.mjs';
import {battleRoyalRequest} from './api.mjs';import {cpuRunKey} from './cpu-service.mjs';import {matchKey,BR_BROADCAST_KEY} from './pvp-service.mjs';
const draft={machine:'将',pilot:'bull',counts:[3,3,3],formCounts:[3,3,3],defenseCount:5,deck:starterDeck(cards)};
function fixture(){const data=new Map([['players',['a','b','c','d'].map(id=>({id,name:id,chips:100}))]]);const tx={get:async k=>structuredClone(data.get(k)),put:async(k,v)=>data.set(k,structuredClone(v)),delete:async k=>data.delete(k)};let serial=0;const req=(id,action,input,now)=>battleRoyalRequest(tx,'players',structuredClone(data.get('players')),{id},{action,input},now,{random:()=>.42,newId:()=> 'm'+ ++serial,threePlayerEnabled:true,broadcastEnabled:true});return {data,req};}
test('public CPU uses tested fast three-player stages, credits real rewards once, and retains rank',async()=>{const {data,req}=fixture();let r=await req('a','cpu',{mode:'start',draft},0);assert.equal(r.status,200);assert.equal(r.body.stage,1);assert.equal(r.body.match.ring.length,3);assert.equal(r.body.match.fastRules,true);const k=cpuRunKey('a');for(let stage=1;stage<=11;stage++){const save=data.get(k);save.match.state.battle.winner='a';save.match.state.window=null;data.set(k,save);r=await req('a','cpu',{mode:'read'},stage*10);assert.equal(r.body.last.chips,stage===7||stage===8?10:stage>=9?15:5);assert.equal(r.body.run.size,3);assert.equal(r.body.run.wins,stage);assert.deepEqual((await req('a','cpu',{mode:'read'},stage*10+1)).body.last,r.body.last);r=await req('a','cpu',{mode:'next',matchId:r.body.matchId},stage*10+2);assert.equal(r.body.stage,stage+1);}assert.equal(data.get('players')[0].chips,195);assert.equal((await req('a','cpu',{mode:'ranking'},200)).body.top[0].streak,11);});
test('ONLINE waits for three real players, freezes CPU saves, opens arena and awards 20 once',async()=>{const {data,req}=fixture();const a=await req('a','cpu',{mode:'start',draft},0);await req('a','pvp',{mode:'join',draft},1);await req('b','pvp',{mode:'join',draft},2);assert.equal((await req('a','pvp',{mode:'read'},15000)).body.kind,'waiting');assert.equal(data.get(cpuRunKey('a')).suspendedAt,null);let r=await req('c','pvp',{mode:'join',draft},15001);assert.equal(r.status,200);assert.equal(r.body.kind,'match');assert.equal(r.body.match.ring.length,3);assert.equal(r.body.match.fastRules,true);assert.equal(data.get(cpuRunKey('a')).suspendedAt,15001);assert.equal(data.get(BR_BROADCAST_KEY).id,r.body.broadcastId);const watch=await req('d','spectate',{mode:'read',id:r.body.broadcastId},15002);assert.equal(watch.status,200);assert.equal(watch.body.match.fastRules,true);assert.equal(watch.body.match.ring.length,3);assert.equal(watch.body.self,null);const m=data.get(matchKey(r.body.id));m.state.battle.winner='a';m.state.window=null;data.set(matchKey(r.body.id),m);const settled=await req('a','pvp',{mode:'read'},15003);assert.equal(settled.body.reward.chips,20);assert.equal((await req('a','pvp',{mode:'read'},15004)).body.reward.chips,20);assert.equal(data.get('players')[0].chips,120);await req('a','pvp',{mode:'ack',matchId:r.body.id},15005);const resumed=await req('a','cpu',{mode:'read'},15006);assert.equal(resumed.body.matchId,a.body.matchId);assert.equal(resumed.body.suspended,false);});

test('CPU names follow descending base SP, not seat, ID order or spent SP',async()=>{
 const {data,req}=fixture();const start=await req('a','cpu',{mode:'start',draft},0);
 assert.equal(start.status,200);
 const key=cpuRunKey('a'),low=cards.machines.find(m=>m.name==='衛'),high=cards.machines.find(m=>m.name==='官');
 assert.ok(high.sp>low.sp);
 const labels=r=>Object.fromEntries(Object.entries(r.body.profiles).map(([id,p])=>[id,p.name]));
 const rings=[['bot-1','a','bot-2'],['bot-2','bot-1','a'],['a','bot-2','bot-1']];
 for(const [first,second] of [[low,high],[high,low],[high,high]]){
  const expected={'a':'a','bot-1':first.sp>=second.sp?'CPU1':'CPU2','bot-2':first.sp>=second.sp?'CPU2':'CPU1'};
  for(const ring of rings){
   const save=data.get(key),b=save.match.state.battle;b.ring=ring;
   for(const [id,m] of [['bot-1',first],['bot-2',second]])Object.assign(b.players[id],{machine:m.name,sp:m.sp,spUsed:false});
   data.set(key,save);
   const r=await req('a','cpu',{mode:'read'},1);
   assert.equal(r.status,200);assert.deepEqual(r.body.match.ring,ring);assert.deepEqual(labels(r),expected);
   const spent=data.get(key);const fastId=expected['bot-1']==='CPU1'?'bot-1':'bot-2';spent.match.state.battle.players[fastId].spUsed=true;data.set(key,spent);
   const after=await req('a','cpu',{mode:'read'},2);assert.equal(after.status,200);assert.deepEqual(labels(after),expected);
  }
 }
});
