// Account-owned pilot unlocks. Kept separate from profile icon ownership.
import {LOCKED_PILOTS,patchIds,PATCH_PRICE,PATCH_LIMIT,PATCH_FREE} from './engine.mjs';
import {ownedCards,ownedPatches,freePatchesRemaining} from './card-access.mjs';
import {chipFields,expectBalance,spendShopPrice,validShopCurrency} from '../player-account.mjs';
export const CARD_PRICE=100;
export const cardPrice=rulesVersion=>rulesVersion>=13?50:CARD_PRICE;
const pay=(player,price,currency,rulesVersion)=>{if(rulesVersion<13||currency!=='EXPECT')return spendShopPrice(player,price,currency);const balance=expectBalance(player),cost=25;if(balance<cost)return 'insufficient_expect';player.expect=balance-cost;return null;};
export function cardWallet(player,{patches=false,rulesVersion=5}={}){return {chips:chipFields(player??{}).chips,expect:expectBalance(player),owned:ownedCards(player),price:cardPrice(rulesVersion),...(rulesVersion>=13?{expectPrice:25,patchExpectPrice:25}:{}),...(patches?{patches:Object.fromEntries(patchIds(rulesVersion).map(id=>[id,ownedPatches(player)[id]])),patchPrice:PATCH_PRICE,freePatches:freePatchesRemaining(player)}:{})};}
// Call only inside the account storage transaction, never using client balance.
export async function cardShopRequest(tx,playerKey,players,actor,input,{patches=false,rulesVersion=5}={}){
 const fail=(status,error)=>({status,body:{error}}),ok=p=>({status:200,body:cardWallet(p,{patches,rulesVersion})});
 if(!actor)return fail(403,'forbidden');
 const player=players.find(p=>p.id===actor.id);if(!player)return fail(403,'forbidden');
 if(!input||!['read','exchange',...(patches?['patch-exchange']:[])].includes(input.mode))return fail(400,'invalid_input');
 if(rulesVersion>=13&&input.mode!=='read'&&input.clientRulesVersion!==13)return fail(409,'upgrade_required');
 const keys=input.mode==='read'?['action','mode']:input.mode==='patch-exchange'?['action','mode','card','expectedCount','free']:['action','mode','card'];
 if(Object.hasOwn(input,'clientRulesVersion')&&input.mode!=='read')keys.push('clientRulesVersion');
 if(Object.hasOwn(input,'currency')&&input.mode!=='read')keys.push('currency');
 if(Object.keys(input).length!==keys.length||keys.some(k=>!Object.hasOwn(input,k)))return fail(400,'invalid_input');
 const currency=Object.hasOwn(input,'currency')?input.currency:'CHIP';if(!validShopCurrency(currency))return fail(400,'invalid_currency');
 if(input.mode==='read')return ok(player);
 if(input.mode==='patch-exchange'){
  if(typeof input.card!=='string'||!patchIds(rulesVersion).includes(input.card)||!Number.isSafeInteger(input.expectedCount)||input.expectedCount<0||input.expectedCount>=PATCH_LIMIT||typeof input.free!=='boolean')return fail(400,'invalid_patch');
  const wallet=cardWallet(player,{patches:true,rulesVersion}),count=wallet.patches[input.card];
  if(count!==input.expectedCount)return count>input.expectedCount?ok(player):fail(409,'wallet_changed');
  if(count>=PATCH_LIMIT)return fail(409,'patch_limit');
  if(input.free){if(wallet.freePatches<=0)return fail(409,'free_patches_used');player.fumblezFreePatchesUsed=PATCH_FREE-wallet.freePatches+1;}
  else{if(wallet.freePatches>0)return fail(409,'use_free_patches_first');const error=pay(player,PATCH_PRICE,currency,rulesVersion);if(error)return fail(409,error);}
  player.ownedFumblezPatches={...ownedPatches(player),[input.card]:count+1};
  await tx.put(playerKey,players);return ok(player);
 }
 if(!LOCKED_PILOTS.includes(input.card))return fail(400,'invalid_card');
 const wallet=cardWallet(player);
 if(wallet.owned.includes(input.card))return ok(player);
 const error=pay(player,cardPrice(rulesVersion),currency,rulesVersion);if(error)return fail(409,error);
 player.ownedFumblezCards=[...wallet.owned,input.card];
 await tx.put(playerKey,players);
 return ok(player);
}
