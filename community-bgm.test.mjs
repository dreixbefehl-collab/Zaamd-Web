import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {readFileSync} from 'node:fs';
import {page as html} from './community-page.mjs';
const worker=readFileSync('community-worker.js','utf8');
const csp=worker.match(/"Content-Security-Policy":"([^"]+)"/)[1];
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
const p=await browser.newPage({viewport:{width:384,height:720},isMobile:true,hasTouch:true});
const errors=[],requests=[];
p.on('pageerror',e=>errors.push(e.message));
await p.route('**/*',async r=>{const url=new URL(r.request().url());if(url.origin==='https://community.invalid'){if(url.pathname==='/')return r.fulfill({contentType:'text/html; charset=utf-8',headers:{'Content-Security-Policy':csp},body:html});if(url.pathname==='/api/list')return r.fulfill({json:{enabled:true,threads:[]}});}if(url.origin==='https://dreixbefehl-collab.github.io'&&/^\/Zaamd-Web\/community-bgm\/community-0[1-4]\.mp3$/.test(url.pathname)){const name=url.pathname.split('/').pop();requests.push(name);return r.fulfill({contentType:'audio/mpeg',body:readFileSync('test-bgm/'+name)});}return r.abort();});
await p.goto('https://community.invalid/');await p.locator('#newThread').waitFor();assert.equal(requests.length,0);
await p.locator('#bgmToggle').click();await p.waitForFunction(()=>{const a=document.getElementById('bgmAudio');return !a.paused&&a.currentTime>0;});assert.equal(await p.locator('#bgmToggle').innerText(),'BGM ON');
const played=[];for(let i=0;i<4;i++){await p.waitForFunction(()=>{const a=document.getElementById('bgmAudio');return !a.paused&&a.currentTime>0;});played.push(await p.locator('#bgmTitle').innerText());if(i<3)await p.locator('#bgmAudio').evaluate(a=>a.dispatchEvent(new Event('ended')));}
assert.equal(new Set(played).size,4);assert.equal(new Set(requests).size,4);
await p.locator('#bgmToggle').click();assert.equal(await p.locator('#bgmToggle').innerText(),'BGM OFF');assert.equal(await p.locator('#bgmAudio').evaluate(a=>a.paused),true);
await p.locator('#bgmToggle').click();await p.waitForFunction(()=>!document.getElementById('bgmAudio').paused);assert.equal(await p.locator('#bgmTitle').innerText(),played[3]);
await p.locator('#newThread').click();assert.equal(await p.locator('#createView').isVisible(),true);assert.equal(await p.locator('#bgmAudio').evaluate(a=>a.paused),false);
assert.deepEqual(errors,[]);console.log('Four real MP3 files decoded, randomized without repeats, tap start, pause/resume and forum navigation passed.');
}finally{await browser.close();}
