import test from 'node:test';
import assert from 'node:assert/strict';
import {cards} from './cards-data.mjs';
import {newBattle,activeRing,beginDuel,pilotIds,publicDeckCombat,drawTurn,chooseOpponent,chooseAttackTarget,declareStance,resolveSpeedReroll,stats,canUseSp,chooseSubPilots} from './deck-battle.mjs';
import {createMatch,advanceMatch,publicMatch,survivalRerollDecision,randomCpuStandby,chooseCpuStandby,cpuStandby} from './deck-play.mjs';
const rng=()=>.42,entries=[{id:'a',machine:'将',pilot:'bull'},{id:'b',machine:'騎',pilot:'bull'},{id:'c',machine:'士',pilot:'bull'}];
const make=()=>{const b=newBattle(entries,cards,rng,{fastRules:true,survivalRules:true});b.ring=['a','b','c'];b.turn='a';return b;};
const roll=(b,target,a=[1],c=[2])=>beginDuel(b,target,a,c,true,cards);
test('first defeat is permanent and skipped by turn and target selection; seats remain',()=>{let b=make();b.players.b.hp=1;b=roll(b,'b');assert.equal(b.winner,null);assert.equal(b.players.b.hp,0);assert.deepEqual(b.eliminated,['b']);assert.equal(b.turn,'c');assert.deepEqual(activeRing(b),['a','c']);assert.deepEqual(b.ring,['a','b','c']);assert.deepEqual(b.scores,{a:0,b:0,c:0});assert.deepEqual(pilotIds(b,'b'),[]);assert.equal(publicDeckCombat(b).players.b.hp,0);const drawn=drawTurn(b,cards);assert.throws(()=>chooseOpponent(drawn,cards,'b'),/invalid_target/);assert.throws(()=>roll(b,'b'),/wrong_phase/);b.players.a.hp=1;b=roll(b,'a');assert.equal(b.winner,'c');assert.equal(b.phase,'finished');assert.deepEqual(b.eliminated,['b','a']);});
test('double fumble with all three alive leaves third fighter the winner',()=>{let b=make();b.players.a.hp=b.players.b.hp=50;const hp=b.players.c.hp;b=roll(b,'b',[6,6],[6,6]);assert.equal(b.winner,'c');assert.deepEqual(b.eliminated,['a','b']);assert.equal(b.players.c.hp,hp);assert.equal(b.events.filter(e=>e.kind==='damage').length,2);});
test('last two: TP lethal fumble ends match before NTP damage, even when both rolls are lethal',()=>{let b=make();b.players.c.hp=0;b.eliminated=['c'];b.players.a.hp=b.players.b.hp=50;b=roll(b,'b',[6,6],[6,6]);assert.equal(b.winner,'b');assert.equal(b.players.b.hp,150);assert.deepEqual(b.eliminated,['c','a']);assert.deepEqual(b.events.filter(e=>e.kind==='damage').map(e=>e.id),['a']);assert.equal(b.events.some(e=>e.kind==='double-ko'),false);});
test('last two: TP nonlethal fumble is applied before NTP lethal fumble',()=>{let b=make();b.players.c.hp=0;b.eliminated=['c'];b.players.a.hp=100;b.players.b.hp=50;b=roll(b,'b',[6,6],[6,6]);assert.equal(b.winner,'a');assert.equal(b.players.a.hp,150);assert.deepEqual(b.events.filter(e=>e.kind==='damage').map(e=>e.id),['a','b']);});
test('match adapter preserves three seats but automatically selects only remaining opponent',()=>{const g=createMatch(entries,cards,0,rng,{opening:true,fastRules:true,survivalRules:true});g.battle.ring=['a','b','c'];g.battle.turn='a';g.battle.players.b.hp=0;g.battle.eliminated=['b'];advanceMatch(g,g.window.deadline,rng);for(let i=0;i<5&&g.target===null;i++)advanceMatch(g,g.window.deadline,rng);assert.equal(g.target,'c');assert.deepEqual(publicMatch(g,'a').ring,['a','b','c']);assert.equal(publicMatch(g,'b').players.b.hp,0);assert.deepEqual(publicMatch(g,'b').window.options,{});});
test('previous saved rule remains one-point scoring, opt-in only',()=>{let b=newBattle(entries,cards,rng,{fastRules:true});b.turn='a';b.players.b.hp=1;b=roll(b,'b');assert.equal(b.winner,'a');assert.equal(b.scores.a,1);assert.equal(b.survivalRules,undefined);});

