import assert from 'node:assert/strict';
import {MISSION_WIN_CHIPS,missionGrowthLevel} from './mission-reward-config.mjs';
import {monthlyChipCount,leaderboard} from './player-account.mjs';
import {issueMissionTicket,lookupMissionTicket,claimMissionClear,MISSION_TICKET_TTL,MISSION_MIN_CLEAR_MS} from './player-mission-reward.mjs';
let now=Date.parse('2026-12-05T00:00:00Z');
const p={id:'a',name:'A',wins:7,losses:2,chips:20,lastActive:now,createdAt:now,cpuTicket:{id:'preserve'},ownedIcons:['king']};
const other={id:'b',name:'B',wins:0,losses:0,chips:0,lastActive:now,createdAt:now};
for(const m of ['mission','__proto__','unknown',null])assert.equal(issueMissionTicket(p,m,now).error,'invalid_ticket');
assert.equal(issueMissionTicket(null,'mission02',now).error,'invalid_ticket');
let total=0,previous;
for(const [mission,n] of [...Object.entries(MISSION_WIN_CHIPS).filter(([,n])=>n>0),['mission02',8]]){
 now+=100000;
 const {ticket:t}=issueMissionTicket(p,mission,now);
 assert.ok(t.id);assert.equal(t.amount,n);assert.equal(t.level,missionGrowthLevel(p,mission));assert.equal(t.playerId,undefined);
 if(previous)assert.equal(lookupMissionTicket(p,previous,now).error,'invalid_ticket');previous=t.id;
 assert.equal(claimMissionClear(other,t.id,now+MISSION_MIN_CLEAR_MS).error,'invalid_ticket');
 assert.equal(issueMissionTicket(p,mission,now+1).error,'retry_later');
 assert.equal(claimMissionClear(p,t.id,now+MISSION_MIN_CLEAR_MS-1).error,'retry_later');
 const r=claimMissionClear(p,t.id,now+MISSION_MIN_CLEAR_MS);total+=n;
 assert.deepEqual(r.receipt,{mission,awarded:n,chips:20+total});
 assert.deepEqual(claimMissionClear(p,t.id,now+MISSION_MIN_CLEAR_MS+1),r);
 assert.equal(monthlyChipCount(p,now+MISSION_MIN_CLEAR_MS),total);
 assert.equal(p.wins,7);assert.equal(p.losses,2);assert.deepEqual(p.cpuTicket,{id:'preserve'});assert.deepEqual(p.ownedIcons,['king']);
 assert.equal(claimMissionClear(p,t.id,now+MISSION_TICKET_TTL).error,'invalid_ticket');
}
now+=100000;
const {ticket:t}=issueMissionTicket(p,'mission02',now);
assert.equal(p.chips,20+total); // start/abandon/loss without claim does not earn
assert.equal(claimMissionClear(p,'wrong',now+10000).error,'invalid_ticket');
const nextMonth=Date.parse('2026-12-31T15:00:00Z');
const next=issueMissionTicket(p,'mission07',nextMonth-10000).ticket;
assert.equal(claimMissionClear(p,next.id,nextMonth).receipt.awarded,10);
assert.equal(monthlyChipCount(p,nextMonth),10);
assert.equal(leaderboard([p,other],nextMonth).monthlyTop[0].earned,10);
console.log('Lightweight mission rewards: all amounts, repeat clears, auth, expiry, minimum interval, duplicate receipt, abandonment, monthly rollover and PvP isolation passed');

const growth={id:'growth',chips:0};for(let i=1;i<=7;i++){now+=100000;const t=issueMissionTicket(growth,'mission02',now).ticket;assert.equal(t.level,Math.min(i,5));assert.equal(t.amount,4*Math.min(i,5));assert.equal(claimMissionClear(growth,t.id,now+10000).receipt.awarded,t.amount);assert.equal(missionGrowthLevel(growth,'mission03'),1);assert.equal(missionGrowthLevel(growth,'mission02'),Math.min(i+1,5));}

{const start=Date.parse('2026-12-22T22:59:00+09:00'),opts={christmasEvent:true},p={id:'season',chips:0};const first=issueMissionTicket(p,'mission',start,opts).ticket;assert.equal(first.golden,true);assert.equal(claimMissionClear(p,first.id,start+1000,{...opts,won:false}).error,'retry_later');const loss=claimMissionClear(p,first.id,start+70000,{...opts,won:false});assert.deepEqual(loss.receipt,{mission:'mission',awarded:0,chips:5,goldenReward:5});assert.deepEqual(claimMissionClear(p,first.id,start+70001,{...opts,won:false}),loss);const next=issueMissionTicket(p,'mission02',start+2*86400000,opts).ticket;assert.equal(claimMissionClear(p,next.id,start+2*86400000+70000,opts).receipt.goldenReward,5);assert.equal(p.chips,14);const off=issueMissionTicket(p,'mission02',start+3*86400000,opts).ticket;assert.equal(claimMissionClear(p,off.id,start+3*86400000+5000,{...opts,won:false}).error,'reward_disabled');}

{const start=Date.parse('2026-12-22T19:00:00+09:00'),opts={christmasEvent:true},p={id:'first-only',chips:0};const first=issueMissionTicket(p,'mission',start,opts).ticket;assert.equal(first.golden,true);assert.equal(claimMissionClear(p,first.id,start+5000,opts).receipt.goldenReward,5);const replay=issueMissionTicket(p,'mission',start+2*86400000,opts).ticket;assert.equal(replay.golden,undefined);assert.equal(claimMissionClear(p,replay.id,start+2*86400000+5000,opts).receipt.goldenReward,undefined);assert.equal(p.chips,5);const outside={id:'outside',chips:0};const daytime=issueMissionTicket(outside,'mission',start-3600000,opts).ticket;assert.equal(daytime.recordClear,true);assert.equal(daytime.golden,undefined);claimMissionClear(outside,daytime.id,start-3590000,opts);assert.equal(issueMissionTicket(outside,'mission',start,opts).ticket.golden,undefined);const legacy={id:'legacy',chips:0};assert.equal(issueMissionTicket(legacy,'mission',start,{...opts,alreadyCleared:true}).ticket.golden,undefined);const regular={id:'regular',chips:0,missionClears:{mission02:1}};const old=issueMissionTicket(regular,'mission02',start,{...opts,level:1}).ticket;assert.equal(old.golden,undefined);assert.equal(claimMissionClear(regular,old.id,start+5000,opts).receipt.awarded,0);const fresh=issueMissionTicket(regular,'mission02',start+2*86400000,{...opts,level:2}).ticket;assert.equal(fresh.golden,true);assert.equal(claimMissionClear(regular,fresh.id,start+2*86400000+5000,opts).receipt.goldenReward,5);const repeat=issueMissionTicket(regular,'mission02',start+4*86400000,{...opts,level:2}).ticket;assert.equal(repeat.golden,undefined);}

{const p={id:'mission01-level',chips:0,christmasMission01Cleared:true},now=Date.parse('2026-12-22T19:00:00+09:00');assert.equal(issueMissionTicket(p,'mission',now,{christmasEvent:true,level:2}).error,'level_locked');}
