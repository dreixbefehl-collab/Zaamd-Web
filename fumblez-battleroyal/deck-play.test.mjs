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

test('opt-in unified three-player match skips stances and resolves additional machine dice',()=>{
 const entries=['a','b','c'].map(id=>({id,machine:'将',pilot:'bull'}));
 const g=api.createMatch(entries,cards,0,()=>.9999,{unifiedCombat:true,speedReroll:true});
 const old=api.createMatch(entries,cards,0,()=>.9999,{speedReroll:true});
 assert.equal(g.speedReroll,false);assert.equal(old.speedReroll,true);assert.equal(old.unifiedCombat,undefined);
 const a=g.battle.turn,b=g.battle.ring[1],adv=()=>api.advanceMatch(g,g.window.deadline,()=>.3);
 const choose=(id,field,value)=>api.choose(g,id,g.window.id,field,value,g.window.openedAt+(g.window.attentionMs??0));
 adv();assert.equal(g.window.kind,'target');choose(a,'target',b);adv();adv();
 assert.equal(g.window.kind,'attack-target');choose(a,'attack','machine');adv();assert.equal(g.window.kind,'target-showcase');adv();
 assert.equal(g.window.kind,'duel');assert.equal(g.battle.players[a].stanceDeclared,false);assert.equal(g.battle.players[b].stanceDeclared,false);
 g.battle.players[a].sp=1;g.battle.players[b].sp=5;g.battle.players[b].df=100;
 choose(a,'dice',2);choose(b,'dice',1);
 const values=[.2,.4,.2,.2,.2,.2,.2];let i=0;
 api.advanceMatch(g,g.window.deadline,()=>values[i++]??.2);
 assert.equal(g.window.kind,'result');
 assert.deepEqual(g.battle.events.filter(e=>e.kind==='extra-roll').map(e=>e.faces.length),[3,1]);
 assert.ok(g.battle.events.some(e=>e.kind==='attack-result'));
 assert.equal(g.battle.events.some(e=>e.kind==='sp-spent'),false);
});

test('additional dice replay is ordered and never overwrites ordinary dice',()=>{
 const events=[{kind:'normal-roll',turn:'a',target:'b',rawTurn:[2,3],rawTarget:[2],turnFaces:[2,3],targetFaces:[2],winner:'a'},{kind:'extra-roll',id:'a',raw:[6,6,2],faces:[1,1,2],remaining:1},{kind:'pilot-conversion',id:'a',owner:'a',pilot:'arkin',indices:[0,1],from:6,to:1},{kind:'extra-roll',id:'a',raw:[6],faces:[6],remaining:0},{kind:'extra-miss',id:'a',defender:'b',noCounterattack:true}];
 const normalMs=api.normalPresentationMs(events),impactMs=1500,w={deadline:normalMs+impactMs,normalMs,impactMs,effectSequence:2,pilotEffectMs:api.PILOT_EFFECT_MS,pilotShowcase:true};
 const at=(n,offset=0)=>api.dicePresentation(events,w,api.RAW_DICE_MS+api.effectPlan(events).normal.slice(0,n).reduce((sum,f)=>sum+api.normalFrameMs(f),0)+offset,'normal');
 const intro=api.HIT_INTRO_MS;assert.equal(at(0).extraIntro,true);assert.equal(at(0).roll.winner,'a');assert.deepEqual(at(0,intro).roll.turnFaces,[6,6,2]);assert.deepEqual(at(0,intro).roll.targetFaces,[]);assert.equal(at(0,intro).extraRolling,true);assert.equal(at(0,intro+239).extraRolling,true);assert.equal(at(0,intro+240).extraRolling,false);assert.notEqual(at(0,intro).key,at(0,intro+240).key);assert.equal(at(2,intro).extraRolling,true);
 assert.deepEqual(at(1,1500).roll.turnFaces,[1,1,2]);
 assert.deepEqual(at(2,intro).roll.turnFaces,[6]);assert.equal(at(3).extraMarker.kind,'extra-miss');
 assert.deepEqual(at(4).roll.turnFaces,[6]);assert.deepEqual(at(4).roll.targetFaces,[]);assert.deepEqual(at(4).extra.shown,[6]);assert.deepEqual(api.dicePresentation(events,w,w.deadline-100,'impact').extra.shown,[6]);
 assert.equal(api.resultDuration(events,impactMs),api.RESULT_ROLL_MS+normalMs+impactMs);
});

