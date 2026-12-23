// Server-owned CPU matches and ranking candidate. Authenticated caller only.
// Invoke inside a single storage transaction shared with PvP membership/queue.
import {createMatch,advanceMatch,choose,publicMatch,cpuEntries,createCpuRun,nextCpuRun} from './versioned-play.mjs';
import {validateBattleDraft} from './server-deck-draft.mjs';
import {validateDeck,starterDeck} from './pilot-deck.mjs';
import {settleBattleRoyalReward} from './wallet.mjs';
import {candidateVictoryChips} from './session.mjs';
import {goldenPlayGift} from '../christmas-rewards.mjs';
import {recordCpuBest,cpuRanking} from './ranking.mjs';
export const cpuRunKey=id=>'br:v1:cpu:'+id;
export const previewCpuRunKey=id=>'br:owner-preview:v1:cpu:'+id;
// Count wins in the current streak, not lifetime plays. Losing restarts NORMAL.
export const cpuDifficulty=wins=>{const n=Number.isSafeInteger(wins)&&wins>=0?wins%20:0;return n<10?'NORMAL':n<15?'HARD':'GAMER';};
const cpuMemberKey=id=>'br:v1:member:'+id;
const success=body=>({status:200,body}),failure=(status,error)=>({status,body:{error}});
const cpuSafeId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(id)&&!['__proto__','constructor','prototype'].includes(id);
const draftOk=validateBattleDraft;
const view=(r,id)=>({run:r.run,matchId:r.match?.id??null,...(r.match?.stage?{stage:r.match.stage}:{}),match:r.match?publicMatch(r.match.state,id):null,last:r.last??null,draft:r.draft??null,paused:r.pausedAt!=null,suspended:r.suspendedAt!==null});
async function settleCpuCompletion(tx,playerKey,r,id,now,christmasEvent,isolatedPreview){
 const m=r.match;
 if(!m||m.reward||!m.state.battle.winner||m.state.window)return;
 m.finishedAt=now;const won=m.state.battle.winner===id;
 if(isolatedPreview){m.reward={chips:0};r.run={...nextCpuRun(r.run,won),size:3};r.last={id:m.id,won,chips:0,previewChips:won&&m.stage?candidateVictoryChips('cpu',m.stage):0};return;}
 await settleBattleRoyalReward(tx,playerKey,m,now,'cpu');
 r.run={...nextCpuRun(r.run,won),size:3};
 if(won)await recordCpuBest(tx,id,r.run.wins,now);
 let goldenReward=0;
 if(christmasEvent&&Number.isSafeInteger(m.goldenStartedAt)){const players=await tx.get(playerKey)??[],player=players.find(p=>p.id===id);if(player){goldenReward=goldenPlayGift(player,'fumblez',m.goldenStartedAt,now);if(goldenReward)await tx.put(playerKey,players);}}
 r.last={id:m.id,won,chips:m.reward.chips,...(goldenReward?{goldenReward}:{})};
}
export async function cpuRequest(tx,actor,input,now,{cards,allowedPilots=[],playerKey,random=Math.random,newId,christmasEvent=false,speedFlowEnabled=false,unifiedCpuCandidate=false,isolatedPreview=false}={}){
 if(!actor||!cpuSafeId(actor.id))return failure(403,'forbidden');
 if(!Number.isSafeInteger(now)||now<0||typeof newId!=='function'||typeof playerKey!=='string')throw Error('server_context_required');
 const id=actor.id,mode=input?.mode;
 const keys={read:['mode'],start:['mode','draft'],next:['mode','matchId'],choose:['mode','matchId','windowId','field','value'],end:['mode'],pause:['mode'],resume:['mode'],ranking:['mode']};
 if(!Object.hasOwn(keys,mode)||Object.keys(input).length!==keys[mode].length||keys[mode].some(k=>!Object.hasOwn(input,k)))return failure(400,'invalid_input');
 if(mode==='ranking')return isolatedPreview?failure(404,'not_found'):success(await cpuRanking(tx,await tx.get(playerKey)??[],id));
 const key=isolatedPreview?previewCpuRunKey(id):cpuRunKey(id),r=await tx.get(key)??{run:{...createCpuRun(),size:3},draft:null,match:null,last:null,suspendedAt:null,pausedAt:null};
 if(!isolatedPreview&&await tx.get(cpuMemberKey(id))){
  if(r.match&&r.suspendedAt===null){r.suspendedAt=now;if(!r.match.reward&&!r.match.state.battle.winner)delete r.match.goldenStartedAt;await tx.put(key,r);}
  return mode==='read'?success(view(r,id)):failure(409,'pvp_active');
 }
 if(r.suspendedAt!==null){
  if(r.match?.state.window&&r.pausedAt==null){const delta=Math.max(0,now-r.suspendedAt);r.match.state.window.openedAt+=delta;r.match.state.window.deadline+=delta;}
  r.suspendedAt=null;await tx.put(key,r);
 }
 if(mode==='pause'){
  if(r.match?.state.window&&r.pausedAt==null){r.pausedAt=now;if(!r.match.reward&&!r.match.state.battle.winner)delete r.match.goldenStartedAt;await tx.put(key,r);}
  return success(view(r,id));
 }
 if(r.pausedAt!=null){
  if(mode==='read')return success(view(r,id));
  if(mode!=='resume'&&mode!=='end')return failure(409,'cpu_paused');
  if(mode==='resume'&&r.match?.state.window){const delta=Math.max(0,now-r.pausedAt);r.match.state.window.openedAt+=delta;r.match.state.window.deadline+=delta;}
  r.pausedAt=null;
 }
 if(mode==='end'){
  // The winner has already been decided by the authoritative engine.
  // Ending the result animation must not discard earned payment.
  if(r.match?.state.battle.winner&&!r.match.reward){r.match.state.window=null;await settleCpuCompletion(tx,playerKey,r,id,now,christmasEvent,isolatedPreview);}
  await tx.delete(key);return success({run:{...createCpuRun(),size:3},match:null,last:r.last??null});
 }
 if(mode==='start'){
  if(r.match||r.draft)return failure(409,'cpu_run_active');
  if((isolatedPreview&&!Array.isArray(input.draft?.deck))||!draftOk(input.draft,cards,allowedPilots))return failure(400,'invalid_draft');
  r.draft=input.draft;
 }
 if(['next','choose'].includes(mode)&&(!r.match||r.match.id!==input.matchId))return failure(409,'match_changed');
 if(r.match){
  const m=r.match;
  if(!m.reward){
   advanceMatch(m.state,now,random);
   if(m.state.battle.winner&&!m.state.window){
    await settleCpuCompletion(tx,playerKey,r,id,now,christmasEvent,isolatedPreview);
   }
  }
  if(mode==='choose'){try{choose(m.state,id,input.windowId,input.field,input.value,now);}catch{await tx.put(key,r);return failure(409,'selection_closed');}}
  if(mode==='next'){
   if(!m.reward){await tx.put(key,r);return failure(409,'match_active');}
   // Finish the old match and settle its reward before adopting the new rules.
   // Preserve the streak, machine and main pilot; next match uses three seats. Only add a legal deck.
   if(r.draft&&!Array.isArray(r.draft.deck)){
    const account=(await tx.get(playerKey)??[]).find(p=>p.id===id);
    let deck;try{deck=validateDeck(cards,account?.battleRoyalDeck??starterDeck(cards),allowedPilots);}catch{deck=starterDeck(cards);}
    r.draft={...r.draft,deck};
   }
   r.match=null;
  }
 }
 if((mode==='start'||mode==='next')&&!r.match&&r.draft){
  const mid=newId();if(!cpuSafeId(mid)||mid===r.last?.id)throw Error('invalid_match_id');
  // CPU ids use a namespace disjoint from this authenticated account.
  r.run={...r.run,size:3};
  const stage=isolatedPreview?r.run.wins+1:null;
  const entries=cpuEntries(r.run.size,{id,...r.draft},cards,random,{stage}).map((p,i)=>i?{...p,id:'bot-'+i+(id==='bot-'+i?'-x':'')}:p);
  const enabled=speedFlowEnabled===true&&Array.isArray(r.draft.deck);
  // Server-only candidate switch; never accepts a client-supplied rules flag.
  const unified=unifiedCpuCandidate===true&&Array.isArray(r.draft.deck);
  const options=unified?{opening:true,unifiedCombat:true,instantChoices:true,cpuDifficulty:cpuDifficulty(r.run.wins)}:enabled?{opening:true,speedReroll:true,instantChoices:true,cpuDifficulty:cpuDifficulty(r.run.wins)}:{opening:true};
  r.match={id:mid,...(stage?{stage}:{}),state:createMatch(entries,cards,now,random,options),finishedAt:null,...(christmasEvent&&!isolatedPreview?{goldenStartedAt:now}:{})};
 }
 await tx.put(key,r);return success(view(r,id));
}
// At PvP launch, freeze CPU at the same server timestamp, not the next poll.
export async function suspendCpuForPvp(tx,id,now){
 const key=cpuRunKey(id),r=await tx.get(key);
 if(r?.match&&r.suspendedAt===null){r.suspendedAt=now;if(!r.match.reward&&!r.match.state.battle.winner)delete r.match.goldenStartedAt;await tx.put(key,r);}
}

// Owner-only, server-side entrypoint. Caller must pass the authenticated actor
// from the account transaction; never accept an actor or flag from request JSON.
// The pinned ID is shared with the existing owner preview, not a display name.
export async function ownerCpuPreviewRequest(tx,actor,input,now,opts={}){
 const pin=await tx.get('rear-line-preview-owner-v1');
 if(typeof pin?.id!=='string'||!/^[a-f0-9]{32}$/.test(pin.id)||actor?.id!==pin.id)return failure(403,'forbidden');
 const key=previewCpuRunKey(actor.id);
 // Fail closed if any future CPU code attempts to mutate a live storage key.
 const isolated={get:async k=>{if(k!==key)throw Error('preview_read_outside_scope');return tx.get(k);},put:async(k,v)=>{if(k!==key)throw Error('preview_write_outside_scope');return tx.put(k,v);},delete:async k=>{if(k!==key)throw Error('preview_delete_outside_scope');return tx.delete(k);}};
 return cpuRequest(isolated,actor,input,now,{...opts,unifiedCpuCandidate:true,christmasEvent:false,speedFlowEnabled:false,isolatedPreview:true});
}
