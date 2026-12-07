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
