import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {orderedPickerCards,pilotPickerSlots} from './card-picker.mjs';
const cards=JSON.parse(readFileSync(new URL('./cards.json',import.meta.url),'utf8'));
const pilots=orderedPickerCards(cards,'pilot');
const ids=slots=>slots.map(c=>c?.id??null);
test('purchased pilot rows retain specified pairs below normal pilots',()=>{
 assert.deepEqual(ids(pilotPickerSlots(pilots)),['bull','oath','fan','gil','emperor','cannon','sword','shield','arkin','ray','jake','arts','bull-master','emperor-master','arkin-master','kul-master','inma',null]);
 assert.deepEqual(ids(pilotPickerSlots(pilots.filter(c=>!c.chipPrice||['emperor-master','arkin-master','inma'].includes(c.id)))).slice(12),[null,'emperor-master','arkin-master',null,'inma',null]);
 assert.equal(pilotPickerSlots(pilots.filter(c=>!c.chipPrice)).length,12);
});

test('saved setup defaults to knight and Bull and keeps all valid settings per account',async()=>{
 const {loadSetup,saveSetup}=await import('./card-picker.mjs'),map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
 const def={machine:'騎',pilot:'bull',counts:[3,3,3],formCounts:[3,3,3],defenseCount:5};
 assert.deepEqual(loadSetup(storage,'a',cards),def);
 const s={machine:'帝',pilot:'gil',counts:[1,2,6],formCounts:[0,9,0],defenseCount:8};
 assert.equal(saveSetup(storage,'a',cards,s),true);
 assert.deepEqual(loadSetup(storage,'a',cards),s);assert.deepEqual(loadSetup(storage,'b',cards),def);
 saveSetup(storage,'a',cards,{...s,counts:[NaN,2,6],formCounts:[0,0,0],defenseCount:11,pilot:'inma'});
 assert.deepEqual(loadSetup(storage,'a',cards),s);
 saveSetup(storage,'a',cards,{...s,pilot:'inma',defenseCount:0},['inma']);
 assert.equal(loadSetup(storage,'a',cards,['inma']).pilot,'inma');assert.equal(loadSetup(storage,'a',cards).pilot,'bull');assert.equal(loadSetup(storage,'a',cards).defenseCount,0);
 const denied={getItem(){throw Error('denied')},setItem(){throw Error('denied')}};
 assert.deepEqual(loadSetup(denied,'a',cards),def);assert.equal(saveSetup(denied,'a',cards,s),false);
 assert.deepEqual(loadSetup(storage,null,cards),def);
});
