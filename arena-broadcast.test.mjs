import test from 'node:test';
import assert from 'node:assert/strict';
import {selectArenaBroadcast,arenaBroadcastInfo,arenaStartedIds,currentArenaBroadcast} from './arena-broadcast.mjs';
const now=10000;
function room(n,type='ONLINE'){
 return {host:'private-host',guest:'private-guest',expiresAt:now+10000,autoMatch:type==='ONLINE',rearChallenge:type==='REAR LINE',spectatorId:'12345678-1234-1234-1234-'+String(n).padStart(12,'0'),game:{phase:'battle',battle:{cells:Array.from({length:35},()=>[]),score:{white:0,black:0},revision:1,round:1,turn:'white',result:null}}};
}
test('eligible human matches are uniformly indexed, excluding FRIEND, setup, expired and completed',()=>{
 for(const [draw,index] of [[0,1],[0.499,1],[0.5,2],[0.9999,2]]){
  const a=room(1),b=room(2,'REAR LINE'),f=room(3,'FRIEND'),p=room(4),e=room(5),d=room(6);
  p.game.phase='placement';e.expiresAt=now;d.game.battle.result={winner:'white'};
  const selected=selectArenaBroadcast({f,p,a,e,b,d},now,new Set(),{random:()=>draw});
  assert.equal(selected.room,index===1?a:b);assert.equal(selected.changed,true);
  assert.equal([a,b,f,p,e,d].filter(x=>x.arenaBroadcast).length,1);
 }
});
test('ongoing selection persists; only a NEW start can take over after completion',()=>{
 const a=room(1),b=room(2,'REAR LINE'),rooms={a,b};
 assert.equal(selectArenaBroadcast(rooms,now,new Set(),{random:()=>0}).room,a);
 assert.deepEqual(selectArenaBroadcast(rooms,now,new Set(),{random:()=>{throw Error('not called')}}),{room:a,changed:false});
 const old=arenaStartedIds(rooms);
 a.game.battle.result={winner:'black',reason:'相手退出'};
 assert.deepEqual(selectArenaBroadcast(rooms,now,old),{room:null,changed:false});
 const c=room(3);rooms.c=c;
 assert.equal(selectArenaBroadcast(rooms,now,old,{random:()=>0}).room,c);
 assert.equal(c.arenaStartedAt,now);assert.equal(b.arenaBroadcast,undefined);
 c.game.battle.result={winner:'white'};
 b.game.battle.result={winner:'white'};
 assert.deepEqual(selectArenaBroadcast(rooms,now),{room:null,changed:false});
});
test('lobby response has no board, private credentials, performance or room code',()=>{
 const a=room(1);a.playerIds={host:'private-id'};assert.deepEqual(arenaBroadcastInfo(a,now),{active:false});
 selectArenaBroadcast({privateCode:a},now,new Set(),{random:()=>0});
 assert.deepEqual(arenaBroadcastInfo(a,now),{active:true,id:a.spectatorId,kind:'ONLINE'});
 a.expiresAt=now;assert.deepEqual(arenaBroadcastInfo(a,now),{active:false});
});

test('CPU reservation blocks new human start; lobby reads never select old battles',()=>{
 const a=room(1),rooms={a};
 assert.deepEqual(selectArenaBroadcast(rooms,now,new Set(),{cpuActive:true}),{room:null,changed:false});
 assert.equal(currentArenaBroadcast(rooms,now),null);
 assert.deepEqual(selectArenaBroadcast(rooms,now,arenaStartedIds(rooms)),{room:null,changed:false});
 assert.equal(a.arenaBroadcast,undefined);
});

import {ARENA_SLOT_KEY,activeArenaSlot,advanceArenaSlot,reserveArenaCpu,releaseArenaCpu} from './arena-broadcast.mjs';
test('one authoritative slot: human blocks CPU, CPU blocks human, no late selection',()=>{
 const a=room(1),rooms={a},cpuId='12345678-1234-1234-1234-000000000090';
 let slot=advanceArenaSlot(rooms,now,new Set(),null,{random:()=>0});
 assert.deepEqual(slot,{kind:'HUMAN',id:a.spectatorId,startedAt:now});
 assert.equal(ARENA_SLOT_KEY,'arena-broadcast-slot-v1');
 assert.deepEqual(reserveArenaCpu(rooms,now,slot,cpuId),{slot,acquired:false});
 a.game.battle.result={winner:'white'};
 const before=arenaStartedIds(rooms);
 slot=advanceArenaSlot(rooms,now+1,before,slot);
 assert.equal(slot,null);
 const reserved=reserveArenaCpu(rooms,now+1,slot,cpuId);
 assert.equal(reserved.acquired,true);slot=reserved.slot;
 const b=room(2);rooms.b=b;
 assert.deepEqual(advanceArenaSlot(rooms,now+2,before,slot),slot);
 assert.equal(b.arenaBroadcast,undefined);
 assert.equal(reserveArenaCpu(rooms,now+2,slot,'12345678-1234-1234-1234-000000000091').acquired,false);
 assert.deepEqual(releaseArenaCpu(slot,'wrong'),slot);
 assert.deepEqual(activeArenaSlot(rooms,now+90000,slot),slot);
 slot=releaseArenaCpu(slot,cpuId);assert.equal(slot,null);
 const alreadyStarted=arenaStartedIds(rooms);
 assert.equal(advanceArenaSlot(rooms,now+3,alreadyStarted,slot),null);
 const c=room(3);rooms.c=c;
 slot=advanceArenaSlot(rooms,now+4,alreadyStarted,slot,{random:()=>0});
 assert.equal(slot.id,c.spectatorId);assert.equal(b.arenaBroadcast,undefined);
 assert.deepEqual(releaseArenaCpu(slot,c.spectatorId),slot);
});
test('existing human marker is adopted without reselecting and releases after expiry',()=>{
 const a=room(1),rooms={a};
 selectArenaBroadcast(rooms,now,new Set(),{random:()=>0});
 const slot=advanceArenaSlot(rooms,now+1,arenaStartedIds(rooms),undefined);
 assert.equal(slot.startedAt,now);
 assert.equal(advanceArenaSlot(rooms,a.expiresAt,arenaStartedIds(rooms),slot),null);
});
