import test from 'node:test';
import assert from 'node:assert/strict';
import {simulate,normalizeFormOrder,normalizeZarTarget} from './engine.mjs';
import {initialPlayback,applyFrame} from './playback.mjs';
import {normalizeDraft} from './arena-entry.mjs';

const mk=(machine,pilot,patch,zarTarget)=>({machine,pilot,...(patch?{patch}:{}),...(zarTarget!==undefined?{zarTarget}:{}),target:null,...(machine==='knight'?{formOrder:[2,3,1],formDice:[[0,0,10],[10,0,0],[0,10,0]]}:{dice:[0,0,10]})});
const all=[mk('knight','bull_alt','zar',1),mk('king','arkin_alt','zar',0),mk('emperor','emperor_alt','zar',0),mk('knight','kur','zar',2)];
const single=[mk('knight','bull_alt','booster'),mk('king','arkin_alt','zar',0),mk('emperor','emperor_alt','barrier'),mk('knight','kur','barrier')];
const rules={rulesVersion:17,blackAllowPatches:true,whiteAllowPatches:true};

test('v17 validates ally-only target and ordered forms; retains the fallback form',()=>{
 assert.equal(normalizeZarTarget(null,0),1);
 assert.equal(normalizeZarTarget(null,3),0);
 for(const n of [-1,0,4,1.5,'1'])assert.throws(()=>normalizeZarTarget(n,0),/invalid_zar_target/);
 assert.deepEqual(normalizeFormOrder(null,[0,10,0]),[2,1]);
 for(const f of [[2,3],[1,2,2],[],[1,4]])assert.throws(()=>normalizeFormOrder(f),/invalid_form_order/);
 assert.deepEqual(normalizeFormOrder([3,1]),[3,1]);
 const draft=normalizeDraft(single,{rulesVersion:17});
 assert.equal(draft[1].zarTarget,0);
 assert.deepEqual(draft[0].formOrder,[2,3,1]);
 assert.throws(()=>normalizeDraft([{...all[0],zarTarget:0},...all.slice(1)],{rulesVersion:17}),/invalid_zar_target/);
 assert.throws(()=>normalizeDraft(all,{rulesVersion:16}),/invalid_slot/);
});

test('v17 atomic ally-only awakening and one-use alternate forms: 900 complete matches and playback',()=>{
 let revivals=0,awakenings=0,spent=0,lastUntriggered=0;
 for(let seed=1;seed<=300;seed++)for(let mode=0;mode<3;mode++){
  const left=mode===0?all:mode===1?single:[],right=mode===0?all:single;
  const m=simulate(left,right,{...rules,seed,blackAutoCustomize:mode===2});
  assert.ok(m.winner,'unresolved seed '+seed);
  let state=initialPlayback(m.configs,17),seen=new Set(),awakened=new Set();
  for(const e of m.events){
   if(e.type==='roll'){
    state=applyFrame(state,{kind:'dice',units:e.units,faces:e.raw,locked:e.raw.map(a=>a?.map(()=>true)??null),additional:e.additional,discarded:e.discarded});continue;
   }
   if(e.awakened){
    const side=e.unit.split(':')[0],trigger=state.units[e.trigger];
    assert.equal(trigger.patch,'zar');assert.notEqual(e.trigger,e.unit);
    assert.equal(e.unit,side+':'+trigger.zarTarget);
    assert.equal(e.inherited,trigger.pilot);assert.equal(e.inheritedSource,e.trigger);
    assert.ok(!awakened.has(side));awakened.add(side);awakenings++;
    if(state.units[e.unit].destroyed)revivals++;
    const alive=Object.values(state.units).filter(u=>u.id.startsWith(side+':')&&u.hp>0);
    assert.ok(alive.length>0);assert.equal(e.hp,alive.reduce((n,u)=>n+u.hp,0));
    assert.deepEqual(e.sacrificed.slice().sort(),alive.filter(u=>u.id!==e.unit).map(u=>u.id).sort());
    for(const k of [...seen])if(k.startsWith(e.unit+'|'))seen.delete(k);
   }
   if(e.type==='form-break'){
    assert.equal(e.kind,'spent');const key=e.unit+'|'+e.lost;
    assert.ok(!seen.has(key));seen.add(key);spent++;
   }
   if(e.type==='destroy'&&!e.sacrifice&&state.units[e.unit].patch==='zar'&&!awakened.has(e.unit.split(':')[0])&&!Object.values(state.units).some(u=>u.id!==e.unit&&u.id.startsWith(e.unit.split(':')[0]+':')&&u.hp>0))lastUntriggered++;
   state=applyFrame(state,{kind:'event',event:e});
  }
  for(const u of [...m.teams.black,...m.teams.white]){
   assert.equal(state.units[u.id].hp,u.hp);
   assert.equal(state.units[u.id].form,u.form);
   assert.deepEqual(state.units[u.id].lostForms,u.lostForms);
  }
 }
 assert.ok(revivals>0&&awakenings>0&&spent>0&&lastUntriggered>0);
});
