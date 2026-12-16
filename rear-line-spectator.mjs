// ONLINE and REAR LINE battles are public; FRIEND is always private.
// Never expose connection credentials or preparation.
export const WATCH_MAX=3,WATCH_POLL_MS=15000,WATCH_LEASE_MS=90000,WATCH_DAILY_MAX=300;
const ok=body=>({status:200,body}),fail=(status,error)=>({status,body:{error}});
const sides=['white','black'],seats=['host','guest'];
const idPattern=/^[0-9a-f-]{36}$/;
const pieces=new Set(['king','servant','guard','fighter','knight','scholar','general','officer','emperor','cannon','sword','shield','core_2','soldier']);
const actorAt=(room,seat)=>room.rearActorIds?.[seat]??room.playerIds?.[seat]??null;
const live=(room,now)=>!!room?.guest&&room.expiresAt>now&&room.game?.phase==='battle'&&room.game.battle;
export const publicMatch=room=>room?.autoMatch===true||room?.rearChallenge===true;
const watchable=(room,now)=>publicMatch(room)&&live(room,now)&&idPattern.test(room.spectatorId??'');
export function prepareWatch(room,now){
 if(!publicMatch(room)||!live(room,now)||room.game.battle.result)return false;
 if(idPattern.test(room.spectatorId??''))return false;
 room.spectatorId=crypto.randomUUID();return true;
}
export function watchCount(state,room,now){
 if(!watchable(room,now)||room.game.battle.result)return 0;
 return new Set((Array.isArray(state?.leases)?state.leases:[]).filter(x=>x.id===room.spectatorId&&x.expiresAt>now).map(x=>x.actor)).size;
}
const safePiece=p=>p&&pieces.has(p.k)&&sides.includes(p.side)?{k:p.k,side:p.side,lv:Number.isInteger(p.lv)?p.lv:0,form:[1,2,3].includes(p.form)?p.form:1,...(sides.includes(p.original)?{original:p.original}:{})}:null;
// Expose only the last committed public command, never legal actions, private indices, or raw server deadlines.
export function publicWatchAction(a,revision){
 if(!a||a.revision!==revision||!Number.isSafeInteger(revision)||!sides.includes(a.side)||!['move','merge','melee','shoot','suppress','crush','burst','accelerate','deploy','revive','core_level','transform'].includes(a.kind))return null;
 const valid=n=>Number.isInteger(n)&&n>=0&&n<35;
 if(a.kind==='deploy'?!valid(a.b):!valid(a.a))return null;
 if(['move','merge','melee','shoot','suppress','burst','accelerate','revive','core_level'].includes(a.kind)&&!valid(a.b))return null;
 if(a.c!=null&&!valid(a.c)||a.kind==='transform'&&![1,2,3].includes(a.form))return null;
 return {kind:a.kind,side:a.side,revision,...(valid(a.a)?{a:a.a}:{}),...(valid(a.b)?{b:a.b}:{}),...(valid(a.c)?{c:a.c}:{}),...(a.kind==='transform'?{form:a.form}:{}),...(a.dialogue===false?{dialogue:false}:{})};
}
export function watchSnapshot(room,now){
 if(!watchable(room,now))return null;
 const b=room.game.battle;
 if(!Array.isArray(b.cells)||b.cells.length!==35)return null;
 const score=Object.fromEntries(sides.map(s=>[s,Number.isFinite(b.score?.[s])?b.score[s]:0]));
 const stock=sides.every(side=>Number.isSafeInteger(b.stock?.[side])&&b.stock[side]>=0&&b.stock[side]<=100)?{white:b.stock.white,black:b.stock.black}:null;
 const elapsed=b.result?0:Math.max(0,now-b.startedAt);
 const timing=sides.every(side=>Number.isFinite(b.clock?.[side]))&&Number.isFinite(b.startedAt)&&Number.isFinite(b.deadline)?{white:Math.max(0,b.clock.white-(b.turn==='white'?elapsed:0)),black:Math.max(0,b.clock.black-(b.turn==='black'?elapsed:0)),turnRemaining:b.result?0:Math.max(0,b.deadline-now)}:null;
 return {id:room.spectatorId,revision:b.revision,round:b.round,turn:b.turn,score,...(stock?{stock}:{}),...(timing?{timing}:{}),lastAction:publicWatchAction(b.lastAction,b.revision),cells:b.cells.map(cell=>Array.isArray(cell)?cell.slice(0,2).map(safePiece).filter(Boolean):[]),result:b.result&&sides.includes(b.result.winner)?{winner:b.result.winner,reason:typeof b.result.reason==='string'?b.result.reason.slice(0,60):''}:null,observedAt:now};
}
// Returns only an independent public watch ID for current matches, never a room code.
export function watchTarget(rooms,actorId,now){
 for(const room of Object.values(rooms??{}))if(watchable(room,now)&&!room.game.battle.result&&seats.some(s=>actorAt(room,s)===actorId))return room.spectatorId;
 return null;
}
// Lease registry is independent of match state. Limit readers, require a resolved
// authenticated/guest actor, and count successful reads against a small global cap.
// Call only after the existing REAR request gate; the caller persists lease state
// separately. No call to transition(), clock advance, or player reward settlement.
export function watchRequest(state,rooms,actorId,input,now){
 if(typeof actorId!=='string'||!actorId)return fail(403,'forbidden');
 if(!input||!['read','leave'].includes(input.action)||!idPattern.test(input.id??'')||Object.keys(input).some(k=>!['action','id'].includes(k)))return fail(400,'invalid_input');
 const room=Object.values(rooms??{}).find(r=>r.spectatorId===input.id&&watchable(r,now));
 let leases=(Array.isArray(state.leases)?state.leases:[]).filter(x=>x.expiresAt>now&&Object.values(rooms??{}).some(r=>r.spectatorId===x.id&&watchable(r,now)));
 if(input.action==='leave'){state.leases=leases.filter(x=>!(x.actor===actorId&&x.id===input.id));return ok({closed:true})}
 if(!room)return fail(404,'unavailable');
 if(Object.values(rooms??{}).some(r=>r.expiresAt>now&&r.guest&&!r.game?.battle?.result&&seats.some(s=>actorAt(r,s)===actorId)))return fail(403,'participant');
 const day=Math.floor(now/86400000),used=state.day===day?state.used??0:0;
 if(used>=WATCH_DAILY_MAX)return fail(429,'watch_daily_limit');
 const own=leases.find(x=>x.actor===actorId&&x.id===input.id);
 if(own&&now-own.lastAt<WATCH_POLL_MS)return fail(429,'watch_cooldown');
 const other=leases.filter(x=>x.actor!==actorId);
 if(other.filter(x=>x.id===input.id).length>=WATCH_MAX)return fail(429,'watch_capacity');
 const snapshot=watchSnapshot(room,now);if(!snapshot)return fail(404,'unavailable');
 state.day=day;state.used=used+1;state.leases=[...other,{id:input.id,actor:actorId,lastAt:now,expiresAt:now+WATCH_LEASE_MS}];
 return ok({snapshot,pollMs:WATCH_POLL_MS});
}

