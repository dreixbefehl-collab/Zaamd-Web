import {ALL_PILOTS,LOCKED_PILOTS} from './engine.mjs?v=20261211-r21';
export function ownedCards(player){return LOCKED_PILOTS.filter(id=>Array.isArray(player?.ownedFumblezCards)&&player.ownedFumblezCards.includes(id));}
export function allowedPlayerPilots(player){const owned=ownedCards(player);return ALL_PILOTS.filter(id=>!LOCKED_PILOTS.includes(id)||owned.includes(id));}

// Standalone CPU opponents never use cosmetic variants; Kur requires the human owner's unlock.
export function allowedCpuPilots(player){return ALL_PILOTS.filter(id=>!LOCKED_PILOTS.includes(id)||id==='kur'&&ownedCards(player).includes('kur'));}
