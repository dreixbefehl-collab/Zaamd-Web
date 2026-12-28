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

test('authenticated pinned owner only; persistent real-account preview receipt and no redraw',async()=>{
 const owner={id:'1'.repeat(32),name:'Zar1.',createdAt:now-40*86400000,chips:0},other={id:'2'.repeat(32),name:'Other',createdAt:now,chips:7};
 const ownerSession=issueSession(owner,now),otherSession=issueSession(other,now),data=new Map([['players-v2',[owner,other]],['rear-line-preview-owner-v1',{id:owner.id}]]);
 const storage={transaction:fn=>fn({get:async k=>structuredClone(data.get(k)),put:async(k,v)=>data.set(k,structuredClone(v))})};
 const act=(mode,session=ownerSession,at=now,rng=()=>0)=>newYearRequest(storage,{mode},at,session,rng);
 assert.equal((await act('status',otherSession)).status,404);
 assert.equal((await act('gift',otherSession)).status,404);
 assert.equal((await act('status')).body.preview,true);
 const firstGift=await act('gift'),repeatGift=await act('gift');assert.equal(firstGift.body.chips,10);assert.equal(firstGift.body.giftGranted,true);assert.equal(repeatGift.body.chips,10);assert.equal(repeatGift.body.giftGranted,false);
 assert.equal((await act('draw')).body.chips,0);
 assert.equal((await act('draw',ownerSession,now,()=>.99)).body.receipt.draw.label,'大吉');
 const first=await act('open'),retry=await act('open',ownerSession,now,()=>.99);
 assert.deepEqual(first.body.receipt,retry.body.receipt);
 assert.deepEqual(data.get('players-v2')[0].ownedBattleRoyalPilots,[first.body.receipt.reward.card]);
 assert.equal((await act('history',otherSession)).body.history.length,0);
 assert.equal((await act('history')).body.history[0].preview,true);
 const jan=Date.parse('2027-01-01T00:00:00+09:00');
 assert.equal((await act('status',ownerSession,jan)).body.receipt,null);
 assert.equal((await act('gift',ownerSession,jan)).body.chips,10);
 assert.equal(data.get('players-v2')[1].chips,7);
});

test('normal January gift without drawing is one-time, persists across sessions and years',async()=>{
 const jan=Date.parse('2027-01-01T00:00:00+09:00'),p={id:'3'.repeat(32),name:'Member',createdAt:jan,chips:20};const session=issueSession(p,jan),second=issueSession(p,jan),data=new Map([['players-v2',[p]]]);let writes=0;
 const storage={transaction:fn=>fn({get:async k=>structuredClone(data.get(k)),put:async(k,v)=>{writes++;data.set(k,structuredClone(v))}})};
 const gift=(token,at)=>newYearRequest(storage,{mode:'gift'},at,token);
 assert.equal((await gift(session,jan)).body.giftGranted,true);assert.equal(data.get('players-v2')[0].chips,30);assert.equal((await gift(second,jan+1000)).body.giftGranted,false);assert.equal((await gift(session,jan+2000)).body.chips,30);assert.equal(writes,1);assert.equal(data.get('players-v2')[0].newYearEvents['2027'].draw,undefined);
});
