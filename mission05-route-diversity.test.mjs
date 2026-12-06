import assert from 'node:assert/strict';
import {createThirdTryLearner,withMission05LearningV2} from './mission05-learning-v2-client.mjs';
import {readFileSync} from 'node:fs';
const cells=Array.from({length:35},()=>[]);cells[7]=[{k:'cannon',side:'black',lv:1}];cells[27]=[{k:'knight',side:'white',lv:1,form:2}];
const snap=JSON.stringify({cells,stock:{black:0,white:0}}),state='3:'+snap;
const old=JSON.stringify({i:7,j:6,kind:'move'}),back=JSON.stringify({i:7,j:2,kind:'move'}),forward=JSON.stringify({i:7,j:12,kind:'move'});
const m=new Map(),l=createThirdTryLearner({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)});
function lose(id){l.record({stateKey:state,round:3,chosen:id,base:old,eligible:[old,back,forward]});l.after(snap,3);assert.equal(l.finish('white','25ターン生存した',25,true),true)}
l.begin();lose(old);l.begin();lose(old);l.begin();
assert.equal(l.explore(state,old,[old,back,forward]),forward);
lose(forward);l.begin();
assert.equal(l.explore(state,forward,[old,back,forward]),back);
assert.equal(l.explore(state,old,[old,back,forward]),back);
assert.equal(l.explore(state,old,[old,back,forward]),old,'bounded trial budget');
const html=withMission05LearningV2(readFileSync('mission05.html','utf8'));
assert.ok(html.indexOf('learningLife.explore(stateKey')>html.indexOf('plan=missionPlan(initial'));
console.log('A failed final planned route must try a new same-safety action; repeated defeats explore different alternatives.');
