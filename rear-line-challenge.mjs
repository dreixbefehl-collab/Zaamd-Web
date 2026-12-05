// REAR LINE challenges are consent-based, use the existing FRIEND room lifecycle,
// Award CHIP only after a registered participant wins a completed battle.
import {MAX_ROOMS,WAIT_MS,budgetError,randomCode,transition} from './friend-room.mjs';
import {sessionPlayer,DELETE_MS} from './player-account.mjs';
import {activeGuests,guestActor,GUEST_KEY,GUEST_ACTIVE} from './rear-line-guests.mjs';
import {VISIT_KEY,visitState,activePvpIds} from './rear-line-presence.mjs';
import {targetKey} from './rear-line-likes.mjs';
export const CHALLENGE_KEY='rear-line-challenges-v1';
export const CHALLENGE_TTL=180000, CHALLENGE_COOLDOWN=30000, CHALLENGE_MAX=40;
const ok=body=>({status:200,body}),fail=(status,error)=>({status,body:{error}});
const isId=x=>typeof x==='string'&&/^[0-9a-f-]{36}$/.test(x);
const active=(v,now)=>Array.isArray(v)?v.filter(x=>Number.isSafeInteger(x.expiresAt)&&x.expiresAt>now):[];
const occupied=(id,rooms,queue,now)=>Object.values(rooms).some(r=>r.expiresAt>now&&!r.game?.battle?.result&&[...Object.values(r.rearActorIds??{}),...Object.values(r.playerIds??{})].includes(id))||queue.some(q=>q.expiresAt>now&&!q.session&&(q.rearActorId===id||q.playerId===id));
export function challengeView(items,actorId,now){
 return active(items,now).filter(x=>x.from===actorId||x.to===actorId).map(x=>({
  id:x.id,role:x.from===actorId?'sender':'recipient',name:x.from===actorId?x.toName:x.fromName,state:x.state,expiresAt:x.expiresAt
 }));
}
// Call with server-resolved actor/target and authoritative online status; never
// accept user-supplied player IDs, presence, room tokens or budget counters.
export function challengeTransition(state,actor,target,input,now){
 const {rooms,queue,budget}=state;
 if(!actor?.id)return fail(403,'forbidden');
 if(!input||!['send','accept','decline','cancel','enter'].includes(input.action))return fail(400,'invalid_input');
 const allowed=input.action==='send'?['action','target']:['action','id'];
 if(Object.keys(input).some(k=>!allowed.includes(k)))return fail(400,'invalid_input');
 const list=active(state.items,now).filter(x=>x.state!=='accepted'||(rooms[x.code]?.expiresAt>now&&!rooms[x.code]?.game?.battle?.result));
 const involving=(id)=>list.some(x=>['pending','accepted'].includes(x.state)&&(x.from===id||x.to===id));
 const ready=p=>p?.online===true&&p.status==='waiting'&&!occupied(p.id,rooms,queue,now);
 const success=body=>{state.items=list;return ok(body)};
 if(input.action==='send'){
  if(!target?.id||target.id===actor.id)return fail(400,'invalid_target');
  if(!ready(actor)||!ready(target))return fail(409,'challenge_unavailable');
  if(involving(actor.id)||involving(target.id))return fail(409,'challenge_busy');
  if(list.some(x=>x.from===actor.id&&now-x.createdAt<CHALLENGE_COOLDOWN))return fail(429,'cooldown');
  if(list.length>=CHALLENGE_MAX)return fail(429,'admission_limit');
  list.push({id:crypto.randomUUID(),from:actor.id,to:target.id,fromName:actor.name,toName:target.name,state:'pending',createdAt:now,expiresAt:now+CHALLENGE_TTL});
  return success({challenges:challengeView(list,actor.id,now)});
 }
 if(!isId(input.id))return fail(400,'invalid_input');
 const item=list.find(x=>x.id===input.id&&(x.from===actor.id||x.to===actor.id));
 if(!item)return fail(404,'not_found');
 if(input.action==='enter'){
  if(item.state!=='accepted')return fail(409,'wrong_state');
  const room=rooms[item.code],seat=item.from===actor.id?'host':'guest';
  if(!room||room.expiresAt<=now||room.left?.[seat]||room.rearActorIds?.[seat]!==actor.id)return fail(404,'unavailable');
  return ok({session:{code:item.code,seat,token:room[seat]}});
 }
 if(item.state!=='pending')return fail(409,'wrong_state');
 if(input.action==='decline'||input.action==='cancel'){
  if((input.action==='decline'?item.to:item.from)!==actor.id)return fail(403,'forbidden');
  item.state=input.action==='decline'?'declined':'cancelled';
  return success({challenges:challengeView(list,actor.id,now)});
 }
 if(item.to!==actor.id)return fail(403,'forbidden');
 if(target?.id!==item.from||!ready(actor)||!ready(target))return fail(409,'challenge_unavailable');
 if(Object.values(rooms).filter(r=>r.expiresAt>now).length>=MAX_ROOMS)return fail(503,'capacity');
 const blocked=budgetError(budget,'create',rooms,now)||budgetError(budget,'join',rooms,now);
 if(blocked||budget.joins>=240)return fail(429,blocked||'admission_limit');
 let code=null;
 for(let i=0;i<8;i++){const candidate=randomCode();if(!rooms[candidate]){code=candidate;break}}
 if(!code)return fail(503,'capacity');
 const newRooms={};
 const host=transition(newRooms,'create',{},now,()=>code);
 if(host.status!==200)return host;
 const guest=transition(newRooms,'join',{code},now);
 if(guest.status!==200)return guest;
 const room=newRooms[code];room.expiresAt=now+WAIT_MS;room.rearActorIds={host:item.from,guest:item.to};room.rearChallenge=true;room.playerIds={host:target.guest===true?null:target.id,guest:actor.guest===true?null:actor.id};
 rooms[code]=room;
 budget.total+=2;budget.creates++;budget.joins++;
 item.state='accepted';item.code=code;item.expiresAt=now+WAIT_MS;
 return success({challenges:challengeView(list,actor.id,now)});
}

