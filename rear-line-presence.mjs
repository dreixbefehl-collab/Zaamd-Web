import {sessionPlayer,DELETE_MS} from './player-account.mjs';
export const VISIT_KEY='rear-line-visits-v1',ACTIVE_MS=5*60_000,MIN_VISIT_MS=90_000,MAX_DAILY_VISITS=3000;
export const STATUS_LABELS=Object.freeze({waiting:'待機中',pvp:'対人戦中',cpu:'CPU戦中',away:'離席中',offline:'OFFLINE'});
export function validVisitStatus(status){return ['waiting','pvp','cpu','away'].includes(status)}
const readVisit=v=>Number.isSafeInteger(v)?{at:v,status:'away'}:v;
export function onlineSince(visit,now){const v=readVisit(visit),at=v?.at;if(!Number.isSafeInteger(at)||at>now||now-at>=ACTIVE_MS)return null;return Number.isSafeInteger(v.since)&&v.since<=at?v.since:at}
export async function recordVisit(storage,session,now=Date.now(),status='away'){
 if(!validVisitStatus(status))return {status:400};
 return storage.transaction(async tx=>{
  const players=await tx.get('players-v2')??[];
  const actor=sessionPlayer(players,session,now,false);
  if(!actor)return {status:401};
  let state=await tx.get(VISIT_KEY)??{day:-1,writes:0,visits:{}};
  const prev=readVisit(state.visits[actor.id]);
  if(Number.isSafeInteger(prev?.at)&&now-prev.at<(prev.status===status?MIN_VISIT_MS:5000))return {status:200};
  const day=Math.floor(now/86400000);
  if(state.day!==day){state.day=day;state.writes=0;}
  if(state.writes>=MAX_DAILY_VISITS)return {status:429};
  const liveIds=new Set(players.filter(p=>now-p.lastActive<DELETE_MS).map(p=>p.id));
  for(const id of Object.keys(state.visits))if(!liveIds.has(id))delete state.visits[id];
  state.visits[actor.id]={at:now,status,since:onlineSince(prev,now)??now};state.writes++;
  await tx.put(VISIT_KEY,state);
  return {status:200};
 });
}
export function activePvpIds(rooms,now){
 return new Set(Object.values(rooms??{}).filter(r=>r.expiresAt>now&&r.guest&&!r.game?.battle?.result).flatMap(r=>[...Object.values(r.playerIds??{}),...Object.values(r.rearActorIds??{})]).filter(Boolean));
}
export function visitState(p,visits,now,pvpIds=new Set()){
 const v=readVisit(visits?.[p.id]),at=v?.at;
 const valid=Number.isSafeInteger(at)&&at<=now,online=valid&&now-at<ACTIVE_MS;
 return {online,sortAt:valid?at:p.lastActive,status:online?(pvpIds.has(p.id)?'pvp':validVisitStatus(v.status)?v.status:'away'):'offline'};
}
// Keep interactive REAR LINE responsive, but reduce background polling.
export function presenceInterval(status,enabled,quietMs){
 if(!enabled||status==='pvp')return 120000;
 return status==='waiting'&&quietMs<120000?20000:60000;
}
// Mode is a UI hint; it never authorizes a match, reward, or account action.
const script=String.raw`<script>(()=>{if(window.top!==window&&location.pathname!=='/rear-line')return;let busy=false,guest=false,last=0,recheck=false,sent='',current='',likeEnabled=false,compact=false,rosterTag='',chatTag='',activity=Date.now();const interval=(__REAR_INTERVAL__);function embeddedHidden(){if(window.top===window)return false;try{return !!window.parent.document.querySelector('header')?.hidden}catch{return true}}function mode(){if(location.pathname.startsWith('/rear-mission/'))return 'cpu';if(location.pathname==='/rear-home'){if(!document.getElementById('trPage')?.hidden&&!document.getElementById('trLesson')?.hidden)return 'cpu';return document.querySelector('header')?.hidden?'away':'waiting'}if(location.pathname==='/rear-line')return 'waiting';if(location.pathname==='/test'||location.pathname==='/practice'){try{if(game&&!game.battle?.result)return location.pathname==='/practice'?'cpu':'pvp';if(location.pathname==='/test'&&session&&paired&&!game)return 'pvp';const frame=document.getElementById('practiceFrame');if(frame&&!document.getElementById('practiceArea')?.hidden&&frame.contentWindow?.zaamdPresenceGame?.())return 'cpu'}catch{}}return 'away'}async function pulse(force=false){if(document.hidden||busy||(!force&&guest)||embeddedHidden())return;current=mode();if(location.pathname==='/rear-home'&&current==='waiting')return;if(!force&&current===sent&&Date.now()-last<interval(current,likeEnabled,Date.now()-activity))return;if(!force&&Date.now()-last<5000)return;busy=true;last=Date.now();sent=current;try{const r=await fetch(new URL('/rear-presence',location.origin),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({status:current,...(compact&&current==='waiting'&&rosterTag?{rosterTag}:{}),...(compact&&current==='waiting'&&chatTag?{chatTag}:{})}),cache:'no-store',credentials:'same-origin'});guest=r.status===401;if(r.ok){sent=current;const data=await r.json();likeEnabled=Object.hasOwn(data,'likes')||likeEnabled;if(data.likes?.batch&&current!=='pvp'&&mode()!=='pvp')window.dispatchEvent(new CustomEvent('zaamd-rear-likes',{detail:data.likes.batch}));if(typeof data.rosterTag==='string')rosterTag=data.rosterTag;if(typeof data.chatTag==='string')chatTag=data.chatTag;if(Array.isArray(data.roster))window.dispatchEvent(new CustomEvent('zaamd-rear-roster',{detail:data.roster}));if(Array.isArray(data.chat?.messages))window.dispatchEvent(new CustomEvent('zaamd-rear-chat',{detail:data.chat}))}}catch{}finally{busy=false;if(recheck){recheck=false;guest=false;void pulse(true)}}}window.addEventListener('zaamd-player-authenticated',()=>{rosterTag=chatTag='';if(busy){recheck=true;return}guest=false;void pulse(true)});function active(){activity=Date.now();void pulse()}for(const event of ['pointerdown','keydown','touchstart'])document.addEventListener(event,active,{passive:true});document.addEventListener('visibilitychange',()=>{if(!document.hidden){activity=Date.now();if(Date.now()-last>=5000)void pulse(true)}});window.addEventListener('pageshow',active);setInterval(()=>void pulse(),5000);void pulse()})();</script>`;
const likeNotice=String.raw`<style>.rear-like-spark{position:fixed;z-index:2147483645;top:-24px;pointer-events:none;color:#ffdc82;text-shadow:0 0 8px #fff3bc;font-size:20px;animation:rear-like-fall 3s linear forwards}@keyframes rear-like-fall{to{transform:translateY(110vh) rotate(200deg);opacity:0}}.rear-like-notice{position:fixed;z-index:2147483646;top:12%;left:50%;transform:translateX(-50%);width:min(88vw,380px);box-sizing:border-box;border:1px solid #e6d4a0;border-radius:8px;padding:12px;background:#171c28;color:#fff;box-shadow:0 0 18px #dfbd6877;text-align:center;pointer-events:none;font:14px/1.5 system-ui,sans-serif}.rear-like-notice strong{display:block;color:#ffe6a0}@media(prefers-reduced-motion:reduce){.rear-like-spark{display:none}}</style><script>(()=>{let current=null;window.addEventListener('zaamd-rear-likes',async e=>{const batch=e.detail;if(!batch||typeof batch.id!=='string'||!Array.isArray(batch.items)||current===batch.id||document.hidden)return;current=batch.id;const seen='rear-like-notice:'+batch.id;let displayed=false;try{displayed=sessionStorage.getItem(seen)==='1'}catch{}if(!displayed){const dialog=[...document.querySelectorAll('dialog[open]')].at(-1),host=dialog||document.body,notice=document.createElement('div');notice.className='rear-like-notice';notice.setAttribute('role','status');const heading=document.createElement('strong');heading.textContent='LIKE RECEIVED';notice.append(heading);let chips=0;for(const item of batch.items.slice(0,5)){const line=document.createElement('div');line.textContent=item.name+'さんからいいねをもらいました！'+(item.count>1?' ×'+item.count:'');notice.append(line);chips+=item.chips||0}if(Number.isSafeInteger(batch.omittedCount)&&batch.omittedCount>0){const more=document.createElement('div');more.className='rear-like-more';more.textContent='ほか'+batch.omittedCount+'件のいいね';notice.append(more)}if(Number.isSafeInteger(batch.totalChips)&&batch.totalChips>=0)chips=batch.totalChips;if(chips){const reward=document.createElement('strong');reward.textContent='+ '+chips+' CHIP';notice.append(reward)}host.append(notice);for(let i=0;i<24;i++){const s=document.createElement('span');s.className='rear-like-spark';s.textContent='✦';s.style.left=(Math.random()*100)+'vw';s.style.animationDelay=(Math.random()*1.2)+'s';host.append(s);setTimeout(()=>s.remove(),4400)}setTimeout(()=>notice.remove(),4800);try{sessionStorage.setItem(seen,'1')}catch{}}try{await fetch(new URL('/rear-likes',location.origin),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'ack',id:batch.id}),cache:'no-store'})}catch{}finally{current=null}})})();</script>`;
export function withPresence(html,publicRear=false){
 // The CPU iframe exports only a boolean. No separate network heartbeat from an iframe.
 return html.replace('</body>','<script>window.zaamdPresenceGame=()=>{try{return !!game&&!game.battle?.result}catch{return false}};</script>'+likeNotice+(publicRear?script.replace("likeEnabled=false,compact=false","likeEnabled=true,compact=true"):script).replace("__REAR_INTERVAL__",presenceInterval.toString())+'</body>');
}
