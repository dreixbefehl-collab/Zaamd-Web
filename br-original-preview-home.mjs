// Server-rendered, account-gated entries. Never expose a trial link to guests.
export async function withOwnerPreviewHome(html,request,env,session){
 const four=env.FOUR_PREVIEW_ENABLED==='1',royal=env.BATTLEROYAL_OWNER_PREVIEW_ENABLED==='1',original=env.BR_ORIGINAL_PREVIEW_ENABLED==='1';
 const marker='<!-- LATEST_NEWS_START -->';
 if(!session||!env.BR_ASSETS||(!four&&!royal&&!original)||!html.includes(marker)||html.includes('id="ownerFumblezPreview"'))return html;
 try{
  const ip=request.headers.get('CF-Connecting-IP')||'unknown';
  if(!(await env.TEST_LIMIT.limit({key:'fumblez-preview-home:'+ip})).success)return html;
  const stub=env.ROOMS.get(env.ROOMS.idFromName('connection-test-v1'));
  const auth=await stub.fetch('https://internal/'+(four?'four-preview-owner-access':royal?'battleroyal-preview-access':'battleroyal-original-preview-access'),{headers:{Cookie:'__Host-zaamd-player='+session}});
  if(auth.status!==204)return html;
 }catch{return html;}
 const origin=new URL(request.url).origin;
 const entry=(id,path,title,desc)=>`<a id="${id}" href="${new URL(path,origin).href}"><strong>${title}</strong><span>${desc}</span><small>限定試遊 ›</small></a>`;
 const links=(four?entry('fourPreviewEntrance','/fumblez-preview/','FUMBLEZ','ファンブルズ ｜ 4機編成'):'')+(royal?entry('royalPreviewEntrance','/battleroyal-preview/','Fumblez BattleRoyal','ファンブルズ ｜ 3人対戦'):'')+(original?entry('originalRoyalPreviewEntrance','/battleroyal-original-preview/','新バトルロイヤル','ファンブルズ ｜ 3人戦・連勝モード'):'');
 const style='<style>#ownerFumblezPreview{max-width:540px;margin:14px auto 0}#ownerFumblezPreview a{display:block;margin:10px 0;padding:17px 10px;text-align:center;text-decoration:none;color:#f4dba4;background:linear-gradient(115deg,#22202a,#3b2c1c 50%,#22202a);border:2px solid #bca16b;border-radius:9px;box-shadow:inset 0 0 18px #0007}#ownerFumblezPreview strong{display:block;font:bold clamp(22px,6vw,36px)/1.2 Georgia,serif}#ownerFumblezPreview span{display:block;font-size:12px;margin-top:5px}#ownerFumblezPreview small{display:block;margin-top:9px;font-weight:bold;color:#ffe7b0}#ownerFumblezPreview a:focus-visible{outline:2px solid #ffe7b0;outline-offset:3px}</style>';
 const handoff=`<script>(()=>{for(const link of document.querySelectorAll('#ownerFumblezPreview a'))link.addEventListener('click',()=>{try{const audio=document.getElementById('bgm'),selected=JSON.parse(localStorage.getItem('zaamd-web.rear-music.v1')||'null'),file=selected?.file||'1Dawn After the War (Remastered).mp3',title=document.getElementById('rearMusicTrack')?.selectedOptions[0]?.textContent||'Dawn After the War';if(audio)sessionStorage.setItem('zaamd-web.fumblez-menu-handoff.v1',JSON.stringify({file,title,time:Number(audio.currentTime)||0}));}catch{}});})();</script>`;
 return html.replace(marker,style+'<section id="ownerFumblezPreview" aria-label="本人限定試遊">'+links+'</section>'+handoff+marker);
}
