import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {createCpuWatch,ARENA_NAME,ARENA_TAGLINE} from './arena-watch.mjs';
import {gamerWorkerSource} from './friend-gamer-worker-source.mjs';
import {legal} from './friend-battle.mjs';
const units=['KING','KNIGHT','EMPEROR'];
const cfg=(unit,difficulty='NORMAL',level=1,evidence=[])=>({unit,difficulty,level,evidence});
test('all nine unit pairings use the normal board, two cores, four soldiers, four majors on each side',()=>{
 for(const w of units)for(const b of units){
  const match=createCpuWatch({white:cfg(w),black:cfg(b),seed:42});
  const s=match.view();assert.deepEqual(s.units,{white:w,black:b});assert.equal(s.turn,'white');assert.equal(s.cells.length,35);
  for(const side of ['white','black']){
   const p=s.cells.flat().filter(p=>p.side===side);assert.equal(p.length,10);assert.equal(p.filter(p=>p.k==='core_2').length,2);assert.equal(p.filter(p=>p.k==='soldier').length,4);
  }
  s.cells.length=0;assert.equal(match.view().cells.length,35);
 }
 assert.equal(ARENA_NAME,'EXPECT Z ARENA');assert.equal(ARENA_TAGLINE,'勝敗を予想しろ！');
});
test('two actual NORMAL/HARD policies play to official termination using legal moves only',async()=>{
 for(const [white,black] of [[cfg('KING'),cfg('KNIGHT','HARD')],[cfg('EMPEROR','HARD'),cfg('KING')]]){
  const m=createCpuWatch({white,black,seed:123});
  let state=m.view();
  for(let i=0;i<60&&!state.result;i++){
   const before=state;state=await m.step();
   assert.equal(state.revision,before.revision+1);
   const {side,revision,...command}=state.lastAction;
   assert.equal(side,before.turn);assert.equal(revision,state.revision);
   assert.ok(legal(before).some(x=>JSON.stringify(x)===JSON.stringify(command)));
  }
  assert.ok(state.result);assert.deepEqual(await m.step(),state);
 }
});
test('existing real GAMER worker runs independently for both sides with their own evidence',async()=>{
 const messages=[];const self={postMessage:m=>messages.push(m)};vm.runInNewContext(gamerWorkerSource,{self});
 const calls=[];
 const search=async(position,options)=>{
  calls.push(structuredClone(options));self.onmessage({data:{id:calls.length,position,level:options.level,evidence:options.evidence,variety:false}});
  const reply=messages.pop();assert.equal(reply.error,undefined);return reply.result.move;
 };
 const whiteEvidence=[['h:0000000000000001',1]],blackEvidence=[['h:0000000000000002',2]];
 const m=createCpuWatch({white:cfg('KING','GAMER',1,whiteEvidence),black:cfg('EMPEROR','GAMER',1,blackEvidence),seed:9,search});
 whiteEvidence[0][1]=4;
 await m.step();const s=await m.step();assert.equal(s.revision,2);
 assert.deepEqual(calls,[{level:1,evidence:[['h:0000000000000001',1]],side:'white'},{level:1,evidence:blackEvidence,side:'black'}]);
});
test('pending search cannot mutate cancelled match or overlap; illegal moves rejected',async()=>{
 let finish;const m=createCpuWatch({white:cfg('KING','GAMER',5),black:cfg('KNIGHT'),search:()=>new Promise(r=>finish=r)});
 const s=m.view(),pending=m.step();await assert.rejects(m.step(),/watch_busy/);m.cancel();finish(legal(s)[0]);assert.deepEqual(await pending,s);assert.deepEqual(await m.step(),s);
 const bad=createCpuWatch({white:cfg('KING','GAMER',5),black:cfg('KNIGHT'),search:async()=>({kind:'resign'})});
 await assert.rejects(bad.step(),/invalid_watch_move/);assert.equal(bad.view().revision,0);
});

