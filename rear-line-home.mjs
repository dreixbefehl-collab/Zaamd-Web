import {withMissionWatchClient} from './rear-line-mission-client.mjs';
import {withMissionRewardClient} from './mission-reward-client.mjs';
import {withHomeMenuGuide} from './rear-line-menu-guide.mjs';
import {withRearMusic} from './rear-line-music.mjs';
import {progressReturnScript} from './rear-line-progress.mjs';
// Prototype only: host the existing menu and its REAR LINE panel on the
// account origin. Do not change the canonical Pages site or its progress data.
const STATIC_HOME='https://dreixbefehl-collab.github.io/Zaamd-Web/';
const WORKER_HOME='https://zaamd-friend.zaamd-support.workers.dev';
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const MISSION_FILES=Object.freeze(['mission.html','mission02.html','mission03.html','mission04.html','mission05.html','mission06.html','mission07.html','mission08.html','mission08win.html']);
function previewNavigation(html,origin){
 // Rewrite only the exact same-site navigation references, not art, BGM or rules.
 return html.replace(/(href=|location\.(?:replace|assign)\(|routeUrl=w==='white'\?|:)(['"])(index\.html|mission(?:0[2-8](?:win)?)?\.html)(?=[?#'"])/g,(all,attr,quote,file)=>attr+quote+esc(origin+(file==='index.html'?'/rear-home':'/rear-mission/'+file)));
}
function infoLinks(html,origin){
 return html.replace(/href="(news|sound)\.html(?=[#"])/g,(_,file)=>'href="'+esc(origin+'/rear-info/'+file+'.html'));
}
function accountLinks(html,origin){
 return html.replace(/href="https:\/\/zaamd-friend\.zaamd-support\.workers\.dev\/(player|test|community)(\?[^"]*)?"/g,(_,path,query)=>'href="'+esc(origin+'/'+path+(query?query+'&rear=1':'?rear=1'))+'"');
}
export function rearInfoPage(html,requestUrl){
 const url=new URL(requestUrl),origin=url.origin;
 if(!['/rear-info/news.html','/rear-info/sound.html'].includes(url.pathname)||!html.includes('<head>'))throw Error('invalid_info_template');
 let page=html.replace('<head>','<head><base href="'+STATIC_HOME+'"><meta name="robots" content="noindex">')
 .replaceAll('href="./"','href="'+esc(origin+'/rear-home')+'"')
 .replace(/href="#([^"]*)"/g,(_,hash)=>'href="'+esc(origin+url.pathname+'#'+hash)+'"');
 return previewNavigation(accountLinks(infoLinks(page,origin),origin),origin);
}
export function rearMissionPage(html,requestUrl,rewards=false,watch=false){
 if(!html.includes('<head>'))throw Error('mission_template_changed');
 const url=new URL(requestUrl),id=url.pathname.split('/').at(-1).replace(/\.html$/,'');
 return previewNavigation((rewards?withMissionRewardClient(watch?withMissionWatchClient(html,id):html,id):watch?withMissionWatchClient(html,id):html).replace('<head>','<head><base href="'+STATIC_HOME+'">'),url.origin);
}
// Only navigation links from the preview opt into its return route.
// Ordinary production entry retains the existing canonical homepage.
export function rearHomeBack(html,requestUrl){
 const url=new URL(requestUrl);
 if(url.searchParams.get('rear')!=='1')return html;
 return html.replaceAll('href="'+STATIC_HOME+'"','href="'+esc(url.origin+'/rear-home')+'"');
}
// Render only the authenticated player's server-derived next-win amounts.
export function renderMissionRewards(html,amounts=null,unavailable=false){
 return html.replace(/(<span class="mission-chip-reward" data-mission-reward="(mission0[2-8](?:win)?)">)[^<]*(<\/span>)/g,(all,open,id,close)=>{
  const amount=amounts&&Object.hasOwn(amounts,id)?amounts[id]:null;
  const label=Number.isSafeInteger(amount)&&amount>0&&amount<=25?amount+' CHIP':unavailable?'取得できません（再読み込み）':'ログイン後に表示';
  return open+'登録者獲得チップ：'+label+close;
 });
}
export function rearHomePage(html,requestUrl,soundHtml,amounts=null,unavailable=false){
 const url=new URL(requestUrl),origin=url.origin;
 const slot='<section id="rearLineHome" hidden aria-label="REAR LINE">';
 const frame='<iframe id="rearLineHomeFrame" title="REAR LINE" referrerpolicy="no-referrer"></iframe>';
 if(!html.includes(slot)||!html.includes(frame)||!html.includes('<head>'))throw Error('home_template_changed');
 let page=renderMissionRewards(html,amounts,unavailable).replace('<head>','<head><base href="'+STATIC_HOME+'">')
  .replace(slot,slot.replace(' hidden',''))
  .replace(frame,'<iframe id="rearLineHomeFrame" title="REAR LINE" referrerpolicy="no-referrer" src="'+esc(origin+'/rear-line?embedded=1')+'"></iframe>');
 // Preserve the original endpoint parameters and append a return-route hint.
 page=accountLinks(infoLinks(page,origin),origin);
 page=page.replaceAll(WORKER_HOME+'/account-ranking',origin+'/account-ranking');
 // Training progress on the old Pages origin remains untouched. This route is
 // only a same-origin layout/authentication preview, not a site migration.
 if(url.searchParams.get('recovery')==='1')page=page.replace('</body>',progressReturnScript()+'</body>').replace('</header>','<p style="font-size:12px;text-align:center"><a id="rearClassicReturn" href="'+STATIC_HOME+'?classic=1">従来のサイトへ戻る（クリア情報を引き継ぐ）</a></p></header>');
 // Re-fetch the menu only when restored from the browser back-forward cache.
 page=page.replace('</body>',`<script>window.addEventListener('pageshow',e=>{if(!e.persisted)return;if(!document.getElementById('trPage')?.hidden&&!document.getElementById('trHub')?.hidden)history.replaceState(null,'',location.origin+location.pathname+location.search+'#training');location.reload()});</script></body>`);
 return previewNavigation(withHomeMenuGuide(withRearMusic(page,soundHtml)),origin).replaceAll("history.replaceState(null,'',location.pathname+location.search)","history.replaceState(null,'',location.origin+location.pathname+location.search)");
}
