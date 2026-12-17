import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {withMissionWatchClient} from './rear-line-mission-client.mjs';
const {chromium}=process.env.CHROME_BIN?await import('playwright-core'):await import('playwright');
const raw=readFileSync('mission03.html','utf8'),anchor="if(progressRead('training')&&progressRead('mission01')&&progressRead('mission02'))intro();else location.replace('index.html#training');})();";
assert.equal(raw.split(anchor).length,2);
const html=raw.replace(anchor,()=> "window.hintTest={setup,finish,state:()=>({phase,cells:structuredClone(cells),round,turn}),range:(...args)=>[...m3HintRange(...args)]};"+anchor);
const watchHtml=withMissionWatchClient(raw,'mission03');assert.ok(watchHtml.includes("missionWatchClient.finish(w,why);"));assert.ok(watchHtml.includes('mission03RetryHint'));
const key='zaamd-web.mission03.retry-hints.v1';
const browser=await chromium.launch({headless:true,...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN,args:['--no-sandbox']}:{})});
try{
 const page=await browser.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 const errors=[],images=new Map();page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{const u=new URL(r.request().url());if(u.pathname==='/battle-effects.js')return r.fulfill({contentType:'application/javascript',body:readFileSync('battle-effects.js','utf8')});if(u.pathname==='/mission03.html')return r.fulfill({contentType:'text/html; charset=utf-8',body:html});if(/^\/assets\/pieces\/(white|black)_[a-z0-9_]+\.png$/.test(u.pathname)){if(!images.has(u.pathname))images.set(u.pathname,execFileSync('unzip',['-p','Zaamd_Web_DATABASE_assets.zip',u.pathname.slice(1)]));return r.fulfill({contentType:'image/png',body:images.get(u.pathname)})}return r.abort()});
 await page.addInitScript(()=>{for(const k of ['training','mission01','mission02'])localStorage.setItem('zaamd-web.progress.v1.'+k,'1')});
 const hint=page.locator('#mission03RetryHint'),review=name=>hint.getByRole('button',{name:name+'のヒント',exact:true}),ok=()=>hint.getByRole('button',{name:'OK',exact:true}).click();
 const begin=()=>page.evaluate(()=>window.hintTest.setup());
 const lose=()=>page.evaluate(()=>window.hintTest.finish('black','検証用敗北'));
 const count=()=>page.evaluate(k=>localStorage.getItem(k),key);
 async function verify(topic){await hint.waitFor();assert.equal(await hint.getAttribute('data-topic'),String(topic));await page.waitForFunction(()=>[...document.querySelectorAll('#mission03RetryHint img')].every(i=>i.complete&&i.naturalWidth>0));assert.ok(await hint.locator('.m3-hint-panel').evaluate(el=>{const b=el.getBoundingClientRect();return b.left>=0&&b.right<=innerWidth+1&&b.top>=0&&b.bottom<=innerHeight+1&&el.scrollWidth<=el.clientWidth+1}));}
 await page.goto('https://hint.test/mission03.html');await begin();assert.equal(await hint.count(),0);const initial=await page.evaluate(()=>window.hintTest.state());await lose();await verify(1);assert.equal(await count(),'1');
 const grids=hint.locator('.m3-hint-grid');assert.equal(await grids.count(),2);
 assert.equal(await grids.nth(0).locator('[data-index="6"] img').getAttribute('src'),'assets/pieces/black_officer.png');
 assert.equal(await grids.nth(0).locator('[data-index="17"] img').getAttribute('src'),'assets/pieces/white_fighter.png');
 assert.equal(await grids.nth(0).locator('[data-index="17"]').getAttribute('data-range'),'0');
 assert.equal(await grids.nth(1).locator('[data-index="6"]').getAttribute('data-range'),'0');
 // Each figure must show the complete board and every actual Lv1 square, including the occupied opponent square.
 for(const [n,expected,target] of [[0,[1,10,11,12,15,17],17],[1,[6,8,11,13,21,23],6]]){
  const grid=grids.nth(n);
  assert.deepEqual(await grid.locator('.m3-hint-cell').evaluateAll(c=>c.map(e=>Number(e.dataset.index))),Array.from({length:35},(_,i)=>i));
  assert.deepEqual(await grid.locator('[data-range="0"]').evaluateAll(c=>c.map(e=>Number(e.dataset.index))),expected);
  assert.equal(await grid.locator('[data-clash]').count(),0);
  const targetCell=grid.locator('[data-index="'+target+'"]');
  assert.ok(await targetCell.evaluate(e=>{const overlay=getComputedStyle(e,'::after'),image=getComputedStyle(e.querySelector('img'));return overlay.content!=='none'&&overlay.borderTopColor==='rgb(64, 196, 255)'&&parseFloat(overlay.borderTopWidth)>=2&&Number(overlay.zIndex)>Number(image.zIndex==='auto'?0:image.zIndex)&&overlay.pointerEvents==='none'}));
 }
 assert.equal(await hint.locator('.m3-hint-legend').count(),0);
 for(const viewport of [{width:320,height:520},{width:393,height:780},{width:853,height:384}]){await page.setViewportSize(viewport);await verify(1);assert.equal(await grids.nth(0).locator('[data-range="0"]').count(),6);assert.equal(await grids.nth(1).locator('[data-range="0"]').count(),6)}
 await page.setViewportSize({width:360,height:740});
 assert.equal(await hint.locator('.m3-hint-review button').count(),0);
 await ok();await page.getByRole('button',{name:'もう一度挑戦',exact:true}).click();assert.deepEqual(await page.evaluate(()=>window.hintTest.state()),initial);
 await lose();await verify(2);assert.equal(await count(),'2');assert.equal(await hint.locator('[data-stack="merge"]').count(),1);assert.equal(await grids.nth(0).locator('[data-range]').count(),4);assert.equal(await grids.nth(1).locator('[data-range]').count(),8);await review('拮抗').click();await verify(1);await review('前線合流').click();await verify(2);await ok();
 await page.reload();await begin();await lose();await verify(3);assert.equal(await count(),'3');assert.equal(await grids.nth(0).locator('[data-stack="suppress"]').count(),1);assert.match(await grids.nth(1).locator('[data-index="12"] img').getAttribute('src'),/white_officer/);
 for(const viewport of [{width:320,height:520},{width:393,height:780},{width:853,height:384}]){await page.setViewportSize(viewport);await verify(3)}
 await page.setViewportSize({width:360,height:740});await review('拮抗').click();await verify(1);await review('前線合流').click();await verify(2);await review('鹵獲').click();await verify(3);await ok();
 await page.getByRole('button',{name:'もう一度挑戦',exact:true}).click();await lose();assert.equal(await count(),'3');assert.equal(await hint.count(),0);await page.getByRole('button',{name:'攻略のヒント',exact:true}).click();await verify(3);await ok();await page.getByRole('button',{name:'もう一度挑戦',exact:true}).click();await page.evaluate(()=>window.hintTest.finish('white','検証用クリア'));assert.equal(await hint.count(),0);assert.equal(await count(),'3');assert.equal(await page.evaluate(()=>localStorage.getItem('zaamd-web.progress.v1.mission03')),'1');assert.deepEqual(errors,[]);
 console.log('MISSION 03: three progressive defeat hints, actual piece assets, exact mutual ranges, soldier boost, capture, review, persistence, four viewports and unchanged setup passed');
}finally{await browser.close()}
