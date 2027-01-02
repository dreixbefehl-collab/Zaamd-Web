// Offline only. Mirrors the all-special CPU boss construction, no account or wallet.
import {cards} from './cards-data.mjs';
import {createMatch,advanceMatch} from './deck-play.mjs';
import {specialBossEntries,specialTrialBossDeck,specialTrialBossMachine,SPECIAL_BOSS_PILOTS} from './three-player-stages.mjs';
import {SPECIAL_PILOTS} from './deck-battle.mjs';
const skill=Object.fromEntries(Object.entries(SPECIAL_PILOTS).map(([s,p])=>[p,s]));
const rngFor=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const mode=process.argv[3]??'baseline';
const variants={
 baseline:{},
 'inma-gil':{inma:['arts','jake','gil']},
 'emperor-burn':{'emperor-master':['kul-master','cannon','shield']},
 'both':{inma:['arts','jake','gil'],'emperor-master':['kul-master','cannon','shield']},
 'both-tactics':{inma:['arts','jake','gil'],'emperor-master':['kul-master','cannon','shield']},
 'inma-sword':{inma:['arts','bull-master','sword']},
 'inma-cannon':{inma:['arts','bull-master','cannon']},
 'inma-fan':{inma:['arts','bull-master','fan']},
 'emperor-sword':{'emperor-master':['kul-master','oath','sword']},
 'emperor-cannon':{'emperor-master':['kul-master','oath','cannon']},
 'emperor-clean':{'emperor-master':['oath','sword','cannon']}
};
if(!Object.hasOwn(variants,mode))throw Error('invalid variant');
const deckFor=pilot=>variants[mode][pilot]?.flatMap(id=>Array(4).fill(id))??specialTrialBossDeck(cards,pilot);
const all=SPECIAL_BOSS_PILOTS,summary=Object.fromEntries(all.map(p=>[p,{skill:skill[p],games:0,wins:0,unfinished:0,activations:0,gamesActivated:0,rounds:0,durationMs:0,machines:{}}])),groups=[];
const repeats=Number(process.argv[2]??5);
let seed=20270102,total=0,finished=0;
for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++)for(let k=j+1;k<all.length;k++){
 const set=[all[i],all[j],all[k]],wins=Object.fromEntries(set.map(p=>[p,0]));let incomplete=0;
 const orders=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
 for(const order of orders)for(let n=0;n<repeats;n++){
  const ps=order.map(o=>set[o]),rng=rngFor(++seed*971);
  // Keep hypothetical AI forecast randomness separate from real rolls; offline only.
  Math.random=rngFor(seed*7919);
  const entries=specialBossEntries({id:'a'},cards,ps[0],ps.slice(1),rng).map((p,i)=>({...p,id:'p'+i,cpu:true,deck:deckFor(p.pilot),machine:specialTrialBossMachine(p.pilot,p.machine,rng),special:skill[p.pilot]}));
  const g=createMatch(entries,cards,0,rng,{opening:true,speedReroll:true,instantChoices:true,fastRules:true,survivalRules:true,specialTrial:true,skipBossDialogue:true});
  if(mode==='both-tactics')g.battle.offlineInmaGilTactics=true;
  const count=Object.fromEntries(entries.map(p=>[p.id,0]));let now=0,lastEvents=null;
  for(let n=0;g.window&&n<6000;n++){
   const w=g.window;now=w.deadline;if(!advanceMatch(g,now,rng))throw Error('stuck '+w.kind);
   if(g.battle.events!==lastEvents&&['duel','speed-reroll'].includes(w.kind)){
    for(const e of g.battle.events)if((e.kind==='god-eyes'||e.kind==='special-revive')&&e.special&&Object.hasOwn(count,e.id))count[e.id]++;
   }
   lastEvents=g.battle.events;
  }
  total++;const winner=g.window?null:g.battle.winner;if(winner){finished++;wins[entries.find(p=>p.id===winner).pilot]++;}else incomplete++;
  for(const p of entries){const a=summary[p.pilot],m=a.machines[p.machine]??={games:0,wins:0,unfinished:0};a.games++;m.games++;a.activations+=count[p.id];a.gamesActivated+=Number(count[p.id]>0);if(!winner){a.unfinished++;m.unfinished++;}else{a.wins+=Number(winner===p.id);m.wins+=Number(winner===p.id);a.rounds+=g.battle.round;a.durationMs+=now;}}
 }
 groups.push({set,games:orders.length*repeats,uncompleted:incomplete,wins});
 console.log('GROUP '+JSON.stringify(groups.at(-1)));
}
console.log('SUMMARY '+JSON.stringify({mode,total,finished,summary,groups}));
