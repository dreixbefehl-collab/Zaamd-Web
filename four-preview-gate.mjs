// Account-gated candidate assets. No gameplay, reward, or account mutations.
import {sessionPlayer} from './player-account.mjs';
export const FOUR_PREVIEW_PREFIX='/fumblez-preview/';
const secure={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow, noarchive','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
const deny=status=>new Response(null,{status,headers:secure});
export async function fourPreviewOwner(storage,session,now=Date.now()){
 if(!session)return false;
 return storage.transaction(async tx=>{
  const pin=await tx.get('rear-line-preview-owner-v1');
  if(typeof pin?.id!=='string'||!/^[a-f0-9]{32}$/.test(pin.id))return false;
  const players=await tx.get('players-v2')??[];
  return sessionPlayer(players,session,now,false)?.id===pin.id;
 });
}
export function fourPreviewAsset(path){
 const file=path.slice(FOUR_PREVIEW_PREFIX.length);
 if(!path.startsWith(FOUR_PREVIEW_PREFIX))return null;
 const allowed=/^(?:fumblez-four-unit\/(?:index\.html|style\.css|(?:app|attack-fx|board|card-catalog|combat|playback-adapter|reference|guide-api-client|guide-registration-client|shared-shop|sp-check|stages|streak|view-state)\.mjs)|fumblez\/(?:engine|playback)\.mjs|fumblez-battleroyal\/(?:asset-index\.json|card-back\.webp|(?:bgm|se|cards-data|dice|layout|pilot-marks)\.mjs|cards\/(?:machines|pilots)\/[a-z0-9-]+\.(?:png|jpg|webp)))$/;
 return allowed.test(file)?file:null;
}
export async function fourPreviewFetch(request,env,authorize){
 if(env.FOUR_PREVIEW_ENABLED!=='1'||!env.BR_ASSETS)return deny(404);
 if(!['GET','HEAD'].includes(request.method))return deny(405);
 const url=new URL(request.url),path=url.pathname,root=path==='/fumblez-preview'||path===FOUR_PREVIEW_PREFIX;
 const file=root?'fumblez-four-unit/index.html':fourPreviewAsset(path);
 if(!file)return deny(404);
 try{
  if(!await authorize())return deny(403);
  if(root)return new Response(null,{status:302,headers:{...secure,Location:FOUR_PREVIEW_PREFIX+file}});
  const asset=await env.BR_ASSETS.fetch(new Request(new URL(FOUR_PREVIEW_PREFIX+file,url),{method:request.method}));
  if(!asset.ok)return deny(asset.status===404?404:503);
  const headers=new Headers(asset.headers);
  for(const [k,v] of Object.entries(secure))headers.set(k,v);
  headers.delete('ETag');headers.delete('Last-Modified');
  if(file.endsWith('.html'))headers.set('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; media-src https://dreixbefehl-collab.github.io/Zaamd-Web/; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
  return new Response(request.method==='HEAD'?null:asset.body,{status:asset.status,headers});
 }catch{return deny(503);}
}
