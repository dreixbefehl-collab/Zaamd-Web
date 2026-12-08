// Device-local display preferences. No requests, reloads or game-state changes.
const style=String.raw`<style id="zaamd-screen-settings">
:root{--zaamd-extra-top:0px;--zaamd-extra-bottom:0px;--zaamd-fit-h:100svh}
html[data-zaamd-screen-top] body{padding-top:var(--zaamd-extra-top)}
html[data-zaamd-screen-bottom] body{padding-bottom:var(--zaamd-extra-bottom)}
#zaamdScreenOpen{box-sizing:border-box;width:auto;min-width:0;min-height:26px;padding:4px 6px;margin:0;border:1px solid #a38d60;border-radius:5px;background:#26313e;color:#f5dea0;font:700 11px/1.2 system-ui,sans-serif;white-space:nowrap;cursor:pointer}
#zaamdScreenOpen[data-home]{display:block;margin:3px auto}
#game .remote-audio-controls:has(#zaamdScreenOpen){grid-template-columns:repeat(4,minmax(0,1fr))}
#game .remote-audio-controls:has(#zaamdScreenOpen) #battleFullscreen{display:none}
#trPage .compact-training-tools:has(#zaamdScreenOpen){display:flex;flex-wrap:wrap;justify-content:center}
#characterGuideHeader:has(#zaamdScreenOpen){flex-wrap:wrap}
#characterGuide{top:var(--zaamd-extra-top);bottom:var(--zaamd-extra-bottom);max-height:min(82dvh,calc(var(--zaamd-fit-h) - 100px))}
#zaamdScreenDialog{box-sizing:border-box;position:fixed;inset:var(--zaamd-extra-top) 0 var(--zaamd-extra-bottom);margin:auto;width:min(94vw,340px);max-height:max(120px,calc(var(--zaamd-fit-h) - 16px));overflow:auto;padding:12px;background:#151d29;color:#eee;border:1px solid #c9b579;border-radius:12px;font:14px/1.4 system-ui,sans-serif;text-align:left;z-index:12000}
#zaamdScreenDialog::backdrop{background:#080b10aa}
#zaamdScreenDialog h2{font-size:16px;color:#f5dea0;margin:0 0 6px;text-align:center}
#zaamdScreenDialog p{font-size:12px;margin:5px 0;color:#ddd}
#zaamdScreenDialog label{display:flex;justify-content:space-between;align-items:center;margin-top:8px}
#zaamdScreenDialog input[type=range]{display:block;width:100%;padding:0;margin:4px 0;accent-color:#e6d4a0;min-height:28px}
#zaamdScreenDialog button{display:block;width:100%;min-height:34px;margin:5px 0 0;padding:5px;border:1px solid #a38d60;border-radius:5px;background:#26313e;color:#f5dea0;font:inherit;cursor:pointer}
#zaamdScreenDialog [hidden]{display:none!important}
#zaamdScreenDone{background:#e6d4a0!important;color:#151b25!important;font-weight:700!important}
#zaamdScreenPreview{display:flex;flex-direction:column;align-items:center;justify-content:center;box-sizing:border-box;width:70px;height:140px;margin:5px auto;border:1px solid #8e8062;background:#101620;border-radius:5px;overflow:hidden}
#zaamdScreenPreviewTop,#zaamdScreenPreviewBottom{width:100%;flex:none;background:#647080}
#zaamdScreenPreviewGame{flex:1;min-height:0;display:grid;place-items:center;width:100%;color:#e6d4a0;font-size:10px}
#zaamdScreenPreviewGame span{height:95%;aspect-ratio:1/2;max-width:95%;border:1px solid #b6a171;background:#263444;display:grid;place-items:center}
@media(max-height:480px){#zaamdScreenPreview{display:none}}
/* Ordinary spectator pages use the same safe portrait frame. */
html[data-zaamd-screen-kind="watch"] main{width:min(100%,calc(var(--zaamd-fit-h)/2),480px);padding:4px 6px;margin:0 auto}
html[data-zaamd-screen-kind="watch"] #watchBoard{width:min(100%,390px,max(160px,calc((var(--zaamd-fit-h) - 280px)*5/7)));max-width:100%;margin:3px auto}
</style>`;
const markup='<button type="button" id="zaamdScreenOpen" data-home>画面設定</button><dialog id="zaamdScreenDialog" aria-labelledby="zaamdScreenTitle"><h2 id="zaamdScreenTitle">画面設定</h2><p>ブラウザの操作バーなどで画面が隠れる場合は調整してください。</p><div id="zaamdScreenPreview" aria-hidden="true"><div id="zaamdScreenPreviewTop"></div><div id="zaamdScreenPreviewGame"><span>GAME</span></div><div id="zaamdScreenPreviewBottom"></div></div><label for="zaamdScreenTop">上部余白 <output id="zaamdScreenTopValue"></output></label><input id="zaamdScreenTop" type="range" min="0" max="120" step="5" value="0"><label for="zaamdScreenBottom">下部余白 <output id="zaamdScreenBottomValue"></output></label><input id="zaamdScreenBottom" type="range" min="0" max="180" step="5" value="0"><button type="button" id="zaamdScreenReset">標準に戻す</button><button type="button" id="zaamdScreenFull" hidden>全画面表示</button><p id="zaamdScreenStatus" role="status"></p><button type="button" id="zaamdScreenDone">設定完了</button></dialog>';
const script=String.raw`<script id="zaamd-screen-settings-script">(()=>{
const key='zaamd-web.screen.v1',root=document.documentElement,$=id=>document.getElementById(id),open=$('zaamdScreenOpen'),dialog=$('zaamdScreenDialog'),main=document.querySelector('main')||document.body;if(!open||!dialog||!main)return;
const top=$('zaamdScreenTop'),bottom=$('zaamdScreenBottom'),full=$('zaamdScreenFull'),embedded=window.parent!==window;
function clamp(v,max){return Math.min(max,Math.max(0,Math.round((Number(v)||0)/5)*5))}
function read(){try{const v=JSON.parse(localStorage.getItem(key)||'{}');return {top:clamp(v?.top,120),bottom:clamp(v?.bottom,180)}}catch{return {top:0,bottom:0}}}
let state=read();
function apply(save=false){top.value=state.top;bottom.value=state.bottom;$('zaamdScreenTopValue').textContent=state.top+'px';$('zaamdScreenBottomValue').textContent=state.bottom+'px';$('zaamdScreenPreviewTop').style.height=(state.top/5)+'px';$('zaamdScreenPreviewBottom').style.height=(state.bottom/5)+'px';
 root.style.setProperty('--zaamd-extra-top',state.top+'px');root.style.setProperty('--zaamd-extra-bottom',state.bottom+'px');
 root.toggleAttribute('data-zaamd-screen-top',!embedded&&state.top>0);root.toggleAttribute('data-zaamd-screen-bottom',!embedded&&state.bottom>0);
 root.style.setProperty('--zaamd-fit-h','max(0px, calc(min(100svh, var(--zaamd-visual-h, 100svh)) - '+(state.top+state.bottom)+'px))');
 if(save)try{localStorage.setItem(key,JSON.stringify(state))}catch{$('zaamdScreenStatus').textContent='このブラウザでは設定を保存できません。'}
 window.dispatchEvent(new Event('zaamd-screen-change'));
}
function moveButton(){const guide=document.querySelector('#characterGuide[open] #characterGuideHeader'),training=document.querySelector('#trPage:not([hidden]) #trLesson:not([hidden]) .compact-training-tools'),local=document.querySelector('#lcPage:not([hidden]) .mission-audio-controls,#lcPage:not([hidden]) .lc-audio-controls'),remote=document.querySelector('#game.battle-active:not([hidden]) .remote-audio-controls'),target=guide||training||local||remote||main;
 open.toggleAttribute('data-home',target===main);if(open.parentNode!==target){if(target===main)target.prepend(open);else target.append(open)}
}
const observer=new MutationObserver(moveButton);observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open','hidden','class']});moveButton();
open.addEventListener('click',()=>{if(!dialog.open){$('zaamdScreenStatus').textContent='';try{dialog.showModal()}catch{dialog.setAttribute('open','')}}});
top.addEventListener('input',()=>{state.top=clamp(top.value,120);apply(true)});bottom.addEventListener('input',()=>{state.bottom=clamp(bottom.value,180);apply(true)});
$('zaamdScreenReset').onclick=()=>{state={top:0,bottom:0};apply(true)};$('zaamdScreenDone').onclick=()=>dialog.close();
// A same-origin CPU frame can request fullscreen on its parent document
// so the match status and cancellation controls remain available.
let fullDoc=document;try{if(embedded&&parent.location.origin===location.origin)fullDoc=parent.document}catch{}
function syncFull(){full.hidden=!fullDoc.fullscreenEnabled||!fullDoc.documentElement.requestFullscreen;full.textContent=fullDoc.fullscreenElement?'全画面解除':'全画面表示'}
full.onclick=async()=>{try{if(fullDoc.fullscreenElement)await fullDoc.exitFullscreen();else await fullDoc.documentElement.requestFullscreen()}catch{$('zaamdScreenStatus').textContent='このブラウザでは全画面表示できません。'}syncFull()};fullDoc.addEventListener('fullscreenchange',syncFull);window.addEventListener('pagehide',()=>fullDoc.removeEventListener('fullscreenchange',syncFull),{once:true});syncFull();
function viewport(){let h=window.visualViewport?.height||innerHeight;try{if(embedded)h=parent.visualViewport?.height||parent.innerHeight}catch{}root.style.setProperty('--zaamd-visual-h',Math.floor(h)+'px')}
window.addEventListener('resize',viewport);window.visualViewport?.addEventListener('resize',viewport);window.addEventListener('storage',e=>{if(e.key===key||e.key===null){state=read();apply()}});viewport();apply();
})()</script>`;
export function withScreenSettings(html,kind='battle'){
 if(html.includes('id="zaamd-screen-settings"'))return html;
 // Only existing viewport-dependent CSS dimensions are adjusted. Do not rewrite JS.
 html=html.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,block=>block.replace(/(?:50|100)svh\b/g,v=>v==='50svh'?'calc(var(--zaamd-fit-h,100svh)/2)':'var(--zaamd-fit-h,100svh)'));
 return html.replace('<html','<html data-zaamd-screen-kind="'+kind+'"').replace('</head>',style+'</head>').replace('</body>',markup+script+'</body>');
}
