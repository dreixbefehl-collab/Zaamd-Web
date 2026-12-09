import {withSharedBgmPreference} from './shared-bgm.mjs';
// Character-led site tour; independent from battle dialogues and rewards.
export const CHARACTER_GUIDE_KEY='zaamd-web.character-guide.v1.';
const B='ブル',F='ファン',A='アーツ',R='レイ';
export const characterGuidePortraits=Object.freeze({[B]:'knight',[F]:'general',[A]:'fighter',[R]:'attendant'});
export const characterGuideChapters=[
 ['welcome','ようこそ','TRAINING',[
  [B,'ようこそ、ツァームドへ。\nここは戦いを学び、CPUを育て、みんなと交流する場所だ。'],
  [F,'何から始めればいいか迷ったら、まずはTRAININGからよ！ 勉強勉強！']]],
 ['training','TRAINING','TRAINING',[
  [A,'TRAININGでは、基本ルールと操作を覚えられる。ちょっとめんどくさいけどな！\nまずはここで大まかな操作を身につけようぜ！'],
  [B,'ツァームドは少し独特なゲームだ。\n最初にここを遊ぶだけでも、かなり分かりやすくなるぞ。'],
  [F,'ていうか必須科目ね！'],[B,'……。']]],
 ['mission','MISSION','TRAINING',[
  [B,'MISSIONでは、いろいろな戦況に挑戦できるぞ。\n戦術を覚えるならここだ。'],
  [F,'勉強の時間ね！'],
  [B,'各ミッションにはレベルがある。\n勝ち進むほど強いCPUと戦えて、CHIPも手に入るぞ。']]],
 ['gamer','CPU戦・GAMER育成','EXPECT Z ARENA',[
  [B,'ゲームに慣れたら、CPU戦でGAMERを育てるのもいい。'],
  [B,'GAMERはただの練習相手じゃない。\n育てたユニットは、EXPECT Z ARENAに出場することもある。'],
  [R,'ARENA？'],[B,'みんなで戦いを観戦し、勝敗を予想し合う楽しい場所だ。']]],
 ['player','PLAYER登録','PLAYER',[
  [B,'ゲームに慣れてきたら、PLAYER登録もおすすめだ。'],
  [R,'あらやだ！ プレイヤー登録ってめんどくさそう！'],
  [B,'……。\n登録すると、戦績やプロフィールが保存される。\nこれまでのMISSIONやGAMERの進行も引き継げる。基本的にはいつ登録してもいい。'],
  [F,'ミッションやGAMERのクリア報酬も、登録すればまとめてもらえるわよ。']]],
 ['chip','CHIPの使い道','PLAYER',[
  [B,'CHIPはこのサイト内で使えるポイントのようなものだ。\nアイコンや背景、遊びプロフィールの解放に使えるぞ。'],
  [B,'全部集めるにはかなりのCHIPが必要だ。\nMISSION、GAMER、ONLINE、ARENAでコツコツ集めよう。']]],
 ['online','ONLINE','ONLINE',[
  [B,'ONLINEでは、ほかのプレイヤーとの対戦を楽しめる。'],
  [B,'相手がいない時でも大丈夫。\nCPU戦をしながら対人戦のマッチングを待てるからな。']]],
 ['rear','REAR LINE','REAR LINE',[
  [B,'REAR LINEでは、今このサイトにいるプレイヤーたちの様子が見られる。'],
  [F,'いいねを送ったり、対戦を申し込んだり、交流コメントを残したりする場所よ。'],
  [B,'ひとりで遊ぶだけじゃないのが、ここの面白さだな。']]],
 ['arena','EXPECT Z ARENA','EXPECT Z ARENA',[
  [B,'EXPECT Z ARENAでは、サイト内のプレイヤーたちが条件を満たすと、プレイヤーが育てた難易度GAMERのCPU同士が戦いを始める。'],
  [A,'誰かがサイト内で対人戦を始めたら、その対戦も放送されることがあるぜ。'],
  [F,'その戦いの勝敗予想をして、的中を狙うのもここの楽しみ方のひとつよ。\nEXPECTかCHIPを使えば予想に参加できるし、ただ観戦するだけでもいいわ。'],
  [R,'ここで観戦だけしときたい～！']]],
 ['end','さあ、ツァームドへ','TRAINING',[
  [B,'色々説明したが、つまりは……。'],
  [F,'TRAININGで学んで、\nMISSIONで腕を磨く！\nCPU戦でGAMERを育てて、\nARENAで楽しむ！\nREAR LINEで対戦や交流を楽しむ！'],
  [B,'さあ、ツァームドを始めよう……！']]]
];
export function characterGuideLines(mode='home'){
 const chapters=mode==='training'?['player','chip']:mode==='mission03'?['gamer']:null;
 return characterGuideChapters.filter(c=>!chapters||chapters.includes(c[0])).flatMap(([id,title,target,lines])=>lines.map(([speaker,copy])=>({id,title,target,speaker,copy,portrait:characterGuidePortraits[speaker]})));
}
const style=`<style>
#characterGuideOpen{display:block;max-width:540px;width:100%;margin:12px auto;padding:12px 8px;border:1px solid #cbb579;border-radius:8px;background:#252d38;color:#f5dea0;font:700 14px/1.5 system-ui,sans-serif;cursor:pointer}
#characterGuide{box-sizing:border-box;position:fixed;inset:0;margin:auto;width:min(96vw,540px);max-width:96vw;max-height:min(82dvh,calc(100svh - 100px));height:fit-content;overflow:auto;padding:12px;border:1px solid #d3ba7e;border-radius:14px;background:#151d29;color:#eee;text-align:left;box-shadow:0 10px 40px #0009;z-index:11000;font:14px/1.55 system-ui,sans-serif}
#characterGuide:not([open]){display:none}#characterGuide::backdrop{background:#050a126b}
#characterGuideHeader{display:flex;justify-content:space-between;gap:8px;align-items:center;color:#e9d7a3;font-size:12px}
#characterGuideBgm{min-height:38px;flex-shrink:0;padding:4px 8px;border:1px solid #a38d60;border-radius:6px;background:#26313e;color:#e9d7a3;font:inherit;cursor:pointer}#characterGuideBgmState{font-size:11px;color:#c9d0db;margin:4px 0 0;text-align:right}#characterGuideBgmState:empty{display:none}
#characterGuideBody{display:flex;align-items:flex-end;gap:8px;margin:8px 0}
#characterGuidePortrait{width:30%;max-width:138px;height:clamp(96px,35vw,176px);object-fit:contain;object-position:bottom center;flex-shrink:0}
#characterGuideBubble{position:relative;flex:1;min-width:0;background:#273445;border:1px solid #b6a171;border-radius:13px;padding:9px 11px;overflow-wrap:anywhere}
#characterGuideBubble::before{content:"";position:absolute;left:-7px;bottom:20px;width:12px;height:12px;background:#273445;border-left:1px solid #b6a171;border-bottom:1px solid #b6a171;transform:rotate(45deg)}
#characterGuideSpeaker{color:#f5dea0;font-weight:700}#characterGuideText{white-space:pre-line;line-height:1.65;margin:4px 0 0;color:#fff;text-align:left;font:inherit}
#characterGuideControls{display:flex;gap:6px;align-items:center;justify-content:flex-end;flex-wrap:wrap}
#characterGuideControls button{min-height:40px;border:1px solid #a38d60;border-radius:6px;background:#26313e;color:#e9d7a3;padding:6px 12px;font:inherit;cursor:pointer}
#characterGuideNext{background:#e6d4a0!important;color:#151b25!important;font-weight:bold!important}
#characterGuideControls button:disabled{opacity:.45}
.character-guide-highlight{outline:2px solid #f5dea0!important;outline-offset:3px;box-shadow:0 0 16px #e6d4a099}
@media(max-height:560px){#characterGuide{padding:8px;font-size:13px}#characterGuidePortrait{height:clamp(64px,20dvh,112px)}#characterGuideBody{margin:5px 0}#characterGuideControls button{min-height:34px;padding:4px 8px}}
@media(max-width:340px){#characterGuide{padding:8px}#characterGuidePortrait{width:26%}#characterGuideBubble{padding:7px 8px}#characterGuideControls button{padding:5px 8px}}
</style>`;
const dialog='<dialog id="characterGuide" aria-labelledby="characterGuideChapter"><div id="characterGuideHeader"><strong id="characterGuideChapter"></strong><span id="characterGuideCount"></span><button type="button" id="characterGuideBgm" aria-pressed="false" aria-label="ガイドBGMを切り替える">♫ BGM OFF</button></div><p id="characterGuideBgmState" role="status"></p><audio id="characterGuideAudio" preload="none" loop></audio><div id="characterGuideBody"><img id="characterGuidePortrait" alt=""><div id="characterGuideBubble"><div id="characterGuideSpeaker"></div><p id="characterGuideText" aria-live="polite"></p></div></div><div id="characterGuideControls"><button type="button" id="characterGuideClose">スキップ</button><button type="button" id="characterGuidePrev">戻る</button><button type="button" id="characterGuideNext">次へ</button></div></dialog>';
function guideScript(mode){
 return '<script>(()=>{const mode='+JSON.stringify(mode)+',key='+JSON.stringify(CHARACTER_GUIDE_KEY)+',home='+JSON.stringify(characterGuideLines())+',training='+JSON.stringify(characterGuideLines('training'))+',mission03='+JSON.stringify(characterGuideLines('mission03'))+';'+String.raw`
 if(window.top!==window)return;const $=id=>document.getElementById(id),panel=$('characterGuide'),openButton=$('characterGuideOpen');if(!panel)return;
 const read=k=>{for(const s of ['localStorage','sessionStorage'])try{if(window[s].getItem(key+k)==='1')return true}catch{}return false};
 const write=k=>{for(const s of ['localStorage','sessionStorage'])try{window[s].setItem(key+k,'1');return}catch{}};
 let items=[],i=0,focus=null,active='',busy=false;
 const guideAudio=$('characterGuideAudio'),musicButton=$('characterGuideBgm'),musicState=$('characterGuideBgmState'),original=$('bgm'),guideTrack='https://dreixbefehl-collab.github.io/Zaamd-Web/community-bgm/community-04.mp3';
 let suspended=false,resumeOriginal=false,wanted=false,epoch=0,pending=false,guidePageHidden=false;
 function guidePreference(){return window.ZaamdBgm.get()}
 function syncGuideMusic(){const on=wanted||!guideAudio.paused;musicButton.textContent=on?'♫ BGM ON':'♫ BGM OFF';musicButton.setAttribute('aria-pressed',String(on))}
 function suppressOriginal(){if(!suspended||!original||original.paused)return;resumeOriginal=true;original.pause()}
 original?.addEventListener('play',suppressOriginal);
 function stopGuideMusic(){wanted=false;pending=false;epoch++;guideAudio.pause();syncGuideMusic();musicState.textContent=''}
 async function playGuideMusic(){wanted=true;if(document.hidden||guidePageHidden){pending=true;syncGuideMusic();return}const seq=++epoch;pending=false;syncGuideMusic();musicState.textContent='';if(!guideAudio.getAttribute('src'))guideAudio.src=guideTrack;guideAudio.volume=.45;try{await guideAudio.play();if(seq!==epoch||document.hidden||guidePageHidden){if(!wanted||document.hidden||guidePageHidden)guideAudio.pause();return}syncGuideMusic()}catch{if(seq!==epoch)return;pending=true;syncGuideMusic();musicState.textContent='次の操作でBGMを再生します。'}}
 function beginGuideMusic(){suspended=true;resumeOriginal=!!original&&!original.paused;suppressOriginal();if(guidePreference())void playGuideMusic();else stopGuideMusic()}
 function endGuideMusic(restore=true){if(!suspended)return;stopGuideMusic();suspended=false;const resume=resumeOriginal;resumeOriginal=false;if(restore&&resume&&original&&guidePreference()&&!document.hidden&&!guidePageHidden)original.play().catch(()=>{})}
 for(const e of ['play','playing','pause','ended'])guideAudio.addEventListener(e,syncGuideMusic);
 guideAudio.addEventListener('error',()=>{if(wanted){pending=true;syncGuideMusic();musicState.textContent='音源を読み込めませんでした。次の操作で再試行します。'}});
 musicButton.onclick=()=>window.ZaamdBgm.set(!guidePreference());window.ZaamdBgm.subscribe(on=>{if(!panel.open)return;if(on)void playGuideMusic();else stopGuideMusic()});
 panel.addEventListener('click',e=>{if(e.target.closest('#characterGuideBgm'))return;if(panel.open&&pending&&wanted)void playGuideMusic()});
 function pauseGuide(){epoch++;guideAudio.pause();if(wanted)pending=true}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseGuide();else if(!guidePageHidden&&panel.open&&guidePreference())void playGuideMusic()});
 window.addEventListener('pagehide',()=>{guidePageHidden=true;pauseGuide()});
 window.addEventListener('pageshow',()=>{guidePageHidden=false;if(panel.open&&guidePreference()&&!document.hidden)void playGuideMusic()});
 for(const event of ['play','playing'])guideAudio.addEventListener(event,()=>{if(document.hidden||guidePageHidden)guideAudio.pause()});
 function target(name){if(name==='PLAYER')return $('playerHub')?.querySelector('a.db-btn');if(name==='REAR LINE')return $('rearLineHome');if(name==='TRAINING')return $('trOpen');return [...document.querySelectorAll('nav article h2')].find(h=>h.textContent.trim()===name)?.closest('article')}
 function clearFocus(){focus?.classList.remove('character-guide-highlight');focus=null}
 function render(){const line=items[i];if(!line)return;clearFocus();if(active==='home'){focus=target(line.target);if(focus?.getClientRects().length){focus.classList.add('character-guide-highlight');focus.scrollIntoView({block:'start',behavior:'auto'})}}
 $('characterGuideChapter').textContent=line.title;$('characterGuideCount').textContent=(i+1)+' / '+items.length;$('characterGuideSpeaker').textContent=line.speaker;$('characterGuideText').textContent=line.copy;
 const img=$('characterGuidePortrait'),root='https://dreixbefehl-collab.github.io/Zaamd-Web/assets/';img.onerror=()=>{img.onerror=null;img.src=root+'profile-icons/'+line.portrait+'.webp'};img.src=root+'pilots/'+line.portrait+'.webp';img.alt=line.speaker;
 $('characterGuidePrev').disabled=i===0;$('characterGuideNext').textContent=i===items.length-1?'完了':'次へ';panel.scrollTop=0}
 function close(){endGuideMusic();if(panel.open)panel.close();window.dispatchEvent(new Event('zaamd-character-guide-close'));clearFocus();active='';if(openButton?.getClientRects().length)openButton.focus({preventScroll:true})}
 function start(kind){if(panel.open)return;items=kind==='training'?training:kind==='mission03'?mission03:home;active=kind;i=0;write(kind);render();panel.showModal();beginGuideMusic();$('characterGuideNext').focus({preventScroll:true})}
 panel.addEventListener('close',()=>{if(!panel.open){clearFocus();endGuideMusic()}});panel.addEventListener('cancel',e=>{e.preventDefault();close()});$('characterGuideClose').onclick=close;
 $('characterGuidePrev').onclick=()=>{if(i>0){i--;render()}};$('characterGuideNext').onclick=()=>{if(i+1>=items.length)close();else{i++;render()}};
 if(openButton)openButton.onclick=()=>start('home');
 if(mode==='home'){
  const nav=document.querySelector('nav[aria-label="公開予定のコンテンツ"]');let checked=false;
  function maybe(){if(checked||!nav?.getClientRects().length)return;checked=true;if(!read('home'))start('home')}
  if(nav)new MutationObserver(maybe).observe(nav,{attributes:true,attributeFilter:['hidden','style','class']});maybe();
  window.addEventListener('zaamd-character-training-clear',async()=>{if(read('training')||busy)return;busy=true;try{const r=await fetch('/account-api/profile',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',cache:'no-store',body:'{}',signal:AbortSignal.timeout(3500)});if(r.ok){write('training');return}}catch{}finally{busy=false}if($('trPage')?.hidden===false&&!$('trLesson')?.hidden)start('training')});
 }else if(mode==='mission03')window.addEventListener('zaamd-character-mission03-clear',()=>{if(!read('mission03'))start('mission03')});
 })();</script>`;
}
export function withCharacterGuide(html,mode='home'){
 if(!html.includes('</head>')||!html.includes('</body>'))return html;
 if(mode==='home'){
  const anchor='<div id="playerHub">';
  if(!html.includes(anchor))return html;
  html=html.replace(anchor,'<button type="button" id="characterGuideOpen">キャラクターによる交流サイト案内ガイド</button>'+anchor);
  const clear="const saved=progressWrite('training');";
  if(html.includes(clear))html=html.replace(clear,clear+"if(saved)queueMicrotask(()=>window.dispatchEvent(new Event('zaamd-character-training-clear')));");
 }else if(mode==='mission03'){
  const clear="if(w==='white')progressWrite('mission03');";
  if(!html.includes(clear))return html;
  html=html.replace(clear,"if(w==='white'){const first=!progressRead('mission03');progressWrite('mission03');if(first&&progressRead('mission03'))queueMicrotask(()=>window.dispatchEvent(new Event('zaamd-character-mission03-clear')));}");
 }else return html;
 return withSharedBgmPreference(html.replace('</head>',style+'</head>').replace('</body>',dialog+guideScript(mode)+'</body>'));
}
