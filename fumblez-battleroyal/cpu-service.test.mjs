import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {cpuRequest,cpuRunKey,suspendCpuForPvp,cpuDifficulty} from './cpu-service.mjs';import {CPU_RANK_KEY,cpuRanking,CHALLENGE_RANK_KEY,bossTripleUnlockKey,bossTripleUnlocked} from './ranking.mjs';
const cards=JSON.parse(readFileSync(new URL('./cards.json',import.meta.url),'utf8'));
const draft={machine:'将',pilot:'bull',counts:[3,3,3],formCounts:[3,3,3]};
function fixture(christmasEvent=false){const data=new Map([['players',[{id:'a',name:'Alice',chips:0},{id:'b',name:'Bob',chips:0}]]]);const tx={get:async k=>structuredClone(data.get(k)),put:async(k,v)=>{data.set(k,structuredClone(v));},delete:async k=>data.delete(k)};let serial=0;return {data,tx,req:(input,now)=>cpuRequest(tx,{id:'a'},input,now,{cards,allowedPilots:['bull'],playerKey:'players',random:()=>0.4,newId:()=> 'm'+ ++serial,christmasEvent})};}
test('server result advances run, records rank and pays once',async()=>{const {req,data,tx}=fixture();await req({mode:'start',draft},0);const r=data.get(cpuRunKey('a'));r.match.state.battle.winner='a';r.match.state.window=null;data.set(cpuRunKey('a'),r);for(let i=0;i<3;i++)assert.equal((await req({mode:'read'},i+1)).body.run.wins,1);assert.equal(data.get('players')[0].chips,2);assert.equal(data.get(CPU_RANK_KEY).a.wins,1);assert.equal((await cpuRanking(tx,data.get('players'),'a')).top[0].name,'Alice');});
test('PvP membership freezes CPU deadline and resumes same match',async()=>{const {req,tx,data}=fixture();const a=await req({mode:'start',draft},0);await suspendCpuForPvp(tx,'a',1000);await tx.put('br:v1:member:a','pvp1');assert.equal((await req({mode:'read'},5000)).body.suspended,true);await tx.delete('br:v1:member:a');const b=await req({mode:'read'},10000);assert.equal(b.body.matchId,a.body.matchId);assert.equal(b.body.match.window.deadline,a.body.match.window.deadline+9000);assert.equal(data.get(cpuRunKey('a')).suspendedAt,null);});

test('loss can retry at two players or end without a paused run',async()=>{const {req,data}=fixture();let start=await req({mode:'start',draft},0);const loss=async(now)=>{const r=data.get(cpuRunKey('a'));r.match.state.battle.winner=r.match.state.battle.ring.find(id=>id!=='a');r.match.state.window=null;data.set(cpuRunKey('a'),r);return (await req({mode:'read'},now)).body;};let lost=await loss(1);assert.equal(lost.last.won,false);assert.equal(lost.paused,false);const retry=await req({mode:'next',matchId:start.body.matchId},2);assert.equal(retry.body.match.ring.length,2);assert.ok(retry.body.match.window);lost=await loss(3);assert.equal(lost.last.won,false);const end=await req({mode:'end'},4);assert.equal(end.body.match,null);assert.equal(data.has(cpuRunKey('a')),false);assert.equal((await req({mode:'read'},5)).body.match,null);assert.equal(data.get('players')[0].chips,0);});

test('Golden Time CPU loss pays once, late finish allowed, no payout on abandoned run or disabled flag',async()=>{const start=Date.parse('2026-12-21T22:59:00+09:00');for(const enabled of [true,false]){const {req,data}=fixture(enabled);await req({mode:'start',draft},start);const key=cpuRunKey('a');let r=data.get(key);r.match.state.battle.winner=r.match.state.battle.ring.find(id=>id!=='a');r.match.state.window=null;data.set(key,r);const settled=await req({mode:'read'},start+120000);assert.equal(settled.body.last.won,false);assert.equal(settled.body.last.goldenReward,enabled?5:undefined);assert.equal(data.get('players')[0].chips,enabled?5:0);await req({mode:'read'},start+120001);assert.equal(data.get('players')[0].chips,enabled?5:0);}const {req,data}=fixture(true);await req({mode:'start',draft},start);await req({mode:'end'},start+1000);assert.equal(data.get('players')[0].chips,0);});

