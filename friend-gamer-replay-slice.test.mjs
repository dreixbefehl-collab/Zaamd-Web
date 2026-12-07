import assert from 'node:assert/strict';
import * as battle from './friend-battle.mjs';
import * as room from './friend-room.mjs';
import {cpuEngineSource} from './friend-cpu-engine.mjs';
import {cpuSessionSource} from './friend-cpu-browser-source.mjs';
import {createCpuSession} from './friend-cpu.mjs';
import {seededRandom,verifyCpuReplay} from './friend-cpu-replay.mjs';
import {verifyGamerReplaySlice} from './friend-gamer-replay-slice.mjs';
import {gamerSafeFocus} from './friend-cpu-safefocus.mjs';
const E={...battle,...room},browserE=Function('return '+cpuEngineSource)(),browserSession=Function('return '+cpuSessionSource)();
const ticket={version:2,difficulty:'GAMER',seed:123};
// Reduced budget keeps proof unit tests fast; full budget measured separately.
const budget=Number(process.env.BUDGET||12000);
const gamerPolicy=b=>gamerSafeFocus(E,b,{budget}).move;
const browserPolicy=b=>gamerSafeFocus(browserE,b,{budget}).move;
const cpu=browserSession(browserE,seededRandom(ticket.seed),0,ticket.difficulty,true,null,{gamerPolicy:browserPolicy});
const player=createCpuSession(E,seededRandom(888),0,'GAMER',true);
let at=0,v=cpu.request('status',{},at),events=[[at,'request','status',{}]];
const request=(action,data)=>{at+=1;events.push([at,'request',action,data]);v=cpu.request(action,data,at);assert.equal(v.status,200)};
const asynchronous=process.env.ASYNC_THINK==='1';
const step=(delta=1)=>{at+=delta;const pos=asynchronous?cpu.gamerPending(at):null;if(pos&&pos.deadline-at>13000){events.push([at,'think']);at+=12000}events.push([at,'step',true]);v=cpu.step(at,true)??v;assert.equal(v.status,200)};
for(let i=0;i<20&&v.body.game.phase==='rps';i++){request('hand',{value:'paper',round:v.body.game.round});step()}
assert.notEqual(v.body.game.phase,'rps');
let g=v.body.game;
if(g.phase==='unit_winner'&&g.winner==='host')request('unit',{value:'KING'});
else if(g.phase==='unit_winner')step();
g=v.body.game;
if(g.phase==='unit_loser'&&g.winner==='guest')request('unit',{value:'KING'});
else if(g.phase==='unit_loser')step();
g=v.body.game;
if(g.winner==='host')request('side',{value:'black'});else step();
g=v.body.game;
const mine=g.white==='host'?'white':'black';
for(let i=0;i<2&&v.body.game.phase==='placement';i++){
 g=v.body.game;
 if(g.placing!==mine){step();continue}
 const slots=mine==='white'?[27,31,32,33]:[7,1,2,3];
 for(const index of slots){const value=v.body.game.pool[0];request('place',{side:mine,index,value});}
 request('confirm',{side:mine});
}
assert.equal(v.body.game.phase,'battle');

// Run a complete legal game; outcome is computed by replay, not reported by client.
for(let i=0;i<3000&&!v.body.game.battle.result;i++){
 const b=v.body.game.battle;
 if(b.turn===mine&&at>=b.startedAt&&at<b.deadline){
  const command=player.chooseBattle(b,at);assert.ok(command);request('battle',{command,revision:b.revision});
 }else step(700);
}
const result=v.body.game.battle.result;assert.ok(result,'game should finish');

