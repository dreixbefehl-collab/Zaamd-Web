import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cards} from './cards-data.mjs';
import {createMatch,advanceMatch} from './deck-play.mjs';
import {SPECIAL_BOSS_PILOTS,specialBossEntries,specialTrialBossDeck,specialTrialBossMachine} from './three-player-stages.mjs';
import {SPECIAL_PILOTS} from './deck-battle.mjs';
function random(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
test('final tactical trial: all ten distinct boss triples finish with a single survivor',()=>{
 const summaries=[];
 const names=SPECIAL_BOSS_PILOTS;
 for(let a=0;a<names.length-2;a++)for(let b=a+1;b<names.length-1;b++)for(let c=b+1;c<names.length;c++){
  const pilots=[names[a],names[b],names[c]],rng=random(27101+100*a+10*b+c);
  const entries=specialBossEntries({id:'me'},cards,pilots[0],pilots.slice(1),rng).map(e=>({...e,cpu:true,boss:true,special:Object.keys(SPECIAL_PILOTS).find(k=>SPECIAL_PILOTS[k]===e.pilot),deck:specialTrialBossDeck(cards,e.pilot),machine:specialTrialBossMachine(e.pilot,e.machine,rng)}));
  const g=createMatch(entries,cards,0,rng,{opening:true,speedReroll:true,instantChoices:true,fastRules:true,survivalRules:true,specialTrial:true,adaptiveBossTrial:true,tacticalBossTrial:true,skipBossDialogue:true});
  let rerolls=0,ownSix=0,windows=0;
  for(;g.window&&windows<10000;windows++){
   const w=g.window;
   if(w.kind==='speed-reroll'){const p=g.battle.pending,choice=w.fixed[p.eligible]?.reroll;if(choice&&choice!=='keep')rerolls++;if(choice===p.eligible&&p.faces[p.eligible].includes(6))ownSix++;}
   assert.equal(advanceMatch(g,w.deadline,rng),true,'stuck '+w.kind+' '+pilots.join('/'));
   for(const e of entries)if(e.pilot==='emperor-master')assert.ok((g.battle.players[e.id].spTurns??0)<=2,'red emperor spent final SP');
  }
  assert.ok(g.battle.winner&&!g.window,'unresolved '+pilots.join('/'));
  assert.equal(Object.values(g.battle.players).filter(p=>p.hp>0).length,1);
  summaries.push({pilots,winner:entries.find(e=>e.id===g.battle.winner).pilot,rounds:g.battle.round,rerolls,ownSix,windows});
 }
 console.log('FINAL_BOSS_TRIAL '+JSON.stringify(summaries));
 assert.equal(summaries.length,10);
});
