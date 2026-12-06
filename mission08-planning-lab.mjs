import {withMissionGrowth} from './mission-growth-client.mjs';
import {generateMissionReplay} from './mission-replay-generator.mjs';
import {goldenCandidates,proveCrownGain} from './mission08-planning.mjs';
// QA only. Use the exact published game rules, without browser/network effects.
function element(){return {children:[],hidden:false,paused:true,textContent:'',style:{setProperty(){}},classList:{add(){},remove(){},contains(){return false},toggle(){}},append(...x){this.children.push(...x)},prepend(...x){this.children.unshift(...x)},replaceChildren(...x){this.children=x},setAttribute(){},removeAttribute(){},addEventListener(){},querySelectorAll(){return []},querySelector(){return null},remove(){},pause(){},load(){},play(){return Promise.resolve()}}}
export function makePlanningLab(html){
 let code=generateMissionReplay(withMissionGrowth(html,'mission08'),'mission08');
 const probe=`lab:{
 snapshot:()=>tacticalSnapshot(),
 restore:s=>tacticalRestore(s),
 map:s=>{const saved=tacticalSnapshot();try{tacticalRestore(s);return tacticalMap()}finally{tacticalRestore(saved)}},
 legal:(s,side)=>{const saved=tacticalSnapshot(),prev=turn;try{tacticalRestore(s);turn=side;return side==='black'?cpuCandidates():tacticalReplies()}finally{tacticalRestore(saved);turn=prev}},
 step:(s,side,m)=>{const saved=tacticalSnapshot(),prev=turn;try{tacticalRestore(s);turn=side;(side==='black'?cpuApply:tacticalApply)(m);return tacticalSnapshot()}finally{tacticalRestore(saved);turn=prev}},
 project:(s,piece,at,lv,form,placement)=>{const saved=tacticalSnapshot();try{
 tacticalRestore(s);const p={...top(piece.i),lv,form};
 if(at===piece.i){cells[at][cells[at].length-1]=p}
 else {cells[piece.i].pop();if(placement==='vacant')cells[at]=[];cells[at].push(p)}
 return [...ranges(at)].filter(([,e])=>e.active).map(([i])=>i)
 }finally{tacticalRestore(saved)}},
 baseline:(s,depth,r)=>{const saved=tacticalSnapshot(),prev=turn,prevRound=round;try{tacticalRestore(s);turn='black';round=r;return growthSearch(s,depth)}finally{tacticalRestore(saved);turn=prev;round=prevRound}}
 },`;
 const anchor='return {state:()=>({phase,turn,round,';
 if(code.split(anchor).length!==2)throw Error('missing replay anchor');
 code=code.replace(anchor,'return {'+probe+'state:()=>({phase,turn,round,');
 const fn=new Function('return '+code.slice(code.indexOf('export function ')+7).replace(/;\s*$/,''))();
 const els=new Map(),document={body:element(),getElementById(id){if(!els.has(id))els.set(id,element());return els.get(id)},createElement:element,createTextNode(s){return {textContent:s}},querySelectorAll(){return []}};
 const window={localStorage:{getItem(){return null},setItem(){}},ZaamdBattleSound:{unlock(){},isEnabled(){return false},play(){}},addEventListener(){}};
 const engine=fn({document,window,setTimeout:()=>1,clearTimeout(){},clearInterval(){},confirm:()=>true,chargeWork(){}}).lab;
 let mapState=null,map=null;
 const mapOf=s=>{if(mapState!==s){map=engine.map(s);mapState=s}return map};
 const foe=s=>s==='white'?'black':'white',major=p=>p&&p.k!=='soldier'&&p.k!=='core_2';
 const board=s=>JSON.parse(s).cells;
 const api={
 key:s=>s,score:s=>JSON.parse(s).score,
 winner:s=>{const x=JSON.parse(s).score;return x.white>=3?'white':x.black>=3?'black':null},
 pieces:(s,side)=>board(s).flatMap((a,i)=>major(a.at(-1))&&a.at(-1).side===side?[{...a.at(-1),i}]:[]),
 cores:(s,side)=>board(s).flatMap((a,i)=>a.some(p=>p.k==='core_2'&&p.side===side)?[i]:[]),
 destinations:(s,p)=>board(s).flatMap((a,i)=>i===p.i||!a.length||a.at(-1).side===p.side?[i]:[]),
 placements:(s,p,i)=>i===p.i?['current']:board(s)[i].length===1?['vacant','merge']:['vacant'],
 project:engine.project,
 distance:(s,p,i)=>Math.max(Math.abs(p.i%5-i%5),Math.abs(Math.floor(p.i/5)-Math.floor(i/5))),
 occupant:(s,i,p)=>i===p.i?'self':board(s)[i].length?'friendly':'empty',
 threats:(s,i,side)=>mapOf(s)[foe(side)].filter(a=>a.range.has(i)).length,
 enablers:(s,p,i)=>{const m=mapOf(s),threats=m[foe(p.side)].filter(a=>a.range.has(i));return m[p.side].filter(a=>a.i!==p.i&&major(a.p)&&threats.some(t=>a.range.has(t.i))).map(a=>a.i)},
 immediate:(s,p,cores)=>{const c=board(s);return [...new Set(engine.legal(s,p.side).filter(m=>m.i===p.i&&['shoot','melee','burst'].includes(m.kind)&&cores.includes(m.j)&&c[m.j].length===1).map(m=>m.j))]},
 *children(s,side,hints=[]){
  // Prioritize direct crown captures only for search ordering; never omit
  // an opponent reply. All actual legal moves remain in the iterator.
  const c=board(s),moves=engine.legal(s,side);
  const rank=m=>{const p=c[m.j]?.at(-1);return Number(p?.side===foe(side)&&['core_2','king','knight','emperor'].includes(p.k)&&['shoot','melee','burst'].includes(m.kind))};
  const hint=m=>{
   const landing=m.kind==='accelerate'?(m.k??m.j):m.j;
   const moving=['move','merge','melee','suppress','accelerate'].includes(m.kind);
   let n=0;
   for(const h of hints){
    const weight=1/(1+h.extra+h.distance+h.threats);
    if(moving&&landing===h.at&&m.i===h.from)n=Math.max(n,3*weight);
    // A different piece may occupy the goal temporarily, attack a blocker,
    // or vacate it for the eventual attacker. These are ordering hints only.
    if(moving&&landing===h.at&&m.i!==h.from)n=Math.max(n,weight);
    if(h.occupant==='friendly'&&m.i===h.at&&moving&&landing!==h.at)n=Math.max(n,weight);
    if(h.enablers.includes(m.i)&&['shoot','melee','suppress','burst'].includes(m.kind)&&mapOf(s)[foe(side)].some(t=>t.i===m.j&&t.range.has(h.at)))n=Math.max(n,2*weight);
   }
   return n;
  };
  moves.sort((a,b)=>rank(b)-rank(a)||hint(b)-hint(a));
  for(const move of moves)yield {move,state:engine.step(s,side,move)};
 }
 };
 const plan=(s,side,opts)=>{
  const candidates=goldenCandidates(api,s,side);
  const ordered={...api,children:(state,turn)=>api.children(state,turn,state===s&&turn===side?candidates:[])};
  return {candidates,proof:proveCrownGain(ordered,s,side,opts)};
 };
 return {engine,api,plan,candidates:(s,side)=>goldenCandidates(api,s,side),
 prove:(s,side,opts)=>proveCrownGain(api,s,side,opts),
 chooseBlack:(s,depth,round,opts)=>{
  const base=engine.baseline(s,depth,round);
  const {proof,candidates}=plan(s,'black',opts);
  // Preserve a baseline forced match win, and never replace with an
  // unproved candidate. This is a first-stage bounded tactical planner.
  return {move:proof.status==='proved'&&proof.move&&!(base.score>=99000)?proof.move:base.move,proof,base,candidates};
 }};
}
