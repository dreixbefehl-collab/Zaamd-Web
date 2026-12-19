// Read-only migration audit; no account writes, no HTTP route, no payment.
// The current-price estimate is NOT a reconstruction of CHIP/EXPECT spending.
import {LOCKED_PILOTS,PATCHES,PATCH_LIMIT,PATCH_FREE,PATCH_PRICE} from '../fumblez/engine.mjs';
import {cardPrice} from '../fumblez/card-shop.mjs';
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
