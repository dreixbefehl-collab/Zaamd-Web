// Local prototype / authoritative engine adapter. No network or chip grants here.
// Every choice is fixed before the shared selection window opens. Dice faces are
// generated only after the deadline, never by the rolling animation.
import {newBattle,beginDuel,finishDuel,relocate,setForm,stats,pilotIds} from './battle.mjs';
import {canChooseKnightForm} from './pilot-basics.mjs';
import {neighbours,selectRoll} from './core.mjs';
import {SELECTION_MS,createRun,advanceRun} from './session.mjs';
const copyPlay=x=>JSON.parse(JSON.stringify(x));
const rollFaces=(n,rng)=>Array.from({length:n},()=>1+Math.floor(rng()*6));
const selectAuto=(p,form,rng)=>selectRoll(form?p.formCounts:p.counts,form?p.formBag:p.bag,null,rng);
function optionTable(b,kind){
 if(kind==='form')return {[b.turn]:{form:[1,2,3]}};
 if(kind==='relocate')return {[b.pending.killer]:{move:[false,true]}};
 return Object.fromEntries(b.ring.map(id=>[id,{dice:[1,2,3],...(id===b.turn?{target:b.ring.filter(x=>x!==id)}:{})}]));
}
// Presentation timing only. Selection duration and combat rules are unchanged.
export const FORM_SHOWCASE_MS=1000;
export const RESULT_ROLL_MS=600, RESULT_NORMAL_MS=900, RESULT_EXTRA_MS=1000, RESULT_IMPACT_MS=1500;
export function resultDuration(events){
 return RESULT_ROLL_MS+RESULT_NORMAL_MS+RESULT_IMPACT_MS+(events.some(e=>e.kind==='extra-roll'&&e.faces.length)?RESULT_EXTRA_MS:0);
}
export function resultStage(events,deadline,now){
 const remaining=deadline-now;
 if(remaining<=RESULT_IMPACT_MS)return 'impact';
 const hasExtra=events.some(e=>e.kind==='extra-roll'&&e.faces.length);
 if(hasExtra&&remaining<=RESULT_IMPACT_MS+RESULT_EXTRA_MS)return 'extra';
 if(remaining<=RESULT_IMPACT_MS+(hasExtra?RESULT_EXTRA_MS:0)+RESULT_NORMAL_MS)return 'normal';
 return 'rolling';
}
function publicBoard(b){
 return {ring:[...b.ring],players:Object.fromEntries(b.ring.map(x=>{const p=b.players[x];return [x,{id:x,machine:p.machine,pilot:p.pilot,form:p.form,inmaCount:p.inmaCount,cpu:p.cpu,...stats(b,x),abilities:pilotIds(b,x)}];})),scores:{...b.scores},turn:b.turn,round:b.round,winner:b.winner};
}
function openWindow(g,kind,now,rng){
 const b=g.battle,options=optionTable(b,kind),fixed={},updates={},inputs={};
 for(const [id,fields] of Object.entries(options)){
  const p=b.players[id];if(!p.cpu)continue;
  fixed[id]={};updates[id]={};
  for(const field of Object.keys(fields)){
   if(field==='dice'||field==='form'){const r=selectAuto(p,field==='form',rng);fixed[id][field]=r.value;updates[id][field==='form'?'formBag':'bag']=r.bag;}
   else if(field==='target')fixed[id][field]=neighbours(b.ring,id).left;
   else fixed[id][field]=false;
  }
 }
 g.window={id:++g.sequence,kind,options,fixed,updates,inputs,openedAt:now,deadline:now+SELECTION_MS};
}
function openTurn(g,now,rng){
 if(g.battle.winner){g.window=null;return;}
 const p=g.battle.players[g.battle.turn];
 openWindow(g,canChooseKnightForm(p.machine,p.pilot)?'form':'duel',now,rng);
}
export function createMatch(entries,cards,now,rng=Math.random){
 const g={battle:newBattle(entries,cards),sequence:0,window:null};openTurn(g,now,rng);return g;
}
export function choose(g,id,windowId,field,value,now){
 const w=g.window,p=g.battle.players[id];
 if(!w||w.id!==windowId||!p||p.cpu||now<w.openedAt||now>=w.deadline||!w.options[id]?.[field]?.includes(value)||Object.hasOwn(w.inputs[id]??{},field))throw Error('invalid_selection');
 w.inputs[id]={...w.inputs[id],[field]:value};
}
function choice(g,id,field,rng){
 const w=g.window,p=g.battle.players[id];
 if(Object.hasOwn(w.fixed[id]??{},field)){
  if(field==='dice')p.bag=[...w.updates[id].bag];
  if(field==='form')p.formBag=[...w.updates[id].formBag];
  return w.fixed[id][field];
 }
 if(Object.hasOwn(w.inputs[id]??{},field))return w.inputs[id][field];
 if(field==='target')return neighbours(g.battle.ring,id).left;
 if(field==='move')return false;
 const r=selectAuto(p,field==='form',rng);
 if(field==='form')p.formBag=r.bag;else p.bag=r.bag;
 return r.value;
}
export function tickMatch(g,now,rng=Math.random){
 if(!g.window||now<g.window.deadline)return false;
 const kind=g.window.kind,b=g.battle;
 if(kind==='form'){
  const from=b.players[b.turn].form,to=choice(g,b.turn,'form',rng);
  g.battle=setForm(b,to);
  if(from===to)openWindow(g,'duel',now,rng);
  else g.window={id:++g.sequence,kind:'transform',openedAt:now,deadline:now+FORM_SHOWCASE_MS,transformation:{id:b.turn,from,to},options:{},fixed:{},updates:{},inputs:{}};
  return true;
 }
 if(kind==='transform'){openWindow(g,'duel',now,rng);return true;}
 if(kind==='relocate'){g.battle=relocate(b,choice(g,b.pending.killer,'move',rng));openTurn(g,now,rng);return true;}
 const target=choice(g,b.turn,'target',rng),a=choice(g,b.turn,'dice',rng),d=choice(g,target,'dice',rng);
 const before=publicBoard(b);
 g.battle=beginDuel(b,target,rollFaces(a,rng),rollFaces(d,rng));
 if(g.battle.phase==='extra')g.battle=finishDuel(g.battle,rollFaces(g.battle.pending.required,rng));
 // Give confirmed rolls/damage a separate display interval before the next choice.
 g.window={id:++g.sequence,kind:'result',openedAt:now,deadline:now+resultDuration(g.battle.events),before,options:{},fixed:{},updates:{},inputs:{}};
 return true;
}
export function advanceMatch(g,now,rng=Math.random){
 if(g.window?.kind==='result'){
  if(now<g.window.deadline)return false;
  if(g.battle.winner)g.window=null;
  else if(g.battle.phase==='relocate')openWindow(g,'relocate',now,rng);
  else openTurn(g,now,rng);
  return true;
 }
 return tickMatch(g,now,rng);
}
export function publicMatch(g,id){
 const b=g.battle,w=g.window;
 return {...publicBoard(b),events:copyPlay(b.events),window:w?{id:w.id,kind:w.kind,deadline:w.deadline,options:copyPlay(w.options[id]??{}),submitted:copyPlay(w.inputs[id]??{}),...(w.kind==='result'&&w.before?{before:copyPlay(w.before)}:{}),...(w.kind==='transform'?{transformation:copyPlay(w.transformation)}:{})}:null};
}
export function createCpuRun(){return createRun();}
export function nextCpuRun(run,won){return won?advanceRun(run,true):createRun();}
export function cpuEntries(size,player,cards,rng=Math.random){
 if(!Number.isInteger(size)||size<2||size>6)throw Error('invalid_size');
 const pick=xs=>xs[Math.floor(rng()*xs.length)];
 return [{...player,cpu:false},...Array.from({length:size-1},(_,i)=>({id:'cpu'+(i+1),cpu:true,machine:pick(cards.machines).name,pilot:pick(cards.pilots).id,counts:pick([[3,3,3],[5,2,2],[2,5,2],[2,2,5]])}))];
}
