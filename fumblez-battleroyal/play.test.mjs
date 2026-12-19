import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createMatch,choose,advanceMatch,publicMatch,cpuEntries,nextCpuRun,createCpuRun,resultDuration,resultStage,resultTail,KO_SHOW_MS,RESPAWN_SHOW_MS,SP_SHOWCASE_MS,stanceShowcaseMs} from './play.mjs';
const cards=JSON.parse(readFileSync(new URL('./cards.json',import.meta.url),'utf8'));
const entry={id:'me',machine:'将',pilot:'bull',counts:[3,3,3]};
test('sequential public stances then private dice, only actual participants consume bags',()=>{
 const g=createMatch(cpuEntries(4,entry,cards,()=>.3),cards,0,()=>.4),w=g.window;
 assert.equal(w.kind,'target');choose(g,'me',w.id,'target','cpu2',3001);assert.throws(()=>choose(g,'me',w.id,'stance','sp',3001));
 assert.equal(publicMatch(g,'cpu2').window.submitted.stance,undefined);
 assert.equal(advanceMatch(g,7999,()=>.4),false);advanceMatch(g,8000,()=>.4);
 assert.equal(g.window.kind,'target-showcase');assert.equal(g.window.deadline,9000);assert.equal(g.target,'cpu2');assert.deepEqual(publicMatch(g,'cpu2').window.options,{});advanceMatch(g,9000,()=>.4);
 assert.equal(g.window.kind,'stance-turn');assert.equal(g.window.deadline,17000);choose(g,'me',g.window.id,'stance','sp',12001);advanceMatch(g,17000,()=>.4);assert.equal(g.window.kind,'stance-showcase');assert.deepEqual(publicMatch(g,'cpu2').window.showcase,{id:'me',stance:'sp',side:'turn'});assert.deepEqual(publicMatch(g,'cpu2').window.options,{});assert.equal(g.window.deadline,17000+SP_SHOWCASE_MS);assert.equal(advanceMatch(g,g.window.deadline-1,()=>.4),false);advanceMatch(g,g.window.deadline,()=>.4);
 assert.equal(g.window.kind,'stance-target');assert.equal(publicMatch(g,'cpu2').players.me.stance,'sp');assert.equal(publicMatch(g,'cpu2').players.me.spUsed,false);
 const defender=g.battle.players.cpu2,priorBag=[...defender.stanceBag],chosenStance=g.window.fixed.cpu2.stance;
 const expectedBag=chosenStance==='sp'?priorBag.length:(priorBag.length||10)-1;
 advanceMatch(g,g.window.deadline,()=>.4);assert.equal(g.window.kind,'stance-showcase');assert.equal(g.window.deadline-g.window.openedAt,stanceShowcaseMs(chosenStance));advanceMatch(g,g.window.deadline,()=>.4);assert.equal(g.battle.players.cpu2.stance,chosenStance);assert.equal(g.battle.players.cpu2.stanceBag.length,expectedBag);assert.equal(g.window.kind,'duel');assert.deepEqual(Object.keys(g.window.options).sort(),['cpu2','me']);
 choose(g,'me',g.window.id,'dice',2,g.window.openedAt+3001);advanceMatch(g,g.window.deadline,()=>.4);
 assert.equal(g.window.kind,'result');assert.equal(g.battle.players.me.bag.length,0);assert.equal(g.battle.players.cpu2.bag.length,8);assert.equal(g.battle.players.cpu1.bag.length,0);assert.equal(g.battle.players.cpu3.bag.length,0);
 // A KO can revive the defender and clear spUsed; the spent bag is unchanged.
 assert.equal(g.battle.players.cpu2.stanceBag.length,expectedBag);assert.equal(g.battle.players.cpu1.stanceBag.length,0);
});
test('knockout and respawn presentation timings follow actual post-battle HP',()=>{const events=[{kind:'ko',killer:'a',victim:'b'}],tail=resultTail(events,{a:{hp:350},b:{hp:350}}),final=resultTail(events,{a:{hp:350},b:{hp:0}});assert.deepEqual(tail,{koMs:KO_SHOW_MS,respawnMs:RESPAWN_SHOW_MS});assert.equal(final.respawnMs,0);const deadline=resultDuration(events,1500,tail);for(const [t,stage] of [[600,'normal'],[2599,'normal'],[2600,'impact'],[4100,'ko'],[4100+KO_SHOW_MS,'respawn']])assert.equal(resultStage(events,deadline,t,1500,2000,tail),stage);assert.equal(resultTail([{kind:'double-ko',ids:['a','b']}],{a:{hp:350},b:{hp:350}}).respawnMs,RESPAWN_SHOW_MS);});
test('run cycles and failure resets',()=>{let run=createCpuRun();for(let i=0;i<5;i++)run=nextCpuRun(run,true);assert.equal(run.size,2);assert.equal(run.wins,5);assert.equal(nextCpuRun(run,false).wins,0);});
test('result uses public pre-impact board and no extra-roll interval',()=>{
 const g=createMatch([entry,{id:'slow',machine:'博',pilot:'bull',defenseCount:10}],cards,0,()=>.3);
 choose(g,'me',g.window.id,'stance','attack',3001);advanceMatch(g,8000,()=>.3);advanceMatch(g,9500,()=>.3);
 choose(g,'slow',g.window.id,'stance','defense',12501);advanceMatch(g,17500,()=>.3);advanceMatch(g,19000,()=>.3);
 const before=publicMatch(g,'me');choose(g,'me',g.window.id,'dice',1,22001);choose(g,'slow',g.window.id,'dice',2,22001);
 advanceMatch(g,27000,()=>.3);const p=publicMatch(g,'me'),w=p.window;
 assert.equal(w.kind,'result');assert.deepEqual(w.before.players,before.players);assert.equal(Object.hasOwn(w.before.players.me,'bag'),false);
 assert.ok(p.events.some(e=>e.kind==='attack-result'));assert.equal(p.events.some(e=>e.kind==='extra-roll'),false);assert.equal(w.deadline,33800);assert.equal(w.normalMs,4700);assert.equal(w.pilotEffectMs,2000);
 for(const [elapsed,stage] of [[0,'rolling'],[599,'rolling'],[600,'normal'],[5299,'normal'],[5300,'impact'],[6799,'impact']])assert.equal(resultStage(p.events,w.deadline,27000+elapsed,w.impactMs,w.normalMs,w),stage);
});
test('knight form showcase only on real transformation, after both stances',()=>{
 for(const to of [1,2,3]){
  const g=createMatch([{...entry,machine:'騎',pilot:'bull-master'},{id:'slow',machine:'博',pilot:'bull'}],cards,0,()=>.3);
  assert.equal(g.window.kind,'stance-turn');
  for(let i=0;i<4;i++)advanceMatch(g,g.window.deadline,()=>.3);
  assert.equal(g.window.kind,'form-turn');choose(g,'me',g.window.id,'form',to,g.window.openedAt+(g.window.attentionMs??0)+1);advanceMatch(g,g.window.deadline,()=>.3);
  if(to!==1){assert.equal(g.window.kind,'transform');assert.deepEqual(publicMatch(g,'slow').window.transformation,{id:'me',from:1,to});advanceMatch(g,g.window.deadline,()=>.3);}
  assert.equal(g.window.kind,'duel');assert.equal(g.battle.players.me.form,to);
 }
});
test('automatic defense bag has configured ten-use allocation',()=>{
 const g=createMatch([{...entry,defenseCount:10},{id:'slow',machine:'博',pilot:'bull',defenseCount:0}],cards,0,()=>.3);
 advanceMatch(g,8000,()=>.3);assert.equal(g.battle.players.me.stance,'defense');advanceMatch(g,9500,()=>.3);advanceMatch(g,17500,()=>.3);assert.equal(g.battle.players.slow.stance,'attack');assert.equal(g.battle.players.me.stanceBag.length,9);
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
 assert.equal(g.window.fixed.bot.target,'me');assert.equal(g.window.fixed.bot.stance,undefined);advanceMatch(g,1000,()=>.3);advanceMatch(g,2000,()=>.3);assert.equal(g.window.fixed.bot.stance,'sp');
 assert.equal(publicMatch(g,'me').window.fixed,undefined);
 advanceMatch(g,3000,()=>.3);assert.equal(g.battle.players.bot.spUsed,false);assert.equal(g.battle.players.bot.stance,'sp');assert.equal(g.battle.players.bot.stanceBag.length,0);assert.equal(g.window.target,undefined);assert.equal(g.target,'me');
});