test('consecutive hit-check introductions and settled results remain readable',()=>{
 const events=[{kind:'normal-roll',turn:'a',target:'b',rawTurn:[2,3],rawTarget:[2],turnFaces:[2,3],targetFaces:[2],winner:'a'},...[[2,4,5],[3,5,2],[4]].map((faces,i)=>({kind:'extra-roll',id:'a',raw:faces,faces,remaining:[4,1,0][i]}))];
 const normalMs=api.normalPresentationMs(events),impactMs=1500,w={deadline:normalMs+impactMs,normalMs,impactMs,effectSequence:2,pilotEffectMs:api.PILOT_EFFECT_MS,pilotShowcase:true};
 const duration=api.HIT_INTRO_MS+api.HIT_ROLL_MS+api.HIT_READ_MS;
 assert.equal(api.HIT_READ_MS,2000);assert.equal(api.HIT_INTRO_MS,1500);
 for(let i=0;i<3;i++){
  const start=api.RAW_DICE_MS+i*duration,at=t=>api.dicePresentation(events,w,start+t,'normal');
  assert.equal(at(0).extraIntro,true);assert.equal(at(0).firstHitIntro,i===0);assert.deepEqual(at(0).roll.turnFaces,i===0?[2,3]:[]);assert.equal(at(api.HIT_INTRO_MS).extraRolling,true);
  assert.equal(at(api.HIT_INTRO_MS+api.HIT_ROLL_MS).extraRolling,false);
  assert.deepEqual(at(api.HIT_INTRO_MS+api.HIT_ROLL_MS).extra.shown,events[i+1].faces);
  assert.deepEqual(at(duration-1).extra.shown,events[i+1].faces);
  assert.equal(at(duration-1).extraRolling,false);
  if(i<2)assert.equal(at(duration).extraIntro,true);
  else {assert.deepEqual(at(duration).extra.shown,events[i+1].faces);assert.equal(at(duration).key,'verdict');}
 }
 assert.equal(normalMs,api.RESULT_NORMAL_MS+api.RAW_DICE_MS+3*duration);
});

test('owner CPU stage progression and faction decks stay legal in all twenty phases',()=>{
 const human={id:'me',machine:'騎',pilot:'bull'},featured={4:'arkin',5:'bull',6:'emperor',7:'inma',8:'kul-master',9:'arkin-master',10:'bull-master',11:'emperor-master'};
 const a=new Set(['arkin','arkin-master','ray','arts','jake']),b=new Set(['emperor','emperor-master','cannon','sword','shield']);
 let seed=17;const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let stage=1;stage<=40;stage++){const phase=(stage-1)%20+1;
  for(let j=0;j<20;j++){const entries=api.stagedCpuEntries(human,cards,stage,rng),bots=entries.slice(1);
   assert.equal(entries.length,3);assert.notEqual(bots[0].pilot,bots[1].pilot);
   if(featured[phase])assert.equal(bots[0].pilot,featured[phase]);
   for(const p of bots){const ids=[p.pilot,...p.deck],main=cards.pilots.find(x=>x.id===p.pilot);assert.equal(p.deck.length,12);assert.ok(cards.machines.some(m=>m.name===p.machine));
    if(phase<=6)assert.ok(ids.every(id=>cards.pilots.find(c=>c.id===id).grade==='normal'));
    if(phase<=3)assert.ok(ids.every(id=>!['arkin','bull','emperor'].includes(id)));
    if(main.grade==='normal')assert.ok(p.deck.every(id=>cards.pilots.find(c=>c.id===id).grade==='normal'));
    if(a.has(p.pilot))assert.ok(p.deck.every(id=>!b.has(id)));
    if(b.has(p.pilot))assert.ok(p.deck.every(id=>!a.has(id)));
   }
  }
  assert.equal(api.cpuStageInfo(stage).boss,phase>=7&&phase<=11);
 }
});

import {candidateVictoryChips} from './session.mjs';
test('candidate reward schedule repeats every twenty stages and PvP is twenty CHIP',()=>{
 for(let n=1;n<=80;n++){const p=(n-1)%20+1;assert.equal(candidateVictoryChips('cpu',n),p===7||p===8?10:p>=9&&p<=11?15:5);}
 assert.equal(candidateVictoryChips('pvp'),20);for(const n of [0,-1,1.5,null])assert.throws(()=>candidateVictoryChips('cpu',n),/invalid_reward_config/);
});

