// Prototype only: independent v2 memory, no network or reward changes.
export function createThirdTryLearner(storage){
 const key='zaamd-web.mission05.learning.v6',limit=65536;
 let records=new Map(),streaks=new Map(),survival=new Map(),trace=[],active=false,writeAllowed=false,diag={status:'idle'};
 const bytes=s=>new TextEncoder().encode(s).length;
 const similarityKey='zaamd-web.mission05.similarity.v5',similarityLimit=32768;
 let similar=new Map(),similarWritable=false,transferUsed=false,completedLosses=0,goalStats={},goalsObserved=0;
 // Describe a tactical situation and a move in relative board geometry.
 // The rules engine remains the authority for legality and immediate safety.
 function features(stateKey,id){
  try{
   const i=stateKey.indexOf(':'),round=Number(stateKey.slice(0,i)),s=JSON.parse(stateKey.slice(i+1)),m=JSON.parse(id);
   const c=s.cells.findIndex(a=>a.some(p=>p.k==='cannon'&&p.side==='black')),k=s.cells.findIndex(a=>a.some(p=>p.k==='knight'&&p.side==='white'));
   if(c<0||k<0||!Number.isInteger(round))return null;
   const cannon=s.cells[c].find(p=>p.k==='cannon'&&p.side==='black'),knight=s.cells[k].find(p=>p.k==='knight'&&p.side==='white');
   const dx=k%5-c%5,dy=Math.floor(k/5)-Math.floor(c/5),mirror=dx<0?-1:1;
   const dist=(a,b)=>Math.max(Math.abs(a%5-b%5),Math.abs(Math.floor(a/5)-Math.floor(b/5)));
   const nearby=(where,side)=>Math.min(2,s.cells.filter((a,j)=>dist(where,j)<=2&&a.at(-1)?.side===side&&a.at(-1)?.k==='soldier').length);
   const cap=n=>Math.min(2,n||0);
   // Do not conflate a suppressed/covered major with an exposed one.
   const cover=(a,p)=>a.at(-1)===p?'top':a.at(-1)?.side===p.side?'covered':'suppressed';
   const context=JSON.stringify([round<=4?0:round<=10?1:2,knight.form||1,cannon.lv,knight.lv,Math.min(3,Math.abs(dx)),Math.max(-3,Math.min(4,dy)),cover(s.cells[c],cannon),cover(s.cells[k],knight),nearby(c,'black'),nearby(c,'white'),nearby(k,'white'),cap(s.stock.black),Math.min(c%5,4-c%5),Math.min(k%5,4-k%5)]);
   const actor=m.kind==='deploy'?'reserve':s.cells[m.i]?.at(-1)?.k;
   const target=s.cells[m.j]?.at(-1);
   if(!actor)return null;
   const delta=m.kind==='deploy'?[Math.sign(m.j%5-c%5)*mirror,Math.sign(Math.floor(m.j/5)-Math.floor(c/5))]:[Math.sign(m.j%5-m.i%5)*mirror,Math.sign(Math.floor(m.j/5)-Math.floor(m.i/5))];
   const action=JSON.stringify([actor,m.kind,target?.k||'',...delta,m.kind==='deploy'?Math.min(3,dist(m.j,c)):Math.min(3,dist(m.i,m.j)),m.kind==='transform'?m.form:0]);
   return {context,action};
  }catch{return null}
 }
 // Compare the two legal attack methods at the SAME source and target.
 // This is a controlled local experiment, not a permanent shooting bonus.
 function pairedAttack(id,eligible){
  try{const m=JSON.parse(id);if(!['melee','shoot'].includes(m.kind))return null;
   return eligible.find(x=>{const a=JSON.parse(x);return a.i===m.i&&a.j===m.j&&a.kind===(m.kind==='melee'?'shoot':'melee')})||null;
  }catch{return null}
 }
 function lookup(stateKey,id){const f=features(stateKey,id);return f&&similar.get(f.context)?.get(f.action)}
 function loadSimilar(){
  similar=new Map();similarWritable=false;transferUsed=false;completedLosses=0;goalStats={};goalsObserved=0;
  try{const raw=storage.getItem(similarityKey);if(raw!==null){if(bytes(raw)>similarityLimit)throw Error('oversize');const v=JSON.parse(raw);if(v.version!==1||!Array.isArray(v.entries))throw Error('schema');for(const [k,entries] of v.entries){if(typeof k!=='string'||!Array.isArray(entries))throw Error('context');const m=new Map();for(const [a,e] of entries){if(typeof a!=='string'||!e||!['n','surv','losses','wins','deaths','stagnant','streak'].every(x=>Number.isFinite(e[x])&&e[x]>=0)||!Number.isInteger(e.n)||e.n<1||e.streak>2||e.losses+e.wins!==e.n)throw Error('evidence');if(e.wins===0&&v.horizon===25)m.set(a,e)}if(m.size)similar.set(k,m)}completedLosses=Number.isSafeInteger(v.completedLosses)&&v.completedLosses>=0?v.completedLosses:0;if(v.lossOnly===true&&v.horizon===25)for(const g of ['gain','restrict','support']){const e=v.goalStats?.[g];if(e&&Number.isSafeInteger(e.n)&&e.n>=0&&Number.isSafeInteger(e.hit)&&e.hit>=0&&e.hit<=e.n)goalStats[g]=e}}similarWritable=true}catch{similar=new Map()}
 }
 function saveSimilar(){
  const pack=()=>JSON.stringify({version:1,lossOnly:true,horizon:25,completedLosses,goalStats,entries:[...similar].map(([k,m])=>[k,[...m]])});
  while(bytes(pack())>similarityLimit&&similar.size)similar.delete(similar.keys().next().value);
  if(similarWritable)try{storage.setItem(similarityKey,pack())}catch{}
 }
 function transfer(stateKey,base,eligible){
  if(transferUsed)return base;
  const baseFeatures=features(stateKey,base),e=lookup(stateKey,base);
  if(!baseFeatures||!e||e.streak<2)return base;
  const alt=eligible.filter(id=>id!==base&&features(stateKey,id)?.action!==baseFeatures.action);
  // Retain better observed alternatives; only explore an unknown action when
  // the original failed twice. One generalized experiment per encounter.
  const better=alt.filter(id=>{const a=lookup(stateKey,id);return a&&a.n>=2&&(a.wins/a.n>e.wins/e.n||a.deaths/a.n<e.deaths/e.n&&a.surv/a.n>e.surv/e.n+.15)&&a.stagnant/a.n<=e.stagnant/e.n});
  better.sort((x,y)=>{const a=lookup(stateKey,x),b=lookup(stateKey,y);return b.wins/b.n-a.wins/a.n||b.surv/b.n-a.surv/a.n});
  const pair=pairedAttack(base,eligible),pairEvidence=pair&&lookup(stateKey,pair);
  const next=better.find(id=>id===pair)||(pair&&!pairEvidence?pair:null)||better[0]||alt.find(id=>!lookup(stateKey,id));
  if(next){transferUsed=true;return next}return base;
 }
 function begin(){
  // New learning generation: no migration. Remove only retired Mission05 CPU keys.
  // A stale old tab cannot affect this generation even if it writes an old key again.
  for(const k of ['zaamd-web.mission05.learning.v1','zaamd-web.mission05.learning.v2','zaamd-web.mission05.learning.v3','zaamd-web.mission05.similarity.v1','zaamd-web.mission05.similarity.v2','zaamd-web.mission05.search-cache.v1','zaamd-web.mission05.learning.v4','zaamd-web.mission05.similarity.v3','zaamd-web.mission05.search-cache.v2','zaamd-web.mission05.search-cache.v3','zaamd-web.mission05.search-cache.v4','zaamd-web.mission05.learning.v5','zaamd-web.mission05.similarity.v4','zaamd-web.mission05.search-cache.v5'])try{storage?.removeItem?.(k)}catch{}
  loadSimilar();trace=[];active=true;records=new Map();streaks=new Map();survival=new Map();writeAllowed=false;diag={status:'active'};
  try{
   const raw=storage.getItem(key);
   if(raw!==null){
    if(bytes(raw)>limit)throw Error('oversize');
    const v=JSON.parse(raw);
    if(v?.version!==2||!Array.isArray(v.records)||!Array.isArray(v.streaks))throw Error('schema');
    for(const [k,e] of v.records){
     if(typeof k!=='string'||!e||typeof e.choice!=='string'||!Array.isArray(e.failed)||!e.failed.every(x=>typeof x==='string')||!Array.isArray(e.evidence))throw Error('record');
     if(v.horizon===25)records.set(k,e);
    }
    for(const [k,n] of v.streaks){if(typeof k!=='string'||!Number.isInteger(n)||n<0||n>2)throw Error('streak');if(v.horizon===25)streaks.set(k,n)}
   }
   if(raw!==null){const v=JSON.parse(raw);if(v.survival!==undefined){if(!Array.isArray(v.survival))throw Error('survival');for(const [k,entries] of v.survival){if(typeof k!=='string'||!Array.isArray(entries))throw Error('survival entries');const m=new Map();for(const [id,e] of entries){if(typeof id!=='string'||!e||!['n','sum','max','wins','timeouts','destroyed','repeats'].every(p=>Number.isInteger(e[p])&&e[p]>=0)||e.n<1||e.max>24||e.sum>24*e.n||e.wins+e.timeouts+e.destroyed!==e.n||e.repeats>25*e.n)throw Error('survival observation');if(e.wins===0&&(v.horizon===25||e.timeouts===0))m.set(id,e);else records.delete(k)}if(m.size)survival.set(k,m)}}}
   writeAllowed=true;
  }catch{records=new Map();streaks=new Map();survival=new Map();diag.status='preserved_unreadable'}
  // No legacy decisions are imported.
 }
 function failureCost(stateKey,id){
  const e=survival.get(stateKey)?.get(id),similar=lookup(stateKey,id);
  // A lost game is evidence, not proof that every action was wrong.
  // Use the exact decision first; early destruction weighs more than
  // a timeout. Similarity contributes only after repeated observations.
  let cost=0;
  if(e&&e.n>0&&e.wins===0){
   const mean=e.sum/e.n,repeat=Math.min(4,e.n);
   cost= Math.round(repeat*(e.destroyed/e.n*(30+45/(1+mean))+e.timeouts/e.n*16));
  }
  if(similar?.n>=2&&similar.wins===0)cost+=Math.round(Math.min(3,similar.n)*12*(1-similar.surv/similar.n));
  return Math.min(260,Math.max(0,cost));
 }
 function choose(stateKey,base,eligible,oldEligible,continueGoal=false){
  const rec=records.get(stateKey);
  const incumbent=rec&&eligible.includes(rec.choice)?rec.choice:base;
  // A learned route is not a permanent instruction. After repeated losses,
  // spend one experiment on an unobserved legal move in the same safety class.
  const observed=survival.get(stateKey)?.get(incumbent),similarObserved=lookup(stateKey,incumbent);
  const failedAgain=observed?.n>=2&&observed.wins===0&&(observed.failureStreak??Math.min(2,observed.timeouts+observed.destroyed))>=2||!observed?.wins&&similarObserved?.streak>=2&&similarObserved.wins===0;
  if(completedLosses>=2&&!transferUsed&&failedAgain){
   const unseen=eligible.filter(id=>id!==incumbent&&!rec?.failed?.includes(id)&&!survival.get(stateKey)?.has(id)&&!lookup(stateKey,id));
   const forward=id=>{try{const m=JSON.parse(id),s=JSON.parse(stateKey.slice(stateKey.indexOf(':')+1));return m.kind==='move'&&s.cells[m.i]?.at(-1)?.k==='cannon'&&Math.floor(m.j/5)>Math.floor(m.i/5)}catch{return false}};
   const trial=unseen.find(forward)||unseen[0];
   if(trial){transferUsed=true;return trial}
  }
  if(rec&&eligible.includes(rec.choice))return rec.choice;
  return continueGoal?base:transfer(stateKey,base,eligible);
 }
 function record(t){if(active&&trace.length<25)trace.push(t)}
 function after(snapshot,round){if(active&&trace.at(-1)?.round===round)trace.at(-1).after=snapshot}
 function abandon(){active=false;trace=[];diag.status='abandoned'}
 function finish(winner,why,endRound,cannonAlive){
  if(!active||!['white','black'].includes(winner))return false;
  active=false;
  if(why==='投了'||!trace.length){diag.status='abandoned';trace=[];return false}
  // Victories do not add observations, reinforce routes or reset failure counters.
  if(winner==='black'){trace=[];diag={status:'ignored_win'};return true}
  if(!Number.isInteger(endRound)||endRound<1||endRound>25||typeof cannonAlive!=='boolean'){diag.status='invalid_outcome';trace=[];return false}
  // A round counts only after the selected action, and only if the cannon
  // was still alive at its end. A time limit or a victory censors the
  // survival measurement: neither proves the move would fail later.
  const loss=winner==='white',timeout=loss&&cannonAlive;
  const lastAlive=cannonAlive?endRound:endRound-1;
  const observed=t=>Math.max(0,Math.min(25,endRound,lastAlive)-t.round);
  const repetitionAfter=t=>{const seen=new Set();let repeats=0;for(const x of trace)if(x.round>=t.round&&x.after){if(seen.has(x.after))repeats++;seen.add(x.after)}return repeats};
  for(const t of trace){
   if(!t.after)continue;
   const entries=survival.get(t.stateKey)||new Map(),e=entries.get(t.chosen)||{n:0,sum:0,max:0,wins:0,timeouts:0,destroyed:0,repeats:0};
   const priorFailures=Number.isInteger(e.failureStreak)?e.failureStreak:Math.min(2,e.wins===0?e.destroyed+e.timeouts:0);
   e.failureStreak=loss?Math.min(2,priorFailures+1):0;
   const n=observed(t);e.n++;e.sum+=n;e.max=Math.max(e.max,n);e.wins+=Number(!loss);e.timeouts+=Number(timeout);e.destroyed+=Number(loss&&!cannonAlive);e.repeats+=repetitionAfter(t);
   entries.delete(t.chosen);entries.set(t.chosen,e);survival.delete(t.stateKey);survival.set(t.stateKey,entries);
  }
  // Collect a single observation per similar situation/action per game.
  // Normalize the survival horizon because grouped rounds can differ.
  const observedContexts=new Map();
  for(const t of trace){
   if(!t.after||t.round>=25)continue;
   const f=features(t.stateKey,t.chosen);if(!f)continue;
   const key=JSON.stringify([f.context,f.action]);if(observedContexts.has(key))continue;
   observedContexts.set(key,{f,t});
  }
  for(const {f,t} of observedContexts.values()){
   const m=similar.get(f.context)||new Map(),e=m.get(f.action)||{n:0,surv:0,losses:0,wins:0,deaths:0,stagnant:0,streak:0};
   e.n++;e.surv+=observed(t)/Math.max(1,25-t.round);e.losses+=Number(loss);e.wins+=Number(!loss);e.deaths+=Number(loss&&!cannonAlive);e.stagnant+=Number(repetitionAfter(t)>2);e.streak=loss?Math.min(2,e.streak+1):0;
   m.delete(f.action);m.set(f.action,e);similar.delete(f.context);similar.set(f.context,m);
  }
  if(loss)completedLosses=Math.min(1000000,completedLosses+1);
  for(let i=0;i<trace.length;i++){const t=trace[i];if(!t.goal||!t.goalBefore||!t.goalAfter)continue;
   const follow=trace[i+1],actual=follow?.round===t.round+1&&follow.goalAfter?follow.goalAfter:t.goalAfter;
   const e=goalStats[t.goal]||{n:0,hit:0};e.n++;e.hit+=Number(actual.alive&&actual[t.goal]>t.goalBefore[t.goal]);goalStats[t.goal]=e;goalsObserved++;
  }
  // Evidence for exact decisions is still compared only at the same state.
  const at=t=>survival.get(t.stateKey)?.get(t.chosen);
  const mean=e=>e?e.sum/e.n:-1;
  const lastChangedTrace=[...trace].reverse().find(t=>t.changed);
  const regressed=lastChangedTrace&&(()=>{const e=at(lastChangedTrace),previous=survival.get(lastChangedTrace.stateKey)?.get(lastChangedTrace.base);return e&&previous&&e.n>=2&&mean(e)<mean(previous)&&e.destroyed/e.n>previous.destroyed/previous.n})();
  const path=JSON.stringify(trace.slice(0,5).map(t=>[t.stateKey,t.chosen]));
  const count=loss?Math.min(2,(streaks.get(path)||0)+1):0;
  streaks.delete(path);streaks.set(path,count);
  let lesson=null;
  if(loss){
   const seen=new Set();let firstRepeat=25,repeats=0,firstGain=26;
   for(const t of trace){if(t.after){if(seen.has(t.after)){firstRepeat=Math.min(firstRepeat,t.round);repeats++}seen.add(t.after);try{const s=JSON.parse(t.after);if(s.cells.flat().some(p=>p.side==='black'&&p.k==='cannon'&&p.lv>1))firstGain=Math.min(firstGain,t.round)}catch{}}}
   const lastChanged=regressed?0:trace.reduce((n,t)=>t.changed?Math.max(n,t.round):n,0);
   const survives=cannonAlive;
   const priority=t=>regressed?Math.abs(t.round-lastChangedTrace.round):repeats/Math.max(1,trace.length)>.25?Math.abs(t.round-Math.max(lastChanged+1,firstRepeat-1)):lastChanged&&survives&&firstGain<7?Math.abs(t.round-Math.max(lastChanged+1,Math.min(4,firstGain+1))):lastChanged?Math.abs(t.round-Math.min(24,lastChanged+1)):t.round-1;
   const pairCandidate=t=>{
    const pair=pairedAttack(t.chosen,t.eligible);
    if(!pair||records.get(t.stateKey)?.failed?.includes(pair))return null;
    const e=survival.get(t.stateKey)?.get(pair),current=at(t);
    // A failed attack method can be changed without discarding the route
    // which gave the attack opportunity. Only use a legal same-safety pair.
    if(e&&e.n>=2&&!(e.wins/e.n>(current?.wins||0)/(current?.n||1)||mean(e)>mean(current)))return null;
    return pair;
   };
   const ordered=trace.filter(t=>t.round<25&&t.eligible.length>1&&((at(t)?.failureStreak||0)>=2||(pairCandidate(t)&&lookup(t.stateKey,t.chosen)?.streak>=2))).sort((a,b)=>Number(!!pairCandidate(b))-Number(!!pairCandidate(a))||priority(a)-priority(b));
   const pendingPair=trace.find(t=>{const r=records.get(t.stateKey);return r?.pairTrial&&r.choice===t.chosen&&(at(t)?.n||0)<2});
   for(const t of ordered){
    if(pendingPair&&t.round<=pendingPair.round)continue;
    const pair=pairCandidate(t);
    if(!pair&&lastChanged&&t.round<=lastChanged&&ordered.some(x=>x.round>lastChanged))continue;
    const old=records.get(t.stateKey)||{choice:'',failed:[],evidence:[]};
    const failed=[...new Set([...old.failed,t.chosen])];
    const alternatives=t.eligible.filter(id=>id!==t.chosen&&!failed.includes(id));
    // Test unexplored legal moves first. If previously observed alternatives
    // are available, favour longer survival over earlier destruction without
    // mistaking timeout survival for a win. Never erase their evidence.
    const entries=survival.get(t.stateKey);
    const known=alternatives.filter(id=>entries?.has(id)).sort((a,b)=>{const x=entries.get(a),y=entries.get(b);return y.wins/y.n-x.wins/x.n||mean(y)-mean(x)||x.repeats/x.n-y.repeats/y.n});
    const better=known.find(id=>{const e=entries.get(id),current=at(t);return e.wins>0||mean(e)>mean(current)});
    const next=pair||alternatives.find(id=>!entries?.has(id))||better||known[0];
    if(!next)continue;
    // Preserve the actual approach while comparing the attack methods.
    // These are revisable choices, not a permanent ban on other openings.
    if(pair)for(const p of trace){
     if(p.round>=t.round||p.loopBreak||!p.eligible.includes(p.chosen))continue;
     const previous=records.get(p.stateKey);
     if(!previous)records.set(p.stateKey,{choice:p.chosen,failed:[],evidence:[]});
    }
    records.delete(t.stateKey);records.set(t.stateKey,{choice:next,failed,pairTrial:!!pair,evidence:[...old.evidence,{choice:t.chosen,survives,firstGain,repeats,rounds:trace.length,survivedAfter:observed(t),endRound}].slice(-4)});
    if(at(t))at(t).failureStreak=0;streaks.set(path,0);lesson={round:t.round,from:t.chosen,to:next,paired:!!pair};break;
   }
  }
  const pack=()=>JSON.stringify({version:2,lossOnly:true,horizon:25,records:[...records],streaks:[...streaks],survival:[...survival].map(([k,m])=>[k,[...m]])});
  while(streaks.size>24)streaks.delete(streaks.keys().next().value);
  while(bytes(pack())>limit&&survival.size){const k=[...survival.keys()].find(k=>!records.has(k))||survival.keys().next().value;survival.delete(k)}
  while(bytes(pack())>limit&&streaks.size)streaks.delete(streaks.keys().next().value);
  while(bytes(pack())>limit&&records.size)records.delete(records.keys().next().value);
  diag={status:'save_failed',decisions:trace.length,changed:trace.filter(t=>t.changed).length,loopBreaks:trace.filter(t=>t.loopBreak).length,loopBlocked:trace.filter(t=>t.loopBlocked).length,accepted:records.size,observedStates:survival.size,observations:[...survival.values()].reduce((n,m)=>n+[...m.values()].reduce((a,e)=>a+e.n,0),0),lesson:lesson?.round||null,pairedLesson:!!lesson?.paired,bytes:bytes(pack())};
  trace=[];
  if(!writeAllowed)return false;
  try{storage.setItem(key,pack());saveSimilar();diag.status='saved';diag.similarContexts=similar.size;diag.transferUsed=transferUsed;diag.goalsObserved=goalsObserved;diag.goalStats=goalStats;return true}catch{return false}
 }
 return {begin,choose,record,after,finish,abandon,failureCost,syncLevel:level=>{if(Number.isInteger(level)&&level>=1&&level<=5&&Math.min(5,1+completedLosses)!==level){completedLosses=level-1;records.clear();survival.clear();similar.clear();streaks.clear();goalStats={};}},canPlan:()=>completedLosses>=2,searchDepth:()=>Math.min(5,1+completedLosses),hasChoice:(k,ids)=>ids.includes(records.get(k)?.choice),goalEvidence:()=>goalStats,diagnostics:()=>({...diag})};
}
const browserLearnerSource="function createThirdTryLearner(storage){\n const key='zaamd-web.mission05.learning.v6',limit=65536;\n let records=new Map(),streaks=new Map(),survival=new Map(),trace=[],active=false,writeAllowed=false,diag={status:'idle'};\n const bytes=s=>new TextEncoder().encode(s).length;\n const similarityKey='zaamd-web.mission05.similarity.v5',similarityLimit=32768;\n let similar=new Map(),similarWritable=false,transferUsed=false,completedLosses=0,goalStats={},goalsObserved=0;\n // Describe a tactical situation and a move in relative board geometry.\n // The rules engine remains the authority for legality and immediate safety.\n function features(stateKey,id){\n  try{\n   const i=stateKey.indexOf(':'),round=Number(stateKey.slice(0,i)),s=JSON.parse(stateKey.slice(i+1)),m=JSON.parse(id);\n   const c=s.cells.findIndex(a=>a.some(p=>p.k==='cannon'&&p.side==='black')),k=s.cells.findIndex(a=>a.some(p=>p.k==='knight'&&p.side==='white'));\n   if(c<0||k<0||!Number.isInteger(round))return null;\n   const cannon=s.cells[c].find(p=>p.k==='cannon'&&p.side==='black'),knight=s.cells[k].find(p=>p.k==='knight'&&p.side==='white');\n   const dx=k%5-c%5,dy=Math.floor(k/5)-Math.floor(c/5),mirror=dx<0?-1:1;\n   const dist=(a,b)=>Math.max(Math.abs(a%5-b%5),Math.abs(Math.floor(a/5)-Math.floor(b/5)));\n   const nearby=(where,side)=>Math.min(2,s.cells.filter((a,j)=>dist(where,j)<=2&&a.at(-1)?.side===side&&a.at(-1)?.k==='soldier').length);\n   const cap=n=>Math.min(2,n||0);\n   // Do not conflate a suppressed/covered major with an exposed one.\n   const cover=(a,p)=>a.at(-1)===p?'top':a.at(-1)?.side===p.side?'covered':'suppressed';\n   const context=JSON.stringify([round<=4?0:round<=10?1:2,knight.form||1,cannon.lv,knight.lv,Math.min(3,Math.abs(dx)),Math.max(-3,Math.min(4,dy)),cover(s.cells[c],cannon),cover(s.cells[k],knight),nearby(c,'black'),nearby(c,'white'),nearby(k,'white'),cap(s.stock.black),Math.min(c%5,4-c%5),Math.min(k%5,4-k%5)]);\n   const actor=m.kind==='deploy'?'reserve':s.cells[m.i]?.at(-1)?.k;\n   const target=s.cells[m.j]?.at(-1);\n   if(!actor)return null;\n   const delta=m.kind==='deploy'?[Math.sign(m.j%5-c%5)*mirror,Math.sign(Math.floor(m.j/5)-Math.floor(c/5))]:[Math.sign(m.j%5-m.i%5)*mirror,Math.sign(Math.floor(m.j/5)-Math.floor(m.i/5))];\n   const action=JSON.stringify([actor,m.kind,target?.k||'',...delta,m.kind==='deploy'?Math.min(3,dist(m.j,c)):Math.min(3,dist(m.i,m.j)),m.kind==='transform'?m.form:0]);\n   return {context,action};\n  }catch{return null}\n }\n // Compare the two legal attack methods at the SAME source and target.\n // This is a controlled local experiment, not a permanent shooting bonus.\n function pairedAttack(id,eligible){\n  try{const m=JSON.parse(id);if(!['melee','shoot'].includes(m.kind))return null;\n   return eligible.find(x=>{const a=JSON.parse(x);return a.i===m.i&&a.j===m.j&&a.kind===(m.kind==='melee'?'shoot':'melee')})||null;\n  }catch{return null}\n }\n function lookup(stateKey,id){const f=features(stateKey,id);return f&&similar.get(f.context)?.get(f.action)}\n function loadSimilar(){\n  similar=new Map();similarWritable=false;transferUsed=false;completedLosses=0;goalStats={};goalsObserved=0;\n  try{const raw=storage.getItem(similarityKey);if(raw!==null){if(bytes(raw)>similarityLimit)throw Error('oversize');const v=JSON.parse(raw);if(v.version!==1||!Array.isArray(v.entries))throw Error('schema');for(const [k,entries] of v.entries){if(typeof k!=='string'||!Array.isArray(entries))throw Error('context');const m=new Map();for(const [a,e] of entries){if(typeof a!=='string'||!e||!['n','surv','losses','wins','deaths','stagnant','streak'].every(x=>Number.isFinite(e[x])&&e[x]>=0)||!Number.isInteger(e.n)||e.n<1||e.streak>2||e.losses+e.wins!==e.n)throw Error('evidence');if(e.wins===0&&v.horizon===25)m.set(a,e)}if(m.size)similar.set(k,m)}completedLosses=Number.isSafeInteger(v.completedLosses)&&v.completedLosses>=0?v.completedLosses:0;if(v.lossOnly===true&&v.horizon===25)for(const g of ['gain','restrict','support']){const e=v.goalStats?.[g];if(e&&Number.isSafeInteger(e.n)&&e.n>=0&&Number.isSafeInteger(e.hit)&&e.hit>=0&&e.hit<=e.n)goalStats[g]=e}}similarWritable=true}catch{similar=new Map()}\n }\n function saveSimilar(){\n  const pack=()=>JSON.stringify({version:1,lossOnly:true,horizon:25,completedLosses,goalStats,entries:[...similar].map(([k,m])=>[k,[...m]])});\n  while(bytes(pack())>similarityLimit&&similar.size)similar.delete(similar.keys().next().value);\n  if(similarWritable)try{storage.setItem(similarityKey,pack())}catch{}\n }\n function transfer(stateKey,base,eligible){\n  if(transferUsed)return base;\n  const baseFeatures=features(stateKey,base),e=lookup(stateKey,base);\n  if(!baseFeatures||!e||e.streak<2)return base;\n  const alt=eligible.filter(id=>id!==base&&features(stateKey,id)?.action!==baseFeatures.action);\n  // Retain better observed alternatives; only explore an unknown action when\n  // the original failed twice. One generalized experiment per encounter.\n  const better=alt.filter(id=>{const a=lookup(stateKey,id);return a&&a.n>=2&&(a.wins/a.n>e.wins/e.n||a.deaths/a.n<e.deaths/e.n&&a.surv/a.n>e.surv/e.n+.15)&&a.stagnant/a.n<=e.stagnant/e.n});\n  better.sort((x,y)=>{const a=lookup(stateKey,x),b=lookup(stateKey,y);return b.wins/b.n-a.wins/a.n||b.surv/b.n-a.surv/a.n});\n  const pair=pairedAttack(base,eligible),pairEvidence=pair&&lookup(stateKey,pair);\n  const next=better.find(id=>id===pair)||(pair&&!pairEvidence?pair:null)||better[0]||alt.find(id=>!lookup(stateKey,id));\n  if(next){transferUsed=true;return next}return base;\n }\n function begin(){\n  // New learning generation: no migration. Remove only retired Mission05 CPU keys.\n  // A stale old tab cannot affect this generation even if it writes an old key again.\n  for(const k of ['zaamd-web.mission05.learning.v1','zaamd-web.mission05.learning.v2','zaamd-web.mission05.learning.v3','zaamd-web.mission05.similarity.v1','zaamd-web.mission05.similarity.v2','zaamd-web.mission05.search-cache.v1','zaamd-web.mission05.learning.v4','zaamd-web.mission05.similarity.v3','zaamd-web.mission05.search-cache.v2','zaamd-web.mission05.search-cache.v3','zaamd-web.mission05.search-cache.v4','zaamd-web.mission05.learning.v5','zaamd-web.mission05.similarity.v4','zaamd-web.mission05.search-cache.v5'])try{storage?.removeItem?.(k)}catch{}\n  loadSimilar();trace=[];active=true;records=new Map();streaks=new Map();survival=new Map();writeAllowed=false;diag={status:'active'};\n  try{\n   const raw=storage.getItem(key);\n   if(raw!==null){\n    if(bytes(raw)>limit)throw Error('oversize');\n    const v=JSON.parse(raw);\n    if(v?.version!==2||!Array.isArray(v.records)||!Array.isArray(v.streaks))throw Error('schema');\n    for(const [k,e] of v.records){\n     if(typeof k!=='string'||!e||typeof e.choice!=='string'||!Array.isArray(e.failed)||!e.failed.every(x=>typeof x==='string')||!Array.isArray(e.evidence))throw Error('record');\n     if(v.horizon===25)records.set(k,e);\n    }\n    for(const [k,n] of v.streaks){if(typeof k!=='string'||!Number.isInteger(n)||n<0||n>2)throw Error('streak');if(v.horizon===25)streaks.set(k,n)}\n   }\n   if(raw!==null){const v=JSON.parse(raw);if(v.survival!==undefined){if(!Array.isArray(v.survival))throw Error('survival');for(const [k,entries] of v.survival){if(typeof k!=='string'||!Array.isArray(entries))throw Error('survival entries');const m=new Map();for(const [id,e] of entries){if(typeof id!=='string'||!e||!['n','sum','max','wins','timeouts','destroyed','repeats'].every(p=>Number.isInteger(e[p])&&e[p]>=0)||e.n<1||e.max>24||e.sum>24*e.n||e.wins+e.timeouts+e.destroyed!==e.n||e.repeats>25*e.n)throw Error('survival observation');if(e.wins===0&&(v.horizon===25||e.timeouts===0))m.set(id,e);else records.delete(k)}if(m.size)survival.set(k,m)}}}\n   writeAllowed=true;\n  }catch{records=new Map();streaks=new Map();survival=new Map();diag.status='preserved_unreadable'}\n  // No legacy decisions are imported.\n }\n function failureCost(stateKey,id){\n  const e=survival.get(stateKey)?.get(id),similar=lookup(stateKey,id);\n  // A lost game is evidence, not proof that every action was wrong.\n  // Use the exact decision first; early destruction weighs more than\n  // a timeout. Similarity contributes only after repeated observations.\n  let cost=0;\n  if(e&&e.n>0&&e.wins===0){\n   const mean=e.sum/e.n,repeat=Math.min(4,e.n);\n   cost= Math.round(repeat*(e.destroyed/e.n*(30+45/(1+mean))+e.timeouts/e.n*16));\n  }\n  if(similar?.n>=2&&similar.wins===0)cost+=Math.round(Math.min(3,similar.n)*12*(1-similar.surv/similar.n));\n  return Math.min(260,Math.max(0,cost));\n }\n function choose(stateKey,base,eligible,oldEligible,continueGoal=false){\n  const rec=records.get(stateKey);\n  const incumbent=rec&&eligible.includes(rec.choice)?rec.choice:base;\n  // A learned route is not a permanent instruction. After repeated losses,\n  // spend one experiment on an unobserved legal move in the same safety class.\n  const observed=survival.get(stateKey)?.get(incumbent),similarObserved=lookup(stateKey,incumbent);\n  const failedAgain=observed?.n>=2&&observed.wins===0&&(observed.failureStreak??Math.min(2,observed.timeouts+observed.destroyed))>=2||!observed?.wins&&similarObserved?.streak>=2&&similarObserved.wins===0;\n  if(completedLosses>=2&&!transferUsed&&failedAgain){\n   const unseen=eligible.filter(id=>id!==incumbent&&!rec?.failed?.includes(id)&&!survival.get(stateKey)?.has(id)&&!lookup(stateKey,id));\n   const forward=id=>{try{const m=JSON.parse(id),s=JSON.parse(stateKey.slice(stateKey.indexOf(':')+1));return m.kind==='move'&&s.cells[m.i]?.at(-1)?.k==='cannon'&&Math.floor(m.j/5)>Math.floor(m.i/5)}catch{return false}};\n   const trial=unseen.find(forward)||unseen[0];\n   if(trial){transferUsed=true;return trial}\n  }\n  if(rec&&eligible.includes(rec.choice))return rec.choice;\n  return continueGoal?base:transfer(stateKey,base,eligible);\n }\n function record(t){if(active&&trace.length<25)trace.push(t)}\n function after(snapshot,round){if(active&&trace.at(-1)?.round===round)trace.at(-1).after=snapshot}\n function abandon(){active=false;trace=[];diag.status='abandoned'}\n function finish(winner,why,endRound,cannonAlive){\n  if(!active||!['white','black'].includes(winner))return false;\n  active=false;\n  if(why==='投了'||!trace.length){diag.status='abandoned';trace=[];return false}\n  // Victories do not add observations, reinforce routes or reset failure counters.\n  if(winner==='black'){trace=[];diag={status:'ignored_win'};return true}\n  if(!Number.isInteger(endRound)||endRound<1||endRound>25||typeof cannonAlive!=='boolean'){diag.status='invalid_outcome';trace=[];return false}\n  // A round counts only after the selected action, and only if the cannon\n  // was still alive at its end. A time limit or a victory censors the\n  // survival measurement: neither proves the move would fail later.\n  const loss=winner==='white',timeout=loss&&cannonAlive;\n  const lastAlive=cannonAlive?endRound:endRound-1;\n  const observed=t=>Math.max(0,Math.min(25,endRound,lastAlive)-t.round);\n  const repetitionAfter=t=>{const seen=new Set();let repeats=0;for(const x of trace)if(x.round>=t.round&&x.after){if(seen.has(x.after))repeats++;seen.add(x.after)}return repeats};\n  for(const t of trace){\n   if(!t.after)continue;\n   const entries=survival.get(t.stateKey)||new Map(),e=entries.get(t.chosen)||{n:0,sum:0,max:0,wins:0,timeouts:0,destroyed:0,repeats:0};\n   const priorFailures=Number.isInteger(e.failureStreak)?e.failureStreak:Math.min(2,e.wins===0?e.destroyed+e.timeouts:0);\n   e.failureStreak=loss?Math.min(2,priorFailures+1):0;\n   const n=observed(t);e.n++;e.sum+=n;e.max=Math.max(e.max,n);e.wins+=Number(!loss);e.timeouts+=Number(timeout);e.destroyed+=Number(loss&&!cannonAlive);e.repeats+=repetitionAfter(t);\n   entries.delete(t.chosen);entries.set(t.chosen,e);survival.delete(t.stateKey);survival.set(t.stateKey,entries);\n  }\n  // Collect a single observation per similar situation/action per game.\n  // Normalize the survival horizon because grouped rounds can differ.\n  const observedContexts=new Map();\n  for(const t of trace){\n   if(!t.after||t.round>=25)continue;\n   const f=features(t.stateKey,t.chosen);if(!f)continue;\n   const key=JSON.stringify([f.context,f.action]);if(observedContexts.has(key))continue;\n   observedContexts.set(key,{f,t});\n  }\n  for(const {f,t} of observedContexts.values()){\n   const m=similar.get(f.context)||new Map(),e=m.get(f.action)||{n:0,surv:0,losses:0,wins:0,deaths:0,stagnant:0,streak:0};\n   e.n++;e.surv+=observed(t)/Math.max(1,25-t.round);e.losses+=Number(loss);e.wins+=Number(!loss);e.deaths+=Number(loss&&!cannonAlive);e.stagnant+=Number(repetitionAfter(t)>2);e.streak=loss?Math.min(2,e.streak+1):0;\n   m.delete(f.action);m.set(f.action,e);similar.delete(f.context);similar.set(f.context,m);\n  }\n  if(loss)completedLosses=Math.min(1000000,completedLosses+1);\n  for(let i=0;i<trace.length;i++){const t=trace[i];if(!t.goal||!t.goalBefore||!t.goalAfter)continue;\n   const follow=trace[i+1],actual=follow?.round===t.round+1&&follow.goalAfter?follow.goalAfter:t.goalAfter;\n   const e=goalStats[t.goal]||{n:0,hit:0};e.n++;e.hit+=Number(actual.alive&&actual[t.goal]>t.goalBefore[t.goal]);goalStats[t.goal]=e;goalsObserved++;\n  }\n  // Evidence for exact decisions is still compared only at the same state.\n  const at=t=>survival.get(t.stateKey)?.get(t.chosen);\n  const mean=e=>e?e.sum/e.n:-1;\n  const lastChangedTrace=[...trace].reverse().find(t=>t.changed);\n  const regressed=lastChangedTrace&&(()=>{const e=at(lastChangedTrace),previous=survival.get(lastChangedTrace.stateKey)?.get(lastChangedTrace.base);return e&&previous&&e.n>=2&&mean(e)<mean(previous)&&e.destroyed/e.n>previous.destroyed/previous.n})();\n  const path=JSON.stringify(trace.slice(0,5).map(t=>[t.stateKey,t.chosen]));\n  const count=loss?Math.min(2,(streaks.get(path)||0)+1):0;\n  streaks.delete(path);streaks.set(path,count);\n  let lesson=null;\n  if(loss){\n   const seen=new Set();let firstRepeat=25,repeats=0,firstGain=26;\n   for(const t of trace){if(t.after){if(seen.has(t.after)){firstRepeat=Math.min(firstRepeat,t.round);repeats++}seen.add(t.after);try{const s=JSON.parse(t.after);if(s.cells.flat().some(p=>p.side==='black'&&p.k==='cannon'&&p.lv>1))firstGain=Math.min(firstGain,t.round)}catch{}}}\n   const lastChanged=regressed?0:trace.reduce((n,t)=>t.changed?Math.max(n,t.round):n,0);\n   const survives=cannonAlive;\n   const priority=t=>regressed?Math.abs(t.round-lastChangedTrace.round):repeats/Math.max(1,trace.length)>.25?Math.abs(t.round-Math.max(lastChanged+1,firstRepeat-1)):lastChanged&&survives&&firstGain<7?Math.abs(t.round-Math.max(lastChanged+1,Math.min(4,firstGain+1))):lastChanged?Math.abs(t.round-Math.min(24,lastChanged+1)):t.round-1;\n   const pairCandidate=t=>{\n    const pair=pairedAttack(t.chosen,t.eligible);\n    if(!pair||records.get(t.stateKey)?.failed?.includes(pair))return null;\n    const e=survival.get(t.stateKey)?.get(pair),current=at(t);\n    // A failed attack method can be changed without discarding the route\n    // which gave the attack opportunity. Only use a legal same-safety pair.\n    if(e&&e.n>=2&&!(e.wins/e.n>(current?.wins||0)/(current?.n||1)||mean(e)>mean(current)))return null;\n    return pair;\n   };\n   const ordered=trace.filter(t=>t.round<25&&t.eligible.length>1&&((at(t)?.failureStreak||0)>=2||(pairCandidate(t)&&lookup(t.stateKey,t.chosen)?.streak>=2))).sort((a,b)=>Number(!!pairCandidate(b))-Number(!!pairCandidate(a))||priority(a)-priority(b));\n   const pendingPair=trace.find(t=>{const r=records.get(t.stateKey);return r?.pairTrial&&r.choice===t.chosen&&(at(t)?.n||0)<2});\n   for(const t of ordered){\n    if(pendingPair&&t.round<=pendingPair.round)continue;\n    const pair=pairCandidate(t);\n    if(!pair&&lastChanged&&t.round<=lastChanged&&ordered.some(x=>x.round>lastChanged))continue;\n    const old=records.get(t.stateKey)||{choice:'',failed:[],evidence:[]};\n    const failed=[...new Set([...old.failed,t.chosen])];\n    const alternatives=t.eligible.filter(id=>id!==t.chosen&&!failed.includes(id));\n    // Test unexplored legal moves first. If previously observed alternatives\n    // are available, favour longer survival over earlier destruction without\n    // mistaking timeout survival for a win. Never erase their evidence.\n    const entries=survival.get(t.stateKey);\n    const known=alternatives.filter(id=>entries?.has(id)).sort((a,b)=>{const x=entries.get(a),y=entries.get(b);return y.wins/y.n-x.wins/x.n||mean(y)-mean(x)||x.repeats/x.n-y.repeats/y.n});\n    const better=known.find(id=>{const e=entries.get(id),current=at(t);return e.wins>0||mean(e)>mean(current)});\n    const next=pair||alternatives.find(id=>!entries?.has(id))||better||known[0];\n    if(!next)continue;\n    // Preserve the actual approach while comparing the attack methods.\n    // These are revisable choices, not a permanent ban on other openings.\n    if(pair)for(const p of trace){\n     if(p.round>=t.round||p.loopBreak||!p.eligible.includes(p.chosen))continue;\n     const previous=records.get(p.stateKey);\n     if(!previous)records.set(p.stateKey,{choice:p.chosen,failed:[],evidence:[]});\n    }\n    records.delete(t.stateKey);records.set(t.stateKey,{choice:next,failed,pairTrial:!!pair,evidence:[...old.evidence,{choice:t.chosen,survives,firstGain,repeats,rounds:trace.length,survivedAfter:observed(t),endRound}].slice(-4)});\n    if(at(t))at(t).failureStreak=0;streaks.set(path,0);lesson={round:t.round,from:t.chosen,to:next,paired:!!pair};break;\n   }\n  }\n  const pack=()=>JSON.stringify({version:2,lossOnly:true,horizon:25,records:[...records],streaks:[...streaks],survival:[...survival].map(([k,m])=>[k,[...m]])});\n  while(streaks.size>24)streaks.delete(streaks.keys().next().value);\n  while(bytes(pack())>limit&&survival.size){const k=[...survival.keys()].find(k=>!records.has(k))||survival.keys().next().value;survival.delete(k)}\n  while(bytes(pack())>limit&&streaks.size)streaks.delete(streaks.keys().next().value);\n  while(bytes(pack())>limit&&records.size)records.delete(records.keys().next().value);\n  diag={status:'save_failed',decisions:trace.length,changed:trace.filter(t=>t.changed).length,loopBreaks:trace.filter(t=>t.loopBreak).length,loopBlocked:trace.filter(t=>t.loopBlocked).length,accepted:records.size,observedStates:survival.size,observations:[...survival.values()].reduce((n,m)=>n+[...m.values()].reduce((a,e)=>a+e.n,0),0),lesson:lesson?.round||null,pairedLesson:!!lesson?.paired,bytes:bytes(pack())};\n  trace=[];\n  if(!writeAllowed)return false;\n  try{storage.setItem(key,pack());saveSimilar();diag.status='saved';diag.similarContexts=similar.size;diag.transferUsed=transferUsed;diag.goalsObserved=goalsObserved;diag.goalStats=goalStats;return true}catch{return false}\n }\n return {begin,choose,record,after,finish,abandon,failureCost,syncLevel:level=>{if(Number.isInteger(level)&&level>=1&&level<=5&&Math.min(5,1+completedLosses)!==level){completedLosses=level-1;records.clear();survival.clear();similar.clear();streaks.clear();goalStats={};}},canPlan:()=>completedLosses>=2,searchDepth:()=>Math.min(5,1+completedLosses),hasChoice:(k,ids)=>ids.includes(records.get(k)?.choice),goalEvidence:()=>goalStats,diagnostics:()=>({...diag})};\n}";
const plannerSource="\nfunction missionGoalState(){\n const k=knightIndex(),c=bossIndex('cannon');\n if(k<0)return {win:1,alive:Number(c>=0),gain:6,restrict:8,support:5};\n if(c<0)return {win:0,alive:0,gain:0,restrict:0,support:0};\n const map=tacticalMap(),kp=cells[k].find(p=>p.k==='knight'&&p.side==='white'),cp=cells[c].find(p=>p.k==='cannon'&&p.side==='black');\n const safe=map.black.filter(a=>!map.whiteRange.has(a.i)),cr=safe.find(a=>a.i===c&&a.p.k==='cannon')?.range||new Set();\n const soldiers=safe.filter(a=>a.p.k==='soldier'),sr=new Set(soldiers.flatMap(a=>[...a.range]));\n const exits=new Set(),forward=new Set(),old=kp.form;\n try{if(top(k)===kp)for(const form of [1,2,3]){kp.form=form;for(const [j,e] of ranges(k))if(e.active&&(!top(j)||top(j).side==='white'&&cells[j].length===1)){exits.add(j);if(Math.floor(j/5)<=Math.floor(k/5))forward.add(j)}}}finally{if(old===undefined)delete kp.form;else kp.form=old}\n const covered=[...exits].filter(j=>cr.has(j)||sr.has(j)).length,denied=[...forward].filter(j=>cr.has(j)||sr.has(j)).length;\n const shot=top(c)===cp&&safe.some(a=>a.i===c)&&cpuCandidates().some(a=>a.i===c&&a.kind==='shoot'&&top(a.j)?.k==='soldier'&&top(a.j)?.side==='white');\n const alive=Number(!bossesInImmediateDanger());\n const complement=Number([...exits].some(j=>cr.has(j)&&!sr.has(j))&&[...exits].some(j=>sr.has(j)&&!cr.has(j)));\n return {win:0,alive,gain:cp.lv*2+Number(shot)+Math.min(1,stock.black),restrict:(exits.size?covered/exits.size:0)*4+(forward.size?denied/forward.size:0)*3+complement,support:Number(top(c)!==cp&&top(c)?.side==='black')*2+Math.min(2,soldiers.filter(a=>a.range.has(c)).length)+complement};\n}\nfunction missionPlan(initial,order,preferred,history,previous=null,experiment=false){\n const saved=tacticalSnapshot(),before=missionGoalState(),roots=[],seen=new Set();\n // Candidate diversity includes all attack methods and piece roles, not just\n // the highest scoring single action. Bound search to four root actions per current position.\n const add=x=>{if(x&&!seen.has(JSON.stringify(x.m))&&roots.length<4){seen.add(JSON.stringify(x.m));roots.push(x)}};\n add(preferred);\n const cannon=bossIndex('cannon');\n add(order.find(x=>x.m.i===cannon&&x.m.kind==='move'&&Math.floor(x.m.j/5)>Math.floor(cannon/5)));\n add(order.find(x=>x.key[4]>0));\n for(const x of order)if(x.m.kind!==preferred?.m.kind)add(x);\n for(const x of order)add(x);\n let nodes=0,truncated=false;const results=[],goals=['gain','restrict','support'];\n try{\n for(const x of roots){\n  tacticalRestore(x.post);const immediate=missionGoalState(),replies=[];\n  if(round===25)continue;\n  for(const reply of tacticalReplies()){\n   tacticalRestore(x.post);tacticalApply(reply);nodes++;\n   replies.push({reply,state:tacticalSnapshot(),v:missionGoalState(),dead:!bossesRemaining()});\n  }\n  if(replies.some(a=>a.dead))continue;\n  // Compare several qualitatively different replies. This is a bounded\n  // conditional plan, not a forced-win claim.\n  const picks=[...new Set([replies.slice().sort((a,b)=>a.v.alive-b.v.alive||a.v.restrict-b.v.restrict||a.v.gain-b.v.gain)[0],replies.find(a=>a.reply.kind==='transform'),replies.slice().sort((a,b)=>a.v.gain-b.v.gain||a.v.support-b.v.support)[0]].filter(Boolean))];\n  const branches=[];\n  for(const p of picks){\n   tacticalRestore(p.state);const options=cpuCandidates(),best={gain:-1,restrict:-1,support:-1},next={};let wins=false;\n   for(const m of options){if(nodes>=420){truncated=true;break;}tacticalRestore(p.state);cpuApply(m);nodes++;\n    const v=missionGoalState();if(!v.alive&&!v.win)continue;wins||=!!v.win;\n    for(const goal of goals)if(v[goal]>best[goal]){best[goal]=v[goal];next[goal]=m}\n   }\n   branches.push({best,next,reply:p.reply,wins});\n  }\n  if(branches.length&&branches.every(p=>p.best.gain>=0))results.push({x,immediate,branches});\n  if(nodes>=420){truncated=true;break;}\n }\n // A previous target is a hypothesis, not an order. If it has already\n // been achieved, it is closed. If the new search cannot reproduce it,\n // record that the reply invalidated this forecast (not a proof of impossibility).\n const viable=q=>q.branches.length&&q.branches.every(b=>b.best.gain>=0);\n const future=(q,g)=>Math.min(...q.branches.map(b=>b.best[g]));\n let previousStatus='none';\n if(previous?.goal&&Number.isFinite(previous.forecast)){\n  const g=previous.goal;\n  if(before[g]>=previous.forecast)previousStatus='achieved';\n  else if(results.some(q=>viable(q)&&future(q,g)>=previous.forecast))previousStatus='reachable';\n  else previousStatus=truncated?'unresolved':'blocked';\n }\n const choices=[];\n for(const q of results){\n  const winFraction=q.branches.filter(b=>b.wins).length/q.branches.length;\n  for(const goal of goals){\n   // In the late game a material or support gain cannot substitute for a win.\n   if(round>=22&&!winFraction&&!q.x.key[4])continue;\n   const worst=future(q,goal),scale=goal==='restrict'?8:goal==='gain'?10:6;\n   const improvement=(worst-before[goal])/scale;\n   if(previousStatus==='blocked'&&goal===previous.goal&&worst<previous.forecast)continue;\n   const evidence=history[goal],reliability=evidence?.n>=2?evidence.hit/evidence.n:.5;\n   const score=improvement*(.25+reliability)+2*winFraction+q.x.key[4]/1000;\n   if(improvement>0||winFraction>0)choices.push({q,goal,score,worst,before,winFraction});\n  }\n }\n choices.sort((a,b)=>b.score-a.score);\n let best=choices[0];\n // Do not discard a controlled experiment solely for a different\n // intermediate score. Switch if it offers no viable current objective\n // or a distinct move has an actual sampled winning continuation.\n if(experiment){\n  const preferredChoice=choices.find(x=>x.q.x===preferred);\n  if(preferredChoice&&!(best?.winFraction>preferredChoice.winFraction&&best.winFraction>0))best=preferredChoice;\n }\n return best?{entry:best.q.x,goal:best.goal,before,after:best.q.immediate,forecast:best.worst,nodes,previousStatus,winFraction:best.winFraction}: {entry:preferred,goal:null,before,after:null,forecast:null,nodes,previousStatus,winFraction:0};\n }finally{tacticalRestore(saved)}\n}\n";
export function adversarialSearch(root,target,api,{budget=24000}={}){
 const STOP={},cache=new Map();let nodes=0,completedDepth=0,best=null,score=null;
 const tick=()=>{if(++nodes>budget)throw STOP};
 const value=(s)=>{tick();return api.evaluate(s)};
 function children(s,max,preferred){
  tick();const list=api.children(s).map(c=>({...c,v:value(c.state)}));
  list.sort((a,b)=>Number(b.id===preferred)-Number(a.id===preferred)||(max?b.v-a.v:a.v-b.v));return list;
 }
 function visit(s,depth,alpha,beta,max,ply,known){
  const v=known??value(s);if(api.terminal(s)||depth===0)return v;
  const key=api.key(s)+'|'+depth+'|'+max,old=cache.get(key),a0=alpha,b0=beta;
  if(old){if(old.flag===0)return old.v;if(old.flag===1)alpha=Math.max(alpha,old.v);else beta=Math.min(beta,old.v);if(alpha>=beta)return old.v}
  const list=children(s,max,old?.id);if(!list.length)return v;
  let result=max?-Infinity:Infinity,id=null;
  for(const c of list){const x=visit(c.state,depth-1,alpha,beta,!max,ply+1,c.v);if(max?x>result:x<result){result=x;id=c.id}if(max)alpha=Math.max(alpha,result);else beta=Math.min(beta,result);if(alpha>=beta)break}
  if(cache.size<24000)cache.set(key,{v:result,id,flag:result<=a0?2:result>=b0?1:0});return result;
 }
 try{
  for(let depth=1;depth<=target;depth++){
   let alpha=-Infinity,move=null;const list=children(root,true,best?.id);
   if(!list.length)break;
   for(const c of list){
    const raw=visit(c.state,depth-1,alpha,Infinity,false,1,c.v);
    // Preserve proved wins/losses. Root learning only discounts uncertain
    // positional scores, so no known forced win is sacrificed for novelty.
    const penalty=Math.max(0,Math.min(260,api.rootPenalty?.(c.id)||0));
    const x=Math.abs(raw)>=99000?raw:raw-penalty;
    if(move===null||x>alpha){alpha=x;move=c}
   }
   best=move;score=alpha;completedDepth=depth;
   if(Math.abs(score)>=100000)break;
  }
 }catch(e){if(e!==STOP)throw e}
 return {move:best?.move??null,score,completedDepth,target,nodes,limited:completedDepth<target&&Math.abs(score??0)<100000};
}
// Literal browser source prevents bundler-only helper references (e.g. __name).
export function createMissionSearchMemory(storage){
 const key='zaamd-web.mission05.search-cache.v6',maxBytes=262144,evals=new Map(),roots=new Map();
 let hits=0,rootHits=0,misses=0;
 function put(map,k,v,limit){if(map.has(k))map.delete(k);map.set(k,v);if(map.size>limit)map.delete(map.keys().next().value)}
 function validRoot(v){return v&&v.move&&typeof v.move.kind==='string'&&Number.isFinite(v.score)&&Number.isInteger(v.completedDepth)&&v.completedDepth>=1&&v.completedDepth<=6&&Number.isInteger(v.target)&&v.target>=v.completedDepth&&v.target<=6&&Number.isInteger(v.nodes)&&v.nodes>=1&&v.nodes<=360001&&typeof v.limited==='boolean'}
 try{const raw=storage?.getItem(key);if(typeof raw==='string'&&raw.length<=maxBytes){const data=JSON.parse(raw);if(data.version===1){for(const [k,v] of data.evals||[])if(typeof k==='string'&&k.length<12000&&Number.isFinite(v))put(evals,k,v,8000);for(const [k,v] of data.roots||[])if(typeof k==='string'&&k.length<12000&&validRoot(v))put(roots,k,v,128)}}}catch{}
 function evaluate(k,compute){if(evals.has(k)){hits++;return evals.get(k)}misses++;const v=compute();if(Number.isFinite(v))put(evals,k,v,8000);return v}
 function getRoot(k,legal){const v=roots.get(k);if(!validRoot(v)||!legal(v.move))return null;rootHits++;return {...v,move:{...v.move}}}
 function setRoot(k,v){if(validRoot(v))put(roots,k,{...v,move:{...v.move}},128)}
 function save(){try{const r=[...roots],e=[...evals].slice(-192);let raw=JSON.stringify({version:1,roots:r,evals:e});while(raw.length>maxBytes&&(e.length||r.length)){if(e.length)e.shift();else r.shift();raw=JSON.stringify({version:1,roots:r,evals:e})}storage?.setItem(key,raw)}catch{}}
 return {evaluate,getRoot,setRoot,save,stats:()=>({hits,rootHits,misses,evals:evals.size,roots:roots.size})};
}
export function missionSupplyCycleCost(trace,initial,move){
 // The player can feed one soldier into a two-turn exchange repeatedly.
 // Do not mistake a changing stock count or round for tactical progress.
 // Only flag the next deployment after two observed exchanges with unchanged majors.
 if(move?.kind!=='deploy'||trace.length<4)return 0;
 try{
  const last=trace.slice(-4),now=JSON.parse(initial);
  const history=last.map(t=>({m:JSON.parse(t.chosen),b:JSON.parse(t.stateKey.slice(t.stateKey.indexOf(':')+1)),r:t.round}));
  const majors=b=>JSON.stringify(b.cells.flatMap((a,i)=>a.filter(p=>p.k!=='soldier').map(p=>[i,p.k,p.side,p.lv,p.form||1])));
  if(history.some((t,i)=>i&&t.r!==history[i-1].r+1||majors(t.b)!==majors(now)))return 0;
  for(let i=0;i<4;i+=2){
   const a=history[i],b=history[i+1];
   if(a.m.kind!=='deploy'||b.m.kind!=='shoot'||b.b.cells[b.m.j]?.at(-1)?.k!=='soldier'||b.b.cells[b.m.j]?.at(-1)?.side!=='white')return 0;
   if(b.b.cells[a.m.j]?.some(p=>p.k==='soldier'&&p.side==='black'))return 0;
   if(b.b.stock.black>=a.b.stock.black)return 0;
  }
  return 260;
 }catch{return 0}
}
const adversarialSource="function adversarialSearch(root,target,api,{budget=24000}={}){\n const STOP={},cache=new Map();let nodes=0,completedDepth=0,best=null,score=null;\n const tick=()=>{if(++nodes>budget)throw STOP};\n const value=(s)=>{tick();return api.evaluate(s)};\n function children(s,max,preferred){\n  tick();const list=api.children(s).map(c=>({...c,v:value(c.state)}));\n  list.sort((a,b)=>Number(b.id===preferred)-Number(a.id===preferred)||(max?b.v-a.v:a.v-b.v));return list;\n }\n function visit(s,depth,alpha,beta,max,ply,known){\n  const v=known??value(s);if(api.terminal(s)||depth===0)return v;\n  const key=api.key(s)+'|'+depth+'|'+max,old=cache.get(key),a0=alpha,b0=beta;\n  if(old){if(old.flag===0)return old.v;if(old.flag===1)alpha=Math.max(alpha,old.v);else beta=Math.min(beta,old.v);if(alpha>=beta)return old.v}\n  const list=children(s,max,old?.id);if(!list.length)return v;\n  let result=max?-Infinity:Infinity,id=null;\n  for(const c of list){const x=visit(c.state,depth-1,alpha,beta,!max,ply+1,c.v);if(max?x>result:x<result){result=x;id=c.id}if(max)alpha=Math.max(alpha,result);else beta=Math.min(beta,result);if(alpha>=beta)break}\n  if(cache.size<24000)cache.set(key,{v:result,id,flag:result<=a0?2:result>=b0?1:0});return result;\n }\n try{\n  for(let depth=1;depth<=target;depth++){\n   let alpha=-Infinity,move=null;const list=children(root,true,best?.id);\n   if(!list.length)break;\n   for(const c of list){\n    const raw=visit(c.state,depth-1,alpha,Infinity,false,1,c.v);\n    // Preserve proved wins/losses. Root learning only discounts uncertain\n    // positional scores, so no known forced win is sacrificed for novelty.\n    const penalty=Math.max(0,Math.min(260,api.rootPenalty?.(c.id)||0));\n    const x=Math.abs(raw)>=99000?raw:raw-penalty;\n    if(move===null||x>alpha){alpha=x;move=c}\n   }\n   best=move;score=alpha;completedDepth=depth;\n   if(Math.abs(score)>=100000)break;\n  }\n }catch(e){if(e!==STOP)throw e}\n return {move:best?.move??null,score,completedDepth,target,nodes,limited:completedDepth<target&&Math.abs(score??0)<100000};\n}\n// Use the same form patterns as the actual board rules. The approach map\n// is a positional warning, not an assertion of a forced win.\nfunction missionKnightThreats(k,c,kn,ca){\n const direct=new Set(),alternate=new Set(),approach=new Set(),current=kn.form||1;\n if(top(k)!==kn)return {direct,alternate,approach,escapes:0};\n const old=kn.form;\n try{\n  for(const form of [1,2,3]){\n   kn.form=form;\n   const active=[...ranges(k)].filter(([,e])=>e.active).map(([j])=>j);\n   const dst=form===current?direct:alternate;\n   for(const j of active)dst.add(j);\n   const pat=form===2?'...../.###./.#.#./.###./.....':form===3?'.#.#./##.##/...../.#.#./.....':patterns['騎'][level(k,kn)];\n   if(!pat)continue;\n   const offsets=[];pat.replaceAll('/','').split('').forEach((v,i)=>{if(v==='#')offsets.push([i%5-2,Math.floor(i/5)-2])});\n   for(const j of active){\n    const p=top(j);if(p&&p.side==='white')continue;\n    // A single reachable move, followed by attack in that form.\n    // Captures and blockers remain subject to actual minimax legality.\n    for(const [dx,dy] of offsets){\n     const x=j%5+dx,y=Math.floor(j/5)+dy;if(x>=0&&x<5&&y>=0&&y<7)approach.add(y*5+x);\n    }\n   }\n  }\n }finally{if(old===undefined)delete kn.form;else kn.form=old}\n let escapes=0;\n if(top(c)===ca)for(const [j,e] of ranges(c))if(e.active&&(!top(j)||top(j).side==='black'&&cells[j].length===1)&&!direct.has(j)&&!alternate.has(j)&&!approach.has(j))escapes++;\n return {direct,alternate,approach,escapes};\n}\nfunction createMissionSearchMemory(storage){\n const key='zaamd-web.mission05.search-cache.v6',maxBytes=262144,evals=new Map(),roots=new Map();\n let hits=0,rootHits=0,misses=0;\n function put(map,k,v,limit){if(map.has(k))map.delete(k);map.set(k,v);if(map.size>limit)map.delete(map.keys().next().value)}\n function validRoot(v){return v&&v.move&&typeof v.move.kind==='string'&&Number.isFinite(v.score)&&Number.isInteger(v.completedDepth)&&v.completedDepth>=1&&v.completedDepth<=6&&Number.isInteger(v.target)&&v.target>=v.completedDepth&&v.target<=6&&Number.isInteger(v.nodes)&&v.nodes>=1&&v.nodes<=360001&&typeof v.limited==='boolean'}\n try{const raw=storage?.getItem(key);if(typeof raw==='string'&&raw.length<=maxBytes){const data=JSON.parse(raw);if(data.version===1){for(const [k,v] of data.evals||[])if(typeof k==='string'&&k.length<12000&&Number.isFinite(v))put(evals,k,v,8000);for(const [k,v] of data.roots||[])if(typeof k==='string'&&k.length<12000&&validRoot(v))put(roots,k,v,128)}}}catch{}\n function evaluate(k,compute){if(evals.has(k)){hits++;return evals.get(k)}misses++;const v=compute();if(Number.isFinite(v))put(evals,k,v,8000);return v}\n function getRoot(k,legal){const v=roots.get(k);if(!validRoot(v)||!legal(v.move))return null;rootHits++;return {...v,move:{...v.move}}}\n function setRoot(k,v){if(validRoot(v))put(roots,k,{...v,move:{...v.move}},128)}\n function save(){try{const r=[...roots],e=[...evals].slice(-192);let raw=JSON.stringify({version:1,roots:r,evals:e});while(raw.length>maxBytes&&(e.length||r.length)){if(e.length)e.shift();else r.shift();raw=JSON.stringify({version:1,roots:r,evals:e})}storage?.setItem(key,raw)}catch{}}\n return {evaluate,getRoot,setRoot,save,stats:()=>({hits,rootHits,misses,evals:evals.size,roots:roots.size})};\n}\nconst missionSearchMemory=createMissionSearchMemory(learningStorage);\nwindow.ZaamdMissionCacheStatus=()=>missionSearchMemory.stats();\nfunction missionSupplyCycleCost(trace,initial,move){\n // The player can feed one soldier into a two-turn exchange repeatedly.\n // Do not mistake a changing stock count or round for tactical progress.\n // Only flag the next deployment after two observed exchanges with unchanged majors.\n if(move?.kind!=='deploy'||trace.length<4)return 0;\n try{\n  const last=trace.slice(-4),now=JSON.parse(initial);\n  const history=last.map(t=>({m:JSON.parse(t.chosen),b:JSON.parse(t.stateKey.slice(t.stateKey.indexOf(':')+1)),r:t.round}));\n  const majors=b=>JSON.stringify(b.cells.flatMap((a,i)=>a.filter(p=>p.k!=='soldier').map(p=>[i,p.k,p.side,p.lv,p.form||1])));\n  if(history.some((t,i)=>i&&t.r!==history[i-1].r+1||majors(t.b)!==majors(now)))return 0;\n  for(let i=0;i<4;i+=2){\n   const a=history[i],b=history[i+1];\n   if(a.m.kind!=='deploy'||b.m.kind!=='shoot'||b.b.cells[b.m.j]?.at(-1)?.k!=='soldier'||b.b.cells[b.m.j]?.at(-1)?.side!=='white')return 0;\n   if(b.b.cells[a.m.j]?.some(p=>p.k==='soldier'&&p.side==='black'))return 0;\n   if(b.b.stock.black>=a.b.stock.black)return 0;\n  }\n  return 260;\n }catch{return 0}\n}\nfunction missionAdversarial(initial,target){\n const saved=tacticalSnapshot(),savedTurn=turn,baseRound=round;\n const limit=Math.min(target,2*(LIMIT-baseRound)+1),budget=target<=2?12000:target===3?24000:target===4?70000:target===5?180000:360000;\n const stateKey=baseRound+':'+initial,penalties=new Map(cpuCandidates().map(m=>{const id=JSON.stringify(m);return [id,Math.max(learningLife.failureCost(stateKey,id),missionSupplyCycleCost(learningTrace,initial,m))]}));\n const rootKey='supply-cycle-v1|'+baseRound+'|'+limit+'|'+budget+'|'+JSON.stringify([...penalties])+'|'+initial;\n function terminal(s){return s.winner!==null}\n function winner(side,r){if(!alliesAlive())return 'black';if(!bossesRemaining())return 'white';if(side==='black'&&r>=LIMIT)return 'white';return null}\n const root={board:initial,side:'black',r:baseRound,winner:null};\n function evaluate(s){\n  if(s.winner)return s.winner==='black'?100000+(LIMIT-s.r): -100000+s.r;\n  const key=s.board+'|'+s.side+'|'+s.r;return missionSearchMemory.evaluate(key,()=>{\n  tacticalRestore(s.board);turn=s.side;\n  const map=tacticalMap(),k=knightIndex(),c=bossIndex('cannon'),kn=cells[k]?.find(p=>p.k==='knight'&&p.side==='white'),ca=cells[c]?.find(p=>p.k==='cannon'&&p.side==='black');\n  if(!kn||!ca)return !kn?100000:-100000;\n  const black=tacticalPieces('black'),white=tacticalPieces('white'),dist=(i,j)=>Math.max(Math.abs(i%5-j%5),Math.abs(Math.floor(i/5)-Math.floor(j/5)));\n  const safe=map.black.filter(a=>!map.whiteRange.has(a.i)),coverage=new Set(safe.flatMap(a=>[...a.range]));\n  const exits=top(k)===kn?[...ranges(k)].filter(([j,e])=>e.active&&(!top(j)||top(j).side==='white'&&cells[j].length===1)).map(([j])=>j):[];\n  const free=exits.filter(j=>!coverage.has(j)).length,threat=map.whiteRange.has(c)&&top(c)===ca,covered=top(c)!==ca&&top(c)?.side==='black';\n  // Odd-depth horizons end with WHITE to act. An immediate legal cannon\n  // capture is a proved next-move loss, not just a small positional penalty.\n  if(s.side==='white'&&(threat||top(c)?.side==='white'))return -100000+s.r;\n  const future=missionKnightThreats(k,c,kn,ca);\n  const shapeRisk=Number(future.alternate.has(c)),approachRisk=Number(future.approach.has(c));\n  const cornerRisk=Number(future.escapes===0&&(shapeRisk||approachRisk||threat));\n  const support=safe.filter(a=>a.p.k==='soldier'&&a.range.has(c)).length;\n  const material=black.filter(p=>p.k==='soldier').length+stock.black-white.filter(p=>p.k==='soldier').length-stock.white;\n  const pressure=safe.filter(a=>a.range.has(k)).length;\n  const v=34*material+38*(ca.lv-kn.lv)+48*pressure-26*free+11*support+12*Number(covered)-200*Number(threat)-90*Number(top(c)?.side==='white')-22*shapeRisk-12*approachRisk-30*cornerRisk+5*Math.min(4,future.escapes)+24*(6-dist(c,k))+8*Math.floor(c/5)+2*(map.blackRange.size-map.whiteRange.size);\n  return v;\n  });\n }\n function children(s){\n  if(s.winner)return [];\n  tacticalRestore(s.board);turn=s.side;const options=s.side==='black'?cpuCandidates():tacticalReplies();\n  const next=s.side==='black'?'white':'black',nr=s.r+(s.side==='black'?1:0),list=[];\n  for(const m of options.length?options:[null]){\n   tacticalRestore(s.board);turn=s.side;if(m)(s.side==='black'?cpuApply:tacticalApply)(m);\n   list.push({id:JSON.stringify(m),move:m,state:{board:tacticalSnapshot(),side:next,r:nr,winner:winner(s.side,s.r)}});\n  }\n  return list;\n }\n try{\n  const legal=cpuCandidates().map(m=>JSON.stringify(m)),prior=missionSearchMemory.getRoot(rootKey,m=>legal.includes(JSON.stringify(m)));\n  if(prior)return {...prior,cacheHit:true};\n  const result=adversarialSearch(root,limit,{evaluate,terminal,children,key:s=>s.board+'|'+s.side+'|'+s.r,rootPenalty:id=>penalties.get(id)||0},{budget});\n  missionSearchMemory.setRoot(rootKey,result);return {...result,cacheHit:false};\n }\n finally{tacticalRestore(saved);turn=savedTurn}\n}";
const exact=(s,a,b)=>{if(s.split(a).length!==2)throw Error('mission_learning_v2_template_changed');return s.replace(a,()=>b)};
export function withMission05LearningV2(html){
 html=exact(html,'function cpuChoose(){',[
 'let learningStorage=null;try{learningStorage=window.localStorage}catch{}',
 'const learningLife=('+browserLearnerSource+')(learningStorage);',
 'let learningTrace=[],mission05Moves=[],mission05Positions=new Set(),missionSearchDisplay="";',
 'function missionGrowthSync(level){learningLife.syncLevel(level);missionSearchDisplay="CPU Lv."+learningLife.searchDepth()}',
 'window.ZaamdMissionLearningStatus=()=>learningLife.diagnostics();',
 "window.addEventListener('pagehide',()=>{learningLife.abandon();missionSearchMemory.save()});",
 plannerSource,
 adversarialSource,
 'function cpuChoose(){'
 ].join('\n'));
 html=exact(html,'let best=null,bestKey=null;\n try{for(const m of options){',[
 'let best=null,bestKey=null;const ranked=[];',
 ' const targetDepth=learningLife.searchDepth();missionSearchDisplay="CPU Lv."+targetDepth;',
 ' if(targetDepth>1&&options.length){',
 '  const search=missionAdversarial(initial,targetDepth);',
 '  if(search.move){const id=m=>JSON.stringify(m),chosen=id(search.move),decision={stateKey:round+":"+initial,round,chosen,base:chosen,eligible:options.map(id),changed:false,reconsidered:true,searchTarget:targetDepth,searchDepth:search.completedDepth,searchNodes:search.nodes,searchLimited:search.limited,searchCacheHit:!!search.cacheHit,learnedCost:learningLife.failureCost(round+":"+initial,chosen),supplyCycle:missionSupplyCycleCost(learningTrace,initial,{kind:"deploy"})>0};learningTrace.push(decision);learningLife.record(decision);window.ZaamdMissionSearchStatus=()=>({...search});missionSearchDisplay="CPU Lv."+targetDepth;return search.move}',
 ' }',
 ' try{for(const m of options){'
 ].join('\n'));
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
 ' let initialPick=eligible.find(x=>id(x.m)===learned)||eligible.find(x=>id(x.m)===id(best));',
 ' let plan=null;const reconsidered=learningLife.canPlan();if(reconsidered){const experiment=learned!==id(best)||learningLife.hasChoice(stateKey,ids);const previous=learningTrace.at(-1);plan=missionPlan(initial,order,initialPick,learningLife.goalEvidence(),previous?.round===round-1?previous:null,experiment);if(plan?.entry)initialPick=plan.entry}',
 ' const prior=mission05Moves.slice(-2),novel=x=>(!["move","merge","transform"].includes(x.m.kind)||!prior.includes(id(x.m)))&&!mission05Positions.has(x.post);',
 ' const repeat=initialPick&&!novel(initialPick);',
 ' const alternative=repeat?order.find(novel):null;',
 ' const selected=alternative||initialPick,pick=selected?.m||best;',
 ' const goalSaved=tacticalSnapshot();let actualGoal;try{tacticalRestore(selected.post);actualGoal=missionGoalState()}finally{tacticalRestore(goalSaved)}',
 ' const decision={stateKey,round,chosen:id(pick),base:id(best),eligible:ids,changed:id(pick)!==id(best)&&!alternative,goal:!alternative&&plan?plan.goal:null,goalBefore:!alternative&&plan?plan.before:null,goalAfter:actualGoal,forecast:!alternative&&plan?plan.forecast:null,previousStatus:plan?.previousStatus||null,winFraction:plan?.winFraction??null,reconsidered,loopBreak:!!alternative,loopBlocked:!!repeat&&!alternative};',
 ' mission05Moves.push(id(pick));if(selected?.post)mission05Positions.add(selected.post);',
 ' learningTrace.push(decision);learningLife.record(decision);return pick;',
 " }catch{learningLife.abandon();return best}",
 '}',
 'function cpuAct()'
 ].join('\n'));
 html=exact(html,'function setup(){','function setup(){try{learningLife.begin()}catch{learningLife.abandon()}learningTrace=[];mission05Moves=[];mission05Positions=new Set();missionSearchDisplay="CPU Lv."+learningLife.searchDepth();window.ZaamdMissionSearchStatus=()=>null;');
 html=exact(html,'hint.textContent=cpuNote;','hint.textContent=[cpuNote,missionSearchDisplay].filter(Boolean).join(" ｜ ");');
 html=exact(html,'function end(){','function end(){if(turn==="black")try{learningLife.after(tacticalSnapshot(),round)}catch{learningLife.abandon()}');
 html=exact(html,'function finish(w,why){','function finish(w,why){try{learningLife.finish(w,why,round,bossesRemaining()>0)}catch{learningLife.abandon()}missionSearchMemory.save();');
 return html;
}
