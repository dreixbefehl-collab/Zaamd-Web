// Lightweight, client-reported mission clear. No server battle simulation.
// Authenticated ticket + server-defined amount + one atomic receipt.
// This intentionally trusts the normal browser's CLEAR notification.
import {randomBytes} from 'node:crypto';
import {addChips,chipFields} from './player-account.mjs';
import {missionWinChips} from './mission-reward-config.mjs';
export const MISSION_TICKET_TTL=2*60*60_000;
export const MISSION_MIN_ISSUE_INTERVAL=1000;
export const MISSION_MIN_CLEAR_MS=3000;
const validNow=n=>Number.isSafeInteger(n)&&n>=0&&n<=Number.MAX_SAFE_INTEGER-MISSION_TICKET_TTL;
const fail=error=>({error});
export function issueMissionTicket(p,mission,now){
 if(!p?.id||!missionWinChips(mission)||!validNow(now))return fail('invalid_ticket');
 const previous=p.missionTicket;
 if(previous&&(now<previous.issuedAt||now-previous.issuedAt<MISSION_MIN_ISSUE_INTERVAL))return fail('retry_later');
 const t={id:randomBytes(16).toString('hex'),playerId:p.id,mission,issuedAt:now,expiresAt:now+MISSION_TICKET_TTL};
 p.missionTicket=t;
 return {ticket:{id:t.id,mission:t.mission,expiresAt:t.expiresAt}};
}
export function lookupMissionTicket(p,id,now){
 const t=p?.missionTicket;
 if(!t||t.playerId!==p.id||typeof id!=='string'||id!==t.id||!validNow(now)||now<t.issuedAt||now>=t.expiresAt||!missionWinChips(t.mission))return fail('invalid_ticket');
 return t.result?{receipt:{...t.result}}:{ticket:{id:t.id,mission:t.mission,expiresAt:t.expiresAt}};
}
export function claimMissionClear(p,id,now){
 const found=lookupMissionTicket(p,id,now);
 if(found.error||found.receipt)return found;
 const t=p.missionTicket;
 if(now-t.issuedAt<MISSION_MIN_CLEAR_MS)return fail('retry_later');
 const before=chipFields(p).chips;
 addChips(p,missionWinChips(t.mission),now);
 t.result={mission:t.mission,awarded:chipFields(p).chips-before,chips:chipFields(p).chips};
 return {receipt:{...t.result}};
}
