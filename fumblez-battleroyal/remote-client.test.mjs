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

test('Golden receipt is queued until display, survives a next match and denied storage; no duplicate display',async()=>{
 const {createGoldenNoticeQueue}=await import('./remote-client.mjs');let ready=false,shown=0;const storage={getItem(){throw Error('denied')},setItem(){throw Error('denied')}};
 const q=createGoldenNoticeQueue({storage,deliver:()=>{if(!ready)return false;shown++;return true}});
 const old={action:'cpu',self:'a',matchId:'next',last:{id:'previous',goldenReward:5},match:{window:{id:1}}};
 q.accept(old);assert.equal(shown,0);ready=true;q.flush();q.accept(old);assert.equal(shown,1);
 q.accept({action:'cpu',self:'a',last:{id:'none',chips:5}});q.accept({action:'pvp',self:'a',id:'p',finished:false,goldenReward:5});assert.equal(shown,1);
 q.accept({action:'pvp',self:'a',id:'p',finished:true,goldenReward:5});assert.equal(shown,2);
 const values=new Map(),s={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
 createGoldenNoticeQueue({storage:s,deliver:()=>{shown++;return true}}).accept(old);
 createGoldenNoticeQueue({storage:s,deliver:()=>{shown++;return true}}).accept(old);assert.equal(shown,3);
});

test('account receipt survives browser restart until actual notice close and retries failed ack',async()=>{
 const {createDurableGoldenNoticeQueue}=await import('./remote-client.mjs');let now=0,shown=[],acked=[],ok=false,visible=true;
 const setup=()=>createDurableGoldenNoticeQueue({clock:()=>now,deliver:day=>{if(!visible)return false;shown.push(day);return true},acknowledge:async day=>{acked.push(day);return ok}});
 const receipt={self:'a',goldenNotices:['2026-12-21']};
 let q=setup();q.accept(receipt);q.accept(receipt);assert.deepEqual(shown,['2026-12-21']);assert.equal(acked.length,0);
 q=setup();visible=false;q.accept(receipt);assert.equal(shown.length,1);visible=true;q.flush();assert.equal(shown.length,2);
 q.close();await new Promise(r=>setImmediate(r));assert.deepEqual(acked,['2026-12-21']);
 q.accept(receipt);assert.equal(shown.length,2);assert.equal(acked.length,1);
 now=10001;ok=true;q.accept(receipt);await new Promise(r=>setImmediate(r));assert.equal(acked.length,2);assert.equal(shown.length,2);
 q.accept({self:'a',goldenNotices:[]});assert.equal(shown.length,2);
});
test('shop and match receipts are observed without changing battle state',async()=>{
 const receipts=[],states=[],client=createRemoteBattle({onReceipt:s=>receipts.push(s),onState:s=>states.push(s),fetcher:async(url,o)=>({ok:true,json:async()=>({self:'a',goldenNotices:['2026-12-21'],chips:5})})});
 await client.request('shop',{mode:'read'});assert.equal(states.length,0);assert.equal(receipts.length,1);
 await client.read('cpu');assert.equal(states.length,1);assert.equal(receipts.length,2);
});
