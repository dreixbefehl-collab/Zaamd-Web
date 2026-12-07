import test from 'node:test';import assert from 'node:assert/strict';
import {newExpectMatch,expectWallet,openExpectIntro,markExpectViewed,placeExpect,settleHumanExpect,settleCpuExpect,classifyHumanExpect,captureExpectFinish,archiveExpectFinish,expectRanking} from './arena-expect.mjs';
const start=1000,make=()=>newExpectMatch('match',start,{white:'white',black:'black'}),player=(id,chips=100,expect=20)=>({id,chips,expect,monthlyChip:{month:'test',earned:19}});
const stake=(state,p,currency,amount,side,now=2000)=>placeExpect(openExpectIntro(state,p,now).state,p,{currency,amount,side},now);
test('one 30 second intro, viewed lock survives reopen and participants cannot stake',()=>{
 const s=make(),p=player('viewer'),o=openExpectIntro(s,p,2000);assert.equal(o.remainingMs,30000);
 assert.equal(openExpectIntro(o.state,p,31000).remainingMs,1000);
 assert.equal(placeExpect(o.state,p,{currency:'CHIP',amount:1,side:'white'},32000).error,'closed');
 assert.equal(openExpectIntro(markExpectViewed(s,p.id),p,2000).eligible,false);
 assert.equal(openExpectIntro(markExpectViewed(o.state,p.id),p,2001).eligible,false);
 assert.equal(openExpectIntro(s,player('white'),2000).eligible,false);
 assert.equal(openExpectIntro(s,player('empty',0,0),2000).eligible,false);
 assert.equal(openExpectIntro(s,player('expectOnly',0,4),2000).eligible,true);
 assert.equal(openExpectIntro(s,null,2000).eligible,false);
});
test('positive integers, balance, one stake per match, cumulative 50 CHIP across matches and daily reset',()=>{
 let s=make(),p=player('viewer'),o=openExpectIntro(s,p,2000);
 for(const amount of [0,-1,1.5,NaN,Infinity])assert.equal(placeExpect(o.state,p,{currency:'CHIP',amount,side:'white'},2000).error,'invalid_input');
 assert.equal(placeExpect(o.state,p,{currency:'EXPECT',amount:21,side:'white'},2000).error,'insufficient_balance');
 assert.equal(placeExpect(o.state,p,{currency:'CHIP',amount:51,side:'white'},2000).error,'chip_daily_limit');
 const r=placeExpect(o.state,p,{currency:'CHIP',amount:40,side:'white'},2000);assert.ok(r.ok);assert.equal(r.player.chips,60);assert.equal(expectWallet(r.player,2000).chipAllowance,10);
 assert.equal(placeExpect(r.state,r.player,{currency:'CHIP',amount:1,side:'white'},2001).error,'closed');
 const next=newExpectMatch('next',3000,{});
 assert.equal(stake(next,r.player,'CHIP',11,'white',4000).error,'chip_daily_limit');
 assert.ok(stake(next,r.player,'CHIP',10,'white',4000).ok);assert.equal(expectWallet(r.player,86400000).chipAllowance,50);assert.equal(p.chips,100);
});
test('correct CHIP returns original plus EXPECT, correct EXPECT doubles, wrong bets lost; normal early result, once only',()=>{
 let s=make(),players=[player('white'),player('black'),player('c'),player('e'),player('wrong'),player('wrongE')];
 for(const [id,c,a,side] of [['c','CHIP',10,'white'],['e','EXPECT',10,'white'],['wrong','CHIP',5,'black'],['wrongE','EXPECT',5,'black']]){
  const i=players.findIndex(p=>p.id===id),r=stake(s,players[i],c,a,side);assert.ok(r.ok);s=r.state;players[i]=r.player;
 }
 const result=settleHumanExpect(s,players,{winner:'white',reason:'王冠3'},3000);assert.ok(result.ok);assert.deepEqual(result.players.map(p=>[p.id,p.chips,p.expect]),[['white',100,25],['black',100,23],['c',100,30],['e',100,30],['wrong',95,20],['wrongE',100,15]]);
 assert.equal(result.players[2].monthlyChip.earned,19);assert.equal(expectWallet(result.players[2],3000).chipAllowance,40);
 const again=settleHumanExpect(result.state,result.players,{winner:'white',reason:'王冠3'},3000);assert.ok(again.alreadySettled);assert.deepEqual(again.players,result.players);assert.equal(players[2].chips,90);
});
test('early voluntary exit refunds both currencies, exact five minutes is decisive, no refund resets CHIP daily cap',()=>{
 let s=make(),a=stake(s,player('c'),'CHIP',10,'white'),b=stake(a.state,player('e'),'EXPECT',10,'black');s=b.state;
 const players=[player('white'),player('black'),a.player,b.player];
 const out=settleHumanExpect(s,players,{winner:'white',reason:'相手退出'},300999);assert.ok(out.ok);assert.equal(out.receipt.kind,'NO_CONTEST');assert.deepEqual(out.players.map(p=>[p.chips,p.expect]),[[100,20],[100,20],[100,20],[100,20]]);assert.equal(expectWallet(out.players[2],300999).chipAllowance,40);
 const decided=settleHumanExpect(s,players,{winner:'white',reason:'投了'},301000);assert.ok(decided.ok);assert.deepEqual(decided.players.map(p=>[p.chips,p.expect]),[[100,25],[100,20],[100,30],[100,10]]);
 assert.equal(classifyHumanExpect(s,{winner:'white',reason:'時間切れ'},301000).outcome.kind,'DECIDED');assert.equal(classifyHumanExpect(s,{winner:'black',reason:'平行線'},301000).outcome.winner,'black');
});
test('missing account and overflow fail without partial mutation',()=>{
 const s=make(),r=stake(s,player('c'),'CHIP',10,'white');const p=[player('white'),player('black')];assert.equal(settleHumanExpect(r.state,p,{winner:'white',reason:'王冠3'},3000).error,'missing_account');
 const list=[player('white'),player('black'),{...r.player,expect:Number.MAX_SAFE_INTEGER}];const before=structuredClone(list);assert.equal(settleHumanExpect(r.state,list,{winner:'white',reason:'王冠3'},3000).error,'balance_limit');assert.deepEqual(list,before);assert.equal(r.state.settled,null);
});