test('mutual fumble reopens dice choice, allows new counts and retains stances without manual bag consumption',()=>{const g=createMatch([entry,{id:'slow',machine:'博',pilot:'bull'}],cards,0,()=>.3);choose(g,'me',g.window.id,'stance','sp',3001);advanceMatch(g,8000,()=>.3);advanceMatch(g,g.window.deadline,()=>.3);choose(g,'slow',g.window.id,'stance','defense',g.window.openedAt+3001);advanceMatch(g,g.window.deadline,()=>.3);advanceMatch(g,g.window.deadline,()=>.3);choose(g,'me',g.window.id,'dice',1,g.window.openedAt+3001);choose(g,'slow',g.window.id,'dice',1,g.window.openedAt+3001);advanceMatch(g,g.window.deadline,()=>.99);assert.equal(g.battle.events.at(-1).kind,'reroll');assert.equal(g.battle.players.me.spUsed,false);const bags=Object.values(g.battle.players).map(p=>[p.bag,p.stanceBag]);advanceMatch(g,g.window.deadline,()=>.3);assert.equal(g.window.kind,'duel');choose(g,'me',g.window.id,'dice',2,g.window.openedAt+3001);choose(g,'slow',g.window.id,'dice',1,g.window.openedAt+3001);let seq=[.1,.1,.9];advanceMatch(g,g.window.deadline,()=>seq.shift()??.3);assert.equal(g.window.kind,'result');assert.equal(g.battle.events[0].turnFaces.length,2);assert.equal(g.battle.events[0].targetFaces.length,1);assert.equal(g.battle.events.some(e=>e.kind==='reroll'),false);assert.deepEqual(Object.values(g.battle.players).map(p=>[p.bag,p.stanceBag]),bags);assert.equal(g.battle.players.me.spUsed,true);});

