// Candidate authoritative three-seat guide. Not wired to a live API.
// The caller resolves the account or guest from a session and runs this
// function inside one storage transaction. Never trust a client result.
import {createHash,randomBytes} from 'node:crypto';
import {createMatch,advanceMatch,choose,publicMatch} from './deck-play.mjs';
import {starterDeck} from './pilot-deck.mjs';
import {addChips,chipFields} from '../player-account.mjs';
const validId=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);
const tokenOk=t=>typeof t==='string'&&/^[a-f0-9]{64}$/.test(t);
const digest=t=>createHash('sha256').update('br-guide-v1:'+t).digest('hex');
const key=(id,guest)=>'br:guide:v1:'+(guest?'guest:':'account:')+id;
const receiptKey=token=>'br:guide:v1:receipt:'+digest(token);
const ok=body=>({status:200,body}),fail=(status,error)=>({status,body:{error}});
const exact=(input,keys)=>input&&typeof input==='object'&&Object.keys(input).sort().join(',')===keys;
const view=(r,id)=>({matchId:r.id,match:publicMatch(r.game,id),receipt:r.receipt??null});
export async function battleRoyalGuideRequest(tx,actor,input,now,{cards,playerKey,newToken=()=>randomBytes(32).toString('hex'),random=Math.random}={}){
 if(!validId(actor?.id))return fail(403,'forbidden');
 if(!Number.isSafeInteger(now)||now<0||typeof playerKey!=='string')throw Error('server_context_required');
 const id=actor.id,guest=actor.guest===true,players=guest?[]:await tx.get(playerKey)??[],p=players.find(p=>p.id===id);
 if(!guest&&!p)return fail(403,'forbidden');
 const storageKey=key(id,guest);let r=await tx.get(storageKey);
 const mode=input?.mode;
 if(mode==='start'&&exact(input,'machine,mode,pilot')){
  if(r&&!r.receipt)return fail(409,'guide_active');
  if(!cards.machines.some(m=>m.name===input.machine)||!cards.pilots.some(c=>c.id===input.pilot&&c.chipPrice===0))return fail(400,'invalid_card');
  const token=newToken();if(!tokenOk(token)||await tx.get(receiptKey(token))||r?.id===token)throw Error('invalid_token');
  const pick=xs=>xs[Math.floor(random()*xs.length)],normal=cards.pilots.filter(p=>p.chipPrice===0),deck=starterDeck(cards);
  const entries=[{id,machine:input.machine,pilot:input.pilot,deck,cpu:false,counts:[3,3,3],formCounts:[3,3,3]},...Array.from({length:2},(_,i)=>({id:'guide-cpu-'+i,cpu:true,machine:pick(cards.machines).name,pilot:pick(normal).id,deck,counts:[3,3,3],formCounts:[3,3,3]}))];
  r={id:token,game:createMatch(entries,cards,now,random,{opening:true,practice:true,instantChoices:true,unifiedCombat:true}),receipt:null};
  await tx.put(storageKey,r);return ok(view(r,id));
 }
 if(mode==='read'&&exact(input,'mode')&&!r)return ok({match:null,matchId:null,receipt:null});
 if(!r)return fail(409,'guide_changed');
 if(mode==='cancel'&&exact(input,'matchId,mode')&&input.matchId===r.id){if(!r.receipt)await tx.delete(storageKey);return ok({cancelled:!r.receipt});}
 if(mode==='finish'&&exact(input,'matchId,mode')&&input.matchId===r.id){
  if(r.receipt)return ok({...r.receipt,replayed:true});
  if(r.game.window||!r.game.battle.winner)return fail(409,'guide_incomplete');
  let chips=0,pending=0;
  if(guest){const k=receiptKey(r.id);if(await tx.get(k))throw Error('duplicate_guide_token');await tx.put(k,{guestId:id,completedAt:now,owner:null});pending=15;}
  else if(p.brGuideCompletionV1!==true){const before=chipFields(p).chips;addChips(p,15,now);chips=chipFields(p).chips-before;p.brGuideCompletionV1=true;await tx.put(playerKey,players);}
  r.receipt={winner:r.game.battle.winner,chips,pending,...(guest?{token:r.id}:{balance:chipFields(p).chips})};await tx.put(storageKey,r);return ok({...r.receipt,replayed:false});
 }
 if(!(mode==='read'&&exact(input,'mode'))&&!(mode==='choose'&&exact(input,'field,matchId,mode,value,windowId')&&input.matchId===r.id))return fail(400,'invalid_input');
 if(!r.receipt&&r.game.window){
  if(mode==='choose'){try{choose(r.game,id,input.windowId,input.field,input.value,now);}catch{return fail(409,'selection_closed');}}
  advanceMatch(r.game,now,random);await tx.put(storageKey,r);
 }
 return ok(view(r,id));
}
export async function prepareGuestBattleRoyalGuide(tx,token){
 if(!tokenOk(token))return {error:'invalid_guest_br_guide'};
 const k=receiptKey(token),r=await tx.get(k);
 if(!r||!validId(r.guestId)||!Number.isSafeInteger(r.completedAt)||r.owner!==null)return {error:'guest_br_guide_unavailable'};
 return {key:k,receipt:r};
}
export async function applyGuestBattleRoyalGuide(tx,p,prepared,now){
 const r=await tx.get(prepared.key);if(!r||r.owner!==null||r.guestId!==prepared.receipt.guestId||p.brGuideCompletionV1===true)throw Error('guest_br_guide_unavailable');
 const before=chipFields(p).chips;addChips(p,15,now);p.brGuideCompletionV1=true;
 await tx.put(prepared.key,{...r,owner:p.id,claimedAt:now});return {awarded:chipFields(p).chips-before};
}
