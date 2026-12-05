// Shared public-mode service. The caller must enable this mode on the server;
// no HTTP route currently exposes it. Account credentials never become guest IDs.
import {joinGuest,touchGuest} from './rear-line-guests.mjs';
import {recordVisit,validVisitStatus} from './rear-line-presence.mjs';
import {previewRoster,previewChat,previewLikes,previewQA,previewBackground,previewFavorites} from './rear-line-preview.mjs';
import {sessionPlayer} from './player-account.mjs';
const fail=(status,error)=>({status,body:{error}});
export async function rearSocial(storage,session,guestToken,input,now=Date.now(),enabled=false){
 if(!enabled)return fail(403,'forbidden');
 if(!input||typeof input!=='object'||Array.isArray(input))return fail(400,'invalid_input');
 const access={publicEnabled:true,guestToken};
 if(input.action==='join'){
  if(Object.keys(input).length!==1)return fail(400,'invalid_input');
  if(session){
   const p=sessionPlayer(await storage.get('players-v2')??[],session,now,false);
   return p?{status:200,body:{guest:false}}:fail(401,'invalid_credential');
  }
  const r=await joinGuest(storage,guestToken,now);
  return r.status===200?{status:200,body:{guest:true},guestToken:r.token}:fail(r.status,'guest_unavailable');
 }
 if(input.action==='pulse'){
  if(Object.keys(input).some(k=>!['action','status'].includes(k))||!validVisitStatus(input.status))return fail(400,'invalid_input');
  const r=session?await recordVisit(storage,session,now,input.status):await touchGuest(storage,guestToken,input.status,now);
  if(r.status!==200)return fail(r.status,'presence_unavailable');
  const likes=input.status==='pvp'?null:await previewLikes(storage,session,{action:'read'},now,access);
  const roster=input.status==='waiting'?await previewRoster(storage,session,now,access):null;
  const chat=roster===null?null:await previewChat(storage,session,{action:'read'},now,access);
  return {status:200,body:{guest:!session,...(roster===null?{}:{roster}),...(chat?.status===200?{chat:chat.body}:{}),...(likes?.status===200?{likes:likes.body}:{})}};
 }
 if(input.action==='roster'){
  if(Object.keys(input).length!==1)return fail(400,'invalid_input');
  const roster=await previewRoster(storage,session,now,access);
  return roster===null?fail(403,'forbidden'):{status:200,body:{roster,guest:!session}};
 }
 if(!['chat','likes','qa','background','favorites'].includes(input.action)||Object.keys(input).some(k=>!['action','input'].includes(k))||!input.input||typeof input.input!=='object'||Array.isArray(input.input))return fail(400,'invalid_input');
 const handler={chat:previewChat,likes:previewLikes,qa:previewQA,background:previewBackground,favorites:previewFavorites}[input.action];
 const result=await handler(storage,session,input.input,now,access);
 if(result.status===200&&((input.action==='likes'&&input.input.action==='send')||(input.action==='qa'&&input.input.action==='save')||input.action==='favorites')){
  const roster=await previewRoster(storage,session,now,access);
  return {...result,body:{...result.body,...(roster?{roster}:{})}};
 }
 return result;
}
