import {ownedSpecials} from './special-info.mjs';
import {SPECIAL_NAMES,SPECIAL_PILOTS} from './deck-battle.mjs';
import {availableCards, defeatedGilMachine, newlyUnlockedCards, recordedGilMachines, rememberStageClear} from './progress-cards.mjs';
// Server-owned CPU matches and ranking candidate. Authenticated caller only.
// Invoke inside a single storage transaction shared with PvP membership/queue.
import {createMatch,advanceMatch,choose,publicMatch,cpuEntries,createCpuRun,nextCpuRun} from './versioned-play.mjs';
import {stagedCpuEntries,challengeCpuEntries,threePlayerVictoryChips,SPECIAL_BOSS_PILOTS,specialBossEntries,specialTrialBossDeck,specialTrialBossMachine} from './three-player-stages.mjs';
import {newChallenge,settleChallenge,continueChallenge} from './eleven-stage-challenge.mjs';
import {validateBattleDraft} from './server-deck-draft.mjs';
import {validateDeck,starterDeck,restoreConstructionOrder} from './pilot-deck.mjs';
import {settleBattleRoyalReward} from './wallet.mjs';
import {goldenPlayGift} from '../christmas-rewards.mjs';
import {recordCpuBest,cpuRanking,recordChallengeBest,challengeRanking} from './ranking.mjs';
import {creditGuestBattleRoyal} from './guest-service.mjs';
export const cpuRunKey=id=>'br:v1:cpu:'+id;
export const originalPreviewRunKey=id=>'br:original-three-player-preview:v1:cpu:'+id;
export const originalInmaTestKey=id=>'br:original-three-player-preview:v1:inma-test:'+id;
const newPreviewRun=()=>({...createCpuRun(),size:3});
// Count wins in the current streak, not lifetime plays. Losing restarts NORMAL.
export const cpuDifficulty=wins=>{const n=Number.isSafeInteger(wins)&&wins>=0?wins%20:0;return n<10?'NORMAL':n<15?'HARD':'GAMER';};
export const beginnerRunKey=id=>'br:beginner:cpu:'+id;
export const beginnerClearKey=id=>'br:beginner:clear:'+id;
export const beginnerGilKey=id=>'br:beginner:gil:'+id;
const cpuMemberKey=id=>'br:v1:member:'+id;
const success=body=>({status:200,body}),failure=(status,error)=>({status,body:{error}});
const cpuSafeId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(id)&&!['__proto__','constructor','prototype'].includes(id);
const draftOk=validateBattleDraft;
// The player has already been eliminated; other CPUs may still be fighting.
const canLeaveLostChallenge=(r,id)=>!!(r.challenge&&!r.challenge.finished&&!r.challenge.awaitingContinue&&r.match?.state.battle.eliminated?.includes(id)&&!r.match.state.battle.winner&&(r.match.state.window?.kind!=='result'||r.match.state.window.before?.eliminated?.includes(id)));
function settleEliminatedChallenge(r,id){if(!canLeaveLostChallenge(r,id))return false;r.challenge=settleChallenge(r.challenge,false);r.last={id:r.match.id,won:false,chips:0};return true;}
const view=(r,id)=>({run:r.run,...(r.challenge?{challenge:{...r.challenge}}:{}),matchId:r.match?.id??null,...(r.match?.stage?{stage:r.match.stage}:{}),match:r.match?publicMatch(r.match.state,id):null,last:r.last??null,draft:r.draft??null,...(r.special!==undefined?{special:r.special}:{}),paused:r.pausedAt!=null,suspended:r.suspendedAt!==null});
async function settleCpuCompletion(tx,playerKey,r,id,now,christmasEvent,isolatedPreview=false,isolatedInma=false,challengeEnabled=false,beginner=false,progression=false){
 const m=r.match;
 if(!m||m.reward||!m.state.battle.winner||m.state.window)return;
 m.finishedAt=now;const won=m.state.battle.winner===id;
 const stage=m.stage??r.challenge?.stage;
 const gilMachine=won?defeatedGilMachine(stage,m.state.battle):null;
 if(isolatedInma){m.reward={chips:0};r.last={id:m.id,won,chips:0,previewChips:0};return;}
 if(isolatedPreview){m.reward={chips:0};if(r.challenge){r.challenge=settleChallenge(r.challenge,won);r.run={...r.run,size:3,wins:r.challenge.finished?11:r.challenge.stage-1};}else r.run={...nextCpuRun(r.run,won),size:3};r.last={id:m.id,won,chips:0,previewChips:r.special!==undefined?0:won?threePlayerVictoryChips('cpu',m.stage):0};return;}
 if(beginner){
  const previous=await tx.get(beginnerClearKey(id))??0;
  const gilBefore=recordedGilMachines(await tx.get(beginnerGilKey(id)));
  const gilAfter=recordedGilMachines([...gilBefore,gilMachine]);
  const unlocked=newlyUnlockedCards(previous,won?stage:previous,gilBefore,gilAfter);
  if(won&&stage>previous)await tx.put(beginnerClearKey(id),stage);
  if(gilAfter.length>gilBefore.length)await tx.put(beginnerGilKey(id),gilAfter);
  r.challenge=settleChallenge(r.challenge,won);
  r.run={...r.run,size:3,wins:r.challenge.finished?11:r.challenge.stage-1};
  m.reward={chips:0};
  r.last={id:m.id,won,chips:0,...unlocked};
  return;
 }
 const unlocked=won&&r.challenge?await rememberStageClear(tx,playerKey,id,r.challenge,stage,gilMachine,{specials:m.state.battle.tacticalBossTrial===true}):{};
 await settleBattleRoyalReward(tx,playerKey,m,now,'cpu');
 if(r.challenge){
  r.challenge=settleChallenge(r.challenge,won);
  r.run={...r.run,size:3,wins:r.challenge.finished?11:r.challenge.stage-1};
  if(r.challenge.finished&&(!r.challenge.godEyes||m.state.battle.tacticalBossTrial)){if((await tx.get(playerKey)??[]).some(p=>p.id===id))await recordChallengeBest(tx,id,r.challenge.continues,now);else await creditGuestBattleRoyal(tx,id,0,now,{challenge:r.challenge.continues});}
 }else{
  r.run=m.stage&&m.state.battle.fastRules?{...nextCpuRun(r.run,won),size:3}:nextCpuRun(r.run,won);
  if(won&&!challengeEnabled){if((await tx.get(playerKey)??[]).some(p=>p.id===id))await recordCpuBest(tx,id,r.run.wins,now);else await creditGuestBattleRoyal(tx,id,0,now,{best:r.run.wins});}
 }
 let goldenReward=0;
 if(christmasEvent&&Number.isSafeInteger(m.goldenStartedAt)){const players=await tx.get(playerKey)??[],player=players.find(p=>p.id===id);if(player){goldenReward=goldenPlayGift(player,'fumblez',m.goldenStartedAt,now);if(goldenReward)await tx.put(playerKey,players);}}
 r.last={id:m.id,won,chips:m.reward.chips,...(progression?unlocked:{}),...(goldenReward?{goldenReward}:{})};
}
export async function cpuRequest(tx,actor,input,now,{cards,allowedPilots=[],playerKey,random=Math.random,newId,christmasEvent=false,speedFlowEnabled=false,isolatedPreview=false,isolatedInma=false,threePlayerEnabled=false,challengeEnabled=false,beginner=false,progression=false,godEyesEnabled=false,specialMode=null,publicSpecials=false}={}){
 if(!actor||!cpuSafeId(actor.id))return failure(403,'forbidden');
 if(!Number.isSafeInteger(now)||now<0||typeof newId!=='function'||typeof playerKey!=='string')throw Error('server_context_required');
 const id=actor.id,mode=input?.mode;
 const publicSkills=publicSpecials&&threePlayerEnabled&&challengeEnabled&&!isolatedPreview&&!beginner;
 const keys={read:['mode'],start:specialMode?['mode','draft','special',...(specialMode==='all'?['cpuSpecials',...(input?.cpuBosses===undefined?[]:['cpuBosses','selfBoss']),...(input?.selfCpu===undefined?[]:['selfCpu'])]:[])]:publicSkills?['mode','draft',...(Object.hasOwn(input??{},'special')?['special']:[])]:input?.godEyes===undefined?['mode','draft']:['mode','draft','godEyes'],next:['mode','matchId'],continue:['mode','matchId'],choose:['mode','matchId','windowId','field','value'],end:['mode'],pause:['mode'],resume:['mode'],ranking:['mode']};
 if(!Object.hasOwn(keys,mode)||Object.keys(input).length!==keys[mode].length||keys[mode].some(k=>!Object.hasOwn(input,k)))return failure(400,'invalid_input');
 if(Object.hasOwn(input,'godEyes')&&(!godEyesEnabled||mode!=='start'||typeof input.godEyes!=='boolean'))return failure(400,'invalid_input');
 if(publicSkills&&mode==='start'&&Object.hasOwn(input,'special')&&!ownedSpecials(actor.brSpecials).includes(input.special))return failure(400,'invalid_special');
 if(Object.hasOwn(input,'selfCpu')&&(specialMode!=='all'||mode!=='start'||typeof input.selfCpu!=='boolean'))return failure(400,'invalid_input');
 if(isolatedInma&&['next','ranking'].includes(mode))return failure(400,'invalid_input');
 if(mode==='ranking'&&(isolatedPreview||beginner))return failure(404,'not_found');
 if(specialMode&&mode==='start'&&(!(input.special===null||SPECIAL_NAMES.includes(input.special))||specialMode==='all'&&(!SPECIAL_NAMES.includes(input.special)||!Array.isArray(input.cpuSpecials)||input.cpuSpecials.length!==2||input.cpuSpecials.some(x=>!SPECIAL_NAMES.includes(x)))))return failure(400,'invalid_special');
 if(specialMode==='all'&&mode==='start'&&input.cpuBosses!==undefined&&(!Array.isArray(input.cpuBosses)||input.cpuBosses.length!==2||input.cpuBosses.some(p=>!SPECIAL_BOSS_PILOTS.includes(p))||!(input.selfBoss===null||SPECIAL_BOSS_PILOTS.includes(input.selfBoss))))return failure(400,'invalid_boss');
 const challengeMode=challengeEnabled&&threePlayerEnabled&&(!isolatedPreview||specialMode==='challenge');
 if(mode==='ranking')return success(await (challengeMode?challengeRanking(tx,await tx.get(playerKey)??[]):cpuRanking(tx,await tx.get(playerKey)??[],id)));
 if(mode==='continue'&&!challengeMode)return failure(400,'invalid_input');
 const threePlayer=isolatedPreview||threePlayerEnabled;
 const key=beginner?beginnerRunKey(id):isolatedPreview?originalPreviewRunKey(id):cpuRunKey(id),r=await tx.get(key)??{run:threePlayer?newPreviewRun():createCpuRun(),draft:null,match:null,last:null,suspendedAt:null,pausedAt:null};
 if(threePlayer&&r.match?.state?.battle?.fastRules&&r.match.state.battle.players[id]?.deck){
  if(restoreConstructionOrder(r.match.state.battle.players[id].deck,r.draft?.deck))await tx.put(key,r);
 }
 if(!isolatedPreview&&!beginner&&await tx.get(cpuMemberKey(id))){
  if(r.match&&r.suspendedAt===null){r.suspendedAt=now;if(!r.match.reward&&!r.match.state.battle.winner)delete r.match.goldenStartedAt;await tx.put(key,r);}
  return mode==='read'?success(view(r,id)):failure(409,'pvp_active');
 }
 if(r.suspendedAt!==null){
  if(r.match?.state.window&&r.pausedAt==null){const delta=Math.max(0,now-r.suspendedAt);r.match.state.window.openedAt+=delta;r.match.state.window.deadline+=delta;}
  r.suspendedAt=null;await tx.put(key,r);
 }
 // A loss already determined by the engine can be saved even during its result animation.
 // Recover older paused losses too; never restart a living fighter's saved battle.
 if((mode==='pause'||mode==='read'&&r.pausedAt!=null)&&r.challenge&&!r.challenge.finished&&r.match){
  const m=r.match,b=m.state.battle;
  if(b.winner&&b.winner!==id&&!m.reward){m.state.window=null;await settleCpuCompletion(tx,playerKey,r,id,now,christmasEvent,isolatedPreview,isolatedInma,challengeMode,beginner,progression);}
  if(!b.winner&&b.eliminated?.includes(id)&&!r.challenge.awaitingContinue){r.challenge=settleChallenge(r.challenge,false);r.last={id:m.id,won:false,chips:0};}
  if(r.challenge.awaitingContinue&&r.last?.won===false){
   r.challenge=continueChallenge(r.challenge);r.match=null;r.draft=null;r.pausedAt=null;
   await tx.put(key,r);return success(view(r,id));
  }
 }
 if(mode==='pause'){
  if(r.challenge?.stage===11&&r.match?.state.battle.winner===id&&r.match.state.window)return failure(409,'match_active');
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
  if(r.challenge?.stage===11&&r.match?.state.battle.winner===id&&r.match.state.window)return failure(409,'match_active');
  // The winner has already been decided by the authoritative engine.
  // Ending the result animation must not discard earned payment.
  if(r.match?.state.battle.winner&&!r.match.reward){r.match.state.window=null;await settleCpuCompletion(tx,playerKey,r,id,now,christmasEvent,isolatedPreview,isolatedInma,challengeMode,beginner,progression);}
  await tx.delete(key);return success({run:threePlayer?newPreviewRun():createCpuRun(),match:null,last:r.last??null});
 }
 if(mode==='start'){
  if(r.match||r.draft)return failure(409,'cpu_run_active');
  if((threePlayer&&!Array.isArray(input.draft?.deck))||!draftOk(input.draft,cards,allowedPilots))return failure(400,'invalid_draft');
  if(challengeMode){if(r.challenge?.finished||r.challenge?.awaitingContinue)return failure(409,'challenge_not_active');r.challenge??={...newChallenge(),...(input.godEyes===true?{godEyes:true}:{})};}
  if(beginner){
   const access=availableCards(await tx.get(beginnerClearKey(id))??0,[],await tx.get(beginnerGilKey(id)));
   if(!access.machines.includes(input.draft.machine)||!access.pilots.includes(input.draft.pilot)||input.draft.deck.some(id=>!access.pilots.includes(id)))return failure(400,'invalid_draft');
  }
  r.draft=input.draft;
  if(publicSkills)r.special=input.special??'GodEyez';
  if(specialMode){r.special=input.special;if(specialMode==='all'){r.cpuSpecials=[...input.cpuSpecials];r.cpuBosses=input.cpuBosses??r.cpuSpecials.map(name=>SPECIAL_PILOTS[name]);r.selfBoss=input.selfBoss??null;r.selfCpu=input.selfCpu===true;}}
 }
 if(['next','continue','choose'].includes(mode)&&(!r.match||r.match.id!==input.matchId))return failure(409,'match_changed');
 if(r.match){
  const m=r.match;
  const earlyContinue=mode==='continue'&&settleEliminatedChallenge(r,id);
  if(!m.reward&&!earlyContinue){
   advanceMatch(m.state,now,random);
   if(m.state.battle.winner&&!m.state.window){
    await settleCpuCompletion(tx,playerKey,r,id,now,christmasEvent,isolatedPreview,isolatedInma,challengeMode,beginner,progression);
   }
  }
  if(mode==='choose'){try{choose(m.state,id,input.windowId,input.field,input.value,now);}catch{await tx.put(key,r);return failure(409,'selection_closed');}}
  if(mode==='continue'){
   if((!m.reward&&!earlyContinue)||!r.challenge?.awaitingContinue||r.last?.won!==false){await tx.put(key,r);return failure(409,'continue_not_available');}
   r.challenge=continueChallenge(r.challenge);r.match=null;r.pausedAt=null;
  }
  if(mode==='next'){
   if(!m.reward){await tx.put(key,r);return failure(409,'match_active');}
   if(r.challenge&&(r.challenge.awaitingContinue||r.challenge.finished)){await tx.put(key,r);return failure(409,'challenge_not_active');}
   if(challengeMode&&!r.challenge){r.challenge=newChallenge();r.run=newPreviewRun();}
   // Finish the old match and settle its reward before adopting the new rules.
   // Preserve the run size, streak, machine and main pilot. Only add a legal deck.
   if(r.draft&&!Array.isArray(r.draft.deck)){
    const account=(await tx.get(playerKey)??[]).find(p=>p.id===id);
    let deck;try{deck=validateDeck(cards,account?.battleRoyalDeck??starterDeck(cards),allowedPilots);}catch{deck=starterDeck(cards);}
    r.draft={...r.draft,deck};
   }
   r.match=null;
  }
 }
 if((mode==='start'||mode==='next'||mode==='continue')&&!r.match&&r.draft){
  const mid=newId();if(!cpuSafeId(mid)||mid===r.last?.id)throw Error('invalid_match_id');
  // CPU ids use a namespace disjoint from this authenticated account.
  if(threePlayer)r.run={...r.run,size:3};
  const stage=specialMode==='all'?12:isolatedInma?7:r.challenge?r.challenge.stage:threePlayer?r.run.wins+1:null;
  const entries=(specialMode==='all'?specialBossEntries({id,...r.draft},cards,r.selfBoss,r.cpuBosses,random):r.challenge?challengeCpuEntries({id,...r.draft},cards,stage,random):threePlayer?stagedCpuEntries({id,...r.draft},cards,stage,random):cpuEntries(r.run.size,{id,...r.draft},cards,random)).map((p,i)=>i?{...p,id:'bot-'+i+(id==='bot-'+i?'-x':'')}:p);
  if(specialMode==='all'&&r.selfCpu)entries[0].cpu=true;
  if(specialMode||publicSkills)for(const entry of entries){if(entry.boss){const deck=specialTrialBossDeck(cards,entry.pilot);if(deck){entry.deck=deck;entry.machine=specialTrialBossMachine(entry.pilot,entry.machine,random);}}}
  if(specialMode||publicSkills){const ordered=specialMode==='all'?entries.slice(1):entries.slice(1).sort((a,b)=>cards.machines.find(m=>m.name===b.machine).sp-cards.machines.find(m=>m.name===a.machine).sp||a.id.localeCompare(b.id));entries[0].special=publicSkills?(r.special??'GodEyez'):r.special;for(const [i,p] of ordered.entries())p.special=specialMode==='all'?r.cpuSpecials[i]:p.boss?SPECIAL_NAMES.find(name=>SPECIAL_PILOTS[name]===p.pilot)??null:null;}
  const enabled=(threePlayer||speedFlowEnabled===true)&&Array.isArray(r.draft.deck);
  const options=enabled?{opening:true,speedReroll:true,instantChoices:true,cpuDifficulty:cpuDifficulty(r.run.wins),fastRules:threePlayer,survivalRules:threePlayer,...((specialMode||publicSkills)?{specialTrial:true,adaptiveBossTrial:true,tacticalBossTrial:true,...(specialMode==='all'?{skipBossDialogue:true}:{})}:{}),...(r.challenge?{challengeStageNumber:stage,...(r.challenge.godEyes?{godEyesPlayer:id}:{})}:{})}:{opening:true};
  r.match={id:mid,...(stage?{stage}:{}),state:createMatch(entries,cards,now,random,options),finishedAt:null,...(christmasEvent&&!isolatedPreview?{goldenStartedAt:now}:{})};
 }
 await tx.put(key,r);return success(view(r,id));
}
// At PvP launch, freeze CPU at the same server timestamp, not the next poll.
export async function suspendCpuForPvp(tx,id,now){
 const key=cpuRunKey(id),r=await tx.get(key);
 if(r?.match&&r.suspendedAt===null){r.suspendedAt=now;if(!r.match.reward&&!r.match.state.battle.winner)delete r.match.goldenStartedAt;await tx.put(key,r);}
}

