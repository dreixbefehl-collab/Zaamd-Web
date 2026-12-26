import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import * as api from './deck-play.mjs';
const cards=JSON.parse(readFileSync(new URL('./cards.json',import.meta.url),'utf8'));
function checks(e,cards,check,throws){
 const machine=cards.machines[0].name, entries=Array.from({length:3},(_,i)=>({id:'p'+i,machine,pilot:'gil'}));let g=e.createMatch(entries,cards,0,()=>0.9999);
 const kind=()=>g.window?.kind;const advance=()=>{const at=g.window.deadline;check(e.advanceMatch(g,at,()=>0.3),'advance');};const submit=(id,field,value)=>{const at=g.window.openedAt+(g.window.attentionMs??0);e.choose(g,id,g.window.id,field,value,at);};
 check(kind()==='draw-turn'&&g.window.deadline===2000,'draw 2s');advance();check(kind()==='target'&&g.window.deadline-g.window.openedAt-g.window.attentionMs===5000,'opponent 5s');
 const a=g.battle.turn,b=g.battle.ring[1];submit(a,'target',b);check(g.window.deadline===g.window.openedAt+g.window.attentionMs,'early selection');advance();
 check(kind()==='draw-target'&&g.window.deadline-g.window.openedAt===2000,'opponent draws 2s');advance();check(kind()==='attack-target'&&g.window.deadline-g.window.openedAt-g.window.attentionMs===5000,'attack 5s');
 check(e.publicMatch(g,b).window.options.attack===undefined,'only TP selects');throws(()=>submit(a,'attack','main'),'no main target');submit(a,'attack','sub-0');advance();check(kind()==='lock-on'&&g.window.deadline-g.window.openedAt===3500,'lock-on 3.5s');advance();check(kind()==='stance-turn','TP stance');
 submit(a,'stance','attack');advance();advance();check(kind()==='stance-target','opponent stance');submit(b,'stance','attack');advance();
 for(const id of [a,b]){const p=g.battle.players[id];p.deck.subs.push(p.deck.drawPile.shift(),p.deck.drawPile.shift());}
 advance();check(kind()==='standby-turn'&&g.window.deadline-g.window.openedAt-g.window.attentionMs===8000,'standby TP 8s');throws(()=>submit(a,'subs',['sub-1','sub-1']),'duplicate invalid');submit(a,'subs',['sub-2','sub-1']);advance();check(kind()==='standby-target','opponent follows TP');check(e.publicMatch(g,b).players[a].deck.subs[0].key==='sub-2','TP selection visible');advance();check(kind()==='duel','timeout retains subs and then duel');check(g.battle.players[b].deck.subs[0].key==='sub-0','timeout keeps order');
 const before=g.window.deadline;submit(a,'dice',2);check(g.window.deadline===before,'wait other human');submit(b,'dice',1);advance();check(kind()==='result','dice result');check(g.battle.events.some(x=>x.kind==='pilot-attack'),'pilot resolved');check(g.window.pilotRemoveMs===3200&&g.window.impactMs-g.window.pilotRemoveMs>=2700,'pilot strike held before 3.2s removal');check(e.publicMatch(g,a).window.pilotRemoveMs===3200,'public removal duration matches server');check(!('drawPile' in e.publicMatch(g,a).players[b].deck),'private pile hidden');
 advance();check(kind()==='draw-turn','next fixed seat draws');
 let h=e.createMatch(entries.slice(0,2),cards,0,()=>0.9999);e.advanceMatch(h,h.window.deadline,()=>0.3);check(h.window.kind==='draw-target','1v1 skips opponent selection');
 e.advanceMatch(h,h.window.deadline,()=>0.3);e.advanceMatch(h,h.window.deadline,()=>0.3);check(h.window.kind==='target-showcase'&&h.battle.attackTarget.kind==='machine','automatic attacks machine');
}
test('deck phase sequencing, timing and selections',()=>checks(api,cards,(ok,msg)=>assert.ok(ok,msg),(fn,msg)=>assert.throws(fn,undefined,msg)));

