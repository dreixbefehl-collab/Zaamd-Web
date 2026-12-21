// Server-side ticket/settlement; context and verdict routes are internal only.
// The caller must load the authenticated player in a storage transaction,
// and commit both chip balance and ticket state atomically.
import {goldenTime,goldenPlayGift} from './christmas-rewards.mjs';
import {randomBytes} from 'node:crypto';
import {CPU_WIN_CHIPS,addChips,chipFields} from './player-account.mjs';
import {PROOF_VERSION,MAX_DURATION} from './friend-cpu-replay.mjs';
import {gamerClearedLevels,gamerUnitCleared,recordGamerUnit,validGamerUnit} from './mission-reward-config.mjs';
const validDifficulty=d=>typeof d==='string'&&Object.hasOwn(CPU_WIN_CHIPS,d);
export const TICKET_TTL=60*60_000;
export const MIN_ISSUE_INTERVAL=1000;
const publicTicket=t=>({id:t.id,version:t.version,difficulty:t.difficulty,seed:t.seed,expiresAt:t.expiresAt,...(t.golden?{golden:true}:{}),...(t.levelSelect?{level:t.level,cleared:t.cleared,...(t.cpuUnit?{cpuUnit:t.cpuUnit}:{})}: {})});
export const LIGHT_CPU_VERSION=3;
export const LIGHT_MIN_CLEAR_MS=3000;
export function issueCpuTicket(p,difficulty,now,{light=false,level,cpuUnit,christmasEvent=false}={}){
 if(!p?.id||!validDifficulty(difficulty)||!Number.isSafeInteger(now))return {error:'invalid_ticket'};
 const t=p.cpuTicket;
 if(t&&now-t.issuedAt<MIN_ISSUE_INTERVAL)return {error:'retry_later'};
 const selected=light&&difficulty==='GAMER'&&level!==undefined;
 if(cpuUnit!==undefined&&(!selected||!validGamerUnit(cpuUnit)))return {error:'invalid_unit'};
 const cleared=cpuUnit?gamerUnitCleared(p,cpuUnit):gamerClearedLevels(p);
 if(selected&&(!Number.isInteger(level)||level<1||level>Math.min(5,cleared+1)))return {error:'level_locked'};
 const seed=randomBytes(4).readUInt32BE(0);
 p.cpuTicket={id:randomBytes(16).toString('hex'),playerId:p.id,version:light?LIGHT_CPU_VERSION:PROOF_VERSION,difficulty,seed,...(selected?{levelSelect:true,level,cleared,...(cpuUnit?{cpuUnit}:{})}:{}),issuedAt:now,expiresAt:now+TICKET_TTL};
 if(christmasEvent&&goldenTime(now)?.game==='zaamd')p.cpuTicket.golden=true;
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
export function settleCpuTicket(p,id,verdict,now,{christmasEvent=false}={}){
 const found=lookupCpuTicket(p,id,now);
 if(found.error||found.receipt)return found;
 const t=found.ticket;
 if(verdict?.verified!==true||typeof verdict.won!=='boolean'||verdict.difficulty!==t.difficulty||!Number.isSafeInteger(verdict.elapsed)||verdict.elapsed<0||verdict.elapsed>MAX_DURATION||verdict.elapsed>now-t.issuedAt+2000)return {error:'invalid_proof'};
 const awarded=verdict.won?CPU_WIN_CHIPS[t.difficulty]:0;
 if(awarded)addChips(p,awarded,now);
 const receipt={awarded,chips:chipFields(p).chips,difficulty:t.difficulty};
 const goldenReward=christmasEvent&&t.golden?goldenPlayGift(p,'zaamd',t.issuedAt,now):0;if(goldenReward){receipt.goldenReward=goldenReward;receipt.chips=chipFields(p).chips}
 p.cpuTicket.result=receipt;
 return {receipt:{...receipt}};
}

export const PROOF_LEASE_MS=45000,MAX_PROOF_ATTEMPTS=3;
export function reserveCpuProof(p,id,now){
 const found=lookupCpuTicket(p,id,now);
 if(found.error||found.receipt)return found;
 const t=p.cpuTicket;
 if(t.version!==PROOF_VERSION)return {error:'invalid_ticket'};
 if(t.proofLease&&t.proofLease.until>now)return {error:'retry_later'};
 if((t.proofAttempts??0)>=MAX_PROOF_ATTEMPTS)return {error:'proof_limit'};
 const lease=randomBytes(16).toString('hex');
 t.proofAttempts=(t.proofAttempts??0)+1;t.proofLease={id:lease,until:now+PROOF_LEASE_MS};
 return {ticket:publicTicket(t),lease};
}
export function completeCpuProof(p,id,lease,verdict,now,options={}){
 const found=lookupCpuTicket(p,id,now);
 if(found.error||found.receipt)return found;
 const t=p.cpuTicket;
 if(typeof lease!=='string'||lease!==t.proofLease?.id||now>=t.proofLease.until)return {error:'invalid_lease'};
 delete t.proofLease;
 return settleCpuTicket(p,id,verdict,now,options);
}

// Same trust boundary as mission CLEAR: local victory notification, fixed
// server award, authenticated ticket, expiry, atomic exactly-once receipt.
export function claimCpuClear(p,id,now,{christmasEvent=false,won=true}={}){
 const found=lookupCpuTicket(p,id,now);
 if(found.error||found.receipt)return found;
 const t=p.cpuTicket;
 if(t.version!==LIGHT_CPU_VERSION||((!won||t.difficulty!=='GAMER')&&!(christmasEvent&&t.golden)))return {error:'reward_disabled'};
 if(now-t.issuedAt<LIGHT_MIN_CLEAR_MS)return {error:'retry_later'};
 const bonus=()=>{const n=christmasEvent&&t.golden?goldenPlayGift(p,'zaamd',t.issuedAt,now):0;if(n){t.result.goldenReward=n;t.result.chips=chipFields(p).chips}return {receipt:{...t.result}}};
 if(!won||t.difficulty!=='GAMER'){t.result={awarded:0,chips:chipFields(p).chips,difficulty:t.difficulty};return bonus()}
 if(t.levelSelect){const current=()=>t.cpuUnit?gamerUnitCleared(p,t.cpuUnit):gamerClearedLevels(p),first=t.level>current(),awarded=first?CPU_WIN_CHIPS.GAMER*(t.cpuUnit?t.level:1):0;if(first){addChips(p,awarded,now);if(t.cpuUnit)recordGamerUnit(p,t.cpuUnit,t.level);else p.gamerClears=t.level}t.result={awarded,chips:chipFields(p).chips,difficulty:t.difficulty,level:t.level,cleared:current(),...(t.cpuUnit?{cpuUnit:t.cpuUnit}:{})};return bonus()}
 addChips(p,CPU_WIN_CHIPS.GAMER,now);
 t.result={awarded:CPU_WIN_CHIPS.GAMER,chips:chipFields(p).chips,difficulty:t.difficulty};
 return bonus();
}
