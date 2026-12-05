import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright-core';
const raw=readFileSync('mission02.html','utf8');
const anchor="if(progressRead('training')&&progressRead('mission01'))intro();else location.replace('index.html#training');})();";
assert.equal(raw.split(anchor).length,2);
// Test-only fixture invokes the real result handler without waiting for a full battle.
const html=raw.replace(anchor,()=> "window.retryTest={finish,state:()=>({phase,turn,round,stock:stock.white,cells:structuredClone(cells)})};"+anchor);
const key='zaamd-web.mission02.retry-hint.v1';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 const context=await browser.newContext({viewport:{width:360,height:800},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(12000);
 await page.route('**/*',r=>{const u=new URL(r.request().url());if(u.pathname==='/battle-effects.js')return r.fulfill({contentType:'application/javascript',body:readFileSync('battle-effects.js','utf8')});if(u.pathname==='/mission02.html')return r.fulfill({contentType:'text/html; charset=utf-8',body:html});return r.abort()});
 await page.addInitScript(()=>{localStorage.setItem('zaamd-web.progress.v1.training','1');localStorage.setItem('zaamd-web.progress.v1.mission01','1')});
 const hint=page.locator('#mission02RetryHint'),story=page.locator('.mission-story:not(#mission02RetryHint) button');
 async function start(){await page.locator('#introSound').click();await page.locator('#introRead').click();await page.locator('#missionStart').click()}
 async function opening(){for(let i=0;i<9;i++)await story.click()}
 async function play(){await page.waitForFunction(()=>window.retryTest.state().phase==='play');assert.equal((await page.evaluate(()=>window.retryTest.state())).round,1)}
 async function checkHint(){
  await hint.waitFor();
  assert.deepEqual(await hint.locator('li').allTextContents(),['将をタップして、行動範囲を確認しよう！','将の行動範囲に入らず、周囲の兵を撃破しよう！','将が自陣に攻め込んだら、兵投入で追い詰めよう！']);
  assert.equal(await page.evaluate(()=>window.retryTest.state().phase),'story');
  assert.ok(await hint.evaluate(el=>{const b=el.getBoundingClientRect();return b.left>=0&&b.right<=innerWidth+1&&b.top>=0&&b.bottom<=innerHeight+1}));
  await hint.getByRole('button',{name:'OK',exact:true}).click();await play();assert.equal(await hint.count(),0);
 }
 await page.goto('https://mission02.invalid/mission02.html');await start();await opening();await play();assert.equal(await hint.count(),0);
 const first=await page.evaluate(()=>window.retryTest.state());
 await page.evaluate(()=>window.retryTest.finish('black','検証用敗北'));assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),'1');assert.equal(await hint.count(),0);
 await page.getByRole('button',{name:'もう一度挑戦',exact:true}).click();await opening();await checkHint();
 assert.deepEqual(await page.evaluate(()=>window.retryTest.state()),first);
 // Returning later still offers the hint, without changing clear data.
 await page.reload();await start();await opening();await checkHint();
 await page.evaluate(()=>window.retryTest.finish('white','検証用クリア'));assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null);assert.equal(await page.evaluate(()=>localStorage.getItem('zaamd-web.progress.v1.mission02')),'1');
 await page.getByRole('button',{name:'もう一度挑戦',exact:true}).click();await opening();await play();assert.equal(await hint.count(),0);
 assert.deepEqual(errors,[]);
 console.log('MISSION 02: first attempt unchanged, retry hint after loss and reload, dismiss and clear reset passed on mobile');
}finally{await browser.close()}
