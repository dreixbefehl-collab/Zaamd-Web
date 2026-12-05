import {sessionPlayer,titledPlayer,titleHolders,recordOnlineResult,prunePlayers,DAY,addChips,chipFields,CPU_INTERRUPTION_CHIPS,ONLINE_WIN_CHIPS} from './player-account.mjs';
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
 if(!room?.autoMatch&&!room?.rearChallenge)return undefined;
 const guest={name:'名無しの騎士',wins:null,losses:null,net:null,icon:null,comment:''};
 return Object.fromEntries(['host','guest'].map(seat=>{const p=players.find(x=>x.id===room.playerIds?.[seat]);return [seat,p?titledPlayer(p,players,now):guest]}));
}
// Include references to rooms removed by leave() in the same transition.
// All modified records and room markers are committed in one transaction.
export function settleResults(rooms,previous,players,now){
 let changed=false;
 for(const room of new Set([...Object.values(previous),...Object.values(rooms)])){
  if(room.rearChallenge===true&&!room.autoMatch){
   const g=room.game,winner=g?.battle?.result?.winner;
   if(room.statsRecorded||g?.phase!=='battle'||!['white','black'].includes(winner)||!['host','guest'].includes(g.white))continue;
   const winSeat=winner==='white'?g.white:g.white==='host'?'guest':'host';
   const winId=room.playerIds?.[winSeat],loseId=room.playerIds?.[winSeat==='host'?'guest':'host'];
   const p=winId&&winId!==loseId?players.find(x=>x.id===winId):null;
   if(p){addChips(p,ONLINE_WIN_CHIPS,now);p.lastActive=now;room.winRewardSeat=winSeat;changed=true;}
   room.statsRecorded=true;continue;
  }
  if(!room.autoMatch||!room.playerIds||room.statsRecorded)continue;
  if(recordOnlineResult(room,players,now)){
   changed=true;
   for(const id of Object.values(room.playerIds)){const p=players.find(x=>x.id===id);if(p)p.lastActive=now;}
  }
 }
 return changed;
}
// An authenticated room seat may nominate the CPU ticket it left behind.
export function nominateInterruptedCpu(room,seat,ticketId){
 if(!room?.autoMatch||room.game||!['host','guest'].includes(seat)||!room.playerIds?.[seat]||typeof ticketId!=='string'||!/^[a-f0-9]{32}$/.test(ticketId))return false;
 room.interruptedCpu??={};
 if(room.interruptedCpu[seat])return false;
 room.interruptedCpu[seat]=ticketId;return true;
}
export function settleInterruptions(rooms,players,now){
 let changed=false;
 for(const room of Object.values(rooms)){
  if(!room.autoMatch||!room.game||!room.hostReady||!room.guestReady||room.interruptionsRecorded||!room.interruptedCpu)continue;
  room.interruptionsRecorded=true;
  room.interruptionRewards={};
  for(const seat of ['host','guest']){
   const p=players.find(p=>p.id===room.playerIds?.[seat]),t=p?.cpuTicket;
   if(!t||t.playerId!==p.id||t.id!==room.interruptedCpu[seat]||t.result||!Number.isFinite(room.matchedAt)||t.issuedAt>room.matchedAt||t.expiresAt<=room.matchedAt||t.expiresAt<=now)continue;
   addChips(p,CPU_INTERRUPTION_CHIPS,now);
   t.result={awarded:CPU_INTERRUPTION_CHIPS,chips:chipFields(p).chips,difficulty:t.difficulty,reason:'interrupted'};
   delete t.proofLease;room.interruptionRewards[seat]=CPU_INTERRUPTION_CHIPS;p.lastActive=now;changed=true;
  }
 }
 return changed;
}
export function seatRewards(room,seat){
 return {interruption:room?.interruptionRewards?.[seat]??0,win:room?.winRewardSeat===seat?ONLINE_WIN_CHIPS:0};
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
  const interrupted=settleInterruptions(copy.rooms,players,now);
  const recorded=settleResults(copy.rooms,copy.previous,players,now);
  const flags=assignOpeningMusic(copy.rooms,players,now);
  const playerChanged=before!==JSON.stringify(players)||recorded||interrupted;
  if(playerChanged)await tx.put(PLAYER_KEY,players);
  if(Object.keys(copy.rooms).length)await tx.put('rooms',copy.rooms);else await tx.delete('rooms');
  for(const [k,v] of Object.entries(extra))await tx.put(k,v);
  return {count:players.length,flags,rewardRooms:Object.fromEntries(Object.entries(copy.rooms).map(([code,r])=>[code,{interruptionsRecorded:r.interruptionsRecorded,interruptionRewards:r.interruptionRewards,winRewardSeat:r.winRewardSeat}]))};
 });
 for(const [code,flag] of Object.entries(result.flags))if(rooms[code]?.game?.battle)rooms[code].game.battle.specialBgm=flag;
 for(const [code,rewards] of Object.entries(result.rewardRooms))if(rooms[code])for(const [k,v] of Object.entries(rewards))if(v!==undefined)rooms[code][k]=v;
 return result.count;
}
