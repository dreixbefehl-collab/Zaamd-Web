import test from 'node:test';
import assert from 'node:assert/strict';
import {arenaPressure,reserveArenaConnection,ARENA_DAILY_CONNECT,canArenaView} from './arena-live-relay.mjs';
const now=1000;
test('capacity steps use the greater of existing local budget ratios, reset on a new day',()=>{
 for(const [used,cap] of [[0,12],[2999,12],[3000,6],[4199,6],[4200,3],[4799,3],[4800,0],[6000,0]])assert.equal(arenaPressure({day:0,used},{day:0,total:0},now).cap,cap);
 assert.equal(arenaPressure(null,{day:0,total:16000},now).cap,0);
 assert.equal(arenaPressure({day:0,used:6000},{day:0,total:20000},86400000).cap,12);
});
test('daily successful connection allowance is bounded and rolls over',async()=>{
 const data=new Map(),store={transaction:fn=>fn({get:k=>data.get(k),put:(k,v)=>data.set(k,v)})};
 for(let i=0;i<ARENA_DAILY_CONNECT;i++)assert.equal(await reserveArenaConnection(store,now),true);
 assert.equal(await reserveArenaConnection(store,now),false);assert.equal(await reserveArenaConnection(store,86400000),true);
});
test('invalid and unknown match IDs cannot join',()=>{
 assert.equal(canArenaView({},'a','bad',now),'invalid_input');
 assert.equal(canArenaView({},'a','12345678-1234-1234-1234-000000000001',now),'unavailable');
});
