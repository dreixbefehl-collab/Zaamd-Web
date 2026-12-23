// Local-only trial records. Never grant CHIP or write to existing rankings.
import {createTeam} from './combat.mjs';
export const STREAK_KEY='zaamd-web.four-unit.candidate.streak.v2';
const copy=team=>structuredClone(team);
export function createLocalStreak(storage){
 let best=0,bestTeam=null,current=0,team=null,pending=null,serial=0;
 try{const s=JSON.parse(storage?.getItem(STREAK_KEY));if(Number.isSafeInteger(s?.best)&&s.best>0){createTeam(s.bestTeam,'white');best=s.best;bestTeam=copy(s.bestTeam);}}catch{}
 const save=()=>{try{storage?.setItem(STREAK_KEY,JSON.stringify({best,bestTeam}));}catch{}};
 return {
  draft:()=>team&&copy(team),
  state:()=>({best,bestTeam:bestTeam&&copy(bestTeam),current,active:!!team,pending:pending!==null}),
  start(draft){if(team)throw Error('streak_active');createTeam(draft,'white');team=copy(draft);current=0;},
  next(){if(!team||pending!==null)throw Error('streak_unavailable');pending=++serial;return {id:pending,team:copy(team)};},
  finish(id,winner){if(!team||pending===null||id!==pending)return false;pending=null;if(winner==='white'){current++;if(current>best){best=current;bestTeam=copy(team);save();}}else team=null;return true;},
  end(){team=null;pending=null;current=0;}
 };
}
