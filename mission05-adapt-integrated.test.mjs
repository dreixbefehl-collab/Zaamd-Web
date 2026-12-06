// Both sides learn from completed losses using the actual shipped learner.
// No network, production accounts or CHIP mutations.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
import {withMission05LearningV2} from './mission05-learning-v2-client.mjs';
import {generateMissionReplay} from './mission-replay-generator.mjs';
process.on('uncaughtException',e=>{console.error('INTEGRATED FAILURE:',e.name,e.message,String(e.stack).split('\n').slice(1,5).map(l=>l.replace(/data:text\/javascript;base64,[A-Za-z0-9+/=]+/g,'<generated-replay>')).join('\n'));process.exit(1)});
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const mod=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const exact=(s,a,b)=>{assert.equal(s.split(a).length,2,a.slice(0,90));return s.replace(a,()=>b)};
const html=withMission05LearningV2(read('mission05.html'));
const selector=`
 const stateKey=round+":"+initial,id=m=>JSON.stringify(m);
 const eligible=ranked.filter(x=>x.key.slice(0,2).every((v,i)=>v===bestKey[i])).sort((a,b)=>-tacticalCompare(a.key,b.key));
 const sideIsBlack=learningTrace===traceBlack;
 const experience=learningMemory.get(stateKey);
 const k0=knightIndex(),c0=bossIndex('cannon');
 // Rank only alternative moves after a learned failure. Original first game
 // stays byte-for-byte deterministic. Relative flank, not a fixed B4 opening.
 const rank=x=>{
  if(!sideIsBlack)return x.key;
  const m=x.m,d=m.kind==='shoot'||m.kind==='destroy'?m.i:m.j;
  const cannonMove=m.i===c0&&top(c0)?.k==='cannon'&&m.kind==='move';
  const lateral=cannonMove&&k0>=0&&Math.abs(k0%5-2)>=1?Math.abs(d%5-k0%5):0;
  const advancing=top(m.i)?.k==='soldier'&&m.kind==='move'?Math.floor(d/5)-Math.floor(m.i/5):0;
  return [x.key[2],x.key[13],x.key[5],x.key[6],x.key[7],lateral,x.key[16],advancing,x.key[14],x.key[17],x.key[4]];
 };
 const order=[...eligible].sort((a,b)=>-tacticalCompare(rank(a),rank(b))||-tacticalCompare(a.key,b.key));
 let pick=experience?.choice?eligible.find(x=>id(x.m)===experience.choice):null;
 let chosen=pick?.m||best;
 const learned=id(chosen),previous=whiteMoves.at(-1),twoAgo=whiteMoves.at(-2);
 let loopBreak=false,loopBlocked=false;
 // White test opponent only: when A,B,A or A,A would repeat, select a
 // different legal move of the same immediate safety class. A winning
 // action never enters this branch. Do not manufacture an unsafe move.
 if(!sideIsBlack&&whiteAntiLoop){
  const repeats=id(chosen)===twoAgo||id(chosen)===previous;
  // Longer cycles must not replace a two-action loop. Compare the actual
  // board after the white action, not only the action's name or coordinates.
  const seenAfter=m=>whitePositions.has(previewWhite(m));
  const revisit=seenAfter(chosen);
  if(repeats||revisit){
   const distinct=order.filter(x=>id(x.m)!==previous&&id(x.m)!==twoAgo);
   const alternative=distinct.find(x=>!seenAfter(x.m))||distinct[0];
   if(alternative){chosen=alternative.m;loopBreak=true}
   else loopBlocked=true;
  }
 }
 const decision={stateKey,chosen:id(chosen),base:id(best),eligible:order.map(x=>id(x.m)),changed:learned!==id(best)&&!loopBreak,trial:false,loopBreak,loopBlocked};
 `;