test('Golden Time interrupted streak match cannot earn bonus after resuming',async()=>{const start=Date.parse('2026-12-21T19:00:00+09:00');for(const interrupt of ['pause','pvp']){const {req,tx,data}=fixture(true);await req({mode:'start',draft},start);if(interrupt==='pause'){await req({mode:'pause'},start+1000);await req({mode:'resume'},start+2000)}else{await suspendCpuForPvp(tx,'a',start+1000);await req({mode:'read'},start+2000)}const r=data.get(cpuRunKey('a'));r.match.state.battle.winner=r.match.state.battle.ring.find(id=>id!=='a');r.match.state.window=null;data.set(cpuRunKey('a'),r);const settled=await req({mode:'read'},start+3000);assert.equal(settled.body.last.goldenReward,undefined);assert.equal(data.get('players')[0].chips,0);}});

test('Golden Time CPU victory pays normal win and exactly five extra once, receipt survives next match',async()=>{const start=Date.parse('2026-12-21T21:00:00+09:00'),{req,data}=fixture(true);const a=await req({mode:'start',draft},start);const r=data.get(cpuRunKey('a'));r.match.state.battle.winner='a';r.match.state.window=null;data.set(cpuRunKey('a'),r);const b=await req({mode:'read'},start+1000);assert.equal(b.body.last.goldenReward,5);assert.equal(data.get('players')[0].chips,7);const next=await req({mode:'next',matchId:a.body.matchId},start+2000);assert.equal(next.body.last.goldenReward,5);assert.equal(data.get('players')[0].chips,7);});

test('decided CPU battle pays even when end is pressed before final animation finishes',async()=>{
 const start=Date.parse('2026-12-23T20:00:00+09:00');
 for(const won of [true,false]){
  const {req,data}=fixture(true);await req({mode:'start',draft},start);
  const key=cpuRunKey('a'),r=data.get(key);r.match.state.battle.winner=won?'a':r.match.state.battle.ring.find(id=>id!=='a');r.match.state.window={kind:'result',deadline:start+10000};data.set(key,r);
  const result=await req({mode:'end'},start+2000);assert.equal(result.body.last.goldenReward,5);assert.equal(data.get('players')[0].chips,won?7:5);
  await req({mode:'end'},start+3000);assert.equal(data.get('players')[0].chips,won?7:5);
 }
});
test('pausing or freezing after winner is decided preserves earned seasonal eligibility',async()=>{
 const start=Date.parse('2026-12-23T20:00:00+09:00');
 for(const kind of ['pause','pvp']){
  const {req,data,tx}=fixture(true);await req({mode:'start',draft},start);
  const key=cpuRunKey('a'),r=data.get(key);r.match.state.battle.winner='a';r.match.state.window={kind:'result',openedAt:start,deadline:start+10000,options:{},inputs:{}};data.set(key,r);
  if(kind==='pause'){await req({mode:'pause'},start+1000);await req({mode:'resume'},start+2000);}else{await suspendCpuForPvp(tx,'a',start+1000);}
  assert.equal(data.get(key).match.goldenStartedAt,start);
  await req({mode:'end'},start+3000);assert.equal(data.get('players')[0].chips,7);
 }
});

import {starterDeck} from './pilot-deck.mjs';
test('preview CPU difficulty cycles with wins and resets on defeat or a new run',async()=>{
 const {data,tx}=fixture(),draftWithDeck={...draft,deck:starterDeck(cards)},allowedPilots=cards.pilots.filter(p=>!p.chipPrice).map(p=>p.id);let serial=0,now=0;
 const req=(id,input,preview=true)=>cpuRequest(tx,{id},input,++now,{cards,allowedPilots,playerKey:'players',random:()=>.4,newId:()=> 'preview'+ ++serial,speedFlowEnabled:preview});
 const start=async(id,preview=true)=>{const a=await req(id,{mode:'start',draft:draftWithDeck},preview);assert.equal(a.status,200);return a.body;};
 const settle=async(won)=>{const state=data.get(cpuRunKey('a'));state.match.state.battle.winner=won?'a':state.match.state.battle.ring.find(id=>id!=='a');state.match.state.window=null;data.set(cpuRunKey('a'),state);const a=await req('a',{mode:'read'}),b=await req('a',{mode:'read'});assert.equal(a.body.run.wins,b.body.run.wins);return b.body;};
 let a=await start('a');
 for(let i=0;i<21;i++){
  const expected=i<10||i===20?'NORMAL':i<15?'HARD':'GAMER';
  assert.equal(cpuDifficulty(i),expected);assert.equal(a.match.cpuDifficulty,expected);assert.equal(a.run.wins,i);
  const state=data.get(cpuRunKey('a'));assert.equal(state.match.state.instantChoices,true);assert.equal(state.match.state.speedReroll,true);
  const b=await settle(true);assert.equal(b.run.wins,i+1);
  a=(await req('a',{mode:'next',matchId:a.matchId})).body;
 }
 assert.equal(a.match.cpuDifficulty,'NORMAL');
 // Simulate a defeat in each of the three difficulty bands using valid streak states.
 for(const wins of [0,10,15,19,25]){
  const r=data.get(cpuRunKey('a'));r.run.wins=wins;r.match.state.cpuDifficulty=cpuDifficulty(wins);data.set(cpuRunKey('a'),r);
  const b=await settle(false);assert.equal(b.run.wins,0);
  a=(await req('a',{mode:'next',matchId:a.matchId})).body;assert.equal(a.match.cpuDifficulty,'NORMAL');assert.equal(a.match.ring.length,2);
 }
 await req('a',{mode:'end'});assert.equal((await start('a')).match.cpuDifficulty,'NORMAL');
 const b=await start('b',false);assert.equal(b.match.cpuDifficulty,undefined);
});

