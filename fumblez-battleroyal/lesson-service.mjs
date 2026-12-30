import {steps} from './inma-lesson.mjs';
import {GUEST_KEY} from '../rear-line-guests.mjs';
import {profileFields} from '../player-account.mjs';
import {recordPrologueProgress} from '../rear-line-analytics.mjs';
const ok=body=>({status:200,body});
const bad={status:409,body:{error:'selection_closed'}};
export async function lessonRequest(tx,playerKey,actor,input,now,newId,{released=false}={}){
 if(!input||typeof input!=='object'||Array.isArray(input))return bad;
 if(released&&input.mode==='lesson-entry'&&Object.keys(input).length===1)return ok({first:actor.brPrologueSeenV1!==true});
 const key=(released?'br:public-prologue:1:':'br:owner-lesson:2:')+actor.id;
 let save=await tx.get(key);
 if(input.mode==='lesson-read')return ok({...save??{phase:'none'},playerName:actor.name||'名無しの騎士',playerIcon:actor.guest?'guest':profileFields(actor).icon});
 if(input.mode==='lesson-start'){
  if(released){
   const accountKey=actor.guest?GUEST_KEY:playerKey,records=await tx.get(accountKey)??[],record=records.find(p=>p.id===actor.id);
   if(!record)return bad;
   if(record.brPrologueSeenV1!==true){record.brPrologueSeenV1=true;await tx.put(accountKey,records);}
  }
  save={phase:'lesson',id:newId(),cursor:0};
  await tx.put(key,save);if(released)await recordPrologueProgress(tx,now,actor,save.id,'loading');return ok(save);
 }
 if(!save||input.id!==save.id)return bad;
 const reachable=index=>Number.isSafeInteger(index)&&index>=save.cursor&&index<steps.length&&!steps.slice(save.cursor,index).some(s=>s.kind);
 if(released&&input.mode==='lesson-progress'&&save.phase==='lesson'){
  if(Object.keys(input).sort().join(',')!=='id,index,mode'||!reachable(input.index))return bad;
  await recordPrologueProgress(tx,now,actor,save.id,'scene',input.index);return ok({ok:true});
 }
 if(released&&input.mode==='lesson-skip'&&save.phase==='lesson'){await tx.delete(key);await recordPrologueProgress(tx,now,actor,save.id,'skip',reachable(input.index)?input.index:save.cursor);return ok({phase:'none'});}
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
 await tx.put(key,save);if(released)await recordPrologueProgress(tx,now,actor,save.id,save.phase==='reward'?'complete':'scene',input.index);return ok(save);
}
