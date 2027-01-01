// Server-only leases for actual public human battles; no CPU or FRIEND impact.
import {advanceBattle,applyBattle} from './friend-battle.mjs';
export const DISCONNECT_MS=30000;
const seats=['host','guest'];
const active=r=>!!r?.guest&&(r.autoMatch===true||r.rearChallenge===true)&&r.game?.phase==='battle'&&!r.game.battle.result;
export function startConnections(rooms,now){
 for(const r of Object.values(rooms))if(active(r)&&r.expiresAt>now&&!r.connectionSeen)r.connectionSeen={host:now,guest:now};
}
export function touchConnection(room,token,now){
 if(!active(room)||!room.connectionSeen||typeof token!=='string')return false;
 const seat=token===room.host?'host':token===room.guest?'guest':null;
 if(!seat||room.left?.[seat])return false;
 room.connectionSeen[seat]=now;return true;
}
export function connectionDue(rooms){
 return Math.min(Infinity,...Object.values(rooms).filter(r=>active(r)&&r.connectionSeen).flatMap(r=>seats.map(s=>r.connectionSeen[s]+DISCONNECT_MS)));
}
export function advanceConnections(rooms,now){
 for(const [code,r] of Object.entries(rooms)){
  if(!active(r)||!r.connectionSeen||r.expiresAt<=now)continue;
  const lost=seats.filter(s=>r.connectionSeen[s]+DISCONNECT_MS<=now);
  if(!lost.length)continue;
  const at=Math.min(...lost.map(s=>r.connectionSeen[s]+DISCONNECT_MS));
  advanceBattle(r.game.battle,at);
  if(r.game.battle.result)continue;
  // No fabricated winner if both sides are gone: existing expired-room refund path.
  if(lost.length===2){delete rooms[code];continue;}
  const side=r.game.white===lost[0]?'white':'black',b=r.game.battle;
  const result=applyBattle(b,side,{kind:'resign'},at,b.revision);
  if(result.state){r.game.battle=result.state;r.game.battle.result.reason='通信切断';}
 }
}
