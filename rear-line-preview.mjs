import {sessionPlayer,profileFields,publicPlayer,titleHolders,SECHS_TITLE,DELETE_MS} from './player-account.mjs';
import {VISIT_KEY,visitState,activePvpIds,STATUS_LABELS} from './rear-line-presence.mjs';
import {backgroundFields,backgroundShop,changeBackground,BACKGROUNDS_READY} from './rear-line-background.mjs';
const OWNER_KEY='rear-line-preview-owner-v1';
const EXISTING_BEFORE=Date.parse('2026-12-05T00:00:00+09:00');
const validId=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);
async function previewActor(tx,players,session,now){
  const actor=sessionPlayer(players,session,now,false);
  if(!actor)return null;
  let pin=await tx.get(OWNER_KEY);
  if(pin===undefined){
   const candidates=players.filter(p=>p.name==='Zar1.'&&validId(p.id)&&Number.isSafeInteger(p.createdAt)&&p.createdAt<EXISTING_BEFORE);
   pin={id:candidates.length===1?candidates[0].id:null};
   await tx.put(OWNER_KEY,pin);
  }
  if(!validId(pin?.id)||actor.id!==pin.id)return null;
  return actor;
}
export async function previewBackground(storage,session,input={},now=Date.now()){
 return storage.transaction(async tx=>{
  const players=await tx.get('players-v2')??[],actor=await previewActor(tx,players,session,now);
  if(!actor)return {status:403,body:{error:'forbidden'}};
  if(input.action==='read')return {status:200,body:backgroundShop(actor)};
  const error=changeBackground(actor,input.action,input.id);
  if(error)return {status:error==='invalid_background'?400:409,body:{error}};
  await tx.put('players-v2',players);
  return {status:200,body:backgroundShop(actor)};
 });
}
export async function previewRoster(storage,session,now=Date.now()){
 return storage.transaction(async tx=>{
  const players=await tx.get('players-v2')??[];
  const actor=await previewActor(tx,players,session,now);if(!actor)return null;
  const state=await tx.get(VISIT_KEY),pvpIds=activePvpIds(await tx.get('rooms'),now),titles=titleHolders(players,now);
  return players.filter(p=>now-p.lastActive<DELETE_MS)
   .map(p=>{
    const {icon,comment}=profileFields(p),{name,wins,losses,net}=publicPlayer(p);
    return {name,icon,comment,background:BACKGROUNDS_READY?backgroundFields(p).background:'default',wins:wins??0,losses:losses??0,net:Number.isFinite(net)?net:0,title:titles.has(p.id)?SECHS_TITLE:null,
     ...visitState(p,state?.visits,now,pvpIds),...(p.id===actor.id?{online:true,sortAt:now,status:pvpIds.has(p.id)?'pvp':'waiting'}:{})};
   })
   .sort((a,b)=>Number(b.online)-Number(a.online)||b.sortAt-a.sortAt||a.name.localeCompare(b.name))
   .map(({sortAt,...visible})=>visible);
 });
}
export const CHAT_KEY='rear-line-chat-v1',CHAT_MAX=30,CHAT_TTL=24*60*60_000,CHAT_COOLDOWN=10_000;
export async function previewChat(storage,session,input={},now=Date.now()){
 return storage.transaction(async tx=>{
  const players=await tx.get('players-v2')??[],actor=await previewActor(tx,players,session,now);
  const fail=(status,error)=>({status,body:{error}});
  if(!actor)return fail(403,'forbidden');
  if(!input||!['read','post','delete'].includes(input.action))return fail(400,'invalid_input');
  const keys=Object.keys(input),allowed=input.action==='post'?['action','text']:input.action==='delete'?['action','id']:['action'];
  if(keys.some(k=>!allowed.includes(k)))return fail(400,'invalid_input');
  const old=await tx.get(CHAT_KEY)??{messages:[],lastPost:{}};
  const live=new Map(players.filter(p=>now-p.lastActive<DELETE_MS).map(p=>[p.id,p]));
  let messages=(Array.isArray(old.messages)?old.messages:[]).filter(m=>live.has(m.author)&&Number.isSafeInteger(m.at)&&m.at<=now&&now-m.at<CHAT_TTL).slice(-CHAT_MAX);
  const lastPost=Object.fromEntries(Object.entries(old.lastPost??{}).filter(([id,at])=>live.has(id)&&Number.isSafeInteger(at)&&at<=now&&now-at<CHAT_COOLDOWN));
  if(input.action==='post'){
   if(typeof input.text!=='string'||/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(input.text))return fail(400,'invalid_text');
   const text=input.text.trim();
   if(!text||Array.from(text).length>60)return fail(400,'invalid_text');
   if(Object.hasOwn(lastPost,actor.id))return fail(429,'cooldown');
   messages=[...messages,{id:crypto.randomUUID(),author:actor.id,text,at:now}].slice(-CHAT_MAX);lastPost[actor.id]=now;
   await tx.put(CHAT_KEY,{messages,lastPost});
  }else if(input.action==='delete'){
   if(typeof input.id!=='string'||!/^[a-f0-9-]{36}$/.test(input.id))return fail(400,'invalid_input');
   if(!messages.some(m=>m.id===input.id&&m.author===actor.id))return fail(404,'not_found');
   messages=messages.filter(m=>m.id!==input.id);await tx.put(CHAT_KEY,{messages,lastPost});
  }
  return {status:200,body:{messages:messages.map(m=>({id:m.id,name:live.get(m.author).name,icon:profileFields(live.get(m.author)).icon,text:m.text,at:m.at,mine:m.author===actor.id}))}};
 });
}
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const iconBase='https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-icons/';
export function rearLinePreviewPage(roster){
 const entries=players=>players.map(p=>{
  const status=Object.hasOwn(STATUS_LABELS,p.status)?p.status:'offline';
  const visible={name:p.name,icon:p.icon,comment:p.comment,background:p.background,wins:p.wins,losses:p.losses,net:p.net,title:p.title,status};
  return '<li class="state-'+status+'"><button class="profile-open" type="button" data-profile="'+esc(JSON.stringify(visible))+'" aria-label="'+esc(p.name)+'のプロフィール"><img src="'+iconBase+esc(p.icon)+'.webp" alt=""><span>'+esc(p.name)+'</span><small>'+STATUS_LABELS[status]+'</small></button></li>';
 }).join('');
 const online=roster.filter(p=>p.online),offline=roster.filter(p=>!p.online);
 return '<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>REAR LINE</title><style>*{box-sizing:border-box}body{margin:0;background:#10141b;color:#eee;font:16px/1.6 system-ui,sans-serif}main{max-width:480px;margin:auto;padding:24px 16px}h1{text-align:center;color:#e6d4a0;letter-spacing:.12em}p{text-align:center;color:#b8bcc6}ul{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px 8px;padding:0;list-style:none}li{text-align:center;min-width:0;--state:#969da8}li.state-waiting{--state:#63bf83}li.state-pvp{--state:#f07870}li.state-cpu{--state:#72b6f2}li.state-away{--state:#e5be63}button{font:inherit;color:inherit;cursor:pointer}.profile-open{display:flex;flex-direction:column;align-items:center;gap:5px;max-width:100%;width:100%;border:0;background:transparent;padding:2px}.profile-open:focus-visible{outline:2px solid #e6d4a0;outline-offset:2px}img{width:100%;max-width:94px;aspect-ratio:1;object-fit:cover;border-radius:6px}li img{border:2px solid var(--state)}li small{color:var(--state);font-size:12px}h2{font-size:16px;color:#e6d4a0;margin-top:28px}span{overflow-wrap:anywhere}a{color:#e6d4a0}dialog{color:#eee;background:#171e29;border:1px solid #9c8858;border-radius:10px;padding:18px;width:min(360px,calc(100% - 24px));max-height:85dvh;overflow:auto;text-align:center}dialog::backdrop{background:#000b}.profile-card{min-height:340px;background:#10141b;border:1px solid #695e46;border-radius:8px;padding:24px 12px;overflow-wrap:anywhere}.profile-card img{width:112px;max-width:112px;border:1px solid #9c8858}.profile-card h2{font-size:23px;margin:10px 0 2px}.profile-card p{margin:10px 0;color:#eee}.profile-title{color:#e6d4a0;font-size:13px}.record{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:24px}.record div{border:1px solid #4a4e57;border-radius:5px;padding:7px 2px}.record small,.record strong{display:block}.record small{font-size:11px;color:#c4c8d0}.record strong{font-size:20px}.profile-card{background-size:cover;background-position:center}.profile-card.has-background{box-shadow:inset 0 0 0 300px #10141b88}#backgroundGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}#backgroundGrid button{display:flex;flex-direction:column;align-items:center;gap:4px;border:1px solid #695e46;border-radius:5px;background:#252d38;padding:8px;min-height:70px}#backgroundGrid button:disabled{opacity:.65}#backgroundGrid img{width:100%;max-width:110px;aspect-ratio:9/16;object-fit:cover}.profile-close{border:1px solid #9c8858;border-radius:5px;background:#252d38;min-height:44px;width:100%;margin-top:12px}#rearChat{margin-top:24px;border:1px solid #695e46;border-radius:8px;padding:12px;background:#171e29}#rearChat h2{margin:0}#rearChatList{display:flex;flex-direction:column;gap:7px;max-height:260px;overflow:auto;padding:0;margin:12px 0;list-style:none}#rearChatList li{display:flex;gap:8px;text-align:left;align-items:flex-start;padding:7px;background:#10141b;border-radius:5px}#rearChatList img{width:38px;flex:0 0 38px;border:0}#rearChatList .chat-body{flex:1;min-width:0}#rearChatList .chat-body div{white-space:pre-wrap;overflow-wrap:anywhere}#rearChatList small{color:#aab0bb;font-size:11px}#rearChatList button,#chatRefresh,#chatSend{border:1px solid #695e46;border-radius:5px;background:#252d38;min-height:36px;padding:4px 8px}#chatForm{display:flex;gap:6px}#chatInput{min-width:0;flex:1;background:#10141b;color:#eee;border:1px solid #695e46;border-radius:5px;padding:8px;font:inherit}#chatStatus{font-size:12px;margin:6px 0;text-align:left;min-height:1.5em}.chat-head{display:flex;justify-content:space-between;align-items:center;gap:8px}#chatSend:disabled{opacity:.5}</style></head><body><main><a href="/player">PLAYERへ戻る</a><h1>REAR LINE</h1><button id="backgroundShopOpen" class="profile-close" type="button">プロフィール背景</button><h2 id="onlineHeading">ONLINE — '+online.length+'</h2><ul id="onlineRoster">'+entries(online)+'</ul><section id="rearChat" aria-label="交流コメント"><div class="chat-head"><h2>交流コメント</h2><button type="button" id="chatRefresh">更新</button></div><ol id="rearChatList" aria-label="最近のコメント"></ol><form id="chatForm"><input id="chatInput" aria-label="交流コメントを入力" placeholder="ひとこと（60文字まで）" maxlength="120" autocomplete="off" required><button id="chatSend" type="submit">送信</button></form><p id="chatStatus" role="status">コメントは24時間・最新30件まで。</p></section><h2>OFFLINE</h2><ul id="offlineRoster">'+entries(offline)+'</ul><p>訪問状態は約5分以内の確認に基づきます。</p><dialog id="profileDialog" aria-labelledby="profileName"><section class="profile-card"><img id="profileIcon" alt=""><h2 id="profileName"></h2><div id="profileTitle" class="profile-title" hidden></div><small id="profileStatus"></small><p id="profileComment"></p><div class="record"><div><small>WIN</small><strong id="profileWins"></strong></div><div><small>LOSE</small><strong id="profileLosses"></strong></div><div><small>NET</small><strong id="profileNet"></strong></div></div></section><button class="profile-close" type="button" id="profileClose">閉じる</button></dialog><dialog id="backgroundShopDialog" aria-labelledby="backgroundShopTitle"><h2 id="backgroundShopTitle">プロフィール背景</h2><p id="backgroundBalance"></p><p id="backgroundStatus" role="status"></p><div id="backgroundGrid"></div><button class="profile-close" id="backgroundShopClose" type="button">閉じる</button></dialog></main>'+rosterScript+backgroundScript+chatScript+'</body></html>';
}
const rosterScript=String.raw`<script>(()=>{const labels={waiting:'待機中',pvp:'対人戦中',cpu:'CPU戦中',away:'離席中',offline:'OFFLINE'},base='https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-icons/',$=id=>document.getElementById(id),dialog=$('profileDialog');let opened=null;function valid(p){return p&&typeof p.name==='string'&&typeof p.icon==='string'&&/^[a-z]+$/.test(p.icon)&&Object.hasOwn(labels,p.status)}function renderProfile(p){if(!valid(p))return;$('profileName').textContent=p.name;const card=dialog.querySelector('.profile-card'),bg=/^(wasteland|hangar|palace|moonflowers|crystal|aurora|teddy|hotspring|vault)$/.test(p.background)?'https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-backgrounds/'+p.background+'.webp':null;card.style.backgroundImage=bg?'linear-gradient(#10141b55,#10141b99),url('+bg+')':'';card.classList.toggle('has-background',!!bg);$('profileIcon').src=base+p.icon+'.webp';$('profileStatus').textContent=labels[p.status];$('profileComment').textContent=typeof p.comment==='string'?p.comment:'';$('profileTitle').hidden=p.title!=='Sechs Lichtsäulen';$('profileTitle').textContent=p.title==='Sechs Lichtsäulen'?'♛ Sechs Lichtsäulen':'';$('profileWins').textContent=Number.isSafeInteger(p.wins)?p.wins:0;$('profileLosses').textContent=Number.isSafeInteger(p.losses)?p.losses:0;$('profileNet').textContent=Number.isSafeInteger(p.net)?(p.net>0?'+':'')+p.net:0}document.querySelector('main').addEventListener('click',e=>{const button=e.target.closest('.profile-open');if(!button)return;try{const p=JSON.parse(button.dataset.profile);if(!valid(p))return;opened=p.name;renderProfile(p);if(!dialog.open)dialog.showModal()}catch{}});$('profileClose').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{const name=opened;opened=null;for(const b of document.querySelectorAll('.profile-open')){try{if(JSON.parse(b.dataset.profile).name===name){b.focus({preventScroll:true});break}}catch{}}});window.addEventListener('zaamd-rear-roster',e=>{if(!Array.isArray(e.detail))return;const on=[],off=[];let current=null;for(const p of e.detail){if(!valid(p))continue;const li=document.createElement('li'),b=document.createElement('button'),img=document.createElement('img'),name=document.createElement('span'),label=document.createElement('small');li.className='state-'+p.status;b.type='button';b.className='profile-open';b.dataset.profile=JSON.stringify(p);b.setAttribute('aria-label',p.name+'のプロフィール');img.src=base+p.icon+'.webp';img.alt='';name.textContent=p.name;label.textContent=labels[p.status];b.append(img,name,label);li.append(b);(p.online?on:off).push(li);if(p.name===opened)current=p}$('onlineHeading').textContent='ONLINE — '+on.length;$('onlineRoster').replaceChildren(...on);$('offlineRoster').replaceChildren(...off);if(dialog.open){if(current)renderProfile(current);else dialog.close()}})})();</script>`;

