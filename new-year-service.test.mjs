import test from 'node:test';
import assert from 'node:assert/strict';
import {newYearRequest} from './new-year-service.mjs';
import {issueSession} from './player-account.mjs';
const now=Date.parse('2026-12-28T15:00:00+09:00');
test('guest cannot access preview or spoof flags',async()=>{
 const storage={transaction:fn=>fn({get:async()=>[]})};
 assert.equal((await newYearRequest(storage,{mode:'status'},now,null)).status,404);
 assert.equal((await newYearRequest(storage,{mode:'gift',preview:true},now,null)).status,400);
 assert.equal((await newYearRequest(storage,{mode:'status'},Date.parse('2027-01-01T00:00:00+09:00'),null)).body.member,false);
});
