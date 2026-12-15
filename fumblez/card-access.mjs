import {ALL_PILOTS,LOCKED_PILOTS,PATCHES,PATCH_LIMIT,PATCH_FREE} from './engine.mjs?v=20261215-r42';
export function ownedCards(player){return LOCKED_PILOTS.filter(id=>Array.isArray(player?.ownedFumblezCards)&&player.ownedFumblezCards.includes(id));}
export function allowedPlayerPilots(player){const owned=ownedCards(player);return ALL_PILOTS.filter(id=>!LOCKED_PILOTS.includes(id)||owned.includes(id));}

// Standalone CPU opponents never use cosmetic variants; Kur requires the human owner's unlock.
export function allowedCpuPilots(player,rulesVersion=12){if(rulesVersion>=13)return ALL_PILOTS.slice();return ALL_PILOTS.filter(id=>!LOCKED_PILOTS.includes(id)||id==='kur'&&ownedCards(player).includes('kur'));}

export function ownedPatches(player){
 const raw=player?.ownedFumblezPatches;
 return Object.fromEntries(Object.keys(PATCHES).map(id=>[id,Number.isSafeInteger(raw?.[id])?Math.max(0,Math.min(PATCH_LIMIT,raw[id])):0]));
}
export function freePatchesRemaining(player){
 const n=player?.fumblezFreePatchesUsed;
 return n===undefined?PATCH_FREE:Number.isSafeInteger(n)?Math.max(0,PATCH_FREE-Math.max(0,n)):0;
}
