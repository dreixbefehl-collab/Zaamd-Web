import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import * as api from './deck-editor.mjs';
const cards=JSON.parse(readFileSync(new URL('./cards.json',import.meta.url),'utf8'));
function checks(a,c,ok){let s=a.createEditor(c);ok(s.ids.length===12,'initial');s=a.clearEditor(s);ok(s.ids.length===0,'clear');s=a.tapEditor(c,s,'pool','gil');ok(s.ids.length===0&&s.selected.id==='gil','first tap details');s=a.tapEditor(c,s,'pool','gil');ok(s.ids.length===1&&!s.selected,'second adds');s=a.tapEditor(c,a.tapEditor(c,s,'pool','gil'),'pool','gil');ok(s.ids.length===2,'two copies');s=a.tapEditor(c,a.tapEditor(c,s,'pool','gil'),'pool','gil');ok(s.ids.length===2&&s.error,'third denied');s=a.tapEditor(c,s,'deck',0);ok(s.ids.length===2&&s.selected.id==='gil','deck first tap');s=a.tapEditor(c,s,'deck',0);ok(s.ids.length===1,'remove one');s=a.tapEditor(c,a.tapEditor(c,s,'pool','bull-master'),'pool','bull-master');ok(s.ids.length===1&&s.error,'locked no purchase');s=a.tapEditor(c,a.tapEditor(c,s,'pool','bull-master',['bull-master']),'pool','bull-master',['bull-master']);ok(s.ids.includes('bull-master'),'unlocked');s=a.tapEditor(c,s,'pool','ray');s=a.tapEditor(c,s,'pool','arts');ok(s.selected.id==='arts'&&!s.ids.includes('ray'),'different tap just detail');ok(c.pilots.every(x=>a.pilotDetails[x.id]?.length===2),'all card details');}
test('deck editor tap and validation',()=>checks(api,cards,(v,m)=>assert.ok(v,m)));

test('pool shares pilot picker order and paid card slots',()=>{assert.deepEqual(api.deckPoolSlots(cards).map(c=>c?.id??null),['bull','oath','fan','gil','emperor','cannon','sword','shield','arkin','ray','jake','arts','bull-master','emperor-master','arkin-master','kul-master','inma',null]);});
