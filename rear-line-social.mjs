// Shared public-mode service, enabled only by a server-side release flag.
// Account credentials never become guest IDs.
import {joinGuest,touchGuest} from './rear-line-guests.mjs';
import {recordVisit,validVisitStatus} from './rear-line-presence.mjs';
import {validPageView} from './rear-line-analytics.mjs';
import {previewRoster,previewChat,previewLikes,previewQA,previewBackground,previewFavorites} from './rear-line-preview.mjs';
import {sessionPlayer} from './player-account.mjs';
import {challengeInbox} from './rear-line-challenge.mjs';
const fail=(status,error)=>({status,body:{error}});
const validTag=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
async function dataTag(value){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value)));
 return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
}
// Tags are computed from the authenticated viewer's own sanitized payload.
// They are only bandwidth hints, not credentials or shared cached responses.
async function delta(name,value,prior){
 const tag=await dataTag(value);
 return {[name+'Tag']:tag,...(tag===prior?{}:{[name]:value})};
}
export async function rearSocial(storage,session,guestToken,input,now=Date.now(),enabled=false,missionTargets=[],levelSelect=false,christmasEvent=false){
 if(!enabled)return fail(403,'forbidden');
 if(!input||typeof input!=='object'||Array.isArray(input))return fail(400,'invalid_input');
 const access={publicEnabled:true,guestToken,missionTargets};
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
  if(Object.keys(input).some(k=>!['action','status','rosterTag','chatTag','pageView'].includes(k))||Object.hasOwn(input,'pageView')&&!validPageView(input.pageView)||!validVisitStatus(input.status)||['rosterTag','chatTag'].some(k=>Object.hasOwn(input,k)&&!validTag(input[k])))return fail(400,'invalid_input');
  const r=session?await recordVisit(storage,session,now,input.status,['away','waiting'].includes(input.status),levelSelect,input.pageView,christmasEvent):await touchGuest(storage,guestToken,input.status,now,input.pageView);
  if(r.status!==200)return fail(r.status,'presence_unavailable');
  const likes=input.status==='pvp'?null:await previewLikes(storage,session,{action:'read'},now,access);
  const roster=input.status==='waiting'?await previewRoster(storage,session,now,access):null;
  const chat=roster===null?null:await previewChat(storage,session,{action:'read'},now,access);
  const challenges=roster===null?null:await challengeInbox(storage,session,guestToken,now);
  return {status:200,body:{guest:!session,...(r.goldenReward?{goldenReward:r.goldenReward}:{}),...(r.missionRewards?{missionRewards:r.missionRewards}:{}),...(challenges===null?{}:{challenges}),...(roster===null?{}:await delta('roster',roster,input.rosterTag)),...(chat?.status===200?await delta('chat',chat.body,input.chatTag):{}),...(likes?.status===200?{likes:likes.body}:{})}};
 }
 if(input.action==='roster'){
  if(Object.keys(input).length!==1)return fail(400,'invalid_input');
  const roster=await previewRoster(storage,session,now,access);
  return roster===null?fail(403,'forbidden'):{status:200,body:{roster,guest:!session}};
 }
 if(!['chat','likes','qa','background','favorites'].includes(input.action)||Object.keys(input).some(k=>!['action','input'].includes(k))||!input.input||typeof input.input!=='object'||Array.isArray(input.input))return fail(400,'invalid_input');
 const handler={chat:previewChat,likes:previewLikes,qa:previewQA,background:previewBackground,favorites:previewFavorites}[input.action];
 const result=await handler(storage,session,input.input,now,access);
 if(result.status===200&&((input.action==='likes'&&input.input.action==='send')||(input.action==='qa'&&input.input.action==='save')||input.action==='favorites'||(input.action==='chat'&&['post','delete'].includes(input.input.action)))){
  const roster=await previewRoster(storage,session,now,access);
  return {...result,body:{...result.body,...(roster?{roster}:{})}};
 }
 return result;
}
