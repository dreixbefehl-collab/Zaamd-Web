import {missionWatchUnlockScript} from './rear-line-mission-unlock.mjs';
import {rearGuideStyle,rearGuideMarkup,rearGuideScript} from './rear-line-guide.mjs';
import {challengeMarkup,challengeStyle,challengeScript} from './rear-line-challenge-ui.mjs';
import {watchTarget} from './rear-line-spectator.mjs';
import {rearPauseClient} from './rear-line-pause.mjs';
import {sessionPlayer,profileFields,publicPlayer,titleHolders,SECHS_TITLE,DELETE_MS} from './player-account.mjs';
import {VISIT_KEY,visitState,activePvpIds,STATUS_LABELS,onlineSince} from './rear-line-presence.mjs';
import {backgroundFields,backgroundShop,changeBackground,BACKGROUNDS_READY} from './rear-line-background.mjs';
import {qaEditor,publicQA,saveQA} from './rear-line-qa.mjs';
import {sendLike,readLikes,ackLikes,likeCount,targetKey,recentLikeAt} from './rear-line-likes.mjs';
import {GUEST_KEY,activeGuests,guestActor,guestRoster,GUEST_ACTIVE} from './rear-line-guests.mjs';
const OWNER_KEY='rear-line-preview-owner-v1';
const EXISTING_BEFORE=Date.parse('2026-12-05T00:00:00+09:00');
const validId=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);
async function previewActor(tx,players,session,now){
  const actor=sessionPlayer(players,session,now,false);
  if(!actor)return null;
  let pin=await tx.get(OWNER_KEY);
  if(pin===undefined){
   const candidates=players.filter(p=>p.name==='Zar1.'&&validId(p.id)&&Number.isSafeInteger(p.createdAt)&&p.createdAt<EXISTING_BEFORE);
   pin={id:candidates.length===1?candidates[0].id:null};
   await tx.put(OWNER_KEY,pin);
  }
  if(!validId(pin?.id)||actor.id!==pin.id)return null;
  return actor;
}
// Public access is an explicit server-side option, never derived from request input.
async function socialContext(tx,players,session,now,access){
 if(!access?.publicEnabled)return {actor:await previewActor(tx,players,session,now),guests:[]};
 const guests=activeGuests(await tx.get(GUEST_KEY),now);
 // An invalid account session must not silently turn into a guest session.
 const actor=session?sessionPlayer(players,session,now,false):await guestActor(guests,access.guestToken,now);
 return {actor,guests};
}
async function persistSocial(tx,players,guests,access){
 await tx.put('players-v2',players);
 if(access?.publicEnabled)await tx.put(GUEST_KEY,guests);
}
function socialPvp(rooms,now,guests){
 const ids=activePvpIds(rooms,now);
 // Guest heartbeat is a conservative fallback until all entry points issue a guest session.
 for(const g of guests)if(g.status==='pvp'&&now-g.lastActive<GUEST_ACTIVE)ids.add(g.id);
 return ids;
}
// Favorites are private to the viewer. Guests may keep favorites for their anonymous session.
export async function previewFavorites(storage,session,input={},now=Date.now(),access=null){
 return storage.transaction(async tx=>{
  const players=await tx.get('players-v2')??[],{actor,guests}=await socialContext(tx,players,session,now,access);
  const fail=(status,error)=>({status,body:{error}});
  if(!actor)return fail(403,'forbidden');
  if(!input||typeof input.enabled!=='boolean'||typeof input.target!=='string'||!/^[a-f0-9]{64}$/.test(input.target)||Object.keys(input).some(k=>!['target','enabled'].includes(k)))return fail(400,'invalid_input');
  let target=null;
  for(const player of players){if(validId(player.id)&&await targetKey(player.id)===input.target){target=player;break}}
  if(!target||target.id===actor.id||now-target.lastActive>=DELETE_MS)return fail(400,'invalid_target');
  const live=new Set(players.filter(p=>now-p.lastActive<DELETE_MS&&p.id!==actor.id).map(p=>p.id));
  const favorites=new Set((Array.isArray(actor.rearFavorites)?actor.rearFavorites:[]).filter(id=>live.has(id)));
  if(input.enabled)favorites.add(target.id);else favorites.delete(target.id);
  actor.rearFavorites=[...favorites];
  await persistSocial(tx,players,guests,access);
  return {status:200,body:{ok:true,favorite:input.enabled}};
 });
}
export async function previewLikes(storage,session,input={},now=Date.now(),access=null){
 return storage.transaction(async tx=>{
  const players=await tx.get('players-v2')??[],{actor,guests}=await socialContext(tx,players,session,now,access);
  const fail=(status,error)=>({status,body:{error}});
  if(!actor)return fail(403,'forbidden');
  if(!input||!['send','read','ack'].includes(input.action))return fail(400,'invalid_input');
  const allowed=input.action==='send'?['action','target','requestId']:input.action==='ack'?['action','id']:['action'];
  if(Object.keys(input).some(k=>!allowed.includes(k)))return fail(400,'invalid_input');
  const pvpIds=socialPvp(await tx.get('rooms'),now,guests);
  if(input.action==='read'){
   if(pvpIds.has(actor.id))return {status:200,body:{batch:null}};
   const r=readLikes(actor);if(r.changed)await persistSocial(tx,players,guests,access);
   return {status:200,body:{batch:r.batch}};
  }
  if(input.action==='ack'){
   if(typeof input.id!=='string')return fail(400,'invalid_input');
   if(ackLikes(actor,input.id))await persistSocial(tx,players,guests,access);
   return {status:200,body:{ok:true}};
  }
  if(typeof input.target!=='string'||!/^[a-f0-9]{64}$/.test(input.target))return fail(400,'invalid_target');
  let target=null;for(const p of [...players,...guests.filter(g=>now-g.lastActive<GUEST_ACTIVE)]){if(validId(p.id)&&await targetKey(p.id)===input.target){target=p;break}}
  const result=sendLike(actor,target,now,pvpIds,input.requestId);
  if(result.error)return fail(400,result.error);
  if(!result.duplicate)await persistSocial(tx,players,guests,access);
  return {status:200,body:{ok:true,likes:likeCount(target),duplicate:!!result.duplicate}};
 });
}
export async function previewQA(storage,session,input={},now=Date.now(),access=null){
 return storage.transaction(async tx=>{
  const players=await tx.get('players-v2')??[],actor=access?.publicEnabled?sessionPlayer(players,session,now,false):await previewActor(tx,players,session,now);
  if(!actor)return {status:403,body:{error:'forbidden'}};
  if(!input||!['read','save'].includes(input.action)||Object.keys(input).some(k=>!['action',...(input.action==='save'?['selected','maxCost']:[])].includes(k)))return {status:400,body:{error:'invalid_input'}};
  if(input.action==='save'){
   const error=saveQA(actor,input.selected,input.maxCost);
   if(error)return {status:error==='invalid_answers'?400:409,body:{error}};
   await tx.put('players-v2',players);
  }
  return {status:200,body:{...qaEditor(actor),qa:publicQA(actor)}};
 });
}
export async function previewBackground(storage,session,input={},now=Date.now(),access=null){
 return storage.transaction(async tx=>{
  const players=await tx.get('players-v2')??[],actor=access?.publicEnabled?sessionPlayer(players,session,now,false):await previewActor(tx,players,session,now);
  if(!actor)return {status:403,body:{error:'forbidden'}};
  const shop=()=>{const {icon,comment}=profileFields(actor),{name,wins,losses,net}=publicPlayer(actor);return {...backgroundShop(actor),previewProfile:{name,icon,comment,qa:publicQA(actor),likes:likeCount(actor),wins:wins??0,losses:losses??0,net:Number.isFinite(net)?net:0,title:titleHolders(players,now).has(actor.id)?SECHS_TITLE:null,status:'waiting'}}};
  if(input.action==='read')return {status:200,body:shop()};
  const error=changeBackground(actor,input.action,input.id);
  if(error)return {status:error==='invalid_background'?400:409,body:{error}};
  await tx.put('players-v2',players);
  return {status:200,body:shop()};
 });
}
export async function previewRoster(storage,session,now=Date.now(),access=null){
 return storage.transaction(async tx=>{
  const players=await tx.get('players-v2')??[];
  const {actor,guests}=await socialContext(tx,players,session,now,access);if(!actor)return null;
  const state=await tx.get(VISIT_KEY),rooms=await tx.get('rooms'),pvpIds=socialPvp(rooms,now,guests),titles=titleHolders(players,now);
  const watchFor=id=>access?.publicEnabled&&id!==actor.id?watchTarget(rooms,id,now):null;
  const missionFor=id=>{const m=access?.publicEnabled&&id!==actor.id&&access.missionTargets?.find(x=>x.actor===id);return m?{id:m.id,mission:m.mission}:undefined};
  const favorites=new Set(Array.isArray(actor.rearFavorites)?actor.rearFavorites:[]);
  const chat=await tx.get(CHAT_KEY),live=new Set([...players.filter(p=>now-p.lastActive<DELETE_MS),...guests].map(p=>p.id));
  const latest=new Map();
  for(const message of recentChatMessages(chat,live,now))latest.set(message.author,message.text);
  const registered=(await Promise.all(players.filter(p=>now-p.lastActive<DELETE_MS)
   .map(async p=>{
    const {icon,comment}=profileFields(p),{name,wins,losses,net}=publicPlayer(p);
    return {name,icon,comment,...(watchFor(p.id)?{watchId:watchFor(p.id)}:{}),rosterComment:latest.get(p.id)??comment,qa:publicQA(p),likes:likeCount(p),favorite:favorites.has(p.id),canFavorite:p.id!==actor.id,priorityAt:recentLikeAt(actor,p.id,now,onlineSince(state?.visits?.[p.id],now)),likeTarget:await targetKey(p.id),canLike:p.id!==actor.id,background:BACKGROUNDS_READY?backgroundFields(p).background:'default',wins:wins??0,losses:losses??0,net:Number.isFinite(net)?net:0,title:titles.has(p.id)?SECHS_TITLE:null,
     ...visitState(p,state?.visits,now,pvpIds),...(missionFor(p.id)?{missionWatch:missionFor(p.id)}:{}),...(p.id===actor.id?{online:true,sortAt:now,status:pvpIds.has(p.id)?'pvp':'waiting'}:{})};
   })))
   .sort((a,b)=>Number(b.online)-Number(a.online)||b.sortAt-a.sortAt||a.name.localeCompare(b.name))
   .map(({sortAt,...visible})=>visible);
  const anonymous=await guestRoster(guests,actor,now,pvpIds);
  const guestComments=new Map(await Promise.all(guests.filter(g=>latest.has(g.id)).map(async g=>[await targetKey(g.id),latest.get(g.id)])));
  const guestWatch=new Map(await Promise.all(guests.filter(g=>watchFor(g.id)).map(async g=>[await targetKey(g.id),watchFor(g.id)])));
  const guestMission=new Map(await Promise.all(guests.filter(g=>missionFor(g.id)).map(async g=>[await targetKey(g.id),missionFor(g.id)])));
  const guestPriority=new Map(await Promise.all(guests.map(async g=>[await targetKey(g.id),recentLikeAt(actor,g.id,now,now-g.lastActive<GUEST_ACTIVE?(g.onlineSince??g.lastActive):null)])));
  const online=[...registered.filter(p=>p.online),...anonymous.map(p=>({...p,...(guestWatch.has(p.likeTarget)?{watchId:guestWatch.get(p.likeTarget)}:{}),...(guestMission.has(p.likeTarget)?{missionWatch:guestMission.get(p.likeTarget)}:{}),rosterComment:guestComments.get(p.likeTarget)??p.comment,priorityAt:guestPriority.get(p.likeTarget)??0}))];
  online.sort((a,b)=>(b.priorityAt??0)-(a.priorityAt??0)||Number(!!b.favorite)-Number(!!a.favorite));
  const offline=registered.filter(p=>!p.online).sort((a,b)=>Number(!!b.favorite)-Number(!!a.favorite));
  return [...online,...offline].map(({priorityAt,...visible})=>visible);
 });
}
export const CHAT_KEY='rear-line-chat-v1',CHAT_MAX=30,CHAT_TTL=24*60*60_000,CHAT_COOLDOWN=10_000;
// Legacy histories are collapsed to the newest active status per author.
function recentChatMessages(chat,live,now){
 const latest=new Map();
 for(const m of Array.isArray(chat?.messages)?chat.messages:[]){
  if(!live.has(m.author)||!Number.isSafeInteger(m.at)||m.at>now||now-m.at>=CHAT_TTL||typeof m.text!=='string')continue;
  if(!latest.has(m.author)||latest.get(m.author).at<=m.at)latest.set(m.author,m);
 }
 return [...latest.values()];
}
export async function previewChat(storage,session,input={},now=Date.now(),access=null){
 return storage.transaction(async tx=>{
  const players=await tx.get('players-v2')??[],{actor,guests}=await socialContext(tx,players,session,now,access);
  const fail=(status,error)=>({status,body:{error}});
  if(!actor)return fail(403,'forbidden');
  if(!input||!['read','post','delete'].includes(input.action))return fail(400,'invalid_input');
  const keys=Object.keys(input),allowed=input.action==='post'?['action','text']:input.action==='delete'?['action','id']:['action'];
  if(keys.some(k=>!allowed.includes(k)))return fail(400,'invalid_input');
  const old=await tx.get(CHAT_KEY)??{messages:[],lastPost:{}};
  const live=new Map([...players.filter(p=>now-p.lastActive<DELETE_MS),...guests].map(p=>[p.id,p]));
  let messages=recentChatMessages(old,live,now);
  const lastPost=Object.fromEntries(Object.entries(old.lastPost??{}).filter(([id,at])=>live.has(id)&&Number.isSafeInteger(at)&&at<=now&&now-at<CHAT_COOLDOWN));
  if(input.action==='post'){
   if(typeof input.text!=='string'||/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(input.text))return fail(400,'invalid_text');
   const text=input.text.trim();
   if(!text||Array.from(text).length>60)return fail(400,'invalid_text');
   if(Object.hasOwn(lastPost,actor.id))return fail(429,'cooldown');
   messages=[...messages.filter(m=>m.author!==actor.id),{id:crypto.randomUUID(),author:actor.id,text,at:now}];lastPost[actor.id]=now;
   await tx.put(CHAT_KEY,{messages,lastPost});
  }else if(input.action==='delete'){
   if(typeof input.id!=='string'||!/^[a-f0-9-]{36}$/.test(input.id))return fail(400,'invalid_input');
   if(!messages.some(m=>m.id===input.id&&m.author===actor.id))return fail(404,'not_found');
   messages=messages.filter(m=>m.id!==input.id);await tx.put(CHAT_KEY,{messages,lastPost});
  }
  return {status:200,body:{messages:messages.filter(m=>m.author===actor.id).map(m=>({id:m.id,name:live.get(m.author).name,icon:live.get(m.author).guest?'guest':profileFields(live.get(m.author)).icon,text:m.text,at:m.at,mine:m.author===actor.id}))}};
 });
}
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const iconBase='https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-icons/';
export function rearLinePreviewPage(roster,{guest=false,embedded=false,guide=false}={}){
 const entries=players=>players.map(p=>{
  const status=Object.hasOwn(STATUS_LABELS,p.status)?p.status:'offline';
  const quote=typeof p.rosterComment==='string'?p.rosterComment:p.comment;
  const visible={name:p.name,icon:p.icon,comment:p.comment,rosterComment:quote,qa:p.qa??[],guest:p.guest===true,favorite:p.favorite===true,canFavorite:p.canFavorite===true,likes:p.likes??0,likeTarget:p.likeTarget,canLike:p.canLike===true,watchId:p.watchId,missionWatch:p.missionWatch,background:p.background,wins:p.wins,losses:p.losses,net:p.net,title:p.title,status};
  return '<li class="state-'+status+'"><button class="profile-open" type="button" data-profile="'+esc(JSON.stringify(visible))+'" aria-label="'+esc(p.name)+'のプロフィール"><img src="'+iconBase+esc(p.icon)+'.webp" alt=""><div class="roster-details"><div class="roster-meta"><span class="roster-name">'+(p.favorite?'★ ':'')+esc(p.name)+'</span><small>'+STATUS_LABELS[status]+'</small></div>'+(typeof quote==='string'&&quote?'<span class="roster-comment">'+esc(quote)+'</span>':'')+'</div></button></li>';
 }).join('');
 const online=roster.filter(p=>p.online),offline=roster.filter(p=>!p.online);
 return '<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>REAR LINE</title><style>*{box-sizing:border-box}body{margin:0;background:#10141b;color:#eee;font:16px/1.6 system-ui,sans-serif}main{max-width:480px;margin:auto;padding:24px 16px}h1{text-align:center;color:#e6d4a0;letter-spacing:.12em}p{text-align:center;color:#b8bcc6}ul{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px 8px;padding:0;list-style:none}li{text-align:center;min-width:0;--state:#969da8}li.state-waiting{--state:#63bf83}li.state-pvp{--state:#f07870}li.state-cpu,li.state-mission,li.state-training{--state:#72b6f2}li.state-community,li.state-profile{--state:#baa2df}li.state-away{--state:#e5be63}li.state-fumblez,li.state-fumblez_edit,li.state-fumblez_battle,li.state-fumblez_watch{--state:#d8b36b}button{font:inherit;color:inherit;cursor:pointer}.profile-open{display:flex;flex-direction:column;align-items:center;gap:5px;max-width:100%;width:100%;border:0;background:transparent;padding:2px}.profile-open:focus-visible{outline:2px solid #e6d4a0;outline-offset:2px}img{width:100%;max-width:94px;aspect-ratio:1;object-fit:cover;border-radius:6px}li img{border:2px solid var(--state)}li small{color:var(--state);font-size:12px}h2{font-size:16px;color:#e6d4a0;margin-top:28px}span{overflow-wrap:anywhere}a{color:#e6d4a0}dialog{color:#eee;background:#171e29;border:1px solid #9c8858;border-radius:10px;padding:18px;width:min(360px,calc(100% - 24px));max-height:85dvh;overflow:auto;text-align:center}dialog::backdrop{background:#000b}.profile-card{min-height:340px;background:#10141b;border:1px solid #695e46;border-radius:8px;padding:24px 12px;overflow-wrap:anywhere}.profile-card img{width:112px;max-width:112px;border:1px solid #9c8858}.profile-card h2{font-size:23px;margin:10px 0 2px}.profile-card p{margin:10px 0;color:#eee}.profile-title{color:#e6d4a0;font-size:13px}.record{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:24px}.record div{border:1px solid #4a4e57;border-radius:5px;padding:7px 2px}.record small,.record strong{display:block}.record small{font-size:11px;color:#c4c8d0}.record strong{font-size:20px}.profile-card{display:grid;aspect-ratio:auto;min-height:0;min-width:0;padding:0;background-size:100% 100%,cover;background-position:center;background-repeat:no-repeat}.profile-card::before{content:"";grid-area:1/1;aspect-ratio:9/16;align-self:start;pointer-events:none}.profile-content{grid-area:1/1;min-width:0;padding:24px 12px}.profile-card.has-background .profile-qa div{background:#10141bb8;border-color:#b6a27488}.profile-card.has-background .record div{background:#10141b66}.profile-card.has-background{box-shadow:inset 0 0 24px #10141b55}#backgroundGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}#backgroundGrid button{display:flex;flex-direction:column;align-items:center;gap:4px;border:1px solid #695e46;border-radius:5px;background:#252d38;padding:8px;min-height:70px}#backgroundGrid button:disabled{opacity:.65}#backgroundGrid img{width:100%;max-width:110px;aspect-ratio:9/16;object-fit:cover}.profile-close{border:1px solid #9c8858;border-radius:5px;background:#252d38;min-height:44px;width:100%;margin-top:12px}#rearChat{margin-top:24px;border:1px solid #695e46;border-radius:8px;padding:12px;background:#171e29}#rearChat h2{margin:0}#rearChatList{display:flex;flex-direction:column;gap:7px;max-height:260px;overflow:auto;padding:0;margin:12px 0;list-style:none}#rearChatList li{display:flex;gap:8px;text-align:left;align-items:flex-start;padding:7px;background:#10141b;border-radius:5px}#rearChatList img{width:38px;flex:0 0 38px;border:0}#rearChatList .chat-body{flex:1;min-width:0}#rearChatList .chat-body div{white-space:pre-wrap;overflow-wrap:anywhere}#rearChatList small{color:#aab0bb;font-size:11px}#rearChatList button,#chatRefresh,#chatSend{border:1px solid #695e46;border-radius:5px;background:#252d38;min-height:36px;padding:4px 8px}#chatForm{display:flex;gap:6px}#chatInput{min-width:0;flex:1;background:#10141b;color:#eee;border:1px solid #695e46;border-radius:5px;padding:8px;font:inherit}#chatStatus{font-size:12px;margin:6px 0;text-align:left;min-height:1.5em}.chat-head{display:flex;justify-content:space-between;align-items:center;gap:8px}#chatSend:disabled{opacity:.5}#backgroundShopDialog[open]{display:flex;flex-direction:column;overflow:hidden}#backgroundShopTitle{margin:0 0 4px}#backgroundBalance,#backgroundStatus{margin:4px 0;flex-shrink:0}#backgroundStatus:empty{display:none}#backgroundGrid{overflow:auto;min-height:0;align-content:start;overscroll-behavior:contain}#backgroundGrid .background-item{display:flex;flex-direction:column;gap:4px;min-width:0}#backgroundGrid .background-buy{flex:1;width:100%}#backgroundGrid .background-trial{min-height:40px;width:100%;padding:4px}#backgroundShopClose{flex-shrink:0}#backgroundTrialDialog h2:first-child{margin:0 0 10px}.profile-qa{text-align:left;margin:12px 0 0;display:grid;gap:7px}.profile-qa:empty{display:none}.profile-qa div{padding:8px 10px;border:1px solid #695e46;border-radius:5px;background:#10141b}.profile-qa small,.profile-qa strong{display:block;overflow-wrap:anywhere}.profile-qa small{color:#e6d4a0}.qa-editor-row{display:block;text-align:left;margin:9px 0}.qa-editor-row select{width:100%;background:#10141b;color:#eee;padding:8px;border:1px solid #695e46;border-radius:5px;font:inherit}#qaEditorDialog[open]{display:flex;flex-direction:column;overflow:hidden}#qaChoices{overflow:auto;min-height:0}#qaEditorDialog .profile-close{flex-shrink:0}#qaEditorTitle{margin:0}#qaCount,#qaStatus,#qaWallet,#qaCost{margin:4px 0;font-size:13px}#rearRosterScroll{height:218px;overflow-y:auto;overscroll-behavior-y:auto;border:1px solid #625a46;border-radius:6px;padding:0 8px;scrollbar-width:thin}#rearRosterScroll h2{margin:8px 0 4px}#rearRosterScroll ul{display:flex;flex-direction:column;margin:0 0 8px;gap:5px}#rearRosterScroll li{border-bottom:1px solid #303744}#rearRosterScroll .profile-open{display:flex;flex-direction:row;align-items:center;text-align:left;font-size:13px;gap:9px;padding:5px 2px;min-height:54px}#rearRosterScroll img{width:46px;max-width:46px;flex:0 0 46px}.roster-details{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.roster-meta{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 8px}.roster-name{font-weight:600;color:#eee;min-width:0}.roster-meta small{font-size:11px}.roster-comment{display:block;color:#e6d4a0;font-size:12px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}#rearChatList{height:108px;max-height:108px;overflow-y:auto;overscroll-behavior-y:auto}body.embedded main{max-width:540px;padding:0 8px}body.embedded h1{font-size:20px;margin:6px 0}body.embedded #rearChat{margin-top:8px}body.embedded #rearChat h2{margin:0}body.embedded #rearChatList{margin:4px 0}body.embedded #rearPresenceNote{display:none}#rearGuestNotice{font-size:12px;margin:6px 0}[hidden]{display:none!important}</style>'+(guide?rearGuideStyle:'')+challengeStyle+'</head><body class="'+(embedded?'embedded':'')+'"><main>'+(embedded?'':'<a href="/player">PLAYERへ戻る</a>')+'<h1 id="rearLineWelcome">REAR LINE</h1>'+(guide?rearGuideMarkup:'')+(guest?'<p id="rearGuestNotice">名無しの騎士として参加中 — <a href="/player" target="_top">登録・ログイン</a>でプロフィールを作成</p>':'')+'<button id="backgroundShopOpen" class="profile-close" type="button" '+(guest?'hidden':'')+'>プロフィール背景</button><button id="qaEditorOpen" class="profile-close" type="button" '+(guest?'hidden':'')+'>遊びプロフィール</button><div id="rearRosterScroll" tabindex="0" aria-label="プレイヤー一覧"><h2 id="onlineHeading">ONLINE — '+online.length+'</h2><ul id="onlineRoster">'+entries(online)+'</ul><h2>OFFLINE</h2><ul id="offlineRoster">'+entries(offline)+'</ul></div>'+challengeMarkup+'<section id="rearChat" aria-label="交流コメント"><h2>交流コメント</h2><form id="chatForm"><input id="chatInput" aria-label="交流コメントを入力" placeholder="自分の一言（60文字まで）" maxlength="120" autocomplete="off" required><button id="chatSend" type="submit">設定</button></form><button id="chatClear" type="button" class="profile-close" hidden>一言を解除</button><p id="chatStatus" role="status">ONLINE一覧に表示する一言を設定できます。</p></section><p id="rearPresenceNote">訪問状態は約5分以内の確認に基づきます。</p><dialog id="profileDialog" aria-labelledby="profileName"><section class="profile-card"><div class="profile-content"><img id="profileIcon" alt=""><h2 id="profileName"></h2><div id="profileTitle" class="profile-title" hidden></div><small id="profileStatus"></small><p id="profileComment"></p><div class="record"><div><small>WIN</small><strong id="profileWins"></strong></div><div><small>LOSE</small><strong id="profileLosses"></strong></div><div><small>NET</small><strong id="profileNet"></strong></div></div><p id="profileLikes"></p><section id="profileQA" class="profile-qa" aria-label="遊びプロフィール"></section></div></section><button id="profileLike" class="profile-close" type="button" hidden>いいね ♡</button><p id="profileLikeStatus" role="status"></p><button id="profileFavorite" class="profile-close" type="button" aria-pressed="false" hidden>☆ お気に入り</button><p id="profileFavoriteStatus" role="status"></p><button id="profileChallenge" class="profile-close" type="button" hidden>⚔ 対戦を申し込む</button><p id="profileChallengeStatus" role="status"></p><button id="profileWatch" class="profile-close" type="button" hidden>◉ 対戦を観戦する</button><button class="profile-close" type="button" id="profileClose">閉じる</button></dialog><dialog id="backgroundShopDialog" aria-labelledby="backgroundShopTitle"><h2 id="backgroundShopTitle">プロフィール背景</h2><p id="backgroundBalance"></p><p id="backgroundStatus" role="status"></p><div id="backgroundGrid"></div><button class="profile-close" id="backgroundShopClose" type="button">閉じる</button></dialog><dialog id="backgroundTrialDialog" aria-labelledby="backgroundTrialTitle"><h2 id="backgroundTrialTitle">背景試着</h2><section class="profile-card"><div class="profile-content"><img id="trialIcon" alt=""><h2 id="trialName"></h2><div id="trialTitle" class="profile-title" hidden></div><small id="trialStatus"></small><p id="trialComment"></p><div class="record"><div><small>WIN</small><strong id="trialWins"></strong></div><div><small>LOSE</small><strong id="trialLosses"></strong></div><div><small>NET</small><strong id="trialNet"></strong></div></div><p id="trialLikes"></p><section id="trialQA" class="profile-qa" aria-label="遊びプロフィール"></section></div></section><button class="profile-close" id="backgroundTrialClose" type="button">ショップへ戻る</button></dialog><dialog id="qaEditorDialog" aria-labelledby="qaEditorTitle"><h2 id="qaEditorTitle">遊びプロフィール</h2><p id="qaCount">最大5項目</p><p id="qaWallet"></p><p id="qaCost"></p><p id="qaStatus" role="status"></p><div id="qaChoices"></div><button id="qaSave" class="profile-close" type="button">保存</button><button id="qaClose" class="profile-close" type="button">閉じる</button></dialog></main>'+rearPauseClient +missionWatchUnlockScript+rosterScript+backgroundScript+chatScript+qaScript+challengeScript+(guide?rearGuideScript(guest):'')+'</body></html>';
}
const rosterScript=String.raw`<script>(()=>{const labels={waiting:'待機中',pvp:'対人戦中',cpu:'CPU戦中',mission:'MISSION挑戦中',training:'TRAINING中',community:'COMMUNITY滞在中',profile:'PLAYER滞在中',fumblez:'FUMBLEZ滞在中',fumblez_edit:'FUMBLEZ編成中',fumblez_battle:'FUMBLEZ対戦中',fumblez_watch:'FUMBLEZ観戦中',away:'離席中',offline:'OFFLINE'},base='https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-icons/',$=id=>document.getElementById(id),dialog=$('profileDialog');let opened=null,likeBusy=false,favoriteBusy=false;function valid(p){return p&&typeof p.name==='string'&&typeof p.icon==='string'&&/^[a-z]+$/.test(p.icon)&&Object.hasOwn(labels,p.status)}function renderProfile(p,target=dialog,prefix='profile'){const field=id=>$(prefix+id);if(!valid(p))return;field('Name').textContent=p.name;const card=target.querySelector('.profile-card'),bg=/^(wasteland|hangar|palace|moonflowers|crystal|aurora|teddy|hotspring|vault)$/.test(p.background)?'https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-backgrounds/'+p.background+'.webp':null;card.style.backgroundImage=bg?'linear-gradient(#10141b66,#10141b99),url('+bg+')':'';card.classList.toggle('has-background',!!bg);field('Icon').src=base+p.icon+'.webp';field('Status').textContent=labels[p.status];field('Comment').textContent=typeof p.comment==='string'?p.comment:'';field('Title').hidden=p.title!=='Sechs Lichtsäulen';field('Title').textContent=p.title==='Sechs Lichtsäulen'?'♛ Sechs Lichtsäulen':'';field('Wins').textContent=Number.isSafeInteger(p.wins)?p.wins:0;field('Losses').textContent=Number.isSafeInteger(p.losses)?p.losses:0;field('Net').textContent=Number.isSafeInteger(p.net)?(p.net>0?'+':'')+p.net:0;card.querySelector('.record').hidden=p.guest===true;renderQA(field('QA'),p.qa);field('Likes').textContent='♡ '+(Number.isSafeInteger(p.likes)?p.likes:0);if(prefix==='profile'){const watch=$('profileWatch');const mission=p.status==='mission'&&p.missionWatch&&window.zaamdMissionWatchUnlocked?.(p.missionWatch.mission)&&/^[0-9a-f-]{36}$/.test(p.missionWatch.id);watch.hidden=!(p.canLike&&(mission||(p.status==='pvp'&&/^[0-9a-f-]{36}$/.test(p.watchId??''))));watch.dataset.watch=mission?p.missionWatch.id:p.watchId??'';watch.dataset.mission=mission?p.missionWatch.mission:'';watch.textContent=mission?'◉ ミッションを観戦する':'◉ 対戦を観戦する';const challenge=$('profileChallenge');challenge.hidden=!(p.canLike&&p.status==='waiting'&&/^[0-9a-f]{64}$/.test(p.likeTarget));challenge.dataset.target=p.likeTarget??'';const b=$('profileLike');b.hidden=!p.canLike;b.disabled=likeBusy||!p.canLike;const f=$('profileFavorite');f.hidden=!p.canFavorite;f.disabled=favoriteBusy||!p.canFavorite;f.textContent=p.favorite?'★ お気に入り':'☆ お気に入り';f.setAttribute('aria-pressed',String(!!p.favorite));}}function renderQA(el,items){const nodes=[];for(const v of Array.isArray(items)?items.slice(0,5):[]){if(typeof v?.question!=='string'||typeof v?.answer!=='string')continue;const row=document.createElement('div'),q=document.createElement('small'),a=document.createElement('strong');q.textContent=v.question;a.textContent=v.answer;row.append(q,a);nodes.push(row)}el.replaceChildren(...nodes)}const trial=$('backgroundTrialDialog');window.addEventListener('zaamd-background-trial',e=>{const p=e.detail?.profile;if(!valid(p))return;$('backgroundTrialTitle').textContent='背景試着 — '+e.detail.name;renderProfile(p,trial,'trial');if(!trial.open)trial.showModal()});$('backgroundTrialClose').onclick=()=>trial.close();document.querySelector('main').addEventListener('click',e=>{const button=e.target.closest('.profile-open');if(!button)return;try{const p=JSON.parse(button.dataset.profile);if(!valid(p))return;opened=p.likeTarget??p.name;$('profileLikeStatus').textContent='';$('profileFavoriteStatus').textContent='';renderProfile(p);if(!dialog.open)dialog.showModal()}catch{}});$('profileWatch').onclick=()=>{const b=$('profileWatch');if(!b.hidden&&/^[0-9a-f-]{36}$/.test(b.dataset.watch))window.top.location.assign(location.origin+(b.dataset.mission?'/rear-mission-watch#'+b.dataset.watch+','+b.dataset.mission:'/rear-watch#'+b.dataset.watch))};$('profileLike').onclick=async()=>{if(likeBusy||!dialog.open)return;const target=opened,button=$('profileLike'),status=$('profileLikeStatus');if(!/^[a-f0-9]{64}$/.test(target)||button.hidden)return;likeBusy=true;button.disabled=true;status.textContent='';try{const r=await window.zaamdRearRequest('/rear-likes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'send',target,requestId:crypto.randomUUID()}),cache:'no-store'}),data=await r.json();if(!r.ok)throw Error(data.error==='rear_daily_limit'?'通信保護のため一時休止中です。':data.error==='target_in_pvp'?'相手は対人戦中です。':'いいねを送れませんでした。');if(Array.isArray(data.roster))window.dispatchEvent(new CustomEvent('zaamd-rear-roster',{detail:data.roster}));if(opened===target)status.textContent='いいねを送りました！'}catch(e){if(opened===target)status.textContent=e.message}finally{likeBusy=false;if(opened===target)button.disabled=button.hidden}};$('profileFavorite').onclick=async()=>{if(favoriteBusy||!dialog.open)return;const target=opened,button=$('profileFavorite'),status=$('profileFavoriteStatus');if(!/^[a-f0-9]{64}$/.test(target)||button.hidden)return;favoriteBusy=true;button.disabled=true;status.textContent='';try{const r=await window.zaamdRearRequest('/rear-favorites',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({target,enabled:button.getAttribute('aria-pressed')!=='true'}),cache:'no-store'}),data=await r.json();if(!r.ok)throw Error(data.error==='rear_daily_limit'?'通信保護のため一時休止中です。':'お気に入りを変更できませんでした。');if(Array.isArray(data.roster))window.dispatchEvent(new CustomEvent('zaamd-rear-roster',{detail:data.roster}));if(opened===target)status.textContent=data.favorite?'お気に入りに追加しました。':'お気に入りを解除しました。'}catch(e){if(opened===target)status.textContent=e.message}finally{favoriteBusy=false;if(opened===target)button.disabled=button.hidden}};$('profileClose').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{const name=opened;opened=null;for(const b of document.querySelectorAll('.profile-open')){try{if((JSON.parse(b.dataset.profile).likeTarget??JSON.parse(b.dataset.profile).name)===name){b.focus({preventScroll:true});break}}catch{}}});window.addEventListener('zaamd-rear-roster',e=>{if(!Array.isArray(e.detail))return;const scroll=$('rearRosterScroll'),priorTop=scroll.scrollTop;const on=[],off=[];let current=null;for(const p of e.detail){if(!valid(p))continue;const li=document.createElement('li'),b=document.createElement('button'),img=document.createElement('img'),name=document.createElement('span'),label=document.createElement('small');li.className='state-'+p.status;b.type='button';b.className='profile-open';b.dataset.profile=JSON.stringify(p);b.setAttribute('aria-label',p.name+'のプロフィール');img.src=base+p.icon+'.webp';img.alt='';name.textContent=(p.favorite?'★ ':'')+p.name;label.textContent=labels[p.status];const details=document.createElement('div'),meta=document.createElement('div');details.className='roster-details';meta.className='roster-meta';name.className='roster-name';meta.append(name,label);details.append(meta);const quote=typeof p.rosterComment==='string'?p.rosterComment:p.comment;if(typeof quote==='string'&&quote){const comment=document.createElement('span');comment.className='roster-comment';comment.textContent=quote;details.append(comment)}b.append(img,details);li.append(b);(p.online?on:off).push(li);if((p.likeTarget??p.name)===opened)current=p}$('onlineHeading').textContent='ONLINE — '+on.length;$('onlineRoster').replaceChildren(...on);$('offlineRoster').replaceChildren(...off);scroll.scrollTop=priorTop;if(dialog.open){if(current)renderProfile(current);else dialog.close()}})})();</script>`;

