import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createMatch,choose,advanceMatch,publicMatch,cpuEntries,nextCpuRun,createCpuRun,resultDuration,resultStage} from './play.mjs';
const cards=JSON.parse(readFileSync(new URL('./cards.json',import.meta.url),'utf8'));
const entry={id:'me',machine:'将',pilot:'bull',counts:[3,3,3]};
test('sequential public stances then private dice, only actual participants consume bags',()=>{
 const g=createMatch(cpuEntries(4,entry,cards,()=>.3),cards,0,()=>.4),w=g.window;
 assert.equal(w.kind,'stance-turn');choose(g,'me',w.id,'target','cpu2',1);choose(g,'me',w.id,'stance','sp',1);
 assert.equal(publicMatch(g,'cpu2').window.submitted.stance,undefined);
 assert.equal(advanceMatch(g,2999,()=>.4),false);advanceMatch(g,3000,()=>.4);
 assert.equal(g.window.kind,'stance-target');assert.equal(publicMatch(g,'cpu2').players.me.stance,'sp');assert.equal(publicMatch(g,'cpu2').players.me.spUsed,true);
 advanceMatch(g,6000,()=>.4);assert.equal(g.window.kind,'duel');assert.deepEqual(Object.keys(g.window.options).sort(),['cpu2','me']);
 choose(g,'me',g.window.id,'dice',2,6001);advanceMatch(g,9000,()=>.4);
 assert.equal(g.window.kind,'result');assert.equal(g.battle.players.me.bag.length,0);assert.equal(g.battle.players.cpu2.bag.length,8);assert.equal(g.battle.players.cpu1.bag.length,0);assert.equal(g.battle.players.cpu3.bag.length,0);
 assert.equal(g.battle.players.cpu2.stanceBag.length,9);assert.equal(g.battle.players.cpu1.stanceBag.length,0);
});
test('run cycles and failure resets',()=>{let run=createCpuRun();for(let i=0;i<5;i++)run=nextCpuRun(run,true);assert.equal(run.size,2);assert.equal(run.wins,5);assert.equal(nextCpuRun(run,false).wins,0);});
test('result uses public pre-impact board and no extra-roll interval',()=>{
 const g=createMatch([entry,{id:'slow',machine:'博',pilot:'bull',defenseCount:10}],cards,0,()=>.3);
 choose(g,'me',g.window.id,'stance','attack',1);advanceMatch(g,3000,()=>.3);
 choose(g,'slow',g.window.id,'stance','defense',3001);advanceMatch(g,6000,()=>.3);
 const before=publicMatch(g,'me');choose(g,'me',g.window.id,'dice',1,6001);choose(g,'slow',g.window.id,'dice',2,6001);
 advanceMatch(g,10000,()=>.3);const p=publicMatch(g,'me'),w=p.window;
 assert.equal(w.kind,'result');assert.deepEqual(w.before.players,before.players);assert.equal(Object.hasOwn(w.before.players.me,'bag'),false);
 assert.ok(p.events.some(e=>e.kind==='attack-result'));assert.equal(p.events.some(e=>e.kind==='extra-roll'),false);assert.equal(w.deadline,13000);
 for(const [elapsed,stage] of [[0,'rolling'],[599,'rolling'],[600,'normal'],[1499,'normal'],[1500,'impact'],[2999,'impact']])assert.equal(resultStage(p.events,w.deadline,10000+elapsed),stage);
});
test('knight form showcase only on real transformation',()=>{
 for(const to of [1,2,3]){const g=createMatch([{...entry,machine:'騎',pilot:'bull-master'},{id:'slow',machine:'博',pilot:'bull'}],cards,0,()=>.3);assert.equal(g.window.kind,'form');choose(g,'me',g.window.id,'form',to,1);advanceMatch(g,3000,()=>.3);
 if(to!==1){assert.equal(g.window.kind,'transform');assert.deepEqual(publicMatch(g,'slow').window.transformation,{id:'me',from:1,to});advanceMatch(g,4000,()=>.3);}assert.equal(g.window.kind,'stance-turn');}
});
test('automatic defense bag has configured ten-use allocation',()=>{
 const g=createMatch([{...entry,defenseCount:10},{id:'slow',machine:'博',pilot:'bull',defenseCount:0}],cards,0,()=>.3);
 advanceMatch(g,3000,()=>.3);assert.equal(g.battle.players.me.stance,'defense');advanceMatch(g,6000,()=>.3);assert.equal(g.battle.players.slow.stance,'attack');assert.equal(g.battle.players.me.stanceBag.length,9);
});

test('CPU spends SP for new lethal opportunities but not a routine easy kill',async()=>{
 const {cpuStance}=await import('./play.mjs');
 const g=createMatch([entry,{id:'slow',machine:'博',pilot:'bull'}],cards,0,()=>.3),b=g.battle;
 b.players.slow.hp=450;assert.equal(cpuStance(b,'me','slow','attack'),'sp');
 b.players.slow.hp=50;assert.equal(cpuStance(b,'me','slow','attack'),'attack');
 b.players.slow.hp=450;b.players.me.spUsed=true;assert.equal(cpuStance(b,'me','slow','attack'),'attack');
});
test('CPU target and stance choices are legal and sealed',()=>{
 const g=createMatch([{id:'bot',cpu:true,machine:'将',pilot:'bull',defenseCount:0},{...entry,id:'me',machine:'官'},{id:'other',machine:'博',pilot:'bull'}],cards,0,()=>.3);
 // Run initial turn, then manually arrange a fresh turn through the public engine.
 // Direct strategy test is separate; this asserts CPU declarations are legal and sealed.
 assert.ok(g.window.options.bot.stance.includes(g.window.fixed.bot.stance));
 assert.equal(publicMatch(g,'me').window.fixed,undefined);
 assert.ok(g.window.options.bot.target.includes(g.window.fixed.bot.target));
});