test('survival CPU loss can be watched or ended without starting another match or paying winner reward',async()=>{const {data,tx}=fixture(),draftWithDeck={...draft,deck:starterDeck(cards)},allowedPilots=cards.pilots.filter(p=>!p.chipPrice).map(p=>p.id);let serial=0;const req=(input,now)=>cpuRequest(tx,{id:'a'},input,now,{cards,allowedPilots,playerKey:'players',random:()=>.4,newId:()=> 'survival'+ ++serial,threePlayerEnabled:true});const started=(await req({mode:'start',draft:draftWithDeck},0)).body;assert.equal(started.match.survivalRules,true);const k=cpuRunKey('a'),r=data.get(k);r.match.state.battle.players.a.hp=0;r.match.state.battle.eliminated=['a'];data.set(k,r);const watched=(await req({mode:'read'},1)).body;assert.equal(watched.match.winner,null);assert.equal(watched.match.players.a.hp,0);assert.ok(watched.match.window);const ended=(await req({mode:'end'},2)).body;assert.equal(ended.match,null);assert.equal(ended.run.wins,0);assert.equal(data.has(k),false);assert.equal(data.get('players')[0].chips,0);});

test('challenge retries directly or pauses to edit, retaining stage and count',async()=>{
 const {data,tx}=fixture(),allowedPilots=cards.pilots.map(p=>p.id);let now=0,serial=0;
 const req=input=>cpuRequest(tx,{id:'a'},input,++now,{cards,allowedPilots,playerKey:'players',random:()=>.4,newId:()=> 'challenge'+ ++serial,threePlayerEnabled:true,challengeEnabled:true});
 const d={...draft,deck:starterDeck(cards)},key=cpuRunKey('a');
 let active=(await req({mode:'start',draft:d})).body;
 const settle=async won=>{const r=data.get(key);r.match.state.battle.winner=won?'a':r.match.state.battle.ring.find(id=>id!=='a');r.match.state.window=null;data.set(key,r);return (await req({mode:'read'})).body;};
 assert.equal(active.stage,1);assert.equal(active.match.challengeStage,1);
 await settle(true);active=(await req({mode:'next',matchId:active.matchId})).body;assert.equal(active.stage,2);
 let loss=await settle(false);assert.equal(loss.challenge.awaitingContinue,true);
 const previous=active.matchId;
 active=(await req({mode:'continue',matchId:previous})).body;
 assert.equal(active.stage,2);assert.equal(active.challenge.continues,1);assert.deepEqual(active.draft,d);assert.notEqual(active.matchId,previous);
 assert.equal((await req({mode:'continue',matchId:previous})).status,409);
 loss=await settle(false);assert.equal(loss.challenge.continues,1);
 const edit=(await req({mode:'pause'})).body;
 assert.equal(edit.match,null);assert.equal(edit.draft,null);assert.equal(edit.challenge.stage,2);assert.equal(edit.challenge.continues,2);
 await req({mode:'pause'});assert.equal((await req({mode:'read'})).body.challenge.continues,2);
 const changed={...d,machine:'士',pilot:'ray'};
 active=(await req({mode:'start',draft:changed})).body;
 assert.equal(active.stage,2);assert.deepEqual(active.draft,changed);
 for(let stage=2;stage<=11;stage++){
  assert.equal(active.stage,stage);
  const result=await settle(true);
  if(stage<11){assert.equal(result.challenge.finished,false);active=(await req({mode:'next',matchId:active.matchId})).body;}
  else{assert.equal(result.challenge.finished,true);assert.equal(result.challenge.continues,2);}
 }
 assert.equal((await req({mode:'next',matchId:active.matchId})).status,409);
 const rank=(await req({mode:'ranking'})).body;assert.equal(rank.challenge,true);assert.equal(rank.top.length,1);assert.equal(rank.top[0].continues,2);assert.equal(rank.own,null);
 assert.equal(data.has(CPU_RANK_KEY),false);
});

