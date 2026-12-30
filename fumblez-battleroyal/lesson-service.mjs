import {steps} from './inma-lesson.mjs';
const ok=body=>({status:200,body});
const bad={status:409,body:{error:'selection_closed'}};
export async function lessonRequest(tx,playerKey,actor,input,now,newId){
 const key='br:owner-lesson:2:'+actor.id;
 let save=await tx.get(key);
 if(input.mode==='lesson-read')return ok({...save??{phase:'none'},playerName:actor.name||'名無しの騎士'});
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
 }else return bad;
 await tx.put(key,save);return ok(save);
}
