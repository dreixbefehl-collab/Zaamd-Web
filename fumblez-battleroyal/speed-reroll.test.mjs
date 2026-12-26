import test from 'node:test';
import assert from 'node:assert/strict';
import {cards} from './cards-data.mjs';
import {createMatch,choose,advanceMatch,publicMatch} from './deck-play.mjs';
import {practiceLesson,GUIDE_WELCOME,GUIDE_FAREWELL} from './deck-guide.mjs';
import {newBattle,drawTurn,chooseOpponent,chooseAttackTarget,declareStance,beginStanceDuel,resolveSpeedReroll} from './deck-battle.mjs';
export function fixture(size=2){
 const g=createMatch(Array.from({length:size},(_,i)=>({id:i===0?'me':'p'+i,machine:i===0?'将':'博',pilot:'bull'})),cards,0,()=>.34,{speedReroll:true,instantChoices:true});
 const target=g.battle.ring[size===4?2:1];
 assert.equal(g.battle.turn,'me');
 for(let i=0;i<30;i++){
  const w=g.window;
  if(w.kind==='result')return g;
  for(const [id,fields] of Object.entries(w.options))for(const [field,opts] of Object.entries(fields)){
   const value=field==='target'?target:field==='attack'?'machine':field==='stance'?'attack':field==='subs'?null:field==='dice'?id==='me'?3:2:opts[0];
   choose(g,id,w.id,field,value,w.openedAt);
  }
  advanceMatch(g,w.deadline,()=>.34);
 }
 throw Error('duel not reached');
}
test('speed selection starts immediately after ability presentation, not before',()=>{
 const g=fixture(),before=publicMatch(g,'me');
 assert.equal(g.window.kind,'result');assert.equal(g.window.impactMs,0);
 assert.ok(before.speedReroll);assert.equal(before.events[0].winner,null);
 advanceMatch(g,g.window.deadline,()=>.34);
 const w=g.window,p=publicMatch(g,'me');
 assert.equal(w.kind,'speed-reroll');assert.equal(w.deadline-w.openedAt,8000);assert.equal(p.window.selectAt,w.openedAt);
 assert.deepEqual(p.window.options.reroll,['keep','me',g.target]);
 assert.deepEqual(publicMatch(g,g.target).window.options,{});
 assert.match(practiceLesson(p,null,'me').pages[1],/金色/);
 assert.equal(practiceLesson(publicMatch(g,g.target),null,g.target),null);
 assert.throws(()=>choose(g,g.target,w.id,'reroll','me',w.openedAt));
 choose(g,'me',w.id,'reroll','keep',w.openedAt);
 assert.equal(w.deadline,w.openedAt);advanceMatch(g,w.deadline,()=>.34);
 assert.ok(!g.battle.events.some(e=>e.kind==='speed-reroll'));
 assert.equal(g.window.kind,'result');
});
function combat(pilotA='inma',pilotB='shield'){
 let s=newBattle([{id:'a',machine:'将',pilot:pilotA,unlocked:['inma']},{id:'b',machine:'博',pilot:pilotB}],cards,()=>.9999);
 s=drawTurn(s,cards);s=chooseOpponent(s,cards,'b');s=chooseAttackTarget(s);
 for(const id of ['a','b']){s.players[id].deck.subs=[];s=declareStance(s,id,'attack');}
 return s;
}
test('reroll preserves first effects; only chosen dice trigger new own effects',()=>{
 const s=combat(),first=beginStanceDuel(s,'b',[6,6],[6],cards,{speedReroll:true});
 assert.equal(first.phase,'speed-reroll');assert.equal(first.players.a.hp,s.players.a.hp-100);
 assert.equal(first.players.a.pilotCounters.main,3);
 assert.throws(()=>resolveSpeedReroll(first,'a','a',[2],cards));
 const final=resolveSpeedReroll(first,'a','a',[6,2],cards);
 assert.equal(final.events.filter(e=>e.kind==='pilot-activation'&&e.pilot==='shield').length,0);
 assert.equal(final.events.find(e=>e.kind==='normal-roll').targetFaces[0],6);
 assert.ok(final.events.some(e=>e.kind==='pilot-activation'&&e.pilot==='inma'&&e.countBefore===3&&e.countAfter===4));
});
test('lethal initial effect skips speed choice; equal speed skips speed choice',()=>{
 const s=combat();s.players.a.hp=50;
 const dead=beginStanceDuel(s,'b',[6,6],[6],cards,{speedReroll:true});
 assert.notEqual(dead.phase,'speed-reroll');assert.ok(dead.events.some(e=>e.kind==='ko'));
 const equal=combat();equal.players.b.sp=equal.players.a.sp;
 assert.notEqual(beginStanceDuel(equal,'b',[2],[3],cards,{speedReroll:true}).phase,'speed-reroll');
});

