import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const b=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
const p=await b.newPage({viewport:{width:384,height:720},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'});
p.on('pageerror',e=>console.log('page error',e.message));p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.type(),m.text())});p.on('requestfailed',r=>console.log('requestfailed',r.url(),r.failure()));p.on('response',r=>{if(r.url().endsWith('.mp3'))console.log('audio response',r.status(),r.headers()['content-type'],r.headers()['content-range'],r.headers()['content-length'])});
await p.goto('https://zaamd-community.zaamd-support.workers.dev/',{waitUntil:'domcontentloaded'});
await p.locator('#bgmToggle').waitFor();
await p.evaluate(()=>{const a=document.getElementById('bgmAudio');for(const e of ['loadstart','loadedmetadata','playing','waiting','error','pause','stalled','suspend'])a.addEventListener(e,()=>console.log(e,JSON.stringify({paused:a.paused,time:a.currentTime,ready:a.readyState,err:a.error?.message,code:a.error?.code,hidden:document.hidden})));});
await p.locator('#bgmToggle').tap();
try{await p.waitForFunction(()=>{const a=document.getElementById('bgmAudio');return a.currentTime>1&&!a.paused;},{},{timeout:15000});}finally{console.log('Final',await p.evaluate(()=>{const a=document.getElementById('bgmAudio');return {title:document.getElementById('bgmTitle').textContent,button:document.getElementById('bgmToggle').textContent,time:a.currentTime,paused:a.paused,volume:a.volume,muted:a.muted,error:a.error?.message,ready:a.readyState,hidden:document.hidden,src:a.currentSrc};}));}
await p.locator('#bgmToggle').tap();
}finally{await b.close();}
