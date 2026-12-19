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
