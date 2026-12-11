// Called from the existing serialized ARENA coordinator, not a new polling service.
import {activeArenaSlot,ARENA_SLOT_KEY} from '../arena-broadcast.mjs';
import {visitState} from '../rear-line-presence.mjs';
import {GUEST_KEY,activeGuests,GUEST_ACTIVE} from '../rear-line-guests.mjs';
import {EXPECT_ACTIVE_KEY} from '../arena-expect.mjs';
import {entryKey,selectFumblezPair,chooseBroadcast} from './arena-entry.mjs';
import {buildFumblezMatch,reserveFumblezMatch,FUMBLEZ_SCHEDULE_KEY,FUMBLEZ_MATCH_KEY} from './arena-match.mjs';
export const FUMBLEZ_RECHECK_MS=60000;
const validPlayer=(p,now)=>typeof p.id==='string'&&Number.isSafeInteger(p.lastActive)&&p.lastActive<=now&&now-p.lastActive<180*86400000;
export async function tryScheduleFumblez(tx,{rooms,players,visits,now,id,seed,pressureCap,zaamdAvailable=false,rulesVersion=1}){
 if(activeArenaSlot(rooms,now,await tx.get(ARENA_SLOT_KEY)))return {started:false,reason:'occupied'};
 if(await tx.get(FUMBLEZ_MATCH_KEY))return {started:false,reason:'match_pending'};
 const ledger=await tx.get(EXPECT_ACTIVE_KEY);
 if(ledger?.transactional&&!ledger.finish&&!ledger.settled)return {started:false,reason:'expect_pending'};
 if(pressureCap<6)return {started:false,reason:'pressure'};
 const meta=await tx.get(FUMBLEZ_SCHEDULE_KEY)??{};
 if(now<(meta.nextCheckAt??0))return {started:false,reason:'cooldown'};
 const online=players.filter(p=>validPlayer(p,now)&&visitState(p,visits,now).online);
 const actors=new Set(online.map(p=>p.id));
 if(actors.size<5)for(const g of activeGuests(await tx.get(GUEST_KEY),now))if(now-g.lastActive<GUEST_ACTIVE)actors.add(g.id);
 if(actors.size<5||online.length<2)return {started:false,reason:'online_minimum'};
 const entries=Object.fromEntries(await Promise.all(online.map(async p=>[p.id,await tx.get(entryKey(p.id))])));
 const pair=selectFumblezPair(online,visits,entries,now,{seed,rulesVersion});
 if(!pair){await tx.put(FUMBLEZ_SCHEDULE_KEY,{...meta,nextCheckAt:now+FUMBLEZ_RECHECK_MS});return {started:false,reason:'no_pair'};}
 const kind=chooseBroadcast({now,online:actors.size,fumblezAvailable:true,zaamdAvailable,lastKind:meta.lastKind??null,lastFumblezAt:meta.lastFumblezAt??null});
 if(kind!=='FUMBLEZ')return {started:false,reason:kind==='ZAAMD'?'zaamd_priority':'cooldown'};
 const match=buildFumblezMatch({id,pair,now,seed,players,rulesVersion});
 if(!match){await tx.put(FUMBLEZ_SCHEDULE_KEY,{...meta,nextCheckAt:now+FUMBLEZ_RECHECK_MS});return {started:false,reason:'preflight_failed'};}
 const result=await reserveFumblezMatch(tx,{rooms,match,now});
 if(result.started){await tx.put(FUMBLEZ_SCHEDULE_KEY,{...meta,lastKind:'FUMBLEZ',lastFumblezAt:now,nextCheckAt:now+FUMBLEZ_RECHECK_MS});return {...result,match};}
 return result;
}
export async function noteZaamdBroadcast(tx){
 const meta=await tx.get(FUMBLEZ_SCHEDULE_KEY)??{};
 if(meta.lastKind!=='ZAAMD')await tx.put(FUMBLEZ_SCHEDULE_KEY,{...meta,lastKind:'ZAAMD'});
}
