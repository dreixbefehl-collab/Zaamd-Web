// Pure, server-side EXPECT accounting foundation. No public endpoint yet.
// Commit ledger and player records together in a single authoritative transaction.
export const EXPECT_WINDOW_MS=30000,CHIP_DAILY_LIMIT=50,NO_CONTEST_MS=300000;
const dayAt=now=>Math.floor(now/86400000);
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const balance=(p,key)=>integer(p?.[key])?p[key]:0;
const entry=(state,id)=>Object.hasOwn(state.entries,id)?state.entries[id]:null;
const own=(state,id)=>Object.values(state.participants).includes(id);
const currencyKey=c=>c==='CHIP'?'chips':c==='EXPECT'?'expect':null;
const validSide=s=>s==='white'||s==='black';
const fail=error=>({ok:false,error});
const plus=(a,b)=>{if(!integer(a)||!integer(b)||!integer(a+b))throw Error('expect_balance_overflow');return a+b};
export function newExpectMatch(id,startedAt,participants){
 if(typeof id!=='string'||!id||!integer(startedAt))throw Error('invalid_expect_match');
 return {id,startedAt,participants:{white:participants?.white??null,black:participants?.black??null},entries:{},settled:null};
}
export function expectWallet(player,now){
 const used=player?.expectChipDay?.day===dayAt(now)&&integer(player.expectChipDay.used)?player.expectChipDay.used:0;
 return {chips:balance(player,'chips'),expect:balance(player,'expect'),chipAllowance:Math.max(0,CHIP_DAILY_LIMIT-used)};
}
function eligible(state,p){return !!p?.id&&!state.settled&&!own(state,p.id)}
// A first introduction begins ONE personal 30s window. Reopening cannot reset it.
export function openExpectIntro(state,player,now){
 if(!eligible(state,player)||state.kind==='FUMBLEZ'&&(state.finish||now<state.predictionOpensAt||now>=state.predictionClosesAt))return {state,eligible:false,remainingMs:0};
 const prior=entry(state,player.id),wallet=expectWallet(player,now);
 if(prior?.viewed||prior?.stake||Math.min(wallet.chips,wallet.chipAllowance)===0&&wallet.expect===0)return {state,eligible:false,remainingMs:0,wallet};
 const openedAt=prior?.openedAt??now,remainingMs=Math.max(0,Math.min(openedAt+EXPECT_WINDOW_MS,state.kind==='FUMBLEZ'?state.predictionClosesAt:Infinity)-now);
 const next=prior?state:{...state,entries:{...state.entries,[player.id]:{openedAt,viewed:false,stake:null}}};
 return {state:next,eligible:remainingMs>0,remainingMs,wallet};
}
// Must be called before EVERY first board exposure, including ordinary REAR LINE.
// Store by registered account ID, not socket/browser. No unlock on reconnect.
export function markExpectViewed(state,playerId){
 if(!playerId||state.settled)return state;
 const prior=entry(state,playerId);
 if(prior?.viewed)return state;
 return {...state,entries:{...state.entries,[playerId]:{...(prior??{openedAt:null,stake:null}),viewed:true}}};
}
export function placeExpect(state,player,input,now){
 if(!eligible(state,player)||state.finish)return fail('ineligible');
 if(state.kind==='FUMBLEZ'&&(now<state.predictionOpensAt||now>=state.predictionClosesAt))return fail('closed');
 const prior=entry(state,player.id),key=currencyKey(input?.currency),amount=input?.amount;
 if(!prior||prior.viewed||prior.stake||!integer(prior.openedAt)||now<prior.openedAt||now-prior.openedAt>=EXPECT_WINDOW_MS)return fail('closed');
 if(!key||!validSide(input?.side)||!Number.isSafeInteger(amount)||amount<=0)return fail('invalid_input');
 const wallet=expectWallet(player,now);
 if(amount>balance(player,key))return fail('insufficient_balance');
 if(key==='chips'&&amount>wallet.chipAllowance)return fail('chip_daily_limit');
 // Ensure the maximum individual return is representable; settlement also checks
 // overflow with current balances. No clamping that would silently lose points.
 if(key==='expect'&&!integer(wallet.expect+amount)||key==='chips'&&!integer(wallet.expect+amount))return fail('balance_limit');
 const nextPlayer={...player,[key]:balance(player,key)-amount};
 if(key==='chips')nextPlayer.expectChipDay={day:dayAt(now),used:CHIP_DAILY_LIMIT-wallet.chipAllowance+amount};
 const stake={currency:input.currency,amount,side:input.side};
 const next={...state,entries:{...state.entries,[player.id]:{...prior,stake}}};
 return {ok:true,state:next,player:nextPlayer,stake};
}
// Only server-owned finish information is accepted by the eventual integration.
// All authoritative normal battle victory reasons are valid ARENA results.
// Technical disappearance and early voluntary exits are separate cancellation cases.
export function classifyHumanExpect(state,result,finishedAt){
 if(!integer(finishedAt)||finishedAt<state.startedAt||!validSide(result?.winner))return fail('invalid_result');
 const voluntary=['投了','相手退出','通信切断'].includes(result.reason);
 if(!voluntary&&!['王冠3','30往復・王冠差','合法な行動なし','平行線','時間切れ','3回タイムアウト'].includes(result.reason))return fail('needs_policy');
 return {ok:true,outcome:voluntary&&finishedAt-state.startedAt<NO_CONTEST_MS?{kind:'NO_CONTEST',winner:null,voluntary:true,finishedAt}:{kind:'DECIDED',winner:result.winner,voluntary,finishedAt}};
}
// Pure atomic plan. Return new player records and a once-only receipt together.
// Missing affected account is an explicit failure, never a silently lost stake.
export function settleHumanExpect(state,players,result,finishedAt){
 if(state.settled)return {ok:true,alreadySettled:true,state,players,receipt:state.settled};
 const classified=classifyHumanExpect(state,result,finishedAt);if(!classified.ok)return classified;
 return settleExpectOutcome(state,players,classified.outcome,false);
}
// CPU owners cannot act on their board. Award only the winning owner, not
// the losing owner; spectator payouts are identical to the human broadcast.
export function settleCpuExpect(state,players,finish){
 if(state.settled)return {ok:true,alreadySettled:true,state,players,receipt:state.settled};
 if(state.kind!=='CPU'||!integer(finish?.finishedAt)||finish.finishedAt<state.startedAt)return fail('invalid_result');
 if(finish.kind==='NO_CONTEST'&&finish.winner===null){
  if(!['cpu_search_failed','cpu_search_timeout'].includes(finish.reason))return fail('needs_policy');
  return settleExpectOutcome(state,players,{kind:'NO_CONTEST',winner:null,voluntary:false,finishedAt:finish.finishedAt},true);
 }
 if(finish.kind!=='DECIDED'||!validSide(finish.winner)||!['王冠3','30往復・王冠差','合法な行動なし','平行線','時間切れ','3回タイムアウト'].includes(finish.reason))return fail('invalid_result');
 return settleExpectOutcome(state,players,{kind:'DECIDED',winner:finish.winner,voluntary:false,finishedAt:finish.finishedAt},true);
}
export function settleFumblezExpect(state,players,finish){
 if(state.kind!=='FUMBLEZ')return fail('invalid_result');
 if(state.settled)return {ok:true,alreadySettled:true,state,players,receipt:state.settled};
 if(!integer(finish?.finishedAt)||finish.finishedAt<state.predictionClosesAt)return fail('invalid_result');
 if(finish.kind==='DECIDED'&&validSide(finish.winner)&&finish.reason==='all_units_destroyed')return settleExpectOutcome(state,players,{kind:'DECIDED',winner:finish.winner,voluntary:false,finishedAt:finish.finishedAt},true);
 if(finish.kind==='NO_CONTEST'&&finish.winner===null&&finish.reason==='fumblez_technical_failure')return settleExpectOutcome(state,players,{kind:'NO_CONTEST',winner:null,voluntary:false,finishedAt:finish.finishedAt},true);
 return fail('invalid_result');
}
function settleExpectOutcome(state,players,outcome,cpu){
 const deleted=new Set(state.deletedAccounts??[]);
 const next=structuredClone(players),receipts=[];
 const find=id=>next.find(p=>p.id===id);
 const credit=(id,chip,expect,reason)=>{
  if(!id||(!chip&&!expect))return true;
  const p=find(id);if(!p)return deleted.has(id);
  // Refund is not newly earned CHIP, so do not call addChips/monthly rankings.
  p.chips=plus(balance(p,'chips'),chip);p.expect=plus(balance(p,'expect'),expect);
  receipts.push({playerId:id,chip,expect,reason});return true;
 };
 try{
  for(const [id,e] of Object.entries(state.entries)){
   const s=e.stake;if(!s)continue;
   if(!find(id)){if(deleted.has(id))continue;return fail('missing_account')}
   if(outcome.kind==='NO_CONTEST'){
    if(!credit(id,s.currency==='CHIP'?s.amount:0,s.currency==='EXPECT'?s.amount:0,'refund'))return fail('missing_account');
   }else if(s.side===outcome.winner){
    if(!credit(id,s.currency==='CHIP'?s.amount:0,s.currency==='CHIP'?s.amount:plus(s.amount,s.amount),'correct'))return fail('missing_account');
   }
  }
  // Provisional no-contest awards: zero for both. No reward farming from early exits.
  if(outcome.kind==='DECIDED'){
   const loser=outcome.winner==='white'?'black':'white';
   if(!credit(state.participants[outcome.winner],0,5,'winner'))return fail('missing_account');
   if(!cpu&&!outcome.voluntary&&!credit(state.participants[loser],0,3,'completed'))return fail('missing_account');
  }
 }catch(e){if(e.message==='expect_balance_overflow')return fail('balance_limit');throw e}
 const receipt={...outcome,credits:receipts};
 return {ok:true,alreadySettled:false,state:{...state,settled:receipt},players:next,receipt};
}