test('terminal evidence uses server observation time and preserves first result even after deletion',()=>{
 const s=make(),room={arenaBroadcast:true,spectatorId:s.id,game:{battle:{result:{winner:'white',reason:'相手退出'}}}};
 const ended=captureExpectFinish(s,{}, {code:room},2000);assert.deepEqual(ended.finish,{result:{winner:'white',reason:'相手退出'},finishedAt:2000});assert.equal(captureExpectFinish(ended,{}, {},99999),ended);
 const archived=archiveExpectFinish(undefined,ended);assert.equal(archived.length,1);assert.equal(archiveExpectFinish(archived,ended),archived);assert.equal(archived[0].id,s.id);
 const active={...room,game:{battle:{result:null}}};assert.equal(captureExpectFinish(s,{code:active},{code:active},2000),s);
 const vanished=captureExpectFinish(s,{}, {code:active},2000);assert.deepEqual(vanished.finish,{result:null,finishedAt:2000,reason:'room_expired'});
 let history=archived;for(let i=0;i<40;i++)history=archiveExpectFinish(history,{...ended,id:'next'+i});assert.equal(history.length,32);assert.equal(history.at(-1).id,'next39');
});

test('EXPECT rank uses current balance only, positive active accounts, bounded top ten, private self rank',()=>{
 const now=200*86400000,players=Array.from({length:12},(_,i)=>({...player('id'+i,10000-i,20-i),name:'P'+i,createdAt:i,lastActive:now}));
 players.push({...player('zero',999999,0),name:'Zero',createdAt:0,lastActive:now},{...player('expired',0,999),name:'Old',createdAt:0,lastActive:0});
 const r=expectRanking(players,now,'id11');assert.equal(r.top.length,10);assert.deepEqual(r.top[0],{rank:1,name:'P0',expect:20});assert.deepEqual(r.self,{rank:12,expect:9});assert.equal(expectRanking(players,now,null).self,null);assert.deepEqual(expectRanking(players,now,'zero').self,{rank:null,expect:0});
 players[0].expect=1;assert.equal(expectRanking(players,now).top[0].name,'P1');assert.doesNotMatch(JSON.stringify(r),/monthlyChip|id11|chips/);
});

