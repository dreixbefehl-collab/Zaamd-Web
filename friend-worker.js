import { DurableObject } from "cloudflare:workers";
import { transition, prune } from "./friend-room.mjs";

export class FriendRoom extends DurableObject {
  async fetch(request) {
    const path=new URL(request.url).pathname;
    if(path==="/health"&&request.method==="GET")return Response.json({roomBackend:"ready"});
    // Only internal bindings can call these routes; the public Worker does not forward them yet.
    if(request.method!=="POST"||!["/create","/join","/status","/leave"].includes(path))return new Response("Not found",{status:404});
    let input;try{input=await request.json()}catch{return Response.json({error:"invalid_input"},{status:400})}
    return this.ctx.blockConcurrencyWhile(async()=>{
      const rooms=await this.ctx.storage.get("rooms")??{};
      const result=transition(rooms,path.slice(1),input,Date.now());
      await this.save(rooms);
      return Response.json(result.body,{status:result.status,headers:{"Cache-Control":"no-store"}});
    });
  }
  async save(rooms){
    const expiries=Object.values(rooms).map(r=>r.expiresAt);
    if(expiries.length){await this.ctx.storage.setAlarm(Math.min(...expiries));await this.ctx.storage.put("rooms",rooms)}
    else{await this.ctx.storage.delete("rooms");await this.ctx.storage.deleteAlarm()}
  }
  async alarm(){
    return this.ctx.blockConcurrencyWhile(async()=>{const rooms=await this.ctx.storage.get("rooms")??{};prune(rooms,Date.now());await this.save(rooms)});
  }
}

export default {
  async fetch(request,env){
    const url=new URL(request.url);
    const headers={"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"};
    if(request.method!=="GET"&&request.method!=="HEAD")return new Response("Method not allowed",{status:405,headers:{"Allow":"GET, HEAD"}});
    if(url.pathname!=="/"&&url.pathname!=="/health")return new Response("Not found",{status:404});
    if(request.method==="HEAD")return new Response(null,{headers});
    if(url.pathname==="/")return new Response(JSON.stringify({service:"zaamd-friend",status:"ready",matchmaking:false}),{headers});
    try{
      const stub=env.ROOMS.get(env.ROOMS.idFromName("deployment-health-v1"));
      const check=await stub.fetch("https://internal/health");
      const result=await check.json();
      const ready=check.ok&&result.roomBackend==="ready";
      return new Response(JSON.stringify({service:"zaamd-friend",status:ready?"ready":"unavailable",roomBackend:ready?"ready":"unavailable",matchmaking:false}),{status:ready?200:503,headers});
    }catch{return new Response(JSON.stringify({service:"zaamd-friend",status:"unavailable",matchmaking:false}),{status:503,headers})}
  }
};
