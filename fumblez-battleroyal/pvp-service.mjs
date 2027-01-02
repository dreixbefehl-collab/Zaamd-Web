import {canAcknowledgeElimination} from './deck-play.mjs';
import {ownedSpecials} from './special-info.mjs';
import {normalizePasswordCode} from './password-code.mjs';
// Transactional PvP candidate. Not routed from the live worker yet.
// The caller must authenticate actor, authorize the draft, provide server time,
// and invoke inside one durable storage transaction. No client seed or outcome.
import {newLobby,joinLobby,leaveLobby,lobbyReady,startLobby,publicLobby} from './lobby.mjs';
import {createMatch,advanceMatch,choose,publicMatch} from './versioned-play.mjs';
import {challengeRankedPlayers} from './ranking.mjs';
import {validateBattleDraft} from './server-deck-draft.mjs';
import {profileFields} from '../player-account.mjs';
import {settleBattleRoyalReward} from './wallet.mjs';
import {goldenTime} from '../christmas-rewards.mjs';
import {recordActivity} from '../rear-line-analytics.mjs';
import {settleMatchPrediction} from './prediction.mjs';
import {suspendCpuForPvp,cpuRunKey} from './cpu-service.mjs';
import {guestProfiles} from './guest-service.mjs';
import {ARENA_SLOT_KEY,activeArenaSlot} from '../arena-broadcast.mjs';
export const BR_BROADCAST_KEY='br:v1:broadcast';
export const QUEUE_KEY='br:v1:queue';
// Reserve only at a new PvP match, never replace an existing arena broadcast.
// Separate public broadcast ID; participant membership and CPU saves unchanged.
async function reserveBroadcast(tx,m,now,newId){
 const rooms=await tx.get('rooms')??{},stored=await tx.get(ARENA_SLOT_KEY);
 if(activeArenaSlot(rooms,now,stored))return false;
 const id=newId();if(!safeId(id)||id===m.id)throw Error('invalid_broadcast_id');
 m.broadcastId=id;
 await tx.put(BR_BROADCAST_KEY,{id,matchId:m.id});
 await tx.put(ARENA_SLOT_KEY,{kind:'BATTLEROYAL',id,startedAt:now});
 return true;
}
async function releaseBroadcast(tx,m){
 if(!m.broadcastId)return;
 const slot=await tx.get(ARENA_SLOT_KEY);
 if(slot?.kind==='BATTLEROYAL'&&slot.id===m.broadcastId)await tx.put(ARENA_SLOT_KEY,null);
 // Keep the last result available to viewers until normal match cleanup or
 // the next broadcast replaces it.
}

