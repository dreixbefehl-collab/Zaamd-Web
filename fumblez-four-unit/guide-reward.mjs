// Candidate server-side guide completion. Not routed to a public endpoint yet.
// Caller must pass an authenticated actor and a single atomic storage transaction.
// Client never supplies a winner, seed, reward, or account identifier.
import {battle,createTeam} from './combat.mjs';
import {machineCatalog,pilotCatalog} from './card-catalog.mjs';
import {guideOpponent,guideLesson} from './reference.mjs';
import {seededMatchRandom} from './streak.mjs';
import {candidateFrames} from './playback-adapter.mjs';
import {stageEnemy,stageReward} from './stages.mjs';
import {addChips,chipFields,profileFields} from '../player-account.mjs';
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
// Ordinary and guided streaks share an account-owned rank. The stage offset
// is independent of actual wins. No client-selected seed, outcome or amount.
export const FOUR_RANK_KEY='four:v1:cpu-rank';
export const fourStreakKey=id=>'four:v1:cpu:'+id;
export function randomStageTeam(rng){
 const machines=Object.keys(machineCatalog),pilots=Object.keys(pilotCatalog),out=[];
 for(let i=0;i<4;i++){
  const ms=machines.filter(m=>out.filter(s=>s.machine===m).length<(['knight','emperor','king','guard','soldier'].includes(m)?3:1));
  const ps=pilots.filter(p=>!out.some(s=>s.pilot.replace(/-master$/,'')===p.replace(/-master$/,'')));
  out.push({machine:ms[Math.floor(rng()*ms.length)],pilot:ps[Math.floor(rng()*ps.length)]});
 }return out;
}
export function fourStageBattle(team,stage,seed){
 const rng=seededMatchRandom(seed),enemy=stageEnemy(stage,()=>randomStageTeam(rng),rng);
 const events=[...battle(team,enemy,rng)],end=events.at(-1);let duration=0;
 for(const f of candidateFrames(events[0],events.slice(1,-1),end,{version:3,reducedMotion:true}))if(f.duration)duration+=f.readable||f.kind==='hit-intro'?f.duration:f.duration/4;
 return {events,winner:end.winner,minMs:Math.max(2000,Math.floor(duration))};
}
async function fourStreakRequest(tx,p,players,guide,input,now,{playerKey,newId,random}){
 const id=p.id,key=fourStreakKey(id),mode=input.mode;let r=await tx.get(key);
 const view=()=>ok({run:r?{team:r.team,guided:r.guided,wins:r.wins,stage:r.stage,match:{id:r.match.id,seed:r.match.seed,receipt:r.match.receipt??null}}:null});
 const save=async()=>{await tx.put(key,r);return view();};
 if(mode==='streak-ranking'&&keys(input,'mode')){
  const ranks=await tx.get(FOUR_RANK_KEY)??{};
  const rows=players.filter(p=>Number.isSafeInteger(ranks[p.id]?.wins)&&ranks[p.id].wins>0).sort((a,b)=>ranks[b.id].wins-ranks[a.id].wins||ranks[a.id].at-ranks[b.id].at||a.id.localeCompare(b.id));
  const row=(p,i)=>({rank:i+1,name:p.name,icon:profileFields(p).icon,streak:ranks[p.id].wins});
  const own=rows.findIndex(p=>p.id===id);return ok({top:rows.slice(0,10).map(row),own:own<0?null:row(rows[own],own)});
 }
 if(mode==='streak-read'&&keys(input,'mode'))return view();
 const createMatch=()=>{
  const mid=newId(),seed=Math.floor(random()*4294967296);
  if(!validMatchId(mid)||mid===r.match?.id||!Number.isSafeInteger(seed)||seed<0||seed>4294967295)throw Error('invalid_match');
  const result=fourStageBattle(r.team,r.stage,seed);r.match={id:mid,seed,winner:result.winner,readyAt:now+result.minMs,receipt:null};
 };
 if(mode==='streak-start'&&(keys(input,'mode,team')||keys(input,'guideId,mode'))){
  if(r)return fail(409,'streak_active');
  const guided=Object.hasOwn(input,'guideId');
  if(guided&&(!guide?.receipt||guide.id!==input.guideId))return fail(409,'guide_incomplete');
  const team=guided?guide.team:input.team;
  try{createTeam(team,'white');const owned=ownedBattleRoyalPilots(p);if(team.some(s=>pilotCatalog[s.pilot].chipPrice&&!owned.includes(s.pilot)))return fail(403,'pilot_locked');}catch{return fail(400,'invalid_team');}
  r={team:structuredClone(team),guided,wins:0,stage:guided?2:1,match:null};createMatch();return save();
 }
 if(!r)return fail(409,'streak_changed');
 if(mode==='streak-end'&&keys(input,'id,mode')&&input.id===r.match.id){await tx.delete(key);r=null;return view();}
 if(mode==='streak-next'&&keys(input,'id,mode')){
  if(r.previousId===input.id)return view();
  if(input.id!==r.match.id||r.match.receipt?.won!==true)return fail(409,'streak_changed');
  r.previousId=r.match.id;r.stage++;createMatch();return save();
 }
 if(mode!=='streak-finish'||!keys(input,'id,mode')||input.id!==r.match.id)return fail(400,'invalid_input');
 if(r.match.receipt)return view();
 if(now<r.match.readyAt)return fail(409,'streak_incomplete');
 const won=r.match.winner==='white';let chips=0;
 if(won){
  const before=chipFields(p).chips;addChips(p,stageReward(r.stage),now);chips=chipFields(p).chips-before;r.wins++;
  await tx.put(playerKey,players);
  const ranks=await tx.get(FOUR_RANK_KEY)??{};if(r.wins>(ranks[id]?.wins??0)){ranks[id]={wins:r.wins,at:now};await tx.put(FOUR_RANK_KEY,ranks);}
 }
 r.match.receipt={winner:r.match.winner,won,chips,balance:chipFields(p).chips};return save();
}
export async function guideRewardRequest(tx,actor,input,now,{playerKey,newId,random=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296}={}){
 if(!validId(actor?.id))return fail(403,'forbidden');
 if(typeof playerKey!=='string'||!Number.isSafeInteger(now)||now<0||typeof newId!=='function')throw Error('server_context_required');
 const players=await tx.get(playerKey)??[],p=players.find(p=>p.id===actor.id);
 if(!p)return fail(403,'forbidden');
 const key=guideRunKey(actor.id),run=await tx.get(key);
 if(typeof input?.mode==='string'&&input.mode.startsWith('streak-'))return fourStreakRequest(tx,p,players,run,input,now,{playerKey,newId,random});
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