// Only one official broadcast is active. Preview eligibility ledger has no stakes.
export const EXPECT_ACTIVE_KEY='arena-expect-active-v1';
export function expectStateForRoom(stored,room){
 if(stored?.id===room.spectatorId)return stored;
 const white=room.game.white,black=white==='host'?'guest':'host';
 return newExpectMatch(room.spectatorId,room.arenaStartedAt,{white:room.playerIds?.[white],black:room.playerIds?.[black]});
}
export async function lockExpectBeforeBoard(storage,room,actorId){
 if(!room?.arenaBroadcast||!actorId)return;
 const stored=await storage.get(EXPECT_ACTIVE_KEY),state=expectStateForRoom(stored,room),next=markExpectViewed(state,actorId);
 if(next!==stored)await storage.put(EXPECT_ACTIVE_KEY,next);
 return next;
}

// Capture terminal evidence while the authoritative room still exists, even when
// leave/prune removed it from the active room map. Never infer a winner on expiry.
export function captureExpectFinish(state,rooms,previous,now){
 if(!state||state.kind==='CPU'||state.kind==='FUMBLEZ'||state.settled||state.finish)return state;
 const candidates=[...Object.values(rooms??{}),...Object.values(previous??{})].filter(r=>r.arenaBroadcast===true&&r.spectatorId===state.id);
 const ended=candidates.find(r=>r.game?.battle?.result);
 if(ended){const result=ended.game.battle.result;return {...state,finish:{result:{winner:result.winner,reason:result.reason},finishedAt:now}}}
 if((candidates.length||state.transactional)&&!Object.values(rooms??{}).some(r=>r.spectatorId===state.id))return {...state,finish:{result:null,finishedAt:now,reason:'room_expired'}};
 return state;
}