function cpuDeckChecks(e,cards,check){
 let seed=15;const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};const lists=new Set();let paid=false;
 for(let i=0;i<100;i++){
  const ids=e.cpuDeck(cards,rng),counts={};check(ids.length===12,'CPU deck length');for(const id of ids){const c=cards.pilots.find(x=>x.id===id);counts[c.name]=(counts[c.name]??0)+1;if(c.chipPrice)paid=true;}check(Object.values(counts).every(n=>n<=2),'same name limit');lists.add(ids.slice().sort().join(','));
 }
 check(lists.size>90,'diverse CPU decks');check(paid,'CPU can use paid cards');
 const entry={id:'me',machine:cards.machines[0].name,pilot:'bull'};
 const bots=e.cpuEntries(6,entry,cards,rng);check(bots.length===6&&bots.slice(1).every(p=>p.deck.length===12),'all bots legal');
 check(bots[0].deck===undefined,'human draft untouched');
 const training=e.cpuEntries(2,entry,cards,rng,{practice:true});check(training[1].deck.every(id=>cards.pilots.find(c=>c.id===id).chipPrice===0),'practice keeps starter');
}
test('CPU decks vary within the same name limit; practice uses starter',()=>cpuDeckChecks(api,cards,(ok,msg)=>assert.ok(ok,msg)));

function standbyChecks(e,cards,check){
 const mk=cards.machines[0].name,g=e.createMatch([{id:'a',machine:mk,pilot:'bull',cpu:true},{id:'b',machine:mk,pilot:'bull'}],cards,0,()=>.9999),b=g.battle,p=b.players.a,q=b.players.b;
 p.deck.subs=[{key:'g',pilot:'gil'},{key:'s',pilot:'shield'},{key:'i',pilot:'inma'}];p.pilotCounters.i=6;
 check(e.cpuStandby(b,'a','b').includes('i'),'charged INMA kept');
 p.stance='defense';check(e.cpuStandby(b,'a','b').slice().sort().join()==='g,i','defense Gil and charged INMA');
 p.pilotCounters.i=0;p.stance='attack';q.hp=100;p.deck.subs.push({key:'s2',pilot:'shield'});
 const finish=e.cpuStandby(b,'a','b');check(finish.includes('s')&&finish.includes('s2'),'double shield finish');
 p.hp=50;q.hp=200;p.deck.subs=[{key:'k',pilot:'kul-master'},{key:'o',pilot:'oath'},{key:'j',pilot:'jake'}];
 const safe=e.cpuStandby(b,'a','b');check(safe.includes('o')&&safe.includes('j'),'low HP recovery before risky Kul');
 p.deck.subs=[{key:'o',pilot:'oath'},{key:'g',pilot:'gil'}];check(e.cpuStandby(b,'a','b')===null,'two subs unchanged');
 p.deck.subs=[{key:'o',pilot:'oath'},{key:'g',pilot:'gil'},{key:'i',pilot:'inma'}];p.pilotCounters.i=6;
 const before=JSON.stringify(b),first=e.cpuStandby(b,'a','b');q.deck.drawPile.reverse();const second=e.cpuStandby(b,'a','b');q.deck.drawPile.reverse();
 check(JSON.stringify(first)===JSON.stringify(second),'enemy hidden deck irrelevant');check(JSON.stringify(b)===before,'decision not mutation');
}
test('CPU standby preserves charged INMA and picks visible tactical combinations',()=>standbyChecks(api,cards,(ok,msg)=>assert.ok(ok,msg)));

