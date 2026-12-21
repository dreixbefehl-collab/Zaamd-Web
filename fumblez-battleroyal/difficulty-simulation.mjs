// Offline comparison only. No wallet, real accounts, network or deployment.
import {cards} from './cards-data.mjs';
import {createMatch,cpuEntries,advanceMatch} from './deck-play.mjs';
function random(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
const results=[];
for(const size of [2,3,4,5,6]){
 for(const level of ['NORMAL','HARD','GAMER']){
  let won=0,finished=0,rounds=0,rerolls=0,kept=0,maxRounds=0;
  for(let seed=1;seed<=24;seed++){
   const rng=random(seed*971+size*313),machine=cards.machines[(seed-1)%cards.machines.length].name;
   const entries=cpuEntries(size,{id:'me',machine,pilot:'bull',defenseCount:5,counts:[3,3,3],formCounts:[3,3,3]},cards,rng);
   const g=createMatch(entries,cards,0,rng,{speedReroll:true,instantChoices:true,cpuDifficulty:level});
   for(let n=0;g.window&&n<4000;n++){
    const w=g.window;if(w.kind==='speed-reroll'){const actor=g.battle.pending.eligible;if(w.fixed[actor]?.reroll&&w.fixed[actor].reroll!=='keep')rerolls++;else kept++;}
    if(!advanceMatch(g,w.deadline,rng))throw Error('stuck '+w.kind);
   }
   if(g.battle.winner&&!g.window){finished++;if(g.battle.winner==='me')won++;rounds+=g.battle.round;maxRounds=Math.max(maxRounds,g.battle.round);}
  }
  results.push({size,level,won,finished,meanRounds:finished?Math.round(rounds/finished):null,maxRounds,rerolls,kept});
 }
}
console.log(JSON.stringify(results,null,2));
if(results.some(x=>x.finished!==24))throw Error('match completion needs investigation');
