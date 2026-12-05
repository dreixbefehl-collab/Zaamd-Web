// Minimal deterministic DOM for the shared mission event handlers.
// Never deserialize DOM, callbacks, state or source code from a client.
import {mission02ReplayEngine} from './mission02-replay.generated.mjs';
export const MISSION02_MAX_INPUTS=240;
function element(){
 const classes=new Set();
 return {children:[],hidden:false,disabled:false,paused:true,textContent:'',style:{setProperty(){}},
  classList:{add(...xs){xs.forEach(x=>classes.add(x))},remove(...xs){xs.forEach(x=>classes.delete(x))},contains(x){return classes.has(x)},toggle(x,value){if(value===undefined)value=!classes.has(x);if(value)classes.add(x);else classes.delete(x);return value}},
  append(...xs){this.children.push(...xs)},prepend(...xs){this.children.unshift(...xs)},replaceChildren(...xs){this.children=xs},
  setAttribute(){},removeAttribute(){},addEventListener(){},querySelectorAll(){return []},querySelector(){return null},remove(){},pause(){this.paused=true},load(){},play(){return Promise.resolve()},onclick:null};
}
export function createMission02Replay(){
 const elements=new Map();
 const document={body:element(),getElementById(id){if(!elements.has(id))elements.set(id,element());return elements.get(id)},createElement:element,querySelectorAll(){return []}};
 const storage=new Map();
 const localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
 const window={localStorage,sessionStorage:localStorage,ZaamdBattleSound:{unlock(){},isEnabled(){return false},play(){}},addEventListener(){}};
 const game=mission02ReplayEngine({document,window,setTimeout:()=>1,clearTimeout(){},clearInterval(){},confirm:()=>true});
 const state=()=>game.state();
 function input(event){
  if(state().phase!=='play'||state().turn!=='white')return false;
  if(!Array.isArray(event)||event.length!==2||!['board','action'].includes(event[0])||!Number.isSafeInteger(event[1])||event[1]<0)return false;
  const list=event[0]==='board'?game.board.children:game.actions.children;
  const target=list[event[1]];
  if(!target||target.disabled||typeof target.onclick!=='function')return false;
  target.onclick();
  // CPU receives its actual turn, independently of the submitted event log.
  const s=state();if(s.phase==='play'&&s.turn==='black')game.cpuAct();
  const after=state();
  if(after.phase!=='end'&&(after.phase!=='play'||after.turn!=='white'))throw Error('unexpected replay phase');
  return true;
 }
 return {state,input,actions:()=>game.actions.children.map(e=>({text:e.textContent,disabled:e.disabled}))};
}
export function verifyMission02Replay(events){
 const invalid=reason=>({verified:false,reason});
 if(!Array.isArray(events)||events.length===0||events.length>MISSION02_MAX_INPUTS)return invalid('invalid_events');
 try{
  const game=createMission02Replay();
  for(let i=0;i<events.length;i++){
   if(game.state().phase==='end')return invalid('after_result');
   if(!game.input(events[i]))return invalid('illegal_action');
  }
  const s=game.state();
  if(s.phase!=='end'||!['white','black'].includes(s.winner))return invalid('unfinished');
  return {verified:true,mission:'mission02',version:1,won:s.winner==='white'};
 }catch{return invalid('replay_error')}
}