const backgroundScript=String.raw`<script>(()=>{const $=id=>document.getElementById(id),dialog=$('backgroundShopDialog');let busy=false;async function request(action,id){if(busy)return;busy=true;try{const r=await fetch('/rear-background',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...(id?{id}:{})}),cache:'no-store'}),data=await r.json();if(!r.ok)throw Error(data.error==='insufficient_chips'?'チップが不足しています。':data.error==='assets_pending'?'背景素材の準備中です。':'操作できませんでした。');render(data);if(action!=='read')$('backgroundStatus').textContent=action==='equip'?'背景を装備しました。':'交換しました。装備するとプロフィールに表示されます。'}catch(e){$('backgroundStatus').textContent=e.message||'通信できませんでした。'}finally{busy=false}}function render(data){$('backgroundBalance').textContent='所持チップ：'+data.chips+' CHIP';$('backgroundStatus').textContent=data.ready?'':'背景素材の準備中です。交換はまだできません。';const nodes=[];for(const b of data.catalog){const owned=b.id==='default'||data.ownedBackgrounds.includes(b.id),equipped=data.background===b.id,button=document.createElement('button'),name=document.createElement('strong'),label=document.createElement('small');button.type='button';if(data.ready&&b.price>0&&/^[a-z]+$/.test(b.id)){const img=document.createElement('img');img.src='https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-backgrounds/'+b.id+'.webp';img.alt='';img.loading='lazy';button.append(img)}name.textContent=b.name;label.textContent=equipped?'装備中':owned?'所有済み・装備する':b.price+' CHIP';button.append(name,label);button.disabled=equipped||(!data.ready&&b.id!=='default')||(!owned&&data.chips<b.price);button.onclick=()=>{if(busy)return;if(owned)void request('equip',b.id);else if(confirm(b.price+' CHIPで交換しますか？'))void request('exchange',b.id)};nodes.push(button)}$('backgroundGrid').replaceChildren(...nodes)}$('backgroundShopOpen').onclick=()=>{dialog.showModal();void request('read')};$('backgroundShopClose').onclick=()=>dialog.close()})();</script>`;