test('server Lv5 adapter matches exact browser search and measures legal moves without weakening the level',async()=>{
 const {chooseArenaGamerMove}=await import('./arena-gamer-search.mjs');
 const {gamerSearchSource}=await import('./friend-gamer-worker-source.mjs');
 const {readFileSync}=await import('node:fs');
 const {createCpuWatch}=await import('./arena-watch.mjs');
 const {legal}=await import('./friend-battle.mjs');
 const {performance}=await import('node:perf_hooks');
 const {runInNewContext}=await import('node:vm');
 const source=readFileSync(new URL('./arena-gamer-search.mjs',import.meta.url),'utf8');
 assert.ok(source.includes(gamerSearchSource),'server and browser search must remain identical');
 const messages=[],self={postMessage:m=>messages.push(m)};
 runInNewContext(gamerWorkerSource,{self});
 const samples=[];
 for(const [white,black] of [['KING','KNIGHT'],['KNIGHT','EMPEROR'],['EMPEROR','KING']]){
  const match=createCpuWatch({white:cfg(white),black:cfg(black),seed:23});
  const position=match.view(),entry={version:1,unit:white,level:5,evidence:[]},before=JSON.stringify(position);
  const t=performance.now(),cpu=process.cpuUsage(),result=chooseArenaGamerMove(position,entry),used=process.cpuUsage(cpu);
  samples.push({white,black,wallMs:Math.round(performance.now()-t),cpuMs:Math.round((used.user+used.system)/1000),nodes:result.nodes,depth:result.completedDepth});
  assert.ok(legal(position).some(m=>JSON.stringify(m)===JSON.stringify(result.move)));
  assert.equal(JSON.stringify(position),before);
  assert.throws(()=>chooseArenaGamerMove(position,{...entry,level:4}),/invalid_arena_search/);
  assert.throws(()=>chooseArenaGamerMove(position,{...entry,unit:black}),/invalid_arena_search/);
  if(samples.length===1){self.onmessage({data:{id:1,position,level:5,evidence:entry.evidence,variety:false}});const reply=messages.pop();assert.equal(reply.error,undefined);assert.deepEqual(result,JSON.parse(JSON.stringify(reply.result)));}
 }
 console.log('ARENA_LV5_BENCH '+JSON.stringify(samples));
});

