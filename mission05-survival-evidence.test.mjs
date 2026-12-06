import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
import {createThirdTryLearner,withMission05LearningV2} from './mission05-learning-v2-client.mjs';
const html=withMission05LearningV2(readFileSync(new URL('mission05-candidate.html',import.meta.url),'utf8'));
for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new Script(m[1]);
const kv=new Map(),storage={getItem:k=>kv.get(k)??null,setItem:(k,v)=>kv.set(k,v)};
const key='zaamd-web.mission05.learning.v2',old='zaamd-web.mission05.learning.v1';
kv.set(old,JSON.stringify({version:1,state:{core:{accepted:[]}}}));const oldValue=kv.get(old);
const state=(r,opening='A')=>r+':board'+r+(r===1?'':':'+opening);
function play(end,alive,winner){
 const l=createThirdTryLearner(storage);l.begin();const choices=[];
 for(let r=1;r<=(alive?end:end-1);r++){
  const ids=r===1?['A','B','C']:['X','Y'],base=ids[0],stateKey=state(r,choices[0]),chosen=l.choose(stateKey,base,ids,ids);
  choices.push(chosen);l.record({round:r,stateKey,base,chosen,eligible:ids,changed:chosen!==base});
  l.after(JSON.stringify({cells:[[{k:'cannon',side:'black',lv:r>=2?2:1}]],position:r}),r);
 }
 assert.equal(l.finish(winner,alive?'15ターン生存した':'砲を倒した',end,alive),true);
 assert.equal(l.finish(winner,'duplicate',end,alive),false);
 return {choices,diag:l.diagnostics(),saved:JSON.parse(kv.get(key))};
}
const a=play(6,false,'white'),b=play(6,false,'white'),c=play(15,true,'white'),d=play(15,true,'white');
const ev=(v,k,id)=>Object.fromEntries(Object.fromEntries(v.saved.survival)[k]||[])[id];
assert.equal(ev(b,state(1),'A').sum,8);assert.equal(ev(b,state(1),'A').destroyed,2);
assert.equal(c.choices[0],'B');assert.equal(ev(d,state(1),'B').sum,28);assert.equal(ev(d,state(1),'B').timeouts,2);
assert.equal(ev(d,state(3,'A'),'X').sum,4);assert.equal(ev(d,state(3,'B'),'X').sum,24);
assert.equal(Object.fromEntries(d.saved.records)[state(1)].choice,'B');
assert.equal(Object.fromEntries(d.saved.records)[state(3,'B')].choice,'Y');
assert.equal(kv.get(old),oldValue);
const l=createThirdTryLearner(storage);l.begin();l.record({round:1,stateKey:'abandoned',chosen:'Z',base:'Z',eligible:['Z'],changed:false});l.abandon();
assert.equal(l.finish('white','砲を倒した',2,false),false);assert.equal(kv.get(key),JSON.stringify(d.saved));
const before=kv.get(key);kv.set(key,'broken');const bad=createThirdTryLearner(storage);bad.begin();bad.record({round:1,stateKey:state(1),chosen:'A',base:'A',eligible:['A','B'],changed:false});bad.after('{"cells":[]}',1);assert.equal(bad.finish('white','砲を倒した',2,false),false);assert.equal(kv.get(key),'broken');kv.set(key,before);
console.log(JSON.stringify({test:'survival_evidence',early:ev(b,state(1),'A'),improved:ev(d,state(1),'B'),records:d.saved.records.map(([k,v])=>({k,choice:v.choice})),legacyPreserved:true,abandonAndInvalidPreserved:true}));

const varied=new Map(),vs={getItem:k=>varied.get(k)??null,setItem:(k,v)=>varied.set(k,v)};
function variedGame(variant){
 const l=createThirdTryLearner(vs);l.begin();const moves=[];
 for(let round=1;round<=10;round++){
  const stateKey=round===1?'1:common-opening':round+':different-'+variant;
  const base=round===1?'A':'X',eligible=round===1?['A','B']:['X','Y'];
  const chosen=l.choose(stateKey,base,eligible,eligible);moves.push(chosen);
  l.record({round,stateKey,base,chosen,eligible,changed:chosen!==base});
  l.after(JSON.stringify({cells:[[{k:'cannon',side:'black',lv:1}]],variant,round}),round);
 }
 assert.equal(l.finish('white','砲を倒した',11,false),true);
 return {moves,diag:l.diagnostics()};
}
const v1=variedGame('first'),v2=variedGame('second'),v3=variedGame('third');
assert.equal(v1.moves[0],'A');assert.equal(v2.moves[0],'A');assert.equal(v2.diag.lesson,1);assert.equal(v3.moves[0],'B');
console.log(JSON.stringify({test:'different_continuations_same_decision',first:v1.diag,second:v2.diag,third:v3.diag,opening:v3.moves[0]}));
