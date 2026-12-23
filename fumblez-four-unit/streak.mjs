// Local-only trial records. Never grant CHIP or write to existing rankings.
import {createTeam} from './combat.mjs';
export const STREAK_KEY='zaamd-web.four-unit.candidate.streak.v2';
const copy=team=>structuredClone(team);
const integer=(x,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=0&&x<=max;
export const CHECKPOINT_VERSION=4;
export function seededMatchRandom(seed){
 let n=seed>>>0;
 return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
}
export function createLocalStreak(storage){
 let best=0,bestTeam=null,current=0,team=null,pending=null,serial=0,guided=false,lessons=[],guidance=false;
 try{
  const s=JSON.parse(storage?.getItem(STREAK_KEY));
  if(integer(s?.best)&&s.best>0){createTeam(s.bestTeam,'white');best=s.best;bestTeam=copy(s.bestTeam);}
  if(integer(s?.serial))serial=s.serial;
  if(s?.team&&integer(s.current)&&(s.guided===true||s.current<=best)){
   createTeam(s.team,'white');team=copy(s.team);current=s.current;guided=s.guided===true;guidance=guided&&s.guidance!==false;lessons=guided&&Array.isArray(s.lessons)?s.lessons.filter(x=>typeof x==='string').slice(0,100):[];
   const p=s.pending;
   if(p&&p.version===CHECKPOINT_VERSION&&integer(p.id)&&p.id>0&&p.id===serial&&integer(p.seed,4294967295)&&integer(p.cursor,1000000)&&typeof p.reduced==='boolean')pending=copy(p);
   else if(p&&[2,3].includes(p.version)&&integer(p.id)&&p.id===serial&&integer(p.seed,4294967295)&&typeof p.reduced==='boolean'){pending={...copy(p),version:CHECKPOINT_VERSION,cursor:0};}else if(p){team=null;current=0;}
  }
 }catch{team=null;current=0;pending=null;}
 const save=()=>{try{if(!storage)return false;storage.setItem(STREAK_KEY,JSON.stringify({best,bestTeam,current,team,pending,serial,guided,lessons,guidance}));return true;}catch{return false;}};
 const match=()=>pending&&{...copy(pending),team:copy(team)};
 return {
  draft:()=>team&&copy(team),
  state:()=>({best,bestTeam:bestTeam&&copy(bestTeam),current,active:!!team,pending:pending!==null}),
  start(draft,{fromGuide=false,seen=[],enabled=true}={}){if(team)throw Error('streak_active');createTeam(draft,'white');team=copy(draft);current=0;guided=fromGuide===true;lessons=guided?[...new Set(seen)].filter(x=>typeof x==='string').slice(0,100):[];guidance=guided&&enabled;save();},
  stage:()=>current+(guided?2:1),
  guide:()=>({guided,enabled:guidance,seen:[...lessons]}),
  rememberGuide(seen,enabled){if(!guided||!team)return;lessons=[...new Set(seen)].filter(x=>typeof x==='string').slice(0,100);guidance=!!enabled;save();},
  next(reduced=false){if(!team||pending!==null)throw Error('streak_unavailable');pending={id:++serial,seed:Math.floor(Math.random()*4294967296),cursor:0,reduced:!!reduced,version:CHECKPOINT_VERSION};save();return match();},
  resume:()=>match(),
  checkpoint(id,cursor){if(!pending||pending.id!==id||!integer(cursor,1000000)||cursor<pending.cursor)return false;pending.cursor=cursor;return save();},
  finish(id,winner){if(!team||pending===null||id!==pending.id)return false;pending=null;if(winner==='white'){current++;if(!guided&&current>best){best=current;bestTeam=copy(team);}}else team=null;save();return true;},
  end(){team=null;pending=null;current=0;guided=false;lessons=[];guidance=false;save();}
 };
}
