// Offline evolutionary screening using the actual Mission 08 browser rules.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {withMissionGrowth} from './mission-growth-client.mjs';
import {generateMissionReplay} from './mission-replay-generator.mjs';
const raw=readFileSync(new URL('./mission08.html',import.meta.url),'utf8');
const html=withMissionGrowth(raw,'mission08',{legacy:true});
const baseLine='return 220*crowns+125*bosses+105*majorMaterial+25*material+38*strength+48*pressure-13*escape-85*exposure+20*approach+2*(map.blackRange.size-map.whiteRange.size);';
assert.equal(html.split(baseLine).length,2);
// No scripted formations or preferred pieces. Evaluate opportunities created
// for *other* major pieces, enemy promotion routes and crown exposure.
const extra=`
function labFeatures(map){
 const sideFeatures=side=>{
  const foe=other(side),own=map[side],enemy=map[foe],opposing=map[foe+'Range'];
  const big=own.filter(a=>major(a.p)),targets=enemy.filter(a=>hasPieceCrown(a.p));
  const safe=big.filter(a=>!opposing.has(a.i));
  const advance=side==='black'?1:-1;
  let lanes=0,cover=0,pressure=0,danger=0;
  for(const a of big){
   const helpers=own.filter(b=>b.i!==a.i&&b.range.has(a.i));
   cover+=Math.min(2,helpers.length);
   // An opportunity is an actual empty forward destination, outside enemy
   // coverage, covered by a DIFFERENT friendly piece.
   for(const j of a.range)if(!top(j)&&advance*(Math.floor(j/5)-Math.floor(a.i/5))>0&&!opposing.has(j)&&own.some(b=>b.i!==a.i&&b.range.has(j)))lanes++;
  }
  for(const t of targets)pressure+=safe.filter(a=>a.range.has(t.i)).length;
  for(let i=0;i<35;i++)for(const p of cells[i]){
   if(p.side!==side||!hasPieceCrown(p))continue;
   if(top(i).side!==side)danger+=2;
   else if(top(i)===p&&opposing.has(i))danger++;
  }
  return {lanes,cover,pressure,danger};
 };
 const a=sideFeatures('black'),b=sideFeatures('white');
 return [a.lanes-b.lanes,a.cover-b.cover,a.pressure-b.pressure,b.danger-a.danger];
}
`;
// Preserve all crown-policy terms. Add nonnegative risk for exposed
// own majors, and count DISTINCT safe destinations rather than rewarding
// raw attack coverage or dangerous advance. Neither feature credits sacrifice.
const survivalFeatures=`
function survivalFeatures(map){
 const metrics=side=>{
  const foe=other(side),own=map[side],opposing=map[foe+'Range'];
  const active=own.filter(a=>major(a.p));
  let threatened=0,controlled=0,trapped=0;
  const exits=new Set(),forward=new Set();
  for(const a of active){
   if(opposing.has(a.i))threatened+=hasPieceCrown(a.p)?2:1;
   let safeCount=0;
   for(const j of a.range){
    if(opposing.has(j))continue;
    const q=top(j);
    // Empty or legal friendly merge only. Attacks are not assumed safe.
    if(q&&(q.side!==side||cells[j].length!==1))continue;
    safeCount++;exits.add(j);
    if((side==='black'?1:-1)*(Math.floor(j/5)-Math.floor(a.i/5))>0&&own.some(b=>b.i!==a.i&&b.range.has(j)))forward.add(j);
   }
   if(!safeCount&&opposing.has(a.i))trapped++;
  }
  for(let i=0;i<35;i++)for(const p of cells[i])
   if(p.side===side&&major(p)&&top(i).side!==side)controlled+=hasPieceCrown(p)?2:1;
  return {threatened,controlled,trapped,exits:exits.size,forward:forward.size};
 };
 const b=metrics('black'),w=metrics('white');
 return [-(b.threatened+b.controlled+b.trapped),b.exits-w.exits,b.forward-w.forward];
}
`;

// Keep the completed-depth policy unless the next, incomplete iteration has
// already proved its move loses and found a fully evaluated non-losing
// alternative at that SAME deeper horizon. No extra search nodes.
function withPartialSafety(h){
 const patch=(a,b)=>{assert.equal(h.split(a).length,2);h=h.replace(a,()=>b)};
 patch('let nodes=0,completedDepth=0,best=null,score=null;',
 'let nodes=0,completedDepth=0,best=null,score=null,partial=null,partialSafetyDepth=0;');
 patch('let alpha=-Infinity,move=null;const list=children(root,true,best?.id);',
 'partial={depth,bestLost:false,move:null,score:-Infinity};let alpha=-Infinity,move=null;const list=children(root,true,best?.id);');
 patch('if(move===null||x>alpha){alpha=x;move=c}',
 'if(c.id===best?.id&&raw<=-99000)partial.bestLost=true;if(move===null||x>alpha){alpha=x;move=c;partial.move=c;partial.score=x}');
 patch('}catch(e){if(e!==STOP)throw e}',
 '}catch(e){if(e!==STOP)throw e;if(partial?.bestLost&&partial.move&&partial.score>-99000){best=partial.move;score=partial.score;partialSafetyDepth=partial.depth}}');
 patch('return {move:best?.move??null,score,completedDepth,target,nodes,limited:',
 'return {move:best?.move??null,score,completedDepth,partialSafetyDepth,target,nodes,limited:');
 return h;
}


// Only reorder legal moves using best/cutoff moves observed at another
// depth of THIS search. Never reuse a different-depth score as proof.
function withDepthHints(h){
 const patch=(a,b)=>{assert.equal(h.split(a).length,2);h=h.replace(a,()=>b)};
 patch('const STOP={},cache=new Map();','const STOP={},cache=new Map(),hints=new Map();');
 patch("const key=api.key(s)+'|'+depth+'|'+max,old=cache.get(key),a0=alpha,b0=beta;",
 "const pos=api.key(s)+'|'+max,key=pos+'|'+depth,old=cache.get(key),a0=alpha,b0=beta;");
 patch('const list=children(s,max,old?.id);','const list=children(s,max,old?.id??hints.get(pos)?.id);');
 patch('if(cache.size<24000)cache.set(key,{v:result,id,flag:result<=a0?2:result>=b0?1:0});return result;',
 'if(cache.size<24000)cache.set(key,{v:result,id,flag:result<=a0?2:result>=b0?1:0});if(id!==null&&hints.size<24000&&depth>=(hints.get(pos)?.depth??0))hints.set(pos,{id,depth});return result;');
 return h;
}