test('spectator projection exposes only confirmed choices and never private inputs or bags',()=>{
 const g=createMatch([{...entry,id:'null'},{id:'slow',machine:'博',pilot:'bull'},{id:'third',machine:'軍',pilot:'gil'}],cards,0,()=>.3);
 const actor='null',other='slow';
 const view=()=>publicMatch(g,null);
 const check=()=>{
  const p=view();
  assert.deepEqual(p.window.options,{});assert.deepEqual(p.window.submitted,{});
  for(const field of ['fixed','inputs','updates'])assert.equal(Object.hasOwn(p.window,field),false);
  for(const player of Object.values(p.players))for(const field of ['bag','stanceBag','formBag','counts','formCounts','defenseCount'])assert.equal(Object.hasOwn(player,field),false);
  return p;
 };
 assert.equal(g.window.kind,'target');choose(g,actor,g.window.id,'target',other,3001);
 assert.equal(check().window.target,null);assert.equal(publicMatch(g,actor).window.submitted.target,other);
 advanceMatch(g,8000,()=>.3);assert.equal(check().window.target,other);
 assert.equal(check().window.kind,'target-showcase');advanceMatch(g,9000,()=>.3);
 choose(g,actor,g.window.id,'stance','sp',12001);assert.equal(check().players[actor].stance,'attack');
 advanceMatch(g,17000,()=>.3);assert.equal(check().window.showcase.stance,'sp');assert.equal(check().players[actor].spUsed,false);
 advanceMatch(g,g.window.deadline,()=>.3);choose(g,other,g.window.id,'stance','defense',g.window.openedAt+3001);assert.equal(check().players[other].stance,'attack');
 advanceMatch(g,g.window.deadline,()=>.3);assert.equal(check().window.showcase.stance,'defense');advanceMatch(g,g.window.deadline,()=>.3);
 choose(g,actor,g.window.id,'dice',1,g.window.openedAt+3001);choose(g,other,g.window.id,'dice',2,g.window.openedAt+3001);
 assert.equal(check().events.some(e=>e.kind==='normal-roll'),false);
 assert.equal(publicMatch(g,actor).window.submitted.dice,1);
 assert.equal(publicMatch(g,other).window.submitted.dice,2);
 advanceMatch(g,g.window.deadline,()=>.3);assert.equal(check().window.kind,'result');assert.equal(check().window.before.players[actor].spUsed,false);
 assert.ok(check().events.some(e=>e.kind==='normal-roll'));assert.equal(check().players[actor].spUsed,true);
});

