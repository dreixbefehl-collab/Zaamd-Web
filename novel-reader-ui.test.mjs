import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {chromium} from 'playwright-core';
import {novelEpisodes} from './novel-catalog.mjs';
const root=resolve('novel-preview'),mime={'.html':'text/html','.mjs':'text/javascript','.jpg':'image/jpeg','.webp':'image/webp'};
const server=createServer(async(req,res)=>{try{const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!path.startsWith(root+sep))throw Error('path');const data=await readFile(path);res.writeHead(200,{'Content-Type':mime[extname(path)]??'application/octet-stream'});res.end(data)}catch{res.writeHead(404);res.end()}});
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
 await page.locator('#novelPage').click();assert.equal(await page.locator('#novelPage').getAttribute('aria-pressed'),'true');await page.locator('#novelPage').click();
 await page.locator('#novelNext').click();await page.locator('#novelPage').waitFor({state:'visible'});assert.equal(await page.locator('#novelPosition').textContent(),'1 / 8');
 for(let i=1;i<8;i++){await page.locator('#novelNext').click();await page.locator('#novelPage').waitFor({state:'visible'})}
 await page.locator('#novelNext').click();await page.locator('#novelPage').waitFor({state:'visible'});assert.match(await page.locator('#novelTitle').textContent(),/逆転、安堵/);assert.equal(await page.locator('#novelPosition').textContent(),'表紙');
 await page.locator('#novelPrev').click();await page.locator('#novelPage').waitFor({state:'visible'});assert.equal(await page.locator('#novelPosition').textContent(),'8 / 8');
 await page.reload();assert.equal(await page.locator('#novelGuide').evaluate(e=>e.open),false);await page.locator('#continueNovel').click();await page.locator('#novelPage').waitFor({state:'visible'});assert.equal(await page.locator('#novelPosition').textContent(),'8 / 8');
 await page.locator('#novelBack').click();await page.locator('.episode').last().click();await page.locator('#novelPage').waitFor({state:'visible'});assert.match(await page.locator('#novelTitle').textContent(),/夢の終わり/);
 const decoded=await page.evaluate(async paths=>{let count=0;for(const src of paths){const image=new Image();image.src=src;await image.decode();if(!image.naturalWidth||!image.naturalHeight)throw Error(src);count++}return count},novelEpisodes.flatMap(e=>e.pages));assert.equal(decoded,278);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 console.log('Mobile Chrome: 12 episodes, all 278 real images decoded, page and episode navigation, zoom, guide, saved position, no external calls passed');
}finally{await browser?.close();server.close()}
