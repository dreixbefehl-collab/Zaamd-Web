// Generated from friend-gamer-worker-source.mjs; keep exact search implementation in sync.
import * as E from './friend-battle.mjs';
import {arenaEvidence} from './arena-entry.mjs';
function levelEvidenceKey(s){
 if(/^h:[0-9a-f]{16}$/.test(s))return s;
 let a=2166136261,b=0x9e3779b9;
 for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b^c,0x85ebca6b);b=(b<<13)|(b>>>19)}
 return 'h:'+(a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0');
}
function adversarialSearch(root,target,api,{budget=24000}={}){
 const STOP={},cache=new Map();let nodes=0,completedDepth=0,best=null,score=null,partial=null,partialSafetyDepth=0;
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
  const list=depth===1?(()=>{tick();if(api.leafChildren)return api.leafChildren(s,old?.id);const opts=api.children(s);opts.sort((a,b)=>Number(b.id===old?.id)-Number(a.id===old?.id));return opts})():children(s,max,old?.id);if(list.length===0)return v;
  let result=max?-Infinity:Infinity,id=null;
  for(const c of list){const x=visit(c.state,depth-1,alpha,beta,!max,ply+1,c.v);if(max?x>result:x<result){result=x;id=c.id}if(max)alpha=Math.max(alpha,result);else beta=Math.min(beta,result);if(alpha>=beta)break}
  if(id===null)return v;if(cache.size<24000)cache.set(key,{v:result,id,flag:result<=a0?2:result>=b0?1:0});return result;
 }
 try{
  for(let depth=1;depth<=target;depth++){
   partial={depth,bestLost:false,move:null,score:-Infinity};let alpha=-Infinity,move=null;const list=children(root,true,best?.id);if(api.random&&depth===1){for(let i=0;i<list.length;){let j=i+1;while(j<list.length&&list[j].v===list[i].v)j++;for(let k=j-1;k>i;k--){const n=i+Math.floor(api.random()*(k-i+1));[list[k],list[n]]=[list[n],list[k]]}i=j}}
   if(!list.length)break;
   for(const c of list){
    const raw=visit(c.state,depth-1,alpha,Infinity,false,1,c.v);
    // Preserve proved wins/losses. Root learning only discounts uncertain
    // positional scores, so no known forced win is sacrificed for novelty.
    const penalty=Math.max(0,Math.min(260,api.rootPenalty?.(c.id)||0));
    const x=Math.abs(raw)>=99000?raw:raw-penalty;
    if(c.id===best?.id&&raw<=-99000)partial.bestLost=true;if(move===null||x>alpha){alpha=x;move=c;partial.move=c;partial.score=x}
   }
   best=move;score=alpha;completedDepth=depth;
   if(Math.abs(score)>=100000)break;
  }
 }catch(e){if(e!==STOP)throw e;if(partial?.bestLost&&partial.move&&partial.score>-99000){best=partial.move;score=partial.score;partialSafetyDepth=partial.depth}}
 return {move:best?.move??null,score,completedDepth,partialSafetyDepth,target,nodes,limited:completedDepth<target&&Math.abs(score??0)<100000};
}