test('opening reveals actual first-turn order and cannot consume the first selection window',()=>{
 for(let size=2;size<=6;size++){
  const all=[{...entry,id:'slow',machine:'博'},...Array.from({length:size-1},(_,i)=>({...entry,id:'fast'+i,machine:i===0?'将':'帝'}))];
  const g=createMatch(all,cards,100,()=>.3,{opening:true}),w=g.window;
  assert.equal(w.kind,'opening');assert.deepEqual(w.showcase.order,g.battle.ring);assert.equal(w.showcase.order[0],g.battle.turn);
  assert.deepEqual(publicMatch(g,null).window.showcase.order,g.battle.ring);
  assert.deepEqual(g.battle.ring.map(id=>g.battle.players[id].sp),g.battle.ring.map(id=>g.battle.players[id].sp).sort((a,b)=>b-a));
  assert.throws(()=>choose(g,g.battle.turn,w.id,'stance','attack',101));
  assert.equal(advanceMatch(g,w.deadline-1,()=>.3),false);assert.equal(advanceMatch(g,w.deadline,()=>.3),true);
  assert.equal(g.window.kind,size===2?'stance-turn':'target');assert.equal(g.window.deadline-g.window.openedAt,8000);
  assert.equal(g.battle.turn,'fast0');assert.ok(Object.values(g.battle.players).every(p=>!p.spUsed&&!p.stanceDeclared&&p.bag.length===0));
 }
});

test('two Master Bull Knights choose forms in turn order after both stances; only dice are simultaneous',()=>{
 const g=createMatch([{...entry,machine:'騎',pilot:'bull-master'},{...entry,id:'enemy',machine:'騎',pilot:'bull-master'},{...entry,id:'third',machine:'騎',pilot:'bull-master'}],cards,0,()=>.3);
 const a=g.battle.turn,b=g.battle.ring.find(id=>id!==a),c=g.battle.ring.find(id=>id!==a&&id!==b);
 const step=()=>advanceMatch(g,g.window.deadline,()=>.3);
 const pick=(id,field,value)=>choose(g,id,g.window.id,field,value,g.window.openedAt+(g.window.attentionMs??0)+1);
 assert.equal(g.window.kind,'target');pick(a,'target',b);step();step();
 pick(a,'stance','sp');step();step();pick(b,'stance','defense');step();step();
 assert.equal(g.window.kind,'form-turn');assert.deepEqual(Object.keys(g.window.options),[a]);
 assert.throws(()=>pick(b,'form',3));pick(a,'form',2);
 assert.equal(publicMatch(g,null).players[a].form,1);step();
 assert.equal(g.window.kind,'transform');assert.equal(publicMatch(g,null).players[a].form,2);step();
 assert.equal(g.window.kind,'form-target');assert.deepEqual(Object.keys(g.window.options),[b]);
 assert.equal(g.window.deadline-g.window.openedAt,8000);assert.equal(g.battle.players[a].spUsed,false);
 assert.throws(()=>pick(c,'form',2));pick(b,'form',3);step();assert.equal(g.window.kind,'transform');step();
 assert.equal(g.window.kind,'duel');assert.deepEqual(Object.keys(g.window.options).sort(),[a,b].sort());
 assert.equal(g.battle.players[b].form,3);assert.equal(g.battle.players[c].form,1);
 assert.equal(g.battle.players[c].formBag.length,0);assert.equal(g.battle.players[a].formBag.length,0);assert.equal(g.battle.players[b].formBag.length,0);
 pick(a,'dice',1);pick(b,'dice',1);advanceMatch(g,g.window.deadline,()=>.99);
 assert.equal(g.window.kind,'result');assert.equal(g.battle.events.at(-1).kind,'reroll');
 assert.equal(g.battle.players[a].spUsed,false);assert.equal(g.battle.players[a].form,2);assert.equal(g.battle.players[b].form,3);
 step();assert.equal(g.window.kind,'form-turn');assert.equal(g.battle.turn,a);assert.equal(g.target,b);assert.equal(g.battle.players[a].spUsed,false);
 pick(a,'form',3);step();assert.equal(g.window.kind,'transform');step();assert.equal(g.window.kind,'form-target');pick(b,'form',2);step();assert.equal(g.window.kind,'transform');step();
 assert.equal(g.window.kind,'duel');assert.deepEqual(Object.keys(g.window.options).sort(),[a,b].sort());pick(a,'dice',2);pick(b,'dice',1);
 let seq=[.1,.1,.9];advanceMatch(g,g.window.deadline,()=>seq.shift()??.3);assert.equal(g.window.kind,'result');assert.equal(g.battle.events[0].turnFaces.length,2);assert.equal(g.battle.events[0].targetFaces.length,1);assert.equal(g.battle.players[a].spUsed,true);assert.equal(g.battle.players[a].form,1);
});
test('defending Knight alone can transform by preset; spent SP and ordinary Bull cannot transform',()=>{
 for(const scenario of ['active','spent','borrowed']){
  const g=createMatch([{...entry,pilot:'bull-master'},{...entry,id:'enemy',machine:'騎',pilot:scenario==='borrowed'?'bull':'bull-master',formCounts:[0,0,9]}],cards,0,()=>.3);
  if(scenario==='spent')g.battle.players.enemy.spUsed=true;
  for(let i=0;i<4;i++)advanceMatch(g,g.window.deadline,()=>.3);
  if(scenario==='active'){
   assert.equal(g.window.kind,'form-target');advanceMatch(g,g.window.deadline,()=>.3);assert.equal(g.battle.players.enemy.form,3);assert.equal(g.battle.players.enemy.formBag.length,8);advanceMatch(g,g.window.deadline,()=>.3);
  }
  assert.equal(g.window.kind,'duel');assert.equal(g.battle.players.me.formBag.length,0);
 }
});