// At depth one, there is no need to score every child before the
// alpha-beta cutoff. Generate all legal children, but evaluate lazily.
// Root ordering and all deeper search logic are unchanged.
function withLazyLeaf(h){
 const patch=(a,b)=>{assert.equal(h.split(a).length,2);h=h.replace(a,()=>b)};
 patch('const list=children(s,max,old?.id);if(!list.length)return v;',
 'const list=depth===1?(()=>{tick();const opts=api.children(s);opts.sort((a,b)=>Number(b.id===old?.id)-Number(a.id===old?.id));return opts})():children(s,max,old?.id);if(!list.length)return v;');
 return h;
}


// Preserve safeLeaf order and budget; construct child states only on demand.
function withStreamLeaf(h){
 const patch=(a,b)=>{assert.equal(h.split(a).length,2);h=h.replace(a,()=>b)};
 patch('const list=depth===1?(()=>{tick();const opts=api.children(s);opts.sort((a,b)=>Number(b.id===old?.id)-Number(a.id===old?.id));return opts})():children(s,max,old?.id);if(!list.length)return v;',
 'const list=depth===1?(()=>{tick();if(api.leafChildren)return api.leafChildren(s,old?.id);const opts=api.children(s);opts.sort((a,b)=>Number(b.id===old?.id)-Number(a.id===old?.id));return opts})():children(s,max,old?.id);if(list.length===0)return v;');
 patch('if(cache.size<24000)cache.set(key,{v:result,id,flag:result<=a0?2:result>=b0?1:0});return result;', 'if(id===null)return v;if(cache.size<24000)cache.set(key,{v:result,id,flag:result<=a0?2:result>=b0?1:0});return result;');
 patch('function children(s){\n  if(s.winner)return [];', 'function* leafChildren(s,preferred){\n  if(s.winner)return;\n  tacticalRestore(s.board);turn=s.side;const opts=s.side===\'black\'?cpuCandidates():tacticalReplies();\n  const ordered=opts.length?opts:[null];ordered.sort((a,b)=>Number(JSON.stringify(b)===preferred)-Number(JSON.stringify(a)===preferred));\n  const next=s.side===\'black\'?\'white\':\'black\',nr=s.r+(s.side===\'black\'?1:0);\n  for(const m of ordered){tacticalRestore(s.board);turn=s.side;if(m)(s.side===\'black\'?cpuApply:tacticalApply)(m);const winner=crownWinner()||(timed&&s.side===\'white\'&&s.r>=LIMIT?\'black\':null);yield {id:JSON.stringify(m),move:m,state:{board:tacticalSnapshot(),side:next,r:nr,winner}}}\n }\n function children(s){\n  if(s.winner)return [];');
 patch('terminal:s=>s.winner!==null,children,key:', 'terminal:s=>s.winner!==null,children,leafChildren,key:');
 return h;
}


// Extend the horizon only in constrained, close-to-decision positions.
// Keep the original target-5 budget and never change the growth level.
function withFocus(h){
 const a='const horizon=timed?Math.min(target,Math.max(1,2*(LIMIT-r0))):target;';
 const b='const horizon=timed?Math.min(target,Math.max(1,2*(LIMIT-r0))):(target===5&&score.black>=1.5&&score.white>=1.5&&cpuCandidates().length<=24?6:target);';
 assert.equal(h.split(a).length,2);return h.replace(a,b);
}

