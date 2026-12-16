import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {missionWatchClientSource,withMissionWatchClient} from './rear-line-mission-client.mjs';
import {connectMissionHost,connectMissionViewer,missionWatchTargets,relayMissionBoard,endMissionSocket,MISSION_VIEW_MAX,sanitizeMissionBoard} from './rear-line-mission-relay.mjs';
const sockets=[];
const ctx={acceptWebSocket(ws,tags){ws.tags=tags;sockets.push(ws)},getWebSockets(tag){return sockets.filter(ws=>ws.tags.includes(tag))}};
const socket=()=>({readyState:1,messages:[],serializeAttachment(a){this.a=structuredClone(a)},deserializeAttachment(){return this.a},send(s){this.messages.push(JSON.parse(s))},close(){this.readyState=3}});
const h=socket();
assert.equal(connectMissionHost(ctx,'host','mission02',h),null);
const [{id,mission}]=missionWatchTargets(ctx);assert.equal(mission,'mission02');
assert.deepEqual(h.messages,[{type:'watchers',count:0}]);
const board={cells:Array.from({length:35},()=>[]),round:1,turn:'white',score:{white:0,black:0},result:null};
board.cells[32]=[{k:'fighter',side:'white',lv:1,form:1,private:'never forward'}];
assert.equal(relayMissionBoard(ctx,h,JSON.stringify(board)),false);
assert.equal(connectMissionViewer(ctx,'locked',id,['training'],socket()),'mission_locked');
assert.equal(connectMissionViewer(ctx,'host',id,['training','mission01'],socket()),'unavailable');
const v=socket(),progress=['training','mission01'];
assert.equal(connectMissionViewer(ctx,'viewer',id,progress,v),null);
assert.deepEqual(h.messages.at(-1),{type:'watchers',count:1,refresh:true});
assert.equal(relayMissionBoard(ctx,v,JSON.stringify(board)),false);
assert.equal(relayMissionBoard(ctx,h,JSON.stringify(board)),true);
assert.equal(v.messages[0].board.cells[32][0].private,undefined);
assert.equal(relayMissionBoard(ctx,h,'bad'),false);
assert.equal(sanitizeMissionBoard({...board,cells:[]}),null);
const extra=[];
for(let i=1;i<MISSION_VIEW_MAX;i++){const s=socket();assert.equal(connectMissionViewer(ctx,'v'+i,id,progress,s),null);extra.push(s)}
assert.equal(connectMissionViewer(ctx,'overflow',id,progress,socket()),'watch_capacity');
endMissionSocket(ctx,v);v.close();for(const s of extra){endMissionSocket(ctx,s);s.close()}
assert.deepEqual(h.messages.at(-1),{type:'watchers',count:0});
assert.equal(relayMissionBoard(ctx,h,JSON.stringify(board)),false);
const last=socket();assert.equal(connectMissionViewer(ctx,'viewer',id,progress,last),null);
endMissionSocket(ctx,h);h.close();assert.equal(last.readyState,3);assert.deepEqual(last.messages.at(-1),{type:'ended'});assert.deepEqual(missionWatchTargets(ctx),[]);
console.log('Mission relay: zero viewers, locked viewer, read-only, bounded fanout, disconnect and sanitized board passed');

for(const name of ['mission','mission02','mission03','mission04','mission05','mission06','mission07','mission08','mission08win']){
 const html=readFileSync(name+'.html','utf8');const patched=withMissionWatchClient(html,name);
 assert.ok(patched.includes("missionWatchClient.committed(a,i,'core_level',turn)"),name+' core level');
 assert.ok(patched.includes("missionWatchClient.committed(a,i,'revive',turn)"),name+' revive');
 assert.ok(patched.includes("missionWatchClient.committed(i,i,'deploy',turn)"),name+' deploy');
 assert.ok(patched.split('missionWatchClient.committed(').length>=5,name+' committed hooks');
 assert.equal(patched.split('missionWatchClient.afterCommit()').length,2);
}
const raw={...board,revision:2,lastAction:{kind:'move',a:32,b:27,side:'white',revision:2,private:'never forward'}};
assert.deepEqual(sanitizeMissionBoard(raw).lastAction,{kind:'move',side:'white',revision:2,a:32,b:27});
assert.equal(sanitizeMissionBoard({...raw,lastAction:{...raw.lastAction,a:99}}).lastAction,null);
assert.equal(sanitizeMissionBoard({...raw,lastAction:{...raw.lastAction,revision:1}}).lastAction,null);
let hostSocket;const sent=[],state={...structuredClone(board),phase:'play'};
const ctx2={URL,location:{origin:'https://test.invalid'},window:{addEventListener(){}},document:{getElementById(){return null}},WebSocket:class{constructor(){hostSocket=this;this.readyState=1;}send(s){sent.push(JSON.parse(s))}close(){}}};
const client=vm.runInNewContext(missionWatchClientSource+';createMissionWatchClient("mission02",()=>state)',{...ctx2,state});
client.changed();assert.equal(sent.length,0);
hostSocket.onmessage({data:JSON.stringify({type:'watchers',count:1,refresh:true})});
assert.equal(sent.length,1);assert.equal(sent[0].revision,1);assert.equal(sent[0].lastAction,null);
client.committed(32,27,'move','white',undefined,true);state.cells[27]=state.cells[32];state.cells[32]=[];state.turn='black';client.changed();client.afterCommit();
assert.equal(sent.length,2);assert.equal(sent[1].revision,2);assert.equal(sent[1].lastAction.kind,'move');
client.changed();assert.equal(sent.length,2);
hostSocket.onmessage({data:JSON.stringify({type:'watchers',count:2,refresh:true})});
assert.equal(sent.length,3);assert.equal(sent[2].revision,2);assert.equal(sent[2].lastAction,null);
hostSocket.onmessage({data:JSON.stringify({type:'watchers',count:0})});client.committed(27,22,'move','white',undefined,true);state.cells[22]=state.cells[27];state.cells[27]=[];client.afterCommit();assert.equal(sent.length,3);
console.log('Mission committed action metadata, template hooks, no-viewer suppression, dedup, refresh and sanitization passed');

hostSocket.onmessage({data:JSON.stringify({type:'watchers',count:1,refresh:true})});const beforeFinal=sent.length;
client.committed(22,17,'shoot','white',undefined,true);state.cells[17]=state.cells[22];state.cells[22]=[];client.finish('white');
assert.equal(sent.length,beforeFinal+1);assert.equal(sent.at(-1).result,'white');assert.equal(sent.at(-1).lastAction.kind,'shoot');assert.equal(sanitizeMissionBoard(sent.at(-1)).lastAction.kind,'shoot');
console.log('Final mission action is retained without replay history');

const visual=sanitizeMissionBoard({...board,stock:{white:2,black:1,private:7},display:{white:'PLAYER / KING',black:'CPU / KNIGHT',status:'残り 3 手',secret:'never'},story:{asset:'attendant',name:'レイ・コール',line:'行こう！',private:'never'},result:'white',resultReason:'目標達成'});
assert.deepEqual(visual.stock,{white:2,black:1});assert.deepEqual(visual.display,{white:'PLAYER / KING',black:'CPU / KNIGHT',status:'残り 3 手'});assert.deepEqual(visual.story,{asset:'attendant',name:'レイ・コール',line:'行こう！'});assert.equal(visual.resultReason,'目標達成');assert.equal(sanitizeMissionBoard({...board,story:{asset:'../bad',name:'x',line:'x'}}).story.asset,'');