function attackTargetChecks(e,cards,check){
 const mk=cards.machines[0].name,g=e.createMatch([{id:'a',machine:mk,pilot:'bull',cpu:true},{id:'b',machine:mk,pilot:'inma',unlocked:['inma']},{id:'c',machine:mk,pilot:'bull'}],cards,0,()=>.9999),b=g.battle,p=b.players.a,q=b.players.b;
 p.hp=400;p.attack=[100,100,100];p.spUsed=true;q.hp=650;q.df=200;
 q.deck.subs=[{key:'s',pilot:'shield'},{key:'i',pilot:'inma'}];q.pilotCounters.i=5;
 check(e.cpuAttackTarget(b,'a','b',cards)==='i','charged same-name main disruption');
 q.hp=100;check(e.cpuAttackTarget(b,'a','b',cards)==='machine','finish machine first');
 q.hp=650;p.hp=100;check(e.cpuAttackTarget(b,'a','b',cards)==='machine','low HP prefers KO opportunity');
 p.hp=400;q.deck.main={key:'main',pilot:'bull'};q.pilotCounters.i=0;
 check(e.cpuAttackTarget(b,'a','b',cards)==='machine','ordinary single sub not worth targeting');
 q.deck.main={key:'main',pilot:'inma'};q.pilotCounters.i=6;
 const before=JSON.stringify(b),first=e.cpuAttackTarget(b,'a','b',cards);q.deck.drawPile.reverse();const second=e.cpuAttackTarget(b,'a','b',cards);q.deck.drawPile.reverse();
 check(first==='i'&&second===first,'no hidden pile dependence');check(before===JSON.stringify(b),'no state mutation');
 q.deck.subs=[];check(e.cpuAttackTarget(b,'a','b',cards)==='machine','main never directly targeted');
}
test('CPU prioritizes machine KO and otherwise targets dangerous visible sub names',()=>attackTargetChecks(api,cards,(ok,msg)=>assert.ok(ok,msg)));

test('vacant subs remain absent through next draw and attack selection, refill at standby',()=>{const mk=cards.machines[0].name,g=api.createMatch([{id:'a',machine:mk,pilot:'bull'},{id:'b',machine:mk,pilot:'bull'}],cards,0,()=>.9999);const adv=()=>api.advanceMatch(g,g.window.deadline,()=>.3);const submit=(id,field,value)=>{api.choose(g,id,g.window.id,field,value,g.window.openedAt+(g.window.attentionMs??0));adv();};adv();adv();assert.equal(g.window.kind,'attack-target');const b=g.battle.players.b;b.deck.activeSubKeys=[null,null];b.deck.subs.push(b.deck.drawPile.shift());assert.equal(api.cpuAttackTarget(g.battle,'a','b',cards),'machine');submit('a','attack','machine');adv();submit('a','stance','attack');adv();submit('b','stance','attack');adv();assert.equal(g.window.kind,'duel');assert.equal(g.battle.players.b.deck.activeSubKeys,undefined);assert.equal(api.publicMatch(g,'a').players.b.deck.subs.length,2);});

