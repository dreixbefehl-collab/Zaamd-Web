import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import * as api from './deck-editor.mjs';
const cards=JSON.parse(readFileSync(new URL('./cards.json',import.meta.url),'utf8'));
function checks(a,c,ok){
 let s=a.createEditor(c);ok(s.ids.length===12,'initial');s=a.clearEditor(s);ok(s.ids.length===0,'clear');
 const tap=(zone,key,owned=[])=>{s=a.tapEditor(c,s,zone,key,owned);};
 tap('pool','gil');ok(s.ids.length===0&&s.selected.id==='gil','first tap details');
 tap('pool','gil');ok(s.ids.length===1&&s.selected.token==='pool:gil','second adds and retains selection');
 tap('pool','gil');ok(s.ids.length===2&&s.selected.token==='pool:gil','third adds second copy immediately');
 for(let i=3;i<=12;i++){tap('pool','gil');ok(s.ids.length===i&&!s.error,'each repeat tap adds one Gil');}
 tap('pool','gil');ok(s.ids.length===12&&s.error&&s.selected.token==='pool:gil','13th denied but selection retained');
 for(let i=0;i<11;i++)tap('deck',0);
 ok(s.ids.length===2,'ten copies removed');
 ok(s.selected.token==='deck:0','repeat removal keeps selection');
 tap('deck',0);ok(s.ids.length===1&&s.selected.token==='deck:0','second removes one and selects surviving duplicate');
 tap('deck',0);ok(s.ids.length===0&&s.selected.id==='gil'&&s.selected.token===null,'third removes last duplicate');
 tap('pool','bull-master');tap('pool','bull-master');ok(s.ids.length===0&&s.error,'locked no purchase');
 tap('pool','bull-master',['bull-master']);ok(s.ids.includes('bull-master'),'unlocked retry without reselect');
 tap('pool','ray');tap('pool','arts');ok(s.selected.id==='arts'&&!s.ids.includes('ray'),'different tap just detail');
 s=a.createEditor(c,['gil','ray','gil']);tap('deck',0);tap('deck',0);
 ok(s.ids.join(',')==='ray,gil'&&s.selected.token==='deck:1','selection follows surviving duplicate, not shifted different card');
 tap('deck',0);ok(s.ids.length===2&&s.selected.id==='ray','different shifted card only shows details');
 tap('deck',0);ok(s.ids.join(',')==='gil','remove selected ray');
 tap('deck',0);ok(s.ids.length===1&&s.selected.id==='gil','new occupant not accidentally removed');
 s=a.createEditor(c,['gil','ray','gil']);tap('deck',0);tap('deck',2);ok(s.ids.join(',')==='gil,ray','same card in another slot removes directly');
 ok(c.pilots.every(x=>a.pilotDetails[x.id]?.length===2),'all card details');
}
test('deck editor tap and validation',()=>checks(api,cards,(v,m)=>assert.ok(v,m)));

test('pool shares pilot picker order and paid card slots',()=>{assert.deepEqual(api.deckPoolSlots(cards).map(c=>c?.id??null),['bull','oath','fan','gil','emperor','cannon','sword','shield','arkin','ray','jake','arts','bull-master','emperor-master','arkin-master','kul-master','inma',null]);});
