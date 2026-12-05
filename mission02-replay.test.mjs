import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {generateMission02} from './mission02-replay-generator.mjs';
import {createMission02Replay,verifyMission02Replay,MISSION02_MAX_INPUTS} from './mission02-replay.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
assert.equal(read('./mission02-replay.generated.mjs'),generateMission02(read('./mission02.html')));
const a=createMission02Replay(),b=createMission02Replay();
const s=a.state();
assert.equal(s.phase,'play');assert.equal(s.turn,'white');assert.equal(s.round,1);
assert.deepEqual(s.cells.flatMap((stack,i)=>stack.map(p=>[i,p.k,p.side])),[[2,'general','black'],[6,'soldier','black'],[7,'soldier','black'],[8,'soldier','black'],[27,'king','white'],[31,'servant','white'],[32,'fighter','white'],[33,'guard','white']]);
for(const e of [['board',32],['board',26]]){
 assert.equal(a.input(e),true);assert.equal(b.input(e),true);
 assert.deepEqual(a.state(),b.state());assert.deepEqual(a.actions(),b.actions());
}
assert.equal(a.state().round,2);assert.equal(a.state().turn,'white');
assert.equal(a.state().cells[26].some(p=>p.k==='fighter'&&p.side==='white'),true);
assert.deepEqual(verifyMission02Replay([['board',32],['board',26]]),{verified:false,reason:'unfinished'});
assert.deepEqual(verifyMission02Replay([['winner','white']]),{verified:false,reason:'illegal_action'});
assert.deepEqual(verifyMission02Replay([['board',35]]),{verified:false,reason:'illegal_action'});
assert.deepEqual(verifyMission02Replay([['action',99]]),{verified:false,reason:'illegal_action'});
assert.deepEqual(verifyMission02Replay({won:true}),{verified:false,reason:'invalid_events'});
assert.deepEqual(verifyMission02Replay(Array.from({length:MISSION02_MAX_INPUTS+1},()=>['board',0])),{verified:false,reason:'invalid_events'});
const resign=createMission02Replay();
const index=resign.actions().findIndex(a=>a.text==='投了');assert.ok(index>=0);
assert.deepEqual(verifyMission02Replay([['action',index]]),{verified:true,mission:'mission02',version:1,won:false});
assert.deepEqual(verifyMission02Replay([['action',index],['board',32]]),{verified:false,reason:'after_result'});
console.log('Mission 02 replay: source parity, initial board, legal inputs, deterministic CPU, unfinished, resignation and malformed proof checks passed');
