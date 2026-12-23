// Candidate server-side guide completion. Not routed to a public endpoint yet.
// Caller must pass an authenticated actor and a single atomic storage transaction.
// Client never supplies a winner, seed, reward, or account identifier.
import {battle,createTeam} from './combat.mjs';
import {pilotCatalog} from './card-catalog.mjs';
import {guideOpponent,guideLesson} from './reference.mjs';
import {seededMatchRandom} from './streak.mjs';
import {candidateFrames} from './playback-adapter.mjs';
import {addChips,chipFields} from '../player-account.mjs';
import {ownedBattleRoyalPilots} from '../fumblez-battleroyal/wallet.mjs';

export const GUIDE_COMPLETION_CHIPS=15;
export const guideRunKey=id=>'four:v1:guide:'+id;
const validId=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);
const ok=body=>({status:200,body}),fail=(status,error)=>({status,body:{error}});
const validMatchId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{16,100}$/.test(id);
const keys=(input,expected)=>input&&typeof input==='object'&&Object.keys(input).sort().join(',')===expected;
export function guideResult(team){
 const events=[...battle(team,guideOpponent,seededMatchRandom(12345))];
 const end=events.at(-1);
 // Conservative lower bound at 4x playback, with reduced motion. It prevents
 // immediate completion requests, but cannot prove a human watched the screen.
 let duration=0;
 for(const f of candidateFrames(events[0],events.slice(1,-1),end,{version:3,reducedMotion:true})){
  if(f.duration)duration+=f.readable||f.kind==='hit-intro'?f.duration:f.duration/4;
 }
 return {winner:end.winner,minMs:Math.max(2000,Math.floor(duration))};
}
export function fourFarewellCount(winner){return guideLesson({kind:'finish',winner},new Set())[2].split('\n').filter(Boolean).length;}
export function acknowledgeFourFarewell(run,page,now){
 if(now<run.readyAt)return fail(409,'guide_incomplete');
 const total=fourFarewellCount(run.winner),next=run.farewellNext??0;
 if(!Number.isSafeInteger(page)||page<0||page>=total||page>next)return fail(409,'guide_page_order');
 if(page===next)run.farewellNext=next+1;
 return ok({next:run.farewellNext,total});
}
export async function guideRewardRequest(tx,actor,input,now,{playerKey,newId}={}){
 if(!validId(actor?.id))return fail(403,'forbidden');
 if(typeof playerKey!=='string'||!Number.isSafeInteger(now)||now<0||typeof newId!=='function')throw Error('server_context_required');
 const players=await tx.get(playerKey)??[],p=players.find(p=>p.id===actor.id);
 if(!p)return fail(403,'forbidden');
 const key=guideRunKey(actor.id),run=await tx.get(key);
 if(input?.mode==='read'&&keys(input,'mode'))return ok({claimed:p.fourGuideCompletionV1===true,run:run?{id:run.id,team:run.team,receipt:run.receipt??null}:null});
 if(input?.mode==='start'&&keys(input,'mode,team')){
  if(run&&!run.receipt)return fail(409,'guide_active');
  try{createTeam(input.team,'white');const owned=ownedBattleRoyalPilots(p);if(input.team.some(s=>pilotCatalog[s.pilot].chipPrice&&!owned.includes(s.pilot)))return fail(403,'pilot_locked');}catch{return fail(400,'invalid_team');}
  const id=newId();if(!validMatchId(id)||id===run?.id)throw Error('invalid_match_id');
  const result=guideResult(input.team);
  await tx.put(key,{id,team:structuredClone(input.team),readyAt:now+result.minMs,winner:result.winner,receipt:null});
  return ok({id,claimed:p.fourGuideCompletionV1===true});
 }
 if(input?.mode==='farewell'&&keys(input,'id,mode,page')&&validMatchId(input.id)){
  if(!run||run.id!==input.id)return fail(409,'guide_changed');
  const r=acknowledgeFourFarewell(run,input.page,now);if(r.status===200&&!run.receipt)await tx.put(key,run);return r;
 }
 if(!['finish','cancel'].includes(input?.mode)||!keys(input,'id,mode')||!validMatchId(input.id))return fail(400,'invalid_input');
 if(!run||run.id!==input.id)return fail(409,'guide_changed');
 if(input.mode==='cancel'){if(!run.receipt)await tx.delete(key);return ok({cancelled:!run.receipt});}
 if(run.receipt)return ok({...run.receipt,replayed:true});
 if(now<run.readyAt)return fail(409,'guide_incomplete');
 if((run.farewellNext??0)!==fourFarewellCount(run.winner))return fail(409,'guide_farewell_incomplete');
 let chips=0;
 if(p.fourGuideCompletionV1!==true){
  const before=chipFields(p).chips;addChips(p,GUIDE_COMPLETION_CHIPS,now);chips=chipFields(p).chips-before;
  p.fourGuideCompletionV1=true;await tx.put(playerKey,players);
 }
 run.receipt={id:run.id,winner:run.winner,chips,balance:chipFields(p).chips};
 await tx.put(key,run);return ok({...run.receipt,replayed:false});
}
