import {PROFILE_ICONS} from './player-account.mjs';
export const validPostIcon=icon=>icon==='guest'||PROFILE_ICONS.includes(icon);
// Separate, bounded, anonymous public forum. No IP addresses or credentials stored in posts.
export const MAX_THREADS=100, MAX_POSTS=100;
export const RULES="ツァームドに関する話題を自由にどうぞ。個人情報の公開、誹謗中傷、脅迫、違法な内容、荒らし・連投・宣伝は禁止。スレッド独自のルールもこの基本ルールの範囲で。";
const clean=(v,max,required=true)=>{if(typeof v!=="string")return required?null:"";const s=v.trim();return s.length<=max&&(!required||s.length>0)&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(s)?s:null};
const ok=(data)=>({status:200,data}),fail=(status,error)=>({status,data:{error}});
const key=id=>"thread:"+id;
const validId=id=>typeof id==="string"&&/^[a-f0-9]{24}$/.test(id);
export async function forum(storage,action,input,now,admin=false,enabled=false,makeId=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>x.toString(16).padStart(2,"0")).join(""),verifiedName=null,verifiedIcon=null){
 const list=await storage.get("index")??[];
 if(action==="list")return ok({threads:list.slice().sort((a,b)=>b.updated-a.updated),enabled});
 if(action==="read"){if(!validId(input.id))return fail(400,"invalid");const t=await storage.get(key(input.id));return t?ok({thread:t,enabled}):fail(404,"missing")}
 if(action==="reports"){if(!admin)return fail(403,"forbidden");return ok({reports:await storage.get("reports")??[]})}
 if(action==="deleteThread"||action==="deletePost"||action==="resolve"||action==="lock"){
  if(!admin)return fail(403,"forbidden");
  const reports=await storage.get("reports")??[];
  if(action==="resolve"){await storage.put("reports",reports.filter(r=>r.id!==input.report));return ok({done:true})}
  if(!validId(input.id))return fail(400,"invalid");
  const t=await storage.get(key(input.id));if(!t)return fail(404,"missing");
  if(action==="deleteThread"){await storage.delete(key(t.id));await storage.put("index",list.filter(x=>x.id!==t.id));await storage.put("reports",reports.filter(r=>r.thread!==t.id));return ok({done:true})}
  if(action==="lock"){t.locked=!t.locked;await storage.put(key(t.id),t);await storage.put("index",list.map(x=>x.id===t.id?{...x,locked:t.locked}:x));return ok({done:true})}
  const p=t.posts.find(x=>x.n===input.n);if(!p)return fail(404,"missing");p.name="";p.body="";delete p.registered;delete p.icon;p.deleted=true;await storage.put(key(t.id),t);await storage.put("reports",reports.filter(r=>r.thread!==t.id||r.n!==p.n));return ok({done:true})
 }
 if(!enabled)return fail(503,"closed");
 if(action==="report"){
  if(!validId(input.id)||!Number.isInteger(input.n))return fail(400,"invalid");
  const t=await storage.get(key(input.id));if(!t||!t.posts.some(x=>x.n===input.n&&!x.deleted))return fail(404,"missing");
  const reason=clean(input.reason,120);if(reason===null)return fail(400,"invalid");
  const reports=await storage.get("reports")??[];
  if(reports.length>=100)return fail(429,"full");
  if(reports.some(r=>r.thread===t.id&&r.n===input.n&&r.reason===reason))return ok({done:true});
  reports.push({id:makeId(),thread:t.id,n:input.n,reason,at:now});await storage.put("reports",reports);return ok({done:true})
 }
 if(!["create","post"].includes(action))return fail(404,"missing");
 const name=clean(verifiedName??input.name,20,false),body=clean(input.body,300);
 if(name===null||body===null)return fail(400,"invalid");
 const post={name:name||"名無しの騎士",body,at:now,...(verifiedName!==null?{registered:true,icon:validPostIcon(verifiedIcon)?verifiedIcon:'guest'}:{})};
 if(action==="create"){
  const title=clean(input.title,40);if(title===null)return fail(400,"invalid");if(list.length>=MAX_THREADS)return fail(429,"full");
  const id=makeId(),t={id,title,created:now,updated:now,locked:false,posts:[{...post,n:1}]};
  await storage.put(key(id),t);await storage.put("index",[{id,title,updated:now,count:1,locked:false},...list]);return ok({id})
 }
 if(!validId(input.id))return fail(400,"invalid");
 const t=await storage.get(key(input.id));if(!t)return fail(404,"missing");
 if(t.locked)return fail(409,"locked");if(t.posts.length>=MAX_POSTS)return fail(429,"full");
 t.posts.push({...post,n:t.posts.length+1});t.updated=now;await storage.put(key(t.id),t);await storage.put("index",list.map(x=>x.id===t.id?{...x,updated:now,count:t.posts.length}:x));return ok({id:t.id})
}
