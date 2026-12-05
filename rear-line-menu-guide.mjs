// Top-menu tour: independent of REAR LINE and each menu's own guide.
export const HOME_MENU_GUIDE_KEY='zaamd-web.home-menu-guide.v1.seen';
export const homeMenuSteps=[
 ['TRAINING','まずは騎士への第一歩！','基本操作を覚えたら、物語を追うMISSIONに挑戦！ クリアするたびに新しい戦いが待っています。'],
 ['LOCAL','隣の友達といざ勝負！','スマホ1台で2人対戦。交代で駒を動かし、読み合いを楽しもう。'],
 ['FRIEND','離れた仲間とも対戦！','6桁のコードを友達に伝えるだけ。離れた場所からでも一緒に遊べます。'],
 ['ONLINE','全国の騎士に挑もう！','対戦相手を自動で探します。待ち時間もCPU戦で楽しめる！ 登録者は勝利でCHIPを獲得できます。'],
 ['DATABASE','機体とパイロットを知ろう！','機体の能力や駒の行動範囲、パイロットの紹介をチェック。お気に入りの機体を探そう。'],
 ['RULE','戦術を磨こう！','移動・格闘・射撃・合流など、ツァームドならではのルールを確認しよう。'],
 ['NEWS','新しい情報をチェック！','最新の追加機能や更新情報をお届け。新しい楽しみを見逃さないように！'],
 ['COMMUNITY','騎士たちと語り合おう！','掲示板で戦術や感想を語ったり、新しい話題を立てたりできます。'],
 ['MOVIE','ツァームドの世界へ！','公式映像やキャラクター解説を楽しもう。物語のネタバレ表示にもご注意を。'],
 ['SOUND','戦いを彩る音楽！','オリジナルの主題歌や戦闘BGMを試聴。お気に入りの曲を見つけよう。'],
 ['NOVEL〈Z〉','物語の原点を読もう！','小説〈Z〉第一章・全12話。製品版のイラストとともに、ツァームドの物語を楽しめます。読書位置は端末に保存されます。']
];
const style=`<style>
#homeMenuGuideBar,#homeMenuGuide{grid-column:1/-1;min-width:0}
#homeMenuGuideBar{display:flex;align-items:center;justify-content:space-between;gap:8px;color:#e6d4a0}
#homeMenuGuideBar strong{font-size:16px;letter-spacing:.1em}
#homeMenuGuideBar button,#homeMenuGuide button{min-height:38px;border:1px solid #9c8858;border-radius:6px;background:#252d38;color:#e6d4a0;padding:5px 10px;font:inherit;font-size:13px;cursor:pointer}
#homeMenuGuide{position:relative;padding:12px;margin:0 2px 7px;border:1px solid #e6d4a0;border-radius:12px;background:#202938;box-shadow:0 0 12px #e6d4a044;color:#eee;text-align:left;overflow-wrap:anywhere;scroll-margin-top:80px}
#homeMenuGuide::after{content:"";position:absolute;bottom:-7px;left:var(--guide-arrow,25%);width:12px;height:12px;background:#202938;border-bottom:1px solid #e6d4a0;border-right:1px solid #e6d4a0;transform:translateX(-50%) rotate(45deg)}
#homeMenuGuide .home-guide-head{display:flex;gap:9px;align-items:center}
#homeMenuGuide .home-guide-emblem{display:grid;place-items:center;width:34px;height:34px;flex:0 0 34px;border:1px solid #9c8858;border-radius:50%;color:#e6d4a0;font-size:22px;background:#151b25}
#homeMenuGuideTitle{font-size:16px;color:#f5dea0;margin:2px 0}
#homeMenuGuideStep{font-size:11px;color:#e6d4a0}
#homeMenuGuideText{font-size:13px;line-height:1.65;text-align:left;color:#eee;margin:8px 0}
#homeMenuGuideDots{display:flex;gap:4px;margin:8px 0}
#homeMenuGuideDots span{flex:1;height:3px;background:#465061;border-radius:3px}
#homeMenuGuideDots span[data-done="1"]{background:#e6d4a0}
#homeMenuGuideActions{display:flex;gap:6px;justify-content:flex-end;flex-wrap:wrap}
#homeMenuGuideNext{background:#e6d4a0!important;color:#151b25!important;font-weight:bold!important}
nav>.home-menu-guide-focus{outline:2px solid #e6d4a0;outline-offset:2px;box-shadow:0 0 12px #e6d4a077}
#homeMenuGuide[hidden]{display:none!important}
</style>`;
const markup='<div id="homeMenuGuideBar"><strong>TOP MENU</strong><button id="homeMenuGuideOpen" type="button" aria-controls="homeMenuGuide" aria-expanded="false">？ ガイド</button></div><div id="homeMenuGuide" hidden aria-labelledby="homeMenuGuideTitle"><div class="home-guide-head"><span class="home-guide-emblem" aria-hidden="true">♞</span><div><div id="homeMenuGuideStep"></div><h2 id="homeMenuGuideTitle"></h2></div></div><p id="homeMenuGuideText"></p><div id="homeMenuGuideDots" aria-hidden="true"></div><div id="homeMenuGuideActions"><button id="homeMenuGuideClose" type="button">閉じる</button><button id="homeMenuGuidePrev" type="button">戻る</button><button id="homeMenuGuideNext" type="button">次へ</button></div></div>';
export function withHomeMenuGuide(html){
 const nav='<nav aria-label="公開予定のコンテンツ">';
 if(!html.includes(nav))return html;
 const script='<script>(()=>{const key='+JSON.stringify(HOME_MENU_GUIDE_KEY)+',steps='+JSON.stringify(homeMenuSteps)+';'+String.raw`
 const $=id=>document.getElementById(id),panel=$('homeMenuGuide'),toggle=$('homeMenuGuideOpen');if(!panel)return;
 const nav=panel.parentElement,cards=[...nav.children].filter(el=>el.tagName==='ARTICLE');
 const targets=steps.map(s=>cards.find(card=>card.querySelector('h2')?.textContent.trim()===s[0]));
 if(targets.some(t=>!t))return;
 let i=0,focus=null;
 function seen(){for(const k of ['localStorage','sessionStorage'])try{if(window[k].getItem(key)==='1')return true}catch{}return false}
 function remember(){for(const k of ['localStorage','sessionStorage'])try{window[k].setItem(key,'1');return}catch{}}
 function render(scroll=false){
  focus?.classList.remove('home-menu-guide-focus');focus=targets[i];focus.classList.add('home-menu-guide-focus');
  const row=cards[Math.floor(cards.indexOf(focus)/2)*2];row.before(panel);
  panel.style.setProperty('--guide-arrow',cards.indexOf(focus)%2?'75%':'25%');
  $('homeMenuGuideStep').textContent='TOP MENU GUIDE '+(i+1)+' / '+steps.length+' — '+steps[i][0];
  $('homeMenuGuideTitle').textContent=steps[i][1];$('homeMenuGuideText').textContent=steps[i][2];
  $('homeMenuGuidePrev').disabled=i===0;$('homeMenuGuideNext').textContent=i===steps.length-1?'完了':'次へ';
  $('homeMenuGuideDots').replaceChildren(...steps.map((_,j)=>{const d=document.createElement('span');d.dataset.done=j<=i?'1':'0';return d}));
  if(scroll)panel.scrollIntoView({block:'center',inline:'nearest',behavior:'auto'});
 }
 function close(){panel.hidden=true;focus?.classList.remove('home-menu-guide-focus');focus=null;toggle.setAttribute('aria-expanded','false')}
 function open(scroll=false){i=0;panel.hidden=false;toggle.setAttribute('aria-expanded','true');remember();render(scroll)}
 toggle.onclick=()=>panel.hidden?open(true):close();
 $('homeMenuGuideClose').onclick=close;
 $('homeMenuGuidePrev').onclick=()=>{if(i>0){i--;render(true)}};
 $('homeMenuGuideNext').onclick=()=>{if(i===steps.length-1)close();else{i++;render(true)}};
 new MutationObserver(()=>{if(nav.hidden||!nav.getClientRects().length)close()}).observe(nav,{attributes:true,attributeFilter:['hidden','style','class']});
 if(!seen())open();
 })();</script>`;
 return html.replace(nav,nav+markup).replace('</head>',style+'</head>').replace('</body>',script+'</body>');
}
