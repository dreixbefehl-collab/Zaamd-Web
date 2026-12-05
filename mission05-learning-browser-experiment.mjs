// Test-only browser port of the measured win-aware learner. No production import.
const assert={ok:(v,m)=>{if(!v)throw Error(m||'learning invariant')}};
function createQueuedLearner(saved=null){
 const accepted=new Map(saved?.accepted||[]),pending=new Map(saved?.pending||[]),history=new Map(saved?.history||[]);
 const stats={trials:0,promotions:0,rejections:0,rollbacks:0,evictions:0};
 const MAX_BYTES=65536;
 const snapshot=()=>({accepted:[...accepted],pending:[...pending],history:[...history]});
 const bytes=()=>new TextEncoder().encode(JSON.stringify(snapshot())).length;
 const touch=(m,k,v,limit)=>{m.delete(k);m.set(k,v);while(m.size>limit){m.delete(m.keys().next().value);stats.evictions++}};
 const trim=()=>{while(bytes()>MAX_BYTES&&history.size)history.delete(history.keys().next().value);while(bytes()>MAX_BYTES&&pending.size)pending.delete(pending.keys().next().value);while(bytes()>MAX_BYTES&&accepted.size)accepted.delete(accepted.keys().next().value);assert.ok(bytes()<=MAX_BYTES)};
 function memory(){
  const m=new Map(accepted);m.trialKeys=new Set(pending.keys());
  for(const [k,p] of pending)m.set(k,p.used);
  return m;
 }
 function observe(result,allowNew=true,canLearn=()=>true){
  if(!['white','black'].includes(result.winner))return;
  const trials=result.trace.filter(x=>x.trial);
  assert.ok(trials.length<=1,'at most one applied experimental move per game');
  const trial=trials[0];
  if(trial){
   const p=pending.get(trial.stateKey);assert.ok(p&&p.choice===trial.chosen);
   if(result.winner==='black'){
    p.wins++;
    if(p.wins>=2){touch(accepted,trial.stateKey,p.used,8);pending.delete(trial.stateKey);stats.promotions++}
   }else{pending.delete(trial.stateKey);stats.rejections++}
  }
  if(result.winner==='white'){
   // Do not discard a confirmed lesson on a loss that included a trial.
   if(!trial){
    const affected=[...result.trace].reverse().find(x=>x.changed&&accepted.has(x.stateKey));
    if(affected){accepted.delete(affected.stateKey);stats.rollbacks++}
   }
   if(!allowNew){trim();return;}
   const last=Math.max(0,...result.trace.map(x=>Number(x.stateKey.split(':',1)[0])));const order=last<=6?[2,3,1,4,5,6,7,8,9]:[4,5,6,3,2,1,7,8,9];
   const trace=result.trace.filter(x=>canLearn(x)&&!accepted.has(x.stateKey)&&!pending.has(x.stateKey)&&x.eligible.length>1&&Number(x.stateKey.split(':',1)[0])<10)
    .sort((a,b)=>order.indexOf(Number(a.stateKey.split(':',1)[0]))-order.indexOf(Number(b.stateKey.split(':',1)[0])));
   for(const x of trace){
    const alternatives=x.eligible.filter(a=>a!==x.base).slice(0,3),seen=history.get(x.stateKey)||[];
    const choice=alternatives.find(a=>!seen.includes(a));if(!choice)continue;
    touch(history,x.stateKey,[...seen,choice],32);
    touch(pending,x.stateKey,{used:[x.base,...alternatives.slice(0,alternatives.indexOf(choice))],choice,wins:0},8);stats.trials++;break;
   }
  }
  trim();
 }
 return {memory,observe,snapshot,bytes,stats};
}
export function createWinAwareLearner(saved=null){
 const core=createQueuedLearner(saved?.core);
 const evidence=new Map(saved?.evidence||[]);
 const stats={protected:0,losses:0,wins:0};
 const snapshot=()=>({core:core.snapshot(),evidence:[...evidence]});
 const bytes=()=>new TextEncoder().encode(JSON.stringify(snapshot())).length;
 function observe(result){
  if(!['white','black'].includes(result.winner))return;
  const loss=result.winner==='white';
  for(const x of result.trace){
   if(x.changed)continue;
   const k=x.stateKey,entry=evidence.get(k)||{wins:0,losses:0};
   if(loss)entry.losses=Math.min(2,entry.losses+1);
   else entry.wins=1;
   evidence.delete(k);evidence.set(k,entry);
  }
  if(loss)stats.losses++;else stats.wins++;
  const canLearn=x=>{
   const e=evidence.get(x.stateKey);
   if(e?.wins){stats.protected++;return false}
   return !!e&&e.losses>=1;
  };
  const before=core.stats.trials;
  core.observe(result,true,canLearn);
  assert.ok(core.stats.trials-before<=(loss?1:0),'only losses authorize a single proposal');
  // A learned change may be reached alongside a newly discovered line; do
  // not treat its outcome as a proof that the baseline move was bad.
  while(evidence.size>48)evidence.delete(evidence.keys().next().value);
  while(bytes()>65536&&evidence.size)evidence.delete(evidence.keys().next().value);
  assert.ok(bytes()<=65536);
 }
 return {memory:core.memory,observe,snapshot,bytes,stats:core.stats,evidenceStats:()=>({...stats})};
}
