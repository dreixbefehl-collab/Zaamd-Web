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
