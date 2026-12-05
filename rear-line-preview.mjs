import {sessionPlayer,profileFields,DELETE_MS} from './player-account.mjs';
import {VISIT_KEY,visitState,activePvpIds,STATUS_LABELS} from './rear-line-presence.mjs';
const OWNER_KEY='rear-line-preview-owner-v1';
const EXISTING_BEFORE=Date.parse('2026-12-05T00:00:00+09:00');
const validId=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);
// Pin only the existing owner account. A replacement with the same name cannot inherit access.
export async function previewRoster(storage,session,now=Date.now()){
 return storage.transaction(async tx=>{
  const players=await tx.get('players-v2')??[];
  const actor=sessionPlayer(players,session,now,false);
  if(!actor)return null;
  let pin=await tx.get(OWNER_KEY);
  if(pin===undefined){
   const candidates=players.filter(p=>p.name==='Zar1.'&&validId(p.id)&&Number.isSafeInteger(p.createdAt)&&p.createdAt<EXISTING_BEFORE);
   pin={id:candidates.length===1?candidates[0].id:null};
   await tx.put(OWNER_KEY,pin);
  }
  if(!validId(pin?.id)||actor.id!==pin.id)return null;
  const state=await tx.get(VISIT_KEY),pvpIds=activePvpIds(await tx.get('rooms'),now);
  return players.filter(p=>now-p.lastActive<DELETE_MS)
   .map(p=>({name:p.name,icon:profileFields(p).icon,...visitState(p,state?.visits,now,pvpIds),...(p.id===actor.id?{online:true,sortAt:now,status:pvpIds.has(p.id)?'pvp':'waiting'}:{})}))
   .sort((a,b)=>Number(b.online)-Number(a.online)||b.sortAt-a.sortAt||a.name.localeCompare(b.name))
   .map(({name,icon,online,status})=>({name,icon,online,status}));
 });
}
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const iconBase='https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-icons/';
export function rearLinePreviewPage(roster){
 const entries=players=>players.map(p=>{const status=Object.hasOwn(STATUS_LABELS,p.status)?p.status:'offline';return '<li class="state-'+status+'"><img src="'+iconBase+esc(p.icon)+'.webp" alt=""><span>'+esc(p.name)+'</span><small>'+STATUS_LABELS[status]+'</small></li>'}).join('');
 const online=roster.filter(p=>p.online),offline=roster.filter(p=>!p.online);
 return '<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>REAR LINE</title><style>*{box-sizing:border-box}body{margin:0;background:#10141b;color:#eee;font:16px/1.6 system-ui,sans-serif}main{max-width:480px;margin:auto;padding:24px 16px}h1{text-align:center;color:#e6d4a0;letter-spacing:.12em}p{text-align:center;color:#b8bcc6}ul{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px 8px;padding:0;list-style:none}li{display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;min-width:0}img{width:100%;max-width:94px;aspect-ratio:1;object-fit:cover;border:1px solid #695e46;border-radius:6px}li{--state:#969da8}li.state-waiting{--state:#63bf83}li.state-pvp{--state:#f07870}li.state-cpu{--state:#72b6f2}li.state-away{--state:#e5be63}li img{border:2px solid var(--state)}li small{color:var(--state);font-size:12px}h2{font-size:16px;color:#e6d4a0;margin-top:28px}span{overflow-wrap:anywhere}a{color:#e6d4a0}</style></head><body><main><a href="/player">PLAYERへ戻る</a><h1>REAR LINE</h1><h2 id="onlineHeading">ONLINE — '+online.length+'</h2><ul id="onlineRoster">'+entries(online)+'</ul><h2>OFFLINE</h2><ul id="offlineRoster">'+entries(offline)+'</ul><p>訪問状態は約5分以内の確認に基づきます。</p></main>'+rosterScript+'</body></html>';
}

const rosterScript=String.raw`<script>(()=>{const labels={waiting:'待機中',pvp:'対人戦中',cpu:'CPU戦中',away:'離席中',offline:'OFFLINE'},base='https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-icons/';window.addEventListener('zaamd-rear-roster',e=>{if(!Array.isArray(e.detail))return;const on=[],off=[];for(const p of e.detail){if(typeof p.name!=='string'||typeof p.icon!=='string'||!/^[a-z]+$/.test(p.icon)||!Object.hasOwn(labels,p.status))continue;const li=document.createElement('li'),img=document.createElement('img'),name=document.createElement('span'),label=document.createElement('small');li.className='state-'+p.status;img.src=base+p.icon+'.webp';img.alt='';name.textContent=p.name;label.textContent=labels[p.status];li.append(img,name,label);(p.online?on:off).push(li)}document.getElementById('onlineHeading').textContent='ONLINE — '+on.length;document.getElementById('onlineRoster').replaceChildren(...on);document.getElementById('offlineRoster').replaceChildren(...off)})})();</script>`;
