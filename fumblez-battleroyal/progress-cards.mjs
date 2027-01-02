import {acquireStageSpecial} from './special-info.mjs';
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

const paidMachines={'emperor-master':'帝','bull-master':'騎','inma':'騎','kul-master':'騎','arkin-master':'王'};
export function availableCards(clear, paid=[], gilDefeated=[]){
 paid=paid.filter(id=>Object.hasOwn(paidMachines,id));
 return {
  machines:[...new Set([...machinesByStage.slice(0,clear+1).flat(),...recordedGilMachines(gilDefeated),...paid.map(id=>paidMachines[id])])],
  pilots:[...new Set([...pilotsByStage.slice(0,clear+1).flat(),...paid])],
 };
}

export function newlyUnlockedCards(previous, stage, gilBefore=[], gilAfter=gilBefore, paid=[]){
 const before=availableCards(previous,paid,gilBefore);
 const after=availableCards(Math.max(previous,stage),paid,gilAfter);
 return {
  unlocked:after.pilots.filter(id=>!before.pilots.includes(id)),
  unlockedMachines:after.machines.filter(id=>!before.machines.includes(id)),
 };
}


export async function clearedStages(tx, actor, challenge){
 const fullClear=actor.guest?actor.brChallenge:(await tx.get(CHALLENGE_RANK_KEY))?.[actor.id];
 return Math.max(actor.brStageClear??0,fullClear||challenge?.finished?11:(challenge?.stage??1)-1);
}

export async function rememberStageClear(tx, playerKey, playerId, challenge, stage, defeatedMachine, {specials=false}={}){
 for(const key of [playerKey,GUEST_KEY]){
  const records=await tx.get(key)??[];
  const actor=records.find(p=>p.id===playerId);
  if(!actor)continue;
  const previous=await clearedStages(tx,actor,challenge);
  const gilBefore=recordedGilMachines(actor.brGilMachines);
  const gilAfter=recordedGilMachines([...gilBefore,defeatedMachine]);
  const unlockedSpecials=specials?acquireStageSpecial(actor,stage):[];
  const unlockedBossPlay=specials&&stage===11&&challenge?.continues===0&&!actor.brBossPlay;
  if(unlockedBossPlay)actor.brBossPlay=true;
  if(stage<=previous&&gilAfter.length===gilBefore.length&&!unlockedSpecials.length&&!unlockedBossPlay)return {};
  actor.brStageClear=Math.max(previous,stage);
  if(gilAfter.length)actor.brGilMachines=gilAfter;
  await tx.put(key,records);
  return {...newlyUnlockedCards(previous,stage,gilBefore,gilAfter,Array.isArray(actor.ownedBattleRoyalPilots)?actor.ownedBattleRoyalPilots:[]),...(unlockedSpecials.length?{unlockedSpecials}:{}),...(unlockedBossPlay?{unlockedBossPlay:true}:{})};
 }
 return {};
}
