import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright-core';
import {devicePage,origin,policy} from './mission08-device-page.mjs';
const template=fs.readFileSync('mission08.html','utf8');
const config=JSON.parse(fs.readFileSync('wrangler-mission08-device.jsonc','utf8'));
assert.equal(config.name,'zaamd-mission08-device');
assert.ok(!config.durable_objects&&!config.services&&!config.kv_namespaces&&!config.d1_databases);
assert.match(policy,/connect-src 'none'/);
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 const context=await browser.newContext({viewport:{width:384,height:853},isMobile:true,hasTouch:true});
 const p=await context.newPage(),errors=[],unexpected=[];
 p.on('pageerror',e=>errors.push(String(e)));
 await p.route('**/*',async route=>{
  const u=new URL(route.request().url());
  if(u.origin===origin&&u.pathname==='/')return route.fulfill({contentType:'text/html',headers:{'content-security-policy':policy},body:devicePage(template,u.searchParams.get('level'))});
  if(u.origin==='https://dreixbefehl-collab.github.io'&&u.pathname==='/Zaamd-Web/battle-effects.js')return route.fulfill({contentType:'application/javascript',body:fs.readFileSync('battle-effects.js')});
  if(u.origin==='https://dreixbefehl-collab.github.io'&&u.pathname.startsWith('/Zaamd-Web/')&&route.request().method()==='GET')return route.abort();
  unexpected.push(u.href);return route.abort();
 });
 for(const lv of [1,2,3,4,5]){
  await p.goto(origin+'/?level='+lv);
  assert.equal(await p.locator('#deviceLevel').textContent(),'試験 CPU Lv.'+lv);
  await p.locator('#missionStart').click();
  assert.equal(await p.locator('#lcBoard button').count(),35);
  assert.equal(await p.evaluate(()=>window.ZaamdMissionGrowthStatus().level),lv);
  assert.match(await p.locator('#lcHint').textContent(),new RegExp('CPU Lv\\.'+lv));
 }
 await p.goto(origin+'/');
 assert.equal(await p.locator('#deviceLevel').textContent(),'試験 CPU Lv.5');
 assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
 console.log('Mobile viewport: all five level selectors, start, 35 squares, isolated storage and CSP verified.');
}finally{await browser.close()}