import {guideFarewell,claimBattleRoyalGuidePreview} from './deck-guide.mjs';
test('BattleRoyal guide has exact outcome dialogue and a separate first completion reward',()=>{
 assert.equal(guideFarewell('me'),"おお、勝ったか！\nこのゲームで初戦を勝利で飾るとは、もしやきみはBlez(ブルズ)なのか？あ、いや、なんでもない。\nともかく、とても凄いことだ。君はセンスがある。これからは、自分好みのデッキを構築し、さらなる強敵に挑んでくれたまえ。\nさらばだ！");assert.equal(guideFarewell('cpu1'),"負けたのか。ふっ、落ち込むことはない。このゲームの難易度は「100」だ。勝つ奴が凄すぎるんだ。\nだが君もこれからその凄い奴になって行く。\nさらなるデッキの強化を図り、そして戦場を支配して行くんだ。\n私には見える。その姿が。\n幸運を祈る！さらばだ！");assert.equal(guideFarewell(null),null);
 for(const winner of ['me','cpu1','cpu2']){const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};assert.equal(claimBattleRoyalGuidePreview(storage,null),0);assert.equal(claimBattleRoyalGuidePreview(storage,winner),15);assert.equal(claimBattleRoyalGuidePreview(storage,'me'),0);}
});

import {battleRoyalGuideRequest,prepareGuestBattleRoyalGuide,applyGuestBattleRoyalGuide} from './guide-reward.mjs';
test('server guide rejects unfinished and client-forged result, independent account and guest receipts',async()=>{
 const id='a'.repeat(32),guestId='b'.repeat(32),db=new Map([['players',[{id,chips:30,fourGuideCompletionV1:true}]]]),tx={get:async k=>structuredClone(db.get(k)),put:async(k,v)=>db.set(k,structuredClone(v)),delete:async k=>db.delete(k)};
 let serial=0;const ctx={cards,playerKey:'players',newToken:()=>String(++serial).padStart(64,'0'),random:()=>0.31},now=1766400000000;
 for(const actor of [{id},{id:guestId,guest:true}]){
  const start=await battleRoyalGuideRequest(tx,actor,{mode:'start',machine:cards.machines[0].name,pilot:'gil'},now,ctx);
  assert.equal(start.status,200);assert.equal(start.body.match.ring.length,3);assert.deepEqual(['guide-cpu-0','guide-cpu-1'].map(id=>[start.body.match.players[id].machine,start.body.match.players[id].pilot]),[['士','ray'],['士','jake']]);
  const matchId=start.body.matchId,finish={mode:'finish',matchId};
  assert.equal((await battleRoyalGuideRequest(tx,actor,finish,now,ctx)).body.error,'guide_incomplete');
  assert.equal((await battleRoyalGuideRequest(tx,actor,{...finish,winner:id},now,ctx)).status,400);
  // Unit-test settlement fixture only: production state is advanced by engine.
  const k=[...db.keys()].find(k=>k.endsWith(actor.id)),run=db.get(k);
  run.game.window=null;run.game.battle.winner='guide-cpu-0';db.set(k,run);
  assert.equal((await battleRoyalGuideRequest(tx,actor,finish,now+1000,ctx)).body.error,'guide_farewell_incomplete');
  assert.equal((await battleRoyalGuideRequest(tx,actor,{mode:'farewell',matchId,page:1},now+1000,ctx)).body.error,'guide_page_order');
  for(let page=0;page<5;page++){const ack={mode:'farewell',matchId,page};assert.equal((await battleRoyalGuideRequest(tx,actor,ack,now+1000,ctx)).body.next,page+1);assert.equal((await battleRoyalGuideRequest(tx,actor,ack,now+1000,ctx)).body.next,page+1);if(page<4)assert.equal((await battleRoyalGuideRequest(tx,actor,finish,now+1000,ctx)).body.error,'guide_farewell_incomplete');}
  const first=(await battleRoyalGuideRequest(tx,actor,finish,now+1000,ctx)).body;
  assert.equal(first.chips,actor.guest?0:15);assert.equal(first.pending,actor.guest?15:0);
  assert.equal((await battleRoyalGuideRequest(tx,actor,finish,now+1000,ctx)).body.replayed,true);
  if(actor.guest){const prepared=await prepareGuestBattleRoyalGuide(tx,first.token),p={id:'c'.repeat(32),chips:15,fourGuideCompletionV1:true};assert.equal((await applyGuestBattleRoyalGuide(tx,p,prepared,now+86400000)).awarded,15);assert.equal(p.chips,30);assert.equal((await prepareGuestBattleRoyalGuide(tx,first.token)).error,'guest_br_guide_unavailable');}
 }
 assert.equal(db.get('players')[0].chips,45);assert.equal(db.get('players')[0].brGuideCompletionV1,true);
});

