// Read-only migration audit; no account writes, no HTTP route, no payment.
// The current-price estimate is NOT a reconstruction of CHIP/EXPECT spending.
import {LOCKED_PILOTS,PATCHES,PATCH_LIMIT,PATCH_FREE,PATCH_PRICE} from '../fumblez/engine.mjs';
import {cardPrice} from '../fumblez/card-shop.mjs';
import {FUMBLEZ_MATCH_KEY} from '../fumblez/arena-match.mjs';
import {ARENA_SLOT_KEY} from '../arena-broadcast.mjs';
import {EXPECT_ACTIVE_KEY,EXPECT_PENDING_KEY,expectLedgerKey} from '../arena-expect.mjs';
export function auditLegacyOwnership(players,rulesVersion){
 if(!Array.isArray(players)||!Number.isSafeInteger(rulesVersion)||rulesVersion<13)throw Error('invalid_audit');
 const seen=new Set(),eligible=[],issues=[];
 for(const p of players){
  if(typeof p?.id!=='string'||!p.id||seen.has(p.id))throw Error('invalid_account_id');
  seen.add(p.id);
  const cards=p.ownedFumblezCards===undefined?[]:p.ownedFumblezCards;
  const patches=p.ownedFumblezPatches===undefined?{}:p.ownedFumblezPatches;
  const free=p.fumblezFreePatchesUsed===undefined?0:p.fumblezFreePatchesUsed;
  if(!Array.isArray(cards)||new Set(cards).size!==cards.length||cards.some(x=>!LOCKED_PILOTS.includes(x))||
   !patches||typeof patches!=='object'||Array.isArray(patches)||Object.entries(patches).some(([k,v])=>!Object.hasOwn(PATCHES,k)||!Number.isSafeInteger(v)||v<0||v>PATCH_LIMIT)||
   !Number.isSafeInteger(free)||free<0||free>PATCH_FREE){
   issues.push({id:p.id,reason:'invalid_legacy_ownership'});continue;
  }
  const total=Object.values(patches).reduce((s,n)=>s+n,0);
  if(free>total||(total>free&&free!==PATCH_FREE)){issues.push({id:p.id,reason:'inconsistent_free_patches'});continue;}
  const paidPatches=total-free,estimate=cards.length*cardPrice(rulesVersion)+paidPatches*PATCH_PRICE;
  if(estimate>0)eligible.push({id:p.id,name:typeof p.name==='string'?p.name:null,cards:[...cards],patches:{...patches},freePatchesUsed:free,paidPatches,estimate});
 }
 return {accountCount:players.length,eligible,issues,complete:issues.length===0};
}

