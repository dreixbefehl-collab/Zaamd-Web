import {sessionPlayer,DELETE_MS} from './player-account.mjs';
export const VISIT_KEY='rear-line-visits-v1',ACTIVE_MS=5*60_000,MIN_VISIT_MS=90_000,MAX_DAILY_VISITS=3000;
// Presence is deliberately separate from sessions, balance and game activity.
// Store one timestamp per live account; do not log pages, IPs or exact activity publicly.
export async function recordVisit(storage,session,now=Date.now()){
 return storage.transaction(async tx=>{
  const players=await tx.get('players-v2')??[];
  const actor=sessionPlayer(players,session,now,false);
  if(!actor)return {status:401};
  let state=await tx.get(VISIT_KEY)??{day:-1,writes:0,visits:{}};
  const prev=state.visits[actor.id];
  if(Number.isSafeInteger(prev)&&now-prev<MIN_VISIT_MS)return {status:200};
  const day=Math.floor(now/86400000);
  if(state.day!==day){state.day=day;state.writes=0;}
  if(state.writes>=MAX_DAILY_VISITS)return {status:429};
  const liveIds=new Set(players.filter(p=>now-p.lastActive<DELETE_MS).map(p=>p.id));
  for(const id of Object.keys(state.visits))if(!liveIds.has(id))delete state.visits[id];
  state.visits[actor.id]=now;state.writes++;
  await tx.put(VISIT_KEY,state);
  return {status:200};
 });
}
export function visitState(p,visits,now){
 const at=visits?.[p.id];
 const valid=Number.isSafeInteger(at)&&at<=now;
 return {online:valid&&now-at<ACTIVE_MS,sortAt:valid?at:p.lastActive};
}
// Inline literal avoids serialization of bundler-generated helper references.
const script='<script>(()=>{if(window.top!==window)return;let busy=false,guest=false,last=0,recheck=false;async function pulse(force=false){if(document.hidden||busy||(!force&&guest)||(!force&&Date.now()-last<120000))return;busy=true;last=Date.now();try{const r=await fetch("/rear-presence",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}",cache:"no-store",credentials:"same-origin"});guest=r.status===401}catch{}finally{busy=false;if(recheck){recheck=false;guest=false;void pulse(true)}}}window.addEventListener("zaamd-player-authenticated",()=>{if(busy){recheck=true;return}if(guest||!last){guest=false;void pulse(true)}});document.addEventListener("visibilitychange",()=>{if(!document.hidden)void pulse()});window.addEventListener("pageshow",()=>void pulse());setInterval(()=>void pulse(),120000);void pulse()})();</script>';
export function withPresence(html){return html.replace('</body>',script+'</body>');}
