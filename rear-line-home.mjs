// Prototype only: host the existing menu and its REAR LINE panel on the
// account origin. Do not change the canonical Pages site or its progress data.
const STATIC_HOME='https://dreixbefehl-collab.github.io/Zaamd-Web/';
const WORKER_HOME='https://zaamd-friend.zaamd-support.workers.dev';
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function rearHomePage(html,requestUrl){
 const origin=new URL(requestUrl).origin;
 const slot='<section id="rearLineHome" hidden aria-label="REAR LINE">';
 const frame='<iframe id="rearLineHomeFrame" title="REAR LINE" referrerpolicy="no-referrer"></iframe>';
 if(!html.includes(slot)||!html.includes(frame)||!html.includes('<head>'))throw Error('home_template_changed');
 let page=html.replace('<head>','<head><base href="'+STATIC_HOME+'">')
  .replace(slot,slot.replace(' hidden',''))
  .replace(frame,'<iframe id="rearLineHomeFrame" title="REAR LINE" referrerpolicy="no-referrer" src="'+esc(origin+'/rear-line?embedded=1')+'"></iframe>');
 for(const path of ['/player','/test','/community','/account-ranking']){
  page=page.replaceAll(WORKER_HOME+path,origin+path);
 }
 // Training progress on the old Pages origin remains untouched. This route is
 // only a same-origin layout/authentication preview, not a site migration.
 return page;
}
