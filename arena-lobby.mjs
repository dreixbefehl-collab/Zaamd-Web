// EXPECT Z ARENA permanent lobby. No matchmaking or new network polling.
import {testPage} from './friend-test-page.mjs';
// Keep the ONLINE pending-reward bridge and storage keys identical.
export function arenaRewardBridge(){
 const start=testPage.indexOf('const cpuRewardStorageKey='),end=testPage.indexOf('function updatePractice(active){',start);
 if(start<0||end<=start)throw Error('arena_reward_bridge_anchor');
 return '(()=>{const $=id=>document.getElementById(id),practiceMode=true;'+testPage.slice(start,end)+'})();';
}
export function arenaHomeLink(html){
 const anchor='</nav><section><h2>INFORMATION</h2>';
 if(html.split(anchor).length!==2)throw Error('arena_home_anchor');
 return html.replace(anchor,'<article><a class="db-btn db-open friend-open" href="/arena"><h2>EXPECT Z ARENA</h2><p>勝敗を予想しろ！</p><small>OPEN</small></a></article>'+anchor);
}
export function makeArenaPage(){
 return `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>EXPECT Z ARENA</title><style>
 *{box-sizing:border-box} [hidden]{display:none!important}body{margin:0;color:#edf0f5;background:#101620;font:16px system-ui,sans-serif}main{max-width:540px;margin:auto;padding:12px}h1{color:#e6c98d;text-align:center;font-size:clamp(22px,7vw,36px);letter-spacing:.07em;margin:16px 0 4px}p{line-height:1.5}a,button{color:#f2d89b;font:inherit}button{background:#29291f;border:1px solid #b89a5e;border-radius:8px;padding:12px;width:100%;cursor:pointer}button strong,button small{display:block}button strong{font-size:19px}button small{margin-top:6px;color:#e1d8c4;font-size:13px;font-weight:normal}#arenaMenu{display:grid;gap:12px;margin:20px 0}.tagline{text-align:center;color:#e6c98d}.note{color:#c2c8d2;font-size:13px}#practiceFrame{width:100%;border:0;display:block;background:#101620;min-height:360px}#arenaBack{margin:0 0 6px;padding:7px}#arenaWatchPanel{text-align:center;border:1px solid #81704b;border-radius:8px;padding:20px 12px}#arenaWatchPanel h2{color:#e6c98d;font-size:18px}
 </style></head><body><main>
 <div id="arenaHeading"><a href="/rear-home">← TOP MENU</a><h1>EXPECT Z ARENA</h1><p class="tagline">勝敗を予想しろ！</p></div>
 <section id="arenaMenu" aria-label="ARENAメニュー">
 <button id="arenaSolo" type="button"><strong>CPU BATTLE</strong><small>ひとりでCPU戦・GAMER育成</small></button>
 <button id="arenaLive" type="button"><strong>ARENA LIVE</strong><small>開催中バトル観戦</small></button>
 </section>
 <button id="arenaBack" type="button" hidden>← ARENA MENU</button>
 <section id="practiceArea" hidden><iframe id="practiceFrame" title="CPU BATTLE" allow="autoplay" referrerpolicy="no-referrer"></iframe></section>
 <div id="pendingCpuRewardPanel" hidden><p id="pendingCpuRewardText" role="status"></p><button id="pendingCpuRewardRetry" type="button" hidden>CPU戦の報酬を再確認</button></div>
 <section id="arenaWatchPanel" hidden><h2>ARENA LIVE</h2><p role="status">現在、放送機能は準備中です。</p><p class="note">開催中の対戦がここに表示されます。</p></section>
 <script>
 ${arenaRewardBridge()}
 (()=>{const $=id=>document.getElementById(id),frame=$('practiceFrame');let mode='menu',battle=false;
 function show(next){mode=next;$('arenaHeading').hidden=next==='solo';$('arenaMenu').hidden=next!=='menu';$('arenaBack').hidden=next==='menu';$('practiceArea').hidden=next!=='solo';$('arenaWatchPanel').hidden=next!=='live'}
 $('arenaSolo').onclick=()=>{if(mode!=='menu')return;show('solo');frame.src='/practice?reward=1'};
 $('arenaLive').onclick=()=>{if(mode==='menu')show('live')};
 $('arenaBack').onclick=()=>{if(mode==='solo'){if(!confirm(battle?'CPU戦を終了してアリーナへ戻りますか？':'報酬の確認が済んでいることを確認し、アリーナへ戻りますか？'))return;frame.removeAttribute('src');battle=false}show('menu')};
 window.addEventListener('message',e=>{if(mode!=='solo'||e.origin!==location.origin||e.source!==frame.contentWindow)return;const d=e.data;if(d?.type==='zaamd-practice-height'&&Number.isFinite(d.height)&&d.height>=0)frame.style.height=Math.max(360,Math.min(5000,Math.ceil(d.height)))+'px';if(d?.type==='zaamd-practice-phase')battle=d.battle===true});
 })();
 </script></main></body></html>`;
}
