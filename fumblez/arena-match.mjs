// Feature candidate. Caller must hold the existing ARENA transaction.
// Never send the stored match or its private future event list to a client.
import {simulate} from './engine.mjs';
import {frames,INTRO_DURATION_MS,ARENA_PRESENTATION_VERSION,introDuration,arenaFrameDelay} from './playback.mjs';
import {ARENA_SLOT_KEY,activeArenaSlot,arenaProfile} from '../arena-broadcast.mjs';
import {EXPECT_ACTIVE_KEY,EXPECT_PENDING_KEY,expectLedgerKey,newExpectMatch,openExpectIntro,markExpectViewed,commitExpectStake,settleExpectTransaction} from '../arena-expect.mjs';
export const FUMBLEZ_MATCH_KEY='arena-fumblez-match-v1',FUMBLEZ_SCHEDULE_KEY='arena-fumblez-schedule-v1';
export const FUMBLEZ_LAST_MATCH_KEY='arena-fumblez-last-match-v1';
export const INTRO_MS=INTRO_DURATION_MS,PREDICTION_MS=30000,MAX_MATCH_BYTES=96000;
const sides=['white','black'];
const LEGACY_BROADCAST_SPEED=2,FAST_BROADCAST_SPEED=8;
const validId=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id);
export function buildFumblezMatch({id,pair,now,seed,players,rulesVersion=1}){
 if(!validId(id)||!Number.isSafeInteger(now)||now<0||!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff||!pair?.white?.owner||!pair?.black?.owner||pair.white.owner===pair.black.owner)throw Error('invalid_match');
 const battle=simulate(pair.black.team,pair.white.team,{seed,rulesVersion,blackAllowCustomization:rulesVersion>=4,whiteAllowCustomization:rulesVersion>=4,blackAllowPatches:rulesVersion>=5,whiteAllowPatches:rulesVersion>=5});
 if(!battle.winner)return null; // no broadcast or points for a preflight failure
 const presentationVersion=rulesVersion>=26?5:rulesVersion>=14?4:ARENA_PRESENTATION_VERSION;
 const BROADCAST_SPEED=presentationVersion>=5?FAST_BROADCAST_SPEED:LEGACY_BROADCAST_SPEED;
 const introAt=now+Math.ceil(introDuration(presentationVersion)/BROADCAST_SPEED),startsAt=introAt+PREDICTION_MS;
 // Only compact authoritative events are stored; animation frames are client-derived.
 const timeline=[];let elapsed=0,index=0;
 for(const f of frames(battle,{version:presentationVersion})){
  if(f.kind==='dice'){if(!timeline[index])timeline[index]={at:elapsed,event:battle.events[index]};elapsed+=arenaFrameDelay(f,BROADCAST_SPEED,presentationVersion);if(f.locked.every(row=>!row||row.every(Boolean)))index++;continue;}
  if(f.kind==='impact'){timeline[index]={at:elapsed,event:f.event};elapsed+=arenaFrameDelay(f,BROADCAST_SPEED,presentationVersion);continue;}
  if(f.kind==='event'){if(!timeline[index])timeline[index]={at:elapsed,event:f.event};index++;elapsed+=arenaFrameDelay(f,BROADCAST_SPEED,presentationVersion);}
 }
 if(index!==battle.events.length)throw Error('timeline_mismatch');
 const match={id,kind:'FUMBLEZ',...(rulesVersion>=2?{rulesVersion}:{}),presentationVersion,playbackSpeed:BROADCAST_SPEED,startedAt:now,introAt,startsAt,finishAt:startsAt+Math.ceil(elapsed+1800/BROADCAST_SPEED),
  owners:Object.fromEntries(sides.map(s=>[s,pair[s].owner])),
  profiles:Object.fromEntries(sides.map(s=>[s,arenaProfile(players.find(p=>p.id===pair[s].owner))])),
  cards:Object.fromEntries(sides.map(s=>[s,battle.configs[s].map(c=>({machine:c.machine,pilot:c.pilot,...(c.customization?{customization:c.customization}:{}),...(c.patch?{patch:c.patch}:{})}))])),
  timeline,winner:battle.winner};
 if(new TextEncoder().encode(JSON.stringify(match)).length>MAX_MATCH_BYTES)return null;
 return match;
}
export function publicFumblezMatch(match,now,cursor=0){
 if(!match)return null;
 if(!Number.isSafeInteger(cursor)||cursor<0)throw Error('invalid_cursor');
 const info={id:match.id,kind:'FUMBLEZ',...(match.rulesVersion>=2?{rulesVersion:match.rulesVersion}:{}),presentationVersion:match.presentationVersion??1,playbackSpeed:match.presentationVersion===5&&match.playbackSpeed===8?8:match.playbackSpeed===2?2:1,serverNow:now,profiles:match.profiles,startedAt:match.startedAt,introAt:match.introAt,startsAt:match.startsAt};
 // Card preview is available to replay the opening. No outcome, seed, private
 // allocation or future combat data is exposed while predictions remain open.
 if(now<match.startsAt)return {...info,cards:match.cards,phase:now<match.introAt?'intro':'prediction',events:[],nextCursor:0};
 const elapsed=now-match.startsAt;
 const end=match.timeline.findIndex(e=>e.at>elapsed),available=end<0?match.timeline.length:end;
 const from=Math.min(cursor,available),nextCursor=Math.min(available,from+128);
 const terminal=now>=match.finishAt&&nextCursor===match.timeline.length;
 return {...info,cards:match.cards,phase:terminal?'finished':'battle',events:match.timeline.slice(from,nextCursor),nextCursor,...(terminal?{winner:match.winner}:{})};
}
export async function reserveFumblezMatch(tx,{rooms,match,now}){
 if(!match||now!==match.startedAt)return {started:false,reason:'invalid_match'};
 if(activeArenaSlot(rooms,now,await tx.get(ARENA_SLOT_KEY)))return {started:false,reason:'occupied'};
 if(await tx.get(FUMBLEZ_MATCH_KEY))return {started:false,reason:'match_pending'};
 const prior=await tx.get(EXPECT_ACTIVE_KEY);
 if(prior?.transactional&&!prior.finish&&!prior.settled)return {started:false,reason:'expect_pending'};
 const ledger={...newExpectMatch(match.id,now,match.owners),kind:'FUMBLEZ',transactional:true,predictionOpensAt:match.introAt,predictionClosesAt:match.startsAt};
 await tx.put(FUMBLEZ_MATCH_KEY,match);await tx.put(ARENA_SLOT_KEY,{kind:'FUMBLEZ',id:match.id,startedAt:now});
 await tx.put(EXPECT_ACTIVE_KEY,ledger);await tx.put(expectLedgerKey(match.id),ledger);
 return {started:true};
}
export async function openFumblezPrediction(tx,player,id,now){
 const match=await tx.get(FUMBLEZ_MATCH_KEY),state=await tx.get(EXPECT_ACTIVE_KEY);
 if(!match||match.id!==id||state?.id!==id||state.kind!=='FUMBLEZ')return {eligible:false,remainingMs:0};
 const prior=player?.id&&Object.hasOwn(state.entries,player.id)?state.entries[player.id]:null;
 if(prior&&Number.isSafeInteger(prior.openedAt)&&!prior.stake&&!prior.viewed){await closeFumblezPrediction(tx,player,id);return {eligible:false,remainingMs:0};}
 const r=openExpectIntro(state,player,now);
 if(r.state!==state){await tx.put(EXPECT_ACTIVE_KEY,r.state);await tx.put(expectLedgerKey(id),r.state);}
 return {eligible:r.eligible,remainingMs:r.remainingMs,wallet:r.wallet??null};
}
// Explicitly skipping, or reopening the introduction, closes the account's chance.
export async function closeFumblezPrediction(tx,player,id){
 const match=await tx.get(FUMBLEZ_MATCH_KEY),state=await tx.get(EXPECT_ACTIVE_KEY);
 if(!player?.id||!match||match.id!==id||state?.id!==id||state.kind!=='FUMBLEZ')return false;
 const next=markExpectViewed(state,player.id);
 if(next!==state){await tx.put(EXPECT_ACTIVE_KEY,next);await tx.put(expectLedgerKey(id),next);}
 return true;
}
export async function stakeFumblezPrediction(tx,playerKey,player,id,input,now){
 const match=await tx.get(FUMBLEZ_MATCH_KEY),state=await tx.get(EXPECT_ACTIVE_KEY),players=await tx.get(playerKey)??[];
 if(!match||match.id!==id||state?.id!==id||state.kind!=='FUMBLEZ')return {ok:false,error:'ineligible'};
 const actor=players.find(p=>p.id===player?.id);
 return commitExpectStake(tx,playerKey,players,state,actor,input,now);
}
export async function settleFumblezMatch(tx,playerKey,now){
 const match=await tx.get(FUMBLEZ_MATCH_KEY),slot=await tx.get(ARENA_SLOT_KEY);
 if(!match||slot?.kind!=='FUMBLEZ'||slot.id!==match.id||now<match.finishAt)return {settled:false,reason:'not_finished'};
 let state=await tx.get(EXPECT_ACTIVE_KEY);
 if(state?.kind!=='FUMBLEZ'||state.id!==match.id)return {settled:false,reason:'ledger_mismatch'};
 if(!state.finish)state={...state,finish:{kind:'DECIDED',winner:match.winner,reason:'all_units_destroyed',finishedAt:match.finishAt}};
 const players=await tx.get(playerKey)??[],result=await settleExpectTransaction(tx,state,players,{retry:true});
 const reason=result.state?.pendingReason??'settlement_failed';
 const deferred=!result.state?.settled&&['missing_account','balance_limit'].includes(reason)&&result.state?.finish&&(await tx.get(EXPECT_PENDING_KEY)??[]).includes(match.id);
 if(!result.state?.settled&&!deferred)return {settled:false,reason};
 if(result.players!==players)await tx.put(playerKey,result.players);
 await tx.put(FUMBLEZ_SCHEDULE_KEY,{lastKind:'FUMBLEZ',lastFumblezAt:now});
 await tx.put(FUMBLEZ_LAST_MATCH_KEY,match);await tx.put(ARENA_SLOT_KEY,null);await tx.delete(FUMBLEZ_MATCH_KEY);
 return deferred?{settled:false,deferred:true,reason}:{settled:true};
}