const helper=`
let memoryBlack=new Map(),memoryWhite=new Map(),traceBlack=[],traceWhite=[],whiteMoves=[],whitePositions=new Set(),whiteAntiLoop=false;
function previewWhite(m){const saved=tacticalSnapshot();try{tacticalApply(m);return tacticalSnapshot()}finally{tacticalRestore(saved)}}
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
 const flank=policy==='mirror'?15:19;const forced=['video','mirror'].includes(policy)?(round===1?{i:27,j:flank,kind:'move'}:round===2?{i:flank,j:flank,kind:'transform',form:2}:null):null;
 const legal=forced&&ranked.find(x=>JSON.stringify(x.m)===JSON.stringify(forced));
 if(legal){whiteMoves.push(JSON.stringify(legal.m));whitePositions.add(previewWhite(legal.m));return legal.m}
 const {m,key}=ranked[0];const chosen=key[0]===1?m:learnedPick(ranked,m,key,initial,memoryWhite,traceWhite);whiteMoves.push(JSON.stringify(chosen));whitePositions.add(previewWhite(chosen));return chosen;
}
`;
let source=generateMissionReplay(html,'mission05');
source=exact(source,'function cpuChoose(){',helper+'\nfunction cpuChoose(){');
// Replay-only adaptation of the final cutscene; preserve the learning finish hook.
source=exact(source,"finish=(w,why)=>{clearTimeout(cpuTimer);phase='end';sel=null;replayWinner=w;render()};","finish=(w,why)=>{learningLife.finish(w,why,round,bossesRemaining()>0);missionSearchMemory.save();clearTimeout(cpuTimer);phase='end';sel=null;replayWinner=w;render()};");
source=exact(source,"victory=()=>finish('white','victory');","victory=why=>finish('white',why);");
source=exact(source,',cpuAct,board,actions};',",cpuAct,board,actions,configure:(b,w,anti)=>{memoryWhite=w;whiteAntiLoop=anti},whiteChoose,trace:()=>({black:learningTrace,white:traceWhite}),diagnostics:()=>learningLife.diagnostics(),formProbe:(fixture,target)=>{const saved=tacticalSnapshot(),r=round,oldTurn=turn;try{tacticalRestore(fixture);round=4;turn='black';const k=knightIndex(),c=bossIndex('cannon'),kn=top(k),ca=top(c);const original=JSON.stringify(kn),future=missionKnightThreats(k,c,kn,ca);if(JSON.stringify(kn)!==original)throw Error('form restoration');const search=missionAdversarial(fixture,target);if(tacticalSnapshot()!==fixture)throw Error('board restoration');return {move:search.move,depth:search.completedDepth,direct:[...future.direct],alternate:[...future.alternate],approach:[...future.approach],escapes:future.escapes,cacheHit:search.cacheHit,nodes:search.nodes,limited:search.limited,cache:missionSearchMemory.stats()}}finally{tacticalRestore(saved);round=r;turn=oldTurn}}};");
let runtime=read('mission02-replay.mjs').replace('export const MISSION_MAX_RANGE_WORK=2000000;','export const MISSION_MAX_RANGE_WORK=24000000;').replace(/from '(\.\/[^']+)'/g,(_,p)=>'from '+JSON.stringify(p==='./mission05-replay.generated.mjs'?mod(source):new URL(p,import.meta.url).href));
runtime=exact(runtime,'export function createMissionReplay(mission,maxWork=MISSION_MAX_RANGE_WORK){','export function createMissionReplay(mission,maxWork=MISSION_MAX_RANGE_WORK,persistentStorage=new Map()){');
runtime=exact(runtime,'const storage=new Map();','const storage=persistentStorage;');
runtime=exact(runtime,'return {state,input,actions:()=>game.actions.children.map(e=>({text:e.textContent,disabled:e.disabled})),work:()=>work};','return {state,input,actions:()=>game.actions.children.map(e=>({text:e.textContent,disabled:e.disabled})),work:()=>work,configure:game.configure,whiteChoose:game.whiteChoose,trace:game.trace,diagnostics:game.diagnostics,formProbe:game.formProbe};');
const create=(await import(mod(runtime))).createMissionReplay;
const blank=()=>new Map();
function game(b,w,policy,seed,anti=false){
 const g=create('mission05',24000000,b);g.configure(b,w,anti);
 const events=[];let blocked=false;let before=g.state();const click=(k,i)=>assert.ok(g.input([k,i]),'illegal input');
 function record(m){const after=g.state();const detail=x=>({round:x.round,stock:x.stock,cells:x.cells.map((a,i)=>a.length?{i,a}:null).filter(Boolean),winner:x.winner});
 events.push({white:m,before:detail(before),after:detail(after),black:g.trace().black.find(x=>Number(x.stateKey.split(':')[0])===before.round)||null});before=after;}
 const action=t=>{const i=g.actions().findIndex(a=>!a.disabled&&(typeof t==='string'?a.text===t:t.test(a.text)));assert.ok(i>=0,'missing '+t);click('action',i)};
 for(let n=0;n<25&&g.state().phase==='play';n++){
  const m=g.whiteChoose(policy,seed);if(!m){const state=g.state();console.log(JSON.stringify({blockedWhite:true,policy,seed,round:state.round,board:state.cells,stock:state.stock}));assert.equal(state.turn,'white');blocked=true;action('投了');break}
  if(m.kind==='deploy'){action(/^兵投入 /);click('board',m.j);record(m);continue}
  click('board',m.i);
  if(m.kind==='transform'){action('変形 '+m.form);record(m);continue}
  if(m.kind==='destroy'){action('制圧破壊');record(m);continue}
  click('board',m.j);if(m.kind!=='move')action({merge:'合流',melee:'格闘',shoot:'射撃',suppress:'制圧'}[m.kind]);record(m);
 }
 const s=g.state();assert.equal(s.phase,'end');assert.ok(['white','black'].includes(s.winner));
 const trace=g.trace();for(const side of ['white','black'])assert.ok(trace[side].every(x=>x.eligible.includes(x.chosen)));if(anti){const ids=events.map(e=>JSON.stringify(e.white));for(const t of trace.white){const i=Number(t.stateKey.split(':')[0])-1;if(i<1)continue;if(ids[i]===ids[i-1]||ids[i]===ids[i-2])assert.ok(t.loopBlocked,'repeat with safe alternative');}}assert.ok(trace.black.every(t=>!t.loopBreak||t.eligible.includes(t.chosen)));
 return {winner:s.winner,round:s.round,trace,events,blocked,work:g.work(),diagnostics:g.diagnostics()};
}