const policies={safeVerify:[7,5,60,100,35,0,0],safeFocus:[7,5,60,100,35,0,0],safeStream:[7,5,60,100,35,0,0],safeLeaf:[7,5,60,100,35,0,0],safeRead:[7,5,60,100,35,0,0],safeWatch:[7,5,60,100,35,0,0],safeNet:[7,5,60,100,35,0,0],contain:[7,5,60,100,35,12,10],base:[0,0,0,0],advance:[18,9,0,0],balanced:[12,8,32,55],crown:[7,5,60,100],crownAdvance:[14,10,60,100],crownAttack:[7,5,90,75],crownGuard:[7,5,45,140]};
const mirrorIndex=i=>Math.floor((34-i)/5)*5+i%5;
const swap=s=>s==='black'?'white':s==='white'?'black':s;
function mirrorMove(m){
 if(!m)return null;
 const n={...m};for(const k of ['i','j','k'])if(Number.isInteger(n[k]))n[k]=mirrorIndex(n[k]);
 if(n.kind==='deploy')delete n.i;
 n.kind=({coreLv:'whiteCoreLv',coreRevive:'whiteCoreRevive',whiteCoreLv:'coreLv',whiteCoreRevive:'coreRevive'})[n.kind]??n.kind;return n;
}
function element(){return {children:[],hidden:false,paused:true,textContent:'',style:{setProperty(){}},classList:{add(){},remove(){},contains(){return false},toggle(){}},append(...x){this.children.push(...x)},prepend(...x){this.children.unshift(...x)},replaceChildren(...x){this.children=x},setAttribute(){},removeAttribute(){},addEventListener(){},querySelectorAll(){return []},querySelector(){return null},remove(){},pause(){},load(){},play(){return Promise.resolve()}}}
function make(weights,budget){
 let h=(weights===policies.safeWatch||weights===policies.safeRead||weights===policies.safeLeaf||(weights===policies.safeStream||weights===policies.safeFocus||weights===policies.safeVerify))?withPartialSafety(html):html;
 if(weights===policies.safeRead)h=withDepthHints(h);
 if(weights===policies.safeLeaf||(weights===policies.safeStream||weights===policies.safeFocus||weights===policies.safeVerify))h=withLazyLeaf(h);
 if((weights===policies.safeStream||weights===policies.safeFocus||weights===policies.safeVerify))h=withStreamLeaf(h);
 if(weights===policies.safeFocus||weights===policies.safeVerify)h=withFocus(h);
 h=h.replace('function growthSearch(initial,target){','let labGenerated=0;function growthSearch(initial,target){').replaceAll('const winner=crownWinner()||(timed','labGenerated++;const winner=crownWinner()||(timed');
 if(weights.some(Boolean))h=h.replace(baseLine,()=>{
 const extension=weights.slice(4).some(Boolean)?survivalFeatures:'';
 const add=extension?'+survivalFeatures(map).reduce((sum,v,i)=>sum+v*'+JSON.stringify(weights.slice(4))+'[i],0)':'';
 return extra+extension+baseLine.slice(0,-1)+'+labFeatures(map).reduce((sum,v,i)=>sum+v*'+JSON.stringify(weights)+'[i],0)'+add+';';
 });
 if(budget!==180000)h=h.replace('target===4?70000:180000','target===4?70000:'+budget);
 let code=generateMissionReplay(h,'mission08');
 const probe=`lab:{
 generated:()=>labGenerated,snapshot:()=>JSON.parse(tacticalSnapshot()),
 diagnostics:()=>{const m=tacticalMap();return Object.fromEntries(['white','black'].map(side=>[side,{exposed:m[side].filter(a=>!['soldier','core_2'].includes(a.p.k)&&m[other(side)+'Range'].has(a.i)).length,controlled:cells.filter(a=>a.some(p=>p.side===side&&!['soldier','core_2'].includes(p.k))&&a.at(-1).side!==side).length}]))},restore:s=>tacticalRestore(JSON.stringify(s)),
 legal:side=>{turn=side;return side==='black'?cpuCandidates():tacticalReplies()},
 choose:(side,depth,r)=>{round=r;turn=side;const saved=tacticalSnapshot(),units={...u};try{
 if(side==='white'){
 const s=JSON.parse(saved),flip=p=>({...p,side:p.side==='white'?'black':'white',original:p.original==='white'?'black':'white'});
 const rev=Array.from({length:35},(_,i)=>s.cells[(6-Math.floor(i/5))*5+i%5].map(flip));
 const sw=x=>({white:x.black,black:x.white});
 tacticalRestore(JSON.stringify({cells:rev,stock:sw(s.stock),score:sw(s.score),dead:{white:s.dead.black.map(flip),black:s.dead.white.map(flip)}}));
 u={white:units.black,black:units.white};turn='black';
 }
 return growthSearch(tacticalSnapshot(),depth);
 }finally{tacticalRestore(saved);u=units;turn=side}},
 apply:(side,m)=>{turn=side;(side==='black'?cpuApply:tacticalApply)(m);return crownWinner()}
 },`;
 code=code.replace('return {state:()=>({phase,turn,round,','return {'+probe+'state:()=>({phase,turn,round,');
 const fn=new Function('return '+code.slice(code.indexOf('export function ')+7).replace(/;\s*$/,''))();
 const els=new Map(),document={body:element(),getElementById(id){if(!els.has(id))els.set(id,element());return els.get(id)},createElement:element,createTextNode(s){return {textContent:s}},querySelectorAll(){return []}};
 const window={localStorage:{getItem(){return null},setItem(){}},ZaamdBattleSound:{unlock(){},isEnabled(){return false},play(){}},addEventListener(){}};
 let work=0;const lab=fn({document,window,setTimeout:()=>1,clearTimeout(){},clearInterval(){},confirm:()=>true,chargeWork(){work++}}).lab;lab.rangeWork=()=>work;return lab;
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const moveKey=m=>Object.keys(m).sort().map(k=>k+':'+m[k]).join('|');

 // Finite-horizon proof, not a positional score. Unknown is never counted
 // as safe. Use a fresh budget for each candidate to avoid order bias.
function auditLoss(board, initial, side, first, horizon=4, limit=6000){
 let work=0;const enemy=swap(side),cache=new Map();
 function visit(state,turn,left){
  if(left===0)return false;
  const key=JSON.stringify(state)+'|'+turn+'|'+left;
  if(cache.has(key))return cache.get(key);
  board.restore(state);
  const moves=board.legal(turn);
  if(!moves.length)return null;
  moves.sort((a,b)=>Number(['shoot','melee','destroy','suppress'].includes(b.kind))-Number(['shoot','melee','destroy','suppress'].includes(a.kind)));
  let unknown=false;
  for(const m of moves){
   if(work>=limit)return null;
   work++;board.restore(state);const winner=board.apply(turn,m);
   const v=winner?winner===enemy:visit(board.snapshot(),swap(turn),left-1);
   if(v===null){unknown=true;continue}
   if((turn===enemy&&v)||(turn===side&&!v)){cache.set(key,v);return v}
  }
  const v=unknown?null:turn===side; if(v!==null)cache.set(key,v);return v;
 }
 try{
  board.restore(initial);work++;const winner=board.apply(side,first);
  const v=winner?winner===enemy:visit(board.snapshot(),enemy,horizon-1);
  return {status:v===null?'unknown':v?'forcedLoss':'notForcedWithinHorizon',work};
 }finally{board.restore(initial)}
}
function auditLossOrdered(board, initial, side, first, horizon=4, limit=6000){
 let work=0;const enemy=swap(side),cache=new Map();
 function visit(state,turn,left){
  if(left===0)return false;
  const key=JSON.stringify(state)+'|'+turn+'|'+left;
  if(cache.has(key))return cache.get(key);
  board.restore(state);
  const moves=board.legal(turn);
  if(!moves.length)return null;
  const rank=m=>turn===enemy?Number(['shoot','melee','destroy','suppress','coreRevive','whiteCoreRevive','accelerate','burst'].includes(m.kind)):Number(['merge','deploy','suppress','transform'].includes(m.kind));moves.sort((a,b)=>rank(b)-rank(a));
  let unknown=false;
  for(const m of moves){
   if(work>=limit)return null;
   work++;board.restore(state);const winner=board.apply(turn,m);
   const v=winner?winner===enemy:visit(board.snapshot(),swap(turn),left-1);
   if(v===null){unknown=true;continue}
   if((turn===enemy&&v)||(turn===side&&!v)){cache.set(key,v);return v}
  }
  const v=unknown?null:turn===side; if(v!==null)cache.set(key,v);return v;
 }
 try{
  board.restore(initial);work++;const winner=board.apply(side,first);
  const v=winner?winner===enemy:visit(board.snapshot(),enemy,horizon-1);
  return {status:v===null?'unknown':v?'forcedLoss':'notForcedWithinHorizon',work};
 }finally{board.restore(initial)}
}


 // A narrow verification experiment, not a scripted preference for suppression.
 // Search and audit have separate budgets and both are counted in elapsed time.
function verifySelected(board,state,side,selected,limit=120000){
 const foe=swap(side),out={move:selected,work:0,trigger:false,changed:false};
 if(!selected||selected.kind!=='shoot'||state.score[foe]<1.5)return out;
 const victim=state.cells[selected.j]?.at(-1);
 if(!victim||victim.side!==foe||victim.original!==foe||!['king','knight','emperor'].includes(victim.k))return out;
 board.restore(state);
 try{
  const alt=board.legal(side).find(m=>m.kind==='suppress'&&m.i===selected.i&&m.j===selected.j);
  if(!alt)return out;
  if(board.apply(side,selected))return out;
  if(!board.legal(foe).some(m=>m.kind==='coreRevive'||m.kind==='whiteCoreRevive'))return out;
  out.trigger=true;
  const old=auditLossOrdered(board,state,side,selected,6,limit);out.old=old.status;out.work=old.work;
  if(old.status!=='forcedLoss'||out.work>=limit)return out;
  const proof=auditLossOrdered(board,state,side,alt,6,limit-out.work);
  out.alternate=proof.status;out.work+=proof.work;
  if(proof.status==='notForcedWithinHorizon'){out.move=alt;out.changed=true}
  return out;
 }finally{board.restore(state)}
}

const fixtures=[{"job":146273720221,"opening":"central","side":"white","trace":[{"side":"white","m":{"i":26,"j":25,"kind":"merge"}},{"side":"black","m":{"i":15,"j":11,"k":21,"kind":"accelerate"}},{"side":"white","m":{"i":31,"j":27,"kind":"move"}},{"side":"black","m":{"i":21,"j":30,"kind":"melee"}},{"side":"white","m":{"i":25,"j":30,"kind":"shoot"}},{"side":"black","m":{"i":3,"j":14,"kind":"move"}},{"side":"white","m":{"i":19,"j":29,"kind":"merge"}},{"side":"black","m":{"i":0,"j":8,"n":0,"kind":"coreRevive"}},{"side":"white","m":{"i":22,"j":17,"kind":"move"}},{"side":"black","m":{"i":8,"j":11,"kind":"move"}},{"side":"white","m":{"i":17,"j":6,"kind":"shoot"}},{"side":"black","m":{"i":11,"j":5,"kind":"merge"}},{"side":"white","m":{"j":15,"kind":"deploy"}},{"side":"black","m":{"i":5,"j":15,"kind":"shoot"}},{"side":"white","m":{"i":17,"j":8,"kind":"shoot"}},{"side":"black","m":{"i":5,"j":10,"kind":"merge"}},{"side":"white","m":{"i":27,"j":16,"kind":"move"}},{"side":"black","m":{"i":10,"j":21,"k":32,"kind":"accelerate"}},{"side":"white","m":{"i":33,"j":22,"kind":"move"}},{"side":"black","m":{"i":32,"j":34,"kind":"melee"}}]},{"job":146273720279,"opening":"initial","side":"black","trace":[{"side":"white","m":{"i":27,"j":15,"kind":"move"}},{"side":"black","m":{"i":7,"j":12,"kind":"move"}},{"side":"white","m":{"i":15,"j":25,"kind":"merge"}},{"side":"black","m":{"i":2,"j":11,"kind":"move"}},{"side":"white","m":{"i":33,"j":23,"kind":"move"}},{"side":"black","m":{"i":12,"j":6,"kind":"merge"}},{"side":"white","m":{"i":31,"j":27,"kind":"move"}},{"side":"black","m":{"i":11,"j":16,"kind":"move"}},{"side":"white","m":{"i":25,"j":30,"kind":"merge"}},{"side":"black","m":{"i":16,"j":25,"kind":"shoot"}},{"side":"white","m":{"i":27,"j":22,"kind":"move"}},{"side":"black","m":{"i":1,"j":11,"kind":"move"}},{"side":"white","m":{"i":22,"j":16,"kind":"shoot"}},{"side":"black","m":{"i":6,"j":15,"k":20,"kind":"accelerate"}},{"side":"white","m":{"i":26,"j":25,"kind":"move"}},{"side":"black","m":{"i":20,"j":30,"kind":"melee"}},{"side":"white","m":{"i":25,"j":30,"kind":"melee"}},{"side":"black","m":{"i":11,"j":22,"kind":"melee"}},{"side":"white","m":{"i":32,"j":22,"kind":"suppress"}},{"side":"black","m":{"i":0,"j":19,"n":1,"kind":"coreRevive"}},{"side":"white","m":{"i":22,"j":28,"kind":"merge"}},{"side":"black","m":{"i":19,"j":29,"kind":"melee"}},{"side":"white","m":{"i":34,"j":25,"n":0,"kind":"whiteCoreRevive"}},{"side":"black","m":{"i":29,"j":23,"kind":"shoot"}},{"side":"white","m":{"i":25,"j":25,"kind":"transform","form":2}},{"side":"black","m":{"i":15,"j":15,"kind":"deploy"}},{"side":"white","m":{"i":28,"j":24,"kind":"move"}},{"side":"black","m":{"i":29,"j":34,"kind":"move"}},{"side":"white","m":{"i":28,"j":33,"kind":"move"}},{"side":"black","m":{"i":34,"j":28,"k":31,"kind":"accelerate"}},{"side":"white","m":{"i":30,"j":31,"kind":"melee"}}]},{"job":146273720414,"opening":"central","side":"white","trace":[{"side":"white","m":{"i":26,"j":25,"kind":"merge"}},{"side":"black","m":{"i":15,"j":11,"k":21,"kind":"accelerate"}},{"side":"white","m":{"i":31,"j":27,"kind":"move"}},{"side":"black","m":{"i":21,"j":30,"kind":"shoot"}},{"side":"white","m":{"i":27,"j":21,"kind":"shoot"}},{"side":"black","m":{"i":3,"j":14,"kind":"move"}},{"side":"white","m":{"i":19,"j":29,"kind":"merge"}},{"side":"black","m":{"i":0,"j":10,"n":0,"kind":"coreRevive"}},{"side":"white","m":{"i":33,"j":23,"kind":"move"}},{"side":"black","m":{"i":5,"j":6,"kind":"merge"}},{"side":"white","m":{"i":23,"j":14,"kind":"melee"}},{"side":"black","m":{"i":9,"j":14,"kind":"suppress"}},{"side":"white","m":{"i":25,"j":15,"kind":"move"}},{"side":"black","m":{"i":10,"j":15,"kind":"melee"}},{"side":"white","m":{"i":27,"j":26,"kind":"move"}},{"side":"black","m":{"i":15,"j":11,"k":18,"kind":"accelerate"}},{"side":"white","m":{"i":29,"j":17,"kind":"move"}},{"side":"black","m":{"i":14,"j":19,"kind":"move"}},{"side":"white","m":{"i":17,"j":22,"kind":"merge"}},{"side":"black","m":{"i":14,"j":18,"kind":"merge"}},{"side":"white","m":{"i":22,"j":10,"kind":"melee"}},{"side":"black","m":{"i":2,"j":7,"kind":"move"}},{"side":"white","m":{"i":28,"j":23,"kind":"move"}},{"side":"black","m":{"i":18,"j":22,"kind":"shoot"}},{"side":"white","m":{"i":10,"j":20,"kind":"move"}},{"side":"black","m":{"i":18,"j":29,"kind":"shoot"}},{"side":"white","m":{"i":20,"j":32,"kind":"move"}},{"side":"black","m":{"i":7,"j":16,"kind":"move"}},{"side":"white","m":{"i":26,"j":20,"kind":"move"}},{"side":"black","m":{"i":16,"j":27,"kind":"move"}},{"side":"white","m":{"i":32,"j":20,"kind":"merge"}},{"side":"black","m":{"i":11,"j":11,"kind":"deploy"}},{"side":"white","m":{"i":23,"j":18,"kind":"melee"}},{"side":"black","m":{"i":19,"j":18,"kind":"melee"}},{"side":"white","m":{"i":20,"j":25,"kind":"merge"}},{"side":"black","m":{"i":18,"j":28,"kind":"move"}},{"side":"white","m":{"i":25,"j":27,"kind":"shoot"}},{"side":"black","m":{"i":28,"j":34,"kind":"melee"}}]}];
function runAudit(){
 for(const fixture of fixtures){
  if(process.env.LAB_AUDIT_JOB&&Number(process.env.LAB_AUDIT_JOB)!==fixture.job)continue;
  const board=make(policies.safeNet,180000);let side='white';
  if(fixture.opening==='central'){
   for(const m of [{i:32,j:22,kind:'move'},{i:1,j:10,kind:'move'},{i:27,j:19,kind:'move'},{i:7,j:12,k:15,kind:'accelerate'}]){
    assert.ok(board.legal(side).some(a=>moveKey(a)===moveKey(m)));assert.equal(board.apply(side,m),null);side=swap(side);
   }
  }
  const own=[];
  for(const {side:turn,m} of fixture.trace){
   assert.equal(turn,side);const state=board.snapshot();assert.ok(board.legal(side).some(a=>moveKey(a)===moveKey(m)),'fixture legal');
   if(side===fixture.side)own.push({state,m});
   board.apply(side,m);side=swap(side);
  }
  for(const [i,{state,m}] of own.slice(-4).entries()){
   board.restore(state);const legal=board.legal(fixture.side);
   const selected=auditLoss(board,state,fixture.side,m,4,6000);
   let witness=null,checked=0,unknown=0;
   if(selected.status==='forcedLoss'){
    for(const alt of legal){
     if(moveKey(alt)===moveKey(m))continue;
     checked++;const test=auditLoss(board,state,fixture.side,alt,4,6000);
     if(test.status==='unknown')unknown++;
     if(test.status==='notForcedWithinHorizon'){witness=alt;break}
    }
   }
   assert.ok(same(board.snapshot(),state),'audit restores board');
   console.log(JSON.stringify({job:fixture.job,ownTurn:own.length-Math.min(4,own.length)+i+1,score:state.score,legal:legal.length,selectedMove:m,selected,checked,unknown,witness}));
  }
 }
}


function verifyPartialSafety(){
 const get=h=>new Function(h.slice(h.indexOf('function adversarialSearch'),h.indexOf('function createMissionSearchMemory'))+'\nreturn adversarialSearch')();
 const root={id:'root',v:0},kids={root:[{id:'A',v:100},{id:'B',v:80},{id:'C',v:0}],A:[{id:'A1',v:-100001,terminal:true}],B:[{id:'B1',v:10}],C:[{id:'C1',v:20},{id:'C2',v:30},{id:'C3',v:40}]};
 const api={evaluate:s=>s.v,terminal:s=>!!s.terminal,children:s=>(kids[s.id]||[]).map(c=>({id:c.id,move:c.id,state:c})),key:s=>s.id};
 const old=get(html),watch=get(withPartialSafety(html));
 const a=old(root,2,api,{budget:13}),b=watch(root,2,api,{budget:13});
 assert.equal(a.move,'A');assert.equal(b.move,'B');assert.equal(b.partialSafetyDepth,2);assert.equal(a.nodes,b.nodes);assert.equal(b.completedDepth,1);
 assert.equal(watch(root,2,api,{budget:10}).move,'A'); // no completed alternative
 const fullA=old(root,2,api,{budget:100}),fullB=watch(root,2,api,{budget:100});
 assert.equal(fullA.move,fullB.move);assert.equal(fullB.partialSafetyDepth,0);
 kids.A[0]={id:'A1',v:-20};
 const noProof=watch(root,2,api,{budget:13});assert.equal(noProof.move,'A');assert.equal(noProof.partialSafetyDepth,0);
 console.log('partial-safety synthetic regression passed');
}
verifyPartialSafety();

function verifyLazyLeaf(){
 const get=h=>new Function(h.slice(h.indexOf('function adversarialSearch'),h.indexOf('function createMissionSearchMemory'))+'\nreturn adversarialSearch')();
 const normal=get(withPartialSafety(html)),lazy=get(withLazyLeaf(withPartialSafety(html)));
 // Compare against exhaustive minimax on deterministic varied trees.
 // No transpositions; terminal nodes and uneven branches are included.
 let seed=90210,saved=0;
 const rnd=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n};
 for(let trial=0;trial<24;trial++){
  const root={id:'r',v:0},children=new Map();
  const grow=(s,d)=>{if(!d||s.terminal)return;const list=Array.from({length:2+rnd(4)},(_,i)=>({id:s.id+'.'+i,v:rnd(401)-200,terminal:false}));
   for(const c of list){if(rnd(11)===0){c.terminal=true;c.v=rnd(2)?100010:-100010}else grow(c,d-1)}children.set(s.id,list)};
  grow(root,4);
  const api={evaluate:s=>s.v,terminal:s=>s.terminal===true,children:s=>(children.get(s.id)||[]).map(c=>({id:c.id,move:c.id,state:c})),key:s=>s.id};
  const brute=(s,d,max)=>!d||s.terminal||!children.has(s.id)?s.v:(max?Math.max:Math.min)(...children.get(s.id).map(c=>brute(c,d-1,!max)));
  const a=normal(root,4,api,{budget:100000}),b=lazy(root,4,api,{budget:100000});
  for(const result of [a,b]){assert.equal(result.score,brute(root,result.completedDepth,true));assert.equal(brute(children.get(root.id).find(c=>c.id===result.move),result.completedDepth-1,false),result.score)}
  assert.equal(a.score,b.score);assert.ok(b.nodes<=a.nodes);saved+=a.nodes-b.nodes;
 }
 assert.ok(saved>0);console.log(JSON.stringify({lazyLeafRegression:24,savedEvaluations:saved}));
}
verifyLazyLeaf();



