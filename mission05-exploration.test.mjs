import assert from 'node:assert/strict';
import {createThirdTryLearner,withMission05LearningV2} from './mission05-learning-v2-client.mjs';
import {readFileSync} from 'node:fs';
const cells=Array.from({length:35},()=>[]);
cells[7]=[{k:'cannon',side:'black',lv:1}];cells[27]=[{k:'knight',side:'white',lv:1,form:2}];
const state='3:'+JSON.stringify({cells,stock:{black:0,white:0}});
const old=JSON.stringify({i:7,j:6,kind:'move'}),back=JSON.stringify({i:7,j:2,kind:'move'}),forward=JSON.stringify({i:7,j:12,kind:'move'});
function fixture(wins=0){
 const evidence={n:2,sum:8,max:4,wins,timeouts:2-wins,destroyed:0,repeats:0,failureStreak:2};
 const memory=new Map([['zaamd-web.mission05.learning.v3',JSON.stringify({version:2,horizon:25,records:[[state,{choice:old,failed:[],evidence:[]}]],streaks:[],survival:[[state,[[old,evidence]]]]})],['zaamd-web.mission05.similarity.v2',JSON.stringify({version:1,horizon:25,completedLosses:2,entries:[]})]]);
 const learner=createThirdTryLearner({getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)});learner.begin();return learner;
}
assert.equal(fixture().choose(state,old,[old,back,forward],[]),forward);
assert.equal(fixture().choose(state,old,[old,back],[]),back);
assert.equal(fixture().choose(state,old,[old],[]),old);
// Mixed win/loss aggregates are discarded, not rewarded.
assert.equal(fixture(1).hasChoice(state,[old]),false);
const x=fixture();assert.equal(x.choose(state,old,[old,forward],[]),forward);assert.equal(x.choose(state,old,[old,forward],[]),old);
const html=withMission05LearningV2(readFileSync('mission05.html','utf8'));
assert.ok(html.includes('const trial=unseen.find(forward)||unseen[0]'));
assert.ok(html.includes("add(order.find(x=>x.m.i===cannon"));
console.log('Repeated failed learned routes explore new legal moves; successful routes and candidate legality preserved.');