test('guide opponents are soldier Ray and soldier Jake using the opening streak deck generator',()=>{
 const human={id:'me',machine:'騎',pilot:'bull'},seeded=()=>{let n=123;return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};};
 const entries=api.guideCpuEntries(human,cards,seeded());
 assert.equal(entries.length,3);
 assert.deepEqual(entries.slice(1).map(p=>[p.machine,p.pilot]),[['士','ray'],['士','jake']]);
 const rng=seeded();
 for(const bot of entries.slice(1)){assert.deepEqual(bot.deck,api.stageCpuDeck(cards,bot.pilot,1,rng));rng();rng();assert.equal(bot.deck.length,12);assert.ok(bot.deck.every(id=>!['arkin','bull','emperor','cannon','sword','shield'].includes(id)));assert.ok(bot.deck.every(id=>cards.pilots.find(p=>p.id===id).grade==='normal'));}
});

test('server guide pause freezes the same window and prevents stale or paused choices',async()=>{
 const id='a'.repeat(32),db=new Map([['players',[{id,chips:0}]]]),tx={get:async k=>structuredClone(db.get(k)),put:async(k,v)=>db.set(k,structuredClone(v)),delete:async k=>db.delete(k)},now=1766400000000,ctx={cards,playerKey:'players',newToken:()=> '9'.repeat(64),random:()=>0.31},actor={id};
 const request=(input,t)=>battleRoyalGuideRequest(tx,actor,input,t,ctx);
 const start=(await request({mode:'start',machine:'士',pilot:'ray'},now)).body;
 const matchId=start.matchId,windowId=start.match.window.id,deadline=start.match.window.deadline;
 const pause={mode:'pause',matchId,windowId},resume={mode:'resume',matchId,windowId};
 assert.equal((await request({...pause,windowId:999},now+100)).status,409);
 assert.equal((await request(pause,now+100)).body.pausedAt,now+100);
 assert.equal((await request(pause,now+200)).body.pausedAt,now+100);
 assert.equal((await request({mode:'read'},deadline+5000)).body.match.window.id,windowId);
 assert.equal((await request({mode:'choose',matchId,windowId,field:'dice',value:1},deadline+5000)).body.error,'guide_paused');
 const resumed=(await request(resume,now+10000)).body;
 assert.equal(resumed.pausedAt,null);assert.equal(resumed.match.window.deadline,deadline+9900);
 assert.equal((await request(resume,now+11000)).body.match.window.deadline,deadline+9900);
});

import {createBattleRoyalGuideClient} from './deck-guide.mjs';
test('remote guide finish retries exact match ID and stores only server deferred receipt',async()=>{
 const token='7'.repeat(64),m=new Map(),storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)},calls=[];let fail=true;
 const client=createBattleRoyalGuideClient(async(url,options)=>{const {game,input}=JSON.parse(options.body);assert.equal(game,'br');calls.push(input);if(fail){fail=false;throw Error('network');}return Response.json({pending:15,token});},storage);
 assert.equal((await client.finish(token)).pending,15);assert.deepEqual(calls,[{mode:'finish',matchId:token},{mode:'finish',matchId:token}]);assert.equal(m.get('zaamd.guest.guide.br.v1'),token);
});

import {createFarewellProgress} from './deck-guide.mjs';
test('farewell reward eligibility requires explicit acknowledgement of the final page',()=>{
 const p=createFarewellProgress('first\nsecond\nさらばだ！');assert.equal(p.eligible(),false);assert.equal(p.advance(),false);assert.equal(p.advance(),false);assert.equal(p.page().last,true);assert.equal(p.eligible(),false);assert.equal(p.advance(),true);assert.equal(p.eligible(),true);
 const q=createFarewellProgress('first\nlast');q.advance();q.abort();assert.equal(q.advance(),false);assert.equal(q.eligible(),false);
});

