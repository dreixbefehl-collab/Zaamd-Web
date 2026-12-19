// Server-owned, per-match notice admission. No wallet mutations.
// Attach the returned state to match.state.social in the authoritative transaction.
// play.advanceMatch starts the queued notice at a safe boundary and records its time.
import {NICE_LIMIT,NICE_MATCH_MAX,NICE_COOLDOWN_MS} from '../arena-nice.mjs';
const DISPLAY_MS=2200,MAX_EVENTS=600;
const clean=x=>String(x??'').slice(0,8);
const empty=()=>({counts:{},seq:0,totalNice:0,pending:[],events:[],until:0});
export function socialInfo(state,actor,now){
 const s=state??empty();
 return {remaining:Math.max(0,NICE_LIMIT-(Object.hasOwn(s.counts,actor)?s.counts[actor]:0)),pending:!!s.pending?.length,cooldownMs:Math.max(0,s.until-now,s.pending?.length?NICE_COOLDOWN_MS:0),events:s.events.filter(e=>e.at<=now&&now-e.at<DISPLAY_MS)};
}
export function addNice(state,actor,profile,now){
 const s=state??empty(),info=socialInfo(s,actor,now);
 if(!info.remaining||info.cooldownMs||s.totalNice>=NICE_MATCH_MAX||s.seq>=MAX_EVENTS)return null;
 const event={type:'nice',seq:s.seq+1,name:clean(profile.name)};
 return {state:{...s,counts:{...s.counts,[actor]:NICE_LIMIT-info.remaining+1},seq:event.seq,totalNice:s.totalNice+1,pending:[...(s.pending??[]),event]},event};
}
// Stake admission and settlement are separate. Only an accepted authoritative
// receipt is eligible for a queued public notice; no change to wallet balances here.
export function addAcceptedStakeNotice(state,receipt,now){
 const s=state??empty();
 if(!receipt||typeof receipt.name!=='string'||typeof receipt.targetName!=='string'||!Number.isSafeInteger(receipt.amount)||receipt.amount<=0||s.seq>=MAX_EVENTS)return null;
 const event={type:'stake',seq:s.seq+1,name:clean(receipt.name),targetName:clean(receipt.targetName),amount:receipt.amount};
 return {state:{...s,seq:event.seq,pending:[...(s.pending??[]),event]},event};
}
