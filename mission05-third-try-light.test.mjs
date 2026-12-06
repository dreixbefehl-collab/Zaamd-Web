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
 const sideIsBlack=learningTrace===traceBlack;
 const experience=learningMemory.get(stateKey);
 let pick=null;
 if(experience&&experience.revise&&experience.failures[id(best)]>=2&&!learningTrace.some(x=>x.trial)){
  const candidates=eligible.filter(x=>x.m!==best&&id(x.m)!==id(best)&&(experience.failures[id(x.m)]||0)<2);
  // Prefer a legal alternate with no immediate defeat, a safe position in
  // every knight form, and a credible prospect of progress. No replay rollouts.
  const rank=x=>sideIsBlack?[x.key[2],x.key[13],x.key[5],x.key[6],x.key[7],x.key[14],x.key[16],x.key[17],x.key[4]]:x.key;
  candidates.sort((a,b)=>-tacticalCompare(rank(a),rank(b))||-tacticalCompare(a.key,b.key));
  pick=candidates[0]||null;
 }
 const chosen=pick?.m||best;
 const decision={stateKey,chosen:id(chosen),base:id(best),eligible:eligible.map(x=>id(x.m)),changed:!!pick&&id(chosen)!==id(best),trial:!!pick&&id(chosen)!==id(best)};
 `;
const helper=`
let memoryBlack=new Map(),memoryWhite=new Map(),traceBlack=[],traceWhite=[];
function learnedPick(ranked,best,bestKey,initial,learningMemory,learningTrace){
`+selector+`
 const saved=tacticalSnapshot(),side=learningTrace===traceBlack?'black':'white';
 try{
  if(side==='black')cpuApply(chosen);else tacticalApply(chosen);
  const map=tacticalMap(),k=knightIndex(),c=bossIndex('cannon'),i=side==='black'?c:k;
  const own=side==='black'?map.black:map.white,enemy=side==='black'?map.white:map.black;
  const ownRange=side==='black'?map.blackRange:map.whiteRange;
  const enemyRange=side==='black'?map.whiteRange:map.blackRange;
  const p=i>=0?cells[i].find(p=>p.side===side&&p.k===(side==='black'?'cannon':'knight')):null;
  const covered=i>=0&&top(i)!==p&&top(i)?.side===side;
  const support=own.filter(a=>a.p.k==='soldier'&&a.i!==i&&a.range.has(i)).length;
  const safe=side==='black'?bossesRemaining()>0&&!bossesInImmediateDanger():alliesAlive()&&(!bossesRemaining()||!canFinishKnight());
  const target=side==='black'?k:c;
  const pressure=side==='black'?(pick?.key||bestKey)[4]:Number(target>=0&&own.some(a=>a.range.has(target)&&!enemyRange.has(a.i)))*1000;
  const safeMobility=i>=0&&top(i)?.side===side?[...ranges(i)].filter(([j,e])=>e.active&&!enemyRange.has(j)&&!top(j)).length:0;
  const escape=target>=0&&top(target)?.side!==side?[...ranges(target)].filter(([j,e])=>e.active&&!ownRange.has(j)&&(!top(j)||top(j).side!==side)).length:0;
  const transformSafe=side==='black'?formationMetrics(map)[0]:Number(safe);
  decision.content={safe:Number(safe),covered:Number(covered),support,pressure,safeMobility,escape,transformSafe,lv:p?.lv||0};
 }finally{tacticalRestore(saved)}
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
 const trace=g.trace();for(const side of ['white','black'])assert.ok(trace[side].every(x=>x.eligible.includes(x.chosen)));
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

// Each side has independent experience. A completed loss triggers an offline
// comparison of legal alternatives preceding the first repeat or terminal loss.
// The first encounter remains exactly the original evaluator. No answer move
// or desired flank is supplied to the learner.

function quality(g,side){
 const t=g.trace[side],n=Math.max(1,t.length),m=measures(g);
 const last=g.events.at(-1)?.after.cells||[];
 const survives=Number(last.some(c=>c.a.some(p=>p.side===side&&p.k===(side==='black'?'cannon':'knight'))));
 const avg=k=>t.reduce((a,x)=>a+(x.content?.[k]||0),0)/n;
 const unsafe=t.filter(x=>x.content&&!x.content.safe).length/n;
 const repeat=m.cycle/Math.max(1,g.round);
 const pressure=avg('pressure')/1000,freedom=avg('safeMobility'),denial=avg('escape'),support=avg('support')+avg('covered');
 const transformSafe=avg('transformSafe');
 // A surviving but stagnant cannon has not fulfilled its mission. Safety
 // remains essential; repeated identical boards cannot outrank progress.
 const key=side==='black'
  ?[survives,-unsafe,-repeat,transformSafe,pressure,-denial,support,freedom,(16-m.firstGain)/15]
  :[survives,-unsafe,freedom,pressure,support];
 return {key,survives,unsafe,repeat,transformSafe,pressure,freedom,denial,support,firstGain:m.firstGain,firstDeploy:m.firstDeploy,firstMerge:m.firstMerge,winner:g.winner,round:g.round};
}
const compare=(a,b)=>{for(let i=0;i<a.length;i++){const d=a[i]-b[i];if(Math.abs(d)>1e-8)return Math.sign(d)}return 0};
const setChoice=(memory,state,id)=>new Map([...memory,[state,id]]);
function firstRepeat(g){const seen=new Set();for(const e of g.events){const k=JSON.stringify([e.after.cells,e.after.stock]);if(seen.has(k))return e.before.round;seen.add(k)}return g.round}

function agent(){return {memory:new Map()}}
function learn(g,side,agents){
 const own=agents[side],trace=g.trace[side],loss=g.winner!==side;
 // Only review one early choice at a time. Preserve evidence of other choices
 // without pretending that every action in a lost game was the cause.
 const early=trace.filter(t=>t.eligible.length>1&&Number(t.stateKey.split(':')[0])<=Math.min(3,firstRepeat(g)));
 const existing=trace.find(t=>own.memory.get(t.stateKey)?.revise);
 const t=existing||early[0]||trace.find(t=>t.eligible.length>1);
 if(!t)return;
 const rec=own.memory.get(t.stateKey)||{revise:false,failures:{},observations:{}};
 const obs=rec.observations[t.chosen]||{wins:0,losses:0,content:[]};
 obs[loss?'losses':'wins']++;
 obs.content.push(quality(g,side).key);obs.content=obs.content.slice(-4);
 rec.observations[t.chosen]=obs;
 if(loss)rec.failures[t.chosen]=(rec.failures[t.chosen]||0)+1;
 else rec.failures[t.chosen]=0;
 if(loss&&rec.failures[t.chosen]>=2)rec.revise=true;
 own.memory.set(t.stateKey,rec);
}
for(const [policy,seed] of [['video',27011],['attack',27011],['mixed',27011]]){
 const agents={black:agent(),white:agent()};
 for(let encounter=1;encounter<=8;encounter++){
  for(const side of ['black','white']){
   const a=agents[side];const raw=JSON.stringify([...a.memory]);assert.ok(Buffer.byteLength(raw)<=65536);a.memory=new Map(JSON.parse(raw));
  }
  const g=game(agents.black.memory,agents.white.memory,policy,seed);
  console.log(JSON.stringify({lightThird:policy,encounter,black:quality(g,'black'),white:quality(g,'white'),moves:measures(g).rows,changes:{black:g.trace.black.filter(t=>t.changed).map(t=>({round:Number(t.stateKey.split(':')[0]),base:JSON.parse(t.base),chosen:JSON.parse(t.chosen),content:t.content})),white:g.trace.white.filter(t=>t.changed).map(t=>({round:Number(t.stateKey.split(':')[0]),base:JSON.parse(t.base),chosen:JSON.parse(t.chosen),content:t.content}))},work:g.work}));
  for(const side of ['black','white'])learn(g,side,agents);
 }
}
