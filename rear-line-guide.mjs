// First-visit guide is local to the browser: no additional API calls or account writes.
export const REAR_GUIDE_KEY='zaamd-web.rear-guide.v3.seen';
export function guideSteps(guest){
 const steps=[
 {target:'rearLineWelcome',after:true,title:'REAR LINEへようこそ！',text:'ここは騎士たちが集う交流広場。仲間を見つけたり、いいねを送り合ったり、気軽に楽しもう！'},
 {target:'rearRosterScroll',title:'今、誰がいる？',text:'ONLINEにいる騎士をチェック！ 緑は待機中、赤は対人戦中、青はCPU戦中、黄は離席中。下へスクロールするとOFFLINEの登録騎士も見られます。'},
 {target:'rearRosterScroll',title:'気になる騎士をタップ！',text:'アイコンや名前を押すと、その騎士のプロフィールが開きます。戦績や一言、遊びプロフィールを見てみよう。'},
 {target:'rearRosterScroll',title:'☆ お気に入り',text:'また会いたい登録騎士はプロフィールで☆を押そう。自分の一覧で優先表示されます。もう一度押すと解除できます。相手に通知は届きません。'},
 {target:'rearRosterScroll',title:'♡ いいねを贈ろう！',text:guest?'プロフィールのいいねで気軽に交流！ 名無しの騎士も送受信できますが、チップは発生しません。':'登録者同士のいいねで受け取った側に1 CHIP（週5枚、同じ相手から週3枚まで）。名無しの騎士とも送受信できますがチップは対象外。対人戦中の通知は終了後に届きます。'},
 {target:'rearRosterScroll',title:'気になる相手に挑戦！',text:'待機中の騎士のプロフィールから対戦を申し込もう。相手が承諾したら対戦へ。登録者は勝利で10 CHIPを獲得できます。ONLINE戦・リアライン対戦はプロフィールから自由に観戦できます。FRIEND戦は非公開です。'},
 {target:'rearChat',title:'自分の一言を設定しよう！',text:'「対戦相手募集中！」など60文字まで。騎士一覧に表示される一言を自由に設定できます。新しい一言で上書き、解除または24時間経過で元のセリフに戻ります。'}
 ];
 if(!guest)steps.push(
 {target:'backgroundShopOpen',title:'プロフィールを彩ろう！',text:'集めたCHIPで背景を交換できます。気になる背景は試着してから選ぼう！'},
 {target:'qaEditorOpen',title:'自分らしさをアピール！',text:'遊びプロフィールに答えて、ほかの騎士に自分のことを知ってもらおう。無料の項目やCHIPで解放できる項目があります。'});
 return steps;
}
export const rearGuideStyle=`<style>
#rearGuideOpen{min-height:36px;border:1px solid #9c8858;border-radius:6px;background:#252d38;padding:4px 12px;font-size:12px;color:#e6d4a0}
#rearGuideBar{display:flex;justify-content:flex-end;margin:3px 0}
#rearGuide{position:relative;isolation:isolate;margin:12px 3px 16px;padding:12px;border:1px solid #e6d4a0;background:#202938;border-radius:12px;color:#eee;text-align:left;box-shadow:0 0 13px #cdb77855;max-width:100%;overflow-wrap:anywhere}
#rearGuide::after{content:"";position:absolute;left:25px;bottom:-7px;width:12px;height:12px;background:#202938;border-right:1px solid #e6d4a0;border-bottom:1px solid #e6d4a0;transform:rotate(45deg);z-index:-1}
#rearGuide[data-arrow="up"]::after{top:-7px;bottom:auto;border-right:0;border-bottom:0;border-left:1px solid #e6d4a0;border-top:1px solid #e6d4a0}
#rearGuide .rear-guide-heading{display:flex;align-items:center;gap:9px}
#rearGuide .rear-guide-emblem{display:grid;place-items:center;flex:0 0 34px;height:34px;border:1px solid #ad975d;border-radius:50%;font-size:22px;background:#151b25;color:#f7df9b}
#rearGuide h2{margin:2px 0;font-size:15px;color:#f5dea0;text-align:left}
#rearGuide p{margin:8px 0;text-align:left;font-size:13px;line-height:1.65;color:#eee}
#rearGuideStep{font-size:10px;color:#e6d4a0;letter-spacing:.08em}
#rearGuideDots{display:flex;gap:4px;margin:8px 0}
#rearGuideDots span{height:3px;flex:1;border-radius:3px;background:#465061}
#rearGuideDots span[data-done="1"]{background:#e6d4a0}
#rearGuideActions{display:flex;gap:5px;justify-content:flex-end;flex-wrap:wrap}
#rearGuideActions button{min-height:38px;padding:5px 10px;border:1px solid #9c8858;background:#252d38;border-radius:6px;font-size:13px}
#rearGuideNext{background:#e6d4a0!important;color:#141923!important;font-weight:700}
.rear-guide-focus{outline:2px solid #e6d4a0;outline-offset:2px;box-shadow:0 0 10px #e6d4a077!important;scroll-margin:12px}
@media(max-width:300px){#rearGuide{padding:9px}#rearGuideActions button{padding:4px 7px}}
@media(prefers-reduced-motion:reduce){#rearGuide,.rear-guide-focus{scroll-behavior:auto}}
</style>`;
export const rearGuideMarkup='<div id="rearGuideBar"><button id="rearGuideOpen" type="button" aria-controls="rearGuide" aria-expanded="false">？ ガイド</button></div><section id="rearGuide" hidden aria-labelledby="rearGuideTitle"><div class="rear-guide-heading"><span class="rear-guide-emblem" aria-hidden="true">♞</span><div><div id="rearGuideStep"></div><h2 id="rearGuideTitle"></h2></div></div><p id="rearGuideText"></p><div id="rearGuideDots" aria-hidden="true"></div><div id="rearGuideActions"><button id="rearGuideSkip" type="button">閉じる</button><button id="rearGuidePrev" type="button">戻る</button><button id="rearGuideNext" type="button">次へ</button></div></section>';
export function rearGuideScript(guest){
 return '<script>(()=>{const key='+JSON.stringify(REAR_GUIDE_KEY)+',steps='+JSON.stringify(guideSteps(guest))+';'+String.raw`const $=id=>document.getElementById(id),panel=$('rearGuide'),toggle=$('rearGuideOpen');if(!panel)return;
 let i=0,highlight=null;
 function seen(){for(const name of ['localStorage','sessionStorage'])try{if(window[name].getItem(key)==='1')return true}catch{}return false}
 function remember(){for(const name of ['localStorage','sessionStorage'])try{window[name].setItem(key,'1');return}catch{}}
 function render(scroll=false){
  highlight?.classList.remove('rear-guide-focus');
  const step=steps[i],target=$(step.target);
  $('rearGuideStep').textContent='REAR LINE GUIDE '+(i+1)+' / '+steps.length;
  $('rearGuideTitle').textContent=step.title;$('rearGuideText').textContent=step.text;
  $('rearGuidePrev').disabled=i===0;$('rearGuideNext').textContent=i===steps.length-1?'完了':'次へ';
  $('rearGuideDots').replaceChildren(...steps.map((_,j)=>{const d=document.createElement('span');d.dataset.done=j<=i?'1':'0';return d}));
  if(target&&!target.hidden){highlight=target;target.classList.add('rear-guide-focus');panel.dataset.arrow=step.after?'up':'down';
   if(step.after?target.nextElementSibling!==panel:panel.nextElementSibling!==target)target.insertAdjacentElement(step.after?'afterend':'beforebegin',panel);
  }
  if(scroll)panel.scrollIntoView({block:'center',inline:'nearest',behavior:'auto'});
 }
 function open(scroll=false){i=0;panel.hidden=false;toggle.setAttribute('aria-expanded','true');remember();render(scroll)}
 function close(){panel.hidden=true;toggle.setAttribute('aria-expanded','false');highlight?.classList.remove('rear-guide-focus');highlight=null}
 toggle.onclick=()=>panel.hidden?open(true):close();$('rearGuideSkip').onclick=close;
 $('rearGuidePrev').onclick=()=>{if(i>0){i--;render(true)}};
 $('rearGuideNext').onclick=()=>{if(i===steps.length-1)close();else{i++;render(true)}};
 if(!seen())open();
 })();</script>`;
}
