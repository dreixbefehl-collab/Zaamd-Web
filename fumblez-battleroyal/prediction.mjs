// Pure candidate for multiplayer CHIP predictions. Existing arena CHIP allowance
// and payout are preserved. No client can provide a winner or a wallet balance.
// A future caller must commit ledger + players + notice in one transaction.
import {expectWallet,CHIP_DAILY_LIMIT} from '../arena-expect.mjs';
import {addAcceptedStakeNotice} from './social-notices.mjs';
import {ARENA_SLOT_KEY} from '../arena-broadcast.mjs';
const fail=error=>({ok:false,error});
const valid=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(id)&&!['__proto__','prototype','constructor'].includes(id);
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const dayAt=now=>Math.floor(now/86400000);
const add=(a,b)=>{if(!integer(a)||!integer(b)||!integer(a+b))throw Error('balance_limit');return a+b;};
// Only opening seat aliases and frozen profiles; never a live board.
export function predictionOpeningBoard(m){
 const ring=m?.initialRing,current=m?.state?.battle?.ring;
 if(!Array.isArray(ring)||!Array.isArray(current)||ring.length!==current.length||new Set(ring).size!==ring.length||ring.some(x=>!current.includes(x)||!m.initialProfiles?.[x]))return null;
 const sorted=[...ring].sort();return ring.map(x=>({seat:'seat-'+(sorted.indexOf(x)+1),name:m.initialProfiles[x].name,icon:m.initialProfiles[x].icon}));
}
export function hasViewedPredictionBoard(m,id){return Object.hasOwn(m?.predictionViewed??{},id);}
export function newPrediction(id,ring){
 if(!valid(id)||!Array.isArray(ring)||ring.length<2||ring.length>6||ring.some(x=>!valid(x))||new Set(ring).size!==ring.length)throw Error('invalid_prediction');
 return {id,seats:Object.fromEntries([...ring].sort().map((x,i)=>['seat-'+(i+1),x])),entries:{},settled:null};
}
// Eligibility is supplied only by the authoritative match state: an actual
// official live broadcast, not an arbitrary private battle or finished game.
// Participants may predict their own match, as explicitly requested.
export function placePrediction(ledger,player,input,now,{active=false}={}){
 if(!ledger||ledger.settled||!active||!valid(player?.id)||!integer(now))return fail('closed');
 if(Object.hasOwn(ledger.entries,player.id))return fail('already_predicted');
 if(!input||Object.keys(input).sort().join(',')!=='amount,seat'||typeof input.seat!=='string'||!Object.hasOwn(ledger.seats,input.seat)||!integer(input.amount)||input.amount===0)return fail('invalid_input');
 const {amount,seat}=input,wallet=expectWallet(player,now);
 if(amount>wallet.chips)return fail('insufficient_balance');
 if(amount>wallet.chipAllowance)return fail('chip_daily_limit');
 if(!integer(wallet.expect+amount))return fail('balance_limit');
 const nextPlayer={...player,chips:wallet.chips-amount,expectChipDay:{day:dayAt(now),used:CHIP_DAILY_LIMIT-wallet.chipAllowance+amount}};
 const stake={seat,amount,currency:'CHIP'};
 return {ok:true,ledger:{...ledger,entries:{...ledger.entries,[player.id]:stake}},player:nextPlayer,stake};
}
// Winner must come from the server's finished match. No client result accepted.
// No extra participant EXPECT award is introduced here. Deleted accounts may
// only be skipped when explicitly marked by the account removal transaction.
export function settlePrediction(ledger,players,{winner,finishedAt,cancelled=false}={}){
 if(!ledger)return fail('invalid_prediction');
 if(ledger.settled)return {ok:true,alreadySettled:true,ledger,players};
 if(!integer(finishedAt)||(!cancelled&&!Object.values(ledger.seats).includes(winner))||(cancelled&&winner!==null))return fail('invalid_result');
 const winningSeat=cancelled?null:Object.keys(ledger.seats).find(x=>ledger.seats[x]===winner);
 const next=structuredClone(players),credits={};
 try{
  for(const [id,stake] of Object.entries(ledger.entries)){
   if(ledger.deletedAccounts?.includes(id))continue;
   const p=next.find(x=>x.id===id);
   if(!p)return fail('missing_account');
   const correct=stake.seat===winningSeat,chip=cancelled||correct?stake.amount:0,expect=!cancelled&&correct?stake.amount:0;
   const wallet=expectWallet(p,finishedAt);p.chips=add(wallet.chips,chip);p.expect=add(wallet.expect,expect);
   credits[id]={outcome:cancelled?'NO_CONTEST':correct?'CORRECT':'INCORRECT',chip,expect};
  }
 }catch(e){if(e.message==='balance_limit')return fail('balance_limit');throw e;}
 return {ok:true,ledger:{...ledger,settled:{winningSeat,finishedAt,credits}},players:next};
}
export function predictionReceipt(ledger,player,now){
 const stake=ledger&&valid(player?.id)&&Object.hasOwn(ledger.entries,player.id)?ledger.entries[player.id]:null;
 const credit=stake?ledger.settled?.credits[player.id]:null;
 return {accepted:!!stake,...(stake?{stake:{...stake},outcome:credit?.outcome??(ledger.finish?'PENDING':'ACTIVE'),credit:{chip:credit?.chip??0,expect:credit?.expect??0}}:{}),wallet:expectWallet(player,now)};
}