test('winning guide needs exactly four farewell acknowledgements and abort never pays',async()=>{
 const id='a'.repeat(32),actor={id},db=new Map([['players',[{id,chips:0}]]]),tx={get:async k=>structuredClone(db.get(k)),put:async(k,v)=>db.set(k,structuredClone(v)),delete:async k=>db.delete(k)};
 let serial=0;const now=1766400000000,ctx={cards,playerKey:'players',newToken:()=>String(++serial).padStart(64,'0'),random:()=>0.31};
 const request=input=>battleRoyalGuideRequest(tx,actor,input,now,ctx);
 const start=async()=>{const r=await request({mode:'start',machine:'士',pilot:'ray'});assert.equal(r.status,200);const k='br:guide:v1:account:'+id,state=db.get(k);state.game.window=null;state.game.battle.winner=id;db.set(k,state);return r.body.matchId;};
 let matchId=await start();await request({mode:'farewell',matchId,page:0});assert.equal((await request({mode:'cancel',matchId})).body.cancelled,true);assert.equal((await request({mode:'finish',matchId})).status,409);assert.equal(db.get('players')[0].chips,0);
 matchId=await start();for(let page=0;page<4;page++){assert.equal((await request({mode:'finish',matchId})).body.error,'guide_farewell_incomplete');assert.deepEqual((await request({mode:'farewell',matchId,page})).body,{next:page+1,total:4});}assert.equal((await request({mode:'farewell',matchId,page:4})).status,409);assert.equal((await request({mode:'finish',matchId})).body.chips,15);assert.equal(db.get('players')[0].chips,15);
});

test('authoritative guide plays a real three-player match through to deferred reward without forcing the outcome',async()=>{
 const actor={id:'d'.repeat(32),guest:true},db=new Map(),tx={get:async k=>structuredClone(db.get(k)),put:async(k,v)=>db.set(k,structuredClone(v)),delete:async k=>db.delete(k)};
 let seed=421,now=1766400000000;const ctx={cards,playerKey:'players',newToken:()=> 'e'.repeat(64),random:()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}};
 async function request(input){const r=await battleRoyalGuideRequest(tx,actor,input,now,ctx);assert.equal(r.status,200,JSON.stringify({input,error:r.body.error}));return r.body;}
 let state=await request({mode:'start',machine:'士',pilot:'ray'});const matchId=state.matchId;let choices=0,results=0,paused=false;
 for(let step=0;state.match.window&&step<1500;step++){
  const w=state.match.window;
  if(w.kind==='result')results++;
  if(!paused&&w.kind==='opening'){await request({mode:'pause',matchId,windowId:w.id});now+=5000;state=await request({mode:'resume',matchId,windowId:w.id});paused=true;continue;}
  const fields=Object.entries(w.options??{}).filter(([field])=>!Object.hasOwn(w.submitted??{},field));
  if(fields.length){
   const [field,options]=fields[0],value=field==='subs'?null:field==='attack'&&options.includes('machine')?'machine':options[0];
   now=Math.max(now+1,w.selectAt??now);assert.ok(now<w.deadline);
   state=await request({mode:'choose',matchId,windowId:w.id,field,value});choices++;
  }else{now=Math.max(now+1,w.deadline);state=await request({mode:'read'});}
 }
 assert.ok(paused&&choices>0&&results>0);assert.equal(state.match.window,null,'real match must finish');assert.ok(state.match.ring.includes(state.match.winner));
 assert.equal((await battleRoyalGuideRequest(tx,actor,{mode:'finish',matchId},now,ctx)).body.error,'guide_farewell_incomplete');
 const total=guideFarewell(state.match.winner,actor.id).split('\n').length;
 for(let page=0;page<total;page++)await request({mode:'farewell',matchId,page});
 const receipt=await request({mode:'finish',matchId});assert.equal(receipt.pending,15);assert.equal(receipt.token,matchId);
 const prepared=await prepareGuestBattleRoyalGuide(tx,receipt.token),p={id:'f'.repeat(32),chips:0};
 assert.equal((await applyGuestBattleRoyalGuide(tx,p,prepared,now+86400000)).awarded,15);assert.equal(p.chips,15);
});

