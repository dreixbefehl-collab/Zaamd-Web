import {cacheReplayRanges} from './mission-replay-range-cache.mjs';
// Build-time derivation from trusted repository source only; no runtime eval.
// Changed source boundaries must fail regeneration, not silently drift.
export function generateMission02(html){
 const parts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
 if(parts.length!==1)throw Error('unexpected mission script count');
 let source=parts[0][1];
 const replace=(from,to)=>{if(source.split(from).length!==2)throw Error('mission source anchor: '+from.slice(0,90));source=source.replace(from,()=>to)};
 const section=(start,end,replacement)=>{
  const a=source.indexOf(start),b=source.indexOf(end,a+start.length);
  if(a<0||b<a||source.indexOf(start,a+1)>=0)throw Error('mission section: '+start);
  source=source.slice(0,a)+replacement+'\n'+source.slice(b);
 };
 section('async function perform(','function syncBattleSE()',`function perform(a,b,kind,commit){if(animating||phase!=='play')return false;commit();return true}`);
 section('async function storyLine(','const retryHintKey=',`function storyLine(key,line,epoch,drop){if(epoch!==actionEpoch)return;if(drop){const [i,k]=drop;cells[i].push(piece(k,'white'));render()}}`);
 section('function showRetryHint(){','async function opening(){','function showRetryHint(){}');
 replace('async function opening(){','function opening(){');
 replace('await storyLine(k,l,e,d)','storyLine(k,l,e,d)');
 replace('if(needsRetryHint())await showRetryHint();','if(needsRetryHint())showRetryHint();');
 replace('async function victory(){','function victory(){');
 replace('await storyLine(k,l,e)','storyLine(k,l,e)');
 section('async function arriveKnightUnit(){','function end(){',`function arriveKnightUnit(){finish('black','敵の援軍が到着')}`);
 section('function finish(w,why){',"$('lcBack').onclick=",`function finish(w,why){clearTimeout(cpuTimer);phase='end';sel=null;winner=w;render()}`);
 replace("if(progressRead('training')&&progressRead('mission01'))intro();else location.replace('index.html#training');",`let winner=null;
 setup();
 return {state:()=>({phase,turn,round,winner,cells:JSON.parse(JSON.stringify(cells)),stock:{...stock},score:{...score},selection:sel,mode}),cpuAct,board,actions};`);
 source=cacheReplayRanges(source);
 replace(';(()=>{const $=',';return (()=>{const $=');
 return '// GENERATED from mission02.html; regenerate when rules change.\nexport function mission02ReplayEngine(runtime){\nconst {document,window,setTimeout,clearTimeout,clearInterval,confirm,chargeWork}=runtime;\n'+source+'\n}\n';
}
