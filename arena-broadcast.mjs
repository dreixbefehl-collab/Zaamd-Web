// One official human broadcast; no additional battle simulation or polling.
import {publicMatch,watchSnapshot} from './rear-line-spectator.mjs';
const eligible=(room,now)=>publicMatch(room)&&!room.game?.battle?.result&&Boolean(watchSnapshot(room,now));
// Persist selection on the existing authoritative room. Once aired, a room is never
// selected again. Do not replace an ongoing broadcast when other matches arrive.
export function selectArenaBroadcast(rooms,now,random=Math.random){
 const live=Object.values(rooms??{}).filter(room=>eligible(room,now));
 const active=live.find(room=>room.arenaBroadcast===true);
 if(active)return {room:active,changed:false};
 const pool=live.filter(room=>!room.arenaBroadcast);
 if(!pool.length)return {room:null,changed:false};
 const index=Math.floor(random()*pool.length);
 if(!Number.isInteger(index)||index<0||index>=pool.length)throw Error('invalid_arena_random');
 const room=pool[index];room.arenaBroadcast=true;
 return {room,changed:true};
}
// Only independent public spectator identifier; never return room code/token,
// private account information, or board on the lobby endpoint.
export function arenaBroadcastInfo(room,now){
 if(!room?.arenaBroadcast||!eligible(room,now))return {active:false};
 return {active:true,id:room.spectatorId,kind:room.rearChallenge?'REAR LINE':'ONLINE'};
}
