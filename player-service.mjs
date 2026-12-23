import {christmasActive,registrationGift,firstGoldenGift,christmasCompletionGift} from './christmas-rewards.mjs';
import {deleteArenaEntries} from './arena-entry.mjs';
import {prepareGuestTransfer,applyGuestTransfer,transferReceipt} from './player-guest-transfer.mjs';
import {prepareGuestGuideReward,applyGuestGuideReward} from './fumblez-four-unit/guest-guide-reward.mjs';
import {prepareGuestBattleRoyalGuide,applyGuestBattleRoyalGuide} from './fumblez-battleroyal/guide-reward.mjs';
import {markDeletedExpectAccount} from './arena-expect.mjs';
import {markDeletedPredictionAccount} from './fumblez-battleroyal/prediction.mjs';
import {registerPlayer,authenticate,titledPlayer,leaderboard,prunePlayers,issueSession,sessionPlayer,revokeSession,PROFILE_ICONS,validQuote,chipFields,canEquipIcon,exchangeIcon,expectBalance} from './player-account.mjs';
import {issueCpuTicket,reserveCpuProof,completeCpuProof,lookupCpuTicket,claimCpuClear,LIGHT_CPU_VERSION} from './player-cpu-reward.mjs';
import {playerLevelProgress,missionClearedLevels,gamerClearedLevels,gamerUnitCleared,recordGamerUnit} from './mission-reward-config.mjs';
import {issueMissionTicket,lookupMissionTicket,claimMissionClear} from './player-mission-reward.mjs';
// Bounded daily reservation ceiling. Unused same-day settlement slots can be
// reclaimed only when the same account replaces its outstanding ticket.
export const DAILY_MISSION_REQUESTS=500;
const MISSION_BUDGET='mission-reward-budget-v1';
export const MAX_PLAYERS=200, DAILY_REGISTRATIONS=30, DAILY_ACCOUNT_REQUESTS=500, DAILY_CPU_REQUESTS=500;
const ok=body=>({status:200,body}),fail=(status,error)=>({status,body:{error}});
const KEY='players-v2',BUDGET='account-budget-v2',RANK_BUDGET='ranking-budget-v2',CPU_BUDGET='cpu-reward-budget-v1';
// Intended for an internal alarm only. Never expose this function as a public action.
export async function purgeInactive(storage,now=Date.now(),{arenaExpect=false}={}){
 return storage.transaction(async tx=>{
  const p=await tx.get(KEY)??[],before=JSON.stringify(p),live=prunePlayers(p,now);
  if(live.length!==p.length){const retained=new Set(live.map(x=>x.id));for(const x of p)if(!retained.has(x.id)){await markDeletedPredictionAccount(tx,x.id);if(arenaExpect){await markDeletedExpectAccount(tx,x.id);await deleteArenaEntries(tx,x.id)}}}
  if(before!==JSON.stringify(live))await tx.put(KEY,live);return p.length-live.length;
 });
}
// Caller must supply session from an HttpOnly cookie, enforce origin/IP limits,
// and remove the returned session from JSON before sending to the browser.
export async function accountRequest(storage,action,input={},now=Date.now(),session=null,{lightCpu=false,levelSelect=false,arenaExpect=false,guestToken=null,christmasEvent=false,guestGuideRewards=false}={}){
 if(!['register','login','profile','updateProfile','exchangeIcon','cpuTicket','cpuClear','cpuProofContext','cpuProofSettle','missionTicket','missionClaim','ranking','delete','logout','christmasComplete'].includes(action))return fail(404,'not_found');
 return storage.transaction(async tx=>{
  const stored=await tx.get(KEY)??[],before=JSON.stringify(stored),players=prunePlayers(stored,now);
  if(before!==JSON.stringify(players)){if(players.length!==stored.length){const retained=new Set(players.map(p=>p.id));for(const p of stored)if(!retained.has(p.id)){await markDeletedPredictionAccount(tx,p.id);if(arenaExpect){await markDeletedExpectAccount(tx,p.id);await deleteArenaEntries(tx,p.id)}}}await tx.put(KEY,players)}
  const day=Math.floor(now/86400000);
  // Lightweight CPU tickets use the same reserved settlement approach as missions.
  // NORMAL/HARD tickets exist only for the existing ONLINE interruption bonus.
  if((action==='cpuTicket'&&lightCpu)||action==='cpuClear'){
   const p=sessionPlayer(players,session,now,false);
   if(!p)return fail(401,'invalid_credential');
   let outcome;
   if(action==='cpuTicket'){
    let budget=await tx.get(CPU_BUDGET);
    if(!budget||budget.day!==day)budget={day,requests:0};
    const prev=p.cpuTicket;
    const reclaim=prev?.version===LIGHT_CPU_VERSION&&prev.reservedDay===day&&!prev.result?1:0;
    if(budget.requests+2-reclaim>DAILY_CPU_REQUESTS)return fail(429,'cpu_reward_limit');
    outcome=issueCpuTicket(p,input.difficulty,now,{light:true,christmasEvent,cpuUnit:input.cpuUnit,level:input.level??(levelSelect&&input.difficulty==='GAMER'?Math.min(5,(input.cpuUnit?gamerUnitCleared(p,input.cpuUnit):gamerClearedLevels(p))+1):undefined)});
    if(outcome.error)return fail(outcome.error==='retry_later'?429:409,outcome.error);
    p.cpuTicket.reservedDay=day;
    budget.requests+=2-reclaim;await tx.put(CPU_BUDGET,budget);
   }else{
    outcome=claimCpuClear(p,input.id,now,{christmasEvent,won:input.won!==false});
    if(outcome.error)return fail(outcome.error==='retry_later'?429:409,outcome.error);
   }
   sessionPlayer(players,session,now);await tx.put(KEY,players);
   return {...ok(outcome),session};
  }
  // Reward requests never exhaust the existing account/login/profile budget.
  // A reserved proof can settle even if the day's intake limit is reached.
  if(['cpuTicket','cpuProofContext','cpuProofSettle'].includes(action)){
   const p=sessionPlayer(players,session,now,false);
   if(!p)return fail(401,'invalid_credential');
   if(action==='cpuProofContext'){
    const found=lookupCpuTicket(p,input.id,now);
    if(found.error)return fail(409,found.error);
    if(found.receipt)return ok(found);
   }
   if(action!=='cpuProofSettle'){
    let cpuBudget=await tx.get(CPU_BUDGET);
    if(!cpuBudget||cpuBudget.day!==day)cpuBudget={day,requests:0};
    if(cpuBudget.requests>=DAILY_CPU_REQUESTS)return fail(429,'cpu_reward_limit');
    cpuBudget.requests++;await tx.put(CPU_BUDGET,cpuBudget);
   }
   const outcome=action==='cpuTicket'?issueCpuTicket(p,input.difficulty,now,{christmasEvent}):
    action==='cpuProofContext'?reserveCpuProof(p,input.id,now):
    completeCpuProof(p,input.id,input.lease,input.verdict,now,{christmasEvent});
   if(!outcome.error)sessionPlayer(players,session,now);
   await tx.put(KEY,players);
   if(outcome.error){
    if(action==='cpuProofSettle'&&outcome.error==='invalid_proof'){
     const allowed=new Set(['invalid_ticket','invalid_events','invalid_time','missing_cpu_tick','invalid_input','resign','invalid_event','illegal_action','after_result','unfinished','replay_error']);
     const reason=input.verdict?.verified===true?'settlement_mismatch':allowed.has(input.verdict?.reason)?input.verdict.reason:'replay_error';
     return {status:409,body:{error:'invalid_proof',reason}};
    }
    return fail(outcome.error==='retry_later'?429:409,outcome.error);
   }
   return {...ok(outcome),session};
  }
  // Independent lightweight mission budget; no CPU verifier or proof lease.
  if(['missionTicket','missionClaim'].includes(action)){
   const p=sessionPlayer(players,session,now,false);
   if(!p)return fail(401,'invalid_credential');
   if(action==='missionClaim'){
    const found=lookupMissionTicket(p,input.id,now);
    if(found.error)return fail(409,found.error);
    if(found.receipt)return ok(found);
   }
   // Reserve both the start and its eventual settlement before issuing a ticket.
   // A valid issued ticket must not lose its reward just because intake closes.
   // Existing pre-change tickets can settle once; the number is bounded by
   // the single outstanding ticket per authenticated account.
   let outcome;
   if(action==='missionTicket'){
    let budget=await tx.get(MISSION_BUDGET);
    if(!budget||budget.day!==day)budget={day,requests:0};
    const previous=p.missionTicket;
    const reclaim=previous?.reservedDay===day&&!previous.result?1:0;
    if(budget.requests+2-reclaim>DAILY_MISSION_REQUESTS)return fail(429,'mission_reward_limit');
    outcome=issueMissionTicket(p,input.mission,now,{christmasEvent,alreadyCleared:input.mission==='mission'&&input.alreadyCleared===true,level:input.mission==='mission'?(input.level??1):input.level??(levelSelect?Math.min(5,missionClearedLevels(p,input.mission)+1):undefined)});
    if(outcome.error)return fail(outcome.error==='retry_later'?429:409,outcome.error);
    p.missionTicket.reservedDay=day;
    budget.requests+=2-reclaim;await tx.put(MISSION_BUDGET,budget);
   }else{
    outcome=claimMissionClear(p,input.id,now,{christmasEvent,won:input.won!==false});
    if(outcome.error)return fail(outcome.error==='retry_later'?429:409,outcome.error);
   }
   sessionPlayer(players,session,now);await tx.put(KEY,players);
   return {...ok(outcome),session};
  }
  if(action==='christmasComplete'){
   if(!christmasEvent)return fail(404,'not_found');
   const p=sessionPlayer(players,session,now,false);if(!p)return fail(401,'invalid_credential');
   const christmasReward=christmasCompletionGift(p,now);if(christmasReward)await tx.put(KEY,players);
   return ok({christmasReward});
  }
  const budgetKey=action==='ranking'?RANK_BUDGET:BUDGET;
  let budget=await tx.get(budgetKey);
  if(!budget||budget.day!==day)budget={day,requests:0,registrations:0};
  if(budget.requests>=DAILY_ACCOUNT_REQUESTS)return fail(429,'account_limit');
  budget.requests++;await tx.put(budgetKey,budget);
  if(action==='ranking')return ok(leaderboard(players,now));
  if(action==='register'){
   if(input.agreed!==true)return fail(400,'agreement_required');
   if(players.length>=MAX_PLAYERS||budget.registrations>=DAILY_REGISTRATIONS)return fail(429,'registration_limit');
   let brGuideTransfer=null;
   if(input.guestBrGuideToken!==undefined){
    if(!guestGuideRewards||sessionPlayer(players,session,now,false))return fail(409,'guest_br_guide_unavailable');
    brGuideTransfer=await prepareGuestBattleRoyalGuide(tx,input.guestBrGuideToken);
    if(brGuideTransfer.error)return fail(brGuideTransfer.error==='invalid_guest_br_guide'?400:409,brGuideTransfer.error);
   }
   let guideTransfer=null;
   if(input.guestGuideToken!==undefined){
    if(!guestGuideRewards||sessionPlayer(players,session,now,false))return fail(409,'guest_guide_unavailable');
    guideTransfer=await prepareGuestGuideReward(tx,input.guestGuideToken);
    if(guideTransfer.error)return fail(guideTransfer.error==='invalid_guest_guide'?400:409,guideTransfer.error);
   }
   let transfer=null;
   if(input.guestProgress!==undefined){
    if(!levelSelect||sessionPlayer(players,session,now,false))return fail(409,'guest_transfer_unavailable');
    transfer=await prepareGuestTransfer(tx,input.guestProgress,guestToken,now);
    if(transfer.error)return fail(transfer.error==='invalid_guest_progress'?400:409,transfer.error);
   }
   const result=await registerPlayer(players,input.name,input.password,now);
   if(result.error)return fail(result.error==='name_taken'?409:400,result.error);
   const p=sessionPlayer(players,result.session,now,false);
   const guestTransfer=transfer?await applyGuestTransfer(tx,p,transfer,now):null;
   const guestGuideReward=guideTransfer?await applyGuestGuideReward(tx,p,guideTransfer,now):null;
   const guestBrGuideReward=brGuideTransfer?await applyGuestBattleRoyalGuide(tx,p,brGuideTransfer,now):null;
   const registeredGift=christmasEvent?registrationGift(p,now):0,goldenReward=christmasEvent?firstGoldenGift(p,now):0,support=registeredGift+goldenReward;
   budget.registrations++;await tx.put(budgetKey,budget);await tx.put(KEY,players);
   return {...ok({player:guestTransfer?{...titledPlayer(p,players,now),...chipFields(p),expect:expectBalance(p)}:{...result.player,...chipFields(p),expect:expectBalance(p)},...(support?{registrationSupport:support}:{}),...(goldenReward?{goldenReward}:{}),...(guestTransfer?{guestTransfer}:{}),...(guestGuideReward?{guestGuideReward}:{}),...(guestBrGuideReward?{guestBrGuideReward}:{})}),session:result.session};
  }
  if(action==='login'){
   const p=await authenticate(players,input.name,input.password,now);
   if(!p)return fail(401,'invalid_credential');
   const goldenReward=christmasEvent?firstGoldenGift(p,now):0,support=goldenReward;const token=issueSession(p,now);await tx.put(KEY,players);
   return {...ok({player:{...titledPlayer(p,players,now),...chipFields(p),expect:expectBalance(p)},...(support?{registrationSupport:support}:{}),...(goldenReward?{goldenReward}:{}),...(p.guestTransfer?{guestTransfer:transferReceipt(p)}:{})}),session:token};
  }
  const p=sessionPlayer(players,session,now,false);
  if(action==='logout'){if(p){revokeSession(p,session);await tx.put(KEY,players)}return {...ok({done:true}),clearSession:true}}
  if(!p)return fail(401,'invalid_credential');
  if(action==='updateProfile'){
   if(!canEquipIcon(p,input.icon)||!validQuote(input.quoteId))return fail(400,'invalid_profile');
   p.icon=input.icon;p.quoteId=input.quoteId;delete p.comment;
   sessionPlayer(players,session,now);await tx.put(KEY,players);
   return {...ok({player:{...titledPlayer(p,players,now),...chipFields(p),expect:expectBalance(p)}}),session};
  }
  if(action==='exchangeIcon'){
   const error=exchangeIcon(p,input.icon,input.currency===undefined?'CHIP':input.currency);
   if(error)return fail(['insufficient_chips','insufficient_expect'].includes(error)?409:400,error);
   sessionPlayer(players,session,now);await tx.put(KEY,players);
   return {...ok({player:{...titledPlayer(p,players,now),...chipFields(p),expect:expectBalance(p)}}),session};
  }
  if(action==='delete'){
   if(input.confirm!==true)return fail(400,'confirmation_required');
   await markDeletedPredictionAccount(tx,p.id);
   if(arenaExpect){await markDeletedExpectAccount(tx,p.id);await deleteArenaEntries(tx,p.id)}
   await tx.put(KEY,players.filter(x=>x.id!==p.id));return {...ok({deleted:true}),clearSession:true};
  }
  const goldenReward=christmasEvent?firstGoldenGift(p,now):0,support=goldenReward;
  sessionPlayer(players,session,now);await tx.put(KEY,players);
  return {...ok({...(support?{registrationSupport:support}:{}),...(goldenReward?{goldenReward}:{}),player:{...titledPlayer(p,players,now),...chipFields(p),expect:expectBalance(p)},levelProgress:playerLevelProgress(p),progressOwner:p.id,...(p.guestTransfer?{guestTransfer:transferReceipt(p)}:{})}),session};
 });
}

