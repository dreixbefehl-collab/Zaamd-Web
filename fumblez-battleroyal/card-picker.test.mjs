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
