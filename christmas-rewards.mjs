// Seasonal gifts use server JST and never count toward competitive monthly earnings.
import {chipFields} from './player-account.mjs';
export const CHRISTMAS_START=Date.parse('2026-12-21T00:00:00+09:00');
export const CHRISTMAS_END=Date.parse('2027-01-01T00:00:00+09:00');
export const christmasActive=now=>now>=CHRISTMAS_START&&now<CHRISTMAS_END;
export function goldenTime(now){
 if(!christmasActive(now))return null;
 const jst=new Date(now+9*3600000),hour=jst.getUTCHours();
 if(hour<19||hour>=23)return null;
 const day=jst.toISOString().slice(0,10);
 return {day,game:jst.getUTCDate()%2?'fumblez':'zaamd'};
}
function gift(p,amount){const balance=chipFields(p).chips;if(!Number.isSafeInteger(balance+amount))return 0;p.chips=balance+amount;return amount}
export function registrationGift(p,now){if(!christmasActive(now)||p.christmasNew2026)return 0;const amount=gift(p,goldenTime(now)?45:15);if(amount)p.christmasNew2026=true;return amount}
export function firstGoldenGift(p,now){if(!goldenTime(now)||p.christmasFirstGolden2026)return 0;const amount=gift(p,5);if(amount)p.christmasFirstGolden2026=true;return amount}
export function christmasCompletionGift(p,now){if(!christmasActive(now)||p.christmasNew2026||p.christmasWatchedGift2026)return 0;const amount=gift(p,50);if(amount)p.christmasWatchedGift2026=true;return amount}
