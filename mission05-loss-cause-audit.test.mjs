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
const oldSelector=injected.slice(a,z);
const oldFilter='x.key.slice(0,6).every((v,i)=>v===bestKey[i])&&x.key.at(-2)>=bestKey.at(-2)&&x.key.at(-1)>=bestKey.at(-1)';
assert.equal(oldSelector.split(oldFilter).length,2);
const selector=`
 const stateKey=round+":"+initial,id=m=>JSON.stringify(m);
 const eligible=ranked.filter(x=>x.key.slice(0,2).every((v,i)=>v===bestKey[i])).sort((a,b)=>-tacticalCompare(a.key,b.key));
 const pick=eligible.find(x=>id(x.m)===learningMemory.get(stateKey));
 const chosen=pick?.m||best;
 const decision={stateKey,chosen:id(chosen),base:id(best),eligible:eligible.map(x=>id(x.m)),changed:!!pick&&id(chosen)!==id(best),trial:!!pick&&id(chosen)!==id(best)};
 `;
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
 const forced=policy==='video'?(round===1?{i:27,j:19,kind:'move'}:round===2?{i:19,j:19,kind:'transform',form:2}:null):null;
 const legal=forced&&ranked.find(x=>JSON.stringify(x.m)===JSON.stringify(forced));
 if(legal)return legal.m;
 const {m,key}=ranked[0];if(key[0]===1)return m;return learnedPick(ranked,m,key,initial,memoryWhite,traceWhite);
}
`;
let source=generateMissionReplay(html,'mission05');
source=exact(source,'function cpuChoose(){',helper+'\nfunction cpuChoose(){');
source=exact(source,'let best=null,bestKey=null;\n try{for(const m of options){','let best=null,bestKey=null;const ranked=[];\n try{for(const m of options){');
source=exact(source,'if(!bestKey||tacticalCompare(key,bestKey)>0){best=m;bestKey=key}','ranked.push({m,key});if(!bestKey||tacticalCompare(key,bestKey)>0){best=m;bestKey=key}');
source=exact(source,' return best\n}\nfunction cpuAct()',' return best&&bestKey[2]!==1?learnedPick(ranked,best,bestKey,initial,memoryBlack,traceBlack):best\n}\nfunction cpuAct()');
source=exact(source,',cpuAct,board,actions};',',cpuAct,board,actions,configure:(b,w)=>{memoryBlack=b;memoryWhite=w},whiteChoose,trace:()=>({black:traceBlack,white:traceWhite})};');
let runtime=read('mission02-replay.mjs').replace(/from '(\.\/[^']+)'/g,(_,p)=>'from '+JSON.stringify(p==='./mission05-replay.generated.mjs'?mod(source):new URL(p,import.meta.url).href));
runtime=exact(runtime,'return {state,input,actions:()=>game.actions.children.map(e=>({text:e.textContent,disabled:e.disabled})),work:()=>work};','return {state,input,actions:()=>game.actions.children.map(e=>({text:e.textContent,disabled:e.disabled})),work:()=>work,configure:game.configure,whiteChoose:game.whiteChoose,trace:game.trace};');
const create=(await import(mod(runtime))).createMissionReplay;
const blank=()=>new Map();
function game(b,w,policy,seed){
 const g=create('mission05');g.configure(b,w);
 const events=[];let before=g.state();const click=(k,i)=>assert.ok(g.input([k,i]),'illegal input');
 function record(m){const after=g.state();const detail=x=>({round:x.round,stock:x.stock,cells:x.cells.map((a,i)=>a.length?{i,a}:null).filter(Boolean),winner:x.winner});
 events.push({white:m,before:detail(before),after:detail(after),black:g.trace().black.find(x=>Number(x.stateKey.split(':')[0])===before.round)||null});before=after;}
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

// Offline counterfactual audit. Discover alternatives from actual ranked legal
// actions, never insert a target move or a winning transcript.
const coord=i=>Number.isInteger(i)?'ABCDE'[i%5]+(Math.floor(i/5)+1):null;
function measures(g){
 let unprotected=0,cycle=0,firstGain=16,firstDeploy=16,firstMerge=16;
 const seen=new Set(),rows=[];
 for(const e of g.events){
  const r=e.before.round,pieces=e.after.cells.flatMap(c=>c.a);
  const cannon=e.after.cells.find(c=>c.a.some(p=>p.k==='cannon'&&p.side==='black'));
  const knight=e.after.cells.find(c=>c.a.some(p=>p.k==='knight'&&p.side==='white'));
  const move=e.black?JSON.parse(e.black.chosen):null;
  if(cannon&&cannon.a.length===1)unprotected++;
  if((cannon?.a.find(p=>p.k==='cannon')?.lv||0)>1)firstGain=Math.min(firstGain,r);
  if(move?.kind==='deploy')firstDeploy=Math.min(firstDeploy,r);
  if(move?.kind==='merge')firstMerge=Math.min(firstMerge,r);
  const board=JSON.stringify([e.after.cells,e.after.stock]);if(seen.has(board))cycle++;seen.add(board);
  rows.push({r,w:e.white,b:move,cannon:coord(cannon?.i),knight:coord(knight?.i),lv:cannon?.a.find(p=>p.k==='cannon')?.lv||0,stock:e.after.stock,blackSoldiers:pieces.filter(p=>p.k==='soldier'&&p.side==='black').length});
 }
 const end=g.events.at(-1)?.after;
 const survived=Number(!!end?.cells.some(c=>c.a.some(p=>p.k==='cannon'&&p.side==='black')));
 return {winner:g.winner,round:g.round,survived,cycle,unprotected,firstGain,firstDeploy,firstMerge,rows};
}
for(const [policy,seed] of [['attack',27011],['video',27011]]){
 const first=game(blank(),blank(),policy,seed),base=measures(first);
 console.log(JSON.stringify({causeBaseline:policy,seed,...base}));
 if(first.winner==='black')continue;
 const candidates=[];
 // The first observed return to an earlier position is evidence of stagnation.
 // Audit decisions preceding it, plus the first three choices, in chronological order.
 const seen=new Map();let repeated=first.round;
 for(const e of first.events){const k=JSON.stringify([e.after.cells,e.after.stock]);if(seen.has(k)){repeated=e.before.round;break}seen.set(k,e.before.round)}
 for(const t of first.trace.black.filter(t=>Number(t.stateKey.split(':')[0])<=Math.min(3,repeated))){
  for(const id of t.eligible.filter(id=>id!==t.base)){
   const g=game(new Map([[t.stateKey,id]]),blank(),policy,seed);
   const m=measures(g);if(!g.trace.black.some(x=>x.changed))continue;
   candidates.push({decision:Number(t.stateKey.split(':')[0]),base:JSON.parse(t.base),alternative:JSON.parse(id),...m});
  }
 }
 // Leave evaluation to inspection: capture gains are not sufficient to label
 // improvement. Include all outcomes and full sequences, even defeats.
 console.log(JSON.stringify({causeAudit:policy,seed,firstRepeat:repeated,candidates}));
}
