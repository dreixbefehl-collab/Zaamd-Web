// One official human broadcast; no additional battle simulation or polling.
import {publicMatch,watchSnapshot} from './rear-line-spectator.mjs';
const eligible=(room,now)=>publicMatch(room)&&!room.game?.battle?.result&&Boolean(watchSnapshot(room,now));
// Capture phase state BEFORE transitions mutate room objects in place.
export function arenaStartedIds(rooms){
 return new Set(Object.entries(rooms??{}).filter(([,r])=>r.game?.phase==='battle').map(([code])=>code));
}
export function currentArenaBroadcast(rooms,now){
 return Object.values(rooms??{}).find(room=>room.arenaBroadcast===true&&eligible(room,now))??null;
}
// Caller holds the existing serialized room transaction. Only new battle starts
// may acquire the slot. A future authoritative CPU reservation blocks acquisition.
export function selectArenaBroadcast(rooms,now,previousStarted,{cpuActive=false,random=Math.random}={}){
 const active=currentArenaBroadcast(rooms,now);
 if(active)return {room:active,changed:false};
 if(cpuActive||!(previousStarted instanceof Set))return {room:null,changed:false};
 const pool=Object.entries(rooms??{}).filter(([code,room])=>!previousStarted.has(code)&&eligible(room,now)&&!room.arenaBroadcast).map(([,room])=>room);
 if(!pool.length)return {room:null,changed:false};
 const index=Math.floor(random()*pool.length);
 if(!Number.isInteger(index)||index<0||index>=pool.length)throw Error('invalid_arena_random');
 const room=pool[index];room.arenaBroadcast=true;room.arenaStartedAt=now;
 return {room,changed:true};
}
// Only independent public spectator identifier; never return room code/token,
// private account information, or board on the lobby endpoint.
export function arenaBroadcastInfo(room,now){
 if(!room?.arenaBroadcast||!eligible(room,now))return {active:false};
 return {active:true,id:room.spectatorId,kind:room.rearChallenge?'REAR LINE':'ONLINE'};
}

 // Explicit public projection only. Never serialize account records or actor IDs.
import {profileFields} from './player-account.mjs';
import {publicQA} from './rear-line-qa.mjs';
import {backgroundFields} from './rear-line-background.mjs';
export function arenaProfile(player){
 if(!player)return {name:'名無しの騎士',icon:'guest',comment:'',qa:[],background:'default'};
 const {icon,comment}=profileFields(player);
 return {name:player.name,icon,comment,qa:publicQA(player),background:backgroundFields(player).background};
}
export function arenaProfiles(room,players){
 const white=room.game.white,black=white==='host'?'guest':'host';
 return Object.fromEntries([['white',white],['black',black]].map(([side,seat])=>{
  const p=players.find(p=>p.id===room.playerIds?.[seat]);
  return [side,{...arenaProfile(p),unit:room.game.units?.[seat]??null}];
 }));
}
export function arenaAudience(state,id,players,now){
 return [...new Set((state.leases??[]).filter(x=>x.id===id&&x.expiresAt>now).map(x=>x.actor))].map(actor=>{
  const p=arenaProfile(players.find(p=>p.id===actor));return {name:p.name,icon:p.icon};
 });
}

// One server-owned reservation shared by future competitive CPU broadcasts
// and human matches. Only the serialized authoritative transition may write it.
export const ARENA_SLOT_KEY='arena-broadcast-slot-v1';
export function activeArenaSlot(rooms,now,stored){
 if(['CPU','FUMBLEZ','BATTLEROYAL'].includes(stored?.kind))return stored;
 const room=currentArenaBroadcast(rooms,now);
 return room?{kind:'HUMAN',id:room.spectatorId,startedAt:room.arenaStartedAt??now}:null;
}
export function advanceArenaSlot(rooms,now,previousStarted,stored,{random=Math.random}={}){
 const current=activeArenaSlot(rooms,now,stored);
 if(['CPU','FUMBLEZ','BATTLEROYAL'].includes(current?.kind))return current;
 selectArenaBroadcast(rooms,now,previousStarted,{random});
 return activeArenaSlot(rooms,now,stored);
}
// Internal-only foundation: a verified CPU lifecycle must reserve and release
// in the SAME serialized storage transaction as the rest of its match state.
// No public endpoint may call these functions with client-supplied results.
export function reserveArenaCpu(rooms,now,stored,id){
 const current=activeArenaSlot(rooms,now,stored);
 if(current)return {slot:current,acquired:false};
 if(typeof id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)||!Number.isSafeInteger(now)||now<0)throw Error('invalid_cpu_broadcast');
 return {slot:{kind:'CPU',id,startedAt:now},acquired:true};
}
export function releaseArenaCpu(stored,id){
 return stored?.kind==='CPU'&&stored.id===id?null:stored;
}

 // CPU broadcast uses the same explicitly projected public profile and board
 // schema as humans, never stores a fake ONLINE room or exposes training data.
 export function arenaCpuInfo(match){
  if(!match||match.finish)return {active:false};
  return {active:true,id:match.id,kind:'CPU'};
 }
 export function arenaCpuProfiles(match,players){
  return Object.fromEntries(['white','black'].map(side=>{
   const owner=match.owners[side],player=players.find(p=>p.id===owner.owner);
   return [side,{...arenaProfile(player),unit:owner.entry.unit}];
  }));
 }
 export function arenaCpuSnapshot(match,now){
  if(!match||match.finish?.kind==='NO_CONTEST')return null;
  return watchSnapshot({autoMatch:true,guest:true,expiresAt:Math.max(match.expiresAt,now+1),spectatorId:match.id,game:{phase:'battle',battle:match.battle}},now);
 }