test('CPU owners are excluded from prediction, winner only gets five EXPECT, spectators settle identically',()=>{
 let state={...make(),kind:'CPU'},players=[player('white'),player('black'),player('chip'),player('expect'),player('wrong')];
 assert.equal(openExpectIntro(state,players[0],2000).eligible,false);
 assert.equal(openExpectIntro(state,players[1],2000).eligible,false);
 for(const [i,currency,amount,side] of [[2,'CHIP',10,'white'],[3,'EXPECT',7,'white'],[4,'EXPECT',4,'black']]){
  const r=stake(state,players[i],currency,amount,side);assert.ok(r.ok);state=r.state;players[i]=r.player;
 }
 const finish={kind:'DECIDED',winner:'white',reason:'王冠3',finishedAt:3000};
 const r=settleCpuExpect(state,players,finish);assert.ok(r.ok);
 assert.deepEqual(r.players.map(p=>[p.chips,p.expect]),[[100,25],[100,20],[100,30],[100,27],[100,16]]);
 assert.ok(settleCpuExpect(r.state,r.players,finish).alreadySettled);
 for(const reason of ['cpu_search_failed','cpu_search_timeout']){
  const cancelled=settleCpuExpect(state,players,{kind:'NO_CONTEST',winner:null,reason,finishedAt:3000});
  assert.ok(cancelled.ok);assert.deepEqual(cancelled.players.map(p=>[p.chips,p.expect]),Array(5).fill([100,20]));
 }
 assert.equal(settleCpuExpect(state,players,{...finish,reason:'unverified'}).ok,false);
});

test('official parallel-line and timeout wins settle normally; only vanished room refunds',async()=>{
 const {settleExpectTransaction,EXPECT_ACTIVE_KEY,expectLedgerKey}=await import('./arena-expect.mjs');
 const s=make(),staked=stake(s,player('c'),'CHIP',10,'white'),state={...staked.state,transactional:true},players=[player('white'),player('black'),staked.player];
 for(const reason of ['平行線','時間切れ','3回タイムアウト','room_expired']){
  const result=reason==='room_expired'?null:{winner:'black',reason};
  const finish={result,finishedAt:3000,...(!result?{reason}:{})},m=new Map(),tx={get:async k=>m.get(k),put:async(k,v)=>m.set(k,structuredClone(v))};
  const r=await settleExpectTransaction(tx,{...state,finish},players);
  const vanished=reason==='room_expired';assert.equal(r.state.settled.kind,vanished?'NO_CONTEST':'DECIDED');assert.deepEqual(r.players.map(p=>[p.chips,p.expect]),vanished?[[100,20],[100,20],[100,20]]:[[100,23],[100,25],[90,20]]);
  assert.equal(m.get(expectLedgerKey(s.id)).settled.kind,vanished?'NO_CONTEST':'DECIDED');assert.equal(m.get(EXPECT_ACTIVE_KEY).id,s.id);
  if(result)assert.deepEqual(result,{winner:'black',reason});
 }
 assert.equal(captureExpectFinish(state,{}, {},3000).finish.reason,'room_expired');
 const cpu={...state,kind:'CPU'};assert.equal(captureExpectFinish(cpu,{}, {},3000),cpu);
});
test('pending historic settlement retry restores recoverable points without replacing active match',async()=>{
 const {settleExpectTransaction,retryExpectPending,EXPECT_PENDING_KEY,EXPECT_ACTIVE_KEY,expectLedgerKey}=await import('./arena-expect.mjs');
 const r=stake(make(),player('c'),'CHIP',10,'white'),state={...r.state,transactional:true,finish:{result:{winner:'white',reason:'王冠3'},finishedAt:3000}};
 const m=new Map(),tx={get:async k=>structuredClone(m.get(k)),put:async(k,v)=>m.set(k,structuredClone(v))},owners=[player('white'),player('black')];
 const failed=await settleExpectTransaction(tx,state,owners);assert.equal(failed.state.pendingReason,'missing_account');assert.deepEqual(m.get(EXPECT_PENDING_KEY),[state.id]);
 await tx.put(EXPECT_ACTIVE_KEY,{id:'new-match'});
 const restored=[...owners,r.player],paid=await retryExpectPending(tx,restored,'new-match',60000);
 assert.deepEqual(paid.map(p=>[p.chips,p.expect]),[[100,25],[100,23],[100,30]]);
 assert.deepEqual(m.get(EXPECT_PENDING_KEY),[]);assert.equal(m.get(EXPECT_ACTIVE_KEY).id,'new-match');
 assert.ok(m.get(expectLedgerKey(state.id)).settled);assert.equal(m.get(expectLedgerKey(state.id)).pendingReason,undefined);
 assert.deepEqual(await retryExpectPending(tx,paid,'new-match',120000),paid);
});