async function resolveContext(tx,session,guestToken,now){
 const players=await tx.get('players-v2')??[],guests=activeGuests(await tx.get(GUEST_KEY),now);
 const actor=session?sessionPlayer(players,session,now,false):await guestActor(guests,guestToken,now);
 return {actor,players,guests};
}
export async function challengeInbox(storage,session,guestToken,now){
 return storage.transaction(async tx=>{
  const {actor}=await resolveContext(tx,session,guestToken,now);
  if(!actor)return [];
  const rooms=await tx.get('rooms')??{};
  const items=active(await tx.get(CHALLENGE_KEY),now).filter(x=>x.state!=='accepted'||(rooms[x.code]?.expiresAt>now&&!rooms[x.code]?.game?.battle?.result));
  return challengeView(items,actor.id,now);
 });
}
export async function challengeRequest(storage,session,guestToken,input,now){
 return storage.transaction(async tx=>{
  const {actor,players,guests}=await resolveContext(tx,session,guestToken,now);
  if(!actor)return fail(403,'forbidden');
  const rooms=await tx.get('rooms')??{},queue=await tx.get('matchQueue')??[],items=await tx.get(CHALLENGE_KEY)??[];
  const day=Math.floor(now/86400000),storedBudget=await tx.get('budget'),budget=storedBudget?.day===day?storedBudget:{day,total:0,creates:0,joins:0};
  const visits=(await tx.get(VISIT_KEY))?.visits,pvp=activePvpIds(rooms,now);
  const eligible=[...players.filter(p=>now-p.lastActive<DELETE_MS),...guests];
  const decorate=p=>p?{id:p.id,name:p.name,guest:p.guest===true,...(p.guest===true?{online:now-p.lastActive<GUEST_ACTIVE,status:pvp.has(p.id)?'pvp':p.status}:visitState(p,visits,now,pvp))}:null;
  let target=null;
  if(input?.action==='send'&&typeof input.target==='string'&&/^[a-f0-9]{64}$/.test(input.target)){
   for(const p of eligible)if(await targetKey(p.id)===input.target){target=p;break}
  }else if(input?.action==='accept'){
   const item=items.find(x=>x.id===input.id&&x.to===actor.id);
   target=eligible.find(p=>p.id===item?.from)??null;
  }
  const state={items,rooms,queue,budget};
  const before=JSON.stringify(items);
  const result=challengeTransition(state,decorate(actor),decorate(target),input,now);
  if(result.status!==200)return result;
  if(before!==JSON.stringify(state.items))await tx.put(CHALLENGE_KEY,state.items);
  if(input.action==='accept'){
   await tx.put('rooms',rooms);await tx.put('budget',budget);
   const item=state.items.find(x=>x.id===input.id);
   return {...result,roomExpiresAt:rooms[item.code].expiresAt};
  }
  return result;
 });
}
