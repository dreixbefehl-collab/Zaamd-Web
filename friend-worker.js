export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method !== "GET" && request.method !== "HEAD") return new Response("Method not allowed", {status:405, headers:{"Allow":"GET, HEAD"}});
    if (url.pathname !== "/" && url.pathname !== "/health") return new Response("Not found", {status:404});
    return new Response(request.method === "HEAD" ? null : JSON.stringify({service:"zaamd-friend",status:"ready",matchmaking:false}), {headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
  }
};
