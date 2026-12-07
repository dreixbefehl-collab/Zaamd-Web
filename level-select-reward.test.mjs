import assert from 'node:assert/strict';
import {issueMissionTicket,claimMissionClear} from './player-mission-reward.mjs';
import {issueCpuTicket,claimCpuClear} from './player-cpu-reward.mjs';
import {missionClearedLevels,gamerClearedLevels,playerLevelProgress,MISSION_GROWTH_GENERATION} from './mission-reward-config.mjs';
let at=100000;const p={id:'a'.repeat(32),chips:0};
const gamer=level=>{at+=5000;const r=issueCpuTicket(p,'GAMER',at,{light:true,level});assert.ok(r.ticket);const c=claimCpuClear(p,r.ticket.id,at+4000);assert.deepEqual(claimCpuClear(p,r.ticket.id,at+4001),c);return c.receipt};
const mission=(id,level)=>{at+=5000;const r=issueMissionTicket(p,id,at,{level});assert.ok(r.ticket);const c=claimMissionClear(p,r.ticket.id,at+4000);assert.deepEqual(claimMissionClear(p,r.ticket.id,at+4001),c);return c.receipt};
assert.equal(issueCpuTicket(p,'GAMER',at,{light:true,level:2}).error,'level_locked');
assert.equal(issueMissionTicket(p,'mission08',at,{level:2}).error,'level_locked');
for(let level=1;level<=5;level++){const a=gamer(level),b=mission('mission08',level);assert.equal(a.awarded,5);assert.equal(a.cleared,level);assert.equal(b.awarded,5*level);assert.equal(b.cleared,level);assert.equal(gamer(level).awarded,0);assert.equal(mission('mission08',level).awarded,0)}
assert.equal(p.chips,100);assert.equal(gamerClearedLevels(p),5);assert.equal(missionClearedLevels(p,'mission08'),5);assert.equal(missionClearedLevels(p,'mission07'),0);
const legacy={id:'b'.repeat(32),chips:456,missionGrowth:{generation:MISSION_GROWTH_GENERATION,losses:{mission08:3,mission05:4}}};
assert.equal(missionClearedLevels(legacy,'mission08'),3);assert.equal(missionClearedLevels(legacy,'mission05'),4);
at+=5000;let t=issueMissionTicket(legacy,'mission08',at,{level:1}).ticket;assert.equal(t.amount,0);assert.equal(claimMissionClear(legacy,t.id,at+4000).receipt.awarded,0);assert.equal(legacy.chips,456);
assert.equal(playerLevelProgress(legacy).gamer,0);assert.equal(playerLevelProgress(legacy).missions.mission08,3);
console.log('One-time first-clear rewards, all five unlocks, replay zero, duplicate receipts, independent modes and legacy balance passed');

const independent={id:'c'.repeat(32),chips:15,gamerClears:3};
assert.deepEqual(playerLevelProgress(independent).gamerUnits,{KING:0,KNIGHT:0,EMPEROR:0});
const fight=(unit,level)=>{at+=5000;const r=issueCpuTicket(independent,'GAMER',at,{light:true,level,cpuUnit:unit});assert.ok(r.ticket);assert.equal(r.ticket.cpuUnit,unit);const c=claimCpuClear(independent,r.ticket.id,at+4000);assert.deepEqual(claimCpuClear(independent,r.ticket.id,at+4001),c);assert.equal(c.receipt.cpuUnit,unit);return c.receipt};
assert.equal(issueCpuTicket(independent,'GAMER',at,{light:true,level:2,cpuUnit:'KING'}).error,'level_locked');
assert.equal(issueCpuTicket(independent,'GAMER',at,{light:true,level:1,cpuUnit:'INVALID'}).error,'invalid_unit');
for(let lv=1;lv<=5;lv++){assert.equal(fight('KING',lv).awarded,5*lv);assert.equal(fight('KING',lv).awarded,0)}
assert.deepEqual(playerLevelProgress(independent).gamerUnits,{KING:5,KNIGHT:0,EMPEROR:0});
assert.equal(fight('KNIGHT',1).awarded,5);
assert.equal(fight('EMPEROR',1).awarded,5);
assert.deepEqual(playerLevelProgress(independent).gamerUnits,{KING:5,KNIGHT:1,EMPEROR:1});
assert.equal(independent.chips,100);assert.equal(independent.gamerClears,3);
console.log('Three independent unit progress and first clear rewards, no shared legacy reset or balance deduction passed');

const complete={id:'d'.repeat(32),chips:0};
for(const cpuUnit of ['KING','KNIGHT','EMPEROR'])for(let level=1;level<=5;level++){at+=5000;const t=issueCpuTicket(complete,'GAMER',at,{light:true,level,cpuUnit}).ticket;assert.equal(claimCpuClear(complete,t.id,at+4000).receipt.awarded,level*5);assert.equal(claimCpuClear(complete,t.id,at+4001).receipt.awarded,level*5);at+=5000;const replay=issueCpuTicket(complete,'GAMER',at,{light:true,level,cpuUnit}).ticket;assert.equal(claimCpuClear(complete,replay.id,at+4000).receipt.awarded,0)}
assert.equal(complete.chips,225);
const oldClear={id:'e'.repeat(32),chips:15,gamerUnitClears:{KING:3}};at+=5000;const replayOld=issueCpuTicket(oldClear,'GAMER',at,{light:true,level:3,cpuUnit:'KING'}).ticket;assert.equal(claimCpuClear(oldClear,replayOld.id,at+4000).receipt.awarded,0);assert.equal(oldClear.chips,15);at+=5000;const next=issueCpuTicket(oldClear,'GAMER',at,{light:true,level:4,cpuUnit:'KING'}).ticket;assert.equal(claimCpuClear(oldClear,next.id,at+4000).receipt.awarded,20);assert.equal(oldClear.chips,35);
console.log('All 15 independent first clears award 225 CHIP total; replay zero; old balances unchanged; next Lv4 awards 20');
