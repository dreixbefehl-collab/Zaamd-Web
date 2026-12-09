// One browser-local BGM preference, independent of playback success and track selection.
export const BGM_KEY='zaamd-web.bgm.v1';
const preferenceScript=String.raw`<script id="zaamdBgmPreference">(()=>{
 if(window.ZaamdBgm)return;
 const key='zaamd-web.bgm.v1',legacy='zaamd-web.rear-music.v1',event='zaamd-bgm-change';
 let memory=null;
 function get(){for(const name of ['localStorage','sessionStorage'])try{const v=window[name].getItem(key);if(v==='on'||v==='off')return v==='on'}catch{}
 if(memory!==null)return memory;
 try{const v=JSON.parse(localStorage.getItem(legacy)||'null');if(typeof v?.on==='boolean')return v.on}catch{}return true}
 function set(on){on=!!on;memory=on;for(const name of ['localStorage','sessionStorage'])try{window[name].setItem(key,on?'on':'off');break}catch{}window.dispatchEvent(new Event(event))}
 function subscribe(fn){const read=()=>fn(get());window.addEventListener(event,read);window.addEventListener('storage',e=>{if(e.key===key||e.key===null)read()});window.addEventListener('pageshow',e=>{if(e.persisted)read()});return read}
 window.ZaamdBgm=Object.freeze({get,set,subscribe});
})();</script>`;
export function withSharedBgmPreference(html){
 if(html.includes('id="zaamdBgmPreference"'))return html;
 if(!html.includes('</head>'))throw Error('shared_bgm_head');
 // Preserve the exact </style></head> marker used by CPU/GAMER template derivation.
 const style=html.indexOf('<style>'),headEnd=html.indexOf('</head>');
 const at=style>=0&&style<headEnd?style:headEnd;
 return html.slice(0,at)+preferenceScript+html.slice(at);
}

 // The mission templates share the same audio controller. Keep battle tracks and result logic intact.
 export function withMissionBgm(html){
  const anchor="const audio=document.getElementById('bgm'),btn=document.getElementById('bgmToggle');";
  if(!html.includes(anchor))return html;
  const replace=(a,b)=>{if(html.split(a).length!==2)throw Error('mission_bgm_marker: '+a.slice(0,60));html=html.replace(a,()=>b)};
  const start=html.indexOf(anchor),end=html.indexOf("const menuTrack=",start);
  if(end<0)throw Error('mission_bgm_controller');
  html=html.slice(0,start)+anchor+"audio.volume=.45;function sync(){btn.textContent=window.ZaamdBgm.get()?'♫ BGM ON':'♫ BGM OFF';btn.setAttribute('aria-pressed',String(window.ZaamdBgm.get()))}audio.addEventListener('play',sync);audio.addEventListener('pause',sync);btn.addEventListener('click',()=>window.ZaamdBgm.set(!window.ZaamdBgm.get()));"+html.slice(end);
  replace("musicScene='menu',musicEnabled=false,","musicScene='menu',musicEnabled=window.ZaamdBgm.get(),");
  html=html.replaceAll("audio.play().catch(()=>{musicEnabled=false;sync()})","void missionBgmStart()");
  html=html.replaceAll("musicEnabled=true;setup()","musicEnabled=window.ZaamdBgm.get();setup()");
  const tail="audio.addEventListener('pause',musicLabel);";
  replace(tail,tail+String.raw`
   let missionBgmPending=false,missionBgmEpoch=0,missionPageHidden=false;
   async function missionBgmStart(){if(!musicEnabled||document.hidden||missionPageHidden)return;const token=++missionBgmEpoch;if(document.getElementById('characterGuide')?.open){missionBgmPending=true;return}if(musicScene==='battle'&&!currentBattle)battleSource();missionBgmPending=false;try{await audio.play();if(!musicEnabled||document.hidden||missionPageHidden||document.getElementById('characterGuide')?.open)audio.pause();}catch{if(token===missionBgmEpoch&&musicEnabled){missionBgmPending=true;btn.title='BGM ON：最初の操作で再生します。';}}sync();musicLabel()}
   function missionBgmApply(on){musicEnabled=on;if(on)void missionBgmStart();else{missionBgmEpoch++;missionBgmPending=false;audio.pause()}sync();musicLabel()}
   window.ZaamdBgm.subscribe(missionBgmApply);
   document.addEventListener('click',e=>{if(missionBgmPending&&musicEnabled&&!document.getElementById('characterGuide')?.open&&!e.target.closest('#characterGuide,#bgmToggle'))void missionBgmStart()});
   window.addEventListener('zaamd-character-guide-close',()=>{if(musicEnabled&&missionBgmPending)void missionBgmStart()});
   function missionSuspend(){missionBgmEpoch++;audio.pause()}
   document.addEventListener('visibilitychange',()=>{if(document.hidden)missionSuspend();else if(!missionPageHidden&&musicEnabled)void missionBgmStart()});
   window.addEventListener('pagehide',()=>{missionPageHidden=true;missionSuspend()});
   window.addEventListener('pageshow',()=>{missionPageHidden=false;if(!document.hidden&&musicEnabled)void missionBgmStart()});
   for(const event of ['play','playing'])audio.addEventListener(event,()=>{if(document.hidden||missionPageHidden)audio.pause()});
   document.addEventListener('DOMContentLoaded',()=>missionBgmApply(window.ZaamdBgm.get()),{once:true});
  `);
  return withSharedBgmPreference(html);
 }
