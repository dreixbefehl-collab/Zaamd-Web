import {lessonRequest} from './lesson-service.mjs';
// The public guide runs on the authoritative server. No client result or reward amount.
import {createMatch,advanceMatch,choose,publicMatch} from './deck-play.mjs';
import {guideCpuEntries} from './three-player-stages.mjs';
import {guideWelcomeFor,guideFarewell} from './deck-guide.mjs';
import {addChips,chipFields} from '../player-account.mjs';
import {creditGuestBattleRoyal} from './guest-service.mjs';
export const guideKey=id=>'br:v2:guide:'+id;
const ok=body=>({status:200,body}),bad=(status,error)=>({status,body:{error}});
const me='me',completionField='battleRoyalGuideCompletedV1';
function project(r,now){
 if(!r)return {phase:'none',serverNow:now};
 const phase=r.reward!==undefined?'reward':r.intro<guideWelcomeFor(r.match.battle).length?'intro':r.farewell!==undefined?'farewell':r.victoryUntil!==undefined?'victory':'battle';
 const pages=phase==='intro'?guideWelcomeFor(r.match.battle):phase==='farewell'?guideFarewell(r.match.battle.winner,me):null;
 const index=phase==='intro'?r.intro:r.farewell;
 return {id:r.id,phase,serverNow:now,selected:r.selected,paused:r.pausedAt!==null,match:publicMatch(r.match,me),...(pages?{page:{index,text:pages[index],last:index===pages.length-1}}:{}),...(phase==='victory'?{nextAt:r.victoryUntil}:{}),...(phase==='reward'?{chips:r.reward,...(r.guest?{guest:true}:{})}:{})};
}
export async function guideRequest(tx,playerKey,actor,input,now,{cards,random=Math.random,newId}){
 if(!actor?.id||!Number.isSafeInteger(now)||typeof newId!=='function')return bad(403,'forbidden');
 if(String(input?.mode).startsWith('lesson-'))return lessonRequest(tx,playerKey,actor,input,now,newId);
 const modes={read:['mode'],start:['mode','machine','pilot'],resume:['mode','id'],pause:['mode','id'],end:['mode','id'],choose:['mode','id','windowId','field','value'],advance:['mode','id','phase','page'],ack:['mode','id']};
 const mode=input?.mode;
 if(!Object.hasOwn(modes,mode)||Object.keys(input).length!==modes[mode].length||!modes[mode].every(k=>Object.hasOwn(input,k)))return bad(400,'invalid_input');
 const key=guideKey(actor.id);let r=await tx.get(key);
 if(mode==='start'){
  if(!cards.machines.some(m=>m.name===input.machine)||!cards.pilots.some(p=>p.id===input.pilot&&p.chipPrice===0))return bad(400,'invalid_draft');
  const selected={machine:input.machine,pilot:input.pilot};
  const match=createMatch(guideCpuEntries({id:me,...selected,counts:[3,3,3],formCounts:[3,3,3],defenseCount:5},cards,random),cards,now,random,{opening:true,practice:true,speedReroll:true,instantChoices:true,cpuDifficulty:'NORMAL',fastRules:true,survivalRules:true});
  r={id:newId(),selected,match,intro:0,introVersion:2,pausedAt:null};await tx.put(key,r);return ok(project(r,now));
 }
 if(mode==='read'&&!r)return ok(project(null,now));
 if(!r||mode!=='read'&&input.id!==r.id)return bad(409,'match_changed');
 // Map saved five-page introductions onto the new three-page sequence without skipping the final page or restarting a battle.
 if(r.introVersion!==2){if(r.match.battle.spTurnRules)r.intro=r.intro>=5?3:Math.min(r.intro,2);r.introVersion=2;}
 const phase=project(r,now).phase;
 if(mode==='end'){
  if(phase!=='battle'||!r.match.battle.survivalRules||!r.match.battle.eliminated.includes(me))return bad(409,'match_active');
  await tx.delete(key);return ok(project(null,now));
 }
 if(mode==='ack'){
  if(phase!=='reward')return bad(409,'match_active');
  await tx.delete(key);return ok(project(null,now));
 }
 if(mode==='pause'){
  if(phase==='victory'||phase==='farewell'||phase==='reward')return bad(409,'match_active');
  if(r.pausedAt===null)r.pausedAt=now;
 }else if(mode==='resume'){
  if(r.pausedAt!==null){if(phase==='battle'&&r.match.window){const delta=Math.max(0,now-r.pausedAt);r.match.window.openedAt+=delta;r.match.window.deadline+=delta;}r.pausedAt=null;}
 }else if(mode==='advance'){
  if(r.pausedAt!==null||input.phase!==phase||!['intro','farewell'].includes(phase))return bad(409,'selection_closed');
  const view=project(r,now);if(input.page!==view.page.index)return bad(409,'selection_closed');
  if(phase==='intro'){r.intro++;if(view.page.last&&r.match.window){const duration=r.match.window.deadline-r.match.window.openedAt;r.match.window.openedAt=now;r.match.window.deadline=now+duration;}}
  else if(!view.page.last)r.farewell++;
  else{
   if(actor.guest===true){r.guest=true;r.reward=await creditGuestBattleRoyal(tx,actor.id,15,now,{guide:true});}
   else{
   const players=await tx.get(playerKey)??[],p=players.find(p=>p.id===actor.id);if(!p)return bad(403,'forbidden');
   r.reward=0;if(p[completionField]!==true){const before=chipFields(p).chips;addChips(p,15,now);p[completionField]=true;r.reward=chipFields(p).chips-before;await tx.put(playerKey,players);}
   }
  }
 }else if(mode==='choose'||mode==='read'){
  if(r.pausedAt===null&&phase==='battle'){
   advanceMatch(r.match,now,random);
   if(r.match.battle.winner&&!r.match.window){r.victoryUntil=now+2000;}
   else if(mode==='choose'){try{choose(r.match,me,input.windowId,input.field,input.value,now);}catch{await tx.put(key,r);return bad(409,'selection_closed');}}
  }else if(mode==='choose')return bad(409,'selection_closed');
  if(phase==='victory'&&now>=r.victoryUntil)r.farewell=0;
 }
 await tx.put(key,r);return ok(project(r,now));
}
