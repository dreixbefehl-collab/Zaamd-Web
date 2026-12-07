// One browser-local BGM preference, independent of playback success and track selection.
export const BGM_KEY='zaamd-web.bgm.v1';
const preferenceScript=String.raw`<script id="zaamdBgmPreference">(()=>{
 if(window.ZaamdBgm)return;
 const key='zaamd-web.bgm.v1',legacy='zaamd-web.rear-music.v1',event='zaamd-bgm-change';
 let memory=null;
 function get(){for(const name of ['localStorage','sessionStorage'])try{const v=window[name].getItem(key);if(v==='on'||v==='off')return v==='on'}catch{}
 if(memory!==null)return memory;
 try{const v=JSON.parse(localStorage.getItem(legacy)||'null');if(typeof v?.on==='boolean')return v.on}catch{}return true}
 function set(on){on=!!on;memory=on;for(const name of ['localStorage','sessionStorage'])try{window[name].setItem(key,on?'on':'off');break}catch{}window.dispatchEvent(new Event(event))}
 function subscribe(fn){const read=()=>fn(get());window.addEventListener(event,read);window.addEventListener('storage',e=>{if(e.key===key||e.key===null)read()});window.addEventListener('pageshow',e=>{if(e.persisted)read()});return read}
 window.ZaamdBgm=Object.freeze({get,set,subscribe});
})();</script>`;
export function withSharedBgmPreference(html){
 if(html.includes('id="zaamdBgmPreference"'))return html;
 if(!html.includes('</head>'))throw Error('shared_bgm_head');
 return html.replace('</head>',preferenceScript+'</head>');
}
