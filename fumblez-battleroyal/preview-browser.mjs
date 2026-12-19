// Real Chromium, real uploaded card archive, isolated local preview.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join,resolve,extname} from 'node:path';
import {chromium} from 'playwright-core';
const root=resolve(process.env.BR_PREVIEW_ROOT||'fumblez-battleroyal');
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.mjs':'text/javascript','.json':'application/json','.zip':'application/zip','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
const server=createServer(async(req,res)=>{
 try{
  const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(!path.startsWith(root+'/')){res.writeHead(403).end();return;}
  const data=await readFile(path);res.writeHead(200,{'Content-Type':types[extname(path)]??'application/octet-stream'}).end(data);
 }catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,headless:true,args:['--no-sandbox']});
 for(const width of [320,384,430]){
  const context=await browser.newContext({viewport:{width,height:740},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const page=await context.newPage(),errors=[],requests=[];
  page.on('request',r=>requests.push(new URL(r.url()).pathname));
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port+'/preview.html');
  await page.waitForFunction(()=>document.querySelector('#assetStatus').textContent.includes('28枚'));
  await page.waitForFunction(()=>['machineArt','pilotArt'].every(id=>document.getElementById(id).naturalWidth>0));
  const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow at '+width);
  await fits();
  assert.equal(await page.locator('header .br-bgm-toggle').innerText(),'BGM ON');
  await page.locator('header .br-bgm-toggle').tap();assert.equal(await page.locator('header .br-bgm-toggle').innerText(),'BGM OFF');
  await page.locator('#openGuide').tap();
  const guide=page.locator('#guide'),next=async()=>{await guide.getByRole('button',{name:'次へ',exact:true}).tap();await fits();assert.equal(await page.locator('#setup').isVisible(),false);};
  assert.equal(await page.locator('#setup').isVisible(),false);
  await page.waitForFunction(()=>[...document.querySelectorAll('#guide .guide-card')].length===2&&[...document.querySelectorAll('#guide .guide-card')].every(i=>i.naturalWidth>0));
  await fits();
  await next();
  await guide.getByRole('button',{name:'1',exact:true}).tap();
  assert.equal(await guide.getByRole('button',{name:'次へ',exact:true}).isDisabled(),true);
  await guide.getByRole('button',{name:'2',exact:true}).tap();await next();
  await guide.getByRole('button',{name:'相手',exact:true}).tap();await next();
  await guide.getByRole('button',{name:'100',exact:true}).tap();await next();
  await guide.getByRole('button',{name:'100',exact:true}).tap();await next();
  await guide.locator('.guide-options button').first().tap();await next();
  await next();
  await guide.getByRole('button',{name:'1',exact:true}).tap();await next();
  await guide.getByRole('button',{name:'編成へ',exact:true}).tap();
  assert.equal(await guide.isVisible(),false);
  assert.equal(await page.locator('#setup').isVisible(),true);
  await page.locator('#machinePicker').tap();await page.locator('.br-picker-card[data-card-id="騎"]').tap();await page.locator('.br-card-picker').getByRole('button',{name:'このカードを選ぶ'}).tap();assert.equal(await page.locator('#machine').inputValue(),'騎');
  await page.locator('#pilotPicker').tap();await page.locator('.br-picker-card[data-card-id="bull-master"]').tap();await page.locator('.br-card-picker').getByRole('button',{name:'このカードを選ぶ'}).tap();assert.equal(await page.locator('#pilot').inputValue(),'bull-master');
  assert.equal(await page.locator('#formSettings').isVisible(),true);
  await page.locator('#alloc input').first().fill('0');
  await page.locator('#start').tap();
  assert.match(await page.locator('#setupError').innerText(),/合計9/);
  await page.locator('#alloc input').first().fill('3');
  await page.locator('#start').tap();
  await page.locator('#game').waitFor({state:'visible'});
  assert.equal(await page.locator('#ring .fighter').count(),2);
  await page.waitForFunction(()=>[...document.querySelectorAll('#ring img')].every(i=>i.naturalWidth>0));
  await fits();
  await page.locator('#pause').tap();
  await page.locator('#resume').waitFor({state:'visible'});
  await page.reload();
  await page.locator('#resume').waitFor({state:'visible'});
  await page.locator('#resume').tap();
  await page.locator('#game').waitFor({state:'visible'});
  assert.equal(await page.locator('#ring .fighter').count(),2);
  assert.match(await page.locator('#run').innerText(),/2人戦/);
  await fits();
  assert.deepEqual(errors,[]);
  if(process.env.BR_PREVIEW_ROOT){assert.ok(requests.some(x=>x.startsWith('/cards/')));assert.ok(!requests.includes('/battleroyal-cards.zip'));assert.equal(await page.evaluate(async()=>{const data=await fetch('./asset-index.json').then(r=>r.json());return (await Promise.all(data.files.map(async name=>{const img=new Image();img.src='./cards/'+data.paths[name];await img.decode();return img.naturalWidth>0;}))).filter(Boolean).length;}),28);}
  if(process.env.BR_PREVIEW_ROOT){
   await page.goto('http://127.0.0.1:'+server.address().port+'/practice.html');
   await page.waitForFunction(()=>!document.querySelector('#practiceStart').disabled);
   await page.waitForFunction(()=>[...document.querySelectorAll('#practiceCards img')].every(i=>i.naturalWidth>0));
   await page.locator('#practiceStart').tap();
   await page.waitForFunction(()=>document.querySelector('#clock').textContent==='時間制限なし',{},{timeout:30000});
   assert.equal(await page.locator('#ring .br-turn-machine').count(),1);
   await page.waitForTimeout(3300);
   assert.equal(await page.locator('#clock').innerText(),'時間制限なし');
   await page.locator('#choices button').first().tap();
   await page.waitForFunction(()=>document.querySelector('#clock').textContent!=='時間制限なし');
   await page.locator('#pause').tap();
   assert.equal(await page.locator('#practiceIntro').isVisible(),true);
   assert.deepEqual(errors,[]);
  }
  await context.close();
  console.log('BattleRoyal mobile preview '+width+'px: 28 assets, 9 guide lessons, invalid allocation, battle, pause/reload/resume, no overflow or page error passed.');
 }
}finally{await browser?.close();await new Promise(r=>server.close(r));}