// One-time correction of the owner's sole pre-release communication test.
// No client input, no public reset action, and no changes to other accounts.
export async function correctLaunchTestLoss(storage){
 return storage.transaction(async tx=>{
  const marker='maintenance-20261202-launch-test-loss-v1';
  if(await tx.get(marker))return 'already_processed';
  const players=await tx.get(KEY)??[];
  const p=players.length===1?players[0]:null;
  const exact=p?.name==='Zar1.'&&p.wins===0&&p.losses===1;
  if(exact){p.losses=0;await tx.put(KEY,players);}
  await tx.put(marker,exact?'corrected':'skipped');
  return exact?'corrected':'skipped';
 });
}

// Explicit owner-requested one-time balance correction, exact unique account only.
// Do not change historical earned rankings, owned icons, credentials or PvP.
export async function correctOwnerTestChipBalance(storage){
 return storage.transaction(async tx=>{
  const marker='maintenance-20261206-owner-chip-20-v1';const prior=await tx.get(marker);if(prior)return prior;
  const players=await tx.get(KEY)??[],matches=players.filter(p=>p.name==='Zar1.');
  const p=matches.length===1?matches[0]:null;
  if(!p||!Number.isSafeInteger(p.chips)||p.chips<=100)return 'not_matched';
  p.chips=20;await tx.put(KEY,players);await tx.put(marker,'corrected');return 'corrected';
 });
}

// Owner confirmed that the single legacy GAMER clear was against KING.
// One-time server-only correction, requiring an existing legacy clear and a
// unique exact account. No currency, rankings, other units or mission changes.
export async function restoreOwnerKingClear(storage){
 return storage.transaction(async tx=>{
  const marker='maintenance-20261207-owner-king-clear-v1',prior=await tx.get(marker);
  if(prior)return prior;
  const players=await tx.get(KEY)??[],matches=players.filter(p=>p.name==='Zar1.');
  const p=matches.length===1?matches[0]:null;
  if(!p||gamerClearedLevels(p)<1)return 'not_matched';
  const already=gamerUnitCleared(p,'KING')>=1;
  if(!already){recordGamerUnit(p,'KING',1);await tx.put(KEY,players)}
  const status=already?'already_restored':'restored';
  await tx.put(marker,status);return status;
 });
}
