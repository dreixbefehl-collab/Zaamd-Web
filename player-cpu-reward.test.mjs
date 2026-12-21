import assert from 'node:assert/strict';
import {monthlyChipCount} from './player-account.mjs';
import {issueCpuTicket,lookupCpuTicket,settleCpuTicket,claimCpuClear,TICKET_TTL} from './player-cpu-reward.mjs';
const now=100000,p={id:'player-a',wins:7,losses:2},other={id:'player-b'};
assert.equal(issueCpuTicket(p,'__proto__',now).error,'invalid_ticket');
assert.equal(issueCpuTicket(null,'NORMAL',now).error,'invalid_ticket');
for(const [i,difficulty,reward] of [[0,'NORMAL',1],[1,'HARD',3],[2,'GAMER',5]]){
 const at=now+i*10000;
 const old=p.cpuTicket?.id;
 const {ticket}=issueCpuTicket(p,difficulty,at);
 assert.ok(ticket.id);assert.equal(ticket.playerId,undefined);assert.equal(ticket.issuedAt,undefined);
 if(old)assert.equal(lookupCpuTicket(p,old,at).error,'invalid_ticket');
 assert.equal(issueCpuTicket(p,difficulty,at+1).error,'retry_later');
 assert.equal(lookupCpuTicket(other,ticket.id,at).error,'invalid_ticket');
 const before=p.chips??0;
 const verdict={verified:true,won:true,difficulty,elapsed:5000};
 assert.equal(settleCpuTicket(p,ticket.id,verdict,at).error,'invalid_proof');
 assert.equal(settleCpuTicket(p,ticket.id,{...verdict,difficulty:'OTHER'},at+5000).error,'invalid_proof');
 assert.equal(settleCpuTicket(p,ticket.id,{...verdict,verified:false},at+5000).error,'invalid_proof');
 const result=settleCpuTicket(p,ticket.id,verdict,at+5000);
 assert.deepEqual(result.receipt,{awarded:reward,chips:before+reward,difficulty});
 assert.deepEqual(settleCpuTicket(p,ticket.id,verdict,at+5001),result);
 assert.equal(p.chips,before+reward);
 assert.equal(p.wins,7);assert.equal(p.losses,2);
 assert.equal(lookupCpuTicket(p,ticket.id,at+TICKET_TTL).error,'invalid_ticket');
}
const {ticket}=issueCpuTicket(p,'HARD',now+40000);
assert.equal(settleCpuTicket(p,ticket.id,{verified:true,won:false,difficulty:'HARD',elapsed:1000},now+41000).receipt.awarded,0);
assert.equal(p.chips,9);assert.equal(monthlyChipCount(p,now+41000),9);
console.log('CPU reward tickets: all rewards, expiration, identity, difficulty, duplicate settlement, monthly CHIP counting and ONLINE ranking exclusion passed');

{const start=Date.parse('2026-12-22T22:59:00+09:00'),opts={light:true,christmasEvent:true};for(const difficulty of ['NORMAL','HARD','GAMER']){const p={id:'season',chips:0};const t=issueCpuTicket(p,difficulty,start,opts).ticket;assert.equal(t.golden,true);const loss=claimCpuClear(p,t.id,start+70000,{...opts,won:false});assert.deepEqual(loss.receipt,{awarded:0,chips:5,difficulty,goldenReward:5});assert.deepEqual(claimCpuClear(p,t.id,start+70001,{...opts,won:false}),loss);assert.equal(monthlyChipCount(p,start+70000),0);}}
