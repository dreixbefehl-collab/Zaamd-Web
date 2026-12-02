import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
const ctx=await browser.newContext({viewport:{width:360,height:800},isMobile:true,hasTouch:true});
const p=await ctx.newPage();p.setDefaultTimeout(8000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
const pages={'/index.html':readFileSync('index.html','utf8'),'/mission.html':readFileSync('mission.html','utf8'),'/battle-effects.js':readFileSync('battle-effects.js','utf8')};
await p.route('**/*',r=>{const u=new URL(r.request().url());return u.origin==='https://mission.invalid'&&pages[u.pathname]?r.fulfill({contentType:u.pathname.endsWith('.js')?'application/javascript':'text/html; charset=utf-8',body:pages[u.pathname]}):r.abort()});
await p.goto('https://mission.invalid/mission.html');await p.waitForURL('**/index.html#training');await p.locator('#trStart').waitFor();assert.equal(await p.locator('#trMissionHeading').isVisible(),false);assert.equal(await p.locator('[id^=trMission][id$=Locked]').count(),0);assert.equal(await p.locator('#trMissionLink').isVisible(),false);
await p.locator('#trStart').click();
for(let i=0;i<45;i++){
 const step=await p.evaluate(()=>trSteps[trStep]||null);if(!step)break;
 await p.waitForFunction(()=>!trBusy);if(step[1]==null)await p.getByRole('button',{name:'つぎへ',exact:true}).click();
 else{await p.locator('#trBoard button').nth(step[1]).click();if(['格闘','射撃','制圧破壊','攻撃'].includes(step[2]))await p.getByRole('button',{name:step[2]==='攻撃'?'射撃':step[2],exact:true}).click()}
 await p.waitForFunction(()=>!trBusy);
}
assert.equal(await p.locator('#trText').innerText(),'TRAINING CLEAR！');
assert.equal(await p.evaluate(()=>localStorage.getItem('zaamd-web.progress.v1.training')),'1');
await p.getByRole('button',{name:'TRAINING MENU',exact:true}).click();assert.equal(await p.locator('#trBasicState').innerText(),'CLEAR');assert.equal(await p.locator('#trMissionLink').isVisible(),true);
await p.reload();assert.equal(await p.locator('#trMissionLink').isVisible(),true);
await p.locator('#trMissionLink').click();await p.locator('#introSound').click();await p.getByRole('button',{name:'タップして説明を表示'}).click();await p.getByRole('button',{name:'全文表示',exact:true}).click();await p.getByRole('button',{name:'MISSION START',exact:true}).click();
const board=p.locator('#lcBoard button');
for(const [a,b] of [[32,26],[26,20],[20,11],[11,0]]){await board.nth(a).click();await board.nth(b).click();await p.waitForTimeout(2100);await p.waitForFunction(()=>document.querySelector('.lc-result')||document.getElementById('lcStatus').textContent.includes('あなたの手番'))}
assert.ok((await p.getByRole('dialog').innerText()).includes('CLEAR'));
assert.equal(await p.evaluate(()=>localStorage.getItem('zaamd-web.progress.v1.mission01')),'1');
await p.getByRole('link',{name:'TRAINING MENU',exact:true}).click();await p.waitForURL('**/index.html#training');assert.equal(await p.locator('#trMissionState').innerText(),'CLEAR');await p.reload();assert.equal(await p.locator('#trMissionState').innerText(),'CLEAR');
await p.evaluate(()=>{localStorage.clear();sessionStorage.clear()});await p.reload();assert.equal(await p.locator('#trMissionHeading').isVisible(),false);assert.equal(await p.locator('[id^=trMission][id$=Locked]').count(),0);assert.equal(await p.locator('#trMissionLink').isVisible(),false);assert.deepEqual(errors,[]);
console.log('Guest training completion through all actual steps, gate, real 4-turn mission, reload persistence and storage deletion passed');
}finally{await browser.close()}