import {practiceLesson,nextLessonProgress} from './deck-guide.mjs';
test('unified guide explains the actual additional hit roll without promising an attack after a miss',()=>{
 const p={unifiedCombat:true,ring:['me','cpu1','cpu2'],players:{me:{machine:'士'}},window:{kind:'result'},events:[{kind:'normal-roll',turn:'me',target:'cpu1',turnFaces:[2],targetFaces:[3,4,5],winner:'me'},{kind:'extra-roll',id:'me',faces:[6]},{kind:'extra-miss',id:'me',defender:'cpu1',noCounterattack:true}]};
 assert.equal(practiceLesson(p,'rolling'),null);
 const l=practiceLesson(p,'normal');assert.equal(l.key,'own-additional-roll-miss');assert.equal(l.pages.length,1);assert.match(l.text,/SPの差だけ/);assert.match(l.text,/6が残ったので攻撃失敗。反撃もない/);
 p.events.pop();assert.doesNotMatch(practiceLesson(p,'normal').text,/攻撃失敗/);
 const cpu={...p,events:[{kind:'normal-roll',turn:'cpu1',target:'cpu2',turnFaces:[2],targetFaces:[6],winner:'cpu1'}]};
 assert.equal(practiceLesson(cpu,'rolling'),null);assert.equal(practiceLesson(cpu,'normal').key,'cpu-fumble');assert.match(practiceLesson(cpu,'normal').text,/CPU2に6が出た/);
 const own={...cpu,events:[{...cpu.events[0],turn:'me',winner:'me'}]};assert.equal(practiceLesson(own,'normal').key,'own-fumble');
 const choice=practiceLesson({...p,window:{kind:'duel',options:{dice:[1,2,3]}}},null);assert.equal(choice.pages.length,1);assert.doesNotMatch(choice.text,/命中|6の目|ファンブル|ジャンケン/);
 const start=practiceLesson({...p,players:{...p.players,'guide-cpu-0':{cpu:true}},turn:'guide-cpu-0',window:{kind:'opening'}},null);assert.match(start.pages.at(-1),/CPU同士/);
});

test('late guide pause tolerates ordinary network delay only for the unchanged window',async()=>{
 const actor={id:'a'.repeat(32)},db=new Map([['players',[{id:actor.id,chips:0}]]]),tx={get:async k=>structuredClone(db.get(k)),put:async(k,v)=>db.set(k,structuredClone(v)),delete:async k=>db.delete(k)},now=1766400000000,ctx={cards,playerKey:'players',newToken:()=> 'a'.repeat(64),random:()=>0.31};
 const req=(input,t)=>battleRoyalGuideRequest(tx,actor,input,t,ctx);
 const initial=(await req({mode:'start',machine:'士',pilot:'ray'},now)).body,matchId=initial.matchId,windowId=initial.match.window.id,deadline=initial.match.window.deadline;
 const pause={mode:'pause',matchId,windowId};
 assert.equal((await req(pause,deadline+2000)).body.error,'selection_closed');
 const paused=(await req(pause,deadline+180)).body;assert.equal(paused.pausedAt,deadline-300);
 assert.equal((await req({mode:'read'},deadline+4000)).body.match.window.id,windowId);
 const resumed=(await req({mode:'resume',matchId,windowId},deadline+5000)).body;
 assert.equal(resumed.match.window.deadline,deadline+5300);
 const advanced=(await req({mode:'read'},deadline+5300)).body;assert.notEqual(advanced.match.window.id,windowId);
 assert.equal((await req(pause,deadline+5400)).body.error,'guide_changed');
});

