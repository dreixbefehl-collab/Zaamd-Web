import test from 'node:test';
import assert from 'node:assert/strict';
import {availableCards,newlyUnlockedCards} from './progress-cards.mjs';
import {lessonRequest} from './lesson-service.mjs';
import {GUEST_KEY} from '../rear-line-guests.mjs';

test('paid pilot ownership unlocks exactly its machine, even before first stage clear',()=>{
 for(const [pilot,machine] of [['emperor-master','帝'],['bull-master','騎'],['inma','騎'],['kul-master','騎'],['arkin-master','王']]){
  assert.deepEqual(availableCards(0,[pilot]),{machines:['士',machine],pilots:['arts',pilot]});
 }
 assert.deepEqual(availableCards(0,['bull-master','inma','kul-master']).machines,['士','騎']);
 assert.ok(!newlyUnlockedCards(3,4,[],[],['inma']).unlockedMachines.includes('騎'));
 assert.deepEqual(availableCards(0,['untrusted']),{machines:['士'],pilots:['arts']});
});
test('public first entry is per actor, independent of old private lesson and replay',async()=>{
 const member={id:'member',name:'登録名'},guest={id:'guest',name:'名無しの騎士',guest:true},map=new Map([['players',[member]],[GUEST_KEY,[guest]],['br:owner-lesson:2:member',{phase:'reward',id:'old'}]]);
 const tx={get:async k=>structuredClone(map.get(k)),put:async(k,v)=>map.set(k,structuredClone(v)),delete:async k=>map.delete(k)};
 const call=async(id,mode,extra={})=>lessonRequest(tx,'players',(await tx.get(id==='guest'?GUEST_KEY:'players'))[0],{mode,...extra},1,()=>id+'-lesson',{released:true});
 for(const id of ['member','guest']){
  assert.deepEqual((await call(id,'lesson-entry')).body,{first:true});
  const s=await call(id,'lesson-start');assert.equal(s.body.cursor,0);
  assert.deepEqual((await call(id,'lesson-entry')).body,{first:false});
  assert.equal((await call(id,'lesson-skip',{id:s.body.id})).status,200);
  assert.deepEqual((await call(id,'lesson-entry')).body,{first:false});
  assert.equal((await call(id,'lesson-start')).body.cursor,0);
 }
 assert.equal(map.get('br:owner-lesson:2:member').id,'old');
});

test('boss stages never unlock colored pilots without ownership',()=>{
 const normal=availableCards(6,[],['官','軍']);
 for(let stage=7;stage<=11;stage++){
  assert.deepEqual(availableCards(stage,[],['官','軍']),normal);
  assert.deepEqual(newlyUnlockedCards(stage-1,stage,['官','軍']),{unlocked:[],unlockedMachines:[]});
 }
});
