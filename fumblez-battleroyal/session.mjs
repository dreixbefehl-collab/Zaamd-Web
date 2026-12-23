// Private phase state. Expose only publicSelection to clients.
import {selectRoll,neighbours} from './core.mjs';
const clone=x=>JSON.parse(JSON.stringify(x));
export const SELECTION_MS=5000, CPU_SELECTION_MS=3000;
export function createRun(){return {size:2,wins:0,complete:false};}
export function advanceRun(run,won){
 if(!Number.isInteger(run.size)||run.size<2||run.size>6||run.complete||won!==true)throw Error('cannot_advance');
 return {size:run.size===6?2:run.size+1,wins:run.wins+1,complete:false};
}
export function cardPrice(card){return ['Master','Blez'].includes(card.grade)?50:0;}
export function openSelection({id,kind,eligible,board,now,durationMs=SELECTION_MS},chooseCpu){
 if(!['dice','form','target','relocate'].includes(kind)||!Number.isSafeInteger(now)||!Number.isSafeInteger(durationMs)||durationMs<=0||!eligible.length)throw Error('invalid_phase');
 const entries=Object.create(null),cpuUpdates=Object.create(null);
 for(const actor of eligible){
  if(Object.hasOwn(entries,actor.id)||!Array.isArray(actor.options)||!actor.options.length||actor.options.some(x=>!['string','number','boolean'].includes(typeof x)))throw Error('invalid_actor');
  const entry={cpu:actor.cpu===true,options:[...actor.options],value:null};
  if(entry.cpu){
   const d=chooseCpu({kind,actor:clone(actor),board:clone(board)});
   if(!d||!entry.options.includes(d.value))throw Error('invalid_cpu_choice');
   entry.value=d.value;cpuUpdates[actor.id]=clone(d.update??{});
  }
  entries[actor.id]=entry;
 }
 return {id,kind,openedAt:now,closesAt:now+durationMs,entries,cpuUpdates,resolved:false};
}
export function publicSelection(phase,id){
 const e=phase.entries[id];
 return {id:phase.id,kind:phase.kind,openedAt:phase.openedAt,closesAt:phase.closesAt,options:e&&!e.cpu?[...e.options]:[],submitted:!!e&&!e.cpu&&e.value!==null};
}
export function submitSelection(phase,id,value,now){
 const e=phase.entries[id];
 if(phase.resolved||!e||e.cpu||e.value!==null||!Number.isSafeInteger(now)||now<phase.openedAt||now>=phase.closesAt||!e.options.includes(value))throw Error('selection_not_allowed');
 e.value=value;
}
export function closeSelection(phase,now,automatic){
 if(phase.resolved||!Number.isSafeInteger(now)||now<phase.closesAt)throw Error('phase_not_ready');
 const choices=Object.create(null),updates=Object.create(null);
 for(const [id,e] of Object.entries(phase.entries)){
  if(e.value!==null){choices[id]=e.value;if(e.cpu)updates[id]=clone(phase.cpuUpdates[id]);continue;}
  const d=automatic(id,phase.kind,[...e.options]);
  if(!d||!e.options.includes(d.value))throw Error('invalid_auto_choice');
  choices[id]=d.value;updates[id]=clone(d.update??{});
 }
 phase.resolved=true;return {choices,updates};
}
export function defaultCpuChoice({kind,actor,board},random=Math.random){
 if(kind==='dice'||kind==='form'){const r=selectRoll(actor.counts,actor.bag??[],null,random);return {value:r.value,update:{bag:r.bag}};}
 if(kind==='target'){const target=neighbours(board.ring,actor.id).left;return {value:actor.options.includes(target)?target:actor.options[0]};}
 return {value:actor.options.includes(false)?false:actor.options[0]};
}

// Winner-only reward. Call from authoritative settlement, never from client input.
export function victoryChips(mode,players){
 if(!Number.isInteger(players)||players<2||players>6||!['cpu','pvp'].includes(mode))throw Error('invalid_reward_config');
 return players*(mode==='pvp'?5:1);
}

// New three-player candidate, separate from the legacy public reward schedule.
export function candidateVictoryChips(mode,stage=null){
 if(mode==='pvp')return 20;
 if(mode!=='cpu'||!Number.isSafeInteger(stage)||stage<1)throw Error('invalid_reward_config');
 const phase=(stage-1)%20+1;
 return phase===7||phase===8?10:phase>=9&&phase<=11?15:5;
}