test('untouched speed choice expires as keep and consumes no dice randomness',()=>{
 const g=fixture();advanceMatch(g,g.window.deadline,()=>.34);const w=g.window,faces=structuredClone(g.battle.pending.faces);
 assert.equal(w.kind,'speed-reroll');
 assert.equal(advanceMatch(g,w.deadline-1,()=>{throw Error('early roll')}),false);
 advanceMatch(g,w.deadline,()=>{throw Error('timeout must not roll dice')});
 const roll=g.battle.events.find(e=>e.kind==='normal-roll');
 assert.deepEqual(roll.turnFaces,faces[roll.turn]);assert.deepEqual(roll.targetFaces,faces[roll.target]);
 assert.ok(!g.battle.events.some(e=>e.kind==='speed-reroll'));
});
test('guide explains automatic play before teaching manual play and has farewell',()=>{
 const p={spTurnRules:true,window:{kind:'opening'},ring:['me','b'],turn:'me'};
 const opening=practiceLesson(p,null,'me');assert.deepEqual(opening.pages.slice(0,GUIDE_WELCOME.length),GUIDE_WELCOME);
 assert.match(GUIDE_WELCOME.join('').replaceAll('\n',''),/全て設定された行動を自動で行うオートバトル！/);assert.match(GUIDE_FAREWELL,/自動バトルでCPUと戦ってみよう！\nさらばだ！$/);
});

test('SP reroll accumulates critical only on replaced dice, and preserves the attack cap',()=>{
 const s=combat();
 const hit=g=>g.events.find(e=>e.kind==='attack-result');
 const own=beginStanceDuel(s,'b',[1,2],[3],cards,{speedReroll:true});
 const kept=hit(resolveSpeedReroll(own,'a','keep',null,cards));
 assert.equal(kept.attack,s.players.a.attack[1]+50);
 const replaced=hit(resolveSpeedReroll(own,'a','a',[1,3],cards));
 assert.equal(replaced.attack,kept.attack+50);assert.equal(replaced.carriedCritical,50);
 const lostFace=hit(resolveSpeedReroll(own,'a','a',[2,3],cards));
 assert.equal(lostFace.attack,kept.attack);
 const opposing=hit(resolveSpeedReroll(own,'a','b',[4],cards));
 assert.equal(opposing.attack,kept.attack);assert.equal(opposing.carriedCritical,undefined);
 const enemy=beginStanceDuel(s,'b',[2],[1,2],cards,{speedReroll:true});
 const enemyHit=hit(resolveSpeedReroll(enemy,'a','b',[1,3],cards));
 assert.equal(enemyHit.id,'b');assert.equal(enemyHit.attack,s.players.b.attack[1]+100);
 const high=combat();high.players.a.attack[1]=600;
 const capped=beginStanceDuel(high,'b',[1,1],[3],cards,{speedReroll:true});
 assert.equal(hit(resolveSpeedReroll(capped,'a','a',[1,1],cards)).attack,650);
});
test('first awarded point explains the three-point victory condition',()=>{
 for(const id of ['me','b']){
  const p={window:{kind:'result'},ring:['me','b'],events:[{kind:'normal-roll',turn:'me',target:'b',turnFaces:[2],targetFaces:[3]},{kind:'ko',killer:id,victim:id==='me'?'b':'me',changes:[{id,delta:1}]}]};
  const lesson=practiceLesson(p,'ko','me');assert.equal(lesson.key,'first-score');assert.match(lesson.text,/先に3点を取ったプレイヤーの勝ちだ/);assert.match(practiceLesson({...p,fastRules:true,spTurnRules:false,victoryTarget:2},'ko','me').text,/先に2点を取ったプレイヤーの勝ちだ/);
 }
});