const backgroundScript=String.raw`<script>(()=>{const $=id=>document.getElementById(id),dialog=$('backgroundShopDialog');let busy=false;async function request(action,id){if(busy)return;busy=true;try{const r=await window.zaamdRearRequest('/rear-background',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...(id?{id}:{})}),cache:'no-store'}),data=await r.json();if(!r.ok)throw Error(data.error==='rear_daily_limit'?'通信保護のため一時休止中です。':data.error==='insufficient_chips'?'チップが不足しています。':data.error==='assets_pending'?'背景素材の準備中です。':'操作できませんでした。');render(data);if(action!=='read')$('backgroundStatus').textContent=action==='equip'?'背景を装備しました。':'交換しました。装備するとプロフィールに表示されます。'}catch(e){$('backgroundStatus').textContent=e.message||'通信できませんでした。'}finally{busy=false}}function render(data){$('backgroundBalance').textContent='所持チップ：'+data.chips+' CHIP';$('backgroundStatus').textContent=data.ready?'':'背景素材の準備中です。交換はまだできません。';const nodes=[];for(const b of data.catalog){const owned=b.id==='default'||data.ownedBackgrounds.includes(b.id),equipped=data.background===b.id,button=document.createElement('button'),name=document.createElement('strong'),label=document.createElement('small'),item=document.createElement('div'),trialButton=document.createElement('button');item.className='background-item';button.className='background-buy';button.dataset.backgroundId=b.id;button.type='button';if(data.ready&&b.price>0&&/^[a-z]+$/.test(b.id)){const img=document.createElement('img');img.src='https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-backgrounds/'+b.id+'.webp';img.alt='';img.loading='lazy';button.append(img)}name.textContent=b.name;label.textContent=equipped?'装備中':owned?'所有済み・装備する':b.price+' CHIP';button.append(name,label);button.disabled=equipped||(!data.ready&&b.id!=='default')||(!owned&&data.chips<b.price);button.onclick=()=>{if(busy)return;if(owned)void request('equip',b.id);else if(confirm(b.price+' CHIPで交換しますか？'))void request('exchange',b.id)};trialButton.className='background-trial';trialButton.type='button';trialButton.textContent='試着';trialButton.setAttribute('aria-label',b.name+'を試着');trialButton.disabled=(!data.ready&&b.id!=='default')||!data.previewProfile;trialButton.onclick=()=>{if(busy||!data.previewProfile)return;window.dispatchEvent(new CustomEvent('zaamd-background-trial',{detail:{profile:{...data.previewProfile,background:b.id},name:b.name}}))};item.append(button,trialButton);nodes.push(item)}$('backgroundGrid').replaceChildren(...nodes)}$('backgroundShopOpen').onclick=()=>{if(!dialog.open)dialog.showModal();void request('read')};$('backgroundShopClose').onclick=()=>dialog.close();if(location.hash==='#background-shop'&&!$('backgroundShopOpen').hidden)$('backgroundShopOpen').click()})();</script>`;

