// No ownership audit or refund: the user cancelled compensation.
// Only verify that existing legacy broadcasts and prediction obligations are settled.
import {FUMBLEZ_MATCH_KEY} from '../fumblez/arena-match.mjs';
import {ARENA_SLOT_KEY} from '../arena-broadcast.mjs';
import {EXPECT_ACTIVE_KEY,EXPECT_PENDING_KEY,expectLedgerKey} from '../arena-expect.mjs';
// Read-only cutover status. Unrelated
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