test('dice guide teaches win cycle first and delays SP until its actual choice',()=>{
 const p={window:{kind:'duel',options:{dice:[1,2,3]}},players:{me:{machine:'将',form:1}},ring:['me','b']};
 const pages=practiceLesson(p,null,'me').pages;
 assert.match(pages[0],/同時に振る/);
 assert.equal(pages[1],'1個より2個が強い。\n2個より3個が強い。\n3個より1個が強い。');
 assert.match(pages[2],/勝った方が攻撃をしかける/);
 assert.equal(pages[3],'振るダイスが多いほど攻撃力は高くなるぞ。');
 assert.match(pages[4],/6の目が出たらダイスロール失敗。\nファンブルだ。/);
 assert.doesNotMatch(pages.join(''),/SP|振り直|機体カード|片方だけ/);
 const knight=practiceLesson({...p,players:{me:{machine:'騎',form:2}}},null,'me');
 assert.match(knight.pages[3],/形態によって攻撃力が変わる/);
 const speed={eligible:'me',faces:{me:[1],b:[6,3]}},w={kind:'speed-reroll',options:{reroll:['keep','me','b']}};
 const high=practiceLesson({window:w,speedReroll:speed},null,'me');
 assert.match(high.pages[0],/振り直し権/);
 assert.match(high.pages[1],/振り直す必要がなければ「そのまま」を選ぼう/);
 assert.doesNotMatch(high.pages.join(''),/クリティカル|能力発動後|加算|回復/);
 const low=practiceLesson({window:{...w,options:{}},speedReroll:{...speed,eligible:'b'}},null,'me');
 assert.equal(low,null);
 assert.equal(practiceLesson({window:w,speedReroll:speed},null,'c'),null);
});
test('both fumbles get an explanation only when they occur; same-count verdict stays correct',()=>{
 const p=(a,b,winner)=>({window:{kind:'result'},events:[{kind:'normal-roll',turn:'me',target:'b',turnFaces:a,targetFaces:b,winner}]});
 assert.equal(practiceLesson(p([6],[2,3],'b'),'normal','me').key,'fumble');
 const both=practiceLesson(p([6],[6,2],'b'),'normal','me');
 assert.equal(both.key,'double-fumble');assert.match(both.pages[0],/お互いファンブルなら、通常通りジャンケン/);
 assert.match(practiceLesson(p([6,2],[6,3],'me'),'normal','me').pages[1],/出目の合計が小さい/);
 assert.match(practiceLesson(p([6],[6],null),'normal','me').pages[1],/合計も同じ/);
 assert.notEqual(practiceLesson(p([2],[3],'me'),'normal','me').key,'double-fumble');
 assert.equal(practiceLesson({...p([6],[6,2],null),speedReroll:{eligible:'me'}},'normal','me'),null);
});

// Sword compares both dice groups rather than belonging to either group alone.
test('Sword fires once per matching-count roll for either side of a speed reroll',()=>{
 const hit=(g,id)=>g.events.filter(e=>e.kind==='damage'&&e.id===id&&e.reason==='normal-pilot').map(e=>e.amount);
 for(const [pa,pb] of [['sword','bull'],['bull','sword'],['sword','sword']]){
  const first=beginStanceDuel(combat(pa,pb),'b',[2,2],[3,3],cards,{speedReroll:true});
  assert.equal(first.phase,'speed-reroll');
  const check=g=>{assert.deepEqual(hit(g,'a'),pb==='sword'?[50]:[]);assert.deepEqual(hit(g,'b'),pa==='sword'?[50]:[]);};
  check(first);
  check(resolveSpeedReroll(first,'a','a',[2,3],cards));
  check(resolveSpeedReroll(first,'a','b',[3,4],cards));
  const kept=resolveSpeedReroll(first,'a','keep',null,cards);
  assert.deepEqual(hit(kept,'a'),[]);assert.deepEqual(hit(kept,'b'),[]);
  const unequal=beginStanceDuel(combat(pa,pb),'b',[2],[3,3],cards,{speedReroll:true});
  for(const g of [unequal,resolveSpeedReroll(unequal,'a','a',[3],cards),resolveSpeedReroll(unequal,'a','b',[3,4],cards)]){assert.deepEqual(hit(g,'a'),[]);assert.deepEqual(hit(g,'b'),[]);}
 }
});

test('Two active Sword cards deal 100 per roll including opponent reroll',()=>{
 const s=combat('bull','sword');
 s.players.b.deck.subs=[{key:'test-sword',pilot:'sword'}];
 const first=beginStanceDuel(s,'b',[2,2],[3,3],cards,{speedReroll:true});
 assert.equal(first.phase,'speed-reroll');
 assert.equal(first.players.a.hp,s.players.a.hp-100);
 for(const [target,faces] of [['a',[2,3]],['b',[3,4]]]){
  const result=resolveSpeedReroll(first,'a',target,faces,cards);
  assert.deepEqual(result.events.filter(e=>e.kind==='damage'&&e.id==='a'&&e.reason==='normal-pilot').map(e=>e.amount),[100]);
  assert.equal(result.events.filter(e=>e.kind==='pilot-activation'&&e.pilot==='sword').length,1);
 }
});

