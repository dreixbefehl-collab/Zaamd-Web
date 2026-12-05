import {sessionPlayer,DELETE_MS} from './player-account.mjs';
export const VISIT_KEY='rear-line-visits-v1',ACTIVE_MS=5*60_000,MIN_VISIT_MS=90_000,MAX_DAILY_VISITS=3000;
export const STATUS_LABELS=Object.freeze({waiting:'待機中',pvp:'対人戦中',cpu:'CPU戦中',away:'離席中',offline:'OFFLINE'});
export function validVisitStatus(status){return ['waiting','pvp','cpu','away'].includes(status)}
const readVisit=v=>Number.isSafeInteger(v)?{at:v,status:'away'}:v;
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
  state.visits[actor.id]={at:now,status};state.writes++;
  await tx.put(VISIT_KEY,state);
  return {status:200};
 });
}
export function activePvpIds(rooms,now){
 return new Set(Object.values(rooms??{}).filter(r=>r.expiresAt>now&&r.guest&&!r.game?.battle?.result).flatMap(r=>Object.values(r.playerIds??{})).filter(Boolean));
}
export function visitState(p,visits,now,pvpIds=new Set()){
 const v=readVisit(visits?.[p.id]),at=v?.at;
 const valid=Number.isSafeInteger(at)&&at<=now,online=valid&&now-at<ACTIVE_MS;
 return {online,sortAt:valid?at:p.lastActive,status:online?(pvpIds.has(p.id)?'pvp':validVisitStatus(v.status)?v.status:'away'):'offline'};
}
// Mode is a UI hint; it never authorizes a match, reward, or account action.
const script=String.raw`<script>(()=>{if(window.top!==window)return;let busy=false,guest=false,last=0,recheck=false,sent='',current='';function mode(){if(location.pathname==='/rear-line')return 'waiting';if(location.pathname==='/test'||location.pathname==='/practice'){try{if(game&&!game.battle?.result)return location.pathname==='/practice'?'cpu':'pvp';if(location.pathname==='/test'&&session&&paired&&!game)return 'pvp';const frame=document.getElementById('practiceFrame');if(frame&&!document.getElementById('practiceArea')?.hidden&&frame.contentWindow?.zaamdPresenceGame?.())return 'cpu'}catch{}}return 'away'}async function pulse(force=false){if(document.hidden||busy||(!force&&guest))return;current=mode();if(!force&&current===sent&&Date.now()-last<120000)return;if(!force&&Date.now()-last<5000)return;busy=true;last=Date.now();sent=current;try{const r=await fetch('/rear-presence',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({status:current}),cache:'no-store',credentials:'same-origin'});guest=r.status===401;if(r.ok){sent=current;const data=await r.json();if(Array.isArray(data.roster))window.dispatchEvent(new CustomEvent('zaamd-rear-roster',{detail:data.roster}));if(Array.isArray(data.chat?.messages))window.dispatchEvent(new CustomEvent('zaamd-rear-chat',{detail:data.chat}))}}catch{}finally{busy=false;if(recheck){recheck=false;guest=false;void pulse(true)}}}window.addEventListener('zaamd-player-authenticated',()=>{if(busy){recheck=true;return}if(guest||!last){guest=false;void pulse(true)}});document.addEventListener('visibilitychange',()=>{if(!document.hidden)void pulse()});window.addEventListener('pageshow',()=>void pulse());setInterval(()=>void pulse(),5000);void pulse()})();</script>`;
export function withPresence(html){
 // The CPU iframe exports only a boolean. No separate network heartbeat from an iframe.
 return html.replace('</body>','<script>window.zaamdPresenceGame=()=>{try{return !!game&&!game.battle?.result}catch{return false}};</script>'+script+'</body>');
}
