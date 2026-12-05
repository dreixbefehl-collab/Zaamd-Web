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

 // Production account transaction boundary: reserve a settlement slot before play.
 const {accountRequest,DAILY_MISSION_REQUESTS}=await import('./player-service.mjs');
 const backing=new Map();
 const storage={async transaction(fn){const copy=structuredClone(backing),tx={get:async k=>structuredClone(copy.get(k)),put:async(k,v)=>copy.set(k,structuredClone(v))};const r=await fn(tx);backing.clear();for(const [k,v] of copy)backing.set(k,v);return r}};
 const now=clock+10000,day=Math.floor(now/86400000),budgetKey='mission-reward-budget-v1';
 const a=await accountRequest(storage,'register',{name:'TestA',password:'local password A',agreed:true},now);
 const b=await accountRequest(storage,'register',{name:'TestB',password:'local password B',agreed:true},now);
 assert.equal(a.status,200);assert.equal(b.status,200);
 backing.set(budgetKey,{day,requests:DAILY_MISSION_REQUESTS-2});
 const issued=await accountRequest(storage,'missionTicket',{mission:'mission05'},now,a.session);
 assert.equal(issued.status,200);assert.equal(backing.get(budgetKey).requests,DAILY_MISSION_REQUESTS);
 const id=issued.body.ticket.id;
 assert.equal((await accountRequest(storage,'missionTicket',{mission:'mission02'},now,b.session)).status,429);
 assert.equal((await accountRequest(storage,'missionClaim',{id},now+5000,b.session)).status,409);
 assert.equal((await accountRequest(storage,'missionClaim',{id},now+5000,null)).status,401);
 const settled=await accountRequest(storage,'missionClaim',{id},now+5000,a.session);
 assert.equal(settled.status,200);assert.equal(settled.body.receipt.awarded,4);
 const repeat=await accountRequest(storage,'missionClaim',{id},now+6000,a.session);
 assert.deepEqual(repeat.body,settled.body);
 assert.equal(backing.get(budgetKey).requests,DAILY_MISSION_REQUESTS);
 const ranking=await accountRequest(storage,'ranking',{},now+6000);
 assert.equal(ranking.body.monthlyTop[0].earned,4);
 // A legacy ticket issued before the accounting change can also settle.
 const players=backing.get('players-v2'),legacy=players.find(p=>p.name==='TestB');
 const old=issueMissionTicket(legacy,'mission02',now).ticket;backing.set('players-v2',players);
 const oldSettled=await accountRequest(storage,'missionClaim',{id:old.id},now+7000,b.session);
 assert.equal(oldSettled.body.receipt.awarded,3);
 assert.equal((await accountRequest(storage,'missionClaim',{id:old.id},now+8000,b.session)).body.receipt.chips,3);
 console.log('Reserved settlement capacity: valid and legacy tickets settle at intake ceiling; auth, duplicates, balance and monthly leaderboard checked.');
