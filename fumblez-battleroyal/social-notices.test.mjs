import test from 'node:test';import assert from 'node:assert/strict';
import {addNice,addAcceptedStakeNotice,socialInfo} from './social-notices.mjs';
import {createMatch,advanceMatch,choose,publicMatch} from './play.mjs';
import {cards} from './cards-data.mjs';
const entry={machine:'将',pilot:'bull',counts:[3,3,3],formCounts:[3,3,3],defenseCount:0};
const setup=()=>createMatch([{...entry,id:'a'},{...entry,id:'b',machine:'博'}],cards,0,()=>.3);
test('queued nice waits until selection and stance reveal finish; no loss of choice time',()=>{
 const g=setup(),w=g.window;
 g.social=addNice(null,'viewer',{name:'Alice'},100).state;
 assert.equal(addNice(g.social,'other',{name:'Bob'},200),null);
 assert.equal(g.window.id,w.id);assert.equal(g.window.deadline,8000);
 choose(g,'a',w.id,'stance','sp',7999);
 advanceMatch(g,8000,()=>.3);
 assert.equal(g.window.kind,'stance-showcase');assert.equal(g.battle.players.a.spUsed,false);
 advanceMatch(g,12000,()=>.3);
 assert.equal(g.window.kind,'social-notice');assert.equal(g.window.deadline,14200);
 assert.deepEqual(publicMatch(g,'b').window.options,{});assert.deepEqual(publicMatch(g,null).window.showcase,{type:'nice',seq:1,name:'Alice',at:12000});
 assert.throws(()=>choose(g,'b',g.window.id,'stance','defense',12001));
 assert.equal(socialInfo(g.social,'viewer',12000).remaining,1);assert.equal(socialInfo(g.social,'other',12000).cooldownMs,5000);
 assert.equal(advanceMatch(g,14199,()=>.3),false);advanceMatch(g,14200,()=>.3);
 assert.equal(g.window.kind,'stance-target');assert.equal(g.window.deadline,22200);
 choose(g,'b',g.window.id,'stance','defense',22199);
 assert.equal(addNice(g.social,'other',{name:'Bob'},16999),null);
 assert.ok(addNice(g.social,'other',{name:'Bob'},17000));
});
test('two nice per viewer; pending stakes are ordered and only one notice per boundary',()=>{
 const g=setup();
 g.social=addNice(null,'a',{name:'Alice'},0).state;
 g.social=addAcceptedStakeNotice(g.social,{name:'Bob',targetName:'Alice',amount:10},100).state;
 g.social=addAcceptedStakeNotice(g.social,{name:'Carol',targetName:'Bob',amount:20},200).state;
 assert.equal(socialInfo(g.social,'a',200).remaining,1);
 assert.equal(addNice(g.social,'b',{name:'Bob'},200),null);
 let lastAt=-5000,seq=[];
 for(let i=0;i<80&&g.window&&seq.length<3;i++){
  advanceMatch(g,g.window.deadline,()=>.3);
  if(g.window?.kind==='social-notice'){const e=g.window.showcase;assert.ok(e.at-lastAt>=5000);lastAt=e.at;seq.push(e.seq);}
 }
 assert.deepEqual(seq,[1,2,3]);assert.equal(g.social.pending.length,0);
 const next=addNice(g.social,'a',{name:'Alice'},lastAt+5000);assert.ok(next);assert.equal(socialInfo(next.state,'a',lastAt+5000).remaining,0);
 assert.equal(addNice(next.state,'a',{name:'Alice'},lastAt+10000),null);
 assert.equal(addAcceptedStakeNotice(next.state,{name:'x',targetName:'y',amount:-1},0),null);
});
