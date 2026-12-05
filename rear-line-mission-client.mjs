// The only normal mission data sent is a changed, public board with viewers present.
export function createMissionWatchClient(mission,read){
 let socket=null,watchers=0,last='',started=false;
 function stop(){const old=socket;socket=null;watchers=0;last='';if(old)try{old.close()}catch{}}
 function reset(){stop();started=false}
 function publish(result=null,force=false){
  if(!socket||socket.readyState!==1||!watchers)return;
  try{
   const s=read();
   if(!result&&s.phase!=='play')return;
   const data=JSON.stringify({cells:s.cells.map(cell=>cell.map(p=>({k:p.k,side:p.side,lv:p.lv,form:p.form??1}))),round:s.round,turn:s.turn,score:{white:s.score.white,black:s.score.black},result});
   if(force||last!==data){socket.send(data);last=data}
  }catch{}
 }
 function connect(){
  if(started)return;started=true;
  try{
   const url=new URL('/rear-mission-socket',location.origin);url.protocol=url.protocol==='https:'?'wss:':'ws:';
   url.searchParams.set('role','host');url.searchParams.set('mission',mission);
   const ws=new WebSocket(url.href);socket=ws;
   ws.onopen=()=>{if(socket===ws)notice('◉ 観戦公開中')};
   ws.onmessage=e=>{if(socket!==ws)return;try{const m=JSON.parse(e.data);if(m.type==='watchers'&&Number.isInteger(m.count)){watchers=m.count;notice(watchers?'◉ 観戦中 '+watchers+'人':'◉ 観戦公開中');if(watchers&&m.refresh)publish(null,true)}}catch{}};
   ws.onclose=()=>{if(socket===ws){socket=null;watchers=0;notice('')}};
   ws.onerror=()=>{if(socket===ws)notice('')};
  }catch{}
 }
 function notice(text){const el=document.getElementById('missionWatchNotice');if(el){el.textContent=text;el.hidden=!text}}
 function changed(){if(read().phase==='play'){connect();publish()}}
 function finish(winner){publish(winner,true);stop();notice('')}
 window.addEventListener('pagehide',reset);
 return {reset,changed,finish};
}
export function withMissionWatchClient(html,mission){
 const anchors=['function setup(){','function render(){','function finish(w,why){'];
 if(anchors.some(a=>html.split(a).length!==2))throw Error('mission_watch_template_changed');
 const init=createMissionWatchClient.toString()+';const missionWatchClient=createMissionWatchClient('+JSON.stringify(mission)+',()=>({phase,cells,round,turn,score}));';
 return html.replace('function setup(){',()=>init+'function setup(){missionWatchClient.reset();')
 .replace('function render(){','function render(){missionWatchClient.changed();')
 .replace('function finish(w,why){','function finish(w,why){missionWatchClient.finish(w);')
 .replace('<div class="mission-tools">','<p id="missionWatchNotice" hidden style="color:#e6d4a0;font:11px system-ui;margin:0;text-align:center"></p><div class="mission-tools">');
}
