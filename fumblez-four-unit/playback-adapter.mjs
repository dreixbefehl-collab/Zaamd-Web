// Reuse the legacy dice/impact animation timeline, without legacy combat stats.
import {frames,openingFrames} from '../fumblez/playback.mjs';
const id=x=>typeof x!=='string'?x:x.replace(/^(white|black)(\d)$/,'$1:$2');
export function playbackMatch(start,duels,end){
 const configs=Object.fromEntries(['white','black'].map(side=>[side,start.teams[side].map(u=>({machine:u.machine,pilot:u.pilot}))]));
 const events=[];
 for(const d of duels){
  events.push({type:'duel',attacker:id(d.attacker),defender:id(d.target)});
  const pendingConversions=[];
  for(const e of d.events){
   if(e.kind==='conversion'){pendingConversions.push(e);continue;}
   const unit=id(e.id),from=id(e.from),to=id(e.to),units=e.units?.map(id);
   switch(e.kind){
    case 'roll':events.push({type:'roll',units,raw:e.raw,values:e.values,additional:e.additional});for(const c of pendingConversions.splice(0))events.push({...c,type:'conversion',unit:id(c.id),card:id(c.card)});break;
    case 'form':events.push({type:'form',unit,form:e.form,...(e.reason?{reason:e.reason}:{})});break;
    case 'judge':events.push({type:'judge',units:[id(d.attacker),id(d.target)],winner:e.winner==null?null:e.winner===d.attacker?0:1});break;
    case 'damage':events.push({type:'damage',from,to:unit,amount:e.amount,hp:e.hp,kind:e.reason,source:id(e.card)});break;
    case 'defeat':events.push({type:'destroy',unit});break;
    case 'heal':events.push({type:'heal',unit,source:id(e.card),amount:e.amount,hp:e.hp});break;
    case 'attack':events.push({type:'attack',from,to,amount:e.amount,attack:e.attack,df:e.df,diceCount:e.diceCount});break;
    default:events.push({...e,type:e.kind,unit,card:id(e.card)});
   }
  }
 }
 return {configs,events,winner:end.winner,unresolved:end.reason};
}
export function* candidateFrames(start,duels,end,options={}){
 yield* openingFrames(options);
 // Candidate-only timing; public broadcasts and other modes are untouched.
 // Reduced motion suppresses movement, not reading time.
 for(const frame of frames(playbackMatch(start,duels,end),{...options,hitCheckTiming:true})){
  if(frame.kind==='dice'&&frame.additional&&frame.hitCheckStart){
   yield {kind:'hit-intro',units:frame.units,faces:frame.faces,locked:frame.locked,duration:1200};
  }
  if(frame.kind==='dice'&&frame.active===null&&frame.locked.every(row=>!row||row.every(Boolean))){
   yield {...frame,duration:frame.additional?2000:1800,readable:true};continue;
  }
  if(frame.kind==='finish'){yield {...frame,duration:2000,readable:true};continue;}
  const type=frame.event?.type;
  // First show the actual source card; only the subsequent event changes HP.
  if(frame.kind==='event'&&['damage','heal'].includes(type)&&frame.event.source){
   yield {kind:'pilot-lead',event:frame.event,duration:650,readable:true};
  }
  const holds={duel:1300,judge:1700,'hit-result':1600,miss:1500,ability:1600,counter:1400,conversion:1800,heal:1500,damage:1200,destroy:1700};
  if(frame.kind==='event'&&Object.hasOwn(holds,type)){yield {...frame,duration:holds[type],readable:true};continue;}
  yield frame;
 }
}
