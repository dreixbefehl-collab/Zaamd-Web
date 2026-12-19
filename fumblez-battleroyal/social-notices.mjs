// BattleRoyal per-match social notification foundation; no wallet mutation.
// The caller must authenticate the viewer and validate broadcast membership.
// Stake notices are appended only after an authoritative accepted receipt.
import {NICE_LIMIT,NICE_MATCH_MAX,NICE_COOLDOWN_MS} from '../arena-nice.mjs';
const DISPLAY_MS=2200, MAX_EVENTS=600;
const clean=x=>String(x??'').slice(0,8);
const empty=()=>({counts:{},seq:0,totalNice:0,events:[],until:0});
export function socialInfo(state,actor,now){
 const s=state??empty();
 return {remaining:Math.max(0,NICE_LIMIT-(s.counts[actor]??0)),cooldownMs:Math.max(0,s.until-now),events:s.events.filter(e=>e.at<=now&&now-e.at<DISPLAY_MS)};
}
export function addNice(state,actor,profile,now){
 const s=state??empty(),info=socialInfo(s,actor,now);
 if(!info.remaining||info.cooldownMs||s.totalNice>=NICE_MATCH_MAX||s.seq>=MAX_EVENTS)return null;
 const event={type:'nice',seq:s.seq+1,name:clean(profile.name),at:now};
 return {state:{...s,counts:{...s.counts,[actor]:(s.counts[actor]??0)+1},seq:event.seq,totalNice:s.totalNice+1,events:[...s.events,event].slice(-12),until:now+NICE_COOLDOWN_MS},event};
}
// A stake is never delayed or rejected for animation. Its public notification
// gets the next free slot. Nice is blocked until all reserved slots expire.
export function addAcceptedStakeNotice(state,receipt,now){
 const s=state??empty();
 if(!receipt||typeof receipt.name!=='string'||typeof receipt.targetName!=='string'||!Number.isSafeInteger(receipt.amount)||receipt.amount<=0||s.seq>=MAX_EVENTS)return null;
 const at=Math.max(now,s.until),event={type:'stake',seq:s.seq+1,name:clean(receipt.name),targetName:clean(receipt.targetName),amount:receipt.amount,at};
 return {state:{...s,seq:event.seq,events:[...s.events,event],until:at+NICE_COOLDOWN_MS},event};
}