test('blue Bull activation precedes Knight transformation; legacy saved windows remain valid',()=>{
 const {FORM_ABILITY_MS,FORM_SHOWCASE_MS,transformationStage}=api;
 const entries=[{id:'a',machine:'騎',pilot:'bull-master',unlocked:['bull-master']},{id:'b',machine:'騎',pilot:'bull'}];
 const g=api.createMatch(entries,cards,0,()=>.99),id=g.battle.turn;g.battle.players[id].deck.main={key:'main',pilot:'bull-master'};g.target=g.battle.ring.find(x=>x!==id);g.battle.deckTarget=g.target;
 g.window={id:++g.sequence,kind:'form-turn',openedAt:0,deadline:1000,options:{[id]:{form:[1,2,3]}},fixed:{},updates:{},inputs:{[id]:{form:2}}};
 api.tickMatch(g,1000,()=>.3);const w=g.window;assert.equal(w.kind,'transform');assert.equal(w.deadline,1000+FORM_ABILITY_MS+FORM_SHOWCASE_MS);assert.equal(w.transformation.cardKey,'main');assert.equal(w.transformation.abilityMs,1000);assert.equal(transformationStage(w,1000),'ability');assert.equal(transformationStage(w,1999),'ability');assert.equal(transformationStage(w,2000),'form');assert.equal(transformationStage(w,2999),'form');assert.equal(api.tickMatch(g,2999),false);assert.deepEqual(api.publicMatch(g,id).window.transformation,w.transformation);assert.equal(transformationStage({kind:'transform',deadline:2000,transformation:{id,from:1,to:2}},1000),'form');
});

 test('DF rebound is synchronized with attack impact',()=>{const event={kind:'damage',id:'a',amount:100,reason:'df-rebound'};const plan=api.effectPlan([{kind:'attack-result',id:'a',defender:'b',damage:0,rebound:100},event]);assert.deepEqual(plan.impact,[event]);assert.deepEqual(plan.post,[]);});
 test('banished draws retain a separate visible 3.2-second window',()=>{const machine=cards.machines[0].name,g=api.createMatch([{id:'a',machine,pilot:'gil'},{id:'b',machine,pilot:'gil'}],cards,0,()=>.9999);const p=g.battle.players.b;p.deck.banishedNames=[cards.pilots.find(c=>c.id===p.deck.drawPile[0].pilot).name];api.advanceMatch(g,g.window.deadline,()=>.3);assert.equal(g.window.kind,'draw-target');assert.equal(g.window.showcase.discarded,true);assert.equal(g.window.deadline-g.window.openedAt,3200);assert.equal(api.publicMatch(g,'a').window.showcase.duration,3200);});

test('each live draw phase draws one card, including first draw and defender',()=>{
 const entries=[{id:'a',machine:'将',pilot:'bull'},{id:'b',machine:'騎',pilot:'bull'},{id:'c',machine:'士',pilot:'bull'}];
 const g=api.createMatch(entries,cards,0,()=>.9999,{fastRules:true,spTurnRules:false});
 assert.equal(g.window.kind,'draw-turn');assert.equal(g.window.showcase.cards.length,1);assert.deepEqual(g.window.showcase.cards.map(x=>x.slot),['sub']);assert.equal(g.window.deadline-g.window.openedAt,4500);assert.equal(g.window.showcase.duration,4500);assert.equal(g.battle.players.a.deck.drawPile.length,11);
 const advance=()=>api.advanceMatch(g,g.window.deadline,()=>.3);advance();api.choose(g,'a',g.window.id,'target','b',g.window.openedAt+(g.window.attentionMs??0));advance();assert.equal(g.window.kind,'draw-target');assert.equal(g.window.deadline-g.window.openedAt,4500);assert.equal(g.window.showcase.duration,4500);assert.deepEqual(g.window.showcase.cards.map(x=>x.slot),['sub']);assert.equal(g.battle.players.b.deck.drawPile.length,11);
});

import {createPilotDeck,starterDeck,drawPilotBatch,activeSubCards} from './pilot-deck.mjs';
test('twelve one-card draws exhaust the deck; first two are active and later draws are reserve',()=>{let d=createPilotDeck(cards,'bull',starterDeck(cards),[],()=>.9999);let first;for(let i=0;i<12;i++){const r=drawPilotBatch(cards,d);d=r.state;assert.equal(r.event.cards.length,1);assert.equal(d.drawPile.length,11-i);assert.equal(d.subs.length,i+1);if(i<2)first=d.subs.map(c=>c.key);assert.deepEqual(activeSubCards(d).map(c=>c.key),first);assert.deepEqual(r.event.cards.map(x=>x.slot),i<2?['sub']:['reserve']);}const empty=drawPilotBatch(cards,d);assert.equal(empty.event,null);assert.equal(empty.state,d);let g=api.createMatch([{id:'a',machine:'将',pilot:'bull'},{id:'b',machine:'騎',pilot:'bull'},{id:'c',machine:'士',pilot:'bull'}],cards,0,()=>.9999,{fastRules:true,spTurnRules:false,opening:true});g.battle.players.a.deck.drawPile=[];g.battle.players.b.deck.drawPile=[];api.advanceMatch(g,g.window.deadline,()=>.3);assert.equal(g.window.kind,'target');api.choose(g,'a',g.window.id,'target','b',g.window.openedAt+(g.window.attentionMs??0));api.advanceMatch(g,g.window.deadline,()=>.3);assert.notEqual(g.window.kind,'draw-target');});


