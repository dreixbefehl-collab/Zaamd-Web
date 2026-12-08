import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {testPage} from './friend-test-page.mjs';
import {withScreenSettings} from './screen-settings.mjs';
import {newBattle,legal} from './friend-battle.mjs';
import {transition} from './friend-room.mjs';
import {makeGamerPreviewPage} from './friend-gamer-preview-page.mjs';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
const errors=[];
try{
 for(const [mode,width,height] of [['online',360,740],['challenge',393,780],['online',320,640],['challenge',360,740],['friend',320,640],['friend',360,740],['friend',393,780],['online',320,520],['challenge',360,560],['friend',320,520],['online',600,520],['friend',320,780]]){
  const now=Date.now(),code='123456',host='a'.repeat(64),guest='b'.repeat(64),board=Array(35).fill(null);
  for(const [i,k,side] of [[27,'knight','white'],[26,'soldier','white'],[30,'core_2','white'],[7,'king','black'],[6,'soldier','black'],[0,'core_2','black']])board[i]={k,side};
  const rooms={[code]:{host,guest,hostReady:true,guestReady:true,expiresAt:now+3600000,game:{phase:'battle',round:1,hands:{},units:{host:'KNIGHT',guest:'KING'},white:'host',board,battle:newBattle(board,{white:'KNIGHT',black:'KING'},now)}}};
  const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true});
  await context.addInitScript(({code,host,mode})=>sessionStorage.setItem(mode==='online'?'zaamd-online-session':mode==='challenge'?'zaamd-rear-battle-session':'zaamd-friend-session',JSON.stringify({code,token:host,seat:'host'})),{code,host,mode});
  await context.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.origin==='https://pvp-ui.test'&&url.pathname==='/test')return route.fulfill({contentType:'text/html; charset=utf-8',body:withScreenSettings(testPage)});
   if(url.origin==='https://pvp-ui.test'&&url.pathname.startsWith('/test-api/')){
    const r=transition(rooms,url.pathname.slice(10),route.request().postDataJSON(),Date.now());
    return route.fulfill({status:r.status,contentType:'application/json',body:JSON.stringify({...r.body,watch:{count:2}})});
   }
   return route.abort();
  });
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.goto('https://pvp-ui.test/test'+(mode==='friend'?'':'?'+mode+'=1'));await page.locator('#pboard button').nth(34).waitFor();
  assert.equal(await page.locator('main.pvp-compact.in-battle').count(),1);
  assert.equal(await page.locator('#pboard button').count(),35);
  assert.equal(await page.locator('.battle-hud .hud-card').count(),9);
  const initialBoardWidth=await page.locator('#pboard').evaluate(el=>el.getBoundingClientRect().width);
  await page.locator('#pboard button').nth(27).click();
  const metrics=await page.evaluate(()=>{const b=document.querySelector('#pboard').getBoundingClientRect(),a=document.querySelector('#battle-actions').getBoundingClientRect();const f=document.querySelector('main').getBoundingClientRect();return {frameWidth:f.width,frameHeight:f.height,frameLeft:f.left,top:b.top,bottom:b.bottom,width:b.width,actionTop:a.top,actionBottom:a.bottom,columns:getComputedStyle(document.querySelector('#battle-actions')).gridTemplateColumns.split(' ').length,scroll:scrollY,height:innerHeight}});
  console.log(mode,width,height,metrics);
  assert.equal(metrics.columns,3);assert.ok(metrics.top>=0&&metrics.bottom<=metrics.height,'board fits viewport');
  assert.ok(metrics.actionTop>=metrics.bottom-1&&metrics.actionBottom<=metrics.height+1,'commands fit below board');
  const frame=Math.min(width,height/2,480);assert.ok(Math.abs(metrics.frameWidth-frame)<=2,'contain frame fits limiting axis');assert.ok(Math.abs(metrics.frameLeft-(width-frame)/2)<=2,'unused area is centered');assert.ok(metrics.frameHeight<=height+2,'entire frame fits viewport');assert.ok(metrics.width>=frame*286/360-2);assert.ok(metrics.scroll<=1,'selection does not require scrolling');
  if(mode==='online'&&width===360&&height===740){
   const url=page.url(),revision=rooms[code].game.battle.revision;
   await page.locator('#zaamdScreenOpen').click();
   await page.locator('#zaamdScreenTop').focus();for(let i=0;i<4;i++)await page.keyboard.press('ArrowRight');
   await page.locator('#zaamdScreenBottom').focus();for(let i=0;i<8;i++)await page.keyboard.press('ArrowRight');
   assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('zaamd-web.screen.v1'))),{top:20,bottom:40});
   await page.locator('#zaamdScreenDone').click();
   assert.equal(page.url(),url);assert.equal(rooms[code].game.battle.revision,revision);
   await page.locator('#zaamdScreenOpen').click();await page.locator('#zaamdScreenReset').click();await page.locator('#zaamdScreenDone').click();
   assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('zaamd-web.screen.v1'))),{top:0,bottom:0});
  }
  const button=page.getByRole('button',{name:'変形 2式',exact:true});assert.ok(await button.isVisible());await button.click();
  await page.waitForFunction(()=>document.querySelector('.turn-banner')?.textContent==='相手の手番');
  assert.equal(rooms[code].game.battle.cells[27].at(-1).form,2);
  const afterBoardWidth=await page.locator('#pboard').evaluate(el=>el.getBoundingClientRect().width);
  assert.ok(Math.abs(initialBoardWidth-metrics.width)<1&&Math.abs(initialBoardWidth-afterBoardWidth)<1,JSON.stringify({mode,width,height,initialBoardWidth,selected:metrics.width,afterBoardWidth}));
  console.log('PVP board width audit',mode,width,height,initialBoardWidth,metrics.width,afterBoardWidth);
  await context.close();
 }
 assert.doesNotThrow(()=>makeGamerPreviewPage({rewards:true,levels:true}));
 assert.deepEqual(errors,[]);
 console.log('ONLINE, REAR LINE and FRIEND compact mobile layout and actual legal action verified');
}finally{await browser.close()}
