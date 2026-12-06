import assert from 'node:assert/strict';
import {createCpuSession} from './friend-cpu.mjs';
import {cpuSessionSource} from './friend-cpu-browser-source.mjs';
import {seededRandom,verifyCpuReplay,PROOF_VERSION} from './friend-cpu-replay.mjs';
import {engine,playCpuFixture} from './friend-cpu-fixture.test.mjs';
const units=['KING','KNIGHT','EMPEROR'];
const browser=Function('return '+cpuSessionSource)();
assert.equal(cpuSessionSource,createCpuSession.toString());
for(const difficulty of ['NORMAL','HARD','GAMER'])for(const playerUnit of units)for(const cpuUnit of units)for(const playerSide of ['white','black']){
 const input={playerUnit,cpuUnit,playerSide,dialogue:false};
 const a=createCpuSession(engine,seededRandom(123),0,difficulty,true);
 const b=browser(engine,seededRandom(123),0,difficulty,true);
 const first=a.request('cpuSetup',input,1),second=b.request('cpuSetup',input,1);
 assert.deepEqual(first,second);assert.equal(first.status,200);
 const g=first.body.game;assert.equal(g.phase,'placement');assert.equal(g.units.host,playerUnit);assert.equal(g.units.guest,cpuUnit);assert.equal(g.white,playerSide==='white'?'host':'guest');
 assert.equal(a.request('cpuSetup',input,2).status,409);
 const events=[[0,'request','status',{}],[1,'request','cpuSetup',input]];
 const ticket={version:PROOF_VERSION,seed:123,difficulty};
 assert.equal(verifyCpuReplay(engine,ticket,events).reason,'unfinished');
 assert.equal(verifyCpuReplay(engine,ticket,[[0,'request','cpuSetup',{...input,cpuUnit:'BAD'}]]).reason,'illegal_action');
 assert.equal(verifyCpuReplay(engine,ticket,[[0,'request','cpuSetup',{...input,token:'fake'}]]).reason,'invalid_input');
}
for(const difficulty of ['NORMAL','HARD','GAMER'])for(const playerSide of ['white','black']){
 const ticket={version:PROOF_VERSION,seed:123,difficulty};
 const r=playCpuFixture(ticket,{playerSide,playerUnit:'KNIGHT',selectedCpuUnit:'EMPEROR'});
 assert.equal(r.stats.playerSide,playerSide);assert.equal(r.stats.playerUnit,'KNIGHT');assert.equal(r.stats.cpuUnit,'EMPEROR');assert.equal(r.verdict.verified,true);
 console.log(JSON.stringify({difficulty,playerSide,won:r.verdict.won,events:r.events.length}));
}
console.log('54 selected setups, six complete replays and malformed input rejection passed');