// Server-only candidate. No route or caller is wired. The trusted release
// operation must freeze legacy exchanges first and supply a separately
// reviewed audit row with the immutable account ID.
export const LEGACY_REFUND_KEY='br:v1:legacy-refund';
// Read only, inside the same transaction as any eventual refund. Unrelated
// ZAAMD/CPU broadcasts and their valid debts are not a migration blocker.
export async function legacySettlementStatus(tx){
 const match=await tx.get(FUMBLEZ_MATCH_KEY),slot=await tx.get(ARENA_SLOT_KEY),active=await tx.get(EXPECT_ACTIVE_KEY),pending=await tx.get(EXPECT_PENDING_KEY)??[];
 const oldBroadcast=!!match||slot?.kind==='FUMBLEZ';
 const oldActiveLedger=active?.kind==='FUMBLEZ'&&!active.settled;
 let oldPending=0,unknownPending=0;
 if(!Array.isArray(pending)||pending.length>200){unknownPending=1;}else{
  for(const id of new Set(pending)){
   if(typeof id!=='string'||!id){unknownPending++;continue;}
   const ledger=await tx.get(expectLedgerKey(id));
   if(!ledger||ledger.id!==id||!ledger.kind){unknownPending++;continue;}
   if(ledger.kind==='FUMBLEZ'&&!ledger.settled)oldPending++;
  }
 }
 return {ready:!oldBroadcast&&!oldActiveLedger&&oldPending===0&&unknownPending===0,oldBroadcast,oldActiveLedger:!!oldActiveLedger,oldPending,unknownPending};
}
const canonical=row=>JSON.stringify([row.id,row.name,[...row.cards].sort(),Object.entries(row.patches).sort(([a],[b])=>a.localeCompare(b)),row.freePatchesUsed,row.paidPatches,row.estimate]);
export async function compensateLegacyOwner(storage,playerKey,{legacyStopped=false,approved=null,rulesVersion,now}={}){
 if(legacyStopped!==true||!approved||typeof approved.id!=='string'||approved.name!=='Zar1.'||!Number.isSafeInteger(now)||now<0)return {ok:false,error:'release_not_approved'};
 return storage.transaction(async tx=>{
  const prior=await tx.get(LEGACY_REFUND_KEY);
  if(prior)return prior.id===approved.id?{ok:true,alreadyApplied:true,receipt:prior}:{ok:false,error:'already_applied_other_account'};
  const status=await legacySettlementStatus(tx);if(!status.ready)return {ok:false,error:'legacy_settlement_pending'};
  const players=await tx.get(playerKey);
  if(!Array.isArray(players))return {ok:false,error:'missing_accounts'};
  const audit=auditLegacyOwnership(players,rulesVersion);
  if(!audit.complete||audit.eligible.length!==1)return {ok:false,error:'audit_requires_review'};
  const row=audit.eligible[0],matches=players.filter(p=>p.name==='Zar1.');
  if(matches.length!==1||row.id!==matches[0].id||row.id!==approved.id||canonical(row)!==canonical(approved)||row.estimate<=0)return {ok:false,error:'audit_changed'};
  const p=matches[0],balance=p.chips===undefined?0:p.chips;
  if(!Number.isSafeInteger(balance)||balance<0||!Number.isSafeInteger(balance+row.estimate))return {ok:false,error:'balance_limit'};
  // Do not use addChips: compensation is not a monthly game achievement.
  const receipt={id:p.id,amount:row.estimate,at:now};
  await tx.put(playerKey,players.map(x=>x.id===p.id?{...x,chips:balance+row.estimate}:x));
  await tx.put(LEGACY_REFUND_KEY,receipt);
  return {ok:true,alreadyApplied:false,receipt};
 });
}

// The public-facing audit is restricted to an authenticated, explicitly
// configured immutable owner ID. It never exposes another account's data.
export function legacyAuditEnabled(env){
 return env.FUMBLEZ_LEGACY_CLOSING==='1'&&env.BR_LEGACY_AUDIT_ENABLED==='1'&&typeof env.BR_LEGACY_OWNER_ID==='string'&&env.BR_LEGACY_OWNER_ID.length>0;
}
export async function legacyAuditRead(tx,playerKey,actor,env,rulesVersion){
 const fail=(status,error)=>({status,body:{error}});
 if(!legacyAuditEnabled(env))return fail(404,'not_found');
 if(!actor||actor.id!==env.BR_LEGACY_OWNER_ID||actor.name!=='Zar1.')return fail(403,'forbidden');
 const players=await tx.get(playerKey);
 if(!Array.isArray(players)||players.filter(p=>p.name==='Zar1.').length!==1||!players.some(p=>p.id===actor.id&&p.name===actor.name))return fail(409,'audit_requires_review');
 let audit;try{audit=auditLegacyOwnership(players,rulesVersion);}catch{return fail(409,'audit_requires_review');}
 const owner=audit.eligible.find(p=>p.id===actor.id)??null,settlement=await legacySettlementStatus(tx);
 return {status:200,body:{complete:audit.complete,owner,otherPaidAccounts:audit.eligible.filter(p=>p.id!==actor.id).length,issueCount:audit.issues.length,settlement}};
}