const chatScript=String.raw`<script>(()=>{const $=id=>document.getElementById(id),list=$('rearChatList'),input=$('chatInput'),status=$('chatStatus'),send=$('chatSend'),refresh=$('chatRefresh');let busy=false,loaded=false;
function render(data){if(!Array.isArray(data?.messages))return;const nodes=[];for(const m of data.messages){if(!m||typeof m.text!=='string'||typeof m.name!=='string'||typeof m.id!=='string')continue;const li=document.createElement('li'),img=document.createElement('img'),body=document.createElement('div'),name=document.createElement('strong'),time=document.createElement('small'),message=document.createElement('div');img.src='https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-icons/'+(/^[a-z]+$/.test(m.icon)?m.icon:'guest')+'.webp';img.alt='';body.className='chat-body';name.textContent=m.name;time.textContent=' · '+new Date(m.at).toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'});message.textContent=m.text;body.append(name,time,message);li.append(img,body);if(m.mine){const del=document.createElement('button');del.type='button';del.textContent='削除';del.setAttribute('aria-label','自分のコメントを削除');del.onclick=()=>{if(!busy&&confirm('このコメントを削除しますか？'))void request('delete',{id:m.id})};li.append(del)}nodes.push(li)}if(!nodes.length){const empty=document.createElement('li');empty.textContent='まだコメントはありません。';nodes.push(empty)}const nearBottom=list.scrollHeight-list.clientHeight-list.scrollTop<48;list.replaceChildren(...nodes);if(!loaded||nearBottom)list.scrollTop=list.scrollHeight;loaded=true}
function lock(value){busy=value;send.disabled=value;refresh.disabled=value}
async function request(action,extra={}){if(busy)return;lock(true);try{const r=await fetch('/rear-chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...extra}),cache:'no-store',credentials:'same-origin'}),data=await r.json();if(!r.ok)throw Error(data.error==='cooldown'?'10秒ほど間隔を空けてください。':data.error==='invalid_text'?'60文字以内で入力してください。':data.error==='forbidden'?'ログイン状態を確認してください。':'コメントを操作できませんでした。');render(data);if(action==='post')input.value='';status.textContent=action==='post'?'送信しました。':action==='delete'?'削除しました。':'コメントは24時間・最新30件まで。'}catch(e){status.textContent=e.message||'通信できませんでした。'}finally{lock(false)}}
$('chatForm').addEventListener('submit',e=>{e.preventDefault();const text=input.value.trim();if(!text||Array.from(text).length>60){status.textContent='60文字以内で入力してください。';return}void request('post',{text})});refresh.onclick=()=>void request('read');window.addEventListener('zaamd-rear-chat',e=>{if(!busy)render(e.detail)});
})();</script>`;
