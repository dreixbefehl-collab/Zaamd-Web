import {sessionPlayer,titledPlayer,titleHolders,recordOnlineResult,prunePlayers,DAY} from './player-account.mjs';
export const PLAYER_KEY='players-v2';
export const ACCOUNT_ORIGIN='https://dreixbefehl-collab.github.io';
export const COOKIE='__Host-zaamd-player';
export function readSession(request){
 const values=(request.headers.get('Cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(COOKIE+'='));
 if(values.length!==1)return null;
 const token=values[0].slice(COOKIE.length+1);
 return /^[a-f0-9]{64}$/.test(token)?token:null;
}
export const sessionCookie=(token,clear=false)=>COOKIE+'='+(clear?'':token)+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+(clear?0:30*86400);
export function accountIdentity(players,token,now){return sessionPlayer(players,token,now,false)?.id??null}
export function publicSeats(room,players,now=Date.now()){
 if(!room?.autoMatch)return undefined;
 const guest={name:'名無しの騎士',wins:null,losses:null,net:null,icon:null,comment:''};
 return Object.fromEntries(['host','guest'].map(seat=>{const p=players.find(x=>x.id===room.playerIds?.[seat]);return [seat,p?titledPlayer(p,players,now):guest]}));
}
// Include references to rooms removed by leave() in the same transition.
// All modified records and room markers are committed in one transaction.
export function settleResults(rooms,previous,players,now){
 let changed=false;
 for(const room of new Set([...Object.values(previous),...Object.values(rooms)])){
  if(!room.autoMatch||!room.playerIds||room.statsRecorded)continue;
  if(recordOnlineResult(room,players)){
   changed=true;
   for(const id of Object.values(room.playerIds)){const p=players.find(x=>x.id===id);if(p)p.lastActive=now;}
  }
 }
 return changed;
}
export function nextPurge(now){return (Math.floor(now/DAY)+1)*DAY}
// Freeze the opening track once, on the server, using only authenticated player IDs.
export function assignOpeningMusic(rooms,players,now){
 const holders=titleHolders(players,now),flags={};
 for(const [code,room] of Object.entries(rooms)){
  const battle=room.game?.battle;
  if(!battle||battle.specialBgm!==null)continue;
  battle.specialBgm=!!room.autoMatch&&Object.values(room.playerIds??{}).some(id=>holders.has(id));
  flags[code]=battle.specialBgm;
 }
 return flags;
}
export async function saveGameState(storage,rooms,previous,now,extra={}){
 const result=await storage.transaction(async tx=>{
  const copy=structuredClone({rooms,previous});
  const stored=await tx.get(PLAYER_KEY)??[],before=JSON.stringify(stored),players=prunePlayers(stored,now);
  const recorded=settleResults(copy.rooms,copy.previous,players,now);
  const flags=assignOpeningMusic(copy.rooms,players,now);
  const playerChanged=before!==JSON.stringify(players)||recorded;
  if(playerChanged)await tx.put(PLAYER_KEY,players);
  if(Object.keys(copy.rooms).length)await tx.put('rooms',copy.rooms);else await tx.delete('rooms');
  for(const [k,v] of Object.entries(extra))await tx.put(k,v);
  return {count:players.length,flags};
 });
 for(const [code,flag] of Object.entries(result.flags))if(rooms[code]?.game?.battle)rooms[code].game.battle.specialBgm=flag;
 return result.count;
}
