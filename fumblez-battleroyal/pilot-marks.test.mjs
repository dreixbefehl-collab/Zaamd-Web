import test from 'node:test';
import assert from 'node:assert/strict';
import {PILOT_MARKS,MARK_SETTING,marksEnabled,saveMarks,glyphPlacement,markPlacement} from './pilot-marks.mjs';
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

test('ability marks share a 22-unit silhouette height and vertical center',()=>{
 for(const [kind,top,bottom] of [['drain',1,25],['attack',2,23],['damage',1,23],['defense',1,23],['heal',2,22],['convert',1,23],['stack',1,26]]){
  const {scale,y}=glyphPlacement(kind);
  assert.ok(Math.abs(y+top*scale-5)<1e-9,kind);
  assert.ok(Math.abs(y+bottom*scale-27)<1e-9,kind);
 }
});

test('both Kul marks and all single marks fit the portrait, aligned at identical height',()=>{
 for(const [w,h] of [[320,453],[1000,1414],[1280,1812]]){
  const a=markPlacement(w,h,1),b=markPlacement(w,h,2);
  assert.equal(a.size,b.size);assert.equal(a.top,b.top);assert.equal(a.bottom,b.bottom);
  for(const p of [a,b]){const edge=p.size*.65/32;assert.ok(p.left-edge>=w*.19);assert.ok(p.right+edge<=w*.80);assert.ok(p.top-edge>=h*.28);assert.ok(p.bottom+edge<=h*.70);}
 }
});
