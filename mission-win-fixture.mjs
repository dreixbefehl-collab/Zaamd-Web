// Test-only search for a real, legal MISSION 05 win from its normal opening.
// Snapshot/restore exists ONLY in this temporary test module to reduce search cost.
// The final input log is independently verified by the untouched production replay.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {verifyMissionReplay} from './mission02-replay.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const dataModule=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const exact=(s,a,b)=>{assert.equal(s.split(a).length,2,a);return s.replace(a,()=>b)};
export async function findMission05Win(){
 const source=exact(read('./mission05-replay.generated.mjs'),',cpuAct,board,actions};',',cpuAct,board,actions,'+
  'testSnapshot:()=>({battle:tacticalSnapshot(),phase,turn,round,sel,mode,reviveChoice,replayWinner}),'+
  'testRestore:s=>{tacticalRestore(s.battle);({phase,turn,round,sel,mode,reviveChoice,replayWinner}=s);render()},'+
  'testOptions:()=>tacticalReplies(),'+
  'testScore:()=>{if(!alliesAlive())return -100000;if(bossesRemaining()===0)return 100000;const m=tacticalMap(),k=knightIndex(),dist=i=>Math.abs(i%5-k%5)+Math.abs(Math.floor(i/5)-Math.floor(k/5)),d=Math.min(12,...m.black.map(x=>dist(x.i))),threat=m.black.filter(x=>x.range.has(k)).length,cannon=m.black.find(x=>x.p.k==="cannon"),white=cells.flat().filter(p=>p.side==="white"),black=cells.flat().filter(p=>p.side==="black");return -1000*threat+12*d+5*(cannon?dist(cannon.i):12)+7*(white.length-black.length)+3*stock.white+2*(top(k)?.lv||0)+Number(cells[k].length===2)*8},'+
  'testPreview:m=>{const before=tacticalSnapshot();try{tacticalApply(m);return !alliesAlive()?-100000:bossesRemaining()===0?100000:(()=>{const map=tacticalMap(),k=knightIndex(),dist=i=>Math.abs(i%5-k%5)+Math.abs(Math.floor(i/5)-Math.floor(k/5));return -1000*map.black.filter(x=>x.range.has(k)).length+12*Math.min(12,...map.black.map(x=>dist(x.i)))+5*Math.min(12,...map.black.filter(x=>x.p.k==="cannon").map(x=>dist(x.i)))+7*(cells.flat().filter(p=>p.side==="white").length-cells.flat().filter(p=>p.side==="black").length)+3*stock.white+Number(cells[k].length===2)*8})()}finally{tacticalRestore(before)}}};');
 let runtime=read('./mission02-replay.mjs');
 runtime=runtime.replace(/from '(\.\/[^']+)'/g,(all,path)=>'from '+JSON.stringify(path==='./mission05-replay.generated.mjs'?dataModule(source):new URL(path,import.meta.url).href));
 runtime=exact(runtime,'return {state,input,actions:()=>game.actions.children.map(e=>({text:e.textContent,disabled:e.disabled})),work:()=>work};','return {state,input,actions:()=>game.actions.children.map(e=>({text:e.textContent,disabled:e.disabled})),snapshot:game.testSnapshot,restore:s=>{work=0;game.testRestore(s)},options:game.testOptions,score:game.testScore,preview:game.testPreview};');
 const {createMissionReplay}=await import(dataModule(runtime));
 const g=createMissionReplay('mission05'),started=performance.now();
 let beam=[{snapshot:g.snapshot(),events:[],score:g.score()}],nodes=0;
 function apply(m){
  const log=[],click=(kind,i)=>{if(!g.input([kind,i]))throw Error('invalid generated click');log.push([kind,i])};
  const action=text=>{const i=g.actions().findIndex(a=>!a.disabled&&(typeof text==='string'?a.text===text:text.test(a.text)));if(i<0)throw Error('missing action '+text);click('action',i)};
  if(m.kind==='deploy'){action(/^兵投入 /);click('board',m.j);return log}
  click('board',m.i);
  if(m.kind==='transform'){action('変形 '+m.form);return log}
  if(m.kind==='destroy'){action('制圧破壊');return log}
  click('board',m.j);
  if(m.kind!=='move')action({merge:'合流',melee:'格闘',shoot:'射撃',suppress:'制圧'}[m.kind]);
  return log;
 }
 const finish=events=>{
  const start=performance.now(),verdict=verifyMissionReplay('mission05',events),replayMs=performance.now()-start;
  assert.deepEqual(verdict,{verified:true,mission:'mission05',version:1,won:true});
  console.log(JSON.stringify({test:'real_mission05_win',events,inputs:events.length,proofBytes:Buffer.byteLength(JSON.stringify(events)),replayMs:Math.round(replayMs),searchMs:Math.round(performance.now()-started),nodes}));
  return events;
 };
 for(let round=1;round<=10;round++){
  const next=[],seen=new Set();
  for(const parent of beam){
   g.restore(parent.snapshot);
   const candidates=g.options().filter(m=>['move','merge','melee','shoot','suppress','transform','destroy','deploy'].includes(m.kind)).map(m=>({m,score:g.preview(m)})).sort((a,b)=>b.score-a.score);
   for(const {m} of candidates.slice(0,12)){
    g.restore(parent.snapshot);let inputs;try{inputs=apply(m)}catch{continue}
    nodes++;
    const s=g.state(),events=parent.events.concat(inputs);
    if(s.winner==='white')return finish(events);
    if(s.phase!=='play'||s.turn!=='white'||s.round!==round+1)continue;
    const snapshot=g.snapshot(),key=JSON.stringify(snapshot);
    if(seen.has(key))continue;seen.add(key);
    next.push({snapshot,events,score:g.score()});
   }
  }
  beam=next.sort((a,b)=>b.score-a.score).slice(0,3);
  if(!beam.length)throw Error('No surviving legal line at round '+round);
 }
 throw Error('No mission05 victory found in bounded search');
}
