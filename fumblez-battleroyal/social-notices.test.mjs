import test from 'node:test';import assert from 'node:assert/strict';
import {addNice,addAcceptedStakeNotice,socialInfo} from './social-notices.mjs';
test('BattleRoyal nice is two per viewer per match and globally locked for five seconds',()=>{
 const a=addNice(null,'a',{name:'Alice'},0);assert.equal(socialInfo(a.state,'a',0).remaining,1);
 assert.equal(addNice(a.state,'b',{name:'Bob'},4999),null);
 const b=addNice(a.state,'b',{name:'Bob'},5000);assert.ok(b);
 const c=addNice(b.state,'a',{name:'Alice'},10000);assert.equal(socialInfo(c.state,'a',10000).remaining,0);
 assert.equal(addNice(c.state,'a',{name:'Alice'},15000),null);
 assert.equal(socialInfo(c.state,'b',15000).remaining,1);
});
test('confirmed stake notices reserve non-overlapping slots and share the nice cooldown',()=>{
 const a=addNice(null,'a',{name:'Alice'},100);
 const b=addAcceptedStakeNotice(a.state,{name:'Bob',targetName:'Alice',amount:10},200);
 const c=addAcceptedStakeNotice(b.state,{name:'Carol',targetName:'Bob',amount:20},300);
 assert.equal(b.event.at,5100);assert.equal(c.event.at,10100);
 assert.equal(addNice(c.state,'d',{name:'Dave'},15099),null);
 assert.equal(socialInfo(c.state,'d',5100).events[0].amount,10);
 assert.equal(socialInfo(c.state,'d',10100).events[0].targetName,'Bob');
 assert.ok(addNice(c.state,'d',{name:'Dave'},15100));
 assert.equal(addAcceptedStakeNotice(c.state,{name:'x',targetName:'y',amount:-1},0),null);
});
