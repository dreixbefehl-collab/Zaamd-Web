// Candidate authoritative three-seat guide. Not wired to a live API.
// The caller resolves the account or guest from a session and runs this
// function inside one storage transaction. Never trust a client result.
import {createHash,randomBytes} from 'node:crypto';
import {GUIDE_DICE_VIEW_MS,guideFarewell} from './deck-guide.mjs';
import {createMatch,advanceMatch,choose,publicMatch,guideCpuEntries,stagedCpuEntries} from './deck-play.mjs';
import {candidateVictoryChips} from './session.mjs';
import {recordCpuBest} from './ranking.mjs';
import {starterDeck} from './pilot-deck.mjs';
import {addChips,chipFields} from '../player-account.mjs';
const validId=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);
const tokenOk=t=>typeof t==='string'&&/^[a-f0-9]{64}$/.test(t);
const digest=t=>createHash('sha256').update('br-guide-v1:'+t).digest('hex');
const key=(id,guest)=>'br:guide:v1:'+(guest?'guest:':'account:')+id;
const receiptKey=token=>'br:guide:v1:receipt:'+digest(token);
const ok=body=>({status:200,body}),fail=(status,error)=>({status,body:{error}});
const exact=(input,keys)=>input&&typeof input==='object'&&Object.keys(input).sort().join(',')===keys;
const GUIDE_WAIT_MS=86400000, GUIDE_PAUSE_GRACE_MS=2000, GUIDE_RESUME_MIN_MS=300;
const view=(r,id,now)=>({matchId:r.id,self:id,serverNow:now,pausedAt:r.pausedAt??null,match:{...publicMatch(r.game,id),unifiedCombat:true},receipt:r.receipt??null});
function extendGuideWindow(r,id){
 const w=r.game.window;
 if(!w||r.extendedWindow===w.id)return;
 r.extendedWindow=w.id;
 if(w.kind==='result'){w.deadline+=GUIDE_DICE_VIEW_MS;w.normalMs+=GUIDE_DICE_VIEW_MS;}
 if(Object.keys(w.options[id]??{}).length){w.attentionMs=0;w.deadline=w.openedAt+GUIDE_WAIT_MS;}
}
// Candidate continuation: actual wins only, separate stage offset, same leaderboard.
// All settlement happens in the caller's durable transaction.
async function guidedStageRequest(tx,storageKey,r,id,p,players,input,now,{cards,playerKey,newToken,random,guest=false}){
 const rk=guest&&r?.receipt?receiptKey(r.claimToken??r.id):null,claim=rk?await tx.get(rk):null;
 if(guest&&(!claim||claim.guestId!==id||claim.owner!==null))return input.mode==='stage-status'?ok({match:null}):fail(409,'guest_br_guide_unavailable');
 if(input.mode==='stage-status'&&exact(input,'mode')){const c=r?.continuation;if(!r?.receipt||!c||c.cancelled||c.receipt?.won===false)return ok({match:null});return ok({...view(c,id,now),stage:c.stage,wins:c.wins,draft:r.draft??null});}
 if(!r?.receipt)return fail(409,'guide_incomplete');
 let c=r.continuation;
 const mode=input.mode;
 const reply=()=>ok({...view(c,id,now),stage:c.stage,wins:c.wins});
 const persist=async()=>{await tx.put(storageKey,r);return reply();};
 if(mode==='stage-start'&&exact(input,'matchId,mode')){
  if(c&&!c.cancelled&&c.previousId===input.matchId)return reply();
  if(!c&&input.matchId!==r.id||c&&(c.cancelled||input.matchId!==c.id||c.receipt?.won!==true))return fail(409,'guide_changed');
  const old=r.draft??r.game.battle.players[id],token=newToken();
  if(!old||!tokenOk(token)||token===r.id||token===c?.id)throw Error('invalid_token');
  const stage=c?c.stage+1:2,wins=c?.wins??0;
  const draft={id,machine:old.machine,pilot:old.pilot??old.deck?.main?.pilot,deck:starterDeck(cards),counts:[3,3,3],formCounts:[3,3,3]};
  const game=createMatch(stagedCpuEntries(draft,cards,stage,random).map((e,i)=>i?{...e,id:'guide-cpu-'+(i-1)}:e),cards,now,random,{opening:true,practice:true,instantChoices:true,unifiedCombat:true});
  c=r.continuation={id:token,previousId:input.matchId,stage,wins,game,receipt:null};
  extendGuideWindow(c,id);return persist();
 }
 if(!c)return fail(409,'guide_changed');
 if(mode==='stage-cancel'&&exact(input,'matchId,mode')&&input.matchId===c.id){
  if(c.game.battle.winner&&!c.receipt)return fail(409,'guide_incomplete');
  c.cancelled=true;return persist();
 }
 if(c.cancelled)return fail(409,'guide_changed');
 if(['stage-pause','stage-resume'].includes(mode)&&exact(input,'matchId,mode,windowId')&&input.matchId===c.id){
  const w=c.game.window;if(c.receipt||!w||w.id!==input.windowId)return fail(409,'guide_changed');
  if(mode==='stage-pause'&&c.pausedAt==null){if(now>=w.deadline+GUIDE_PAUSE_GRACE_MS)return fail(409,'selection_closed');c.pausedAt=Math.min(now,Math.max(w.openedAt,w.deadline-GUIDE_RESUME_MIN_MS));}
  if(mode==='stage-resume'&&c.pausedAt!=null){const elapsed=now-c.pausedAt;w.openedAt+=elapsed;w.deadline+=elapsed;c.pausedAt=null;}
  return persist();
 }
 if(!(mode==='stage-read'&&exact(input,'mode'))&&!(mode==='stage-choose'&&exact(input,'field,matchId,mode,value,windowId')&&input.matchId===c.id))return fail(400,'invalid_input');
 if(c.pausedAt!=null)return mode==='stage-choose'?fail(409,'guide_paused'):reply();
 if(!c.receipt&&c.game.window){
  if(mode==='stage-choose'){try{choose(c.game,id,input.windowId,input.field,input.value,now);}catch{return fail(409,'selection_closed');}}
  advanceMatch(c.game,now,random);extendGuideWindow(c,id);
 }
 if(!c.receipt&&!c.game.window&&c.game.battle.winner){
  const won=c.game.battle.winner===id;let chips=0;
  let pending=0;
  if(won){c.wins++;const amount=candidateVictoryChips('cpu',c.stage);if(guest){pending=amount;claim.stageChips=(claim.stageChips??0)+amount;claim.bestWins=Math.max(claim.bestWins??0,c.wins);if(!Number.isSafeInteger(claim.stageChips))throw Error('reward_overflow');await tx.put(rk,claim);}else{const before=chipFields(p).chips;addChips(p,amount,now);chips=chipFields(p).chips-before;await tx.put(playerKey,players);await recordCpuBest(tx,id,c.wins,now);}}
  c.receipt={won,chips,...(guest?{pending}:{balance:chipFields(p).chips})};
 }
 return persist();
}
export async function battleRoyalGuideRequest(tx,actor,input,now,{cards,playerKey,newToken=()=>randomBytes(32).toString('hex'),random=Math.random}={}){
 if(!validId(actor?.id))return fail(403,'forbidden');
 if(!Number.isSafeInteger(now)||now<0||typeof playerKey!=='string')throw Error('server_context_required');
 const id=actor.id,guest=actor.guest===true,players=guest?[]:await tx.get(playerKey)??[],p=players.find(p=>p.id===id);
 if(!guest&&!p)return fail(403,'forbidden');
 const storageKey=key(id,guest);let r=await tx.get(storageKey);
 const mode=input?.mode;
 if(mode==='first-status'&&exact(input,'mode')){if(!r||r.receipt||r.pausedAt!=null&&now-r.pausedAt>GUIDE_WAIT_MS)return ok({match:null});return ok({...view(r,id,now),stage:1,draft:r.draft??null});}
 if(typeof mode==='string'&&mode.startsWith('stage-'))return guidedStageRequest(tx,storageKey,r,id,p,players,input,now,{cards,playerKey,newToken,random,guest});
 if((mode==='start'||mode==='replay-start')&&exact(input,'machine,mode,pilot')){
  if(r&&!r.receipt)return fail(409,'guide_active');
  let claimToken=null;if(mode==='replay-start'){if(!guest||!r?.receipt)return fail(409,'guide_incomplete');claimToken=r.claimToken??r.id;const claim=await tx.get(receiptKey(claimToken));if(!claim||claim.owner!==null||claim.guestId!==id)return fail(409,'guest_br_guide_unavailable');}else if(guest&&r?.receipt)return fail(409,'guide_completed');
  if(!cards.machines.some(m=>m.name===input.machine)||!cards.pilots.some(c=>c.id===input.pilot&&c.chipPrice===0))return fail(400,'invalid_card');
  const token=newToken();if(!tokenOk(token)||await tx.get(receiptKey(token))||r?.id===token)throw Error('invalid_token');
  const deck=starterDeck(cards);
  const entries=guideCpuEntries({id,machine:input.machine,pilot:input.pilot,deck,counts:[3,3,3],formCounts:[3,3,3]},cards,random).map((entry,i)=>i?{...entry,id:'guide-cpu-'+(i-1)}:entry);
  r={id:token,...(claimToken?{claimToken,previousGuide:{id:claimToken,receipt:{...r.receipt,pending:15,token:claimToken},draft:r.draft,game:r.game}}:{}),draft:{machine:input.machine,pilot:input.pilot},game:createMatch(entries,cards,now,random,{opening:true,practice:true,instantChoices:true,unifiedCombat:true,guideDemo:true}),receipt:null};
  extendGuideWindow(r,id);await tx.put(storageKey,r);return ok(view(r,id,now));
 }
 if(mode==='read'&&exact(input,'mode')&&!r)return ok({match:null,matchId:null,receipt:null});
 if(!r)return fail(409,'guide_changed');
 if(r.pausedAt!=null&&now-r.pausedAt>GUIDE_WAIT_MS){if(!r.receipt){if(r.previousGuide)await tx.put(storageKey,r.previousGuide);else await tx.delete(storageKey);}return fail(409,'guide_expired');}
 if(mode==='cancel'&&exact(input,'matchId,mode')&&input.matchId===r.id){if(!r.receipt){if(r.previousGuide)await tx.put(storageKey,r.previousGuide);else await tx.delete(storageKey);}return ok({cancelled:!r.receipt});}
 if(mode==='farewell'&&exact(input,'matchId,mode,page')&&input.matchId===r.id){
  if(r.game.window||!r.game.battle.winner)return fail(409,'guide_incomplete');
  const total=guideFarewell(r.game.battle.winner,id).split('\n').filter(Boolean).length;
  const next=r.farewellNext??0;
  if(!Number.isSafeInteger(input.page)||input.page<0||input.page>=total||input.page>next)return fail(409,'guide_page_order');
  if(input.page===next){r.farewellNext=next+1;await tx.put(storageKey,r);}
  return ok({next:r.farewellNext??0,total});
 }
 if(mode==='finish'&&exact(input,'matchId,mode')&&input.matchId===r.id){
  if(r.receipt)return ok({...r.receipt,replayed:true});
  if(r.game.window||!r.game.battle.winner)return fail(409,'guide_incomplete');
  if((r.farewellNext??0)!==guideFarewell(r.game.battle.winner,id).split('\n').filter(Boolean).length)return fail(409,'guide_farewell_incomplete');
  let chips=0,pending=0;
  if(guest){const k=receiptKey(r.claimToken??r.id);if(r.claimToken){const claim=await tx.get(k);if(!claim||claim.owner!==null||claim.guestId!==id)return fail(409,'guest_br_guide_unavailable');delete r.previousGuide;}else{if(await tx.get(k))throw Error('duplicate_guide_token');await tx.put(k,{guestId:id,completedAt:now,owner:null});pending=15;}}
  else if(p.brGuideCompletionV1!==true){const before=chipFields(p).chips;addChips(p,15,now);chips=chipFields(p).chips-before;p.brGuideCompletionV1=true;await tx.put(playerKey,players);}
  r.receipt={winner:r.game.battle.winner,chips,pending,...(guest?{token:r.claimToken??r.id}:{balance:chipFields(p).chips})};await tx.put(storageKey,r);return ok({...r.receipt,replayed:false});
 }
 if(['pause','resume'].includes(mode)&&exact(input,'matchId,mode,windowId')&&input.matchId===r.id){
  const w=r.game.window;
  if(r.receipt||!w||w.id!==input.windowId)return fail(409,'guide_changed');
  if(mode==='pause'&&r.pausedAt==null){
   // A guide pause is serialized with read/choose. A delayed request may
   // freeze the same, not-yet-advanced window, never rewind another window.
   if(now>=w.deadline+GUIDE_PAUSE_GRACE_MS)return fail(409,'selection_closed');
   r.pausedAt=Math.min(now,Math.max(w.openedAt,w.deadline-GUIDE_RESUME_MIN_MS));await tx.put(storageKey,r);
  }
  if(mode==='resume'&&r.pausedAt!=null){const elapsed=now-r.pausedAt;w.openedAt+=elapsed;w.deadline+=elapsed;r.pausedAt=null;await tx.put(storageKey,r);}
  return ok(view(r,id,now));
 }
 if(!(mode==='read'&&exact(input,'mode'))&&!(mode==='choose'&&exact(input,'field,matchId,mode,value,windowId')&&input.matchId===r.id))return fail(400,'invalid_input');
 if(r.pausedAt!=null){if(mode==='choose')return fail(409,'guide_paused');return ok(view(r,id,now));}
 if(!r.receipt&&r.game.window){
  if(mode==='choose'){try{choose(r.game,id,input.windowId,input.field,input.value,now);}catch{return fail(409,'selection_closed');}}
  advanceMatch(r.game,now,random);extendGuideWindow(r,id);await tx.put(storageKey,r);
 }
 return ok(view(r,id,now));
}
export async function prepareGuestBattleRoyalGuide(tx,token){
 if(!tokenOk(token))return {error:'invalid_guest_br_guide'};
 const k=receiptKey(token),r=await tx.get(k);
 if(!r||!validId(r.guestId)||!Number.isSafeInteger(r.completedAt)||r.owner!==null)return {error:'guest_br_guide_unavailable'};
 return {key:k,receipt:r};
}
export async function applyGuestBattleRoyalGuide(tx,p,prepared,now){
 const r=await tx.get(prepared.key);if(!r||r.owner!==null||r.guestId!==prepared.receipt.guestId||p.brGuideCompletionV1===true)throw Error('guest_br_guide_unavailable');
 const before=chipFields(p).chips;addChips(p,15+(r.stageChips??0),now);p.brGuideCompletionV1=true;if((r.bestWins??0)>0)await recordCpuBest(tx,p.id,r.bestWins,now);
 await tx.put(prepared.key,{...r,owner:p.id,claimedAt:now});return {awarded:chipFields(p).chips-before};
}
