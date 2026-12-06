// Isolated board-game planning. Geometry is a hypothesis; only an exhaustive
// bounded adversarial certificate is called a proved crown gain.
export function proveCrownGain(api, root, side, {plies=4,budget=12000,gain=1.5,targetScore,maxEnemyScore,retain=[]}={}){
 const foe=side==='white'?'black':'white',start=api.score(root);
 if(![1.5,3].includes(gain))throw Error('invalid crown objective');
 const target=targetScore??start[side]+gain, enemyLimit=maxEnemyScore??start[foe], memo=new Map();
 let nodes=0,cut=false;
 const tick=()=>{if(nodes>=budget){cut=true;return false}nodes++;return true};
 function visit(state,turn,left){
  if(!tick())return {status:'unknown'};
  const winner=api.winner(state),s=api.score(state);
  if(winner)return {status:winner===side&&s[side]>=target?'proved':'refuted'};
  // A gain must survive the opponent's intervening turn, and must not
  // trade away a crown. A terminal own win supersedes the latter condition.
  if(turn===side&&s[side]>=target&&s[foe]<=enemyLimit&&retain.every(id=>api.active(state,side,id)))return {status:'proved'};
  if(left===0)return {status:'refuted'};
  const key=api.key(state)+'|'+turn+'|'+left,old=memo.get(key);if(old)return old;
  let unknown=false,count=0,chosen=null;
  for(const child of api.children(state,turn)){
   count++;
   if(!tick()){unknown=true;break}
   const r=visit(child.state,turn===side?foe:side,left-1);
   if(turn===side&&r.status==='proved'){chosen={status:'proved',move:child.move};break}
   if(turn===foe&&r.status==='refuted'){chosen={status:'refuted',reply:child.move};break}
   if(r.status==='unknown')unknown=true;
   if(cut){unknown=true;break}
  }
  const out=chosen??{status:!count||unknown?'unknown':turn===side?'refuted':'proved'};
  if(out.status!=='unknown')memo.set(key,out);
  return out;
 }
 const result=visit(root,side,plies);
 return {...result,nodes,cut,plies,target,gain};
}

// The adapter supplies ranges from the actual game, at the actual piece,
// proposed square, permanent level and form. A hypothesis never awards crowns.
// Only geometries reaching BOTH existing enemy cores qualify.
export function goldenCandidates(api,state,side){
 const own=api.pieces(state,side),foe=side==='white'?'black':'white';
 const cores=api.cores(state,foe);
 if(cores.length<2)return [];
 const result=[];
 for(const piece of own){
  for(const at of api.destinations(state,piece))for(const placement of api.placements(state,piece,at)){
   const actual=api.project(state,piece,at,piece.lv,piece.form||1,placement);
   const variants=[];
   for(const form of piece.k==='knight'?[1,2,3]:[piece.form||1]){
    for(let lv=piece.lv;lv<=3;lv++){
     const range=lv===piece.lv&&form===(piece.form||1)?actual:api.project(state,piece,at,lv,form,placement);
     if(cores.every(i=>range.includes(i))){
      variants.push({lv,form,extra:lv-piece.lv+Number(form!==(piece.form||1))});break
     }
    }
   }
   if(!variants.length)continue;
   variants.sort((a,b)=>a.extra-b.extra||a.lv-b.lv||a.form-b.form);
   const v=variants[0],distance=api.distance(state,piece,at);
   result.push({from:piece.i,k:piece.k,at,lv:v.lv,form:v.form,extra:v.extra,
    placement,currentLevelRange:cores.every(i=>actual.includes(i)),distance,
    occupant:api.occupant(state,at,piece),threats:api.threats(state,at,side),
    enablers:api.enablers(state,piece,at),
    frontage:api.frontage(state,at,side),
    // Only current legal attacks on a bare core, not a geometric projection.
    immediate:at===piece.i?api.immediate(state,piece,cores):[]});
  }
 }
 return result.sort((a,b)=>Number(b.immediate.length>0)-Number(a.immediate.length>0)||a.extra-b.extra||a.distance-b.distance||a.threats-b.threats||a.at-b.at||a.from-b.from);
}

// Audit one actual move, rather than rewarding a piece for being exposed.
// The objective is fixed to the original position across every reply.
export function auditSacrifice(api, root, side, move, {plies=4,budget=12000,gain=1.5,retain=[]}={}){
 const foe=side==='white'?'black':'white',start=api.score(root),target=start[side]+gain;
 const key=m=>JSON.stringify(Object.keys(m).sort().map(k=>[k,m[k]]));
 let first=null;for(const c of api.children(root,side)){if(key(c.move)===key(move)){first=c;break}}
 if(!first)return {status:'illegal',branches:[],nodes:0};
 const win=api.winner(first.state);
 if(win)return {status:win===side&&api.score(first.state)[side]>=target?'proved':'refuted',branches:[],nodes:1};
 if(plies<2)return {status:'unknown',branches:[],nodes:1};
 let nodes=1,complete=true;const branches=[];
 for(const reply of api.children(first.state,foe)){
  if(nodes>=budget){complete=false;break}
  const loss=api.losses(first.state,reply.state,side);
  const proof=proveCrownGain(api,reply.state,side,{plies:plies-2,budget:budget-nodes,gain,targetScore:target,maxEnemyScore:start[foe],retain});
  nodes+=proof.nodes;
  branches.push({reply:reply.move,loss,proof});
  if(proof.cut){complete=false;break}
 }
 const status=branches.some(b=>b.proof.status==='refuted')?'refuted':
  complete&&branches.length&&branches.every(b=>b.proof.status==='proved')?'proved':'unknown';
 return {status,branches,nodes,complete,lossBranches:branches.filter(b=>b.loss.destroyed.length||b.loss.disabled.length||b.loss.soldiers>0).length};
}

// Keep the scarce finishers whose actual geometry supplies a dual-core
// option. This is a role constraint, not a fixed value for a named piece.
// When there are several equivalent finishers, protect the best current
// opportunity; if no dual-core opportunity exists, use the normal planner.
export function strategicRoles(api,state,side,candidates){
 const byPiece=new Map();
 for(const h of candidates){
  const p=api.pieces(state,side).find(p=>p.i===h.from);
  if(!p)continue;
  const id=p.original+':'+p.k;
  // A currently usable range outranks a hypothetical promotion. Distance
  // and enemy pressure are estimates, not a guaranteed route.
  const cost=h.extra*4+h.distance+h.threats;
  const old=byPiece.get(id);
  if(!old||cost<old.cost)byPiece.set(id,{id,k:p.k,cost,goal:h.at});
 }
 const roles=[...byPiece.values()].sort((a,b)=>a.cost-b.cost||a.id.localeCompare(b.id));
 return {roles,retain:roles.length?[roles[0].id]:[]};
}
