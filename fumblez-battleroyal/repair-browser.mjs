// Browser regression with the production BR CSP, staged cards and real MP3 bytes.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright-core';
import {withRewardNotice} from '../rear-line-presence.mjs';
const root=resolve(process.env.BR_PREVIEW_ROOT||'/tmp/br-staged');
const worker=await readFile('friend-worker.js','utf8');
const csp=worker.match(/headers\.set\('Content-Security-Policy',"([^"]*media-src https:\/\/dreixbefehl-collab\.github\.io\/Zaamd-Web\/; img-src [^"]*frame-ancestors 'none')"/)?.[1];
assert.ok(csp?.includes("img-src 'self' data:"),'production BR mask CSP');
const fixture=withRewardNotice('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/deck-view-parts.css"></head><body style="margin:0;background:black"><div id="game" style="display:block"><div id="ring" style="position:relative;width:340px;height:380px;background:black;overflow:hidden"></div></div><button id="gesture">再生</button></body></html>');
const origin='http://br-repair.invalid';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
try{
 const page=await browser.newPage({viewport:{width:384,height:740},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 const errors=[],violations=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/violates the following Content Security Policy|Refused to load the image/i.test(m.text()))violations.push(m.text());});
 await page.addInitScript(()=>{window.cspErrors=[];document.addEventListener('securitypolicyviolation',e=>window.cspErrors.push(e.violatedDirective+':'+e.blockedURI));});
 let failNext=false;
 await page.route('**/*',async r=>{
  const u=new URL(r.request().url());
  if(u.origin===origin){
   if(u.pathname==='/online.html')return r.fulfill({contentType:'text/html; charset=utf-8',headers:{'Content-Security-Policy':csp},body:fixture});
   const file=resolve(root,'.'+u.pathname);if(!file.startsWith(root+'/'))return r.abort();
   const mime={'.mjs':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.json':'application/json'};
   try{return r.fulfill({contentType:mime[extname(file)]||'application/octet-stream',body:await readFile(file)})}catch{return r.abort()}
  }
  if(u.origin==='https://dreixbefehl-collab.github.io'&&u.pathname.startsWith('/Zaamd-Web/')){
   if(failNext){failNext=false;return r.abort('failed')}
   try{
    const file=resolve(decodeURIComponent(u.pathname.slice('/Zaamd-Web/'.length)));if(!file.startsWith(resolve('.')+'/'))return r.abort();
    const bytes=await readFile(file),range=/^bytes=(\d+)-(\d*)$/.exec(r.request().headers().range||'');
    if(range){const a=Number(range[1]),b=range[2]?Math.min(Number(range[2]),bytes.length-1):bytes.length-1;return r.fulfill({status:206,contentType:'audio/mpeg',headers:{'Accept-Ranges':'bytes','Content-Range':'bytes '+a+'-'+b+'/'+bytes.length},body:bytes.subarray(a,b+1)})}
    return r.fulfill({contentType:'audio/mpeg',body:bytes});
   }catch{return r.abort()}
  }
  return r.abort();
 });
 await page.goto(origin+'/online.html');
 const card=page.locator('.br-deck-remove-card');
 await page.evaluate(async()=>{
  const {showPilotRemoval}=await import('/deck-visuals.mjs');
  const ring=document.querySelector('#ring'),artNode=()=>{const img=document.createElement('img');img.src='/card-back.webp';return img};
  showPilotRemoval({ring,event:{removed:[{pilot:'gil'}]},artNode,backNode:artNode,duration:3200});
  const el=ring.querySelector('.br-deck-remove-card');
  // A solid face isolates the mask's painted pixels from artwork colors.
  el.style.background='white';el.style.filter='none';el.querySelector('.br-deck-fx-flip').style.visibility='hidden';
  for(const a of el.getAnimations()){a.pause();a.currentTime=800}
 });
 const sample=async()=>{
  const png=await card.screenshot({animations:'allow'});
  return page.evaluate(async src=>{
   const i=new Image();i.src='data:image/png;base64,'+src;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const ctx=c.getContext('2d');ctx.drawImage(i,0,0);const a=ctx.getImageData(0,0,c.width,c.height).data,w=c.width,h=c.height;
   const mean=(y0,y1)=>{let sum=0,n=0;for(let y=Math.floor(h*y0);y<Math.floor(h*y1);y++)for(let x=Math.floor(w*.1);x<Math.floor(w*.9);x++){sum+=a[(y*w+x)*4];n++}return sum/n};
   let irregular=false;for(let y=Math.floor(h*.15);y<Math.floor(h*.85);y++){let lo=255,hi=0;for(let x=Math.floor(w*.1);x<Math.floor(w*.9);x++){const v=a[(y*w+x)*4];lo=Math.min(lo,v);hi=Math.max(hi,v)}if(hi-lo>15)irregular=true}
   return {top:mean(.05,.2),bottom:mean(.8,.95),irregular};
  },png.toString('base64'));
 };
 const held=await sample();assert.ok(held.top>200&&held.bottom>200,JSON.stringify({held}));
 await card.evaluate(e=>e.getAnimations()[0].currentTime=2150);
 const mid=await sample();assert.ok(mid.top>mid.bottom+35&&mid.top>90&&mid.bottom<210&&mid.irregular,JSON.stringify({mid}));
 await card.evaluate(e=>e.getAnimations()[0].currentTime=3200);
 // Screenshot the ring rather than a fully transparent locator.
 const gone=await page.locator('#ring').screenshot({animations:'allow'});assert.ok(gone.length>0);
 assert.equal(await card.evaluate(e=>getComputedStyle(e).opacity),'0');
 await page.evaluate(async()=>{
  const {showDraw}=await import('/deck-visuals.mjs');const ring=document.querySelector('#ring');ring.replaceChildren();
  const artNode=()=>{const img=document.createElement('img');img.src='/card-back.webp';return img};
  showDraw({ring,event:{id:'a',card:{key:'banished',pilot:'gil'},discarded:true},artNode,backNode:artNode,duration:3200});
  const el=ring.querySelector('.br-deck-draw-discard');el.style.background='white';el.style.filter='none';el.querySelector('.br-deck-fx-flip').style.visibility='hidden';
  for(const a of el.getAnimations()){a.pause();a.currentTime=2150}
 });
 const draw=page.locator('.br-deck-draw-discard');const drawMask=await draw.evaluate(e=>{const r=e.getBoundingClientRect(),p=e.parentElement.getBoundingClientRect();return {mask:getComputedStyle(e).maskImage,center:Math.abs((r.left+r.right-p.left-p.right)/2)<2&&Math.abs((r.top+r.bottom-p.top-p.bottom)/2)<2}});
 assert.ok(drawMask.center&&drawMask.mask.includes('data:image/svg+xml'));
 await page.evaluate(async()=>{
  const {createGoldenNoticeQueue}=await import('/remote-client.mjs');const deliver=()=>{if(document.querySelector('.rear-golden-notice'))return false;window.dispatchEvent(new CustomEvent('zaamd-golden-reward',{detail:5}));return !!document.querySelector('.rear-golden-notice')};
  window.q=createGoldenNoticeQueue({storage:sessionStorage,deliver});window.receipt={action:'cpu',self:'a',matchId:'next',last:{id:'paid',goldenReward:5},match:{window:{id:1}}};q.accept(receipt);
 });
 const notice=page.locator('.rear-golden-notice');await notice.waitFor();assert.match(await notice.innerText(),/5 CHIP/);assert.ok(await page.locator('[data-golden-spark] .rear-like-spark').count()>0);
 await notice.tap();await page.evaluate(()=>q.accept(receipt));assert.equal(await notice.count(),0);
 await page.evaluate(async()=>{
  const {createBattleBgm,MENU_DEFAULT}=await import('/bgm.mjs');const audio=document.createElement('audio');document.body.append(audio);window.audio=audio;window.bgm=createBattleBgm(audio,()=>{},()=>.4,localStorage);
  document.querySelector('#gesture').onclick=()=>bgm.startMenu({file:MENU_DEFAULT,title:'menu',mode:'repeat'});
  window.bgmTimer=setInterval(()=>bgm.tick(),200);
 });
 await page.locator('#gesture').tap();await page.waitForFunction(()=>audio.currentTime>.3&&!audio.paused,null,{timeout:20000});
 const before=await page.evaluate(()=>{const t=audio.currentTime;audio.pause();return t});await page.waitForFunction(t=>!audio.paused&&audio.currentTime>t+.2,before,{timeout:10000});
 failNext=true;await page.evaluate(()=>bgm.start());await page.waitForFunction(()=>audio.currentTime>.3&&!audio.paused&&!audio.error,null,{timeout:25000});
 await page.evaluate(()=>{bgm.setEnabled(false);bgm.startMenu({file:'1Dawn After the War (Remastered).mp3',title:'menu',mode:'repeat'});});
 await page.waitForTimeout(500);assert.ok(await page.evaluate(()=>audio.paused&&!audio.getAttribute('src')));
 await page.evaluate(()=>bgm.setEnabled(true));await page.waitForFunction(()=>audio.currentTime>.3&&!audio.paused,null,{timeout:20000});
 await page.evaluate(()=>{bgm.setForeground(false);clearInterval(bgmTimer);});assert.ok(await page.evaluate(()=>audio.paused));
 assert.deepEqual(await page.evaluate(()=>cspErrors),[]);assert.deepEqual(violations,[]);assert.deepEqual(errors,[]);
 console.log('BR production CSP, painted mottled bottom-up mask, discarded draw, actual sparkle receipt and real MP3 recovery verified',JSON.stringify({held,mid}));
}finally{await browser.close()}