test('survival guide and public rank state are versioned',async()=>{const {guideWelcomeFor}=await import('./deck-guide.mjs');const b=make();assert.match(guideWelcomeFor(b).at(-1),/最後まで生き残れば勝利だ！/);assert.doesNotMatch(guideWelcomeFor(b).join(''),/点になれば/);});

function prepared(b){b.turn='a';b.players.a.hp=400;b.players.b.hp=650;b=drawTurn(b,cards);b=chooseOpponent(b,cards,'b');for(const id of ['a','b'])b.players[id].deck.subs=[];b=chooseAttackTarget(b);b=declareStance(b,'a','sp');b=declareStance(b,'b','attack');return b;}
const spRoll=(b,x=[2],y=[3])=>beginDuel(b,'b',x,y,true,cards,{speedReroll:true});
test('SP selection and keep consume nothing; both sides rerolled count individually, including ties',()=>{let b=prepared(make());b=spRoll(b,[2],[3]);b=resolveSpeedReroll(b,'a','keep',null,cards);assert.equal(b.players.a.spTurns,0);assert.equal(b.players.a.spUsed,false);b=prepared(b);b=spRoll(b,[2],[3]);b=resolveSpeedReroll(b,'a','b',[2],cards);assert.equal(b.players.a.spTurns,1);assert.equal(b.phase,'ready');assert.equal(b.players.a.stance,'sp');b=spRoll(b,[2],[3]);b=resolveSpeedReroll(b,'a','a',[3],cards);assert.equal(b.players.a.spTurns,2);assert.equal(b.players.a.spUsed,false);b=spRoll(b,[2],[3]);b=resolveSpeedReroll(b,'a','a',[3],cards);assert.equal(b.players.a.spTurns,3);assert.equal(b.players.a.spUsed,false);assert.ok(pilotIds(b,'a').includes('bull'));assert.equal(canUseSp(b,'a','b'),false);b=spRoll(b,[2],[3]);assert.notEqual(b.phase,'speed-reroll');assert.equal(b.players.a.spUsed,true);assert.equal(stats(b,'a').sp,0);assert.equal(pilotIds(b,'a').includes('bull'),false);});
test('knockout awards HP100 capped at 650 and one main-pilot step, including spent recovery, without reviving removed pilots',()=>{for(const count of [0,1,2,3]){let b=make();b.players.a.hp=600;b.players.a.spTurns=count;b.players.a.spUsed=count===3;b.players.b.hp=1;const printed=b.players.a.sp;b=roll(b,'b');assert.equal(b.players.a.hp,650);assert.equal(b.players.a.spTurns,Math.max(0,count-1));assert.equal(b.players.a.spUsed,false);assert.equal(stats(b,'a').sp,printed);assert.ok(pilotIds(b,'a').includes('bull'));assert.equal(b.events.find(e=>e.reason==='ko-reward').amount,50);assert.equal(b.events.filter(e=>e.kind==='sp-reroll-recovery').length,count?1:0);assert.equal(b.winner,null);}let b=make();b.players.a.hp=350;b.players.a.spTurns=3;b.players.a.spUsed=true;b.players.a.deck.main=null;b.players.b.hp=1;b=roll(b,'b');assert.equal(b.players.a.hp,450);assert.equal(b.players.a.deck.main,null);assert.equal(b.players.a.spUsed,true);assert.equal(b.players.a.spTurns,3);assert.equal(b.events.some(e=>e.kind==='sp-reroll-recovery'),false);});
test('third reroll that kills an opponent spends then restores one stage in same duel',()=>{let b=prepared(make());b.players.a.spTurns=2;b.players.b.hp=1;b=spRoll(b,[2],[3]);b=resolveSpeedReroll(b,'a','b',[4],cards);assert.equal(b.players.a.spTurns,2);assert.equal(b.players.a.spUsed,false);assert.equal(stats(b,'a').sp,b.players.a.sp);assert.equal(b.players.a.hp,500);assert.ok(b.events.some(e=>e.kind==='sp-spent'));assert.ok(b.events.some(e=>e.kind==='sp-reroll-recovery'&&e.before===3&&e.count===2));assert.equal(b.players.b.hp,0);});
test('old saved survival version retains turn consumption and no kill recovery',()=>{let b=make();delete b.spRerollRules;b=prepared(b);b=spRoll(b,[2],[3]);b=resolveSpeedReroll(b,'a','keep',null,cards);assert.equal(b.players.a.spTurns,1);b=make();delete b.spRerollRules;b.players.a.hp=350;b.players.b.hp=1;b=roll(b,'b');assert.equal(b.players.a.hp,350);assert.equal(b.events.some(e=>e.reason==='ko-reward'),false);});

