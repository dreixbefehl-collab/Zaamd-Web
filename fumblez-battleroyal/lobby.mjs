// Private authoritative lobby state. A second player starts a fixed 10s window.
export const MATCH_WAIT_MS=10000,MAX_PLAYERS=6;
export function newLobby(){return {players:[],deadline:null,started:false};}
const validateTime=now=>{if(!Number.isSafeInteger(now)||now<0)throw Error('invalid_time');};
export function lobbyReady(lobby,now){validateTime(now);return !lobby.started&&lobby.players.length>=2&&(lobby.players.length===MAX_PLAYERS||(lobby.deadline!==null&&now>=lobby.deadline));}
export function joinLobby(lobby,id,now){
 validateTime(now);if(typeof id!=='string'||!id)throw Error('invalid_player');
 if(lobby.started||lobbyReady(lobby,now))return {accepted:false,lobby};
 if(lobby.players.includes(id))return {accepted:true,lobby};
 const players=[...lobby.players,id];
 return {accepted:true,lobby:{...lobby,players,deadline:players.length===2?now+MATCH_WAIT_MS:lobby.deadline}};
}
export function leaveLobby(lobby,id,now){
 validateTime(now);if(lobby.started||lobbyReady(lobby,now))return lobby;
 const players=lobby.players.filter(x=>x!==id);
 return {...lobby,players,deadline:players.length<2?null:lobby.deadline};
}
export function startLobby(lobby,now){
 if(!lobbyReady(lobby,now))throw Error('lobby_not_ready');
 return {...lobby,players:[...lobby.players],started:true};
}
export function publicLobby(lobby,now){
 validateTime(now);return {count:lobby.players.length,max:MAX_PLAYERS,remainingMs:lobby.deadline===null?null:Math.max(0,lobby.deadline-now),ready:lobbyReady(lobby,now),started:lobby.started};
}

// Three-seat matchmaking: two humans never launch a two-seat match.
export const THREE_PLAYERS=3;
export function threeReady(lobby,now){validateTime(now);return !lobby.started&&lobby.players.length>=THREE_PLAYERS;}
export function joinThree(lobby,id,now){validateTime(now);if(typeof id!=='string'||!id)throw Error('invalid_player');if(lobby.started||threeReady(lobby,now))return {accepted:false,lobby};if(lobby.players.includes(id))return {accepted:true,lobby};return {accepted:true,lobby:{...lobby,players:[...lobby.players,id],deadline:null}};}
export function leaveThree(lobby,id,now){validateTime(now);return {...lobby,players:lobby.players.filter(x=>x!==id),deadline:null};}
export function publicThree(lobby,now){validateTime(now);return {count:lobby.players.length,max:THREE_PLAYERS,remainingMs:null,ready:threeReady(lobby,now),started:lobby.started};}
