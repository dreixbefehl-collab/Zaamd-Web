import assert from 'node:assert/strict';
import * as battle from './friend-battle.mjs';
import * as room from './friend-room.mjs';
import {createCpuSession} from './friend-cpu.mjs';
import {seededRandom} from './friend-cpu-replay.mjs';
import {gamerSafeFocus} from './friend-cpu-safefocus.mjs';
const E={...battle,...room},side=process.env.SIDE||'black';
const board=Array(35).fill(null);
const put=(i,k,side)=>{board[i]={k,side}};
for(const [i,k] of [[0,'core_2'],[4,'core_2'],[5,'soldier'],[6,'soldier'],[8,'soldier'],[9,'soldier'],[7,'emperor'],[1,'cannon'],[2,'sword'],[3,'shield']])put(i,k,'black');
for(const [i,k] of [[30,'core_2'],[34,'core_2'],[25,'soldier'],[26,'soldier'],[28,'soldier'],[29,'soldier'],[27,'king'],[31,'servant'],[32,'guard'],[33,'fighter']])put(i,k,'white');
let s=battle.newBattle(board,{white:'KING',black:'EMPEROR'},0);
const old=createCpuSession(E,seededRandom(477406),0,'GAMER'),stats={new:{moves:0,ms:0,maxMs:0,depth:0,nodes:0},old:{moves:0,ms:0,maxMs:0}};
for(let ply=0;ply<60&&!s.result;ply++){
 const isNew=s.turn===side,at=s.startedAt+1,before=JSON.stringify(s),start=performance.now();
 const r=isNew?gamerSafeFocus(E,s,{budget:120000}):{move:old.chooseBattle(s,at)},ms=performance.now()-start;
 assert.equal(JSON.stringify(s),before);
 assert.ok(r.move&&E.legal(s).some(m=>JSON.stringify(m)===JSON.stringify(r.move)),'legal move required');
 const v=E.applyBattle(s,s.turn,r.move,at,s.revision);assert.ok(v.state);s=v.state;
 const stat=stats[isNew?'new':'old'];stat.moves++;stat.ms+=ms;stat.maxMs=Math.max(stat.maxMs,ms);
 if(isNew){stat.depth+=r.completedDepth;stat.nodes+=r.nodes}
 console.log(JSON.stringify({ply:ply+1,policy:isNew?'new':'old',move:r.move,ms,score:s.score,depth:r.completedDepth,result:s.result}));
}
assert.ok(s.result,'normal 30-round cap must terminate');
console.log(JSON.stringify({test:'full_match',candidateSide:side,winner:s.result.winner,reason:s.result.reason,score:s.score,stats}));
