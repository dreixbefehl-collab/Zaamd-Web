import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cpuEngineSource} from './friend-cpu-engine.mjs';
import {createCpuSession} from './friend-cpu.mjs';
import {newBattle} from './friend-battle.mjs';
import {makeCpuPage} from './friend-cpu-page.mjs';
import {matchTransition,MATCH_WAIT_MS} from './friend-match.mjs';
const source="(()=>{\n"+readFileSync('friend-battle.mjs','utf8').replace(/\bexport\s+(?=(?:const|function)\b)/g,"")+"\n"+readFileSync('friend-room.mjs','utf8').replace(/^import[^\n]*\n/,"").replace(/\bexport\s+(?=(?:const|function)\b)/g,"")+"\nreturn {transition,legal,applyBattle,ranges,top,other,advancePlacement};\n})()";
assert.equal(cpuEngineSource,source,'Regenerate local engine from current rules');
const E=Function('return '+cpuEngineSource)();
let now=1_000_000;
assert.throws(()=>createCpuSession(E,()=>0,now,'INVALID'),RangeError);
for(const difficulty of ['HARD','NORMAL','GAMER']){
const cpu=createCpuSession(E,()=>0,now,difficulty);
let v=cpu.request('status',{},now);assert.equal(v.body.game.phase,'rps');
v=cpu.request('hand',{value:'paper',round:1},now+1);assert.equal(v.status,200);
v=cpu.step(now+2);assert.equal(v.body.game.winner,'host');
v=cpu.request('unit',{value:'KING'},now+3);assert.equal(v.status,200);
v=cpu.step(now+4);assert.equal(v.body.game.phase,'side');
v=cpu.request('side',{value:'white'},now+5);assert.equal(v.body.game.placing,'white');
for(const [index,value] of [[27,'king'],[31,'servant'],[32,'guard'],[33,'fighter']])assert.equal(cpu.request('place',{side:'white',index,value},now+6).status,200);
v=cpu.request('confirm',{side:'white'},now+7);assert.equal(v.body.game.placing,'black');
v=cpu.step(now+8);assert.equal(v.body.game.phase,'battle');
const command=v.body.game.battle.actions.find(a=>a.kind==='move');assert.ok(command);
v=cpu.request('battle',{command,revision:0},now+9);assert.equal(v.status,200);assert.equal(v.body.game.battle.turn,'black');
cpu.step(now+10);v=cpu.step(now+9000);assert.equal(v.body.game.battle.revision,2);assert.equal(v.body.game.battle.turn,'white');
assert.equal(cpu.request('leave',{},now+9001).status,400);
// Exercise successive legal actions, including actions with no target square.
for(let i=0;i<4;i++){
 const b=v.body.game.battle;if(b.result)break;
 const at=Math.max(b.startedAt+1,now+10000+i*10000);
 const command=b.actions.find(a=>a.kind==='move')??b.actions[0];assert.ok(command);
 v=cpu.request('battle',{command,revision:b.revision},at);assert.equal(v.status,200);
 if(v.body.game.battle.result)break;
 cpu.step(at+1);v=cpu.step(Math.max(at+8000,v.body.game.battle.startedAt+1000));assert.equal(v.status,200);assert.equal(v.body.game.battle.revision,b.revision+2);
}
}
// GAMER must recognize a terminal win even if the attacker is exposed.
const board=Array(35).fill(null);
board[0]={k:'core_2',side:'black'};board[4]={k:'core_2',side:'black'};
board[30]={k:'core_2',side:'white'};board[34]={k:'core_2',side:'white'};
board[9]={k:'cannon',side:'white'};board[12]={k:'general',side:'black'};
const tactical=newBattle(board,{white:'EMPEROR',black:'KNIGHT'},now);
tactical.cells[9][0].lv=3;tactical.score.white=1.5;
const gamer=createCpuSession(E,()=>0,now,'GAMER');
const winning=gamer.chooseBattle(tactical,now+1);
assert.ok(winning);assert.equal(E.applyBattle(tactical,'white',winning,now+1,tactical.revision).state.result?.winner,'white');
// A level-3 fighter should not trade itself for a soldier with a cannon waiting behind it.
const trapBoard=Array(35).fill(null);
for(const i of [0,4])trapBoard[i]={k:'core_2',side:'black'};
for(const i of [30,34])trapBoard[i]={k:'core_2',side:'white'};
trapBoard[22]={k:'fighter',side:'white'};trapBoard[25]={k:'guard',side:'white'};
trapBoard[17]={k:'soldier',side:'black'};trapBoard[12]={k:'cannon',side:'black'};
const trap=newBattle(trapBoard,{white:'KING',black:'EMPEROR'},now);
trap.cells[22][0].lv=3;
assert.ok(E.legal(trap).some(a=>a.kind==='melee'&&a.a===22&&a.b===17));
// Verify the trap itself: the cannon really can destroy the attacker,
// and no other white piece can immediately recapture on that square.
const exposed=E.applyBattle(trap,'white',{kind:'melee',a:22,b:17},now+1,0).state;
assert.ok(E.legal(exposed).some(a=>a.kind==='melee'&&a.a===12&&a.b===17));
const punished=E.applyBattle(exposed,'black',{kind:'melee',a:12,b:17},now+2,1).state;
assert.ok(!E.legal(punished).some(a=>['melee','shoot','suppress'].includes(a.kind)&&a.b===17));
const safe=gamer.chooseBattle(trap,now+1);assert.ok(safe);
assert.notDeepEqual(safe,{kind:'melee',a:22,b:17},'Avoid needless fighter loss for a soldier');
const html=makeCpuPage();assert.ok(html.includes('id="cpuDifficulty"'));assert.ok(html.includes('const cpuEngine='));assert.ok(!html.includes('fetch("/test-api/"'));assert.ok(!html.includes('function matchApi('));assert.ok(!html.includes('sessionStorage.getItem(sessionKey)'));
let rooms={},q=[],budget={total:0,creates:0,joins:0},idx=0;
const call=(input,at)=>matchTransition(rooms,q,'match',input,at,budget,()=>String(100000+idx++),()=>String(++idx).padStart(64,'0'));
const first=call({},now).body;
assert.equal(call({token:first.token,renew:true},now+35000).body.expiresAt,now+35000+MATCH_WAIT_MS);
assert.equal(call({},now+65000).body.state,'matched');
assert.equal(call({token:first.token,renew:true},now+66000).body.state,'matched');
console.log('CPU: exact shared rules, local setup and turn, no API, renewable matching lease passed.');
