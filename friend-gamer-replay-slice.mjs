// Prototype only. The caller MUST keep the checkpoint, ticket, and immutable
// event list in trusted server storage. Never accept a client checkpoint.
// Each slice performs at most one expensive CPU search; all input validation
// remains identical to the legacy full replay. Not connected to production.
import {createCpuSession} from './friend-cpu.mjs';
import {seededRandom,MAX_EVENTS,MAX_DURATION} from './friend-cpu-replay.mjs';
const actions=new Set(['status','hand','unit','side','place','confirm','battle']);
const invalid=reason=>({verified:false,reason});
export function verifyGamerReplaySlice(engine,ticket,events,checkpoint=null,{gamerPolicy,eventsPerSlice=500}={}){
 if(ticket?.version!==2||ticket.difficulty!=='GAMER'||typeof gamerPolicy!=='function'||!Number.isInteger(ticket.seed)||ticket.seed<0||ticket.seed>0xffffffff)return invalid('invalid_ticket');
 if(!Array.isArray(events)||!events.length||events.length>MAX_EVENTS)return invalid('invalid_events');
 try{
  // Relative timestamps avoid trusting the device's wall clock.
  const raw=seededRandom(ticket.seed);
  let draws=checkpoint?.draws??0,searches=0;
  if(!Number.isInteger(draws)||draws<0||draws>100000)throw Error('invalid internal checkpoint');
  for(let j=0;j<draws;j++)raw();
  const cpu=createCpuSession(engine,()=>{draws++;return raw()},0,ticket.difficulty,true,null,{
   checkpoint:checkpoint?.cpu,gamerPolicy:b=>{searches++;return gamerPolicy(b)}
  });
  let previous=checkpoint?.previous??0,lastStep=checkpoint?.lastStep??0,last=checkpoint?.last??null,thinking=checkpoint?.thinking??null;
  const first=checkpoint?.next??0;
  if(!Number.isInteger(first)||first<0||first>=events.length||!Number.isInteger(eventsPerSlice)||eventsPerSlice<1||eventsPerSlice>500)throw Error('invalid internal checkpoint');
  for(let i=first;i<events.length;i++){const e=events[i];
   if(!Array.isArray(e)||!Number.isSafeInteger(e[0])||e[0]<previous||e[0]>MAX_DURATION||e[0]-previous>MAX_DURATION)return invalid('invalid_time');
   const [at,kind,action,data]=e;previous=at;
   const battle=last?.battle;
   const cpuTurn=battle&&battle.turn===(last.white==='host'?'black':'white');
   const setupCpuPending=!last||
    last.phase==='rps'&&last.submitted||
    last.phase==='unit_winner'&&last.winner==='guest'||
    last.phase==='unit_loser'&&last.winner==='host'||
    last.phase==='side'&&last.winner==='guest'||
    last.phase==='placement'&&last.placing===(last.white==='host'?'black':'white');
   // A mobile browser can delay its next tick during animations or brief
   // scheduling stalls. Permit a bounded late actual tick, never a player
   // request in its place or an overdue CPU deadline.
   const tickGrace=kind==='step'||kind==='think'?8000:2500;
   const setupGrace=last&&kind==='step'?8000:2500;
   if(!battle&&setupCpuPending&&at-lastStep>2500&&
      (at-lastStep>setupGrace||Number.isFinite(last?.deadline)&&at>=last.deadline))return invalid('missing_cpu_tick');
   if(!thinking&&cpuTurn&&at>Math.max(lastStep,battle.startedAt)+2500&&
      (at>Math.max(lastStep,battle.startedAt)+tickGrace||at>=battle.deadline))return invalid('missing_cpu_tick');
   // A v2 asynchronous search may span multiple seconds. Accept a long
   // gap only after a verified CPU-ready marker and before its own deadline.
   // No player request, repeated start, or timeout victory during that gap.
   if(thinking){
    if(kind!=='step'||e.length!==3||typeof action!=='boolean'||!cpuTurn||
       battle.revision!==thinking.revision||at>=thinking.deadline||
       at-thinking.at>85000)return invalid('missing_cpu_tick');
    const position=cpu.gamerPending(at);
    if(!position||position.revision!==thinking.revision)return invalid('missing_cpu_tick');
    thinking=null;
   }
   let v;
   if(kind==='think'&&e.length===2){
    const position=cpu.gamerPending(at);
    if(!cpuTurn||!position||position.revision!==battle.revision)return invalid('invalid_event');
    thinking={at,revision:position.revision,deadline:position.deadline};
   }else if(kind==='step'&&e.length===3&&typeof action==='boolean'){lastStep=at;v=cpu.step(at,action);}
   else if(kind==='request'&&e.length===4&&actions.has(action)&&data&&typeof data==='object'&&!Array.isArray(data)){
    // Never forward client-supplied seat, room code, token or injected result.
    const allowed={status:['dialogue'],hand:['value','round','dialogue'],unit:['value','dialogue'],side:['value','dialogue'],place:['side','index','value','dialogue'],confirm:['side','dialogue'],battle:['command','revision','dialogue']}[action];
    // Older UI setup buttons included the current RPS round on unit/side.
    // It was ignored by the game engine. Accept only that matching legacy
    // field; all other unexpected keys remain rejected.
    const legacyRound=(action==='unit'||action==='side')&&Object.hasOwn(data,'round')&&Number.isInteger(data.round)&&data.round===last?.round;
    if(Object.keys(data).some(k=>!allowed.includes(k)&&!(k==='round'&&legacyRound)))return invalid('invalid_input');
    if(data.command?.kind==='resign')return invalid('resign');
    v=cpu.request(action,data,at);
   }else return invalid('invalid_event');
   if(v?.status!==undefined&&v.status!==200)return invalid('illegal_action');
   if(v?.body?.game)last=v.body.game;
   // A jump from a player turn into an overdue CPU turn must not create
   // reward-eligible wins by starving the local opponent of turns.
   const replayBattle=last?.battle,cpuSide=last?.white==='host'?'black':'white';
   if(replayBattle&&((replayBattle.timeouts?.[cpuSide]??0)>0||
      replayBattle.result?.reason==='時間切れ'&&replayBattle.clock?.[cpuSide]===0))return invalid('missing_cpu_tick');
   if(last?.battle?.result){
    if(i!==events.length-1)return invalid('after_result');
    const result=last.battle.result;
    return {verified:true,won:result.winner===(last.white==='host'?'white':'black'),difficulty:ticket.difficulty,elapsed:at};
   }
   if(i+1<events.length&&(searches>0||i-first+1>=eventsPerSlice)){
    return {pending:true,checkpoint:{next:i+1,previous,lastStep,last:JSON.parse(JSON.stringify(last)),thinking,draws,cpu:cpu.checkpoint()},searches};
   }
  }
  return invalid('unfinished');
 }catch{return invalid('replay_error');}
}