// Transaction adapters, deliberately not routed until admission policy,
// account removal and finished-receipt lifecycle have been integrated.
// Caller MUST run inside one authoritative durable-storage transaction.
export const predictionKey=id=>'br:v1:prediction:'+id;
export const predictionLatestKey=id=>'br:v1:prediction-latest:'+id;
export const PREDICTION_PENDING_KEY='br:v1:prediction-pending';
const RETRY_AT_KEY='br:v1:prediction-retry-at';
async function addPending(tx,id){const ids=await tx.get(PREDICTION_PENDING_KEY)??[];if(!ids.includes(id))await tx.put(PREDICTION_PENDING_KEY,[...ids,id]);}
export async function commitPredictionStake(tx,playerKey,actorId,broadcastId,input,now,{admissionOpen=false}={}){
 if((admissionOpen!==true&&typeof admissionOpen!=='function')||!valid(actorId)||!valid(broadcastId)||!integer(now))return fail('closed');
 const reservation=await tx.get('br:v1:broadcast'),slot=await tx.get(ARENA_SLOT_KEY);
 if(reservation?.id!==broadcastId||!valid(reservation.matchId)||slot?.kind!=='BATTLEROYAL'||slot.id!==broadcastId)return fail('closed');
 const key='br:v1:match:'+reservation.matchId,m=await tx.get(key);
 if(m?.id!==reservation.matchId||m.broadcastId!==broadcastId||m.finishedAt!==null||!m.state?.window||m.state.battle.winner)return fail('closed');
 const players=await tx.get(playerKey)??[],actor=players.find(p=>p.id===actorId);
 if(!actor)return fail('forbidden');
 if(typeof admissionOpen==='function'&&admissionOpen({match:m,actor,now,slot})!==true)return fail('closed');
 const ledger=await tx.get(predictionKey(broadcastId))??newPrediction(broadcastId,m.state.battle.ring);
 if(hasViewedPredictionBoard(m,actorId)&&!Object.hasOwn(ledger.entries,actorId))return fail('closed');
 const r=placePrediction(ledger,actor,input,now,{active:true});
 if(!r.ok)return r;
 const target=players.find(p=>p.id===ledger.seats[r.stake.seat]);
 if(!target||typeof actor.name!=='string'||typeof target.name!=='string')return fail('missing_account');
 const notice=addAcceptedStakeNotice(m.state.social,{name:actor.name,targetName:target.name,amount:r.stake.amount},now);
 if(!notice)return fail('notice_unavailable');
 m.state.social=notice.state;
 await tx.put(playerKey,players.map(p=>p.id===actorId?r.player:p));
 await tx.put(predictionKey(broadcastId),r.ledger);
 await tx.put(predictionLatestKey(actorId),broadcastId);
 await tx.put(key,m);
 return {ok:true,receipt:predictionReceipt(r.ledger,r.player,now)};
}
// No client winner parameter. The durable match is the only result source.
// The per-broadcast ledger survives replacement of the active reservation.
export async function settleMatchPrediction(tx,playerKey,matchId){
 if(!valid(matchId))return fail('invalid_result');
 const m=await tx.get('br:v1:match:'+matchId);
 if(m?.id!==matchId||!valid(m.broadcastId)||m.state?.window!==null||!integer(m.finishedAt)||!m.state?.battle?.winner)return fail('invalid_result');
 const key=predictionKey(m.broadcastId),ledger=await tx.get(key);
 if(!ledger)return {ok:true,noPrediction:true};
 const players=await tx.get(playerKey)??[],r=settlePrediction(ledger,players,{winner:m.state.battle.winner,finishedAt:m.finishedAt});
 if(!r.ok){
  // Keep authoritative terminal evidence independently of match cleanup.
  await tx.put(key,{...ledger,finish:{winner:m.state.battle.winner,finishedAt:m.finishedAt},pendingReason:r.error});
  await addPending(tx,m.broadcastId);
  return {...r,finishRecorded:true};
 }
 if(!r.alreadySettled){const next={...r.ledger};delete next.pendingReason;await tx.put(playerKey,r.players);await tx.put(key,next);}
 return {ok:true,alreadySettled:!!r.alreadySettled};
}

