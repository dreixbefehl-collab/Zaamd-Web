// Shared DO transaction; short leases expire automatically without timers or leave writes.
export const FUMBLEZ_VIEW_KEY='arena-fumblez-viewers-v1',VIEW_LEASE_MS=40000,VIEW_RENEW_MS=20000;
export async function admitFumblezViewer(tx,{id,actor,now,cap}){
 if(!actor||!id||!Number.isSafeInteger(now)||cap<=0)return {ok:false,error:'arena_protection'};
 const prior=await tx.get(FUMBLEZ_VIEW_KEY)??[];
 const live=prior.filter(v=>v.expiresAt>now);
 const own=live.find(v=>v.actor===actor&&v.id===id);
 if(own&&own.expiresAt-now>VIEW_RENEW_MS)return {ok:true};
 // One account/guest occupies one seat even if switching from a previous replay.
 const others=live.filter(v=>v.actor!==actor);
 if(others.length>=cap)return {ok:false,error:'watch_capacity'};
 await tx.put(FUMBLEZ_VIEW_KEY,[...others,{id,actor,expiresAt:now+VIEW_LEASE_MS}]);
 return {ok:true};
}
