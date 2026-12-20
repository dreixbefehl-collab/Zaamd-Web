// Validate only client draft data. Entitlements come from the authenticated account.
import {makeBag} from './core.mjs';
import {validateDeck,starterDeck} from './pilot-deck.mjs';
export function validateBattleDraft(d,cards,allowed){
 if(!d||typeof d!=='object'||Array.isArray(d))return false;
 const keys=Object.keys(d).sort().join(',');
 if(!['counts,formCounts,machine,pilot','counts,defenseCount,formCounts,machine,pilot','counts,deck,formCounts,machine,pilot','counts,deck,defenseCount,formCounts,machine,pilot'].includes(keys))return false;
 if(!Array.isArray(allowed)||!allowed.includes(d.pilot)||!cards.pilots.some(p=>p.id===d.pilot)||!cards.machines.some(m=>m.name===d.machine))return false;
 if(d.defenseCount!==undefined&&(!Number.isInteger(d.defenseCount)||d.defenseCount<0||d.defenseCount>10))return false;
 try{makeBag(d.counts,()=>0);makeBag(d.formCounts,()=>0);if(Object.hasOwn(d,'deck')){if(!Array.isArray(d.deck)||d.deck.some(id=>!allowed.includes(id)))return false;validateDeck(cards,d.deck,allowed);}return true;}catch{return false;}
}
// Only call with a server-validated, persisted draft (or server-created CPU).
// This is not an authorization function: client-provided unlocked is rejected.
export function trustedDeckEntry(entry,cards){
 const deck=entry.deck??starterDeck(cards);
 return {...entry,deck:[...deck],unlocked:[...new Set([entry.pilot,...deck])]};
}