// Retry at most two durable debts per invocation, no new alarm or polling.
// Call inside an existing account transaction. Unresolved entries rotate.
export async function retryPendingPredictions(tx,playerKey,now){
 if(!integer(now))throw Error('invalid_retry_time');
 const ids=await tx.get(PREDICTION_PENDING_KEY)??[];
 if(!ids.length)return 0;
 const prior=await tx.get(RETRY_AT_KEY);
 if(integer(prior)&&now-prior<60000)return 0;
 await tx.put(RETRY_AT_KEY,now);
 const batch=ids.slice(0,2),remaining=ids.slice(2);
 let players=await tx.get(playerKey)??[],settled=0;
 for(const id of batch){
  const key=predictionKey(id),ledger=await tx.get(key);
  if(!ledger?.finish){remaining.push(id);continue;}
  if(ledger.settled)continue;
  const r=settlePrediction(ledger,players,ledger.finish);
  if(!r.ok){remaining.push(id);if(ledger.pendingReason!==r.error)await tx.put(key,{...ledger,pendingReason:r.error});continue;}
  const next={...r.ledger};delete next.pendingReason;
  players=r.players;await tx.put(key,next);settled++;
 }
 if(settled)await tx.put(playerKey,players);
 if(JSON.stringify(ids)!==JSON.stringify(remaining))await tx.put(PREDICTION_PENDING_KEY,remaining);
 return settled;
}

// Only called in the same transaction as confirmed account removal or expiry.
// The sole live broadcast and pending index cover all unresolved liabilities.
export async function markDeletedPredictionAccount(tx,id){
 if(!valid(id))return;
 if(await tx.get(predictionLatestKey(id))!==undefined)await tx.delete(predictionLatestKey(id));
 const active=await tx.get('br:v1:broadcast'),pending=await tx.get(PREDICTION_PENDING_KEY)??[];
 for(const bid of new Set([active?.id,...pending].filter(valid))){
  const key=predictionKey(bid),ledger=await tx.get(key);
  if(!ledger||ledger.settled||!Object.hasOwn(ledger.entries,id)||ledger.deletedAccounts?.includes(id))continue;
  await tx.put(key,{...ledger,deletedAccounts:[...(ledger.deletedAccounts??[]),id]});
 }
}

// Private receipt survives match cleanup and broadcast replacement.
// Unknown IDs and other accounts' historical receipts are indistinguishable.
export async function predictionReadRequest(tx,actor,input,now,admission=null){
 const bad=(status,error)=>({status,body:{error}});
 if(input?.mode!=='read')return bad(400,'invalid_input');
 if(!valid(actor?.id))return bad(403,'forbidden');
 const keys=Object.keys(input).sort().join(',');
 if(keys==='mode'){
  const id=await tx.get(predictionLatestKey(actor.id));
  const ledger=valid(id)?await tx.get(predictionKey(id)):null;
  const own=ledger&&Object.hasOwn(ledger.entries,actor.id)&&!ledger.deletedAccounts?.includes(actor.id);
  return {status:200,body:{id:own?id:null,open:false,receipt:predictionReceipt(own?ledger:null,actor,now)}};
 }
 if(keys!=='id,mode'||!valid(input.id))return bad(400,'invalid_input');
 const ledger=await tx.get(predictionKey(input.id));
 const own=ledger&&Object.hasOwn(ledger.entries,actor.id)&&!ledger.deletedAccounts?.includes(actor.id);
 let open=false,opening=null;
 if(!own){
  const reservation=await tx.get('br:v1:broadcast'),slot=await tx.get(ARENA_SLOT_KEY);
  if(reservation?.id!==input.id||!valid(reservation.matchId)||slot?.kind!=='BATTLEROYAL'||slot.id!==input.id)return bad(404,'broadcast_unavailable');
  const m=await tx.get('br:v1:match:'+reservation.matchId);
  if(m?.broadcastId!==input.id||m.finishedAt!==null||!m.state?.window||m.state.battle.winner)return bad(404,'broadcast_unavailable');
  opening=predictionOpeningBoard(m);
  open=!!opening&&!hasViewedPredictionBoard(m,actor.id)&&typeof admission==='function'&&admission({match:m,actor,now,slot})===true&&!ledger?.settled&&!ledger?.deletedAccounts?.includes(actor.id);
 }
 return {status:200,body:{id:input.id,open,receipt:predictionReceipt(ledger,actor,now),...(open?{predictionBoard:opening}:{})}};
}

// User-approved: official live matches remain open to predictions until the
// authoritative winner is determined, even during result animation or a later turn.
// No first-roll cutoff. A finished match can still provide private receipts.
export function livePredictionAdmission({match}){
 return match?.finishedAt===null&&!!match.state?.window&&!match.state?.battle?.winner;
}
// Server-only admission policy. Never accept the policy from request JSON.
export async function predictionStakeRequest(tx,playerKey,actor,input,now,admission){
 const bad=(status,error)=>({status,body:{error}});
 if(typeof admission!=='function'||input?.mode!=='stake'||Object.keys(input).sort().join(',')!=='amount,id,mode,seat'||!valid(input.id))return bad(400,'invalid_input');
 if(!valid(actor?.id))return bad(403,'forbidden');
 const r=await commitPredictionStake(tx,playerKey,actor.id,input.id,{seat:input.seat,amount:input.amount},now,{admissionOpen:admission});
 if(!r.ok)return bad(r.error==='invalid_input'?400:r.error==='forbidden'?403:409,r.error);
 return {status:200,body:{id:input.id,receipt:r.receipt}};
}
