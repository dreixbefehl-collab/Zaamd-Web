import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';
import {noticeCap,publishArenaStart,isOwnBroadcast,withArenaStartNotice} from './arena-start-notice.mjs';
test('start notice caps, public payload, own match exclusion and dedup',()=>{
 assert.deepEqual([0,.5,.7,.8].map(noticeCap),[24,12,6,0]);
 const id='12345678-1234-1234-1234-123456789abc',room={autoMatch:true,guest:'secret',host:'secret',spectatorId:id,expiresAt:100,arenaBroadcast:true,playerIds:{host:'own'},game:{phase:'battle',battle:{cells:Array.from({length:35},()=>[]),result:null}}};
 const socket=actor=>({readyState:1,a:{actor,role:'arena-notice'},messages:[],deserializeAttachment(){return this.a},serializeAttachment(a){this.a=a},send(v){this.messages.push(JSON.parse(v))}});
 const mine=socket('own'),other=socket('other'),ctx={getWebSockets:()=>[mine,other]};
 assert.equal(isOwnBroadcast(room,'own'),true);publishArenaStart(ctx,{private:room},1,{kind:'HUMAN',id});publishArenaStart(ctx,{private:room},1,{kind:'HUMAN',id});
 assert.deepEqual(mine.messages,[]);assert.deepEqual(other.messages,[{type:'arena-start',id,kind:'ONLINE',players:{white:{name:'名無しの騎士',icon:'guest'},black:{name:'名無しの騎士',icon:'guest'}}}]);
});
test('notification script parses, nonblocking, no poll',()=>{
 const html=withArenaStartNotice('<body></body>');assert.match(html,/放送開始！/);assert.match(html,/観戦する/);assert.ok(html.includes("'/arena-intro#'"));assert.ok(html.includes("'/fumblez-watch#'"));assert.match(html,/pointer-events:none/);assert.match(html,/new WebSocket/);assert.doesNotMatch(html,/setInterval|fetch\(/);new vm.Script(html.match(/<script>([\s\S]*?)<\/script>/)[1]);
});

test('CPU notification projects only names and icons, full names and no private information',()=>{
 const id='12345678-1234-1234-1234-123456789abc',cpu={id,finish:null,owners:{white:{owner:'private-a',entry:{unit:'KING',evidence:[['secret',1]]}},black:{owner:'private-b',entry:{unit:'KNIGHT'}}}},players=[{id:'private-a',name:'天地玄黄宇宙洪荒',icon:'king',ownedIcons:['king'],passwordHash:'private-password'},{id:'private-b',name:'ABCDEFGH',icon:'knight',ownedIcons:['knight']}];
 const ws={readyState:1,a:{actor:'viewer',role:'arena-notice'},messages:[],deserializeAttachment(){return this.a},serializeAttachment(a){this.a=a},send(v){this.messages.push(JSON.parse(v))}},ctx={getWebSockets:()=>[ws]};
 publishArenaStart(ctx,{},1,{kind:'CPU',id},cpu,players);assert.deepEqual(ws.messages,[{type:'arena-start',id,kind:'CPU',players:{white:{name:'天地玄黄宇宙洪荒',icon:'king'},black:{name:'ABCDEFGH',icon:'knight'}}}]);assert.doesNotMatch(JSON.stringify(ws.messages),/private-|secret|evidence/);
});

test('Fumblez broadcast notification exposes only public names and icons',()=>{
 const id='12345678-1234-1234-1234-123456789abc',match={id,finishAt:100,profiles:{black:{name:'BLACK',icon:'king',comment:'private extra'},white:{name:'WHITE',icon:'knight'}},winner:'black',timeline:[{secret:true}]};
 const ws={readyState:1,a:{actor:'viewer'},messages:[],deserializeAttachment(){return this.a},serializeAttachment(a){this.a=a},send(v){this.messages.push(JSON.parse(v))}},ctx={getWebSockets:()=>[ws]};
 publishArenaStart(ctx,{},1,{kind:'FUMBLEZ',id},match);publishArenaStart(ctx,{},1,{kind:'FUMBLEZ',id},match);
 assert.deepEqual(ws.messages,[{type:'arena-start',id,kind:'FUMBLEZ',players:{white:{name:'WHITE',icon:'knight'},black:{name:'BLACK',icon:'king'}}}]);
});

test('notice reconnects on foreground and bfcache restore without duplicate sockets or background polling',()=>{
 const sockets=[],wEvents={},dEvents={},shown=[],keys=new Set();
 class WS{constructor(url){this.url=url;sockets.push(this)}close(){this.closed=true}}
 const element=()=>({style:{},append(){},setAttribute(){},remove(){}});
 const document={hidden:false,addEventListener:(n,f)=>dEvents[n]=f,createElement:element,querySelector:()=>null,body:{append:n=>shown.push(n)}};
 const window={addEventListener:(n,f)=>wEvents[n]=f};window.top=window;
 const script=withArenaStartNotice('<body></body>').match(/<script>([\s\S]*?)<\/script>/)[1];
 vm.runInNewContext(script,{window,document,location:{origin:'https://example.test',pathname:'/fumblez'},URL,WebSocket:WS,sessionStorage:{getItem:k=>keys.has(k)?'1':null,setItem:k=>keys.add(k)},setTimeout:()=>{}});
 assert.equal(sockets.length,1);wEvents.pageshow();assert.equal(sockets.length,1);
 document.hidden=true;dEvents.visibilitychange();assert.equal(sockets[0].closed,true);
 document.hidden=false;dEvents.visibilitychange();wEvents.pageshow();assert.equal(sockets.length,2);
 sockets[0].onclose();wEvents.pageshow();assert.equal(sockets.length,2);
 const data=JSON.stringify({type:'arena-start',id:'12345678-1234-1234-1234-123456789abc',kind:'FUMBLEZ'});
 sockets[0].onmessage({data});assert.equal(shown.length,0);sockets[1].onmessage({data});assert.equal(shown.length,1);
 sockets[1].onmessage({data});assert.equal(shown.length,1);
 wEvents.pagehide();assert.equal(sockets[1].closed,true);wEvents.pageshow();assert.equal(sockets.length,3);
 sockets[2].onclose();wEvents.pageshow();assert.equal(sockets.length,3);
});

 test('BattleRoyal start projects two to six names and icons, excludes participants, deduplicates',()=>{
 const id='12345678-1234-1234-1234-123456789abc';
 for(let size=2;size<=6;size++){
  const ring=Array.from({length:size},(_,i)=>'private-'+i),players=ring.map((id,i)=>({id,name:'Player'+i,icon:'guest',passwordHash:'secret'}));
  const match={broadcastId:id,finishedAt:null,state:{window:{kind:'opening'},battle:{ring}}};
  const socket=actor=>({readyState:1,a:{actor,role:'arena-notice'},messages:[],deserializeAttachment(){return this.a},serializeAttachment(a){this.a=a},send(v){this.messages.push(JSON.parse(v))}});
  const own=socket(ring[0]),viewer=socket('viewer'),ctx={getWebSockets:()=>[own,viewer]},slot={kind:'BATTLEROYAL',id};
  publishArenaStart(ctx,{},1,slot,match,players);publishArenaStart(ctx,{},1,slot,match,players);
  assert.deepEqual(own.messages,[]);assert.deepEqual(viewer.messages,[{type:'arena-start',id,kind:'BATTLEROYAL',players:players.map(p=>({name:p.name,icon:'guest'}))}]);assert.doesNotMatch(JSON.stringify(viewer.messages),/private-|secret/);
 }
 assert.match(withArenaStartNotice('<body></body>'),/battleroyal\/online\.html\?broadcast=/);
 });
