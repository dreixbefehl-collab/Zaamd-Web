// Deferred guide reward for unregistered players. No live route yet.
// Caller resolves an authenticated guest actor; registration consumes the
// server-issued capability in the same transaction as account creation.
import {createHash,randomBytes} from 'node:crypto';
import {createTeam} from './combat.mjs';
import {pilotCatalog} from './card-catalog.mjs';
import {guideResult,GUIDE_COMPLETION_CHIPS,fourFarewellCount,acknowledgeFourFarewell,fourStageBattle,FOUR_RANK_KEY} from './guide-reward.mjs';
import {stageReward} from './stages.mjs';
import {addChips,chipFields} from '../player-account.mjs';
const valid=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);
const tokenOk=t=>typeof t==='string'&&/^[a-f0-9]{64}$/.test(t);
const digest=t=>createHash('sha256').update('four-guest-guide-v1:'+t).digest('hex');
export const guestGuideKey=id=>'four:v1:guest-guide:'+id;
export const guestGuideReceiptKey=token=>'four:v1:guest-guide-receipt:'+digest(token);
const ok=body=>({status:200,body}),fail=(status,error)=>({status,body:{error}});
const keys=(input,expected)=>input&&typeof input==='object'&&Object.keys(input).sort().join(',')===expected;
export async function guestGuideRequest(tx,actor,input,now,{newToken=()=>randomBytes(32).toString('hex'),random=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296}={}){
 if(actor?.guest!==true||!valid(actor.id))return fail(403,'forbidden');
 if(!Number.isSafeInteger(now)||now<0)throw Error('server_context_required');
 const key=guestGuideKey(actor.id),run=await tx.get(key);
 if(input?.mode==='replay-start'&&keys(input,'mode,team')){
  if(!run?.completed||!tokenOk(run.token))return fail(409,'guide_incomplete');
  const receipt=await tx.get(guestGuideReceiptKey(run.token));if(!receipt||receipt.owner!==null||receipt.guestId!==actor.id)return fail(409,'guest_guide_unavailable');
  if(run.replay&&!run.replay.completed)return fail(409,'guide_active');
  try{createTeam(input.team,'white');if(input.team.some(s=>pilotCatalog[s.pilot].chipPrice))return fail(403,'pilot_locked');}catch{return fail(400,'invalid_team');}
  const token=newToken();if(!tokenOk(token)||token===run.token||digest(token)===run.replay?.hash)throw Error('invalid_token');
  const result=guideResult(input.team);run.continuation=null;run.replay={hash:digest(token),team:structuredClone(input.team),readyAt:now+result.minMs,winner:result.winner,completed:false};receipt.continuationEnded=true;await tx.put(guestGuideReceiptKey(run.token),receipt);await tx.put(key,run);return ok({token,replay:true});
 }
 if(run?.replay&&tokenOk(input?.token)&&run.replay.hash===digest(input.token)){
  const replay=run.replay,rk=guestGuideReceiptKey(run.token),receipt=await tx.get(rk);
  if(!receipt||receipt.owner!==null||receipt.guestId!==actor.id)return fail(409,'guest_guide_unavailable');
  if(input.mode==='cancel'&&keys(input,'mode,token')){if(!replay.completed){delete run.replay;await tx.put(key,run);}return ok({cancelled:!replay.completed});}
  if(input.mode==='farewell'&&keys(input,'mode,page,token')){const result=acknowledgeFourFarewell(replay,input.page,now);if(result.status===200&&!replay.completed)await tx.put(key,run);return result;}
  if(input.mode!=='finish'||!keys(input,'mode,token'))return fail(400,'invalid_input');
  if(replay.completed)return ok({pending:0,token:run.token,replayed:true});
  if(now<replay.readyAt)return fail(409,'guide_incomplete');
  if((replay.farewellNext??0)!==fourFarewellCount(replay.winner))return fail(409,'guide_farewell_incomplete');
  replay.completed=true;run.team=replay.team;receipt.continuationEnded=false;await tx.put(rk,receipt);await tx.put(key,run);return ok({pending:0,token:run.token,replayed:false});
 }
 if(typeof input?.mode==='string'&&input.mode.startsWith('streak-')){
  if(!run?.completed||!tokenOk(run.token))return fail(409,'guide_incomplete');
  const rk=guestGuideReceiptKey(run.token),receipt=await tx.get(rk);
  if(!receipt||receipt.guestId!==actor.id||receipt.owner!==null)return fail(409,'guest_guide_unavailable');
  let c=run.continuation;
  const view=()=>ok({run:c?{team:run.team,guided:true,stage:c.stage,wins:c.wins,match:{id:c.match.id,seed:c.match.seed,receipt:c.match.receipt}}:null});
  const save=async()=>{run.continuation=c;await tx.put(key,run);return view();};
  const create=stage=>{const id=newToken(),seed=Math.floor(random()*4294967296);if(!tokenOk(id)||id===run.token||id===c?.match?.id||!Number.isSafeInteger(seed)||seed<0||seed>4294967295)throw Error('invalid_match');const result=fourStageBattle(run.team,stage,seed);return {id,seed,winner:result.winner,readyAt:now+result.minMs,receipt:null};};
  const mode=input.mode;
  if(mode==='streak-read'&&keys(input,'mode'))return view();
  if(mode==='streak-start'&&keys(input,'mode')){
   if(c)return view();
   if(receipt.continuationEnded||!run.team)return fail(409,'streak_ended');
   c={stage:2,wins:0,match:create(2)};return save();
  }
  if(!c)return fail(409,'streak_changed');
  if(mode==='streak-next'&&keys(input,'id,mode')){
   if(c.previousId===input.id)return view();
   if(c.match.id!==input.id||!c.match.receipt?.won)return fail(409,'streak_changed');
   const previousId=c.match.id,stage=c.stage+1;c={...c,previousId,stage,match:create(stage)};return save();
  }
  if(mode==='streak-end'&&keys(input,'id,mode')&&input.id===c.match.id){receipt.continuationEnded=true;await tx.put(rk,receipt);c=null;return save();}
  if(mode!=='streak-finish'||!keys(input,'id,mode')||input.id!==c.match.id)return fail(400,'invalid_input');
  if(c.match.receipt)return view();
  if(now<c.match.readyAt)return fail(409,'streak_incomplete');
  const won=c.match.winner==='white',pending=won?stageReward(c.stage):0;
  if(won){c.wins++;receipt.stageChips=(receipt.stageChips??0)+pending;receipt.bestWins=Math.max(receipt.bestWins??0,c.wins);if(!Number.isSafeInteger(receipt.stageChips))throw Error('reward_overflow');}
  else receipt.continuationEnded=true;
  await tx.put(rk,receipt);c.match.receipt={winner:c.match.winner,won,chips:0,pending};return save();
 }
 // Only the authenticated guest can recover its own completed receipt.
 // Keep the original reward run intact for all subsequent practice.
 if(input?.mode==='read'&&keys(input,'mode')){
  let receipt=null;
  if(run?.completed&&tokenOk(run.token)&&digest(run.token)===run.hash){
   const saved=await tx.get(guestGuideReceiptKey(run.token));
   if(saved?.guestId===actor.id&&saved.owner===null)receipt={pending:GUIDE_COMPLETION_CHIPS,token:run.token};
  }
  return ok({guest:true,completed:run?.completed===true,receipt,...(run?.replay&&!run.replay.completed?{replayActive:true}:{})});
 }
 if(input?.mode==='start'&&keys(input,'mode,team')){
  if(run)return fail(409,run.completed?'guide_completed':'guide_active');
  try{createTeam(input.team,'white');if(input.team.some(s=>pilotCatalog[s.pilot].chipPrice))return fail(403,'pilot_locked');}catch{return fail(400,'invalid_team');}
  const token=newToken();if(!tokenOk(token)||await tx.get(guestGuideReceiptKey(token)))throw Error('invalid_token');
  const result=guideResult(input.team);
  await tx.put(key,{team:structuredClone(input.team),hash:digest(token),readyAt:now+result.minMs,winner:result.winner,completed:false});
  return ok({token});
 }
 if(input?.mode==='farewell'&&keys(input,'mode,page,token')&&tokenOk(input.token)){
  if(!run||run.hash!==digest(input.token))return fail(409,'guide_changed');
  const r=acknowledgeFourFarewell(run,input.page,now);if(r.status===200&&!run.completed)await tx.put(key,run);return r;
 }
 if(!['finish','cancel'].includes(input?.mode)||!keys(input,'mode,token')||!tokenOk(input.token))return fail(400,'invalid_input');
 if(!run||run.hash!==digest(input.token))return fail(409,'guide_changed');
 if(input.mode==='cancel'){if(!run.completed)await tx.delete(key);return ok({cancelled:!run.completed});}
 if(run.completed)return ok({pending:GUIDE_COMPLETION_CHIPS,token:input.token,replayed:true});
 if(now<run.readyAt)return fail(409,'guide_incomplete');
 if((run.farewellNext??0)!==fourFarewellCount(run.winner))return fail(409,'guide_farewell_incomplete');
 const receiptKey=guestGuideReceiptKey(input.token);
 if(await tx.get(receiptKey))throw Error('duplicate_guide_token');
 await tx.put(receiptKey,{guestId:actor.id,completedAt:now,owner:null});
 await tx.put(key,{...run,completed:true,token:input.token});
 return ok({pending:GUIDE_COMPLETION_CHIPS,token:input.token,replayed:false});
}
// Validate before account creation; no client-provided amount or completion flag.
export async function prepareGuestGuideReward(tx,token){
 if(!tokenOk(token))return {error:'invalid_guest_guide'};
 const key=guestGuideReceiptKey(token),receipt=await tx.get(key);
 if(!receipt||!valid(receipt.guestId)||!Number.isSafeInteger(receipt.completedAt)||receipt.owner!==null)return {error:'guest_guide_unavailable'};
 return {key,receipt};
}
export async function applyGuestGuideReward(tx,player,prepared,now){
 const current=await tx.get(prepared.key);
 if(!current||current.owner!==null||current.guestId!==prepared.receipt.guestId)throw Error('guest_guide_unavailable');
 if(player.fourGuideCompletionV1===true)throw Error('guide_already_claimed');
 const before=chipFields(player).chips;
 addChips(player,GUIDE_COMPLETION_CHIPS+(current.stageChips??0),now);
 if((current.bestWins??0)>0){const ranks=await tx.get(FOUR_RANK_KEY)??{};if(current.bestWins>(ranks[player.id]?.wins??0)){ranks[player.id]={wins:current.bestWins,at:now};await tx.put(FOUR_RANK_KEY,ranks);}}
 player.fourGuideCompletionV1=true;
 const awarded=chipFields(player).chips-before;
 await tx.put(prepared.key,{...current,owner:player.id,claimedAt:now});
 return {awarded};
}
