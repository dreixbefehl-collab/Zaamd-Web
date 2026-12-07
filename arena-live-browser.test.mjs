import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {makeArenaWatchPage} from './arena-live-page.mjs';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
const id='12345678-1234-1234-1234-123456789abc',errors=[];
try{
 for(const [width,height] of [[320,640],[360,740],[393,780]]){
  const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true});
  const cells=Array.from({length:35},()=>[]);cells[0]=[{k:'king',side:'black',lv:1,form:1}];cells[34]=[{k:'knight',side:'white',lv:2,form:2}];
  const snapshot={id,cells,score:{white:1.5,black:1.5},round:1,revision:1,turn:'white',result:null};
  const profiles={black:{name:'BLACK PLAYER',icon:'guest',unit:'KING'},white:{name:'WHITE PLAYER',icon:'guest',unit:'KNIGHT'}},audience=Array.from({length:12},(_,i)=>({name:'VIEWER '+i,icon:'guest',ref:'viewer-'+i}));
  let reads=0,connections=0,wire,cheers=0;const hasPrediction=width!==320,outcome=width===360?'CORRECT':'NO_CONTEST';await context.routeWebSocket('wss://arena.test/arena-socket**',ws=>{connections++;wire=ws;ws.onMessage(m=>{if(m==='nice'){cheers++;ws.send(JSON.stringify({type:'nice',id,seq:cheers,name:'VIEWER 8',sender:'viewer-8',cooldownMs:5000}));ws.send(JSON.stringify({type:'nice-remaining',remaining:2-cheers,cooldownMs:5000}))}});ws.send(JSON.stringify({type:'board',snapshot,profiles,audience,niceRemaining:2,cooldownMs:0,hasPrediction}))});await context.route('**/*',async route=>{
   const url=new URL(route.request().url());if(url.origin==='https://arena.test'&&url.pathname==='/arena-watch')return route.fulfill({contentType:'text/html; charset=utf-8',body:makeArenaWatchPage()});
   if(url.origin==='https://arena.test'&&url.pathname==='/arena-api'){reads++;assert.equal(route.request().postDataJSON().action,'receipt');return route.fulfill({contentType:'application/json',body:JSON.stringify({accepted:true,stake:{amount:5,currency:'CHIP',side:'white'},outcome,credit:{chip:5,expect:outcome==='CORRECT'?5:0}})})}
   return route.abort();
  });
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto('https://arena.test/arena-watch#'+id);
  await page.locator('#watchBoard>div').nth(34).waitFor();
  const info=await page.evaluate(()=>{const b=document.querySelector('#watchBoard').getBoundingClientRect(),black=document.querySelector('#blackProfile').getBoundingClientRect(),white=document.querySelector('#whiteProfile').getBoundingClientRect(),nice=document.querySelector('#arenaNice').getBoundingClientRect(),back=document.querySelector('#watchBack').getBoundingClientRect(),a=document.querySelector('#arenaAudience');return {blackBottom:black.bottom,boardTop:b.top,boardBottom:b.bottom,whiteTop:white.top,niceBottom:nice.bottom,backBottom:back.bottom,height:innerHeight,scroll:a.scrollWidth>a.clientWidth,bodyOverflow:document.documentElement.scrollWidth>innerWidth}});
  console.log(width,height,info);
  assert.ok(info.blackBottom<=info.boardTop&&info.boardBottom<=info.whiteTop);
  assert.ok(info.niceBottom<=info.height&&info.backBottom<=info.height+1);
  assert.equal(info.scroll,true);assert.equal(info.bodyOverflow,false);
  assert.equal(await page.locator('#watchBoard>div').count(),35);
  assert.match(await page.locator('#watchBoard>div').first().locator('img').getAttribute('src'),/black_king\.png$/);
  assert.match(await page.locator('#watchBoard>div').last().locator('img').getAttribute('src'),/white_knight_2\.png$/);
  const before=reads;
  await page.locator('#arenaFlip').click();
  assert.equal(await page.locator('#arenaFlip').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('#watchBoard').evaluate(b=>b.previousElementSibling.id),'whiteProfile');
  assert.equal(await page.locator('#watchBoard').evaluate(b=>b.nextElementSibling.id),'blackProfile');
  assert.equal(await page.locator('#watchBoard').evaluate(b=>getComputedStyle(b).transform),'matrix(-1, 0, 0, -1, 0, 0)');
  await page.locator('#arenaFlip').click();
  assert.equal(await page.locator('#watchBoard').evaluate(b=>b.previousElementSibling.id),'blackProfile');
  assert.equal(await page.locator('#arenaFlip').getAttribute('aria-pressed'),'false');
  assert.equal(reads,before);assert.equal(reads,0);assert.equal(connections,1);
  await page.locator('#arenaNice').click();await page.locator('#arenaNiceOverlay').waitFor();assert.match(await page.locator('#arenaNiceOverlay').textContent(),/By VIEWER 8/);assert.equal(await page.locator('#arenaNiceOverlay').evaluate(e=>getComputedStyle(e).pointerEvents),'none');assert.match(await page.locator('#arenaAudience>div').first().textContent(),/VIEWER 8/);assert.ok(await page.locator('#arenaNice').isDisabled());await page.waitForFunction(()=>document.querySelector('#arenaNice').textContent.includes('残り1回'));assert.equal(cheers,1);await page.locator('#arenaNiceOverlay').waitFor({state:'detached'});assert.ok(await page.locator('#arenaNice').isDisabled());await page.waitForFunction(()=>!document.querySelector('#arenaNice').disabled,{},{timeout:8000});await page.locator('#arenaNice').click();await page.waitForFunction(()=>document.querySelector('#arenaNice').textContent.includes('残り0回'));assert.equal(cheers,2);
  const moved=structuredClone(snapshot);moved.revision=2;moved.round=2;moved.cells[1]=moved.cells[0];moved.cells[0]=[];wire.send(JSON.stringify({type:'board',snapshot:moved}));await page.getByText('TURN 2 ｜ WHITE',{exact:true}).waitFor();assert.equal(await page.locator('#watchBoard>div').first().locator('img').count(),0);assert.match(await page.locator('#watchBoard>div').nth(1).locator('img').getAttribute('src'),/black_king\.png$/);
  assert.match(await page.locator('#blackProfile').textContent(),/BLACK PLAYER/);wire.send(JSON.stringify({type:'audience',audience:audience.slice(0,2)}));await page.waitForFunction(()=>document.querySelector('#arenaCount').textContent==='2');
  wire.send(JSON.stringify({type:'board',snapshot:{...moved,revision:3,result:{winner:'white',reason:'投了'}}}));await page.getByText('WHITE VICTORY ｜ 投了',{exact:true}).waitFor();if(hasPrediction){await page.locator('#arenaResultTitle').getByText(outcome==='CORRECT'?'的中！':'NO CONTEST',{exact:true}).waitFor();assert.equal(reads,1);assert.match(await page.locator('#arenaResultDetail').textContent(),/5 CHIP返還/)}else{assert.equal(reads,0);assert.equal(await page.locator('#arenaResult').isVisible(),false)}
  assert.ok(await page.locator('#arenaNice').isDisabled());await context.close();
 }
 assert.deepEqual(errors,[]);
 console.log('Arena compact observation browser checks passed.');
}finally{await browser.close()}
