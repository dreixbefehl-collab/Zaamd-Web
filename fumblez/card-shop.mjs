// Account-owned pilot unlocks. Kept separate from profile icon ownership.
import {ALL_PILOTS,LOCKED_PILOTS} from './engine.mjs';
import {chipFields} from '../player-account.mjs';
export const CARD_PRICE=100;
export function ownedCards(player){
 return LOCKED_PILOTS.filter(id=>Array.isArray(player?.ownedFumblezCards)&&player.ownedFumblezCards.includes(id));
}
export function allowedPlayerPilots(player){
 const owned=ownedCards(player);
 return ALL_PILOTS.filter(id=>!LOCKED_PILOTS.includes(id)||owned.includes(id));
}
export function cardWallet(player){return {chips:chipFields(player??{}).chips,owned:ownedCards(player),price:CARD_PRICE};}
// Call only inside the account storage transaction, never using client balance.
export async function cardShopRequest(tx,playerKey,players,actor,input){
 const fail=(status,error)=>({status,body:{error}}),ok=p=>({status:200,body:cardWallet(p)});
 if(!actor)return fail(403,'forbidden');
 const player=players.find(p=>p.id===actor.id);if(!player)return fail(403,'forbidden');
 if(!input||!['read','exchange'].includes(input.mode))return fail(400,'invalid_input');
 const keys=input.mode==='read'?['action','mode']:['action','mode','card'];
 if(Object.keys(input).length!==keys.length||keys.some(k=>!Object.hasOwn(input,k)))return fail(400,'invalid_input');
 if(input.mode==='read')return ok(player);
 if(!LOCKED_PILOTS.includes(input.card))return fail(400,'invalid_card');
 const wallet=cardWallet(player);
 if(wallet.owned.includes(input.card))return ok(player);
 if(wallet.chips<CARD_PRICE)return fail(409,'insufficient_chips');
 player.chips=wallet.chips-CARD_PRICE;
 player.ownedFumblezCards=[...wallet.owned,input.card];
 await tx.put(playerKey,players);
 return ok(player);
}