test('Two INMA count newly rolled sixes from either side, with one shared cap',()=>{
 const s=combat('inma','bull');s.players.a.deck.subs=[{key:'test-inma',pilot:'inma'}];
 const first=beginStanceDuel(s,'b',[6,2],[6,2],cards,{speedReroll:true});
 assert.equal(first.phase,'speed-reroll');assert.equal(first.players.a.pilotCounters.main,4);assert.equal(first.players.a.pilotCounters['test-inma'],0);
 for(const target of ['a','b']){
  const result=resolveSpeedReroll(first,'a',target,[6,2],cards);
  assert.ok(result.events.some(e=>e.kind==='pilot-activation'&&e.pilot==='inma'&&e.countBefore===4&&e.countAfter===6));
  assert.equal(result.players.a.pilotCounters.main,6);assert.equal(result.players.a.pilotCounters['test-inma'],0);assert.ok(result.events.some(e=>e.kind==='reroll'));
 }
 const kept=resolveSpeedReroll(first,'a','keep',null,cards);assert.equal(kept.players.a.pilotCounters.main,4);
 const capped=beginStanceDuel(s,'b',[6,6],[6,6],cards,{speedReroll:true});assert.equal(capped.players.a.pilotCounters.main,6);
});
test('Kul triggers for newly rolled ones on either side, not untouched dice or keep',()=>{
 const s=combat('bull','bull');s.players.a.deck.subs=[{key:'kul',pilot:'kul-master'}];
 const first=beginStanceDuel(s,'b',[1],[1],cards,{speedReroll:true});
 const hit=g=>g.events.filter(e=>e.kind==='damage'&&e.id==='b'&&e.reason==='normal-pilot').map(e=>e.amount);
 assert.equal(first.phase,'speed-reroll');assert.deepEqual(hit(first),[50]);
 for(const target of ['a','b']){
  assert.deepEqual(hit(resolveSpeedReroll(first,'a',target,[1],cards)),[50]);
  assert.deepEqual(hit(resolveSpeedReroll(first,'a',target,[2],cards)),[]);
 }
 assert.deepEqual(hit(resolveSpeedReroll(first,'a','keep',null,cards)),[]);
});

test('a tied normal roll restores exactly one speed choice, including keep and either rerolled side',()=>{
 const starters=cards.pilots.filter(x=>x.chipPrice===0).map(x=>x.id);
 const deck=['oath','bull','gil',...starters.filter(x=>!['oath','bull','gil'].includes(x))];
 for(const [selection,firstA,firstB,replacement] of [['keep',[6],[6],null],['a',[2],[6],[6]],['b',[6],[2],[6]]]){
  let s=newBattle([{id:'a',machine:'将',pilot:'inma',unlocked:['inma'],deck},{id:'b',machine:'博',pilot:'bull',deck},{id:'c',machine:'士',pilot:'bull',deck}],cards,()=>.9999,{fastRules:true,spTurnRules:false});
  assert.equal(s.turn,'a');
  s=drawTurn(s,cards);s=chooseOpponent(s,cards,'b');s=chooseAttackTarget(s);
  s=declareStance(s,'a','sp');s=declareStance(s,'b','attack');
  const originalDecks=structuredClone(Object.fromEntries(s.ring.map(id=>[id,s.players[id].deck])));
  const first=beginStanceDuel(s,'b',firstA,firstB,cards,{speedReroll:true});
  assert.equal(first.phase,'speed-reroll');
  const tie=resolveSpeedReroll(first,'a',selection,replacement,cards);
  assert.equal(tie.phase,'ready');assert.ok(tie.events.some(e=>e.kind==='reroll'));
  assert.equal(tie.players.a.pilotCounters.main,1);
  assert.equal(tie.players.a.spUsed,false);assert.equal(tie.players.a.stance,'sp');
  assert.equal(tie.turn,'a');assert.equal(tie.round,s.round);
  assert.deepEqual(Object.fromEntries(tie.ring.map(id=>[id,tie.players[id].deck])),originalDecks);
  assert.throws(()=>resolveSpeedReroll(tie,'a','a',[6],cards));
  const next=beginStanceDuel(tie,'b',[6],[6],cards,{speedReroll:true});
  assert.equal(next.phase,'speed-reroll');assert.equal(next.pending.eligible,'a');
  assert.equal(next.players.a.pilotCounters.main,2);
  const tieAgain=resolveSpeedReroll(next,'a','keep',null,cards);
  assert.ok(tieAgain.events.some(e=>e.kind==='reroll'));
  const finalChoice=beginStanceDuel(tieAgain,'b',[2,3],[2],cards,{speedReroll:true});
  assert.equal(finalChoice.phase,'speed-reroll');
  const final=resolveSpeedReroll(finalChoice,'a','keep',null,cards);
  assert.ok(final.events.some(e=>e.kind==='attack-result'));
  assert.equal(final.players.a.spUsed,true);
 }
});
