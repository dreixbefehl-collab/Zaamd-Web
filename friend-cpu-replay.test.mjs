import assert from 'node:assert/strict';
import {cpuEngineSource} from './friend-cpu-engine.mjs';
import {createCpuSession} from './friend-cpu.mjs';
import {PROOF_VERSION,seededRandom,verifyCpuReplay} from './friend-cpu-replay.mjs';
const E=Function('return '+cpuEngineSource)();
for(const difficulty of ['NORMAL','HARD','GAMER']){
const ticket={version:PROOF_VERSION,difficulty,seed:123};
const random=seededRandom(123),random2=seededRandom(123);
assert.deepEqual(Array.from({length:20},()=>random()),Array.from({length:20},()=>random2()));
const cpu=createCpuSession(E,seededRandom(ticket.seed),0,ticket.difficulty,true);
// The test player's decision must never advance the opponent's RNG.
const player=createCpuSession(E,seededRandom(888),0,ticket.difficulty,true);
let at=0,v=cpu.request('status',{},at),events=[[at,'request','status',{}]];
const request=(action,data)=>{at+=1;events.push([at,'request',action,data]);v=cpu.request(action,data,at);assert.equal(v.status,200)};
const step=(delta=1)=>{at+=delta;events.push([at,'step',true]);v=cpu.step(at,true)??v;assert.equal(v.status,200)};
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
assert.deepEqual(verifyCpuReplay(E,ticket,events),{verified:false,reason:'unfinished'});
assert.equal(verifyCpuReplay(E,ticket,[[0,'request','status',{token:'x'}]]).verified,false);
assert.equal(verifyCpuReplay(E,ticket,[[0,'win','NORMAL',{}]]).verified,false);
assert.equal(verifyCpuReplay(E,ticket,[[6000,'step',true]]).verified,false);
assert.deepEqual(verifyCpuReplay(E,ticket,[[3000,'request','status',{}]]),{verified:false,reason:'missing_cpu_tick'});
assert.deepEqual(verifyCpuReplay(E,ticket,[[0,'request','status',{}],[1,'request','hand',{value:'paper',round:1}],[3001,'request','status',{}]]),{verified:false,reason:'missing_cpu_tick'});
const lateA=createCpuSession(E,seededRandom(ticket.seed),0,difficulty,true);
const lateB=createCpuSession(E,seededRandom(ticket.seed),0,difficulty,true);
for(const session of [lateA,lateB])session.request('status',{},0);
const autoA=lateA.step(15000,false),autoB=lateB.step(15000,false);
assert.deepEqual(autoA,autoB,'RPS timeout must replay deterministically');
assert.ok(autoA.body.game.last);
assert.deepEqual(verifyCpuReplay(E,ticket,[[0,'request','status',{}],[15000,'step',false]]),{verified:false,reason:'unfinished'});
assert.equal(verifyCpuReplay(E,ticket,[[15000,'step',true]]).verified,false);
// Run a complete legal game; outcome is computed by replay, not reported by client.
for(let i=0;i<3000&&!v.body.game.battle.result;i++){
 const b=v.body.game.battle;
 if(b.turn===mine&&at>=b.startedAt&&at<b.deadline){
  const command=player.chooseBattle(b,at);assert.ok(command);request('battle',{command,revision:b.revision});
 }else step(700);
}
const result=v.body.game.battle.result;assert.ok(result,'game should finish');
const start=performance.now();const verified=verifyCpuReplay(E,ticket,events);const elapsedMs=performance.now()-start;
assert.deepEqual(verified,{verified:true,won:result.winner===mine,difficulty,elapsed:at});
console.log(JSON.stringify({benchmark:'cpu_replay',difficulty,wallMs:Math.round(elapsedMs),events:events.length,bytes:Buffer.byteLength(JSON.stringify(events)),winner:result.winner}));
assert.equal(verifyCpuReplay(E,ticket,[...events,[at,'step',true]]).verified,false);
const legacy=structuredClone(events);const playback=createCpuSession(E,seededRandom(ticket.seed),0,difficulty,true);let state=null,setupCount=0;
for(const e of legacy){
 if(e[1]==='request'&&['unit','side'].includes(e[2])){e[3].round=state.round;setupCount++}
 const result=e[1]==='step'?playback.step(e[0],e[2]):playback.request(e[2],e[3],e[0]);
 if(result?.body?.game)state=result.body.game;
}
assert.ok(setupCount>0);assert.deepEqual(verifyCpuReplay(E,ticket,legacy),verified,'Old actual UI payload must verify');
const malformed=structuredClone(legacy),setup=malformed.find(e=>e[1]==='request'&&['unit','side'].includes(e[2]));setup[3].round+=1;
assert.equal(verifyCpuReplay(E,ticket,malformed).reason,'invalid_input');
const forged=structuredClone(events);const move=forged.find(e=>e[2]==='battle');if(move){move[3].revision=999999;assert.equal(verifyCpuReplay(E,ticket,forged).verified,false)}
}
console.log('CPU replay prototype: deterministic full games for all difficulties and malformed proof rejection passed');
