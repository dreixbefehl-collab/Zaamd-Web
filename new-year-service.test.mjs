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
 const firstGift=await act('gift'),repeatGift=await act('gift');assert.equal(firstGift.body.chips,10);assert.equal(repeatGift.body.chips,10);
 assert.equal((await act('draw')).body.chips,0);
 assert.equal((await act('draw',ownerSession,now,()=>.99)).body.receipt.draw.label,'大吉');
 const first=await act('open'),retry=await act('open',ownerSession,now,()=>.99);
 assert.deepEqual(first.body.receipt,retry.body.receipt);
 assert.deepEqual(data.get('players-v2')[0].ownedBattleRoyalPilots,[first.body.receipt.reward.card]);
 assert.equal((await act('history',otherSession)).body.history.length,0);
 const history=(await act('history')).body.history;assert.equal(history.length,1);assert.equal(history[0].year,'2027');assert.deepEqual(history[0].draw,first.body.receipt.draw);const retained=structuredClone(data.get('players-v2')[0]);
 const jan=Date.parse('2027-01-01T00:00:00+09:00');
 assert.deepEqual((await act('status',ownerSession,jan)).body.receipt,first.body.receipt);
 assert.equal((await act('gift',ownerSession,jan)).body.chips,0);
 assert.deepEqual((await act('draw',ownerSession,jan,()=>.99)).body.receipt,first.body.receipt);
 assert.deepEqual((await act('open',ownerSession,jan,()=>.99)).body.receipt,first.body.receipt);
 assert.deepEqual(data.get('players-v2')[0],retained);
 assert.equal((await act('gift',otherSession,jan)).body.chips,17);
 assert.equal(data.get('players-v2')[1].chips,17);
});

test('normal January gift without drawing is one-time, persists across sessions',async()=>{
 const jan=Date.parse('2027-01-01T00:00:00+09:00'),p={id:'3'.repeat(32),name:'Member',createdAt:jan,chips:20};const session=issueSession(p,jan),second=issueSession(p,jan),data=new Map([['players-v2',[p]]]);let writes=0;
 const storage={transaction:fn=>fn({get:async k=>structuredClone(data.get(k)),put:async(k,v)=>{writes++;data.set(k,structuredClone(v))}})};
 const gift=(token,at)=>newYearRequest(storage,{mode:'gift'},at,token);
 assert.equal((await gift(session,jan)).body.chips,30);assert.equal(data.get('players-v2')[0].chips,30);assert.equal((await gift(second,jan+1000)).body.chips,30);assert.equal((await gift(session,jan+2000)).body.chips,30);assert.equal(writes,1);assert.equal(data.get('players-v2')[0].newYearEvents['2027'].draw,undefined);
});

test('completed owner preview first accessed on January 1 retains existing reward without any additional grant; 2028 remains eligible',async()=>{
 const jan=Date.parse('2027-01-01T00:00:00+09:00'),next=Date.parse('2028-01-01T00:00:00+09:00');
 const owner={id:'4'.repeat(32),name:'Zar1.',createdAt:now-40*86400000,chips:20,expect:100,icon:'sword',ownedIcons:['sword'],newYearEvents:{'preview-2027':{giftAt:now,draw:{label:'大吉',poem:'saved poem',body:'saved body',drawnAt:now,expiresAt:now+365*86400000},reward:{card:null,displayCard:'arkin-master',icon:'sword',expect:50,openedAt:now},previewLedger:{giftChips:10,spentChips:10,expect:50}}}};
 const other={...structuredClone(owner),id:'5'.repeat(32),name:'Other'};
 const data=new Map([['players-v2',[owner,other]],['rear-line-preview-owner-v1',{id:owner.id}]]);const storage={transaction:fn=>fn({get:async k=>structuredClone(data.get(k)),put:async(k,v)=>data.set(k,structuredClone(v))})};
 const act=async(mode,at,who=owner)=>{const players=structuredClone(data.get('players-v2')),p=players.find(p=>p.id===who.id),token=issueSession(p,at);data.set('players-v2',players);return newYearRequest(storage,{mode},at,token,()=>{throw Error('must not reroll')});};
 const status=await act('status',jan);assert.equal(status.body.receipt.draw.label,'大吉');assert.equal(status.body.receipt.reward.icon,'sword');assert.equal(status.body.expect,100);assert.equal(status.body.chips,20);
 assert.equal((await act('gift',jan)).body.chips,20);assert.equal((await act('open',jan)).body.expect,100);assert.equal((await act('draw',jan)).body.receipt.draw.label,'大吉');
 assert.equal((await act('history',jan)).body.history.length,1);assert.equal((await act('status',jan,other)).body.receipt,null);assert.equal((await act('gift',jan,other)).body.chips,30);
 assert.equal((await act('status',next)).body.receipt,null);assert.equal((await act('gift',next)).body.chips,30);
});
