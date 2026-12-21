import assert from 'node:assert/strict';
import {accountRequest,DAILY_ACCOUNT_REQUESTS,purgeInactive,correctLaunchTestLoss,correctOwnerTestChipBalance,restoreOwnerKingClear} from './player-service.mjs';
const backing=new Map();
const storage={async transaction(fn){
 const copy=structuredClone(backing);
 const tx={get:async k=>structuredClone(copy.get(k)),put:async(k,v)=>{copy.set(k,structuredClone(v))},delete:async k=>copy.delete(k)};
 const result=await fn(tx);backing.clear();for(const [k,v] of copy)backing.set(k,v);return result;
}};
const now=100000,password='test password 123',day=86400000;
const data={name:'アーキン',password,agreed:true};
assert.equal((await accountRequest(storage,'register',{...data,agreed:false},now)).status,400);
const a=await accountRequest(storage,'register',data,now);
assert.equal(a.status,200);const session=a.session;
assert.equal((await accountRequest(storage,'register',data,now)).status,409);
assert.equal((await accountRequest(storage,'profile',{},now,session)).body.player.name,'アーキン');
assert.equal((await accountRequest(storage,'profile',{session},now)).status,401);
assert.equal((await accountRequest(storage,'updateProfile',{icon:'knight',quoteId:'王:database'},now)).status,401);
assert.equal((await accountRequest(storage,'updateProfile',{icon:'bad',quoteId:'王:database'},now,session)).status,400);
assert.equal((await accountRequest(storage,'updateProfile',{icon:'knight',comment:'自由入力'},now,session)).status,400);
assert.equal(a.body.player.chips,0);assert.equal(a.body.player.icon,'guest');assert.deepEqual(a.body.player.ownedIcons,[]);
assert.equal((await accountRequest(storage,'exchangeIcon',{icon:'knight',chips:999},now)).status,401);
assert.equal((await accountRequest(storage,'exchangeIcon',{icon:'knight',chips:999},now,session)).body.error,'insufficient_chips');
assert.equal((await accountRequest(storage,'updateProfile',{icon:'knight',quoteId:'王:database'},now,session)).status,400);
const seeded=backing.get('players-v2');seeded[0].chips=15;backing.set('players-v2',seeded);
const exchanged=await accountRequest(storage,'exchangeIcon',{icon:'knight',price:0},now,session);
assert.equal(exchanged.status,200);assert.equal(exchanged.body.player.chips,0);assert.deepEqual(exchanged.body.player.ownedIcons,['knight']);
assert.equal((await accountRequest(storage,'exchangeIcon',{icon:'knight'},now,session)).body.player.chips,0);
assert.equal((await accountRequest(storage,'exchangeIcon',{icon:'guest'},now,session)).status,400);
const updated=await accountRequest(storage,'updateProfile',{icon:'knight',quoteId:'王:database'},now,session);
assert.equal(updated.status,200);assert.equal(updated.body.player.comment,'後悔してもいいんだ。');
assert.equal(updated.body.player.icon,'knight');assert.equal(updated.body.player.wins,0);
assert.equal((await accountRequest(storage,'profile',{},now,session)).body.player.quoteId,'王:database');
assert.equal((await accountRequest(storage,'login',{name:data.name,password:'wrong password'},now)).status,401);
assert.deepEqual((await accountRequest(storage,'ranking',{},now)).body,{registeredCount:1,month:new Date(now+9*3600000).toISOString().slice(0,7),monthlyTop:[],top:[]});
assert.equal(JSON.stringify([...backing]).includes(password),false);
assert.equal(JSON.stringify([...backing]).includes(session),false);
assert.equal((await accountRequest(storage,'logout',{},now,session)).clearSession,true);
assert.equal((await accountRequest(storage,'profile',{},now,session)).status,401);
const login=await accountRequest(storage,'login',data,now+90*day);
assert.equal(login.status,200);
assert.equal((await accountRequest(storage,'delete',{},now+90*day,login.session)).status,400);
assert.equal((await accountRequest(storage,'delete',{confirm:true},now+90*day,login.session)).status,200);
assert.equal((await accountRequest(storage,'ranking',{},now+90*day)).body.registeredCount,0);
const c=await accountRequest(storage,'register',data,now+91*day);
assert.equal(c.status,200);
assert.equal(await purgeInactive(storage,now+271*day),1);
assert.equal((await accountRequest(storage,'login',data,now+271*day)).status,401);
backing.set('ranking-budget-v2',{day:271,requests:DAILY_ACCOUNT_REQUESTS,registrations:0});
assert.equal((await accountRequest(storage,'ranking',{},now+271*day)).status,429);
assert.equal((await accountRequest(storage,'ranking',{},now+272*day)).status,200);
console.log('Password, sessions, inactivity and storage tests passed');

