import test from 'node:test';import assert from 'node:assert/strict';import {isDouble,normalCritical,normalWinner,fumbleDoubleDamage,effectiveSpeeds,extraCount,candidateImpact} from './dice.mjs';
test('cyclic dice count and fumble precedence',()=>{assert.equal(normalWinner([2],[2,3]),'b');assert.equal(normalWinner([2,3],[2,3,4]),'b');assert.equal(normalWinner([2,3,4],[2]),'b');assert.equal(normalWinner([6],[5,5,5]),'b');assert.equal(normalWinner([6],[6,5,5]),'a');assert.equal(normalWinner([6,1],[6,2]),'a');assert.equal(normalWinner([6,1],[1,6]),null);});
test('normal critical and all-six doubles',()=>{assert.equal(normalCritical([1,1,6]),100);assert.equal(isDouble([6]),false);assert.equal(fumbleDoubleDamage([6,6]),50);assert.equal(fumbleDoubleDamage([6,6,6]),100);assert.equal(fumbleDoubleDamage([6,6,1]),0);});
test('candidate 2 exact count, signed impact and effective SP',()=>{assert.deepEqual(effectiveSpeeds({sp:1,df:150},{sp:8,df:50}),{a:1,b:10});assert.equal(extraCount(1,10),9);assert.deepEqual(candidateImpact(250,50,[6,6,6,6,6,6,1],7),{reduction:300,net:-100,damage:0,reflection:100});assert.equal(candidateImpact(250,50,[1,1],2).damage,200);assert.throws(()=>candidateImpact(250,50,[6],2));});

import {normalFumbleOutcome} from './dice.mjs';
test('normal double fumble knockout: turn player loses 1v1, both lose points in multiplayer',()=>{const base={ring:['a','b'],scores:{a:0,b:0},turn:'a',opponent:'b',turnHp:50,opponentHp:100,turnFaces:[6,6],opponentFaces:[6,6,6]};const duel=normalFumbleOutcome(base);assert.equal(duel.winner,'b');assert.deepEqual(duel.defeated,['a','b']);assert.deepEqual(duel.respawn,[]);const royal=normalFumbleOutcome({...base,ring:['a','b','c'],scores:{a:2,b:0,c:1}});assert.deepEqual(royal.scores,{a:1,b:0,c:1});assert.equal(royal.winner,null);assert.equal(royal.credit,null);assert.deepEqual(royal.respawn,['a','b']);});
test('single fumble death gives opposing player one point, even on their opponent turn',()=>{const base={ring:['a','b','c'],scores:{a:0,b:2,c:0},turn:'a',opponent:'b',turnHp:50,opponentHp:100,turnFaces:[6,6],opponentFaces:[1,2]};const r=normalFumbleOutcome(base);assert.equal(r.winner,'b');assert.equal(r.scores.b,3);assert.equal(r.scores.a,0);assert.equal(r.credit,'b');assert.equal(r.endsDuel,true);assert.deepEqual(candidateImpact(350,150,[6,6,6],3),{reduction:150,net:50,damage:50,reflection:0});});

test('DF difference gives effective SP only to the lower-DF combatant',()=>{
 for(const a of [50,100,150,200,250])for(const b of [50,100,150,200,250]){
  const result=effectiveSpeeds({sp:5,df:a},{sp:5,df:b});
  assert.equal(result.a-result.b,(b-a)/50);
  assert.equal(Math.min(result.a,result.b),5);
  assert.equal(extraCount(result.a,result.b),Math.max(0,(a-b)/50));
  assert.deepEqual(effectiveSpeeds({sp:5,df:b},{sp:5,df:a}),{a:result.b,b:result.a});
 }
});

test('mutual fumble with equal dice count uses sum, reroll only on equal sums',()=>{for(const [a,b] of [[[6],[6]],[[6,1],[1,6]],[[6,1,4],[6,2,3]]]){assert.equal(normalWinner(a,b),null);assert.equal(normalWinner(b,a),null);}for(const [a,b] of [[[6,1],[6,5]],[[6,1,2],[6,4,5]]]){assert.equal(normalWinner(a,b),'a');assert.equal(normalWinner(b,a),'b');}assert.equal(normalWinner([6],[6,5]),'b');assert.equal(normalWinner([1,2],[6,5]),'a');assert.equal(normalWinner([1,2],[3,4]),'a');});

import {deckFumbleDamage} from './dice.mjs';
test('deck common fumble damage counts all sixes including mixed triples',()=>{for(const [faces,damage] of [[[6],0],[[1,6],0],[[6,2,3],0],[[6,6],50],[[1,6,6],50],[[6,1,6],50],[[6,6,1],50],[[2,6,6],50],[[6,6,6],100]])assert.equal(deckFumbleDamage(faces),damage);});
