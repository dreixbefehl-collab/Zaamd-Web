import test from 'node:test';
import assert from 'node:assert/strict';
import {simulate,inheritedZarPatches,patchDescription} from './engine.mjs';
import {initialPlayback,applyFrame,displayedSpeed} from './playback.mjs';
import {ruleSections,patchSummary} from './reference.mjs';
import {normalizeDraft} from './arena-entry.mjs';
const mk=(patches)=>['general','king','emperor','guard'].map((machine,i)=>({machine,pilot:['fan','arkin','emperor','bull'][i],patch:patches[i],...(patches[i]==='zar'?{zarTarget:(i+1)%4}:{}),dice:[0,0,10]}));
test('v19 only distinct equipped non-ZAR patches, including recipients own',()=>{
 assert.deepEqual(inheritedZarPatches({patch:'booster'},[{patch:'booster'},{patch:'zar'}]),['booster']);
 assert.deepEqual(inheritedZarPatches({patch:'zar'},[{patch:'zar'},{patch:'zar'}]),[]);
 assert.deepEqual(inheritedZarPatches({patch:'avenger'},[{patch:'barrier'},{patch:'reboot'}]),['avenger','barrier','reboot']);
 assert.match(patchDescription('zar',19),/重複なし/);
 assert.match(patchSummary('zar',19),/重複除外/);
 assert.match(JSON.stringify(ruleSections(19)),/重複なし/);
 assert.doesNotMatch(JSON.stringify(ruleSections(19)),/全10パッチ/);
 assert.match(patchDescription('zar',18),/全10パッチ/);
 assert.equal(normalizeDraft(mk(['zar','zar','zar','zar']),{rulesVersion:19}).length,4);
});
test('v19 actual battles: no extra patches, duplicates never multiply, reset, playback',()=>{
 let awakening=0,empty=0,duplicates=0,boosts=0;
 for(let seed=1;seed<=150;seed++)for(const patches of [['zar','zar','zar','zar'],['zar','booster','booster','zar'],['zar','avenger','reboot','barrier']]){
  const team=mk(patches),m=simulate(team,team,{seed,rulesVersion:19,blackAllowPatches:true,whiteAllowPatches:true});
  assert.ok(m.winner);let state=initialPlayback(m.configs,19),active=new Map(),counts=new Map();
  for(const e of m.events){
   if(e.awakened){awakening++;const target=state.units[e.unit],sacrificed=e.sacrificed.map(id=>state.units[id]);const expected=[...new Set([target,...sacrificed].map(u=>u.patch).filter(p=>p&&p!=='zar'))];assert.deepEqual(e.inheritedPatches,expected);if(!expected.length)empty++;if([target,...sacrificed].filter(u=>u.patch==='booster').length===2)duplicates++;active.set(e.unit,expected);counts.set(e.unit,0);}
   else if(e.type==='patch'&&active.has(e.unit)&&e.patch!=='zar'){assert.ok(active.get(e.unit).includes(e.patch),JSON.stringify(e));if(e.patch==='booster'){const n=counts.get(e.unit);assert.ok(n<2);assert.equal(e.forcedExtra,n===0?9:6);counts.set(e.unit,n+1);boosts++;}}
   if(e.type==='roll'){state=applyFrame(state,{kind:'dice',units:e.units,faces:e.raw,locked:e.raw.map(a=>a?.map(()=>true)??null),additional:e.additional,discarded:e.discarded});continue;}
   state=applyFrame(state,{kind:'event',event:e});
   if(e.awakened){assert.deepEqual(state.units[e.unit].inheritedPatches,e.inheritedPatches);}
  }
  for(const u of [...m.teams.black,...m.teams.white])assert.equal(state.units[u.id].hp,u.hp);
 }
 assert.ok(awakening&&empty&&duplicates&&boosts);
});
