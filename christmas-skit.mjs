import {withSharedBgmPreference} from './shared-bgm.mjs';
import {christmasActive as activeAt,CHRISTMAS_END} from './christmas-rewards.mjs';
export {CHRISTMAS_END};
export const christmasActive=(now=Date.now())=>activeAt(now);
export const CHRISTMAS_LINES=Object.freeze([
 ['ブル','……。','knight'],
 ['アーツ','……どうした？','fighter'],
 ['レイ','あ！わかったわ！私にプレゼントね！','attendant'],
 ['ブル','……。','knight'],
 ['アーキン','え！？お宝！？どこどこ！？','king'],
 ['ジェイク','お宝はみんなで山分けでつかぁ～！？','guard'],
 ['ブル','……。','bull-santa.png'],
 ['オース','おい、なんとか言ったらどうなんだ。','scholar'],
 ['ファン','え、もしかして愛の告白！？','general'],
 ['レイ','いやだ～！！','attendant'],
 ['ブル','……。','bull-cake.png'],
 ['アーツ','みんなで食いたいだけかよ！！','fighter'],
 ['ブル','このくだらない寸劇をご覧の皆さんにもプレゼントだ。','knight'],
 ['ギル','新規登録者応援プレゼントを開始する！','officer'],
 ['ファン','あらギル、いつになくノリ気じゃない！','general'],
 ['ギル','……。','officer'],
 ['アーツ','ど、どんなプレゼントなんだ！？','fighter'],
 ['ブル','……。','knight'],
 ['アーツ','言わんのかいッ！！','fighter'],
 ['ナレーション','というわけで、新規登録者の方にお好きなプロフィール用アイコンをGETできるチップとして、なんと15チップ！','bull-santa.png'],
 ['ナレーション','さらに！19時から23時の間に登録してくれた方にはお好きな背景画像交換用チップをプラス30チップ！！','bull-santa.png'],
 ['ナレーション','プレゼントします！パフパフ～！ピーヒョロ～！！','bull-santa.png'],
 ['ナレーション','アイコンや背景画像以外にも使えるチップなので、他にも欲しいものがあれば使ってみてもいいかもしれませんよ！フフフ！','bull-santa.png'],
 ['ナレーション','たとえばFumblez BattleRoyalの……青ブル……とか！？','card:bull-master','青色ブル'],
 ['ナレーション','もしくは橙アー……！？','card:arkin-master','橙色アーキン'],
 ['ナレーション','それとも赤コーかぁー！？！','card:emperor-master','赤色皇帝'],
 ['ナレーション','あはは、興奮しちゃいました。','bull-santa.png'],
 ['ナレーション','𝑀𝑒𝑟𝑟𝑦 𝐶ℎ𝑟𝑖𝑠𝑡𝑚𝑎𝑠！！','bull-santa.png']
]);
const ROOT='https://dreixbefehl-collab.github.io/Zaamd-Web/assets/';
const CSS=`<style>
#christmasNotice{box-sizing:border-box;width:min(90vw,420px);padding:20px 14px;border:2px solid #f2d08a;border-radius:12px;color:#fff7e7;background:#521d29;box-shadow:0 0 26px #f5d18488;text-align:center;font:16px/1.5 system-ui,sans-serif}
#christmasNotice::backdrop{background:#120a1266}
#christmasNotice h2{color:#ffe5ad;font-size:18px;margin:8px 0 16px}
#christmasNotice .christmasChoices{display:flex;gap:8px}
#christmasNotice button,#christmasSkit button{color:#ffe3a1;background:#531b29;border:1px solid #ddbb79;border-radius:7px;min-height:44px;padding:8px 12px;font:600 15px/1.3 system-ui,sans-serif;cursor:pointer}
#christmasNotice button{flex:1}
#christmasNotice:not([open]),#christmasSkit:not([open]){display:none}
#christmasSkit{position:fixed;inset:0;margin:0;padding:0;border:0;max-width:none;max-height:none;width:100vw;height:100dvh;box-sizing:border-box;background:#382119;color:#fff7e7;overflow:hidden;font:16px/1.5 system-ui,sans-serif}
#christmasSkit::backdrop{background:#120b0b}
#christmasStage{position:relative;width:100%;height:100%;max-width:760px;margin:auto;box-sizing:border-box;display:grid;grid-template-rows:auto minmax(0,1fr) auto;gap:4px;padding:max(8px,env(safe-area-inset-top)) 10px max(10px,env(safe-area-inset-bottom));background:url('${ROOT}christmas/room.png') center/cover no-repeat}
#christmasToolbar{display:flex;justify-content:space-between;gap:6px;align-items:center}
#christmasPortraitArea{display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:0;overflow:hidden}
#christmasPortrait{display:block;width:96%;height:100%;min-height:0;object-fit:contain;object-position:center;filter:drop-shadow(0 7px 10px #120a0b77)}
#christmasPortraitArea:has(#christmasCardName:not(:empty)) #christmasPortrait{height:calc(100% - 32px)}
#christmasStage.christmas-intro{background-size:contain}
#christmasStage.christmas-intro :is(#christmasToolbar,#christmasPortraitArea,#christmasSpeech){visibility:hidden}
#christmasCardName{font-weight:700;background:#251416e8;color:#ffe5b0;padding:3px 12px;border-radius:6px;flex:none}#christmasCardName:empty{display:none}
#christmasSpeech{position:relative;box-sizing:border-box;margin:12px 0 0;padding:22px 12px 6px;background:linear-gradient(145deg,#681e2bee,#2b101bf5);border:2px solid #ebc578;border-radius:12px;box-shadow:inset 0 0 0 4px #30121f,inset 0 0 0 5px #b28c4d,0 4px 18px #0008;min-width:0}
#christmasSpeaker{position:absolute;top:-17px;left:12px;background:#651b29;color:#ffe3a1;border:1px solid #ebc578;border-radius:6px;padding:4px 17px;max-width:80%;font-weight:bold}
#christmasSpeech::after{content:'❄';position:absolute;right:9px;top:5px;color:#eac37c;opacity:.65;pointer-events:none}
#christmasSpeaker:empty{display:none}#christmasText{white-space:pre-wrap;line-break:strict;overflow-wrap:normal;text-wrap:pretty;margin:3px 0 5px;line-height:1.4;font-size:clamp(16px,4.5vw,21px);min-height:3.1em;max-height:35dvh;overflow:auto;text-align:left}
#christmasNav{display:flex;align-items:center;justify-content:space-between;gap:8px}
#christmasNav button{min-width:58px;min-height:44px;font-size:22px;padding:4px 16px}
#christmasNav button:disabled{opacity:.35}
#christmasCount{font-size:12px;color:#eed29d}
#christmasStatus{margin:0;color:#ffe1a5;font-size:13px;text-align:center}#christmasStatus:empty{display:none}#christmasExit{display:block;margin:5px auto}#christmasExit[hidden]{display:none!important}
#christmasReward{position:absolute;inset:0;z-index:3;background:#1c0d17df;display:grid;align-content:center;justify-items:center;gap:12px;text-align:center;color:#ffe6a2;padding:18px}
#christmasReward[hidden]{display:none!important}#christmasReward strong{font-size:clamp(32px,11vw,70px);text-shadow:0 0 22px #ecba66}
.christmas-spark{position:fixed;top:-22px;color:#ffe6a0;text-shadow:0 0 10px #fff;pointer-events:none;animation:christmasFall 3s linear forwards;font-size:22px;z-index:5}@keyframes christmasFall{to{transform:translateY(110vh) rotate(200deg);opacity:0}}
@media(prefers-reduced-motion:reduce){.christmas-spark{display:none}}
@media(orientation:portrait) and (min-height:481px){#christmasStage{padding-bottom:max(10px,12.5dvh,env(safe-area-inset-bottom))}#christmasStage:has(#christmasCardName:empty) #christmasSpeech{margin-top:calc(-1 * clamp(12px,4dvh,30px));z-index:1}#christmasPortraitArea:has(#christmasCardName:empty) #christmasPortrait{object-position:center bottom}}
@media(max-height:480px){#christmasText{min-height:0;max-height:25dvh;font-size:15px}#christmasSkit button{min-height:38px}#christmasSpeech{padding-top:15px}}
</style>`;
const HTML=`<dialog id="christmasNotice" aria-labelledby="christmasNoticeTitle"><h2 id="christmasNoticeTitle">ゲームのキャラクターたちからお知らせです！</h2><div class="christmasChoices"><button id="christmasNoticeLater" type="button">あとで見る</button><button id="christmasNoticeOpen" type="button">開く</button></div></dialog><dialog id="christmasSkit" aria-label="クリスマスプレゼント！"><div id="christmasStage"><div id="christmasToolbar"><button type="button" id="christmasLater">あとで見る</button><button type="button" id="christmasBgm" aria-pressed="false">♫ BGM</button></div><div id="christmasPortraitArea"><img id="christmasPortrait" alt=""><div id="christmasCardName"></div></div><div id="christmasSpeech"><span id="christmasSpeaker"></span><p id="christmasText" aria-live="polite"></p><p id="christmasStatus" role="status"></p><button type="button" id="christmasExit" hidden>閉じる</button><div id="christmasNav"><button type="button" id="christmasPrev" aria-label="前のセリフ">◀</button><span id="christmasCount"></span><button type="button" id="christmasNext" aria-label="次のセリフ">▶</button></div></div><audio id="christmasAudio" preload="auto"></audio><div id="christmasReward" hidden><span>CHRISTMAS PRESENT</span><strong>＋50 CHIP</strong><button type="button" id="christmasRewardOk">閉じる</button></div></div></dialog>`;
export function withChristmasSkit(html,mode,{now=Date.now(),active=christmasActive(now),date='2026-12-21'}={}){
 if(html.includes('id="christmasSkit"')||!html.includes('</body>'))return html;
 if(mode==='home'&&active)html=html.replace(/<!-- LATEST_NEWS_START -->[\s\S]*?<!-- LATEST_NEWS_END -->/,'<!-- LATEST_NEWS_START --><a id="latestNews" href="/rear-info/news.html#news-christmas" data-christmas-open><span class="latest-news-meta"><span>LATEST NEWS</span><time datetime="'+date+'">'+date.replaceAll('-','.')+'</time></span><strong>🎄 クリスマスプレゼント！</strong><span class="latest-news-more">ゲームのキャラクターたちからお知らせ！ ›</span></a><!-- LATEST_NEWS_END -->');
 if(mode==='news')html=html.replace('<div aria-label="公式ニュース一覧">','<div aria-label="公式ニュース一覧"><details class="news" id="news-christmas"><summary><div class="meta"><time class="date" datetime="'+date+'">'+date.replaceAll('-','.')+'</time><span class="category">EVENT</span></div><h2>🎄 クリスマスプレゼント！</h2></summary><div class="detail"><p>ゲームのキャラクターたちからお知らせです！</p><p class="note">プレゼント企画は2026年12月31日まで。</p><a class="link" href="#news-christmas" data-christmas-open>寸劇を見る ▶</a></div></details>');
 const js='<script>(()=>{const lines='+JSON.stringify(CHRISTMAS_LINES)+',root='+JSON.stringify(ROOT)+',mode='+JSON.stringify(mode)+',eventEnd='+JSON.stringify(CHRISTMAS_END)+',serverNow='+JSON.stringify(now)+';let active='+JSON.stringify(active)+';'+String.raw`
 if(window.top!==window)return;
 const $=id=>document.getElementById(id),d=$('christmasSkit'),n=$('christmasNotice'),audio=$('christmasAudio'),original=$('bgm');
 const base=performance.now(),eventEnded=()=>!active||serverNow+performance.now()-base>=eventEnd;
 function syncArchive(){if(eventEnded()){active=false;if(lines.length===28)lines.push(['','クリスマスは終了しました。','bull-santa.png']);return true}return false}
 syncArchive();
 const tracks=["Bull's Silent Christmas.mp3","Bull's Silent Christmas2.mp3"].map(x=>root+'christmas/'+encodeURIComponent(x).replaceAll("'",'%27'));
 const doneKey='zaamd-web.christmas-2026.watched.transparent-v2',accountDoneKey=()=>doneKey+'.account.'+account;
 let i=0,track=0,notified=false,account=null,authKnown=false,authBusy=false,finishing=false,epoch=0,pending=false,hidden=false,wasPlaying=false,introTimer=0,introGeneration=0,finishGeneration=0,sceneGeneration=0,rendering=false;
 const read=k=>{try{return localStorage.getItem(k)==='1'}catch{return false}},write=k=>{try{localStorage.setItem(k,'1')}catch{}};
 async function api(action){return fetch(new URL('/account-api/'+action,location.origin),{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',cache:'no-store',body:'{}',signal:AbortSignal.timeout(5000)})}
 async function identify(){if(authBusy)return;authBusy=true;try{const res=await api('profile');if(res.ok){const x=await res.json();account=typeof x.progressOwner==='string'?x.progressOwner:null;authKnown=!!account;const previewUrl=new URL(location.href),preview=mode==='home'&&!!account&&previewUrl.searchParams.get('golden-notice-preview')==='1';if(preview){previewUrl.searchParams.delete('golden-notice-preview');history.replaceState(history.state,'',previewUrl.href)}if((x.goldenReward===5||preview)&&!document.querySelector('.rear-golden-notice'))window.dispatchEvent(new CustomEvent('zaamd-golden-reward',{detail:5}))}else if(res.status===401){authKnown=true;account=null}}catch{}finally{authBusy=false}}
 function spark(host){for(let j=0;j<24;j++){const el=document.createElement('span');el.className='christmas-spark';el.textContent='✦';el.style.left=Math.random()*100+'%';el.style.animationDelay=Math.random()+'s';host.append(el);setTimeout(()=>el.remove(),4300)}}
 function syncMusic(){const on=window.ZaamdBgm.get(),btn=$('christmasBgm');btn.textContent=on?(pending?'♫ BGM 再生':'♫ BGM ON'):'♫ BGM OFF';btn.setAttribute('aria-pressed',String(on))}
 async function play(){if(!d.open||hidden||document.hidden||!window.ZaamdBgm.get())return;const seq=++epoch;if(!audio.getAttribute('src'))audio.src=tracks[track];audio.volume=.45;pending=false;syncMusic();try{await audio.play();if(seq!==epoch)return;if(!d.open||!window.ZaamdBgm.get()||document.hidden||hidden){audio.pause();return}pending=false;syncMusic()}catch{if(seq===epoch&&d.open){pending=true;syncMusic()}}}
 function pause(){epoch++;audio.pause();pending=false;syncMusic()}
 audio.addEventListener('playing',()=>{pending=false;syncMusic()});
 audio.addEventListener('error',()=>{if(d.open&&window.ZaamdBgm.get()){pending=true;syncMusic()}});
 audio.addEventListener('ended',()=>{if(!d.open)return;track=(track+1)%tracks.length;audio.src=tracks[track];void play()});
 original?.addEventListener('play',()=>{if(d.open)original.pause()});
 window.ZaamdBgm.subscribe(on=>{syncMusic();if(!d.open)return;if(on)void play();else pause()});
 $('christmasBgm').onclick=()=>{if(window.ZaamdBgm.get()&&pending){if(audio.error){audio.src=tracks[track];audio.load()}void play()}else window.ZaamdBgm.set(!window.ZaamdBgm.get())};
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else if(d.open)void play()});window.addEventListener('pagehide',()=>{hidden=true;pause()});window.addEventListener('pageshow',()=>{hidden=false;if(d.open)void play()});
 function portraitUrls(portrait){if(portrait.startsWith('card:'))return [root+'christmas/cards/'+portrait.slice(5)+'.webp?v=transparent-v2'];if(portrait.endsWith('.png'))return [root+'christmas/'+portrait+'?v=transparent-v2'];return [root+'christmas/portraits/'+portrait+'.webp?v=transparent-'+(portrait==='officer'?'v4':'v3'),root+'profile-icons/'+portrait+'.webp',root+'pilots/'+portrait+'.webp']}
 async function render(){const token=++sceneGeneration;rendering=true;$('christmasPrev').disabled=true;$('christmasNext').disabled=true;const [speaker,copy,portrait,label]=lines[i];let ready=null;for(const url of portraitUrls(portrait)){const next=new Image();next.src=url;let timeout;try{await Promise.race([next.decode(),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('image timeout')),4000)})]);if(token!==sceneGeneration)return;ready=next;break}catch{if(token!==sceneGeneration)return}finally{clearTimeout(timeout)}}if(token!==sceneGeneration)return;
 const old=$('christmasPortrait'),img=ready||new Image();img.id='christmasPortrait';img.alt=label||speaker;old.replaceWith(img);$('christmasSpeaker').textContent=speaker;$('christmasText').textContent=copy;$('christmasText').scrollTop=0;$('christmasCount').textContent=(i+1)+' / '+lines.length;$('christmasCardName').textContent=label||'';$('christmasPrev').disabled=i===0;$('christmasNext').textContent='▶';$('christmasNext').setAttribute('aria-label',i===lines.length-1?'寸劇を終了する':'次のセリフ');$('christmasStatus').textContent=ready?'':'画像を読み込めませんでした。';$('christmasExit').hidden=true;$('christmasLater').textContent='あとで見る';rendering=false;$('christmasNext').disabled=finishing;if(lines[i+1]){const preload=new Image();preload.src=portraitUrls(lines[i+1][2])[0]}}
 function clearIntro(){introGeneration++;clearTimeout(introTimer);$('christmasStage').classList.remove('christmas-intro')}
 function beginIntro(sceneReady){const token=++introGeneration,stage=$('christmasStage');stage.classList.add('christmas-intro');const room=new Image();room.src=root+'christmas/room.png';let started=false;const ready=()=>{if(started||token!==introGeneration||!d.open)return;started=true;clearTimeout(introTimer);introTimer=setTimeout(()=>{if(token!==introGeneration||!d.open)return;void sceneReady.then(()=>{if(token!==introGeneration||!d.open)return;stage.classList.remove('christmas-intro');$('christmasNext').focus({preventScroll:true})})},2000)};introTimer=setTimeout(ready,5000);room.decode().then(ready,ready)}
 function close(){finishGeneration++;sceneGeneration++;rendering=false;finishing=false;$('christmasNext').disabled=false;clearIntro();pause();audio.removeAttribute('src');audio.load();if(d.open)d.close();$('christmasReward').hidden=true;if(wasPlaying&&original&&window.ZaamdBgm.get()&&!document.hidden)original.play().catch(()=>{});wasPlaying=false}
 function start(){if(d.open)return;syncArchive();if(n.open)n.close();notified=true;i=0;track=0;pending=false;$('christmasReward').hidden=true;wasPlaying=!!original&&!original.paused;original?.pause();$('christmasStage').classList.add('christmas-intro');d.showModal();beginIntro(render());void play()}
 async function finish(){if(finishing)return;const token=++finishGeneration;finishing=true;$('christmasNext').disabled=true;$('christmasStatus').textContent='報酬を確認中…';$('christmasExit').hidden=false;$('christmasLater').textContent='閉じる';try{if(!syncArchive()){const res=await api('christmasComplete');if(token!==finishGeneration||!d.open)return;if(!res.ok&&res.status!==401)throw Error('claim '+res.status);if(res.ok){const data=await res.json();if(token!==finishGeneration||!d.open)return;if(data.christmasReward!==0&&data.christmasReward!==50)throw Error('invalid receipt');if(data.christmasReward===50){if(account)write(accountDoneKey());$('christmasReward').hidden=false;spark($('christmasReward'));window.dispatchEvent(new Event('zaamd-player-authenticated'));return}if(account)write(accountDoneKey())}else if(res.status===401)write(doneKey);if(syncArchive()){i=lines.length-1;render();return}}close()}catch{if(token===finishGeneration&&d.open){$('christmasStatus').textContent='報酬を確認できませんでした。再試行するか閉じてください。';$('christmasNext').textContent='再試行';$('christmasNext').setAttribute('aria-label','報酬を再試行')}}finally{if(token===finishGeneration){finishing=false;$('christmasNext').disabled=rendering}}}
 $('christmasPrev').onclick=()=>{if(finishing||rendering||i===0)return;i--;void render();if(pending||audio.paused)void play()};
 $('christmasNext').onclick=()=>{if(finishing||rendering)return;syncArchive();if(pending||audio.paused)void play();if(i+1===lines.length)void finish();else{i++;void render()}};
 $('christmasLater').onclick=close;$('christmasExit').onclick=close;$('christmasRewardOk').onclick=close;d.addEventListener('cancel',e=>{e.preventDefault();close()});
 $('christmasNoticeLater').onclick=()=>n.close();$('christmasNoticeOpen').onclick=start;n.addEventListener('cancel',e=>{e.preventDefault();n.close()});
 for(const link of document.querySelectorAll('[data-christmas-open]'))link.addEventListener('click',e=>{e.preventDefault();start()});
 function maybe(){if(syncArchive()||mode!=='home'||notified||!authKnown||document.hidden||d.open||n.open||document.querySelector('dialog[open],.rear-golden-notice'))return;const nav=document.querySelector('nav[aria-label="公開予定のコンテンツ"]');if(!nav?.getClientRects().length||document.querySelector('header')?.hidden)return;if(account?read(accountDoneKey()):read(doneKey)){notified=true;return}notified=true;n.showModal();spark(n)}
 if(mode==='news'&&active)void identify();
 if(mode==='home'&&active){const ready=()=>{void identify().then(maybe);const nav=document.querySelector('nav[aria-label="公開予定のコンテンツ"]');if(nav)new MutationObserver(()=>queueMicrotask(maybe)).observe(nav,{attributes:true,attributeFilter:['hidden','style','class']});window.addEventListener('zaamd-golden-notice-open',()=>{if(n.open){notified=false;n.close()}});window.addEventListener('zaamd-golden-notice-closed',()=>setTimeout(maybe,0));window.addEventListener('zaamd-character-guide-close',()=>setTimeout(maybe,0));document.addEventListener('visibilitychange',maybe);document.addEventListener('close',()=>setTimeout(maybe,0),true);window.addEventListener('zaamd-player-authenticated',()=>{void identify().then(maybe)})};if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});else ready()}
 })();</script>`;
 return withSharedBgmPreference(html.replace('</head>',CSS+'</head>').replace('</body>',HTML+js+'</body>'));
}
