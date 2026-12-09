import {deleteStreak} from './fumblez/streak-service.mjs';
// ARENA prototype: immutable, bounded, private GAMER Lv.5 entry snapshot.
// No account writes, reward claims, remote calls or learning mutations.
export const ARENA_UNITS=Object.freeze(['KING','KNIGHT','EMPEROR']);
export const ARENA_EVIDENCE_LIMIT=1800; // 5 legacy bases * 300 + 4 stages * 60 + 60 recent
export function arenaEvidence(entries){
 if(!Array.isArray(entries)||entries.length>ARENA_EVIDENCE_LIMIT)throw Error('invalid_arena_evidence');
 const seen=new Set(),out=[];
 for(const pair of entries){
  if(!Array.isArray(pair)||pair.length!==2||typeof pair[0]!=='string'||!/^h:[0-9a-f]{16}$/.test(pair[0])||!Number.isInteger(pair[1])||pair[1]<1||pair[1]>4||seen.has(pair[0]))throw Error('invalid_arena_evidence');
  seen.add(pair[0]);out.push(Object.freeze([pair[0],pair[1]]));
 }
 out.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
 return Object.freeze(out);
}
export function createArenaEntry({unit,progress,verifiedCleared}={}){
 if(!ARENA_UNITS.includes(unit))throw Error('invalid_arena_unit');
 // Registered eligibility must eventually come from authenticated account data,
 // never from a remote client claiming its own level.
 if(!Number.isInteger(verifiedCleared)||verifiedCleared<4||verifiedCleared>5||progress?.status()?.unlocked!==5)throw Error('arena_level_locked');
 return Object.freeze({version:1,unit,level:5,evidence:arenaEvidence([...progress.evidence(5)])});
}
export function publicArenaEntry(entry){
 if(entry?.version!==1||entry.level!==5||!ARENA_UNITS.includes(entry.unit))throw Error('invalid_arena_entry');
 return {unit:entry.unit,level:5};
}

 // Server-side candidate validation. Caller supplies an authenticated account;
 // never trust a submitted owner ID, level-unlock claim, or battle result.
 export function verifyArenaEntry(player,input){
  if(!player?.id||input?.version!==1||input.level!==5||!ARENA_UNITS.includes(input.unit)||Object.keys(input).sort().join(',')!=='evidence,level,unit,version')throw Error('invalid_arena_entry');
  const cleared=player.gamerUnitClears?.[input.unit];
  if(!Number.isInteger(cleared)||cleared<4||cleared>5)throw Error('arena_level_locked');
  return Object.freeze({version:1,unit:input.unit,level:5,evidence:arenaEvidence(input.evidence)});
 }
 // Only fresh presence and distinct registered owners. Revalidate server unlock
 // when selecting, and copy/freeze evidence so later training cannot alter a match.
 // No storage calls or public exposure; scheduling must be serialized separately.
 export function selectArenaCpuPair(players,visits,entries,now,{previousPair=[],random=Math.random}={}){
  const candidates=[];
  for(const p of players){
   const v=visits?.[p.id],at=Number.isInteger(v)?v:v?.at;
   if(!Number.isSafeInteger(at)||at>now||now-at>=300000||p.arenaOptOut===true||now-p.lastActive>=180*86400000)continue;
   const snapshots=entries?.[p.id];if(!snapshots)continue;
   const units=[];
   for(const unit of ARENA_UNITS){try{const entry=verifyArenaEntry(p,snapshots.units?.[unit]);if(entry.unit===unit&&entry.evidence.length)units.push(entry)}catch{}}
   if(units.length)candidates.push({owner:p.id,units});
  }
  const pairs=[];
  for(let i=0;i<candidates.length;i++)for(let j=i+1;j<candidates.length;j++){
   if(candidates[i].owner===candidates[j].owner)continue;
   pairs.push([candidates[i],candidates[j]]);
  }
  if(!pairs.length)return null;
  const different=pairs.filter(pair=>!pair.every(x=>previousPair.includes(x.owner)));
  const pool=different.length?different:pairs;
  const pick=list=>{const n=Math.floor(random()*list.length);if(!Number.isInteger(n)||n<0||n>=list.length)throw Error('invalid_arena_random');return list[n]};
  const pair=pick(pool);if(pick([false,true]))pair.reverse();
  const side=x=>Object.freeze({owner:x.owner,entry:pick(x.units)});
  return Object.freeze({white:side(pair[0]),black:side(pair[1])});
 }

 // Authenticated, per-owner storage. Each unit has its own bounded record.
 // These records never overwrite local learning or normal account progress.
 export const arenaEntryConsentKey=id=>'arena-cpu-consent-v1:'+id;
 export const arenaEntryUnitKey=(id,unit)=>'arena-cpu-entry-v1:'+id+':'+unit;
 export async function arenaEntryRequest(tx,player,input,now){
  const fail=error=>({status:409,body:{error}});
  if(!player?.id)return {status:403,body:{error:'forbidden'}};
  const keys=Object.keys(input??{}).sort().join(','),mode=input?.mode;
  if(!['read','enable','disable','publish'].includes(mode)||keys!==(mode==='publish'?'action,entry,mode,owner':'action,mode,owner')||input.owner!==player.id)return {status:400,body:{error:'invalid_input'}};
  // Lv5 eligibility is automatic; old toggle records are retained only for account deletion.
  const enabled=true;
  if(mode==='read'){
   const units=[];for(const unit of ARENA_UNITS){const saved=await tx.get(arenaEntryUnitKey(player.id,unit));if(saved)try{const entry=verifyArenaEntry(player,saved.entry);if(entry.unit===unit&&entry.evidence.length)units.push(unit)}catch{}}
   return {status:200,body:{enabled,units}};
  }
  if(mode==='enable'||mode==='disable'){
   // Stale clients may still call these modes; never change automatic eligibility.
   return {status:200,body:{enabled:true,automatic:true}};
  }
  let entry;try{entry=verifyArenaEntry(player,input.entry)}catch(e){return fail(e.message)}
  const key=arenaEntryUnitKey(player.id,entry.unit),previous=await tx.get(key);
  // A blank device cannot replace a trained snapshot. A missing record is not
  // synthesized from the server's clear count. Actual evidence is client-origin.
  if(!entry.evidence.length)return fail('arena_evidence_missing');
  const changed=JSON.stringify(previous?.entry)!==JSON.stringify(entry);
  if(changed){
   if(previous&&now-previous.updatedAt<60000)return {status:429,body:{error:'arena_sync_cooldown'}};
   await tx.put(key,{entry,updatedAt:now});
  }
  return {status:200,body:{enabled:true,unit:entry.unit,level:5,changed}};
 }

// Delete private saved entry data when its owning account is removed. A match
// already in progress has a separate frozen snapshot until terminal settlement.
export async function deleteArenaEntries(tx,id){
 await tx.delete(arenaEntryConsentKey(id));
 await tx.delete('fumblez-entry-v1:'+id);
 await deleteStreak(tx,id);
 for(const unit of ARENA_UNITS)await tx.delete(arenaEntryUnitKey(id,unit));
}
