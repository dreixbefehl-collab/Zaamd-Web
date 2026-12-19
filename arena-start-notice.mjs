// Bounded, hibernating, read-only broadcast notices. No server polling.
import {readArenaPressure} from './arena-live-relay.mjs';
import {arenaBroadcastInfo,currentArenaBroadcast,arenaCpuInfo,arenaProfiles,arenaCpuProfiles,arenaProfile} from './arena-broadcast.mjs';
export const ARENA_NOTICE_TAG='arena-notice',ARENA_NOTICE_KEY='arena-notice-connect-v1',ARENA_NOTICE_DAILY=300;
const att=ws=>ws.deserializeAttachment();
const open=ctx=>ctx.getWebSockets(ARENA_NOTICE_TAG).filter(ws=>ws.readyState===1&&!att(ws)?.terminal);
export const isArenaNotice=ws=>att(ws)?.role==='arena-notice';
export const noticeCap=ratio=>ratio>=.8?0:ratio>=.7?6:ratio>=.5?12:24;
export function isOwnBroadcast(room,actor){return ['host','guest'].some(s=>room?.playerIds?.[s]===actor||room?.rearActorIds?.[s]===actor)}
export async function connectArenaNotice(ctx,actor,ws,now){
 const {ratio}=await readArenaPressure(ctx.storage,now),cap=noticeCap(ratio),list=open(ctx);
 if(!cap||list.length>=cap)return 'arena_protection';
 if(list.some(s=>att(s)?.actor===actor))return 'watch_duplicate';
 const ok=await ctx.storage.transaction(async tx=>{
  const day=Math.floor(now/86400000),prior=await tx.get(ARENA_NOTICE_KEY),used=prior?.day===day&&Number.isSafeInteger(prior.used)&&prior.used>=0?prior.used:0;
  if(used>=ARENA_NOTICE_DAILY)return false;
  await tx.put(ARENA_NOTICE_KEY,{day,used:used+1});return true;
 });
 if(!ok)return 'arena_protection';
 ctx.acceptWebSocket(ws,[ARENA_NOTICE_TAG]);ws.serializeAttachment({role:'arena-notice',actor,last:null});return null;
}
export function publishArenaStart(ctx,rooms,now,newSlot,cpu=null,players=[]){
 if(newSlot?.kind==='BATTLEROYAL'){
  if(!cpu||cpu.broadcastId!==newSlot.id||!cpu.state?.window||cpu.finishedAt!==null)return;
  const ring=cpu.state.battle.ring;if(!Array.isArray(ring)||ring.length<2||ring.length>6)return;
  const notice={type:'arena-start',id:newSlot.id,kind:'BATTLEROYAL',players:ring.map(id=>{const p=arenaProfile(players.find(p=>p.id===id));return {name:p.name,icon:p.icon};})};
  for(const ws of open(ctx)){
   const a=att(ws);if(a.last===notice.id||ring.includes(a.actor))continue;
   try{ws.send(JSON.stringify(notice));ws.serializeAttachment({...a,last:notice.id})}catch{}
  }
  return;
 }
 if(!['HUMAN','CPU','FUMBLEZ'].includes(newSlot?.kind))return;
 const room=newSlot.kind==='HUMAN'?currentArenaBroadcast(rooms,now):null,info=newSlot.kind==='FUMBLEZ'?{active:!!cpu&&now<cpu.finishAt,id:cpu?.id,kind:'FUMBLEZ'}:newSlot.kind==='CPU'?arenaCpuInfo(cpu):arenaBroadcastInfo(room,now);
 if(!info.active||info.id!==newSlot.id)return;
 const profiles=newSlot.kind==='FUMBLEZ'?cpu.profiles:newSlot.kind==='CPU'?arenaCpuProfiles(cpu,players):arenaProfiles(room,players);
 const pair=Object.fromEntries(['white','black'].map(side=>[side,{name:profiles[side].name,icon:profiles[side].icon}]));
 const notice={type:'arena-start',id:info.id,kind:info.kind,players:pair};
 for(const ws of open(ctx)){
  const a=att(ws);if(a.last===notice.id||isOwnBroadcast(room,a.actor))continue;
  try{ws.send(JSON.stringify(notice));ws.serializeAttachment({...a,last:notice.id})}catch{}
 }
}
export function endArenaNotice(ws){const a=att(ws);if(a)try{ws.serializeAttachment({...a,terminal:true})}catch{}}
const client=String.raw`<style>
.arena-start-notice{position:fixed;z-index:2147483646;top:50%;left:50%;transform:translate(-50%,-50%);width:min(86vw,380px);box-sizing:border-box;background:#101620ed;border:1px solid #d7bb75;border-radius:12px;box-shadow:0 0 26px #d9ad5977;text-align:center;color:#ffe5a0;padding:16px;font:14px/1.5 system-ui,sans-serif;pointer-events:none}
.arena-start-notice strong{display:block;font-size:26px;letter-spacing:.09em}.arena-start-notice a{display:inline-block;padding:8px 18px;margin-top:7px;color:#ffe5a0;background:#29291f;border:1px solid #b89a5e;border-radius:6px;text-decoration:none;pointer-events:auto;font-weight:bold}
.arena-start-kind{font-size:12px;letter-spacing:.08em;color:#f0d9a1}.arena-start-pair{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:6px;margin:10px 0 3px}.arena-start-player{min-width:0;display:flex;flex-direction:column;align-items:center;gap:3px}.arena-start-player img{width:46px;height:46px;border-radius:6px;object-fit:cover;opacity:.62}.arena-start-player span{font-size:clamp(11px,3.4vw,14px);line-height:1.35;color:#ead9ac;opacity:.86;max-width:100%;overflow-wrap:anywhere;white-space:normal} .arena-start-group{grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.arena-start-group .arena-start-player img{width:32px;height:32px}.arena-start-vs{font-size:12px;color:#c5a868;opacity:.8}.arena-start-spark{position:absolute;pointer-events:none;color:#ffe8a5;animation:arena-start-glow 1s ease-in-out infinite alternate}@keyframes arena-start-glow{from{opacity:.35;transform:scale(.75)}to{opacity:1;transform:scale(1.2)}}@media(prefers-reduced-motion:reduce){.arena-start-spark{animation:none}}
</style><script>(()=>{if(window.top!==window)return;let socket=null,shown=new Set(),attempted=false,active=!document.hidden;function stop(){active=false;attempted=false;const old=socket;socket=null;if(old)try{old.close(1000,'notice_done')}catch{}}
function noticePlayer(p){const el=document.createElement('div');el.className='arena-start-player';const img=document.createElement('img');img.alt='';img.src='https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-icons/'+(/^[a-z]+$/.test(p?.icon??'')?p.icon:'guest')+'.webp';const name=document.createElement('span');name.textContent=typeof p?.name==='string'?p.name:'名無しの騎士';el.append(img,name);return el}
function show(m){if(document.hidden||m?.type!=='arena-start'||!(/^[0-9a-f-]{36}$/).test(m.id)||!['ONLINE','REAR LINE','CPU','FUMBLEZ','BATTLEROYAL'].includes(m.kind)||shown.has(m.id)||(m.kind==='BATTLEROYAL'&&(!Array.isArray(m.players)||m.players.length<2||m.players.length>6)))return;const key='zaamd-arena-start:'+m.id;try{if(sessionStorage.getItem(key)==='1')return;sessionStorage.setItem(key,'1')}catch{}shown.add(m.id);document.querySelector('.arena-start-notice')?.remove();const n=document.createElement('div');n.className='arena-start-notice';n.setAttribute('role','status');const t=document.createElement('strong');t.textContent='放送開始！';const p=document.createElement('div');p.className='arena-start-kind';p.textContent=m.kind==='BATTLEROYAL'?'FUMBLEZ BATTLE ROYAL ｜ '+m.players.length+'人戦':m.kind==='FUMBLEZ'?'FUMBLEZ ｜ チームバトル':m.kind==='CPU'?'CPUバトル ｜ GAMER Lv.5':'プレイヤーバトル';const pair=document.createElement('div');pair.className='arena-start-pair';const vs=document.createElement('span');vs.className='arena-start-vs';vs.textContent='VS';if(m.kind==='BATTLEROYAL'){pair.className+=' arena-start-group';pair.style.gridTemplateColumns='repeat('+Math.min(3,m.players.length)+',minmax(0,1fr))';m.players.forEach(player=>pair.append(noticePlayer(player)))}else pair.append(noticePlayer(m.players?.white),vs,noticePlayer(m.players?.black));n.append(p,t,pair);let busy=location.pathname==='/test'||location.pathname==='/practice'||location.pathname.startsWith('/rear-mission/');if(!busy){const a=document.createElement('a');a.href=location.origin+(m.kind==='BATTLEROYAL'?'/battleroyal/online.html?broadcast=':m.kind==='FUMBLEZ'?'/fumblez-watch#':'/arena-intro#')+encodeURIComponent(m.id);a.textContent='観戦する';n.append(a)}for(let i=0;i<8;i++){const s=document.createElement('span');s.className='arena-start-spark';s.textContent='✦';s.style.left=(6+(i%4)*28)+'%';s.style.top=(i<4?'-8px':'calc(100% - 6px)');s.style.animationDelay=(i*.13)+'s';n.append(s)}document.body.append(n);setTimeout(()=>n.remove(),8000)}
function connect(){if(attempted||socket||document.hidden||!active)return;attempted=true;try{const u=new URL('/arena-notice-socket',location.origin);u.protocol=u.protocol==='https:'?'wss:':'ws:';const ws=new WebSocket(u.href);socket=ws;ws.onmessage=e=>{if(socket!==ws||!active)return;try{show(JSON.parse(e.data))}catch{}};ws.onerror=()=>{};ws.onclose=()=>{if(socket===ws)socket=null}}catch{}}
function resume(){if(document.hidden)return;active=true;connect()}window.addEventListener('pagehide',stop);window.addEventListener('pageshow',resume);document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else resume()});resume();
})()</script>`;
export function withArenaStartNotice(html){return html.replace('</body>',client+'</body>')}
