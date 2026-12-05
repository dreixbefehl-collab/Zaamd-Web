// Cross-mission feasibility only. Published HTML, replay and reward code stay unchanged.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {createMissionReplay as baselineReplay} from './mission02-replay.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const mod=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const exact=(s,a,b)=>{assert.equal(s.split(a).length,2,a.slice(0,90));return s.replace(a,()=>b)};
let source=read('./mission06-replay.generated.mjs');
source=exact(source,'function cpuChoose(){','let testMemory=new Map(),testTrace=[];\nfunction cpuChoose(){');
source=exact(source,'let best=null,bestKey=null;\n try{for(const m of options){','let best=null,bestKey=null;const ranked=[];\n try{for(const m of options){');
source=exact(source,'if(!bestKey||tacticalCompare(key,bestKey)>0){best=m;bestKey=key}','ranked.push({m,key});if(!bestKey||tacticalCompare(key,bestKey)>0){best=m;bestKey=key}');
source=exact(source,' return best\n}\nfunction cpuAct()',` if(!best)return best;
 const stateKey=round+":"+initial,id=m=>JSON.stringify(m);
 // M06 protects crowns, major forces, reserve balance and exposed crowns.
 // These entries differ from M05; do not reuse M05's positional indexes.
 const safe=k=>k.slice(0,9).every((v,i)=>v===bestKey[i])&&k.at(-2)>=bestKey.at(-2)&&k.at(-1)>=bestKey.at(-1);
 const eligible=ranked.filter(x=>safe(x.key)).sort((a,b)=>-tacticalCompare(a.key,b.key));
 const candidate=testMemory.get(stateKey);
 const pick=candidate&&!testTrace.some(x=>x.changed)?eligible.find(x=>id(x.m)===candidate):null;
 const chosen=pick?.m||best;
 testTrace.push({stateKey,round,base:id(best),chosen:id(chosen),eligible:eligible.map(x=>id(x.m)),changed:!!pick&&id(chosen)!==id(best),safety:!pick||safe(pick.key),options:options.length,evaluated:ranked.length});
 return chosen
}
function cpuAct()`);
source=exact(source,',cpuAct,board,actions};',`,cpuAct,board,actions,
 testConfigure:memory=>{testMemory=memory;testTrace=[]},testTrace:()=>testTrace,
 testOptions:()=>tacticalReplies(),
 testPreview:m=>{const before=tacticalSnapshot();try{
 tacticalApply(m);if(score.white>=3)return 100000;if(!alliesAlive())return -100000;
 const map=tacticalMap(),white=map.white,black=map.black;
 const crowns=cells.flatMap((a,i)=>a.filter(hasPieceCrown).map(()=>i));
 const major=white.filter(x=>x.p.k!=='soldier');
 const dist=(a,b)=>Math.abs(a%5-b%5)+Math.abs(Math.floor(a/5)-Math.floor(b/5));
 const pressure=major.reduce((n,x)=>n+crowns.filter(i=>x.range.has(i)).length,0);
 const danger=major.filter(x=>map.blackRange.has(x.i)).length;
 const near=Math.min(12,...major.flatMap(x=>crowns.map(i=>dist(x.i,i))));
 return 500*score.white+70*major.length+20*pressure-25*danger-8*near+4*(white.length-black.length)+4*stock.white;
 }finally{tacticalRestore(before)}}
 };`);
