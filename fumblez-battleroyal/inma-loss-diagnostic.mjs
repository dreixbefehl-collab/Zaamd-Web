import {cards} from './cards-data.mjs';
import {createMatch,advanceMatch} from './deck-play.mjs';
import {specialBossEntries,specialTrialBossDeck,specialTrialBossMachine,SPECIAL_BOSS_PILOTS} from './three-player-stages.mjs';
import {SPECIAL_PILOTS} from './deck-battle.mjs';
import {normalWinner,diceCountWinner} from './dice.mjs';
const skills=Object.fromEntries(Object.entries(SPECIAL_PILOTS).map(([s,p])=>[p,s]));
const rngFor=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const opponents=SPECIAL_BOSS_PILOTS.filter(p=>p!=='inma'),results={matches:0,finished:0,wins:0,rolls:0,rawLosses:0,unrescuable:0,unrescuableCount:0,eligibleByDice:0,actualSpecial:0,eliminations:0,eliminationCountLoss:0,eliminationFumble:0,eliminationOther:0,unknownElimination:0};
let seed=20270102;
for(let i=0;i<opponents.length;i++)for(let j=i+1;j<opponents.length;j++)for(let seat=0;seat<3;seat++)for(let n=0;n<10;n++){
 const ps=[opponents[i],opponents[j]];ps.splice(seat,0,'inma');const rng=rngFor(++seed*971);
 const es=specialBossEntries({id:'a'},cards,ps[0],ps.slice(1),rng).map((p,i)=>({...p,id:'p'+i,cpu:true,deck:specialTrialBossDeck(cards,p.pilot),machine:specialTrialBossMachine(p.pilot,p.machine,rng),special:skills[p.pilot]}));
 const id=es[seat].id,g=createMatch(es,cards,0,rng,{opening:true,speedReroll:true,instantChoices:true,fastRules:true,survivalRules:true,specialTrial:true,skipBossDialogue:true});
 let lastEvents=null;
 for(let k=0;g.window&&k<6000;k++){
  const w=g.window,alive=g.battle.players[id].hp>0;if(!advanceMatch(g,w.deadline,rng))throw Error('stuck');
  const events=g.battle.events;
  if(events!==lastEvents&&['duel','speed-reroll'].includes(w.kind)){
   const roll=events.find(e=>e.kind==='normal-roll'&&(e.turn===id||e.target===id));
   if(roll&&alive){
    const own=roll.turn===id?roll.turnFaces:roll.targetFaces,opp=roll.turn===id?roll.targetFaces:roll.turnFaces;
    results.rolls++;if(normalWinner(own,opp)==='b'){
     results.rawLosses++;
     if(normalWinner(own.map(()=>1),opp)==='b'){results.unrescuable++;if(diceCountWinner(own.length,opp.length)==='b')results.unrescuableCount++;}
     else results.eligibleByDice++;
    }
    if(events.some(e=>e.kind==='god-eyes'&&e.id===id&&e.special==='GodEyez'))results.actualSpecial++;
    if(g.battle.players[id].hp<=0){
     results.eliminations++;
     const last=events.filter(e=>e.kind==='normal-roll').at(-1)??roll;
     const a=last.turn===id?last.turnFaces:last.targetFaces,b=last.turn===id?last.targetFaces:last.turnFaces;
     if(events.some(e=>e.kind==='damage'&&e.id===id&&e.reason==='normal-self')&& !events.some(e=>e.kind==='damage'&&e.id===id&&e.reason==='attack'))results.eliminationFumble++;
     else if(normalWinner(a,b)==='b'&&diceCountWinner(a.length,b.length)==='b'&&!a.includes(6)&&!b.includes(6))results.eliminationCountLoss++;
     else results.eliminationOther++;
    }
   }else if(alive&&g.battle.players[id].hp<=0)results.unknownElimination++;
  }
  lastEvents=events;
 }
 results.matches++;if(!g.window&&g.battle.winner){results.finished++;results.wins+=Number(g.battle.winner===id);}
}
console.log('INMA_DIAGNOSTIC '+JSON.stringify(results));
