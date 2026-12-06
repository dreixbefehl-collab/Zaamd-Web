import assert from 'node:assert/strict';
import {issueLightCpuTicket,claimLightCpuWin,cpuGrowthLevel,issueCpuTicket,settleCpuTicket,reserveCpuProof} from './player-cpu-reward.mjs';
import {settleInterruptions} from './player-integration.mjs';
const p={id:'player-a',wins:0,losses:0},other={id:'player-b'};
let now=100000,total=0;
for(const cpuUnit of ['KING','KNIGHT','EMPEROR']){
 for(let i=1;i<=6;i++){
  now+=10000;
  const {ticket}=issueLightCpuTicket(p,{difficulty:'GAMER',cpuUnit},now);
  assert.equal(ticket.level,Math.min(i,5));assert.equal(ticket.amount,5*Math.min(i,5));
  assert.equal(claimLightCpuWin(other,ticket.id,now+4000).error,'invalid_ticket');
  assert.equal(claimLightCpuWin(p,ticket.id,now+1).error,'retry_later');
  assert.equal(reserveCpuProof(p,ticket.id,now+4000).error,'invalid_ticket');
  const paid=claimLightCpuWin(p,ticket.id,now+4000);total+=ticket.amount;
  assert.equal(paid.receipt.awarded,ticket.amount);assert.equal(p.chips,total);
  assert.deepEqual(claimLightCpuWin(p,ticket.id,now+4001),paid);
  assert.equal(cpuGrowthLevel(p,cpuUnit),Math.min(i+1,5));
 }
}
for(const difficulty of ['NORMAL','HARD']){
 now+=10000;
 const {ticket}=issueLightCpuTicket(p,{difficulty,cpuUnit:'KING'},now);
 assert.equal(ticket.amount,0);assert.equal(claimLightCpuWin(p,ticket.id,now+4000).receipt.awarded,0);
}
now+=10000;
const guest={id:'guest'};
const {ticket}=issueLightCpuTicket(guest,{difficulty:'GAMER',cpuUnit:'KING'},now);
const room={autoMatch:true,game:{},hostReady:true,guestReady:true,playerIds:{host:guest.id},matchedAt:now+1000,interruptedCpu:{host:ticket.id}};
settleInterruptions({a:room},[guest],now+2000);
assert.equal(guest.chips,2);assert.equal(cpuGrowthLevel(guest,'KING'),1);
assert.equal(claimLightCpuWin(guest,ticket.id,now+4000).receipt.awarded,2);
assert.equal(guest.chips,2);
const legacy=issueCpuTicket(p,'HARD',now+10000).ticket;
assert.equal(claimLightCpuWin(p,legacy.id,now+15000).error,'invalid_ticket');
assert.equal(settleCpuTicket(p,legacy.id,{verified:true,won:true,difficulty:'HARD',elapsed:5000},now+15000).receipt.awarded,3);
assert.equal(p.wins,0);assert.equal(p.losses,0);
console.log('Mission-style rewards: independent unit growth, max level, zero NORMAL/HARD, duplicate and cross-account rejection, 2 CHIP interruption, legacy compatibility passed');
