// Server-side ticket/settlement; context and verdict routes are internal only.
// The caller must load the authenticated player in a storage transaction,
// and commit both chip balance and ticket state atomically.
import {randomBytes} from 'node:crypto';
import {CPU_WIN_CHIPS,addChips,chipFields} from './player-account.mjs';
import {PROOF_VERSION,MAX_DURATION} from './friend-cpu-replay.mjs';
const validDifficulty=d=>typeof d==='string'&&Object.hasOwn(CPU_WIN_CHIPS,d);
export const TICKET_TTL=60*60_000;
export const MIN_ISSUE_INTERVAL=1000;
const publicTicket=t=>({id:t.id,version:t.version,difficulty:t.difficulty,seed:t.seed,expiresAt:t.expiresAt});
export function issueCpuTicket(p,difficulty,now){
 if(!p?.id||!validDifficulty(difficulty)||!Number.isSafeInteger(now))return {error:'invalid_ticket'};
 const t=p.cpuTicket;
 if(t&&now-t.issuedAt<MIN_ISSUE_INTERVAL)return {error:'retry_later'};
 const seed=randomBytes(4).readUInt32BE(0);
 p.cpuTicket={id:randomBytes(16).toString('hex'),playerId:p.id,version:PROOF_VERSION,difficulty,seed,issuedAt:now,expiresAt:now+TICKET_TTL};
 return {ticket:publicTicket(p.cpuTicket)};
}
// Lookup and replay before settlement; never accept a client-supplied verdict.
export function lookupCpuTicket(p,id,now){
 const t=p?.cpuTicket;
 if(!t||t.playerId!==p.id||typeof id!=='string'||id!==t.id||now<t.issuedAt||now>=t.expiresAt)return {error:'invalid_ticket'};
 if(t.result)return {receipt:{...t.result}};
 return {ticket:{...t}};
}
// verdict must originate exclusively from verifyCpuReplay on the server.
export function settleCpuTicket(p,id,verdict,now){
 if(p?.cpuTicket?.mode==='light-v1')return {error:'invalid_ticket'};
 const found=lookupCpuTicket(p,id,now);
 if(found.error||found.receipt)return found;
 const t=found.ticket;
 if(verdict?.verified!==true||typeof verdict.won!=='boolean'||verdict.difficulty!==t.difficulty||!Number.isSafeInteger(verdict.elapsed)||verdict.elapsed<0||verdict.elapsed>MAX_DURATION||verdict.elapsed>now-t.issuedAt+2000)return {error:'invalid_proof'};
 const awarded=verdict.won?CPU_WIN_CHIPS[t.difficulty]:0;
 if(awarded)addChips(p,awarded,now);
 const receipt={awarded,chips:chipFields(p).chips,difficulty:t.difficulty};
 p.cpuTicket.result=receipt;
 return {receipt:{...receipt}};
}

export const PROOF_LEASE_MS=45000,MAX_PROOF_ATTEMPTS=3;
export function reserveCpuProof(p,id,now){
 if(p?.cpuTicket?.mode==='light-v1')return {error:'invalid_ticket'};
 const found=lookupCpuTicket(p,id,now);
 if(found.error||found.receipt)return found;
 const t=p.cpuTicket;
 if(t.proofLease&&t.proofLease.until>now)return {error:'retry_later'};
 if((t.proofAttempts??0)>=MAX_PROOF_ATTEMPTS)return {error:'proof_limit'};
 const lease=randomBytes(16).toString('hex');
 t.proofAttempts=(t.proofAttempts??0)+1;t.proofLease={id:lease,until:now+PROOF_LEASE_MS};
 return {ticket:publicTicket(t),lease};
}
export function completeCpuProof(p,id,lease,verdict,now){
 const found=lookupCpuTicket(p,id,now);
 if(found.error||found.receipt)return found;
 const t=p.cpuTicket;
 if(typeof lease!=='string'||lease!==t.proofLease?.id||now>=t.proofLease.until)return {error:'invalid_lease'};
 delete t.proofLease;
 return settleCpuTicket(p,id,verdict,now);
}

// Mission-style CPU rewards: trust normal browser victory notification,
// bind amount and opponent to the account at start, settle exactly once.
// Legacy replay tickets stay valid and are never accepted by this path.
export const CPU_GROWTH_UNITS=Object.freeze(['KING','KNIGHT','EMPEROR']);
export function cpuGrowthLevel(p,unit){
 const n=p?.cpuGrowth?.generation===1?p.cpuGrowth.losses?.[unit]:0;
 return CPU_GROWTH_UNITS.includes(unit)?Math.min(5,1+(Number.isSafeInteger(n)&&n>=0?n:0)):1;
}
export function issueLightCpuTicket(p,input,now){
 if(!p?.id||!validDifficulty(input?.difficulty)||!CPU_GROWTH_UNITS.includes(input.cpuUnit)||!Number.isSafeInteger(now)||now<0)return {error:'invalid_ticket'};
 const previous=p.cpuTicket;if(previous&&(now<previous.issuedAt||now-previous.issuedAt<MIN_ISSUE_INTERVAL))return {error:'retry_later'};
 const {difficulty,cpuUnit}=input,level=difficulty==='GAMER'?cpuGrowthLevel(p,cpuUnit):1;
 const t={mode:'light-v1',id:randomBytes(16).toString('hex'),playerId:p.id,difficulty,cpuUnit,level,amount:difficulty==='GAMER'?5*level:0,issuedAt:now,expiresAt:now+TICKET_TTL};
 p.cpuTicket=t;return {ticket:{mode:t.mode,id:t.id,playerId:p.id,difficulty,cpuUnit,level,amount:t.amount,expiresAt:t.expiresAt,levels:Object.fromEntries(CPU_GROWTH_UNITS.map(u=>[u,cpuGrowthLevel(p,u)]))}};
}
export function claimLightCpuWin(p,id,now){
 const found=lookupCpuTicket(p,id,now);if(found.error)return found;
 const t=p.cpuTicket;if(t.mode!=='light-v1')return {error:'invalid_ticket'};
 if(found.receipt)return found;
 if(now-t.issuedAt<3000)return {error:'retry_later'};
 if(t.amount)addChips(p,t.amount,now);
 if(t.difficulty==='GAMER'){
  if(p.cpuGrowth?.generation!==1)p.cpuGrowth={generation:1,losses:{}};
  p.cpuGrowth.losses[t.cpuUnit]=Math.min(4,cpuGrowthLevel(p,t.cpuUnit));
 }
 t.result={awarded:t.amount,chips:chipFields(p).chips,difficulty:t.difficulty,cpuUnit:t.cpuUnit,level:cpuGrowthLevel(p,t.cpuUnit)};
 return {receipt:{...t.result}};
}
