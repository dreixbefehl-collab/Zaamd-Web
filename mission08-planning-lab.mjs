import {withMissionGrowth} from './mission-growth-client.mjs';
import {generateMissionReplay} from './mission-replay-generator.mjs';
import {goldenCandidates,proveCrownGain,auditSacrifice,strategicRoles} from './mission08-planning.mjs';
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
 const initial=board(engine.snapshot());
 // Describe actual defender deployment, not a hardcoded preference for a
 // named piece or square. Front means toward the enemy's end of the board.
 const frontage=(s,i,side)=>{
  const c=board(s),enemy=foe(side),x=i%5,y=Math.floor(i/5);
  const at=[['front',x,y+(side==='white'?-1:1)],['left',x-1,y],['right',x+1,y]].filter(([,a,b])=>a>=0&&a<5&&b>=0&&b<7);
  return at.map(([relation,a,b])=>{
   const j=b*5+a,p=c[j].at(-1),original=initial[j].at(-1);
   return {relation,i:j,current:p?.k??null,side:p?.side??null,initial:original?.k??null,initialSide:original?.side??null,initialEnemySoldier:original?.side===enemy&&original.k==='soldier'};
  });
 };
 // Only inspect real legal defender moves. A soldier that can attack the
 // occupying major is a counter, regardless of whether it came from reserve.
 // A move putting a soldier in range is not itself a proof of successful defense.
 const soldierCounters=(s,at,attacker)=>{
  const enemy=foe(attacker),c=board(s),p=c[at].at(-1);
  if(!major(p)||p.side!==attacker)return [];
  const result=[];
  for(const move of engine.legal(s,enemy)){
   if(move.kind!=='deploy'&&c[move.i]?.at(-1)?.k!=='soldier')continue;
   const after=engine.step(s,enemy,move),next=board(after),q=next[at].at(-1);
   if(!q||q.side!==attacker||q.k!==p.k){result.push({move,kind:'direct',at});continue}
   const j=move.kind==='shoot'||move.kind==='destroy'?move.i:move.j;
   if(next[j]?.at(-1)?.k!=='soldier'||next[j].at(-1).side!==enemy)continue;
   if(mapOf(after)[enemy].some(a=>a.i===j&&a.range.has(at)))result.push({move,kind:'pressure',at:j});
  }
  return result;
 };
 const api={
 key:s=>s,score:s=>JSON.parse(s).score,
 active:(s,side,id)=>board(s).some(a=>{const p=a.at(-1);return major(p)&&p.side===side&&p.original+':'+p.k===id}),
 losses:(before,after,side)=>{
  const a=JSON.parse(before),b=JSON.parse(after);
  const count=(x,pred)=>x.cells.flat().filter(pred).length;
  const id=p=>p.original+':'+p.k;
  const active=x=>new Set(x.cells.map(a=>a.at(-1)).filter(p=>major(p)&&p.side===side).map(id));
  const alive=x=>new Set(x.cells.flat().filter(p=>major(p)&&p.side===side).map(id));
  const aActive=active(a),bActive=active(b),aAlive=alive(a),bAlive=alive(b);
  return {destroyed:[...aAlive].filter(k=>!bAlive.has(k)),disabled:[...aActive].filter(k=>bAlive.has(k)&&!bActive.has(k)),
   soldiers:Math.max(0,count(a,p=>p.side===side&&p.k==='soldier')-count(b,p=>p.side===side&&p.k==='soldier'))};
 },
 winner:s=>{const x=JSON.parse(s).score;return x.white>=3?'white':x.black>=3?'black':null},
 pieces:(s,side)=>board(s).flatMap((a,i)=>major(a.at(-1))&&a.at(-1).side===side?[{...a.at(-1),i}]:[]),
 cores:(s,side)=>board(s).flatMap((a,i)=>a.some(p=>p.k==='core_2'&&p.side===side)?[i]:[]),
 destinations:(s,p)=>board(s).flatMap((a,i)=>i===p.i||!a.length||a.at(-1).side===p.side?[i]:[]),
 placements:(s,p,i)=>i===p.i?['current']:board(s)[i].length===1?['vacant','merge']:['vacant'],
 project:engine.project,frontage,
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
    const weight=1/(1+h.extra+h.distance+h.threats+(h.soldierCounters?.length??0)*0.15);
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
  // Calculate counterplay for current and genuinely reachable positions.
  // More distant candidates retain only their geometric hypothesis.
  const legal=engine.legal(s,side),arrivals=new Map();
  for(const h of candidates){
   if(h.placement==='current'){h.soldierCounters=soldierCounters(s,h.at,side);continue}
   if(!h.currentLevelRange)continue;
   const m=legal.find(m=>m.i===h.from&&['move','merge','accelerate'].includes(m.kind)&&(m.kind==='accelerate'?(m.k??m.j):m.j)===h.at&&(h.placement==='merge')===(m.kind==='merge'));
   if(!m)continue;
   const id=JSON.stringify(m);if(!arrivals.has(id))arrivals.set(id,engine.step(s,side,m));
   const next=arrivals.get(id),p=board(next)[h.at].at(-1);
   if(p?.side===side&&p.k===h.k)h.soldierCounters=soldierCounters(next,h.at,side);
  }
  const ordered={...api,children:(state,turn)=>api.children(state,turn,state===s&&turn===side?candidates:[])};
  return {candidates,proof:proveCrownGain(ordered,s,side,opts)};
 };
 return {engine,api,plan,soldierCounters,audit:(s,side,move,opts)=>auditSacrifice(api,s,side,move,opts),candidates:(s,side)=>goldenCandidates(api,s,side),
 prove:(s,side,opts)=>proveCrownGain(api,s,side,opts),
 chooseBlack:(s,depth,round,opts)=>{
  const base=engine.baseline(s,depth,round);
  const candidates=goldenCandidates(api,s,'black');
  const roles=strategicRoles(api,s,'black',candidates);
  const protectedOpts={...opts,retain:roles.retain};
  const {proof}=plan(s,'black',protectedOpts);
  // Preserve a baseline forced match win, and never replace with an
  // unproved candidate. This is a first-stage bounded tactical planner.
  let move=base.move,audit=null,alternative=null;
  if(proof.status==='proved'&&proof.move&&!(base.score>=99000)){
   audit=auditSacrifice(api,s,'black',proof.move,protectedOpts);
   if(audit.status==='proved'){
    if(base.move&&JSON.stringify(base.move)!==JSON.stringify(proof.move))alternative=auditSacrifice(api,s,'black',base.move,protectedOpts);
    // If the ordinary choice can force the same goal, do not override it
    // merely to introduce a sacrifice. Otherwise use the verified move.
    if(alternative?.status!=='proved')move=proof.move;
   }
  }
  return {move,proof,base,candidates,audit,alternative,roles};
 }};
}