export const EXPECT_FINISH_KEY='arena-expect-finish-preview-v1',EXPECT_FINISH_LIMIT=32;
export function archiveExpectFinish(journal,state){
 if(!state?.finish)return journal;
 const existing=Array.isArray(journal)?journal:[];
 if(existing.some(e=>e.id===state.id))return journal;
 return [...existing,{id:state.id,startedAt:state.startedAt,finish:state.finish}].slice(-EXPECT_FINISH_LIMIT);
}

// Isolated test-only transaction ledger. Each match has its own durable key;
// unsettled liabilities are never dropped when the active slot changes.
export const expectLedgerKey=id=>'arena-expect-ledger-v1:'+id;
export const expectLatestKey=id=>'arena-expect-latest-v1:'+id;
export async function commitExpectStake(tx,playerKey,players,state,actor,input,now){
 if(!state?.transactional||!actor)return fail('ineligible');
 const r=placeExpect(state,actor,input,now);if(!r.ok)return r;
 const next=players.map(p=>p.id===actor.id?r.player:p);
 await tx.put(playerKey,next);await tx.put(EXPECT_ACTIVE_KEY,r.state);await tx.put(expectLedgerKey(state.id),r.state);await tx.put(expectLatestKey(actor.id),state.id);
 return {ok:true,stake:r.stake,wallet:expectWallet(r.player,now)};
}
// Called inside the existing room/account transaction. No external effects and
// no client outcome. Unclassified finishes remain durable pending records.
export const EXPECT_PENDING_KEY='arena-expect-pending-v1';
// Confirmed account removal only: annotate affected unresolved ledgers, never
// retain a profile, password, or other account data. Existing stakes are not
// transferred to newly registered accounts. Unknown missing IDs remain pending.
export async function markDeletedExpectAccount(tx,id){
 const active=await tx.get(EXPECT_ACTIVE_KEY),ids=await tx.get(EXPECT_PENDING_KEY)??[];
 const mark=async(state,isActive)=>{
  if(!state?.transactional||state.settled||(!own(state,id)&&!entry(state,id)?.stake)||state.deletedAccounts?.includes(id))return;
  const next={...state,deletedAccounts:[...(state.deletedAccounts??[]),id]};
  await tx.put(expectLedgerKey(state.id),next);if(isActive)await tx.put(EXPECT_ACTIVE_KEY,next);
 };
 await mark(active,true);
 for(const key of ids){if(key!==active?.id)await mark(await tx.get(expectLedgerKey(key)),false)}
}
// An indexed list of unfinished liabilities, not a scan of all historic games.
export async function settleExpectTransaction(tx,state,players,{active=true,retry=false}={}){
 if(!state?.transactional||!state.finish||state.settled||state.pendingReason&&!retry)return {state,players};
 const result=state.kind==='CPU'?settleCpuExpect(state,players,state.finish):state.kind==='FUMBLEZ'?settleFumblezExpect(state,players,state.finish):state.finish.result?settleHumanExpect(state,players,state.finish.result,state.finish.finishedAt):state.finish.reason==='room_expired'&&integer(state.finish.finishedAt)&&state.finish.finishedAt>=state.startedAt?settleExpectOutcome(state,players,{kind:'NO_CONTEST',winner:null,voluntary:false,finishedAt:state.finish.finishedAt},false):fail('needs_policy');
 let next;
 if(result.ok){next={...result.state};delete next.pendingReason}else next={...state,pendingReason:result.error};
 const pending=await tx.get(EXPECT_PENDING_KEY)??[],updated=result.ok?pending.filter(id=>id!==state.id):pending.includes(state.id)?pending:[...pending,state.id];
 if(updated!==pending&&JSON.stringify(updated)!==JSON.stringify(pending))await tx.put(EXPECT_PENDING_KEY,updated);
 if(JSON.stringify(next)!==JSON.stringify(state)){await tx.put(expectLedgerKey(state.id),next);if(active)await tx.put(EXPECT_ACTIVE_KEY,next)}
 return {state:next,players:result.ok?result.players:players};
}
// Retry at most two existing debts on an already occurring save, including a
// finished active ledger. Never replace an unrelated active ledger.
export async function retryExpectPending(tx,players,activeId,now){
 const ids=await tx.get(EXPECT_PENDING_KEY)??[],batch=ids.slice(0,2);
 if(!batch.length)return players;
 const at=await tx.get('arena-expect-retry-at-v1')??0;
 if(now-at<60000)return players;
 await tx.put('arena-expect-retry-at-v1',now);
 for(const id of batch){
  const state=await tx.get(expectLedgerKey(id));
  if(!state?.transactional||!state.finish||state.settled)continue;
  const active=id===activeId&&(await tx.get(EXPECT_ACTIVE_KEY))?.id===id;
  const result=await settleExpectTransaction(tx,state,players,{active,retry:true});players=result.players;
 }
 // Rotate unresolved debts, so the oldest failed account cannot starve others.
 const remaining=await tx.get(EXPECT_PENDING_KEY)??[];
 await tx.put(EXPECT_PENDING_KEY,[...remaining.filter(id=>!batch.includes(id)),...batch.filter(id=>remaining.includes(id))]);
 return players;
}

