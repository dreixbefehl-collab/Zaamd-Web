import {withSharedBgmPreference} from './shared-bgm.mjs';
// Reuse the single menu/battle audio element; media remains on GitHub Pages.
export function soundCatalog(html){
 return [...html.matchAll(/data-file="([^"]+)" data-title="([^"]+)"/g)].map(([,file,title])=>({file,title}));
}
const style='<style>#rearMusicPlayer{margin:4px 0 10px;padding:10px;border:1px solid #9c8858;border-radius:8px;background:#202938;color:#e6d4a0;text-align:left}#rearMusicPlayer strong{font-size:12px;letter-spacing:.08em}#rearMusicPlayer select{width:100%;min-width:0;min-height:38px;font:inherit;font-size:13px;color:#eee;background:#10141b;border:1px solid #695e46;border-radius:5px;padding:5px}#rearMusicControls{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin-top:7px}#rearMusicControls button{min-height:40px;border:1px solid #9c8858;border-radius:5px;background:#151b25;color:#e6d4a0;font:inherit;font-size:12px;padding:4px}#rearMusicPlay{grid-column:span 2}#rearMusicState{font-size:12px;margin:4px 0;text-align:left;color:#c1c8d4}</style>';
const markup='<section id="rearMusicPlayer" aria-label="REAR LINE BGM"><strong>♫ REAR LINE MUSIC</strong><select id="rearMusicTrack" aria-label="楽曲を選択"></select><div id="rearMusicControls"><button id="rearMusicPrev" type="button" aria-label="前の曲">◀◀</button><button id="rearMusicPlay" type="button" aria-pressed="false">▶ 再生</button><button id="rearMusicNext" type="button" aria-label="次の曲">▶▶</button></div><select id="rearMusicMode" aria-label="再生モード"><option value="repeat">1曲リピート</option><option value="all">全曲連続再生</option><option value="shuffle">ランダム再生</option></select><p id="rearMusicState" role="status">BGM OFF</p></section>';
export function withRearMusic(html,soundHtml){
 const catalog=soundCatalog(soundHtml??'');
 if(!catalog.length)return html;
 const replace=(a,b)=>{if(html.split(a).length!==2)throw Error('REAR MUSIC marker: '+a.slice(0,45));html=html.replace(a,()=>b)};
 replace('</head>',style+'</head>');
 replace('<iframe id="rearLineHomeFrame"',markup+'<iframe id="rearLineHomeFrame"');
 replace("audio.loop=scene==='menu';if(scene==='menu'){audio.src=encodeURIComponent(menuTrack);currentBattle=null}","audio.loop=scene==='menu'&&rearMode==='repeat';if(scene==='menu'){rearMenuSource();currentBattle=null}");
 replace("if(musicScene==='battle'&&musicEnabled){battleSource();audio.play().catch(()=>{musicEnabled=false;sync()})}","if(musicScene==='battle'&&musicEnabled){battleSource();audio.play().catch(()=>{musicEnabled=false;sync()})}else if(musicScene==='menu'&&musicEnabled&&rearMode!=='repeat'){rearStep(1,true)}");
 replace("audio.paused?'♫ BGM OFF':'♫ BGM ON';b.setAttribute('aria-pressed',String(!audio.paused))","window.ZaamdBgm.get()?'♫ BGM ON':'♫ BGM OFF';b.setAttribute('aria-pressed',String(window.ZaamdBgm.get()))");
 const toggleStart=html.indexOf('async function toggleMusic(){'),toggleEnd=html.indexOf('for(const b of musicButtons)b.addEventListener',toggleStart);
 if(toggleStart<0||toggleEnd<0)throw Error('REAR MUSIC toggle marker');
 html=html.slice(0,toggleStart)+'async function toggleMusic(){window.ZaamdBgm.set(!window.ZaamdBgm.get())}'+html.slice(toggleEnd);
 html=html.replaceAll("audio.play().catch(()=>{musicEnabled=false;sync()})","void rearStart()");
 const source=[
  'const rearTracks='+JSON.stringify(catalog).replace(/</g,'\\u003c')+';',
  'const rearKey="zaamd-web.rear-music.v1",rearSelect=document.getElementById("rearMusicTrack"),rearModeSelect=document.getElementById("rearMusicMode"),rearPlay=document.getElementById("rearMusicPlay"),rearState=document.getElementById("rearMusicState");',
  'let rearIndex=0,rearMode="repeat",rearWanted=window.ZaamdBgm.get(),rearHistory=[],rearQueue=[],rearEpoch=0,rearPending=false,rearPageHidden=false;',
  'try{const saved=JSON.parse(localStorage.getItem(rearKey)||"null");if(saved){const i=rearTracks.findIndex(t=>t.file===saved.file);if(i>=0)rearIndex=i;if(["repeat","all","shuffle"].includes(saved.mode))rearMode=saved.mode;}}catch{}',
  'function rearSave(){try{localStorage.setItem(rearKey,JSON.stringify({file:rearTracks[rearIndex].file,mode:rearMode,on:rearWanted}))}catch{}}',
  'function rearMenuSource(){audio.loop=rearMode==="repeat";const src=rearTracks[rearIndex].file.split("/").map(encodeURIComponent).join("/");if(audio.getAttribute("src")!==src)audio.src=src;rearSelect.value=String(rearIndex);rearModeSelect.value=rearMode;}',
  'function rearSync(){const playing=musicScene==="menu"&&!audio.paused;rearPlay.textContent=rearWanted?"Ⅱ 停止":"▶ 再生";rearPlay.setAttribute("aria-pressed",String(rearWanted));rearState.textContent=playing?"再生中： "+rearTracks[rearIndex].title:rearWanted?"BGM ON：再生待ち":"BGM OFF";}',
  'async function rearStart(){if(!rearWanted||document.hidden||rearPageHidden)return;const epoch=++rearEpoch;musicEnabled=true;if((document.getElementById("characterGuide")?.open||document.getElementById("christmasSkit")?.open)){rearPending=true;sync();rearSync();return}if(musicScene==="battle"&&!currentBattle)battleSource();rearPending=false;try{await audio.play();if(!rearWanted||document.hidden||rearPageHidden||(document.getElementById("characterGuide")?.open||document.getElementById("christmasSkit")?.open))audio.pause();}catch{if(epoch!==rearEpoch)return;rearPending=rearWanted;sync();rearSync();rearState.textContent="BGM ON：最初の操作で再生します。"}}',
  'function rearChoose(index,play){if(musicScene!=="menu"||!rearTracks[index])return;rearIndex=index;rearMenuSource();rearSave();if(play)void rearStart();else rearSync();}',
  'function rearStep(direction,ended=false){if(musicScene!=="menu")return;let index;if(rearMode==="shuffle"){if(direction<0&&rearHistory.length){index=rearHistory.pop();rearQueue.unshift(rearIndex)}else{if(!rearQueue.length){rearQueue=rearTracks.map((_,i)=>i).filter(i=>i!==rearIndex);for(let j=rearQueue.length-1;j>0;j--){const k=Math.floor(Math.random()*(j+1));[rearQueue[j],rearQueue[k]]=[rearQueue[k],rearQueue[j]]}}index=rearQueue.shift()??rearIndex;rearHistory.push(rearIndex);if(rearHistory.length>rearTracks.length*2)rearHistory.shift()}}else index=(rearIndex+direction+rearTracks.length)%rearTracks.length;rearChoose(index,musicEnabled||ended);}',
  'for(const [i,t] of rearTracks.entries()){const option=document.createElement("option");option.value=String(i);option.textContent=t.title;rearSelect.append(option)}',
  'rearMenuSource();rearSync();rearSelect.onchange=()=>{rearQueue=[];rearHistory=[];rearChoose(Number(rearSelect.value),musicEnabled)};',
  'rearModeSelect.onchange=()=>{rearMode=rearModeSelect.value;rearQueue=[];rearHistory=[];if(musicScene==="menu")audio.loop=rearMode==="repeat";rearSave()};',
  'document.getElementById("rearMusicPrev").onclick=()=>rearStep(-1);document.getElementById("rearMusicNext").onclick=()=>rearStep(1);',
  'rearPlay.onclick=()=>{if(musicScene!=="menu")return;void toggleMusic()};',
  'for(const event of ["play","pause","ended","playing"])audio.addEventListener(event,rearSync);audio.addEventListener("error",()=>{if(musicScene==="menu"){rearPending=rearWanted;sync();rearSync();rearState.textContent="音源を読み込めませんでした。"}});',
  'function rearSuspend(){rearEpoch++;audio.pause();rearSync()}document.addEventListener("visibilitychange",()=>{if(document.hidden)rearSuspend();else if(!rearPageHidden&&rearWanted)void rearStart()});window.addEventListener("pagehide",()=>{rearPageHidden=true;rearSuspend()});window.addEventListener("pageshow",()=>{rearPageHidden=false;if(!document.hidden&&rearWanted)void rearStart()});for(const event of ["play","playing"])audio.addEventListener(event,()=>{if(document.hidden||rearPageHidden)audio.pause()});',
  'function rearApply(on){rearWanted=on;musicEnabled=on;rearSave();if(on)void rearStart();else{rearEpoch++;rearPending=false;audio.pause()}sync();rearSync();musicLabel()}window.ZaamdBgm.subscribe(rearApply);function rearInitial(){rearApply(window.ZaamdBgm.get())}if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",rearInitial,{once:true});else queueMicrotask(rearInitial);document.addEventListener("click",e=>{if(rearPending&&rearWanted&&!(document.getElementById("characterGuide")?.open||document.getElementById("christmasSkit")?.open)&&!e.target.closest("#characterGuide,#bgmToggle,#lcBGM,#rearMusicPlayer"))void rearStart()});window.addEventListener("zaamd-character-guide-close",()=>{if(rearPending&&rearWanted)void rearStart()});'
 ].join('\n');
 replace("audio.addEventListener('pause',musicLabel);const units=", "audio.addEventListener('pause',musicLabel);"+source+"const units=");
 return withSharedBgmPreference(html);
}
