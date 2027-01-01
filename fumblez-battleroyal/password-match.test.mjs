import test from 'node:test';
import assert from 'node:assert/strict';
import {cards} from './cards-data.mjs';
import {starterDeck} from './pilot-deck.mjs';
import {pvpRequest,matchKey,advanceDueBattleRoyal,nextBattleRoyalDue,PASSWORD_QUEUES_KEY,QUEUE_LEASE_MS} from './pvp-service.mjs';
import {settleBattleRoyalReward} from './wallet.mjs';
const draft={machine:'士',pilot:'bull',counts:[3,3,3],formCounts:[3,3,3],defenseCount:5,deck:starterDeck(cards)};
function fixture(random=()=>.4){
 const data=new Map([['players',['a','b','c','d','e','f','g','h'].map(id=>({id,chips:0}))]]);
 const tx={get:async k=>structuredClone(data.get(k)),put:async(k,v)=>data.set(k,structuredClone(v)),delete:async k=>data.delete(k)};
 let serial=0;
 const req=(id,input,now=1)=>pvpRequest(tx,{id},input,now,{cards,allowedPilots:cards.pilots.map(x=>x.id),random,newId:()=> 'm'+ ++serial,threePlayerEnabled:true,playerKey:'players',broadcastEnabled:true,christmasEvent:true});
 const join=(id,password,now=1)=>req(id,{mode:'join',draft,...(password===undefined?{}:{password})},now);
 return {data,tx,req,join};
}
test('separate password rooms, ordinary queue, reload, three-person broadcast and five CHIP',async()=>{
 const {data,req,join}=fixture();
 assert.equal((await join('a','Ab12')).body.lobby.privateMatch,true);
 assert.equal((await join('b','ZZ99')).body.lobby.count,1);
 assert.equal((await join('d')).body.lobby.count,1);
 assert.equal((await join('a')).status,409);
 assert.equal((await join('d','AB12')).status,409);
 assert.equal((await join('e','ab12')).body.lobby.count,2);
 assert.equal((await req('a',{mode:'read'})).body.lobby.count,2);
 const r=(await join('f','AB12')).body;
 assert.equal(r.kind,'match');assert.equal(r.privateMatch,true);
 assert.deepEqual(new Set(r.match.ring),new Set(['a','e','f']));assert.ok(r.broadcastId);
 assert.equal((await req('a',{mode:'read'})).body.id,r.id);
 assert.equal((await req('b',{mode:'read'})).body.lobby.count,1);
 assert.equal((await req('d',{mode:'read'})).body.lobby.count,1);
 const m=data.get(matchKey(r.id));assert.equal(m.goldenParticipation,undefined);
 m.state.battle.winner='a';m.state.window=null;data.set(matchKey(r.id),m);
 const end=(await req('a',{mode:'read'},2)).body;assert.equal(end.reward.chips,5);assert.equal(end.privateMatch,true);
 assert.equal(data.get('players').find(p=>p.id==='a').chips,5);
 await req('a',{mode:'ack',matchId:r.id},3);await req('e',{mode:'ack',matchId:r.id},3);await req('f',{mode:'ack',matchId:r.id},3);
 await join('g');const normal=(await join('h')).body;assert.deepEqual(new Set(normal.match.ring),new Set(['d','g','h']));assert.equal(normal.privateMatch,undefined);
 const n=data.get(matchKey(normal.id));n.state.battle.winner='d';n.state.window=null;data.set(matchKey(normal.id),n);
 assert.equal((await req('d',{mode:'read'},4)).body.reward.chips,20);
});
test('cancel, expiration, and invalid passwords do not mix queues',async()=>{
 const {data,req,join}=fixture();
 assert.equal((await join('a','')).status,400);
 assert.equal((await join('a','　 ')).status,400);
 assert.equal((await join('a','あ'.repeat(17))).status,400);
 assert.equal((await join('a','猫\u0000')).status,400);
 assert.equal((await join('a','猫\u200B')).status,400);
 await join('a','1234');await join('b','1234');
 assert.equal((await req('a',{mode:'leave'})).body.kind,'idle');
 assert.equal((await req('b',{mode:'read'})).body.lobby.count,1);
 assert.equal((await req('b',{mode:'read'},QUEUE_LEASE_MS+2)).body.kind,'idle');
 assert.deepEqual(data.get(PASSWORD_QUEUES_KEY),{});
 assert.equal((await join('a','4321',QUEUE_LEASE_MS+3)).body.lobby.count,1);
});
test('private reward receipt is zero without a valid account or guest and on retry',async()=>{
 const {tx,data}=fixture();const m={privateMatch:true,finishedAt:1,state:{window:null,battle:{winner:'guest',ring:['guest','a','b'],players:{guest:{cpu:false}},fastRules:true}}};
 assert.equal((await settleBattleRoyalReward(tx,'players',m,1,'pvp',true)).chips,0);
 assert.equal((await settleBattleRoyalReward(tx,'players',m,2,'pvp',true)).chips,0);
 assert.equal(data.get('players').every(p=>p.chips===0),true);
});

