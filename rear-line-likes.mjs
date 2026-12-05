import {addChips,DELETE_MS} from './player-account.mjs';
export const WEEK_CAP=5,SENDER_CAP=3;
export const weekKey=now=>Math.floor((now+9*3600000+3*86400000)/(7*86400000));
const validId=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);
const safeCount=n=>Number.isSafeInteger(n)&&n>=0?n:0;
export const likeCount=p=>safeCount(p.receivedLikes);
// Per-viewer ordering uses received likes, including those beyond the CHIP cap.
export const LIKE_PRIORITY_MS=24*3600000;
export function recentLikeAt(p,id,now){
 const at=p?.recentLikeSenders?.[id];
 return Number.isSafeInteger(at)&&at<=now&&now-at<LIKE_PRIORITY_MS?at:0;
}
export async function targetKey(id){const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('rear-like-v1:'+id));return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')}
export function sendLike(sender,target,now,pvpIds,requestId){
 if(!sender||!target||!validId(sender.id)||!validId(target.id)||sender.id===target.id||now-target.lastActive>=DELETE_MS)return {error:'invalid_target'};
 if(pvpIds.has(target.id))return {error:'target_in_pvp'};
 if(typeof requestId!=='string'||!/^[a-f0-9-]{36}$/.test(requestId))return {error:'invalid_input'};
 const recent=Array.isArray(sender.likeRequests)?sender.likeRequests.filter(r=>now-r.at<86400000&&r.at<=now):[];
 if(recent.some(r=>r.id===requestId))return {duplicate:true,reward:0};
 const week=weekKey(now),prior=target.likeWeek?.week===week?target.likeWeek:{week,total:0,senders:{}};
 const from=safeCount(prior.senders?.[sender.id]),total=safeCount(prior.total);
 const reward=sender.guest!==true&&target.guest!==true&&total<WEEK_CAP&&from<SENDER_CAP?1:0;
 if(reward){addChips(target,1);target.likeWeek={week,total:total+1,senders:{...prior.senders,[sender.id]:from+1}}}
 target.receivedLikes=Math.min(Number.MAX_SAFE_INTEGER,likeCount(target)+1);
 const priority=Object.entries(target.recentLikeSenders??{}).filter(([id,at])=>validId(id)&&Number.isSafeInteger(at)&&at<=now&&now-at<LIKE_PRIORITY_MS&&id!==sender.id);
 priority.push([sender.id,now]);
 target.recentLikeSenders=Object.fromEntries(priority.sort((a,b)=>b[1]-a[1]).slice(0,400));
 const inbox=target.likeInbox??{pending:[],batch:null};
 const pending=Array.isArray(inbox.pending)?inbox.pending:[];
 const source=sender.guest===true?'anonymous':sender.id;
 const entry=pending.find(v=>v.sender===source);
 if(entry){entry.count++;entry.chips+=reward;entry.name=sender.name}else pending.push({sender:source,name:sender.name,count:1,chips:reward});
 target.likeInbox={pending,batch:inbox.batch??null};
 sender.likeRequests=[...recent,{id:requestId,at:now}].slice(-256);
 return {reward};
}
export function readLikes(p){
 const inbox=p.likeInbox;
 if(!inbox)return {batch:null,changed:false};
 let changed=false;
 if(!inbox.batch&&inbox.pending?.length){inbox.batch={id:crypto.randomUUID(),items:inbox.pending};inbox.pending=[];changed=true}
 const batch=inbox.batch;
 return {changed,batch:batch?{id:batch.id,items:batch.items.map(({name,count,chips})=>({name,count,chips}))}:null};
}
export function ackLikes(p,id){
 if(!p.likeInbox?.batch||p.likeInbox.batch.id!==id)return false;
 p.likeInbox.batch=null;return true;
}