function verifyLossCases(){
 for(const fixture of fixtures.filter(f=>[146273720221,146273720414].includes(f.job))){
  const board=make(policies.safeNet,180000);let turn='white';
  for(const m of [{i:32,j:22,kind:'move'},{i:1,j:10,kind:'move'},{i:27,j:19,kind:'move'},{i:7,j:12,k:15,kind:'accelerate'}]){
   assert.ok(board.legal(turn).some(a=>moveKey(a)===moveKey(m)));assert.equal(board.apply(turn,m),null);turn=swap(turn);
  }
  const own=[];
  for(const z of fixture.trace){assert.ok(board.legal(z.side).some(a=>moveKey(a)===moveKey(z.m)));if(z.side===fixture.side)own.push({state:board.snapshot(),m:z.m});board.apply(z.side,z.m)}
  const first=fixture.job===146273720221,e=own.at(first?-2:-3),horizon=first?4:6;
  const old=auditLoss(board,e.state,fixture.side,e.m,horizon,30000);
  assert.equal(old.status,'forcedLoss');
  const alt=first?{j:15,kind:'deploy'}:{i:20,j:20,kind:'transform',form:2};
  board.restore(e.state);assert.ok(board.legal(fixture.side).some(a=>moveKey(a)===moveKey(alt)));
  assert.equal(auditLoss(board,e.state,fixture.side,alt,horizon,30000).status,'notForcedWithinHorizon');
  if(first){
   for(const name of ['safeNet','safeWatch','safeRead','safeLeaf','safeStream']){
    const bot=make(policies[name],180000);bot.restore(e.state);const result=bot.choose(fixture.side,5,own.length-1+2),move=mirrorMove(result.move);
    assert.ok(same(bot.snapshot(),e.state));board.restore(e.state);assert.ok(board.legal(fixture.side).some(a=>moveKey(a)===moveKey(move)));
    const proof=auditLoss(board,e.state,fixture.side,move,4,30000);
    if(name==='safeNet')assert.equal(proof.status,'forcedLoss');
    if(name==='safeWatch')assert.equal(proof.status,'notForcedWithinHorizon');
    console.log(JSON.stringify({regression:fixture.job,policy:name,result,move,proof}));
   }
  }
  console.log(JSON.stringify({regression:fixture.job,horizon,old,alt}));
 }
}


