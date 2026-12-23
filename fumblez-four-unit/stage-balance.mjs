// Candidate research: actual stage configurations, player always white as in the UI.
// No changes to battle rules, rewards, player data or enemy settings.
import {battle} from './combat.mjs';
import {stageEnemy} from './stages.mjs';
const knight=pilot=>({machine:'knight',pilot,forms:[4,2,3],formDice:[[0,0,9],[9,0,0],[0,9,0]]});
const scholar={machine:'scholar',pilot:'oath',dice:[2,3,4]};
const teams={
 akane1:[knight('bull-master'),knight('inma'),scholar,{machine:'army',pilot:'gil',dice:[3,2,4]}],
 akane2:[{machine:'emperor',pilot:'emperor-master',dice:[4,3,2]},knight('bull-master'),knight('inma'),scholar],
 starter:[{machine:'knight',pilot:'bull'},{machine:'soldier',pilot:'jake'},{machine:'guard',pilot:'gil'},{machine:'general',pilot:'oath'}]
};
const random=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const rows=[];
for(const [name,team] of Object.entries(teams))for(let stage=1;stage<=8;stage++){
 let wins=0,draws=0,rounds=0;
 for(let i=0;i<600;i++){
  const rng=random((Math.imul(i+1,2654435761)^Math.imul(stage,2246822519))>>>0);
  const enemy=stageEnemy(stage,()=>{throw Error('unexpected random stage');},rng);
  let round=0;
  for(const frame of battle(team,enemy,rng)){
   if(frame.kind==='duel')round=frame.round;
   if(frame.kind==='end'){if(frame.winner==='white')wins++;else if(frame.winner===null)draws++;}
  }
  rounds+=round;
 }
 rows.push({name,stage,matches:600,wins,draws,rounds});
}
console.log('STAGE_BALANCE_REPORT '+JSON.stringify(rows));
