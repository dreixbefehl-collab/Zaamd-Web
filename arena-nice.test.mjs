import test from 'node:test';import assert from 'node:assert/strict';
import {recordNice,niceRemaining,niceCooldown,recentNice} from './arena-nice.mjs';
test('global cooldown, first accepted only, no loss for rejected actor, exact 5s boundary and two per match',()=>{
 const a={name:'騎士',ref:'public'},b={name:'別',ref:'other'};
 let r=recordNice(null,'match','private',a,100);assert.equal(r.remaining,1);assert.equal(r.event.seq,1);assert.doesNotMatch(JSON.stringify(r.event),/private/);
 assert.equal(niceCooldown(r.state,'match',100),5000);
 assert.equal(recordNice(r.state,'match','other',b,100),null);
 assert.equal(recordNice(r.state,'match','private',a,5099),null);
 assert.equal(niceRemaining(r.state,'match','private'),1);assert.equal(niceRemaining(r.state,'match','other'),2);
 assert.equal(niceCooldown(r.state,'match',5099),1);assert.equal(niceCooldown(r.state,'match',5100),0);
 r=recordNice(r.state,'match','private',a,5100);assert.equal(r.remaining,0);
 assert.equal(recordNice(r.state,'match','private',a,10100),null);
 assert.equal(niceRemaining(r.state,'next','private'),2);assert.equal(niceCooldown(r.state,'next',5101),0);
 assert.equal(recordNice(r.state,'match','other',b,10100).remaining,1);
 assert.equal(recentNice(r.state,'match',5100).length,2);assert.equal(recentNice(r.state,'match',20000).length,0);
});
