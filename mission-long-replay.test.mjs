// Stress actual legal turn sequences, including long final missions.
// No injected game state: only ordinary board/action clicks from normal setup.
// Test-only adapter reads legal candidates to avoid wasting CPU on illegal taps.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {createMissionReplay,verifyMissionReplay,MISSION_MAX_RANGE_WORK,MISSION02_MAX_INPUTS} from './mission02-replay.mjs';
const ids=['mission02','mission03','mission04','mission05','mission06','mission07','mission08','mission08win'];
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const data=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const exact=(s,a,b)=>{assert.equal(s.split(a).length,2,a);return s.replace(a,()=>b)};
let source=read('./mission02-replay.mjs');
source=source.replace(/from '(\.\/[^']+)'/g,(_,p)=>{
 const s=read(p);
 const extended=exact(s,',cpuAct,board,actions};',',cpuAct,board,actions,testOptions:()=>tacticalReplies()};');
 return 'from '+JSON.stringify(data(extended));
});
source=exact(source,'work:()=>work};','work:()=>work,options:()=>{const saved=work;try{return game.testOptions()}finally{work=saved}}};');
source=exact(source,'export const MISSION_MAX_RANGE_WORK=2000000;','export const MISSION_MAX_RANGE_WORK=8000000;');
const {createMissionReplay:instrumented}=await import(data(source));
let failures=0;
for(const id of ids){try{
 const g=instrumented(id),events=[],start=performance.now(),cpu=process.cpuUsage();
 const click=(kind,i)=>{assert.ok(g.input([kind,i]),id+' invalid '+kind+' '+i);events.push([kind,i])};
 const action=name=>{const i=g.actions().findIndex(x=>!x.disabled&&(typeof name==='string'?x.text===name:name.test(x.text)));if(i<0)throw Error(id+' missing action '+name);click('action',i)};
 if(g.state().phase==='placement'){
  for(const [k,i] of [27,31,32,33].entries()){click('action',k);click('board',i)}action('配置完了');
 }
 let turns=0;
 // Play up to 25 completed turns, prioritizing legal captures and deployments
 // so the expensive mixed-piece CPU paths are exercised, not just empty taps.
 while(g.state().phase==='play'&&turns<25&&events.length<230){
  const before=g.state();
  const order=['shoot','melee','destroy','suppress','merge','deploy','move','transform'];
  const options=g.options().filter(m=>order.includes(m.kind));
  if(!options.length)break;
  options.sort((a,b)=>order.indexOf(a.kind)-order.indexOf(b.kind));
  const m=options[0];
  if(m.kind==='deploy'){action(/^兵投入 /);click('board',m.j)}
  else{
   click('board',m.i);
   if(m.kind==='transform')action('変形 '+m.form);
   else if(m.kind==='destroy')action('制圧破壊');
   else{click('board',m.j);if(m.kind!=='move')action({shoot:'射撃',melee:'格闘',suppress:'制圧',merge:'合流'}[m.kind])}
  }
  const after=g.state();
  assert.ok(after.phase==='end'||after.round!==before.round,id+' expected completed turn');
  turns++;
 }
 const final=g.state();
 if(final.phase==='play')action('投了');
 const proof=verifyMissionReplay(id,events);
 if(proof.verified)assert.equal(proof.won,g.state().winner==='white',id);
 else assert.equal(proof.reason,'work_limit',id+' '+JSON.stringify(proof));
 assert.ok(events.length<=MISSION02_MAX_INPUTS);
 // Instrumentation reads legal options, so measure the exact submitted proof
 // again with the ordinary verifier engine, excluding test-side enumeration.
 const replay=instrumented(id),t=performance.now(),c=process.cpuUsage();
 for(const e of events)assert.ok(replay.input(e));
 assert.deepEqual(replay.state(),g.state());
 const usage=process.cpuUsage(c);
 console.log(JSON.stringify({test:'mission_long_replay',mission:id,turns,inputs:events.length,winner:replay.state().winner,work:replay.work(),ceiling:MISSION_MAX_RANGE_WORK,proofBytes:Buffer.byteLength(JSON.stringify(events)),wallMs:Math.round(performance.now()-t),cpuMs:Math.round((usage.user+usage.system)/1000),testMs:Math.round(performance.now()-start)}));
 if(!proof.verified||replay.work()>=MISSION_MAX_RANGE_WORK){failures++;console.error(JSON.stringify({mission:id,reason:'production_work_limit',actualWork:replay.work(),limit:MISSION_MAX_RANGE_WORK}));}
}catch(e){failures++;console.error(JSON.stringify({mission:id,name:e?.name,message:e?.message}));}}
assert.equal(failures,0,'All sampled long replays must fit the production ceiling');