// Only a verified owner route may call this function. All writes are scoped to a NEW preview namespace.
export async function originalOwnerCpuPreviewRequest(tx,actor,input,now,opts={}){
 const pin=await tx.get('rear-line-preview-owner-v1');
 if(typeof pin?.id!=='string'||!/^[a-f0-9]{32}$/.test(pin.id)||actor?.id!==pin.id)return failure(403,'forbidden');
 const key=originalPreviewRunKey(actor.id),inma=opts.inmaTest===true,actualKey=inma?originalInmaTestKey(actor.id):key;
 const scoped={get:async k=>{if(k!==key)throw Error('preview_read_outside_scope');return inma&&input?.mode==='start'?undefined:tx.get(actualKey);},put:async(k,v)=>{if(k!==key)throw Error('preview_write_outside_scope');return tx.put(actualKey,v);},delete:async k=>{if(k!==key)throw Error('preview_delete_outside_scope');return tx.delete(actualKey);}};
 return cpuRequest(scoped,actor,input,now,{...opts,christmasEvent:false,speedFlowEnabled:true,isolatedPreview:true,isolatedInma:inma});
}

export const specialTrialKey=(id,mode)=>'br:special-trial:v1:'+mode+':'+id;
// Only the authenticated owner endpoint supplies ownerId and mode. No access
// to the production CPU run, wallet, progression, ranking or PvP namespaces.
export async function specialOwnerCpuPreviewRequest(tx,actor,input,now,opts={}){
 const mode=opts.specialMode;
 if(!actor||actor.id!==opts.ownerId||!['challenge','all'].includes(mode))return failure(403,'forbidden');
 const logical=originalPreviewRunKey(actor.id),actual=specialTrialKey(actor.id,mode);
 const scoped={get:async k=>{if(k!==logical)throw Error('preview_read_outside_scope');return mode==='all'&&input?.mode==='start'?undefined:tx.get(actual);},put:async(k,v)=>{if(k!==logical)throw Error('preview_write_outside_scope');return tx.put(actual,v);},delete:async k=>{if(k!==logical)throw Error('preview_delete_outside_scope');return tx.delete(actual);}};
 return cpuRequest(scoped,actor,input,now,{...opts,christmasEvent:false,speedFlowEnabled:true,isolatedPreview:true,isolatedInma:mode==='all',threePlayerEnabled:true,challengeEnabled:mode==='challenge'});
}

