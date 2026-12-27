export const BATTLE_TRACKS=Object.freeze([
 {title:'Fumblez1',file:'../Fumblez1.mp3'},
 {title:'Fumblez2',file:'../Fumblez2.mp3'},
 {title:'Fumblez3',file:'../Fumblez3.mp3'},
 {title:'Fumblez4',file:'../Fumblez4.mp3'},
 {title:'ベビ・インスト',file:'../community-bgm/community-01.mp3'},
 {"title":"Overdriven Riffs","file":"../5Overdriven Riffs.mp3"},
 {"title":"Target Lock","file":"../6Target Lock.mp3"},
 {"title":"Target Lock2","file":"../7Target Lock2.mp3"},
 {"title":"Commander's Gambit","file":"../8Commander's Gambit.mp3"},
 {"title":"Heavy Metal Strategy","file":"../9Heavy Metal Strategy.mp3"},
 {"title":"Tactical Velocity","file":"../10Tactical Velocity.mp3"},
 {"title":"Doubt","file":"../11Doubt.mp3 （リミックス） (Remastered).mp3"},
 {"title":"Final Tactical Maneuver","file":"../12Final Tactical Maneuver.mp3"}
]);
export function shuffleTracks(random=Math.random,previous=null){
 const tracks=BATTLE_TRACKS.slice();
 for(let i=tracks.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[tracks[i],tracks[j]]=[tracks[j],tracks[i]];}
 if(tracks[0].file===previous){[tracks[0],tracks[1]]=[tracks[1],tracks[0]];}
 return tracks;
}
// Keep the menu catalog in the same order as SOUND / REAR LINE MUSIC.
export const MENU_TRACKS=Object.freeze([
 {
  "file": "1Dawn After the War (Remastered).mp3",
  "title": "Dawn After the War"
 },
 {
  "file": "5Overdriven Riffs.mp3",
  "title": "Overdriven Riffs"
 },
 {
  "file": "6Target Lock.mp3",
  "title": "Target Lock"
 },
 {
  "file": "7Target Lock2.mp3",
  "title": "Target Lock2"
 },
 {
  "file": "8Commander's Gambit.mp3",
  "title": "Commander's Gambit"
 },
 {
  "file": "9Heavy Metal Strategy.mp3",
  "title": "Heavy Metal Strategy"
 },
 {
  "file": "10Tactical Velocity.mp3",
  "title": "Tactical Velocity"
 },
 {
  "file": "11Doubt.mp3 （リミックス） (Remastered).mp3",
  "title": "Doubt"
 },
 {
  "file": "12Final Tactical Maneuver.mp3",
  "title": "Final Tactical Maneuver"
 },
 {
  "file": "STREET FLOWER2.mp3",
  "title": "STREET FLOWER"
 },
 {
  "file": "community-bgm/community-01.mp3",
  "title": "ベビ・インスト"
 },
 {
  "file": "community-bgm/community-02.mp3",
  "title": "少年のオルゴール"
 },
 {
  "file": "community-bgm/community-03.mp3",
  "title": "森と妖精"
 },
 {
  "file": "community-bgm/community-04.mp3",
  "title": "転がる歯車"
 },
 {
  "file": "novel-bgm/unit-deployment.mp3",
  "title": "Unit Deployment"
 },
 {
  "file": "novel-bgm/war-room-protocol.mp3",
  "title": "War Room Protocol"
 },
 {
  "file": "novel-bgm/unit-lockdown.m4a",
  "title": "Unit Lockdown"
 },
 {
  "file": "novel-bgm/tactical-aftermathematical-end.m4a",
  "title": "Tactical Aftermathematical End"
 },
 {
  "file": "Fumblez1.mp3",
  "title": "Fumblez1"
 },
 {
  "file": "Fumblez2.mp3",
  "title": "Fumblez2"
 },
 {
  "file": "Fumblez3.mp3",
  "title": "Fumblez3"
 },
 {
  "file": "Fumblez4.mp3",
  "title": "Fumblez4"
 }
]);
export const BATTLE_BAG_KEY='fumblez.battle-bgm-bag.v1';
// A shuffle bag is consumed across battles, not reset at each start.
function restoreBattleBag(storage){
 try{const s=JSON.parse(storage.getItem(BATTLE_BAG_KEY)||'null');const valid=new Set(BATTLE_TRACKS.map(t=>t.file));if(s&&valid.has(s.previous)&&Array.isArray(s.queue)&&s.queue.every(f=>valid.has(f)&&f!==s.previous)&&new Set(s.queue).size===s.queue.length)return {queue:s.queue.map(f=>BATTLE_TRACKS.find(t=>t.file===f)),previous:s.previous};}catch{}
 return {queue:[],previous:null};
}
// Same-origin browser preferences shared with the official top page.
export const MENU_DEFAULT='1Dawn After the War (Remastered).mp3';
export const SHARED_BGM_KEY='zaamd-web.bgm.v1';
export const MENU_HANDOFF_KEY='zaamd-web.fumblez-menu-handoff.v1';
const safeFile=file=>typeof file==='string'&&/^(?:(?:community-bgm|novel-bgm)\/)?[^/\\?#%]+\.(?:mp3|m4a)$/i.test(file)&&!file.includes('..');
export function readMenuMusic(local,session){
 let selected=null,handoff=null,enabled=true;
 try{selected=JSON.parse(local.getItem('zaamd-web.rear-music.v1')||'null');}catch{}
 let shared=null;for(const store of [local,session])try{const value=store.getItem(SHARED_BGM_KEY);if(value==='on'||value==='off'){shared=value;break;}}catch{}
 if(shared!==null)enabled=shared==='on';else if(typeof selected?.on==='boolean')enabled=selected.on;else try{enabled=local.getItem('fumblez.bgm')!=='off';}catch{}
 try{handoff=JSON.parse(session.getItem(MENU_HANDOFF_KEY)||'null');session.removeItem(MENU_HANDOFF_KEY);}catch{}
 const file=safeFile(selected?.file)?selected.file:MENU_DEFAULT;
 const valid=handoff?.file===file&&Number.isFinite(handoff.time)&&handoff.time>=0;
 return {file,title:valid&&typeof handoff.title==='string'?handoff.title:MENU_TRACKS.find(t=>t.file===file)?.title??file.split('/').at(-1),position:valid?handoff.time:0,enabled,mode:['repeat','all','shuffle'].includes(selected?.mode)?selected.mode:'repeat'};
}
export function matchMusicRandom(id){let state=2166136261;for(const c of String(id))state=Math.imul(state^c.charCodeAt(0),16777619)>>>0;return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};}
export function createBattleBgm(audio,notify=()=>{},random=Math.random,storage=null){
 // Match menu, main-game battle and other site background music.
 try{audio.volume=.45;}catch{}
 let {queue,previous}=restoreBattleBag(storage);
 let enabled=true,foreground=true,scene='idle',failures=0,menu=null,pendingSeek=null,menuQueue=[],avoidBattleFile=null;
 let openingTracks=[],openingIndex=0,sharedRandom=null,sharedQueue=[],sharedPrevious=null;
 let epoch=0,playingRequest=false,lastAttempt=-Infinity,lastRecovery=-Infinity,lastProgress=0,progressAt=Date.now();
 const active=()=>enabled&&foreground&&scene!=='idle';
 function resetSource(){epoch++;playingRequest=false;lastAttempt=-Infinity;lastProgress=0;progressAt=Date.now();}
 function setSource(src){resetSource();audio.src=src;}
 function clearSource(){resetSource();audio.pause();audio.removeAttribute('src');audio.load();}
 function play(gesture=false){if(!active()||playingRequest||(!gesture&&Date.now()-lastAttempt<1500))return;const token=epoch;lastAttempt=Date.now();playingRequest=true;try{Promise.resolve(audio.play()).then(()=>{if(token===epoch&&!active())audio.pause();}).catch(()=>{}).finally(()=>{if(token===epoch)playingRequest=false;});}catch{playingRequest=false;}}
 function bossSource(){const track=openingTracks[openingIndex];if(!track){scene='battle';audio.loop=false;advance();return;}setSource(musicUrl(track.file));notify(track.title);play();}
 function nextOpening(){openingIndex++;failures=0;bossSource();}
 function recover(){if(!active()||Date.now()-lastRecovery<(failures>=BATTLE_TRACKS.length?30000:2500))return;lastRecovery=Date.now();failures++;if(scene==='battle')advance();else if(scene==='boss'){openingIndex++;bossSource();}else if(menu){pendingSeek=Number(audio.currentTime)||pendingSeek||0;menuSource();}}
 function tick(){if(!active())return;const t=Number(audio.currentTime)||0;if(Math.abs(t-lastProgress)>.05){lastProgress=t;progressAt=Date.now();failures=0;}if(audio.error){recover();return;}if(audio.paused||audio.ended||!audio.getAttribute('src')){resume();return;}if(Date.now()-progressAt>12000){progressAt=Date.now();recover();}}
 function advance(){
  if(scene!=='battle'||!enabled)return;
  if(sharedRandom){if(!sharedQueue.length)sharedQueue=shuffleTracks(sharedRandom,sharedPrevious);const track=sharedQueue.shift();sharedPrevious=track.file;setSource(musicUrl(track.file));notify(track.title);play();return;}
  if(!queue.length)queue=shuffleTracks(random,previous);
  // Never restart the song that was just playing in the team editor.
  if(avoidBattleFile&&queue[0].file===avoidBattleFile){
   if(queue.length>1){queue.push(queue.shift());}
   else{
    // The last unplayed battle track was already heard in the menu.
    // Count that exposure as the end of this bag, then begin a fresh one.
    previous=queue.shift().file;queue=shuffleTracks(random,previous);
   }
  }
  avoidBattleFile=null;
  const track=queue.shift();previous=track.file;
  try{storage.setItem(BATTLE_BAG_KEY,JSON.stringify({queue:queue.map(t=>t.file),previous}));}catch{}
  setSource(musicUrl(track.file));notify(track.title);play();
 }
 function seek(){
  if(scene!=='menu'||pendingSeek===null||!(audio.readyState>=1))return;
  try{audio.currentTime=Number.isFinite(audio.duration)?Math.min(pendingSeek,Math.max(0,audio.duration-.1)):pendingSeek;pendingSeek=null;}catch{}
 }
 function menuSource(){
  if(!menu)return;
  setSource(musicUrl('../'+menu.file));
  notify(menu.title);seek();play();
 }
 function nextMenu(){
  if(scene!=='menu'||!enabled||!menu||menu.mode==='repeat')return;
  const old=menu.file;let track;
  if(menu.mode==='shuffle'){
   if(!menuQueue.length){menuQueue=MENU_TRACKS.filter(t=>t.file!==old);for(let i=menuQueue.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[menuQueue[i],menuQueue[j]]=[menuQueue[j],menuQueue[i]];}}
   track=menuQueue.shift();
  }else{const i=MENU_TRACKS.findIndex(t=>t.file===old);track=MENU_TRACKS[(i+1)%MENU_TRACKS.length];}
  if(!track)return;
  Object.assign(menu,track,{position:0});pendingSeek=0;
  try{const key='zaamd-web.rear-music.v1',saved=JSON.parse(storage.getItem(key)||'null');if(saved?.file===old&&saved.mode===menu.mode)storage.setItem(key,JSON.stringify({...saved,file:menu.file}));}catch{}
  menuSource();
 }
 function resume(gesture=false){
  if(!active())return;
  if(audio.error){recover();return;}
  if(!audio.getAttribute('src')){if(scene==='menu')menuSource();else if(scene==='boss')bossSource();else advance();}
  else if(audio.ended&&scene==='menu'&&menu?.mode!=='repeat')nextMenu();
  else if(audio.ended&&scene==='boss')nextOpening();
  else if(audio.ended&&scene==='battle')advance();
  else if(audio.paused!==false)play(gesture);
 }
 audio.addEventListener('loadedmetadata',seek);
 audio.addEventListener('ended',()=>{if(scene==='boss')nextOpening();else if(scene==='battle'){failures=0;advance();}else if(scene==='menu')nextMenu();});
 audio.addEventListener('error',recover);
 audio.addEventListener('playing',()=>{if(!active()){audio.pause();return;}progressAt=Date.now();});
 return {
  startMenu(track,position=0){
   if(scene==='menu'){resume();return;}
   scene='menu';menu=track;pendingSeek=Math.max(0,Number(position)||0);audio.loop=!['all','shuffle'].includes(menu.mode);try{audio.volume=.45;}catch{}
   if(enabled)menuSource();else clearSource();
  },
  menuPosition(){return scene==='menu'?(pendingSeek??(Number(audio.currentTime)||0)):null;},
  resume,tick,
  setForeground(value){foreground=!!value;if(!foreground)audio.pause();else resume();},
  startBoss(tracks=[{title:'STREET FLOWER',file:'../STREET FLOWER2.mp3'}],sharedId=null){sharedRandom=sharedId===null?null:matchMusicRandom(sharedId);sharedQueue=[];sharedPrevious=null;scene='boss';openingTracks=tracks.slice();openingIndex=0;failures=0;pendingSeek=null;audio.loop=false;if(enabled)bossSource();else clearSource();},
  start(menuFile=null){sharedRandom=null;scene='battle';avoidBattleFile=typeof menuFile==='string'?'../'+menuFile:null;failures=0;pendingSeek=null;audio.loop=false;try{audio.volume=.45;}catch{}if(enabled)advance();else clearSource();},
  stop(){scene='idle';avoidBattleFile=null;pendingSeek=null;clearSource();notify('');},
  setEnabled(value){enabled=!!value;if(!enabled){audio.pause();notify('');}else if(scene!=='idle'){failures=0;resume();}},
 };
}