test('registered guided stages count only actual wins, settle once and reset teaching on a new first guide',async()=>{
 const id='a'.repeat(32),actor={id},db=new Map([['players',[{id,chips:0}]]]),tx={get:async k=>structuredClone(db.get(k)),put:async(k,v)=>db.set(k,structuredClone(v)),delete:async k=>db.delete(k)},now=1766400000000;
 let serial=0;const ctx={cards,playerKey:'players',newToken:()=>String(++serial).padStart(64,'0'),random:()=>0.31};
 const req=(input,t=now)=>battleRoyalGuideRequest(tx,actor,input,t,ctx),key='br:guide:v1:account:'+id;
 const first=(await req({mode:'start',machine:'士',pilot:'ray'})).body;
 assert.equal((await req({mode:'stage-start',matchId:first.matchId})).body.error,'guide_incomplete');
 let r=db.get(key);r.game.window=null;r.game.battle.winner='guide-cpu-0';r.farewellNext=5;db.set(key,r);
 assert.equal((await req({mode:'finish',matchId:first.matchId})).body.chips,15);
 const second=(await req({mode:'stage-start',matchId:first.matchId})).body;
 assert.equal(second.stage,2);assert.equal(second.wins,0);assert.equal(second.match.players[id].machine,'士');assert.equal(second.match.players[id].pilot,'ray');
 const beforeStatus=structuredClone(db.get(key));
 const status=(await req({mode:'stage-status'},now+10000)).body;
 assert.equal(status.matchId,second.matchId);assert.equal(status.stage,2);assert.deepEqual(status.draft,{machine:'士',pilot:'ray'});
 assert.deepEqual(db.get(key),beforeStatus);
 assert.deepEqual((await battleRoyalGuideRequest(tx,{id:'b'.repeat(32)}, {mode:'stage-status'},now,ctx)).body,{error:'forbidden'});
 const pause={mode:'stage-pause',matchId:second.matchId,windowId:second.match.window.id};
 const paused=(await req(pause,now+1)).body;assert.ok(paused.pausedAt!=null);
 assert.equal((await req({mode:'stage-status'},now+5000)).body.pausedAt,paused.pausedAt);
 assert.equal((await req({mode:'stage-resume',matchId:second.matchId,windowId:second.match.window.id},now+5000)).body.pausedAt,null);

 assert.equal((await req({mode:'stage-start',matchId:first.matchId})).body.matchId,second.matchId);
 assert.equal((await req({mode:'stage-start',matchId:second.matchId})).status,409);
 assert.equal((await req({mode:'stage-read',winner:id})).status,400);
 r=db.get(key);r.continuation.game.window=null;r.continuation.game.battle.winner=id;db.set(key,r);
 const win=(await req({mode:'stage-read'},now+1)).body;
 assert.equal(win.wins,1);assert.equal(win.receipt.chips,5);assert.equal(db.get('players')[0].chips,20);assert.equal(db.get('br:v1:cpu-rank')[id].wins,1);
 assert.equal((await req({mode:'stage-read'},now+2)).body.wins,1);assert.equal(db.get('players')[0].chips,20);
 const third=(await req({mode:'stage-start',matchId:second.matchId},now+3)).body;assert.equal(third.stage,3);assert.equal(third.wins,1);
 r=db.get(key);r.continuation.game.window=null;r.continuation.game.battle.winner='guide-cpu-0';db.set(key,r);
 const loss=(await req({mode:'stage-read'},now+4)).body;assert.equal(loss.receipt.chips,0);assert.equal(db.get('players')[0].chips,20);
 assert.equal((await req({mode:'stage-start',matchId:third.matchId})).status,409);
 const again=(await req({mode:'start',machine:'士',pilot:'ray'},now+5)).body;
 assert.notEqual(again.matchId,first.matchId);assert.equal(again.match.window.kind,'opening');assert.equal(db.get(key).continuation,undefined);
 assert.equal(db.get('br:v1:cpu-rank')[id].wins,1);
 // Replaying the first stage always permits the complete farewell, even when
 // the account has already received its one-time reward.
 r=db.get(key);r.game.window=null;r.game.battle.winner=id;db.set(key,r);
 assert.equal((await req({mode:'finish',matchId:again.matchId},now+6)).body.error,'guide_farewell_incomplete');
 const pages=guideFarewell(id,id).split('\n');
 assert.equal(pages.at(-1),'さらばだ！');
 for(let page=0;page<pages.length;page++)assert.equal((await req({mode:'farewell',matchId:again.matchId,page},now+6)).body.next,page+1);
 assert.equal((await req({mode:'finish',matchId:again.matchId},now+6)).body.chips,0);
 assert.equal(db.get('players')[0].chips,20);
});