function verifyStream(){
 const starts=JSON.parse(JSON.stringify({"flank":[{"i":27,"j":15,"kind":"move"},{"i":7,"j":12,"kind":"move"},{"i":15,"j":25,"kind":"merge"},{"i":12,"j":22,"k":16,"kind":"accelerate"},{"i":31,"j":27,"kind":"move"},{"i":16,"j":23,"k":19,"kind":"accelerate"},{"i":29,"j":24,"kind":"move"},{"i":19,"j":13,"k":7,"kind":"accelerate"}],"contact":[{"i":27,"j":15,"kind":"move"},{"i":7,"j":12,"kind":"move"},{"i":15,"j":25,"kind":"merge"},{"i":2,"j":11,"kind":"move"},{"i":33,"j":23,"kind":"move"},{"i":12,"j":6,"kind":"merge"},{"i":31,"j":27,"kind":"move"},{"i":11,"j":16,"kind":"move"},{"i":25,"j":30,"kind":"merge"},{"i":16,"j":25,"kind":"shoot"},{"i":27,"j":22,"kind":"move"},{"i":1,"j":11,"kind":"move"}]}));
 const name=process.env.LAB_OPENING||'contact',seq=starts[name];
 const side=process.env.LAB_SIDE||'white',depth=Number(process.env.LAB_DEPTH||4);
 const board=make(policies.safeLeaf,180000);let turn='white';
 for(const m of seq){assert.ok(board.legal(turn).some(a=>moveKey(a)===moveKey(m)));assert.equal(board.apply(turn,m),null);turn=swap(turn)}
 const state=board.snapshot(),legal=board.legal(side),results=[];
 for(const policy of ['safeLeaf','safeStream']){
  const bot=make(policies[policy],180000);bot.restore(state);const before=bot.generated(),t=performance.now(),v=bot.choose(side,depth,seq.length/2+1),ms=performance.now()-t;
  const move=side==='white'?mirrorMove(v.move):v.move;assert.ok(legal.some(a=>moveKey(a)===moveKey(move)));assert.ok(same(bot.snapshot(),state));
  results.push({policy,result:v,move,generated:bot.generated()-before,ms});
 }
 assert.ok(same(results[0].result,results[1].result));assert.ok(results[1].generated<=results[0].generated);
 console.log(JSON.stringify({streamEquivalence:true,name,side,depth,results}));
}


