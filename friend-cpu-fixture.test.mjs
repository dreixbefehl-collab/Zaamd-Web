// Test-only: generate a complete legal CPU game with a separate player policy.
// The player's policy must NOT consume the opponent's seeded RNG.
import assert from 'node:assert/strict';
import {createCpuSession} from './friend-cpu.mjs';
import {seededRandom,verifyCpuReplay,PROOF_VERSION} from './friend-cpu-replay.mjs';
import {cpuEngineSource} from './friend-cpu-engine.mjs';
export const engine=Function('return '+cpuEngineSource)();
export function playCpuFixture(ticket,{timeoutRps=false,setupWaitMs=0,playerThinkMs=0,playerDifficulty='HARD',playerSeed=888,playerSide='white',playerUnit='KING',cpuFactory=createCpuSession,verify=true,cpuTickDelayMs=0,selectedCpuUnit=null}={}){
 const cpu=cpuFactory(engine,seededRandom(ticket.seed),0,ticket.difficulty,true);
 const player=createCpuSession(engine,seededRandom(playerSeed),0,playerDifficulty,true);
 let at=0,v=cpu.request('status',{dialogue:false},at),events=[[0,'request','status',{dialogue:false}]];
 const req=(action,data)=>{at++;const input={...data,dialogue:false};events.push([at,'request',action,input]);v=cpu.request(action,input,at);assert.equal(v.status,200)};
 const tick=(delta=700)=>{at+=delta;events.push([at,'step',false]);v=cpu.step(at,false)??v;assert.equal(v.status,200)};
 let g;
 if(selectedCpuUnit){const input={playerUnit,cpuUnit:selectedCpuUnit,playerSide,dialogue:false};events=[[0,'request','cpuSetup',input]];v=cpu.request('cpuSetup',input,0);assert.equal(v.status,200);}
 else{
 if(timeoutRps){while(at<15000)tick();}
 for(let i=0;i<20&&v.body.game.phase==='rps';i++){req('hand',{value:'paper',round:v.body.game.round});tick()}
 g=v.body.game;assert.notEqual(g.phase,'rps');
 if(g.winner==='host'){const until=at+setupWaitMs;while(at<until)tick();req('unit',{value:playerUnit})}else tick();
 g=v.body.game;if(g.winner==='guest'){const until=at+setupWaitMs;while(at<until)tick();req('unit',{value:playerUnit})}else tick();
 g=v.body.game;if(g.winner==='host')req('side',{value:playerSide});else tick();
 }
 g=v.body.game;const mine=g.white==='host'?'white':'black';
 for(let i=0;i<2&&v.body.game.phase==='placement';i++){
  g=v.body.game;if(g.placing!==mine){tick();continue}
  for(const index of mine==='white'?[27,31,32,33]:[7,1,2,3])req('place',{side:mine,index,value:v.body.game.pool[0]});
  req('confirm',{side:mine});
 }
 assert.equal(v.body.game.phase,'battle');
 let lastPlayerRevision=-1,thinkUntil=0;
 for(let i=0;i<3500&&!v.body.game.battle.result;i++){
  const battle=v.body.game.battle;
  if(battle.turn===mine&&at>=battle.startedAt&&at<battle.deadline){
   if(lastPlayerRevision!==battle.revision){lastPlayerRevision=battle.revision;thinkUntil=at+playerThinkMs}
   if(at<thinkUntil){tick();continue}
   const command=player.chooseBattle(battle,at);assert.ok(command);req('battle',{command,revision:battle.revision});
  }else tick(cpuTickDelayMs&&battle.turn!==mine?cpuTickDelayMs:700);
 }
 assert.ok(v.body.game.battle.result,'fixture must finish');
 const verdict=verify?verifyCpuReplay(engine,ticket,events):{won:v.body.game.battle.result.winner===mine,elapsed:at,difficulty:ticket.difficulty};
 if(verify){assert.equal(verdict.verified,true,JSON.stringify(verdict));assert.equal(verdict.won,v.body.game.battle.result.winner===mine);}
 const final=v.body.game.battle,enemy=engine.other(mine);
 const cores=who=>final.cells.flat().filter(p=>p.k==='core_2'&&p.side===who).length;
 return {events,verdict,stats:{playerSide:mine,playerUnit:final.units[mine],cpuUnit:final.units[enemy],playerCores:cores(mine),cpuCores:cores(enemy),playerCrowns:final.score[mine],cpuCrowns:final.score[enemy],reason:final.result.reason,round:final.round}};
}
export function winningFixture(difficulty='NORMAL',options={}){
 for(let seed=1;seed<=20;seed++){
  const ticket={version:PROOF_VERSION,seed,difficulty};
  const proof=playCpuFixture(ticket,options);
  if(proof.verdict.won)return {ticket,...proof};
 }
 throw Error('No legal winning fixture found');
}