backing.clear();const owner={id:'test-owner',name:'Zar1.',wins:0,losses:1,sessions:[{hash:'keep'}],passwordHash:'keep',lastActive:now};backing.set('players-v2',[owner]);assert.equal(await correctLaunchTestLoss(storage),'corrected');assert.deepEqual(backing.get('players-v2'),[{...owner,losses:0}]);backing.set('players-v2',[owner]);assert.equal(await correctLaunchTestLoss(storage),'already_processed');assert.deepEqual(backing.get('players-v2'),[owner]);backing.clear();backing.set('players-v2',[owner,{name:'other',wins:1,losses:0}]);assert.equal(await correctLaunchTestLoss(storage),'skipped');assert.equal(backing.get('players-v2')[0].losses,1);

backing.clear();const ownerBalance={id:'owner',name:'Zar1.',chips:123,wins:7,losses:2,monthlyChip:{month:'2026-12',earned:100},ownedIcons:['king']};const untouched={id:'other',name:'Other',chips:150};backing.set('players-v2',[ownerBalance,untouched]);assert.equal(await correctOwnerTestChipBalance(storage),'corrected');assert.deepEqual(backing.get('players-v2'),[{...ownerBalance,chips:20},untouched]);backing.set('players-v2',[{...ownerBalance,chips:130},untouched]);assert.equal(await correctOwnerTestChipBalance(storage),'corrected');assert.equal(backing.get('players-v2')[0].chips,130);

backing.clear();
const legacyKing={id:'owner',name:'Zar1.',chips:55,gamerClears:1,wins:7,losses:2,missionGrowth:{generation:1,losses:{mission02:4}},ownedIcons:['king']},otherKing={id:'other',name:'Other',chips:100,gamerClears:1};
backing.set('players-v2',[legacyKing,otherKing]);
assert.equal(await restoreOwnerKingClear(storage),'restored');
assert.deepEqual(backing.get('players-v2'),[{...legacyKing,gamerUnitClears:{KING:1}},otherKing]);
assert.equal(await restoreOwnerKingClear(storage),'restored');
assert.deepEqual(backing.get('players-v2'),[{...legacyKing,gamerUnitClears:{KING:1}},otherKing]);
backing.clear();backing.set('players-v2',[{...legacyKing,gamerUnitClears:{KING:3,KNIGHT:1}}]);
assert.equal(await restoreOwnerKingClear(storage),'already_restored');
assert.deepEqual(backing.get('players-v2'),[{...legacyKing,gamerUnitClears:{KING:3,KNIGHT:1}}]);
backing.clear();backing.set('players-v2',[legacyKing,{...otherKing,name:'Zar1.'}]);assert.equal(await restoreOwnerKingClear(storage),'not_matched');
assert.deepEqual(backing.get('players-v2'),[legacyKing,{...otherKing,name:'Zar1.'}]);
backing.clear();backing.set('players-v2',[{...legacyKing,gamerClears:0}]);assert.equal(await restoreOwnerKingClear(storage),'not_matched');
assert.deepEqual(backing.get('players-v2'),[{...legacyKing,gamerClears:0}]);
console.log('Confirmed legacy KING clear restoration only, unique account, no extra chips, idempotent and no downgrade passed');

