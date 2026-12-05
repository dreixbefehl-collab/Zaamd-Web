// Spectator consent and lease logic; no game-rule changes.
// Both players must authorize a room; never expose connection credentials or preparation.
export const WATCH_MAX=3,WATCH_POLL_MS=15000,WATCH_LEASE_MS=90000,WATCH_DAILY_MAX=300;
const ok=body=>({status:200,body}),fail=(status,error)=>({status,body:{error}});
const sides=['white','black'],seats=['host','guest'];
const idPattern=/^[0-9a-f-]{36}$/;
const pieces=new Set(['king','servant','guard','fighter','knight','scholar','general','officer','emperor','cannon','sword','shield','core_2','soldier']);
const actorAt=(room,seat)=>room.rearActorIds?.[seat]??room.playerIds?.[seat]??null;
const live=(room,now)=>!!room?.guest&&room.expiresAt>now&&room.game?.phase==='battle'&&room.game.battle;
const consented=(room,now)=>live(room,now)&&seats.every(s=>room.spectatorConsent?.[s]===true)&&idPattern.test(room.spectatorId??'');
export function updateWatchConsent(room,seat,enabled,now){
 if(!room?.guest||room.expiresAt<=now||!seats.includes(seat)||typeof enabled!=='boolean'||room.game?.battle?.result)return fail(400,'invalid_input');
 room.spectatorConsent??={host:false,guest:false};
 room.spectatorConsent[seat]=enabled;
 if(!enabled){delete room.spectatorId;return ok({enabled:false,public:false})}
 if(seats.every(s=>room.spectatorConsent[s]===true))room.spectatorId??=crypto.randomUUID();
 return ok({enabled:true,public:!!room.spectatorId});
}
const safePiece=p=>p&&pieces.has(p.k)&&sides.includes(p.side)?{k:p.k,side:p.side,lv:Number.isInteger(p.lv)?p.lv:0,form:[1,2,3].includes(p.form)?p.form:1}:null;
export function watchSnapshot(room,now){
 if(!consented(room,now))return null;
 const b=room.game.battle;
 if(!Array.isArray(b.cells)||b.cells.length!==35)return null;
 const score=Object.fromEntries(sides.map(s=>[s,Number.isFinite(b.score?.[s])?b.score[s]:0]));
 return {id:room.spectatorId,revision:b.revision,round:b.round,turn:b.turn,score,cells:b.cells.map(cell=>Array.isArray(cell)?cell.slice(0,2).map(safePiece).filter(Boolean):[]),result:b.result&&sides.includes(b.result.winner)?{winner:b.result.winner,reason:typeof b.result.reason==='string'?b.result.reason.slice(0,60):''}:null,observedAt:now};
}
// Returns only an independent public watch ID for current matches, never a room code.
export function watchTarget(rooms,actorId,now){
 for(const room of Object.values(rooms??{}))if(consented(room,now)&&!room.game.battle.result&&seats.some(s=>actorAt(room,s)===actorId))return room.spectatorId;
 return null;
}
// Lease registry is independent of match state. Limit readers, require a resolved
// authenticated/guest actor, and count successful reads against a small global cap.
// Call only after the existing REAR request gate; the caller persists lease state
// separately. No call to transition(), clock advance, or player reward settlement.
export function watchRequest(state,rooms,actorId,input,now){
 if(typeof actorId!=='string'||!actorId)return fail(403,'forbidden');
 if(!input||!['read','leave'].includes(input.action)||!idPattern.test(input.id??'')||Object.keys(input).some(k=>!['action','id'].includes(k)))return fail(400,'invalid_input');
 const room=Object.values(rooms??{}).find(r=>r.spectatorId===input.id&&consented(r,now));
 let leases=(Array.isArray(state.leases)?state.leases:[]).filter(x=>x.expiresAt>now&&Object.values(rooms??{}).some(r=>r.spectatorId===x.id&&consented(r,now)));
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