const chatScript=String.raw`<script>(()=>{const $=id=>document.getElementById(id),input=$('chatInput'),status=$('chatStatus'),send=$('chatSend'),clear=$('chatClear');let busy=false,mine=null;
function render(data){if(!Array.isArray(data?.messages))return;mine=data.messages.find(m=>m.mine===true&&typeof m.id==='string')??null;clear.hidden=!mine}
function lock(value){busy=value;send.disabled=value;clear.disabled=value}
async function request(action,extra={}){if(busy)return;lock(true);try{const r=await window.zaamdRearRequest('/rear-chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...extra}),cache:'no-store',credentials:'same-origin'}),data=await r.json();if(!r.ok)throw Error(data.error==='rear_daily_limit'?'通信保護のため一時休止中です。':data.error==='cooldown'?'10秒ほど間隔を空けてください。':data.error==='invalid_text'?'60文字以内で入力してください。':'一言を変更できませんでした。');render(data);if(Array.isArray(data.roster))window.dispatchEvent(new CustomEvent('zaamd-rear-roster',{detail:data.roster}));input.value='';status.textContent=action==='post'?'設定しました。':'解除しました。'}catch(e){status.textContent=e.message||'通信できませんでした。'}finally{lock(false)}}
$('chatForm').addEventListener('submit',e=>{e.preventDefault();const text=input.value.trim();if(!text||Array.from(text).length>60){status.textContent='60文字以内で入力してください。';return}void request('post',{text})});clear.onclick=()=>{if(mine&&!busy)void request('delete',{id:mine.id})};window.addEventListener('zaamd-rear-chat',e=>{if(!busy)render(e.detail)});
})();</script>`;

