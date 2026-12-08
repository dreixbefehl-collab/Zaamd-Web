import {NICE_KEY,niceRemaining,niceCooldown,recordNice,recentNice} from '../arena-nice.mjs';
import {arenaProfile} from '../arena-broadcast.mjs';
export function fumblezNiceInfo(state,match,actor,now){
 const active=!!match&&now>=match.startsAt&&now<match.finishAt&&!!actor?.id;
 return {remaining:active?niceRemaining(state,match.id,actor.id):0,cooldownMs:active?niceCooldown(state,match.id,now):0,events:active?recentNice(state,match.id,now).map(({seq,name,icon,at})=>({seq,name,icon:icon??'guest',at})):[]};
}
// Called within the existing authenticated ARENA transaction; no reward writes.
export async function sendFumblezNice(tx,match,actor,now,ref){
 const old=await tx.get(NICE_KEY);
 if(!match||!actor?.id||now<match.startsAt||now>=match.finishAt)return {ok:false,...fumblezNiceInfo(old,match,actor,now)};
 const profile=arenaProfile(actor),r=recordNice(old,match.id,actor.id,{name:profile.name,ref},now);
 if(!r)return {ok:false,...fumblezNiceInfo(old,match,actor,now)};
 r.event.icon=profile.icon;
 await tx.put(NICE_KEY,r.state);
 return {ok:true,...fumblezNiceInfo(r.state,match,actor,now)};
}