{
 const {newExpectMatch,EXPECT_ACTIVE_KEY,expectLedgerKey,settleExpectTransaction}=await import('./arena-expect.mjs');
 backing.clear();
 const time=now+100*day;
 const r=await accountRequest(storage,'register',{name:'削除試験',password,agreed:true},time);
 assert.equal(r.status,200);
 const id=backing.get('players-v2')[0].id;
 const state={...newExpectMatch('delete-match',time,{white:id,black:'survivor'}),transactional:true,finish:{result:{winner:'black',reason:'王冠3'},finishedAt:time+1000}};
 backing.set(EXPECT_ACTIVE_KEY,state);backing.set(expectLedgerKey(state.id),state);
 backing.set('players-v2',[...backing.get('players-v2'),{id:'survivor',name:'残存',chips:10,expect:0,lastActive:time,sessions:[]}]);
 const {arenaEntryConsentKey,arenaEntryUnitKey}=await import('./arena-entry.mjs');
 backing.set(arenaEntryConsentKey(id),{enabled:true});backing.set(arenaEntryUnitKey(id,'KING'),{entry:{level:5}});
 const removed=await accountRequest(storage,'delete',{confirm:true},time+1000,r.session,{arenaExpect:true});
 assert.equal(removed.status,200);assert.equal(backing.get('players-v2').length,1);
 assert.deepEqual(backing.get(EXPECT_ACTIVE_KEY).deletedAccounts,[id]);assert.equal(backing.has(arenaEntryConsentKey(id)),false);assert.equal(backing.has(arenaEntryUnitKey(id,'KING')),false);
 const settled=await storage.transaction(async tx=>settleExpectTransaction(tx,await tx.get(EXPECT_ACTIVE_KEY),await tx.get('players-v2')));
 assert.equal(settled.state.settled.kind,'DECIDED');assert.equal(settled.players[0].expect,5);
 console.log('ARENA confirmed account deletion preserves remaining reward settlement');
}

{
 const {newExpectMatch,EXPECT_ACTIVE_KEY,expectLedgerKey}=await import('./arena-expect.mjs');
 const {arenaEntryConsentKey,arenaEntryUnitKey}=await import('./arena-entry.mjs');
 backing.clear();
 const time=now+300*day,id='expired-arena-owner',survivor='active-arena-owner';
 backing.set('players-v2',[{id,lastActive:time-180*day},{id:survivor,lastActive:time}]);
 const state={...newExpectMatch('expiry-match',time-1000,{white:id,black:survivor}),transactional:true};
 backing.set(EXPECT_ACTIVE_KEY,state);backing.set(expectLedgerKey(state.id),state);
 backing.set(arenaEntryConsentKey(id),{enabled:true});backing.set(arenaEntryUnitKey(id,'KING'),{entry:{level:5}});
 assert.equal(await purgeInactive(storage,time,{arenaExpect:true}),1);
 assert.deepEqual(backing.get('players-v2').map(p=>p.id),[survivor]);
 assert.deepEqual(backing.get(EXPECT_ACTIVE_KEY).deletedAccounts,[id]);assert.deepEqual(backing.get(expectLedgerKey(state.id)).deletedAccounts,[id]);
 assert.equal(backing.has(arenaEntryConsentKey(id)),false);assert.equal(backing.has(arenaEntryUnitKey(id,'KING')),false);
 assert.equal(await purgeInactive(storage,time,{arenaExpect:true}),0);
 console.log('ARENA expiration purge preserves durable settlement evidence');
}

