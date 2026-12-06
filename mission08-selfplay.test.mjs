// Offline evolutionary screening using the actual Mission 08 browser rules.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {withMissionGrowth} from './mission-growth-client.mjs';
import {generateMissionReplay} from './mission-replay-generator.mjs';
const raw=readFileSync(new URL('./mission08.html',import.meta.url),'utf8');
const html=withMissionGrowth(raw,'mission08');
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
const policies={safeNet:[7,5,60,100,35,0,0],contain:[7,5,60,100,35,12,10],base:[0,0,0,0],advance:[18,9,0,0],balanced:[12,8,32,55],crown:[7,5,60,100],crownAdvance:[14,10,60,100],crownAttack:[7,5,90,75],crownGuard:[7,5,45,140]};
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
 let h=html;
 if(weights.some(Boolean))h=h.replace(baseLine,()=>{
 const extension=weights.slice(4).some(Boolean)?survivalFeatures:'';
 const add=extension?'+survivalFeatures(map).reduce((sum,v,i)=>sum+v*'+JSON.stringify(weights.slice(4))+'[i],0)':'';
 return extra+extension+baseLine.slice(0,-1)+'+labFeatures(map).reduce((sum,v,i)=>sum+v*'+JSON.stringify(weights)+'[i],0)'+add+';';
 });
 if(budget!==180000)h=h.replace('target===4?70000:180000','target===4?70000:'+budget);
 let code=generateMissionReplay(h,'mission08');
 const probe=`lab:{
 snapshot:()=>JSON.parse(tacticalSnapshot()),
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
 return fn({document,window,setTimeout:()=>1,clearTimeout(){},clearInterval(){},confirm:()=>true,chargeWork(){}}).lab;
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const moveKey=m=>Object.keys(m).sort().map(k=>k+':'+m[k]).join('|');
const depth=Number(process.env.LAB_DEPTH||2),budget=Number(process.env.LAB_BUDGET||12000),cap=Number(process.env.LAB_PLIES||70);
const pair=(process.env.LAB_PAIR||'base:advance').split(':');
assert.ok(pair.every(x=>policies[x]));assert.ok(depth>=2&&depth<=5);
const games=[];
const legs=process.env.LAB_LEG==='1'?[pair]:process.env.LAB_LEG==='2'?[[pair[1],pair[0]]]:[pair,[pair[1],pair[0]]];
for(const [white,black] of legs){
 const bots={white:make(policies[white],budget),black:make(policies[black],budget)},board=bots.black;
 let side='white',winner=null,plies=0,reason='cap',maxMs=0,minDepth=depth;
 const seen=new Map(),trace=[];
 const opening=process.env.LAB_OPENING||'initial';
 const stats={white:{exposedTurns:0,exposureSum:0,majorLosses:0,controlSum:0},black:{exposedTurns:0,exposureSum:0,majorLosses:0,controlSum:0}};
 if(opening==='central'){
  const seq=[{i:32,j:22,kind:'move'},{i:1,j:10,kind:'move'},{i:27,j:19,kind:'move'},{i:7,j:12,k:15,kind:'accelerate'}];
  for(const m of seq){assert.ok(board.legal(side).some(a=>moveKey(a)===moveKey(m)));assert.equal(board.apply(side,m),null);side=swap(side)}
 }else assert.equal(opening,'initial');
 for(;plies<cap;plies++){
  const state=board.snapshot(),key=JSON.stringify(state)+'|'+side;
  seen.set(key,(seen.get(key)||0)+1);if(seen.get(key)>=3){reason='repeat';break}
  const legal=board.legal(side);if(!legal.length){reason='no_legal';break}
  const bot=bots[side];bot.restore(state);
  const start=performance.now(),r=bot.choose(side,depth,Math.floor(plies/2)+1+(opening==='central'?2:0));
  maxMs=Math.max(maxMs,performance.now()-start);minDepth=Math.min(minDepth,r.completedDepth);
  assert.ok(same(bot.snapshot(),state),'search must restore board');
  const m=side==='white'?mirrorMove(r.move):r.move;
  assert.ok(m&&legal.some(a=>moveKey(a)===moveKey(m)),'illegal move '+JSON.stringify({side,m,legal}));
  winner=board.apply(side,m);
  const after=board.snapshot(),diag=board.diagnostics(),foe=swap(side);
  const alive=(state,s)=>state.cells.flat().filter(p=>p.side===s&&!['soldier','core_2'].includes(p.k)).length;
  stats[foe].majorLosses+=Math.max(0,alive(state,foe)-alive(after,foe));
  stats[side].exposedTurns+=Number(diag[side].exposed>0);
  stats[side].exposureSum+=diag[side].exposed;
  stats[side].controlSum+=diag[side].controlled;
  trace.push({side,m,score:after.score,depth:r.completedDepth});
  if(winner){reason='crown';plies++;break}side=swap(side);
 }
 const record={white,black,opening,stats,winner,winningPolicy:winner?({white,black})[winner]:null,reason,plies,score:board.snapshot().score,maxMs:Math.round(maxMs),minDepth};
 games.push(record);console.log(JSON.stringify({game:record,trace}));
}
console.log(JSON.stringify({summary:true,pair,depth,budget,games}));