test('authoritative CPU lifecycle locks frozen Lv5 pair, job token and revision, then rejects stale completion',async()=>{
 const {newArenaCpuMatch,claimArenaCpuTurn,finishArenaCpuTurn,arenaCpuBoard,CPU_ARENA_OPEN_MS,CPU_ARENA_GAP_MS}=await import('./arena-cpu-match.mjs');
 const now=1000000,id='00000000-0000-0000-0000-000000000001',token='00000000-0000-0000-0000-000000000002',other='00000000-0000-0000-0000-000000000003';
 const make=(owner,unit)=>({owner,entry:{version:1,unit,level:5,evidence:[['h:0000000000000001',2]]}});
 const pair={white:make('owner-white','KING'),black:make('owner-black','KNIGHT')};
 const match=newArenaCpuMatch({id,pair,now,seed:23});
 pair.white.entry.evidence[0][1]=4;assert.equal(match.owners.white.entry.evidence[0][1],2);
 assert.throws(()=>newArenaCpuMatch({id,pair:{white:pair.white,black:pair.white},now,seed:23}),/same_cpu_owner/);
 assert.throws(()=>newArenaCpuMatch({id,pair:{white:{...pair.white,entry:{...pair.white.entry,level:4}},black:pair.black},now,seed:23}),/invalid_cpu_pair/);
 assert.equal(claimArenaCpuTurn(match,now,token).request,undefined);
 const claimed=claimArenaCpuTurn(match,now+CPU_ARENA_OPEN_MS,token);assert.equal(claimed.request.entry.level,5);assert.equal(claimed.request.entry.unit,'KING');
 assert.equal(claimArenaCpuTurn(claimed.match,now+CPU_ARENA_OPEN_MS,other).request,undefined);
 const move=legal(match.battle)[0],at=now+CPU_ARENA_OPEN_MS+1000;
 assert.equal(finishArenaCpuTurn(claimed.match,other,move,at).accepted,false);
 const completed=finishArenaCpuTurn(claimed.match,token,move,at);assert.equal(completed.accepted,true);assert.equal(completed.match.battle.revision,1);assert.equal(completed.match.battle.turn,'black');
 assert.equal(finishArenaCpuTurn(completed.match,token,move,at).accepted,false);
 const next=claimArenaCpuTurn(completed.match,at+CPU_ARENA_GAP_MS,other);assert.equal(next.request.entry.unit,'KNIGHT');
 assert.doesNotMatch(JSON.stringify(arenaCpuBoard(next.match)),/owner-white|owner-black|evidence|token/);
});
test('CPU lifecycle reaches terminal board only by legal moves, failed and timed-out search cancels without invented winner',async()=>{
 const {newArenaCpuMatch,claimArenaCpuTurn,finishArenaCpuTurn,failArenaCpuTurn,CPU_ARENA_OPEN_MS,CPU_ARENA_GAP_MS}=await import('./arena-cpu-match.mjs');
 const now=1000000,id='00000000-0000-0000-0000-000000000001',token='00000000-0000-0000-0000-000000000002';
 const pair={white:{owner:'a',entry:{version:1,unit:'KING',level:5,evidence:[]}},black:{owner:'b',entry:{version:1,unit:'KNIGHT',level:5,evidence:[]}}};
 const match=newArenaCpuMatch({id,pair,now,seed:23}),at=now+CPU_ARENA_OPEN_MS,claimed=claimArenaCpuTurn(match,at,token);
 assert.equal(failArenaCpuTurn(claimed.match,token,at).finish.winner,null);
 assert.equal(finishArenaCpuTurn(claimed.match,token,{kind:'resign'},at).match.finish.kind,'NO_CONTEST');
 assert.equal(claimArenaCpuTurn(claimed.match,claimed.match.job.expiresAt,token).match.finish.reason,'cpu_search_timeout');
 let current=match;
 for(let i=0;i<60&&!current.finish;i++){
  const t=current.nextAt,job=claimArenaCpuTurn(current,t,token);assert.ok(job.request);
  const actions=legal(current.battle);const result=finishArenaCpuTurn(job.match,token,actions[0],t+1000);assert.ok(result.accepted);current=result.match;
 }
 assert.ok(current.finish);assert.equal(current.job,null);assert.equal(current.nextAt,null);assert.equal(current.finish.winner,current.battle.result.winner);
});

