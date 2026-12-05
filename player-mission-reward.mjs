// INTERNAL ONLY. No HTTP action may accept a client-supplied verdict.
// The authenticated player record, receipt, balance and month must be persisted
// in the SAME storage transaction. Mission rewards are independent of CPU/PvP.
import {randomBytes} from 'node:crypto';
import {addChips,chipFields} from './player-account.mjs';
import {missionWinChips} from './mission-reward-config.mjs';
export const MISSION_PROOF_VERSION=1;
export const MISSION_TICKET_TTL=2*60*60_000;
export const MISSION_MIN_ISSUE_INTERVAL=1000;
export const MISSION_PROOF_LEASE_MS=45000;
export const MISSION_MAX_PROOF_ATTEMPTS=3;
const validNow=n=>Number.isSafeInteger(n)&&n>=0&&n<=Number.MAX_SAFE_INTEGER-MISSION_TICKET_TTL;
const publicTicket=t=>({id:t.id,mission:t.mission,version:t.version,expiresAt:t.expiresAt});
const fail=error=>({error});
export function issueMissionTicket(p,mission,now){
 if(!p?.id||!missionWinChips(mission)||!validNow(now))return fail('invalid_ticket');
 const previous=p.missionTicket;
 if(previous&&(now<previous.issuedAt||now-previous.issuedAt<MISSION_MIN_ISSUE_INTERVAL||previous.proofLease?.until>now))return fail('retry_later');
 const t={id:randomBytes(16).toString('hex'),playerId:p.id,mission,version:MISSION_PROOF_VERSION,issuedAt:now,expiresAt:now+MISSION_TICKET_TTL};
 p.missionTicket=t;
 return {ticket:publicTicket(t)};
}
export function lookupMissionTicket(p,id,now){
 const t=p?.missionTicket;
 if(!t||t.playerId!==p.id||t.version!==MISSION_PROOF_VERSION||typeof id!=='string'||id!==t.id||!validNow(now)||now<t.issuedAt||now>=t.expiresAt||!missionWinChips(t.mission))return fail('invalid_ticket');
 return t.result?{receipt:{...t.result}}:{ticket:publicTicket(t)};
}
export function reserveMissionProof(p,id,now){
 const found=lookupMissionTicket(p,id,now);
 if(found.error||found.receipt)return found;
 const t=p.missionTicket;
 if(t.proofLease?.until>now)return fail('retry_later');
 if((t.proofAttempts??0)>=MISSION_MAX_PROOF_ATTEMPTS)return fail('proof_limit');
 const lease=randomBytes(16).toString('hex');
 t.proofAttempts=(t.proofAttempts??0)+1;
 t.proofLease={id:lease,until:Math.min(t.expiresAt,now+MISSION_PROOF_LEASE_MS)};
 return {ticket:publicTicket(t),lease};
}
// The verdict MUST come from the server's mission replay verifier, not JSON
// submitted by a browser. No public route is wired until replay is complete.
export function completeMissionProof(p,id,lease,verdict,now){
 const found=lookupMissionTicket(p,id,now);
 if(found.error||found.receipt)return found;
 const t=p.missionTicket;
 if(typeof lease!=='string'||lease!==t.proofLease?.id||now>=t.proofLease.until)return fail('invalid_lease');
 delete t.proofLease;
 if(verdict?.verified!==true||verdict.mission!==t.mission||verdict.version!==t.version||typeof verdict.won!=='boolean')return fail('invalid_proof');
 const before=chipFields(p).chips;
 if(verdict.won)addChips(p,missionWinChips(t.mission),now);
 const receipt={mission:t.mission,awarded:chipFields(p).chips-before,chips:chipFields(p).chips};
 t.result=receipt;
 return {receipt:{...receipt}};
}
