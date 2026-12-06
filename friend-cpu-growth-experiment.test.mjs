import assert from 'node:assert/strict';
import {createCpuSession} from './friend-cpu.mjs';
import {cpuSessionSource} from './friend-cpu-browser-source.mjs';
import {seededRandom,PROOF_VERSION} from './friend-cpu-replay.mjs';
import {newBattle} from './friend-battle.mjs';
import {engine,playCpuFixture} from './friend-cpu-fixture.test.mjs';
const browser=Function('return '+cpuSessionSource)();
assert.equal(cpuSessionSource,createCpuSession.toString());
const layouts=[
 [[0,'core_2','black'],[4,'core_2','black'],[30,'core_2','white'],[34,'core_2','white'],[9,'cannon','white'],[12,'general','black']],
 [[0,'core_2','black'],[4,'core_2','black'],[30,'core_2','white'],[25,'soldier','white'],[31,'guard','white'],[20,'cannon','black']],
 [[0,'core_2','black'],[4,'core_2','black'],[30,'core_2','white'],[34,'core_2','white'],[22,'fighter','white'],[25,'guard','white'],[17,'soldier','black'],[12,'cannon','black']]
];
const mode=process.env.GROWTH_CASE||'tactical';
if(mode==='tactical')for(let level=1;level<=5;level++){
 const stats=[];
 for(let i=0;i<layouts.length;i++){
  const board=Array(35).fill(null);for(const [idx,k,side] of layouts[i])board[idx]={k,side};
  const state=newBattle(board,{white:i===0?'EMPEROR':'KING',black:i===0?'KNIGHT':'EMPEROR'},0);
  if(i===0){state.cells[9][0].lv=3;state.score.white=1.5}
  if(i===1){state.cells[20][0].lv=3;state.score.black=1.5}
  if(i===2)state.cells[22][0].lv=3;
  const a=createCpuSession(engine,seededRandom(123),0,'GAMER',true,null,{level});
  const b=browser(engine,seededRandom(123),0,'GAMER',true,null,{level});
  const start=performance.now(),move=a.chooseBattle(state,1),wallMs=Math.round(performance.now()-start);
  assert.deepEqual(move,b.chooseBattle(state,1));assert.deepEqual(a.growthStats(),b.growthStats());
  assert.ok(engine.legal(state).some(x=>JSON.stringify(x)===JSON.stringify(move)));
  const report=a.growthStats();assert.ok(report.work<=report.cap);assert.ok(report.completedDepth>=1&&report.completedDepth<=level);
  if(i===0)assert.equal(engine.applyBattle(state,'white',move,1,0).state.result?.winner,'white');
  stats.push({position:i,...report,wallMs});
 }
 console.log(JSON.stringify({level,stats}));
}
// Real matches against the current HARD policy, without changing production
// policy or reward verification until the bounded-search cost is measured.
if(mode!=='tactical')for(const level of [Number(mode.split(':')[0])]){
 const factory=(...args)=>createCpuSession(...args,null,level?{level}:null);
 let wins=0,draws=0,totalMs=0,maxMs=0,maxBytes=0,count=0;
 for(const [playerUnit,selectedCpuUnit] of [['KING','KNIGHT'],['KNIGHT','EMPEROR'],['EMPEROR','KING']])for(const playerSide of ['white','black']){
  if(mode.includes(':')&&mode!==[level,selectedCpuUnit,playerSide].join(':'))continue;
  const t=performance.now();
  const r=playCpuFixture({version:PROOF_VERSION,seed:123,difficulty:'GAMER'},{playerSide,playerUnit,selectedCpuUnit,cpuFactory:factory,verify:false});
  const wallMs=Math.round(performance.now()-t),bytes=Buffer.byteLength(JSON.stringify(r.events));
  draws+=Number(r.stats.reason==='平行線');wins+=Number(!r.verdict.won&&r.stats.reason!=='平行線');count++;totalMs+=wallMs;maxMs=Math.max(maxMs,wallMs);maxBytes=Math.max(maxBytes,bytes);
  console.log(JSON.stringify({level,playerSide,cpuWon:!r.verdict.won,wallMs,bytes,stats:r.stats}));
 }
 console.log(JSON.stringify({summary:true,level,wins,draws,count,totalMs,maxMs,maxBytes}));
}
console.log('Experimental Gamer search deterministic legal actions and bounded work passed');
