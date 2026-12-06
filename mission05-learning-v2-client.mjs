// Prototype only: independent v2 memory, no network or reward changes.
export function createThirdTryLearner(storage){
 const key='zaamd-web.mission05.learning.v2',oldKey='zaamd-web.mission05.learning.v1',limit=65536;
 let records=new Map(),streaks=new Map(),survival=new Map(),trace=[],active=false,writeAllowed=false,diag={status:'idle'},legacy=new Map();
 const bytes=s=>new TextEncoder().encode(s).length;
 function begin(){
  trace=[];active=true;records=new Map();streaks=new Map();survival=new Map();legacy=new Map();writeAllowed=false;diag={status:'active'};
  try{
   const raw=storage.getItem(key);
   if(raw!==null){
    if(bytes(raw)>limit)throw Error('oversize');
    const v=JSON.parse(raw);
    if(v?.version!==2||!Array.isArray(v.records)||!Array.isArray(v.streaks))throw Error('schema');
    for(const [k,e] of v.records){
     if(typeof k!=='string'||!e||typeof e.choice!=='string'||!Array.isArray(e.failed)||!e.failed.every(x=>typeof x==='string')||!Array.isArray(e.evidence))throw Error('record');
     records.set(k,e);
    }
    for(const [k,n] of v.streaks){if(typeof k!=='string'||!Number.isInteger(n)||n<0||n>2)throw Error('streak');streaks.set(k,n)}
   }
   if(raw!==null){const v=JSON.parse(raw);if(v.survival!==undefined){if(!Array.isArray(v.survival))throw Error('survival');for(const [k,entries] of v.survival){if(typeof k!=='string'||!Array.isArray(entries))throw Error('survival entries');const m=new Map();for(const [id,e] of entries){if(typeof id!=='string'||!e||!['n','sum','max','wins','timeouts','destroyed','repeats'].every(p=>Number.isInteger(e[p])&&e[p]>=0)||e.n<1||e.max>14||e.sum>14*e.n||e.wins+e.timeouts+e.destroyed!==e.n||e.repeats>15*e.n)throw Error('survival observation');m.set(id,e)}survival.set(k,m)}}}
   writeAllowed=true;
  }catch{records=new Map();streaks=new Map();survival=new Map();diag.status='preserved_unreadable'}
  // Leave legacy memory untouched. Preserve its accepted decisions unless
  // superseded by a new v2 lesson. Never import pending experiments.
  try{const raw=storage.getItem(oldKey);if(raw&&bytes(raw)<=limit){const v=JSON.parse(raw);if(v?.version===1)for(const [k,a] of v.state?.core?.accepted||[])if(typeof k==='string'&&Array.isArray(a)&&a.every(x=>typeof x==='string'))legacy.set(k,a)}}catch{}
 }
 function choose(stateKey,base,eligible,oldEligible){
  const rec=records.get(stateKey);
  if(rec&&eligible.includes(rec.choice))return rec.choice;
  const used=legacy.get(stateKey);
  if(used?.includes(base))return oldEligible.find(id=>!used.includes(id))||base;
  return base;
 }
 function record(t){if(active&&trace.length<15)trace.push(t)}
 function after(snapshot,round){if(active&&trace.at(-1)?.round===round)trace.at(-1).after=snapshot}
 function abandon(){active=false;trace=[];diag.status='abandoned'}
 function finish(winner,why,endRound,cannonAlive){
  if(!active||!['white','black'].includes(winner))return false;
  active=false;
  if(why==='投了'||!trace.length){diag.status='abandoned';return false}
  if(!Number.isInteger(endRound)||endRound<1||endRound>15||typeof cannonAlive!=='boolean'){diag.status='invalid_outcome';trace=[];return false}
  // A round counts only after the selected action, and only if the cannon
  // was still alive at its end. A time limit or a victory censors the
  // survival measurement: neither proves the move would fail later.
  const loss=winner==='white',timeout=loss&&cannonAlive;
  const lastAlive=cannonAlive?endRound:endRound-1;
  const observed=t=>Math.max(0,Math.min(15,endRound,lastAlive)-t.round);
  const repetitionAfter=t=>{const seen=new Set();let repeats=0;for(const x of trace)if(x.round>=t.round&&x.after){if(seen.has(x.after))repeats++;seen.add(x.after)}return repeats};
  for(const t of trace){
   if(!t.after)continue;
   const entries=survival.get(t.stateKey)||new Map(),e=entries.get(t.chosen)||{n:0,sum:0,max:0,wins:0,timeouts:0,destroyed:0,repeats:0};
   const priorFailures=Number.isInteger(e.failureStreak)?e.failureStreak:Math.min(2,e.wins===0?e.destroyed+e.timeouts:0);
   e.failureStreak=loss?Math.min(2,priorFailures+1):0;
   const n=observed(t);e.n++;e.sum+=n;e.max=Math.max(e.max,n);e.wins+=Number(!loss);e.timeouts+=Number(timeout);e.destroyed+=Number(loss&&!cannonAlive);e.repeats+=repetitionAfter(t);
   entries.delete(t.chosen);entries.set(t.chosen,e);survival.delete(t.stateKey);survival.set(t.stateKey,entries);
  }
  // Evidence is comparable only for the same exact decision state.
  const at=t=>survival.get(t.stateKey)?.get(t.chosen);
  const mean=e=>e?e.sum/e.n:-1;
  const lastChangedTrace=[...trace].reverse().find(t=>t.changed);
  const regressed=lastChangedTrace&&(()=>{const e=at(lastChangedTrace),previous=survival.get(lastChangedTrace.stateKey)?.get(lastChangedTrace.base);return e&&previous&&e.n>=2&&mean(e)<mean(previous)&&e.destroyed/e.n>previous.destroyed/previous.n})();
  const path=JSON.stringify(trace.slice(0,5).map(t=>[t.stateKey,t.chosen]));
  const count=loss?Math.min(2,(streaks.get(path)||0)+1):0;
  streaks.delete(path);streaks.set(path,count);
  let lesson=null;
  if(loss){
   const seen=new Set();let firstRepeat=15,repeats=0,firstGain=16;
   for(const t of trace){if(t.after){if(seen.has(t.after)){firstRepeat=Math.min(firstRepeat,t.round);repeats++}seen.add(t.after);try{const s=JSON.parse(t.after);if(s.cells.flat().some(p=>p.side==='black'&&p.k==='cannon'&&p.lv>1))firstGain=Math.min(firstGain,t.round)}catch{}}}
   const lastChanged=regressed?0:trace.reduce((n,t)=>t.changed?Math.max(n,t.round):n,0);
   const survives=cannonAlive;
   const priority=t=>regressed?Math.abs(t.round-lastChangedTrace.round):repeats/Math.max(1,trace.length)>.25?Math.abs(t.round-Math.max(lastChanged+1,firstRepeat-1)):lastChanged&&survives&&firstGain<7?Math.abs(t.round-Math.max(lastChanged+1,Math.min(4,firstGain+1))):lastChanged?Math.abs(t.round-Math.min(14,lastChanged+1)):t.round-1;
   const ordered=trace.filter(t=>t.round<15&&t.eligible.length>1&&(at(t)?.failureStreak||0)>=2).sort((a,b)=>priority(a)-priority(b));
   for(const t of ordered){
    if(lastChanged&&t.round<=lastChanged&&ordered.some(x=>x.round>lastChanged))continue;
    const old=records.get(t.stateKey)||{choice:'',failed:[],evidence:[]};
    const failed=[...new Set([...old.failed,t.chosen])];
    const alternatives=t.eligible.filter(id=>id!==t.chosen&&!failed.includes(id));
    // Test unexplored legal moves first. If previously observed alternatives
    // are available, favour longer survival over earlier destruction without
    // mistaking timeout survival for a win. Never erase their evidence.
    const entries=survival.get(t.stateKey);
    const known=alternatives.filter(id=>entries?.has(id)).sort((a,b)=>{const x=entries.get(a),y=entries.get(b);return y.wins/y.n-x.wins/x.n||mean(y)-mean(x)||x.repeats/x.n-y.repeats/y.n});
    const better=known.find(id=>{const e=entries.get(id),current=at(t);return e.wins>0||mean(e)>mean(current)});
    const next=better||alternatives.find(id=>!entries?.has(id))||known[0];
    if(!next)continue;
    records.delete(t.stateKey);records.set(t.stateKey,{choice:next,failed,evidence:[...old.evidence,{choice:t.chosen,survives,firstGain,repeats,rounds:trace.length,survivedAfter:observed(t),endRound}].slice(-4)});
    at(t).failureStreak=0;streaks.set(path,0);lesson={round:t.round,from:t.chosen,to:next};break;
   }
  }
  const pack=()=>JSON.stringify({version:2,records:[...records],streaks:[...streaks],survival:[...survival].map(([k,m])=>[k,[...m]])});
  while(streaks.size>24)streaks.delete(streaks.keys().next().value);
  while(bytes(pack())>limit&&survival.size){const k=[...survival.keys()].find(k=>!records.has(k))||survival.keys().next().value;survival.delete(k)}
  while(bytes(pack())>limit&&streaks.size)streaks.delete(streaks.keys().next().value);
  while(bytes(pack())>limit&&records.size)records.delete(records.keys().next().value);
  diag={status:'save_failed',decisions:trace.length,changed:trace.filter(t=>t.changed).length,loopBreaks:trace.filter(t=>t.loopBreak).length,loopBlocked:trace.filter(t=>t.loopBlocked).length,accepted:records.size,observedStates:survival.size,observations:[...survival.values()].reduce((n,m)=>n+[...m.values()].reduce((a,e)=>a+e.n,0),0),lesson:lesson?.round||null,bytes:bytes(pack())};
  trace=[];
  if(!writeAllowed)return false;
  try{storage.setItem(key,pack());diag.status='saved';return true}catch{return false}
 }
 return {begin,choose,record,after,finish,abandon,diagnostics:()=>({...diag})};
}
const browserLearnerSource="function createThirdTryLearner(storage){\n const key='zaamd-web.mission05.learning.v2',oldKey='zaamd-web.mission05.learning.v1',limit=65536;\n let records=new Map(),streaks=new Map(),survival=new Map(),trace=[],active=false,writeAllowed=false,diag={status:'idle'},legacy=new Map();\n const bytes=s=>new TextEncoder().encode(s).length;\n function begin(){\n  trace=[];active=true;records=new Map();streaks=new Map();survival=new Map();legacy=new Map();writeAllowed=false;diag={status:'active'};\n  try{\n   const raw=storage.getItem(key);\n   if(raw!==null){\n    if(bytes(raw)>limit)throw Error('oversize');\n    const v=JSON.parse(raw);\n    if(v?.version!==2||!Array.isArray(v.records)||!Array.isArray(v.streaks))throw Error('schema');\n    for(const [k,e] of v.records){\n     if(typeof k!=='string'||!e||typeof e.choice!=='string'||!Array.isArray(e.failed)||!e.failed.every(x=>typeof x==='string')||!Array.isArray(e.evidence))throw Error('record');\n     records.set(k,e);\n    }\n    for(const [k,n] of v.streaks){if(typeof k!=='string'||!Number.isInteger(n)||n<0||n>2)throw Error('streak');streaks.set(k,n)}\n   }\n   if(raw!==null){const v=JSON.parse(raw);if(v.survival!==undefined){if(!Array.isArray(v.survival))throw Error('survival');for(const [k,entries] of v.survival){if(typeof k!=='string'||!Array.isArray(entries))throw Error('survival entries');const m=new Map();for(const [id,e] of entries){if(typeof id!=='string'||!e||!['n','sum','max','wins','timeouts','destroyed','repeats'].every(p=>Number.isInteger(e[p])&&e[p]>=0)||e.n<1||e.max>14||e.sum>14*e.n||e.wins+e.timeouts+e.destroyed!==e.n||e.repeats>15*e.n)throw Error('survival observation');m.set(id,e)}survival.set(k,m)}}}\n   writeAllowed=true;\n  }catch{records=new Map();streaks=new Map();survival=new Map();diag.status='preserved_unreadable'}\n  // Leave legacy memory untouched. Preserve its accepted decisions unless\n  // superseded by a new v2 lesson. Never import pending experiments.\n  try{const raw=storage.getItem(oldKey);if(raw&&bytes(raw)<=limit){const v=JSON.parse(raw);if(v?.version===1)for(const [k,a] of v.state?.core?.accepted||[])if(typeof k==='string'&&Array.isArray(a)&&a.every(x=>typeof x==='string'))legacy.set(k,a)}}catch{}\n }\n function choose(stateKey,base,eligible,oldEligible){\n  const rec=records.get(stateKey);\n  if(rec&&eligible.includes(rec.choice))return rec.choice;\n  const used=legacy.get(stateKey);\n  if(used?.includes(base))return oldEligible.find(id=>!used.includes(id))||base;\n  return base;\n }\n function record(t){if(active&&trace.length<15)trace.push(t)}\n function after(snapshot,round){if(active&&trace.at(-1)?.round===round)trace.at(-1).after=snapshot}\n function abandon(){active=false;trace=[];diag.status='abandoned'}\n function finish(winner,why,endRound,cannonAlive){\n  if(!active||!['white','black'].includes(winner))return false;\n  active=false;\n  if(why==='投了'||!trace.length){diag.status='abandoned';return false}\n  if(!Number.isInteger(endRound)||endRound<1||endRound>15||typeof cannonAlive!=='boolean'){diag.status='invalid_outcome';trace=[];return false}\n  // A round counts only after the selected action, and only if the cannon\n  // was still alive at its end. A time limit or a victory censors the\n  // survival measurement: neither proves the move would fail later.\n  const loss=winner==='white',timeout=loss&&cannonAlive;\n  const lastAlive=cannonAlive?endRound:endRound-1;\n  const observed=t=>Math.max(0,Math.min(15,endRound,lastAlive)-t.round);\n  const repetitionAfter=t=>{const seen=new Set();let repeats=0;for(const x of trace)if(x.round>=t.round&&x.after){if(seen.has(x.after))repeats++;seen.add(x.after)}return repeats};\n  for(const t of trace){\n   if(!t.after)continue;\n   const entries=survival.get(t.stateKey)||new Map(),e=entries.get(t.chosen)||{n:0,sum:0,max:0,wins:0,timeouts:0,destroyed:0,repeats:0};\n   const priorFailures=Number.isInteger(e.failureStreak)?e.failureStreak:Math.min(2,e.wins===0?e.destroyed+e.timeouts:0);\n   e.failureStreak=loss?Math.min(2,priorFailures+1):0;\n   const n=observed(t);e.n++;e.sum+=n;e.max=Math.max(e.max,n);e.wins+=Number(!loss);e.timeouts+=Number(timeout);e.destroyed+=Number(loss&&!cannonAlive);e.repeats+=repetitionAfter(t);\n   entries.delete(t.chosen);entries.set(t.chosen,e);survival.delete(t.stateKey);survival.set(t.stateKey,entries);\n  }\n  // Evidence is comparable only for the same exact decision state.\n  const at=t=>survival.get(t.stateKey)?.get(t.chosen);\n  const mean=e=>e?e.sum/e.n:-1;\n  const lastChangedTrace=[...trace].reverse().find(t=>t.changed);\n  const regressed=lastChangedTrace&&(()=>{const e=at(lastChangedTrace),previous=survival.get(lastChangedTrace.stateKey)?.get(lastChangedTrace.base);return e&&previous&&e.n>=2&&mean(e)<mean(previous)&&e.destroyed/e.n>previous.destroyed/previous.n})();\n  const path=JSON.stringify(trace.slice(0,5).map(t=>[t.stateKey,t.chosen]));\n  const count=loss?Math.min(2,(streaks.get(path)||0)+1):0;\n  streaks.delete(path);streaks.set(path,count);\n  let lesson=null;\n  if(loss){\n   const seen=new Set();let firstRepeat=15,repeats=0,firstGain=16;\n   for(const t of trace){if(t.after){if(seen.has(t.after)){firstRepeat=Math.min(firstRepeat,t.round);repeats++}seen.add(t.after);try{const s=JSON.parse(t.after);if(s.cells.flat().some(p=>p.side==='black'&&p.k==='cannon'&&p.lv>1))firstGain=Math.min(firstGain,t.round)}catch{}}}\n   const lastChanged=regressed?0:trace.reduce((n,t)=>t.changed?Math.max(n,t.round):n,0);\n   const survives=cannonAlive;\n   const priority=t=>regressed?Math.abs(t.round-lastChangedTrace.round):repeats/Math.max(1,trace.length)>.25?Math.abs(t.round-Math.max(lastChanged+1,firstRepeat-1)):lastChanged&&survives&&firstGain<7?Math.abs(t.round-Math.max(lastChanged+1,Math.min(4,firstGain+1))):lastChanged?Math.abs(t.round-Math.min(14,lastChanged+1)):t.round-1;\n   const ordered=trace.filter(t=>t.round<15&&t.eligible.length>1&&(at(t)?.failureStreak||0)>=2).sort((a,b)=>priority(a)-priority(b));\n   for(const t of ordered){\n    if(lastChanged&&t.round<=lastChanged&&ordered.some(x=>x.round>lastChanged))continue;\n    const old=records.get(t.stateKey)||{choice:'',failed:[],evidence:[]};\n    const failed=[...new Set([...old.failed,t.chosen])];\n    const alternatives=t.eligible.filter(id=>id!==t.chosen&&!failed.includes(id));\n    // Test unexplored legal moves first. If previously observed alternatives\n    // are available, favour longer survival over earlier destruction without\n    // mistaking timeout survival for a win. Never erase their evidence.\n    const entries=survival.get(t.stateKey);\n    const known=alternatives.filter(id=>entries?.has(id)).sort((a,b)=>{const x=entries.get(a),y=entries.get(b);return y.wins/y.n-x.wins/x.n||mean(y)-mean(x)||x.repeats/x.n-y.repeats/y.n});\n    const better=known.find(id=>{const e=entries.get(id),current=at(t);return e.wins>0||mean(e)>mean(current)});\n    const next=better||alternatives.find(id=>!entries?.has(id))||known[0];\n    if(!next)continue;\n    records.delete(t.stateKey);records.set(t.stateKey,{choice:next,failed,evidence:[...old.evidence,{choice:t.chosen,survives,firstGain,repeats,rounds:trace.length,survivedAfter:observed(t),endRound}].slice(-4)});\n    at(t).failureStreak=0;streaks.set(path,0);lesson={round:t.round,from:t.chosen,to:next};break;\n   }\n  }\n  const pack=()=>JSON.stringify({version:2,records:[...records],streaks:[...streaks],survival:[...survival].map(([k,m])=>[k,[...m]])});\n  while(streaks.size>24)streaks.delete(streaks.keys().next().value);\n  while(bytes(pack())>limit&&survival.size){const k=[...survival.keys()].find(k=>!records.has(k))||survival.keys().next().value;survival.delete(k)}\n  while(bytes(pack())>limit&&streaks.size)streaks.delete(streaks.keys().next().value);\n  while(bytes(pack())>limit&&records.size)records.delete(records.keys().next().value);\n  diag={status:'save_failed',decisions:trace.length,changed:trace.filter(t=>t.changed).length,loopBreaks:trace.filter(t=>t.loopBreak).length,loopBlocked:trace.filter(t=>t.loopBlocked).length,accepted:records.size,observedStates:survival.size,observations:[...survival.values()].reduce((n,m)=>n+[...m.values()].reduce((a,e)=>a+e.n,0),0),lesson:lesson?.round||null,bytes:bytes(pack())};\n  trace=[];\n  if(!writeAllowed)return false;\n  try{storage.setItem(key,pack());diag.status='saved';return true}catch{return false}\n }\n return {begin,choose,record,after,finish,abandon,diagnostics:()=>({...diag})};\n}";

