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
 const audio=page.locator('#novelBgm'),toggle=page.locator('#novelBgmToggle');try{await page.waitForFunction(()=>{const a=document.getElementById('novelBgm');return !a.paused&&a.currentTime>0},{},{timeout:10000})}catch(e){console.log('NOVEL_AUDIO_DIAGNOSTIC',await audio.evaluate(a=>({src:a.currentSrc,paused:a.paused,readyState:a.readyState,networkState:a.networkState,error:a.error?.message,media:a.canPlayType('audio/mpeg'),activation:navigator.userActivation.hasBeenActive,notice:document.getElementById('novelBgmTitle').textContent})));throw e}assert.equal(await audio.getAttribute('src'),novelMusic[0].file);assert.equal(await audio.evaluate(a=>a.loop),true);
 await page.locator('#novelPage').click();assert.equal(await page.locator('#novelPage').getAttribute('aria-pressed'),'true');await page.locator('#novelPage').click();
 await page.locator('#novelNext').click();await page.locator('#novelPage').waitFor({state:'visible'});assert.equal(await page.locator('#novelPosition').textContent(),'1 / 8');
 async function fixedLayout(){
  return page.evaluate(()=>{const img=document.getElementById('novelPage'),wrap=document.getElementById('novelImageWrap'),nav=document.getElementById('novelNext'),p=img.getBoundingClientRect(),w=wrap.getBoundingClientRect(),n=nav.getBoundingClientRect();return {viewport:innerHeight,width:innerWidth,top:w.top,bottom:w.bottom,navTop:n.top,navBottom:n.bottom,navLeft:n.left,navWidth:n.width,imageTop:p.top,imageBottom:p.bottom,imageWidth:p.width,scrollY,scrollX,wrapY:wrap.scrollTop,wrapX:wrap.scrollLeft,docHeight:document.documentElement.scrollHeight,docWidth:document.documentElement.scrollWidth}});
 }
 function assertFixed(v){assert.ok(v.top>=0&&v.bottom<=v.viewport&&v.navTop>=v.bottom&&v.navBottom<=v.viewport&&v.navLeft>=0&&v.navLeft+v.navWidth<=v.width&&v.imageTop>=v.top&&v.imageBottom<=v.bottom&&v.imageWidth>0&&v.scrollY===0&&v.scrollX===0&&v.wrapY===0&&v.wrapX===0&&v.docHeight<=v.viewport+1&&v.docWidth<=v.width+1,JSON.stringify(v))}
 for(const size of [{width:320,height:520},{width:384,height:710},{width:393,height:740},{width:853,height:384},{width:384,height:853}]){
  await page.setViewportSize(size);await page.waitForFunction(v=>innerWidth===v.width&&innerHeight===v.height,size);const before=await fixedLayout();assertFixed(before);
  await page.locator('#novelNext').click();await page.locator('#novelPage').waitFor({state:'visible'});const next=await fixedLayout();assertFixed(next);assert.deepEqual(next,before);
  await page.locator('#novelPage').click();assert.equal(await page.locator('#novelImageWrap').evaluate(e=>getComputedStyle(e).overflow),'auto');
  await page.locator('#novelImageWrap').evaluate(e=>{e.scrollTop=100;e.scrollLeft=100});
  await page.locator('#novelPrev').click();await page.locator('#novelPage').waitFor({state:'visible'});const back=await fixedLayout();assertFixed(back);assert.deepEqual(back,before);
  const fit=await page.evaluate(()=>{const p=document.getElementById('novelPage'),r=p.getBoundingClientRect(),head=document.querySelector('.novel-reader-head').getBoundingClientRect(),nav=document.querySelector('#novelReader .reader-nav').getBoundingClientRect(),back=document.getElementById('novelBack').getBoundingClientRect(),bgm=document.getElementById('novelBgmToggle').getBoundingClientRect(),ratio=p.naturalWidth/p.naturalHeight;return {header:head.height,footer:nav.height,available:r.height,viewport:innerHeight,imageWidth:Math.min(r.width,r.height*ratio),oldWidth:Math.min(Math.min(innerWidth,760)-12,(innerHeight-156)*ratio),boxWidth:r.width,backTop:back.top,bgmTop:bgm.top,ratio}});
  assert.ok(fit.header<=40&&fit.footer<=34&&fit.available>=fit.viewport-82&&fit.boxWidth>=Math.min(size.width,760)-1&&Math.abs(fit.backTop-fit.bgmTop)<1,JSON.stringify(fit));
  assert.ok(fit.imageWidth>fit.oldWidth,JSON.stringify(fit));
  console.log('NOVEL_COMPACT_CONTROLS '+JSON.stringify({size,fit}));
  console.log('NOVEL_FIXED_VIEWPORT '+JSON.stringify({size,before,next,back}));
 }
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
