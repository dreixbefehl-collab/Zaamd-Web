// Reproducible balance research only; no changes to cards or gameplay.
import {battle} from './combat.mjs';
const slow=[{machine:'guard',pilot:'gil'},{machine:'scholar',pilot:'inma'},{machine:'army',pilot:'oath'},{machine:'soldier',pilot:'jake'}];
const edge=[slow[1],slow[0],slow[2],slow[3]];
const noInma=slow.map((s,i)=>i===1?{...s,pilot:'bull'}:s);
const opponents={
 speed:[{machine:'general',pilot:'bull'},{machine:'emperor',pilot:'emperor-master'},{machine:'officer',pilot:'arts'},{machine:'soldier',pilot:'gil'}],
 balance:[{machine:'knight',pilot:'bull-master'},{machine:'king',pilot:'arkin-master'},{machine:'soldier',pilot:'gil'},{machine:'general',pilot:'jake'}],
 endurance:[{machine:'guard',pilot:'gil'},{machine:'scholar',pilot:'oath'},{machine:'guard',pilot:'emperor'},{machine:'army',pilot:'shield'}]
};
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
// Akane's exact nine-count allocations: each knight form uses a fixed dice count.
const knight=pilot=>({machine:'knight',pilot,forms:[4,2,3],formDice:[[0,0,9],[9,0,0],[0,9,0]]});
const scholar={machine:'scholar',pilot:'oath',dice:[2,3,4]};
const akane1=[knight('bull-master'),knight('inma'),scholar,{machine:'army',pilot:'gil',dice:[3,2,4]}];
const akane2=[{machine:'emperor',pilot:'emperor-master',dice:[4,3,2]},knight('bull-master'),knight('inma'),scholar];
const rows=[];
for(const [enemyName,enemy] of Object.entries(opponents))for(const [name,team] of Object.entries({center:slow,edge,noInma,akane1,akane2})){
 const stats={name,enemy:enemyName,matches:600,wins:0,losses:0,draws:0,rounds:0,lastObservedCharge:0,spent:0,extraMisses:0};
 for(let i=0;i<stats.matches;i++){
  // Equal number of matches on each side to reduce tie-order advantage.
  const side=i%2?'black':'white',random=rng((Math.imul(i+1,2654435761))>>>0);
  let round=0,charge=0,spent=0,miss=0;
  for(const frame of battle(side==='white'?team:enemy,side==='white'?enemy:team,random)){
   if(frame.kind==='duel'){round=frame.round;for(const e of frame.events){
    if(e.kind==='counter'&&e.card.startsWith(side)){if(e.count===0&&charge>0)spent++;charge=e.count;}
    if(e.kind==='miss'&&e.id.startsWith(side))miss++;
   }}
   if(frame.kind==='end'){if(frame.winner===side)stats.wins++;else if(frame.winner===null)stats.draws++;else stats.losses++;}
  }
  stats.rounds+=round;stats.lastObservedCharge+=charge;stats.spent+=spent;stats.extraMisses+=miss;
 }
 rows.push(stats);
}
console.log('INMA_BALANCE_REPORT '+JSON.stringify(rows));
