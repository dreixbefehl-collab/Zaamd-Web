import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';
import {noticeCap,publishArenaStart,isOwnBroadcast,withArenaStartNotice} from './arena-start-notice.mjs';
test('start notice caps, public payload, own match exclusion and dedup',()=>{
 assert.deepEqual([0,.5,.7,.8].map(noticeCap),[24,12,6,0]);
 const id='12345678-1234-1234-1234-123456789abc',room={autoMatch:true,guest:'secret',host:'secret',spectatorId:id,expiresAt:100,arenaBroadcast:true,playerIds:{host:'own'},game:{phase:'battle',battle:{cells:Array.from({length:35},()=>[]),result:null}}};
 const socket=actor=>({readyState:1,a:{actor,role:'arena-notice'},messages:[],deserializeAttachment(){return this.a},serializeAttachment(a){this.a=a},send(v){this.messages.push(JSON.parse(v))}});
 const mine=socket('own'),other=socket('other'),ctx={getWebSockets:()=>[mine,other]};
 assert.equal(isOwnBroadcast(room,'own'),true);publishArenaStart(ctx,{private:room},1,{kind:'HUMAN',id});publishArenaStart(ctx,{private:room},1,{kind:'HUMAN',id});
 assert.deepEqual(mine.messages,[]);assert.deepEqual(other.messages,[{type:'arena-start',id,kind:'ONLINE'}]);
});
test('notification script parses, nonblocking, no poll',()=>{
 const html=withArenaStartNotice('<body></body>');assert.match(html,/放送開始！/);assert.match(html,/観戦する/);assert.match(html,/pointer-events:none/);assert.match(html,/new WebSocket/);assert.doesNotMatch(html,/setInterval|fetch\(/);new vm.Script(html.match(/<script>([\s\S]*?)<\/script>/)[1]);
});
