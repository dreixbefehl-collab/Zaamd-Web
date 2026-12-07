import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {createCpuWatch,ARENA_NAME,ARENA_TAGLINE} from './arena-watch.mjs';
import {gamerWorkerSource} from './friend-gamer-worker-source.mjs';
import {legal} from './friend-battle.mjs';
const units=['KING','KNIGHT','EMPEROR'];
const cfg=(unit,difficulty='NORMAL',level=1,evidence=[])=>({unit,difficulty,level,evidence});
test('all nine unit pairings use the normal board, two cores, four soldiers, four majors on each side',()=>{
 for(const w of units)for(const b of units){
  const match=createCpuWatch({white:cfg(w),black:cfg(b),seed:42});
  const s=match.view();assert.deepEqual(s.units,{white:w,black:b});assert.equal(s.turn,'white');assert.equal(s.cells.length,35);
  for(const side of ['white','black']){
   const p=s.cells.flat().filter(p=>p.side===side);assert.equal(p.length,10);assert.equal(p.filter(p=>p.k==='core_2').length,2);assert.equal(p.filter(p=>p.k==='soldier').length,4);
  }
  s.cells.length=0;assert.equal(match.view().cells.length,35);
 }
 assert.equal(ARENA_NAME,'EXPECT Z ARENA');assert.equal(ARENA_TAGLINE,'勝敗を予想しろ！');
});
test('two actual NORMAL/HARD policies play to official termination using legal moves only',async()=>{
 for(const [white,black] of [[cfg('KING'),cfg('KNIGHT','HARD')],[cfg('EMPEROR','HARD'),cfg('KING')]]){
  const m=createCpuWatch({white,black,seed:123});
  let state=m.view();
  for(let i=0;i<60&&!state.result;i++){
   const before=state;state=await m.step();
   assert.equal(state.revision,before.revision+1);
   const {side,revision,...command}=state.lastAction;
   assert.equal(side,before.turn);assert.equal(revision,state.revision);
   assert.ok(legal(before).some(x=>JSON.stringify(x)===JSON.stringify(command)));
  }
  assert.ok(state.result);assert.deepEqual(await m.step(),state);
 }
});
test('existing real GAMER worker runs independently for both sides with their own evidence',async()=>{
 const messages=[];const self={postMessage:m=>messages.push(m)};vm.runInNewContext(gamerWorkerSource,{self});
 const calls=[];
 const search=async(position,options)=>{
  calls.push(structuredClone(options));self.onmessage({data:{id:calls.length,position,level:options.level,evidence:options.evidence,variety:false}});
  const reply=messages.pop();assert.equal(reply.error,undefined);return reply.result.move;
 };
 const whiteEvidence=[['h:0000000000000001',1]],blackEvidence=[['h:0000000000000002',2]];
 const m=createCpuWatch({white:cfg('KING','GAMER',1,whiteEvidence),black:cfg('EMPEROR','GAMER',1,blackEvidence),seed:9,search});
 whiteEvidence[0][1]=4;
 await m.step();const s=await m.step();assert.equal(s.revision,2);
 assert.deepEqual(calls,[{level:1,evidence:[['h:0000000000000001',1]],side:'white'},{level:1,evidence:blackEvidence,side:'black'}]);
});
test('pending search cannot mutate cancelled match or overlap; illegal moves rejected',async()=>{
 let finish;const m=createCpuWatch({white:cfg('KING','GAMER',5),black:cfg('KNIGHT'),search:()=>new Promise(r=>finish=r)});
 const s=m.view(),pending=m.step();await assert.rejects(m.step(),/watch_busy/);m.cancel();finish(legal(s)[0]);assert.deepEqual(await pending,s);assert.deepEqual(await m.step(),s);
 const bad=createCpuWatch({white:cfg('KING','GAMER',5),black:cfg('KNIGHT'),search:async()=>({kind:'resign'})});
 await assert.rejects(bad.step(),/invalid_watch_move/);assert.equal(bad.view().revision,0);
});

test('server Lv5 adapter matches exact browser search and measures legal moves without weakening the level',async()=>{
 const {chooseArenaGamerMove}=await import('./arena-gamer-search.mjs');
 const {gamerSearchSource}=await import('./friend-gamer-worker-source.mjs');
 const {readFileSync}=await import('node:fs');
 const {createCpuWatch}=await import('./arena-watch.mjs');
 const {legal}=await import('./friend-battle.mjs');
 const {performance}=await import('node:perf_hooks');
 const {runInNewContext}=await import('node:vm');
 const source=readFileSync(new URL('./arena-gamer-search.mjs',import.meta.url),'utf8');
 assert.ok(source.includes(gamerSearchSource),'server and browser search must remain identical');
 const messages=[],self={postMessage:m=>messages.push(m)};
 runInNewContext(gamerWorkerSource,{self});
 const samples=[];
 for(const [white,black] of [['KING','KNIGHT'],['KNIGHT','EMPEROR'],['EMPEROR','KING']]){
  const match=createCpuWatch({white:cfg(white),black:cfg(black),seed:23});
  const position=match.view(),entry={version:1,unit:white,level:5,evidence:[]},before=JSON.stringify(position);
  const t=performance.now(),cpu=process.cpuUsage(),result=chooseArenaGamerMove(position,entry),used=process.cpuUsage(cpu);
  samples.push({white,black,wallMs:Math.round(performance.now()-t),cpuMs:Math.round((used.user+used.system)/1000),nodes:result.nodes,depth:result.completedDepth});
  assert.ok(legal(position).some(m=>JSON.stringify(m)===JSON.stringify(result.move)));
  assert.equal(JSON.stringify(position),before);
  assert.throws(()=>chooseArenaGamerMove(position,{...entry,level:4}),/invalid_arena_search/);
  assert.throws(()=>chooseArenaGamerMove(position,{...entry,unit:black}),/invalid_arena_search/);
  if(samples.length===1){self.onmessage({data:{id:1,position,level:5,evidence:entry.evidence,variety:false}});const reply=messages.pop();assert.equal(reply.error,undefined);assert.deepEqual(result,JSON.parse(JSON.stringify(reply.result)));}
 }
 console.log('ARENA_LV5_BENCH '+JSON.stringify(samples));
});
