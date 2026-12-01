// Prototype only. No HTTP routes or production storage are connected yet.
// Credential: random 256-bit recovery secret. Persist only its digest.
const hex=bytes=>Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
const randomHex=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
const digest=async s=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))));
const idPattern=/^[a-f0-9]{32}$/;
const credentialPattern=/^([a-f0-9]{32})\.([a-f0-9]{64})$/;
const nameKey=name=>name.normalize('NFKC').toLowerCase();
export function cleanName(value){
 if(typeof value!=='string')return null;
 const name=value.trim().normalize('NFKC');
 if(!name||[...name].length>8||! /^[\p{L}\p{N}\p{M}_・ -]+$/u.test(name)||['guest','ゲスト'].includes(nameKey(name)))return null;
 return name;
}
export async function registerPlayer(players,value,now=Date.now()){
 const name=cleanName(value);
 if(!name)return {error:'invalid_name'};
 if(players.some(p=>nameKey(p.name)===nameKey(name)))return {error:'name_taken'};
 const id=randomHex(16),credential=id+'.'+randomHex(32);
 const player={id,name,credentialHash:await digest(credential),wins:0,losses:0,createdAt:now};
 // The caller must atomically enforce unique name/id in production.
 players.push(player);
 return {player:publicPlayer(player),credential};
}
export async function authenticate(players,credential){
 const match=typeof credential==='string'&&credential.match(credentialPattern);
 if(!match)return null;
 const player=players.find(p=>p.id===match[1]);
 if(!player)return null;
 const actual=await digest(credential),expected=player.credentialHash;
 let diff=0;
 for(let i=0;i<64;i++)diff|=actual.charCodeAt(i)^expected.charCodeAt(i);
 return diff===0?player:null;
}
export function publicPlayer(p){return {name:p.name,wins:p.wins,losses:p.losses,net:p.wins-p.losses};}
export function leaderboard(players){
 const top=players.filter(p=>p.wins+p.losses>0).sort((a,b)=>(b.wins-b.losses)-(a.wins-a.losses)||b.wins-a.wins||a.createdAt-b.createdAt||a.id.localeCompare(b.id)).slice(0,6);
 return {registeredCount:players.length,top:top.map((p,i)=>({rank:i+1,...publicPlayer(p)}))};
}
// Only trusted room state, never a client-supplied result. Room/player changes
// must be persisted in the same storage transaction for exactly-once recording.
export function recordOnlineResult(room,players){
 const g=room?.game, winner=g?.battle?.result?.winner;
 if(!room?.autoMatch||room.statsRecorded||g?.phase!=='battle'||!['white','black'].includes(winner)||!['host','guest'].includes(g.white))return false;
 const ids=room.playerIds??{},other=g.white==='host'?'guest':'host';
 const winSeat=winner==='white'?g.white:other,loseSeat=winSeat==='host'?'guest':'host';
 const winId=ids[winSeat],loseId=ids[loseSeat];
 if(winId&&winId===loseId){room.statsRecorded=true;return false;}
 const winnerPlayer=idPattern.test(winId??'')?players.find(p=>p.id===winId):null;
 const loserPlayer=idPattern.test(loseId??'')?players.find(p=>p.id===loseId):null;
 if(winnerPlayer)winnerPlayer.wins++;
 if(loserPlayer)loserPlayer.losses++;
 room.statsRecorded=true;
 return Boolean(winnerPlayer||loserPlayer);
}
