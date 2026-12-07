// Read-only arena view reuses the existing spectator board renderer and lease polling.
import {watchPage} from './rear-line-watch-page.mjs';
export function makeArenaWatchPage(){
 let page=watchPage;
 const one=(a,b)=>{if(page.split(a).length!==2)throw Error('arena watch anchor '+a);page=page.replace(a,()=>b)};
 one('<title>REAR LINE LIVE BATTLE</title>','<title>EXPECT Z ARENA</title>');
 one('</style>',`[hidden]{display:none!important}main{padding:4px 6px}h1{font-size:16px;margin:2px 0;text-align:center;letter-spacing:.06em}#watchBoard{width:min(100%,390px,max(170px,calc((100dvh - 270px)*5/7)));margin:3px auto}#watchScore{display:none}#watchTurn,#watchState{margin:2px 0;font-size:12px;min-height:0;line-height:1.2}.arena-player{display:flex;align-items:center;gap:7px;border:1px solid #665d46;border-radius:5px;padding:3px 6px;min-height:38px}.arena-player img{width:30px;height:30px;object-fit:cover;border-radius:4px}.arena-player strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0;font-size:13px}.arena-player span{font-size:11px;color:#e6d4a0}#arenaAudience{display:flex;overflow-x:auto;gap:8px;padding:3px 0;min-height:45px}#arenaAudience>div{flex:0 0 62px;text-align:center;min-width:0;font-size:10px}#arenaAudience img{width:26px;height:26px;object-fit:cover;display:block;margin:auto;border-radius:4px}#arenaAudience small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.audience-title{font-size:11px;color:#d1d5dd;margin:1px 0}#arenaNice{width:100%;padding:5px;border:1px solid #9c8858;border-radius:5px;background:#29291f;color:#e6d4a0;font:inherit}#arenaNice:disabled{opacity:.55}#watchBack{font-size:12px;padding:4px}@media(max-height:499px){#watchBoard{width:min(100%,390px)}}</style>`);
 one('<h1>◉ LIVE BATTLE</h1><p>観戦モード・15秒ごとに更新</p>','<h1>◉ EXPECT Z ARENA</h1><div id="blackProfile" class="arena-player"></div>');
 one('<p id="watchState" role="status">接続中…</p>','<div id="whiteProfile" class="arena-player"></div><div class="audience-title">観戦者 <span id="arenaCount">0</span>人</div><div id="arenaAudience" aria-label="観戦者一覧"></div><button id="arenaNice" disabled>NICE！ — 準備中</button><p id="watchState" role="status">接続中…</p>');
 one('href="/rear-home">← REAR LINEへ戻る','href="/arena">← ARENA MENU');
 one("fetch('/rear-watch-api'","fetch('/arena-api'");
 one('function render(s){',`function avatar(p){const img=document.createElement('img');img.alt='';img.src='https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-icons/'+(/^[a-z]+$/.test(p?.icon??'')?p.icon:'guest')+'.webp';return img}function renderProfiles(data){for(const side of ['black','white']){const p=data.profiles?.[side]??{},el=$(side+'Profile'),name=document.createElement('strong'),unit=document.createElement('span');name.textContent=p.name??'名無しの騎士';unit.textContent=side.toUpperCase()+' '+(p.unit??'')+' ♛ '+(data.snapshot?.score?.[side]??0);el.replaceChildren(avatar(p),name,unit)}const viewers=Array.isArray(data.audience)?data.audience:[];$('arenaCount').textContent=String(viewers.length);$('arenaAudience').replaceChildren(...viewers.map(p=>{const el=document.createElement('div'),name=document.createElement('small');name.textContent=p.name;el.append(avatar(p),name);return el}))}function render(s){`);
 one('render(r.data.snapshot);','renderProfiles(r.data);render(r.data.snapshot);');
 one('リアラインから再度お試しください。','アリーナから再度お試しください。');
 return page;
}
// Apply only to the gated participant page, never CPU practice or private FRIEND.
export function withArenaParticipantNotice(html){
 const guide='あなたの対戦が「EXPECT Z ARENA」で放送される場合があります。観戦者は勝敗予想や応援を通じて、あなたの戦いを楽しむことができます。白熱した戦いを、みんなに見せつけよう！';
 const anchor='game=v.game;$("watchAudience")';
 if(html.split(anchor).length!==2)throw Error('arena participant anchor');
 return html.replace(anchor,'game=v.game;showArenaSelection(v);$("watchAudience")')
 .replace('const note=document.createElement("p");note.id="watchPublicNotice";','const note=document.createElement("p");note.id="watchPublicNotice";')
 .replace('この対戦はリアラインから観戦できます（盤面のみ）。','この対戦はリアラインから観戦できます。'+guide)
 .replace('async function display(v){',`let arenaNotified=null;function showArenaSelection(v){if(!profileMode||v.watch?.arena!==true||!session||arenaNotified===session.code)return;arenaNotified=session.code;const n=document.createElement('div');n.id='arenaSelectedNotice';n.setAttribute('role','status');n.style.cssText='position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);width:min(90vw,420px);text-align:center;padding:15px;background:#101620e8;color:#ffe4a0;border:1px solid #b89a5e;border-radius:8px;z-index:9990;pointer-events:none;font-weight:bold';const t=document.createElement('strong');t.textContent='EXPECT Z ARENA';const p=document.createElement('p');p.textContent='アリーナでの戦いに選ばれました！';n.append(t,p);document.body.append(n);setTimeout(()=>n.remove(),3500)}async function display(v){`);
}
