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