test('Skill Hunt shows only on confirmed relocation and preserves next selection time',()=>{
 for(const move of [false,true]){
  const entries=[{id:'a',machine:'将',pilot:'bull',counts:[3,3,3]},{id:'b',machine:'博',pilot:'gil',counts:[3,3,3]},{id:'c',machine:'軍',pilot:'fan',counts:[3,3,3]}];
  const g=createMatch(entries,cards,0,()=>.4);
  g.battle.phase='relocate';g.battle.pending={killer:'a',victim:'b'};
  g.window={id:++g.sequence,kind:'relocate',openedAt:0,deadline:3000,options:{a:{move:[false,true]}},fixed:{},updates:{},inputs:{}};
  choose(g,'a',g.window.id,'move',move,1);advanceMatch(g,3000,()=>.4);
  if(move){
   assert.equal(g.window.kind,'skill-hunt-showcase');assert.equal(g.window.deadline,4000);
   assert.deepEqual(publicMatch(g,null).window.showcase,{killer:'a',victim:'b'});assert.deepEqual(publicMatch(g,'a').window.options,{});
   assert.equal(g.battle.ring[(g.battle.ring.indexOf('a')+2)%3],'b');assert.equal(publicMatch(g,null).players.b.hunted,true);assert.deepEqual(publicMatch(g,null).players.a.abilities,['bull','gil']);
   assert.equal(advanceMatch(g,3999,()=>.4),false);advanceMatch(g,4000,()=>.4);
  }
  assert.equal(g.window.kind,'target');assert.equal(g.window.deadline,move?12000:11000);assert.equal(publicMatch(g,null).players.b.hunted,move);
 }
});

test('CPU accepts Hunt when it has no active right-side ability, preserves existing Hunt',()=>{
 for(const existing of [false,true]){
  const entries=[{id:'a',machine:'将',pilot:'bull',cpu:true},{id:'b',machine:'将',pilot:'gil'},{id:'c',machine:'将',pilot:'fan'},{id:'d',machine:'将',pilot:'ray'}];
  const g=createMatch(entries,cards,0,()=>.4);
  g.battle.ring=['a','b','c','d'];g.battle.turn='a';g.battle.phase='relocate';g.battle.pending={killer:'a',victim:'b'};g.battle.players.d.hunted=existing;
  g.window={id:++g.sequence,kind:'result',openedAt:0,deadline:3000,options:{},fixed:{},updates:{},inputs:{}};
  advanceMatch(g,3000,()=>.4);assert.equal(g.window.kind,'relocate');assert.equal(g.window.fixed.a.move,!existing);
  advanceMatch(g,6000,()=>.4);assert.equal(g.battle.players.b.hunted,!existing);assert.equal(g.battle.players.d.hunted,existing);
 }
});