test('new three-player normal and featured boss CPUs actually swap reserves at both standby windows, including guide',()=>{
 for(const difficulty of ['NORMAL','HARD','GAMER'])for(const practice of [false,true]){
  const entries=[{id:'a',machine:'士',pilot:'ray',cpu:true},{id:'b',machine:practice?'士':'帝',pilot:practice?'jake':'emperor-master',unlocked:practice?[]:['emperor-master'],cpu:true,boss:!practice},{id:'me',machine:'将',pilot:'bull'}];
  const g=api.createMatch(entries,cards,0,()=>.42,{fastRules:true,spTurnRules:false,practice,cpuDifficulty:difficulty});
  if(!practice)assert.deepEqual(g.bossIds,['b']);else assert.equal(g.bossIds,undefined);
  // Fixture at the end of stance selection: low HP makes Oath and Jake preferable.
  g.battle.turn='a';g.battle.turnDrawn=true;g.battle.deckTarget='b';g.battle.attackTarget={kind:'machine'};g.target='b';
  for(const id of ['a','b']){
   const p=g.battle.players[id];p.hp=100;p.stance='attack';p.stanceDeclared=true;
   p.deck.subs=[{key:'g',pilot:'gil'},{key:'a',pilot:'arts'},{key:'o',pilot:'oath'},{key:'j',pilot:'jake'}];delete p.deck.activeSubKeys;
  }
  g.window={kind:'stance-showcase',deadline:1,showcase:{side:'target'}};
  assert.ok(api.advanceMatch(g,1,()=>.42));assert.equal(g.window.kind,'standby-turn');assert.deepEqual(g.window.fixed.a.subs,['a','o']);
  api.advanceMatch(g,g.window.deadline,()=>.42);assert.equal(g.window.kind,'standby-target');assert.deepEqual(activeSubCards(g.battle.players.a.deck).map(c=>c.key),['a','o']);assert.deepEqual(g.window.fixed.b.subs,practice?['a','o']:['o','j']);
  api.advanceMatch(g,g.window.deadline,()=>.42);assert.equal(g.window.kind,'duel');assert.deepEqual(activeSubCards(g.battle.players.b.deck).map(c=>c.key),practice?['a','o']:['o','j']);
 }
});

test('standby chooses random pairs 70 percent, guide always random, featured boss stays tactical',()=>{
 const b=api.createMatch([{id:'a',machine:'士',pilot:'ray',cpu:true},{id:'b',machine:'士',pilot:'jake'}],cards,0,()=>.42,{fastRules:true,spTurnRules:false}).battle;
 b.players.a.hp=100;b.players.a.deck.subs=[{key:'g',pilot:'gil'},{key:'a',pilot:'arts'},{key:'o',pilot:'oath'},{key:'j',pilot:'jake'}];delete b.players.a.deck.activeSubKeys;
 const counts={random:0,tactical:0};for(let i=0;i<10;i++){const vals=[(i+.5)/10,0,0],rng=()=>vals.shift();const v=api.chooseCpuStandby(b,'a','b',{rng});if(v.join()==='g,a')counts.random++;else{assert.deepEqual(v,['o','j']);counts.tactical++;}}assert.deepEqual(counts,{random:7,tactical:3});
 assert.deepEqual(api.chooseCpuStandby(b,'a','b',{practice:true,rng:()=>.99}),['j','o']);assert.deepEqual(api.chooseCpuStandby(b,'a','b',{boss:true,rng:()=>{throw Error('boss random');}}),['o','j']);
});

