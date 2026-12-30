import {steps} from './inma-lesson.mjs';
import {addChips,chipFields} from '../player-account.mjs';
import {creditGuestBattleRoyal} from './guest-service.mjs';
const ok=body=>({status:200,body});
const bad={status:409,body:{error:'selection_closed'}};
export async function lessonRequest(tx,playerKey,actor,input,now,newId){
 const key='br:lesson:1:'+actor.id;
 let save=await tx.get(key);
 if(input.mode==='lesson-read')return ok(save??{phase:'none'});
 if(input.mode==='lesson-start'){
  save={phase:'lesson',id:newId(),cursor:0};
  await tx.put(key,save);return ok(save);
 }
 if(!save||input.id!==save.id)return bad;
 if(input.mode==='lesson-ack'&&save.phase==='reward'){
  await tx.delete(key);return ok({phase:'none'});
 }
 if(input.mode!=='lesson-step'||save.phase!=='lesson'||!Number.isInteger(input.index)||
   input.index<save.cursor||input.index>=steps.length)return bad;
 // Narration and effects are local. Never step past an unanswered prompt.
 if(steps.slice(save.cursor,input.index).some(s=>s.kind))return bad;
 const s=steps[input.index];
 if(input.pause===true)save.cursor=input.index;
 else if(s.kind&&input.answer===s.answer)save.cursor=input.index+1;
 else if(input.index===steps.length-1&&input.answer==='next'){
  save.phase='reward';save.chips=0;
  if(actor.guest){
   save.guest=true;save.chips=await creditGuestBattleRoyal(tx,actor.id,15,now,{guide:true});
  }else{
   const players=await tx.get(playerKey)??[],p=players.find(x=>x.id===actor.id);
   if(!p)return bad;
   if(!p.battleRoyalGuideCompletedV1){
    const before=chipFields(p).chips;addChips(p,15,now);
    save.chips=chipFields(p).chips-before;p.battleRoyalGuideCompletedV1=true;
    await tx.put(playerKey,players);
   }
  }
 }else return bad;
 await tx.put(key,save);return ok(save);
}