// Authenticated private receipt projection; never expose other players' stakes or IDs.
export function ownExpectReceipt(state,player,now){
 const stake=state&&player?entry(state,player.id)?.stake??null:null;
 if(!stake)return {accepted:false,wallet:expectWallet(player,now)};
 const credit=state.settled?.credits?.find(c=>c.playerId===player.id);
 const outcome=state.settled?(state.settled.kind==='NO_CONTEST'?'NO_CONTEST':state.settled.winner===stake.side?'CORRECT':'INCORRECT'):state.finish?'PENDING':'ACTIVE';
 return {accepted:true,stake:{...stake},outcome,credit:{chip:credit?.chip??0,expect:credit?.expect??0},wallet:expectWallet(player,now)};
}

// Current balance, not lifetime winnings. Public rows omit private identifiers.
export function expectRanking(players,now,actorId=null){
 const rows=players.filter(p=>now-p.lastActive<180*86400000&&balance(p,'expect')>0).sort((a,b)=>balance(b,'expect')-balance(a,'expect')||a.createdAt-b.createdAt||a.id.localeCompare(b.id));
 const rank=rows.findIndex(p=>p.id===actorId),actor=players.find(p=>p.id===actorId&&now-p.lastActive<180*86400000);
 return {top:rows.slice(0,10).map((p,i)=>({rank:i+1,name:p.name,expect:balance(p,'expect')})),self:actor?{rank:rank<0?null:rank+1,expect:balance(actor,'expect')}:null};
}