const exact=(s,a,b)=>{if(s.split(a).length!==2)throw Error('mission_learning_v2_template_changed');return s.replace(a,()=>b)};
export function withMission05LearningV2(html){
 html=exact(html,'function cpuChoose(){',[
 'let learningStorage=null;try{learningStorage=window.localStorage}catch{}',
 'const learningLife=('+browserLearnerSource+')(learningStorage);',
 'let learningTrace=[],mission05Moves=[],mission05Positions=new Set();',
 'window.ZaamdMissionLearningStatus=()=>learningLife.diagnostics();',
 "window.addEventListener('pagehide',()=>learningLife.abandon());",
 'function cpuChoose(){'
 ].join('\n'));
 html=exact(html,'let best=null,bestKey=null;\n try{for(const m of options){','let best=null,bestKey=null;const ranked=[];\n try{for(const m of options){');
 html=exact(html,'if(!bestKey||tacticalCompare(key,bestKey)>0){best=m;bestKey=key}','ranked.push({m,key,post:after});if(!bestKey||tacticalCompare(key,bestKey)>0){best=m;bestKey=key}');
 html=exact(html,' return best\n}\nfunction cpuAct()', [
 ' if(!best||bestKey[2]===1)return best;',
 ' try{',
 ' const stateKey=round+":"+initial,id=m=>JSON.stringify(m),k0=knightIndex(),c0=bossIndex("cannon");',
 ' const eligible=ranked.filter(x=>x.key.slice(0,2).every((v,i)=>v===bestKey[i]));',
 ' const oldEligible=eligible.filter(x=>x.key.slice(0,6).every((v,i)=>v===bestKey[i])&&x.key.at(-2)>=bestKey.at(-2)&&x.key.at(-1)>=bestKey.at(-1)).sort((a,b)=>-tacticalCompare(a.key,b.key));',
 ' const rank=x=>{const m=x.m,d=m.kind==="shoot"||m.kind==="destroy"?m.i:m.j;const cannonMove=m.i===c0&&top(c0)?.k==="cannon"&&m.kind==="move";const lateral=cannonMove&&k0>=0&&Math.abs(k0%5-2)>=1?Math.abs(d%5-k0%5):0;const advancing=top(m.i)?.k==="soldier"&&m.kind==="move"?Math.floor(d/5)-Math.floor(m.i/5):0;return [x.key[2],x.key[13],x.key[5],x.key[6],x.key[7],lateral,x.key[16],advancing,x.key[14],x.key[17],x.key[4]]};',
 ' const order=[...eligible].sort((a,b)=>-tacticalCompare(rank(a),rank(b))||-tacticalCompare(a.key,b.key));',
 ' const ids=order.map(x=>id(x.m)),learned=learningLife.choose(stateKey,id(best),ids,oldEligible.map(x=>id(x.m)));',
 ' const initialPick=eligible.find(x=>id(x.m)===learned)||eligible.find(x=>id(x.m)===id(best));',
 ' const prior=mission05Moves.slice(-2),novel=x=>(!["move","merge","transform"].includes(x.m.kind)||!prior.includes(id(x.m)))&&!mission05Positions.has(x.post);',
 ' const repeat=initialPick&&!novel(initialPick);',
 ' const alternative=repeat?order.find(novel):null;',
 ' const selected=alternative||initialPick,pick=selected?.m||best;',
 ' const decision={stateKey,round,chosen:id(pick),base:id(best),eligible:ids,changed:learned!==id(best)&&!alternative,loopBreak:!!alternative,loopBlocked:!!repeat&&!alternative};',
 ' mission05Moves.push(id(pick));if(selected?.post)mission05Positions.add(selected.post);',
 ' learningTrace.push(decision);learningLife.record(decision);return pick;',
 " }catch{learningLife.abandon();return best}",
 '}',
 'function cpuAct()'
 ].join('\n'));
 html=exact(html,'function setup(){','function setup(){try{learningLife.begin()}catch{learningLife.abandon()}learningTrace=[];mission05Moves=[];mission05Positions=new Set();');
 html=exact(html,'function end(){','function end(){if(turn==="black")try{learningLife.after(tacticalSnapshot(),round)}catch{learningLife.abandon()}');
 html=exact(html,'function finish(w,why){','function finish(w,why){try{learningLife.finish(w,why,round,bossesRemaining()>0)}catch{learningLife.abandon()}');
 return html;
}
