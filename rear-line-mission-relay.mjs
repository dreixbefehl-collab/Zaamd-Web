// Mission-only live board relay. No database snapshots, no CPU simulation,
// no timers or polling. Use the Durable Object Hibernation WebSocket API.
import {publicWatchAction} from './rear-line-spectator.mjs';
import {MISSION_WATCH_REQUIREMENTS,missionWatchUnlocked} from './rear-line-mission-unlock.mjs';
export const MISSION_HOST_MAX=10,MISSION_VIEW_MAX=3,MISSION_VIEW_TOTAL=6;
const hosts='mission-host',views='mission-view';
const idOK=id=>typeof id==='string'&&/^[0-9a-f-]{36}$/.test(id);
const pieces=new Set(['king','servant','guard','fighter','knight','scholar','general','officer','emperor','cannon','sword','shield','core_2','soldier']);
const sides=new Set(['white','black']);
const open=(ctx,tag)=>ctx.getWebSockets(tag).filter(ws=>ws.readyState===1);
const attachment=ws=>ws.deserializeAttachment();
const send=(ws,message)=>{if(ws.readyState===1)try{ws.send(JSON.stringify(message))}catch{}};
const close=(ws,reason)=>{try{ws.close(1000,reason)}catch{}};
const hostFor=(ctx,id)=>open(ctx,'mh:'+id)[0];
const viewersFor=(ctx,id)=>open(ctx,'mv:'+id);
const actorOK=actor=>typeof actor==='string'&&actor.length>0&&actor.length<=128;
export function missionWatchTargets(ctx){
 return open(ctx,hosts).map(ws=>attachment(ws)).filter(a=>a?.role==='host').map(({actor,id,mission})=>({actor,id,mission}));
}
export function connectMissionHost(ctx,actor,mission,ws){
 if(!actorOK(actor)||!Object.hasOwn(MISSION_WATCH_REQUIREMENTS,mission))return 'invalid_input';
 const all=open(ctx,hosts),prior=all.find(s=>attachment(s)?.actor===actor);
 if(!prior&&all.length>=MISSION_HOST_MAX)return 'watch_capacity';
 if(prior){endMissionSocket(ctx,prior);close(prior,'replaced')}
 const id=crypto.randomUUID();
 ctx.acceptWebSocket(ws,[hosts,'mh:'+id]);
 ws.serializeAttachment({role:'host',actor,id,mission});
 send(ws,{type:'watchers',count:0});
 return null;
}
export function connectMissionViewer(ctx,actor,id,progress,ws){
 if(!actorOK(actor)||!idOK(id))return 'invalid_input';
 const host=hostFor(ctx,id),a=host&&attachment(host);
 if(!a||a.actor===actor)return 'unavailable';
 if(!missionWatchUnlocked(a.mission,progress))return 'mission_locked';
 const all=open(ctx,views),prior=all.find(s=>attachment(s)?.actor===actor);
 const watching=viewersFor(ctx,id).filter(s=>s!==prior);
 if(watching.length>=MISSION_VIEW_MAX||all.filter(s=>s!==prior).length>=MISSION_VIEW_TOTAL)return 'watch_capacity';
 if(prior){endMissionSocket(ctx,prior);close(prior,'replaced')}
 ctx.acceptWebSocket(ws,[views,'mv:'+id]);
 ws.serializeAttachment({role:'viewer',actor,id});
 // Always request current board for a new viewer, not a stored history.
 send(host,{type:'watchers',count:watching.length+1,refresh:true});
 return null;
}
const bounded=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
export function sanitizeMissionBoard(s){
 if(!s||typeof s!=='object'||!Array.isArray(s.cells)||s.cells.length!==35||!Number.isInteger(s.round)||!bounded(s.round,1,100000)||!sides.has(s.turn))return null;
 const cells=[];
 for(const cell of s.cells){
  if(!Array.isArray(cell)||cell.length>2)return null;
  const row=[];
  for(const p of cell){
   if(!p||!pieces.has(p.k)||!sides.has(p.side)||!Number.isInteger(p.lv)||!bounded(p.lv,0,3)||![1,2,3].includes(p.form))return null;
   row.push({k:p.k,side:p.side,lv:p.lv,form:p.form,...(sides.has(p.original)?{original:p.original}:{})});
  }
  cells.push(row);
 }
 const score={white:s.score?.white,black:s.score?.black};
 if(!bounded(score.white,0,100)||!bounded(score.black,0,100))return null;
 if(s.result!==null&&s.result!==undefined&&!sides.has(s.result))return null;
 const revision=Number.isSafeInteger(s.revision)&&s.revision>=0?s.revision:null;
 const stock=['white','black'].every(k=>Number.isSafeInteger(s.stock?.[k])&&bounded(s.stock[k],0,100))?{white:s.stock.white,black:s.stock.black}:null;
 const display=s.display&&typeof s.display==='object'?Object.fromEntries(['white','black','status'].filter(k=>typeof s.display[k]==='string').map(k=>[k,s.display[k].slice(0,120)])):null;
 const story=s.story&&typeof s.story.line==='string'&&s.story.line.length<=500&&typeof s.story.name==='string'&&s.story.name.length<=80?{name:s.story.name,line:s.story.line,asset:['king','attendant','guard','fighter','knight','scholar','general','officer','emperor','cannon','sword','shield'].includes(s.story.asset)?s.story.asset:''}:null;
 return {cells,round:s.round,turn:s.turn,score,...(story?{story}:{}),...(stock?{stock}:{}),...(display?{display}:{}),...(s.result&&typeof s.resultReason==='string'?{resultReason:s.resultReason.slice(0,120)}:{}),result:s.result??null,...(revision===null?{}:{revision,lastAction:publicWatchAction(s.lastAction,revision)})};
}
export function relayMissionBoard(ctx,ws,message){
 const a=attachment(ws);
 if(a?.role!=='host'||!idOK(a.id)||hostFor(ctx,a.id)!==ws)return false;
 const recipients=viewersFor(ctx,a.id);
 if(!recipients.length)return false;
 if(typeof message!=='string'||message.length>8192)return false;
 let data;try{data=JSON.parse(message)}catch{return false}
 const board=sanitizeMissionBoard(data);
 if(!board)return false;
 for(const viewer of recipients)send(viewer,{type:'board',board});
 if(board.result){for(const viewer of recipients)close(viewer,'finished');close(ws,'finished')}
 return true;
}
export function endMissionSocket(ctx,ws){
 const a=attachment(ws);if(!a)return;
 if(a.role==='host'){
  for(const viewer of viewersFor(ctx,a.id)){send(viewer,{type:'ended'});close(viewer,'ended')}
 }else if(a.role==='viewer'){
  const host=hostFor(ctx,a.id);
  if(host)send(host,{type:'watchers',count:viewersFor(ctx,a.id).filter(v=>v!==ws).length});
 }
}
