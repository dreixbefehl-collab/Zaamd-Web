import {DurableObject,WorkerEntrypoint} from "cloudflare:workers";
import {forum,validPostIcon} from "./community-store.mjs";
import {page} from "./community-page.mjs";
import {withRefreshGuard} from "./refresh-guard.mjs";
const json=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const adminActions=new Set(["reports","resolve","deletePost","deleteThread","lock"]);
async function checkGuestName(env,action,input,verifiedName=null){
 if(verifiedName!==null||!['create','post'].includes(action)||typeof input.name!=='string'||!input.name.trim())return null;
 const name=input.name.trim();
 if(name.length>20)return {status:400,body:{error:'invalid'}};
 const r=await env.PLAYER_ROOMS.get(env.PLAYER_ROOMS.idFromName('connection-test-v1')).fetch('https://internal/guest-name-check',{method:'POST',body:JSON.stringify({name})});
 if(!r.ok)return {status:503,body:{error:'unavailable'}};
 const v=await r.json();
 if(typeof v.reserved!=='boolean')return {status:503,body:{error:'unavailable'}};
 return v.reserved?{status:409,body:{error:'reserved_name'}}:null;
}
const readActions=new Set(["list","read"]);
export class Community extends DurableObject{
 async fetch(request){const action=new URL(request.url).pathname.slice(1),input=await request.json(),admin=request.headers.get("X-Admin")==="yes",enabled=request.headers.get("X-Enabled")==="yes";return this.ctx.blockConcurrencyWhile(async()=>{
  const now=Date.now(),day=Math.floor(now/86400000);let budget=await this.ctx.storage.get("budget");if(!budget||budget.day!==day)budget={day,reads:0,writes:0};
  if(!admin){const k=readActions.has(action)?"reads":"writes";if(budget[k]>=(k==="reads"?2000:200))return json({error:"rate"},429);budget[k]++;await this.ctx.storage.put("budget",budget)}
  const verified=request.headers.get("X-Verified")==="yes"&&typeof input.verifiedName==="string"?input.verifiedName:null;
  const r=await forum(this.ctx.storage,action,input,now,admin,enabled,undefined,verified,verified!==null&&validPostIcon(input.verifiedIcon)?input.verifiedIcon:null);return json(r.data,r.status)
 })}
}
async function body(request){if(!request.body)return null;const reader=request.body.getReader();let n=0,parts=[];try{while(true){const x=await reader.read();if(x.done)break;n+=x.value.length;if(n>4096){await reader.cancel();return null}parts.push(x.value)}}finally{reader.releaseLock()}try{const b=new Uint8Array(n);let at=0;for(const x of parts){b.set(x,at);at+=x.length}const v=JSON.parse(new TextDecoder().decode(b));return v&&typeof v==="object"&&!Array.isArray(v)?v:null}catch{return null}}
async function auth(request,key){if(typeof key!=="string"||key.length<16)return false;const actual=request.headers.get("Authorization")||"";const enc=new TextEncoder();const a=new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(actual))),b=new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode("Bearer "+key)));let diff=0;for(let i=0;i<a.length;i++)diff|=a[i]^b[i];return diff===0}
// Named service-binding entrypoint only. Never exposed by the public HTTP router.
export async function communityAccess(env,action,input,ip,verifiedName=null,verifiedIcon=null){
  if(!['list','read','create','post','report'].includes(action))return {status:404,body:{error:'missing'}};
  if(!input||typeof input!=='object'||Array.isArray(input)||typeof ip!=='string'||ip.length>128)return {status:400,body:{error:'invalid'}};
  if(verifiedName!==null&&(typeof verifiedName!=='string'||[...verifiedName].length>8||!['create','post'].includes(action)))return {status:400,body:{error:'invalid'}};
  if(!(await env.READ_LIMIT.limit({key:ip})).success)return {status:429,body:{error:'rate'}};
  if(!readActions.has(action)&&!(await env.WRITE_LIMIT.limit({key:ip})).success)return {status:429,body:{error:'rate'}};
  const enabled=env.POSTING_OPEN==="yes"&&typeof env.ADMIN_KEY==="string"&&env.ADMIN_KEY.length>=16;
  const blocked=await checkGuestName(env,action,input,verifiedName);if(blocked)return blocked;
  const cleanInput={...input,verifiedName,verifiedIcon:verifiedName!==null&&validPostIcon(verifiedIcon)?verifiedIcon:null};
  const r=await env.BOARD.get(env.BOARD.idFromName("community-v1")).fetch("https://internal/"+action,{method:"POST",body:JSON.stringify(cleanInput),headers:{"X-Admin":"no","X-Enabled":enabled?"yes":"no","X-Verified":verifiedName!==null?"yes":"no"}});
  return {status:r.status,body:await r.json()};
}
export class CommunityBridge extends WorkerEntrypoint{
 async access(...args){return communityAccess(this.env,...args)}
}
export default {async fetch(request,env){const url=new URL(request.url);
 if(request.method==="GET"&&url.pathname==="/")return new Response(withRefreshGuard(page),{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; media-src https://dreixbefehl-collab.github.io/Zaamd-Web/community-bgm/; img-src https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-icons/; base-uri 'none'; frame-ancestors 'none'; form-action 'none'","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"}});
 if(request.method==="GET"&&url.pathname==="/health")return json({service:"zaamd-community",accountBridge:true,adminConfigured:typeof env.ADMIN_KEY==="string"&&env.ADMIN_KEY.length>=16,postingEnabled:env.POSTING_OPEN==="yes"&&typeof env.ADMIN_KEY==="string"&&env.ADMIN_KEY.length>=16});
 const action=url.pathname.startsWith("/api/")?url.pathname.slice(5):"";
 if(request.method!=="POST"||![...readActions,...adminActions,"create","post","report"].includes(action))return json({error:"missing"},404);
 if(request.headers.get("Origin")!==url.origin||!request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json"))return json({error:"forbidden"},403);
 try{const ip=request.headers.get("CF-Connecting-IP")||"unknown";if(!(await env.READ_LIMIT.limit({key:ip})).success)return json({error:"rate"},429);
 if(!readActions.has(action)&&!(await env.WRITE_LIMIT.limit({key:ip})).success)return json({error:"rate"},429);
 const admin=adminActions.has(action)&&await auth(request,env.ADMIN_KEY);if(adminActions.has(action)&&!admin)return json({error:"forbidden"},403);
 const input=await body(request);if(!input)return json({error:"invalid"},400);
 const blocked=await checkGuestName(env,action,input);if(blocked)return json(blocked.body,blocked.status);
 const enabled=env.POSTING_OPEN==="yes"&&typeof env.ADMIN_KEY==="string"&&env.ADMIN_KEY.length>=16;
 return await env.BOARD.get(env.BOARD.idFromName("community-v1")).fetch("https://internal/"+action,{method:"POST",body:JSON.stringify(input),headers:{"X-Admin":admin?"yes":"no","X-Enabled":enabled?"yes":"no"}})
 }catch{return json({error:"unavailable"},503)}
}};
