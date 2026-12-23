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
    case 'damage':events.push({type:'damage',from,to:unit,amount:e.amount,hp:e.hp,kind:e.reason});break;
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
 yield* frames(playbackMatch(start,duels,end),{...options,hitCheckTiming:true});
}
