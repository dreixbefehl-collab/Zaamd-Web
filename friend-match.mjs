import {MAX_ROOMS,WAIT_MS, MATCH_MS, randomCode, randomToken, budgetError} from "./friend-room.mjs";
export const MATCH_WAIT_MS=60_000, MATCH_RECEIPT_MS=120_000, MAX_WAITERS=20;
const tokenPattern=/^[0-9a-f]{64}$/;
const ok=body=>({status:200,body}),fail=(status,error)=>({status,body:{error}});
export function pruneQueue(queue,now){for(let i=queue.length-1;i>=0;i--){const item=queue[i];if(!item||item.expiresAt<=now)queue.splice(i,1)}}
export function matchTransition(rooms,queue,action,input,now,budget={},generateCode=randomCode,generateToken=randomToken,playerId=null,rearActorId=null){
 pruneQueue(queue,now);
 if(action==="cancelMatch"){
   if(!tokenPattern.test(input?.token||""))return fail(400,"invalid_input");
   const n=queue.findIndex(x=>x.token===input.token);if(n<0)return fail(404,"unavailable");
   const [item]=queue.splice(n,1);
   return ok(item.session?{state:"matched",session:item.session}:{state:"cancelled"});
 }
 if(action!=="match")return fail(400,"invalid_input");
 if(input?.token!==undefined){
   if(!tokenPattern.test(input.token))return fail(400,"invalid_input");
   const item=queue.find(x=>x.token===input.token);if(!item)return fail(404,"unavailable");
   // Active practice clients renew a short lease; a disconnected or hidden client expires normally.
   if(input.renew===true&&!item.session&&item.expiresAt-now<=30_000)item.expiresAt=now+MATCH_WAIT_MS;
   return ok(item.session?{state:"matched",token:item.token,session:item.session}:{state:"waiting",token:item.token,expiresAt:item.expiresAt});
 }
 if(Object.values(rooms).filter(r=>r.expiresAt>now).length>=MAX_ROOMS)return fail(503,"capacity");
 const blocked=budgetError(budget,"create",rooms,now);
 if(blocked)return fail(429,blocked);
 // Only a server-resolved player ID may be supplied by the caller.
 const active=playerId&&Object.values(rooms).some(r=>r.expiresAt>now&&Object.values(r.playerIds??{}).includes(playerId));
 if(active)return fail(409,"account_busy");
 if(playerId&&queue.some(x=>!x.session&&x.playerId===playerId))return fail(409,"account_busy");
 if(rearActorId&&queue.some(x=>!x.session&&x.rearActorId===rearActorId))return fail(409,'account_busy');
 if(rearActorId&&Object.values(rooms).some(r=>r.expiresAt>now&&Object.values(r.rearActorIds??{}).includes(rearActorId)))return fail(409,'account_busy');
 const pending=queue.find(x=>!x.session&&(!playerId||x.playerId!==playerId)&&(!rearActorId||x.rearActorId!==rearActorId));
 if(!pending){
   if(queue.filter(x=>!x.session).length>=MAX_WAITERS)return fail(429,"admission_limit");
   const token=generateToken(),expiresAt=now+MATCH_WAIT_MS;
   queue.push({token,expiresAt,...(playerId?{playerId}:{}),...(rearActorId?{rearActorId}:{})});
   return ok({state:"waiting",token,expiresAt});
 }
 let code;
 for(let i=0;i<8;i++){const candidate=generateCode();if(/^\d{6}$/.test(candidate)&&!rooms[candidate]){code=candidate;break}}
 if(!code)return fail(503,"capacity");
 const hostToken=generateToken(),guestToken=generateToken(),guestReceipt=generateToken();
 rooms[code]={host:hostToken,guest:guestToken,expiresAt:now+WAIT_MS,autoMatch:true,matchedAt:now,...(pending.playerId||playerId?{playerIds:{host:pending.playerId??null,guest:playerId}}:{}),...(pending.rearActorId||rearActorId?{rearActorIds:{host:pending.rearActorId??null,guest:rearActorId}}:{})};
 pending.session={code,token:hostToken,seat:"host"};
 pending.expiresAt=now+MATCH_RECEIPT_MS;
 const session={code,token:guestToken,seat:"guest"};
 queue.push({token:guestReceipt,expiresAt:now+MATCH_RECEIPT_MS,session});
 budget.creates++;budget.joins++;
 return ok({state:"matched",token:guestReceipt,session});
}
