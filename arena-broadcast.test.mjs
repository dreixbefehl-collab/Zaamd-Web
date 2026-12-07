import test from 'node:test';
import assert from 'node:assert/strict';
import {selectArenaBroadcast,arenaBroadcastInfo} from './arena-broadcast.mjs';
const now=10000;
function room(n,type='ONLINE'){
 return {host:'private-host',guest:'private-guest',expiresAt:now+10000,autoMatch:type==='ONLINE',rearChallenge:type==='REAR LINE',spectatorId:'12345678-1234-1234-1234-'+String(n).padStart(12,'0'),game:{phase:'battle',battle:{cells:Array.from({length:35},()=>[]),score:{white:0,black:0},revision:1,round:1,turn:'white',result:null}}};
}
test('eligible human matches are uniformly indexed, excluding FRIEND, setup, expired and completed',()=>{
 for(const [draw,index] of [[0,1],[0.499,1],[0.5,2],[0.9999,2]]){
  const a=room(1),b=room(2,'REAR LINE'),f=room(3,'FRIEND'),p=room(4),e=room(5),d=room(6);
  p.game.phase='placement';e.expiresAt=now;d.game.battle.result={winner:'white'};
  const selected=selectArenaBroadcast({f,p,a,e,b,d},now,()=>draw);
  assert.equal(selected.room,index===1?a:b);assert.equal(selected.changed,true);
  assert.equal([a,b,f,p,e,d].filter(x=>x.arenaBroadcast).length,1);
 }
});
test('ongoing selection persists; later eligible match can take over after completion',()=>{
 const a=room(1),b=room(2,'REAR LINE'),rooms={a,b};
 assert.equal(selectArenaBroadcast(rooms,now,()=>0).room,a);
 assert.deepEqual(selectArenaBroadcast(rooms,now,()=>{throw Error('not called')}),{room:a,changed:false});
 a.game.battle.result={winner:'black',reason:'相手退出'};
 assert.equal(selectArenaBroadcast(rooms,now,()=>0).room,b);
 b.game.battle.result={winner:'white'};
 assert.deepEqual(selectArenaBroadcast(rooms,now),{room:null,changed:false});
});
test('lobby response has no board, private credentials, performance or room code',()=>{
 const a=room(1);a.playerIds={host:'private-id'};assert.deepEqual(arenaBroadcastInfo(a,now),{active:false});
 selectArenaBroadcast({privateCode:a},now,()=>0);
 assert.deepEqual(arenaBroadcastInfo(a,now),{active:true,id:a.spectatorId,kind:'ONLINE'});
 a.expiresAt=now;assert.deepEqual(arenaBroadcastInfo(a,now),{active:false});
});
