// Isolated device preview only. Never use this entrypoint for production.
import {progressReturnScript} from './rear-line-progress.mjs';
const PROD_FRIEND='https://zaamd-friend.zaamd-support.workers.dev';
const PROD_COMMUNITY='https://zaamd-community.zaamd-support.workers.dev';
const CLASSIC='https://dreixbefehl-collab.github.io/Zaamd-Web/';
const enc=new TextEncoder();
const secureHeaders={'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow, noarchive','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
const response=(text,status,extra={})=>new Response(text,{status,headers:{...secureHeaders,'Content-Type':'text/plain; charset=utf-8',...extra}});
export async function previewAuthorized(request,password){
 if(typeof password!=='string'||!/^[A-Za-z0-9_-]{32,128}$/.test(password))return false;
 const header=request.headers.get('Authorization')||'';
 if(header.length>300||!header.startsWith('Basic '))return false;
 const expected='Basic '+btoa('owner:'+password);
 const [a,b]=await Promise.all([header,expected].map(s=>crypto.subtle.digest('SHA-256',enc.encode(s))));
 let diff=0;const x=new Uint8Array(a),y=new Uint8Array(b);
 for(let i=0;i<x.length;i++)diff|=x[i]^y[i];
 return diff===0;
}
export function isolatedPreviewHtml(html,origin,path){
 // No test progress is exported to the production origin.
 let out=html.replaceAll(progressReturnScript(),'')
  .replace(/<a id="rearClassicReturn"[^>]*>[\s\S]*?<\/a>/,'<a href="'+CLASSIC+'?classic=1" rel="noreferrer">検証を終了して従来の公式サイトを開く（進行は引き継ぎません）</a>')
  .replaceAll('href="'+CLASSIC+'"','href="'+origin+'/rear-home"')
  .replaceAll('href="'+PROD_COMMUNITY+'/"','href="'+origin+'/community"')
  .replaceAll('従来の掲示板・運営管理','検証用掲示板')
  .replaceAll(PROD_FRIEND,origin)
  .replaceAll("credentials:'omit',cache:'no-store'","credentials:'same-origin',cache:'no-store'");
 if(path==='/rear-home')out=out.replace(/<body(?:\s[^>]*)?>/i,m=>m+'<div role="status" style="padding:10px;text-align:center;background:#573e16;color:white">所有者専用・検証環境 ／ 本番データとは完全に別です。検証専用の名前とパスワードを使ってください。</div>');
 return out;
}
export async function ownerPreviewFetch(request,env,delegate){
 const u=new URL(request.url);
 if(env.PREVIEW_ONLY!=='1'||env.REAR_HOME_LAUNCH!=='0'||[PROD_FRIEND,PROD_COMMUNITY].includes(u.origin)||typeof env.PREVIEW_PASSWORD!=='string'||!/^[A-Za-z0-9_-]{32,128}$/.test(env.PREVIEW_PASSWORD))return response('Preview unavailable',503);
 if(!await previewAuthorized(request,env.PREVIEW_PASSWORD))return response('Owner authentication required',401,{'WWW-Authenticate':'Basic realm="Zaamd owner preview", charset="UTF-8"'});
 if(u.pathname==='/rear-home-ready')return new Response(JSON.stringify({ready:false}),{status:503,headers:{...secureHeaders,'Content-Type':'application/json'}});
 if(u.pathname==='/'&&request.method==='GET')return new Response(null,{status:302,headers:{...secureHeaders,Location:'/rear-home'}});
 const headers=new Headers(request.headers);headers.delete('Authorization');
 const result=await delegate(new Request(request,{headers}));
 const resultHeaders=new Headers(result.headers);for(const [k,v] of Object.entries(secureHeaders))resultHeaders.set(k,v);
 if((resultHeaders.get('Content-Type')||'').includes('text/html')){
  resultHeaders.delete('Content-Length');resultHeaders.delete('ETag');
  return new Response(isolatedPreviewHtml(await result.text(),u.origin,u.pathname),{status:result.status,headers:resultHeaders});
 }
 return new Response(result.body,{status:result.status,headers:resultHeaders});
}
