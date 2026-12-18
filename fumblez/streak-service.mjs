import {normalizeDraft} from './arena-entry.mjs';
import {completeTeam,seededRandom,simulate} from './engine.mjs';
import {allowedPlayerPilots,allowedCpuPilots,ownedPatches} from './card-access.mjs';
import {profileFields,addChips,chipFields} from '../player-account.mjs';
export const STREAK_RANK_KEY='fumblez-streak-rank-v1';
export const streakKey=id=>'fumblez-streak-v1:'+id;
const ok=body=>({status:200,body}),fail=(status,error)=>({status,body:{error}});
const empty=()=>({best:0,bestTeam:null,current:0,team:null,pending:null,last:null});
export const streakReward=count=>Number.isSafeInteger(count)&&count>0?Math.floor(count/5)*5:0;
const publicState=s=>({...(s.lastOpponent?{lastOpponent:s.lastOpponent}:{}),...(s.reward?{reward:s.reward}:{}),best:s.best,bestTeam:s.bestTeam,current:s.current,team:s.team,pending:s.pending?{id:s.pending.id,seed:s.pending.seed,...(s.pending.rulesVersion>=2?{rulesVersion:s.pending.rulesVersion}:{}),...(s.pending.cpuAllowedPilots?{cpuAllowedPilots:s.pending.cpuAllowedPilots}:{}),...(s.pending.checkpoint?{checkpoint:s.pending.checkpoint}:{})}:null,last:s.last,...(s.team&&s.rulesVersion>=2?{rulesVersion:s.rulesVersion}:{}),...(s.bestRulesVersion>=2?{bestRulesVersion:s.bestRulesVersion}:{})});
const rand=()=>crypto.getRandomValues(new Uint32Array(1))[0];
function simulateStreak(team,seed,version,cpuAllowedPilots){
 return simulate([],team,{seed,rulesVersion:version,blackAutoCustomize:version>=6,whiteAllowCustomization:version>=4,whiteAllowPatches:version>=5,...(cpuAllowedPilots?{blackAllowedPilots:cpuAllowedPilots}:{})});
}
const lossReview=(match,version,count)=>({rulesVersion:version,streak:count,black:structuredClone(match.configs.black),white:structuredClone(match.configs.white)});
// Server commits a single pending opponent and outcome before revealing its seed.
// A pending battle can only be resumed, settled once, or forfeited by ending the run.
export async function streakRequest(tx,players,actor,input,now,{random=rand,id=()=>crypto.randomUUID(),rulesVersion=1,playerKey=null,requireClientVersion=false}={}){
 const clientVersion=input?.clientRulesVersion;
 if(clientVersion!==undefined){if(![3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26].includes(clientVersion))return fail(400,'invalid_input');const {clientRulesVersion:ignored,...rest}=input;input=rest;}
 const mode=input?.mode,keys=mode==='start'?['action','mode','team']:mode==='finish'?['action','mode','id']:mode==='checkpoint'?['action','mode','id','cursor','reduced','version']:['action','mode'];
 if(!input||!['ranking','read','start','next','finish','end','checkpoint'].includes(mode)||Object.keys(input).length!==keys.length||keys.some(k=>!Object.hasOwn(input,k)))return fail(400,'invalid_input');
 if(mode==='ranking'){
  const ranks=await tx.get(STREAK_RANK_KEY)??{};
  const rows=players.filter(p=>Number.isSafeInteger(ranks[p.id]?.best)&&ranks[p.id].best>0).sort((a,b)=>ranks[b.id].best-ranks[a.id].best||ranks[a.id].at-ranks[b.id].at||a.id.localeCompare(b.id));
  return ok({top:rows.slice(0,10).map((p,i)=>({rank:i+1,name:p.name,icon:profileFields(p).icon,streak:ranks[p.id].best}))});
 }
 if(!actor||!players.some(p=>p.id===actor.id))return fail(403,'forbidden');
 const key=streakKey(actor.id),s=await tx.get(key)??empty();
 const requiredVersion=mode==='start'?rulesVersion:s.rulesVersion??1;
 if(requireClientVersion&&requiredVersion>=3&&!(clientVersion>=requiredVersion&&clientVersion<=26))return fail(409,'upgrade_required');
 const state=()=>({...publicState(s),...(playerKey!==null?{rewardEnabled:true}:{})});
 if(mode==='read')return ok(state());
 // Credit earned wins and close the run in the SAME storage transaction.
 // Unsettled battles are forfeited, never counted as wins.
 const closeRun=async reason=>{
  if(!s.team)return;
  const count=s.current,amount=streakReward(count);
  if(playerKey!==null){
   const p=players.find(p=>p.id===actor.id);
   const before=chipFields(p).chips;
   if(amount>0){addChips(p,amount,now);await tx.put(playerKey,players);}
   s.reward={streak:count,chips:chipFields(p).chips-before,reason};
  }
  s.team=null;s.current=0;s.pending=null;delete s.rulesVersion;delete s.cpuAllowedPilots;
 };
 if(mode==='end'){if(s.team){await closeRun('end');s.last=null;await tx.put(key,s);}return ok(state());}
 if(mode==='checkpoint'){
  if(!s.pending||input.id!==s.pending.id)return fail(409,'streak_match_missing');
  if(!Number.isSafeInteger(input.cursor)||input.cursor<0||input.cursor>1000000||typeof input.reduced!=='boolean'||input.version!==2)return fail(400,'invalid_checkpoint');
  const old=s.pending.checkpoint;
  if(old&&(old.reduced!==input.reduced||old.version!==input.version))return fail(409,'checkpoint_version_mismatch');
  if(!old||input.cursor>old.cursor){s.pending.checkpoint={cursor:input.cursor,reduced:input.reduced,version:input.version};await tx.put(key,s);}
  return ok(state());
 }
 if(mode==='finish'){
  if(s.last?.id===input.id&&typeof input.id==='string')return ok(state());
  if(!s.pending||input.id!==s.pending.id)return fail(409,'streak_match_missing');
  const {winner,id:matchId}=s.pending;
  if(winner!=='white'){
   const version=s.pending.rulesVersion??s.rulesVersion??1;
   s.lastOpponent=s.pending.lossReview??lossReview(simulateStreak(s.team,s.pending.seed,version,s.pending.cpuAllowedPilots??s.cpuAllowedPilots),version,s.current);
  }
  s.pending=null;s.last={id:matchId,winner};
  if(winner==='white'){
   s.current++;
   if(s.current>s.best){s.best=s.current;s.bestTeam=structuredClone(s.team);if(s.rulesVersion>=2)s.bestRulesVersion=s.rulesVersion;else delete s.bestRulesVersion;const ranks=await tx.get(STREAK_RANK_KEY)??{};ranks[actor.id]={best:s.best,at:now};await tx.put(STREAK_RANK_KEY,ranks);}
  }else{await closeRun('loss');}
  await tx.put(key,s);return ok(state());
 }
 if(mode==='start'){
  if(s.team||s.pending)return fail(409,'streak_active');
  try{const allowedPilots=rulesVersion>=2?rulesVersion>=13?null:allowedPlayerPilots(actor):null;s.team=completeTeam(normalizeDraft(input.team,{rulesVersion,allowedPilots,patchInventory:rulesVersion>=5&&rulesVersion<13?ownedPatches(actor):null}),seededRandom(random()),{rulesVersion,allowedPilots,allowCustomization:rulesVersion>=4,allowPatches:rulesVersion>=5});if(rulesVersion>=2)s.rulesVersion=rulesVersion;else delete s.rulesVersion;}catch(e){return fail(400,e.message);}
  s.current=0;s.last=null;delete s.reward;
  if(rulesVersion>=2)s.cpuAllowedPilots=allowedCpuPilots(actor,rulesVersion);else delete s.cpuAllowedPilots;
 }else{
  if(!s.team)return fail(409,'streak_inactive');
  if(s.pending)return ok(state());
 }
 const seed=random();
 // Freeze the card pool for the entire active streak. Only start chooses
 // the current release rules; next preserves the run's original version.
 const version=s.rulesVersion??1;
 const match=simulateStreak(s.team,seed,version,s.cpuAllowedPilots);
 s.pending={id:id(),seed,winner:match.winner??null,...(match.winner!=='white'?{lossReview:lossReview(match,version,s.current)}:{}),...(version>=2?{rulesVersion:version}:{}),...(s.cpuAllowedPilots?{cpuAllowedPilots:s.cpuAllowedPilots.slice()}:{})};
 await tx.put(key,s);return ok(state());
}
export async function deleteStreak(tx,id){
 await tx.delete(streakKey(id));
 const ranks=await tx.get(STREAK_RANK_KEY)??{};
 if(Object.hasOwn(ranks,id)){delete ranks[id];await tx.put(STREAK_RANK_KEY,ranks);}
}