// Public zero-continue reward: a separate, non-paying match namespace.
// Draft, special and deck are derived exclusively from the selected bosses.
export const bossRewardKey=id=>'br:boss-reward:v1:'+id;
export async function bossRewardRequest(tx,actor,input,now,opts={}){
 if(!actor||actor.brBossPlay!==true)return failure(403,'boss_reward_locked');
 let q=input;
 if(input?.mode==='start'){
  if(Object.keys(input).sort().join(',')!=='bosses,mode,selfCpu'||!Array.isArray(input.bosses)||input.bosses.length!==3||input.bosses.some(p=>!SPECIAL_BOSS_PILOTS.includes(p))||typeof input.selfCpu!=='boolean')return failure(400,'invalid_boss');
  const [selfBoss,...cpuBosses]=input.bosses;
  const [own]=specialBossEntries({id:actor.id},opts.cards,selfBoss,cpuBosses,()=>.5);
  const draft={machine:own.machine,pilot:own.pilot,deck:specialTrialBossDeck(opts.cards,selfBoss),defenseCount:own.defenseCount,counts:own.counts,formCounts:[3,3,3]};
  const skillFor=pilot=>SPECIAL_NAMES.find(name=>SPECIAL_PILOTS[name]===pilot);
  q={mode:'start',draft,special:skillFor(selfBoss),cpuSpecials:cpuBosses.map(skillFor),selfBoss,cpuBosses,selfCpu:input.selfCpu};
 }
 const logical=originalPreviewRunKey(actor.id),actual=bossRewardKey(actor.id);
 const scoped={get:async k=>{if(k!==logical)throw Error('boss_reward_scope');return tx.get(actual);},put:async(k,v)=>{if(k!==logical)throw Error('boss_reward_scope');return tx.put(actual,v);},delete:async k=>{if(k!==logical)throw Error('boss_reward_scope');return tx.delete(actual);}};
 return cpuRequest(scoped,actor,q,now,{...opts,allowedPilots:opts.cards.pilots.map(p=>p.id),specialMode:'all',christmasEvent:false,speedFlowEnabled:true,isolatedPreview:true,isolatedInma:true,threePlayerEnabled:true,challengeEnabled:false});
}
