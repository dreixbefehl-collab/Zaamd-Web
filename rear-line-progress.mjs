// Only local training/mission flags are transferable. Never account/session data.
export const PROGRESS_PREFIX='zaamd-web.progress.v1.';
export const PROGRESS_KEYS=Object.freeze(['training','mission01','mission02','mission03','mission04','mission05','mission06','mission07','mission07win','mission07loss','mission08','mission08win']);
export function collectProgress(read){
 return PROGRESS_KEYS.filter(key=>read(PROGRESS_PREFIX+key)==='1');
}
export function progressFragment(keys,training=false){
 return '#rear-progress-v1='+PROGRESS_KEYS.filter(k=>keys.includes(k)).join(',')+(training?'&view=training':'');
}
export function parseProgressFragment(hash){
 if(typeof hash!=='string'||!hash.startsWith('#rear-progress-v1=')||hash.length>300)return null;
 const params=new URLSearchParams(hash.slice(1));
 const keys=(params.get('rear-progress-v1')??'').split(',');
 return {keys:PROGRESS_KEYS.filter(k=>keys.includes(k)),training:params.get('view')==='training'};
}
export function mergeProgress(keys,read,write){
 return PROGRESS_KEYS.filter(k=>keys.includes(k)).every(k=>read(PROGRESS_PREFIX+k)==='1'||write(PROGRESS_PREFIX+k,'1')===true);
}
const readLocal=String.raw`function read(key){for(const type of ['localStorage','sessionStorage'])try{if(window[type].getItem(key)==='1')return '1'}catch{}return null}`;
const writeLocal=String.raw`function write(key,value){for(const type of ['localStorage','sessionStorage'])try{window[type].setItem(key,value);if(window[type].getItem(key)===value)return true}catch{}return false}`;
const constants='const PROGRESS_PREFIX='+JSON.stringify(PROGRESS_PREFIX)+';const PROGRESS_KEYS='+JSON.stringify(PROGRESS_KEYS)+';';
export function progressImportScript(){
 return '<script>(()=>{'+constants+readLocal+writeLocal+parseProgressFragment.toString()+mergeProgress.toString()+String.raw`const incoming=parseProgressFragment(location.hash);if(!incoming)return;if(!mergeProgress(incoming.keys,read,write))return;try{history.replaceState(null,'',location.origin+location.pathname+location.search+(incoming.training?'#training':''))}catch{}})();</script>`;
}
// Prototype entry: first-party navigation, fragment contains only fixed offline flags.
export function progressEntryScript(destination){
 const url=new URL(destination);
 if(!['https:','http:'].includes(url.protocol)||url.pathname!=='/rear-home'||url.search||url.hash)throw Error('invalid_destination');
 return '<script>(()=>{'+constants+readLocal+collectProgress.toString()+progressFragment.toString()+';document.getElementById("rearPreviewEntry").addEventListener("click",()=>{location.href='+JSON.stringify(url.href)+'+progressFragment(collectProgress(read),location.hash==="#training")})})();</script>';
}

// The explicit fallback link transfers only local boolean clears, not a session.
export function progressReturnScript(){
 return '<script>(()=>{'+constants+readLocal+collectProgress.toString()+progressFragment.toString()+String.raw`const link=document.getElementById('rearClassicReturn');if(!link)return;link.addEventListener('click',()=>{link.href='https://dreixbefehl-collab.github.io/Zaamd-Web/?classic=1'+progressFragment(collectProgress(read))})})();</script>`;
}

// Disabled until a separately approved release. The classic site remains usable
// if the readiness probe fails, or if a visitor starts using the classic page.
export function staticLaunchScript(enabled=false,destination='https://zaamd-friend.zaamd-support.workers.dev/rear-home'){
 const url=new URL(destination);
 if(!['https:','http:'].includes(url.protocol)||url.pathname!=='/rear-home'||url.search||url.hash)throw Error('invalid_destination');
 return '<script>(()=>{const enabled='+JSON.stringify(enabled)+',destination='+JSON.stringify(url.href)+';'+constants+readLocal+collectProgress.toString()+progressFragment.toString()+String.raw`if(!enabled||!['/Zaamd-Web/','/Zaamd-Web/index.html'].includes(location.pathname)||new URLSearchParams(location.search).has('classic'))return;let cancelled=false;const cancel=()=>{cancelled=true};for(const name of ['pointerdown','keydown','hashchange','touchstart'])window.addEventListener(name,cancel,{once:true,passive:true});const startHash=location.hash;const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),2500);(async()=>{try{const ready=await fetch(new URL('/rear-home-ready',destination),{credentials:'omit',cache:'no-store',signal:controller.signal});if(!ready.ok)return;const state=await ready.json();if(state.ready!==true||cancelled||document.hidden||location.hash!==startHash)return;location.replace(destination+progressFragment(collectProgress(read),startHash==='#training'))}catch{}finally{clearTimeout(timer)}})()})();</script>`;
}
