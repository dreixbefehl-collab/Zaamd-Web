import { DurableObject } from "cloudflare:workers";

export class FriendRoom extends DurableObject {
  async fetch(request) {
    if (new URL(request.url).pathname !== "/health" || request.method !== "GET") {
      return new Response("Not found", {status:404});
    }
    // No player data, storage writes, or room creation in this deployment test.
    return Response.json({roomBackend:"ready"});
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const headers = {"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"};
    if (request.method !== "GET" && request.method !== "HEAD") return new Response("Method not allowed", {status:405,headers:{"Allow":"GET, HEAD"}});
    if (url.pathname !== "/" && url.pathname !== "/health") return new Response("Not found",{status:404});
    if (request.method === "HEAD") return new Response(null,{headers});
    if (url.pathname === "/") return new Response(JSON.stringify({service:"zaamd-friend",status:"ready",matchmaking:false}),{headers});
    try {
      const stub = env.ROOMS.get(env.ROOMS.idFromName("deployment-health-v1"));
      const check = await stub.fetch("https://internal/health");
      const result = await check.json();
      const ready = check.ok && result.roomBackend === "ready";
      return new Response(JSON.stringify({service:"zaamd-friend",status:ready?"ready":"unavailable",roomBackend:ready?"ready":"unavailable",matchmaking:false}),{status:ready?200:503,headers});
    } catch {
      return new Response(JSON.stringify({service:"zaamd-friend",status:"unavailable",matchmaking:false}),{status:503,headers});
    }
  }
};
