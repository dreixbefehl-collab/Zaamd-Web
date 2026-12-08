// All coordinator functions are internal. Caller holds the room object's
// serialization boundary and a storage transaction. Never wait for search there.
import {ARENA_SLOT_KEY,reserveArenaCpu,releaseArenaCpu,activeArenaSlot} from './arena-broadcast.mjs';
import {newArenaCpuMatch,claimArenaCpuTurn,finishArenaCpuTurn,failArenaCpuTurn} from './arena-cpu-match.mjs';
import {ARENA_UNITS,arenaEntryUnitKey,selectArenaCpuPair} from './arena-entry.mjs';
import {visitState} from './rear-line-presence.mjs';
import {GUEST_KEY,activeGuests,GUEST_ACTIVE} from './rear-line-guests.mjs';
import {EXPECT_ACTIVE_KEY,EXPECT_PENDING_KEY,newExpectMatch,expectLedgerKey,settleExpectTransaction} from './arena-expect.mjs';
export const CPU_MATCH_KEY='arena-cpu-match-v1',CPU_SCHEDULE_KEY='arena-cpu-schedule-v1';
// Conservative prototype limits; not account-wide Cloudflare consumption metrics.
export const CPU_DAILY_MATCH_LIMIT=2,CPU_MIN_ONLINE=5,CPU_RECHECK_MS=60000,CPU_BETWEEN_MATCHES_MS=300000;
const dayAt=t=>Math.floor(t/86400000);
const fresh=(p,v,now)=>{const at=Number.isInteger(v)?v:v?.at;return Number.isSafeInteger(at)&&at<=now&&now-at<300000&&now-p.lastActive<180*86400000&&p.arenaOptOut!==true};
function schedule(old,now){return {...old,day:dayAt(now),starts:old?.day===dayAt(now)?old.starts:0,nextCheckAt:old?.nextCheckAt??0,previousPair:old?.previousPair??[]}}
export async function tryScheduleArenaCpu(tx,{rooms,players,visits,now,id,seed,pressureCap,random=Math.random,probe=false}){
 const stored=await tx.get(ARENA_SLOT_KEY),active=activeArenaSlot(rooms,now,stored);
 if(active)return {started:false,reason:'occupied'};
 const current=await tx.get(CPU_MATCH_KEY),expect=await tx.get(EXPECT_ACTIVE_KEY);
 if(expect?.transactional&&!expect.finish&&!expect.settled)return {started:false,reason:'expect_pending'};
 // A terminal CPU match must first have a durable settlement or indexed liability.
 if(current)return {started:false,reason:'match_pending'};
 const meta=schedule(await tx.get(CPU_SCHEDULE_KEY),now);
 if(now<meta.nextCheckAt)return {started:false,reason:'cooldown'};
 if(meta.starts>=CPU_DAILY_MATCH_LIMIT)return {started:false,reason:'daily_limit'};
 if(pressureCap<6)return {started:false,reason:'pressure'};
 // Count distinct fresh REAR LINE actors, including anonymous spectators, not tabs.
 const online=new Set(players.filter(p=>typeof p.id==='string'&&Number.isSafeInteger(p.lastActive)&&p.lastActive<=now&&now-p.lastActive<180*86400000&&visitState(p,visits,now).online).map(p=>p.id));
 if(online.size<CPU_MIN_ONLINE)for(const g of activeGuests(await tx.get(GUEST_KEY),now))if(typeof g.id==='string'&&now-g.lastActive<GUEST_ACTIVE)online.add(g.id);
 if(online.size<CPU_MIN_ONLINE)return {started:false,reason:'online_minimum'};
 const candidates=players.filter(p=>fresh(p,visits?.[p.id],now)&&ARENA_UNITS.some(u=>p.gamerUnitClears?.[u]>=4));
 const entries={};
 // Only online, server-eligible owners; per-unit storage avoids a giant value.
 for(const p of candidates){
  const units={};
  for(const unit of ARENA_UNITS)if(p.gamerUnitClears?.[unit]>=4){
   const saved=await tx.get(arenaEntryUnitKey(p.id,unit));
   if(saved?.entry?.evidence?.length)units[unit]=saved.entry;
  }
  entries[p.id]={units};
 }
 const pair=selectArenaCpuPair(candidates,visits,entries,now,{previousPair:meta.previousPair,random});
 if(!pair){if(!probe)await tx.put(CPU_SCHEDULE_KEY,{...meta,nextCheckAt:now+CPU_RECHECK_MS});return {started:false,reason:'no_pair'}}
 if(probe)return {started:false,available:true};
 const reserved=reserveArenaCpu(rooms,now,stored,id);
 if(!reserved.acquired)return {started:false,reason:'occupied'};
 const match=newArenaCpuMatch({id,pair,now,seed});
 const ledger={...newExpectMatch(id,now,{white:pair.white.owner,black:pair.black.owner}),kind:'CPU',transactional:true};
 await tx.put(ARENA_SLOT_KEY,reserved.slot);await tx.put(CPU_MATCH_KEY,match);await tx.put(EXPECT_ACTIVE_KEY,ledger);await tx.put(expectLedgerKey(id),ledger);
 await tx.put(CPU_SCHEDULE_KEY,{...meta,starts:meta.starts+1,nextCheckAt:now+CPU_BETWEEN_MATCHES_MS,previousPair:[pair.white.owner,pair.black.owner]});
 return {started:true,match};
}
// Persist claim before any long-running isolated computation. Only the matching
// token may commit its response, including after unrelated human game writes.
export async function claimStoredArenaCpuTurn(tx,now,token){
 const match=await tx.get(CPU_MATCH_KEY),slot=await tx.get(ARENA_SLOT_KEY);
 if(!match||slot?.kind!=='CPU'||slot.id!==match.id)return null;
 const result=claimArenaCpuTurn(match,now,token);
 if(result.match!==match)await tx.put(CPU_MATCH_KEY,result.match);
 return result;
}
export async function completeStoredArenaCpuTurn(tx,id,token,move,now){
 const match=await tx.get(CPU_MATCH_KEY),slot=await tx.get(ARENA_SLOT_KEY);
 if(!match||match.id!==id||slot?.kind!=='CPU'||slot.id!==id)return null;
 const result=move?finishArenaCpuTurn(match,token,move,now):{match:failArenaCpuTurn(match,token,now),accepted:false};
 if(result.match!==match)await tx.put(CPU_MATCH_KEY,result.match);
 return result;
}
// Call only AFTER the authoritative outcome and all point liabilities have been
// persisted in the same transaction. An unacknowledged terminal match retains slot.
export async function releaseSettledArenaCpu(tx,id,now,{deferred=false}={}){
 const match=await tx.get(CPU_MATCH_KEY),slot=await tx.get(ARENA_SLOT_KEY);
 if(!match?.finish||match.id!==id||slot?.kind!=='CPU'||slot.id!==id)return false;
 const ledger=await tx.get(expectLedgerKey(id));if(ledger?.id!==id)return false;
 if(!ledger.settled){
  if(!deferred||!ledger.finish||!['missing_account','balance_limit'].includes(ledger.pendingReason)||!(await tx.get(EXPECT_PENDING_KEY)??[]).includes(id))return false;
 }
 const meta=schedule(await tx.get(CPU_SCHEDULE_KEY),now);
 await tx.put(CPU_SCHEDULE_KEY,{...meta,nextCheckAt:now+CPU_BETWEEN_MATCHES_MS});
 await tx.put(ARENA_SLOT_KEY,releaseArenaCpu(slot,id));await tx.delete(CPU_MATCH_KEY);return true;
}
export function arenaCpuDue(match){return !match||match.finish?Infinity:Math.min(match.expiresAt,match.job?.expiresAt??match.nextAt,match.battle.deadline)}