function verifyBudgetSafety(){
 const fixture=fixtures.find(f=>f.job===146273720221),board=make(policies.safeStream,180000);let turn='white';
 for(const m of [{i:32,j:22,kind:'move'},{i:1,j:10,kind:'move'},{i:27,j:19,kind:'move'},{i:7,j:12,k:15,kind:'accelerate'}]){assert.ok(board.legal(turn).some(a=>moveKey(a)===moveKey(m)));assert.equal(board.apply(turn,m),null);turn=swap(turn)}
 const own=[];
 for(const z of fixture.trace){assert.ok(board.legal(z.side).some(a=>moveKey(a)===moveKey(z.m)));if(z.side===fixture.side)own.push({state:board.snapshot(),m:z.m});board.apply(z.side,z.m)}
 const e=own.at(-2);
 for(const budget of [90000,120000,180000]){
  const bot=make(policies.safeStream,budget);bot.restore(e.state);const start=performance.now(),result=bot.choose(fixture.side,5,own.length-1+2),ms=performance.now()-start,move=mirrorMove(result.move);
  assert.ok(same(bot.snapshot(),e.state));board.restore(e.state);assert.ok(board.legal(fixture.side).some(a=>moveKey(a)===moveKey(move)));
  const proof=auditLoss(board,e.state,fixture.side,move,4,30000);
  console.log(JSON.stringify({budgetSafety:budget,result,move,proof,ms}));
 }
}


function verifyFocus(){
 const fixture=fixtures.find(f=>f.job===146273720414),board=make(policies.safeStream,180000);let turn='white';
 for(const m of [{i:32,j:22,kind:'move'},{i:1,j:10,kind:'move'},{i:27,j:19,kind:'move'},{i:7,j:12,k:15,kind:'accelerate'}]){assert.ok(board.legal(turn).some(a=>moveKey(a)===moveKey(m)));assert.equal(board.apply(turn,m),null);turn=swap(turn)}
 const own=[];
 for(const z of fixture.trace){assert.ok(board.legal(z.side).some(a=>moveKey(a)===moveKey(z.m)));if(z.side===fixture.side)own.push({state:board.snapshot(),m:z.m});board.apply(z.side,z.m)}
 const e=own.at(-3),budget=120000;
 for(const name of ['safeStream','safeFocus']){
  const bot=make(policies[name],budget);bot.restore(e.state);const start=performance.now(),result=bot.choose(fixture.side,5,own.length-2+2),ms=performance.now()-start,move=mirrorMove(result.move);
  assert.ok(same(bot.snapshot(),e.state));board.restore(e.state);const legal=board.legal(fixture.side);assert.ok(legal.some(a=>moveKey(a)===moveKey(move)));
  assert.equal(result.target,name==='safeFocus'?6:5);assert.ok(result.nodes<=budget+1);
  const proof=auditLoss(board,e.state,fixture.side,move,6,180000);
  console.log(JSON.stringify({focus:name,result,move,legal:legal.length,proof,ms}));
 }
 const fresh=make(policies.safeFocus,90000),state=fresh.snapshot(),result=fresh.choose('black',5,1);
 assert.equal(result.target,5);assert.ok(result.nodes<=90001);assert.ok(same(fresh.snapshot(),state));
 console.log(JSON.stringify({focusInitial:true,result}));
}


