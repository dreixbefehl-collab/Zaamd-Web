import {ownedSpecials} from './special-info.mjs';
// Guest entitlements are server-authoritative, separate from registered CHIP wallets.
import {GUEST_KEY,activeGuests,guestActor} from '../rear-line-guests.mjs';
import {addChips} from '../player-account.mjs';
import {recordCpuBest,recordChallengeBest} from './ranking.mjs';
import {validateDeck,starterDeck} from './pilot-deck.mjs';
import {recordedGilMachines} from './progress-cards.mjs';
import {cards} from './cards-data.mjs';
const pending=g=>Number.isSafeInteger(g?.brPending)&&g.brPending>=0?g.brPending:0;
export const guestProfiles=async(tx,now)=>activeGuests(await tx.get(GUEST_KEY),now);
const eligible=(list,id,now)=>activeGuests(list,now).find(g=>g.id===id&&g.brTransferred!==true);
export async function creditGuestBattleRoyal(tx,id,amount,now,{guide=false,best=0,challenge=null}={}){
 const list=await tx.get(GUEST_KEY)??[],g=eligible(list,id,now);
 if(!g||guide&&g.battleRoyalGuideCompletedV1)return 0;
 if(!Number.isSafeInteger(amount)||amount<0)return 0;
 const before=pending(g);g.brPending=Math.min(Number.MAX_SAFE_INTEGER,before+amount);
 if(guide)g.battleRoyalGuideCompletedV1=true;
 if(Number.isSafeInteger(best)&&best>0)g.brBest=Math.max(g.brBest??0,best);
 if(Number.isSafeInteger(challenge)&&challenge>=0&&(!g.brChallenge||challenge<g.brChallenge.continues))g.brChallenge={continues:challenge,completedAt:now};
 g.lastActive=now;await tx.put(GUEST_KEY,list);return g.brPending-before;
}
export async function guestBattleRoyalShop(tx,actor,input,now){
 const list=await tx.get(GUEST_KEY)??[],g=activeGuests(list,now).find(x=>x.id===actor.id);
 if(!g)return {status:401,body:{error:'invalid_credential'}};
 const ok=body=>({status:200,body}),bad=error=>({status:409,body:{error}});
 if(input.mode==='read'&&Object.keys(input).length===1)return ok({self:g.id,guest:true,chips:0,pendingChips:g.brTransferred?0:pending(g),owned:[],price:50});
 if(input.mode==='deck-read'&&Object.keys(input).length===1){let deck;try{deck=validateDeck(cards,g.battleRoyalDeck??starterDeck(cards),[]);}catch{deck=starterDeck(cards);}return ok({deck});}
 if(input.mode==='deck-save'&&Object.keys(input).sort().join(',')==='deck,mode'){let deck;try{deck=validateDeck(cards,input.deck,[]);}catch{return bad('invalid_draft');}g.battleRoyalDeck=deck;await tx.put(GUEST_KEY,list);return ok({deck});}
 return bad('registration_required');
}
export async function transferBattleRoyalGuest(tx,p,token,now){
 const list=await tx.get(GUEST_KEY)??[],g=await guestActor(list,token,now);
 if(!g||g.brTransferred)return 0;
 const amount=pending(g);
 if(amount)addChips(p,amount,now);
 if(g.battleRoyalGuideCompletedV1)p.battleRoyalGuideCompletedV1=true;
 if(g.brPrologueSeenV1)p.brPrologueSeenV1=true;
 if(Number.isSafeInteger(g.brStageClear))p.brStageClear=Math.max(p.brStageClear??0,g.brStageClear);
 if(g.brGilMachines)p.brGilMachines=recordedGilMachines([...recordedGilMachines(p.brGilMachines),...recordedGilMachines(g.brGilMachines)]);
 if(g.brSpecials)p.brSpecials=ownedSpecials([...ownedSpecials(p.brSpecials),...ownedSpecials(g.brSpecials)]);
 if(g.brBossPlay===true)p.brBossPlay=true;
 if(g.brChallenge)await recordChallengeBest(tx,p.id,g.brChallenge.continues,g.brChallenge.completedAt);
 if(g.brBest>0)await recordCpuBest(tx,p.id,g.brBest,now);
 if(Array.isArray(g.battleRoyalDeck))try{p.battleRoyalDeck=validateDeck(cards,g.battleRoyalDeck,[]);}catch{}
 g.brTransferred=true;g.brPending=0;await tx.put(GUEST_KEY,list);return amount;
}
