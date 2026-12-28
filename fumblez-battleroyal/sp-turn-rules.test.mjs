import test from 'node:test';
import assert from 'node:assert/strict';
import {cards} from './cards-data.mjs';
import * as e from './deck-battle.mjs';
import {createMatch,advanceMatch,publicMatch,turnSpCpuStance,bossStance} from './deck-play.mjs';
import {GUIDE_WELCOME,guideWelcomeFor} from './deck-guide.mjs';
const rng=()=>.9999;
const entries=[{id:'a',machine:'将',pilot:'bull'},{id:'b',machine:'騎',pilot:'bull'},{id:'c',machine:'士',pilot:'bull'}];
const make=(opts={})=>e.newBattle(entries,cards,rng,{fastRules:true,...opts});
function prepare(b,as='sp',bs='attack'){b.turn='a';for(const id of ['a','b'])b.players[id].hp=650;b=e.drawTurn(b,cards);b=e.chooseOpponent(b,cards,'b');for(const id of ['a','b'])b.players[id].deck.subs=[];b=e.chooseAttackTarget(b);b=e.declareStance(b,'a',as);b=e.declareStance(b,'b',bs);return b;}
const roll=(b,a=[2],c=[3])=>e.beginStanceDuel(b,'b',a,c,cards,{speedReroll:true});
test('new battle draws three at a time with two active slots and has one-point victory; old matches retain rules',()=>{let b=make();assert.equal(b.victoryTarget,1);assert.equal(b.spTurnRules,true);b.turn='a';b=e.drawTurn(b,cards);assert.equal(b.events[0].cards.length,3);assert.deepEqual(b.events[0].cards.map(x=>x.slot),['sub','sub','reserve']);assert.equal(b.players.a.deck.drawPile.length,9);b=e.chooseOpponent(b,cards,'b');assert.equal(b.events.at(-1).cards.length,3);assert.equal(b.players.b.deck.drawPile.length,9);const old=make({spTurnRules:false});assert.equal(old.victoryTarget,2);assert.equal(e.drawTurn(old,cards).events[0].cards.length,1);});
test('AT has no speed reroll, SP has no attack bonus or penalty, lower and equal SP cannot select SP',()=>{let b=make();assert.deepEqual(e.stanceAttackPreview(b,'a','sp'),e.stanceAttackPreview(b,'a','attack'));assert.equal(e.canUseSp(b,'a','b'),true);assert.equal(e.canUseSp(b,'b','a'),false);b=prepare(b,'attack');assert.throws(()=>e.declareStance({...b,players:{...b.players,b:{...b.players.b,stanceDeclared:false}}},'b','sp'),/invalid_stance/);assert.notEqual(roll(b).phase,'speed-reroll');assert.equal(b.players.a.spTurns,0);const same=make();same.players.b.sp=same.players.a.sp;assert.equal(e.canUseSp(same,'a','b'),false);});
test('three SP turns consume once each, including keep and ties; third turn uses full pilot abilities and then becomes SP zero',()=>{let b=make();const printed=b.players.a.sp;for(let i=1;i<=3;i++){b=prepare(b);assert.equal(e.stats(b,'a').sp,printed);assert.ok(e.pilotIds(b,'a').includes('bull'));b=roll(b,[2],[2]);assert.equal(b.phase,'speed-reroll');b=e.resolveSpeedReroll(b,'a','keep',null,cards);assert.equal(b.phase,'ready');assert.equal(b.players.a.spTurns,i-1);assert.equal(b.players.a.stance,'sp');b=roll(b,[2],[2]);assert.equal(b.phase,'speed-reroll');b=e.resolveSpeedReroll(b,'a','b',[3],cards);assert.equal(b.players.a.spTurns,i);assert.equal(b.players.a.stance,'attack');assert.ok(b.ring.every(id=>b.players[id].stance==='attack'));assert.equal(b.players.a.spUsed,i===3);assert.equal(e.stats(b,'a').sp,i===3?0:printed);assert.equal(e.pilotIds(b,'a').includes('bull'),i!==3);assert.equal(b.events.filter(x=>x.kind==='sp-turn-used').length,1);assert.equal(e.publicDeckCombat(b).players.a.spTurns,i);}assert.equal(e.canUseSp(b,'a','b'),false);assert.equal(e.canUseSp(b,'b','a'),true);});
test('first credited machine knockout ends the battle',()=>{let b=prepare(make(),'attack');b.players.b.hp=1;b=roll(b);assert.equal(b.scores.a,1);assert.equal(b.winner,'a');assert.equal(b.phase,'finished');});
test('guide content follows saved battle version',()=>{assert.equal(guideWelcomeFor(make()),GUIDE_WELCOME);assert.match(GUIDE_WELCOME.at(-1),/先に1機/);assert.match(guideWelcomeFor(make({spTurnRules:false})).at(-1),/先に2機/);});

