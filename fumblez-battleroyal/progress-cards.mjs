import {GUEST_KEY} from '../rear-line-guests.mjs';
import {CHALLENGE_RANK_KEY} from './ranking.mjs';
import {CHALLENGE_STAGES} from './eleven-stage-challenge.mjs';

const machinesByStage = [['士'], [], ['王'], ['博', '官', '軍'], ['将', '騎'], ['衛'], ['帝']];
const pilotsByStage = [['arts'], ...CHALLENGE_STAGES.slice(0, 6).map(({pilots})=>pilots.filter(id=>id!=='arts'))];

export const openingDeck = ()=>Array(12).fill('arts');

export function availableCards(clear, paid=[]){
 return {
  machines:machinesByStage.slice(0,clear+1).flat(),
  pilots:[...pilotsByStage.slice(0,clear+1).flat(),...paid],
 };
}

export function newPilots(previous, stage){
 return stage>previous ? [...(pilotsByStage[stage]??[])] : [];
}


export async function clearedStages(tx, actor, challenge){
 const fullClear=actor.guest?actor.brChallenge:(await tx.get(CHALLENGE_RANK_KEY))?.[actor.id];
 return Math.max(actor.brStageClear??0,fullClear||challenge?.finished?11:(challenge?.stage??1)-1);
}

export async function rememberStageClear(tx, playerKey, playerId, challenge, stage){
 for(const key of [playerKey,GUEST_KEY]){
  const records=await tx.get(key)??[];
  const actor=records.find(p=>p.id===playerId);
  if(!actor)continue;
  const previous=await clearedStages(tx,actor,challenge);
  if(stage<=previous)return [];
  actor.brStageClear=stage;
  await tx.put(key,records);
  return newPilots(previous,stage);
 }
 return [];
}
