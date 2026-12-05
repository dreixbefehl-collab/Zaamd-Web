import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {chromium} from 'playwright-core';
import {novelEpisodes} from './novel-catalog.mjs';
import {novelMusic} from './novel-music.mjs';
const root=resolve('novel-preview'),mime={'.html':'text/html','.mjs':'text/javascript','.jpg':'image/jpeg','.webp':'image/webp','.mp3':'audio/mpeg','.m4a':'audio/mp4'};
const server=createServer(async(req,res)=>{try{const path=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!path.startsWith(root+sep))throw Error('path');const data=await readFile(path);const headers={'Content-Type':mime[extname(path)]??'application/octet-stream','Accept-Ranges':'bytes'};const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range??'');if(range){const start=Number(range[1]),end=Math.min(range[2]?Number(range[2]):data.length-1,data.length-1);if(start>end){res.writeHead(416,{'Content-Range':'bytes */'+data.length});res.end();return}res.writeHead(206,{...headers,'Content-Range':'bytes '+start+'-'+end+'/'+data.length,'Content-Length':end-start+1});res.end(data.subarray(start,end+1))}else{res.writeHead(200,{...headers,'Content-Length':data.length});res.end(data)}}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:384,height:853},isMobile:true,hasTouch:true});const errors=[],external=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('request',req=>{if(!req.url().startsWith(origin+'/'))external.push(req.url())});
 await page.goto(origin+'/novel.html');assert.equal(await page.locator('.episode').count(),12);
 assert.equal(await page.locator('#novelGuide').evaluate(e=>e.open),true);await page.locator('#novelGuideClose').click();
 await page.locator('.episode').first().click();await page.locator('#novelPage').waitFor({state:'visible'});
 assert.equal(await page.locator('#novelPosition').textContent(),'表紙');
 const audio=page.locator('#novelBgm'),toggle=page.locator('#novelBgmToggle');await page.waitForFunction(()=>{const a=document.getElementById('novelBgm');return !a.paused&&a.currentTime>0});assert.equal(await audio.getAttribute('src'),novelMusic[0].file);assert.equal(await audio.evaluate(a=>a.loop),true);
 await page.locator('#novelPage').click();assert.equal(await page.locator('#novelPage').getAttribute('aria-pressed'),'true');await page.locator('#novelPage').click();
 await page.locator('#novelNext').click();await page.locator('#novelPage').waitFor({state:'visible'});assert.equal(await page.locator('#novelPosition').textContent(),'1 / 8');
 assert.equal(await audio.getAttribute('src'),novelMusic[0].file);assert.equal(await audio.evaluate(a=>a.paused),false);
 for(let i=1;i<8;i++){await page.locator('#novelNext').click();await page.locator('#novelPage').waitFor({state:'visible'})}
 await page.locator('#novelNext').click();await page.locator('#novelPage').waitFor({state:'visible'});assert.match(await page.locator('#novelTitle').textContent(),/逆転、安堵/);assert.equal(await page.locator('#novelPosition').textContent(),'表紙');
 assert.equal(await audio.getAttribute('src'),novelMusic[1].file);await page.waitForFunction(()=>!document.getElementById('novelBgm').paused);await toggle.click();assert.equal(await audio.evaluate(a=>a.paused),true);assert.equal(await toggle.textContent(),'BGM OFF');
 await page.locator('#novelPrev').click();await page.locator('#novelPage').waitFor({state:'visible'});assert.equal(await page.locator('#novelPosition').textContent(),'8 / 8');
 assert.equal(await audio.getAttribute('src'),null);await page.reload();assert.equal(await page.locator('#novelGuide').evaluate(e=>e.open),false);await page.locator('#continueNovel').click();await page.locator('#novelPage').waitFor({state:'visible'});assert.equal(await page.locator('#novelPosition').textContent(),'8 / 8');
 await page.locator('#novelBack').click();await page.locator('.episode').last().click();await page.locator('#novelPage').waitFor({state:'visible'});assert.match(await page.locator('#novelTitle').textContent(),/夢の終わり/);
 assert.equal(await toggle.textContent(),'BGM OFF');assert.equal(await audio.getAttribute('src'),null);await toggle.click();await page.waitForFunction(()=>{const a=document.getElementById('novelBgm');return !a.paused&&a.currentTime>0});assert.equal(await audio.getAttribute('src'),novelMusic[11].file);await page.locator('#novelBack').click();assert.equal(await audio.evaluate(a=>a.paused),true);assert.equal(await audio.getAttribute('src'),null);
 const decoded=await page.evaluate(async paths=>{let count=0;for(const src of paths){const image=new Image();image.src=src;await image.decode();if(!image.naturalWidth||!image.naturalHeight)throw Error(src);count++}return count},novelEpisodes.flatMap(e=>e.pages));assert.equal(decoded,278);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 console.log('Episode BGM: real playback, loop, unchanged source within episode, next track, persisted OFF, resume and stop passed');
 console.log('Mobile Chrome: 12 episodes, all 278 real images decoded, page and episode navigation, zoom, guide, saved position, no external calls passed');
}finally{await browser?.close();server.close()}