test('guest BR continuation transfers confirmed stage rewards and best streak once',async()=>{
 const actor={id:'c'.repeat(32),guest:true},db=new Map(),tx={get:async k=>structuredClone(db.get(k)),put:async(k,v)=>db.set(k,structuredClone(v)),delete:async k=>db.delete(k)},now=1766400000000;
 let serial=0;const ctx={cards,playerKey:'players',newToken:()=>String(++serial).padStart(64,'0'),random:()=>0.31};
 const req=(input,t=now)=>battleRoyalGuideRequest(tx,actor,input,t,ctx),key='br:guide:v1:guest:'+actor.id;
 const first=(await req({mode:'start',machine:'士',pilot:'ray'})).body;
 let r=db.get(key);r.game.window=null;r.game.battle.winner='guide-cpu-0';r.farewellNext=5;db.set(key,r);
 const initial=(await req({mode:'finish',matchId:first.matchId})).body;assert.equal(initial.pending,15);
 const second=(await req({mode:'stage-start',matchId:first.matchId})).body;assert.equal(second.stage,2);assert.equal(second.wins,0);
 r=db.get(key);r.continuation.game.window=null;r.continuation.game.battle.winner=actor.id;db.set(key,r);
 const win=(await req({mode:'stage-read'},now+1)).body;assert.equal(win.receipt.pending,5);assert.equal(win.receipt.chips,0);assert.equal(win.wins,1);
 assert.equal((await req({mode:'stage-read'},now+2)).body.wins,1);
 const replay=(await req({mode:'replay-start',machine:'士',pilot:'jake'},now+3)).body;
 assert.notEqual(replay.matchId,initial.token);
 assert.equal((await req({mode:'stage-start',matchId:replay.matchId},now+3)).status,409);
 r=db.get(key);r.game.window=null;r.game.battle.winner=actor.id;db.set(key,r);
 assert.equal((await req({mode:'finish',matchId:replay.matchId},now+4)).status,409);
 for(let page=0;page<guideFarewell(actor.id,actor.id).split('\n').length;page++)assert.equal((await req({mode:'farewell',matchId:replay.matchId,page},now+4)).body.next,page+1);
 const repeat=(await req({mode:'finish',matchId:replay.matchId},now+4)).body;assert.equal(repeat.pending,0);assert.equal(repeat.token,initial.token);
 const next=(await req({mode:'stage-start',matchId:replay.matchId},now+5)).body;assert.equal(next.stage,2);assert.equal(next.wins,0);assert.equal(next.match.players[actor.id].deck.main.pilot,'jake');
 r=db.get(key);r.continuation.game.window=null;r.continuation.game.battle.winner=actor.id;db.set(key,r);
 assert.equal((await req({mode:'stage-read'},now+6)).body.receipt.pending,5);
 const prepared=await prepareGuestBattleRoyalGuide(tx,initial.token),p={id:'d'.repeat(32),chips:0};
 assert.equal((await applyGuestBattleRoyalGuide(tx,p,prepared,now+7)).awarded,25);
 assert.equal(db.get('br:v1:cpu-rank')[p.id].wins,1);
 assert.equal((await req({mode:'stage-read'},now+8)).status,409);
 await assert.rejects(()=>applyGuestBattleRoyalGuide(tx,p,prepared,now+9));
});

test('guide progress counts only the learner’s attacks',()=>{const initial={machineDone:false,pilotAttempted:false};assert.deepEqual(nextLessonProgress(initial,[{kind:'attack-result',id:'cpu'},{kind:'pilot-attack',id:'cpu'}]),initial);assert.equal(nextLessonProgress(initial,[{kind:'attack-result',id:'me'}]).machineDone,true);});

test('first unified guide demonstrates a CPU versus CPU duel even with the fastest human machine',()=>{
 const fast=cards.machines.slice().sort((a,b)=>b.sp-a.sp)[0].name;
 const entries=api.guideCpuEntries({id:'me',machine:fast,pilot:'ray'},cards,()=>.31);
 const g=api.createMatch(entries,cards,0,()=>.31,{opening:true,practice:true,unifiedCombat:true,guideDemo:true});
 assert.ok(g.battle.players[g.battle.turn].cpu);const first=g.battle.turn;
 api.advanceMatch(g,g.window.deadline,()=>.31);api.advanceMatch(g,g.window.deadline,()=>.31);
 assert.equal(g.window.kind,'target');const target=g.window.fixed[first].target;assert.notEqual(target,first);assert.ok(g.battle.players[target].cpu);
 api.advanceMatch(g,g.window.deadline,()=>.31);assert.equal(g.target,target);assert.equal(g.guideDemoTarget,undefined);
});