const musicUrl=file=>new URL(file.replace(/^\.\.\//,'').split('/').map(encodeURIComponent).join('/'),'https://dreixbefehl-collab.github.io/Zaamd-Web/').href;
export function mountBattleRoyalMusic(){
 const audio=document.createElement('audio');audio.preload='auto';document.body.append(audio);
 let local=null,session=null;try{local=localStorage;}catch{}try{session=sessionStorage;}catch{}
 const menu=readMenuMusic(local,session);let enabled=menu.enabled,position=menu.position,scene='',hidden=false;
 const buttons=[document.querySelector('header'),document.querySelector('#game .topline')].filter(Boolean).map(parent=>{const b=document.createElement('button');b.type='button';b.className='br-bgm-toggle';b.setAttribute('aria-label','BGM ON/OFF');parent.append(b);return b;});
 const bgm=createBattleBgm(audio,title=>buttons.forEach(b=>b.title=title||'BGM ON/OFF'),Math.random,local);
 const sync=()=>{bgm.setEnabled(enabled);for(const b of buttons){b.textContent=enabled?'BGM ON':'BGM OFF';b.setAttribute('aria-pressed',String(enabled));}};
 let dialogue=false;
 const foreground=()=>bgm.setForeground(!document.hidden&&!hidden&&!dialogue);
 for(const b of buttons)b.onclick=()=>{enabled=!enabled;try{local?.setItem(SHARED_BGM_KEY,enabled?'on':'off');}catch{}sync();if(enabled)bgm.resume();};
 document.addEventListener('visibilitychange',foreground);window.addEventListener('pagehide',()=>{hidden=true;foreground();});window.addEventListener('pageshow',()=>{hidden=false;foreground();});
 window.addEventListener('storage',e=>{if(e.key===SHARED_BGM_KEY&&['on','off'].includes(e.newValue)){enabled=e.newValue==='on';sync();}});
 document.addEventListener('click',()=>bgm.resume(true));
 const watchdog=setInterval(()=>bgm.tick(),2000);
 window.addEventListener('pagehide',e=>{if(!e.persisted)clearInterval(watchdog)});
 let sceneKey=null;
 const setScene=(next,key=null,tracks=undefined,sharedId=null)=>{if(next===scene&&key===sceneKey)return;if(scene==='menu')position=bgm.menuPosition()??position;scene=next;sceneKey=key;if(next==='battle')bgm.start(menu.file);else if(next==='boss')bgm.startBoss(tracks,sharedId);else bgm.startMenu(menu,position);};
 sync();foreground();setScene('menu');return {setScene,setDialogue(value){const next=!!value;if(next===dialogue)return;dialogue=next;foreground();}};
}
