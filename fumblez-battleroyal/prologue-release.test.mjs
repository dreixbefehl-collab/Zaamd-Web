import test from 'node:test';
import assert from 'node:assert/strict';
import {availableCards,newlyUnlockedCards} from './progress-cards.mjs';
import {lessonRequest} from './lesson-service.mjs';
import {GUEST_KEY} from '../rear-line-guests.mjs';
import {steps} from './inma-lesson.mjs';
import {PROLOGUE_PROGRESS_KEY,analyticsPage} from '../rear-line-analytics.mjs';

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

test('public prologue analytics records last exact scene, explicit skip and confirmed completion; owner excluded',async()=>{
 const now=Date.parse('2026-12-30T23:30:00+09:00'),owner={id:'a'.repeat(32),name:'Zar1.'},guest={id:'b'.repeat(32),guest:true,name:'guest'},member={id:'c'.repeat(32),name:'member'};
 const map=new Map([['players',[owner,member]],[GUEST_KEY,[guest]],['rear-line-preview-owner-v1',{id:owner.id}]]),tx={get:async k=>structuredClone(map.get(k)),put:async(k,v)=>map.set(k,structuredClone(v)),delete:async k=>map.delete(k)};
 let n=0;const call=(actor,mode,extra={},released=true)=>lessonRequest(tx,'players',actor,{mode,...extra},now,()=>String(++n).padStart(32,'0'),{released});
 const id=(await call(guest,'lesson-start')).body.id;assert.equal((await call(guest,'lesson-progress',{id,index:3})).status,200);await call(guest,'lesson-progress',{id,index:1});
 const first=steps.findIndex(s=>s.kind);assert.equal((await call(guest,'lesson-progress',{id,index:first+1})).status,409);
 let row=map.get(PROLOGUE_PROGRESS_KEY).days[0];assert.equal(row.guest.p3,1);assert.equal(row.guest.loading,0);assert.equal(row.events,2);
 await call(guest,'lesson-skip',{id,index:4});row=map.get(PROLOGUE_PROGRESS_KEY).days[0];assert.equal(row.guest.p3,0);assert.equal(row.guest.s4,1);
 assert.equal((await call(guest,'lesson-progress',{id,index:5})).status,409);
 const m=(await call(member,'lesson-start')).body.id;for(let i=0;i<steps.length;i++)if(steps[i].kind||i===steps.length-1)assert.equal((await call(member,'lesson-step',{id:m,index:i,answer:steps[i].answer??'next'})).status,200);
 row=map.get(PROLOGUE_PROGRESS_KEY).days[0];assert.equal(row.member.complete,1);assert.equal(Object.values(row.member).reduce((a,b)=>a+b,0),1);assert.equal(Object.values(row.guest).reduce((a,b)=>a+b,0),1);
 const before=structuredClone(map.get(PROLOGUE_PROGRESS_KEY));const o=(await call(owner,'lesson-start')).body.id;await call(owner,'lesson-progress',{id:o,index:2});await call(owner,'lesson-skip',{id:o,index:3});assert.deepEqual(map.get(PROLOGUE_PROGRESS_KEY),before);
 assert.ok(!JSON.stringify(before).includes(guest.id));assert.ok(!JSON.stringify(before).includes(member.id));
 const html=analyticsPage({day:row.day,days:[],visitorSince:null,prologueDays:[row]});assert.match(html,/プロローグ詳細/);assert.match(html,/途中終了 ｜ 05\/125（4%地点）/);assert.match(html,/プロローグ完了/);assert.match(html,/最終到達区間/);assert.match(html,/導入・ブルとファン登場 ｜ 1〜9\/125/);assert.match(html,/反撃・ファン撃破 ｜ 31〜63\/125/);assert.match(html,/場面ごとの内訳（全125場面）/);
});

test('lesson-read returns only the equipped public profile icon, matching regular battle',async()=>{
 const tx={get:async()=>undefined};
 for(const [actor,icon] of [[{id:'member',name:'登録名',icon:'king',ownedIcons:['king']},'king'],[{id:'member',name:'登録名',icon:'king',ownedIcons:[]},'guest'],[{id:'guest',guest:true,icon:'king',ownedIcons:['king']},'guest']]){
  const r=await lessonRequest(tx,'players',actor,{mode:'lesson-read'},1,()=> 'unused',{released:true});assert.equal(r.body.playerIcon,icon);
 }
});
