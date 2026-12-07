import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import * as E from './friend-battle.mjs';
import {gamerSafeFocus} from './friend-cpu-safefocus.mjs';
import {createCpuSession} from './friend-cpu.mjs';
const own=process.env.SIDE||'black',foe=E.other(own),budget=Number(process.env.BUDGET||12000),board=Array(35).fill(null);
const put=(i,k,side)=>{board[i]={k,side}};
for(const [i,k] of [[0,'core_2'],[4,'core_2'],[5,'soldier'],[6,'soldier'],[8,'soldier'],[9,'soldier'],[7,'emperor'],[1,'cannon'],[2,'sword'],[3,'shield']])put(i,k,'black');
for(const [i,k] of [[30,'core_2'],[34,'core_2'],[25,'soldier'],[26,'soldier'],[28,'soldier'],[29,'soldier'],[27,'king'],[31,'servant'],[32,'guard'],[33,'fighter']])put(i,k,'white');
const b=E.newBattle(board,{white:'KING',black:'EMPEROR'},0);b.turn=own;
const before=JSON.stringify(b),start=performance.now(),r=gamerSafeFocus(E,b,{budget}),ms=performance.now()-start;
assert.equal(JSON.stringify(b),before);assert.ok(E.legal(b).some(m=>JSON.stringify(m)===JSON.stringify(r.move)));
assert.ok(r.nodes<=budget+1);assert.ok(E.applyBattle(b,own,r.move,0,0).state);
const second=gamerSafeFocus(E,b,{budget});assert.deepEqual(second,r);
console.log(JSON.stringify({side:own,budget,ms,...r,deterministic:true}));
const end=structuredClone(b);end.round=30;end.turn='black';end.score.white=1.5;const e=gamerSafeFocus(E,end,{budget:12000});assert.ok(E.legal(end).some(m=>JSON.stringify(m)===JSON.stringify(e.move)));
const n=E.applyBattle(end,'black',e.move,0,0).state;assert.ok(n.result,'30 round limit must terminate');
console.log(JSON.stringify({endMove:e.move,result:n.result}));

// Ensure search adapter and validated public transition agree for every
// candidate across successive legal moves, both sides and terminal rounds.
const prior=await import('data:text/javascript;base64,'+Buffer.from(execFileSync('git',['show','b70ea147c29fad3582be8344923a35bde4bb8cb7:friend-battle.mjs'])).toString('base64'));
const expected={white:{12000:[{kind:'move',a:31,b:22},-276,2],120000:[{kind:'move',a:27,b:16},98,3]},black:{12000:[{kind:'merge',a:2,b:7},-131,2],120000:[{kind:'move',a:1,b:12},-129,4]}}[own][budget];
if(expected)assert.deepEqual([r.move,r.score,r.completedDepth],expected,'preserve measured search decisions');
let state=structuredClone(b);
for(let ply=0;ply<12&&!state.result;ply++){
 const actions=E.legal(state);assert.equal(!!E.legal(state,true).length,!!actions.length);
 assert.deepEqual(actions,prior.legal(state));
 for(const m of actions){const next=prior.applyBattle(state,state.turn,m,state.startedAt,state.revision);assert.deepEqual(E.applyKnownLegalBattle(state,state.turn,m,state.startedAt),next);assert.deepEqual(E.applyBattle(state,state.turn,m,state.startedAt,state.revision),next)}
 const m=actions[(ply*17+7)%actions.length];if(!m)break;
 state=E.applyBattle(state,state.turn,m,state.startedAt,state.revision).state;
}
console.log('Known-legal transition matches public validator for all sampled moves');