// Live ordinary spectators: read-only hibernating sockets; no history or periodic reads.
export const WATCH_SOCKET_TAG='rear-live-view',WATCH_SOCKET_BUDGET='rear-live-connect-v1';
const socketAtt=ws=>ws.deserializeAttachment();
const activeWatchSockets=ctx=>ctx.getWebSockets(WATCH_SOCKET_TAG).filter(ws=>ws.readyState===1&&!socketAtt(ws)?.terminal);
export const isWatchViewer=ws=>socketAtt(ws)?.role===WATCH_SOCKET_TAG;
export const liveWatchCount=(ctx,id)=>activeWatchSockets(ctx).filter(ws=>socketAtt(ws).id===id).length;
const sendWatch=(ws,data)=>{try{if(ws.readyState===1)ws.send(JSON.stringify(data))}catch{}};
export function endWatchViewer(ws){const a=socketAtt(ws);if(a)ws.serializeAttachment({...a,terminal:true});}
const participant=(rooms,actor,now)=>Object.values(rooms).some(r=>r.expiresAt>now&&r.guest&&!r.game?.battle?.result&&seats.some(s=>actorAt(r,s)===actor));
export async function connectWatchViewer(ctx,rooms,actor,id,now,ws,cap,beforeBoard=async()=>{}){
 if(!actor||!idPattern.test(id??''))return 'invalid_input';
 if(participant(rooms,actor,now))return 'participant';
 const room=Object.values(rooms).find(r=>r.spectatorId===id&&watchable(r,now)&&!r.game.battle.result);
 if(!room)return 'unavailable';
 const list=activeWatchSockets(ctx);
 if(cap<=0)return 'arena_protection';
 if(list.length>=cap||liveWatchCount(ctx,id)>=WATCH_MAX)return 'watch_capacity';
 if(list.some(s=>socketAtt(s).actor===actor))return 'watch_duplicate';
 const day=Math.floor(now/86400000);
 const allowed=await ctx.storage.transaction(async tx=>{const b=await tx.get(WATCH_SOCKET_BUDGET),used=b?.day===day?b.used:0;if(used>=WATCH_DAILY_MAX)return false;await tx.put(WATCH_SOCKET_BUDGET,{day,used:used+1});return true;});
 if(!allowed)return 'watch_daily_limit';
 const snapshot=watchSnapshot(room,now);if(!snapshot)return 'unavailable';
 await beforeBoard(room);
 ctx.acceptWebSocket(ws,[WATCH_SOCKET_TAG]);
 ws.serializeAttachment({role:WATCH_SOCKET_TAG,id,actor,revision:snapshot.revision});
 sendWatch(ws,{type:'board',snapshot});return null;
}
export function publishWatchBoards(ctx,rooms,now){
 for(const ws of activeWatchSockets(ctx)){
  const a=socketAtt(ws),room=Object.values(rooms).find(r=>r.spectatorId===a.id);
  const snapshot=!participant(rooms,a.actor,now)&&room?watchSnapshot(room,now):null;
  if(!snapshot){sendWatch(ws,{type:'ended'});endWatchViewer(ws);try{ws.close(1000,'ended')}catch{}continue;}
  if(snapshot.revision!==a.revision||snapshot.result){sendWatch(ws,{type:'board',snapshot});ws.serializeAttachment({...a,revision:snapshot.revision,terminal:!!snapshot.result});}
  if(snapshot.result)try{ws.close(1000,'finished')}catch{}
 }
}
