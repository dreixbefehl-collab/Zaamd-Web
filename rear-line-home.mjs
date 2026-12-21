import {christmasActive} from './christmas-rewards.mjs';
import {withMissionWatchClient} from './rear-line-mission-client.mjs';
import {withMissionRewardClient} from './mission-reward-client.mjs';
import {withHomeMenuGuide} from './rear-line-menu-guide.mjs';
import {withCharacterGuide} from './rear-line-character-guide.mjs';
import {withRearMusic} from './rear-line-music.mjs';
import {withMissionBgm} from './shared-bgm.mjs';
import {withCompactLearning} from './compact-learning-layout.mjs';
import {progressReturnScript} from './rear-line-progress.mjs';
// Prototype only: host the existing menu and its REAR LINE panel on the
// account origin. Do not change the canonical Pages site or its progress data.
const STATIC_HOME='https://dreixbefehl-collab.github.io/Zaamd-Web/';
const WORKER_HOME='https://zaamd-friend.zaamd-support.workers.dev';
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const MISSION_FILES=Object.freeze(['mission.html','mission02.html','mission03.html','mission04.html','mission05.html','mission06.html','mission07.html','mission08.html','mission08win.html']);
function previewNavigation(html,origin){
 // Rewrite only the exact same-site navigation references, not art, BGM or rules.
 return html.replace(/(href=|location\.(?:(?:replace|assign)\(|href\s*=\s*)|routeUrl=w==='white'\?|:)(['"])(index\.html|mission(?:0[2-8](?:win)?)?\.html)(?=[?#'"])/g,(all,attr,quote,file)=>attr+quote+esc(origin+(file==='index.html'?'/rear-home':'/rear-mission/'+file)));
}
function infoLinks(html,origin){
 return html.replace(/href="(news|sound)\.html(?=[#"])/g,(_,file)=>'href="'+esc(origin+'/rear-info/'+file+'.html')).replaceAll('href="novel.html"','href="'+STATIC_HOME+'novel.html?rear=1"');
}
function accountLinks(html,origin){
 return html.replace(/href="https:\/\/zaamd-friend\.zaamd-support\.workers\.dev\/(player|test|community)(\?[^"]*)?"/g,(_,path,query)=>'href="'+esc(origin+'/'+path+(query?query+'&rear=1':'?rear=1'))+'"');
}
export function rearInfoPage(html,requestUrl){
 const url=new URL(requestUrl),origin=url.origin;
 if(!['/rear-info/news.html','/rear-info/sound.html','/rear-info/novel.html'].includes(url.pathname)||!html.includes('<head>'))throw Error('invalid_info_template');
 let page=html.replace('<head>','<head><base href="'+STATIC_HOME+'"><meta name="robots" content="noindex">')
 .replaceAll('href="./"','href="'+esc(origin+'/rear-home')+'"')
 .replace(/href="#([^"]*)"/g,(_,hash)=>'href="'+esc(origin+url.pathname+'#'+hash)+'"');
 if(url.pathname==='/rear-info/novel.html')page=page.replace(/<script id="rearNovelEntry">[\s\S]*?<\/script>/,'').replace('</head>',"<script>(()=>{const marker='#rear-novel-v1=',prefix='zaamd-web.novel-';if(!location.hash.startsWith(marker)||location.hash.length>1024)return;try{const data=JSON.parse(decodeURIComponent(location.hash.slice(marker.length)));const p=data?.position;const put=(key,value)=>{if(localStorage.getItem(prefix+key)===null)localStorage.setItem(prefix+key,value)};if(p&&typeof p.id==='string'&&/^[a-z0-9-]{1,40}$/.test(p.id)&&Number.isInteger(p.page)&&p.page>=0&&p.page<10000)put('progress.v1',JSON.stringify({id:p.id,page:p.page}));if(data?.bgm==='on'||data?.bgm==='off')put('bgm.v1',data.bgm);if(data?.guide==='1')put('guide.v1','1');history.replaceState(history.state,'',location.origin+location.pathname+location.search)}catch{}})();</script>"+'</head>');
 return previewNavigation(accountLinks(infoLinks(page,origin),origin),origin);
}
export function rearMissionPage(html,requestUrl,rewards=false,watch=false,christmasEvent=false){
 if(!html.includes('<head>'))throw Error('mission_template_changed');
 const url=new URL(requestUrl),id=url.pathname.split('/').at(-1).replace(/\.html$/,'');
 const page=previewNavigation((rewards?withMissionRewardClient(watch?withMissionWatchClient(html,id):html,id,christmasEvent):watch?withMissionWatchClient(html,id):html).replace('<head>','<head><base href="'+STATIC_HOME+'">'),url.origin);
 // The story and game must remain playable if the optional Pages sound/effects script fails to load.
 const playable=page.replace('<script src="battle-effects.js?v=8"></script>',`<script src="battle-effects.js?v=8"></script><script>(()=>{if(!window.ZaamdBattleSound){let enabled=false;window.ZaamdBattleSound={isEnabled:()=>enabled,setEnabled:v=>{enabled=!!v},unlock:async()=>{},play:()=>{},stopPilotType:()=>{}}}if(!window.ZaamdBattleEffects)window.ZaamdBattleEffects={play:async()=>{}}})();</script>`);
 return withCompactLearning(withMissionBgm(playable),'mission');
}
// Only navigation links from the preview opt into its return route.
// Ordinary production entry retains the existing canonical homepage.
export function rearHomeBack(html,requestUrl){
 const url=new URL(requestUrl);
 if(url.searchParams.get('rear')!=='1')return html;
 return html.replaceAll('href="'+STATIC_HOME+'"','href="'+esc(url.origin+'/rear-home')+'"');
}
// Render the authenticated viewer's next-clear reward from the existing presence response.
// Never mint tickets, use another player's data, or guess a level when offline.
export const missionRewardPreviewScript=String.raw`<script>(()=>{const labels=[...document.querySelectorAll('[data-mission-reward]')],prefix='登録者獲得チップ：';const reset=()=>{for(const label of labels)label.textContent=prefix+'確認中…'};reset();window.zaamdMissionRewardPreview=data=>{if(data?.guest===true){for(const label of labels)label.textContent=prefix+'ログイン後に表示';return}if(data?.guest!==false||!data.missionRewards)return;for(const label of labels){const id=label.dataset.missionReward,base=['mission07','mission08','mission08win'].includes(id)?5:4,amount=data.missionRewards[id];label.textContent=prefix+(Number.isInteger(amount)&&amount>=0&&amount<=base*5&&amount%base===0?(amount===0?'全Lv.初回報酬獲得済み':amount+' CHIP'):'確認できません')}};window.addEventListener('pageshow',e=>{if(e.persisted)reset()});})();</script>`;
export function withTrainingNotice(html){
 const nav='<nav aria-label="公開予定のコンテンツ">';
 if(!html.includes(nav)||html.includes('id="homeTrainingNotice"'))return html;
 const notice='<button id="homeTrainingNotice" class="first-play-notice" type="button" hidden><strong>ツァームド TRAINING</strong><span>ガイドに沿って基本操作を覚えよう！ ›</span></button>';
 const style='<style>.first-play-notice{grid-column:1/-1;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 10px;min-width:0;box-sizing:border-box;margin:2px 0;padding:9px 12px;border:1px solid #bca16b;border-radius:7px;background:#272532;color:#f4dba4;text-align:left;text-decoration:none;font:inherit;cursor:pointer}.first-play-notice strong{font-size:12px;letter-spacing:.05em}.first-play-notice span{font-size:13px;font-weight:bold}.first-play-notice[hidden]{display:none!important}</style>';
 const script='<script>(()=>{const notice=document.getElementById("homeTrainingNotice"),start=document.getElementById("trStart"),open=document.getElementById("trOpen"),key="zaamd-web.training-guide.seen.v1";if(!notice||!start||!open)return;let opened=false;const sync=()=>{let seen=opened;for(const name of ["localStorage","sessionStorage"])try{const store=window[name];if(store.getItem(key)==="1"||store.getItem("zaamd-web.progress.v1.training")==="1")seen=true;}catch{}notice.hidden=seen;};const remember=()=>{opened=true;for(const name of ["localStorage","sessionStorage"])try{window[name].setItem(key,"1");}catch{}sync();};start.addEventListener("click",remember);notice.addEventListener("click",()=>{open.click();start.click();});window.addEventListener("pageshow",sync);window.addEventListener("storage",sync);sync();})();</script>';
 return html.replace(nav,nav+notice).replace('</head>',style+'</head>').replace('</body>',script+'</body>');
}
// Only invoked after the server has authenticated the operator.
export function withAnalyticsHomeLink(html,origin){
 const anchor='<p>登録せずに対戦することもできます。</p>';
 const link='<a id="ownerAnalyticsLink" class="db-btn" href="'+esc(origin+'/rear-analytics')+'" style="border-color:#bca16b;color:#f4dba4">運営用アクセス分析</a>';
 return html.includes(anchor)&&!html.includes('id="ownerAnalyticsLink"')?html.replace(anchor,link+anchor):html;
}
export function rearHomePage(html,requestUrl,soundHtml){
 const url=new URL(requestUrl),origin=url.origin;
 const slot='<section id="rearLineHome" hidden aria-label="REAR LINE">';
 const frame='<iframe id="rearLineHomeFrame" title="REAR LINE" referrerpolicy="no-referrer"></iframe>';
 if(!html.includes(slot)||!html.includes(frame)||!html.includes('<head>'))throw Error('home_template_changed');
 let page=html.replace('<head>','<head><base href="'+STATIC_HOME+'">')
  .replace(slot,slot.replace(' hidden',''))
  .replace(frame,'<iframe id="rearLineHomeFrame" title="REAR LINE" referrerpolicy="no-referrer" src="'+esc(origin+'/rear-line?embedded=1')+'"></iframe>');
 // Preserve the original endpoint parameters and append a return-route hint.
 page=accountLinks(infoLinks(page,origin),origin);
 page=page.replaceAll(WORKER_HOME+'/account-ranking',origin+'/account-ranking');
 // Training progress on the old Pages origin remains untouched. This route is
 // only a same-origin layout/authentication preview, not a site migration.
 if(url.searchParams.get('recovery')==='1')page=page.replace('</body>',progressReturnScript()+'</body>').replace('</header>','<p style="font-size:12px;text-align:center"><a id="rearClassicReturn" href="'+STATIC_HOME+'?classic=1">従来のサイトへ戻る（クリア情報を引き継ぐ）</a></p></header>');
 return withTrainingNotice(previewNavigation(withCompactLearning(withCharacterGuide(withHomeMenuGuide(withRearMusic(page,soundHtml))),'training'),origin)).replace('</body>',missionRewardPreviewScript+'</body>').replaceAll("history.replaceState(null,'',location.pathname+location.search)","history.replaceState(null,'',location.origin+location.pathname+location.search)");
}