{
 const {newPrediction,placePrediction,predictionKey}=await import('./fumblez-battleroyal/prediction.mjs');
 backing.clear();const time=now+500*day;
 const r=await accountRequest(storage,'register',data,time);
 assert.equal(r.status,200);
 const p=backing.get('players-v2')[0],id=p.id;
 const placed=placePrediction(newPrediction('br-delete',[id,'other']),{...p,chips:50},{seat:'seat-1',amount:10},time,{active:true});
 assert.equal(placed.ok,true);
 backing.set(predictionKey('br-delete'),placed.ledger);backing.set('br:v1:broadcast',{id:'br-delete',matchId:'match'});
 assert.equal((await accountRequest(storage,'delete',{},time+1,r.session)).status,400);
 assert.equal(backing.get(predictionKey('br-delete')).deletedAccounts,undefined);
 assert.equal((await accountRequest(storage,'delete',{confirm:true},time+2,r.session)).status,200);
 assert.deepEqual(backing.get(predictionKey('br-delete')).deletedAccounts,[id]);
 assert.equal(backing.get('players-v2').length,0);
}

{
 const opts={christmasEvent:true},data={name:'応援試験',password:'test password support',agreed:true},at=Date.parse('2026-12-21T18:59:59+09:00'),gt=at+1000;
 backing.clear();
 const existing=await accountRequest(storage,'register',data,at);
 assert.equal(existing.body.player.chips,0);
 const before=await accountRequest(storage,'profile',{},at,existing.session,opts);assert.equal(before.body.player.chips,0);
 const newAccount=await accountRequest(storage,'register',{...data,name:'新規応援'},at,null,opts);
 assert.equal(newAccount.body.registrationSupport,15);assert.equal(newAccount.body.player.chips,15);
 const golden=await accountRequest(storage,'register',{...data,name:'黄金応援'},gt,null,opts);
 assert.equal(golden.body.registrationSupport,50);assert.equal(golden.body.player.chips,50);
 assert.equal((await accountRequest(storage,'profile',{},gt,golden.session,opts)).body.player.chips,50);
 assert.equal((await accountRequest(storage,'christmasComplete',{},gt,golden.session,opts)).body.christmasReward,0);
 assert.equal((await accountRequest(storage,'profile',{},gt,existing.session,opts)).body.player.chips,5);
 assert.equal((await accountRequest(storage,'christmasComplete',{},gt,existing.session,opts)).body.christmasReward,50);
 assert.equal((await accountRequest(storage,'christmasComplete',{},gt,existing.session,opts)).body.christmasReward,0);
 assert.equal((await accountRequest(storage,'profile',{},gt,existing.session,opts)).body.player.chips,55);
 assert.equal((await accountRequest(storage,'christmasComplete',{},gt,null,opts)).status,401);
 assert.equal((await accountRequest(storage,'ranking',{},gt)).body.monthlyTop.length,0);
 const {goldenTime,christmasCompletionGift,registrationGift,firstGoldenGift}=await import('./christmas-rewards.mjs');
 assert.equal(goldenTime(at),null);assert.equal(goldenTime(gt).game,'fumblez');assert.equal(goldenTime(gt+86400000).game,'zaamd');
 assert.equal(goldenTime(Date.parse('2026-12-21T23:00:00+09:00')),null);
 const expired=Date.parse('2027-01-01T00:00:00+09:00'),p={chips:0};
 assert.equal(registrationGift(p,expired),0);assert.equal(christmasCompletionGift(p,expired),0);assert.equal(firstGoldenGift(p,expired),0);
 const {recordVisit}=await import('./rear-line-presence.mjs');
 assert.equal((await recordVisit(storage,newAccount.session,at,'waiting',false,false,null,true)).goldenReward,undefined);
 assert.equal((await recordVisit(storage,newAccount.session,gt,'waiting',false,false,null,true)).goldenReward,5,'19:00 pulse grants reward even inside presence throttle');
 assert.equal((await recordVisit(storage,newAccount.session,gt+1,'waiting',false,false,null,true)).goldenReward,undefined);
 assert.equal((await accountRequest(storage,'profile',{},gt,newAccount.session,opts)).body.player.chips,20);
 assert.equal((await recordVisit(storage,null,gt,'waiting',false,false,null,true)).status,401);
 console.log('Christmas registration, first Golden Time, surprise, expiration and idempotency passed');
}

