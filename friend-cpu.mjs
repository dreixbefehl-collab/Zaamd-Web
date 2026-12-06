// Local-only opponent; uses the same legal actions and battle transitions as FRIEND.
export function createCpuSession(E, random=Math.random, start=Date.now(), difficulty="HARD",verification=false,onUnverifiable=null,growth=null){
 if(!["NORMAL","HARD","GAMER"].includes(difficulty))throw new RangeError("Unknown CPU difficulty");
 const code="000001",host={code,token:"a".repeat(64)},guest={code,token:"b".repeat(64)},rooms={};
 let signature="",cpuSince=null;
 const call=(seat,action,data,at)=>{
  // Only reward/replay sessions use a seeded timeout draw. Public FRIEND/ONLINE
  // and ordinary CPU sessions retain the existing cryptographic random draw.
  const timeoutHand=verification?()=>["rock","paper","scissors"][Math.min(2,Math.max(0,Math.floor(random()*3)))]:undefined;
  return E.transition(rooms,action,{...(seat==="host"?host:guest),...data},at,()=>code,()=>action==="create"?host.token:guest.token,timeoutHand);
 };
 call("host","create",{dialogue:true},start);call("guest","join",{dialogue:false},start);
 call("host","ready",{},start);call("guest","ready",{},start);
 const formations=["KING","KNIGHT","EMPEROR"];
 const pick=a=>a[Math.min(a.length-1,Math.max(0,Math.floor(random()*a.length)))];
 const sig=v=>JSON.stringify([v.phase,v.round,v.submitted,v.last,v.winner,v.units,v.white,v.placing,v.deadline,v.board,v.battle?.revision,v.battle?.result,v.battle?.startedAt]);
 function hostView(at,dialogue){return call("host","status",{dialogue},at)}
 function remember(v){if(v.status===200&&v.body.game)signature=sig(v.body.game);return v}
 function request(action,data={},at=Date.now()){
  // Local practice only: choose both formations and turn order before setup.
  // Advance through the unchanged room transitions so placement and all
  // subsequent battle rules are identical to the original setup.
  if(action==="cpuSetup"){
   const g=rooms[code].game;
   if(g?.phase!=="rps"||g.round!==1||Object.keys(g.hands).length)return {status:409,body:{error:"wrong_phase"}};
   if(!formations.includes(data.playerUnit)||!formations.includes(data.cpuUnit)||!["white","black"].includes(data.playerSide)||Object.keys(data).some(k=>!["playerUnit","cpuUnit","playerSide","dialogue"].includes(k)))return {status:400,body:{error:"invalid_input"}};
   const plan=[["host","hand",{value:"rock",round:1}],["guest","hand",{value:"scissors",round:1}],["host","unit",{value:data.playerUnit}],["guest","unit",{value:data.cpuUnit}],["host","side",{value:data.playerSide}]];
   for(const [seat,kind,input] of plan){const v=call(seat,kind,{...input,...(seat==="host"?{dialogue:data.dialogue}: {})},at);if(v.status!==200)return v}
   return remember(hostView(at,data.dialogue));
  }
  if(!["status","hand","unit","side","place","confirm","battle"].includes(action))return {status:400,body:{error:"invalid_action"}};
  return remember(call("host",action,data,at))
 }
 const material=p=>p.k==="soldier"?1:p.k==="core_2"?0:3+p.lv;
 const crowned=p=>p.k==="core_2"||(["king","knight","emperor"].includes(p.k)&&p.side===p.original);
 function rank(s,side,coreAware=false){
  const enemy=E.other(side);
  if(s.result)return [s.result.winner===side?2:-2,0];
  const mine=[],theirs=[],mr=new Set(),tr=new Set();
  for(let i=0;i<35;i++){
   const p=E.top(s,i);if(!p)continue;
   const r=new Set([...E.ranges(s,i)].filter(([,x])=>x.active).map(([j])=>j));
   const list=p.side===side?mine:theirs,union=p.side===side?mr:tr;
   list.push({i,p,r});for(const j of r)union.add(j)
  }
  const safe=mine.filter(x=>!tr.has(x.i)), threatened=mine.filter(x=>tr.has(x.i));
  const safeTargets=theirs.filter(x=>safe.some(a=>a.r.has(x.i)));
  const strength=who=>s.cells.flat().filter(p=>p.side===who).reduce((n,p)=>n+material(p),0);
  const progress=safe.filter(x=>x.p.k!=="core_2").reduce((n,x)=>n+(side==="white"?6-Math.floor(x.i/5):Math.floor(x.i/5)),0);
  const crownThreat=safeTargets.filter(x=>crowned(x.p)).length;
  const danger=threatened.filter(x=>crowned(x.p)).length;
  const hard=[0,s.score[side]-s.score[enemy],-danger,crownThreat,-threatened.filter(x=>x.p.k!=="soldier").length,safeTargets.filter(x=>x.p.k!=="soldier").length,strength(side)-strength(enemy),safeTargets.length,-threatened.length,safe.length,progress,mr.size];
  if(!coreAware)return hard;
  // GAMER builds on HARD rather than substituting a material-only evaluator.
  // Inspect entire stacks: a soldier over a core is a screen; an enemy
  // occupying the top of a core is an urgent threat even if the core is hidden.
  const ownCores=[],enemyCores=[];
  for(let i=0;i<35;i++)for(const p of s.cells[i])if(p.k==="core_2")
   (p.side===side?ownCores:enemyCores).push(i);
  const threatenedCore=(i)=>{
   const p=E.top(s,i);
   if(p.side!==side)return 3;
   if(!tr.has(i))return 0;
   return p.k==="core_2"?2:1;
  };
  const coreDanger=ownCores.reduce((n,i)=>n+threatenedCore(i),0);
  // Do not chase an enemy core from a square the opponent can already attack.
  const corePressure=enemyCores.reduce((n,i)=>{
   const p=E.top(s,i);
   if(p.side===side)return n+3;
   return n+(safe.some(x=>x.r.has(i))?(p.k==="core_2"?2:1):0);
  },0);
  // Favor safely advancing two major pieces toward the actual surviving cores.
  // Reward mutual coverage, not an unsupported rush.
  const distance=(a,b)=>Math.abs(a%5-b%5)+Math.abs(Math.floor(a/5)-Math.floor(b/5));
  const approach=safe.filter(x=>x.p.k!=="core_2"&&x.p.k!=="soldier"&&enemyCores.length)
   .map(x=>{
    const d=Math.min(...enemyCores.map(i=>distance(x.i,i)));
    const covered=mine.some(y=>y.i!==x.i&&y.r.has(x.i));
    return 2*(10-d)+Number(covered);
   }).sort((a,b)=>b-a).slice(0,2).reduce((a,b)=>a+b,0);
  // Use the actual legal replies, not range alone, to assess an immediate
  // loss of a crown. A covered core cannot be captured through its top piece.
  let maxCrownLoss=0,maxCoreLoss=0;
  for(const a of E.legal(s)){
   const targets=a.kind==="crush"?[s.cells[a.a][0]]:
    a.kind==="burst"?[E.top(s,a.b),a.c==null?null:E.top(s,a.c)]:
    ["shoot","melee"].includes(a.kind)?[E.top(s,a.b)]:[];
   const lost=targets.filter(p=>p&&p.side===side&&crowned(p));
   // Departing a suppressed original leader may award a crown as well.
   const stack=s.cells[a.a]??[],below=stack[0],above=stack.at(-1);
   const converts=["move","merge","melee","suppress","accelerate"].includes(a.kind)&&
    stack.length===2&&above?.side===enemy&&below?.side===side&&
    below.k!=="core_2"&&crowned(below)&&s.units.white!==s.units.black;
   maxCrownLoss=Math.max(maxCrownLoss,lost.length+Number(converts));
   maxCoreLoss=Math.max(maxCoreLoss,lost.filter(p=>p.k==="core_2").length);
  }
  const immediateLoss=s.score[enemy]+1.5*maxCrownLoss>=3?1:0;
  // Never prefer a speculative core attack to an avoidable immediate defeat.
  // Keep HARD's major-piece safety and material before extra attack ambition.
  return [hard[0],-immediateLoss,hard[1],-maxCrownLoss,hard[2],-maxCoreLoss,-coreDanger,
   ...hard.slice(3,7),corePressure,approach,...hard.slice(7)];
 }
 function compare(a,b){for(let i=0;i<Math.max(a.length,b.length);i++){const d=(a[i]??0)-(b[i]??0);if(d)return d}return 0}
 function normalRank(b,a,next,side){
  // Adapt the earliest MISSION attack-first policy to the full battle rules.
  // When no attack is available, advance or deploy rather than pass indefinitely.
  const enemy=E.other(side);
  if(next.result)return [next.result.winner===side?2:-2,0];
  const target=a.kind==="crush"?b.cells[a.a][0]:(a.b==null?null:E.top(b,a.b));
  const value=p=>!p?0:crowned(p)?100:p.k==="soldier"?10:25;
  let priority=0;
  if(a.kind==="crush")priority=50+(target&&crowned(target)?100:0);
  else if(a.kind==="shoot"||a.kind==="melee")priority=value(target)+(a.kind==="shoot"?8:0);
  else if(a.kind==="burst")priority=value(target)+value(a.c==null?null:E.top(b,a.c))+8;
  else if(a.kind==="merge"&&E.top(b,a.a)?.k==="soldier"&&target?.k!=="soldier")priority=2;
  const advance=i=>side==="white"?6-Math.floor(i/5):Math.floor(i/5);
  const progress=["move","accelerate"].includes(a.kind)?advance(a.c??a.b)-advance(a.a):0;
  return [0,priority,progress,a.kind==="deploy"?1:0,-(next.score[enemy]-b.score[enemy])];
 }
 // The search below is the existing Mission05 adversarial search, unchanged.
 function adversarialSearch(root,target,api,{budget=24000}={}){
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
 // Optional asynchronous move provider is browser-only; the legacy replay path
 // remains synchronous and unchanged.
 let pendingMove=null;
 const growthLevel=Number.isInteger(growth?.level)&&growth.level>=1&&growth.level<=5?growth.level:0;
 let growthStats=null;
 const trace=[],seen=new Map();
 const evidence=new Map(Array.isArray(growth?.entries)?growth.entries.slice(-400):[]);
 const key=s=>JSON.stringify([s.cells,s.dead,s.stock,s.score,s.turn,s.round,s.result,s.timeouts]);
 function searchGrowth(root,at){
  const side=root.turn,foe=E.other(side),target=growthLevel;
  const cache=new Map();
  const major=p=>p.k!=="soldier"&&p.k!=="core_2";
  function evaluate(s){
   if(s.result)return s.result.winner===side?100000+Math.max(0,1000-s.round):-100000-Math.max(0,1000-s.round);
   const k=key(s);if(cache.has(k))return cache.get(k);
   const lists={white:[],black:[]},coverage={white:new Set(),black:new Set()};
   for(let i=0;i<35;i++){
    const p=E.top(s,i);if(!p)continue;
    const range=new Set([...E.ranges(s,i)].filter(([,x])=>x.active).map(([j])=>j));
    lists[p.side].push({i,p,range});for(const j of range)coverage[p.side].add(j);
   }
   const dist=(i,j)=>Math.max(Math.abs(i%5-j%5),Math.abs(Math.floor(i/5)-Math.floor(j/5)));
   function goal(who){
    const enemy=E.other(who),mine=lists[who],theirs=lists[enemy],big=mine.filter(x=>major(x.p));
    const safe=mine.filter(x=>!coverage[enemy].has(x.i)),safeCoverage=new Set(safe.flatMap(x=>[...x.range]));
    // Mission growth's pressure, escape restriction and safety measures,
    // applied to the actual surviving normal-battle crown targets.
    const targets=theirs.filter(x=>major(x.p)||x.p.k==="core_2");
    const pressure=targets.reduce((n,w)=>n+safe.filter(a=>a.range.has(w.i)).length*(crowned(w.p)?2:1),0);
    const escape=theirs.filter(x=>major(x.p)).reduce((n,w)=>n+[...w.range].filter(j=>!safeCoverage.has(j)&&(!E.top(s,j)||E.top(s,j).side===enemy)).length,0);
    const exposure=big.filter(x=>coverage[enemy].has(x.i)).length;
    const crownExposure=mine.filter(x=>crowned(x.p)&&coverage[enemy].has(x.i)).length;
    const approach=targets.length&&big.length?targets.reduce((n,w)=>n+6-Math.min(...big.map(a=>dist(a.i,w.i))),0):0;
    const all=s.cells.flat().filter(p=>p.side===who);
    const support=big.filter(x=>safe.some(y=>y.i!==x.i&&y.range.has(x.i))).length;
    return 220*s.score[who]+105*all.filter(major).length+25*(all.filter(p=>p.k==="soldier").length+s.stock[who])+38*all.filter(major).reduce((n,p)=>n+p.lv,0)+48*pressure-13*escape-85*exposure-120*crownExposure+20*approach+2*coverage[who].size+12*support;
   }
   const v=goal(side)-goal(foe);if(cache.size<8000)cache.set(k,v);return v;
  }
  function children(s){
   const list=[];
   for(const move of E.legal(s)){
    const n=E.applyBattle(s,s.turn,move,s.startedAt,s.revision).state;
    if(n)list.push({id:JSON.stringify(move),move,state:n});
   }
   return list;
  }
  const budget=target===1?1200:target===2?12000:target===3?24000:target===4?70000:180000;
  const initial=key(root);
  const result=adversarialSearch(root,target,{evaluate,terminal:s=>!!s.result,children,key,rootPenalty:id=>Math.min(220,55*(evidence.get(initial+"|"+id)||0)+35*(seen.get(initial+"|"+id)||0))},{budget});
  growthStats={target,completedDepth:result.completedDepth,work:result.nodes,cap:budget+1,score:result.score};
  if(result.move){const id=initial+"|"+JSON.stringify(result.move);trace.push(id);seen.set(id,(seen.get(id)||0)+1)}
  return result.move;
 }
 function learnedEntries(){
  for(const id of trace.slice(-60)){const n=evidence.get(id)||0;evidence.delete(id);evidence.set(id,Math.min(4,n+1))}
  return [...evidence].slice(-400);
 }
 function chooseBattle(b,at){
  if(difficulty==="GAMER"&&growthLevel){const move=searchGrowth(b,at);if(move)return move}
  const side=b.turn,actions=E.legal(b);let best=null,ties=[];
  for(const a of actions){const result=E.applyBattle(b,side,a,at,b.revision);if(!result.state)continue;const r=difficulty==="NORMAL"?normalRank(b,a,result.state,side):rank(result.state,side,difficulty==="GAMER");if(!best||compare(r,best)>0){best=r;ties=[a]}else if(compare(r,best)===0)ties.push(a)}
  return ties.length?pick(ties):null
 }
 function step(at=Date.now(),dialogue=true){
  let v=hostView(at,dialogue);if(v.status!==200)return v;
  let g=rooms[code].game;
  if(g.phase==="rps"&&g.hands.host&&!g.hands.guest)call("guest","hand",{value:pick(["rock","paper","scissors"]),round:g.round},at);
  else if((g.phase==="unit_winner"&&g.winner==="guest")||(g.phase==="unit_loser"&&g.winner==="host"))call("guest","unit",{value:pick(formations)},at);
  else if(g.phase==="side"&&g.winner==="guest")call("guest","side",{value:pick(["white","black"])},at);
  else if(g.phase==="placement"&&g.placing===(g.white==="guest"?"white":"black")){
   const side=g.placing,slots=side==="white"?[27,31,32,33]:[7,1,2,3],view=call("guest","status",{},at).body.game;
   const remaining=[...view.pool];
   for(const i of slots.filter(i=>!g.board[i])){const value=pick(remaining);remaining.splice(remaining.indexOf(value),1);call("guest","place",{side,index:i,value},at)}
   call("guest","confirm",{side},at);
  }else if(g.phase==="battle"&&!g.battle.result&&g.battle.turn===(g.white==="guest"?"white":"black")){
   call("guest","status",{},at);
   const b=g.battle;cpuSince??=at;
   if(at>=b.startedAt&&at>=cpuSince+550&&at<b.deadline){
    let command;
    if(growthLevel&&typeof growth?.requestMove==="function"){
     if(!pendingMove||pendingMove.revision!==b.revision){
      pendingMove={revision:b.revision,ready:false,command:null};
      const p=pendingMove;
      Promise.resolve().then(()=>growth.requestMove(structuredClone(b),at)).then(result=>{
       p.command=result?.move??null;p.stats=result?.stats??null;p.ready=true;
      },()=>{p.ready=true});
      return null;
     }
     if(!pendingMove.ready)return null;
     command=pendingMove.command;
     if(command&&!E.legal(b).some(m=>JSON.stringify(m)===JSON.stringify(command)))command=null;
     if(pendingMove.stats)growthStats=pendingMove.stats;
     if(command){const id=key(b)+"|"+JSON.stringify(command);trace.push(id);seen.set(id,(seen.get(id)||0)+1)}
     pendingMove=null;
     if(!command)command=chooseBattle(b,at);
    }else command=chooseBattle(b,at);
    if(command){call("guest","battle",{command,revision:b.revision},at);cpuSince=null}
   }
  }else cpuSince=null;
  v=hostView(at,dialogue);if(v.status!==200)return v;
  const key=sig(v.body.game);if(key===signature)return null;return remember(v);
 }
 return {session:{...host,seat:"host"},request,step,chooseBattle,growthStats:()=>growthStats,learnedEntries}
}
