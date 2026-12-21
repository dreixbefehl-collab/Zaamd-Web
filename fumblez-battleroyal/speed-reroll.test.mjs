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
 assert.match(practiceLesson(p,null,'me').pages[0],/金色/);
 assert.throws(()=>choose(g,g.target,w.id,'reroll','me',w.openedAt));
 choose(g,'me',w.id,'reroll','keep',w.openedAt);
 assert.equal(w.deadline,w.openedAt);advanceMatch(g,w.deadline,()=>.34);
 assert.ok(!g.battle.events.some(e=>e.kind==='speed-reroll'));
 assert.equal(g.window.kind,'result');
});
function combat(){
 let s=newBattle([{id:'a',machine:'将',pilot:'inma',unlocked:['inma']},{id:'b',machine:'博',pilot:'shield'}],cards,()=>.9999);
 s=drawTurn(s,cards);s=chooseOpponent(s,cards,'b');s=chooseAttackTarget(s);
 for(const id of ['a','b']){s.players[id].deck.subs=[];s=declareStance(s,id,'attack');}
 return s;
}
test('reroll preserves first effects; only chosen dice trigger new own effects',()=>{
 const s=combat(),first=beginStanceDuel(s,'b',[6,6],[6],cards,{speedReroll:true});
 assert.equal(first.phase,'speed-reroll');assert.equal(first.players.a.hp,s.players.a.hp-100);
 assert.equal(first.players.a.pilotCounters.main,2);
 assert.throws(()=>resolveSpeedReroll(first,'a','a',[2],cards));
 const final=resolveSpeedReroll(first,'a','a',[6,2],cards);
 assert.equal(final.events.filter(e=>e.kind==='pilot-activation'&&e.pilot==='shield').length,0);
 assert.equal(final.events.find(e=>e.kind==='normal-roll').targetFaces[0],6);
 assert.ok(final.events.some(e=>e.kind==='pilot-activation'&&e.pilot==='inma'&&e.countBefore===2&&e.countAfter===3));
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
 const p={window:{kind:'opening'},ring:['me','b'],turn:'me'};
 const opening=practiceLesson(p,null,'me');assert.deepEqual(opening.pages.slice(0,2),GUIDE_WELCOME);
 assert.match(GUIDE_WELCOME.join(''),/全て自動で進むぞ！/);assert.match(GUIDE_FAREWELL,/自動バトルでCPUと戦ってみよう！\nさらばだ！$/);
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
  const lesson=practiceLesson(p,'ko','me');assert.equal(lesson.key,'first-score');assert.match(lesson.text,/先に3点を取ったプレイヤーの勝ちだ/);
 }
});
