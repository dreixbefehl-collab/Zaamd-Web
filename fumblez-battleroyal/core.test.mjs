import test from 'node:test';
import assert from 'node:assert/strict';
import {makeBag,selectRoll,initialRing,neighbours,borrowedPilotOwner,recordKnockout} from './core.mjs';
test('nine automatic selections follow allocation exactly',()=>{let bag=[],v=[];for(let i=0;i<9;i++){const r=selectRoll([3,3,3],bag,null,()=>0.5);bag=r.bag;v.push(r.value);}assert.deepEqual(v.sort(),[1,1,1,2,2,2,3,3,3]);assert.deepEqual(bag,[]);});
test('manual selection does not consume or refill automatic bag',()=>{const bag=makeBag([2,3,4],()=>0.5);assert.deepEqual(selectRoll([2,3,4],bag,1),{value:1,bag});assert.deepEqual(selectRoll([2,3,4],[],3),{value:3,bag:[]});assert.throws(()=>makeBag([3,3,2]));});
test('clockwise SP seating and two-player no borrowing',()=>{assert.deepEqual(initialRing([{id:'a',sp:1},{id:'b',sp:8},{id:'c',sp:4}]),['b','c','a']);assert.deepEqual(neighbours(['a','b','c'],'a'),{left:'b',right:'c'});assert.equal(borrowedPilotOwner(['a','b'],'a'),null);});
test('knockout relocates but does not remove player, score floor and victory',()=>{const ring=['a','b','c','d'];let r=recordKnockout(ring,{a:0,c:0},'a','c',true);assert.equal(neighbours(r.ring,'a').right,'c');assert.equal(r.ring.length,4);assert.equal(r.scores.c,0);assert.equal(r.scores.a,1);r=recordKnockout(r.ring,{...r.scores,a:2,c:1},'a','c');assert.equal(r.scores.c,0);assert.equal(r.winner,'a');});

test('one knockout wins 1v1',()=>{const r=recordKnockout(['a','b'],{a:0,b:0},'a','b');assert.equal(r.winner,'a');assert.equal(r.scores.a,1);});