{
 const {goldenPlayGift,GOLDEN_PLAY_MAX_MS}=await import('./christmas-rewards.mjs');const p={id:'golden-test',chips:0};const a=Date.parse('2026-12-21T22:59:59+09:00'),b=Date.parse('2026-12-22T19:00:00+09:00');
 assert.equal(goldenPlayGift(p,'zaamd',a,a+2000),0);assert.equal(goldenPlayGift(p,'fumblez',a+1000,a+2000),0);assert.equal(goldenPlayGift(p,'fumblez',a,a-1),0);assert.equal(goldenPlayGift(p,'fumblez',a,a+GOLDEN_PLAY_MAX_MS+1),0);
 assert.equal(goldenPlayGift(p,'zaamd',b,b+1000),5);assert.equal(goldenPlayGift(p,'fumblez',a,a+2000),5);assert.equal(goldenPlayGift(p,'zaamd',b,b+2000),0);assert.equal(goldenPlayGift(p,'fumblez',a,a+3000),0);
 const last=Date.parse('2026-12-31T22:59:59+09:00');assert.equal(goldenPlayGift(p,'fumblez',last,last+7200000),5);assert.equal(p.chips,15);assert.equal(goldenPlayGift({chips:0},'fumblez',a,a+2000),0);
}

// Real account transaction, shared per-day limit across CPU and MISSION, no guest or replay payout.
{backing.clear();const at=Date.parse('2026-12-22T18:59:59+09:00'),gt=at+1000,opts={christmasEvent:true,lightCpu:true,levelSelect:true};const a=await accountRequest(storage,'register',{name:'日替わり検証',password,agreed:true},at);assert.equal(a.status,200);const call=(action,input,time)=>accountRequest(storage,action,input,time,a.session,opts);const first=await call('profile',{},gt);assert.equal(first.body.goldenReward,5);assert.equal((await call('profile',{},gt+1)).body.goldenReward,undefined);const t=(await call('missionTicket',{mission:'mission02',level:1},gt+1000)).body.ticket;assert.equal(t.golden,true);const loss=await call('missionClaim',{id:t.id,won:false},gt+6000);assert.equal(loss.body.receipt.goldenReward,5);assert.equal(loss.body.receipt.awarded,0);assert.deepEqual((await call('missionClaim',{id:t.id,won:false},gt+6001)).body,loss.body);const cpu=(await call('cpuTicket',{difficulty:'NORMAL'},gt+7000)).body.ticket;const c=await call('cpuClear',{id:cpu.id,won:false},gt+12000);assert.equal(c.body.receipt.goldenReward,undefined);assert.equal(c.body.receipt.awarded,0);const day2=gt+2*86400000;const m=(await call('missionTicket',{mission:'mission02',level:1},day2)).body.ticket;const win=await call('missionClaim',{id:m.id},day2+5000);assert.equal(win.body.receipt.goldenReward,5);assert.equal(win.body.receipt.awarded,4);const replay=(await call('missionTicket',{mission:'mission02',level:1},day2+2*86400000)).body.ticket;assert.equal(replay.golden,undefined);assert.equal((await call('missionClaim',{id:replay.id},day2+2*86400000+5000)).body.receipt.awarded,0);assert.equal((await call('profile',{},day2+2*86400000+6000)).body.player.chips,19);}

// Previously rewarded players get exactly one fresh Golden Time login gift.
{const {firstGoldenGift}=await import('./christmas-rewards.mjs');const p={chips:5,christmasFirstGolden2026:true,christmasWatchedGift2026:true,christmasPlayDays2026:['2026-12-21']};const at=Date.parse('2026-12-21T19:00:00+09:00');assert.equal(firstGoldenGift(p,at-1),0);assert.equal(firstGoldenGift(p,at),5);assert.equal(p.chips,10);assert.equal(p.christmasFirstGolden2026V2,true);assert.equal(firstGoldenGift(p,at+1000),0);assert.equal(firstGoldenGift(p,at+86400000),0);assert.equal(p.christmasWatchedGift2026,true);assert.deepEqual(p.christmasPlayDays2026,['2026-12-21']);console.log('Renewed Golden Time login gift: prior recipients, once only, other receipts unchanged');}
