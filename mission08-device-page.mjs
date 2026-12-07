import {withMissionGrowth} from './mission-growth-client.mjs';
export const origin='https://zaamd-mission08-device.zaamd-support.workers.dev';
export const policy="default-src 'none'; base-uri https://dreixbefehl-collab.github.io; style-src 'unsafe-inline'; script-src 'unsafe-inline' https://dreixbefehl-collab.github.io/Zaamd-Web/battle-effects.js; img-src https://dreixbefehl-collab.github.io/Zaamd-Web/ data:; media-src https://dreixbefehl-collab.github.io/Zaamd-Web/; connect-src 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'";
function once(s,a,b){if(s.split(a).length!==2)throw Error('preview_template_changed');return s.replace(a,()=>b)}
export function devicePage(template,level=null){
 if(level!==null&&!['1','2','3','4','5'].includes(level))throw Error('invalid level');
 let html=withMissionGrowth(template,'mission08');
 html=once(html,'<head>','<head><base href="https://dreixbefehl-collab.github.io/Zaamd-Web/">');
 const gate="if(progressRead('training')&&progressRead('mission01')&&progressRead('mission02')&&progressRead('mission03')&&progressRead('mission04')&&progressRead('mission05')&&progressRead('mission06')&&progressRead(routeKey))intro();else location.replace('index.html#training');";
 html=once(html,gate,'intro();');
 html=html.replaceAll('index.html#training',origin+'/');
 const choices=[1,2,3,4,5].map(n=>'<a class="db-btn" href="'+origin+'/?level='+n+'">Lv.'+n+'</a>').join(' ');
 const controls='<div style="padding:10px;border:1px solid #c9b57f;margin:10px 0"><strong>実機試験専用 / safeFocus</strong><p id="deviceLevel">CPU Lv.確認中</p><p>本番CHIP・戦績には反映されません。レベル指定は試験内の学習・キャッシュを初期化します。指定しなければ試験内で成長します。</p><div style="display:flex;gap:5px;flex-wrap:wrap">'+choices+'</div></div>';
 html=once(html,'<button class="db-btn" id="missionStart"',controls+'<button class="db-btn" id="missionStart"');
 const boot='<script>(function(){const lv='+JSON.stringify(level)+';if(lv){try{localStorage.setItem("zaamd-web.mission08.growth.v1",JSON.stringify({version:1,losses:Number(lv)-1,entries:[]}));localStorage.removeItem("zaamd-web.mission08.search-cache.growth-v2-m08-focus")}catch{}history.replaceState(null,"",location.origin+"/")}try{const v=JSON.parse(localStorage.getItem("zaamd-web.mission08.growth.v1")||"null");document.getElementById("deviceLevel").textContent="試験 CPU Lv."+Math.min(5,1+(v?.losses||0))}catch{document.getElementById("deviceLevel").textContent="保存不可：Lv.1から開始"}})();</script>';
 html=once(html,'<script src="battle-effects.js?v=8">',boot+'<script src="battle-effects.js?v=8">');
 return html;
}