function cpuPending({hp=400,enemyHp=650,ownPilot='gil',enemyPilot='oath',enemyAttack=100}={}){
 const g=createMatch(entries.map(e=>({...e,cpu:e.id==='a'})),cards,0,rng,{opening:true,fastRules:true,survivalRules:true,speedReroll:true}),b=g.battle;
 b.turn='b';b.deckTarget='a';b.turnDrawn=true;b.attackTarget={kind:'machine'};
 for(const [id,pilot,health] of [['a',ownPilot,hp],['b',enemyPilot,enemyHp]]){
  const p=b.players[id];p.hp=health;p.deck.main={key:'main',pilot};p.deck.subs=[];p.pilotCounters={};p.machine='士';p.attack=[enemyAttack,enemyAttack,enemyAttack];p.df=0;p.sp=id==='a'?8:3;p.stance=id==='a'?'sp':'attack';p.stanceDeclared=true;p.spTurns=0;p.spUsed=false;p.rerollBag=[false,true];
 }
 b.phase='speed-reroll';b.pending={a:'b',b:'a',eligible:'a',faces:{a:[1,6],b:[1,4,5]}};
 g.target='a';g.window={kind:'result',deadline:1};return g;
}
test('actual survival CPU keeps a nonlethal certain dice loss without useful reroll, saving quota and SP',()=>{
 for(const boss of [false,true]){const g=cpuPending(),b=g.battle;if(boss)g.bossIds=['a'];const before=JSON.stringify(b);assert.deepEqual(survivalRerollDecision(b,'a',cards),{value:'keep',urgent:false});assert.equal(JSON.stringify(b),before);
 assert.equal(advanceMatch(g,1,()=>{throw Error('no RNG for useless reroll')}),true);assert.equal(g.window.fixed.a.reroll,'keep');assert.deepEqual(b.players.a.rerollBag,[false,true]);assert.equal(resolveSpeedReroll(b,'a','keep',null,cards).players.a.spTurns,0);}
});
test('CPU can reroll opponent for a real fumble knockout, or its own dice to survive using healing',()=>{
 let g=cpuPending({enemyHp:50,enemyPilot:'gil'});assert.equal(survivalRerollDecision(g.battle,'a',cards).value,'b');assert.equal(survivalRerollDecision(g.battle,'a',cards).urgent,true);
 g=cpuPending({hp:150,ownPilot:'jake',enemyAttack:100});assert.equal(resolveSpeedReroll(g.battle,'a','keep',null,cards).players.a.hp,0);assert.equal(survivalRerollDecision(g.battle,'a',cards).value,'a');
});
test('CPU facing certain elimination still makes a last-stand reroll without consuming ordinary quota',()=>{
 const g=cpuPending({hp:50}),b=g.battle;assert.equal(resolveSpeedReroll(b,'a','keep',null,cards).players.a.hp,0);const plan=survivalRerollDecision(b,'a',cards);assert.ok(['a','b'].includes(plan.value));assert.equal(plan.urgent,true);assert.equal(advanceMatch(g,1,()=>{throw Error('no RNG for decision')}),true);assert.equal(g.window.fixed.a.reroll,plan.value);assert.deepEqual(b.players.a.rerollBag,[false,true]);
});

