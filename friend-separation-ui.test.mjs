import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {testPage} from './friend-test-page.mjs';
import {transition} from './friend-room.mjs';
import {matchTransition} from './friend-match.mjs';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:384,height:800},isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const rooms={},queue=[],budget={total:0,creates:0,joins:0};
 let next=0;
 const code=()=>String(200000+(++next));
 const token=()=>String(++next).padStart(64,'0');
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());
  if(url.origin!=='https://match-ui.invalid')return route.abort();
  if(url.pathname==='/test')return route.fulfill({contentType:'text/html; charset=utf-8',body:testPage});
  if(url.pathname.startsWith('/test-api/')){
   const a=url.pathname.slice(10),input=req.postDataJSON(),now=Date.now();
   const v=['match','cancelMatch'].includes(a)?matchTransition(rooms,queue,a,input,now,budget,code,token):transition(rooms,a,input,now,code,token);
   return route.fulfill({status:v.status,contentType:'application/json',body:JSON.stringify(v.body)});
  }
  return route.abort();
 });
 // FRIEND uses a Japanese password and retains its existing internal session key.
 await page.goto('https://match-ui.invalid/test');
 assert.equal(await page.locator('h1').innerText(),'FRIEND');
 assert.equal(await page.locator('#onlineActions').isVisible(),false);
 assert.equal(await page.locator('#friendActions').isVisible(),true);
 assert.equal(await page.locator('#create').isVisible(),true);
 await page.locator('#joinCode').fill('猫');await page.locator('#create').click();
 await page.locator('#code').waitFor({state:'visible'});
 const friendCode=await page.locator('#code').innerText();
 assert.equal(friendCode,'猫');
 const internalCode=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('zaamd-friend-session')).code);assert.match(internalCode,/^\d{6}$/);
 // ONLINE has no code entry, and does not restore FRIEND session.
 await page.goto('https://match-ui.invalid/test?online=1&legacy=1');
 assert.equal(await page.locator('h1').innerText(),'ONLINE');
 assert.equal(await page.title(),'Z_Armed ONLINE β版');
 assert.equal(await page.locator('#friendActions').isVisible(),false);
 assert.equal(await page.locator('#onlineActions').isVisible(),true);
 assert.equal(await page.locator('#room').isVisible(),false);
 assert.equal(await page.locator('#autoMatch').isVisible(),true);
 assert.equal(await page.locator('#create').isVisible(),false);
 assert.equal(await page.locator('#joinCode').isVisible(),false);
 await page.locator('#autoMatch').click();
 await page.locator('#matchPanel').waitFor({state:'visible'});
 assert.ok(await page.evaluate(()=>!!sessionStorage.getItem('zaamd-match-session')));
 await page.locator('#cancelMatch').click();
 await page.waitForFunction(()=>document.getElementById('matchPanel').hidden);
 assert.equal(await page.evaluate(()=>sessionStorage.getItem('zaamd-match-session')),null);
 // Coming back to FRIEND restores its own room; never cross-join ONLINE.
 await page.goto('https://match-ui.invalid/test');
 await page.locator('#room').waitFor({state:'visible'});
 assert.equal(await page.locator('#code').innerText(),friendCode);
 assert.equal(await page.locator('#friendActions').getAttribute('hidden'),null);
 assert.equal(await page.locator('#onlineActions').getAttribute('hidden'),'');
 await page.locator('#leave').click();
 await page.waitForFunction(()=>document.getElementById('lobby').hidden===false);
 assert.equal(await page.locator('#friendActions').isVisible(),true);
 assert.equal(await page.locator('#onlineActions').isVisible(),false);
 assert.deepEqual(errors,[]);
 console.log('FRIEND vs ONLINE: distinct controls, distinct session storage, preserved friend room, and cancel passed in mobile browser.');
}finally{await browser.close();}