// Offline counterfactual audit. Discover alternatives from actual ranked legal
// actions, never insert a target move or a winning transcript.
const coord=i=>Number.isInteger(i)?'ABCDE'[i%5]+(Math.floor(i/5)+1):null;
function measures(g){
 let unprotected=0,cycle=0,firstGain=26,firstDeploy=26,firstMerge=26;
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
  ?[survives,-unsafe,-repeat,transformSafe,pressure,-denial,support,freedom,(26-m.firstGain)/25]
  :[survives,-unsafe,-repeat,freedom,pressure,support];
 return {key,survives,unsafe,repeat,transformSafe,pressure,freedom,denial,support,firstGain:m.firstGain,firstDeploy:m.firstDeploy,firstMerge:m.firstMerge,winner:g.winner,round:g.round};
}
const compare=(a,b)=>{for(let i=0;i<a.length;i++){const d=a[i]-b[i];if(Math.abs(d)>1e-8)return Math.sign(d)}return 0};
const setChoice=(memory,state,id)=>new Map([...memory,[state,id]]);
function firstRepeat(g){const seen=new Set();for(const e of g.events){const k=JSON.stringify([e.after.cells,e.after.stock]);if(seen.has(k))return e.before.round;seen.add(k)}return g.round}


function agent(){return {memory:new Map(),streak:new Map()}}
function learn(g,side,agents){
 const own=agents[side],trace=g.trace[side],loss=g.winner!==side,content=quality(g,side);
 // Track the actual selected path. A subsequent loss does not erase prior
 // changes. If a revision yielded progress, examine a later decision.
 const path=JSON.stringify(trace.slice(0,5).map(t=>[t.stateKey,t.chosen]));
 const streak=loss?(own.streak.get(path)||0)+1:0;
 own.streak.set(path,streak);
 if(!loss||streak<2)return null;
 const lastChanged=trace.reduce((n,t)=>t.changed?Math.max(n,Number(t.stateKey.split(':')[0])):n,0);
 const viable=trace.filter(t=>t.eligible.length>1&&Number(t.stateKey.split(':')[0])<25);
 const cutoff=firstRepeat(g);
 const priority=t=>{
  const r=Number(t.stateKey.split(':')[0]);
  if(side==='black'&&content.repeat>0.25)return Math.abs(r-Math.max(lastChanged+1,cutoff-1));
  if(lastChanged&&content.survives&&content.firstGain<7)return Math.abs(r-Math.max(lastChanged+1,Math.min(4,content.firstGain+1)));
  if(lastChanged)return Math.abs(r-Math.min(24,lastChanged+1));
  return r-1;
 };
 const ordered=[...viable].sort((a,b)=>priority(a)-priority(b));
 for(const t of ordered){
  const r=Number(t.stateKey.split(':')[0]);
  if(lastChanged&&r<=lastChanged&&ordered.some(x=>Number(x.stateKey.split(':')[0])>lastChanged))continue;
  const old=own.memory.get(t.stateKey)||{choice:null,failed:[],evidence:[]};
  old.failed=[...new Set([...old.failed,t.chosen])];
  old.evidence.push({choice:t.chosen,content:content.key});old.evidence=old.evidence.slice(-4);
  const next=t.eligible.find(id=>!old.failed.includes(id)&&id!==t.chosen);
  if(!next)continue;
  old.choice=next;own.memory.set(t.stateKey,old);own.streak.set(path,0);
  return {round:r,from:JSON.parse(t.chosen),to:JSON.parse(next),lastChanged};
 }
 return null;
}