export const memberKey=id=>'br:v1:member:'+id;
export const matchKey=id=>'br:v1:match:'+id;
const ok=body=>({status:200,body}),bad=(status,error)=>({status,body:{error}});
export const QUEUE_LEASE_MS=20000;
// Only seasonal rewards use this lease; the match itself continues as before.
export const GOLDEN_PARTICIPATION_MS=45000;
function updateGoldenParticipation(m,now,id=null,depart=false){
 const g=m.goldenParticipation;if(!g||m.finishedAt!==null||m.state.battle.winner)return false;
 let changed=false;
 for(const pid of Object.keys(g.seen)){if(!g.left[pid]&&now-g.seen[pid]>GOLDEN_PARTICIPATION_MS){g.left[pid]=true;changed=true;}}
 if(id&&Object.hasOwn(g.seen,id)){if(depart&&!g.left[id]){g.left[id]=true;changed=true;}else if(!g.left[id]&&g.seen[id]!==now){g.seen[id]=now;changed=true;}}
 return changed;
}
// Provisional retention for already settled, unacknowledged results.
export const FINISHED_RETENTION_MS=24*60*60*1000;
export const PVP_DUE_KEY='br:v1:pvp-due';
const dueFor=m=>m.state.window?.deadline??(m.reward&&Number.isSafeInteger(m.finishedAt)?m.finishedAt+FINISHED_RETENTION_MS:Infinity);
async function setMatchDue(tx,id,due){
 const index=await tx.get(PVP_DUE_KEY)??{};
 if(Number.isFinite(due)){if(index[id]===due)return;index[id]=due;}
 else {if(!Object.hasOwn(index,id))return;delete index[id];}
 await tx.put(PVP_DUE_KEY,index);
}
export async function nextBattleRoyalDue(storage){
 const index=await storage.get(PVP_DUE_KEY)??{};
 return Math.min(Infinity,...Object.values(index));
}
// Record settlement or durable terminal evidence before match cleanup.
async function finalizePrediction(tx,playerKey,m){
 if(!m.broadcastId||m.predictionFinalized||m.finishedAt===null||playerKey===null)return false;
 await tx.put(matchKey(m.id),m);
 const result=await settleMatchPrediction(tx,playerKey,m.id);
 if(!result.ok&&!result.finishRecorded)throw Error('prediction_finish_unrecorded');
 m.predictionFinalized=true;
 return true;
}
async function removeSettledMatch(tx,m){
 for(const pid of m.state.battle.ring)if(await tx.get(memberKey(pid))===m.id)await tx.delete(memberKey(pid));
 await releaseBroadcast(tx,m);
 const broadcast=await tx.get(BR_BROADCAST_KEY);if(broadcast?.matchId===m.id)await tx.delete(BR_BROADCAST_KEY);
 await tx.delete(matchKey(m.id));await setMatchDue(tx,m.id,Infinity);
}
// Authoritative deadline processing, even if every participant is offline.
// Bounded work per alarm, no client input, no public presence flag.
export async function advanceDueBattleRoyal(tx,playerKey,now,random=Math.random,christmasEvent=false){
 const index=await tx.get(PVP_DUE_KEY)??{};
 const due=Object.entries(index).filter(([,at])=>at<=now).sort((a,b)=>a[1]-b[1]).slice(0,8);
 for(const [id] of due){
  const m=await tx.get(matchKey(id));
  if(!m){await setMatchDue(tx,id,Infinity);continue;}
  if(m.reward&&!m.state.window&&now>=m.finishedAt+FINISHED_RETENTION_MS){await finalizePrediction(tx,playerKey,m);await removeSettledMatch(tx,m);continue;}
  if(christmasEvent)updateGoldenParticipation(m,now);
  advanceMatch(m.state,now,random);
  if(m.state.battle.winner&&!m.state.window&&m.finishedAt===null){m.finishedAt=now;await releaseBroadcast(tx,m);}
  if(m.finishedAt!==null&&!m.reward)await settleBattleRoyalReward(tx,playerKey,m,now,'pvp',christmasEvent);
  await finalizePrediction(tx,playerKey,m);
  await tx.put(matchKey(id),m);await setMatchDue(tx,id,dueFor(m));
 }
 return due.length;
}
const emptyQueue=(threePlayer=false)=>({lobby:newLobby(threePlayer?3:undefined),drafts:{},seen:{}});
export const THREE_PLAYER_QUEUE_KEY='br:v2:queue';
export const PASSWORD_QUEUES_KEY='br:v2:password-queues';
const MAX_PASSWORD_ROOMS=32;
// Bounded, transaction-owned private queues. Expire disconnected actors on
// access, including rooms nobody returns to. No new alarms or public listing.
function prunePasswordQueues(rooms,now){
 let changed=false;
 for(const [key,q] of Object.entries(rooms)){
  for(const pid of [...q.lobby.players])if(!Number.isSafeInteger(q.seen[pid])||now-q.seen[pid]>=QUEUE_LEASE_MS){
   q.lobby.players=q.lobby.players.filter(x=>x!==pid);delete q.drafts[pid];delete q.seen[pid];changed=true;
  }
  if(q.lobby.players.length<3)q.lobby.deadline=null;
  if(!q.lobby.players.length){delete rooms[key];changed=true;}
 }
 return changed;
}
const safeId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(id)&&!['constructor','prototype','__proto__'].includes(id);
const validDraft=validateBattleDraft;
export async function pvpRequest(tx,actor,input,now,{cards,allowedPilots=[],random=Math.random,newId,playerKey=null,broadcastEnabled=false,christmasEvent=false,speedFlowEnabled=false,threePlayerEnabled=false,analytics=false,challengeEnabled=false,publicSpecials=false}={}){
 if(!actor||!safeId(actor.id))return bad(403,'forbidden');
 if(!Number.isSafeInteger(now)||now<0||typeof newId!=='function')throw Error('server_context_required');
 const id=actor.id,mode=input?.mode;
 const publicSkills=publicSpecials&&threePlayerEnabled&&challengeEnabled;
 const specialJoin=publicSkills&&mode==='join'&&Object.hasOwn(input,'special');
 if(specialJoin&&!ownedSpecials(actor.brSpecials).includes(input.special))return bad(400,'invalid_special');
 const keys={read:['mode'],join:['mode','draft'],leave:['mode'],depart:['mode','matchId'],choose:['mode','matchId','windowId','field','value'],ack:['mode','matchId']};
 const passwordJoin=mode==='join'&&Object.hasOwn(input,'password');
 const code=passwordJoin?normalizePasswordCode(input.password):null;
 if(passwordJoin&&(!threePlayerEnabled||code===null))return bad(400,'invalid_password');
 if(!Object.hasOwn(keys,mode)||Object.keys(input).length!==keys[mode].length+(passwordJoin?1:0)+(specialJoin?1:0)||keys[mode].some(k=>!Object.hasOwn(input,k)))return bad(400,'invalid_input');
 const queueKey=threePlayerEnabled?THREE_PLAYER_QUEUE_KEY:QUEUE_KEY;
 const rooms=threePlayerEnabled?(await tx.get(PASSWORD_QUEUES_KEY)??{}):{};
 if(prunePasswordQueues(rooms,now))await tx.put(PASSWORD_QUEUES_KEY,rooms);
 const currentRoom=Object.keys(rooms).find(k=>rooms[k].lobby.players.includes(id));
 const requestedRoom=passwordJoin?'r:'+code:null;
 const normal=await tx.get(queueKey)??emptyQueue(threePlayerEnabled);
 if(mode==='join'&&((currentRoom&&currentRoom!==requestedRoom)||(requestedRoom&&normal.lobby.players.includes(id)&&Number.isSafeInteger(normal.seen?.[id])&&now-normal.seen[id]<QUEUE_LEASE_MS)))return bad(409,'queue_active');
 const roomKey=currentRoom??requestedRoom;
 const privateMatch=!!roomKey;
 if(roomKey&&!rooms[roomKey]&&Object.keys(rooms).length>=MAX_PASSWORD_ROOMS)return bad(429,'password_rooms_full');
 let q=roomKey?(rooms[roomKey]??emptyQueue(true)):normal;
 const saveQueue=async()=>{
  if(roomKey){if(q.lobby.players.length)rooms[roomKey]=q;else delete rooms[roomKey];await tx.put(PASSWORD_QUEUES_KEY,rooms);}
  else await tx.put(queueKey,q);
 };
 const lobbyView=()=>({...publicLobby(q.lobby,now),...(privateMatch?{privateMatch:true}:{})});
 // A closed tab must not be matched indefinitely. A valid waiting read renews
 // only the caller's lease. Expire before evaluating the ten-second deadline.
 q.seen??={};let dirty=false;
 for(const pid of [...q.lobby.players])if(!Number.isSafeInteger(q.seen[pid])||now-q.seen[pid]>=QUEUE_LEASE_MS){
  q.lobby.players=q.lobby.players.filter(x=>x!==pid);delete q.drafts[pid];delete q.seen[pid];dirty=true;
 }
 if(q.lobby.players.length<(threePlayerEnabled?3:2))q.lobby.deadline=null;
 if(q.lobby.players.includes(id)&&['read','join'].includes(mode)){q.seen[id]=now;dirty=true;}
 if(dirty)await saveQueue();
 // Freeze expired lobby before admitting newcomers. All membership changes are atomic.
 async function launch(){
  if(!lobbyReady(q.lobby,now))return;
  const locked=startLobby(q.lobby,now),mid=newId();
  if(!safeId(mid)||await tx.get(matchKey(mid)))throw Error('invalid_match_id');
  const entries=locked.players.map(pid=>({id:pid,...q.drafts[pid],cpu:false,...(publicSkills?{special:q.drafts[pid]?.special??'GodEyez'}:{})}));
  const state=createMatch(entries,cards,now,random,{opening:true,...(threePlayerEnabled||speedFlowEnabled===true?{speedReroll:true,instantChoices:true,fastRules:threePlayerEnabled,survivalRules:threePlayerEnabled}:{}) ,...(publicSkills?{specialTrial:true,adaptiveBossTrial:true,tacticalBossTrial:true}:{})});
  const m={id:mid,state,createdAt:now,finishedAt:null,initialRing:[...state.battle.ring],...(privateMatch?{privateMatch:true}:{})};
  if(challengeEnabled&&playerKey!==null){const top=await challengeRankedPlayers(tx,await tx.get(playerKey)??[]);m.rankedMusic=top.some(p=>locked.players.includes(p.id));}
  if(playerKey!==null){const players=await tx.get(playerKey)??[],guests=await guestProfiles(tx,now);m.initialProfiles=Object.fromEntries(m.initialRing.map(id=>{const p=players.find(x=>x.id===id);return [id,p?{name:p.name,icon:profileFields(p).icon}:{name:guests.some(g=>g.id===id)?'名無しの騎士':'PLAYER',icon:'guest'}];}));}
  if(!privateMatch&&christmasEvent&&goldenTime(now)?.game==='fumblez')m.goldenParticipation={seen:Object.fromEntries(locked.players.map(pid=>[pid,now])),left:{}};
  if(broadcastEnabled)await reserveBroadcast(tx,m,now,newId);
  await tx.put(matchKey(mid),m);await setMatchDue(tx,mid,dueFor(m));
  for(const pid of locked.players){await tx.put(memberKey(pid),mid);await suspendCpuForPvp(tx,pid,now);}
  if(analytics&&playerKey!==null){const players=await tx.get(playerKey)??[],guests=await guestProfiles(tx,now);for(const pid of locked.players){const kind=players.some(p=>p.id===pid)?'member':guests.some(g=>g.id===pid)?'guest':null;if(kind)await recordActivity(tx,now,kind,{play:'pvp',actorId:pid,players});}}
  q=emptyQueue(threePlayerEnabled);await saveQueue();
 }
 await launch();
 let mid=await tx.get(memberKey(id));
 let match=mid?await tx.get(matchKey(mid)):null;
 // Only expire a finished match whose reward transaction has already settled.
 // On re-entry release all remaining memberships of that exact match, never
 // a newer match or an active CPU run. No scan or background polling needed.
 if(mid&&match?.reward&&Number.isSafeInteger(match.finishedAt)&&
    !match.state.window&&match.state.battle.winner&&
    now-match.finishedAt>=FINISHED_RETENTION_MS&&match.state.battle.ring.includes(id)){
  await finalizePrediction(tx,playerKey,match);await removeSettledMatch(tx,match);mid=null;match=null;
 }
 if(mid){
  if(!match||!match.state.battle.ring.includes(id))throw Error('membership_corrupt');
  if(['choose','ack','depart'].includes(mode)&&input.matchId!==mid)return bad(409,'match_changed');
  // Resolve at most one expired phase per request, ensuring time for the next one.
  let changed=christmasEvent?updateGoldenParticipation(match,now,id,mode==='depart'||mode==='leave'):false;
  changed=advanceMatch(match.state,now,random)||changed;
  if(match.state.battle.winner&&!match.state.window&&match.finishedAt===null){match.finishedAt=now;await releaseBroadcast(tx,match);changed=true;}
  if(playerKey!==null&&match.finishedAt!==null&&!match.reward){await settleBattleRoyalReward(tx,playerKey,match,now,'pvp',christmasEvent);changed=true;}
  if(await finalizePrediction(tx,playerKey,match))changed=true;
  if(mode==='choose'){
   try{choose(match.state,id,input.windowId,input.field,input.value,now);changed=true;}
   catch{if(changed)await tx.put(matchKey(mid),match);await setMatchDue(tx,mid,dueFor(match));return bad(409,'selection_closed');}
  }
  if(changed)await tx.put(matchKey(mid),match);
  await setMatchDue(tx,mid,dueFor(match));
  if(mode==='ack'){
   if(match.finishedAt===null&&!canAcknowledgeElimination(match.state,id))return bad(409,'match_active');
   if(match.finishedAt===null&&christmasEvent&&updateGoldenParticipation(match,now,id,true))await tx.put(matchKey(mid),match);
   await tx.delete(memberKey(id));
   // Retain the final result until every participant has acknowledged it.
   // Never delete a newer membership when a former participant has rejoined.
   // The account reward and this cleanup share the same transaction.
   if(match.reward){
    let remaining=false;
    for(const pid of match.state.battle.ring)if(pid!==id&&await tx.get(memberKey(pid))===mid){remaining=true;break;}
    if(!remaining)await removeSettledMatch(tx,match);
   }
   return ok({kind:'idle',lobby:lobbyView()});
  }
  return ok({kind:'match',id:mid,...(match.privateMatch?{privateMatch:true}:{}),match:publicMatch(match.state,id),...(match.rankedMusic?{rankedMusic:true}:{}),finished:match.finishedAt!==null,...(match.broadcastId?{broadcastId:match.broadcastId}:{}),...(match.reward?{reward:match.reward}:{}),...(christmasEvent&&match.goldenParticipation?{goldenTracking:true}:{}),...(match.goldenRewards?.[id]===5?{goldenReward:5}:{})});
 }
 if(['choose','ack','depart'].includes(mode))return bad(409,'match_missing');
 if(mode==='join'){
  const cpu=await tx.get(cpuRunKey(id));let draft=cpu?.draft??input.draft;
  if(threePlayerEnabled&&draft&&!Array.isArray(draft.deck)){const account=(await tx.get(playerKey)??[]).find(p=>p.id===id);draft={...draft,deck:account?.battleRoyalDeck??cards.pilots.filter(p=>p.chipPrice===0).map(p=>p.id)};}
  if(!validDraft(draft,cards,allowedPilots))return bad(400,'invalid_draft');
  const joined=joinLobby(q.lobby,id,now);
  if(!joined.accepted)return bad(409,'lobby_closed');
  if(!q.lobby.players.includes(id)){const saved=cpu?.special;const special=ownedSpecials(actor.brSpecials).includes(saved)?saved:input.special??'GodEyez';q.drafts[id]=publicSkills?{...draft,special}:draft;}
  q.lobby=joined.lobby;q.seen[id]=now;await saveQueue();await launch();
  mid=await tx.get(memberKey(id));if(mid){const m=await tx.get(matchKey(mid));return ok({kind:'match',id:mid,...(m.privateMatch?{privateMatch:true}:{}),match:publicMatch(m.state,id),...(m.rankedMusic?{rankedMusic:true}:{}),finished:false,...(christmasEvent&&m.goldenParticipation?{goldenTracking:true}:{}),...(m.broadcastId?{broadcastId:m.broadcastId}:{})});}
 }
 if(mode==='leave'){q.lobby=leaveLobby(q.lobby,id,now);delete q.drafts[id];delete q.seen[id];await saveQueue();}
 return ok({kind:q.lobby.players.includes(id)?'waiting':'idle',lobby:lobbyView()});
}
