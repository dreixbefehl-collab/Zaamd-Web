import { DurableObject } from "cloudflare:workers";
import { transition, prune, advancePlacement, nextAlarm } from "./friend-room.mjs";
import { testPage } from "./friend-test-page.mjs";
const routes=["create","join","status","ready","leave","hand","unit","side","place","confirm","battle"];
const json=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
export class FriendRoom extends DurableObject {
  async fetch(request){
    const path=new URL(request.url).pathname;
    if(path==="/health"&&request.method==="GET")return json({roomBackend:"ready"});
    if(request.method!=="POST"||!routes.includes(path.slice(1)))return json({error:"not_found"},404);
    let input;try{input=await request.json()}catch{return json({error:"invalid_input"},400)}
    return this.ctx.blockConcurrencyWhile(async()=>{
      const now=Date.now(),day=Math.floor(now/86400000);
      let budget=await this.ctx.storage.get("budget");
      if(!budget||budget.day!==day)budget={day,total:0,creates:0,joins:0};
      const action=path.slice(1);
      if((budget.total>=1500&&action!=="leave")||budget.total>=1600||(action==="create"&&budget.creates>=60)||(action==="join"&&budget.joins>=240))return json({error:"daily_limit"},429);
      budget.total++;if(action==="create")budget.creates++;if(action==="join")budget.joins++;
      await this.ctx.storage.put("budget",budget);
      const rooms=await this.ctx.storage.get("rooms")??{};
      const before=JSON.stringify(rooms);
      const result=transition(rooms,action,input,now);
      if(before!==JSON.stringify(rooms))await this.save(rooms);
      return json(result.body,result.status);
    });
  }
  async save(rooms){
    const expiries=Object.values(rooms).map(r=>r.expiresAt);
    if(expiries.length){await this.ctx.storage.setAlarm(nextAlarm(rooms));await this.ctx.storage.put("rooms",rooms)}
    else{await this.ctx.storage.delete("rooms");await this.ctx.storage.deleteAlarm()}
  }
  async alarm(){return this.ctx.blockConcurrencyWhile(async()=>{const rooms=await this.ctx.storage.get("rooms")??{};prune(rooms,Date.now());advancePlacement(rooms,Date.now());await this.save(rooms)})}
}
async function smallBody(request){
  if(!request.body)return null;
  const reader=request.body.getReader(),parts=[];let total=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>512){await reader.cancel();return null}parts.push(value)}}finally{reader.releaseLock()}
  const data=new Uint8Array(total);let i=0;for(const p of parts){data.set(p,i);i+=p.length}
  try{const v=JSON.parse(new TextDecoder().decode(data));return v&&typeof v==="object"&&!Array.isArray(v)?v:null}catch{return null}
}
export default {
  async fetch(request,env){
    const url=new URL(request.url), path=url.pathname;
    if(request.method==="GET"&&path==="/test")return new Response(testPage,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; img-src https://dreixbefehl-collab.github.io; media-src https://dreixbefehl-collab.github.io; base-uri 'none'; frame-ancestors 'none'","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"}});
    if((request.method==="GET"||request.method==="HEAD")&&(path==="/"||path==="/health")){
      if(request.method==="HEAD")return new Response(null,{headers:{"Cache-Control":"no-store"}});
      if(path==="/")return json({service:"zaamd-friend",status:"ready",matchmaking:false,connectionTest:true});
      try{const check=await env.ROOMS.get(env.ROOMS.idFromName("deployment-health-v1")).fetch("https://internal/health");const result=await check.json();const ready=check.ok&&result.roomBackend==="ready";return json({service:"zaamd-friend",status:ready?"ready":"unavailable",roomBackend:ready?"ready":"unavailable",matchmaking:false,connectionTest:true},ready?200:503)}catch{return json({status:"unavailable"},503)}
    }
    const action=path.startsWith("/test-api/")?path.slice(10):"";
    if(request.method!=="POST"||!routes.includes(action))return json({error:"not_found"},404);
    if(request.headers.get("Origin")!==url.origin||!request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json"))return json({error:"forbidden"},403);
    try{
      const ip=request.headers.get("CF-Connecting-IP")||"unknown";
      const gate=await env.TEST_LIMIT.limit({key:ip});
      if(!gate.success)return json({error:"rate_limit"},429);
      if(action==="create"||action==="join"){const attempt=await env.ATTEMPT_LIMIT.limit({key:ip});if(!attempt.success)return json({error:"rate_limit"},429)}
      const body=await smallBody(request);if(!body)return json({error:"invalid_input"},400);
      const stub=env.ROOMS.get(env.ROOMS.idFromName("connection-test-v1"));
      return await stub.fetch("https://internal/"+action,{method:"POST",body:JSON.stringify(body),headers:{"Content-Type":"application/json"}});
    }catch{return json({error:"unavailable"},503)}
  }
};