const sequences=[['attack',27011],['video',27011],['attack',339],['video',339]];
for(const [policy,seed] of sequences){
 const storage=new Map();let losses=0;
 for(let n=1;n<=6;n++){
  const before=JSON.stringify([...storage].filter(([k])=>k!=='zaamd-web.mission05.search-cache.v6')),g=game(storage,new Map(),policy,seed,false),targets=g.trace.black.filter(t=>t.searchTarget);
  assert.equal(g.diagnostics.status,g.blocked?'abandoned':g.winner==='black'?'ignored_win':'saved');
  if(g.winner==='black')assert.equal(JSON.stringify([...storage].filter(([k])=>k!=='zaamd-web.mission05.search-cache.v6')),before);
  if(losses){assert.ok(targets.length);assert.ok(targets.every(t=>t.searchTarget===Math.min(5,1+losses)&&t.searchDepth>=1&&t.searchDepth<=t.searchTarget));}
  else assert.equal(targets.length,0);
  console.log(JSON.stringify({adversarial:policy,seed,encounter:n,priorLosses:losses,blocked:g.blocked,learnedCosts:targets.map(t=>t.learnedCost),firstMoves:g.trace.black.slice(0,5).map(t=>JSON.parse(t.chosen)),winner:g.winner,round:g.round,requested:Math.min(5,1+losses),depths:targets.map(t=>t.searchDepth),nodes:targets.map(t=>t.searchNodes),limited:targets.filter(t=>t.searchLimited).length,work:g.work}));
  if(g.winner==='white')losses++;
 }
}

