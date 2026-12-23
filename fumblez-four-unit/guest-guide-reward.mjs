// Deferred guide reward for unregistered players. No live route yet.
// Caller resolves an authenticated guest actor; registration consumes the
// server-issued capability in the same transaction as account creation.
import {createHash,randomBytes} from 'node:crypto';
import {createTeam} from './combat.mjs';
import {pilotCatalog} from './card-catalog.mjs';
import {guideResult,GUIDE_COMPLETION_CHIPS,fourFarewellCount,acknowledgeFourFarewell} from './guide-reward.mjs';
import {addChips,chipFields} from '../player-account.mjs';
const valid=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);
const tokenOk=t=>typeof t==='string'&&/^[a-f0-9]{64}$/.test(t);
const digest=t=>createHash('sha256').update('four-guest-guide-v1:'+t).digest('hex');
export const guestGuideKey=id=>'four:v1:guest-guide:'+id;
export const guestGuideReceiptKey=token=>'four:v1:guest-guide-receipt:'+digest(token);
const ok=body=>({status:200,body}),fail=(status,error)=>({status,body:{error}});
const keys=(input,expected)=>input&&typeof input==='object'&&Object.keys(input).sort().join(',')===expected;
export async function guestGuideRequest(tx,actor,input,now,{newToken=()=>randomBytes(32).toString('hex')}={}){
 if(actor?.guest!==true||!valid(actor.id))return fail(403,'forbidden');
 if(!Number.isSafeInteger(now)||now<0)throw Error('server_context_required');
 const key=guestGuideKey(actor.id),run=await tx.get(key);
 // Only the authenticated guest can recover its own completed receipt.
 // Keep the original reward run intact for all subsequent practice.
 if(input?.mode==='read'&&keys(input,'mode')){
  let receipt=null;
  if(run?.completed&&tokenOk(run.token)&&digest(run.token)===run.hash){
   const saved=await tx.get(guestGuideReceiptKey(run.token));
   if(saved?.guestId===actor.id&&saved.owner===null)receipt={pending:GUIDE_COMPLETION_CHIPS,token:run.token};
  }
  return ok({guest:true,completed:run?.completed===true,receipt});
 }
 if(input?.mode==='start'&&keys(input,'mode,team')){
  if(run)return fail(409,run.completed?'guide_completed':'guide_active');
  try{createTeam(input.team,'white');if(input.team.some(s=>pilotCatalog[s.pilot].chipPrice))return fail(403,'pilot_locked');}catch{return fail(400,'invalid_team');}
  const token=newToken();if(!tokenOk(token)||await tx.get(guestGuideReceiptKey(token)))throw Error('invalid_token');
  const result=guideResult(input.team);
  await tx.put(key,{hash:digest(token),readyAt:now+result.minMs,winner:result.winner,completed:false});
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
 addChips(player,GUIDE_COMPLETION_CHIPS,now);
 player.fourGuideCompletionV1=true;
 const awarded=chipFields(player).chips-before;
 await tx.put(prepared.key,{...current,owner:player.id,claimedAt:now});
 return {awarded};
}
