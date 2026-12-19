import test from 'node:test';
import assert from 'node:assert/strict';
import {auditLegacyOwnership} from './legacy-migration-audit.mjs';
test('legacy audit counts paid ownership, not balance or monthly earnings; leaves accounts unchanged',()=>{
 const players=[{id:'zar1',name:'Zar1.',chips:0,expect:0,ownedFumblezCards:['bull_alt','emperor_alt','arkin_alt','kur'],ownedFumblezPatches:{booster:1,barrier:3,reboot:4,avenger:3,zar:3},fumblezFreePatchesUsed:4},
 {id:'free',ownedFumblezPatches:{reboot:4},fumblezFreePatchesUsed:4,chips:999},
 {id:'other',ownedFumblezCards:['kur']},{id:'empty',chips:500}];
 const before=structuredClone(players),r=auditLegacyOwnership(players,26);
 assert.equal(r.complete,true);assert.equal(r.accountCount,4);assert.deepEqual(r.eligible.map(x=>[x.id,x.estimate,x.paidPatches]),[['zar1',700,10],['other',50,0]]);assert.deepEqual(players,before);
});
test('inconsistent or unknown legacy ownership is reported instead of silently guessing a refund',()=>{
 const r=auditLegacyOwnership([{id:'a',ownedFumblezCards:['unknown']},{id:'b',ownedFumblezPatches:{reboot:4}},{id:'c',fumblezFreePatchesUsed:4},{id:'d',ownedFumblezPatches:{reboot:5}}],26);
 assert.equal(r.complete,false);assert.equal(r.issues.length,4);assert.equal(r.eligible.length,0);
 assert.throws(()=>auditLegacyOwnership([{id:'a'},{id:'a'}],26));
});

import {compensateLegacyOwner,LEGACY_REFUND_KEY} from './legacy-migration-audit.mjs';
function migrationFixture(){
 const data=new Map([['players',[{id:'owner-immutable',name:'Zar1.',chips:42,expect:15,monthlyChip:{month:'2026-12',earned:123},ownedFumblezCards:['bull_alt','emperor_alt','arkin_alt','kur'],ownedFumblezPatches:{booster:1,barrier:3,reboot:4,avenger:3,zar:3},fumblezFreePatchesUsed:4},{id:'other',name:'Other',chips:100}]]]);
 const storage={transaction:async fn=>{const next=structuredClone(data);const r=await fn({get:async k=>structuredClone(next.get(k)),put:async(k,v)=>next.set(k,structuredClone(v))});data.clear();for(const [k,v] of next)data.set(k,v);return r;}};
 const approved=auditLegacyOwnership(data.get('players'),26).eligible[0];
 return {data,storage,approved,run:(overrides={})=>compensateLegacyOwner(storage,'players',{legacyStopped:true,approved,rulesVersion:26,now:100,...overrides})};
}
test('migration compensation is once only and preserves legacy property and monthly ranking',async()=>{
 const {data,run}=migrationFixture(),before=structuredClone(data.get('players'));
 assert.equal((await run({legacyStopped:false})).error,'release_not_approved');
 assert.deepEqual(data.get('players'),before);assert.equal(data.has(LEGACY_REFUND_KEY),false);
 const a=await run();assert.equal(a.receipt.amount,700);assert.equal(a.alreadyApplied,false);
 assert.deepEqual(data.get('players'),[{...before[0],chips:742},before[1]]);
 assert.equal((await run()).alreadyApplied,true);assert.equal(data.get('players')[0].chips,742);
 assert.equal(data.get(LEGACY_REFUND_KEY).id,'owner-immutable');
});
test('migration aborts on changed ownership, second payer, wrong ID and unsafe balance',async()=>{
 for(const scenario of ['changed','other','wrong-id','overflow','duplicate-name']){
  const {data,run,approved}=migrationFixture(),p=data.get('players');
  if(scenario==='changed')p[0].ownedFumblezCards.pop();
  if(scenario==='other')p[1].ownedFumblezCards=['kur'];
  if(scenario==='overflow')p[0].chips=Number.MAX_SAFE_INTEGER;
  if(scenario==='duplicate-name')p[1].name='Zar1.';
  const before=structuredClone(p),r=await run(scenario==='wrong-id'?{approved:{...approved,id:'other'}}:{});
  assert.equal(r.ok,false,scenario);assert.deepEqual(data.get('players'),before);assert.equal(data.has(LEGACY_REFUND_KEY),false);
 }
});

