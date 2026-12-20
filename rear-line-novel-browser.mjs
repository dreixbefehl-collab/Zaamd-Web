import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {rearInfoPage} from './rear-line-home.mjs';
import {withPresence} from './rear-line-presence.mjs';
import {rearLinePreviewPage} from './rear-line-preview.mjs';
const staticOrigin='https://dreixbefehl-collab.github.io',workerOrigin='https://zaamd-friend.zaamd-support.workers.dev',assetBase=staticOrigin+'/Zaamd-Web/';
const original=await readFile('novel.html','utf8'),url=workerOrigin+'/rear-info/novel.html';
const files=Object.fromEntries(await Promise.all(['novel-reader.mjs','novel-catalog.mjs','novel-music.mjs'].map(async name=>[name,await readFile(name,'utf8')])));
const reader={name:'読者',icon:'guest',comment:'',wins:0,losses:0,net:0,online:true,status:'novel',title:null};
const csp="default-src 'none'; base-uri "+staticOrigin+"; style-src 'unsafe-inline'; script-src 'unsafe-inline' "+Object.keys(files).map(name=>assetBase+name).join(' ')+"; connect-src 'self'; img-src "+assetBase+" data:; media-src "+assetBase+"; frame-ancestors 'none'";
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:384,height:800},isMobile:true,hasTouch:true}),errors=[],statuses=[],pageViews=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(origin=>{if(location.origin===origin){localStorage.setItem('zaamd-web.novel-progress.v1','{"id":"c1-e01","page":2}');localStorage.setItem('zaamd-web.novel-bgm.v1','off');localStorage.setItem('zaamd-web.novel-guide.v1','1')}},staticOrigin);
 await page.route('**/*',async r=>{
  const u=new URL(r.request().url()),name=u.pathname.split('/').at(-1);
  if(u.origin===staticOrigin){
   if(name==='novel.html')return r.fulfill({contentType:'text/html',body:original});
   if(Object.hasOwn(files,name))return r.fulfill({contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:files[name]});
   if(u.pathname.includes('/assets/'))return r.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1sAAAAASUVORK5CYII=','base64')});
  }
  if(u.origin===workerOrigin){
   if(u.pathname==='/rear-novel-ready')return r.fulfill({headers:{'Access-Control-Allow-Origin':staticOrigin},json:{ready:true}});
   if(u.pathname==='/rear-info/novel.html')return r.fulfill({contentType:'text/html',headers:{'Content-Security-Policy':csp},body:withPresence(rearInfoPage(original,url),true)});
   if(u.pathname==='/rear-presence'){const body=r.request().postDataJSON();statuses.push(body.status);assert.ok(Object.keys(body).every(k=>['status','pageView'].includes(k)));if(body.pageView)pageViews.push(body.pageView);return r.fulfill({json:{guest:false}})}
   if(u.pathname==='/rear-line')return r.fulfill({contentType:'text/html',body:rearLinePreviewPage([reader])});
  }
  return r.abort();
 });
 await page.goto(assetBase+'novel.html?rear=1');
 await page.waitForURL(u=>u.origin===workerOrigin&&u.pathname==='/rear-info/novel.html');
 await page.locator('#continueNovel').waitFor();
 assert.equal(await page.locator('#novelChapters .episode').count(),12);
 assert.equal(await page.evaluate(()=>localStorage.getItem('zaamd-web.novel-progress.v1')),'{"id":"c1-e01","page":2}');
 assert.equal(await page.evaluate(()=>localStorage.getItem('zaamd-web.novel-bgm.v1')),'off');
 assert.equal(await page.evaluate(()=>location.hash),'');
 assert.equal(await page.locator('main > a').getAttribute('href'),workerOrigin+'/rear-home');
 await page.waitForFunction(()=>typeof window.zaamdRearRequest==='function');
 assert.ok(!statuses.includes('novel'));
 const pulse=page.waitForResponse(r=>r.url()===workerOrigin+'/rear-presence'&&r.request().postDataJSON()?.status==='novel',{timeout:20000});
 await page.locator('#continueNovel').click();
 await pulse;
 assert.equal(await page.locator('#novelReader').isVisible(),true);
 assert.equal(await page.locator('#novelBgmToggle').textContent(),'BGM OFF');
 assert.match(await page.locator('#novelPosition').textContent(),/^2\s*\//);
 const away=page.waitForResponse(r=>r.url()===workerOrigin+'/rear-presence'&&r.request().postDataJSON()?.status==='away',{timeout:20000});
 await page.locator('#novelBack').click();
 await away;
 assert.deepEqual(pageViews,['novel']);
 await page.goto(workerOrigin+'/rear-line');
 assert.equal(await page.locator('#onlineRoster .state-novel small').textContent(),'読書中');
 await page.evaluate(p=>window.dispatchEvent(new CustomEvent('zaamd-rear-roster',{detail:[{...p,status:'waiting'}]})),reader);
 assert.equal(await page.locator('#onlineRoster .state-waiting small').textContent(),'待機中');
 await page.evaluate(p=>window.dispatchEvent(new CustomEvent('zaamd-rear-roster',{detail:[p]})),reader);
 assert.equal(await page.locator('#onlineRoster .state-novel small').textContent(),'読書中');
 assert.deepEqual(errors,[]);
 console.log('Novel transfer, reader, status change and live roster passed');
}finally{await browser.close()}