test('self damage notice precedes the amount without shortening any old presentation frame',()=>{
 const roll={kind:'normal-roll',turn:'a',target:'b',turnFaces:[6,6],targetFaces:[2],winner:'b'};
 const self={kind:'damage',id:'a',amount:50,reason:'normal-self'};
 const kul={kind:'pilot-activation',owner:'a',user:'a',pilot:'kul-master'};
 for(const events of [[roll,self],[roll,kul,self]]){
  const old=api.effectPlan(events),plan=api.effectPlan(events,true);
  assert.equal(plan.normal.length,old.normal.length+1);
  assert.deepEqual(plan.normal[0].selfNotices,[self]);
  assert.deepEqual(plan.normal[0].changes,[]);
  assert.deepEqual(plan.normal[1],{call:null,changes:[self]});
  assert.equal(api.normalPresentationMs(events,api.PILOT_EFFECT_MS,true),api.normalPresentationMs(events)+api.PILOT_EFFECT_MS);
  const normalMs=api.normalPresentationMs(events,api.PILOT_EFFECT_MS,true),impactMs=1500,w={effectSequence:2,selfDamageSequence:true,pilotShowcase:true,pilotEffectMs:api.PILOT_EFFECT_MS,normalMs,impactMs,deadline:normalMs+impactMs};
  const before={players:{a:{hp:450,maxHp:450}}};
  const notice=api.dicePresentation(events,w,api.RAW_DICE_MS+1500);
  assert.deepEqual(notice.selfNotices,[self]);assert.deepEqual(notice.changes,[]);
  assert.equal(api.applyPresentationBoard(before,notice.frames).players.a.hp,450);
  const damage=api.dicePresentation(events,w,api.RAW_DICE_MS+api.PILOT_EFFECT_MS+1500);
  assert.deepEqual(damage.selfNotices,[]);assert.deepEqual(damage.changes,[self]);
  assert.equal(api.applyPresentationBoard(before,damage.frames).players.a.hp,400);
  const legacy={...w,selfDamageSequence:false,normalMs:api.normalPresentationMs(events),deadline:api.normalPresentationMs(events)+impactMs};
  assert.deepEqual(api.dicePresentation(events,legacy,api.RAW_DICE_MS+1500).changes,[self]);
 }
 const avoid={kind:'pilot-activation',owner:'a',user:'a',pilot:'oath',preventedSelfDamage:50};
 assert.deepEqual(api.effectPlan([roll,avoid],true),api.effectPlan([roll,avoid]));
 assert.deepEqual(api.effectPlan([roll,{...self,reason:'normal-pilot'}],true),api.effectPlan([roll,{...self,reason:'normal-pilot'}]));
});