const earlyFixture={"job":146293094880,"opening":[{"i":27,"j":15,"kind":"move"},{"i":7,"j":12,"kind":"move"},{"i":15,"j":25,"kind":"merge"},{"i":12,"j":22,"k":16,"kind":"accelerate"},{"i":31,"j":27,"kind":"move"},{"i":16,"j":23,"k":19,"kind":"accelerate"},{"i":29,"j":24,"kind":"move"},{"i":19,"j":13,"k":7,"kind":"accelerate"}],"trace":[{"side":"white","m":{"i":27,"j":18,"kind":"move"}},{"side":"black","m":{"i":7,"j":17,"k":11,"kind":"accelerate"}},{"side":"white","m":{"i":18,"j":9,"kind":"melee"}},{"side":"black","m":{"i":8,"j":9,"kind":"melee"}},{"side":"white","m":{"i":32,"j":22,"kind":"move"}},{"side":"black","m":{"i":11,"j":18,"kind":"move"}},{"side":"white","m":{"j":17,"kind":"deploy"}},{"side":"black","m":{"i":18,"j":14,"kind":"move"}},{"side":"white","m":{"i":30,"j":18,"n":0,"kind":"whiteCoreRevive"}},{"side":"black","m":{"i":9,"j":14,"kind":"merge"}},{"side":"white","m":{"i":18,"j":14,"kind":"shoot"}},{"side":"black","m":{"i":2,"j":7,"kind":"move"}},{"side":"white","m":{"i":18,"j":9,"kind":"move"}},{"side":"black","m":{"i":14,"j":17,"kind":"shoot"}},{"side":"white","m":{"i":9,"j":14,"kind":"shoot"}},{"side":"black","m":{"i":4,"j":16,"n":0,"kind":"coreRevive"}},{"side":"white","m":{"i":25,"j":20,"kind":"move"}},{"side":"black","m":{"i":16,"j":21,"k":32,"kind":"accelerate"}},{"side":"white","m":{"i":33,"j":22,"kind":"merge"}},{"side":"black","m":{"i":32,"j":34,"kind":"melee"}}]};
function verifyEarlyLoss(){
 const board=make(policies.safeStream,120000);let turn='white';
 for(const m of earlyFixture.opening){assert.ok(board.legal(turn).some(a=>moveKey(a)===moveKey(m)));assert.equal(board.apply(turn,m),null);turn=swap(turn)}
 const own=[];
 for(const z of earlyFixture.trace){assert.equal(z.side,turn);assert.ok(board.legal(turn).some(a=>moveKey(a)===moveKey(z.m)));if(turn==='white')own.push({state:board.snapshot(),m:z.m});board.apply(turn,z.m);turn=swap(turn)}
 const e=own.at(-3),later=own.at(-2);board.restore(e.state);const legal=board.legal('white');
 assert.equal(legal.length,51);assert.equal(e.state.score.white,0);assert.equal(e.state.score.black,1.5);
 if(process.env.LAB_EARLY_GROUP==='regression'){
  const selected=auditLoss(board,e.state,'white',e.m,6,180000);assert.equal(selected.status,'forcedLoss');
  board.restore(later.state);const next=board.legal('white');assert.equal(next.length,46);
  for(const m of next)assert.equal(auditLoss(board,later.state,'white',m,4,12000).status,'forcedLoss');
  console.log(JSON.stringify({earlyRegression:true,selected,allLaterForced:next.length}));return;
 }
 const shard=Number(process.env.LAB_EARLY_GROUP),limit=180000;assert.ok(Number.isInteger(shard)&&shard>=0&&shard<7);
 const unresolved=[0,2,5,9,10,11,12,13,14,15,16,19,20,25,26,27,28,30,31,32,38,40,41,42,43,44,45,48],prior=new Map([[24,"forcedLoss"],[29,"notForcedWithinHorizon"],[8,"notForcedWithinHorizon"],[17,"notForcedWithinHorizon"],[18,"notForcedWithinHorizon"],[21,"forcedLoss"],[22,"forcedLoss"],[23,"forcedLoss"],[33,"forcedLoss"],[34,"forcedLoss"],[35,"forcedLoss"],[36,"forcedLoss"],[37,"forcedLoss"],[39,"forcedLoss"],[1,"forcedLoss"],[3,"forcedLoss"],[4,"forcedLoss"],[6,"forcedLoss"],[7,"forcedLoss"],[49,"notForcedWithinHorizon"],[50,"notForcedWithinHorizon"],[46,"notForcedWithinHorizon"],[47,"forcedLoss"]]);
 if(process.env.LAB_ORDERED==='1'){
  const indexes=[...unresolved,7,8,17,49];
  for(const i of indexes.slice(shard*5,shard*5+5)){const proof=auditLossOrdered(board,e.state,'white',legal[i],6,limit);assert.ok(same(board.snapshot(),e.state));if(prior.has(i)&&proof.status!=='unknown')assert.equal(proof.status,prior.get(i));console.log(JSON.stringify({orderedCandidate:i,move:legal[i],proof,prior:prior.get(i)||'unknown'}));}return;
 }
 for(const [i,m] of legal.entries()){if(Math.floor(i/8)!==shard)continue;const proof=auditLoss(board,e.state,'white',m,6,limit);assert.ok(same(board.snapshot(),e.state));console.log(JSON.stringify({earlyCandidate:i,move:m,proof}));}
}


function verifySelectionAudit(){
 const board=make(policies.safeVerify,90000);let turn='white';
 for(const m of earlyFixture.opening){assert.ok(board.legal(turn).some(a=>moveKey(a)===moveKey(m)));assert.equal(board.apply(turn,m),null);turn=swap(turn)}
 const own=[];
 for(const z of earlyFixture.trace){assert.equal(z.side,turn);assert.ok(board.legal(turn).some(a=>moveKey(a)===moveKey(z.m)));if(turn==='white')own.push({state:board.snapshot(),m:z.m});board.apply(turn,z.m);turn=swap(turn)}
 const e=own.at(-3);board.restore(e.state);const t=performance.now(),r=board.choose('white',5,12),selected=mirrorMove(r.move),searchMs=performance.now()-t;
 assert.ok(same(board.snapshot(),e.state));const t2=performance.now(),v=verifySelected(board,e.state,'white',selected),auditMs=performance.now()-t2;
 assert.equal(v.changed,true);assert.equal(v.old,'forcedLoss');assert.equal(v.alternate,'notForcedWithinHorizon');assert.ok(v.work<=120000);assert.ok(same(board.snapshot(),e.state));assert.ok(board.legal('white').some(a=>moveKey(a)===moveKey(v.move)));
 const limited=verifySelected(board,e.state,'white',selected,100);assert.equal(limited.changed,false);assert.ok(same(limited.move,selected));assert.ok(same(board.snapshot(),e.state));
 const unchanged=verifySelected(board,e.state,'white',v.move);assert.equal(unchanged.trigger,false);
 console.log(JSON.stringify({verifySelection:true,r,v,searchMs,auditMs,limited,unchanged}));
}

