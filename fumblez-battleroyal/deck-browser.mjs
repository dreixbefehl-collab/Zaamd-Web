// Actual Chromium, staged card assets, no production writes.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright-core';
const root=resolve(process.env.BR_PREVIEW_ROOT||'/tmp/br-staged');
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.mjs':'text/javascript','.json':'application/json','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg'};
const server=createServer(async(req,res)=>{try{const file=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!file.startsWith(root+'/'))throw Error('path');res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream'}).end(await readFile(file));}catch{if(!res.headersSent)res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox']});
 for(const viewport of [{width:320,height:740},{width:384,height:853},{width:853,height:384}]){
  const ctx=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port+'/deck-preview.html');
  await page.waitForFunction(()=>document.querySelector('#assetStatus')?.textContent.includes('28枚'));
  await page.locator('#deckEdit').tap();
  const dialog=page.locator('.br-deck-editor');
  const pool=dialog.locator('[data-token^="pool:"]'),list=dialog.locator('[data-token^="deck:"]');
  assert.equal(await list.count(),12);
  assert.deepEqual(await pool.evaluateAll(es=>es.map(e=>e.dataset.token.slice(5))),['bull','oath','fan','gil','emperor','cannon','sword','shield','arkin','ray','jake','arts','bull-master','emperor-master','arkin-master','kul-master','inma']);
  await list.first().tap();assert.equal(await list.count(),12);
  await list.first().tap();assert.equal(await list.count(),11);
  const inma=dialog.locator('[data-token="pool:inma"]');
  await inma.tap();assert.match(await dialog.locator('.br-deck-detail').innerText(),/カウント/);
  await inma.tap();assert.equal(await list.count(),12);
  await dialog.getByRole('button',{name:'保存',exact:true}).tap();
  await dialog.waitFor({state:'hidden'});
  await page.reload();
  await page.waitForFunction(()=>document.querySelector('#assetStatus')?.textContent.includes('28枚'));
  await page.locator('#deckEdit').tap();
  assert.ok(await dialog.locator('[data-token^="deck:"]').evaluateAll(es=>es.some(e=>e.textContent.includes('INMA'))));
  await dialog.getByRole('button',{name:'閉じる',exact:true}).tap();
  await page.locator('#start').tap();
  await page.locator('#game').waitFor({state:'visible'});
  await page.waitForFunction(()=>document.querySelectorAll('#ring .br-deck-stack').length===2);
  await page.waitForFunction(()=>[...document.querySelectorAll('#ring img')].every(i=>i.complete&&i.naturalWidth>0));
  assert.equal(await page.locator('#ring .br-deck-count').count(),2);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.waitForFunction(()=>document.querySelector('#game')?.dataset.phase==='draw-turn',{},{timeout:30000});
  await page.locator('#ring .br-deck-draw').waitFor({state:'visible'});
  await page.locator('#pause').tap();
  await page.reload();
  await page.locator('#resume').waitFor({state:'visible'});
  await page.locator('#resume').tap();
  await page.waitForFunction(()=>document.querySelectorAll('#ring .br-deck-stack').length===2);
  assert.deepEqual(errors,[]);
  await ctx.close();console.log('Deck preview '+viewport.width+'x'+viewport.height+': editor, save, reload, stack, draw, resume pass');
 }
}finally{await browser?.close();await new Promise(r=>server.close(r));}