const expected={verified:true,won:result.winner===mine,difficulty:'GAMER',elapsed:at};
function replay(list,max=500){
 let cp=null,slices=0,peak=0,searches=0;
 for(let i=0;i<list.length;i++){
  const start=performance.now(),v=verifyGamerReplaySlice(E,ticket,list,cp,{gamerPolicy,eventsPerSlice:max});
  peak=Math.max(peak,performance.now()-start);slices++;
  if(!v.pending){console.log(JSON.stringify({slices,peakMs:peak,searches,verdict:v}));return v}
  assert.ok(v.searches<=1);searches+=v.searches;
  assert.ok(v.checkpoint.next>(cp?.next??0));
  cp=JSON.parse(JSON.stringify(v.checkpoint));
 }
 throw Error('non-terminating replay');
}
assert.deepEqual(replay(events,500),expected);
if(asynchronous){
 const i=events.findIndex(e=>e[1]==='think');assert.ok(i>=0);const head=events.slice(0,i+1),t=head.at(-1)[0];
 // Explicitly persist a checkpoint immediately after the first think marker.
 const first=verifyGamerReplaySlice(E,ticket,events,null,{gamerPolicy,eventsPerSlice:i+1});
 assert.equal(first.pending,true);assert.equal(first.checkpoint.thinking.at,t);
 assert.equal(first.checkpoint.next,i+1);
 const bad=list=>verifyGamerReplaySlice(E,ticket,list,first.checkpoint,{gamerPolicy});
 assert.equal(bad([...head,[t+12000,'request','status',{}]]).reason,'missing_cpu_tick');
 assert.equal(bad([...head,[t+1,'think']]).reason,'missing_cpu_tick');
 assert.equal(bad([...head,[first.checkpoint.thinking.deadline,'step',true]]).reason,'missing_cpu_tick');
 assert.equal(replay([...head.slice(0,-1),[t+12000,'step',true]]).reason,'missing_cpu_tick');
 console.log('Asynchronous think marker: delayed valid CPU step, durable boundary, no intervening requests, repeated start or deadline exploit');
}
assert.equal(verifyCpuReplay(E,ticket,events).verified,false,'old protocol must not accept new proof');
if(budget===12000){
assert.equal(replay([...events,[at,'step',true]]).verified,false);
const forged=structuredClone(events);forged.find(e=>e[2]==='battle')[3].revision=999999;
assert.equal(replay(forged,7).verified,false);
assert.equal(replay([[0,'request','status',{token:'x'}]]).verified,false);
console.log('Resumable replay: generated browser session agrees with server, persistent JSON boundaries, invalid event and forged action rejection');
}else console.log('Full 120k budget: one complete legal browser-to-server replay verified; adversarial replay regressions run at 12k to avoid repeated long full-match computation');

if(budget===12000){
 const {createGamerProofJob}=await import('./friend-gamer-proof-job.mjs');
 const db=new Map(),store={async get(k){return structuredClone(db.get(k))},async put(k,v){db.set(k,structuredClone(v))},async transaction(fn){const copy=new Map(db);await fn({put:async(k,v)=>copy.set(k,structuredClone(v))});db.clear();for(const [k,v] of copy)db.set(k,v)}};
 const proofTicket={...ticket,id:'a'.repeat(32),expiresAt:900000};
 let now=1000,calls=0;
 const makeJob=()=>createGamerProofJob(store,E,b=>{calls++;return gamerPolicy(b)},()=>now);
 let job=makeJob();
 assert.deepEqual(await job.start(proofTicket,events),{pending:true,processed:0,slices:0});
 assert.equal((await job.start(proofTicket,[...events,[at,'step',true]])).error,'proof_conflict');
 assert.equal((await job.advance({...proofTicket,seed:124})).error,'invalid_ticket');
 let status=await job.advance(proofTicket);
 assert.ok(status.pending);assert.ok(status.processed>0);
 const checkpointStatus=structuredClone(status);
 job=makeJob();assert.deepEqual(await job.inspect(proofTicket),checkpointStatus);
 assert.deepEqual(await job.start(proofTicket,events),checkpointStatus);
 while(status.pending){status=await job.advance(proofTicket);job=makeJob()}
 assert.deepEqual(status,{done:true,verdict:expected});
 const count=calls;assert.deepEqual(await job.advance(proofTicket),status);assert.equal(calls,count);
 now=proofTicket.expiresAt;assert.equal((await job.inspect(proofTicket)).error,'invalid_ticket');
 console.log('Server-only stored proof: immutable inputs, cold restart, idempotent verdict, wrong identity and expiration passed');
}
