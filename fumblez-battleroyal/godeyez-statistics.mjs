// Offline analysis of GodEyez frequency, counts actual showcase windows once.
import {cards} from './cards-data.mjs';
import {createMatch,advanceMatch} from './deck-play.mjs';
import {specialBossEntries,specialTrialBossDeck,challengeCpuEntries} from './three-player-stages.mjs';
import {starterDeck} from './pilot-deck.mjs';
const rngFor=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const modes=['early-one','early-three','inma-three'];
for(const mode of modes){
 const matches=[],n=120;
 for(let i=0;i<n;i++){
  const rng=rngFor((20270102+i)*971),stage=1+i%6;
  const machine=cards.machines[i%cards.machines.length].name;
  const pilot=['arts','jake','bull','ray','oath'][Math.floor(i/6)%5];
  const player={id:'a',machine,pilot,deck:starterDeck(cards),counts:[[3,3,3],[5,2,2],[2,5,2],[2,2,5]][Math.floor(i/30)%4],defenseCount:5};
  const entries=(mode==='inma-three'?specialBossEntries(player,cards,'inma',['inma','inma'],rng).map(p=>({...p,deck:specialTrialBossDeck(cards,p.pilot)})):challengeCpuEntries(player,cards,stage,rng)).map((p,j)=>({...p,cpu:true,special:mode==='early-one'&&j!==0?null:'GodEyez'}));
  const g=createMatch(entries,cards,0,rng,{opening:true,speedReroll:true,instantChoices:true,fastRules:true,survivalRules:true,specialTrial:true,skipBossDialogue:true});
  let count=0,now=0,seen=new Set();
  for(let step=0;g.window&&step<6000;step++){
   const w=g.window;now=w.deadline;if(!advanceMatch(g,now,rng))throw Error('stuck '+w.kind);
   const next=g.window;
   if(next?.kind==='god-eyes'&&next.showcase?.special==='GodEyez'&&!seen.has(next.id)){seen.add(next.id);count++;}
  }
  matches.push({count,now,finished:!g.window&&!!g.battle.winner});
 }
 const done=matches.filter(m=>m.finished),counts=done.map(m=>m.count).sort((a,b)=>a-b),sum=counts.reduce((a,b)=>a+b,0);
 console.log('GODEYEZ '+JSON.stringify({mode,finished:done.length,total:n,mean:sum/done.length,median:(counts[59]+counts[60])/2,max:counts.at(-1),zero:counts.filter(x=>x===0).length,fivePlus:counts.filter(x=>x>=5).length,tenPlus:counts.filter(x=>x>=10).length,meanSeconds:done.reduce((a,m)=>a+m.now,0)/done.length/1000,counts}));
}
