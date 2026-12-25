import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {cards} from './fumblez-battleroyal/cards-data.mjs';
import {createMatch,tickMatch,publicMatch} from './fumblez-battleroyal/deck-play.mjs';
const random=()=>webcrypto.getRandomValues(new Uint32Array(1))[0]/4294967296;
const N=6000;
for(const form of [1,2,3]){
 for(const ownTurn of [true,false]){
  const g=createMatch([{id:'Zar1',machine:'騎',pilot:'bull-master',unlocked:['bull-master']},{id:'bot-1',machine:'博',pilot:'ray',cpu:true},{id:'bot-2',machine:'士',pilot:'jake',cpu:true}],cards,0,random,{fastRules:true,speedReroll:true});
  const a=ownTurn?'Zar1':'bot-1',b=ownTurn?'bot-1':'Zar1';
  Object.assign(g.battle,{turn:a,phase:'ready',turnDrawn:true,deckTarget:b,attackTarget:{kind:'machine'},events:[]});
  g.battle.players.Zar1.form=form;
  for(const id of [a,b])g.battle.players[id].stanceDeclared=true;
  g.target=b;
  g.window={id:100,kind:'duel',deadline:100,openedAt:0,options:{},inputs:{},fixed:{[a]:{dice:1},[b]:{dice:1}},updates:{[a]:{bag:[]},[b]:{bag:[]}}};
  const counts=Array(6).fill(0),enemy=Array(6).fill(0);
  for(let i=0;i<N;i++){
   const x=structuredClone(g);tickMatch(x,100,random);
   const p=publicMatch(x,'Zar1'),roll=p.events.find(e=>e.kind==='normal-roll');
   assert.ok(roll);assert.equal(p.speedReroll?.eligible,'Zar1');
   const raw=ownTurn?roll.rawTurn:roll.rawTarget,shown=ownTurn?roll.turnFaces:roll.targetFaces;
   assert.equal(raw.length,1);assert.deepEqual(raw,shown);
   counts[raw[0]-1]++;enemy[(ownTurn?roll.rawTarget:roll.rawTurn)[0]-1]++;
  }
  console.log(JSON.stringify({form,ownTurn,N,counts,enemy}));
  for(const tally of [counts,enemy])for(const n of tally)assert.ok(Math.abs(n-N/6)<170,'unexpected face frequency');
 }
}