test('CPU scheduler reserves shared slot once, honors online eligibility and budget, and retains terminal liabilities',async()=>{
 const {tryScheduleArenaCpu,claimStoredArenaCpuTurn,completeStoredArenaCpuTurn,releaseSettledArenaCpu,settleStoredArenaCpu,CPU_MATCH_KEY,CPU_SCHEDULE_KEY,arenaCpuDue,CPU_DAILY_MATCH_LIMIT}=await import('./arena-cpu-scheduler.mjs');
 const {ARENA_SLOT_KEY,advanceArenaSlot}=await import('./arena-broadcast.mjs');
 const {arenaEntryConsentKey,arenaEntryUnitKey}=await import('./arena-entry.mjs');
 const now=1000000,id='00000000-0000-0000-0000-000000000011',token='00000000-0000-0000-0000-000000000012',other='00000000-0000-0000-0000-000000000013';
 const m=new Map(),tx={get:async k=>structuredClone(m.get(k)),put:async(k,v)=>m.set(k,structuredClone(v)),delete:async k=>m.delete(k)};
 const players=['a','b'].map(id=>({id,lastActive:now,gamerUnitClears:{KING:4}})),visits={a:{at:now},b:{at:now}};
 for(const p of players){if(p.id==='a')await tx.put(arenaEntryConsentKey(p.id),{enabled:false});await tx.put(arenaEntryUnitKey(p.id,'KING'),{entry:{version:1,unit:'KING',level:5,evidence:[['h:0000000000000001',1]]}})}
 const input={rooms:{},players,visits,now,id,seed:1,pressureCap:12,random:()=>0};
 const guest=(id,at=now)=>({id,guest:true,presenceConfirmed:true,lastActive:at});
 assert.equal((await tryScheduleArenaCpu(tx,input)).reason,'online_minimum');
 await tx.put('rear-line-guests-v1',[guest('g1'),guest('g2'),guest('g2'),guest('a'),guest('stale',now-300000),guest('future',now+1),{...guest('probe'),presenceConfirmed:false}]);
 assert.equal((await tryScheduleArenaCpu(tx,input)).reason,'online_minimum');
 assert.equal(m.has(CPU_SCHEDULE_KEY),false);assert.equal(m.has(CPU_MATCH_KEY),false);assert.equal(m.has(ARENA_SLOT_KEY),false);
 await tx.put('rear-line-guests-v1',[guest('g1'),guest('g2'),guest('g3')]);
 assert.equal((await tryScheduleArenaCpu(tx,{...input,pressureCap:3})).reason,'pressure');
 const started=await tryScheduleArenaCpu(tx,input);assert.equal(started.started,true);assert.equal(m.get(ARENA_SLOT_KEY).kind,'CPU');assert.equal(m.get(CPU_SCHEDULE_KEY).starts,1);
 assert.equal((await tryScheduleArenaCpu(tx,input)).reason,'occupied');
 assert.deepEqual(advanceArenaSlot({},now,new Set(),m.get(ARENA_SLOT_KEY)),m.get(ARENA_SLOT_KEY));
 assert.equal(await releaseSettledArenaCpu(tx,id,now),false);
 const due=arenaCpuDue(started.match),claimed=await claimStoredArenaCpuTurn(tx,due,token);assert.ok(claimed.request);assert.equal(m.get(CPU_MATCH_KEY).job.token,token);
 assert.equal((await claimStoredArenaCpuTurn(tx,due,other)).request,undefined);
 assert.equal((await completeStoredArenaCpuTurn(tx,id,other,{kind:'resign'},due+1)).accepted,false);
 const completed=await completeStoredArenaCpuTurn(tx,id,token,legal(claimed.request.position)[0],due+1);assert.equal(completed.accepted,true);assert.equal(completed.match.battle.revision,1);
 assert.equal((await completeStoredArenaCpuTurn(tx,id,token,legal(claimed.request.position)[0],due+1)).accepted,false);
 const nextDue=arenaCpuDue(completed.match);await claimStoredArenaCpuTurn(tx,nextDue,other);
 await completeStoredArenaCpuTurn(tx,id,other,null,nextDue+1);assert.equal(m.get(CPU_MATCH_KEY).finish.kind,'NO_CONTEST');assert.equal(m.get(ARENA_SLOT_KEY).id,id);
 // Settlement commits the ledger before the terminal reservation is released.
 await tx.put('players-v2',players);assert.equal((await settleStoredArenaCpu(tx,'players-v2',nextDue+2)).settled,true);assert.equal(m.has(CPU_MATCH_KEY),false);assert.equal(m.get(ARENA_SLOT_KEY),null);
 assert.equal((await tryScheduleArenaCpu(tx,{...input,now:nextDue+3})).reason,'cooldown');
 await tx.put(CPU_SCHEDULE_KEY,{day:0,starts:CPU_DAILY_MATCH_LIMIT,nextCheckAt:0,previousPair:[]});
 assert.equal((await tryScheduleArenaCpu(tx,{...input,now:nextDue+3})).reason,'daily_limit');
});

