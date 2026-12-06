// Offline only: compare the existing evaluator with a formation-aware evaluator.
// No production files, deployment, accounts, storage, or reward requests.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {generateMissionReplay} from './mission-replay-generator.mjs';
import {withMission05Learning} from './mission05-learning-client.mjs';
import {Script} from 'node:vm';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const mod=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const exact=(s,a,b)=>{assert.equal(s.split(a).length,2,a.slice(0,90));return s.replace(a,()=>b)};
const original=read('mission05-replay.generated.mjs');
assert.ok(original.includes('const LIMIT=10;'));
const layout="[[2,'soldier','black'],[6,'soldier','black'],[7,'cannon','black'],[8,'soldier','black'],[26,'soldier','white'],[27,'knight','white'],[28,'soldier','white'],[32,'soldier','white']]";
assert.ok(original.includes(layout));
const formation=`
function formationMetrics(map){
 const k=knightIndex(), cannon=bossIndex('cannon');
 if(k<0||cannon<0)return [0,0,0,0,0,0];
 const distance=(a,b)=>Math.max(Math.abs(a%5-b%5),Math.abs(Math.floor(a/5)-Math.floor(b/5)));
 // Evaluate every possible next form without moving the knight.
 // This is a threat envelope, not a claim that transformation+move is one turn.
 const knight=cells[k].find(p=>p.k==='knight'&&p.side==='white');
 const old=knight.form, envelope=new Set();
 try{if(top(k)===knight)for(const form of [1,2,3]){knight.form=form;for(const [j,e] of ranges(k))if(e.active)envelope.add(j)}}
 finally{if(old===undefined)delete knight.form;else knight.form=old}
 const safe=map.black.filter(a=>!map.whiteRange.has(a.i));
 const soldiers=safe.filter(a=>a.p.k==='soldier');
 const cover=new Set(soldiers.flatMap(a=>[...a.range]));
 const safeCannon=!map.whiteRange.has(cannon)&&!envelope.has(cannon);
 const escapes=top(k)===knight?[...ranges(k)].filter(([j,e])=>e.active&&(!top(j)||top(j).side==='white'&&cells[j].length===1)).map(([j])=>j):[];
 const escapeCovered=escapes.filter(j=>safe.some(a=>a.range.has(j))).length;
 const forward=soldiers.filter(a=>Math.floor(a.i/5)>=4&&cells[a.i].length===2&&cells[a.i].every(p=>p.side==='black')&&a.range.size>=5).length;
 const supports=soldiers.filter(a=>a.range.has(cannon)||safe.some(b=>b.i!==a.i&&a.range.has(b.i))).length;
 const nearby=[...cover].filter(j=>distance(j,k)<=2).length;
 return [Number(safeCannon),escapeCovered-escapes.length,forward,supports,nearby,cover.size];
}
`;
async function make(mode,limit){
 let s=original;
 if(mode==='candidate'){
  const html=read('mission05-candidate.html');
  assert.ok(html.includes('const LIMIT=15;')&&html.includes(layout));
  assert.ok(!html.includes('10ターン'));
  const injected=withMission05Learning(html);
  for(const [,script] of injected.matchAll(/<script>([\s\S]*?)<\/script>/g))new Script(script);
  s=generateMissionReplay(html,'mission05');
 }else if(limit===15){s=exact(s,'const LIMIT=10;','const LIMIT=15;');s=exact(s,"victory('10ターン生存した')","victory('15ターン生存した')");}
 if(mode==='guard'){
  s=exact(s,"cells[j].length===1&&!(p.k==='soldier'&&bossKinds.includes(q.k))","cells[j].length===1");
  s=exact(s,'function cpuChoose(){',`function canFinishKnight(){
   const k=knightIndex();if(k<0)return true;if(!bossesRemaining())return false;
   const saved=tacticalSnapshot();
   try{for(const m of cpuCandidates()){
    if(m.i!==k&&m.j!==k)continue;
    if(m.kind==='deploy'||m.kind==='transform')continue;
    tacticalRestore(saved);cpuApply(m);if(!alliesAlive())return true;
   }return false}finally{tacticalRestore(saved)}
  }
  function tabletopRegression(){
   const saved=tacticalSnapshot();
   // User's photographs: right-side opening followed by a six-turn mating formation.
   // This is an independent fixture, never a CPU opening book.
   const seq=[
    ['white','move',27,19],['black','move',7,16],
    ['white','transform',19,19,2],['black','shoot',16,26],
    ['white','move',19,18],['black','merge',16,6],
    ['white','move',18,14],['black','deploy',9,9],
    ['white','move',14,19],['black','merge',8,9],
    ['white','move',19,13],['black','move',9,14]
   ];
   try{
    for(let n=0;n<seq.length;n++){
     const [side,kind,i,j,form]=seq[n];
     const options=side==='white'?tacticalReplies():cpuCandidates();
     const m=options.find(m=>m.kind===kind&&m.i===i&&m.j===j&&(kind!=='transform'||m.form===form));
     if(!m){console.log(JSON.stringify({tabletop:'photo-6',verified:false,firstMismatch:n+1,side,kind,i,j}));return}
     if(side==='white')tacticalApply(m);else cpuApply(m);
    }
    const after=tacticalSnapshot(),replies=tacticalReplies(),escape=[];
    for(const reply of replies){tacticalRestore(after);tacticalApply(reply);if(!canFinishKnight())escape.push(reply)}
    console.log(JSON.stringify({tabletop:'photo-6',verified:true,replies:replies.length,winningReplies:replies.length-escape.length,allRepliesLose:replies.length>0&&!escape.length,escape}));
   }finally{tacticalRestore(saved)}
  }
  let tabletopChecked=false;
  function protectionRegression(){
   const saved=tacticalSnapshot();
   try{
    cells=Array.from({length:35},()=>[]);stock={white:0,black:0};
    cells[7]=[piece('cannon','black')];cells[6]=[piece('soldier','black')];cells[12]=[{...piece('knight','white'),form:2}];
    const guard=cpuCandidates().find(m=>m.i===6&&m.j===7&&m.kind==='merge');
    if(!guard)throw Error('protective merge excluded');
    cpuApply(guard);
    if(top(7).k!=='soldier'||cells[7][0].k!=='cannon'||bossesInImmediateDanger())throw Error('protective merge incorrect');
    const defended=tacticalSnapshot();
    for(const m of tacticalReplies().filter(m=>m.j===7&&(m.kind==='melee'||m.kind==='shoot'))){tacticalRestore(defended);tacticalApply(m);if(!bossesRemaining())throw Error('covered cannon destroyed in one reply')}
    cells=Array.from({length:35},()=>[]);stock={white:0,black:0};
    cells[7]=[piece('cannon','black')];cells[11]=[piece('soldier','black')];cells[12]=[{...piece('knight','white'),form:2}];
    if(!canFinishKnight())throw Error('exposed knight win missed');
    cells[12].push(piece('soldier','white'));
    if(canFinishKnight())throw Error('covered knight misclassified as immediate win');
   }finally{tacticalRestore(saved)}
  }
  function cpuChoose(){`);
 }
 if(['deadline','deadlineSafe','roleCycle','rolePressure'].includes(mode)){
  s=generateMissionReplay(read('mission05-candidate.html'),'mission05');
  s=exact(s,'function cpuChoose(){',"\n// Mission-specific urgency: a repeated safe position is not a win.\nlet urgencyHistory=new Map();\nfunction urgencyKey(){return JSON.stringify([cells.map(a=>a.map(p=>[p.k,p.side,p.original,p.lv,p.form||1])),stock.white,stock.black])}\nfunction urgencyMobility(){\n const k=knightIndex();if(k<0)return 0;\n const p=top(k);if(p?.side!=='white'||p.k!=='knight')return 0;\n const map=tacticalMap();\n return [...ranges(k)].filter(([j,e])=>e.active&&!map.blackRange.has(j)&&(!top(j)||top(j).side==='white'&&cells[j].length===1)).length;\n}\n"+'\nfunction cpuChoose(){');
  s=exact(s,'const initial=tacticalSnapshot(),options=cpuCandidates();let best=null,bestKey=null;','const initial=tacticalSnapshot(),options=cpuCandidates();let best=null,bestKey=null;const state=urgencyKey();urgencyHistory.set(state,(urgencyHistory.get(state)||0)+1);');
  s=exact(s,'let worst=null,replyCount=0,winningReplies=0,worstSoldierLoss=0;','let worst=null,replyCount=0,winningReplies=0,worstSoldierLoss=0,worstMobility=0,repeatedReplies=0;');
  s=exact(s,'replyCount++;','replyCount++;worstMobility=Math.max(worstMobility,urgencyMobility());repeatedReplies+=Number(urgencyHistory.has(urgencyKey()));');
  s=exact(s,'const key=[-danger,remaining[1],Number(pressure===1000),-worstSoldierLoss,pressure,remaining[2],own[2],remaining[3],own[3],...safe,...f,...tacticalDistance(actual),...remaining.slice(4),own[8],own[9],Number(!actual.whiteRange.has(destination)),-exposed];',`const repeats=replyCount?Math.floor(1000*repeatedReplies/replyCount):0;const role={cpuSide:'black',timeoutWinner:'white'};const mustBreakEquilibrium=role.cpuSide!==role.timeoutWinner;const urgent=mustBreakEquilibrium&&(${mode.startsWith('role')?'urgencyHistory.get(state)>1':'round>=8||urgencyHistory.get(state)>1'});const key=urgent?[-danger,remaining[1],Number(pressure===1000),pressure,-repeats,${mode==='roleCycle'?'-worstSoldierLoss,remaining[2],own[2],remaining[3],own[3],...safe,...f,...tacticalDistance(actual),':mode==='rolePressure'?'-worstMobility,-worstSoldierLoss,remaining[2],own[2],remaining[3],own[3],...safe,...f,...tacticalDistance(actual),':'-worstMobility,'+(mode==='deadlineSafe'?'-worstSoldierLoss,':'')+'...tacticalDistance(actual),f[1],remaining[2],own[2],remaining[3],own[3],...safe,...f,'}...remaining.slice(4),own[8],own[9],Number(!actual.whiteRange.has(destination)),-exposed]:[-danger,remaining[1],Number(pressure===1000),-worstSoldierLoss,pressure,remaining[2],own[2],remaining[3],own[3],...safe,...f,...tacticalDistance(actual),...remaining.slice(4),own[8],own[9],Number(!actual.whiteRange.has(destination)),-exposed];`);
  s=exact(s,'function setup(){','function setup(){urgencyHistory.clear();');
 }
 if(!['base','candidate','deadline','deadlineSafe','roleCycle','rolePressure'].includes(mode)){
  s=exact(s,'function cpuChoose(){',formation+'\nfunction cpuChoose(){');
  const old='const key=[-danger,remaining[1],remaining[2],own[2],remaining[3],own[3],...safe,...tacticalDistance(actual),...remaining.slice(4),own[8],own[9],Number(!actual.whiteRange.has(destination)),-exposed];';
  // Keep terminal safety first. Compare geometry rather than rewarding an action type.
  // Early formation can precede material; late pursuit prioritizes actual escape denial.
  if(mode==='purpose'||mode==='purposeSafe'||mode==='guard'){
   // Test the demonstrated principle: a deployed soldier matters when it
   // creates a credible winning threat after the opponent's legal response.
   s=exact(s,'const replies=tacticalReplies();let worst=null;',`const replies=tacticalReplies();let worst=null,replyCount=0,winningReplies=0,worstSoldierLoss=0;const totalAfter=cells.flat().filter(p=>p.side==='black'&&p.k==='soldier').length+stock.black;`);
   s=exact(s,'const result=tacticalOutcome();if(!worst||tacticalCompare(result,worst)<0)worst=result;',`const result=tacticalOutcome();if(!worst||tacticalCompare(result,worst)<0)worst=result;
    replyCount++;
    worstSoldierLoss=Math.max(worstSoldierLoss,totalAfter-(cells.flat().filter(p=>p.side==='black'&&p.k==='soldier').length+stock.black));
    if(round<LIMIT&&result[1]>0){
     const k=knightIndex(),p=k<0?null:top(k);
     if(${mode==='guard'?'canFinishKnight()':"k<0||(p?.side==='black'&&suppress(k))||(p?.k==='knight'&&p.side==='white'&&cells.some((_,i)=>top(i)?.side==='black'&&ranges(i).get(k)?.active))"})winningReplies++;
    }`);
  }
  const key=mode==='guard'
   ?'const f=formationMetrics(actual);const pressure=replyCount?Math.floor(1000*winningReplies/replyCount):0;const key=[-danger,remaining[1],Number(pressure===1000),-worstSoldierLoss,pressure,remaining[2],own[2],remaining[3],own[3],...safe,...f,...tacticalDistance(actual),...remaining.slice(4),own[8],own[9],Number(!actual.whiteRange.has(destination)),-exposed];'
   :mode==='purposeSafe'
   ?'const f=formationMetrics(actual);const pressure=replyCount?Math.floor(1000*winningReplies/replyCount):0;const key=[-danger,remaining[1],Number(pressure===1000),-worstSoldierLoss,pressure,remaining[2],own[2],remaining[3],own[3],...safe,...f,...tacticalDistance(actual),...remaining.slice(4),own[8],own[9],Number(!actual.whiteRange.has(destination)),-exposed];'
   :mode==='purpose'
   ?'const f=formationMetrics(actual);const pressure=replyCount?Math.floor(1000*winningReplies/replyCount):0;const key=[-danger,remaining[1],Number(pressure===1000),pressure,remaining[2],own[2],remaining[3],own[3],...safe,...f,...tacticalDistance(actual),...remaining.slice(4),own[8],own[9],Number(!actual.whiteRange.has(destination)),-exposed];'
   :mode==='formation'
   ?'const f=formationMetrics(actual);const key=[-danger,remaining[1],...f.slice(0,2),...safe.slice(0,2),...(round<=6?f.slice(2):[f[4],f[2],f[3],f[5]]),remaining[2],own[2],remaining[3],own[3],...safe.slice(2),...tacticalDistance(actual),...remaining.slice(4),own[8],own[9],Number(!actual.whiteRange.has(destination)),-exposed];'
   :'const f=formationMetrics(actual);const key=[-danger,remaining[1],f[0],remaining[2],own[2],...f.slice(1),remaining[3],own[3],...safe,...tacticalDistance(actual),...remaining.slice(4),own[8],own[9],Number(!actual.whiteRange.has(destination)),-exposed];';
  s=exact(s,old,key);
 }
 if(mode==='guard')s=exact(s,'setup();\nreturn {state:', 'setup();protectionRegression();if(!tabletopChecked){tabletopChecked=true;tabletopRegression()}\nreturn {state:');
 s=exact(s,'function cpuChoose(){','let trace=[];\nfunction originalChoose(){');
 s=exact(s,'function cpuAct(){',`function cpuChoose(){const before=tacticalSnapshot(),opts=cpuCandidates(),m=originalChoose();if(m&&!opts.some(a=>JSON.stringify(a)===JSON.stringify(m)))throw Error('illegal CPU move');if(tacticalSnapshot()!==before)throw Error('CPU simulation mutated board');trace.push({round,kind:m?.kind??'pass',piece:m?.kind==='deploy'?'soldier':top(m?.i)?.k,stock:stock.black,deploys:opts.filter(a=>a.kind==='deploy').length});return m}
function cpuAct(){`);
 s=exact(s,',cpuAct,board,actions};',`,cpuAct,board,actions,testTrace:()=>trace,testOptions:()=>tacticalReplies(),preview:(m,policy)=>{const before=tacticalSnapshot();try{tacticalApply(m);if(!alliesAlive())return -1000000;if(!bossesRemaining())return 1000000;const map=tacticalMap(),k=knightIndex(),c=bossIndex('cannon'),threat=map.black.filter(a=>a.range.has(k)).length;
 const dist=(i,j)=>Math.max(Math.abs(i%5-j%5),Math.abs(Math.floor(i/5)-Math.floor(j/5)));
 const mobility=top(k)?.k==='knight'?[...ranges(k)].filter(([j,e])=>e.active&&!map.blackRange.has(j)&&!top(j)).length:0;
 const form=top(k)?.form||1,avoid=-1000*threat+22*mobility;
 if(policy==='edge')return avoid+30*mobility+70*Number(k%5===0||k%5===4)+30*Math.min(8,...map.black.map(a=>dist(a.i,k)))+20*Number(form===2);
 if(policy==='escape')return avoid+35*Math.min(8,...map.black.map(a=>dist(a.i,k)))+12*dist(c,k)+20*Number(form===2);
 if(policy==='attack')return avoid-20*dist(c,k)+30*Number(form===2)+10*Number(m.kind==='melee'||m.kind==='shoot');
 return avoid+8*dist(c,k)+25*map.white.length-25*map.black.length+14*stock.white+20*Number(form===2);
 }finally{tacticalRestore(before)}}};`);
 let runtime=read('mission02-replay.mjs').replace(/from '(\.\/[^']+)'/g,(_,p)=>'from '+JSON.stringify(p==='./mission05-replay.generated.mjs'?mod(s):new URL(p,import.meta.url).href));
 runtime=exact(runtime,'return {state,input,actions:()=>game.actions.children.map(e=>({text:e.textContent,disabled:e.disabled})),work:()=>work};','return {state,input,actions:()=>game.actions.children.map(e=>({text:e.textContent,disabled:e.disabled})),work:()=>work,trace:game.testTrace,options:game.testOptions,preview:game.preview};');
 return (await import(mod(runtime))).createMissionReplay;
}
function run(make,policy,seed,limit){
 const g=make('mission05');let rng=seed;
 const click=(k,i)=>assert.ok(g.input([k,i]),'illegal input');
 const action=t=>{const i=g.actions().findIndex(a=>!a.disabled&&(typeof t==='string'?a.text===t:t.test(a.text)));assert.ok(i>=0,'missing action '+t);click('action',i)};
 try{
 for(let n=0;n<limit&&g.state().phase==='play';n++){
  const choices=g.options().filter(m=>['move','merge','melee','shoot','suppress','destroy','deploy','transform'].includes(m.kind)).map(m=>({m,v:g.preview(m,policy)})).sort((a,b)=>b.v-a.v);
  if(!choices.length)break;
  rng=(Math.imul(rng,1664525)+1013904223)>>>0;
  const m=choices[Math.floor(rng/4294967296*Math.min(3,choices.length))].m;
  if(m.kind==='deploy'){action(/^兵投入 /);click('board',m.j);continue}
  click('board',m.i);
  if(m.kind==='transform'){action('変形 '+m.form);continue}
  if(m.kind==='destroy'){action('制圧破壊');continue}
  click('board',m.j);if(m.kind!=='move')action({merge:'合流',melee:'格闘',shoot:'射撃',suppress:'制圧'}[m.kind]);
 }
 }catch(e){if(e.message!=='work_limit')throw e;return {complete:false,reason:e.message,work:g.work()}}
 const s=g.state(),t=g.trace();
 return {complete:s.phase==='end',winner:s.winner,round:s.round,work:g.work(),deploys:t.filter(x=>x.kind==='deploy').length,soldierActions:t.filter(x=>x.piece==='soldier').length,cannonActions:t.filter(x=>x.piece==='cannon').length,merges:t.filter(x=>x.kind==='merge').length,reserveTurns:t.filter(x=>x.deploys>0).length};
}
const results=[];
for(const mode of ['candidate','roleCycle','rolePressure']){
 const create=await make(mode,15);
 for(const policy of ['escape','attack','mixed','edge'])for(const seed of [7,61,311,27011,29,12345])results.push({mode,policy,seed,...run(create,policy,seed,15)});
}
for(const mode of ['candidate','roleCycle','rolePressure']){
 const a=results.filter(x=>x.mode===mode),done=a.filter(x=>x.complete);
 console.log(JSON.stringify({mode,total:a.length,complete:done.length,cpuWins:done.filter(x=>x.winner==='black').length,playerWins:done.filter(x=>x.winner==='white').length,byPolicy:Object.fromEntries(['escape','attack','mixed','edge'].map(p=>[p,done.filter(x=>x.policy===p&&x.winner==='black').length])),rows:a}));
}