import {legacyAuditRead,legacyAuditEnabled} from './legacy-migration-audit.mjs';
test('owner audit requires explicit frozen configuration and exposes no other account details',async()=>{
 const {data}=migrationFixture(),players=data.get('players');
 players[1].ownedFumblezCards=['kur'];players[1].passwordHash='private';players[1].sessions=['secret'];
 const env={FUMBLEZ_LEGACY_CLOSING:'1',BR_LEGACY_AUDIT_ENABLED:'1',BR_LEGACY_OWNER_ID:'owner-immutable'};
 const tx={get:async k=>k==='players'?structuredClone(players):undefined,put:async()=>assert.fail('audit write')};
 for(const key of Object.keys(env)){const off={...env,[key]:undefined};assert.equal(legacyAuditEnabled(off),false);assert.equal((await legacyAuditRead(tx,'players',players[0],off,26)).status,404);}
 for(const actor of [null,players[1],{id:'other',name:'Zar1.'}])assert.equal((await legacyAuditRead(tx,'players',actor,env,26)).status,403);
 const result=await legacyAuditRead(tx,'players',players[0],env,26);
 assert.equal(result.status,200);assert.equal(result.body.owner.estimate,700);assert.equal(result.body.otherPaidAccounts,1);assert.equal(result.body.complete,true);
 const serialized=JSON.stringify(result.body);for(const privateValue of ['Other','private','secret','passwordHash','sessions'])assert.ok(!serialized.includes(privateValue));
 players[1].name='Zar1.';assert.equal((await legacyAuditRead(tx,'players',players[0],env,26)).status,409);
});

import {legacySettlementStatus} from './legacy-migration-audit.mjs';
import {FUMBLEZ_MATCH_KEY} from '../fumblez/arena-match.mjs';
import {ARENA_SLOT_KEY} from '../arena-broadcast.mjs';
import {EXPECT_ACTIVE_KEY,EXPECT_PENDING_KEY,expectLedgerKey} from '../arena-expect.mjs';
test('legacy compensation cannot run while old broadcasts or old unpaid ledgers remain',async()=>{
 for(const [key,value] of [[FUMBLEZ_MATCH_KEY,{id:'old'}],[ARENA_SLOT_KEY,{kind:'FUMBLEZ',id:'old'}],[EXPECT_ACTIVE_KEY,{id:'old',kind:'FUMBLEZ',settled:false}],[EXPECT_PENDING_KEY,['old']]]){
  const {data,run}=migrationFixture();data.set(key,value);if(key===EXPECT_PENDING_KEY)data.set(expectLedgerKey('old'),{id:'old',kind:'FUMBLEZ',settled:false});
  const before=structuredClone(data);assert.equal((await run()).error,'legacy_settlement_pending');assert.deepEqual(data,before);
 }
});
test('settlement read distinguishes unrelated active broadcasts and unresolved unknown ledgers',async()=>{
 const data=new Map([[ARENA_SLOT_KEY,{kind:'CPU'}],[EXPECT_ACTIVE_KEY,{kind:'CPU',settled:false}],[EXPECT_PENDING_KEY,['cpu']],[expectLedgerKey('cpu'),{id:'cpu',kind:'CPU',settled:false}]]);
 const tx={get:async k=>data.get(k)};assert.equal((await legacySettlementStatus(tx)).ready,true);
 data.set(EXPECT_PENDING_KEY,['cpu','missing']);const status=await legacySettlementStatus(tx);assert.equal(status.ready,false);assert.equal(status.unknownPending,1);
 data.set(expectLedgerKey('missing'),{id:'missing',kind:'FUMBLEZ',settled:true});assert.equal((await legacySettlementStatus(tx)).ready,true);
});
