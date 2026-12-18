// Candidate only. No production routes, ledger writes, or background scheduling.
import {MACHINES,PILOTS,ALL_MACHINES,ALL_PILOTS,completeTeam,seededRandom,validCardCounts,normalizeCustomization,migrateStoredTeam,validatePatches,normalizeFormOrder,normalizeKnightPriority,normalizeZarTarget} from './engine.mjs?v=20261218-r67';
import {allowedPlayerPilots,ownedPatches} from './card-access.mjs?v=20261218-r67';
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
export function normalizeDraft(input,{rulesVersion=1,allowedPilots=null,patchInventory=null}={}){
 if(![1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26].includes(rulesVersion))throw Error('invalid_rules_version');
 const machines=rulesVersion>=2?ALL_MACHINES:MACHINES,pilots=rulesVersion>=2?ALL_PILOTS:PILOTS;
 if(!Array.isArray(input)||input.length!==4)throw Error('invalid_team');
 const team=input.map((s,i)=>{
  if(!validKeys(s,['machine','pilot','target','dice','forms','formDice','customization','patch',...(rulesVersion>=17?['formOrder','zarTarget']:[])]))throw Error('invalid_slot');
  const out={};
  if(s.machine!=null){if(typeof s.machine!=='string'||!Object.hasOwn(machines,s.machine))throw Error('invalid_machine');out.machine=s.machine;}
  if(s.customization!=null){if(rulesVersion<4||!out.machine)throw Error('invalid_customization');const c=normalizeCustomization(out.machine,s.customization,rulesVersion);if(c)out.customization=c;}
  if(s.patch!=null){if(rulesVersion<5||!out.machine||typeof s.patch!=='string')throw Error('invalid_patch');out.patch=s.patch;}
  if(s.pilot!=null){if(!pilots.includes(s.pilot))throw Error('invalid_pilot');if(allowedPilots&&!allowedPilots.includes(s.pilot))throw Error('unowned_pilot');out.pilot=s.pilot;}
  if(rulesVersion<18&&s.target!=null){if(!Array.isArray(s.target)||s.target.length!==4||new Set(s.target).size!==4||!s.target.every(n=>integer(n,0,3)))throw Error('invalid_target');out.target=s.target.slice();}
  for(const k of ['dice','forms'])if(s[k]!=null)out[k]=counts(s[k]);
  if(s.formDice!=null){if(!Array.isArray(s.formDice)||s.formDice.length!==3)throw Error('invalid_form_dice');out.formDice=s.formDice.map(counts);}
  if(rulesVersion>=17){if(out.machine==='knight'||!out.machine&&s.formOrder!=null){if(rulesVersion>=21&&out.machine==='knight'){out.formOrder=normalizeKnightPriority(s.formOrder,s.forms);delete out.forms;}else if(s.formOrder!=null||s.forms!=null)out.formOrder=normalizeFormOrder(s.formOrder,s.forms);}
   if(out.patch==='zar')out.zarTarget=normalizeZarTarget(s.zarTarget,i);
  }
  return out;
 });
 for(const k of ['machine','pilot']){const values=team.map(s=>s[k]).filter(v=>v!=null);if(!validCardCounts(values,k,rulesVersion))throw Error('duplicate_'+k);}
 validatePatches(team,{rulesVersion,allowPatches:rulesVersion>=5,ownedPatches:patchInventory});
 return team;
}
// Recovery is a read-only preview until a player explicitly saves or enables a replacement.
function readModernEntry(prior,rulesVersion=13){
 try{return {...prior,team:normalizeDraft(migrateStoredTeam(prior.team,rulesVersion),{rulesVersion:rulesVersion>=26?26:rulesVersion>=25?25:rulesVersion>=24?24:rulesVersion>=23?23:rulesVersion>=22?22:rulesVersion>=21?21:rulesVersion>=20?20:rulesVersion>=19?19:rulesVersion>=18?18:rulesVersion>=17?17:13})};}catch{}
 let team=[{},{},{},{}];
 if(Array.isArray(prior.team)&&prior.team.length===4){
  try{
   const repaired=prior.team.map(slot=>{try{return migrateStoredTeam([slot],rulesVersion)[0];}catch{if(!object(slot))throw Error('invalid_slot');const {customization,...rest}=slot;return rest;}});
   team=normalizeDraft(repaired,{rulesVersion:rulesVersion>=26?26:rulesVersion>=25?25:rulesVersion>=24?24:rulesVersion>=23?23:rulesVersion>=22?22:rulesVersion>=21?21:rulesVersion>=20?20:rulesVersion>=19?19:rulesVersion>=18?18:rulesVersion>=17?17:13});
  }catch{}
 }
 return {...prior,ready:false,team,recoveryRequired:true};
}
export async function entryRequest(tx,player,input,now,{rulesVersion=1}={}){
 if(!player?.id)return {status:403,body:{error:'forbidden'}};
 if(!validKeys(input,['mode','team','clientRulesVersion'])||!['read','save','enable','disable'].includes(input.mode)||('team' in input&&!['save','enable'].includes(input.mode)))return {status:400,body:{error:'invalid_input'}};
 if(rulesVersion>=4&&['save','enable'].includes(input.mode)&&input.clientRulesVersion!==rulesVersion)return {status:409,body:{error:'upgrade_required'}};
 const key=entryKey(player.id),old=await tx.get(key),prior=old??{version:ENTRY_VERSION,ready:false,team:[{},{},{},{}],revision:0,updatedAt:0};
 const view=rulesVersion>=13?readModernEntry(prior,rulesVersion):prior;
 if(input.mode==='read')return {status:200,body:view};
 if(view.recoveryRequired&&input.mode==='disable'){
  if(prior.ready){const next={...prior,ready:false,revision:prior.revision+1,updatedAt:now};await tx.put(key,next);return {status:200,body:readModernEntry(next,rulesVersion)};}
  return {status:200,body:view};
 }
 if(view.recoveryRequired&&input.mode==='enable'&&!Object.hasOwn(input,'team'))return {status:409,body:{error:'recovery_required'}};
 let team=view.team;
 if(input.mode==='save'||input.mode==='enable'&&Object.hasOwn(input,'team')){try{team=normalizeDraft(input.team,{rulesVersion,allowedPilots:rulesVersion>=2?allowedPlayerPilots(player):null,patchInventory:rulesVersion>=5?ownedPatches(player):null});}catch(e){return {status:400,body:{error:e.message}}}}
 if(rulesVersion>=13&&input.mode==='enable'){try{team=normalizeDraft(team,{rulesVersion,allowedPilots:allowedPlayerPilots(player),patchInventory:ownedPatches(player)});}catch(e){return {status:400,body:{error:e.message}}}}
 const ready=input.mode==='enable'?true:input.mode==='disable'||view.recoveryRequired?false:prior.ready;
 if(ready===prior.ready&&JSON.stringify(team)===JSON.stringify(prior.team))return {status:200,body:prior};
 const next={version:ENTRY_VERSION,ready,team,revision:prior.revision+1,updatedAt:now};
 await tx.put(key,next);return {status:200,body:next};
}
export function selectFumblezPair(players,visits,entries,now,{seed=1,rulesVersion=1}={}){
 const rng=seededRandom(seed),candidates=[],seen=new Set();
 for(const p of players){
  const at=Number.isSafeInteger(visits?.[p.id])?visits[p.id]:visits?.[p.id]?.at;
  const entry=entries?.[p.id];
  if(typeof p.id!=='string'||!p.id||seen.has(p.id)||!integer(at,0,now)||now-at>=300000||entry?.version!==ENTRY_VERSION||entry.ready!==true||!integer(entry.revision,0,Number.MAX_SAFE_INTEGER))continue;
  try{const allowedPilots=rulesVersion>=2?allowedPlayerPilots(p):null;candidates.push({owner:p.id,revision:entry.revision,allowedPilots,draft:normalizeDraft(rulesVersion>=13?migrateStoredTeam(entry.team,rulesVersion):entry.team,{rulesVersion,allowedPilots,patchInventory:rulesVersion>=5?ownedPatches(p):null})});seen.add(p.id);}catch{}
 }
 if(candidates.length<2)return null;
 const take=()=>candidates.splice(Math.floor(rng()*candidates.length),1)[0];
 const snapshot=()=>{const c=take();return {owner:c.owner,revision:c.revision,team:completeTeam(c.draft,rng,{rulesVersion,allowedPilots:c.allowedPilots,allowCustomization:rulesVersion>=4,allowPatches:rulesVersion>=5})};};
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