test('password victory pays five once via deadline settlement, no other account credited',async()=>{
 const {data,tx,req,join}=fixture();await join('a','ROOM');await join('b','ROOM');const r=(await join('c','ROOM')).body;
 const m=data.get(matchKey(r.id));m.state.battle.winner='a';m.state.window=null;data.set(matchKey(r.id),m);
 await advanceDueBattleRoyal(tx,'players',1000000,()=>.4,true);
 assert.equal((await req('a',{mode:'read'},1000001)).body.reward.chips,5);
 assert.equal((await req('b',{mode:'read'},1000002)).body.reward.chips,5);
 assert.deepEqual(data.get('players').map(p=>p.chips),[5,0,0,0,0,0,0,0]);
});

// Advance the real authoritative engine at its own deadlines, without forcing
// HP, dice, elimination, winner, or result state. Reuse the same reward path.
test('password matches naturally conclude with one survivor and five CHIP',async()=>{
 for(const seed of [1,21,97,2027,91273,314159]){
  let x=seed;const random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);
  const {data,tx,req,join}=fixture(random);
  await join('a','NATURAL');await join('b','NATURAL');const started=(await join('c','NATURAL')).body;
  let now=1,steps=0,m=data.get(matchKey(started.id));
  while(!m.reward&&steps<4000){
   const due=await nextBattleRoyalDue(tx);assert.ok(Number.isFinite(due),'missing deadline seed '+seed);
   now=Math.max(now+1,due);await advanceDueBattleRoyal(tx,'players',now,random,true);
   m=data.get(matchKey(started.id));assert.ok(m);steps++;
  }
  assert.ok(m.reward,'match did not naturally finish seed '+seed);
  const winner=m.state.battle.winner;assert.ok(['a','b','c'].includes(winner));assert.equal(m.state.battle.eliminated.length,2);
  assert.equal(m.reward.chips,5);assert.equal(m.reward.winner,winner);
  for(const id of ['a','b','c']){const result=(await req(id,{mode:'read'},now+1)).body;assert.equal(result.finished,true);assert.equal(result.match.winner,winner);assert.equal(result.reward.chips,5);}
  assert.equal(data.get('players').reduce((n,p)=>n+p.chips,0),5);assert.equal(data.get('players').find(p=>p.id===winner).chips,5);
  for(const id of ['a','b','c'])await req(id,{mode:'ack',matchId:started.id},now+2);
  assert.equal(data.has(matchKey(started.id)),false);
 }
});

test('Japanese password codes, single characters, NFC, and 16 Unicode characters',async()=>{
 const {data,req,join}=fixture();
 assert.equal((await join('a','猫')).body.lobby.count,1);
 assert.equal((await join('b','あ')).body.lobby.count,1);
 assert.equal((await join('c','ポテトチップス')).body.lobby.count,1);
 assert.equal((await join('d','ホ\u309aテトチップス')).body.lobby.count,2);
 const r=(await join('e','ポテトチップス')).body;
 assert.equal(r.kind,'match');assert.deepEqual(new Set(r.match.ring),new Set(['c','d','e']));
 assert.equal((await req('a',{mode:'read'})).body.lobby.count,1);
 assert.equal((await req('b',{mode:'read'})).body.lobby.count,1);
 assert.equal((await join('f','𠮷'.repeat(16))).body.lobby.count,1);
 assert.equal((await join('g','𠮷'.repeat(17))).status,400);
 assert.equal((await join('g','__proto__')).body.lobby.count,1);
 assert.ok(Object.hasOwn(data.get(PASSWORD_QUEUES_KEY),'r:__PROTO__'));
 assert.equal((await join('h','猫')).body.lobby.count,2);
});