test('guide CPU demonstrates SP 30 percent of eligible turns; ordinary CPU uses SP 50 percent of useful turns',()=>{const b=make();b.turn='a';b.players.a.df=100;b.players.a.hp=650;b.players.b.hp=650;const decide=(practice,r,id='a',enemy='b')=>turnSpCpuStance(b,id,enemy,'attack',practice,()=>r);assert.equal(decide(true,.299),'sp');assert.equal(decide(true,.3),'attack');assert.equal(decide(false,0),'attack');b.players.b.hp=50;assert.equal(decide(false,.499),'sp');assert.equal(decide(false,.5),'attack');assert.equal(decide(true,0,'b','a'),'attack');b.players.a.spUsed=true;assert.equal(decide(true,0),'attack');assert.equal(decide(false,0),'attack');});

test('printed DF 50 CPU machines prioritize SP from full HP regardless of pilot DF bonuses, with normal restrictions',()=>{
 for(const machine of ['将','帝']){
  const b=e.newBattle([{id:'a',machine,pilot:'gil'},{id:'b',machine:'士',pilot:'bull'},{id:'c',machine:'騎',pilot:'bull'}],cards,rng,{fastRules:true,survivalRules:true});
  b.turn='a';const p=b.players.a,q=b.players.b;p.hp=650;q.hp=650;p.spTurns=0;p.spUsed=false;q.sp=p.sp-1;
  assert.equal(p.df,50);assert.equal(e.stats(b,'a').df,100);
  for(const automatic of ['attack','defense']){
   const regular=()=>turnSpCpuStance(b,'a','b',automatic,false,()=>{throw Error('DF50 priority must not use probability');});
   const boss=()=>bossStance(b,'a','b',automatic);
   assert.equal(regular(),'sp');assert.equal(boss(),'sp');
   q.sp=p.sp;assert.equal(regular(),automatic);assert.equal(boss(),automatic);q.sp=p.sp-1;
   p.spTurns=3;assert.equal(regular(),automatic);assert.equal(boss(),automatic);p.spTurns=0;
   p.spUsed=true;assert.equal(regular(),automatic);assert.equal(boss(),automatic);p.spUsed=false;
   const main=p.deck.main;p.deck.main=null;assert.equal(regular(),automatic);assert.equal(boss(),automatic);p.deck.main=main;
  }
 }
});

 test('main Gil chooses eligible SP on half of normal decisions, retaining the normal bag otherwise',()=>{
 for(const machine of ['官','軍']){
  const b=e.newBattle([{id:'a',machine,pilot:'gil'},{id:'b',machine:'士',pilot:'bull'},{id:'c',machine:'騎',pilot:'bull'}],cards,rng,{fastRules:true,survivalRules:true});
  const p=b.players.a,q=b.players.b;p.hp=q.hp=650;p.deck.subs=[];q.deck.subs=[];q.sp=p.sp-1;
  for(const normal of ['attack','defense']){
   const decide=n=>turnSpCpuStance(b,'a','b',normal,false,()=>n);
   assert.equal(decide(.499999),'sp');assert.equal(decide(.5),normal);
   assert.equal(Array.from({length:1000},(_,i)=>decide(i/1000)).filter(x=>x==='sp').length,500);
   q.sp=p.sp;assert.equal(decide(0),normal);q.sp=p.sp+1;assert.equal(decide(0),normal);q.sp=p.sp-1;
   p.spTurns=3;assert.equal(decide(0),normal);p.spTurns=0;
   p.spUsed=true;assert.equal(decide(0),normal);p.spUsed=false;
   const main=p.deck.main;p.deck.main=null;assert.equal(decide(0),normal);p.deck.main=main;
  }
 }
});
