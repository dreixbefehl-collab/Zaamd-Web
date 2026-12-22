import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright-core';
const root=resolve('/tmp/four-staged'),origin='http://four-candidate.invalid';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 await mkdir('/tmp/four-screens',{recursive:true});
 for(const viewport of [{width:320,height:568},{width:384,height:740},{width:740,height:384}]){
  const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  await context.route('**/*',async route=>{
   const url=new URL(route.request().url()),file=resolve(root,'.'+url.pathname);
   if(url.origin!==origin||!file.startsWith(root+'/'))return route.abort();
   try{return route.fulfill({contentType:{'.html':'text/html','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg'}[extname(file)]||'application/octet-stream',body:await readFile(file)});}catch{return route.abort();}
  });
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'/fumblez-four-unit/index.html');
  await page.waitForFunction(()=>!document.getElementById('start').disabled);
  assert.equal(await page.locator('.editor-slot').count(),4);
  await page.locator('[data-kind="pilot"][data-slot="0"]').tap();
  assert.equal(await page.locator('#choices button').count(),17);
  await page.waitForFunction(()=>[...document.querySelectorAll('#choices img')].every(i=>i.complete&&i.naturalWidth));
  await page.locator('#choices [data-card="bull"]').tap();
  await page.locator('[data-kind="machine"][data-slot="0"]').tap();
  assert.equal(await page.locator('#choices button').count(),9);
  await page.locator('#choices [data-card="knight"]').tap();
  await page.reload();await page.waitForFunction(()=>!document.getElementById('start').disabled);
  assert.equal(await page.locator('[data-kind="pilot"][data-slot="0"] img').getAttribute('alt'),'ブル・キル');
  await page.screenshot({path:'/tmp/four-screens/editor-'+viewport.width+'.png',fullPage:true});
  await page.locator('#start').tap();
  await page.waitForFunction(()=>document.querySelector('.four-status')?.textContent?.match(/WIN|DRAW/));
  assert.equal(await page.locator('.four-unit').count(),8);
  await page.waitForFunction(()=>[...document.querySelectorAll('#board img')].every(i=>i.complete&&i.naturalWidth));
  const layout=await page.locator('#board').evaluate(b=>{
   const row=side=>[...b.querySelectorAll('.four-'+side+' .four-unit')].map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}});
   return {white:row('white'),black:row('black'),width:document.documentElement.scrollWidth,viewport:innerWidth,height:document.documentElement.scrollHeight,screen:innerHeight};
  });
  assert.ok(layout.width<=layout.viewport+1,JSON.stringify(layout));
  assert.ok(layout.white.every((w,i)=>Math.abs(w.y-layout.black[i].y)<2&&w.x>layout.black[i].x),JSON.stringify(layout));
  assert.ok(layout.height<=layout.screen+2,JSON.stringify(layout));
  await page.screenshot({path:'/tmp/four-screens/battle-'+viewport.width+'.png'});
  // Explicitly exercise the transplanted real DOM effect, even with reduced motion for fast battle simulation.
  await page.emulateMedia({reducedMotion:'no-preference'});
  const fx=await page.evaluate(async()=>{const {showAttackFx,clearAttackFx,attackPresentation}=await import('/fumblez-four-unit/attack-fx.mjs');const board=document.querySelector('#board'),source=board.querySelector('.four-white .four-unit'),target=board.querySelector('.four-black .four-unit');const v=attackPresentation({type:'attack',from:'white:0',to:'black:0',diceCount:3,attack:400,df:100},{machine:'knight',form:1});showAttackFx(board,v,source,target);const layer=board.querySelector('.br-attack-fx'),result={style:layer?.dataset.effect,ray:!!layer?.querySelector('.br-beam-ray'),waves:!!layer?.querySelector('.br-beam-waves'),animation:getComputedStyle(layer.querySelector('.br-beam-ray')).animationName};clearAttackFx(board);return {...result,cleared:!board.querySelector('.br-attack-fx')};});
  assert.deepEqual(fx,{style:'beam-blue-heavy',ray:true,waves:true,animation:'br-finisher-fire',cleared:true});
  await page.locator('#back').tap();assert.equal(await page.locator('#editor').isVisible(),true);
  assert.deepEqual(errors,[]);
  await context.close();
 }
}finally{await browser.close();}
