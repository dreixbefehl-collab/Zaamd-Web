import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import * as api from './deck-play.mjs';
import {starterDeck} from './pilot-deck.mjs';
const cards=JSON.parse(readFileSync(new URL('./cards.json',import.meta.url),'utf8'));
test('2 to 6 player deck preview match completion and serialization',()=>{
 let seed=171;const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let size=2;size<=6;size++){
  const entry={id:'me',machine:'騎',pilot:'bull-master',deck:starterDeck(cards),unlocked:cards.pilots.filter(c=>c.chipPrice>0).map(c=>c.id)};
  let g=api.createMatch(api.cpuEntries(size,entry,cards,rng),cards,0,rng,{opening:true}),guard=0;
  while(g.window&&guard++<2500){
   const w=g.window,now=w.openedAt+(w.attentionMs??0);
   for(const [field,values] of Object.entries(w.options.me??{})){
    const v=field==='subs'?values.slice(-2):field==='attack'?(values.length>1&&rng()<.30?values[1]:'machine'):values[Math.floor(rng()*values.length)];
    api.choose(g,'me',w.id,field,v,now);
   }
   assert.equal(api.advanceMatch(g,g.window.deadline,rng),true);
   const snap=api.publicMatch(g,'me');assert.ok(Object.values(snap.players).every(p=>!('drawPile' in p.deck)));
   if(guard%17===0)g=JSON.parse(JSON.stringify(g));
  }
  assert.ok(g.battle.winner,'match must finish: '+size);
 }
});
