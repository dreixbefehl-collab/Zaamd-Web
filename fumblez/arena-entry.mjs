// Candidate only. No production routes, ledger writes, or background scheduling.
import {MACHINES,PILOTS,completeTeam,seededRandom,validCardCounts} from './engine.mjs';
export const ENTRY_VERSION=1;
export const entryKey=id=>'fumblez-entry-v1:'+id;
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const validKeys=(v,keys)=>object(v)&&Object.keys(v).every(k=>keys.includes(k));
function counts(v){
 if(v==null)return null;
 if(!Array.isArray(v)||v.length!==3||!v.every(n=>integer(n,0,10))||v.reduce((a,b)=>a+b,0)!==10)throw Error('invalid_allocation');
 return v.slice();
}
export function normalizeDraft(input){
 if(!Array.isArray(input)||input.length!==4)throw Error('invalid_team');
 const team=input.map(s=>{
  if(!validKeys(s,['machine','pilot','target','dice','forms','formDice']))throw Error('invalid_slot');
  const out={};
  if(s.machine!=null){if(typeof s.machine!=='string'||!Object.hasOwn(MACHINES,s.machine))throw Error('invalid_machine');out.machine=s.machine;}
  if(s.pilot!=null){if(!PILOTS.includes(s.pilot))throw Error('invalid_pilot');out.pilot=s.pilot;}
  if(s.target!=null){if(!Array.isArray(s.target)||s.target.length!==4||new Set(s.target).size!==4||!s.target.every(n=>integer(n,0,3)))throw Error('invalid_target');out.target=s.target.slice();}
  for(const k of ['dice','forms'])if(s[k]!=null)out[k]=counts(s[k]);
  if(s.formDice!=null){if(!Array.isArray(s.formDice)||s.formDice.length!==3)throw Error('invalid_form_dice');out.formDice=s.formDice.map(counts);}
  return out;
 });
 for(const k of ['machine','pilot']){const values=team.map(s=>s[k]).filter(v=>v!=null);if(!validCardCounts(values,k))throw Error('duplicate_'+k);}
 return team;
}
export async function entryRequest(tx,player,input,now){
 if(!player?.id)return {status:403,body:{error:'forbidden'}};
 if(!validKeys(input,['mode','team'])||!['read','save','enable','disable'].includes(input.mode)||('team' in input&&!['save','enable'].includes(input.mode)))return {status:400,body:{error:'invalid_input'}};
 const key=entryKey(player.id),old=await tx.get(key),prior=old??{version:ENTRY_VERSION,ready:false,team:[{},{},{},{}],revision:0,updatedAt:0};
 if(input.mode==='read')return {status:200,body:prior};
 let team=prior.team;
 if(input.mode==='save'||input.mode==='enable'&&Object.hasOwn(input,'team')){try{team=normalizeDraft(input.team);}catch(e){return {status:400,body:{error:e.message}}}}
 const ready=input.mode==='enable'?true:input.mode==='disable'?false:prior.ready;
 if(ready===prior.ready&&JSON.stringify(team)===JSON.stringify(prior.team))return {status:200,body:prior};
 const next={version:ENTRY_VERSION,ready,team,revision:prior.revision+1,updatedAt:now};
 await tx.put(key,next);return {status:200,body:next};
}
export function selectFumblezPair(players,visits,entries,now,{seed=1}={}){
 const rng=seededRandom(seed),candidates=[],seen=new Set();
 for(const p of players){
  const at=Number.isSafeInteger(visits?.[p.id])?visits[p.id]:visits?.[p.id]?.at;
  const entry=entries?.[p.id];
  if(typeof p.id!=='string'||!p.id||seen.has(p.id)||!integer(at,0,now)||now-at>=300000||entry?.version!==ENTRY_VERSION||entry.ready!==true||!integer(entry.revision,0,Number.MAX_SAFE_INTEGER))continue;
  try{candidates.push({owner:p.id,revision:entry.revision,draft:normalizeDraft(entry.team)});seen.add(p.id);}catch{}
 }
 if(candidates.length<2)return null;
 const take=()=>candidates.splice(Math.floor(rng()*candidates.length),1)[0];
 const snapshot=()=>{const c=take();return {owner:c.owner,revision:c.revision,team:completeTeam(c.draft,rng)};};
 return {white:snapshot(),black:snapshot()};
}
// Keep CPU/human and Fumblez mutually exclusive. Existing Zaamd is first
// when neither has previously aired; alternate only when both are available.
export function chooseBroadcast({occupied=false,zaamdAvailable=false,fumblezAvailable=false,lastKind=null,lastFumblezAt=null,now,minOnline=5,online=0}={}){
 if(occupied)return null;
 const ready=fumblezAvailable&&online>=minOnline;
 if(zaamdAvailable)return ready&&lastKind==='ZAAMD'?'FUMBLEZ':'ZAAMD';
 return ready&&(lastFumblezAt===null||now-lastFumblezAt>=300000)?'FUMBLEZ':null;
}