let runtime=read('./mission02-replay.mjs').replace(/from '(\.\/[^']+)'/g,(all,path)=>'from '+JSON.stringify(path==='./mission06-replay.generated.mjs'?mod(source):new URL(path,import.meta.url).href));
runtime=exact(runtime,'return {state,input,actions:()=>game.actions.children.map(e=>({text:e.textContent,disabled:e.disabled})),work:()=>work};','return {state,input,actions:()=>game.actions.children.map(e=>({text:e.textContent,disabled:e.disabled})),work:()=>work,configure:game.testConfigure,trace:game.testTrace,options:game.testOptions,preview:game.testPreview};');
const {createMissionReplay}=await import(mod(runtime));
const id='mission06';
function run(seed,layout,memory=new Map()){
 const g=createMissionReplay(id),started=performance.now(),events=[];g.configure(memory);
 let rng=seed;
 const click=(k,i)=>{assert.ok(g.input([k,i]),'illegal input '+k+':'+i);events.push([k,i])};
 const action=text=>{const i=g.actions().findIndex(a=>!a.disabled&&(typeof text==='string'?a.text===text:text.test(a.text)));assert.ok(i>=0,'missing action '+text);click('action',i)};
 try{
  for(const [k,i] of layout.entries()){click('action',k);click('board',i)}
  action('配置完了');assert.equal(g.state().cells.flat().length,14);
  for(let n=0;n<25&&g.state().phase==='play';n++){
   const moves=g.options().filter(m=>['move','merge','melee','shoot','suppress','destroy','deploy','burst'].includes(m.kind)).map(m=>({m,score:g.preview(m)})).sort((a,b)=>b.score-a.score);
   assert.ok(moves.length,'no legal player options');
   rng=(Math.imul(rng,1664525)+1013904223)>>>0;
   const m=moves[Math.floor(rng/4294967296*Math.min(3,moves.length))].m;
   if(m.kind==='deploy'){action(/^兵投入 /);click('board',m.j)}
   else {click('board',m.i);
    if(m.kind==='destroy')action('制圧破壊');
    else if(m.kind==='burst'){action('連射');click('board',m.j);if(g.state().phase!=='end'&&g.state().mode==='連射2')click('board',m.k)}
    else{click('board',m.j);if(m.kind!=='move')action({merge:'合流',melee:'格闘',shoot:'射撃',suppress:'制圧'}[m.kind])}
   }
  }
 }catch(e){
  if(e.message==='work_limit')return {seed,layout,complete:false,reason:'work_limit',work:g.work(),round:g.state().round,ms:Math.round(performance.now()-started),trace:g.trace()};
  throw e;
 }
 const s=g.state(),trace=g.trace();
 assert.ok(trace.every(x=>x.safety));assert.ok(trace.filter(x=>x.changed).length<=1);
 if(!memory.size&&s.phase==='end'){
  const old=baselineReplay(id);
  for(const e of events)assert.ok(old.input(e),'unchanged production replay accepts baseline input');
  assert.deepEqual(old.state(),s);
 }
 return {seed,layout,complete:s.phase==='end',winner:s.winner,round:s.round,score:s.score.white,work:g.work(),ms:Math.round(performance.now()-started),trace};
}
const summary=r=>{const {trace,...rest}=r;return {...rest,decisions:trace.length,alternativePositions:trace.filter(x=>x.eligible.length>1).length,maxOptions:Math.max(0,...trace.map(x=>x.options)),changed:trace.filter(x=>x.changed).length}};
const rows=[];
for(const [seed,layout] of [[7,[27,31,32,33]],[61,[31,27,33,32]],[311,[32,33,27,31]],[113,[33,32,31,27]]]){
 const baseline=run(seed,layout);let repeat=null,lesson=null;
 if(baseline.complete&&baseline.winner==='white'){
  const candidates=baseline.trace.filter(x=>x.eligible.length>1).sort((a,b)=>Math.abs(a.round-baseline.round/2)-Math.abs(b.round-baseline.round/2));
  const x=candidates[0];if(x){const choice=x.eligible.find(k=>k!==x.base);if(choice){lesson={round:x.round};repeat=run(seed,layout,new Map([[x.stateKey,choice]]));}}
 }
 rows.push({baseline:summary(baseline),lesson,repeat:repeat?summary(repeat):null});
}
console.log(JSON.stringify({experiment:'mission06_cross_mission_feasibility',rows,note:'Small sample, one alternative only after completed CPU loss, no cross-mission performance claim. Work limit/incomplete cases do not learn.'}));
