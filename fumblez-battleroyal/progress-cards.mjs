import {CHALLENGE_RANK_KEY} from './ranking.mjs';
import {GUEST_KEY} from '../rear-line-guests.mjs';
import {ownedBattleRoyalPilots} from './wallet.mjs';
const pilots=[['arts','jake','ray'],[],['arkin'],['oath','gil'],['fan','bull'],['shield','sword'],['cannon','emperor']];
const machines=[['士'],[],['王'],['博','官','軍'],['将','騎'],['衛'],['帝']];
export const openingDeck=()=>[...Array(6).fill('arts'),...Array(6).fill('jake')];
export function availableCards(clear,paid=[]){
 return {machines:machines.slice(0,clear+1).flat(),pilots:[...pilots.slice(0,clear+1).flat(),...paid]};
}
export async function accessFor(tx,actor){
 const run=await tx.get('br:v1:cpu:'+actor.id);
 const finished=actor.guest?actor.brChallenge:(await tx.get(CHALLENGE_RANK_KEY))?.[actor.id];
 const clear=Math.max(actor.brStageClear??0,finished||run?.challenge?.finished?11:(run?.challenge?.stage??1)-1);
 return availableCards(clear,ownedBattleRoyalPilots(actor));
}
export async function rememberClear(tx,playerKey,id,stage){
 for(const key of [playerKey,GUEST_KEY]){
  const list=await tx.get(key)??[],p=list.find(x=>x.id===id);
  if(!p)continue;
  if(stage>(p.brStageClear??0)){p.brStageClear=stage;await tx.put(key,list);}
  return;
 }
}
