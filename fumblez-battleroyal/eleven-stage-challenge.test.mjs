import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {challengeStage,challengeOpeningTracks,FINAL_WIN_LINE,SPECIAL_TRACKS,newChallenge,settleChallenge,continueChallenge,challengeTopSix,rankedOpeningTracks} from './eleven-stage-challenge.mjs';
import {challengeCpuEntries} from './three-player-stages.mjs';
const cards=JSON.parse(readFileSync(new URL('./cards.json',import.meta.url),'utf8'));
const player={id:'me',machine:'騎',pilot:'bull'};
test('eleven fixed stage lineups, boss flags and machine pairs',()=>{
 const pairs=[['arts','ray'],['arkin','jake'],['oath','gil'],['fan','bull'],['shield','sword'],['cannon','emperor']];
 const machines=[['士','士'],['王','士'],['博','官'],['将','騎'],['衛','衛'],['衛','帝']];
 for(let n=1;n<=11;n++){
  const [me,a,b]=challengeCpuEntries(player,cards,n,()=>.42);
  assert.equal(me.id,'me');assert.notEqual(a.pilot,b.pilot);
  assert.equal(!!a.boss,n>=7);assert.equal(!!b.boss,false);
  if(n<=6){assert.deepEqual([a.pilot,b.pilot],pairs[n-1]);assert.deepEqual([a.machine,b.machine],machines[n-1]);}
  else {assert.equal(a.pilot,challengeStage(n).pilots[0]);assert.equal(cards.pilots.find(p=>p.id===b.pilot).grade,'normal');}
 }
 assert.throws(()=>challengeStage(12));
 assert.equal(FINAL_WIN_LINE.text,'お前が救世主だったのか。');
 assert.deepEqual(challengeStage(4).lines.map(x=>x.pilot),['bull','fan']);
});
test('loss stays on stage, counts retries and ends at eleven',()=>{
 let run=newChallenge();
 run=settleChallenge(run,false);assert.equal(run.stage,1);assert.equal(run.continues,0);
 run=continueChallenge(run);assert.equal(run.continues,1);assert.throws(()=>continueChallenge(run));
 for(let n=1;n<=11;n++){assert.equal(run.stage,n);run=settleChallenge(run,true);}
 assert.equal(run.stage,11);assert.equal(run.finished,true);assert.throws(()=>continueChallenge(run));
});
test('top six only, personal best, earliest completion and shared special sequence',()=>{
 const records=Array.from({length:8},(_,i)=>({id:'p'+i,continues:2,completedAt:100+i}));
 records.push({id:'p7',continues:0,completedAt:200},{id:'p0',continues:2,completedAt:500});
 const ranks=challengeTopSix(records);
 assert.deepEqual(ranks.map(x=>x.id),['p7','p0','p1','p2','p3','p4']);
 assert.deepEqual(rankedOpeningTracks(ranks,['p6','p7']),SPECIAL_TRACKS);
 assert.deepEqual(rankedOpeningTracks(ranks,['p5','p6']),[]);
 for(let n=1;n<=11;n++)assert.deepEqual(challengeOpeningTracks(n),n<=6?[]:[SPECIAL_TRACKS[n<=8?0:n<=10?1:2]]);
});

import {createMatch,advanceMatch,choose} from './deck-play.mjs';
test('all eleven challenge intros reuse INMA manual text flow, warp only for bosses',()=>{
 for(let n=1;n<=11;n++){
  const g=createMatch(challengeCpuEntries(player,cards,n,()=>.42),cards,0,()=>.42,{opening:true,challengeStageNumber:n});
  assert.equal(g.window.showcase.inmaIntro,true);
  const step=()=>advanceMatch(g,g.window.deadline,()=>.42);
  step();assert.equal(g.window.kind,'inma-dialogue');
  const lines=n===7?2:challengeStage(n).lines.length;
  for(let i=0;i<lines;i++){
   assert.equal(g.window.kind,'inma-dialogue');
   if(n!==7){assert.equal(g.window.showcase.text,challengeStage(n).lines[i].text);assert.equal(g.window.showcase.pilot,challengeStage(n).lines[i].pilot);}
   const ready=g.window.openedAt+g.window.attentionMs;
   assert.throws(()=>choose(g,'me',g.window.id,'dialogue','next',ready-1));
   assert.equal(advanceMatch(g,ready+60000,()=>.42),false);
   choose(g,'me',g.window.id,'dialogue','next',ready);step();
  }
  if(n>=7){assert.equal(g.window.kind,'inma-warp');if(n>=8)assert.equal(g.window.showcase.pilot,challengeStage(n).pilots[0]);step();}
  assert.equal(g.window.kind,'inma-ready');step();assert.equal(g.window.kind,'draw-turn');
 }
});

