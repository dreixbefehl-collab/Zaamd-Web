import {validateDeck} from './pilot-deck.mjs';
import {challengeStage} from './eleven-stage-challenge.mjs';
// Original-layout candidate: reuse the already agreed stage schedule only.
// Ordinary CPU decks keep the two-per-name limit.
export function cpuStageInfo(stage){
 if(!Number.isSafeInteger(stage)||stage<1)throw Error('invalid_stage');
 const phase=(stage-1)%20+1;
 return {stage,phase,boss:phase>=7&&phase<=11,random:phase>=12};
}
const featured={4:'arkin',5:'bull',6:'emperor',7:'inma',8:'kul-master',9:'arkin-master',10:'bull-master',11:'emperor-master'};
const crewA=new Set(['arkin','arkin-master','ray','arts','jake']),crewB=new Set(['emperor','emperor-master','cannon','sword','shield']);
const machineFor={arkin:'王','arkin-master':'王',ray:'士',arts:'士',jake:'士',emperor:'帝','emperor-master':'帝',cannon:'衛',sword:'衛',shield:'衛',bull:'騎','bull-master':'騎',inma:'騎','kul-master':'騎',oath:'博',fan:'将',gil:'官'};
const debut={arkin:4,bull:5,emperor:6,inma:7,'kul-master':8,'arkin-master':9,'bull-master':10,'emperor-master':11};
const gradeNormal=p=>p.grade==='normal';
function stagePool(cards,phase){return cards.pilots.filter(p=>(debut[p.id]??1)<=phase);}
// Fixed composition only. createPilotDeck still shuffles the draw pile.
const bossDecks={
 7:{gil:8,oath:4},
 8:{'kul-master':6,gil:6},
 9:{arts:3,jake:3,gil:3,'kul-master':3},
 10:{gil:8,'kul-master':4},
 11:{cannon:6,'kul-master':6}
};
// Owner-only special trial composition; never used for public stage generation.
const trialBossDecks=Object.freeze({
 inma:{'kul-master':4,jake:4,arts:4},
 'kul-master':{'bull-master':4,'emperor-master':4,'arkin-master':4},
 'arkin-master':{inma:4,gil:4,cannon:4},
 'bull-master':{gil:4,emperor:4,'kul-master':4},
 'emperor-master':{'kul-master':4,cannon:4,shield:4}
});
export function specialTrialBossMachine(pilot,machine,rng=Math.random){
 return pilot==='kul-master'?['騎','帝','王'][Math.floor(rng()*3)]:machine;
}
export function specialTrialBossDeck(cards,pilot,zechsAdaptive=false,inmaAdaptive=false){
 const composition=inmaAdaptive&&pilot==='inma'?{jake:4,'kul-master':4,gil:4}:zechsAdaptive&&pilot==='arkin-master'?{inma:4,'kul-master':4,cannon:4}:Object.hasOwn(trialBossDecks,pilot)?trialBossDecks[pilot]:null;
 if(!composition)return null;
 return validateDeck(cards,Object.entries(composition).flatMap(([id,n])=>Array(n).fill(id)),cards.pilots.filter(p=>p.chipPrice>0).map(p=>p.id));
}
export function stageCpuDeck(cards,main,stage,rng=Math.random){
 const {phase,random,boss}=cpuStageInfo(stage);
 if(boss&&main===featured[phase]){
  const ids=Object.entries(bossDecks[phase]).flatMap(([id,n])=>Array(n).fill(id));
  return validateDeck(cards,ids,cards.pilots.filter(p=>p.chipPrice>0).map(p=>p.id));
 }
 const pilot=cards.pilots.find(p=>p.id===main);if(!pilot)throw Error('unknown_pilot');
 const pool=(random?cards.pilots:stagePool(cards,phase)).filter(p=>
  (!gradeNormal(pilot)||gradeNormal(p))&&(!crewA.has(main)||!crewB.has(p.id))&&(!crewB.has(main)||!crewA.has(p.id))&&
  (random||gradeNormal(p)||p.id===main)&&(!['fan','arkin','arkin-master'].includes(main)||p.name!==pilot.name));
 const ids=[],counts=new Map();
 while(ids.length<12){const eligible=pool.filter(p=>(counts.get(p.name)??0)<2);if(!eligible.length)throw Error('cpu_deck_pool');const p=eligible[Math.floor(rng()*eligible.length)];ids.push(p.id);counts.set(p.name,(counts.get(p.name)??0)+1);}
 return validateDeck(cards,ids,cards.pilots.filter(p=>p.chipPrice>0).map(p=>p.id));
}
export function stagedCpuEntries(player,cards,stage,rng=Math.random){
 const {phase,random,boss:bossStage}=cpuStageInfo(stage),pick=xs=>xs[Math.floor(rng()*xs.length)],boss=featured[phase];
 const ordinary=(random?cards.pilots:stagePool(cards,phase).filter(gradeNormal)).filter(p=>p.id!==boss);
 const first=boss??pick(ordinary).id,second=pick(ordinary.filter(p=>p.id!==first)).id;
 return [{...player,cpu:false},...[first,second].map((pilot,i)=>({...stageCpuEntry(cards,pilot,stage,rng,'cpu'+(i+1)),...(bossStage&&i===0?{boss:true}:{})}))];
}

