// Local-only opponent; uses the same legal actions and battle transitions as FRIEND.
export function createCpuSession(E, random=Math.random, start=Date.now(), difficulty="HARD"){
 if(!["NORMAL","HARD"].includes(difficulty))throw new RangeError("Unknown CPU difficulty");
 const code="000001",host={code,token:"a".repeat(64)},guest={code,token:"b".repeat(64)},rooms={};
 let signature="",cpuSince=null;
 const call=(seat,action,data,at)=>E.transition(rooms,action,{...(seat==="host"?host:guest),...data},at,()=>code,()=>action==="create"?host.token:guest.token);
 call("host","create",{dialogue:true},start);call("guest","join",{dialogue:false},start);
 call("host","ready",{},start);call("guest","ready",{},start);
 const formations=["KING","KNIGHT","EMPEROR"];
 const pick=a=>a[Math.min(a.length-1,Math.max(0,Math.floor(random()*a.length)))];
 const sig=v=>JSON.stringify([v.phase,v.round,v.submitted,v.last,v.winner,v.units,v.white,v.placing,v.deadline,v.board,v.battle?.revision,v.battle?.result,v.battle?.startedAt]);
 function hostView(at,dialogue){return call("host","status",{dialogue},at)}
 function remember(v){if(v.status===200&&v.body.game)signature=sig(v.body.game);return v}
 function request(action,data={},at=Date.now()){
  if(!["status","hand","unit","side","place","confirm","battle"].includes(action))return {status:400,body:{error:"invalid_action"}};
  return remember(call("host",action,data,at))
 }
 const material=p=>p.k==="soldier"?1:p.k==="core_2"?0:3+p.lv;
 const crowned=p=>p.k==="core_2"||(["king","knight","emperor"].includes(p.k)&&p.side===p.original);
 function rank(s,side){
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
  return [0,s.score[side]-s.score[enemy],-danger,crownThreat,-threatened.filter(x=>x.p.k!=="soldier").length,safeTargets.filter(x=>x.p.k!=="soldier").length,strength(side)-strength(enemy),safeTargets.length,-threatened.length,safe.length,progress,mr.size];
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
 function chooseBattle(b,at){
  const side=b.turn,actions=E.legal(b);let best=null,ties=[];
  for(const a of actions){const result=E.applyBattle(b,side,a,at,b.revision);if(!result.state)continue;const r=difficulty==="NORMAL"?normalRank(b,a,result.state,side):rank(result.state,side);if(!best||compare(r,best)>0){best=r;ties=[a]}else if(compare(r,best)===0)ties.push(a)}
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
 return {session:{...host,seat:"host"},request,step}
}
