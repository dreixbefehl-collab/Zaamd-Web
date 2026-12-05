import {cacheReplayRanges} from './mission-replay-range-cache.mjs';
// Build-time adapter from the published mission rules, never from client code.
export function generateMissionReplay(html,id){
 if(!['mission03','mission04','mission05','mission06','mission07','mission08','mission08win'].includes(id))throw Error('unsupported mission');
 const parts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
 if(parts.length!==1)throw Error('unexpected mission script count');
 let source=parts[0][1];
 const replace=(from,to)=>{if(source.split(from).length!==2)throw Error(id+' source anchor: '+from.slice(0,90));source=source.replace(from,()=>to)};
 // Opening deployment changes the real board; preserve it verbatim apart
 // from synchronous narrative/animation calls. Terminal cutscenes cannot
 // change the verdict, so capture it before they mutate the tableau.
 const placed=['mission03','mission04','mission06','mission07'].includes(id);
 if(placed){
  const opening=source.match(/async function opening\(\)\{[\s\S]*?\n\}/g);
  if(opening?.length!==1)throw Error(id+' opening boundary');
  const sync=opening[0].replace('async function opening','function opening').replaceAll('await ','');
  replace(opening[0],sync);
 }
 const boot=source.match(/if\(progressRead\('training'\)[^\n]*?location\.replace\('index\.html#training'\);/g);
 if(boot?.length!==1)throw Error(id+' boot boundary');
 const overrides=[
  "perform=(a,b,kind,commit)=>{if(animating||phase!=='play')return false;commit();return true};",
  "let replayWinner=null;",
  "finish=(w,why)=>{clearTimeout(cpuTimer);phase='end';sel=null;replayWinner=w;render()};"
 ];
 if(placed)overrides.push("storyLine=(key,line,epoch,drop)=>{if(epoch!==actionEpoch)return;if(drop){const [i,k]=drop;cells[i].push(piece(k,'white'));render()}};");
 if(id==='mission04'||id==='mission06')overrides.push("finaleDrop=(i,k,e,faceUp=false)=>{if(e!==actionEpoch)return false;const p=piece(k,'black');if(faceUp)p.faceUp=true;cells[i].push(p);render();return true};");
 if(id==='mission07')overrides.push("finaleDrop=(i,k,e,side='black')=>{if(e!==actionEpoch)return false;cells[i].push(piece(k,side));render();return true};","banner=(line,e)=>e===actionEpoch;","finale=(w,why)=>finish(w,why);");
 if(['mission03','mission04','mission05'].includes(id))overrides.push("victory=()=>finish('white','victory');");
 if(['mission03','mission04'].includes(id))overrides.push("timeoutFinale=()=>finish('black','timeout');");
 if(id==='mission06')overrides.push("lessonResult=passed=>finish(passed?'white':'black','lesson');");
 for(const name of overrides.flatMap(x=>[...x.matchAll(/^(\w+)=/g)].map(m=>m[1])))if(!source.includes('function '+name+'('))throw Error(id+' missing '+name);
 replace(boot[0],overrides.join('\n')+"\nsetup();\nreturn {state:()=>({phase,turn,round,winner:replayWinner,cells:JSON.parse(JSON.stringify(cells)),stock:{...stock},score:{...score},selection:sel,mode}),cpuAct,board,actions};");
 source=cacheReplayRanges(source);
 replace(';(()=>{const $=',';return (()=>{const $=');
 return '// GENERATED from '+id+'.html; regenerate when rules change.\nexport function '+id+'ReplayEngine(runtime){\nconst {document,window,setTimeout,clearTimeout,clearInterval,confirm,chargeWork}=runtime;\n'+source+'\n}\n';
}
