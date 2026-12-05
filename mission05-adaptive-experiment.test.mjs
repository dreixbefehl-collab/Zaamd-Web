// Offline-only experiment. The production HTML and replay remain untouched.
// Learn only from completed CPU losses; compare identical tactical safety keys.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
import {mission05Win} from './mission05-win-log.test.mjs';
import {verifyMissionReplay} from './mission02-replay.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const moduleURL=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const exact=(s,a,b)=>{assert.equal(s.split(a).length,2,a.slice(0,100));return s.replace(a,()=>b)};
let source=read('./mission05-replay.generated.mjs');
source=exact(source,'function cpuChoose(){','let experimentMemory=new Map(),experimentTrace=[],experimentMode="safe";\nfunction cpuChoose(){');
source=exact(source,'let best=null,bestKey=null;\n try{for(const m of options){','let best=null,bestKey=null;const ranked=[];\n try{for(const m of options){');
source=exact(source,'if(!bestKey||tacticalCompare(key,bestKey)>0){best=m;bestKey=key}','ranked.push({m,key});if(!bestKey||tacticalCompare(key,bestKey)>0){best=m;bestKey=key}');
source=exact(source,' return best\n}\nfunction cpuAct()',` if(!best)return best;
 const stateKey=round+":"+initial, id=m=>JSON.stringify(m);
 const equalSafety=k=>k.slice(0,6).every((v,i)=>v===bestKey[i])&&k.at(-2)>=bestKey.at(-2)&&k.at(-1)>=bestKey.at(-1);
 const eligibleKey=k=>{if(experimentMode==="tie")return tacticalCompare(k,bestKey)===0;if(!equalSafety(k))return false;if(experimentMode==="pressure"||experimentMode==="distance"){if(!k.slice(6,10).every((v,i)=>v>=bestKey[i+6]))return false;if(experimentMode==="distance"&&!k.slice(10,12).every((v,i)=>v>=bestKey[i+10]))return false;}return true;};
 const eligible=ranked.filter(x=>eligibleKey(x.key)).sort((a,b)=>-tacticalCompare(a.key,b.key));
 const used=experimentMemory.get(stateKey)||[];
 const isTrial=experimentMemory.trialKeys?.has(stateKey)||false;
 const blocked=${['14','15','16','17','18'].includes(process.env.ADAPTIVE_STAGE)?'experimentTrace.some(x=>x.changed)':'isTrial&&experimentTrace.some(x=>x.trial)'};
 const pick=!blocked&&used.includes(id(best))?eligible.find(x=>!used.includes(id(x.m))):null;
 const chosen=pick?.m||best;
 experimentTrace.push({stateKey,chosen:id(chosen),base:id(best),eligible:eligible.map(x=>id(x.m)),changed:!!pick,trial:isTrial&&!!pick,safety:!pick||eligibleKey(pick.key),...(${process.env.ADAPTIVE_STAGE==="15"}?{bestKey,chosenKey:pick?.key||bestKey,ranking:ranked.slice().sort((a,b)=>-tacticalCompare(a.key,b.key)).slice(0,5).map(x=>({m:x.m,key:x.key}))}:{})});
 return chosen
}
function cpuAct()`);
source=exact(source,',cpuAct,board,actions};',`,cpuAct,board,actions,
 experimentConfigure:(memory,mode)=>{experimentMemory=memory;experimentMode=mode;experimentTrace=[]},
 experimentTrace:()=>experimentTrace,
 testOptions:()=>tacticalReplies(),
 testPreview:m=>{const before=tacticalSnapshot();try{tacticalApply(m);
 if(!alliesAlive())return -100000;if(bossesRemaining()===0)return 100000;
 const map=tacticalMap(),k=knightIndex(),dist=i=>Math.abs(i%5-k%5)+Math.abs(Math.floor(i/5)-Math.floor(k/5));
 return -1000*map.black.filter(x=>x.range.has(k)).length+12*Math.min(12,...map.black.map(x=>dist(x.i)))+5*Math.min(12,...map.black.filter(x=>x.p.k==="cannon").map(x=>dist(x.i)))+7*(cells.flat().filter(p=>p.side==="white").length-cells.flat().filter(p=>p.side==="black").length)+3*stock.white+Number(cells[k].length===2)*8
 }finally{tacticalRestore(before)}}
 };`);
