import test from 'node:test';
import assert from 'node:assert/strict';
import * as migration from './legacy-migration-audit.mjs';
import {FUMBLEZ_MATCH_KEY} from '../fumblez/arena-match.mjs';
import {ARENA_SLOT_KEY} from '../arena-broadcast.mjs';
import {EXPECT_ACTIVE_KEY,EXPECT_PENDING_KEY,expectLedgerKey} from '../arena-expect.mjs';
const {legacySettlementStatus}=migration;
test('no refund or account ownership audit is available after cancellation',()=>{
 assert.deepEqual(Object.keys(migration),['legacySettlementStatus']);
});
test('cutover waits for legacy broadcasts and unresolved predictions without account writes',async()=>{
 for(const [key,value] of [[FUMBLEZ_MATCH_KEY,{id:'old'}],[ARENA_SLOT_KEY,{kind:'FUMBLEZ',id:'old'}],[EXPECT_ACTIVE_KEY,{id:'old',kind:'FUMBLEZ',settled:false}],[EXPECT_PENDING_KEY,['old']]]){
  const data=new Map([[key,value]]);if(key===EXPECT_PENDING_KEY)data.set(expectLedgerKey('old'),{id:'old',kind:'FUMBLEZ',settled:false});
  const tx={get:async k=>{assert.notEqual(k,'players-v2');return structuredClone(data.get(k));},put:async()=>assert.fail('unexpected write')};
  const before=structuredClone(data);assert.equal((await legacySettlementStatus(tx)).ready,false);assert.deepEqual(data,before);
 }
});
test('settlement read distinguishes unrelated active broadcasts and unresolved unknown ledgers',async()=>{
 const data=new Map([[ARENA_SLOT_KEY,{kind:'CPU'}],[EXPECT_ACTIVE_KEY,{kind:'CPU',settled:false}],[EXPECT_PENDING_KEY,['cpu']],[expectLedgerKey('cpu'),{id:'cpu',kind:'CPU',settled:false}]]);
 const tx={get:async k=>data.get(k)};assert.equal((await legacySettlementStatus(tx)).ready,true);
 data.set(EXPECT_PENDING_KEY,['cpu','missing']);const status=await legacySettlementStatus(tx);assert.equal(status.ready,false);assert.equal(status.unknownPending,1);
 data.set(expectLedgerKey('missing'),{id:'missing',kind:'FUMBLEZ',settled:true});assert.equal((await legacySettlementStatus(tx)).ready,true);
});
