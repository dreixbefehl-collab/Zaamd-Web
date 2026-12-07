import assert from 'node:assert/strict';
import {createLevelProgress,validLevel,firstClear} from './level-progress.mjs';
const db=new Map(),storage={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
let p=createLevelProgress(storage,'gamer');
assert.deepEqual(p.status(),{cleared:0,unlocked:1});assert.equal(p.win(2,['a']).error,'locked');
for(let lv=1;lv<=5;lv++){
 const old=[...p.evidence(lv)];
 assert.equal(p.win(lv,['move'+lv]).first,true);
 if(lv<5){assert.deepEqual([...p.evidence(lv)],old);assert.equal(p.evidence(lv+1).get('move'+lv),1);const before=db.get('gamer');assert.equal(p.win(lv,['bad']).learned,false);assert.equal(db.get('gamer'),before)}
}
const before=[...p.evidence(1)];assert.equal(p.win(5,['move5']).first,false);assert.equal(p.evidence(5).get('move5'),2);
assert.deepEqual([...p.evidence(1)],before);
p=createLevelProgress(storage,'gamer');assert.deepEqual(p.status(),{cleared:5,unlocked:5});assert.equal(p.evidence(5).get('move5'),2);
assert.deepEqual(createLevelProgress(storage,'mission02').status(),{cleared:0,unlocked:1});
db.set('old',JSON.stringify({version:1,losses:3,entries:[['oldMove',2]]}));
const m=createLevelProgress(storage,'mission08','old');assert.deepEqual(m.status(),{cleared:3,unlocked:4});assert.equal(m.evidence(4).get('oldMove'),2);assert.equal(m.evidence(1).size,0);m.syncCleared(4);assert.equal(m.evidence(5).get('oldMove'),2);
assert.equal(validLevel(5,3),false);assert.equal(firstClear(3,4),true);assert.equal(firstClear(4,2),false);
console.log('Level progression: locked levels, immutable lower snapshots, inheritance, Lv5 continuous learning, reload, isolated missions and legacy migration passed');

const full=createLevelProgress(storage,'full');for(let lv=1;lv<=4;lv++)full.win(lv,Array.from({length:60},(_,i)=>'stage'+lv+':'+i));assert.equal(full.evidence(5).size,240);for(let i=0;i<8;i++)full.win(5,Array.from({length:60},(_,j)=>'recent'+i+':'+j));assert.equal(full.evidence(5).size,300);for(let lv=1;lv<=4;lv++)for(let i=0;i<60;i++)assert.equal(full.evidence(5).get('stage'+lv+':'+i),1);assert.equal(full.evidence(1).size,0);assert.equal(full.evidence(4).size,180);assert.equal(createLevelProgress(storage,'full').evidence(5).size,300);console.log('All 240 inherited observations remain after 480 Lv5 observations; 60 recent records and compact storage');