// Isolated port of the accepted safeFocus search. The same authoritative
// FRIEND engine supplies legal commands, transitions and terminal verdicts.
// No clock is charged to hypothetical moves, and no input board is mutated.
function gamerSafeFocus(E,root,{budget=120000,level=5,evidence=[],random=null}={}){
 const own=root.turn,foe=E.other(own);
 const crowned=p=>p.k==='core_2'||(['king','knight','emperor'].includes(p.k)&&p.side===p.original);
 const major=p=>!['soldier','core_2'].includes(p.k);
 const key=s=>JSON.stringify([s.cells,s.stock,s.score,s.dead,s.turn,s.round,s.result]);
 const evaluations=new Map();
 function evaluate(s){
  if(s.result)return (s.result.winner===own?1:-1)*(100000+Math.max(0,1000-s.round));
  const k=key(s);if(evaluations.has(k))return evaluations.get(k);
  const map={white:[],black:[],whiteRange:new Set(),blackRange:new Set()};
  for(let i=0;i<35;i++){const p=E.top(s,i);if(!p)continue;const range=new Set([...E.ranges(s,i)].filter(([,e])=>e.active).map(([j])=>j));map[p.side].push({i,p,range});for(const j of range)map[p.side+'Range'].add(j)}
  const theirs=map[foe].filter(a=>major(a.p)),mine=map[own].filter(a=>major(a.p));
  const allMine=s.cells.flat().filter(p=>p.side===own),allTheirs=s.cells.flat().filter(p=>p.side===foe);
  const safe=map[own].filter(a=>!map[foe+'Range'].has(a.i)),coverage=new Set(safe.flatMap(a=>[...a.range]));
  const pressure=theirs.reduce((n,w)=>n+safe.filter(a=>a.range.has(w.i)).length,0);
  const escape=theirs.reduce((n,w)=>n+[...w.range].filter(j=>!coverage.has(j)&&(!E.top(s,j)||E.top(s,j).side===foe)).length,0);
  const exposure=mine.filter(a=>map[foe+'Range'].has(a.i)).length;
  const dist=(i,j)=>Math.max(Math.abs(i%5-j%5),Math.abs(Math.floor(i/5)-Math.floor(j/5)));
  const approach=theirs.length&&mine.length?theirs.reduce((n,w)=>n+6-Math.min(...mine.map(a=>dist(a.i,w.i))),0):0;
  const material=allMine.filter(p=>p.k==='soldier').length+s.stock[own]-allTheirs.filter(p=>p.k==='soldier').length-s.stock[foe];
  const majorMaterial=allMine.filter(major).length-allTheirs.filter(major).length;
  const strength=allMine.filter(major).reduce((n,p)=>n+p.lv,0)-allTheirs.filter(major).reduce((n,p)=>n+p.lv,0);
  function features(side){
   const enemy=E.other(side),list=map[side],otherList=map[enemy],opposing=map[enemy+'Range'],big=list.filter(a=>major(a.p)),safeBig=big.filter(a=>!opposing.has(a.i));
   const advance=side==='white'?-1:1;let lanes=0,cover=0,pressure=0,danger=0,threatened=0,trapped=0,controlled=0;
   for(const a of big){cover+=Math.min(2,list.filter(b=>b.i!==a.i&&b.range.has(a.i)).length);let safeCount=0;
    if(opposing.has(a.i))threatened+=crowned(a.p)?2:1;
    for(const j of a.range){const q=E.top(s,j);if(!q&&advance*(Math.floor(j/5)-Math.floor(a.i/5))>0&&!opposing.has(j)&&list.some(b=>b.i!==a.i&&b.range.has(j)))lanes++;
      if(!opposing.has(j)&&(!q||q.side===side&&s.cells[j].length===1))safeCount++}
    if(!safeCount&&opposing.has(a.i))trapped++;
   }
   for(const t of otherList.filter(a=>crowned(a.p)))pressure+=safeBig.filter(a=>a.range.has(t.i)).length;
   for(let i=0;i<35;i++)for(const p of s.cells[i])if(p.side===side){
    if(crowned(p)){if(E.top(s,i).side!==side)danger+=2;else if(E.top(s,i)===p&&opposing.has(i))danger++}
    if(major(p)&&E.top(s,i).side!==side)controlled+=crowned(p)?2:1;
   }
   return {lanes,cover,pressure,danger,threatened,controlled,trapped};
  }
  const a=features(own),b=features(foe);
  const v=220*(s.score[own]-s.score[foe])+105*majorMaterial+25*material+38*strength+48*pressure-13*escape-85*exposure+20*approach+2*(map[own+'Range'].size-map[foe+'Range'].size)+7*(a.lanes-b.lanes)+5*(a.cover-b.cover)+60*(a.pressure-b.pressure)+100*(b.danger-a.danger)-35*(a.threatened+a.controlled+a.trapped);
  if(evaluations.size<8000)evaluations.set(k,v);return v;
 }
 const legal=s=>s.result?[]:E.legal(s);
 function child(s,m){const result=E.applyKnownLegalBattle(s,s.turn,m,s.startedAt);if(!result.state)throw Error('legal transition mismatch');return {id:JSON.stringify(m),move:m,state:result.state}}
 function children(s){return legal(s).map(m=>child(s,m))}
 function* leafChildren(s,preferred){const moves=legal(s);moves.sort((a,b)=>Number(JSON.stringify(b)===preferred)-Number(JSON.stringify(a)===preferred));for(const m of moves)yield child(s,m)}
 const target=level===5&&root.score.white>=1.5&&root.score.black>=1.5&&legal(root).length<=24?6:level;
 const memory=new Map(evidence.map(([k,v])=>[levelEvidenceKey(k),v])),rootKey=key(root)+'|';
 return adversarialSearch(root,target,{evaluate,terminal:s=>!!s.result,children,leafChildren,key,random,rootPenalty:id=>Math.min(220,55*(memory.get(levelEvidenceKey(rootKey+id))||0))},{budget});
}

function gamerEvidenceKey(s,m){return JSON.stringify([s.cells,s.stock,s.score,s.dead,s.turn,s.round,s.result])+'|'+JSON.stringify(m)}

// Server-side isolated search candidate; no eval, no client-provided result.
export function chooseArenaGamerMove(position,entry){
 if(entry?.level!==5||position?.result||!['white','black'].includes(position?.turn)||entry.unit!==position.units?.[position.turn])throw Error('invalid_arena_search');
 const evidence=arenaEvidence(entry.evidence);
 const result=gamerSafeFocus(E,position,{level:5,budget:120000,evidence,random:null});
 if(!result.move||!E.legal(position).some(m=>JSON.stringify(m)===JSON.stringify(result.move)))throw Error('illegal_arena_search');
 return result;
}
