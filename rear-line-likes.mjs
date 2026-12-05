import {addChips,DELETE_MS} from './player-account.mjs';
export const WEEK_CAP=5,SENDER_CAP=3,NOTICE_LIMIT=5;
export const weekKey=now=>Math.floor((now+9*3600000+3*86400000)/(7*86400000));
const validId=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);
const safeCount=n=>Number.isSafeInteger(n)&&n>=0?n:0;
export const likeCount=p=>safeCount(p.receivedLikes);
// Per-viewer ordering uses received likes, including those beyond the CHIP cap.
export function recentLikeAt(p,id,now,since){
 const at=p?.recentLikeSenders?.[id];
 return Number.isSafeInteger(since)&&Number.isSafeInteger(at)&&at>=since&&at<=now?at:0;
}
export async function targetKey(id){const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('rear-like-v1:'+id));return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')}
export function sendLike(sender,target,now,pvpIds,requestId){
 if(!sender||!target||!validId(sender.id)||!validId(target.id)||sender.id===target.id||now-target.lastActive>=DELETE_MS)return {error:'invalid_target'};
 // PvP recipients may receive likes; delivery is deferred by the inbox reader.
 if(typeof requestId!=='string'||!/^[a-f0-9-]{36}$/.test(requestId))return {error:'invalid_input'};
 const recent=Array.isArray(sender.likeRequests)?sender.likeRequests.filter(r=>now-r.at<86400000&&r.at<=now):[];
 if(recent.some(r=>r.id===requestId))return {duplicate:true,reward:0};
 const week=weekKey(now),prior=target.likeWeek?.week===week?target.likeWeek:{week,total:0,senders:{}};
 const from=safeCount(prior.senders?.[sender.id]),total=safeCount(prior.total);
 const reward=sender.guest!==true&&target.guest!==true&&total<WEEK_CAP&&from<SENDER_CAP?1:0;
 if(reward){addChips(target,1,now);target.likeWeek={week,total:total+1,senders:{...prior.senders,[sender.id]:from+1}}}
 target.receivedLikes=Math.min(Number.MAX_SAFE_INTEGER,likeCount(target)+1);
 const priority=Object.entries(target.recentLikeSenders??{}).filter(([id,at])=>validId(id)&&Number.isSafeInteger(at)&&at<=now&&id!==sender.id);
 priority.push([sender.id,now]);
 target.recentLikeSenders=Object.fromEntries(priority.sort((a,b)=>b[1]-a[1]).slice(0,400));
 const inbox=target.likeInbox??{pending:[],batch:null};
 const source=sender.guest===true?'anonymous':sender.id;
 const oldPending=Array.isArray(inbox.pending)?inbox.pending:[];
 const summary=compactNotice([...oldPending,{sender:source,name:sender.name,count:1,chips:reward}],safeCount(inbox.omittedCount),safeCount(inbox.omittedChips));
 target.likeInbox={pending:summary.items,omittedCount:summary.omittedCount,omittedChips:summary.omittedChips,batch:inbox.batch??null};
 sender.likeRequests=[...recent,{id:requestId,at:now}].slice(-256);
 return {reward};
}
// Keep only the five latest individual likes. Older entries retain their
// full counts and CHIP totals without growing the stored notification queue.
// Legacy grouped records have no per-like timestamps: retain their known order.
function compactNotice(entries,omittedCount=0,omittedChips=0){
 const items=[];
 let remaining=NOTICE_LIMIT;
 for(let i=entries.length-1;i>=0;i--){
  const entry=entries[i],count=safeCount(entry?.count),chips=Math.min(count,safeCount(entry?.chips));
  if(!count)continue;
  const keep=Math.min(count,remaining),keptChips=Math.min(chips,keep);
  omittedCount+=count-keep;omittedChips+=chips-keptChips;
  if(keep){items.unshift({sender:entry.sender,name:entry.name,count:keep,chips:keptChips});remaining-=keep}
 }
 return {items,omittedCount,omittedChips};
}
function publicNotice(batch){
 const compact=compactNotice(Array.isArray(batch.items)?batch.items:[],safeCount(batch.omittedCount),safeCount(batch.omittedChips));
 const groups=new Map();
 let totalChips=compact.omittedChips;
 for(const entry of [...compact.items].reverse()){
  totalChips+=entry.chips;
  const group=groups.get(entry.sender);
  if(group){group.count+=entry.count;group.chips+=entry.chips}
  else groups.set(entry.sender,{name:entry.name,count:entry.count,chips:entry.chips});
 }
 return {id:batch.id,items:[...groups.values()],omittedCount:compact.omittedCount,totalChips};
}
export function readLikes(p){
 const inbox=p.likeInbox;
 if(!inbox)return {batch:null,changed:false};
 let changed=false;
 if(!inbox.batch&&(inbox.pending?.length||inbox.omittedCount)){const summary=compactNotice(inbox.pending??[],safeCount(inbox.omittedCount),safeCount(inbox.omittedChips));inbox.batch={id:crypto.randomUUID(),...summary};inbox.pending=[];inbox.omittedCount=0;inbox.omittedChips=0;changed=true}
 const batch=inbox.batch;
 return {changed,batch:batch?publicNotice(batch):null};
}
export function ackLikes(p,id){
 if(!p.likeInbox?.batch||p.likeInbox.batch.id!==id)return false;
 p.likeInbox.batch=null;return true;
}
