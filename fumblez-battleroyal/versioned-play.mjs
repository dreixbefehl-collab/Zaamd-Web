// Preserve in-flight legacy matches. New deck drafts opt in to the deck engine.
import * as legacy from './play.mjs';
import * as deck from './deck-play.mjs';
import {trustedDeckEntry} from './server-deck-draft.mjs';
export const isDeckMatch=g=>g?.rulesVersion===2;
const engine=g=>isDeckMatch(g)?deck:legacy;
export function createMatch(entries,cards,now,rng=Math.random,options={}){
 if(!entries.some(e=>Array.isArray(e.deck)))return legacy.createMatch(entries,cards,now,rng,options);
 const g=deck.createMatch(entries.map(e=>trustedDeckEntry(e,cards)),cards,now,rng,options);
 g.rulesVersion=2;return g;
}
export function advanceMatch(g,...args){return engine(g).advanceMatch(g,...args);}
export function choose(g,...args){return engine(g).choose(g,...args);}
export function publicMatch(g,...args){return {...engine(g).publicMatch(g,...args),rulesVersion:isDeckMatch(g)?2:1,...(isDeckMatch(g)&&g.unifiedCombat===true?{unifiedCombat:true}:{})};}
export const createCpuRun=legacy.createCpuRun,nextCpuRun=legacy.nextCpuRun;
export function cpuEntries(size,player,cards,rng=Math.random,{stage=null}={}){if(stage!==null&&Array.isArray(player.deck))return deck.stagedCpuEntries(player,cards,stage,rng);return (Array.isArray(player.deck)?deck:legacy).cpuEntries(size,player,cards,rng);}
