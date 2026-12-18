// Separate all-time leaderboard. Only server-confirmed CPU results update it.
// Store and settle with the run and wallet in a single durable transaction.
import {profileFields} from '../player-account.mjs';
export const CPU_RANK_KEY='br:v1:cpu-rank';
export async function recordCpuBest(tx,id,wins,now){
 if(typeof id!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(id)||['constructor','prototype','__proto__'].includes(id)||!Number.isSafeInteger(wins)||wins<1||!Number.isSafeInteger(now)||now<0)throw Error('invalid_rank');
 const ranks=await tx.get(CPU_RANK_KEY)??{};
 if((ranks[id]?.wins??0)>=wins)return false;
 ranks[id]={wins,at:now};await tx.put(CPU_RANK_KEY,ranks);return true;
}
export async function cpuRanking(tx,players,actorId=null){
 const ranks=await tx.get(CPU_RANK_KEY)??{};
 const rows=players.filter(p=>Number.isSafeInteger(ranks[p.id]?.wins)&&ranks[p.id].wins>0).sort((a,b)=>ranks[b.id].wins-ranks[a.id].wins||ranks[a.id].at-ranks[b.id].at||a.id.localeCompare(b.id));
 const view=(p,i)=>({rank:i+1,name:p.name,icon:profileFields(p).icon,streak:ranks[p.id].wins});
 const own=rows.findIndex(p=>p.id===actorId);
 return {top:rows.slice(0,10).map(view),own:own>=0?view(rows[own],own):null};
}
