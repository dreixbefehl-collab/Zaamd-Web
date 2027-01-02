import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cards} from './cards-data.mjs';
import {cpuRequest,cpuRunKey,bossRewardRequest,bossRewardKey} from './cpu-service.mjs';
import {rememberStageClear} from './progress-cards.mjs';
import {ownedSpecials,SPECIAL_INFO} from './special-info.mjs';
import {CHALLENGE_RANK_KEY,resetOwnerRankForSpecialRelease,recordChallengeBest} from './ranking.mjs';
import {GUEST_KEY} from '../rear-line-guests.mjs';
const fixture=()=>{const data=new Map([['players',[{id:'a',name:'A',chips:30},{id:'b',name:'B',chips:20}]],[GUEST_KEY,[{id:'g',guest:true}]]]);return {data,tx:{get:async k=>structuredClone(data.get(k)),put:async(k,v)=>data.set(k,structuredClone(v)),delete:async k=>data.delete(k)}};};
test('permanent skill unlocks, guest parity, and first zero-continue reward independent of rank',async()=>{
 const {data,tx}=fixture();
 for(const [id,key] of [['a','players'],['g',GUEST_KEY]]){
  const actor=()=>data.get(key).find(p=>p.id===id);
  assert.deepEqual(ownedSpecials(actor().brSpecials),['GodEyez']);
  for(const [stage,skill] of [[8,'Zero&Pain'],[9,'ZechsFever'],[10,'Zhift'],[11,'Anastasiz']]){
   const notice=await rememberStageClear(tx,'players',id,{stage,continues:1},stage,null,{specials:true});
   assert.deepEqual(notice.unlockedSpecials,[skill]);assert.equal(notice.unlockedBossPlay,undefined);
   assert.equal((await rememberStageClear(tx,'players',id,{stage,continues:1},stage,null,{specials:true})).unlockedSpecials,undefined);
  }
  assert.deepEqual(ownedSpecials(actor().brSpecials),Object.keys(SPECIAL_INFO));assert.equal(actor().brBossPlay,undefined);
  assert.equal((await rememberStageClear(tx,'players',id,{stage:11,continues:0},11,null,{specials:true})).unlockedBossPlay,true);
  assert.equal((await rememberStageClear(tx,'players',id,{stage:11,continues:0},11,null,{specials:true})).unlockedBossPlay,undefined);
 }
 assert.equal(data.has(CHALLENGE_RANK_KEY),false);
});
test('public selection rejects locked skills and boss battle reward uses fixed skills without payment',async()=>{
 const {data,tx}=fixture();let n=0,seed=83;
 const opts={cards,allowedPilots:['arts'],playerKey:'players',random:()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),newId:()=> 'm'+ ++n,publicSpecials:true,threePlayerEnabled:true,challengeEnabled:true};
 const draft={machine:'士',pilot:'arts',deck:Array(12).fill('arts'),counts:[3,3,3],formCounts:[3,3,3]};
 const a={id:'a'},g={id:'g',guest:true};
 for(const actor of [a,g]){
  assert.equal((await cpuRequest(tx,actor,{mode:'start',draft,special:'Zhift'},0,opts)).status,400);
  const start=await cpuRequest(tx,actor,{mode:'start',draft,special:'GodEyez'},0,opts);
  assert.equal(start.status,200);assert.equal(start.body.match.players[actor.id].special,'GodEyez');
  assert.equal((await bossRewardRequest(tx,actor,{mode:'read'},0,opts)).status,403);
  await cpuRequest(tx,actor,{mode:'end'},0,opts);
 }
 const unlocked={id:'a',brBossPlay:true};
 const start={mode:'start',bosses:['arkin-master','inma','emperor-master'],selfCpu:true};
 let result=await bossRewardRequest(tx,unlocked,start,0,opts);
 assert.equal(result.status,200,JSON.stringify(result));assert.deepEqual(result.body.match.ring.map(id=>result.body.match.players[id].special).sort(),['Anastasiz','GodEyez','ZechsFever']);
 const key=bossRewardKey('a');
 for(let i=0;i<4000&&data.get(key).match.state.window;i++){
  const w=data.get(key).match.state.window;result=await bossRewardRequest(tx,unlocked,{mode:'read'},w.deadline,opts);assert.equal(result.status,200,JSON.stringify(result));
 }
 assert.ok(result.body.match.winner);assert.equal(result.body.last.chips,0);assert.equal(data.get('players')[0].chips,30);assert.equal(data.has(cpuRunKey('a')),false);assert.equal(data.has(CHALLENGE_RANK_KEY),false);
});
test('release reset removes only pinned owner once, retains progress and permits new rank',async()=>{
 const {data,tx}=fixture();data.set(CHALLENGE_RANK_KEY,{a:{continues:0,completedAt:1},b:{continues:2,completedAt:2}});
 assert.equal(await resetOwnerRankForSpecialRelease(tx,'players','a'),true);
 assert.deepEqual(data.get(CHALLENGE_RANK_KEY),{b:{continues:2,completedAt:2}});assert.equal(data.get('players')[0].brStageClear,11);
 await recordChallengeBest(tx,'a',0,3);assert.equal(await resetOwnerRankForSpecialRelease(tx,'players','a'),false);
 assert.equal(data.get(CHALLENGE_RANK_KEY).a.completedAt,3);
});
