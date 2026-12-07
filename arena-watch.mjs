// Local CPU WATCH prototype. Shared battle rules and policies, no account or network APIs.
import * as battle from './friend-battle.mjs';
import {transition} from './friend-room.mjs';
import {createCpuSession} from './friend-cpu.mjs';
import {seededRandom} from './friend-cpu-replay.mjs';
import {ARENA_UNITS,arenaEvidence} from './arena-entry.mjs';
export const ARENA_NAME='EXPECT Z ARENA';
export const ARENA_TAGLINE='勝敗を予想しろ！';
const E={...battle,transition};
const sides=['white','black'];
const copy=x=>JSON.parse(JSON.stringify(x));
function config(value){
 if(!ARENA_UNITS.includes(value?.unit)||!['NORMAL','HARD','GAMER'].includes(value?.difficulty))throw Error('invalid_watch_config');
 const level=value.difficulty==='GAMER'?value.level:undefined;
 if(value.difficulty==='GAMER'&&(!Number.isInteger(level)||level<1||level>5))throw Error('invalid_watch_level');
 return Object.freeze({unit:value.unit,difficulty:value.difficulty,level,evidence:arenaEvidence(value.difficulty==='GAMER'?(value.evidence??[]):[])});
}
export function createCpuWatch({white,black,seed=0,search,start=0}={}){
 const configs={white:config(white),black:config(black)};
 if(!Number.isSafeInteger(start)||start<0)throw Error('invalid_watch_time');
 if(sides.some(s=>configs[s].difficulty==='GAMER')&&typeof search!=='function')throw Error('missing_watch_search');
 const random=seededRandom(seed),rooms={},code='000001';
 const tokens={host:'a'.repeat(64),guest:'b'.repeat(64)};
 function call(seat,action,data={}){
  const v=transition(rooms,action,{code,token:tokens[seat],dialogue:false,...data},start,()=>code,()=>tokens[seat]);
  if(v.status!==200)throw Error('watch_setup_'+v.body.error);
  return v.body.game;
 }
 call('host','create');call('guest','join');call('host','ready');call('guest','ready');
 call('host','hand',{round:1,value:'rock'});call('guest','hand',{round:1,value:'scissors'});
 call('host','unit',{value:configs.white.unit});call('guest','unit',{value:configs.black.unit});call('host','side',{value:'white'});
 for(const side of sides){
  const seat=side==='white'?'host':'guest',slots=side==='white'?[27,31,32,33]:[7,1,2,3];
  const remaining=[...call(seat,'status').pool];
  for(const index of slots){const value=remaining.splice(Math.floor(random()*remaining.length),1)[0];call(seat,'place',{side,index,value})}
  call(seat,'confirm',{side});
 }
 let state=copy(rooms[code].game.battle),busy=false,cancelled=false;
 const policies={};
 for(const side of sides)if(configs[side].difficulty!=='GAMER')policies[side]=createCpuSession(E,random,start,configs[side].difficulty);
 function view(){return copy(state)}
 function cancel(){cancelled=true}
 async function step({elapsed=1000}={}){
  if(cancelled||state.result)return view();
  if(busy)throw Error('watch_busy');
  if(!Number.isSafeInteger(elapsed)||elapsed<0)throw Error('invalid_watch_elapsed');
  busy=true;
  try{
   const current=state,side=current.turn,cfg=configs[side],at=current.startedAt+elapsed;
   if(at>=current.deadline){if(!cancelled)state=battle.advanceBattle(copy(current),at);return view()}
   const command=cfg.difficulty==='GAMER'?await search(copy(current),{level:cfg.level,evidence:cfg.evidence.map(x=>[...x]),side}):policies[side].chooseBattle(copy(current),at);
   if(cancelled)return view();
   if(!command||command.kind==='resign')throw Error('invalid_watch_move');
   const next=battle.applyBattle(current,side,command,at,current.revision);
   if(!next.state)throw Error('illegal_watch_move');
   state=next.state;
   return view();
  }finally{busy=false}
 }
 return {view,step,cancel,status:()=>({busy,cancelled,finished:!!state.result})};
}
