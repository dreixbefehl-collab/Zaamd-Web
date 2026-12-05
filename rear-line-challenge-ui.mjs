// Invitation controls use the existing REAR LINE request budget and presence events.
export const challengeMarkup='<section id="rearChallengePanel" hidden aria-label="対戦申込み"><h2>⚔ BATTLE REQUEST</h2><div id="rearChallengeList"></div><p id="rearChallengeStatus" role="status"></p></section>';
export const challengeStyle='<style>#rearChallengePanel{border:1px solid #9c8858;border-radius:8px;padding:10px;margin:10px 0;background:#202938}#rearChallengePanel h2{margin:0 0 6px}#rearChallengeList>div{padding:8px 0;border-bottom:1px solid #625a46}#rearChallengeList p{text-align:left;margin:4px 0;color:#eee;font-size:13px}#rearChallengeList button{padding:6px 10px;margin:4px 6px 0 0;min-height:40px;border:1px solid #9c8858;border-radius:6px;background:#252d38;color:#e6d4a0}#rearChallengeList button[data-primary]{background:#e6d4a0;color:#151b25;font-weight:bold}#rearChallengeStatus,#profileChallengeStatus{font-size:12px;color:#e6d4a0;overflow-wrap:anywhere}</style>';
export const challengeScript=String.raw`<script>(()=>{const $=id=>document.getElementById(id),panel=$('rearChallengePanel'),list=$('rearChallengeList'),status=$('rearChallengeStatus'),button=$('profileChallenge'),detailStatus=$('profileChallengeStatus');
 let items=[],busy=false;
 const messages={challenge_unavailable:'相手は待機中ではありません。',challenge_busy:'すでに別の対戦申込みがあります。',cooldown:'少し時間を空けてから申し込んでください。',capacity:'対戦ルームが満員です。',admission_limit:'現在は新規対戦を制限しています。',rear_daily_limit:'通信保護のため一時休止中です。',not_found:'申込みは終了しました。',wrong_state:'申込みの状態が変わりました。',unavailable:'対戦ルームは終了しました。'};
 function render(next){
  if(Array.isArray(next))items=next.filter(x=>typeof x.id==='string'&&typeof x.name==='string'&&x.expiresAt>Date.now()&&['pending','accepted','declined','cancelled'].includes(x.state));
  const nodes=[];
  for(const x of items){const row=document.createElement('div'),p=document.createElement('p');p.textContent=x.state==='accepted'?x.name+'さんとの対戦成立！':x.state==='declined'?x.name+'さんが申込みを辞退しました。':x.state==='cancelled'?'申込みは取り消されました。':x.role==='recipient'?x.name+'さんから対戦の申込み！':x.name+'さんの返事を待っています。';row.append(p);
   const add=(label,action,primary=false)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.dataset.action=action;if(primary)b.dataset.primary='1';b.disabled=busy;b.onclick=()=>void request(action,{id:x.id});row.append(b)};
   if(x.state==='pending'){if(x.role==='recipient'){add('承諾する','accept',true);add('拒否する','decline')}else add('取り消す','cancel')}
   else if(x.state==='accepted')add('対戦へ進む','enter',true);
   nodes.push(row)
  }
  list.replaceChildren(...nodes);panel.hidden=!nodes.length&&!status.textContent;
 }
 async function request(action,extra){
  if(busy)return;busy=true;button.disabled=true;render();
  try{
   const res=await window.zaamdRearRequest('/rear-challenge',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...extra}),cache:'no-store',credentials:'same-origin'}),data=await res.json();
   if(!res.ok)throw Error(messages[data.error]||'対戦申込みを操作できませんでした。');
   if(action==='enter'){
    const v=data.session;if(!v||!/^\d{6}$/.test(v.code)||!['host','guest'].includes(v.seat)||!/^[0-9a-f]{64}$/.test(v.token))throw Error('対戦接続情報を取得できませんでした。');
    sessionStorage.setItem('zaamd-rear-battle-session',JSON.stringify(v));window.top.location.assign(location.origin+'/test?challenge=1&rear=1');return;
   }
   status.textContent=action==='send'?'対戦を申し込みました！':'';
   if(action==='send')$('profileDialog').close();
   render(data.challenges);
  }catch(e){(action==='send'?detailStatus:status).textContent=e.message||'通信できませんでした。';}
  finally{busy=false;button.disabled=false;render()}
 }
 button.onclick=()=>{const target=button.dataset.target;if(!button.hidden&&/^[0-9a-f]{64}$/.test(target)){detailStatus.textContent='';void request('send',{target})}};
 window.addEventListener('zaamd-rear-challenges',e=>{if(!busy){status.textContent='';render(e.detail)}});
 $('profileDialog').addEventListener('close',()=>{detailStatus.textContent=''});
 })();</script>`;
