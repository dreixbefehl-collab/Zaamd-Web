// Anonymous REAR LINE actors: separate from accounts, never credited CHIP.
// Server issues bearer token; only a digest is stored. No public route enabled yet.
import {validVisitStatus,MIN_VISIT_MS} from './rear-line-presence.mjs';
import {targetKey} from './rear-line-likes.mjs';
import {recordActivity} from './rear-line-analytics.mjs';
export const GUEST_KEY='rear-line-guests-v1',GUEST_TTL=24*3600000,GUEST_ACTIVE=5*60000,GUEST_MAX=200;
// Provisioning a credential is not evidence of a browser visit.
export const guestOnline=(g,now)=>g?.presenceConfirmed===true&&Number.isSafeInteger(g.lastActive)&&g.lastActive<=now&&now-g.lastActive<GUEST_ACTIVE;
const randomHex=bytes=>Array.from(crypto.getRandomValues(new Uint8Array(bytes)),b=>b.toString(16).padStart(2,'0')).join('');
const digest=async token=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('rear-guest-v1:'+token))),b=>b.toString(16).padStart(2,'0')).join('');
export function activeGuests(list,now){return (Array.isArray(list)?list:[]).filter(g=>g.guest===true&&Number.isSafeInteger(g.lastActive)&&g.lastActive<=now&&now-g.lastActive<GUEST_TTL)}
export async function guestActor(list,token,now){if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))return null;const hash=await digest(token);return activeGuests(list,now).find(g=>g.tokenHash===hash)??null}
export async function joinGuest(storage,token,now=Date.now()){
 return storage.transaction(async tx=>{
  const list=activeGuests(await tx.get(GUEST_KEY),now),prior=await guestActor(list,token,now);
  if(prior)return {status:200,token};
  if(list.length>=GUEST_MAX){const stale=list.findIndex(g=>g.presenceConfirmed===false&&now-g.lastActive>=GUEST_ACTIVE);if(stale<0)return {status:429};list.splice(stale,1);}
  const issued=randomHex(32),id=randomHex(16);
  list.push({id,tokenHash:await digest(issued),guest:true,name:'名無しの騎士',lastActive:now,presenceConfirmed:false,status:'waiting'});
  await tx.put(GUEST_KEY,list);
  return {status:200,token:issued};
 });
}
export async function touchGuest(storage,token,status,now=Date.now(),page=null){
 if(!validVisitStatus(status))return {status:400};
 return storage.transaction(async tx=>{
  const list=activeGuests(await tx.get(GUEST_KEY),now),actor=await guestActor(list,token,now);
  if(!actor)return {status:401};
  if(!guestOnline(actor,now)||actor.status!==status||now-actor.lastActive>=MIN_VISIT_MS){const resumed=!guestOnline(actor,now);if(resumed||actor.status!==status||page)await recordActivity(tx,now,'guest',{start:resumed,from:resumed?null:actor.status,to:status,page,actorId:actor.id});if(resumed)actor.onlineSince=now;else actor.onlineSince??=actor.lastActive;actor.presenceConfirmed=true;actor.status=status;actor.lastActive=now;await tx.put(GUEST_KEY,list)}else if(page)await recordActivity(tx,now,'guest',{page,actorId:actor.id});
  return {status:200};
 });
}
export async function guestRoster(list,actor,now,pvpIds=new Set()){
 return Promise.all(activeGuests(list,now).filter(g=>guestOnline(g,now)).map(async g=>({
  name:'名無しの騎士',icon:'guest',guest:true,comment:'',background:'default',qa:[],likes:Number.isSafeInteger(g.receivedLikes)?g.receivedLikes:0,
  likeTarget:await targetKey(g.id),canLike:actor.id!==g.id,online:true,status:pvpIds.has(g.id)?'pvp':validVisitStatus(g.status)?g.status:'away'
 })));
}
