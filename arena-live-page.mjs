// Read-only arena view reuses the existing board renderer with WebSocket push.
import {watchPage} from './rear-line-watch-page.mjs';
import {niceOverlayScript} from './arena-nice.mjs';
export function makeArenaWatchPage(){
 let page=watchPage;
 const one=(a,b)=>{if(page.split(a).length!==2)throw Error('arena watch anchor '+a);page=page.replace(a,()=>b)};
 one('<title>REAR LINE LIVE BATTLE</title>','<title>EXPECT Z ARENA</title>');
 one('</style>',`[hidden]{display:none!important}main{padding:4px 6px}h1{font-size:16px;margin:2px 0;text-align:center;letter-spacing:.06em}#watchBoard{width:min(100%,390px,max(170px,calc((100dvh - 280px)*5/7)));margin:3px auto}#watchScore{display:none}.arena-heading{display:flex;align-items:center;justify-content:space-between;gap:5px}.arena-heading h1{flex:1}#arenaFlip{padding:4px 7px;color:#e6d4a0;background:#29291f;border:1px solid #9c8858;border-radius:4px;font:11px system-ui;white-space:nowrap}#watchBoard.flipped{transform:rotate(180deg)}#watchBoard.flipped>div{transform:rotate(180deg)}#watchBoard.flipped img.black{transform:none}#watchBoard.flipped img.white{transform:rotate(180deg)}#watchTurn,#watchState{margin:2px 0;font-size:12px;min-height:0;line-height:1.2}.arena-player{display:flex;align-items:center;gap:7px;border:1px solid #665d46;border-radius:5px;padding:3px 6px;min-height:38px}.arena-player img{width:30px;height:30px;object-fit:cover;border-radius:4px}.arena-player strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0;font-size:13px}.arena-player span{font-size:11px;color:#e6d4a0}#arenaAudience{display:flex;overflow-x:auto;gap:8px;padding:3px 0;min-height:45px}#arenaAudience>div{flex:0 0 62px;text-align:center;min-width:0;font-size:10px}#arenaAudience img{width:26px;height:26px;object-fit:cover;display:block;margin:auto;border-radius:4px}#arenaAudience small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.audience-title{font-size:11px;color:#d1d5dd;margin:1px 0}#arenaNice{width:100%;padding:5px;border:1px solid #9c8858;border-radius:5px;background:#29291f;color:#e6d4a0;font:inherit}#arenaNice:disabled{opacity:.55}#watchBack{font-size:12px;padding:4px}@media(max-height:499px){#watchBoard{width:min(100%,390px)}}</style>`);
 one('<h1>◉ LIVE BATTLE</h1><p>観戦モード・15秒ごとに更新</p>','<div class="arena-heading"><h1>◉ EXPECT Z ARENA</h1><button id="arenaFlip" type="button" aria-pressed="false" aria-label="盤面の上下切り替え">⇅ 上下切替</button></div><div id="blackProfile" class="arena-player"></div>');
 one('<p id="watchState" role="status">接続中…</p>','<div id="whiteProfile" class="arena-player"></div><div class="audience-title">観戦者 <span id="arenaCount">0</span>人</div><div id="arenaAudience" aria-label="観戦者一覧"></div><button id="arenaNice" disabled>NICE — 残り2回</button><p id="watchState" role="status">接続中…</p>');
 one('href="/rear-home">← REAR LINEへ戻る','href="/arena">← ARENA MENU');
 const begin=page.indexOf('let timer=null'),end=page.indexOf('function render(s){',begin);
 if(begin<0||end<=begin)throw Error('arena socket prefix anchor');
 page=page.slice(0,begin)+`let socket=null,closed=false,lastRevision=-1,profiles={},audience=[],snapshot=null,niceLeft=0,latestNice=null,lastNice=0,niceUntil=0,niceTimer=null,nicePending=false;
 ${niceOverlayScript}
 function refreshNice(){clearTimeout(niceTimer);const b=$('arenaNice'),wait=Math.max(0,niceUntil-performance.now());b.disabled=closed||nicePending||niceLeft===0||wait>0;b.textContent='NICE — 残り'+niceLeft+'回'+(!closed&&niceLeft>0&&wait>0?'（'+Math.ceil(wait/1000)+'秒）':'');if(!closed&&wait>0)niceTimer=setTimeout(refreshNice,Math.min(wait,1000))}
 function updateNice(n,ms=0){niceLeft=Number.isInteger(n)?Math.max(0,Math.min(2,n)):0;nicePending=false;lockNice(ms)}
 function lockNice(ms){if(Number.isFinite(ms)&&ms>0)niceUntil=Math.max(niceUntil,performance.now()+Math.min(5000,ms));refreshNice()}
 function stop(message){closed=true;updateNice(0);status.textContent=message;if(socket)try{socket.close(1000,'viewer_done')}catch{}}
 `+page.slice(end);
 one('function render(s){',`const flip=$('arenaFlip');let flipped=false;flip.onclick=()=>{flipped=!flipped;flip.setAttribute('aria-pressed',String(flipped));board.classList.toggle('flipped',flipped);board.before($(flipped?'whiteProfile':'blackProfile'));board.after($(flipped?'blackProfile':'whiteProfile'));};function avatar(p){const img=document.createElement('img');img.alt='';img.src='https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-icons/'+(/^[a-z]+$/.test(p?.icon??'')?p.icon:'guest')+'.webp';return img}function renderProfiles(data){for(const side of ['black','white']){const p=data.profiles?.[side]??{},el=$(side+'Profile'),name=document.createElement('strong'),unit=document.createElement('span');name.textContent=p.name??'名無しの騎士';unit.textContent=side.toUpperCase()+' '+(p.unit??'')+' ♛ '+(data.snapshot?.score?.[side]??0);el.replaceChildren(avatar(p),name,unit)}const viewers=Array.isArray(data.audience)?[...data.audience]:[];if(latestNice){const idx=viewers.findIndex(p=>p.ref===latestNice.sender);if(idx>=0)viewers.unshift(...viewers.splice(idx,1))}$('arenaCount').textContent=String(viewers.length);$('arenaAudience').replaceChildren(...viewers.map(p=>{const el=document.createElement('div'),name=document.createElement('small');name.textContent=p.name;if(latestNice&&p.ref===latestNice.sender&&Date.now()-latestNice.at<2200)el.style.background='#66532c';el.append(avatar(p),name);return el}))}function render(s){`);
 const tail=page.indexOf('function schedule(ms)');
 if(tail<0)throw Error('arena socket tail anchor');
 page=page.slice(0,tail)+`function connect(){
 if(!/^[0-9a-f-]{36}$/.test(id)){stop('観戦する対戦をアリーナで選んでください。');return}
 try{const url=new URL('/arena-socket',location.origin);url.protocol=url.protocol==='https:'?'wss:':'ws:';url.searchParams.set('id',id);socket=new WebSocket(url.href);
 socket.onmessage=e=>{if(closed)return;try{const m=JSON.parse(e.data);if(m.type==='board'&&m.snapshot?.id===id&&Number.isSafeInteger(m.snapshot.revision)&&m.snapshot.revision>lastRevision){lastRevision=m.snapshot.revision;snapshot=m.snapshot;if(m.profiles)profiles=m.profiles;if(Array.isArray(m.audience))audience=m.audience;if(Number.isInteger(m.niceRemaining))updateNice(m.niceRemaining,m.cooldownMs);renderProfiles({profiles,audience,snapshot});render(snapshot)}else if(m.type==='audience'&&Array.isArray(m.audience)){audience=m.audience;if(snapshot)renderProfiles({profiles,audience,snapshot})}else if(m.type==='nice'&&m.id===id&&Number.isSafeInteger(m.seq)&&m.seq>lastNice){lastNice=m.seq;lockNice(m.cooldownMs);latestNice={...m,at:Date.now()};showArenaNice(m);if(snapshot)renderProfiles({profiles,audience,snapshot});setTimeout(()=>{if(!closed&&snapshot)renderProfiles({profiles,audience,snapshot})},2300)}else if(m.type==='nice-remaining')updateNice(m.remaining,m.cooldownMs);else if(m.type==='ended')stop('放送が終了しました。')}catch{}};
 socket.onclose=()=>{if(!closed)stop('観戦できませんでした。満員・通信保護・放送終了の場合があります。')};
 socket.onerror=()=>{if(!closed)stop('観戦できませんでした。満員・通信保護・通信状況をご確認ください。')};
 }catch{stop('通信できませんでした。')}
 }
 $('arenaNice').onclick=()=>{if(!closed&&!nicePending&&niceLeft>0&&performance.now()>=niceUntil&&socket?.readyState===1){nicePending=true;refreshNice();try{socket.send('nice')}catch{nicePending=false;refreshNice()}}};
 $('watchBack').onclick=()=>stop('観戦を終了しました。');
 window.addEventListener('pagehide',()=>stop('観戦を終了しました。'));
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&!closed)stop('観戦を終了しました。再度アリーナからお入りください。')});
 connect();})();</script></body></html>`;
 return page;
}
// Apply only to the gated participant page, never CPU practice or private FRIEND.
export function withArenaParticipantNotice(html){
 const guide='あなたの対戦が「EXPECT Z ARENA」で放送される場合があります。観戦者は勝敗予想や応援を通じて、あなたの戦いを楽しむことができます。白熱した戦いを、みんなに見せつけよう！';
 const anchor='game=v.game;$("watchAudience")';
 if(html.split(anchor).length!==2)throw Error('arena participant anchor');
 return html.replace(anchor,'game=v.game;showArenaSelection(v);showParticipantNice(v);$("watchAudience")')
 .replace('const note=document.createElement("p");note.id="watchPublicNotice";','const note=document.createElement("p");note.id="watchPublicNotice";')
 .replace('この対戦はリアラインから観戦できます（盤面のみ）。','この対戦はリアラインから観戦できます。'+guide)
 .replace('async function display(v){',`let arenaNotified=null,niceMatch=null,niceSeq=0,niceShownAt=-5000;${niceOverlayScript}function showParticipantNice(v){const w=v.watch;if(!w?.arena||!w.arenaId)return;if(niceMatch!==w.arenaId){niceMatch=w.arenaId;niceSeq=0;niceShownAt=-5000}const e=(w.nice??[]).filter(e=>e.id===niceMatch&&e.seq>niceSeq).at(-1);if(e){niceSeq=e.seq;if(performance.now()-niceShownAt>=5000){niceShownAt=performance.now();showArenaNice(e)}}}function showArenaSelection(v){if(!profileMode||v.watch?.arena!==true||!session||arenaNotified===session.code)return;arenaNotified=session.code;const n=document.createElement('div');n.id='arenaSelectedNotice';n.setAttribute('role','status');n.style.cssText='position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);width:min(90vw,420px);text-align:center;padding:15px;background:#101620e8;color:#ffe4a0;border:1px solid #b89a5e;border-radius:8px;z-index:9990;pointer-events:none;font-weight:bold';const t=document.createElement('strong');t.textContent='EXPECT Z ARENA';const p=document.createElement('p');p.textContent='アリーナでの戦いに選ばれました！';const reward=document.createElement('p');reward.textContent='EXPECTを獲得しよう！';n.append(t,p,reward);document.body.append(n);setTimeout(()=>n.remove(),3500)}async function display(v){`);
}
