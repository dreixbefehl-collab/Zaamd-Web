import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {chromium} from 'playwright-core';
const url=pathToFileURL(resolve('device-download/Zaamd-Mission08-test.html')).href;
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 const ctx=await browser.newContext({viewport:{width:384,height:853},isMobile:true,hasTouch:true});
 const p=await ctx.newPage(),errors=[],unexpected=[];
 p.on('pageerror',e=>errors.push(String(e)));
 await p.route('https://**/*',route=>{
  if(!route.request().url().startsWith('https://dreixbefehl-collab.github.io/Zaamd-Web/')||route.request().method()!=='GET'||!['image','media'].includes(route.request().resourceType()))unexpected.push(route.request().url());
  return route.abort();
 });
 for(const n of [1,2,3,4,5]){
  await p.goto(url);
  await p.locator('a[href="#level='+n+'"]').click();
  assert.match(await p.locator('#deviceLevel').textContent(),new RegExp('CPU Lv\\.'+n));
  await p.locator('#missionStart').click();
  assert.equal(await p.locator('#lcBoard button').count(),35);
  assert.equal(await p.evaluate(()=>window.ZaamdMissionGrowthStatus().level),n);
 }
 assert.deepEqual(errors,[]);
 assert.deepEqual(unexpected,[]);
 console.log('Standalone file: all levels start with 35 squares, no unintended requests or JS errors.');
}finally{await browser.close()}
