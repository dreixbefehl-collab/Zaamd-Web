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
// One renewed login gift after the Christmas skit correction; retain the original receipt.
export function firstGoldenGift(p,now){if(!goldenTime(now)||p.christmasFirstGolden2026V2)return 0;const amount=gift(p,5);if(amount){p.christmasFirstGolden2026=true;p.christmasFirstGolden2026V2=true}return amount}
export function christmasCompletionGift(p,now){if(!christmasActive(now)||p.christmasNew2026||p.christmasWatchedGift2026)return 0;const amount=gift(p,50);if(amount)p.christmasWatchedGift2026=true;return amount}

// Call only inside a trusted completed-match settlement transaction. Store each
// start date independently, so a delayed result cannot reopen a paid day.
export const GOLDEN_PLAY_MAX_MS=24*60*60*1000;
export function goldenPlayGift(p,game,startedAt,finishedAt){
 if(!p?.id||!Number.isSafeInteger(startedAt)||!Number.isSafeInteger(finishedAt)||finishedAt<startedAt||finishedAt-startedAt>GOLDEN_PLAY_MAX_MS)return 0;
 const window=goldenTime(startedAt);if(!window||window.game!==game)return 0;
 const days=Array.isArray(p.christmasPlayDays2026)?p.christmasPlayDays2026:[];
 if(days.includes(window.day))return 0;
 const amount=gift(p,5);if(amount){p.christmasPlayDays2026=[...days,window.day];if(game==='fumblez'){const notices=Array.isArray(p.christmasFumblezEarnedNoticeDays2026)?p.christmasFumblezEarnedNoticeDays2026:[];p.christmasFumblezEarnedNoticeDays2026=[...new Set([...notices,window.day])];}}return amount;
}
