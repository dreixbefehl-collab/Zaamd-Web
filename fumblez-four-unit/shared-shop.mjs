// Both modes use the established account shop. Never cache ownership locally.
import {pilotCatalog} from './card-catalog.mjs';
export const paidCards=Object.freeze(Object.keys(pilotCatalog).filter(id=>pilotCatalog[id].chipPrice>0));
export async function readSharedWallet(fetcher=fetch){
 return requestWallet({mode:'read'},fetcher);
}
export async function exchangeSharedCard(id,fetcher=fetch){
 if(!paidCards.includes(id))throw Error('invalid_card');
 return requestWallet({mode:'exchange',card:id},fetcher);
}
async function requestWallet(input,fetcher){
 const response=await fetcher('/battleroyal-api',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'shop',input}),signal:AbortSignal.timeout(8000)});
 const body=await response.json();
 if(!response.ok)throw Error(body.error??'wallet_unavailable');
 if(!Array.isArray(body.owned)||!Number.isSafeInteger(body.chips)||body.chips<0||body.price!==50)throw Error('invalid_wallet');
 return {owned:paidCards.filter(id=>body.owned.includes(id)),chips:body.chips,price:body.price};
}