test('defender can defeat the turn player and Hunt them; their previous Hunt is released',()=>{
 const entries=[{id:'a',machine:'将',pilot:'bull'},{id:'b',machine:'将',pilot:'gil'},{id:'c',machine:'将',pilot:'ray'}];
 const g=createMatch(entries,cards,0,()=>.4);
 g.battle.ring=['a','b','c'];g.battle.turn='a';g.battle.players.c.hunted=true;g.battle.players.a.hp=50;g.battle.scores.a=1;
 const pick=(id,field,value)=>choose(g,id,g.window.id,field,value,g.window.openedAt+(g.window.attentionMs??0)+1);
 const step=(random=()=>.4)=>advanceMatch(g,g.window.deadline,random);
 pick('a','target','b');step();step();
 pick('a','stance','attack');step();step();pick('b','stance','attack');step();step();
 assert.equal(g.window.kind,'duel');pick('a','dice',1);pick('b','dice',1);
 const rolls=[.99,.2];step(()=>rolls.shift());
 assert.equal(g.window.kind,'result');
 assert.equal(g.battle.events.find(e=>e.kind==='attack-result').id,'b');
 assert.deepEqual(g.battle.events.find(e=>e.kind==='ko'),{kind:'ko',killer:'b',victim:'a'});
 assert.equal(g.battle.scores.a,0);assert.equal(g.battle.scores.b,1);assert.equal(g.battle.players.c.hunted,false);
 step();assert.equal(g.window.kind,'relocate');assert.deepEqual(publicMatch(g,'a').window.options,{});assert.deepEqual(publicMatch(g,'b').window.options,{move:[false,true]});
 assert.throws(()=>pick('a','move',true));pick('b','move',true);step();
 assert.equal(g.window.kind,'skill-hunt-showcase');assert.deepEqual(publicMatch(g,null).window.showcase,{killer:'b',victim:'a'});
 assert.equal(publicMatch(g,null).players.a.hunted,true);assert.deepEqual(publicMatch(g,null).players.b.abilities,['gil','bull']);
 assert.equal(g.battle.players.a.hp,g.battle.players.a.maxHp);
 step();assert.equal(g.window.kind,'target');assert.equal(g.window.deadline-g.window.openedAt,8000);
});

test('Hunted Master Bull gives Knight the sequential form window and actual transformation source',()=>{
 for(const side of ['turn','target'])for(const source of ['borrowed','own','spent-own']){
  const g=createMatch([{...entry,id:'a',machine:'騎',pilot:source==='borrowed'?'fan':'bull-master',formCounts:[0,0,9]},{...entry,id:'b',machine:'将',pilot:'gil'},{...entry,id:'c',machine:'将',pilot:'bull-master'}],cards,0,()=>.3);
  g.battle.ring=['a','b','c'];g.battle.turn=side==='turn'?'a':'b';g.battle.players.c.hunted=true;g.battle.players.a.spUsed=source==='spent-own';
  g.window.options={[g.battle.turn]:{target:g.battle.ring.filter(id=>id!==g.battle.turn)}};
  const step=()=>advanceMatch(g,g.window.deadline,()=>.3),pick=(id,field,v)=>choose(g,id,g.window.id,field,v,g.window.openedAt+(g.window.attentionMs??0)+1);
  pick(g.battle.turn,'target',side==='turn'?'b':'a');step();step();pick(g.battle.turn,'stance','attack');step();step();pick(side==='turn'?'b':'a','stance','attack');step();step();
  assert.equal(g.window.kind,side==='turn'?'form-turn':'form-target');assert.deepEqual(Object.keys(g.window.options),['a']);step();
  assert.equal(g.window.kind,'transform');assert.deepEqual(publicMatch(g,null).window.transformation,{id:'a',from:1,to:3,...(source==='own'?{}:{owner:'c'})});step();assert.equal(g.window.kind,'duel');
 }
});


