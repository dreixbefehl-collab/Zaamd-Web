// REAR LINE challenges are consent-based, use the existing FRIEND room lifecycle,
// Award CHIP only after a registered participant wins a completed battle.
import {MAX_ROOMS,WAIT_MS,budgetError,randomCode,transition} from './friend-room.mjs';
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
 const list=active(state.items,now);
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
 if(blocked)return fail(429,blocked);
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
