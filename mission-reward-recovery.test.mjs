import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {missionRewardClientSource} from './mission-reward-client.mjs';
import {issueMissionTicket,claimMissionClear} from './player-mission-reward.mjs';
const clock=Date.UTC(2026,11,6,0);
async function run(mission,amount,scenario){
 const player={id:'local-test',chips:0},calls=[],notes=[];
 const ticket=issueMissionTicket(player,mission,clock).ticket;
 let count=0;
 const element=()=>({className:'',style:{},setAttribute(){},remove(){},set textContent(x){notes.push(x)},replaceWith(){}});
 const panel={querySelector:()=>({after(){}}),querySelectorAll:()=>[]};
 const fetch=async(url,req)=>{
  const body=JSON.parse(req.body);const action=url.split('/').at(-1);calls.push({action,body});
  if(action==='missionTicket')return {status:200,json:async()=>({ticket})};
  count++;
  if(scenario==='limit')return {status:429,json:async()=>({error:'limit'})};
  if(scenario==='invalid')return {status:409,json:async()=>({error:'invalid_ticket'})};
  const data=claimMissionClear(player,body.id,clock+5000+count);
  if(scenario==='lost'&&count===1)throw Error('response lost after settlement');
  if(scenario==='unavailable'&&count===1)return {status:503,json:async()=>null};
  return {status:200,json:async()=>data};
 };
 const client=runInNewContext(missionRewardClientSource+';createMissionRewardClient(mission,amount)',{mission,amount,fetch,location:{origin:'https://test.invalid'},document:{createElement:element},AbortController,setTimeout,clearTimeout});
 client.start();await client.finish('white',panel);await client.finish('white',panel);
 if(['lost','unavailable'].includes(scenario)){
  assert.equal(calls.length,3);assert.deepEqual(calls[1].body,calls[2].body);assert.equal(player.chips,amount);assert.equal(player.monthlyChip.earned,amount);assert.ok(notes.includes(amount+' CHIP 獲得！'));
 }else{assert.equal(calls.length,2);assert.equal(player.chips,0);assert.ok(notes.some(x=>scenario==='limit'?x.includes('通信保護'):x.includes('クリア：チケット不一致')))}
}
for(const [mission,amount] of [['mission02',3],['mission05',4]])for(const scenario of ['lost','unavailable','limit','invalid'])await run(mission,amount,scenario);
console.log('Mission 02/05 same-ticket retry: lost response, unavailable, limit, invalid; one award and monthly balance verified with isolated server settlement.');
