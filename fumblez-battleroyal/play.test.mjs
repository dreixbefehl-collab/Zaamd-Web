import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createMatch,choose,advanceMatch,publicMatch,cpuEntries,nextCpuRun,createCpuRun,resultDuration,resultStage} from './play.mjs';
const cards=JSON.parse(readFileSync(new URL('./cards.json',import.meta.url),'utf8'));
const entry={id:'me',machine:'将',pilot:'bull',counts:[3,3,3]};
test('CPU choices are sealed, unused bags remain unchanged',()=>{const g=createMatch(cpuEntries(4,entry,cards,()=>0.3),cards,0,()=>0.4);const w=g.window;const before=JSON.stringify(w.fixed);assert.equal(Object.hasOwn(publicMatch(g,'me').window,'fixed'),false);choose(g,'me',w.id,'target','cpu2',1);choose(g,'me',w.id,'dice',2,1);assert.equal(JSON.stringify(w.fixed),before);assert.throws(()=>choose(g,'cpu2',w.id,'dice',1,1));assert.equal(advanceMatch(g,2999,()=>0.4),false);assert.equal(advanceMatch(g,3000,()=>0.4),true);assert.equal(g.battle.players.me.bag.length,0);assert.equal(g.battle.players.cpu2.bag.length,8);assert.equal(g.battle.players.cpu1.bag.length,0);assert.equal(g.battle.players.cpu3.bag.length,0);});
test('run cycles and failure resets',()=>{let run=createCpuRun();for(let i=0;i<5;i++)run=nextCpuRun(run,true);assert.equal(run.size,2);assert.equal(run.wins,5);assert.equal(nextCpuRun(run,false).wins,0);});

test('results preserve a public pre-impact board and readable timing even after delayed polling',()=>{
 const g=createMatch([{...entry,machine:'博'},{id:'fast',machine:'将',pilot:'bull',counts:[3,3,3]}],cards,0,()=>.3);
 const before=publicMatch(g,'me');
 choose(g,'fast',g.window.id,'dice',1,1);choose(g,'me',g.window.id,'dice',2,1);
 assert.equal(advanceMatch(g,10000,()=>.3),true);
 const p=publicMatch(g,'me'),w=p.window;
 assert.equal(w.kind,'result');assert.deepEqual(w.before.players,before.players);assert.deepEqual(w.before.scores,before.scores);
 assert.equal(Object.hasOwn(w.before.players.me,'bag'),false);
 assert.ok(p.events.some(e=>e.kind==='extra-roll'&&e.faces.length));
 assert.equal(w.deadline,14000);
 for(const [elapsed,stage] of [[0,'rolling'],[599,'rolling'],[600,'normal'],[1499,'normal'],[1500,'extra'],[2499,'extra'],[2500,'impact'],[3999,'impact']])assert.equal(resultStage(p.events,w.deadline,10000+elapsed),stage);
 assert.equal(advanceMatch(g,13999,()=>.3),false);
 assert.equal(advanceMatch(g,14000,()=>.3),true);
 assert.equal(g.window.deadline,17000);
 assert.equal(resultDuration([]),3000);assert.equal(resultStage([],3000,1500),'impact');
});

test('knight form showcase holds for one second only on a real transformation',()=>{
 const knight={...entry,machine:'騎',pilot:'bull-master',formCounts:[3,3,3]};
 const slow={id:'slow',machine:'博',pilot:'bull',counts:[3,3,3]};
 for(const to of [1,2,3]){
  const g=createMatch([knight,slow],cards,0,()=>.3),id=g.window.id;
  assert.equal(g.window.kind,'form');
  choose(g,'me',id,'form',to,1);
  assert.equal(publicMatch(g,'slow').window.submitted.form,undefined);
  advanceMatch(g,3000,()=>.3);
  if(to===1){assert.equal(g.window.kind,'duel');assert.equal(g.window.deadline,6000);continue;}
  assert.equal(g.window.kind,'transform');assert.equal(g.window.deadline,4000);
  assert.deepEqual(publicMatch(g,'slow').window.transformation,{id:'me',from:1,to});
  assert.equal(g.battle.players.me.form,to);assert.equal(g.battle.players.me.hp,500);
  assert.throws(()=>choose(g,'me',g.window.id,'dice',1,3001));
  assert.equal(advanceMatch(g,3999,()=>.3),false);
  assert.equal(advanceMatch(g,4000,()=>.3),true);assert.equal(g.window.kind,'duel');assert.equal(g.window.deadline,7000);
 }
});