import {matchMusicRandom,shuffleTracks,createBattleBgm} from './bgm.mjs';
test('only player victory on stage 11 opens final Emperor line then removal',()=>{
 for(const winner of ['me','cpu1','cpu2']){
  const g=createMatch(challengeCpuEntries(player,cards,11,()=>.42),cards,0,()=>.42,{opening:true,challengeStageNumber:11});
  g.battle.winner=winner;g.battle.events=[];g.window={kind:'result',deadline:100};
  advanceMatch(g,100,()=>.42);
  if(winner!=='me'){assert.equal(g.window,null);continue;}
  assert.equal(g.window.kind,'inma-dialogue');assert.equal(g.window.showcase.text,FINAL_WIN_LINE.text);assert.equal(g.window.showcase.pilot,'emperor-master');
  const ready=g.window.openedAt+g.window.attentionMs;
  choose(g,'me',g.window.id,'dialogue','next',ready);
  advanceMatch(g,ready,()=>.42);assert.equal(g.window.kind,'inma-vanish');assert.equal(g.window.showcase.pilot,'emperor-master');assert.equal(g.window.deadline-g.window.openedAt,g.window.showcase.duration);
  advanceMatch(g,g.window.deadline,()=>.42);assert.equal(g.window,null);
 }
});
test('ranked players share all three themes then identical normal shuffle',()=>{
 function fake(){const handlers={},audio={volume:1,src:'',paused:true,ended:false,currentTime:0,readyState:1,loop:false,play(){this.paused=false;this.ended=false;return Promise.resolve();},pause(){this.paused=true;},getAttribute(){return this.src;},removeAttribute(){this.src='';},load(){},addEventListener(k,f){handlers[k]=f;}};const titles=[];const bgm=createBattleBgm(audio,t=>titles.push(t),Math.random);bgm.startBoss(SPECIAL_TRACKS,'same-match');for(let i=0;i<17;i++)handlers.ended();return titles;}
 const a=fake(),b=fake();assert.deepEqual(a,b);assert.deepEqual(a.slice(0,3),SPECIAL_TRACKS.map(t=>t.title));assert.ok(a.slice(3).every(t=>!SPECIAL_TRACKS.some(s=>s.title===t)));
 assert.deepEqual(shuffleTracks(matchMusicRandom('match')),shuffleTracks(matchMusicRandom('match')));
});

import {CPU_RANK_KEY,CHALLENGE_RANK_KEY,challengeRanking} from './ranking.mjs';
import {GUEST_KEY} from '../rear-line-guests.mjs';
test('new ranking retires only legacy streak storage, not accounts, rewards or challenge scores',async()=>{
 const data=new Map([[CPU_RANK_KEY,{a:{wins:99,at:1}}],[CHALLENGE_RANK_KEY,{a:{continues:2,completedAt:5}}],[GUEST_KEY,[{id:'g',brBest:99,brPending:15,brChallenge:{continues:1,completedAt:6}}]],['players',[{id:'a',name:'Alice',chips:50}]],['br:v1:cpu:a',{saved:true}]]);
 const tx={get:async k=>structuredClone(data.get(k)),put:async(k,v)=>data.set(k,structuredClone(v)),delete:async k=>data.delete(k)};
 const before=structuredClone(data.get('players'));
 const rank=await challengeRanking(tx,before);
 assert.equal(rank.top[0].continues,2);assert.equal(data.has(CPU_RANK_KEY),false);
 assert.deepEqual(data.get(GUEST_KEY),[{id:'g',brPending:15,brChallenge:{continues:1,completedAt:6}}]);
 assert.deepEqual(data.get('players'),before);assert.deepEqual(data.get('br:v1:cpu:a'),{saved:true});
 assert.deepEqual(await challengeRanking(tx,before),rank);
});

 test('third challenge stage Gil pilots officer or army with an exact half threshold; other fixed opponents remain unchanged',()=>{
  for(const [n,expected] of [[0,'官'],[.499999,'官'],[.5,'軍'],[.999999,'軍']]){
   const [me,a,b]=challengeCpuEntries(player,cards,3,()=>n);
   assert.equal(a.pilot,'oath');assert.equal(a.machine,'博');assert.equal(b.pilot,'gil');assert.equal(b.machine,expected);
  }
});

 test('Gil appearing as a random boss-stage partner also gets the exact officer/army half split',()=>{
 for(let stage=7;stage<=11;stage++){
  const featured=challengeStage(stage).pilots[0];
  const debut={arkin:4,bull:5,emperor:6,inma:7,'kul-master':8,'arkin-master':9,'bull-master':10,'emperor-master':11};
  const pool=cards.pilots.filter(p=>(debut[p.id]??1)<=stage&&p.grade==='normal'&&p.id!==featured);
  const gil=pool.findIndex(p=>p.id==='gil');assert.ok(gil>=0);
  for(const [n,expected] of [[.499999,'官'],[.5,'軍']]){
   let calls=0;const next=()=>{calls++;return calls===1?(gil+.5)/pool.length:n;};
   const [,boss,partner]=challengeCpuEntries(player,cards,stage,next);
   assert.equal(boss.pilot,featured);assert.equal(partner.pilot,'gil');assert.equal(partner.machine,expected);
  }
 }
});