const qaScript=String.raw`<script>(()=>{const $=id=>document.getElementById(id),dialog=$('qaEditorDialog'),choices=$('qaChoices'),status=$('qaStatus'),save=$('qaSave');let busy=false,loaded=false,max=5,model=null;
function selected(){return [...choices.querySelectorAll('select')].filter(el=>el.value!=='').map(el=>({question:el.dataset.question,answer:Number(el.value)}))}
function total(){return model?selected().reduce((sum,a)=>sum+(model.owned.includes(a.question+':'+a.answer)?0:model.catalog.find(q=>q.id===a.question).prices[a.answer]),0):0}
function count(){const n=selected().length,cost=total();$('qaCount').textContent=n+' / '+max+' 項目';$('qaWallet').textContent=model?'所持チップ：'+model.chips+' CHIP':'';$('qaCost').textContent=model?'今回の解放：'+cost+' CHIP':'';save.disabled=busy||!loaded||n>max||cost>(model?.chips??0);save.textContent=cost>0?'解放して保存':'保存';for(const el of choices.querySelectorAll('select'))el.disabled=busy}
function render(data){model=data;max=data.max;const nodes=[];for(const q of data.catalog){const label=document.createElement('label'),s=document.createElement('select'),name=document.createElement('span');label.className='qa-editor-row';name.textContent=q.label;s.dataset.question=q.id;s.append(new Option('表示しない',''));q.answers.forEach((answer,i)=>{const cost=q.prices[i],owned=data.owned.includes(q.id+':'+i);s.append(new Option(answer+(cost===0?'':owned?'（解放済み）':'（'+cost+' CHIP）'),String(i)))});const prior=data.selected.find(a=>a.question===q.id);s.value=prior?String(prior.answer):'';s.onchange=()=>{if(selected().length>max){s.value='';status.textContent='最大'+max+'項目までです。'}else status.textContent='';count()};label.append(name,s);nodes.push(label)}choices.replaceChildren(...nodes);loaded=true;count()}
async function request(action){if(busy)return;const input=action==='save'?{action,selected:selected(),maxCost:total()}:{action};busy=true;count();status.textContent='';try{const r=await window.zaamdRearRequest('/rear-qa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input),cache:'no-store'}),data=await r.json();if(!r.ok)throw Error(data.error==='rear_daily_limit'?'通信保護のため一時休止中です。':data.error==='insufficient_chips'?'チップが不足しています。':data.error==='price_changed'?'価格が変わりました。開き直してください。':'プロフィールを操作できませんでした。');render(data);if(action==='save'){status.textContent='保存しました。';if(Array.isArray(data.roster))window.dispatchEvent(new CustomEvent('zaamd-rear-roster',{detail:data.roster}))}}catch(e){status.textContent=e.message||'通信できませんでした。'}finally{busy=false;count()}}
$('qaEditorOpen').onclick=()=>{if(busy)return;loaded=false;model=null;choices.replaceChildren();count();dialog.showModal();void request('read')};save.onclick=()=>{const cost=total();if(!busy&&loaded&&selected().length<=max&&cost<=model.chips&&confirm(cost>0?cost+' CHIPで回答を解放し、このプロフィールにしますか？':'このプロフィールにしますか？'))void request('save')};$('qaClose').onclick=()=>dialog.close()})();</script>`;
