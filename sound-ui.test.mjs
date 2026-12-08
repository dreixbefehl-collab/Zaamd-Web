import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {chromium} from 'playwright-core';
const html=readFileSync('sound.html','utf8'),home=readFileSync('index.html','utf8');
assert.ok(home.includes('href="sound.html"'));
const files=[...html.matchAll(/data-file="([^"]+)"/g)].map(m=>m[1].replaceAll('&amp;','&').replaceAll('&quot;','"'));
assert.equal(files.length,22);assert.equal(new Set(files).size,22);
for(const f of files)assert.ok(existsSync(f.startsWith('community-bgm/')?'test-bgm/'+f.split('/').pop():f.startsWith('novel-bgm/')?'novel-preview/'+f:f),f);
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 const p=await browser.newPage({viewport:{width:360,height:800},isMobile:true,hasTouch:true});
 const errors=[],requests=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!=='https://sound.invalid')return r.abort();if(u.pathname==='/sound.html')return r.fulfill({contentType:'text/html; charset=utf-8',body:html});const f=decodeURIComponent(u.pathname.slice(1));if(!files.includes(f))return r.abort();requests.push(f);return r.fulfill({contentType:f.endsWith('.m4a')?'audio/mp4':'audio/mpeg',body:readFileSync(f.startsWith('community-bgm/')?'test-bgm/'+f.split('/').pop():f.startsWith('novel-bgm/')?'novel-preview/'+f:f)});});
 await p.goto('https://sound.invalid/sound.html');assert.equal(requests.length,0);assert.equal(await p.locator('.track').count(),22);assert.equal(await p.locator('#audio').evaluate(a=>a.controlsList.contains('nodownload')),true);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 const tracks=p.locator('.track');
 for(const i of [0,4,7,12,14,15,16,17,18,19,20,21]){await tracks.nth(i).click();await p.waitForFunction(()=>{const a=document.getElementById('audio');return !a.paused&&a.currentTime>0});assert.equal(await p.locator('#current').innerText(),await tracks.nth(i).getAttribute('data-title'));assert.equal(await p.locator('.track[aria-pressed=true]').count(),1);}
 await tracks.nth(21).click();assert.equal(await p.locator('#audio').evaluate(a=>a.paused),true);
 await tracks.nth(21).click();await p.waitForFunction(()=>!document.getElementById('audio').paused);
 assert.equal(new Set(requests).size,12);assert.deepEqual(errors,[]);console.log('22 assets present; mobile layout, no autoplay, real MP3 playback, track switching and pause/resume passed.');
}finally{await browser.close()}