test('heavy beam gets additional presentation time without altering attack result or selection',()=>{
 const g=createMatch([{...entry,machine:'帝',pilot:'bull'},{id:'slow',machine:'博',pilot:'bull'}],cards,0,()=>.3);
 choose(g,'me',g.window.id,'stance','attack',3001);advanceMatch(g,8000,()=>.3);advanceMatch(g,9500,()=>.3);choose(g,'slow',g.window.id,'stance','defense',12501);advanceMatch(g,17500,()=>.3);advanceMatch(g,19000,()=>.3);
 choose(g,'me',g.window.id,'dice',3,22001);choose(g,'slow',g.window.id,'dice',2,22001);advanceMatch(g,27000,()=>.3);
 const p=publicMatch(g,'me');assert.equal(p.events.find(e=>e.kind==='attack-result').id,'me');assert.equal(p.window.impactMs,2300);assert.equal(p.window.deadline,34600);assert.equal(resultStage(p.events,p.window.deadline,27600,p.window.impactMs,p.window.normalMs,p.window),'normal');assert.equal(resultStage(p.events,p.window.deadline,32299,p.window.impactMs,p.window.normalMs,p.window),'normal');assert.equal(resultStage(p.events,p.window.deadline,32300,p.window.impactMs,p.window.normalMs,p.window),'impact');assert.equal(advanceMatch(g,34599,()=>.3),false);
});

test('three-second attention is separate from the full five-second human input window',()=>{const g=createMatch([entry,{id:'slow',machine:'博',pilot:'bull'}],cards,0,()=>.3);const w=publicMatch(g,'me').window;assert.equal(w.selectAt,3000);assert.equal(w.deadline-w.selectAt,5000);assert.throws(()=>choose(g,'me',w.id,'stance','attack',2999));choose(g,'me',w.id,'stance','attack',3000);assert.equal(advanceMatch(g,7999,()=>.3),false);assert.equal(advanceMatch(g,8000,()=>.3),true);});


test('pilot presentation shows raw faces, ordered individual conversions, then final verdict',async()=>{const {dicePresentation,normalPresentationMs}=await import('./play.mjs');const events=[{kind:'normal-roll',turn:'a',target:'b',rawTurn:[6,6,2],rawTarget:[1,1],turnFaces:[1,1,2],targetFaces:[6,6],winner:'a'},{kind:'pilot-conversion',owner:'c',user:'a',id:'a',pilot:'arkin',from:6,to:1,indices:[0,1]},{kind:'pilot-conversion',owner:'a',user:'a',id:'b',pilot:'fan',from:1,to:6,indices:[0,1]},{kind:'pilot-activation',owner:'b',user:'b',pilot:'inma'}];const normalMs=normalPresentationMs(events,1000),w={normalMs,impactMs:1500,effectSequence:true,deadline:600+normalMs+1500};assert.equal(normalMs,5700);for(const [time,key,a,b,owner] of [[600,'raw',[6,6,2],[1,1],null],[1300,'effect-0',[1,1,2],[1,1],'c'],[2300,'effect-1',[1,1,2],[6,6],'a'],[3300,'effect-2',[1,1,2],[6,6],'b'],[4300,'verdict',[1,1,2],[6,6],null]]){const p=dicePresentation(events,w,time);assert.equal(p.key,key);assert.deepEqual(p.roll.turnFaces,a);assert.deepEqual(p.roll.targetFaces,b);assert.equal(p.calls[0]?.owner??null,owner);assert.equal(p.roll.winner,key==='verdict'?'a':null);}assert.equal(resultStage(events,w.deadline,6299,1500,normalMs),'normal');assert.equal(resultStage(events,w.deadline,6300,1500,normalMs),'impact');});