const experimentalLimit=process.env.ADAPTIVE_STAGE==='13'?Number(process.env.MISSION05_LIMIT||10):10;
assert.ok([10,12,13,15].includes(experimentalLimit));
if(experimentalLimit!==10){source=exact(source,'const LIMIT=10;','const LIMIT='+experimentalLimit+';');source=exact(source,"victory('10ターン生存した')","victory('"+experimentalLimit+"ターン生存した')");}
let runtime=read('./mission02-replay.mjs').replace(/from '(\.\/[^']+)'/g,(all,path)=>'from '+JSON.stringify(path==='./mission05-replay.generated.mjs'?moduleURL(source):new URL(path,import.meta.url).href));
runtime=exact(runtime,'return {state,input,actions:()=>game.actions.children.map(e=>({text:e.textContent,disabled:e.disabled})),work:()=>work};','return {state,input,actions:()=>game.actions.children.map(e=>({text:e.textContent,disabled:e.disabled})),work:()=>work,configure:game.experimentConfigure,trace:game.experimentTrace,options:game.testOptions,preview:game.testPreview};');
const {createMissionReplay}=await import(moduleURL(runtime));
function run(memory,mode,player){
 const start=performance.now(),g=createMissionReplay('mission05');g.configure(memory,mode);
 const stop=player(g),s=g.state(),trace=g.trace();
 assert.ok(trace.every(x=>x.safety),'safety guard');
 return {winner:s.winner,round:s.round,phase:s.phase,stop,work:g.work(),ms:Math.round(performance.now()-start),trace};
}
function fixed(g){for(let i=0;i<mission05Win.length;i++){if(g.state().phase==='end')return 'ended';if(!g.input(mission05Win[i]))return 'old_input_not_legal:'+i}return 'old_input_exhausted'}
function learn(memory,result){
 if(result.winner!=='white')return false;
 // One branching decision per loss, nearest to the terminal loss first.
 for(const x of [...result.trace].reverse()){
  const used=memory.get(x.stateKey)||[];
  if(x.eligible.some(a=>a!==x.chosen&&!used.includes(a))){
   memory.set(x.stateKey,[...new Set([...used,x.chosen])]);return true;
  }
 }
 return false;
}
function summary(r){const {trace,...other}=r;return {...other,choices:trace.length,changed:trace.filter(x=>x.changed).length,alternatives:trace.filter(x=>x.eligible.length>1).length}}
function greedy(seed,forkRound=99,forkSeed=seed){return g=>{
 let rng=seed;const random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296};
 function apply(m){
  const click=(k,i)=>{if(!g.input([k,i]))throw Error('illegal generated input')};
  const action=text=>{const i=g.actions().findIndex(a=>!a.disabled&&(typeof text==='string'?a.text===text:text.test(a.text)));if(i<0)throw Error('missing action '+text);click('action',i)};
  if(m.kind==='deploy'){action(/^兵投入 /);click('board',m.j);return}
  click('board',m.i);
  if(m.kind==='transform'){action('変形 '+m.form);return}
  if(m.kind==='destroy'){action('制圧破壊');return}
  click('board',m.j);
  if(m.kind!=='move')action({merge:'合流',melee:'格闘',shoot:'射撃',suppress:'制圧'}[m.kind]);
 }
 for(let n=0;n<experimentalLimit&&g.state().phase==='play';n++){
  if(n===forkRound)rng=forkSeed;
  const moves=g.options().filter(m=>['move','merge','melee','shoot','suppress','transform','destroy','deploy'].includes(m.kind)).map(m=>({m,score:g.preview(m)})).sort((a,b)=>b.score-a.score);
  if(!moves.length)return 'no_moves';
  apply(moves[Math.floor(random()*Math.min(3,moves.length))].m);
 }
 return g.state().phase==='end'?'ended':'turn_limit';
}}
const onlySeventh=['7','8','9','10','11','12','13','14','15','16','17','18'].includes(process.env.ADAPTIVE_STAGE);
assert.equal(verifyMissionReplay('mission05',mission05Win).won,true);
if(!onlySeventh){
for(const mode of ['tie','safe']){
 const memory=new Map(),baseline=run(memory,mode,fixed);
 assert.equal(baseline.winner,'white','unlearned baseline matches real fixture');
 assert.equal(summary(baseline).changed,0);
 const learned=learn(memory,baseline);
 const repeat=run(memory,mode,fixed);
 if(learned)assert.ok(summary(repeat).changed>0,'learned decision must diverge');
 console.log(JSON.stringify({mode,learned,baseline:summary(baseline),repeat:summary(repeat),note:'Divergence or an illegal old input does not prove improved strength'}));
 const holdouts=[];
 for(const seed of [7,29,61,113,197,311]){
  const a=run(new Map(),mode,greedy(seed)),b=run(memory,mode,greedy(seed));
  holdouts.push({seed,baseline:summary(a),learned:summary(b)});
 }
 console.log(JSON.stringify({mode,holdouts,baselineCpuWins:holdouts.filter(x=>x.baseline.winner==='black').length,learnedCpuWins:holdouts.filter(x=>x.learned.winner==='black').length,holdoutChanged:holdouts.filter(x=>x.learned.changed>0).length,regressions:holdouts.filter(x=>x.baseline.winner==='black'&&x.learned.winner!=='black').length}));
}
console.log('Experiment finished; no production promotion authorized by this test.');

// Second experiment: try earlier equally safe branches, then test new legal
// player continuations sharing the learned position. Not a production learner.
const second=[];
for(const seed of [7,61,311]){
 const original=run(new Map(),'safe',greedy(seed));
 if(original.winner!=='white')continue;
 const candidates=[];
 for(const x of original.trace){
  const round=Number(x.stateKey.split(':',1)[0]);
  // The mission's survival timer makes changing only its final turn unhelpful.
  if(round>=10)continue;
  const alternatives=x.eligible.filter(a=>a!==x.chosen).slice(0,3);
  for(let n=0;n<alternatives.length;n++){
   const memory=new Map([[x.stateKey,[x.chosen,...alternatives.slice(0,n)]]]);
   const result=run(memory,'safe',greedy(seed));
   assert.ok(summary(result).changed>0);
   candidates.push({round,index:n,memory,result});
  }
 }
 const winning=candidates.filter(x=>x.result.winner==='black');
 const compared=[];
 for(const c of winning.slice(0,5)){
  const trials=[];
  for(const forkSeed of [503,619,733,887,991,1237]){
   const player=greedy(seed,c.round,forkSeed);
   const before=run(new Map(),'safe',player),after=run(c.memory,'safe',player);
   trials.push({forkSeed,before:before.winner,after:after.winner,changed:summary(after).changed});
  }
  compared.push({round:c.round,alternative:c.index,training:summary(c.result),trials,regressions:trials.filter(x=>x.before==='black'&&x.after!=='black').length,gains:trials.filter(x=>x.before!=='black'&&x.after==='black').length});
 }
 second.push({seed,original:summary(original),trials:candidates.length,cpuWins:winning.length,compared});
}
console.log(JSON.stringify({experiment:'earlier_branch_shared_prefix',second,note:'Exploratory offline sample only; selecting an alternative using future outcomes is not yet a runtime learning algorithm'}));

// Third experiment: a conservative selection gate, with separate screening
// and untouched validation continuations. Only one override per learned line.
// This is an offline design study, not a browser-side learning implementation.
const third=[];
for(const seed of [7,61,311]){
 const original=run(new Map(),'safe',greedy(seed));
 assert.equal(original.winner,'white');
 const proposals=[];
 for(const x of original.trace){
  const round=Number(x.stateKey.split(':',1)[0]);
  if(round>6)continue;
  const alternatives=x.eligible.filter(a=>a!==x.chosen).slice(0,3);
  for(let n=0;n<alternatives.length;n++){
   const memory=new Map([[x.stateKey,[x.chosen,...alternatives.slice(0,n)]]]);
   proposals.push({round,index:n,memory});
  }
 }
 const trainingSeeds=[1409,1523,1667,1777,1901,2027];
 const validationSeeds=[2203,2347,2477,2609,2741,2857,2999,3109,3251,3389,3517,3659];
 const baselineCache=new Map();
 const base=(round,forkSeed)=>{
  const k=round+':'+forkSeed;
  if(!baselineCache.has(k))baselineCache.set(k,run(new Map(),'safe',greedy(seed,round,forkSeed)));
  return baselineCache.get(k);
 };
 const passed=[];let tested=0,screened=0,work=0;
 for(const c of proposals){
  const repeat=run(c.memory,'safe',greedy(seed));tested++;work+=repeat.work;
  if(repeat.winner!=='black'||!summary(repeat).changed)continue;
  screened++;
  const trials=trainingSeeds.map(forkSeed=>{
   const before=base(c.round,forkSeed),after=run(c.memory,'safe',greedy(seed,c.round,forkSeed));
   work+=after.work;assert.ok(summary(after).changed>0);
   return {before:before.winner,after:after.winner};
  });
  const regressions=trials.filter(x=>x.before==='black'&&x.after!=='black').length;
  const gains=trials.filter(x=>x.before!=='black'&&x.after==='black').length;
  if(regressions===0&&gains>0)passed.push({...c,gains,repeat:summary(repeat)});
 }
 // No access to the validation outcomes until the selection is locked.
 passed.sort((a,b)=>b.gains-a.gains||a.round-b.round||a.index-b.index);
 const chosen=passed[0];
 let validation=[];
 if(chosen){
  validation=validationSeeds.map(forkSeed=>{
   const before=base(chosen.round,forkSeed),after=run(chosen.memory,'safe',greedy(seed,chosen.round,forkSeed));
   assert.ok(summary(after).changed>0);
   return {forkSeed,before:before.winner,after:after.winner,changed:summary(after).changed};
  });
 }
 third.push({seed,tested,screened,passed:passed.length,screeningWork:work,
 chosen:chosen?{round:chosen.round,alternative:chosen.index,gains:chosen.gains,repeat:chosen.repeat}:null,
 validation,validationRegressions:validation.filter(x=>x.before==='black'&&x.after!=='black').length,
 validationGains:validation.filter(x=>x.before!=='black'&&x.after==='black').length});
}
console.log(JSON.stringify({experiment:'conservative_selection_blind_validation',third,note:'No changes to game. Screening uses synthetic continuations and is not yet a practical device-side algorithm. Validation failures mean reject or redesign, not tune on these same holdouts.'}));

}
// Fourth experiment: incremental learner, without synthetic search on device.
// Only past real game traces and results are available to the learner.
// One trial at a time; never replace a confirmed override on a mere loss.
// Cap memory and rollback a confirmed override if it causes a later defeat.
function createLearner(saved=null){
 const MAX_ACCEPTED=8,MAX_HISTORY=24,MAX_BYTES=65536;
 let accepted=new Map(saved?.accepted||[]),history=new Map(saved?.history||[]),pending=saved?.pending||null,stats={trials:0,promotions:0,rejections:0,rollbacks:0,misses:0};
 const touch=(m,k,v,limit)=>{m.delete(k);m.set(k,v);while(m.size>limit)m.delete(m.keys().next().value)};
 const snapshot=()=>({accepted:[...accepted],history:[...history],pending});
 const bytes=()=>Buffer.byteLength(JSON.stringify(snapshot()));
 const trim=()=>{while(bytes()>MAX_BYTES&&history.size)history.delete(history.keys().next().value);while(bytes()>MAX_BYTES&&accepted.size)accepted.delete(accepted.keys().next().value);if(bytes()>MAX_BYTES)pending=null;assert.ok(bytes()<=MAX_BYTES)};
 function memory(){const m=new Map(accepted);if(pending)m.set(pending.key,pending.used);return m}
 function observe(result){
  if(!['white','black'].includes(result.winner))return;
  const wasUsed=pending&&result.trace.some(x=>x.stateKey===pending.key&&x.changed&&x.chosen===pending.choice);
  if(pending){
   if(wasUsed){
    if(result.winner==='black'){
     pending.wins++;
     if(pending.wins>=2){
      touch(accepted,pending.key,pending.used,MAX_ACCEPTED);stats.promotions++;pending=null;
     }
    }else{stats.rejections++;pending=null;}
   }else if(++pending.misses>=3){stats.misses++;pending=null;}
  }
  if(result.winner==='white'){
   // Preserve unrelated knowledge, remove only the last applied confirmed
   // change on this loss. This is conservative, not causal proof.
   const affected=[...result.trace].reverse().find(x=>x.changed&&accepted.has(x.stateKey));
   if(affected){accepted.delete(affected.stateKey);stats.rollbacks++}
   if(!pending){
    // Prefer earlier decisions after exhausting middle-game opportunities.
    const order=[4,5,6,3,2,1,7,8,9];
    const trace=[...result.trace].filter(x=>!accepted.has(x.stateKey)&&x.eligible.length>1&&Number(x.stateKey.split(':',1)[0])<10)
     .sort((a,b)=>order.indexOf(Number(a.stateKey.split(':',1)[0]))-order.indexOf(Number(b.stateKey.split(':',1)[0])));
    for(const x of trace){
     const alternatives=x.eligible.filter(a=>a!==x.base).slice(0,3);
     const seen=history.get(x.stateKey)||[];
     const choice=alternatives.find(a=>!seen.includes(a));
     if(!choice)continue;
     const used=[x.base,...alternatives.slice(0,alternatives.indexOf(choice))];
     touch(history,x.stateKey,[...seen,choice],MAX_HISTORY);
     pending={key:x.stateKey,used,choice,wins:0,misses:0};stats.trials++;break;
    }
   }
  }
  trim();
 }
 return {memory,observe,snapshot,bytes,stats};
}
if(!onlySeventh){
const fourth=[];
const sequences=[
 {name:'repeat7',seeds:Array(20).fill(7)},
 {name:'repeat61',seeds:Array(20).fill(61)},
 {name:'repeat311',seeds:Array(20).fill(311)},
 {name:'mixed',seeds:Array.from({length:36},(_,i)=>[7,61,311,29,113,197][i%6])}
];
for(const seq of sequences){
 let learner=createLearner(),before=[],after=[],trace=[],maxBytes=0;
 for(const [index,seed] of seq.seeds.entries()){
  const old=run(new Map(),'safe',greedy(seed)),game=run(learner.memory(),'safe',greedy(seed));
  if(index===0){assert.equal(game.winner,old.winner);assert.equal(summary(game).changed,0)}
  before.push(old.winner);after.push(game.winner);
  learner.observe(game);maxBytes=Math.max(maxBytes,learner.bytes());
  trace.push({game:index+1,seed,old:old.winner,actual:game.winner,changed:summary(game).changed,confirmed:learner.snapshot().accepted.length,pending:!!learner.snapshot().pending});
  // Round trip simulates page reload; history and choices are plain data.
  if(index===9){
   const serialized=JSON.stringify(learner.snapshot()),copy=createLearner(JSON.parse(serialized));
   assert.deepEqual([...copy.memory()],[...learner.memory()]);
   assert.deepEqual(copy.snapshot(),learner.snapshot());
   const priorStats={...learner.stats};learner=copy;Object.assign(learner.stats,priorStats);
  }
 }
 // Test confirmed memory on new continuations that actually reach the learned
 // position; unrelated random openings often exercise no learned decision.
 const shared=[],confirmedMemory=new Map(learner.snapshot().accepted),seenKeys=new Set();
 for(const seed of [...new Set(seq.seeds)]){
  const origin=run(confirmedMemory,'safe',greedy(seed));
  for(const x of origin.trace){
   if(!x.changed||!confirmedMemory.has(x.stateKey)||seenKeys.has(x.stateKey))continue;
   seenKeys.add(x.stateKey);
   const round=Number(x.stateKey.split(':',1)[0]);
   const without=new Map(confirmedMemory);without.delete(x.stateKey);
   const trials=[];
   for(const forkSeed of [5501,5651,5801,5953,6101,6257,6407,6551]){
    const player=greedy(seed,round,forkSeed);
    const original=run(new Map(),'safe',player),prior=run(without,'safe',player),actual=run(confirmedMemory,'safe',player);
    const applied=actual.trace.some(t=>t.stateKey===x.stateKey&&t.changed);
    assert.ok(applied,'shared prefix must exercise the chosen memory');
    trials.push({forkSeed,original:original.winner,prior:prior.winner,actual:actual.winner,applied});
   }
   shared.push({seed,round,trials,originalRegressions:trials.filter(t=>t.original==='black'&&t.actual!=='black').length,priorRegressions:trials.filter(t=>t.prior==='black'&&t.actual!=='black').length,originalGains:trials.filter(t=>t.original!=='black'&&t.actual==='black').length});
  }
 }
 console.log(JSON.stringify({experiment:'confirmed_memory_shared_prefix',sequence:seq.name,confirmed:confirmedMemory.size,exercised:seenKeys.size,shared}));
 const holdouts=[];
 for(const seed of [4019,4133,4253,4391,4513,4637,4751,4871,4999,5107,5227,5347]){
  const old=run(new Map(),'safe',greedy(seed)),game=run(new Map(learner.snapshot().accepted),'safe',greedy(seed));
  holdouts.push({seed,old:old.winner,actual:game.winner,changed:summary(game).changed});
 }
 fourth.push({name:seq.name,games:seq.seeds.length,beforeWins:before.filter(x=>x==='black').length,afterWins:after.filter(x=>x==='black').length,regressions:trace.filter(x=>x.old==='black'&&x.actual!=='black').length,gains:trace.filter(x=>x.old!=='black'&&x.actual==='black').length,trace,stats:learner.stats,confirmed:learner.snapshot().accepted.length,maxBytes,holdouts,holdoutRegressions:holdouts.filter(x=>x.old==='black'&&x.actual!=='black').length,holdoutGains:holdouts.filter(x=>x.old!=='black'&&x.actual==='black').length});
}
console.log(JSON.stringify({experiment:'incremental_no_extra_search',fourth,note:'Prototype only. Two wins confirm a trial, but no global monotonic-strength guarantee. Holdouts with zero changed decisions do not establish safety.'}));

}
// Fifth experiment: keep different pending lessons independently, with a
// bounded queue and at most one trial actually applied in each match.
// Missing a position does not erase a useful lesson just because the user
// alternates strategies. No speculative rollout at learning time.
function createQueuedLearner(saved=null,priority=[4,5,6,3,2,1,7,8,9]){
 const accepted=new Map(saved?.accepted||[]),pending=new Map(saved?.pending||[]),history=new Map(saved?.history||[]);
 const stats={trials:0,promotions:0,rejections:0,rollbacks:0,evictions:0};
 const MAX_BYTES=65536;
 const snapshot=()=>({accepted:[...accepted],pending:[...pending],history:[...history]});
 const bytes=()=>Buffer.byteLength(JSON.stringify(snapshot()));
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
   const order=priority;
   const trace=result.trace.filter(x=>canLearn(x)&&!accepted.has(x.stateKey)&&!pending.has(x.stateKey)&&x.eligible.length>1&&Number(x.stateKey.split(':',1)[0])<experimentalLimit)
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
if(!onlySeventh){
const fifth=[];
for(const seq of [
 {name:'mixed72',games:Array.from({length:72},(_,i)=>({seed:[7,61,311,29,113,197][i%6]}))},
 {name:'shared_prefix60',games:Array.from({length:60},(_,i)=>({seed:[7,61,311][i%3],forkRound:6,forkSeed:7001+Math.floor(i/3)*37}))}
]){
 const variants=[['old_single_trial',createLearner],['queued_trials',createQueuedLearner]];
 for(const [name,factory] of variants){
  let learner=factory(),results=[],maxBytes=0,work=0;
  for(const [index,spec] of seq.games.entries()){
   const player=greedy(spec.seed,spec.forkRound,spec.forkSeed);
   const old=run(new Map(),'safe',player),actual=run(learner.memory(),'safe',player);
   if(index===0){assert.equal(actual.winner,old.winner);assert.equal(summary(actual).changed,0)}
   results.push({old:old.winner,actual:actual.winner,changed:summary(actual).changed,work:actual.work,oldWork:old.work});
   learner.observe(actual);maxBytes=Math.max(maxBytes,learner.bytes());work+=actual.work;
   if(index===29){
    const saved=JSON.parse(JSON.stringify(learner.snapshot())),copy=factory(saved);
    assert.deepEqual(copy.snapshot(),saved);assert.deepEqual([...copy.memory()],[...learner.memory()]);
    const stats={...learner.stats};learner=copy;Object.assign(learner.stats,stats);
   }
  }
  const chunks=[];for(let i=0;i<results.length;i+=12){const c=results.slice(i,i+12);chunks.push({start:i+1,oldWins:c.filter(x=>x.old==='black').length,wins:c.filter(x=>x.actual==='black').length,regressions:c.filter(x=>x.old==='black'&&x.actual!=='black').length,changed:c.filter(x=>x.changed>0).length})}
  fifth.push({sequence:seq.name,variant:name,games:results.length,oldWins:results.filter(x=>x.old==='black').length,wins:results.filter(x=>x.actual==='black').length,gains:results.filter(x=>x.old!=='black'&&x.actual==='black').length,regressions:results.filter(x=>x.old==='black'&&x.actual!=='black').length,changed:results.filter(x=>x.changed>0).length,confirmed:learner.snapshot().accepted.length,maxBytes,work,stats:learner.stats,chunks});
 }
}
console.log(JSON.stringify({experiment:'queued_incremental_lessons',fifth,note:'Offline experiment; temporary trial losses are possible. Mixed and varied continuations test whether learning persists; no claim of monotonic improvement.'}));

}
// Sixth experiment: pace growth by repeated evidence rather than increasing
// CPU difficulty globally. Each first loss only records the actual line.
// A second identical loss permits at most one new candidate. Existing trials
// still get their outcomes processed, even when no new candidate is permitted.
function createPacedLearner(saved=null){
 const core=createQueuedLearner(saved?.core),evidence=new Map(saved?.evidence||[]);
 let recorded=0,armed=0;
 const snapshot=()=>({core:core.snapshot(),evidence:[...evidence]});
 const bytes=()=>Buffer.byteLength(JSON.stringify(snapshot()));
 function observe(result){
  if(!['white','black'].includes(result.winner))return;
  let allow=false;
  if(result.winner==='white'){
   // Hash the actual sequence, not just a shared early position. No future
   // information, speculative search, personal data or server access.
   const k=createHash('sha256').update(JSON.stringify(result.trace.map(x=>[x.stateKey,x.chosen]))).digest('hex');
   const count=(evidence.get(k)||0)+1;
   evidence.delete(k);evidence.set(k,count);recorded++;
   if(count>=2){allow=true;armed++;evidence.delete(k)}
   while(evidence.size>32)evidence.delete(evidence.keys().next().value);
  }
  const before=core.stats.trials;
  core.observe(result,allow);
  assert.ok(core.stats.trials-before<=(allow?1:0),'one new candidate only on repeated defeat');
  while(bytes()>65536&&evidence.size)evidence.delete(evidence.keys().next().value);
 }
 return {memory:core.memory,observe,snapshot,bytes,stats:core.stats,evidenceStats:()=>({recorded,armed})};
}
if(!onlySeventh){
const sixth=[];
for(const seq of [
 ...[7,61,311].map(seed=>({name:'repeat'+seed,games:Array.from({length:12},()=>({seed}))})),
 {name:'mixed72',games:Array.from({length:72},(_,i)=>({seed:[7,61,311,29,113,197][i%6]}))},
 {name:'shared_prefix60',games:Array.from({length:60},(_,i)=>({seed:[7,61,311][i%3],forkRound:6,forkSeed:7001+Math.floor(i/3)*37}))}
]){
 let learner=createPacedLearner(),rows=[],maxBytes=0;
 for(const [i,spec] of seq.games.entries()){
  const player=greedy(spec.seed,spec.forkRound,spec.forkSeed);
  const old=run(new Map(),'safe',player),actual=run(learner.memory(),'safe',player);
  const changed=summary(actual).changed;
  if(i===0)assert.equal(changed,0,'first game stays original');
  if(i===1)assert.equal(changed,0,'one loss does not yet arm a trial');
  const oldTrials=learner.stats.trials;
  learner.observe(actual);
  assert.ok(learner.stats.trials-oldTrials<=1);
  assert.ok(actual.winner==='white'||learner.stats.trials===oldTrials,'no new learning on CPU victory');
  maxBytes=Math.max(maxBytes,learner.bytes());
  rows.push({old:old.winner,actual:actual.winner,changed,confirmed:learner.snapshot().core.accepted.length,newTrial:learner.stats.trials-oldTrials});
  if(i===5){
   const saved=JSON.parse(JSON.stringify(learner.snapshot()));
   const copy=createPacedLearner(saved);
   assert.deepEqual(copy.snapshot(),saved);assert.deepEqual([...copy.memory()],[...learner.memory()]);
  }
 }
 const chunks=[];for(let i=0;i<rows.length;i+=12){const c=rows.slice(i,i+12);chunks.push({start:i+1,oldWins:c.filter(x=>x.old==='black').length,wins:c.filter(x=>x.actual==='black').length,regressions:c.filter(x=>x.old==='black'&&x.actual!=='black').length,changed:c.filter(x=>x.changed>0).length})}
 // New continuation seeds are not used by the learner. Test only actual
 // shared learned positions and freeze the policy for this audit.
 const confirmed=new Map(learner.snapshot().core.accepted),seen=new Set(),audit=[];
 for(const seed of [...new Set(seq.games.map(g=>g.seed))]){
  const origin=run(confirmed,'safe',greedy(seed));
  for(const x of origin.trace){
   if(!x.changed||!confirmed.has(x.stateKey)||seen.has(x.stateKey))continue;
   seen.add(x.stateKey);const round=Number(x.stateKey.split(':',1)[0]),trials=[];
   for(const forkSeed of [8171,8291,8419,8537,8663,8779]){
    const player=greedy(seed,round,forkSeed);
    const old=run(new Map(),'safe',player),actual=run(confirmed,'safe',player);
    assert.ok(actual.trace.some(t=>t.stateKey===x.stateKey&&t.changed));
    trials.push({old:old.winner,actual:actual.winner});
   }
   audit.push({round,tests:trials.length,regressions:trials.filter(t=>t.old==='black'&&t.actual!=='black').length,gains:trials.filter(t=>t.old!=='black'&&t.actual==='black').length});
  }
 }
 sixth.push({sequence:seq.name,games:rows.length,oldWins:rows.filter(x=>x.old==='black').length,wins:rows.filter(x=>x.actual==='black').length,gains:rows.filter(x=>x.old!=='black'&&x.actual==='black').length,regressions:rows.filter(x=>x.old==='black'&&x.actual!=='black').length,firstChanged:rows.findIndex(x=>x.changed>0)+1,firstConfirmed:rows.findIndex(x=>x.confirmed>0)+1,maxBytes,stats:learner.stats,evidence:learner.evidenceStats(),chunks,audit});
}
console.log(JSON.stringify({experiment:'paced_repeated_loss_evidence',sixth,note:'Two matching losses before a new trial is an experimental pacing choice, not an approved final rule. No production changes.'}));

}
// Seventh experiment: a past win protects the original decision at that
// exact board state. Require two observed CPU defeats before proposing a
// different move, but allow different continuations to supply the evidence.
// No new rollout, at most one proposal per loss and one live trial per game.
function createWinAwareLearner(saved=null,priority,lossThreshold=2){
 const core=createQueuedLearner(saved?.core,priority);
 const evidence=new Map(saved?.evidence||[]);
 const stats={protected:0,losses:0,wins:0};
 const snapshot=()=>({core:core.snapshot(),evidence:[...evidence]});
 const bytes=()=>Buffer.byteLength(JSON.stringify(snapshot()));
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
   return !!e&&e.losses>=lossThreshold;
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
if(process.env.ADAPTIVE_STAGE==='7'){
 const seventh=[];
 for(const seq of [
  ...[7,61,311].map(seed=>({name:'repeat'+seed,games:Array.from({length:12},()=>({seed}))})),
  {name:'mixed72',games:Array.from({length:72},(_,i)=>({seed:[7,61,311,29,113,197][i%6]}))},
  {name:'shared_prefix60_new',games:Array.from({length:60},(_,i)=>({seed:[7,61,311][i%3],forkRound:6,forkSeed:9209+Math.floor(i/3)*41}))}
 ]){
  // Same legal opponent sequence for each learner. New seeds were not used
  // in earlier experiments. Keep a single baseline run per game.
  const players=seq.games.map(spec=>greedy(spec.seed,spec.forkRound,spec.forkSeed));
  const baseline=players.map(p=>run(new Map(),'safe',p));
  for(const [name,factory] of [['paced_exact_line',createPacedLearner],['win_aware',createWinAwareLearner]]){
   let learner=factory(),rows=[],maxBytes=0;
   for(const [i,player] of players.entries()){
    const old=baseline[i],actual=run(learner.memory(),'safe',player);
    const changed=summary(actual).changed;
    if(i<2)assert.equal(changed,0,'first loss only records evidence');
    const oldTrials=learner.stats.trials;
    learner.observe(actual);
    assert.ok(learner.stats.trials-oldTrials<=(actual.winner==='white'?1:0));
    maxBytes=Math.max(maxBytes,learner.bytes());
    rows.push({old:old.winner,actual:actual.winner,changed});
    if(i===5){
     const saved=JSON.parse(JSON.stringify(learner.snapshot())),copy=factory(saved);
     assert.deepEqual(copy.snapshot(),saved);assert.deepEqual([...copy.memory()],[...learner.memory()]);
     const previous={...learner.stats};learner=copy;Object.assign(learner.stats,previous);
    }
   }
   const chunks=[];
   for(let i=0;i<rows.length;i+=12){const c=rows.slice(i,i+12);chunks.push({start:i+1,oldWins:c.filter(x=>x.old==='black').length,wins:c.filter(x=>x.actual==='black').length,regressions:c.filter(x=>x.old==='black'&&x.actual!=='black').length,changed:c.filter(x=>x.changed>0).length})}
   const confirmed=new Map(learner.snapshot().core.accepted),seen=new Set(),audit=[];
   for(const seed of [...new Set(seq.games.map(g=>g.seed))]){
    const origin=run(confirmed,'safe',greedy(seed));
    for(const x of origin.trace){
     if(!x.changed||!confirmed.has(x.stateKey)||seen.has(x.stateKey))continue;
     seen.add(x.stateKey);const round=Number(x.stateKey.split(':',1)[0]),trials=[];
     for(const forkSeed of [11003,11113,11243,11351,11467,11579]){
      const p=greedy(seed,round,forkSeed),old=run(new Map(),'safe',p),actual=run(confirmed,'safe',p);
      assert.ok(actual.trace.some(t=>t.stateKey===x.stateKey&&t.changed));
      trials.push({old:old.winner,actual:actual.winner});
     }
     audit.push({round,tests:trials.length,regressions:trials.filter(t=>t.old==='black'&&t.actual!=='black').length,gains:trials.filter(t=>t.old!=='black'&&t.actual==='black').length});
    }
   }
   seventh.push({sequence:seq.name,variant:name,games:rows.length,oldWins:rows.filter(x=>x.old==='black').length,wins:rows.filter(x=>x.actual==='black').length,regressions:rows.filter(x=>x.old==='black'&&x.actual!=='black').length,gains:rows.filter(x=>x.old!=='black'&&x.actual==='black').length,firstChanged:rows.findIndex(x=>x.changed>0)+1,confirmed:confirmed.size,maxBytes,stats:learner.stats,chunks,audit});
  }
 }
 console.log(JSON.stringify({experiment:'win_aware_paced_learning',seventh,note:'Past wins are observational evidence, not a proof of causality or future strength. No production changes.'}));
}

// Eighth experiment: enforce preservation of safe pressure on the opponent,
// and separately test preservation of safe future approach distances.
// These are comparisons of existing key entries, not extra game-tree searches.
if(process.env.ADAPTIVE_STAGE==='8'){
 const eighth=[];
 for(const seq of [
  ...[7,61,311].map(seed=>({name:'repeat'+seed,games:Array.from({length:12},()=>({seed}))})),
  {name:'mixed48',games:Array.from({length:48},(_,i)=>({seed:[7,61,311,29,113,197][i%6]}))},
  {name:'shared48_fresh',games:Array.from({length:48},(_,i)=>({seed:[7,61,311][i%3],forkRound:6,forkSeed:13001+Math.floor(i/3)*43}))}
 ]){
  const players=seq.games.map(spec=>greedy(spec.seed,spec.forkRound,spec.forkSeed));
  const baseline=players.map(p=>run(new Map(),'safe',p));
  for(const mode of ['safe','pressure','distance']){
   const learner=createWinAwareLearner(),rows=[];let maxBytes=0;
   for(const [i,player] of players.entries()){
    const old=baseline[i],actual=run(learner.memory(),mode,player);
    const changed=summary(actual).changed;
    if(!changed){assert.equal(actual.winner,old.winner);assert.equal(actual.work,old.work);}
    if(i<2)assert.equal(changed,0);
    const prior=learner.stats.trials;learner.observe(actual);
    assert.ok(learner.stats.trials-prior<=(actual.winner==='white'?1:0));
    maxBytes=Math.max(maxBytes,learner.bytes());rows.push({old:old.winner,actual:actual.winner,changed});
   }
   const confirmed=new Map(learner.snapshot().core.accepted),seen=new Set(),audit=[];
   for(const seed of [...new Set(seq.games.map(g=>g.seed))]){
    const origin=run(confirmed,mode,greedy(seed));
    for(const x of origin.trace){
     if(!x.changed||!confirmed.has(x.stateKey)||seen.has(x.stateKey))continue;
     seen.add(x.stateKey);const round=Number(x.stateKey.split(':',1)[0]),trials=[];
     for(const forkSeed of [15101,15217,15331,15443,15559,15671,15787,15889]){
      const p=greedy(seed,round,forkSeed),old=run(new Map(),'safe',p),actual=run(confirmed,mode,p);
      assert.ok(actual.trace.some(t=>t.stateKey===x.stateKey&&t.changed));
      trials.push({old:old.winner,actual:actual.winner});
     }
     audit.push({round,tests:trials.length,regressions:trials.filter(t=>t.old==='black'&&t.actual!=='black').length,gains:trials.filter(t=>t.old!=='black'&&t.actual==='black').length});
    }
   }
   eighth.push({sequence:seq.name,mode,games:rows.length,oldWins:rows.filter(x=>x.old==='black').length,wins:rows.filter(x=>x.actual==='black').length,regressions:rows.filter(x=>x.old==='black'&&x.actual!=='black').length,gains:rows.filter(x=>x.old!=='black'&&x.actual==='black').length,firstChanged:rows.findIndex(x=>x.changed>0)+1,confirmed:confirmed.size,maxBytes,stats:learner.stats,audit});
  }
 }
 console.log(JSON.stringify({experiment:'tactical_pressure_guard',eighth,note:'Guards use existing evaluation vector only; no extra search. No production change.'}));
}

// Ninth experiment: repeatedly face the independently verified real winning
// input log. The opponent follows it only while the complete public board
// state agrees with the reference, then switches to a legal reply policy.
// Compare candidate ordering, not additional searches or difficulty buffs.
if(process.env.ADAPTIVE_STAGE==='9'){
 const reference=createMissionReplay('mission05'),expected=[];
 const stateKey=g=>JSON.stringify(g.state());
 for(const input of mission05Win){expected.push(stateKey(reference));assert.ok(reference.input(input))}
 assert.equal(reference.state().winner,'white');
 function recordedOpponent(seed){
  return g=>{
   for(const [i,input] of mission05Win.entries()){
    if(g.state().phase==='end')return 'ended';
    if(stateKey(g)!==expected[i])return greedy(seed)(g);
    assert.ok(g.input(input),'unchanged reference state accepts input');
   }
   return g.state().phase==='end'?'ended':greedy(seed)(g);
  }
 }
 const ninth=[];
 for(const [name,priority] of [
  ['current_middle',[4,5,6,3,2,1,7,8,9]],
  ['early_first',[1,2,3,4,5,6,7,8,9]],
  ['late_first',[9,8,7,6,5,4,3,2,1]]
 ]){
  for(const seq of [
   {name:'repeat18',seeds:Array(18).fill(173)},
   {name:'varied24',seeds:Array.from({length:24},(_,i)=>17011+i*47)}
  ]){
   let learner=createWinAwareLearner(null,priority),rows=[],maxBytes=0;
   for(const [i,seed] of seq.seeds.entries()){
    const result=run(learner.memory(),'safe',recordedOpponent(seed));
    assert.equal(result.phase,'end','legal opponent finishes');
    const changed=summary(result).changed,prior=learner.stats.trials;
    if(i<2){assert.equal(result.winner,'white');assert.equal(changed,0)}
    learner.observe(result);
    assert.ok(learner.stats.trials-prior<=(result.winner==='white'?1:0));
    maxBytes=Math.max(maxBytes,learner.bytes());
    rows.push({game:i+1,winner:result.winner,round:result.round,changed,changedRounds:result.trace.filter(x=>x.changed).map(x=>Number(x.stateKey.split(':',1)[0])),confirmed:learner.snapshot().core.accepted.length,newTrial:learner.stats.trials-prior});
    if(i===8){
     const snap=JSON.parse(JSON.stringify(learner.snapshot())),copy=createWinAwareLearner(snap,priority);
     assert.deepEqual(copy.snapshot(),snap);assert.deepEqual([...copy.memory()],[...learner.memory()]);
     const priorStats={...learner.stats};learner=copy;Object.assign(learner.stats,priorStats);
    }
   }
   const confirmed=new Map(learner.snapshot().core.accepted);
   const audit=[18013,18121,18233,18341,18451,18563,18671,18787].map(seed=>{
    const result=run(confirmed,'safe',recordedOpponent(seed));
    assert.equal(result.phase,'end');
    return {winner:result.winner,changed:summary(result).changed};
   });
   ninth.push({name,sequence:seq.name,games:rows.length,wins:rows.filter(x=>x.winner==='black').length,firstWin:rows.findIndex(x=>x.winner==='black')+1,firstChange:rows.findIndex(x=>x.changed>0)+1,confirmed:confirmed.size,maxBytes,stats:learner.stats,rows,audit});
  }
 }
 console.log(JSON.stringify({experiment:'real_fixture_multi_loss_learning',ninth,note:'Offline legal replay of known clear and varied replies after board divergence. Baseline known clear is not a broad regression benchmark; prior shared-position regressions remain open.'}));
}

// Tenth experiment: separate the amount of learning per defeat from its
// latency. One or two losses before a trial, identical one-candidate cap.
if(process.env.ADAPTIVE_STAGE==='10'){
 const ref=createMissionReplay('mission05'),expected=[];
 for(const input of mission05Win){expected.push(JSON.stringify(ref.state()));assert.ok(ref.input(input))}
 assert.equal(ref.state().winner,'white');
 const recorded=seed=>g=>{
  for(const [i,input] of mission05Win.entries()){
   if(g.state().phase==='end')return 'ended';
   if(JSON.stringify(g.state())!==expected[i])return greedy(seed)(g);
   assert.ok(g.input(input));
  }
  return g.state().phase==='end'?'ended':greedy(seed)(g);
 };
 const sequences=[
  {name:'known_repeat12',players:Array.from({length:12},()=>recorded(173))},
  {name:'known_varied24',players:Array.from({length:24},(_,i)=>recorded(19001+i*53))},
  {name:'mixed36',players:Array.from({length:36},(_,i)=>greedy([7,61,311,29,113,197][i%6]))},
  {name:'shared36_fresh',players:Array.from({length:36},(_,i)=>greedy([7,61,311][i%3],6,21001+Math.floor(i/3)*59))}
 ];
 const tenth=[];
 for(const seq of sequences){
  const baseline=seq.players.map(p=>run(new Map(),'safe',p));
  for(const threshold of [1,2]){
   let learner=createWinAwareLearner(null,undefined,threshold),rows=[],maxBytes=0;
   for(const [i,p] of seq.players.entries()){
    const old=baseline[i],actual=run(learner.memory(),'safe',p);
    assert.equal(actual.phase,'end');
    const changed=summary(actual).changed;
    if(i===0||threshold===2&&i===1)assert.equal(changed,0);
    const prior=learner.stats.trials;learner.observe(actual);
    assert.ok(learner.stats.trials-prior<=(actual.winner==='white'?1:0));
    assert.ok(actual.trace.filter(x=>x.trial).length<=1);
    rows.push({old:old.winner,actual:actual.winner,changed,trial:actual.trace.some(x=>x.trial)});
    maxBytes=Math.max(maxBytes,learner.bytes());
    if(i===5){
     const snap=JSON.parse(JSON.stringify(learner.snapshot())),copy=createWinAwareLearner(snap,undefined,threshold);
     assert.deepEqual(copy.snapshot(),snap);assert.deepEqual([...copy.memory()],[...learner.memory()]);
     const priorStats={...learner.stats};learner=copy;Object.assign(learner.stats,priorStats);
    }
   }
   const chunks=[];
   for(let i=0;i<rows.length;i+=6){const c=rows.slice(i,i+6);chunks.push({start:i+1,oldWins:c.filter(x=>x.old==='black').length,wins:c.filter(x=>x.actual==='black').length,regressions:c.filter(x=>x.old==='black'&&x.actual!=='black').length})}
   const confirmed=new Map(learner.snapshot().core.accepted),audit=[];
   for(const seed of [7,61,311]){
    const origin=run(confirmed,'safe',greedy(seed));
    for(const x of origin.trace){
     if(!x.changed||!confirmed.has(x.stateKey))continue;
     const round=Number(x.stateKey.split(':',1)[0]);
     for(const fork of [23003,23117,23227,23339,23447,23557]){
      const p=greedy(seed,round,fork),old=run(new Map(),'safe',p),actual=run(confirmed,'safe',p);
      assert.ok(actual.trace.some(t=>t.changed&&t.stateKey===x.stateKey));
      audit.push({old:old.winner,actual:actual.winner});
     }
    }
   }
   tenth.push({sequence:seq.name,threshold,games:rows.length,oldWins:rows.filter(x=>x.old==='black').length,wins:rows.filter(x=>x.actual==='black').length,regressions:rows.filter(x=>x.old==='black'&&x.actual!=='black').length,gains:rows.filter(x=>x.old!=='black'&&x.actual==='black').length,firstChange:rows.findIndex(x=>x.changed>0)+1,firstWin:rows.findIndex(x=>x.actual==='black')+1,confirmed:confirmed.size,maxBytes,stats:learner.stats,chunks,audit:{games:audit.length,regressions:audit.filter(x=>x.old==='black'&&x.actual!=='black').length,gains:audit.filter(x=>x.old!=='black'&&x.actual==='black').length}});
  }
 }
 console.log(JSON.stringify({experiment:'one_loss_vs_two_loss',tenth,note:'One loss may propose one candidate for next match, not a global buff. No production changes.'}));
}

// Eleventh experiment: before exposing a new move to a player, compare one
// proposed change against the prior CPU on three bounded legal continuations.
// This is an offline feasibility test, not a production or mobile worker yet.
if(['11','12'].includes(process.env.ADAPTIVE_STAGE)){
 const vetoOnly=process.env.ADAPTIVE_STAGE==='12';
 const ref=createMissionReplay('mission05'),expected=[];
 for(const input of mission05Win){expected.push(JSON.stringify(ref.state()));assert.ok(ref.input(input))}
 assert.equal(ref.state().winner,'white');
 const recorded=seed=>g=>{
  for(const [i,input] of mission05Win.entries()){
   if(g.state().phase==='end')return 'ended';
   if(JSON.stringify(g.state())!==expected[i])return greedy(seed)(g);
   assert.ok(g.input(input));
  }
  return g.state().phase==='end'?'ended':greedy(seed)(g);
 };
 function recordPrefix(player){return g=>{
  const input=g.input,events=[];
  g.input=event=>{
   const n=g.trace().length,ok=input(event);
   if(ok){events.push([...event]);for(const x of g.trace().slice(n))x.prefix=events.slice()}
   return ok;
  };
  return player(g);
 }}
 function fromPrefix(prefix,seed){return g=>{
  for(const event of prefix){if(g.state().phase==='end'||!g.input(event))return 'prefix_invalid'}
  return g.state().phase==='end'?'ended':greedy(seed)(g);
 }}
 const sequences=[
  {name:'known_repeat12',players:Array.from({length:12},()=>recorded(173))},
  {name:'known_varied18',players:Array.from({length:18},(_,i)=>recorded(25001+i*61))},
  {name:'mixed24',players:Array.from({length:24},(_,i)=>greedy([7,61,311,29,113,197][i%6]))},
  {name:'shared24_fresh',players:Array.from({length:24},(_,i)=>greedy([7,61,311][i%3],6,26003+Math.floor(i/3)*67))}
 ];
 const eleventh=[];
 for(const seq of sequences){
  const baseline=seq.players.map(p=>run(new Map(),'safe',p));
  for(const pairCount of (vetoOnly?[0,1,3]:[0,3])){
   const screened=pairCount>0;
   let learner=createWinAwareLearner(null,undefined,1),rows=[],validation={proposed:0,accepted:0,rejected:0,invalid:0,work:0,maxWork:0,ms:0,maxMs:0},maxBytes=0;
   for(const [i,p] of seq.players.entries()){
    const before=learner.snapshot(),memory=learner.memory();
    const actual=run(memory,'safe',recordPrefix(p)),old=baseline[i];
    assert.equal(actual.phase,'end');if(i===0)assert.equal(summary(actual).changed,0);
    const prevTrials=learner.stats.trials;learner.observe(actual);
    assert.ok(learner.stats.trials-prevTrials<=(actual.winner==='white'?1:0));
    if(screened&&learner.stats.trials>prevTrials){
     validation.proposed++;
     const after=learner.snapshot(),oldHistory=new Map(before.core.history);
     const candidate=after.core.pending.find(([k,v])=>!(oldHistory.get(k)||[]).includes(v.choice));
     let ok=false,work=0,ms=0;
     if(candidate){
      const [key,choice]=candidate,x=actual.trace.find(t=>t.stateKey===key);
      if(x?.prefix){
       const modified=new Map(memory);modified.trialKeys=new Set(memory.trialKeys||[]);modified.trialKeys.add(key);modified.set(key,choice.used);
       let gains=0,regressions=0,valid=true;
       for(const seed of [27103,27211,27329].slice(0,pairCount)){
        const a=run(memory,'safe',fromPrefix(x.prefix,seed)),b=run(modified,'safe',fromPrefix(x.prefix,seed));work+=a.work+b.work;ms+=a.ms+b.ms;
        if(a.phase!=='end'||b.phase!=='end'||a.trace.find(t=>t.stateKey===key)?.chosen!==x.chosen||!b.trace.some(t=>t.stateKey===key&&t.chosen===choice.choice&&t.changed)){valid=false;break}
        if(a.winner==='black'&&b.winner!=='black')regressions++;
        if(a.winner!=='black'&&b.winner==='black')gains++;
        if(regressions||work>2000000){valid=false;break}
       }
       ok=valid&&(vetoOnly||gains>0);
      }
      if(!ok){after.core.pending=after.core.pending.filter(([k])=>k!==key);const stats={...learner.stats};learner=createWinAwareLearner(after,undefined,1);Object.assign(learner.stats,stats)}
     }else {validation.invalid++;after.core.pending=before.core.pending;const stats={...learner.stats};learner=createWinAwareLearner(after,undefined,1);Object.assign(learner.stats,stats)}
     if(ok)validation.accepted++;else validation.rejected++;
     validation.work+=work;validation.maxWork=Math.max(validation.maxWork,work);validation.ms+=ms;validation.maxMs=Math.max(validation.maxMs,ms);
    }
    rows.push({old:old.winner,actual:actual.winner,changed:summary(actual).changed});
    maxBytes=Math.max(maxBytes,learner.bytes());
   }
   const confirmed=new Map(learner.snapshot().core.accepted),audit=[],seen=new Set();
   const origins=[...Array.from({length:3},(_,i)=>greedy([7,61,311][i])),recorded(173)];
   for(const p of origins){
    const origin=run(confirmed,'safe',recordPrefix(p));
    for(const x of origin.trace){
     if(!x.changed||!confirmed.has(x.stateKey)||seen.has(x.stateKey)||!x.prefix)continue;
     seen.add(x.stateKey);
     const oldMemory=new Map(confirmed);oldMemory.delete(x.stateKey);
     for(const seed of [28109,28219,28333,28447,28559,28669]){
      const a=run(oldMemory,'safe',fromPrefix(x.prefix,seed)),b=run(confirmed,'safe',fromPrefix(x.prefix,seed));
      if(a.phase==='end'&&b.phase==='end'&&a.trace.some(t=>t.stateKey===x.stateKey)&&b.trace.some(t=>t.stateKey===x.stateKey&&t.changed))audit.push({old:a.winner,actual:b.winner});
     }
    }
   }
   eleventh.push({sequence:seq.name,screened,pairCount,games:rows.length,oldWins:rows.filter(x=>x.old==='black').length,wins:rows.filter(x=>x.actual==='black').length,regressions:rows.filter(x=>x.old==='black'&&x.actual!=='black').length,gains:rows.filter(x=>x.old!=='black'&&x.actual==='black').length,firstChange:rows.findIndex(x=>x.changed>0)+1,confirmed:confirmed.size,maxBytes,validation,audit:{games:audit.length,regressions:audit.filter(x=>x.old==='black'&&x.actual!=='black').length,gains:audit.filter(x=>x.old!=='black'&&x.actual==='black').length}});
  }
 }
 console.log(JSON.stringify({experiment:vetoOnly?'counterfactual_veto_only':'single_candidate_counterfactual_guard',eleventh,note:'One candidate per defeat; neutral simulated results may permit a trial only in stage 12; actual victories still required to confirm. CI computation is not mobile runtime or a global strength guarantee. No production changes.'}));
}

// Stage 13: compare only survival-limit changes first; all initial pieces
// and CPU evaluation are identical. No production changes.
if(process.env.ADAPTIVE_STAGE==='13'){
 const seeds=[7,61,311,29,113,197,30011,30113,30223,30337,30449,30559,30661,30773,30881,30983];
 const known=seed=>g=>{
  for(const input of mission05Win){if(g.state().phase==='end')return 'ended';assert.ok(g.input(input),'known legal input')}
  return g.state().phase==='end'?'ended':greedy(seed)(g);
 };
 const attack=seed=>g=>{
  let rng=seed;
  const click=(k,i)=>assert.ok(g.input([k,i]));
  const action=t=>{const i=g.actions().findIndex(a=>!a.disabled&&(typeof t==='string'?a.text===t:t.test(a.text)));assert.ok(i>=0);click('action',i)};
  for(let n=0;n<experimentalLimit&&g.state().phase==='play';n++){
   const cannon=g.state().cells.findIndex(a=>a.some(p=>p.k==='cannon'&&p.side==='black'&&p.original==='black'));
   const dist=i=>Math.abs(i%5-cannon%5)+Math.abs(Math.floor(i/5)-Math.floor(cannon/5));
   const moves=g.options().filter(m=>['move','merge','melee','shoot','suppress','transform','destroy','deploy'].includes(m.kind)).map(m=>({m,score:g.preview(m)+(m.j===cannon&&['melee','shoot','suppress'].includes(m.kind)?500:0)+(m.i!==undefined&&['move','merge','melee'].includes(m.kind)?35*(dist(m.i)-dist(m.j)):0)})).sort((a,b)=>b.score-a.score);
   if(!moves.length)return 'no_moves';
   rng=(Math.imul(rng,1664525)+1013904223)>>>0;
   const m=moves[Math.floor(rng/4294967296*Math.min(3,moves.length))].m;
   if(m.kind==='deploy'){action(/^兵投入 /);click('board',m.j);continue}
   click('board',m.i);
   if(m.kind==='transform'){action('変形 '+m.form);continue}
   if(m.kind==='destroy'){action('制圧破壊');continue}
   click('board',m.j);if(m.kind!=='move')action({merge:'合流',melee:'格闘',shoot:'射撃',suppress:'制圧'}[m.kind]);
  }
  return g.state().phase==='end'?'ended':'turn_limit';
 };
 const groups=[{name:'survival',players:seeds.map(x=>greedy(x))},{name:'attack',players:seeds.map(x=>attack(x))},{name:'known_clear_continuation',players:seeds.slice(0,8).map(x=>known(x))}];
 const results=[];
 for(const group of groups){
  const games=group.players.map(p=>run(new Map(),'safe',p));
  assert.ok(games.every(x=>x.phase==='end'));
  results.push({group:group.name,games:games.length,cpuWins:games.filter(x=>x.winner==='black').length,playerWins:games.filter(x=>x.winner==='white').length,playerEarlyWins:games.filter(x=>x.winner==='white'&&x.round<experimentalLimit).length,meanRounds:games.reduce((n,x)=>n+x.round,0)/games.length,maxWork:Math.max(...games.map(x=>x.work)),meanWork:Math.round(games.reduce((n,x)=>n+x.work,0)/games.length),maxMs:Math.max(...games.map(x=>x.ms)),rows:games.map(x=>({winner:x.winner,round:x.round,work:x.work}))});
 }
 console.log(JSON.stringify({experiment:'mission05_survival_limit_comparison',limit:experimentalLimit,results,note:'Baseline only. Same legal policies for both limits; early player wins imply cannon defeat. Synthetic policies, not proof of human difficulty.'}));
}

// Release-candidate policy: one changed action total per game, even confirmed.
// Use the browser learner itself and serialize through the real bounded store
// after each completed match, as the actual candidate does.
if(process.env.ADAPTIVE_STAGE==='14'){
 const {createWinAwareLearner:browserLearner}=await import('./mission05-learning-browser-experiment.mjs');
 const {createLearningStore,createLearningLifecycle}=await import('./mission05-learning-storage-experiment.mjs');
 const ref=createMissionReplay('mission05'),expected=[];
 for(const input of mission05Win){expected.push(JSON.stringify(ref.state()));assert.ok(ref.input(input))}
 assert.equal(ref.state().winner,'white');
 const recorded=seed=>g=>{
  for(const [i,input] of mission05Win.entries()){
   if(g.state().phase==='end')return 'ended';
   if(JSON.stringify(g.state())!==expected[i])return greedy(seed)(g);
   assert.ok(g.input(input));
  }
  return g.state().phase==='end'?'ended':greedy(seed)(g);
 };
 const sequences=[
  {name:'known_repeat12',players:Array.from({length:12},()=>recorded(173))},
  {name:'known_varied24',players:Array.from({length:24},(_,i)=>recorded(19001+i*53))},
  {name:'mixed36',players:Array.from({length:36},(_,i)=>greedy([7,61,311,29,113,197][i%6]))},
  {name:'shared36_fresh',players:Array.from({length:36},(_,i)=>greedy([7,61,311][i%3],6,41011+Math.floor(i/3)*59))}
 ];
 const results=[];
 for(const seq of sequences){
  const kv=new Map(),store=createLearningStore({getItem:k=>kv.get(k)||null,setItem:(k,v)=>kv.set(k,v)});
  const life=createLearningLifecycle({store,createLearner:browserLearner});
  const rows=[];let maxBytes=0;
  for(const [i,p] of seq.players.entries()){
   const old=run(new Map(),'safe',p),actual=run(life.begin(),'safe',p);
   assert.equal(old.phase,'end');assert.equal(actual.phase,'end');
   assert.ok(actual.trace.filter(t=>t.changed).length<=1);
   if(i===0){assert.equal(actual.winner,old.winner);assert.equal(actual.trace.filter(t=>t.changed).length,0)}
   for(const t of actual.trace)life.record(t);
   const saved=life.finish(actual.winner);
   if(actual.trace.length)assert.equal(saved,true,'candidate save');
   maxBytes=Math.max(maxBytes,...[...kv.values()].map(v=>Buffer.byteLength(v)));
   rows.push({old:old.winner,actual:actual.winner,changed:actual.trace.some(t=>t.changed)});
  }
  results.push({sequence:seq.name,games:rows.length,oldWins:rows.filter(x=>x.old==='black').length,wins:rows.filter(x=>x.actual==='black').length,regressions:rows.filter(x=>x.old==='black'&&x.actual==='white').length,gains:rows.filter(x=>x.old==='white'&&x.actual==='black').length,changedGames:rows.filter(x=>x.changed).length,maxBytes});
 }
 console.log(JSON.stringify({experiment:'release_candidate_single_change',results,note:'Actual browser learner/store, identical candidate one-change selection on generated replay. Simulated legal policies, not human win rate.'}));
}

// Stage15: user video (last clear, 218–246 seconds). Follow the observed
// right-flank opening, transform to form 2, retreat toward the cannon, and
// capture if legal. Fall back to a legal attack policy when the CPU diverges.
if(['15','16','17','18'].includes(process.env.ADAPTIVE_STAGE)){
 const {createWinAwareLearner}=await import('./mission05-learning-browser-experiment.mjs');
 const {createLearningStore,createLearningLifecycle}=await import('./mission05-learning-storage-experiment.mjs');
 const plan=[{kind:'move',i:27,j:19},{kind:'transform',i:19,j:19,form:2},{kind:'move',i:19,j:24},{kind:'move',i:24,j:28},{kind:'melee',i:28,j:22}];
 const boardInfo=s=>({round:s.round,knight:s.cells.findIndex(a=>a.some(p=>p.k==='knight'&&p.side==='white')),cannon:s.cells.findIndex(a=>a.some(p=>p.k==='cannon'&&p.side==='black')),blackSoldiers:s.cells.flatMap((a,i)=>a.some(p=>p.side==='black'&&p.k==='soldier')?[i]:[])});
 function videoPolicy(seed,events){return g=>{
  let rng=seed;
  const click=(k,i)=>assert.ok(g.input([k,i]),'illegal video-policy input');
  const action=t=>{const i=g.actions().findIndex(a=>!a.disabled&&(typeof t==='string'?a.text===t:t.test(a.text)));assert.ok(i>=0,'missing '+t);click('action',i)};
  for(let n=0;n<10&&g.state().phase==='play';n++){
   const s=g.state(),info=boardInfo(s),options=g.options().filter(m=>['move','merge','melee','shoot','suppress','transform','destroy','deploy'].includes(m.kind));
   if(!options.length)return 'no_moves';
   const capture=options.find(m=>g.preview(m)>=100000);
   const desired=plan[s.round-1];
   const scripted=desired&&options.find(m=>m.kind===desired.kind&&m.i===desired.i&&m.j===desired.j&&m.form===desired.form);
   const distance=i=>Math.abs(i%5-info.cannon%5)+Math.abs(Math.floor(i/5)-Math.floor(info.cannon/5));
   const ranked=options.map(m=>({m,score:g.preview(m)+(m.i===info.knight&&m.kind==='transform'&&m.form===2?180:0)+(m.i===info.knight&&m.kind==='move'?35*(distance(m.i)-distance(m.j)):0)})).sort((a,b)=>b.score-a.score);
   rng=(Math.imul(rng,1664525)+1013904223)>>>0;
   const m=capture||scripted||ranked[Math.floor(rng/4294967296*Math.min(2,ranked.length))].m;
   if(m.kind==='deploy'){action(/^兵投入 /);click('board',m.j)}
   else{click('board',m.i);if(m.kind==='transform')action('変形 '+m.form);else if(m.kind==='destroy')action('制圧破壊');else{click('board',m.j);if(m.kind!=='move')action({merge:'合流',melee:'格闘',shoot:'射撃',suppress:'制圧'}[m.kind])}}
   events.push({before:info,move:m,scripted:!!scripted,after:boardInfo(g.state()),winner:g.state().winner});
  }
  return g.state().phase==='end'?'ended':'turn_limit';
 }}
 if(['17','18'].includes(process.env.ADAPTIVE_STAGE)){
  const learnerSource=read('./mission05-learning-browser-experiment.mjs');
  const upgraded=(await import(moduleURL(exact(learnerSource,'const order=[4,5,6,3,2,1,7,8,9];','const order=[2,3,1,4,5,6,7,8,9];')))).createWinAwareLearner;
  const variants=[['unchanged',createWinAwareLearner],['upgraded',upgraded]];
  if(process.env.ADAPTIVE_STAGE==='18'){
   const oldOrder='const order=[4,5,6,3,2,1,7,8,9];';
   const fixedEarly=threshold=>'const last=Math.max(0,...result.trace.map(x=>Number(x.stateKey.split(\':\',1)[0])));const order=last<='+threshold+'?[2,3,1,4,5,6,7,8,9]:[4,5,6,3,2,1,7,8,9];';
   for(const threshold of [4,6])variants.push(['early_short_'+threshold,(await import(moduleURL(exact(learnerSource,oldOrder,fixedEarly(threshold))))).createWinAwareLearner]);
  }
  const makeStore=kv=>createLearningStore({getItem:k=>kv.get(k)||null,setItem:(k,v)=>kv.set(k,v)});
  const play=(life,p)=>{const a=run(life.begin(),'safe',p);assert.equal(a.phase,'end');assert.ok(a.trace.filter(t=>t.changed).length<=1);for(const t of a.trace)life.record(t);if(a.trace.length)assert.equal(life.finish(a.winner),true);return a};
  const results=[];
  for(const warmup of [0,2,4,6,12,20]){
   const kv=new Map(),store=makeStore(kv),oldLife=createLearningLifecycle({store,createLearner:createWinAwareLearner});
   for(let i=0;i<warmup;i++)play(oldLife,videoPolicy(173,[]));
   const saved=[...kv.entries()];
   for(const [name,factory] of variants){
    const next=new Map(saved),persist=makeStore(next),life=createLearningLifecycle({store:persist,createLearner:factory});
    assert.deepEqual([...next.entries()],saved);
    const rows=[];
    for(let i=0;i<12;i++)rows.push(play(life,videoPolicy(61001+113*i,[])).winner);
    results.push({warmup,variant:name,wins:rows.filter(x=>x==='black').length,firstWin:rows.indexOf('black')+1,rows,maxBytes:Math.max(0,...[...next.values()].map(v=>Buffer.byteLength(v)))});
   }
  }
  const independent=[];
  for(const seed of (process.env.ADAPTIVE_STAGE==='18'?[62003,62119,62207,62303,62401,62507,69001,69109,69221,69331]:[62003,62119,62207,62303,62401,62507])){
   const players=Array.from({length:12},(_,i)=>greedy(seed,3,63001+i*137));
   const baseline=players.map(p=>run(new Map(),'safe',p));
   for(const [name,factory] of variants){
    const life=createLearningLifecycle({store:makeStore(new Map()),createLearner:factory});
    const rows=players.map((p,i)=>({base:baseline[i].winner,actual:play(life,p).winner}));
    independent.push({seed,variant:name,wins:rows.filter(r=>r.actual==='black').length,oldWins:rows.filter(r=>r.base==='black').length,regressions:rows.filter(r=>r.base==='black'&&r.actual==='white').length});
   }
  }
  console.log(JSON.stringify({experiment:process.env.ADAPTIVE_STAGE==='18'?'short_loss_priority_holdout':'early_priority_saved_upgrade',results,independent,note:'Actual v1 saved histories preserved; new legal continuations. No change to published site.'}));
 }else if(process.env.ADAPTIVE_STAGE==='16'){
  // Only the order in which earlier positions are considered changes.
  // Preserve the browser learner, actual bounded storage and one-change rule.
  const learnerSource=read('./mission05-learning-browser-experiment.mjs');
  const variants=[['current',createWinAwareLearner]];
  const oldOrder='const order=[4,5,6,3,2,1,7,8,9];';
  for(const [name,order] of [
   ['early_on_short_loss',`const last=Math.max(1,...result.trace.map(x=>Number(x.stateKey.split(':',1)[0])));
 const center=Math.max(1,Math.floor(last/2));
 const order=last<=6?[1,2,3,4,5,6,7,8,9].sort((a,b)=>Math.abs(a-center)-Math.abs(b-center)||a-b):[4,5,6,3,2,1,7,8,9];`],
   ['always_early', 'const order=[2,3,1,4,5,6,7,8,9];']
  ]){
   variants.push([name,(await import(moduleURL(exact(learnerSource,oldOrder,order)))).createWinAwareLearner]);
  }
  const sequences=[
   {name:'video_repeat20',players:Array.from({length:20},()=>videoPolicy(173,[]))},
   {name:'video_varied18',players:Array.from({length:18},(_,i)=>videoPolicy(51101+71*i,[]))},
   {name:'mixed24',players:Array.from({length:24},(_,i)=>greedy([7,61,311,29,113,197][i%6]))},
   {name:'shared24',players:Array.from({length:24},(_,i)=>greedy([7,61,311][i%3],6,52009+71*Math.floor(i/3)))}
  ];
  const results=[];
  for(const seq of sequences){
   const baseline=seq.players.map(p=>run(new Map(),'safe',p));
   for(const [name,factory] of variants){
    const kv=new Map(),store=createLearningStore({getItem:k=>kv.get(k)||null,setItem:(k,v)=>kv.set(k,v)}),life=createLearningLifecycle({store,createLearner:factory});
    const rows=[];let maxBytes=0;
    for(const [i,p] of seq.players.entries()){
     const a=run(life.begin(),'safe',p);assert.equal(a.phase,'end');assert.ok(a.trace.filter(x=>x.changed).length<=1);
     if(i===0)assert.equal(a.winner,baseline[i].winner);
     for(const t of a.trace)life.record(t);
     if(a.trace.length)assert.equal(life.finish(a.winner),true);
     maxBytes=Math.max(maxBytes,...[...kv.values()].map(v=>Buffer.byteLength(v)));
     rows.push({old:baseline[i].winner,actual:a.winner,round:a.round,changed:a.trace.filter(t=>t.changed).map(t=>Number(t.stateKey.split(':')[0]))});
    }
    results.push({sequence:seq.name,variant:name,games:rows.length,oldWins:rows.filter(x=>x.old==='black').length,wins:rows.filter(x=>x.actual==='black').length,firstWin:rows.findIndex(x=>x.actual==='black')+1,regressions:rows.filter(x=>x.old==='black'&&x.actual==='white').length,gains:rows.filter(x=>x.old==='white'&&x.actual==='black').length,maxBytes,rows});
   }
  }
  console.log(JSON.stringify({experiment:'video_early_loss_priority_comparison',results,note:'Only learning order changes. No hardcoded counter or published changes. Video-derived attack policy and independent simulated continuations, not human win rate.'}));
 }else{
 // Audit individual alternative decisions against the video-derived policy.
 // A single loss can authorize only one new lesson in the live candidate;
 // this offline search measures whether its restricted candidate pool has
 // a useful answer at all. No candidate is installed in production.
 const referenceEvents=[],reference=run(new Map(),'safe',videoPolicy(173,referenceEvents));
 const sweeps=[];
 if(reference.winner==='white'){
  for(const x of reference.trace){
   if(Number(x.stateKey.split(':')[0])>=10)continue;
   const alternatives=x.eligible.filter(a=>a!==x.base).slice(0,3);
   for(const [index,choice] of alternatives.entries()){
    const memory=new Map([[x.stateKey,[x.base,...alternatives.slice(0,index)]]]);
    const games=[];
    for(const seed of [173,307,419]){
     const events=[],a=run(memory,'safe',videoPolicy(seed,events));
     assert.equal(a.phase,'end');
     games.push({seed,winner:a.winner,round:a.round,changed:a.trace.some(t=>t.changed)});
    }
    sweeps.push({round:Number(x.stateKey.split(':')[0]),base:JSON.parse(x.base),choice:JSON.parse(choice),games});
   }
  }
 }
 console.log(JSON.stringify({experiment:'video_strategy_candidate_sweep',baseline:reference.winner,baselineRound:reference.round,candidates:sweeps,note:'Restricted alternatives at exact observed states, tested on three legal continuations; no production changes.'}));
 const rows=[],kv=new Map(),store=createLearningStore({getItem:k=>kv.get(k)||null,setItem:(k,v)=>kv.set(k,v)}),life=createLearningLifecycle({store,createLearner:createWinAwareLearner});
 for(let i=0;i<20;i++){
  const seed=173,baseEvents=[],events=[],old=run(new Map(),'safe',videoPolicy(seed,baseEvents)),actual=run(life.begin(),'safe',videoPolicy(seed,events));
  assert.equal(old.phase,'end');assert.equal(actual.phase,'end');assert.ok(actual.trace.filter(x=>x.changed).length<=1);
  // Record only the standard decision fields; diagnostics must not enter storage.
  for(const {ranking,bestKey,chosenKey,...t} of actual.trace)life.record(t);
  if(actual.trace.length)assert.equal(life.finish(actual.winner),true);
  rows.push({game:i+1,baseline:old.winner,baselineRound:old.round,winner:actual.winner,round:actual.round,changed:actual.trace.filter(x=>x.changed).map(x=>({round:Number(x.stateKey.split(':')[0]),base:JSON.parse(x.base),chosen:JSON.parse(x.chosen),alternatives:x.eligible.length})),events,work:actual.work});
  if(i===0)console.log(JSON.stringify({experiment:'video_opening_baseline',events:baseEvents,trace:old.trace.map(({stateKey,eligible,...t})=>({round:Number(stateKey.split(':')[0]),eligible:eligible.length,...t})),note:'Reconstruction from video; divergent CPU moves invoke legal fallback. Not an exact replay unless all observed positions match.'}));
 }
 console.log(JSON.stringify({experiment:'video_opening_repeated_learning',rows,oldWins:rows.filter(x=>x.baseline==='black').length,wins:rows.filter(x=>x.winner==='black').length,note:'20 repeats of video-derived policy with actual browser learner; local simulation only.'}));
 }
}
