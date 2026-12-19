// EXPECT Z ARENA permanent lobby. No matchmaking or new network polling.
import {testPage} from './friend-test-page.mjs';
// Keep the ONLINE pending-reward bridge and storage keys identical.
export function arenaRewardBridge(){
 const start=testPage.indexOf('const cpuRewardStorageKey='),end=testPage.indexOf('function updatePractice(active){',start);
 if(start<0||end<=start)throw Error('arena_reward_bridge_anchor');
 return '(()=>{const $=id=>document.getElementById(id),practiceMode=true;'+testPage.slice(start,end)+'window.zaamdArenaRewardInFlight=()=>!!pendingCpuFlight;})();';
}
export function arenaHomeLink(html,requestUrl){
 const arenaUrl=new URL('/arena',requestUrl).href;
 const anchor='</nav><section><h2>INFORMATION</h2>';
 if(html.split(anchor).length!==2)throw Error('arena_home_anchor');
 return html.replace(anchor,'<article><a class="db-btn db-open friend-open" href="'+arenaUrl+'"><h2>EXPECT Z ARENA</h2><p>勝敗を予想しろ！</p><small>OPEN</small></a></article>'+anchor);
}
export function makeArenaPage(){
 return `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>EXPECT Z ARENA</title><style>
 *{box-sizing:border-box} [hidden]{display:none!important}body{margin:0;color:#edf0f5;background:#101620;font:16px system-ui,sans-serif}main{max-width:540px;margin:auto;padding:12px}h1{color:#e6c98d;text-align:center;font-size:clamp(22px,7vw,36px);letter-spacing:.07em;margin:16px 0 4px}p{line-height:1.5}a,button{color:#f2d89b;font:inherit}button{background:#29291f;border:1px solid #b89a5e;border-radius:8px;padding:12px;width:100%;cursor:pointer}button strong,button small{display:block}button strong{font-size:19px}button small{margin-top:6px;color:#e1d8c4;font-size:13px;font-weight:normal}#arenaMenu{display:grid;gap:12px;margin:20px 0}.tagline{text-align:center;color:#e6c98d}.note{color:#c2c8d2;font-size:13px}#practiceFrame{width:100%;border:0;display:block;background:#101620;min-height:360px}#arenaBack{margin:0 0 6px;padding:7px}main.arena-solo-battle{padding:3px 4px}html:has(main.arena-solo-battle),body:has(main.arena-solo-battle),main.arena-solo-battle{overflow-anchor:none}main.arena-solo-battle #zaamdScreenOpen[data-home]{display:none}main.arena-solo-battle #arenaBack{display:block;width:auto;min-height:28px;font-size:12px;line-height:1.15;padding:4px 8px;margin:0 0 2px}main.arena-solo-battle #practiceFrame{min-height:0}#arenaWatchPanel{text-align:center;border:1px solid #81704b;border-radius:8px;padding:20px 12px}#arenaWatchPanel h2{color:#e6c98d;font-size:18px}
 .arena-guide{border:1px solid #81704b;border-radius:8px;background:#171e29;margin:8px 0;color:#edf0f5}.arena-guide summary{cursor:pointer;padding:12px;color:#e6c98d;font-weight:700;font-size:14px}.arena-guide-content{padding:0 12px 12px;font-size:13px;line-height:1.5}.arena-guide-content h2{font-size:18px;color:#f2d89b;margin:8px 0}.arena-guide-content h3{font-size:14px;color:#e6c98d;margin:12px 0 4px}.arena-guide-content p{margin:4px 0 8px}.arena-guide-content table{width:100%;border-collapse:collapse;font-size:12px;text-align:center;table-layout:fixed}.arena-guide-content th,.arena-guide-content td{border:1px solid #665d46;padding:6px 2px;overflow-wrap:anywhere}.arena-guide-content .arena-guide-limit{font-weight:700;color:#f2d89b;margin-top:10px}
 </style></head><body><main>
 <div id="arenaHeading"><a href="/rear-home">← TOP MENU</a><h1>EXPECT Z ARENA</h1><p class="tagline">勝敗を予想しろ！</p></div>
 <section id="arenaMenu" aria-label="ARENAメニュー">
 <button id="arenaSolo" type="button"><strong>CPU BATTLE</strong><small>ひとりでCPU戦・GAMER育成</small></button>
 <button id="arenaLive" type="button"><strong>ARENA LIVE</strong><small>開催中バトル観戦</small></button>
 </section>
 <details id="arenaGuide" class="arena-guide"><summary>？ ARENA GUIDE — 遊び方</summary>
 <div class="arena-guide-content">
 <h2>勝敗予想のキングになろう！</h2>
 <p>CPUを育てたり、開催中のバトルを観戦したり、勝者を予想してEXPECTを集めよう！</p>
 <h3>2つの楽しみ方</h3>
 <p><strong>CPU BATTLE</strong>：アリーナ出場を目指して、CPUの難易度「GAMER（ゲーマー）」を育成しよう！ 登録プレイヤーはLv.5を解禁すると自動的に出場資格を獲得。育成データの同期後、出場候補になります。CPUバトルはオンライン5人以上で、1日最大2試合開催されます。<br><strong>ARENA LIVE</strong>：開催中の試合を観戦・応援。勝者を予想することもできます。</p>
 <h3>CHIPとEXPECTとは？</h3>
 <p><strong>CHIP</strong>：ゲーム内で獲得し、プロフィール装飾の解放や勝敗予想に使えるポイント。<br><strong>EXPECT</strong>：アリーナで獲得する勝敗予想専用のポイント。ほかのものとは交換できません。</p>
 <h3>勝敗予想のルール</h3>
 <p>観戦前に、CHIPまたはEXPECTを使って勝者を予想できます。</p>
 <table aria-label="勝敗予想の結果"><thead><tr><th scope="col">使ったポイント</th><th scope="col">的中！</th><th scope="col">不的中</th></tr></thead><tbody><tr><th scope="row">10 CHIP</th><td>10 CHIP返還<br>＋10 EXPECT</td><td>−10 CHIP</td></tr><tr><th scope="row">10 EXPECT</th><td>10 EXPECT返還<br>＋10 EXPECT</td><td>−10 EXPECT</td></tr></tbody></table>
 <p class="arena-guide-limit">CHIPを使えるのは1日合計50 CHIPまで！</p>
 <p class="note">EXPECTは所持数の範囲で使用できます。的中して戻ったCHIPも、その日の使用枠には戻りません。</p>
 <p>予想するかどうかは自由。ポイントがなくても観戦やNICEによる応援を楽しめます。CHIPとEXPECTはゲーム内専用ポイントで、現金への換金や有料購入はできません。</p>
 <p class="note">観戦は途中退出・再入場できます。予想したポイントは、観戦に戻らなくても試合結果に応じて自動精算されます。</p>
 <p class="note">一度盤面を見た試合には予想参加できません。対人放送の開始から5分未満に自主退出・投了で終了した場合はNO CONTESTとなり、使用したポイントが返還されます。5分未満でも正常決着は成立します。</p>
 </div></details>
 <details id="arenaReceipts" class="arena-guide"><summary>勝敗予想の結果</summary><div class="arena-guide-content"><p>君が参加した直近の勝敗予想を確認する。</p><p id="arenaReceiptZaamd" hidden></p><p id="arenaReceiptBR" hidden></p><p id="arenaReceiptStatus" role="status"></p><button id="arenaReceiptRefresh" type="button">結果を確認</button></div></details>
 <details id="arenaRanking" class="arena-guide"><summary>♛ EXPECT RANKING</summary><div class="arena-guide-content"><p>現在のEXPECT所持数で競おう！</p><p id="arenaRankSelf" hidden></p><ol id="arenaRankRows"></ol><p id="arenaRankStatus" role="status"></p><button id="arenaRankRefresh" type="button">ランキングを更新</button></div></details>
 <button id="arenaBack" type="button" hidden>← ARENA MENU</button><p id="arenaBackStatus" class="note" role="status" hidden>報酬を確認中です。処理が終わってから戻ってください。</p>
 <section id="practiceArea" hidden><iframe id="practiceFrame" title="CPU BATTLE" allow="autoplay" referrerpolicy="no-referrer"></iframe></section>

 <section id="arenaWatchPanel" hidden><h2>ARENA LIVE</h2><p id="arenaLiveStatus" role="status">開催状況を確認してください。</p><a id="arenaWatchLink" hidden>放送中の対戦を観戦する</a><button id="arenaLiveRefresh" type="button">開催状況を更新</button><p class="note">放送は開催条件や通信保護の状況により制限される場合があります。</p></section>
 <script>
 ${arenaRewardBridge()}
 (()=>{const $=id=>document.getElementById(id),frame=$('practiceFrame');let mode='menu',battle=false,liveGeneration=0,requested=location.search?new URLSearchParams(location.search).get('broadcast'):null;
 function show(next){mode=next;if(next!=='solo'){battle=false;document.querySelector('main').classList.remove('arena-solo-battle')}try{const u=new URL(location.href);if(next==='menu'){u.searchParams.delete('view');u.searchParams.delete('broadcast')}else u.searchParams.set('view',next);history.replaceState(null,'',u.href)}catch{}$('arenaBackStatus').hidden=true;$('arenaHeading').hidden=next==='solo';$('arenaMenu').hidden=next!=='menu';$('arenaGuide').hidden=next!=='menu';$('arenaRanking').hidden=next!=='menu';$('arenaReceipts').hidden=next!=='menu';$('arenaBack').hidden=next==='menu';$('practiceArea').hidden=next!=='solo';$('arenaWatchPanel').hidden=next!=='live'}
 let rankLoaded=false,rankBusy=false;async function loadRanking(){if(rankBusy||mode!=='menu')return;rankBusy=true;const status=$('arenaRankStatus'),button=$('arenaRankRefresh');button.disabled=true;status.textContent='ランキングを確認中…';try{const r=await fetch('/arena-api',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',cache:'no-store',body:JSON.stringify({action:'ranking'})}),d=await r.json();if(!r.ok||!Array.isArray(d.top))throw Error('ranking');const rows=d.top.map(p=>{const li=document.createElement('li');li.textContent=p.name+' ｜ '+p.expect+' EXPECT';return li});$('arenaRankRows').replaceChildren(...rows);$('arenaRankSelf').hidden=!d.self;if(d.self)$('arenaRankSelf').textContent='あなた：'+d.self.expect+' EXPECT'+(d.self.rank?' ｜ '+d.self.rank+'位':' ｜ ランク外');status.textContent=rows.length?'':'まだEXPECT獲得者はいません。';rankLoaded=true}catch{status.textContent='ランキングを取得できませんでした。'}finally{rankBusy=false;button.disabled=false}}
 $('arenaRanking').ontoggle=()=>{if($('arenaRanking').open&&!rankLoaded)void loadRanking()};$('arenaRankRefresh').onclick=()=>void loadRanking();
 let receiptBusy=false;async function loadReceipts(){if(receiptBusy||mode!=='menu')return;receiptBusy=true;const status=$('arenaReceiptStatus'),button=$('arenaReceiptRefresh');button.disabled=true;status.textContent='勝敗予想の結果を確認中…';$('arenaReceiptZaamd').hidden=true;$('arenaReceiptBR').hidden=true;try{const r=await fetch('/arena-api',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',cache:'no-store',body:JSON.stringify({action:'latest-receipts'})}),d=await r.json();if(r.status===401||r.status===403){status.textContent='ログインすると確認できる。';return}if(!r.ok||!d.zaamd||!d.battleroyal)throw Error('receipt');const label={ACTIVE:'予想済',PENDING:'精算待ち',CORRECT:'的中！',INCORRECT:'不的中',NO_CONTEST:'返還'};function showReceipt(id,name,receipt){const p=$(id);p.hidden=false;if(!receipt.accepted){p.textContent=name+'：確認できる予想はない。';return}const parts=[name+'：'+(label[receipt.outcome]??'予想確認'),receipt.stake.amount+' '+receipt.stake.currency];if(receipt.outcome==='CORRECT'||receipt.outcome==='NO_CONTEST'){if(receipt.credit.chip)parts.push(receipt.credit.chip+' CHIP返還');if(receipt.credit.expect)parts.push(receipt.credit.expect+' EXPECT'+(receipt.outcome==='NO_CONTEST'?'返還':'獲得'));}p.textContent=parts.join(' ／ ')}showReceipt('arenaReceiptZaamd','ツァームド',d.zaamd);showReceipt('arenaReceiptBR','ファンブルズ',d.battleroyal);status.textContent='CHIP '+d.wallet.chips+' ｜ EXPECT '+d.wallet.expect;}catch{status.textContent='勝敗予想の結果を確認できませんでした。';}finally{receiptBusy=false;button.disabled=false}}
 $('arenaReceipts').ontoggle=()=>{if($('arenaReceipts').open)void loadReceipts()};$('arenaReceiptRefresh').onclick=()=>void loadReceipts();
 $('arenaSolo').onclick=()=>{if(mode!=='menu')return;show('solo');frame.src='/practice?reward=1'};
 async function refreshLive(){const generation=++liveGeneration,status=$('arenaLiveStatus'),link=$('arenaWatchLink'),button=$('arenaLiveRefresh');link.hidden=true;link.removeAttribute('href');button.disabled=true;status.textContent='開催状況を確認中…';try{const r=await fetch('/arena-api',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',cache:'no-store',body:JSON.stringify({action:'current'})});const data=await r.json();if(generation!==liveGeneration||mode!=='live')return;if(!r.ok){status.textContent=['arena_protection','rear_daily_limit'].includes(data.error)?'現在、通信保護のため新規観戦を休止しています。':'開催状況を確認できませんでした。';return}if(requested&&data.id!==requested){status.textContent='通知された放送は終了しました。';requested=null;return}if(data.active===true&&/^[0-9a-f-]{36}$/.test(data.id)&&['ONLINE','REAR LINE','CPU','FUMBLEZ','BATTLEROYAL'].includes(data.kind)){status.textContent=(data.kind==='CPU'?'GAMER Lv.5':data.kind==='BATTLEROYAL'?'FUMBLEZ BATTLE ROYAL':data.kind)+' 放送中';link.href=(data.kind==='BATTLEROYAL'?'/battleroyal/online.html?broadcast=':data.kind==='FUMBLEZ'?'/fumblez-watch#':'/arena-intro#')+data.id;link.hidden=false}else status.textContent='現在は開催待ちです。'}catch{if(generation===liveGeneration&&mode==='live')status.textContent='通信できませんでした。'}finally{if(generation===liveGeneration)button.disabled=false}}
 $('arenaLive').onclick=()=>{if(mode==='menu'){show('live');void refreshLive()}};
 $('arenaLiveRefresh').onclick=()=>{if(mode==='live')void refreshLive()};
 if(requested&&/^[0-9a-f-]{36}$/.test(requested)){show('live');void refreshLive()}else{const view=new URLSearchParams(location.search||'').get('view');if(view==='solo')$('arenaSolo').onclick();else if(view==='live')$('arenaLive').onclick();}
 $('arenaBack').onclick=()=>{requested=null;if(mode==='solo'){let state=null;try{state=frame.contentWindow?.zaamdArenaExitState?.()}catch{}if(state?.reward||window.zaamdArenaRewardInFlight?.()){$('arenaBackStatus').hidden=false;return}if((state?state.active:battle)&&!confirm('対戦を中断しますか？'))return;frame.removeAttribute('src');battle=false}liveGeneration++;show('menu')};
 window.addEventListener('message',e=>{if(mode!=='solo'||e.origin!==location.origin||e.source!==frame.contentWindow)return;const d=e.data;if(d?.type==='zaamd-practice-height'&&Number.isFinite(d.height)&&d.height>=0)frame.style.height=Math.max(360,Math.min(5000,Math.ceil(d.height)))+'px';if(d?.type==='zaamd-practice-phase'){battle=d.battle===true;document.querySelector('main').classList.toggle('arena-solo-battle',battle)}});
 })();
 </script></main></body></html>`;
}