test('ordered playback separates direct damage, attack bonus, attack and recovery without changing HP',async()=>{const {effectPlan,normalPresentationMs,postPresentationMs,dicePresentation,applyPresentationBoard}=await import('./play.mjs');const events=[{kind:'normal-roll',turn:'a',target:'b',rawTurn:[2],rawTarget:[3],turnFaces:[2],targetFaces:[3],winner:'a'},{kind:'pilot-activation',owner:'a',user:'a',pilot:'sword'},{kind:'damage',id:'b',amount:50,reason:'normal-pilot'},{kind:'pilot-activation',owner:'c',user:'a',pilot:'bull',bonus:50,bonusKind:'attack'},{kind:'attack-result',id:'a',defender:'b',attack:250,defense:0,damage:250},{kind:'damage',id:'b',amount:250,reason:'attack'},{kind:'pilot-activation',owner:'a',user:'a',pilot:'emperor'},{kind:'heal',id:'a',amount:50,reason:'attack-pilot'}];const before={players:{a:{hp:200,maxHp:350},b:{hp:350,maxHp:350},c:{hp:350,maxHp:350}}},plan=effectPlan(events),normalMs=normalPresentationMs(events,1000),postMs=postPresentationMs(events,1000),w={effectSequence:2,normalMs,postMs,impactMs:1500,deadline:600+normalMs+1500+postMs};assert.equal(normalMs,4700);assert.equal(postMs,1000);assert.equal(plan.normal.length,2);assert.equal(plan.post.length,1);assert.equal(resultStage(events,w.deadline,6800,1500,normalMs,w),'post');const f=dicePresentation(events,w,1300,'normal');assert.equal(f.calls[0].pilot,'sword');assert.equal(applyPresentationBoard(before,f.frames).players.b.hp,300);const bonus=dicePresentation(events,w,2300,'normal');assert.equal(bonus.calls[0].bonus,50);const hit=dicePresentation(events,w,5300,'impact');assert.equal(applyPresentationBoard(before,hit.frames).players.b.hp,50);assert.equal(applyPresentationBoard(before,hit.frames).players.a.hp,200);const heal=dicePresentation(events,w,6800,'post');assert.equal(heal.calls[0].pilot,'emperor');assert.equal(applyPresentationBoard(before,heal.frames).players.a.hp,250);assert.equal(before.players.a.hp,200);});

test('unrelated self damage does not appear as a conversion effect',async()=>{const {effectPlan}=await import('./play.mjs');const conversion={kind:'pilot-conversion',owner:'a',user:'a',id:'a',pilot:'arkin',from:6,to:1,indices:[0]},damage={kind:'damage',id:'b',amount:100,reason:'normal-self'};const plan=effectPlan([conversion,damage]);assert.deepEqual(plan.normal,[{call:conversion,changes:[]},{call:null,changes:[damage]}]);});

test('Oath cancellation is not attributed another fighter’s self damage',async()=>{const {effectPlan}=await import('./play.mjs');const call={kind:'pilot-activation',owner:'a',user:'a',pilot:'oath',preventedSelfDamage:50},damage={kind:'damage',id:'b',amount:50,reason:'normal-self'};assert.deepEqual(effectPlan([call,damage]).normal,[{call,changes:[]},{call:null,changes:[damage]}]);});

test('CPU-only windows take one second and human windows keep full time',()=>{const g=createMatch([{id:'a',machine:'将',pilot:'bull',cpu:true},{id:'b',machine:'博',pilot:'gil',cpu:true},{id:'me',machine:'衛',pilot:'bull'}],cards,0,()=>.3);assert.equal(g.window.deadline,1000);assert.equal(advanceMatch(g,999,()=>.3),false);advanceMatch(g,1000,()=>.3);assert.equal(g.window.kind,'target-showcase');advanceMatch(g,g.window.deadline,()=>.3);assert.equal(g.window.deadline-g.window.openedAt,1000);});
test('new ability frame lasts two seconds while old saves keep one second',async()=>{const {dicePresentation,normalPresentationMs}=await import('./play.mjs');const events=[{kind:'normal-roll',turn:'a',target:'b',turnFaces:[2],targetFaces:[6],winner:'a'},{kind:'pilot-activation',owner:'a',user:'a',pilot:'cannon'},{kind:'damage',id:'b',amount:50,reason:'normal-pilot'}];for(const duration of [1000,2000]){const normalMs=normalPresentationMs(events,duration),w={effectSequence:2,normalMs,impactMs:1500,deadline:600+normalMs+1500,...(duration===2000?{pilotEffectMs:duration}:{})};const last=dicePresentation(events,w,1300+duration-1);assert.equal(last.key,'effect-0');assert.equal(last.changes[0].amount,50);assert.equal(dicePresentation(events,w,1300+duration).key,'verdict');}});
