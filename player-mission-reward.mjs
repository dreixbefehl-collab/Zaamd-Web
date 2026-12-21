// Lightweight, client-reported mission clear. No server battle simulation.
// Authenticated ticket + server-defined amount + one atomic receipt.
// This intentionally trusts the normal browser's CLEAR notification.
import {christmasActive,goldenTime,goldenPlayGift} from './christmas-rewards.mjs';
import {randomBytes} from 'node:crypto';
import {addChips,chipFields} from './player-account.mjs';
import {missionWinChips,missionGrowthLevel,advanceMissionGrowth,missionClearedLevels,recordMissionLevel} from './mission-reward-config.mjs';
export const MISSION_TICKET_TTL=2*60*60_000;
export const MISSION_MIN_ISSUE_INTERVAL=1000;
export const MISSION_MIN_CLEAR_MS=3000;
const validNow=n=>Number.isSafeInteger(n)&&n>=0&&n<=Number.MAX_SAFE_INTEGER-MISSION_TICKET_TTL;
const fail=error=>({error});
export function issueMissionTicket(p,mission,now,{level:requested,christmasEvent=false,alreadyCleared=false}={}){
 if(!p?.id||(!missionWinChips(mission)&&!(christmasEvent&&mission==='mission'&&christmasActive(now)))||!validNow(now))return fail('invalid_ticket');
 const previous=p.missionTicket;
 if(previous&&(now<previous.issuedAt||now-previous.issuedAt<MISSION_MIN_ISSUE_INTERVAL))return fail('retry_later');
 const firstMission=mission==='mission';
 if(firstMission&&alreadyCleared)p.christmasMission01Cleared=true;
 const selected=requested!==undefined,cleared=firstMission?(p.christmasMission01Cleared===true?1:0):missionClearedLevels(p,mission);
 if(selected&&(!Number.isInteger(requested)||requested<1||requested>(firstMission?1:Math.min(5,cleared+1))))return fail('level_locked');
 const level=selected?requested:missionGrowthLevel(p,mission),amount=selected&&level<=cleared?0:missionWinChips(mission)*level;
 const t={id:randomBytes(16).toString('hex'),playerId:p.id,mission,level,amount,...(selected?{levelSelect:true}:{}),issuedAt:now,expiresAt:now+MISSION_TICKET_TTL};
 if(christmasEvent&&goldenTime(now)?.game==='zaamd'&&level>cleared)t.golden=true;
 if(firstMission)t.recordClear=cleared===0;
 p.missionTicket=t;
 return {ticket:{id:t.id,mission:t.mission,expiresAt:t.expiresAt,level:t.level,amount:t.amount,...(t.golden?{golden:true}:{}),...(t.recordClear?{recordClear:true}:{}),...(t.levelSelect?{cleared:missionClearedLevels(p,t.mission)}:{})}};
}
export function lookupMissionTicket(p,id,now){
 const t=p?.missionTicket;
 if(!t||t.playerId!==p.id||typeof id!=='string'||id!==t.id||!validNow(now)||now<t.issuedAt||now>=t.expiresAt||(!missionWinChips(t.mission)&&t.mission!=='mission'))return fail('invalid_ticket');
 return t.result?{receipt:{...t.result}}:{ticket:{id:t.id,mission:t.mission,expiresAt:t.expiresAt,level:t.level,amount:t.amount}};
}
export function claimMissionClear(p,id,now,{christmasEvent=false,won=true}={}){
 const found=lookupMissionTicket(p,id,now);
 if(found.error||found.receipt)return found;
 const t=p.missionTicket;
 if(now-t.issuedAt<MISSION_MIN_CLEAR_MS)return fail('retry_later');
 if(!won&&(!christmasEvent||!t.golden))return fail('reward_disabled');
 const previouslyCleared=t.mission==='mission'?p.christmasMission01Cleared===true:t.level<=missionClearedLevels(p,t.mission);
 const bonus=()=>{const n=christmasEvent&&t.golden&&!previouslyCleared?goldenPlayGift(p,'zaamd',t.issuedAt,now):0;if(n){t.result.goldenReward=n;t.result.chips=chipFields(p).chips;}return {receipt:{...t.result}}};
 if(!won||t.mission==='mission'){if(won&&t.mission==='mission')p.christmasMission01Cleared=true;t.result={mission:t.mission,awarded:0,chips:chipFields(p).chips};return bonus()}
 const before=chipFields(p).chips;
 if(t.levelSelect){
  const cleared=missionClearedLevels(p,t.mission),first=t.level>cleared;
  if(first){addChips(p,missionWinChips(t.mission)*t.level,now);recordMissionLevel(p,t.mission,t.level);}
  t.result={mission:t.mission,level:t.level,cleared:missionClearedLevels(p,t.mission),awarded:chipFields(p).chips-before,chips:chipFields(p).chips};return bonus();
 }
 // Pre-release outstanding tickets keep the old amount and never advance the new generation.
 const current=Number.isInteger(t.level)&&t.level>=1&&t.level<=5&&t.amount===missionWinChips(t.mission)*t.level;
 addChips(p,current?t.amount:t.mission==='mission02'?3:missionWinChips(t.mission),now);
 if(current)advanceMissionGrowth(p,t.mission);
 t.result={mission:t.mission,awarded:chipFields(p).chips-before,chips:chipFields(p).chips};
 return bonus();
}
