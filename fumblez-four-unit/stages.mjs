import {machineCatalog,pilotCatalog} from './card-catalog.mjs';
// Fixed stage cycle. No player ownership or reward mutation.
const fixed=[
 [['king','arkin'],['soldier','ray'],['soldier','jake'],['soldier','arts']],
 [['knight','bull'],['scholar','oath'],['general','fan'],['officer','gil']],
 [['emperor','emperor'],['guard','cannon'],['guard','sword'],['guard','shield']],
 [['soldier','arts'],['king','arkin-master'],['soldier','jake'],['soldier','ray']],
 [['scholar','oath'],['knight','bull-master'],['army','gil'],['general','fan']],
 [['guard','cannon'],['emperor','emperor-master'],['guard','sword'],['guard','shield']],
 [['army','gil'],['knight','bull-master'],['knight','inma'],['scholar','oath']]
];
const boss=[['knight','inma'],['knight','kul-master'],['knight','bull-master'],['king','arkin-master'],['emperor','emperor-master']];
export function stageInfo(stage){
 if(!Number.isSafeInteger(stage)||stage<1)throw Error('invalid_stage');
 const phase=(stage-1)%20+1;
 return {stage,phase,boss:phase===7||phase===8,random:phase>=9};
}
export function stageEnemy(stage,randomTeam,rng=Math.random){
 const info=stageInfo(stage);
 if(info.random)return randomTeam();
 let pairs;
 if(info.phase===8){pairs=boss.slice();for(let i=pairs.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[pairs[i],pairs[j]]=[pairs[j],pairs[i]];}pairs=pairs.slice(0,4);}
 else pairs=fixed[info.phase-1];
 return pairs.map(([machine,pilot])=>({machine,pilot}));
}

export function stageReward(stage){const {phase}=stageInfo(stage);return phase===7?10:phase===8?15:5;}

// Owner trial display only. Actual entitlement must be stored by authenticated server account.
export const GUIDE_PREVIEW_COMPLETION_KEY='zaamd-web.four-unit.candidate.guide-first-win.v2';
export function claimGuidePreviewCompletion(storage,winner){
 if(!['white','black',null].includes(winner)||!storage)return 0;
 try{if(storage.getItem(GUIDE_PREVIEW_COMPLETION_KEY)==='1')return 0;storage.setItem(GUIDE_PREVIEW_COMPLETION_KEY,'1');return 15;}catch{return 0;}
}

export function randomStageTeam(rng){
 const machines=Object.keys(machineCatalog),pilots=Object.keys(pilotCatalog),out=[];
 for(let i=0;i<4;i++){
  const ms=machines.filter(m=>out.filter(s=>s.machine===m).length<(['knight','emperor','king','guard','soldier'].includes(m)?3:1));
  const ps=pilots.filter(p=>!out.some(s=>s.pilot.replace(/-master$/,'')===p.replace(/-master$/,'')));
  out.push({machine:ms[Math.floor(rng()*ms.length)],pilot:ps[Math.floor(rng()*ps.length)]});
 }return out;
}
