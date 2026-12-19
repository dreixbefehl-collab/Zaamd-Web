import test from 'node:test';
import assert from 'node:assert/strict';
import {createRemoteBattle} from './remote-client.mjs';
test('uses server timestamps, only server snapshots and exact choice IDs',async()=>{
 let time=1000,calls=[],seen=[];
 const body={self:'a',serverNow:6000,matchId:'m1',run:{size:2,wins:0},match:{window:{id:7,deadline:9000,options:{dice:[1,2,3]},submitted:{}}}};
 const client=createRemoteBattle({clock:()=>time,onState:s=>seen.push(s),fetcher:async(url,o)=>{
  calls.push(JSON.parse(o.body));assert.equal(url,'/battleroyal-api');assert.equal(o.credentials,'same-origin');
  return {ok:true,json:async()=>structuredClone(body)};
 }});
 await client.read('cpu');assert.equal(client.now(),6000);assert.equal(client.snapshot().self,'a');
 assert.equal((await client.choose(6,'dice',1)).ok,false);assert.equal((await client.choose(7,'dice',4)).ok,false);
 assert.equal((await client.choose(7,'dice',2)).ok,true);
 assert.deepEqual(calls[1],{action:'cpu',input:{mode:'choose',matchId:'m1',windowId:7,field:'dice',value:2}});
 time=4001;assert.equal((await client.choose(7,'dice',2)).ok,false);
 assert.equal(calls.length,2);assert.equal(seen.length,2);
});
test('serial requests, failure preserves last server state, no automatic retries',async()=>{
 let release,calls=0,errors=[];
 const client=createRemoteBattle({onError:e=>errors.push(e),fetcher:async()=>{calls++;if(calls===1){await new Promise(r=>release=r);return {ok:true,json:async()=>({self:'a',serverNow:1000,match:null})};}throw Error('network');}});
 const first=client.read('cpu');assert.equal((await client.read('pvp')).error,'busy');release();await first;
 assert.equal((await client.read('cpu')).error,'connection_lost');assert.equal(client.snapshot().self,'a');assert.equal(calls,2);assert.deepEqual(errors,['connection_lost']);
});

test('private prediction lookup does not replace current spectator battle snapshot',async()=>{
 const seen=[];const client=createRemoteBattle({onState:s=>seen.push(s),fetcher:async(url,o)=>{const req=JSON.parse(o.body);return {ok:true,json:async()=>req.action==='prediction'?{id:'broadcast',receipt:{accepted:true,outcome:'CORRECT',stake:{seat:'seat-1',amount:20},credit:{chip:20,expect:20},wallet:{chips:100,expect:20}}}:{kind:'spectate',id:'broadcast',match:{ring:['seat-1','seat-2'],window:{deadline:9000}},serverNow:1000}};}});
 await client.request('spectate',{mode:'read',id:'broadcast'});
 const previous=client.snapshot(),result=await client.request('prediction',{mode:'read',id:'broadcast'});
 assert.equal(result.body.receipt.outcome,'CORRECT');assert.equal(client.snapshot(),previous);assert.equal(seen.length,1);
});
