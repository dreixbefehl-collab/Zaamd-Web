import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {ownerGoldenPage} from './rear-line-analytics.mjs';
import {withRewardNotice} from './rear-line-presence.mjs';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 for(const already of [true,false]){
  const page=await browser.newPage({viewport:{width:384,height:853},isMobile:true,hasTouch:true});let posts=0;
  await page.route('https://test.invalid/rear-golden-dec21',async r=>{
   if(r.request().method()==='POST'){posts++;await r.fulfill({json:{paid:true,credited:posts===1}});}
   else await r.fulfill({contentType:'text/html',headers:{'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'"},body:withRewardNotice(ownerGoldenPage(already))});
  });
  await page.goto('https://test.invalid/rear-golden-dec21');
  await page.locator('#check').tap();
  await page.locator('.rear-golden-notice').waitFor({state:'visible'});
  assert.match(await page.locator('.rear-golden-notice').innerText(),/5 CHIP 獲得/);
  assert.ok(await page.locator('.rear-like-spark').count()>0);
  await page.locator('.rear-golden-notice').tap();
  await page.locator('.rear-golden-notice').waitFor({state:'detached'});
  await page.locator('#check').tap();
  await page.locator('.rear-golden-notice').waitFor({state:'visible'});
  assert.equal(posts,already?0:1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.close();
 }
}finally{await browser.close()}
console.log('Actual mobile notice and repeated replay passed');
