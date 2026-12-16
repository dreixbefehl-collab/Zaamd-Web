import test from 'node:test';
import assert from 'node:assert/strict';
import {frontTarget,simulate} from './engine.mjs';
import {normalizeDraft} from './arena-entry.mjs';
import {ruleSections} from './reference.mjs';
test('v18 nearest live enemy, ties upper, every possible board',()=>{
 for(let slot=0;slot<4;slot++)for(let mask=1;mask<16;mask++){
  const enemies=Array.from({length:4},(_,i)=>({slot:i,hp:mask&(1<<i)?1:0}));
  const priority=[slot,...Array.from({length:3},(_,i)=>i+1).flatMap(d=>[slot-d,slot+d])].filter(i=>i>=0&&i<4);
  assert.equal(frontTarget(slot,enemies).slot,priority.find(i=>mask&(1<<i)));
 }
});
test('v18 ignores saved attack priorities without changing v17',()=>{
 const draft=['general','officer','king','guard'].map((machine,i)=>({machine,pilot:['fan','arkin','bull','jake'][i],target:[3,2,1,0],dice:[10,0,0]}));
 const stripped=draft.map(({target,...s})=>s);
 assert.deepEqual(normalizeDraft(draft,{rulesVersion:18}),stripped);
 assert.deepEqual(normalizeDraft(draft,{rulesVersion:17}),draft);
 const opt={rulesVersion:18,seed:817};
 assert.deepEqual(simulate(draft,draft,opt),simulate(stripped,stripped,opt));
 assert.equal(simulate(draft,draft,{...opt,rulesVersion:17}).events.find(e=>e.type==='duel').defender.split(':')[1],'3');
 assert.equal(simulate(draft,draft,opt).events.find(e=>e.type==='duel').defender.split(':')[1],'0');
});
test('v18 CPU no random target plan and rules are current',()=>{
 const result=simulate([],[],{rulesVersion:18,seed:44,blackAutoCustomize:true});
 assert.ok(result.configs.black.every(u=>u.target===null));
 assert.ok(JSON.stringify(ruleSections(18)).includes('正面'));
});
