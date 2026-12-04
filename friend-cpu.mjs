// Local-only opponent; uses the same legal actions and battle transitions as FRIEND.
export function createCpuSession(E, random=Math.random, start=Date.now(), difficulty="HARD",verification=false,onUnverifiable=null){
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
 // GAMER: value the position, not merely the immediate capture.
 function gamerValue(s,side){
  const enemy=E.other(side);
  if(s.result)return s.result.winner===side?100000:-100000;
  const pieces={white:[],black:[]};
  for(let i=0;i<35;i++){
   const p=E.top(s,i);if(p)pieces[p.side].push({i,p,r:new Set([...E.ranges(s,i)].filter(([,e])=>e.active).map(([j])=>j))});
  }
  const big=p=>p.k!=="soldier"&&p.k!=="core_2";
  const weight=p=>p.k==="core_2"?8:material(p);
  function position(who){
   const own=pieces[who],op=pieces[E.other(who)];
   let value=s.stock[who]*0.65;
   for(const p of s.cells.flat())if(p.side===who)value+=material(p);
   const targets=new Set();let attackers=0;
   for(const x of own){
    const dangers=op.filter(y=>y.r.has(x.i));
    const cover=own.filter(y=>y.i!==x.i&&y.r.has(x.i)).length;
    const mutual=dangers.filter(y=>x.r.has(y.i));
    const direct=dangers.length-mutual.length;
    // An exchange-ready standoff is useful, unlike one-sided exposure.
    value-=weight(x.p)*(direct?0.48:dangers.length?0.13:0);
    if(mutual.length&&cover)value+=0.9;
    if(big(x.p)){
     const advance=who==="white"?6-Math.floor(x.i/5):Math.floor(x.i/5);
     if(!direct)value+=advance*0.18+Math.min(cover,2)*0.42;
     const threats=op.filter(y=>x.r.has(y.i));
     if(threats.length&&(!direct||cover)){
      attackers++;
      for(const y of threats)targets.add(y.i);
      value+=threats.filter(y=>!y.r.has(x.i)).length*0.45;
     }
     const below=s.cells[x.i].length===2?s.cells[x.i][0]:null;
     if(below&&below.side!==who&&big(below)&&s.units.white!==s.units.black){
      // Partial credit only: the piece is not captured until legal departure.
      value+=weight(below)*(direct?0.15:dangers.length?0.55:0.95)+(x.p.lv===3&&!direct?1.1:0);
     }
    }
   }
   value+=Math.min(attackers,4)*0.9;
   for(const i of targets){const p=E.top(s,i);value+=p.k==="core_2"?3.8:crowned(p)?2:big(p)?1.2:0.45}
   return value;
  }
  return 32*(s.score[side]-s.score[enemy])+position(side)-position(enemy);
 }
 function chooseGamer(b,at){
  const side=b.turn,enemy=E.other(side),start=Date.now(),limit=450;
  let replies=0;const exhausted=()=>verification?replies>=160:Date.now()-start>limit;
  const candidates=[];
  for(const a of E.legal(b)){
   const n=E.applyBattle(b,side,a,at,b.revision).state;if(!n)continue;
   if(n.result?.winner===side)return a;
   // An unsupported melee that trades a valuable unit for a smaller one
   // is not a good fallback when the search budget runs out.
   let penalty=0;
   if(a.kind==="melee"&&!n.result&&n.score[side]===b.score[side]){
    const attacker=E.top(b,a.a),target=E.top(b,a.b);
    if(attacker&&target&&material(attacker)>material(target)){
     const incoming=n.cells.some((_,i)=>E.top(n,i)?.side===enemy&&E.ranges(n,i).get(a.b)?.active);
     const covered=n.cells.some((_,i)=>i!==a.b&&E.top(n,i)?.side===side&&E.ranges(n,i).get(a.b)?.active);
     if(incoming&&!covered)penalty=2*(material(attacker)-material(target))+3;
    }
   }
   candidates.push({a,n,penalty,v:gamerValue(n,side)-penalty});
  }
  candidates.sort((x,y)=>y.v-x.v);
  if(!candidates.length)return null;
  // Search a small beam; include a non-attacking alternative when available.
  const beam=candidates.slice(0,6),quiet=candidates.find(x=>["move","accelerate","merge","deploy","transform"].includes(x.a.kind));
  if(quiet){const i=beam.indexOf(quiet);if(i>=0)beam.splice(i,1);beam.unshift(quiet)}
  let best=null,bestValue=-Infinity;
  for(const c of beam){
   if(exhausted()&&best)break;
   if(c.n.result){if(c.v>bestValue){best=c.a;bestValue=c.v}continue}
   let worst=Infinity,complete=true;
   for(const reply of E.legal(c.n)){
    if(exhausted()){complete=false;break}replies++;
    const n=E.applyBattle(c.n,enemy,reply,c.n.startedAt,c.n.revision).state;if(!n)continue;
    const v=gamerValue(n,side);worst=Math.min(worst,v);
    if(worst<=-100000)break;
   }
   if(!complete)break;
   const score=Number.isFinite(worst)?(worst<=-100000?worst:0.8*worst+0.2*c.v-c.penalty):c.v;
   if(score>bestValue){best=c.a;bestValue=score}
  }
  return best??candidates[0].a;
 }
 function chooseBattle(b,at){
  if(difficulty==="GAMER")return chooseGamer(b,at);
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
 return {session:{...host,seat:"host"},request,step,chooseBattle}
}
