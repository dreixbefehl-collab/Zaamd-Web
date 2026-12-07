import fs from 'node:fs';
import {devicePage,origin} from './mission08-device-page.mjs';
const template=fs.readFileSync('mission08.html','utf8');
const effects=fs.readFileSync('battle-effects.js','utf8');
let html=devicePage(template);
function once(a,b){if(html.split(a).length!==2)throw Error('file template mismatch: '+a.slice(0,80));html=html.replace(a,()=>b)}
const start=html.indexOf('<script>(function(){const lv=null;');
const stop=html.indexOf('</script>',start)+9;
if(start<0||stop<start)throw Error('boot not found');
html=html.slice(0,start)+html.slice(stop);
html=html.replaceAll(origin+'/?level=','#level=').replaceAll(origin+'/','#menu');
const storageBoot=`<script>
(function(){
 const mem=new Map();let real=null;try{real=window.localStorage;real.setItem('zaamd-device-probe','1');real.removeItem('zaamd-device-probe')}catch{real=null}
 const store={getItem(k){try{return real?real.getItem(k):mem.get(k)??null}catch{return mem.get(k)??null}},setItem(k,v){mem.set(k,String(v));try{real?.setItem(k,String(v))}catch{}},removeItem(k){mem.delete(k);try{real?.removeItem(k)}catch{}}};
 window.__deviceStorage=store;
 const key='zaamd-web.mission08.growth.v1',cache='zaamd-web.mission08.search-cache.growth-v2-m08-focus';
 function show(){let lv=1;try{lv=Math.min(5,1+(JSON.parse(store.getItem(key)||'null')?.losses||0))}catch{}document.getElementById('deviceLevel').textContent='試験 CPU Lv.'+lv+(real?'':'（端末保存不可・この画面内のみ）')}
 function select(n){store.setItem(key,JSON.stringify({version:1,losses:n-1,entries:[]}));store.removeItem(cache);show()}
 const m=location.hash.match(/^#level=([1-5])$/);if(m)select(Number(m[1]));show();
 document.querySelectorAll('a[href^="#level="]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();select(Number(a.getAttribute('href').slice(-1)))}));
 document.querySelectorAll('a[href="#menu"]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();location.reload()}));
 window.addEventListener('hashchange',()=>{if(location.hash==='#menu')location.reload()});
})();
</script>`;
once('<script src="battle-effects.js?v=8"></script>',storageBoot+'<script>'+effects.replace(/<\/script/gi,'<\\/script')+'</script>');
once('let growthStorage=null;try{growthStorage=window.localStorage}catch{}','let growthStorage=window.__deviceStorage;');
once('<head>','<head><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; img-src data: https://dreixbefehl-collab.github.io/Zaamd-Web/; media-src https://dreixbefehl-collab.github.io/Zaamd-Web/; connect-src \'none\'; form-action \'none\'; base-uri https://dreixbefehl-collab.github.io"><meta name="referrer" content="no-referrer">');
// Base URL makes hash links resolve to the public site unless handled locally.
html=html.replaceAll("location.href='#menu'","location.reload()");
html=html.replaceAll("link.href='#menu';","link.href='#menu';link.onclick=e=>{e.preventDefault();location.reload()};");
fs.mkdirSync('device-download',{recursive:true});
fs.writeFileSync('device-download/Zaamd-Mission08-test.html',html);