test('all official normal victory reasons settle for both human and CPU matches, even before five minutes',()=>{
 for(const reason of ['平行線','時間切れ','3回タイムアウト']){
  const r=stake(make(),player('c'),'CHIP',10,'black');const players=[player('white'),player('black'),r.player];
  const human=settleHumanExpect(r.state,players,{winner:'black',reason},3000);assert.ok(human.ok);assert.deepEqual(human.players.map(p=>[p.chips,p.expect]),[[100,23],[100,25],[100,30]]);
  const cpu=settleCpuExpect({...r.state,kind:'CPU'},players,{kind:'DECIDED',winner:'black',reason,finishedAt:3000});assert.ok(cpu.ok);assert.deepEqual(cpu.players.map(p=>[p.chips,p.expect]),[[100,20],[100,25],[100,30]]);
 }
});

test('confirmed deleted account does not block rewards for remaining players, unknown missing account still does',async()=>{
 const {markDeletedExpectAccount,settleExpectTransaction,EXPECT_ACTIVE_KEY,EXPECT_PENDING_KEY,expectLedgerKey}=await import('./arena-expect.mjs');
 let state={...make(),transactional:true};const participants=[player('white'),player('black')];
 const gone=stake(state,player('gone'),'CHIP',10,'white');state=gone.state;const stay=stake(state,player('stay'),'CHIP',5,'white');state={...stay.state,finish:{result:{winner:'white',reason:'王冠3'},finishedAt:3000}};
 const m=new Map(),tx={get:async k=>structuredClone(m.get(k)),put:async(k,v)=>m.set(k,structuredClone(v))};
 await tx.put(EXPECT_ACTIVE_KEY,state);await tx.put(expectLedgerKey(state.id),state);
 const players=[...participants,stay.player];
 const failed=await settleExpectTransaction(tx,state,players);assert.equal(failed.state.pendingReason,'missing_account');
 assert.deepEqual(m.get(EXPECT_PENDING_KEY),[state.id]);
 await markDeletedExpectAccount(tx,'gone');
 const recovered=await settleExpectTransaction(tx,await tx.get(EXPECT_ACTIVE_KEY),players,{retry:true});
 assert.equal(recovered.state.settled.kind,'DECIDED');assert.deepEqual(recovered.players.map(p=>[p.id,p.chips,p.expect]),[['white',100,25],['black',100,23],['stay',100,25]]);
 assert.deepEqual(m.get(EXPECT_PENDING_KEY),[]);
 assert.equal(recovered.state.settled.credits.some(c=>c.playerId==='gone'),false);
 assert.deepEqual((await settleExpectTransaction(tx,recovered.state,recovered.players)).players,recovered.players);
});
