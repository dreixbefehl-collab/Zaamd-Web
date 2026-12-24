// Private authoritative lobby state. A second player starts a fixed 10s window.
export const MATCH_WAIT_MS=10000,MAX_PLAYERS=6;
export function newLobby(requiredPlayers){return {players:[],deadline:null,started:false,...(requiredPlayers===3?{requiredPlayers:3}:{})};}
const validateTime=now=>{if(!Number.isSafeInteger(now)||now<0)throw Error('invalid_time');};
export function lobbyReady(lobby,now){validateTime(now);return !lobby.started&&(lobby.requiredPlayers===3?lobby.players.length===3:lobby.players.length>=2&&(lobby.players.length===MAX_PLAYERS||(lobby.deadline!==null&&now>=lobby.deadline)));}
export function joinLobby(lobby,id,now){
 validateTime(now);if(typeof id!=='string'||!id)throw Error('invalid_player');
 if(lobby.started||lobbyReady(lobby,now))return {accepted:false,lobby};
 if(lobby.players.includes(id))return {accepted:true,lobby};
 const players=[...lobby.players,id];
 return {accepted:true,lobby:{...lobby,players,deadline:lobby.requiredPlayers===3?(players.length===3?now:null):players.length===2?now+MATCH_WAIT_MS:lobby.deadline}};
}
export function leaveLobby(lobby,id,now){
 validateTime(now);if(lobby.started||lobbyReady(lobby,now))return lobby;
 const players=lobby.players.filter(x=>x!==id);
 return {...lobby,players,deadline:players.length<(lobby.requiredPlayers??2)?null:lobby.deadline};
}
export function startLobby(lobby,now){
 if(!lobbyReady(lobby,now))throw Error('lobby_not_ready');
 return {...lobby,players:[...lobby.players],started:true};
}
export function publicLobby(lobby,now){
 validateTime(now);return {count:lobby.players.length,max:lobby.requiredPlayers??MAX_PLAYERS,remainingMs:lobby.deadline===null?null:Math.max(0,lobby.deadline-now),ready:lobbyReady(lobby,now),started:lobby.started};
}
