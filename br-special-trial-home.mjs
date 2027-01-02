// Caller must authenticate the existing owner before inserting this link.
export function specialTrialHomeLink(html,origin){
 if(html.includes('id="specialTrialEntrance"'))return html;
 const href=new URL('/battleroyal-special-preview/',origin).href;
 const link='<a id="specialTrialEntrance" href="'+href+'"><strong>限定試遊ファンブルズ</strong><p class="br-entry-copy"><span>自動で進む編成バトル！</span><span>デッキを組んでダイスで戦おう。</span></p><small>限定試遊 ›</small></a>';
 const style='<style>#specialTrialEntrance{display:block;max-width:540px;margin:8px auto 0;padding:17px 10px;text-align:center;text-decoration:none;color:#f4dba4;background:linear-gradient(115deg,#22202a,#3b2c1c 50%,#22202a);border:2px solid #bca16b;border-radius:9px;box-shadow:inset 0 0 18px #0007}#specialTrialEntrance strong{display:block;font:bold clamp(22px,6vw,36px)/1.2 Georgia,serif}#specialTrialEntrance .br-entry-copy{font-size:14px;font-weight:400;line-height:1.6;margin:8px auto 0;max-width:29em;text-wrap:pretty;color:#fff3d9}#specialTrialEntrance .br-entry-copy span{display:block;font:inherit;color:inherit}#specialTrialEntrance small{display:block;margin-top:9px;font-weight:bold;color:#ffe7b0}</style>';
 const script='<script>(()=>{document.getElementById("specialTrialEntrance").addEventListener("click",()=>{try{const audio=document.getElementById("bgm"),selected=JSON.parse(localStorage.getItem("zaamd-web.rear-music.v1")||"null"),file=selected?.file||"1Dawn After the War (Remastered).mp3",title=document.getElementById("rearMusicTrack")?.selectedOptions[0]?.textContent||"Dawn After the War";if(audio)sessionStorage.setItem("zaamd-web.fumblez-menu-handoff.v1",JSON.stringify({file,title,time:Number(audio.currentTime)||0}));}catch{}});})();</script>';
 return html.replace(/<a id="battleRoyalEntrance"[^>]*>[\s\S]*?<\/a>/,m=>m+style+link+script);
}
export function specialTrialAssets(file){
 return /^(?:(?:online|deck-rules)\.html|(?:preview|deck-editor|deck-view-parts)\.css|cards\.json|asset-index\.json|card-back\.webp|(?:online|remote-client|battle-view|play|battle|core|dice|layout|guide|session|pilot-basics|card-picker|bgm|se|deck-editor|pilot-deck|deck-battle|deck-play|deck-battle-view|deck-view-parts|deck-visuals|deck-guide|three-player-stages|eleven-stage-challenge|inma-dialogue|pilot-marks|password-code|special-info)\.mjs|cards\/(?:machines|pilots)\/[a-z0-9-]+\.(?:png|jpg|webp))$/.test(file);
}
