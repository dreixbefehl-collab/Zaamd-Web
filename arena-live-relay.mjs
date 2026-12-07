// Preview-only authoritative human ARENA push. No periodic viewer requests.
import {DAILY_REQUESTS} from './friend-room.mjs';
import {REAR_HARD,REAR_BUDGET_KEY} from './rear-line-budget.mjs';
import {currentArenaBroadcast,arenaProfiles,arenaProfile,arenaCpuProfiles,arenaCpuSnapshot} from './arena-broadcast.mjs';
import {watchSnapshot} from './rear-line-spectator.mjs';
import {NICE_KEY,NICE_COOLDOWN_MS,niceCooldown,niceRemaining,recordNice} from './arena-nice.mjs';
import {lockExpectBeforeBoard,EXPECT_ACTIVE_KEY,markExpectViewed} from './arena-expect.mjs';
import {CPU_MATCH_KEY} from './arena-cpu-scheduler.mjs';
export const ARENA_VIEW_TAG='arena-view',ARENA_CONNECT_KEY='arena-connect-v1',ARENA_DAILY_CONNECT=300;
const dayAt=now=>Math.floor(now/86400000);
const used=(b,day,key)=>b?.day===day&&Number.isSafeInteger(b[key])&&b[key]>=0?b[key]:0;
export function arenaPressure(rear,battle,now){
 const day=dayAt(now),p=Math.max(used(rear,day,'used')/REAR_HARD,used(battle,day,'total')/DAILY_REQUESTS);
 return {ratio:p,cap:p>=.8?0:p>=.7?3:p>=.5?6:12};
}
export async function readArenaPressure(storage,now){
 const [rear,battle]=await Promise.all([storage.get(REAR_BUDGET_KEY),storage.get('budget')]);
 return arenaPressure(rear,battle,now);
}
const sockets=ctx=>ctx.getWebSockets(ARENA_VIEW_TAG).filter(ws=>ws.readyState===1&&!ws.deserializeAttachment()?.terminal);
const att=ws=>ws.deserializeAttachment();
const send=(ws,data)=>{if(ws.readyState===1)try{ws.send(JSON.stringify(data))}catch{}};
const close=(ws,reason)=>{try{ws.close(1000,reason)}catch{}};
export const isArenaViewer=ws=>att(ws)?.role==='arena-view';
const idOK=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id);
export function arenaViewerCount(ctx,id){return sockets(ctx).filter(ws=>att(ws)?.id===id).length}
function audience(ctx,id){return sockets(ctx).map(att).filter(a=>a?.id===id).map(a=>a.publicViewer)}
export function canArenaView(rooms,actor,id,now){
 if(!idOK(id))return 'invalid_input';
 const room=currentArenaBroadcast(rooms,now);
 if(!room||room.spectatorId!==id)return 'unavailable';
 if(Object.values(rooms).some(r=>r.expiresAt>now&&r.guest&&!r.game?.battle?.result&&['host','guest'].some(s=>(r.rearActorIds?.[s]??r.playerIds?.[s])===actor)))return 'participant';
 return null;
}
export function canArenaCpuView(rooms,match,actor,id,now){
 if(!idOK(id))return 'invalid_input';
 if(!match||match.finish||match.id!==id)return 'unavailable';
 if(Object.values(rooms).some(r=>r.expiresAt>now&&r.guest&&!r.game?.battle?.result&&['host','guest'].some(s=>(r.rearActorIds?.[s]??r.playerIds?.[s])===actor)))return 'participant';
 return null;
}
export async function reserveArenaConnection(storage,now){
 const day=dayAt(now);
 return storage.transaction(async tx=>{
  const b=await tx.get(ARENA_CONNECT_KEY),n=used(b,day,'used');
  if(n>=ARENA_DAILY_CONNECT)return false;
  await tx.put(ARENA_CONNECT_KEY,{day,used:n+1});return true;
 });
}
export async function connectArenaViewer(ctx,rooms,players,actor,id,now,ws,cpu=null){
 const isCpu=cpu?.id===id;
 const error=isCpu?canArenaCpuView(rooms,cpu,actor,id,now):canArenaView(rooms,actor,id,now);if(error)return error;
 const {cap}=await readArenaPressure(ctx.storage,now);
 const list=sockets(ctx);
 if(cap===0)return 'arena_protection';
 if(list.length>=cap)return 'watch_capacity';
 if(list.some(s=>att(s)?.actor===actor))return 'watch_duplicate';
 if(!await reserveArenaConnection(ctx.storage,now))return 'arena_protection';
 const room=isCpu?null:currentArenaBroadcast(rooms,now),snapshot=isCpu?arenaCpuSnapshot(cpu,now):watchSnapshot(room,now);
 if(!snapshot)return 'unavailable';
 const account=players.find(x=>x.id===actor),p=arenaProfile(account);
 // Persist the eligibility lock BEFORE any board is sent. No guest balance.
 const prediction=account?await ctx.storage.transaction(async tx=>{
  if(!isCpu)return lockExpectBeforeBoard(tx,room,account.id);
  const stored=await tx.get(EXPECT_ACTIVE_KEY);if(stored?.id!==id||stored.kind!=='CPU'||stored.finish)throw Error('cpu_ledger_mismatch');
  const next=markExpectViewed(stored,account.id);if(next!==stored)await tx.put(EXPECT_ACTIVE_KEY,next);return next;
 }):null;
 const hasPrediction=!!(prediction?.transactional&&Object.hasOwn(prediction.entries,actor)&&prediction.entries[actor]?.stake);
 const niceState=await ctx.storage.get(NICE_KEY),remaining=niceRemaining(niceState,id,actor),cooldownMs=niceCooldown(niceState,id,now);
 ctx.acceptWebSocket(ws,[ARENA_VIEW_TAG]);
 ws.serializeAttachment({role:'arena-view',actor,id,...(isCpu?{kind:'CPU'}:{}),revision:snapshot.revision,niceLeft:remaining,niceUntil:now+cooldownMs,publicViewer:{name:p.name,icon:p.icon,ref:crypto.randomUUID()}});
 const profiles=isCpu?arenaCpuProfiles(cpu,players):arenaProfiles(room,players),viewers=audience(ctx,id);
 send(ws,{type:'board',snapshot,profiles,audience:viewers,niceRemaining:remaining,cooldownMs,hasPrediction});
 for(const other of sockets(ctx))if(other!==ws&&att(other)?.id===id)send(other,{type:'audience',audience:viewers});
 return null;
}
// Call only AFTER committed authoritative room changes; revisions deduplicate
// status polls and unrelated room transitions. No database access here.
export function publishArenaBoards(ctx,rooms,now){
 const list=sockets(ctx);if(!list.length)return;
 for(const ws of list){
  const a=att(ws);if(a.kind==='CPU')continue;
  const room=Object.values(rooms).find(r=>r.arenaBroadcast===true&&r.spectatorId===a.id);
  const snapshot=room&&watchSnapshot(room,now);
  if(!snapshot){send(ws,{type:'ended'});ws.serializeAttachment({...a,terminal:true});close(ws,'ended');continue}
  if(snapshot.revision!==a.revision||snapshot.result){
   send(ws,{type:'board',snapshot});
   ws.serializeAttachment({...a,revision:snapshot.revision,terminal:!!snapshot.result});
  }
  if(snapshot.result)close(ws,'finished');
 }
}
export function publishArenaCpuBoards(ctx,match,now){
 if(!match)return;
 const snapshot=arenaCpuSnapshot(match,now);
 for(const ws of sockets(ctx)){
  const a=att(ws);if(a.kind!=='CPU'||a.id!==match.id)continue;
  if(!snapshot){send(ws,{type:'ended',reason:match.finish?.kind==='NO_CONTEST'?'NO_CONTEST':'ended'});ws.serializeAttachment({...a,terminal:true});close(ws,'ended');continue}
  if(snapshot.revision!==a.revision||snapshot.result){send(ws,{type:'board',snapshot});ws.serializeAttachment({...a,revision:snapshot.revision,terminal:!!snapshot.result})}
  if(snapshot.result)close(ws,'finished');
 }
}
export function endArenaViewer(ctx,ws){
 const a=att(ws);if(!a)return;
 ws.serializeAttachment({...a,terminal:true});
 const others=sockets(ctx).filter(s=>s!==ws&&att(s)?.id===a.id),viewers=others.map(s=>att(s).publicViewer);
 for(const s of others)send(s,{type:'audience',audience:viewers});
}

