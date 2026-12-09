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
 {"title":"Final Tactical Maneuver","file":"../12Final Tactical Maneuver.mp3"},
 {"title":"Unit Deployment","file":"../novel-bgm/unit-deployment.mp3"},
 {"title":"War Room Protocol","file":"../novel-bgm/war-room-protocol.mp3"},
 {"title":"Unit Lockdown","file":"../novel-bgm/unit-lockdown.m4a"},
 {"title":"Tactical Aftermathematical End","file":"../novel-bgm/tactical-aftermathematical-end.m4a"}
]);
export function shuffleTracks(random=Math.random,previous=null){
 const tracks=BATTLE_TRACKS.slice();
 for(let i=tracks.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[tracks[i],tracks[j]]=[tracks[j],tracks[i]];}
 if(tracks[0].file===previous){[tracks[0],tracks[1]]=[tracks[1],tracks[0]];}
 return tracks;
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
 return {file,title:valid&&typeof handoff.title==='string'?handoff.title:file===MENU_DEFAULT?'Dawn After the War':file.split('/').at(-1),position:valid?handoff.time:0,enabled};
}
export function createBattleBgm(audio,notify=()=>{},random=Math.random){
 // Keep effect cues intelligible under the battle soundtrack.
 try{audio.volume=.45;}catch{}
 let enabled=true,scene='idle',queue=[],previous=null,failures=0,menu=null,pendingSeek=null;
 function play(){if(enabled&&scene!=='idle')audio.play().catch(()=>{});}
 function advance(){
  if(scene!=='battle'||!enabled)return;
  if(!queue.length)queue=shuffleTracks(random,previous);
  const track=queue.shift();previous=track.file;
  audio.src=track.file;notify(track.title);play();
 }
 function seek(){
  if(scene!=='menu'||pendingSeek===null||!(audio.readyState>=1))return;
  try{audio.currentTime=Number.isFinite(audio.duration)?Math.min(pendingSeek,Math.max(0,audio.duration-.1)):pendingSeek;pendingSeek=null;}catch{}
 }
 function menuSource(){
  if(!menu)return;
  audio.src='../'+menu.file.split('/').map(encodeURIComponent).join('/');
  notify(menu.title);seek();play();
 }
 function resume(){
  if(scene==='idle'||!enabled)return;
  if(!audio.getAttribute('src')||audio.error){if(scene==='menu'){if(!audio.error)menuSource();}else advance();}
  else if(audio.paused!==false)play();
 }
 audio.addEventListener('loadedmetadata',seek);
 audio.addEventListener('ended',()=>{if(scene==='battle'){failures=0;advance();}});
 audio.addEventListener('error',()=>{if(scene==='battle'&&enabled&&++failures<BATTLE_TRACKS.length)advance();else notify('');});
 return {
  startMenu(track,position=0){
   if(scene==='menu'){resume();return;}
   scene='menu';menu=track;pendingSeek=Math.max(0,Number(position)||0);audio.loop=true;try{audio.volume=1;}catch{}
   if(enabled)menuSource();
  },
  menuPosition(){return scene==='menu'?(pendingSeek??(Number(audio.currentTime)||0)):null;},
  resume,
  start(){scene='battle';queue=[];failures=0;pendingSeek=null;audio.loop=false;try{audio.volume=.45;}catch{}advance();},
  stop(){scene='idle';pendingSeek=null;audio.pause();audio.removeAttribute('src');audio.load();notify('');},
  setEnabled(value){enabled=!!value;if(!enabled){audio.pause();notify('');}else if(scene!=='idle'){failures=0;resume();}},
 };
}