test('BattleRoyal player-facing wording avoids self-injury and distinguishes self damage from its prevention',async()=>{const {readFileSync}=await import('node:fs');for(const name of ['deck-battle-view.mjs','battle-view.mjs','deck-rules.html','cards-data.mjs','cards.json','deck-guide.mjs']){const source=readFileSync(new URL('./'+name,import.meta.url),'utf8');assert.doesNotMatch(source,/自傷/,name);}const view=readFileSync(new URL('./deck-battle-view.mjs',import.meta.url),'utf8');assert.ok(view.includes("e.reason==='normal-self'?'自滅！！'"));assert.ok(view.includes("preventedSelfDamage?'自滅回避！'"));assert.doesNotMatch(view,/ファンブルダメージ/);});

test('CPU preserves a safe winning roll for both seats and both difficulties, even when reroll can heal',()=>{
 for(const boss of [false,true])for(const turn of ['a','b']){
  const g=cpuPending({hp:200,ownPilot:'jake'}),b=g.battle;
  b.turn=turn;b.deckTarget=turn==='a'?'b':'a';g.target=b.deckTarget;
  b.pending={a:turn,b:b.deckTarget,eligible:'a',faces:{a:[2],b:[3]}};
  if(boss)g.bossIds=['a'];const snapshot=JSON.stringify(b);
  const keep=resolveSpeedReroll(b,'a','keep',null,cards);
  assert.equal(keep.events.find(e=>e.kind==='normal-roll').winner,'a');
  assert.deepEqual(survivalRerollDecision(b,'a',cards),{value:'keep',urgent:false});
  assert.equal(JSON.stringify(b),snapshot);
  assert.equal(advanceMatch(g,1,()=>{throw Error('no RNG on a safe win')}),true);
  assert.equal(g.window.fixed.a.reroll,'keep');assert.deepEqual(b.players.a.rerollBag,[false,true]);
 }
});
test('CPU takes a meaningful low-expected-value reversal rather than rejecting it by the HP threshold or quota',()=>{
 for(const boss of [false,true]){
  const g=cpuPending(),b=g.battle;
  // Deliberately low synthetic attack values isolate the decision threshold.
  // The real resolver still evaluates every possible die result and pilot effect.
  b.players.a.attack=[50,50,50];b.players.b.attack=[0,0,0];
  b.pending.faces={a:[2,3],b:[2,3,4]};
  const keep=resolveSpeedReroll(b,'a','keep',null,cards);
  const win=resolveSpeedReroll(b,'a','b',[2,3,6],cards);
  assert.equal(keep.events.find(e=>e.kind==='normal-roll').winner,'b');
  assert.equal(win.events.find(e=>e.kind==='normal-roll').winner,'a');
  assert.ok(win.players.b.hp<keep.players.b.hp);
  if(boss)g.bossIds=['a'];
  assert.deepEqual(survivalRerollDecision(b,'a',cards),{value:'b',urgent:true});
  assert.equal(advanceMatch(g,1,()=>{throw Error('no quota RNG on reversal')}),true);
  assert.equal(g.window.fixed.a.reroll,'b');assert.deepEqual(b.players.a.rerollBag,[false,true]);
 }
});
test('CPU chooses its own reroll when it has the higher reversal probability',()=>{
 const g=cpuPending(),b=g.battle;
 b.pending.faces={a:[1,6,2],b:[2,3]};
 // The CPU has the advantageous three-versus-two count, but currently fumbles.
 assert.deepEqual(survivalRerollDecision(b,'a',cards),{value:'a',urgent:true});
});

