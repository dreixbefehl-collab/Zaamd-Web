import {sessionPlayer,profileFields,DELETE_MS} from './player-account.mjs';
import {VISIT_KEY,visitState} from './rear-line-presence.mjs';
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
  const state=await tx.get(VISIT_KEY);
  return players.filter(p=>now-p.lastActive<DELETE_MS)
   .map(p=>({name:p.name,icon:profileFields(p).icon,...visitState(p,state?.visits,now),...(p.id===actor.id?{online:true,sortAt:now}:{})}))
   .sort((a,b)=>Number(b.online)-Number(a.online)||b.sortAt-a.sortAt||a.name.localeCompare(b.name))
   .map(({name,icon,online})=>({name,icon,online}));
 });
}
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const iconBase='https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-icons/';
export function rearLinePreviewPage(roster){
 const entries=players=>players.map(p=>'<li><img src="'+iconBase+esc(p.icon)+'.webp" alt=""'+(p.online?' class="online"':'')+'><span>'+esc(p.name)+'</span></li>').join('');
 const online=roster.filter(p=>p.online),offline=roster.filter(p=>!p.online);
 return '<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>REAR LINE</title><style>*{box-sizing:border-box}body{margin:0;background:#10141b;color:#eee;font:16px/1.6 system-ui,sans-serif}main{max-width:480px;margin:auto;padding:24px 16px}h1{text-align:center;color:#e6d4a0;letter-spacing:.12em}p{text-align:center;color:#b8bcc6}ul{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px 8px;padding:0;list-style:none}li{display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;min-width:0}img{width:100%;max-width:94px;aspect-ratio:1;object-fit:cover;border:1px solid #695e46;border-radius:6px}img.online{border:2px solid #63bf83}h2{font-size:16px;color:#e6d4a0;margin-top:28px}span{overflow-wrap:anywhere}a{color:#e6d4a0}</style></head><body><main><a href="/player">PLAYERへ戻る</a><h1>REAR LINE</h1><h2>ONLINE — '+online.length+'</h2><ul>'+entries(online)+'</ul><h2>OFFLINE</h2><ul>'+entries(offline)+'</ul><p>訪問状態は約5分以内の確認に基づきます。</p></main></body></html>';
}
