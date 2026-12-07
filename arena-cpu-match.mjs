// Server-owned CPU arena lifecycle. Pure transitions; storage and alarms are
// intentionally separate. Never accept a client-supplied position or winner.
import {createCpuWatch} from './arena-watch.mjs';
import {arenaEvidence,ARENA_UNITS} from './arena-entry.mjs';
import {applyBattle,legal} from './friend-battle.mjs';
export const CPU_ARENA_OPEN_MS=30000,CPU_ARENA_GAP_MS=3000,CPU_ARENA_JOB_MS=60000,CPU_ARENA_MAX_MS=20*60000;
const sides=['white','black'],validTime=n=>Number.isSafeInteger(n)&&n>=0;
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s);
const copy=structuredClone;
function sideEntry(s){
 if(typeof s?.owner!=='string'||!s.owner||s.entry?.version!==1||s.entry.level!==5||!ARENA_UNITS.includes(s.entry.unit))throw Error('invalid_cpu_pair');
 return {owner:s.owner,entry:{version:1,unit:s.entry.unit,level:5,evidence:arenaEvidence(s.entry.evidence).map(x=>[...x])}};
}
export function newArenaCpuMatch({id,pair,now,seed}){
 if(!uuid(id)||!validTime(now)||!Number.isSafeInteger(seed))throw Error('invalid_cpu_match');
 const owners={white:sideEntry(pair?.white),black:sideEntry(pair?.black)};
 if(owners.white.owner===owners.black.owner)throw Error('same_cpu_owner');
 const config=s=>({unit:owners[s].entry.unit,difficulty:'GAMER',level:5,evidence:owners[s].entry.evidence});
 const initialAt=now+CPU_ARENA_OPEN_MS;
 const watch=createCpuWatch({white:config('white'),black:config('black'),seed,start:initialAt,search:()=>{throw Error('not_used')}});
 return {version:1,id,owners,startedAt:now,expiresAt:now+CPU_ARENA_MAX_MS,battle:watch.view(),nextAt:initialAt,job:null,finish:null};
}
function cancel(match,now,reason){
 return {...match,job:null,nextAt:null,finish:{kind:'NO_CONTEST',winner:null,reason,finishedAt:now}};
}
// Reservation and job token must be persisted before invoking the isolated DO.
// On restart/timeout never reuse the stale job or guess a winner.
export function claimArenaCpuTurn(match,now,token){
 if(!validTime(now)||!uuid(token))throw Error('invalid_cpu_job');
 if(match.finish)return {match};
 if(now>=match.expiresAt||match.job&&now>=match.job.expiresAt||now>=match.battle.deadline)return {match:cancel(match,now,'cpu_search_timeout')};
 if(match.job||now<match.nextAt)return {match};
 const job={token,revision:match.battle.revision,side:match.battle.turn,expiresAt:Math.min(now+CPU_ARENA_JOB_MS,match.battle.deadline,match.expiresAt)};
 const next={...match,job};
 return {match:next,request:{position:copy(match.battle),entry:copy(match.owners[job.side].entry)}};
}
// The completion may only originate from the reserved internal search call.
// Revision, token, side, deadline and legal command are checked again.
export function finishArenaCpuTurn(match,token,move,now){
 if(!validTime(now))throw Error('invalid_cpu_time');
 const job=match.job;
 if(match.finish||!job||job.token!==token||job.revision!==match.battle.revision||job.side!==match.battle.turn)return {match,accepted:false};
 if(now>=job.expiresAt||now>=match.expiresAt)return {match:cancel(match,now,'cpu_search_timeout'),accepted:false};
 if(!move||move.kind==='resign'||!legal(match.battle).some(m=>Object.keys(m).length===Object.keys(move).length&&Object.keys(m).every(k=>m[k]===move[k])))return {match:cancel(match,now,'cpu_search_failed'),accepted:false};
 const result=applyBattle(match.battle,job.side,move,now,job.revision);
 if(!result.state)return {match:cancel(match,now,'cpu_search_failed'),accepted:false};
 const battle=result.state;
 const finish=battle.result?{kind:battle.result.reason==='平行線'?'NO_CONTEST':'DECIDED',winner:battle.result.reason==='平行線'?null:battle.result.winner,reason:battle.result.reason,finishedAt:now}:null;
 return {match:{...match,battle,job:null,nextAt:finish?null:now+CPU_ARENA_GAP_MS,finish},accepted:true};
}
export function failArenaCpuTurn(match,token,now){
 if(match.finish||match.job?.token!==token)return match;
 return cancel(match,now,'cpu_search_failed');
}
// No private owner ID or evidence is part of the public board projection.
export function arenaCpuBoard(match){
 return {id:match.id,kind:'CPU',battle:copy(match.battle),finish:copy(match.finish)};
}
