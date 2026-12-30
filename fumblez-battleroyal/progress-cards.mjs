import {GUEST_KEY} from '../rear-line-guests.mjs';
import {CHALLENGE_RANK_KEY} from './ranking.mjs';
import {CHALLENGE_STAGES} from './eleven-stage-challenge.mjs';

const machinesByStage = [['士'], [], ['王'], ['博'], ['将', '騎'], ['衛'], ['帝']];
const pilotsByStage = [['arts'], ...CHALLENGE_STAGES.slice(0, 6).map(({pilots})=>pilots.filter(id=>id!=='arts'))];

export const openingDeck = ()=>Array(12).fill('arts');

const gilMachines=['官','軍'];
export const recordedGilMachines=values=>gilMachines.filter(machine=>Array.isArray(values)&&values.includes(machine));

export function defeatedGilMachine(stage,battle){
 if(stage!==3)return null;
 // Stage 3 assigns either of these machines only to Gil's CPU.
 return Object.values(battle.players).find(p=>p.cpu&&p.hp===0&&gilMachines.includes(p.machine))?.machine??null;
}

export function availableCards(clear, paid=[], gilDefeated=[]){
 return {
  machines:[...machinesByStage.slice(0,clear+1).flat(),...recordedGilMachines(gilDefeated)],
  pilots:[...pilotsByStage.slice(0,clear+1).flat(),...paid],
 };
}

export function newlyUnlockedCards(previous, stage, gilBefore=[], gilAfter=gilBefore){
 const before=availableCards(previous,[],gilBefore);
 const after=availableCards(Math.max(previous,stage),[],gilAfter);
 return {
  unlocked:after.pilots.filter(id=>!before.pilots.includes(id)),
  unlockedMachines:after.machines.filter(id=>!before.machines.includes(id)),
 };
}


export async function clearedStages(tx, actor, challenge){
 const fullClear=actor.guest?actor.brChallenge:(await tx.get(CHALLENGE_RANK_KEY))?.[actor.id];
 return Math.max(actor.brStageClear??0,fullClear||challenge?.finished?11:(challenge?.stage??1)-1);
}

export async function rememberStageClear(tx, playerKey, playerId, challenge, stage, defeatedMachine){
 for(const key of [playerKey,GUEST_KEY]){
  const records=await tx.get(key)??[];
  const actor=records.find(p=>p.id===playerId);
  if(!actor)continue;
  const previous=await clearedStages(tx,actor,challenge);
  const gilBefore=recordedGilMachines(actor.brGilMachines);
  const gilAfter=recordedGilMachines([...gilBefore,defeatedMachine]);
  if(stage<=previous&&gilAfter.length===gilBefore.length)return {};
  actor.brStageClear=Math.max(previous,stage);
  if(gilAfter.length)actor.brGilMachines=gilAfter;
  await tx.put(key,records);
  return newlyUnlockedCards(previous,stage,gilBefore,gilAfter);
 }
 return {};
}
