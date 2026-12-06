// Isolated board-game planning. Geometry is a hypothesis; only an exhaustive
// bounded adversarial certificate is called a proved crown gain.
export function proveCrownGain(api, root, side, {plies=4,budget=12000,gain=1.5}={}){
 const foe=side==='white'?'black':'white',start=api.score(root);
 if(![1.5,3].includes(gain))throw Error('invalid crown objective');
 const target=start[side]+gain, memo=new Map();
 let nodes=0,cut=false;
 const tick=()=>{if(nodes>=budget){cut=true;return false}nodes++;return true};
 function visit(state,turn,left){
  if(!tick())return {status:'unknown'};
  const winner=api.winner(state),s=api.score(state);
  if(winner)return {status:winner===side&&s[side]>=target?'proved':'refuted'};
  // A gain must survive the opponent's intervening turn, and must not
  // trade away a crown. A terminal own win supersedes the latter condition.
  if(turn===side&&s[side]>=target&&s[foe]<=start[foe])return {status:'proved'};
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
