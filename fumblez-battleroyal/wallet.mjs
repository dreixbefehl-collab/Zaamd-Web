// New-version ownership is isolated from the legacy game. Only the authenticated
// account transaction may mutate the wallet. No client-provided balance or price.
import {chipFields,spendShopPrice,addChips} from '../player-account.mjs';
import {goldenPlayGift} from '../christmas-rewards.mjs';
import {victoryChips} from './session.mjs';
import {threePlayerVictoryChips} from './three-player-stages.mjs';
import {cards} from './cards-data.mjs';
import {creditGuestBattleRoyal} from './guest-service.mjs';
import {validateDeck,starterDeck} from './pilot-deck.mjs';
export const paidPilots=['kul-master','emperor-master','arkin-master','bull-master','inma'];
export function ownedBattleRoyalPilots(player){return paidPilots.filter(id=>Array.isArray(player.ownedBattleRoyalPilots)&&player.ownedBattleRoyalPilots.includes(id));}
export function allowedBattleRoyalPilots(player,cards){return cards.pilots.filter(p=>p.grade==='normal'||ownedBattleRoyalPilots(player).includes(p.id)).map(p=>p.id);}
const walletView=p=>({chips:chipFields(p).chips,owned:ownedBattleRoyalPilots(p),price:50});
const walletFail=(status,error)=>({status,body:{error}});
export async function battleRoyalShop(tx,playerKey,players,actor,input){
 const player=players.find(p=>p.id===actor?.id);
 if(!player)return walletFail(403,'forbidden');
 if(input?.mode==='deck-read'&&Object.keys(input).length===1){let deck;try{deck=validateDeck(cards,player.battleRoyalDeck??starterDeck(cards),ownedBattleRoyalPilots(player));}catch{deck=starterDeck(cards);}return {status:200,body:{deck}};}
 if(input?.mode==='deck-save'&&Object.keys(input).sort().join(',')==='deck,mode'){let deck;try{deck=validateDeck(cards,input.deck,ownedBattleRoyalPilots(player));}catch{return walletFail(400,'invalid_draft');}player.battleRoyalDeck=deck;await tx.put(playerKey,players);return {status:200,body:{deck:[...deck]}};}
 if(input?.mode==='read'&&Object.keys(input).length===1)return {status:200,body:walletView(player)};
 if(input?.mode!=='exchange'||Object.keys(input).length!==2||!paidPilots.includes(input.card))return walletFail(400,'invalid_card');
 if(ownedBattleRoyalPilots(player).includes(input.card))return {status:200,body:walletView(player)};
 const error=spendShopPrice(player,50,'CHIP');if(error)return walletFail(409,error);
 player.ownedBattleRoyalPilots=[...ownedBattleRoyalPilots(player),input.card];
 await tx.put(playerKey,players);return {status:200,body:walletView(player)};
}
// Caller persists match and account mutation in the SAME transaction.
// A receipt lives on the authoritative match; retries cannot pay again.
// Missing/deleted account gets a zero receipt, never a payment to someone else.
export async function settleBattleRoyalReward(tx,playerKey,match,now,mode,christmasEvent=false){
 if(match.reward)return match.reward;
 const b=match.state.battle;
 if(!b.winner||match.state.window||match.finishedAt===null||!b.ring.includes(b.winner))throw Error('unsettled_match');
 if(mode==='pvp'&&match.privateMatch)return match.reward={winner:b.winner,chips:0,mode,at:now};
 const amount=b.fastRules&&(mode==='pvp'||Number.isSafeInteger(match.stage))?threePlayerVictoryChips(mode,match.stage):victoryChips(mode,b.ring.length),players=await tx.get(playerKey)??[];
 const player=players.find(p=>p.id===b.winner);
 const eligible=player&&!b.players[b.winner].cpu;
 let credited=0;
 if(eligible){const before=chipFields(player).chips;addChips(player,amount,now);credited=chipFields(player).chips-before;}
 if(!player&&!b.players[b.winner].cpu)credited=await creditGuestBattleRoyal(tx,b.winner,amount,now);
 let changed=eligible;
 if(christmasEvent&&mode==='pvp'&&match.goldenParticipation){const g=match.goldenParticipation;match.goldenRewards={};for(const p of players){if(!Object.hasOwn(g.seen,p.id)||g.left[p.id]||!b.ring.includes(p.id)||b.players[p.id]?.cpu!==false)continue;const n=goldenPlayGift(p,'fumblez',match.createdAt,match.finishedAt);if(n){match.goldenRewards[p.id]=n;changed=true;}}}
 if(changed)await tx.put(playerKey,players);
 return match.reward={winner:b.winner,chips:credited,mode,at:now};
}
