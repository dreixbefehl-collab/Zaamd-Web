// Reconstruct CPU matches from a server-issued seed and recorded player inputs.
import {createCpuSession} from './friend-cpu.mjs';
export const PROOF_VERSION=1,MAX_EVENTS=5000,MAX_DURATION=45*60_000;
const difficulties=new Set(['NORMAL','HARD','GAMER']);
const actions=new Set(['status','hand','unit','side','place','confirm','battle','cpuSetup']);
export function seededRandom(seed){
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('invalid_seed');
 let s=seed>>>0;
 return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
}
const invalid=reason=>({verified:false,reason});
export function verifyCpuReplay(engine,ticket,events){
 if(ticket?.version!==PROOF_VERSION||!difficulties.has(ticket.difficulty)||!Number.isInteger(ticket.seed)||ticket.seed<0||ticket.seed>0xffffffff)return invalid('invalid_ticket');
 if(!Array.isArray(events)||!events.length||events.length>MAX_EVENTS)return invalid('invalid_events');
 try{
  // Relative timestamps avoid trusting the device's wall clock.
  const cpu=createCpuSession(engine,seededRandom(ticket.seed),0,ticket.difficulty,true);
  let previous=0,lastStep=0,last=null;
  for(const e of events){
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
   const tickGrace=kind==='step'?8000:2500;
   const setupGrace=last&&kind==='step'?8000:2500;
   if(!battle&&setupCpuPending&&at-lastStep>2500&&
      (at-lastStep>setupGrace||Number.isFinite(last?.deadline)&&at>=last.deadline))return invalid('missing_cpu_tick');
   if(cpuTurn&&at>Math.max(lastStep,battle.startedAt)+2500&&
      (at>Math.max(lastStep,battle.startedAt)+tickGrace||at>=battle.deadline))return invalid('missing_cpu_tick');
   let v;
   if(kind==='step'&&e.length===3&&typeof action==='boolean'){lastStep=at;v=cpu.step(at,action);}
   else if(kind==='request'&&e.length===4&&actions.has(action)&&data&&typeof data==='object'&&!Array.isArray(data)){
    // Never forward client-supplied seat, room code, token or injected result.
    const allowed={cpuSetup:['playerUnit','cpuUnit','playerSide','dialogue'],status:['dialogue'],hand:['value','round','dialogue'],unit:['value','dialogue'],side:['value','dialogue'],place:['side','index','value','dialogue'],confirm:['side','dialogue'],battle:['command','revision','dialogue']}[action];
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
    if(e!==events.at(-1))return invalid('after_result');
    const result=last.battle.result;
    return {verified:true,won:result.winner===(last.white==='host'?'white':'black'),difficulty:ticket.difficulty,elapsed:at};
   }
  }
  return invalid('unfinished');
 }catch{return invalid('replay_error');}
}
