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
  await page.waitForFunction(()=>document.querySelector('#setup')?.dataset.cardAssets==='ready'&&['machineArt','pilotArt'].every(id=>document.getElementById(id)?.naturalWidth>0));
  assert.equal(await page.locator('#assetStatus').count(),0);assert.doesNotMatch(await page.locator('#setup').innerText(),/カード画像\d+枚読み込み完了|カード素材を読み込み中/);
  await page.waitForFunction(()=>['machineArt','pilotArt'].every(id=>document.getElementById(id).naturalWidth>0));
  await page.evaluate(()=>{window.nativePickerClicks=0;document.addEventListener('click',e=>{if(e.target.matches('#machine,#pilot'))window.nativePickerClicks++;},true);});
  for(const k of ['machine','pilot']){
   assert.ok(await page.locator('#'+k).evaluate(e=>e.hidden&&e.labels.length===0&&getComputedStyle(e).display==='none'),'native select cannot be activated by its image');
   await page.locator('#'+k+'Art').tap();await page.locator('.br-card-picker[open]').waitFor({state:'visible'});assert.equal(await page.locator('.br-card-picker[open]').count(),1);
   assert.equal(await page.evaluate(()=>window.nativePickerClicks),0,'no forwarded native select click');
   assert.ok(await page.locator('.br-card-picker[open] .br-picker-card').count()>0);
   await page.locator('.br-card-picker').getByRole('button',{name:'閉じる'}).tap();
  }
  const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow at '+width);
  await fits();
  assert.equal(await page.locator('header .br-bgm-toggle').innerText(),'BGM ON');
  await page.locator('header .br-bgm-toggle').tap();assert.equal(await page.locator('header .br-bgm-toggle').innerText(),'BGM OFF');
  assert.equal(await page.locator('#openGuide').getAttribute('href'),'./practice.html');
  assert.equal(await page.locator('#guide .guide-options').count(),0);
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
   await page.goto('http://127.0.0.1:'+server.address().port+'/preview.html');
   await page.locator('#openGuide').tap();
   await page.waitForURL('**/practice.html');
   await page.waitForFunction(()=>document.querySelectorAll('#practiceCards button').length===2);
   assert.equal(await page.locator('#practiceStart').isDisabled(),true);
   await page.locator('#practiceCards button').first().tap();await page.locator('.br-picker-card[data-card-id="騎"]').tap();
   await page.locator('#practiceCards button').last().tap();await page.locator('.br-picker-card[data-card-id="arkin"]').tap();
   await page.waitForFunction(()=>[...document.querySelectorAll('#practiceCards img')].length===2&&[...document.querySelectorAll('#practiceCards img')].every(i=>i.naturalWidth>0));
   await page.locator('#practiceStart').tap();
   const next=page.locator('#practiceContinue');
   await page.waitForFunction(()=>!document.getElementById('practiceContinue').disabled,{},{timeout:30000});
   const guideBefore=await page.locator('#practiceGuide').boundingBox();
   const you=page.locator('#ring .fighter.me .fighter-profile-name');
   assert.equal(await you.innerText(),'YOU');
   assert.ok(await you.evaluate(e=>parseFloat(getComputedStyle(e).fontSize)>=20));
   assert.ok(await you.evaluate(e=>e.getBoundingClientRect().height<=e.parentElement.getBoundingClientRect().height+1));
   assert.equal(await page.locator('#practiceGuide').evaluate(e=>getComputedStyle(e).borderTopWidth),'2px');
   assert.ok(await page.locator('#practiceGuideText').evaluate(e=>e.scrollHeight<=e.parentElement.clientHeight));
   assert.equal(await page.locator('#ring .fighter.me').evaluate(e=>getComputedStyle(e,'::after').display),'none');
   const phase=await page.locator('#status').innerText();
   await page.waitForTimeout(1500);
   assert.equal(await page.locator('#clock').innerText(),'ガイド中');
   assert.equal(await page.locator('#status').innerText(),phase);
   assert.equal(await page.locator('#ring').evaluate(e=>e.inert),true);
   await next.tap();
   await page.waitForFunction(()=>!document.getElementById('practiceContinue').disabled,{},{timeout:30000});
   const guideAfter=await page.locator('#practiceGuide').boundingBox();
   assert.ok(await page.locator('#ring .fighter').evaluateAll(es=>es.every(e=>getComputedStyle(e).borderTopColor===(e.classList.contains('br-active-turn')?'rgb(116, 211, 151)':'rgb(105, 99, 106)'))));
   assert.ok(Math.abs(guideAfter.y-guideBefore.y)<2,'guide must stay fixed');
   await page.locator('#pause').tap();
   assert.equal(await page.locator('#practiceIntro').isVisible(),true);
   assert.deepEqual(errors,[]);
  }
  await context.close();
  console.log('BattleRoyal mobile preview '+width+'px: 28 assets, live practice fixed guide, pause, next and exit, invalid allocation, battle, pause/reload/resume, no overflow or page error passed.');
 }
}finally{await browser?.close();await new Promise(r=>server.close(r));}
