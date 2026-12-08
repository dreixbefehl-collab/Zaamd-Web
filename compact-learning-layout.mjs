// Compact single-player layouts only. Keep board cells square and the existing dialogue overlay over commands.
const css=String.raw`<style id="zaamd-compact-learning">
html:has(#lcPage[data-learning-layout="mission"]:not([hidden])),body:has(#lcPage[data-learning-layout="mission"]:not([hidden])),html:has(#trPage[data-learning-layout="training"]:not([hidden]) #trLesson:not([hidden])),body:has(#trPage[data-learning-layout="training"]:not([hidden]) #trLesson:not([hidden])){overflow-anchor:none}
body:has(#lcPage[data-learning-layout="mission"]:not([hidden])) main,
body:has(#trPage[data-learning-layout="training"]:not([hidden]) #trLesson:not([hidden])) main{padding:4px 6px!important;min-height:100dvh;height:auto!important;justify-content:flex-start!important;box-sizing:border-box}
#lcPage[data-learning-layout="mission"]:not([hidden]),#trPage[data-learning-layout="training"]:has(#trLesson:not([hidden])){width:100%;max-width:460px;margin:0 auto!important;padding:0!important;border:0;box-sizing:border-box}
#lcPage[data-learning-layout="mission"]:not([hidden]),#trPage[data-learning-layout="training"] #trLesson:not([hidden]){display:flex;flex-direction:column;align-items:center;gap:3px!important}
#lcPage[data-learning-layout="mission"] .compact-mission-meta{display:flex;align-items:center;justify-content:space-between;gap:4px;width:min(100%,420px);flex-wrap:wrap}
#lcPage[data-learning-layout="mission"] .compact-mission-meta:empty{display:none}
body:has(#lcPage[data-learning-layout="mission"]:not([hidden])) main{min-height:min(100dvh,var(--zaamd-fit-h,100dvh))!important}
#lcPage[data-learning-layout="mission"] .compact-mission-meta #lcBack{position:static;margin:0;min-height:28px;padding:3px 6px;font-size:11px;line-height:1.2;white-space:nowrap}
#lcPage[data-learning-layout="mission"] .compact-mission-meta .menu-guide{width:auto;max-width:100%}
#lcPage[data-learning-layout="mission"] .mission-tools .mission-audio-controls{width:100%;display:flex;justify-content:center;align-items:center;gap:3px}
#lcPage[data-learning-layout="mission"] .mission-audio-controls button{flex:1 1 auto;min-width:0}
#lcPage[data-learning-layout="mission"] #lcMusicName:empty{display:none}
#lcPage[data-learning-layout="mission"] #lcHint:empty{display:none}
#lcPage[data-learning-layout="mission"] .lc-side{padding:2px}
@media(min-height:600px) and (max-aspect-ratio:3/5){
 body:has(#lcPage[data-learning-layout="mission"]:not([hidden])) main{width:min(100%,480px)!important;padding:4px!important}
}
#lcPage[data-learning-layout="mission"] .compact-mission-meta .menu-guide{margin:0;padding:0;flex:0 1 auto}
#lcPage[data-learning-layout="mission"] .compact-mission-meta .menu-guide-toggle{min-height:26px;padding:3px 7px;font-size:11px;line-height:1.2}
#lcPage[data-learning-layout="mission"] #missionWatchNotice{font-size:11px!important;line-height:1.2;margin:0 0 0 auto!important}
#lcPage[data-learning-layout="mission"] .mission-tools,#trPage[data-learning-layout="training"] .compact-training-tools{display:flex;align-items:center;justify-content:space-between;gap:4px;width:min(100%,420px);flex-wrap:wrap;margin:0;padding:0}
#lcPage[data-learning-layout="mission"] .mission-audio-controls{gap:3px;flex-wrap:wrap}
#lcPage[data-learning-layout="mission"] .mission-tools button,#trPage[data-learning-layout="training"] .compact-training-tools button{min-height:30px;font-size:11px;line-height:1.15;padding:4px 5px;margin:0;position:static;white-space:nowrap}
#lcPage[data-learning-layout="mission"] #lcStatus,#trPage[data-learning-layout="training"] #trStatus{font-size:13px;line-height:1.3;text-align:center;margin:0!important;max-width:100%}
#lcPage[data-learning-layout="mission"]>p:not(#lcStatus):not(#lcHint){font-size:12px!important;line-height:1.35;margin:0!important}
#lcPage[data-learning-layout="mission"] .lc-side{width:min(100%,420px);box-sizing:border-box;padding:3px;font-size:12px;line-height:1.2;white-space:normal}
#lcPage[data-learning-layout="mission"] #lcBoard,#lcPage[data-learning-layout="mission"]:has(#lcMusicName:not(:empty)) #lcBoard,#trPage[data-learning-layout="training"] #trBoard{width:min(100%,420px,var(--learning-board,clamp(250px,calc((100dvh - 170px)*5/7),420px)))!important;max-width:100%;margin:0 auto!important;gap:1px}
#lcPage[data-learning-layout="mission"] #lcBoard button,#trPage[data-learning-layout="training"] #trBoard button{padding:1px;min-width:0}
#lcPage[data-learning-layout="mission"] #lcActions,#trPage[data-learning-layout="training"] #trActions{width:min(100%,420px);box-sizing:border-box;min-height:44px;justify-content:center;align-content:center;align-items:center;gap:3px!important}
#lcPage[data-learning-layout="mission"] #lcActions button,#trPage[data-learning-layout="training"] #trActions button{font-size:12px;padding:5px 8px;min-height:32px}
#lcPage[data-learning-layout="mission"] #lcHint,#trPage[data-learning-layout="training"] #trHint{font-size:12px;line-height:1.3;margin:0!important;text-align:center;min-height:0!important}
#trPage[data-learning-layout="training"]:has(#trLesson:not([hidden]))>h2,body:has(#trPage[data-learning-layout="training"]:not([hidden]) #trLesson:not([hidden])) footer{display:none}
#trPage[data-learning-layout="training"] #trStatus:before{content:"TRAINING ｜ "}
#trPage[data-learning-layout="training"] #trText{width:min(100%,420px);box-sizing:border-box;font-size:13px;line-height:1.4;min-height:0;margin:0;padding:5px 7px;text-align:left;background:#202938;border:1px solid #716448;border-left:3px solid #e6d4a0;border-radius:5px;color:#f1ecdf;overflow-wrap:anywhere}
#trPage[data-learning-layout="training"] #trText:before{content:"操作ガイド　";font-size:11px;font-weight:700;color:#e6d4a0;white-space:nowrap}
#trPage[data-learning-layout="training"] #trHint:empty{display:none}
/* Fit the containing frame to the available width or height, never stretch the board. */
@media(min-height:480px){
 body:has(#lcPage[data-learning-layout="mission"]:not([hidden])) main,
 body:has(#trPage[data-learning-layout="training"]:not([hidden]) #trLesson:not([hidden])) main{
  width:min(100%,50svh,480px);min-height:min(100svh,200vw,960px);margin:0 auto!important
 }
 /* LOCAL shares the home template, not the mission template. */
 body.lc-match:has(#trPage[data-learning-layout="training"]) main{width:min(100%,50svh,480px);min-height:min(100svh,200vw,960px);height:auto;margin:0 auto;box-sizing:border-box}
 body.lc-match:has(#trPage[data-learning-layout="training"]) #lcBoard{width:min(100%,420px,calc((100svh - 185px)*5/7));max-width:100%}
 body.lc-match:has(#trPage[data-learning-layout="training"]) #lcActions,
 body.lc-match:has(#trPage[data-learning-layout="training"]) #lcBlackActions,
 body.lc-match:has(#trPage[data-learning-layout="training"]) .lc-side{max-width:100%;box-sizing:border-box}
 #trPage[data-learning-layout="training"] .compact-training-tools{display:grid;grid-template-columns:1.4fr 1fr 1fr .8fr}
 #trPage[data-learning-layout="training"] .compact-training-tools button{min-width:0;white-space:normal;overflow-wrap:anywhere}
}

#trPage[data-learning-layout="training"] #trActions{min-height:34px}
#trPage[data-learning-layout="training"] .compact-training-tools{gap:3px}
#trPage[data-learning-layout="training"] .compact-training-tools button{font-size:11px;padding:4px 5px}
@media(max-height:600px){
 #trPage[data-learning-layout="training"] #trText{padding:4px 6px;line-height:1.3}
 #trPage[data-learning-layout="training"] #trStatus{font-size:12px}
 #trPage[data-learning-layout="training"] #trMusicName{line-height:11px}
}
#trPage[data-learning-layout="training"] #trMusicName,#lcPage[data-learning-layout="mission"] #lcMusicName{width:min(100%,420px);line-height:12px}
</style>`;
const script=String.raw`<script id="zaamd-compact-learning-script">document.addEventListener("DOMContentLoaded",()=>{
 const $=id=>document.getElementById(id),mission=document.querySelector('#lcPage[data-learning-layout="mission"]'),training=document.querySelector('#trPage[data-learning-layout="training"]'),lesson=$('trLesson');
 const page=mission||lesson,board=mission?$('lcBoard'):$('trBoard');if(!page||!board)return;
 const active=()=>!page.hidden&&(!training||!training.hidden)&&page.getClientRects().length>0;
 const meta=mission?.querySelector('.compact-mission-meta'),guide=mission?document.querySelector('[data-guide="mission"]'):null,notice=$('missionWatchNotice');
 const guideHome=guide?.parentNode,guideNext=guide?.nextSibling,missionBack=mission?$('lcBack'):null;
 const missionBackHome=missionBack?.parentNode,missionBackNext=missionBack?.nextSibling;
 const toolbar=lesson?.querySelector('.compact-training-tools'),back=training?$('trBack'):null,bgm=training?$('bgmToggle'):null;
 const backHome=back?.parentNode,backNext=back?.nextSibling,bgmHome=bgm?.parentNode,bgmNext=bgm?.nextSibling;
 function putBack(el,parent,next){if(el&&parent&&el.parentNode!==parent)parent.insertBefore(el,next?.parentNode===parent?next:null)}
 let raf=0,fitKey="";
 function fit(){raf=0;const on=active();
  if(mission&&meta){if(on){if(guide&&guide.parentNode!==meta)meta.prepend(guide);if(missionBack&&missionBack.parentNode!==meta)meta.append(missionBack);if(notice&&notice.parentNode!==meta)meta.append(notice)}else{putBack(guide,guideHome,guideNext);putBack(missionBack,missionBackHome,missionBackNext)}}
  if(training&&toolbar){if(on){if(back&&back.parentNode!==toolbar)toolbar.prepend(back);if(bgm&&bgm.parentNode!==toolbar)toolbar.insertBefore(bgm,$('trSE'))}else{putBack(back,backHome,backNext);putBack(bgm,bgmHome,bgmNext)}}
  if(!on){fitKey="";return}
  const b=board.getBoundingClientRect();if(!b.width||!b.height)return;
  const prefs=getComputedStyle(document.documentElement),top=parseFloat(prefs.getPropertyValue('--zaamd-extra-top'))||0,bottom=parseFloat(prefs.getPropertyValue('--zaamd-extra-bottom'))||0;
  const key=innerWidth+":"+top+":"+bottom+":"+Boolean(document.fullscreenElement);
  if(fitKey===key)return;
  fitKey=key;
  // Fit once from a stable command/header budget, never from changing hints or commands.
  const viewport=Math.min(window.innerHeight,window.visualViewport?.height||window.innerHeight)-top-bottom;
  const reserve=mission?250:225;
  const available=Math.max(200,Math.floor((viewport-reserve)*5/7));
  const width=Math.min(420,Math.floor(page.clientWidth),available);
  page.style.setProperty('--learning-board',width+'px');
 }
 function schedule(){if(!raf)raf=requestAnimationFrame(fit)}
 const observer=new ResizeObserver(schedule);observer.observe(page);for(const el of page.children)observer.observe(el);
 const mutation=new MutationObserver(schedule);mutation.observe(page,{attributes:true,attributeFilter:['hidden','class'],childList:true,subtree:true,characterData:true});if(training)mutation.observe(training,{attributes:true,attributeFilter:['hidden']});
 document.addEventListener('fullscreenchange',schedule);window.addEventListener('zaamd-screen-change',schedule);window.addEventListener('resize',schedule);window.visualViewport?.addEventListener('resize',schedule);window.addEventListener('pageshow',schedule);schedule();
},{once:true});</script>`;
export function withCompactLearning(html,mode){
 if(mode==='mission'){
  const anchor='<section id="lcPage" hidden>';
  if(!html.includes(anchor))throw Error('compact_mission_anchor');
  html=html.replace(anchor,'<section id="lcPage" data-learning-layout="mission" hidden><div class="compact-mission-meta"></div>');
 }else if(mode==='training'){
  const anchor='<div id="trLesson" hidden>',section='<section id="trPage" hidden>';
  if(!html.includes(anchor)||!html.includes(section))throw Error('compact_training_anchor');
  html=html.replace(section,'<section id="trPage" data-learning-layout="training" hidden>');
  html=html.replace(anchor,anchor+'<div class="compact-training-tools">').replace('戦闘SE ON</button><div id="trStatus">','戦闘SE ON</button><button class="db-btn" id="trReset">最初から</button></div><div id="trStatus">');
  // Keep the actual instruction immediately below the board and directly above the command buttons.
  html=html.replace('<p id="trHint" aria-live="polite"></p><button class="db-btn" id="trReset">最初から</button>','<p id="trHint" aria-live="polite"></p>');
 }else throw Error('compact_learning_mode');
 // Mission level selection expects exactly one original </style> marker.
 if(mode==='mission'&&html.includes('</style>'))html=html.replace('</style>',css.slice(css.indexOf('>')+1,-8)+'</style>');
 else html=html.replace('</head>',css+'</head>');
 return html.replace('</body>',script+'</body>');
}