test('Fan and Arkin duplicates occupy both slots on first draw and stay until a real standby replacement is possible',()=>{
 for(const pilots of [['fan','fan'],['arkin','arkin'],['arkin','arkin-master'],['arkin-master','arkin-master']]){
  for(const cpu of [true,false])for(const seat of ['a','b']){
   const start=[...pilots,'shield'];
   const startNames=new Set(start.map(id=>cards.pilots.find(p=>p.id===id).name));
   const deck=[...start,...cards.pilots.filter(p=>p.chipPrice===0&&!startNames.has(p.name)).map(p=>p.id)].slice(0,12);
   let b=newBattle(entries.map(e=>e.id===seat?{...e,cpu,deck,unlocked:['arkin-master']}:e),cards,()=>.999999,{fastRules:true,survivalRules:true});
   b.ring=['a','b','c'];b.turn='a';b=drawTurn(b,cards);b=chooseOpponent(b,cards,'b');
   const drawn=b.players[seat].deck,event=b.events.find(e=>e.kind==='pilot-draw'&&e.id===seat);
   assert.deepEqual(event.cards.map(x=>x.slot),['sub','sub','reserve']);assert.deepEqual(pilotIds(b,seat),['bull',...pilots]);
   b=chooseAttackTarget(b);const enemy=seat==='a'?'b':'a';
   // A separate two-card-only standby fixture: without an alternative both slots stay occupied.
   const reserve=drawn.subs[2];b.players[seat].deck.subs=b.players[seat].deck.subs.slice(0,2);
   assert.equal(chooseCpuStandby(b,seat,enemy,{boss:true}),null);
   b=chooseSubPilots(b,seat,null);assert.deepEqual(pilotIds(b,seat),['bull',...pilots]);
   b.players[seat].deck.subs.push(reserve);assert.deepEqual(pilotIds(b,seat),['bull',...pilots]);
   if(cpu){
    const selected=chooseCpuStandby(b,seat,enemy,{boss:true});
    assert.equal(selected.length,2);assert.ok(selected.includes(reserve.key));
    b=chooseSubPilots(b,seat,selected);
    assert.equal(pilotIds(b,seat).length,3);assert.ok(pilotIds(b,seat).includes('shield'));
   }else{
    b=chooseSubPilots(b,seat,null);assert.deepEqual(pilotIds(b,seat),['bull',...pilots]);
   }
  }
 }
});
test('random, tactical, guide and boss CPU standby choose a useful second card instead of duplicate converters',()=>{
 for(const pair of [['fan','fan'],['arkin','arkin-master']]){
  let b=make();b.players.a.cpu=true;b.players.a.deck.subs=[{key:'s1',pilot:pair[0]},{key:'s2',pilot:pair[1]},{key:'s3',pilot:'ray'}];
  for(const selected of [randomCpuStandby(b,'a',()=>0),randomCpuStandby(b,'a',()=>.5),cpuStandby(b,'a','b'),chooseCpuStandby(b,'a','b',{boss:true}),chooseCpuStandby(b,'a','b',{practice:true,rng:()=>0}),chooseCpuStandby(b,'a','b',{rng:()=>.99})]){
   assert.ok(selected.includes('s3'));assert.equal(selected.length,2);assert.equal(new Set(selected).size,2);
  }
 }
});
test('CPU duplicate damage abilities are unchanged',()=>{
 const b=make();b.players.a.cpu=true;b.players.a.deck.subs=[{key:'s1',pilot:'shield'},{key:'s2',pilot:'shield'},{key:'s3',pilot:'ray'}];b.players.b.hp=100;
 assert.deepEqual(randomCpuStandby(b,'a',()=>0),['s1','s2']);
 assert.equal(cpuStandby(b,'a','b',{boss:true}),null); // current pair is already best
});

