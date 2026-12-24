// Only composed by the Worker after the independent Fumblez release flag is on.
export function fumblezHomeLink(html,origin){
 if(html.includes('id="fumblezEntrance"'))return html;
 const marker='<!-- LATEST_NEWS_START -->';
 if(!html.includes(marker))throw Error('fumblez_home_marker_missing');
 const href=new URL('/fumblez',origin).href;
 const guideHref=new URL('/fumblez?guide=party',origin).href;
 const notice='<a id="homePartyGuideNotice" class="first-play-notice" href="'+guideHref+'" hidden><strong>FUMBLEZ</strong><span>ガイドと一緒に部隊をつくる！ ›</span></a>';
 const nav='<nav aria-label="公開予定のコンテンツ">';
 if(html.includes(nav))html=html.replace(nav,nav+notice);
 return html.replace(marker,`<style>#fumblezEntrance{display:block;max-width:540px;margin:14px auto 0;padding:17px 10px;text-align:center;text-decoration:none;color:#f4dba4;background:linear-gradient(115deg,#22202a,#3b2c1c 50%,#22202a);border:2px solid #bca16b;border-radius:9px;box-shadow:inset 0 0 18px #0007}#fumblezEntrance strong{display:block;font:bold clamp(27px,8vw,43px)/1.2 Georgia,serif;letter-spacing:.12em}#fumblezEntrance span{display:block;font-size:12px;margin-top:5px}#fumblezEntrance small{display:block;margin-top:9px;font-weight:bold;color:#ffe7b0}#fumblezEntrance:focus-visible{outline:2px solid #ffe7b0;outline-offset:3px}</style><a id="fumblezEntrance" href="${href}"><strong>FUMBLEZ</strong><span>ファンブルズ ｜ 2人対戦・各陣営4機</span><small>PLAY ›</small></a><script id="fumblezMusicHandoff">const handoff=()=>{try{const audio=document.getElementById('bgm'),selected=JSON.parse(localStorage.getItem('zaamd-web.rear-music.v1')||'null'),file=selected?.file||'1Dawn After the War (Remastered).mp3',title=document.getElementById('rearMusicTrack')?.selectedOptions[0]?.textContent||'Dawn After the War';if(audio)sessionStorage.setItem('zaamd-web.fumblez-menu-handoff.v1',JSON.stringify({file,title,time:Number(audio.currentTime)||0}));}catch{}};document.getElementById('fumblezEntrance').addEventListener('click',handoff);const guide=document.getElementById('homePartyGuideNotice');if(guide){const sync=()=>{let seen=false;for(const name of ['localStorage','sessionStorage'])try{if(window[name].getItem('fumblez.party-guide.seen.v1')==='1')seen=true;}catch{}guide.hidden=seen;};guide.addEventListener('click',handoff);window.addEventListener('pageshow',sync);window.addEventListener('storage',sync);sync();}</script>`+marker);
}

// Explicit cutover: the new entrance cannot replace a still-running old game.
export function battleRoyalHomeEnabled(env){
 return env.BATTLEROYAL_ENABLED==='1'&&env.BATTLEROYAL_HOME_ENABLED==='1'&&!!env.BR_ASSETS&&env.FUMBLEZ_RELEASE_ENABLED==='0';
}
export function battleRoyalHomeLink(html,origin){
 if(html.includes('id="fumblezEntrance"')||html.includes('id="battleRoyalEntrance"'))return html;
 const marker='<!-- LATEST_NEWS_START -->';
 if(!html.includes(marker))throw Error('fumblez_home_marker_missing');
 const href=new URL('/battleroyal',origin).href;
 return html.replace(marker,`<style>#battleRoyalEntrance{display:block;max-width:540px;margin:14px auto 0;padding:17px 10px;text-align:center;text-decoration:none;color:#f4dba4;background:linear-gradient(115deg,#22202a,#3b2c1c 50%,#22202a);border:2px solid #bca16b;border-radius:9px;box-shadow:inset 0 0 18px #0007}#battleRoyalEntrance strong{display:block;font:bold clamp(22px,6vw,36px)/1.2 Georgia,serif}#battleRoyalEntrance .br-entry-copy{font-size:14px;font-weight:400;line-height:1.6;margin:8px auto 0;max-width:29em;text-wrap:pretty;color:#fff3d9}#battleRoyalEntrance .br-entry-copy span{display:block;font:inherit;color:inherit;margin:0}#battleRoyalEntrance small{display:block;margin-top:9px;font-weight:bold;color:#ffe7b0}#battleRoyalEntrance:focus-visible{outline:2px solid #ffe7b0;outline-offset:3px}</style><a id="battleRoyalEntrance" href="${href}"><strong>Fumblez BattleRoyal</strong><p class="br-entry-copy"><span>自動で進む編成バトル！</span><span>デッキを組んでダイスで戦おう。</span></p><small>PLAY ›</small></a><script>(()=>{document.getElementById("battleRoyalEntrance").addEventListener("click",()=>{try{const audio=document.getElementById("bgm"),selected=JSON.parse(localStorage.getItem("zaamd-web.rear-music.v1")||"null"),file=selected?.file||"1Dawn After the War (Remastered).mp3",title=document.getElementById("rearMusicTrack")?.selectedOptions[0]?.textContent||"Dawn After the War";if(audio)sessionStorage.setItem("zaamd-web.fumblez-menu-handoff.v1",JSON.stringify({file,title,time:Number(audio.currentTime)||0}));}catch{}});})();</script>`+marker);
}
