import test from 'node:test';import assert from 'node:assert/strict';import {lessons,exerciseResult} from './guide.mjs';
test('guided choices match actual dice mechanics',()=>{for(const l of lessons){if(l.answer!==undefined){assert.equal(exerciseResult(l.kind,l.answer).ok,true);for(const x of l.options.filter(x=>x!==l.answer))assert.equal(exerciseResult(l.kind,x).ok,false);}}});
test('manual choices all accepted',()=>{for(const x of [1,2,3])assert.equal(exerciseResult('manual',x).ok,true);});
