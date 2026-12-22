import test from 'node:test';
import assert from 'node:assert/strict';
import {canChooseKnightForm,inmaNormalCount,inmaAfterAttack,artsAttackBonus,kulSelfDamage,respawnBasics} from './pilot-basics.mjs';
test('own or borrowed active Master Bull unlocks Knight form',()=>{assert.equal(canChooseKnightForm('騎','bull-master'),true);assert.equal(canChooseKnightForm('騎','bull'),false);assert.equal(canChooseKnightForm('王','bull-master'),false);assert.equal(canChooseKnightForm('騎','fan','bull-master'),true);});
test('own normal dice count and reset',()=>{assert.equal(inmaNormalCount(4,[6,6,6]),6);assert.equal(inmaNormalCount(2,[1,2]),2);assert.equal(inmaAfterAttack(5,true),0);assert.equal(inmaAfterAttack(5,false),5);assert.equal(artsAttackBonus([1,1,6]),100);assert.equal(kulSelfDamage([6,6,1]),100);assert.equal(kulSelfDamage([6,6,6]),150);assert.deepEqual(respawnBasics(500),{hp:500,form:1,inmaCount:0});});

test('INMA copies stack charge but share a six-count ceiling',()=>{assert.equal(inmaNormalCount(0,[6],2),2);assert.equal(inmaNormalCount(0,[6,6],2),4);assert.equal(inmaNormalCount(0,[6],3),3);assert.equal(inmaNormalCount(0,[6,6],3),6);assert.equal(inmaNormalCount(5,[6,6],3),6);assert.equal(inmaNormalCount(6,[6],3),6);});
