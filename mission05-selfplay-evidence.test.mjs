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
 const entry=learningMemory.get(stateKey);
 const trialUsed=learningTrace.some(x=>x.trial);
 const requested=entry?.trial&&!trialUsed?entry.trial:entry?.accepted;
 const pick=eligible.find(x=>id(x.m)===requested);
 const chosen=pick?.m||best;
 const decision={stateKey,chosen:id(chosen),base:id(best),eligible:eligible.map(x=>id(x.m)),changed:id(chosen)!==id(best),trial:!!pick&&entry?.trial===requested&&!trialUsed};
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
 const trace=g.trace();for(const side of ['white','black'])assert.ok(trace[side].filter(x=>x.trial).length<=1);
 return {winner:s.winner,round:s.round,trace,events,work:g.work()};
}

// Experimental evidence ledger, independent of the production v1 schema.
// Compare observed board outcomes after three rounds, not just game results.
// Preserve good evidence even when a subsequent opponent finds a counter.
function content(side,g,t){
 const round=Number(t.stateKey.split(':')[0]);
 const before=JSON.parse(t.stateKey.slice(t.stateKey.indexOf(':')+1));
 const after=g.events[Math.min(g.events.length-1,round+1)]?.after;
 if(!after)return null;
 const flatten=x=>x.cells.flatMap(a=>Array.isArray(a)?a:a.a);
 const major=side==='black'?'cannon':'knight';
 const own=(x)=>flatten(x).filter(p=>p.side===side&&p.k==='soldier').length+(x.stock?.[side]||0);
 const other=side==='black'?'white':'black';
 const enemy=x=>flatten(x).filter(p=>p.side===other&&p.k==='soldier').length+(x.stock?.[other]||0);
 const boss=flatten(after).find(p=>p.side===side&&p.k===major);
 const material=(own(after)-own(before))+(enemy(before)-enemy(after));
 const initialBoss=flatten(before).find(p=>p.side===side&&p.k===major);
 return [Number(!!boss),material,(boss?.lv||0)-(initialBoss?.lv||0)];
}
function compare(a,b){for(let i=0;i<a.length;i++)if(a[i]!==b[i])return Math.sign(a[i]-b[i]);return 0}
function agent(){
 let entries=new Map();let raw='[]';let pending=null;
 const persist=()=>{raw=JSON.stringify([...entries]);while(Buffer.byteLength(raw)>65536&&entries.size>1){const k=[...entries.keys()].find(k=>!entries.get(k).accepted&&k!==pending)||entries.keys().next().value;entries.delete(k);raw=JSON.stringify([...entries])}};
 const restore=()=>new Map(JSON.parse(raw));
 function begin(){entries=restore();const memory=new Map();for(const [k,e] of entries)if(e.accepted||e.trial)memory.set(k,{accepted:e.accepted,trial:e.trial});return memory}
 function finish(side,g){
  const trace=g.trace[side];
  for(const t of trace){
   const value=content(side,g,t);if(!value)continue;
   const e=entries.get(t.stateKey)||{observations:{},accepted:null,trial:null};
   const prev=e.observations[t.chosen]||{n:0,sum:[0,0,0],wins:0};
   prev.n++;for(let i=0;i<3;i++)prev.sum[i]+=value[i];prev.wins+=Number(g.winner===side);
   e.observations[t.chosen]=prev;
   if(t.trial){e.trial=null;pending=null}
   const base=e.observations[t.base];const mean=x=>x.sum.map(v=>v/x.n);
   // An improvement needs actual repeated observations and no worse survival.
   // If a counter is found, keep its evidence, not a permanent blacklist.
   if(base){
    const alternatives=Object.entries(e.observations).filter(([id,o])=>id!==t.base&&o.n>=2&&compare(mean(o),mean(base))>0).sort((a,b)=>compare(mean(b[1]),mean(a[1])));
    e.accepted=alternatives[0]?.[0]||null;
   }
   entries.set(t.stateKey,e);
  }
  // One new experiment after a loss; confirmed changes do not block a trial.
  // Prefer early decision points and alternatives that have not been evaluated twice.
  if(g.winner!==side&&!Array.from(entries.values()).some(e=>e.trial)){
   const order=[4,5,3,2,1,6,7,8,9,10,11,12,13,14];
   const choices=trace.filter(t=>Number(t.stateKey.split(':')[0])<15&&t.eligible.length>1).sort((a,b)=>order.indexOf(Number(a.stateKey.split(':')[0]))-order.indexOf(Number(b.stateKey.split(':')[0])));
   for(const t of choices){const e=entries.get(t.stateKey);if(!e)continue;
    const next=t.eligible.find(id=>id!==t.base&&id!==e.accepted&&(e.observations[id]?.n||0)<2);
    if(!next)continue;e.trial=next;pending=t.stateKey;break;
   }
  }
  // Drop an unreachable pending test so a changed opponent cannot stall learning forever.
  for(const [k,e] of entries)if(e.trial&&!trace.some(t=>t.stateKey===k)){e.trial=null;pending=null}
  persist();
  return {accepted:[...entries.values()].filter(e=>e.accepted).length,pending:[...entries.values()].filter(e=>e.trial).length};
 }
 return {begin,finish,read:()=>restore(),bytes:()=>Buffer.byteLength(raw)};
}
function accepted(a){return new Map([...a.read()].filter(([,e])=>e.accepted).map(([k,e])=>[k,{accepted:e.accepted}]))}
function frozen(b,w,policy,seed){return game(b,w,policy,seed).winner}
const policies=['escape','attack','mixed','edge'];
for(const [policy,seed] of [['attack',27011],['mixed',27011],['edge',29]]){
 const black=agent(),white=agent(),rows=[];
 for(let n=1;n<=30;n++){
  const b=black.begin(),w=white.begin(),g=game(b,w,policy,seed);
  const bd=black.finish('black',g),wd=white.finish('white',g);
  const change=side=>g.trace[side].filter(t=>t.changed).map(t=>({round:Number(t.stateKey.split(':')[0]),trial:t.trial,base:JSON.parse(t.base),chosen:JSON.parse(t.chosen)}));
  if([1,3,5,10,14,15,20,30].includes(n))console.log(JSON.stringify({evidenceReplay:policy,seed,n,winner:g.winner,events:g.events.map(e=>({...e,black:e.black?{chosen:e.black.chosen,base:e.black.base,changed:e.black.changed,eligible:e.black.eligible.length}:null})),decisions:{black:g.trace.black.map(x=>({round:Number(x.stateKey.split(':')[0]),eligible:x.eligible.length,chosen:x.chosen})),white:g.trace.white.map(x=>({round:Number(x.stateKey.split(':')[0]),eligible:x.eligible.length,chosen:x.chosen}))}}));
  rows.push({n,winner:g.winner,round:g.round,black:bd,white:wd,blackChange:change('black'),whiteChange:change('white')});
  if([1,10,20,30].includes(n)){
   const B=accepted(black),W=accepted(white);
   const probes=policies.map((p,i)=>{const q=60001+i*113;return {policy:p,base:frozen(blank(),blank(),p,q),learnedBlack:frozen(B,blank(),p,q),learnedWhite:frozen(blank(),W,p,q)}});
   const local={base:frozen(blank(),blank(),policy,seed),learnedBlack:frozen(B,blank(),policy,seed),learnedWhite:frozen(blank(),W,policy,seed)};
   console.log(JSON.stringify({evidenceCheckpoint:n,policy,seed,local,probes,accepted:{black:B.size,white:W.size},bytes:{black:black.bytes(),white:white.bytes()}}));
  }
 }
 console.log(JSON.stringify({evidenceSelfplay:policy,seed,games:rows.length,blackWins:rows.filter(x=>x.winner==='black').length,whiteWins:rows.filter(x=>x.winner==='white').length,blackChanged:rows.filter(x=>x.blackChange.length).length,whiteChanged:rows.filter(x=>x.whiteChange.length).length,rows:rows.map(x=>({n:x.n,winner:x.winner,round:x.round,bp:x.black.pending,wp:x.white.pending,ba:x.black.accepted,wa:x.white.accepted,bc:x.blackChange,wc:x.whiteChange}))}));
}