test('CPU stored settlement commits rewards and refunds before releasing shared slot',async()=>{
 const {tryScheduleArenaCpu,claimStoredArenaCpuTurn,completeStoredArenaCpuTurn,settleStoredArenaCpu,CPU_MATCH_KEY,arenaCpuDue}=await import('./arena-cpu-scheduler.mjs');
 const {ARENA_SLOT_KEY}=await import('./arena-broadcast.mjs');
 const {arenaEntryConsentKey,arenaEntryUnitKey}=await import('./arena-entry.mjs');
 const {EXPECT_ACTIVE_KEY,expectLedgerKey,openExpectIntro,commitExpectStake}=await import('./arena-expect.mjs');
 const now=1000000,id='00000000-0000-0000-0000-000000000021',token='00000000-0000-0000-0000-000000000022',pk='players-v2';
 const make=()=>new Map(),run=async cancel=>{
  const m=make(),tx={get:async k=>structuredClone(m.get(k)),put:async(k,v)=>m.set(k,structuredClone(v)),delete:async k=>m.delete(k)};
  const players=['a','b','c'].map(id=>({id,lastActive:now,gamerUnitClears:{KING:id==='c'?0:4},chips:10,expect:0}));
  await tx.put(pk,players);
  for(const p of players.slice(0,2)){await tx.put(arenaEntryConsentKey(p.id),{enabled:true});await tx.put(arenaEntryUnitKey(p.id,'KING'),{entry:{version:1,unit:'KING',level:5,evidence:[['h:0000000000000001',1]]}})}
  await tx.put('rear-line-guests-v1',['g1','g2','g3'].map(id=>({id,guest:true,presenceConfirmed:true,lastActive:now})));
  const started=await tryScheduleArenaCpu(tx,{rooms:{},players,visits:{a:{at:now},b:{at:now}},now,id,seed:1,pressureCap:12,random:()=>0});assert.ok(started.started);
  let ledger=await tx.get(EXPECT_ACTIVE_KEY);assert.equal(ledger.kind,'CPU');assert.equal(openExpectIntro(ledger,players[0],now).eligible,false);
  ledger=openExpectIntro(ledger,players[2],now).state;
  const r=await commitExpectStake(tx,pk,players,ledger,players[2],{currency:'CHIP',amount:5,side:'white'},now);assert.ok(r.ok);assert.equal(m.get(pk)[2].chips,5);
  assert.equal((await settleStoredArenaCpu(tx,pk,now)).settled,false);
  if(cancel){
   const due=arenaCpuDue(started.match);await claimStoredArenaCpuTurn(tx,due,token);await completeStoredArenaCpuTurn(tx,id,token,null,due+1);
  }else{
   // Isolated terminal fixture verifies accounting, not the search result.
   await tx.put(CPU_MATCH_KEY,{...started.match,finish:{kind:'DECIDED',winner:'white',reason:'王冠3',finishedAt:now+40000}});
  }
  const settled=await settleStoredArenaCpu(tx,pk,now+40001);assert.ok(settled.settled);
  assert.equal(m.get(ARENA_SLOT_KEY),null);assert.equal(m.has(CPU_MATCH_KEY),false);assert.ok(m.get(expectLedgerKey(id)).settled);
  assert.deepEqual(m.get(pk).map(p=>[p.chips,p.expect]),cancel?[[10,0],[10,0],[10,0]]:[[10,5],[10,0],[10,5]]);
  assert.equal((await settleStoredArenaCpu(tx,pk,now+40002)).settled,false);
  assert.deepEqual(m.get(pk).map(p=>[p.chips,p.expect]),cancel?[[10,0],[10,0],[10,0]]:[[10,5],[10,0],[10,5]]);
 };
 await run(true);await run(false);
});

test('CPU public projections use normal board and profile schema without private owner or learning data',async()=>{
 const {newArenaCpuMatch}=await import('./arena-cpu-match.mjs');
 const {arenaCpuInfo,arenaCpuProfiles,arenaCpuSnapshot}=await import('./arena-broadcast.mjs');
 const id='00000000-0000-0000-0000-000000000031',now=1000000;
 const make=(owner,unit)=>({owner,entry:{version:1,unit,level:5,evidence:[['h:0000000000000001',2]]}});
 const match=newArenaCpuMatch({id,pair:{white:make('private-a','KING'),black:make('private-b','KNIGHT')},now,seed:1});
 const profiles=arenaCpuProfiles(match,[{id:'private-a',name:'A'},{id:'private-b',name:'B'}]),snapshot=arenaCpuSnapshot(match,now);
 assert.deepEqual(arenaCpuInfo(match),{active:true,id,kind:'CPU'});
 assert.equal(profiles.white.name,'A');assert.equal(profiles.black.unit,'KNIGHT');
 assert.deepEqual(Object.keys(profiles.white).sort(),['background','comment','icon','name','qa','unit']);
 assert.equal(snapshot.cells.length,35);assert.equal(snapshot.revision,0);assert.equal(snapshot.id,id);
 assert.doesNotMatch(JSON.stringify({profiles,snapshot}),/private-a|private-b|evidence|h:0000000000000001/);
 const cancelled={...match,finish:{kind:'NO_CONTEST',winner:null}};
 assert.equal(arenaCpuSnapshot(cancelled,now),null);assert.deepEqual(arenaCpuInfo(cancelled),{active:false});
});

