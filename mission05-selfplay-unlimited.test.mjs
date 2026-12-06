// Both sides learn from completed losses using the actual shipped learner.
// No network, production accounts or CHIP mutations.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
import {withMission05Learning} from './mission05-learning-client.mjs';
import {generateMissionReplay} from './mission-replay-generator.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const mod=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const exact=(s,a,b)=>{assert.equal(s.split(a).length,2,a.slice(0,90));return s.replace(a,()=>b)};
const html=read('mission05-candidate.html'), injected=withMission05Learning(html);
const window={};new Script(injected.match(/<head><script>([\s\S]*?)<\/script>/)[1]).runInNewContext({window,TextEncoder,structuredClone});
const {createLearningStore,createLearningLifecycle,createWinAwareLearner}=window.ZaamdMissionLearning;
// Extract the actual black-side choice filter rather than approximate it.
const a=injected.indexOf(' const stateKey=round+":"+initial,id=m=>JSON.stringify(m);');
const z=injected.indexOf(' learningTrace.push(decision);learningLife.record(decision);return chosen',a);
assert.ok(a>=0&&z>a);
const originalSelector=injected.slice(a,z);
const selector=exact(originalSelector,'const eligible=ranked.filter(x=>x.key.slice(0,6).every((v,i)=>v===bestKey[i])&&x.key.at(-2)>=bestKey.at(-2)&&x.key.at(-1)>=bestKey.at(-1)).sort((a,b)=>-tacticalCompare(a.key,b.key));','const eligible=ranked.filter(x=>learningTrace===traceBlack||x.key.slice(0,6).every((v,i)=>v===bestKey[i])&&x.key.at(-2)>=bestKey.at(-2)&&x.key.at(-1)>=bestKey.at(-1)).sort((a,b)=>-tacticalCompare(a.key,b.key));');
const helper=`
let memoryBlack=new Map(),memoryWhite=new Map(),traceBlack=[],traceWhite=[];
function learnedPick(ranked,best,bestKey,initial,learningMemory,learningTrace){
`+selector+`
 learningTrace.push(decision);return chosen;
}
function whiteChoose(policy,seed){
 const initial=tacticalSnapshot(),ranked=[];
 try{
 for(const m of tacticalReplies()){
  tacticalRestore(initial);tacticalApply(m);
  const wins=Number(!bossesRemaining()&&alliesAlive());
  const safe=Number(alliesAlive()&&(wins||!canFinishKnight()));
  const map=tacticalMap(),k=knightIndex(),c=bossIndex('cannon');
  const dist=(i,j)=>Math.max(Math.abs(i%5-j%5),Math.abs(Math.floor(i/5)-Math.floor(j/5)));
  const mobility=k>=0&&top(k)?.k==='knight'?[...ranges(k)].filter(([j,e])=>e.active&&!map.blackRange.has(j)&&!top(j)).length:0;
  const form=k>=0?top(k)?.form||1:1;
  const avoid=-1000*map.black.filter(a=>a.range.has(k)).length+22*mobility;
  let v=policy==='attack'?avoid-20*dist(c,k)+30*Number(form===2)+10*Number(m.kind==='melee'||m.kind==='shoot'):policy==='edge'?avoid+30*mobility+70*Number(k%5===0||k%5===4)+30*Math.min(8,...map.black.map(a=>dist(a.i,k)))+20*Number(form===2):policy==='escape'?avoid+35*Math.min(8,...map.black.map(a=>dist(a.i,k)))+12*dist(c,k)+20*Number(form===2):avoid+8*dist(c,k)+25*map.white.length-25*map.black.length+14*stock.white+20*Number(form===2);
  // Stable policy variation, not a move prescribed by a test fixture.
  let hash=seed;for(const ch of JSON.stringify(m))hash=Math.imul(hash^ch.charCodeAt(0),16777619)>>>0;
  ranked.push({m,key:[wins,safe,0,0,0,0,v+(hash%13),0,0]});
 }
 }finally{tacticalRestore(initial)}
 ranked.sort((a,b)=>-tacticalCompare(a.key,b.key));
 if(!ranked.length)return null;
 const {m,key}=ranked[0];return learnedPick(ranked,m,key,initial,memoryWhite,traceWhite);
}
`;
let source=generateMissionReplay(html,'mission05');
source=exact(source,'function cpuChoose(){',helper+'\nfunction cpuChoose(){');
source=exact(source,'let best=null,bestKey=null;\n try{for(const m of options){','let best=null,bestKey=null;const ranked=[];\n try{for(const m of options){');
source=exact(source,'if(!bestKey||tacticalCompare(key,bestKey)>0){best=m;bestKey=key}','ranked.push({m,key});if(!bestKey||tacticalCompare(key,bestKey)>0){best=m;bestKey=key}');
source=exact(source,' return best\n}\nfunction cpuAct()',' return best?learnedPick(ranked,best,bestKey,initial,memoryBlack,traceBlack):best\n}\nfunction cpuAct()');
source=exact(source,',cpuAct,board,actions};',',cpuAct,board,actions,configure:(b,w)=>{memoryBlack=b;memoryWhite=w},whiteChoose,trace:()=>({black:traceBlack,white:traceWhite})};');
let runtime=read('mission02-replay.mjs').replace(/from '(\.\/[^']+)'/g,(_,p)=>'from '+JSON.stringify(p==='./mission05-replay.generated.mjs'?mod(source):new URL(p,import.meta.url).href));
runtime=exact(runtime,'return {state,input,actions:()=>game.actions.children.map(e=>({text:e.textContent,disabled:e.disabled})),work:()=>work};','return {state,input,actions:()=>game.actions.children.map(e=>({text:e.textContent,disabled:e.disabled})),work:()=>work,configure:game.configure,whiteChoose:game.whiteChoose,trace:game.trace};');
const create=(await import(mod(runtime))).createMissionReplay;
const blank=()=>new Map();
function game(b,w,policy,seed){
 const g=create('mission05');g.configure(b,w);
 const events=[];let before=g.state(),blackCount=0;const click=(k,i)=>assert.ok(g.input([k,i]),'illegal input');
 function record(m){const after=g.state();const detail=x=>({round:x.round,stock:x.stock,cells:x.cells.map((a,i)=>a.length?{i,a}:null).filter(Boolean),winner:x.winner});
 const trace=g.trace().black;events.push({white:m,before:detail(before),after:detail(after),black:trace.length>blackCount?trace.at(-1):null});blackCount=trace.length;before=after;}
 const action=t=>{const i=g.actions().findIndex(a=>!a.disabled&&(typeof t==='string'?a.text===t:t.test(a.text)));assert.ok(i>=0,'missing '+t);click('action',i)};
 for(let n=0;n<15&&g.state().phase==='play';n++){
  const m=g.whiteChoose(policy,seed);assert.ok(m,'white legal action');
  if(m.kind==='deploy'){action(/^兵投入 /);click('board',m.j);record(m);continue}
  click('board',m.i);
  if(m.kind==='transform'){action('変形 '+m.form);record(m);continue}
  if(m.kind==='destroy'){action('制圧破壊');record(m);continue}
  click('board',m.j);if(m.kind!=='move')action({merge:'合流',melee:'格闘',shoot:'射撃',suppress:'制圧'}[m.kind]);record(m);
 }
 const s=g.state();assert.equal(s.phase,'end');assert.ok(['white','black'].includes(s.winner));
 const trace=g.trace();for(const side of ['white','black'])assert.ok(trace[side].filter(x=>x.changed).length<=1);
 return {winner:s.winner,round:s.round,trace,events,work:g.work()};
}
function agent(){
 const kv=new Map();
 const storage={getItem:k=>kv.get(k)??null,setItem:(k,v)=>kv.set(k,v)};
 const store=createLearningStore(storage);
 const life=createLearningLifecycle({store,createLearner:createWinAwareLearner});
 return {begin:()=>life.begin(),finish(side,g){for(const t of g.trace[side])life.record(t);if(g.trace[side].length)assert.equal(life.finish(g.winner===side?'black':'white'),true);return life.diagnostics()},read:()=>store.read(),bytes:()=>[...kv.values()].reduce((a,v)=>a+Buffer.byteLength(v),0)};
}
function accepted(a){const s=a.read();return new Map(s?.core.accepted||[])}
function frozen(b,w,policy,seed){return game(b,w,policy,seed).winner}
const policies=['escape','attack','mixed','edge'];
for(const [policy,seed] of [['attack',27011],['mixed',27011],['edge',29]]){
 const black=agent(),white=agent(),rows=[];
 for(let n=1;n<=30;n++){
  const b=black.begin(),w=white.begin(),g=game(b,w,policy,seed);
  const bd=black.finish('black',g),wd=white.finish('white',g);
  const change=side=>g.trace[side].filter(t=>t.changed).map(t=>({round:Number(t.stateKey.split(':')[0]),trial:t.trial,base:JSON.parse(t.base),chosen:JSON.parse(t.chosen)}));
  if([1,3,5,10,14,15,20,30].includes(n))console.log(JSON.stringify({tacticalReplay:policy,seed,n,winner:g.winner,events:g.events.map(e=>({...e,black:e.black?{chosen:e.black.chosen,base:e.black.base,changed:e.black.changed,eligible:e.black.eligible.length}:null})),decisions:{black:g.trace.black.map(x=>({round:Number(x.stateKey.split(':')[0]),eligible:x.eligible.length,chosen:x.chosen})),white:g.trace.white.map(x=>({round:Number(x.stateKey.split(':')[0]),eligible:x.eligible.length,chosen:x.chosen}))}}));
  rows.push({n,winner:g.winner,round:g.round,black:bd,white:wd,blackChange:change('black'),whiteChange:change('white')});
  if([1,10,20,30].includes(n)){
   const B=accepted(black),W=accepted(white);
   const probes=policies.map((p,i)=>{const q=60001+i*113;return {policy:p,base:frozen(blank(),blank(),p,q),learnedBlack:frozen(B,blank(),p,q),learnedWhite:frozen(blank(),W,p,q)}});
   const local={base:frozen(blank(),blank(),policy,seed),learnedBlack:frozen(B,blank(),policy,seed),learnedWhite:frozen(blank(),W,policy,seed)};
   console.log(JSON.stringify({checkpoint:n,policy,seed,local,probes,accepted:{black:B.size,white:W.size},bytes:{black:black.bytes(),white:white.bytes()}}));
  }
 }
 console.log(JSON.stringify({variant:'black_all_legal',selfplay:policy,seed,games:rows.length,blackWins:rows.filter(x=>x.winner==='black').length,whiteWins:rows.filter(x=>x.winner==='white').length,blackChanged:rows.filter(x=>x.blackChange.length).length,whiteChanged:rows.filter(x=>x.whiteChange.length).length,rows:rows.map(x=>({n:x.n,winner:x.winner,round:x.round,bp:x.black.pending,wp:x.white.pending,ba:x.black.accepted,wa:x.white.accepted,bc:x.blackChange,wc:x.whiteChange}))}));
}
