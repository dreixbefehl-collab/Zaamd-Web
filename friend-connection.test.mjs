import assert from 'node:assert/strict';
import {newBattle} from './friend-battle.mjs';
import {startConnections,touchConnection,connectionDue,advanceConnections} from './friend-connection.mjs';
import {classifyHumanExpect} from './arena-expect.mjs';
const at=100000;
function fixture(flags={autoMatch:true}){
 const board=Array(35).fill(null);for(const i of [0,4])board[i]={k:'core_2',side:'black'};for(const i of [30,34])board[i]={k:'core_2',side:'white'};board[7]={k:'king',side:'black'};board[27]={k:'king',side:'white'};
 const r={host:'h',guest:'g',expiresAt:at+3600000,...flags,game:{phase:'battle',white:'host',battle:newBattle(board,{white:'KING',black:'KING'},at)}};
 return {r,rooms:{a:r}};
}
for(const flags of [{autoMatch:true},{rearChallenge:true}]){
 const {r,rooms}=fixture(flags);startConnections(rooms,at);assert.equal(connectionDue(rooms),at+30000);
 assert.equal(touchConnection(r,'unknown',at+10000),false);
 touchConnection(r,'h',at+20000);advanceConnections(rooms,at+29999);assert.equal(r.game.battle.result,null);
 touchConnection(r,'g',at+29999);advanceConnections(rooms,at+30000);assert.equal(r.game.battle.result,null);
 touchConnection(r,'h',at+45000);advanceConnections(rooms,at+59999);assert.equal(r.game.battle.result.winner,'white');assert.equal(r.game.battle.result.reason,'通信切断');assert.equal(connectionDue(rooms),Infinity);
}
{
 const {r,rooms}=fixture();startConnections(rooms,at);advanceConnections(rooms,at+30000);assert.deepEqual(rooms,{});
}
{
 const {r,rooms}=fixture({});startConnections(rooms,at);advanceConnections(rooms,at+30000);assert.equal(r.connectionSeen,undefined);assert.equal(r.game.battle.result,null);
}
assert.equal(classifyHumanExpect({startedAt:at},{winner:'white',reason:'通信切断'},at+30000).outcome.kind,'NO_CONTEST');
assert.equal(classifyHumanExpect({startedAt:at},{winner:'white',reason:'通信切断'},at+300000).outcome.kind,'DECIDED');
console.log('Public battle disconnect: 30s grace, authenticated refresh, recovery, both absent, FRIEND exclusion and EXPECT classification passed.');
