// Shared CPU BATTLE / ARENA playback. Never changes authoritative combat events.
import {MACHINES,seededRandom,priority} from './engine.mjs';
export const PIPS = Object.freeze({
 1:[[50,50]],2:[[27,27],[73,73]],3:[[27,27],[50,50],[73,73]],
 4:[[27,27],[73,27],[27,73],[73,73]],
 5:[[27,27],[73,27],[50,50],[27,73],[73,73]],
 6:[[27,25],[73,25],[27,50],[73,50],[27,75],[73,75]]
});
export const PILOT_PAGES=Object.freeze(Object.fromEntries(['bull','fan','oath','gil','emperor','shield','sword','cannon','arkin','ray','arts','jake'].map((id,i)=>[id,i+1])));
export const MACHINE_PAGES=Object.freeze({knight:[13,14,15],general:[16],scholar:[17],officer:[18],emperor:[19],guard:[20],king:[21],soldier:[22]});
export const INTRO_DURATION_MS=2540;
// v1 retained for already running or archived broadcasts. New presentation is slower only; RNG/results unchanged.
export const PRESENTATION_VERSION=2;
export const tempoFor=version=>version===2?2.4:1;
export const introDuration=version=>Math.round(INTRO_DURATION_MS*tempoFor(version));
const hold=(ms,version,reduced)=>reduced?0:Math.round(ms*tempoFor(version));
export function* openingFrames({reducedMotion=false,version=1}={}){
 for(const side of ['white','black']){
  for(let i=0;i<4;i++)yield {kind:'intro',keys:[side+':'+i+':machine'],label:side.toUpperCase()+' TEAM',cue:'flip',duration:hold(150,version,reducedMotion)};
  yield {kind:'intro',keys:Array.from({length:4},(_,i)=>side+':'+i+':pilot'),label:side.toUpperCase()+' / PILOTS',cue:'reveal-team',duration:hold(420,version,reducedMotion)};
 }
 yield {kind:'intro',keys:[],label:'BATTLE START',duration:hold(500,version,reducedMotion)};
}
const timings={duel:260,form:420,'form-break':650,'form-clash':350,conversion:400,judge:160,'sp-check':220,ability:320,attack:260,damage:280,destroy:420,heal:240,reversal:500};
export function* frames(match,{visualSeed=8743,reducedMotion=false,version=1}={}) {
 const rng=seededRandom(visualSeed);
 for(const event of match.events){
  if(event.type!=='roll'){yield {kind:'event',event,duration:hold(timings[event.type]??0,version,reducedMotion)};continue;}
  const raw=event.raw;
  // Both sides begin rolling together. Reveal one complete side first,
  // ordered by base SP, original slot, then white. No combat RNG changes.
  const participants=event.units.map(id=>{
   const [side,slot]=id.split(':');
   return {...match.configs[side][Number(slot)],side,slot:Number(slot)};
  });
  const order=raw.map((row,i)=>row?i:null).filter(i=>i!==null).sort((a,b)=>priority(participants[a],participants[b]));
  const offsets=[];
  let end=100;
  for(const i of order){offsets[i]=end+200;end=offsets[i]+(raw[i].length-1)*150;}
  const settledAt=(i,j)=>offsets[i]+j*150;
  if(!reducedMotion){
   for(let elapsed=0;elapsed<end;elapsed+=50){
    const locked=raw.map((row,i)=>row?.map((_,j)=>elapsed>=settledAt(i,j))??null);
    yield {kind:'dice',units:event.units,additional:event.additional,locked,faces:raw.map((row,i)=>row?.map((v,j)=>locked[i][j]?v:1+Math.floor(rng()*6))??null),duration:hold(50,version,false)};
   }
  }
  yield {kind:'dice',units:event.units,additional:event.additional,locked:raw.map(x=>x?.map(()=>true)??null),faces:raw.map(x=>x?.slice()??null),duration:hold(250,version,reducedMotion)};
 }
 yield {kind:'finish',winner:match.winner,unresolved:match.unresolved,duration:0};
}
export function initialPlayback(configs) {
 const units={};
 for(const side of ['black','white'])configs[side].forEach((c,i)=>{const id=side+':'+i;units[id]={...c,id,hp:MACHINES[c.machine].hp,form:1,lostForms:[],destroyed:false};});
 return {units,dice:null,duel:null,highlight:null,phase:'ready',winner:null,unresolved:null};
}
export function applyFrame(state,frame) {
 if(frame.kind==='dice')return {...state,dice:{units:frame.units,faces:frame.faces.map(x=>x?.slice()??null),locked:frame.locked,additional:frame.additional},highlight:null,phase:'roll'};
 if(frame.kind==='finish')return {...state,highlight:null,winner:frame.winner,unresolved:frame.unresolved,phase:'finish'};
 const e=frame.event;
 const update=(id,changes)=>({...state.units,[id]:{...state.units[id],...changes}});
 let next={...state,highlight:null,phase:e.type};
 switch(e.type){
  case 'duel':return {...next,duel:[e.attacker,e.defender],dice:null,highlight:e.attacker};
  case 'form-break':return {...next,units:update(e.unit,{form:1,lostForms:e.lostForms.slice()}),highlight:e.unit};
  case 'form':return {...next,units:update(e.unit,{form:e.form}),highlight:e.unit};
  case 'conversion':{
   const dice=state.dice,faces=dice.faces.map(x=>x?.slice()??null);
   for(const j of e.indices)faces[dice.units.indexOf(e.target)][j]=e.to;
   return {...next,dice:{...dice,faces},highlight:e.source};
  }
  case 'ability':return {...next,highlight:e.source};
  case 'attack':return {...next,highlight:e.from};
  case 'damage':return {...next,units:update(e.to,{hp:e.hp}),highlight:e.to};
  case 'destroy':return {...next,units:update(e.unit,{hp:0,destroyed:true}),highlight:e.unit};
  case 'heal':return {...next,units:update(e.unit,{hp:e.hp}),highlight:e.source};
  case 'reversal':return {...next,highlight:e.winner};
  default:return next;
 }
}