// Only authenticated active spectator sockets can send a fixed reaction.
export async function receiveArenaNice(ctx,ws,message,now){
 const a=att(ws);if(a?.terminal||!sockets(ctx).includes(ws))return;
 if(typeof message!=='string'||message!=='nice'){close(ws,'invalid_message');return}
 if(a.niceLeft===0){send(ws,{type:'nice-remaining',remaining:0,cooldownMs:0});return}
 const wait=Math.max(0,(a.niceUntil??0)-now);if(wait>0){send(ws,{type:'nice-remaining',remaining:a.niceLeft,cooldownMs:wait});return}
 const deny=()=>{ws.serializeAttachment({...a,niceLeft:0});send(ws,{type:'nice-remaining',remaining:0})};
 const {cap}=await readArenaPressure(ctx.storage,now);
 if(cap===0){deny();return}
 const rooms=await ctx.storage.get('rooms')??{};
 const error=a.kind==='CPU'?canArenaCpuView(rooms,await ctx.storage.get(CPU_MATCH_KEY),a.actor,a.id,now):canArenaView(rooms,a.actor,a.id,now);
 if(error){deny();return}
 const result=await ctx.storage.transaction(async tx=>{
  const state=await tx.get(NICE_KEY),wait=niceCooldown(state,a.id,now),r=recordNice(state,a.id,a.actor,a.publicViewer,now);
  if(r)await tx.put(NICE_KEY,r.state);return {r,wait,remaining:niceRemaining(state,a.id,a.actor)};
 });
 if(!result.r){if(result.wait>0){ws.serializeAttachment({...a,niceUntil:now+result.wait,niceLeft:result.remaining});send(ws,{type:'nice-remaining',remaining:result.remaining,cooldownMs:result.wait});return}deny();return}
 const accepted=result.r;
 for(const s of sockets(ctx)){const viewer=att(s);if(viewer?.id!==a.id)continue;s.serializeAttachment({...viewer,niceUntil:now+NICE_COOLDOWN_MS,...(s===ws?{niceLeft:accepted.remaining}:{})});send(s,{...accepted.event,cooldownMs:NICE_COOLDOWN_MS})}
 send(ws,{type:'nice-remaining',remaining:accepted.remaining,cooldownMs:NICE_COOLDOWN_MS});
}
