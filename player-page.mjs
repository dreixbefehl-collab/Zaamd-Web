// Account UI prototype; not served by the production Worker yet.
export const accountPage = `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PLAYER | Z_Armed</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#10141b;color:#eee;font:16px/1.6 system-ui,sans-serif}main{max-width:480px;margin:auto;padding:20px 16px 48px}h1,h2,a{color:#e6d4a0}h1{letter-spacing:.13em;font-size:28px}h2{font-size:20px}section{border:1px solid #695e46;background:#171e29;padding:16px;border-radius:8px;margin:14px 0}label{display:block;margin:8px 0}input,button{font:inherit;width:100%;padding:12px;border-radius:5px;border:1px solid #9c8858}input{background:#10141b;color:#fff}button{background:#303744;color:#e6d4a0;cursor:pointer;margin-top:8px}button:disabled{opacity:.55}a{display:inline-block;padding:8px 0}p{overflow-wrap:anywhere}.note{font-size:13px;color:#bfc6d1}#agreement{width:auto;margin-right:6px}.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;text-align:center}.stats strong{display:block;color:#e6d4a0;font-size:24px}[hidden]{display:none!important}
</style></head><body><main>
<a href="https://dreixbefehl-collab.github.io/Zaamd-Web/">← TOP MENU</a><h1>PLAYER</h1><p>プレイヤー登録・ログイン</p>
<p id="status" role="status" aria-live="polite">確認中…</p>
<div id="guest" hidden><section><h2>新規登録</h2><p>登録するとONLINEの戦績が保存され、ランキングに参加できます。</p><form id="register"><label for="name">プレイヤー名（最大8文字）</label><input id="name" maxlength="16" required autocomplete="off"><label for="password">パスワード（8文字以上）</label><input id="password" type="password" autocomplete="new-password" minlength="8" maxlength="128" required><p class="note">名前・パスワードを紛失した場合は復旧できません。名前・戦績は公開されます。掲示板の投稿はアカウント削除後も残る場合があります。90日間利用がない場合はランキングから除外、180日間利用がない場合はアカウントと戦績を削除します。</p><label><input id="agreement" type="checkbox" required> 注意事項に同意します</label><button>登録する</button></form><p class="note">メールアドレス不要。同名の登録はできません。名前と戦績は公開されます。登録せずに遊ぶこともできます。</p></section>
<section><h2>ログイン</h2><form id="login"><label for="loginName">プレイヤー名</label><input id="loginName" autocomplete="username" maxlength="16" required><label for="loginPassword">パスワード</label><input id="loginPassword" type="password" autocomplete="current-password" maxlength="128" required><button>ログイン</button></form><p class="note">名前・パスワードの再発行はできません。</p></section></div>
<section id="profile" hidden><h2 id="playerName"></h2><div class="stats"><div>勝利<strong id="wins"></strong></div><div>敗北<strong id="losses"></strong></div><div>勝ち越し<strong id="net"></strong></div></div><p>勝率：<span id="rate"></span></p><a href="/test?online=1">ONLINEで対戦する</a><br><a href="/community">COMMUNITYへ</a><button id="logout" type="button">ログアウト</button><button id="delete" type="button">アカウントを削除</button></section>
<a id="guestPlay" href="/test?online=1">登録せずにONLINEで遊ぶ</a>
</main><script>
(()=>{'use strict';const $=id=>document.getElementById(id);let busy=false;
const msg={name_taken:'その名前はすでに登録されています。',invalid_name:'名前を確認してください。',invalid_credential:'名前またはパスワードを確認してください。',invalid_password:'パスワードは8文字以上にしてください。',agreement_required:'注意事項に同意してください。',registration_limit:'現在、新規登録を制限しています。',account_limit:'通信制限中です。時間をおいてお試しください。'};
async function api(action,data={}){const response=await fetch('/account-api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',cache:'no-store',body:JSON.stringify(data)});let result;try{result=await response.json()}catch{throw Error('通信できませんでした。')}if(!response.ok){const e=Error(msg[result.error]||'通信できませんでした。');e.status=response.status;throw e}return result}
function status(s){$('status').textContent=s}
function render(p){$('guest').hidden=!!p;$('profile').hidden=!p;$('guestPlay').hidden=!!p;if(p){$('playerName').textContent=p.name;$('wins').textContent=p.wins;$('losses').textContent=p.losses;$('net').textContent=(p.net>0?'+':'')+p.net;$('rate').textContent=p.wins+p.losses?Math.round(p.wins/(p.wins+p.losses)*100)+'%':'―'}}
async function task(fn){if(busy)return;busy=true;for(const b of document.querySelectorAll('button'))b.disabled=true;try{await fn()}catch(e){status(e.message)}finally{busy=false;for(const b of document.querySelectorAll('button'))b.disabled=false}}
$('register').onsubmit=e=>{e.preventDefault();task(async()=>{const r=await api('register',{name:$('name').value,password:$('password').value,agreed:$('agreement').checked});$('register').reset();render(r.player);status('登録しました。')})};
$('login').onsubmit=e=>{e.preventDefault();task(async()=>{const r=await api('login',{name:$('loginName').value,password:$('loginPassword').value});$('login').reset();render(r.player);status('ログインしました。')})};
$('logout').onclick=()=>task(async()=>{await api('logout');render(null);status('ログアウトしました。')});
$('delete').onclick=()=>{if(confirm('アカウントと戦績を削除しますか？ 元に戻せません。'))task(async()=>{await api('delete',{confirm:true});render(null);status('削除しました。')})};
task(async()=>{try{const r=await api('profile');render(r.player);status('ログイン中')}catch(e){render(null);if(e.status===401)status('ゲストとして利用中');else throw e}});
})();
</script></body></html>`;
