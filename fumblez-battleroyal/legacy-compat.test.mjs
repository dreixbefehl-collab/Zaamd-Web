// Compare only explicitly inherited mechanics to the actual legacy engine.
// Do not import legacy rule changes into the BattleRoyal-specific game.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ALL_MACHINES,KNIGHT_ATTACK,effectiveSP,transform} from '../fumblez/engine.mjs';
import {cards} from './cards-data.mjs';
import {effectiveSpeeds,extraCount} from './dice.mjs';
import {newBattle,beginDuel,setForm,stats,transformFaces} from './battle.mjs';
import {attackVisual} from './layout.mjs';
import {createMatch,cpuEntries,advanceMatch,normalPresentationMs,postPresentationMs} from './play.mjs';
const names={'騎':'knight','将':'general','博':'scholar','官':'officer','帝':'emperor','衛':'guard','王':'king','士':'soldier','軍':'army'};
test('all nine inherited machine base values agree with legacy',()=>{
 for(const m of cards.machines){const {name,...value}=m;assert.deepEqual(value,ALL_MACHINES[names[name]],name);}
});
test('inherited effective SP agrees with legacy in all machine and Gil combinations',()=>{
 for(const a of cards.machines)for(const b of cards.machines)for(const ga of [0,50,100])for(const gb of [0,50,100]){
  const x={sp:a.sp,df:a.df+ga},y={sp:b.sp,df:b.df+gb};
  const expected=effectiveSP({machine:names[a.name]},{machine:names[b.name]},x.df,y.df);
  const actual=effectiveSpeeds(x,y);
  assert.deepEqual([actual.a,actual.b],expected);
  assert.equal(extraCount(actual.a,actual.b),Math.max(0,expected[1]-expected[0]));
 }
});
test('all three inherited knight attack tables agree with legacy',()=>{
 for(const form of [1,2,3])for(const count of [1,2,3]){
  const s=newBattle([{id:'a',machine:'騎',pilot:'bull-master'},{id:'b',machine:'博',pilot:'gil'}],cards);
  const f=setForm(s,form);
  const own=Array(count).fill(2),opp=Array(count===1?3:count-1).fill(3);
  const duel=beginDuel(f,'b',own,opp);
  assert.equal(duel.pending.attacker,'a');
  assert.equal(duel.pending.attack,KNIGHT_ATTACK[form-1][count-1]+50);
 }
});
test('corrected engine completes seeded CPU matches across every supported size',()=>{
 let total=0,maxPhases=0;
 for(let seed=1;seed<=1000;seed++){
  let x=seed;const rng=()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296;};
  const size=2+(seed%5),entry={id:'me',machine:cards.machines[seed%9].name,pilot:cards.pilots[seed%17].id,counts:[3,3,3],formCounts:[3,3,3]};
  const entries=cpuEntries(size,entry,cards,rng);
  // Alternate between a timeout-only human and all-CPU play. The latter
  // exercises SP planning even when the original human seat takes its turn.
  if(seed%2===0)entries[0].cpu=true;
  const match=createMatch(entries,cards,0,rng);
  let phases=0;
  while(match.window&&phases<4000){
   const w=match.window,prev=match.battle,kind=w.kind;
   if(kind==='duel'){
    const ids=[prev.turn,match.target];
    assert.equal(new Set(ids).size,2);
    assert.deepEqual(prev.ring.filter(id=>prev.players[id].stanceDeclared).sort(),ids.sort());
    for(const id of ids){const p=prev.players[id];if(p.stance==='sp')assert.equal(p.spUsed,false);}
   }
   assert.equal(advanceMatch(match,w.deadline,rng),true);phases++;
   assert.notEqual(match.battle.phase,'extra');
   if(kind==='result'&&prev.events.some(e=>e.kind==='reroll')){assert.ok(['form-turn','form-target','duel'].includes(match.window.kind));assert.equal(match.battle.turn,prev.turn);}
   if(kind==='duel'){
    assert.equal(match.window.kind,'result');
    const visual=attackVisual(match.battle.events,match.window.before);
    assert.equal(match.window.deadline-match.window.openedAt,(visual?.heavy?2900:2100)+normalPresentationMs(match.battle.events)+postPresentationMs(match.battle.events)+(match.window.koMs??0)+(match.window.respawnMs??0));
    assert.ok(!match.battle.events.some(e=>e.kind==='extra-roll'));
    for(const e of match.battle.events)if(e.kind==='attack-result')assert.ok(e.attack<=650&&e.defense>=0&&e.damage>=0);
    if(match.battle.events.some(e=>e.kind==='reroll')){assert.equal(match.battle.turn,prev.turn);assert.equal(Object.values(match.battle.players).filter(p=>p.stanceDeclared).length,2);}
    else {assert.ok(Object.values(match.battle.players).every(p=>p.stance==='attack'&&!p.stanceDeclared));for(const p of Object.values(prev.players))if(p.stance==='sp')assert.ok(match.battle.events.some(e=>e.kind==='sp-spent'&&e.id===p.id));}
   }
   for(const p of Object.values(match.battle.players)){assert.ok(p.hp>=0&&p.hp<=p.maxHp);assert.ok(p.inmaCount>=0&&p.inmaCount<=6);}
   for(const score of Object.values(match.battle.scores))assert.ok(score>=0&&score<=(size===2?1:3));
  }
  assert.equal(match.window,null,'match did not finish seed '+seed);assert.ok(match.battle.winner);
  total+=phases;maxPhases=Math.max(maxPhases,phases);
 }
 console.log('Corrected engine: 1000/1000 seeded matches finished (500 all-CPU, 500 timeout-human); '+total+' phases, max '+maxPhases+'.');
});

test('legacy single-pilot face conversions agree on every 1–3 die roll',()=>{
 const rolls=[];
 function add(prefix,n){if(!n){rolls.push(prefix);return;}for(let face=1;face<=6;face++)add([...prefix,face],n-1);}
 for(const n of [1,2,3])add([],n);
 for(const raw of rolls){
  assert.deepEqual(transformFaces(raw,['arkin'],[]),transform(raw,[{pilot:'arkin'}],[]));
  assert.deepEqual(transformFaces(raw,[],['fan']),transform(raw,[],[{pilot:'fan'}]));
  assert.deepEqual(transformFaces(raw,['arkin-master'],[]),transform(raw,[{pilot:'arkin_alt'}],[]));
 }
});