test('CPU recoverable settlement releases only after debt is durable; old debt retries without replacing a new match',async()=>{
 const {tryScheduleArenaCpu,settleStoredArenaCpu,CPU_MATCH_KEY,releaseSettledArenaCpu}=await import('./arena-cpu-scheduler.mjs');
 const {ARENA_SLOT_KEY}=await import('./arena-broadcast.mjs');
 const {arenaEntryConsentKey,arenaEntryUnitKey}=await import('./arena-entry.mjs');
 const {EXPECT_ACTIVE_KEY,EXPECT_PENDING_KEY,expectLedgerKey,retryExpectPending}=await import('./arena-expect.mjs');
 const now=1000000,id='00000000-0000-0000-0000-000000000041',pk='players-v2';
 for(const reason of ['missing_account','balance_limit']){
  const m=new Map(),tx={get:async k=>structuredClone(m.get(k)),put:async(k,v)=>m.set(k,structuredClone(v)),delete:async k=>m.delete(k)};
  const players=['a','b'].map(id=>({id,lastActive:now,gamerUnitClears:{KING:4},chips:10,expect:0}));
  for(const p of players){await tx.put(arenaEntryConsentKey(p.id),{enabled:true});await tx.put(arenaEntryUnitKey(p.id,'KING'),{entry:{version:1,unit:'KING',level:5,evidence:[['h:0000000000000001',1]]}})}
  await tx.put('rear-line-guests-v1',['g1','g2','g3'].map(id=>({id,guest:true,presenceConfirmed:true,lastActive:now})));
  const started=await tryScheduleArenaCpu(tx,{rooms:{},players,visits:{a:{at:now},b:{at:now}},now,id,seed:1,pressureCap:12,random:()=>0});assert.ok(started.started);
  await tx.put(CPU_MATCH_KEY,{...started.match,finish:{kind:'DECIDED',winner:'white',reason:'王冠3',finishedAt:now+40000}});
  assert.equal(await releaseSettledArenaCpu(tx,id,now,{deferred:true}),false);
  const blocked=reason==='missing_account'?[players[1]]:[{...players[0],expect:Number.MAX_SAFE_INTEGER},players[1]];
  await tx.put(pk,blocked);
  const failed=await settleStoredArenaCpu(tx,pk,now+40001);
  assert.equal(failed.reason,reason);assert.equal(failed.deferred,true);assert.equal(failed.settled,false);
  assert.equal(m.get(ARENA_SLOT_KEY),null);assert.equal(m.has(CPU_MATCH_KEY),false);assert.equal(m.get(EXPECT_ACTIVE_KEY).pendingReason,reason);
  assert.deepEqual(m.get(EXPECT_PENDING_KEY),[id]);assert.equal(m.get(expectLedgerKey(id)).pendingReason,reason);assert.deepEqual(m.get(pk),blocked);
  assert.equal((await settleStoredArenaCpu(tx,pk,now+40002)).settled,false);
  if(reason==='missing_account')await tx.put(EXPECT_ACTIVE_KEY,{id:'new-match'});
  const activeId=reason==='missing_account'?'new-match':id;
  const paid=await retryExpectPending(tx,players,activeId,now+100002);
  assert.deepEqual(paid.map(p=>p.expect),[5,0]);assert.deepEqual(m.get(EXPECT_PENDING_KEY),[]);assert.ok(m.get(expectLedgerKey(id)).settled);
  assert.equal(m.get(EXPECT_ACTIVE_KEY).id,activeId);
  if(reason==='balance_limit')assert.ok(m.get(EXPECT_ACTIVE_KEY).settled);
  assert.deepEqual(await retryExpectPending(tx,paid,activeId,now+200002),paid);
 }
});

