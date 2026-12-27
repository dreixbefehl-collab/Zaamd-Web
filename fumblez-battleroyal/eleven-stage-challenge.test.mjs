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
