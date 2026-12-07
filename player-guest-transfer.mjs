// One-time migration of historical device-only guest saves. These are not
// server-verified clears. Accept only bounded levels, never client CHIP values.
// A durable claim ID and the server-issued guest actor are consumed atomically.
import {MISSION_WIN_CHIPS,GAMER_UNITS,recordMissionLevel,recordGamerUnit} from './mission-reward-config.mjs';
import {GUEST_KEY,guestActor} from './rear-line-guests.mjs';
import {CPU_WIN_CHIPS} from './player-account.mjs';
export const TRANSFER_MISSIONS=Object.freeze(Object.keys(MISSION_WIN_CHIPS).filter(k=>MISSION_WIN_CHIPS[k]>0));
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
function levels(value,allowed){
 if(!plain(value)||Object.keys(value).some(k=>!allowed.includes(k)||!Number.isInteger(value[k])||value[k]<1||value[k]>5))return null;
 return Object.fromEntries(allowed.filter(k=>Object.hasOwn(value,k)).map(k=>[k,value[k]]));
}
export function parseGuestTransfer(value){
 if(!plain(value)||Object.keys(value).sort().join(',')!=='gamer,id,missions'||typeof value.id!=='string'||!/^[a-f0-9]{32}$/.test(value.id))return null;
 const missions=levels(value.missions,TRANSFER_MISSIONS),gamer=levels(value.gamer,GAMER_UNITS);
 if(!missions||!gamer||!Object.keys(missions).length&&!Object.keys(gamer).length)return null;
 return {id:value.id,missions,gamer};
}
export async function prepareGuestTransfer(tx,input,token,now){
 const data=parseGuestTransfer(input);
 if(!data)return {error:'invalid_guest_progress'};
 const list=await tx.get(GUEST_KEY)??[],actor=await guestActor(list,token,now);
 if(!actor)return {error:'guest_transfer_unavailable'};
 const key='guest-transfer-v1:'+data.id;
 if(actor.transferUsed||await tx.get(key))return {error:'guest_transfer_used'};
 return {data,key,list,actor};
}
// Shared arithmetic for the server and the browser's registration preview.
export function guestTransferAmounts(data,missionAmounts,gamerBase){
 const sum=(levels,base)=>Object.entries(levels).reduce((n,[key,lv])=>n+base(key)*lv*(lv+1)/2,0);
 const missionAwarded=sum(data.missions,key=>missionAmounts[key]);
 const gamerAwarded=sum(data.gamer,()=>gamerBase);
 return {missionAwarded,gamerAwarded,awarded:missionAwarded+gamerAwarded};
}
export async function applyGuestTransfer(tx,p,prepared,now){
 const {data,key,list,actor}=prepared;
 const amounts=guestTransferAmounts(data,MISSION_WIN_CHIPS,CPU_WIN_CHIPS.GAMER);
 for(const [mission,level] of Object.entries(data.missions)){
  recordMissionLevel(p,mission,level);
 }
 for(const [unit,level] of Object.entries(data.gamer)){
  recordGamerUnit(p,unit,level);
 }
 // Historical balance transfer is not a new monthly competitive earning.
 p.chips+=amounts.awarded;
 p.guestTransfer={id:data.id,missions:data.missions,gamer:data.gamer,...amounts};
 actor.transferUsed=true;
 await tx.put(GUEST_KEY,list);
 await tx.put(key,{owner:p.id,at:now});
 return transferReceipt(p);
}
export function transferReceipt(p){
 return p?.guestTransfer?{...p.guestTransfer,owner:p.id}:null;
}

// These helpers are embedded in the PLAYER page; only explicit guest keys are
// read. Never import a different account's or an unscoped legacy save.
export function readGuestTransfer(storage,randomId,missions,units){
 try{
  const idKey='zaamd.guest.transfer.v1',prior=JSON.parse(storage.getItem(idKey)||'null');
  if(prior?.used)return null;
  const result={id:prior?.id,missions:{},gamer:{}};
  const read=key=>{try{const v=JSON.parse(storage.getItem(key)||'null');return (v?.version===2||v?.version===3)&&Number.isInteger(v.cleared)&&v.cleared>=1&&v.cleared<=5?v.cleared:0}catch{return 0}};
  for(const mission of missions){const n=read('zaamd.mission.levels.v2.'+mission+'.guest');if(n)result.missions[mission]=n}
  for(const unit of units){const n=read('zaamd.gamer.levels.v3.guest.'+unit);if(n)result.gamer[unit]=n}
  if(!Object.keys(result.missions).length&&!Object.keys(result.gamer).length)return null;
  if(typeof result.id!=='string'||!/^[a-f0-9]{32}$/.test(result.id)){result.id=randomId();storage.setItem(idKey,JSON.stringify({id:result.id}))}
  return result;
 }catch{return null}
}
export function finishGuestTransfer(storage,receipt){
 try{
  const idKey='zaamd.guest.transfer.v1',prior=JSON.parse(storage.getItem(idKey)||'null');
  if(!prior||prior.used||prior.id!==receipt?.id||typeof receipt.owner!=='string'||!/^[a-f0-9]{32}$/.test(receipt.owner))return false;
  const copies=[];
  const add=(from,to,level)=>{const raw=storage.getItem(from);if(!raw)return;let v;try{v=JSON.parse(raw)}catch{return}if(level!==undefined&&v?.cleared!==level)return;copies.push([from,to,raw])};
  for(const [m,n] of Object.entries(receipt.missions||{})){
   if(!/^mission0[2-8](?:win)?$/.test(m))continue;
   add('zaamd.mission.levels.v2.'+m+'.guest','zaamd.mission.levels.v2.'+m+'.'+receipt.owner,n);
   if(m==='mission05')for(let lv=1;lv<=5;lv++)for(const k of ['zaamd-web.mission05.learning.v6','zaamd-web.mission05.similarity.v5'])add('zaamd.mission05.snapshot.v2.guest.'+lv+'.'+k,'zaamd.mission05.snapshot.v2.'+receipt.owner+'.'+lv+'.'+k);
  }
  for(const [u,n] of Object.entries(receipt.gamer||{})){if(!['KING','KNIGHT','EMPEROR'].includes(u))continue;add('zaamd.gamer.levels.v3.guest.'+u,'zaamd.gamer.levels.v3.'+receipt.owner+'.'+u,n)}
  // Leave source data intact until every destination has been saved. Never
  // overwrite an account's newer training. A failed copy remains retryable.
  for(const [,to,raw] of copies)if(storage.getItem(to)===null)storage.setItem(to,raw);
  storage.setItem(idKey,JSON.stringify({id:prior.id,used:true}));
  for(const [from,to,raw] of copies)if(storage.getItem(to)===raw&&storage.getItem(from)===raw)storage.removeItem(from);
  return true;
 }catch{return false}
}