test('real result windows preserve self damage timing for ordinary, Kul, lethal and saved results',()=>{
 for(const [pilot,hp] of [['bull',450],['bull',50],['kul-master',450],['kul-master',150],['oath',400]]){
  const g=api.createMatch([{id:'a',machine:'士',pilot,unlocked:pilot==='kul-master'?[pilot]:[]},{id:'b',machine:'士',pilot:'bull'},{id:'c',machine:'士',pilot:'bull'}],cards,0,()=>.42,{fastRules:true,survivalRules:true,spTurnRules:false,opening:true});
  g.battle.turn='a';g.battle.turnDrawn=true;g.battle.deckTarget='b';g.battle.attackTarget={kind:'machine'};g.target='b';
  for(const id of ['a','b']){const p=g.battle.players[id];p.deck.subs=[];p.stance='attack';p.stanceDeclared=true;}
  g.battle.players.a.hp=hp;
  g.window={id:++g.sequence,kind:'duel',openedAt:0,deadline:1000,options:{a:{dice:[1,2,3]},b:{dice:[1,2,3]}},fixed:{},updates:{},inputs:{a:{dice:3},b:{dice:1}}};
  const random=[.99,.99,.99,.2];assert.ok(api.advanceMatch(g,1000,()=>random.shift()??.42));
  assert.equal(g.window.kind,'result');
  const p=api.publicMatch(g,'a'),events=p.events,w=p.window,damages=events.filter(e=>e.kind==='damage'&&e.reason==='normal-self');
  if(pilot==='oath'){assert.equal(damages.length,0);assert.equal(w.selfDamageSequence,undefined);continue;}
  assert.ok(damages.length);assert.equal(w.selfDamageSequence,true);
  const restored=JSON.parse(JSON.stringify(g)),saved=api.publicMatch(restored,'a');assert.deepEqual(saved.window,w);
  const frames=api.effectPlan(events,true).normal;let expected=hp;
  for(const [i,frame] of frames.entries()){
   if(!frame.selfNotices?.length){for(const e of frame.changes)if(e.id==='a')expected=Math.max(0,Math.min(450,expected+(e.kind==='heal'?e.amount:-e.amount)));continue;}
   const t=w.deadline-(w.koMs??0)-(w.respawnMs??0)-(w.postMs??0)-w.impactMs-w.normalMs+api.RAW_DICE_MS+i*api.PILOT_EFFECT_MS+1500;
   const notice=api.dicePresentation(events,w,t),damage=api.dicePresentation(events,w,t+api.PILOT_EFFECT_MS);
   assert.deepEqual(notice.selfNotices,frame.selfNotices);assert.equal(api.applyPresentationBoard(w.before,notice.frames).players.a.hp,expected);
   assert.deepEqual(damage.changes,frame.selfNotices);
  }
  assert.equal(api.advanceMatch(restored,w.deadline-1,()=>.42),false);
  assert.ok(api.advanceMatch(restored,w.deadline,()=>.42));
 }
});

test('survival standby confirms two public cards for three seconds before next actor or dice',()=>{
 for(const cpu of [false,true]){
  const g=api.createMatch([{id:'a',machine:'士',pilot:'bull',cpu},{id:'b',machine:'士',pilot:'bull',cpu},{id:'c',machine:'士',pilot:'bull'}],cards,0,()=>.42,{opening:true,fastRules:true,survivalRules:true});
  g.battle.turn='a';g.battle.turnDrawn=true;g.battle.deckTarget='b';g.battle.attackTarget={kind:'machine'};g.target='b';
  for(const id of ['a','b']){
   const p=g.battle.players[id];p.stance='attack';p.stanceDeclared=true;p.deck.subs=[{key:'s1',pilot:'gil'},{key:'s2',pilot:'oath'},{key:'s3',pilot:'shield'}];delete p.deck.activeSubKeys;
  }
  g.window={kind:'stance-showcase',deadline:1,showcase:{side:'target'}};
  api.advanceMatch(g,1,()=>0);assert.equal(g.window.kind,'standby-turn');
  for(const [id,next] of [['a','standby-target'],['b','duel']]){
   if(!cpu)api.choose(g,id,g.window.id,'subs',['s3','s2'],g.window.openedAt);
   const at=g.window.deadline;api.advanceMatch(g,at,()=>0);
   assert.equal(g.window.kind,'standby-showcase');assert.equal(g.window.deadline-at,3000);
   const snapshot=api.publicMatch(g,id==='a'?'b':'a');assert.deepEqual(snapshot.window.options,{});assert.equal(snapshot.window.showcase.id,id);
   assert.deepEqual(snapshot.window.showcase.cards,activeSubCards(g.battle.players[id].deck));
   assert.equal(snapshot.window.showcase.cards.length,2);
   assert.equal(api.advanceMatch(g,at+2999,()=>0),false);
   const saved=JSON.parse(JSON.stringify(g));assert.deepEqual(api.publicMatch(saved,null).window.showcase,snapshot.window.showcase);
   assert.ok(api.advanceMatch(g,at+3000,()=>0));assert.equal(g.window.kind,next);
  }
 }
});
