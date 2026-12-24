import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {originalOwnerCpuPreviewRequest,originalPreviewRunKey,originalInmaTestKey,cpuRunKey} from './cpu-service.mjs';import {starterDeck} from './pilot-deck.mjs';
const cards=JSON.parse(readFileSync(new URL('./cards.json',import.meta.url),'utf8')),id='a'.repeat(32),key=originalPreviewRunKey(id),draft={machine:'騎',pilot:'bull',counts:[3,3,3],formCounts:[3,3,3],deck:starterDeck(cards)};
test('owner-only independent three-player stages and rewards without changing public or old preview state',async()=>{const data=new Map([['rear-line-preview-owner-v1',{id}],['players',[{id,chips:123}]],[cpuRunKey(id),{sentinel:1}],['br:owner-preview:v1:cpu:'+id,{sentinel:2}]]);let serial=0;const tx={get:async k=>structuredClone(data.get(k)),put:async(k,v)=>data.set(k,structuredClone(v)),delete:async k=>data.delete(k)};const opts={cards,allowedPilots:cards.pilots.map(p=>p.id),playerKey:'players',newId:()=> 'm'+ ++serial,random:()=>.42};const req=(input,now)=>originalOwnerCpuPreviewRequest(tx,{id},input,now,opts);assert.equal((await originalOwnerCpuPreviewRequest(tx,{id:'b'.repeat(32)},{mode:'start',draft},0,opts)).status,403);let result=await req({mode:'start',draft},0);assert.equal(result.status,200);for(let stage=1;stage<=21;stage++){assert.equal(result.body.stage,stage);assert.equal(result.body.match.ring.length,3);const r=data.get(key);assert.equal(r.match.state.speedReroll,true);assert.equal(r.match.state.battle.fastRules,true);r.match.state.battle.winner=id;r.match.state.window=null;data.set(key,r);const receipt=await req({mode:'read'},stage*1000);const phase=(stage-1)%20+1;assert.equal(receipt.body.last.previewChips,phase===7||phase===8?10:phase>=9&&phase<=11?15:5);assert.equal(receipt.body.last.chips,0);assert.equal(receipt.body.run.wins,stage);result=await req({mode:'next',matchId:result.body.matchId},stage*1000+1);}const loss=data.get(key);loss.match.state.battle.winner=loss.match.state.battle.ring.find(x=>x!==id);loss.match.state.window=null;data.set(key,loss);const receipt=await req({mode:'read'},23000);assert.equal(receipt.body.run.wins,0);assert.equal(receipt.body.last.previewChips,0);const retry=await req({mode:'next',matchId:result.body.matchId},23001);assert.equal(retry.body.stage,1);assert.equal(retry.body.match.ring.length,3);assert.deepEqual(data.get('players'),[{id,chips:123}]);assert.deepEqual(data.get(cpuRunKey(id)),{sentinel:1});assert.deepEqual(data.get('br:owner-preview:v1:cpu:'+id),{sentinel:2});});

test('dedicated INMA trial starts stage 7 repeatedly, never advances or affects any streak or chips',async()=>{
 const normal={sentinel:'unchanged'},testKey=originalInmaTestKey(id),data=new Map([['rear-line-preview-owner-v1',{id}],['players',[{id,chips:123}]],[key,normal],[cpuRunKey(id),{sentinel:1}],['br:owner-preview:v1:cpu:'+id,{sentinel:2}]]);
 let serial=0;const tx={get:async k=>structuredClone(data.get(k)),put:async(k,v)=>data.set(k,structuredClone(v)),delete:async k=>data.delete(k)};
 const opts={cards,allowedPilots:cards.pilots.map(p=>p.id),playerKey:'players',newId:()=> 't'+ ++serial,random:()=>.42,inmaTest:true};
 const req=(input,now)=>originalOwnerCpuPreviewRequest(tx,{id},input,now,opts);
 assert.equal((await originalOwnerCpuPreviewRequest(tx,{id:'b'.repeat(32)},{mode:'start',draft},0,opts)).status,403);
 assert.equal(data.has(testKey),false);
 let start=await req({mode:'start',draft},0);assert.equal(start.status,200);assert.equal(start.body.stage,7);assert.equal(start.body.run.wins,0);assert.equal(start.body.match.ring.length,3);
 assert.equal(start.body.match.players[start.body.match.inmaId].pilot,'inma');
 const first=start.body.matchId;assert.equal((await req({mode:'start',draft:{}},1)).status,400);assert.equal(data.get(testKey).match.id,first);
 for(const won of [true,false]){
  const state=data.get(testKey);state.match.state.battle.winner=won?id:state.match.state.battle.ring.find(x=>x!==id);state.match.state.window=null;data.set(testKey,state);
  const result=await req({mode:'read'},1000);assert.equal(result.body.last.won,won);assert.equal(result.body.last.chips,0);assert.equal(result.body.last.previewChips,0);assert.equal(result.body.run.wins,0);
  assert.equal((await req({mode:'next',matchId:result.body.matchId},1001)).status,400);
  const again=await req({mode:'start',draft},1002);assert.equal(again.body.stage,7);assert.notEqual(again.body.matchId,result.body.matchId);
 }
 await req({mode:'end'},2000);assert.equal(data.has(testKey),false);
 assert.deepEqual(data.get(key),normal);assert.deepEqual(data.get('players'),[{id,chips:123}]);assert.deepEqual(data.get(cpuRunKey(id)),{sentinel:1});assert.deepEqual(data.get('br:owner-preview:v1:cpu:'+id),{sentinel:2});
});

test('saved owner match gains deck positions on read without losing progress or draw order',async()=>{
 const data=new Map([['rear-line-preview-owner-v1',{id}],['players',[{id,chips:123}]]]);
 const tx={get:async k=>structuredClone(data.get(k)),put:async(k,v)=>data.set(k,structuredClone(v)),delete:async k=>data.delete(k)};
 const opts={cards,allowedPilots:cards.pilots.map(p=>p.id),playerKey:'players',newId:()=> 'saved',random:()=>.42};
 const req=(input,now)=>originalOwnerCpuPreviewRequest(tx,{id},input,now,opts);
 assert.equal((await req({mode:'start',draft},0)).status,200);await req({mode:'pause'},1);
 const saved=data.get(key),deck=saved.match.state.battle.players[id].deck;for(const c of deck.drawPile)delete c.deckIndex;
 const before=JSON.stringify(saved,(k,v)=>k==='deckIndex'?undefined:v);data.set(key,saved);const result=await req({mode:'read'},200);
 assert.equal(result.body.paused,true);assert.equal(result.body.matchId,'saved');const restored=data.get(key);
 assert.equal(JSON.stringify(restored,(k,v)=>k==='deckIndex'?undefined:v),before);
 assert.equal(restored.match.state.battle.players[id].deck.drawPile.every(c=>draft.deck[c.deckIndex]===c.pilot),true);
});
