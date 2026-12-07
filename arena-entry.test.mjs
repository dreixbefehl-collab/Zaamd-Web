import test from 'node:test';
import assert from 'node:assert/strict';
import {createLevelProgress,levelEvidenceKey} from './level-progress.mjs';
import {createArenaEntry,publicArenaEntry,arenaEvidence,ARENA_EVIDENCE_LIMIT,verifyArenaEntry,selectArenaCpuPair,arenaEntryRequest,arenaEntryUnitKey,arenaEntryConsentKey} from './arena-entry.mjs';
test('GAMER snapshots preserve actual per-unit evidence, without any learning writes',()=>{
 const memory=new Map();const storage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)};
 const king=createLevelProgress(storage,'zaamd.gamer.levels.v3.example.KING');
 const knight=createLevelProgress(storage,'zaamd.gamer.levels.v3.example.KNIGHT');
 for(let n=1;n<=4;n++)king.win(n,['king-stage-'+n]);
 king.win(5,['old-lv5']);
 const before=JSON.stringify([...memory]);
 const entry=createArenaEntry({unit:'KING',progress:king,verifiedCleared:5});
 assert.equal(JSON.stringify([...memory]),before);
 assert.equal(entry.evidence.length,5);
 assert.deepEqual(publicArenaEntry(entry),{unit:'KING',level:5});
 assert.throws(()=>entry.evidence.push(['h:0000000000000000',1]),TypeError);
 assert.throws(()=>createArenaEntry({unit:'KNIGHT',progress:knight,verifiedCleared:5}),/locked/);
 assert.throws(()=>createArenaEntry({unit:'KING',progress:king,verifiedCleared:3}),/locked/);
 king.win(5,['new-lv5']);
 assert.equal(entry.evidence.length,5);
 assert.equal(createArenaEntry({unit:'KING',progress:king,verifiedCleared:5}).evidence.length,6);
 assert.ok(entry.evidence.some(x=>x[0]===levelEvidenceKey('old-lv5')));
 assert.ok(!entry.evidence.some(x=>x[0]===levelEvidenceKey('new-lv5')));
});
test('Lv5 unlocked after Lv4, even before first Lv5 defeat',()=>{
 const p=createLevelProgress(null,'test');p.syncCleared(4);
 assert.equal(createArenaEntry({unit:'EMPEROR',progress:p,verifiedCleared:4}).level,5);
});
test('reject malformed, duplicate or oversize evidence; copy and order deterministically',()=>{
 const a=['h:0000000000000002',3],b=['h:0000000000000001',1];
 const copy=arenaEvidence([a,b]);a[1]=4;
 assert.deepEqual(copy,[b,['h:0000000000000002',3]]);
 for(const bad of [[['raw',1]],[[b[0],5]],[b,b],Array(ARENA_EVIDENCE_LIMIT+1).fill(b)])assert.throws(()=>arenaEvidence(bad),/invalid_arena_evidence/);
});

test('official CPU pairing accepts only server-unlocked per-unit GAMER Lv5 and online distinct owners',()=>{
 const now=1000000,e={version:1,unit:'KING',level:5,evidence:[['h:0000000000000001',2]]};
 const player=(id,cleared,extra={})=>({id,lastActive:now,gamerUnitClears:{KING:cleared},...extra});
 const a=player('a',4),b=player('b',5),locked=player('locked',3),offline=player('offline',5),opt=player('opt',5,{arenaOptOut:true}),wrong=player('wrong',5);
 const people=[a,b,locked,offline,opt,wrong],visits=Object.fromEntries(people.map(p=>[p.id,{at:now}]));visits.offline.at=now-300000;
 const entries=Object.fromEntries(people.map(p=>[p.id,{units:{KING:structuredClone(e)}}]));entries.a.enabled=false;entries.wrong.units.KING.level=4;
 assert.throws(()=>verifyArenaEntry(locked,e),/locked/);
 assert.throws(()=>verifyArenaEntry(a,{...e,level:4}),/invalid/);
 assert.throws(()=>verifyArenaEntry(a,{...e,unit:'KNIGHT'}),/locked/);
 assert.throws(()=>verifyArenaEntry(a,{...e,owner:'b'}),/invalid/);
 const pair=selectArenaCpuPair(people,visits,entries,now,{random:()=>0});
 assert.deepEqual([pair.white.owner,pair.black.owner],['a','b']);
 assert.equal(pair.white.entry.level,5);assert.equal(pair.black.entry.level,5);
 entries.a.units.KING.evidence[0][1]=4;assert.equal(pair.white.entry.evidence[0][1],2);
 assert.equal(selectArenaCpuPair([a,locked,offline,opt,wrong],visits,entries,now),null);
 const c=player('c',4);visits.c={at:now};entries.c={units:{KING:structuredClone(e)}};
 const next=selectArenaCpuPair([a,b,c],visits,entries,now,{previousPair:['a','b'],random:()=>0});
 assert.deepEqual([next.white.owner,next.black.owner],['a','c']);
});

test('automatic CPU publication requires authenticated owner, actual Lv5 unlock and nonempty evidence',async()=>{
 const m=new Map(),tx={get:async k=>m.get(k),put:async(k,v)=>m.set(k,structuredClone(v))},now=1000000;
 const player={id:'a',gamerUnitClears:{KING:4,KNIGHT:3}};
 const req=(mode,extra={},at=now)=>arenaEntryRequest(tx,player,{action:'cpu-entry',mode,owner:'a',...extra},at);
 const entry={version:1,unit:'KING',level:5,evidence:[['h:0000000000000001',2]]};
 assert.deepEqual((await req('read')).body,{enabled:true,units:[]});
 assert.equal((await req('publish',{entry})).body.changed,true);
 m.set(arenaEntryConsentKey('a'),{enabled:false});
 assert.equal((await req('enable',{owner:'b'})).status,400);
 assert.equal((await req('enable')).body.enabled,true);
 assert.equal((await req('publish',{entry:{...entry,unit:'KNIGHT'}})).body.error,'arena_level_locked');
 assert.equal((await req('publish',{entry:{...entry,level:4}})).body.error,'invalid_arena_entry');
 assert.equal((await req('publish',{entry})).body.changed,false);
 assert.equal((await req('publish',{entry})).body.changed,false);
 assert.equal((await req('publish',{entry:{...entry,evidence:[]}},now+60000)).body.error,'arena_evidence_missing');
 const changed={...entry,evidence:[['h:0000000000000001',3]]};
 assert.equal((await req('publish',{entry:changed},now+1)).status,429);
 assert.equal((await req('publish',{entry:changed},now+60000)).body.changed,true);
 assert.deepEqual((await req('read')).body,{enabled:true,units:['KING']});
 assert.deepEqual((await req('disable')).body,{enabled:true,automatic:true});
 assert.equal((await req('publish',{entry:changed},now+60000)).body.changed,false);
 assert.deepEqual(m.get(arenaEntryUnitKey('a','KING')).entry,changed);
 assert.deepEqual((await arenaEntryRequest(tx,{id:'b'}, {action:'cpu-entry',mode:'read',owner:'b'},now)).body,{enabled:true,units:[]});
});
