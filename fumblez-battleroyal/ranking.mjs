// Separate all-time leaderboard. Only server-confirmed CPU results update it.
// Store and settle with the run and wallet in a single durable transaction.
import {profileFields} from '../player-account.mjs';
import {GUEST_KEY} from '../rear-line-guests.mjs';
export const CPU_RANK_KEY='br:v1:cpu-rank';
export async function recordCpuBest(tx,id,wins,now){
 if(typeof id!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(id)||['constructor','prototype','__proto__'].includes(id)||!Number.isSafeInteger(wins)||wins<1||!Number.isSafeInteger(now)||now<0)throw Error('invalid_rank');
 const ranks=await tx.get(CPU_RANK_KEY)??{};
 if((ranks[id]?.wins??0)>=wins)return false;
 ranks[id]={wins,at:now};await tx.put(CPU_RANK_KEY,ranks);return true;
}
export async function cpuRanking(tx,players,actorId=null){
 const ranks=await tx.get(CPU_RANK_KEY)??{};
 const rows=players.filter(p=>Number.isSafeInteger(ranks[p.id]?.wins)&&ranks[p.id].wins>0).sort((a,b)=>ranks[b.id].wins-ranks[a.id].wins||ranks[a.id].at-ranks[b.id].at||a.id.localeCompare(b.id));
 const view=(p,i)=>({rank:i+1,name:p.name,icon:profileFields(p).icon,streak:ranks[p.id].wins});
 const own=rows.findIndex(p=>p.id===actorId);
 return {top:rows.slice(0,10).map(view),own:own>=0?view(rows[own],own):null};
}

import {challengeTopSix} from './eleven-stage-challenge.mjs';
export const CHALLENGE_RANK_KEY='br:v2:challenge-rank';
export async function recordChallengeBest(tx,id,continues,now){
 if(typeof id!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(id)||['constructor','prototype','__proto__'].includes(id)||!Number.isSafeInteger(continues)||continues<0||!Number.isSafeInteger(now)||now<0)throw Error('invalid_challenge_rank');
 const ranks=await tx.get(CHALLENGE_RANK_KEY)??{};
 const old=ranks[id];
 if(old&&(old.continues<continues||old.continues===continues&&old.completedAt<=now))return false;
 ranks[id]={continues,completedAt:now};await tx.put(CHALLENGE_RANK_KEY,ranks);return true;
}
export async function challengeRankedPlayers(tx,players){
 const ranks=await tx.get(CHALLENGE_RANK_KEY)??{};
 return challengeTopSix(players.filter(p=>Object.hasOwn(ranks,p.id)).map(p=>({id:p.id,...ranks[p.id]})));
}
const LEGACY_RANK_RETIRED='br:v2:legacy-rank-retired';
async function retireLegacyRanking(tx){
 if(await tx.get(LEGACY_RANK_RETIRED))return;
 await tx.delete(CPU_RANK_KEY);
 const guests=await tx.get(GUEST_KEY);
 if(Array.isArray(guests)){
  let changed=false;
  for(const guest of guests)if(guest&&Object.hasOwn(guest,'brBest')){delete guest.brBest;changed=true;}
  if(changed)await tx.put(GUEST_KEY,guests);
 }
 await tx.put(LEGACY_RANK_RETIRED,true);
}
export async function challengeRanking(tx,players){
 // First public challenge ranking request retires only the obsolete ranking.
 await retireLegacyRanking(tx);
 const top=await challengeRankedPlayers(tx,players),byId=new Map(players.map(p=>[p.id,p]));
 return {challenge:true,top:top.map((r,i)=>({rank:i+1,name:byId.get(r.id).name,icon:profileFields(byId.get(r.id)).icon,continues:r.continues})),own:null};
}

// One-time public release migration: delete only the pinned owner's old rank.
// Preserve the stage entitlement before removing the legacy proof of clear.
export const SPECIAL_RANK_RESET_KEY='br:v2:special-release-owner-reset';
export async function resetOwnerRankForSpecialRelease(tx,playerKey,ownerId){
 if(await tx.get(SPECIAL_RANK_RESET_KEY)||!ownerId)return false;
 const players=await tx.get(playerKey)??[],owner=players.find(p=>p.id===ownerId);
 if(!owner)return false;
 const ranks=await tx.get(CHALLENGE_RANK_KEY)??{};
 if(Object.hasOwn(ranks,ownerId)){
  owner.brStageClear=Math.max(owner.brStageClear??0,11);
  await tx.put(playerKey,players);delete ranks[ownerId];await tx.put(CHALLENGE_RANK_KEY,ranks);
 }
 await tx.put(SPECIAL_RANK_RESET_KEY,true);return true;
}
