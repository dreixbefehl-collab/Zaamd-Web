// Minimal deterministic DOM for the shared mission event handlers.
// Never deserialize DOM, callbacks, state or source code from a client.
import {mission02ReplayEngine} from './mission02-replay.generated.mjs';
import {mission03ReplayEngine} from './mission03-replay.generated.mjs';
import {mission04ReplayEngine} from './mission04-replay.generated.mjs';
import {mission05ReplayEngine} from './mission05-replay.generated.mjs';
import {mission06ReplayEngine} from './mission06-replay.generated.mjs';
import {mission07ReplayEngine} from './mission07-replay.generated.mjs';
import {mission08ReplayEngine} from './mission08-replay.generated.mjs';
import {mission08winReplayEngine} from './mission08win-replay.generated.mjs';
const engines=Object.freeze({mission02:mission02ReplayEngine,mission03:mission03ReplayEngine,mission04:mission04ReplayEngine,mission05:mission05ReplayEngine,mission06:mission06ReplayEngine,mission07:mission07ReplayEngine,mission08:mission08ReplayEngine,mission08win:mission08winReplayEngine});
export const MISSION02_MAX_INPUTS=240;
// Deterministic computational ceiling, independent of client clocks and
// Cloudflare's elapsed-time clock. Exceeding it rejects proof, never awards.
// The limit is provisional until full mission load tests establish headroom.
export const MISSION_MAX_RANGE_WORK=2000000;
class ReplayWorkLimit extends Error{}
function element(){
 const classes=new Set();
 return {children:[],hidden:false,disabled:false,paused:true,textContent:'',style:{setProperty(){}},
  classList:{add(...xs){xs.forEach(x=>classes.add(x))},remove(...xs){xs.forEach(x=>classes.delete(x))},contains(x){return classes.has(x)},toggle(x,value){if(value===undefined)value=!classes.has(x);if(value)classes.add(x);else classes.delete(x);return value}},
  append(...xs){this.children.push(...xs)},prepend(...xs){this.children.unshift(...xs)},replaceChildren(...xs){this.children=xs},
  setAttribute(){},removeAttribute(){},addEventListener(){},querySelectorAll(){return []},querySelector(){return null},remove(){},pause(){this.paused=true},load(){},play(){return Promise.resolve()},onclick:null};
}
export function createMissionReplay(mission,maxWork=MISSION_MAX_RANGE_WORK){
 if(!Number.isSafeInteger(maxWork)||maxWork<1||maxWork>MISSION_MAX_RANGE_WORK)throw Error('invalid work budget');
 let work=0;
 const chargeWork=()=>{if(++work>maxWork)throw new ReplayWorkLimit('work_limit')};
 if(!Object.hasOwn(engines,mission))throw Error('unsupported mission');
 const elements=new Map();
 const document={body:element(),getElementById(id){if(!elements.has(id))elements.set(id,element());return elements.get(id)},createElement:element,createTextNode(text){return {textContent:String(text)}},querySelectorAll(){return []}};
 const storage=new Map();
 const localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
 const window={localStorage,sessionStorage:localStorage,ZaamdBattleSound:{unlock(){},isEnabled(){return false},play(){}},addEventListener(){}};
 const game=engines[mission]({document,window,setTimeout:()=>1,clearTimeout(){},clearInterval(){},confirm:()=>true,chargeWork});
 const state=()=>game.state();
 function input(event){
  if(!['play','placement'].includes(state().phase)||state().turn!=='white')return false;
  if(!Array.isArray(event)||event.length!==2||!['board','action'].includes(event[0])||!Number.isSafeInteger(event[1])||event[1]<0)return false;
  const list=event[0]==='board'?game.board.children:game.actions.children;
  const target=list[event[1]];
  if(!target||target.disabled||typeof target.onclick!=='function')return false;
  target.onclick();
  // CPU receives its actual turn, independently of the submitted event log.
  const s=state();if(s.phase==='play'&&s.turn==='black')game.cpuAct();
  const after=state();
  if(after.phase!=='end'&&(!['play','placement'].includes(after.phase)||after.turn!=='white'))throw Error('unexpected replay phase');
  return true;
 }
 return {state,input,actions:()=>game.actions.children.map(e=>({text:e.textContent,disabled:e.disabled})),work:()=>work};
}
export const createMission02Replay=()=>createMissionReplay('mission02');
export function verifyMissionReplay(mission,events,maxWork=MISSION_MAX_RANGE_WORK){
 const invalid=reason=>({verified:false,reason});
 if(!Array.isArray(events)||events.length===0||events.length>MISSION02_MAX_INPUTS)return invalid('invalid_events');
 try{
  if(!Object.hasOwn(engines,mission))return invalid('invalid_mission');
  const game=createMissionReplay(mission,maxWork);
  for(let i=0;i<events.length;i++){
   if(game.state().phase==='end')return invalid('after_result');
   if(!game.input(events[i]))return invalid('illegal_action');
  }
  const s=game.state();
  if(s.phase!=='end'||!['white','black'].includes(s.winner))return invalid('unfinished');
  return {verified:true,mission,version:1,won:s.winner==='white'};
 }catch(e){return invalid(e instanceof ReplayWorkLimit?'work_limit':'replay_error')}
}

export const verifyMission02Replay=events=>verifyMissionReplay('mission02',events);
