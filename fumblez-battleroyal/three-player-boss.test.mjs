import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {bossReroll,bossTarget,createMatch} from './deck-play.mjs';import {stagedCpuEntries} from './three-player-stages.mjs';
const cards=JSON.parse(readFileSync(new URL('./cards.json',import.meta.url),'utf8'));
const player={id:'me',machine:'騎',pilot:'bull'};
function board(){return createMatch(stagedCpuEntries(player,cards,7,()=>.42),cards,0,()=>.42,{opening:true,speedReroll:true}).battle;}
test('boss chooses beneficial rerolls and keeps certain advantage',()=>{const b=board();b.players.cpu1.hp=650;b.players.me.hp=650;b.pending={a:'cpu1',b:'me',eligible:'cpu1',faces:{cpu1:[6],me:[2]}};assert.equal(bossReroll(b,'cpu1'),'cpu1');b.pending.faces={cpu1:[1],me:[6]};assert.equal(bossReroll(b,'cpu1'),'keep');b.pending.faces={cpu1:[5],me:[1]};assert.ok(['me','cpu1'].includes(bossReroll(b,'cpu1')));});
test('boss targets wounded opponent',()=>{const b=board();b.players.me.hp=25;b.players.cpu2.hp=650;assert.equal(bossTarget(b,'cpu1'),'me');});
test('match retains boss flag only for specified CPU',()=>{const g=createMatch(stagedCpuEntries(player,cards,7,()=>.42),cards,0,()=>.42,{opening:true});assert.deepEqual(g.bossIds,['cpu1']);const n=createMatch(stagedCpuEntries(player,cards,4,()=>.42),cards,0,()=>.42,{opening:true});assert.equal(n.bossIds,undefined);});