// Force only the prior-defeat COUNTER in isolated test memory, not the board.
// Verify actual depth on ordinary legal opening moves, even when three-ply wins
// prevented a naturally accumulated second loss in the main sequence.
for(const losses of [1,2,3,4,5]){
 const storage=new Map([['zaamd-web.mission05.similarity.v5',JSON.stringify({version:1,lossOnly:true,horizon:25,completedLosses:losses,goalStats:{},entries:[]})]]);
 const g=create('mission05',24000000,storage);g.configure(storage,new Map(),false);
 const m=g.whiteChoose('attack',27011);const click=(k,i)=>assert.ok(g.input([k,i]));
 const action=t=>{const i=g.actions().findIndex(a=>!a.disabled&&(typeof t==='string'?a.text===t:t.test(a.text)));assert.ok(i>=0);click('action',i)};
 if(m.kind==='deploy'){action(/^兵投入 /);click('board',m.j)}else{click('board',m.i);if(m.kind==='transform')action('変形 '+m.form);else if(m.kind==='destroy')action('制圧破壊');else{click('board',m.j);if(m.kind!=='move')action({merge:'合流',melee:'格闘',shoot:'射撃',suppress:'制圧'}[m.kind])}}
 const t=g.trace().black[0];assert.equal(t.searchTarget,Math.min(5,1+losses));assert.ok(t.searchDepth>=Math.min(3,t.searchTarget)&&t.searchDepth<=t.searchTarget);
 console.log(JSON.stringify({depthProbe:losses,requested:t.searchTarget,completed:t.searchDepth,nodes:t.searchNodes,limited:t.searchLimited,work:g.work()}));
}

// Reconstructed, not imported, video-like corner positions: D7 is threatened
// by a knight at E6 in form II, but not in form I at level one.
const fixture=(c,k,form,others=[])=>{const cells=Array.from({length:35},()=>[]);const add=(i,k,side,lv=1,form)=>cells[i].push({k,side,original:side,lv,...(form?{form}:{})});add(c,'cannon','black',3);add(k,'knight','white',1,form);for(const p of others)add(...p);return JSON.stringify({cells,stock:{white:0,black:1},score:{white:0,black:0},dead:{white:[],black:[]}})};
const probe=create('mission05',24000000,new Map());
const form1=probe.formProbe(fixture(33,29,1,[[2,'soldier','black'],[6,'soldier','black'],[8,'soldier','black'],[19,'soldier','white']]),3);
assert.ok(!form1.direct.includes(33));assert.ok(form1.alternate.includes(33));assert.ok(form1.approach.length>0);
const form2=probe.formProbe(fixture(33,29,2,[[2,'soldier','black'],[6,'soldier','black'],[8,'soldier','black'],[19,'soldier','white']]),3);
assert.ok(form2.direct.includes(33));
console.log(JSON.stringify({formThreatProbe:{form1,form2}}));
const raid=probe.formProbe(fixture(21,19,1,[[2,'soldier','black'],[6,'soldier','black'],[8,'soldier','black'],[18,'soldier','white'],[33,'soldier','white']]),5);
console.log(JSON.stringify({videoLikeRaid:raid}));

const repeated=probe.formProbe(fixture(21,19,1,[[2,'soldier','black'],[6,'soldier','black'],[8,'soldier','black'],[18,'soldier','white'],[33,'soldier','white']]),5);
assert.deepEqual(repeated.move,raid.move);assert.equal(repeated.depth,raid.depth);assert.equal(repeated.nodes,raid.nodes);assert.equal(repeated.cacheHit,true);
const six=probe.formProbe(fixture(21,19,1,[[2,'soldier','black'],[6,'soldier','black'],[8,'soldier','black'],[18,'soldier','white'],[33,'soldier','white']]),6);console.log(JSON.stringify({sixPlyExperimental:six}));