// One-time registration gift; no separate network request or guest wallet.
export function withRegistrationSupportNotice(html,path){
 const anchor=path==='/player'?'<h2>新規登録</h2>':'<section id="rearLineHome" aria-label="REAR LINE">';
 if(!html.includes(anchor)||html.includes('id="registrationSupportNotice"'))return html;
 const message='<div id="registrationSupportNotice" style="box-sizing:border-box;margin:8px 0;padding:9px;border:1px solid #bca16b;border-radius:7px;background:#202632;color:#f4dba4;text-align:center"><strong>クリスマスプレゼント！ 新規登録 ＋15 CHIP</strong><div style="font-size:12px">12月31日まで。19:00〜23:00の登録は背景交換用30 CHIPと初回GOLDEN TIME 5 CHIPを追加。</div></div>';
 return html.replace(anchor,path==='/player'?anchor+message:message+anchor);
}

// Day label is visible throughout the JST date; eligibility remains server-owned.
export function withGoldenDayNotice(html,now=Date.now()){
 if(!christmasActive(now)||!html.includes('<header>')||html.includes('id="goldenDayNotice"'))return html;
 const jst=new Date(now+9*3600000),name=jst.getUTCDate()%2?'ファンブルズ':'ツァームド';
 const banner='<button id="goldenDayNotice" type="button" aria-haspopup="dialog">'+name+'の日！</button>';
 const dialog='<dialog id="goldenDayDialog" aria-labelledby="goldenDayTitle"><h2 id="goldenDayTitle">'+name+'の日！</h2><p>GOLDEN TIME　19:00〜23:00</p><p id="goldenDayMessage"><span id="goldenDayLead">プレイヤー登録後は'+name+'をワンプレイすると</span><span id="goldenDayAmount">5チップ貰える！</span><span id="goldenDayRecommend"'+(name==='ツァームド'?'':' hidden')+'>オススメはミッションだよ！</span><span id="goldenDayInvite">君もプレイしよう！</span></p><button type="button" id="goldenDayClose">閉じる</button></dialog>';
 const css='<style>#goldenDayNotice{display:block;width:100%;min-height:44px;box-sizing:border-box;margin:0 auto 8px;border:1px solid #e6c675;border-radius:8px;background:#322b1d;color:#ffe5a0;font:700 18px/1.4 system-ui,sans-serif;cursor:pointer;text-align:center}#goldenDayNotice[hidden]{display:none!important}#goldenDayDialog{box-sizing:border-box;width:min(90vw,400px);padding:18px;border:1px solid #e6c675;border-radius:10px;background:#202632;color:#fff3ce;text-align:center}#goldenDayDialog h2{margin:0 0 6px}#goldenDayDialog p{margin:4px 0}#goldenDayMessage{line-break:strict;overflow-wrap:normal;text-wrap:pretty;line-height:1.35;margin:6px 0 10px!important}#goldenDayRecommend[hidden]{display:none!important}#goldenDayAmount,#goldenDayRecommend,#goldenDayInvite{display:inline-block;white-space:nowrap;max-width:100%}#goldenDayDialog::backdrop{background:#0009}#goldenDayDialog button{min-height:44px;padding:6px 18px;border:1px solid #bca16b;border-radius:7px;background:#272532;color:#f4dba4;font:inherit}</style>';
 const script='<script>(()=>{const b=document.getElementById("goldenDayNotice"),d=document.getElementById("goldenDayDialog"),t=document.getElementById("goldenDayTitle"),m=document.getElementById("goldenDayLead"),start='+now+',base=performance.now();const sync=()=>{const now=start+performance.now()-base,j=new Date(now+32400000);b.hidden=now>=Date.parse("2027-01-01T00:00:00+09:00");if(b.hidden){if(d.open)d.close();return}const n=j.getUTCDate()%2?"ファンブルズ":"ツァームド";b.textContent=t.textContent=n+"の日！";m.textContent="プレイヤー登録後は"+n+"をワンプレイすると";document.getElementById("goldenDayRecommend").hidden=n!=="ツァームド"};b.onclick=()=>{sync();if(!b.hidden)d.showModal()};document.getElementById("goldenDayClose").onclick=()=>d.close();window.addEventListener("pageshow",sync);document.addEventListener("visibilitychange",sync);setInterval(sync,30000);sync()})();</script>';
 return html.replace('<header>','<header>'+banner).replace('</head>',css+'</head>').replace('</body>',dialog+script+'</body>');
}
