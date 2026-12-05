// Offline-only experiment. The production HTML and replay remain untouched.
// Learn only from completed CPU losses; compare identical tactical safety keys.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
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
 const eligible=ranked.filter(x=>experimentMode==="tie"?tacticalCompare(x.key,bestKey)===0:equalSafety(x.key)).sort((a,b)=>-tacticalCompare(a.key,b.key));
 const used=experimentMemory.get(stateKey)||[];
 const pick=used.includes(id(best))?eligible.find(x=>!used.includes(id(x.m))):null;
 const chosen=pick?.m||best;
 experimentTrace.push({stateKey,chosen:id(chosen),base:id(best),eligible:eligible.map(x=>id(x.m)),changed:!!pick,safety:!pick||equalSafety(pick.key)});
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
 for(let n=0;n<10&&g.state().phase==='play';n++){
  if(n===forkRound)rng=forkSeed;
  const moves=g.options().filter(m=>['move','merge','melee','shoot','suppress','transform','destroy','deploy'].includes(m.kind)).map(m=>({m,score:g.preview(m)})).sort((a,b)=>b.score-a.score);
  if(!moves.length)return 'no_moves';
  apply(moves[Math.floor(random()*Math.min(3,moves.length))].m);
 }
 return g.state().phase==='end'?'ended':'turn_limit';
}}
assert.equal(verifyMissionReplay('mission05',mission05Win).won,true);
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