// Atomically commit CPU outcome, all balance changes, receipt and shared slot
// release. A recoverable accounting error may release only after its full
// liability is durably indexed; retries use the original ledger, never a new match.
export async function settleStoredArenaCpu(tx,playerKey,now,{retry=false}={}){
 const match=await tx.get(CPU_MATCH_KEY),slot=await tx.get(ARENA_SLOT_KEY);
 if(!match?.finish||slot?.kind!=='CPU'||slot.id!==match.id)return {settled:false,reason:'not_finished'};
 let state=await tx.get(EXPECT_ACTIVE_KEY);
 if(state?.id!==match.id||state.kind!=='CPU'||!state.transactional)return {settled:false,reason:'ledger_mismatch'};
 if(!state.finish)state={...state,finish:match.finish};
 if(state.pendingReason&&retry){
  const key='arena-cpu-settlement-retry-v1',last=await tx.get(key);
  if(last?.id===match.id&&now-last.at<60000)return {settled:false,reason:state.pendingReason};
  await tx.put(key,{id:match.id,at:now});
 }
 const players=await tx.get(playerKey)??[];
 const result=await settleExpectTransaction(tx,state,players,{retry});
 if(!result.state?.settled){
  const reason=result.state?.pendingReason??'settlement_failed';
  const deferred=['missing_account','balance_limit'].includes(reason)&&await releaseSettledArenaCpu(tx,match.id,now,{deferred:true});
  return {settled:false,reason,deferred};
 }
 if(result.players!==players)await tx.put(playerKey,result.players);
 if(!await releaseSettledArenaCpu(tx,match.id,now))throw Error('arena_release_failed');
 return {settled:true,match,receipt:result.state.settled};
}