test('challenge pause unlocks only after actual elimination, including result animations and older paused losses',async()=>{
 for(const kind of ['living','early','winner','old-paused']){
  const {data,tx}=fixture();let serial=0,now=0;
  const req=input=>cpuRequest(tx,{id:'a'},input,++now,{cards,allowedPilots:cards.pilots.map(p=>p.id),playerKey:'players',random:()=>.4,newId:()=> 'pause'+ ++serial,threePlayerEnabled:true,challengeEnabled:true});
  const d={...draft,deck:starterDeck(cards)},key=cpuRunKey('a');
  const initial=(await req({mode:'start',draft:d})).body,r=data.get(key),b=r.match.state.battle;
  if(kind!=='living'){b.players.a.hp=0;b.eliminated=['a'];if(kind==='winner')b.winner=b.ring.find(x=>x!=='a');r.match.state.window={kind:'result',before:{eliminated:[]},openedAt:0,deadline:1000};}
  if(kind==='old-paused')r.pausedAt=1;
  data.set(key,r);
  const paused=(await req({mode:kind==='old-paused'?'read':'pause'})).body;
  if(kind==='living'){assert.equal(paused.matchId,initial.matchId);assert.equal(paused.paused,true);assert.equal(paused.challenge.continues,0);assert.equal((await req({mode:'start',draft:d})).status,409);assert.equal((await req({mode:'resume'})).body.matchId,initial.matchId);}
  else{assert.equal(paused.match,null);assert.equal(paused.draft,null);assert.equal(paused.challenge.stage,1);assert.equal(paused.challenge.continues,1);assert.equal((await req({mode:'pause'})).body.challenge.continues,1);const changed={...d,machine:'士',pilot:'ray'};assert.deepEqual((await req({mode:'start',draft:changed})).body.draft,changed);}
 }
});

test('ranked player CPU matches never receive ranked music, including resumed legacy matches',async()=>{
 const {data,tx}=fixture();data.set(CHALLENGE_RANK_KEY,{a:{continues:0,completedAt:1}});let now=1,serial=0;
 const req=input=>cpuRequest(tx,{id:'a'},input,++now,{cards,allowedPilots:cards.pilots.map(p=>p.id),playerKey:'players',random:()=>.4,newId:()=> 'ranked-cpu'+ ++serial,threePlayerEnabled:true,challengeEnabled:true});
 const d={...draft,deck:starterDeck(cards)},key=cpuRunKey('a');let r=await req({mode:'start',draft:d});assert.equal(r.status,200);assert.equal(r.body.stage,1);assert.equal(r.body.rankedMusic,undefined);assert.equal(data.get(key).match.rankedMusic,undefined);
 const saved=data.get(key);saved.match.rankedMusic=true;data.set(key,saved);r=await req({mode:'read'});assert.equal(r.body.rankedMusic,undefined);await req({mode:'pause'});r=await req({mode:'resume'});assert.equal(r.body.rankedMusic,undefined);
});

test('only a completed zero-continue real challenge grants permanent boss triple access',async()=>{for(const [continues,training] of [[0,false],[1,false],[0,true]]){const {data,tx}=fixture(),d={...draft,deck:starterDeck(cards)},key=cpuRunKey('a');let now=0,n=0;const opts={cards,allowedPilots:cards.pilots.map(p=>p.id),playerKey:'players',random:()=>.4,newId:()=> 'unlock'+ ++n,threePlayerEnabled:true,challengeEnabled:true,godEyesEnabled:true};const req=input=>cpuRequest(tx,{id:'a'},input,++now,opts);await req({mode:'start',draft:d,godEyes:training});const r=data.get(key);r.challenge.stage=11;r.challenge.continues=continues;r.match.stage=11;r.match.state.battle.winner='a';r.match.state.window=null;data.set(key,r);assert.equal(await bossTripleUnlocked(tx,{id:'a'}),false);await req({mode:'read'});assert.equal(data.get(bossTripleUnlockKey('a'))===true,continues===0&&!training);await req({mode:'end'});await tx.delete(CHALLENGE_RANK_KEY);assert.equal(await bossTripleUnlocked(tx,{id:'a'}),continues===0&&!training);assert.equal(await bossTripleUnlocked(tx,{id:'b'}),false);}});
