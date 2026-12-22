import test from 'node:test';
import assert from 'node:assert/strict';
import {additionalDiceGroups,resolveAdditionalRolls} from './sp-check.mjs';
import {machineCatalog,pilotCatalog,knightForms,cardAssetKey} from './card-catalog.mjs';
test('current card pool only',()=>{
 assert.equal(Object.keys(machineCatalog).length,9);assert.equal(Object.keys(pilotCatalog).length,17);assert.equal(knightForms.length,3);
 assert.equal(cardAssetKey('pilot','bull_alt'),'pilots/bull-master.jpg');
 assert.equal(cardAssetKey('machine','knight',3),'machines/knight-3.png');
});
test('exact SP difference, at most three dice per roll',()=>{
 for(let gap=0;gap<=12;gap++){const groups=additionalDiceGroups(1,1+gap);assert.equal(groups.reduce((a,b)=>a+b,0),gap);assert.ok(groups.every(n=>n>=1&&n<=3));}
 assert.deepEqual(additionalDiceGroups(3,8),[3,2]);assert.deepEqual(additionalDiceGroups(8,3),[]);
});
test('any additional six cancels both attacks; no reversal',()=>{
 let n=0;const result=resolveAdditionalRolls(3,8,size=>{n++;return Array(size).fill(n===2?6:2);});
 assert.deepEqual(result,{attackAllowed:false,counterattack:false,rolls:[[2,2,2],[6,6]]});
 assert.deepEqual(resolveAdditionalRolls(3,8,size=>Array(size).fill(1)),{attackAllowed:true,counterattack:false,rolls:[[1,1,1],[1,1]]});
 assert.deepEqual(resolveAdditionalRolls(8,3,()=>{throw Error('unexpected roll');}),{attackAllowed:true,counterattack:false,rolls:[]});
});