test('printed machine stats: a losing high-SP CPU rerolls the opponent when that is the only meaningful winning side',()=>{
 for(const boss of [false,true]){
  const g=createMatch([{id:'a',machine:'将',pilot:'gil',cpu:true,boss},{id:'b',machine:'騎',pilot:'oath'},{id:'c',machine:'士',pilot:'bull'}],cards,0,rng,{opening:true,fastRules:true,survivalRules:true,speedReroll:true});
  let b=g.battle;b.ring=['b','a','c'];b.turn='b';
  // HP 550 is reachable through normal healing and knockout rewards.
  b.players.a.hp=550;b.players.a.rerollBag=[false,true];
  b=drawTurn(b,cards);b=chooseOpponent(b,cards,'a');b=chooseAttackTarget(b);
  // Use actual printed base stats and isolate the main pilot abilities.
  for(const id of ['a','b']){const d=b.players[id].deck;d.drawPile.unshift(...d.subs);d.subs=[];delete d.activeSubKeys;}
  b=declareStance(b,'b','attack');b=declareStance(b,'a','sp');
  b=beginDuel(b,'a',[2,3,4],[2,3],true,cards,{speedReroll:true});
  assert.equal(b.pending.eligible,'a');
  const keep=resolveSpeedReroll(b,'a','keep',null,cards);
  assert.equal(keep.events.find(e=>e.kind==='normal-roll').winner,'b');assert.ok(keep.players.a.hp>0);
  const reversal=resolveSpeedReroll(b,'a','b',[2,3,6],cards);
  assert.equal(reversal.events.find(e=>e.kind==='normal-roll').winner,'a');
  assert.ok(reversal.players.b.hp<keep.players.b.hp);
  g.battle=b;g.target='a';g.window={kind:'result',deadline:1};
  assert.equal(advanceMatch(g,1,()=>{throw Error('no random decision for real reversal')}),true);
  assert.equal(g.window.fixed.a.reroll,'b');assert.deepEqual(g.battle.players.a.rerollBag,[false,true]);
 }
});
test('real legal twelve-card decks: first draw and actual standby keep one Fan or Arkin plus a different pilot',()=>{
 for(const pair of [['fan','fan'],['arkin','arkin-master']])for(const boss of [false,true]){
  const start=[...pair,'shield'];
  const deck=[...start,...cards.pilots.filter(p=>p.chipPrice===0&&!start.includes(p.id)).map(p=>p.id)].slice(0,12);
  const g=createMatch([{id:'a',machine:'将',pilot:'bull',deck,unlocked:['arkin-master'],cpu:true,boss},{id:'b',machine:'騎',pilot:'oath'},{id:'c',machine:'士',pilot:'bull'}],cards,0,()=>.999999,{opening:true,fastRules:true,survivalRules:true,speedReroll:true});
  let b=g.battle;b.ring=['a','b','c'];b.turn='a';
  b=drawTurn(b,cards);
  const draw=b.events.find(e=>e.kind==='pilot-draw');assert.deepEqual(draw.cards.map(e=>e.card.pilot),start);
  assert.deepEqual(draw.cards.map(e=>e.slot),['sub','sub','reserve']);assert.deepEqual(pilotIds(b,'a').slice(1),pair);
  b=chooseOpponent(b,cards,'b');b=chooseAttackTarget(b);b=declareStance(b,'a','attack');b=declareStance(b,'b','attack');
  g.battle=b;g.target='b';g.window={kind:'stance-showcase',showcase:{side:'target'},deadline:1};
  assert.equal(advanceMatch(g,1,()=>0),true);assert.equal(g.window.kind,'standby-turn');
  const selected=g.window.fixed.a.subs;
  assert.ok(selected.includes(draw.cards[2].card.key));
  assert.equal(advanceMatch(g,g.window.deadline,()=>0),true);
  const active=pilotIds(g.battle,'a').slice(1);assert.equal(active.length,2);
  assert.ok(active.includes('shield'));assert.equal(active.filter(x=>pair.includes(x)).length,1);
  assert.equal(g.battle.players.a.deck.subs.length,3);assert.equal(g.battle.players.a.deck.drawPile.length,9);
 }
});
