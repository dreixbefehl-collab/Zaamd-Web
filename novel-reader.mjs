import {novelEpisodes} from './novel-catalog.mjs';
export const NOVEL_KEY='zaamd-web.novel-progress.v1';
export function validateEpisodes(entries){
 if(!Array.isArray(entries))throw Error('invalid catalogue');
 const ids=new Set();
 return entries.map(e=>{
  if(!e||typeof e.id!=='string'||!/^[a-z0-9-]{1,40}$/.test(e.id)||ids.has(e.id)||!Number.isInteger(e.chapter)||e.chapter<1||!Number.isInteger(e.episode)||e.episode<1||typeof e.title!=='string'||!e.title.trim()||!Array.isArray(e.pages)||!e.pages.length)throw Error('invalid episode');
  if(e.pages.some(p=>typeof p!=='string'||!p.startsWith('assets/novel/'+e.id+'/')||!/^assets\/novel\/[a-z0-9-]+\/[0-9]+\.(webp|png|jpg)$/.test(p))||new Set(e.pages).size!==e.pages.length)throw Error('invalid page');
  ids.add(e.id);return {...e,pages:[...e.pages]};
 }).sort((a,b)=>a.chapter-b.chapter||a.episode-b.episode);
}
export function savedPosition(entries,value){
 const e=entries.find(x=>x.id===value?.id);
 return e&&Number.isInteger(value.page)&&value.page>=0&&value.page<e.pages.length?{id:e.id,page:value.page}:null;
}
export function stepPosition(entries,pos,direction){
 const current=savedPosition(entries,pos);if(!current)return null;
 const i=entries.findIndex(e=>e.id===current.id),e=entries[i],p=current.page+direction;
 if(p>=0&&p<e.pages.length)return {id:e.id,page:p};
 const next=entries[i+direction];return next?{id:next.id,page:direction===1?0:next.pages.length-1}:null;
}
export function mountNovel(doc,win,entries){
 const $=id=>doc.getElementById(id),catalog=validateEpisodes(entries),index=$('novelIndex'),reader=$('novelReader'),img=$('novelPage');
 let pos=null,loaded=false;
 const read=()=>{try{return savedPosition(catalog,JSON.parse(win.localStorage.getItem(NOVEL_KEY)||'null'))}catch{return null}};
 function save(){try{win.localStorage.setItem(NOVEL_KEY,JSON.stringify(pos))}catch{}}
 function list(){reader.hidden=true;index.hidden=false;const v=read();$('continueNovel').hidden=!v;if(v)$('continueNovel').textContent='続きを読む — '+catalog.find(e=>e.id===v.id).title+' '+(v.page===0&&catalog.find(e=>e.id===v.id).pages[0].endsWith('/000.jpg')?'表紙':(catalog.find(e=>e.id===v.id).pages[0].endsWith('/000.jpg')?v.page:v.page+1)+'ページ');}
 function render(next,scroll=true){
  if(!next)return;pos=next;loaded=false;index.hidden=true;reader.hidden=false;
  const ep=catalog.find(x=>x.id===pos.id),label=pos.page===0&&ep.pages[0].endsWith('/000.jpg')?'表紙':((ep.pages[0].endsWith('/000.jpg')?pos.page:pos.page+1)+' / '+(ep.pages[0].endsWith('/000.jpg')?ep.pages.length-1:ep.pages.length));
  $('novelTitle').textContent='第'+ep.chapter+'章 第'+ep.episode+'話　'+ep.title;
  $('novelPosition').textContent=$('novelPositionBottom').textContent=label;
  for(const id of ['novelPrev','novelPrevBottom'])$(id).disabled=!stepPosition(catalog,pos,-1);
  for(const id of ['novelNext','novelNextBottom'])$(id).disabled=!stepPosition(catalog,pos,1);
  $('novelError').hidden=true;img.hidden=true;img.alt=ep.title+' '+(pos.page+1)+'ページ';img.src=ep.pages[pos.page];
  if(scroll)win.scrollTo(0,0);
 }
 img.onload=()=>{img.hidden=false;loaded=true;save()};img.onerror=()=>{$('novelError').hidden=false;img.hidden=true;loaded=false};
 for(const id of ['novelPrev','novelPrevBottom'])$(id).onclick=()=>render(stepPosition(catalog,pos,-1));
 for(const id of ['novelNext','novelNextBottom'])$(id).onclick=()=>render(stepPosition(catalog,pos,1));
 $('novelRetry').onclick=()=>render(pos,false);$('novelBack').onclick=list;$('continueNovel').onclick=()=>render(read());
 let last=null,section=null;for(const e of catalog){if(last!==e.chapter){section=doc.createElement('section');section.className='chapter';const title=doc.createElement('h2');title.textContent='第'+e.chapter+'章';section.append(title);$('novelChapters').append(section);last=e.chapter}const b=doc.createElement('button');b.className='episode';b.type='button';b.textContent='第'+e.episode+'話　'+e.title;const small=doc.createElement('small');small.textContent=(e.pages.length-(e.pages[0].endsWith('/000.jpg')?1:0))+'パネル';b.append(small);b.onclick=()=>render({id:e.id,page:0});section.append(b)}
 $('novelEmpty').hidden=!!catalog.length;list();
}
if(typeof document!=='undefined')mountNovel(document,window,novelEpisodes);
