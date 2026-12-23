// Candidate registration bridge. Save only server-issued completed receipts.
// Tokens are bearer credentials: never include them in URLs or notices.
export const GUIDE_RECEIPT_KEYS=Object.freeze({guestGuideToken:'zaamd.guest.guide.four.v1',guestBrGuideToken:'zaamd.guest.guide.br.v1'});
export function readGuideTokens(storage,keys){
 const out={};
 for(const [field,key] of Object.entries(keys)){try{const t=storage.getItem(key);if(typeof t==='string'&&/^[a-f0-9]{64}$/.test(t))out[field]=t}catch{}}
 return out;
}
export function saveGuideToken(storage,key,receipt){
 if(receipt?.pending!==15||typeof receipt.token!=='string'||!/^[a-f0-9]{64}$/.test(receipt.token))return false;
 try{const old=storage.getItem(key);if(old&&old!==receipt.token)return false;storage.setItem(key,receipt.token);return true}catch{return false}
}
export function consumeGuideTokens(storage,keys,sent,response){
 let awarded=0;
 for(const [field,result] of [['guestGuideToken','guestGuideReward'],['guestBrGuideToken','guestBrGuideReward']]){
  const amount=response?.[result]?.awarded;if(!sent[field]||!Number.isSafeInteger(amount)||amount<15)continue;
  awarded+=amount;
  try{if(storage.getItem(keys[field])===sent[field])storage.removeItem(keys[field]);}catch{}
 }
 return awarded;
}
