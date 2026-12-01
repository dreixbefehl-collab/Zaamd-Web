// Account UI prototype; not served by the production Worker yet.
export const accountPage = `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PLAYER | Z_Armed</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#10141b;color:#eee;font:16px/1.6 system-ui,sans-serif}main{max-width:480px;margin:auto;padding:20px 16px 48px}h1,h2,a{color:#e6d4a0}h1{letter-spacing:.13em;font-size:28px}h2{font-size:20px}section{border:1px solid #695e46;background:#171e29;padding:16px;border-radius:8px;margin:14px 0}label{display:block;margin:8px 0}input,button{font:inherit;width:100%;padding:12px;border-radius:5px;border:1px solid #9c8858}input{background:#10141b;color:#fff}button{background:#303744;color:#e6d4a0;cursor:pointer;margin-top:8px}button:disabled{opacity:.55}a{display:inline-block;padding:8px 0}p{overflow-wrap:anywhere}.note{font-size:13px;color:#bfc6d1}#recoveryCode{font:14px/1.6 monospace;white-space:pre-wrap;overflow-wrap:anywhere;background:#10141b;padding:10px;user-select:all}.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;text-align:center}.stats strong{display:block;color:#e6d4a0;font-size:24px}[hidden]{display:none!important}
</style></head><body><main>
<a href="https://dreixbefehl-collab.github.io/Zaamd-Web/">← TOP MENU</a><h1>PLAYER</h1><p>プレイヤー登録・ログイン</p>
<p id="status" role="status" aria-live="polite">確認中…</p>
<div id="guest" hidden><section><h2>新規登録</h2><p>登録するとONLINEの戦績が保存され、ランキングに参加できます。</p><form id="register"><label for="name">プレイヤー名（最大8文字）</label><input id="name" maxlength="16" required autocomplete="off"><button>登録する</button></form><p class="note">メールアドレス不要。同名の登録はできません。名前と戦績は公開されます。登録せずに遊ぶこともできます。</p></section>
<section><h2>ログイン</h2><form id="login"><label for="credential">引き継ぎキー</label><input id="credential" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" required maxlength="97"><button>ログイン</button></form><p class="note">登録時の引き継ぎキーを使用します。キーを他人に教えないでください。</p></section></div>
<section id="recovery" hidden><h2>引き継ぎキー</h2><p>このキーを安全な場所に保存してください。なくすと端末変更時などにアカウントを復元できません。</p><p id="recoveryCode"></p><button id="copy" type="button">キーをコピー</button><button id="saved" type="button">保存しました</button></section>
<section id="profile" hidden><h2 id="playerName"></h2><div class="stats"><div>勝利<strong id="wins"></strong></div><div>敗北<strong id="losses"></strong></div><div>勝ち越し<strong id="net"></strong></div></div><p>勝率：<span id="rate"></span></p><a href="/test?online=1">ONLINEで対戦する</a><button id="logout" type="button">ログアウト</button><button id="delete" type="button">アカウントを削除</button></section>
<a href="/test?online=1">登録せずにONLINEで遊ぶ</a>
</main><script>
(()=>{'use strict';const $=id=>document.getElementById(id);let busy=false;
const msg={name_taken:'その名前はすでに登録されています。',invalid_name:'名前を確認してください。',invalid_credential:'引き継ぎキーを確認してください。',registration_limit:'現在、新規登録を制限しています。',account_limit:'通信制限中です。時間をおいてお試しください。'};
async function api(action,data={}){const response=await fetch('/account-api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',cache:'no-store',body:JSON.stringify(data)});let result;try{result=await response.json()}catch{throw Error('通信できませんでした。')}if(!response.ok){const e=Error(msg[result.error]||'通信できませんでした。');e.status=response.status;throw e}return result}
function status(s){$('status').textContent=s}
function render(p){$('guest').hidden=!!p;$('profile').hidden=!p;if(p){$('playerName').textContent=p.name;$('wins').textContent=p.wins;$('losses').textContent=p.losses;$('net').textContent=(p.net>0?'+':'')+p.net;$('rate').textContent=p.wins+p.losses?Math.round(p.wins/(p.wins+p.losses)*100)+'%':'―'}}
function clearRecovery(){$('recoveryCode').textContent='';$('recovery').hidden=true}
async function task(fn){if(busy)return;busy=true;for(const b of document.querySelectorAll('button'))b.disabled=true;try{await fn()}catch(e){status(e.message)}finally{busy=false;for(const b of document.querySelectorAll('button'))b.disabled=false}}
$('register').onsubmit=e=>{e.preventDefault();task(async()=>{const r=await api('register',{name:$('name').value});render(r.player);$('name').value='';$('recoveryCode').textContent=r.credential;$('recovery').hidden=false;status('登録しました。引き継ぎキーを保存してください。')})};
$('login').onsubmit=e=>{e.preventDefault();task(async()=>{const r=await api('login',{credential:$('credential').value.trim()});$('credential').value='';clearRecovery();render(r.player);status('ログインしました。')})};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('recoveryCode').textContent);status('キーをコピーしました。')}catch{status('キーを長押ししてコピーしてください。')}};
$('saved').onclick=()=>{clearRecovery();status('引き継ぎキーを安全に保管してください。')};
$('logout').onclick=()=>task(async()=>{await api('logout');clearRecovery();render(null);status('ログアウトしました。')});
$('delete').onclick=()=>{if(confirm('アカウントと戦績を削除しますか？ 元に戻せません。'))task(async()=>{await api('delete',{confirm:true});clearRecovery();render(null);status('削除しました。')})};
task(async()=>{try{const r=await api('profile');render(r.player);status('ログイン中')}catch(e){render(null);if(e.status===401)status('ゲストとして利用中');else throw e}});
})();
</script></body></html>`;