// Challenge opponents are fixed for stages 1–6; later stages have a normal partner.
export function challengeCpuEntries(player,cards,stage,rng=Math.random){
 const {pilots}=challengeStage(stage);
 const ids=pilots.slice();
 if(ids.length===1){
  const ordinary=stagePool(cards,stage).filter(p=>gradeNormal(p)&&p.id!==ids[0]);
  ids.push(ordinary[Math.floor(rng()*ordinary.length)].id);
 }
 return [{...player,cpu:false},...ids.map((pilot,i)=>({...stageCpuEntry(cards,pilot,stage,rng,'cpu'+(i+1)),...(stage>=7&&i===0?{boss:true}:{})}))];
}

// Shared CPU construction for the streak and the fixed beginner guide.
// The guide uses the opening-stage pool and the identical faction deck builder.
function stageCpuEntry(cards,pilot,stage,rng,id){
 const {random}=cpuStageInfo(stage),pick=xs=>xs[Math.floor(rng()*xs.length)];
 return {id,cpu:true,machine:pilot==='gil'?pick(['官','軍']):random?pick(cards.machines).name:machineFor[pilot],pilot,deck:stageCpuDeck(cards,pilot,stage,rng),unlocked:cards.pilots.filter(p=>p.chipPrice>0).map(p=>p.id),defenseCount:pick([2,5,8]),counts:pick([[3,3,3],[5,2,2],[2,5,2],[2,2,5]])};
}
export const SPECIAL_BOSS_PILOTS=Object.freeze(['inma','kul-master','arkin-master','bull-master','emperor-master']);
export function specialBossEntries(player,cards,selfBoss,cpuBosses,rng=Math.random){
 if(!(selfBoss===null||SPECIAL_BOSS_PILOTS.includes(selfBoss))||!Array.isArray(cpuBosses)||cpuBosses.length!==2||cpuBosses.some(p=>!SPECIAL_BOSS_PILOTS.includes(p)))throw Error('invalid_boss');
 const boss=(pilot,id)=>({...stageCpuEntry(cards,pilot,7+SPECIAL_BOSS_PILOTS.indexOf(pilot),rng,id),boss:true});
 return [selfBoss?{...boss(selfBoss,player.id),cpu:false}:{...player,cpu:false},...cpuBosses.map((pilot,i)=>boss(pilot,'cpu'+(i+1)))];
}
export function guideCpuEntries(player,cards,rng=Math.random){
 return [{...player,cpu:false},...['ray','jake'].map((pilot,i)=>stageCpuEntry(cards,pilot,1,rng,'cpu'+(i+1)))];
}
// New three-player candidate, separate from the legacy public reward schedule.
export function threePlayerVictoryChips(mode,stage=null){
 if(mode==='pvp')return 20;
 if(mode!=='cpu'||!Number.isSafeInteger(stage)||stage<1)throw Error('invalid_reward_config');
 const phase=(stage-1)%20+1;
 return phase===7||phase===8?5:phase>=9&&phase<=11?10:3;
}
