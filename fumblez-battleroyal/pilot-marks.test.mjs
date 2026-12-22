import test from 'node:test';
import assert from 'node:assert/strict';
import {PILOT_MARKS,MARK_SETTING,marksEnabled,saveMarks} from './pilot-marks.mjs';
test('pilot marks use one category except Kul, variants share the original category',()=>{
 assert.equal(Object.keys(PILOT_MARKS).length,17);
 assert.deepEqual(PILOT_MARKS['kul-master'],['attack','drain']);
 for(const [id,marks] of Object.entries(PILOT_MARKS))if(id!=='kul-master')assert.equal(marks.length,1,id);
 for(const id of ['bull','arkin','emperor'])assert.deepEqual(PILOT_MARKS[id+'-master'],PILOT_MARKS[id]);
 assert.deepEqual(PILOT_MARKS.emperor,['drain']);
 assert.deepEqual(PILOT_MARKS['emperor-master'],['drain']);
 assert.deepEqual(PILOT_MARKS.inma,['stack']);
});
test('mark setting defaults to ON and can be restored',()=>{
 const map=new Map(),store={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
 assert.equal(marksEnabled(store),true);saveMarks(store,false);assert.equal(map.get(MARK_SETTING),'off');assert.equal(marksEnabled(store),false);saveMarks(store,true);assert.equal(marksEnabled(store),true);
});