if(process.env.LAB_VERIFY==='1')verifySelectionAudit();
else if(process.env.LAB_EARLY_GROUP!==undefined)verifyEarlyLoss();
else if(process.env.LAB_FOCUS==='1')verifyFocus();
else if(process.env.LAB_BUDGET_SAFETY==='1')verifyBudgetSafety();
else if(process.env.LAB_STREAM==='1')verifyStream();
else if(process.env.LAB_REGRESSION==='1')verifyLossCases();
else if(process.env.LAB_AUDIT==='1')runAudit();
else {
const depth=Number(process.env.LAB_DEPTH||2),budget=Number(process.env.LAB_BUDGET||12000),cap=Number(process.env.LAB_PLIES||70);
const pair=(process.env.LAB_PAIR||'base:advance').split(':');
assert.ok(pair.every(x=>policies[x]));assert.ok(depth>=2&&depth<=5);
const games=[];
const extraOpenings={"flank":[{"i":27,"j":15,"kind":"move"},{"i":7,"j":12,"kind":"move"},{"i":15,"j":25,"kind":"merge"},{"i":12,"j":22,"k":16,"kind":"accelerate"},{"i":31,"j":27,"kind":"move"},{"i":16,"j":23,"k":19,"kind":"accelerate"},{"i":29,"j":24,"kind":"move"},{"i":19,"j":13,"k":7,"kind":"accelerate"}],"contact":[{"i":27,"j":15,"kind":"move"},{"i":7,"j":12,"kind":"move"},{"i":15,"j":25,"kind":"merge"},{"i":2,"j":11,"kind":"move"},{"i":33,"j":23,"kind":"move"},{"i":12,"j":6,"kind":"merge"},{"i":31,"j":27,"kind":"move"},{"i":11,"j":16,"kind":"move"},{"i":25,"j":30,"kind":"merge"},{"i":16,"j":25,"kind":"shoot"},{"i":27,"j":22,"kind":"move"},{"i":1,"j":11,"kind":"move"}]};
const legs=process.env.LAB_LEG==='1'?[pair]:process.env.LAB_LEG==='2'?[[pair[1],pair[0]]]:[pair,[pair[1],pair[0]]];
for(const [white,black] of legs){
 const budgetFor=policy=>(policy==='safeStream'||policy==='safeFocus')?Number(process.env.LAB_STREAM_BUDGET||budget):budget;
 const bots={white:make(policies[white],budgetFor(white)),black:make(policies[black],budgetFor(black))},board=bots.black;
 let side='white',winner=null,plies=0,reason='cap',maxMs=0,minDepth=depth,partialSafetyUses=0,depthSum=0,nodesSum=0,depthHistogram={};
 const seen=new Map(),trace=[];
 const opening=process.env.LAB_OPENING||'initial';
 const stats={white:{exposedTurns:0,exposureSum:0,majorLosses:0,controlSum:0},black:{exposedTurns:0,exposureSum:0,majorLosses:0,controlSum:0}};
 let openingPlies=0;
 if(opening==='central'||extraOpenings[opening]){
  const seq=extraOpenings[opening]??[{i:32,j:22,kind:'move'},{i:1,j:10,kind:'move'},{i:27,j:19,kind:'move'},{i:7,j:12,k:15,kind:'accelerate'}];
  openingPlies=seq.length;
  for(const m of seq){assert.ok(board.legal(side).some(a=>moveKey(a)===moveKey(m)));assert.equal(board.apply(side,m),null);side=swap(side)}
 }else assert.equal(opening,'initial');
 for(;plies<cap;plies++){
  const state=board.snapshot(),key=JSON.stringify(state)+'|'+side;
  seen.set(key,(seen.get(key)||0)+1);if(seen.get(key)>=3){reason='repeat';break}
  const legal=board.legal(side);if(!legal.length){reason='no_legal';break}
  const bot=bots[side];bot.restore(state);
  const start=performance.now(),generatedBefore=bot.generated(),r=bot.choose(side,depth,Math.floor(plies/2)+1+openingPlies/2);
 const original=side==='white'?mirrorMove(r.move):r.move;
 const verified=({white,black})[side]==='safeVerify'?verifySelected(bot,state,side,original):{move:original,work:0,trigger:false,changed:false};
 const elapsed=performance.now()-start;
  depthSum+=r.completedDepth;nodesSum+=r.nodes;depthHistogram[r.completedDepth]=(depthHistogram[r.completedDepth]||0)+1;partialSafetyUses+=Number(!!r.partialSafetyDepth);maxMs=Math.max(maxMs,performance.now()-start);minDepth=Math.min(minDepth,r.completedDepth);
  assert.ok(same(bot.snapshot(),state),'search must restore board');
  const m=verified.move;
  assert.ok(m&&legal.some(a=>moveKey(a)===moveKey(m)),'illegal move '+JSON.stringify({side,m,legal}));
  winner=board.apply(side,m);
  const after=board.snapshot(),diag=board.diagnostics(),foe=swap(side);
  const alive=(state,s)=>state.cells.flat().filter(p=>p.side===s&&!['soldier','core_2'].includes(p.k)).length;
  stats[foe].majorLosses+=Math.max(0,alive(state,foe)-alive(after,foe));
  stats[side].exposedTurns+=Number(diag[side].exposed>0);
  stats[side].exposureSum+=diag[side].exposed;
  stats[side].controlSum+=diag[side].controlled;
  trace.push({side,m,score:after.score,depth:r.completedDepth,target:r.target,partialSafetyDepth:r.partialSafetyDepth||0,ms:Math.round(elapsed),nodes:r.nodes,generated:bot.generated()-generatedBefore,audit:verified});
  if(winner){reason='crown';plies++;break}side=swap(side);
 }
 const record={white,black,opening,budgets:{white:budgetFor(white),black:budgetFor(black)},stats,winner,winningPolicy:winner?({white,black})[winner]:null,reason,plies,score:board.snapshot().score,maxMs:Math.round(maxMs),minDepth,partialSafetyUses,depthSum,nodesSum,depthHistogram};
 games.push(record);console.log(JSON.stringify({game:record,trace}));
}
console.log(JSON.stringify({summary:true,pair,depth,budget,games}));

}
