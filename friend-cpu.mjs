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
 // Experimental, opt-in only. Old tickets and the current CPU still use
 // the original deterministic policy. Search actual legal game states,
 // with a fixed work budget rather than device-dependent wall time.
 const growthLevel=Number.isInteger(growth?.level)&&growth.level>=1&&growth.level<=5?growth.level:0;
 let growthStats=null;
 function searchGrowth(root,at){
  const side=root.turn,enemy=E.other(side),target=growthLevel;
  const cap=[0,180,480,780,1150,1800][target],STOP={},cache=new Map();
  let work=0,completedDepth=0,best=null,bestScore=null;
  const charge=()=>{if(work>=cap)throw STOP;work++};
  const distance=(a,b)=>Math.abs(a%5-b%5)+Math.abs(Math.floor(a/5)-Math.floor(b/5));
  const key=s=>JSON.stringify([s.cells,s.dead,s.stock,s.score,s.turn,s.round,s.result,s.clock,s.timeouts]);
  function evaluate(s){
   if(s.result)return s.result.winner===side?1000000:s.result.winner===enemy?-1000000:0;
   const k=key(s),old=cache.get(k);if(old!==undefined)return old;
   const groups={white:[],black:[]},covered={white:new Set(),black:new Set()},cores={white:[],black:[]};
   for(let i=0;i<35;i++){
    for(const p of s.cells[i])if(p.k==="core_2")cores[p.side].push(i);
    const p=E.top(s,i);if(!p)continue;
    const ranges=[...E.ranges(s,i)].filter(([,v])=>v.active).map(([j])=>j);
    groups[p.side].push({i,p,ranges});for(const j of ranges)covered[p.side].add(j);
   }
   function position(who){
    const foe=E.other(who),mine=groups[who],theirs=groups[foe],safe=mine.filter(x=>!covered[foe].has(x.i));
    const crownPressure=theirs.filter(x=>crowned(x.p)&&safe.some(y=>y.ranges.includes(x.i))).length;
    const coreThreat=cores[foe].filter(i=>safe.some(y=>y.ranges.includes(i))).length;
    const exposed=mine.filter(x=>covered[foe].has(x.i));
    // Recompute the available goal from each resulting board: pressure the
    // surviving cores / leaders, protect threatened crowns, and advance
    // cooperating pieces instead of committing to a stale destination.
    const goals=[...new Set([...cores[foe],...theirs.filter(x=>crowned(x.p)).map(x=>x.i)])];
    const major=safe.filter(x=>x.p.k!=="soldier"&&x.p.k!=="core_2");
    const approach=major.map(x=>{
     const d=goals.length?Math.min(...goals.map(i=>distance(i,x.i))):10;
     const support=mine.some(y=>y.i!==x.i&&y.ranges.includes(x.i));
     return 3*(10-d)+Number(support)*5;
    }).sort((a,b)=>b-a).slice(0,3).reduce((a,b)=>a+b,0);
    const material=s.cells.flat().filter(p=>p.side===who).reduce((n,p)=>n+(p.k==="core_2"?0:p.k==="soldier"?8:22+p.lv*7),0);
    return 500*s.score[who]+material+8*s.stock[who]+80*crownPressure+55*coreThreat+approach
      -110*exposed.filter(x=>crowned(x.p)).length-22*exposed.filter(x=>x.p.k!=="soldier").length
      +safe.reduce((n,x)=>n+x.ranges.filter(i=>theirs.some(y=>y.i===i)).length*5,0)+covered[who].size;
   }
   const v=position(side)-position(enemy);cache.set(k,v);return v;
  }
  function children(s,rootNode=false){
   const list=[],max=s.turn===side;
   for(const a of E.legal(s)){
    charge();const n=E.applyBattle(s,s.turn,a,rootNode?at:s.startedAt,s.revision).state;if(!n)continue;
    list.push({a,n,v:evaluate(n),id:JSON.stringify(a)});
   }
   list.sort((a,b)=>(max?b.v-a.v:a.v-b.v)||(a.id<b.id?-1:a.id>b.id?1:0));
   return list;
  }
  function search(s,depth,alpha,beta,ply,known){
   if(s.result)return known>900000?known-ply:known< -900000?known+ply:known;
   if(depth===0)return known;
   const max=s.turn===side,list=children(s);
   if(!list.length)return known;
   // Selective depth extension. Root is never beam-pruned, and the full
   // immediate reply set is evaluated before ordering deeper candidates.
   const width=depth===1?list.length:Math.min(list.length,depth===2?5:3);
   let value=max?-Infinity:Infinity;
   for(const c of list.slice(0,width)){
    const v=search(c.n,depth-1,alpha,beta,ply+1,c.v);
    if(max){value=Math.max(value,v);alpha=Math.max(alpha,value)}
    else{value=Math.min(value,v);beta=Math.min(beta,value)}
    if(alpha>=beta)break;
   }
   return value;
  }
  try{
   const list=children(root,true);
   // Preserve the established GAMER's immediate tactical priorities as
   // the safe fallback. Do not let an unfinished deeper search replace it.
   for(const c of list)c.base=rank(c.n,side,true);
   list.sort((a,b)=>compare(b.base,a.base)||b.v-a.v||(a.id<b.id?-1:a.id>b.id?1:0));
   if(list.length){best=list[0].a;bestScore=list[0].v;completedDepth=1;}
   // Full root generation, then a small set of promising alternatives.
   // Finish one full round of comparison before increasing depth.
   const candidates=list.slice(0,Math.min(list.length,4));
   for(let depth=2;depth<=target&&Math.abs(bestScore??0)<900000;depth++){
    let value=-Infinity,move=null;
    for(const c of candidates){
     const v=search(c.n,depth-1,value,Infinity,1,c.v);
     if(v>value){value=v;move=c.a}
    }
    if(move){best=move;bestScore=value;completedDepth=depth}
    candidates.sort((a,b)=>Number(JSON.stringify(b.a)===JSON.stringify(best))-Number(JSON.stringify(a.a)===JSON.stringify(best))||compare(b.base,a.base)||(a.id<b.id?-1:a.id>b.id?1:0));
   }
  }catch(e){if(e!==STOP)throw e}
  growthStats={target,completedDepth,work,cap,score:bestScore};
  return best;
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
   if(at>=b.startedAt&&at>=cpuSince+550&&at<b.deadline){const command=chooseBattle(b,at);if(command){call("guest","battle",{command,revision:b.revision},at);cpuSince=null}}
  }else cpuSince=null;
  v=hostView(at,dialogue);if(v.status!==200)return v;
  const key=sig(v.body.game);if(key===signature)return null;return remember(v);
 }
 return {session:{...host,seat:"host"},request,step,chooseBattle,growthStats:()=>growthStats}
}
