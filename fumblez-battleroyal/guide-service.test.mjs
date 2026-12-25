import test from 'node:test';import assert from 'node:assert/strict';
import {cards} from './cards-data.mjs';import {guideRequest,guideKey} from './guide-service.mjs';
function fixture(){const data=new Map([['players',[{id:'a',chips:0},{id:'b',chips:0}]]]);const tx={get:async k=>structuredClone(data.get(k)),put:async(k,v)=>data.set(k,structuredClone(v)),delete:async k=>data.delete(k)};let serial=0;return {data,req:(input,now,id='a')=>guideRequest(tx,'players',{id},input,now,{cards,random:()=>.42,newId:()=> 'g'+ ++serial})};}
test('guide is account-scoped, resumable, and pays once only after the final farewell acknowledgement for either outcome',async()=>{
 const {data,req}=fixture();for(const won of [true,false]){
 let t=0;const start=(await req({mode:'start',machine:'将',pilot:'bull'},t++)).body,id=start.id;assert.equal(start.phase,'intro');assert.equal(start.match.ring.length,3);assert.equal((await req({mode:'advance',id,phase:'farewell',page:0},t++)).status,409);assert.equal((await req({mode:'read'},t++,'b')).body.phase,'none');
 let r=(await req({mode:'pause',id},t++)).body;assert.equal(r.paused,true);assert.equal((await req({mode:'advance',id,phase:'intro',page:0},t++)).status,409);r=(await req({mode:'resume',id},t++)).body;while(r.phase==='intro')r=(await req({mode:'advance',id,phase:'intro',page:r.page.index},t++)).body;
 assert.equal(r.phase,'battle');const key=guideKey('a'),g=data.get(key);g.match.battle.winner=won?'me':'cpu1';g.match.window=null;data.set(key,g);
 r=(await req({mode:'read'},t++)).body;assert.equal(r.phase,'victory');assert.equal((await req({mode:'read'},t++)).body.phase,'victory');t=r.nextAt;r=(await req({mode:'read'},t++)).body;assert.equal(r.phase,'farewell');
 while(!r.page.last){assert.equal(data.get('players')[0].chips,won?0:15);r=(await req({mode:'advance',id,phase:'farewell',page:r.page.index},t++)).body;}
 const page=r.page.index;r=(await req({mode:'advance',id,phase:'farewell',page},t++)).body;assert.equal(r.phase,'reward');assert.equal(r.chips,won?15:0);assert.equal(data.get('players')[0].chips,15);assert.equal((await req({mode:'advance',id,phase:'farewell',page},t++)).status,409);assert.equal((await req({mode:'ack',id},t++)).body.phase,'none');
 }
});

test('saved five-page guide migrates to the shortened intro without restarting completed introductions',async()=>{for(const [oldIndex,expected] of [[0,0],[1,1],[2,2],[3,2],[4,2],[5,null]]){const {data,req}=fixture();await req({mode:'start',machine:'将',pilot:'bull'},0);const key=guideKey('a'),saved=data.get(key);delete saved.introVersion;saved.intro=oldIndex;saved.pausedAt=1;data.set(key,saved);const result=(await req({mode:'read'},2)).body;assert.equal(result.phase,expected===null?'battle':'intro');if(expected!==null)assert.equal(result.page.index,expected);assert.equal(data.get(key).introVersion,2);}});
