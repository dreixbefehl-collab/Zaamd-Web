// Private, read-only projection of the two prediction ledgers for the Arena lobby.
import {EXPECT_ACTIVE_KEY,EXPECT_FINISH_KEY,EXPECT_FINISH_LIMIT,expectLatestKey,expectLedgerKey,ownExpectReceipt,expectWallet} from './arena-expect.mjs';
import {predictionReadRequest} from './fumblez-battleroyal/prediction.mjs';
const valid=id=>typeof id==='string'&&/^[0-9a-f-]{36}$/.test(id);
const own=(s,id)=>!!s?.entries&&Object.hasOwn(s.entries,id)&&!!s.entries[id]?.stake&&!s.deletedAccounts?.includes(id)&&s.kind!=='FUMBLEZ';
export async function latestArenaReceipts(tx,actor,now){
 const latest=await tx.get(expectLatestKey(actor.id)),active=await tx.get(EXPECT_ACTIVE_KEY);
 let state=valid(latest)?await tx.get(expectLedgerKey(latest)):null;
 if(!own(state,actor.id))state=null;
 if(own(active,actor.id)&&(!state||active.startedAt>=state.startedAt))state=active;
 // Bounded legacy fallback: old accounts had no per-player latest pointer.
 if(!state&&!valid(latest)){
  const history=await tx.get(EXPECT_FINISH_KEY)??[];
  for(const item of history.slice(-EXPECT_FINISH_LIMIT).reverse()){
   if(!valid(item?.id))continue;
   const candidate=await tx.get(expectLedgerKey(item.id));if(own(candidate,actor.id)){state=candidate;break;}
  }
 }
 const br=await predictionReadRequest(tx,actor,{mode:'read'},now);
 return {zaamd:ownExpectReceipt(state,actor,now),battleroyal:br.body.receipt??{accepted:false},wallet:expectWallet(actor,now)};
}
