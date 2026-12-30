import test from 'node:test';
import assert from 'node:assert/strict';
import {cards} from './cards-data.mjs';
import {lessonBattle} from './lesson-battle.mjs';
import {steps} from './inma-lesson.mjs';
import {battleRoyalRequest} from './api.mjs';
import {GUEST_KEY} from '../rear-line-guests.mjs';
import {availableCards,openingDeck,rememberClear} from './progress-cards.mjs';
import {CHALLENGE_RANK_KEY} from './ranking.mjs';
import {cpuRunKey} from './cpu-service.mjs';

const fixture=guest=>{
 const actor={id:'a',guest,lastActive:1,chips:0};
 const data=new Map([['players',guest?[]:[actor]],[GUEST_KEY,guest?[actor]:[]]]);
 const tx={get:k=>structuredClone(data.get(k)),put:(k,v)=>data.set(k,structuredClone(v)),delete:k=>data.delete(k)};
 let serial=0;
 const call=(action,input)=>battleRoyalRequest(tx,'players',tx.get('players'),actor,{action,input},5,{newId:()=> 'm'+ ++serial,threePlayerEnabled:true,challengeEnabled:true});
 return {data,tx,call};
};
test('Three scripted duels use normal HP, SP, activation, roll and KO rules',()=>{
 const f=lessonBattle(cards);
 assert.deepEqual(openingDeck(),Array(12).fill('arts'));
 assert.deepEqual(steps.filter(s=>s.kind==='subs').map(s=>s.answer),Array(3).fill('keep'));
 assert.deepEqual([f.first,f.second,f.third].map(f=>f.players.me.deck.subs.length),[3,6,9]);
 assert.deepEqual(f.opening.ring,['fan','me','bull']);
 assert.deepEqual(f.opening.players.me.deck.drawPile.map(c=>c.pilot).sort(),openingDeck());
 assert.deepEqual([f.hurt,f.crit,f.forced,f.triple,f.super].map(b=>b.players.me.hp),[300,300,300,200,200]);
 assert.deepEqual([f.hurt,f.forced,f.super].map(b=>b.events.find(e=>e.kind==='attack-result').damage),[150,550,500]);
 assert.equal(f.forced.players.fan.hp,0);
 assert.equal(f.super.winner,'me');
 assert.equal(f.super.players.bull.hp,0);
 assert.equal(f.super.players.me.spTurns,1);
 assert.equal(steps.at(-1).speaker,'ナレーション');
});
for(const guest of [false,true]){
 test('Lesson saves each choice, rejects skips and awards once, guest='+guest,async()=>{
  const {call}=fixture(guest);
  const req=(mode,args={})=>call('guide',{mode,...args});
  for(const chips of [15,0]){
   const {id}=(await req('lesson-start')).body;
   const next=(index,answer)=>req('lesson-step',{id,index,answer});
   assert.equal((await next(steps.length-1,'next')).status,409);
   await req('lesson-step',{id,pause:true,index:2});
   assert.equal((await req('lesson-read')).body.cursor,2);
   for(const [i,s] of steps.entries())if(s.kind){
    assert.equal((await next(i,'wrong')).status,409);
    assert.equal((await next(i,s.answer)).body.cursor,i+1);
   }
   assert.equal((await next(steps.length-1,'next')).body.chips,chips);
   assert.equal((await next(steps.length-1,'next')).status,409);
   await req('lesson-ack',{id});
  }
 });
 test('Progress gates both pilots and machines without touching purchased cards, guest='+guest,async()=>{
  const {call,tx,data}=fixture(guest);
  const shop=(mode,o={})=>call('shop',{mode,...o});
  const deck=openingDeck();
  assert.deepEqual((await shop('deck-read')).body.deck,deck);
  assert.deepEqual((await shop('read')).body.access.pilots,['arts']);
  const draft={deck,counts:[3,3,3],formCounts:[3,3,3],machine:'帝',pilot:'arts'};
  assert.equal((await call('cpu',{mode:'start',draft})).status,400);
  assert.equal((await call('pvp',{mode:'join',draft})).status,400);
  assert.equal((await shop('deck-save',{deck:Array(12).fill('gil')})).status,400);
  assert.equal((await shop('deck-save',{deck:Array(12).fill('ray')})).status,400);
  assert.equal((await shop('deck-save',{deck:Array(12).fill('jake')})).status,400);
  await rememberClear(tx,'players','a',1);
  assert.equal((await shop('deck-save',{deck:Array(12).fill('ray')})).status,200);
  assert.equal((await shop('deck-save',{deck:Array(12).fill('jake')})).status,400);
  await rememberClear(tx,'players','a',2);
  assert.equal((await shop('deck-save',{deck:Array(12).fill('jake')})).status,200);
  if(!guest)data.get('players')[0].ownedBattleRoyalPilots=['bull-master'];
  for(let i=2;i<=6;i++){
   await rememberClear(tx,'players','a',i);
   assert.deepEqual((await shop('read')).body.access,availableCards(i,guest?[]:['bull-master']));
  }
  await rememberClear(tx,'players','a',1);
  assert.equal((await shop('deck-save',{deck:Array(12).fill('gil')})).status,200);
  assert.equal((await call('cpu',{mode:'start',draft})).status,200);
 });
}
test('Old completed challenges retain the full normal roster',async()=>{
 const {data,call}=fixture(false);
 data.set(CHALLENGE_RANK_KEY,{a:{continues:0,completedAt:1}});
 const {access}=(await call('shop',{mode:'read'})).body;
 assert.equal(access.machines.length,9);assert.equal(access.pilots.length,12);
});
test('The win itself grants the next set before leaving the challenge',async()=>{
 const {data,call}=fixture(false);
 const draft={deck:openingDeck(),counts:[3,3,3],formCounts:[3,3,3],machine:'士',pilot:'arts'};
 await call('cpu',{mode:'start',draft});
 const r=data.get(cpuRunKey('a'));r.challenge.stage=2;r.match.stage=2;
 r.match.state.battle.winner='a';r.match.state.window=null;
 await call('cpu',{mode:'end'});
 assert.equal(data.get('players')[0].brStageClear,2);
 assert.deepEqual((await call('shop',{mode:'read'})).body.access.machines,['士','王']);
});
