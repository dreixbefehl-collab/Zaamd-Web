import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {createCpuSession} from './friend-cpu.mjs';
import {newBattle} from './friend-battle.mjs';
import {cpuEngineSource} from './friend-cpu-engine.mjs';
import {testPage} from './friend-test-page.mjs';
import {makeGamerPreviewPage} from './friend-gamer-preview-page.mjs';
const E=Function('return '+cpuEngineSource)();
for(const difficulty of ['NORMAL','HARD','GAMER'])for(const playerUnit of ['KING','KNIGHT','EMPEROR'])for(const cpuUnit of ['KING','KNIGHT','EMPEROR'])for(const side of ['white','black']){
 const cpu=createCpuSession(E,()=>0,0,difficulty),v=cpu.configure({playerUnit,cpuUnit,side},0),g=v.body.game;
 assert.equal(g.units.host,playerUnit);assert.equal(g.units.guest,cpuUnit);assert.equal(g.white,side==='white'?'host':'guest');assert.equal(g.phase,'placement');
}
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 const p=await browser.newPage({viewport:{width:360,height:800},isMobile:true,hasTouch:true}),errors=[],tickets=[],claims=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',async r=>{
  const url=new URL(r.request().url());
  if(url.origin!=='https://setup.invalid')return r.abort();
  if(url.pathname==='/parent')return r.fulfill({contentType:'text/html',body:'<iframe src="/practice?reward=1"></iframe>'});
  if(url.pathname==='/practice')return r.fulfill({contentType:'text/html',body:makeGamerPreviewPage({rewards:true})});
  if(url.pathname==='/account-api/profile')return r.fulfill({json:{levelProgress:{gamer:2,gamerUnits:{KING:2,KNIGHT:0,EMPEROR:0}},progressOwner:'a'.repeat(32)}});
  if(url.pathname==='/account-api/cpuTicket'){const t=r.request().postDataJSON();tickets.push(t);return r.fulfill({json:{ticket:{id:'a'.repeat(32),version:3,seed:123,difficulty:t.difficulty,level:t.level,cpuUnit:t.cpuUnit,cleared:2,expiresAt:Date.now()+3600000}}})}
  if(url.pathname==='/account-api/cpuClear'){claims.push(r.request().postDataJSON());return r.fulfill({json:{receipt:{awarded:5,chips:5}}})}
  return r.abort();
 });
 await p.goto('https://setup.invalid/parent');
 const frame=p.frames().find(f=>f.url().includes('/practice?'));await frame.locator('#cpuSetup').waitFor();
 assert.equal(tickets.length,0);
 for(const [key,value] of [['difficulty','NORMAL'],['difficulty','GAMER'],['playerUnit','KNIGHT'],['cpuUnit','KING'],['side','black']]){
  const b=frame.locator('[data-cpu-group='+key+'][data-value='+value+']');await b.click();assert.equal(await b.getAttribute('aria-pressed'),'true');
  assert.equal(await frame.locator('[data-cpu-group='+key+'][aria-pressed=true]').count(),1);
 }
 assert.equal(tickets.length,0);
 assert.equal(await frame.locator('#cpuSetup button').count(),17);
 await frame.locator('#gamerLevelButtons [data-level="1"]').click();assert.equal(await frame.locator('#gamerLevelButtons [data-level="4"]').isDisabled(),true);
 assert.equal(await frame.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await frame.locator('#cpuStart').click();await frame.waitForFunction(()=>!starting&&!busy&&game?.phase==='placement'&&game.placing==='black');
 assert.deepEqual(tickets,[{difficulty:'GAMER',level:1,cpuUnit:'KING'}]);assert.equal(await frame.locator('#cpuSetup').isVisible(),false);
 const g=await frame.evaluate(()=>game);assert.equal(g.units.host,'KNIGHT');assert.equal(g.units.guest,'KING');assert.equal(g.white,'guest');
 assert.equal(await frame.getByText('ジャンケン 第1回').count(),0);
 // Real board DOM with mission-style center overlay, no need to wait for a full match.
 const board=Array(35).fill(null);
 for(const [side,slots] of [['white',[[30,'core_2'],[34,'core_2'],[25,'soldier'],[26,'soldier'],[28,'soldier'],[29,'soldier'],[27,'king'],[31,'servant'],[32,'guard'],[33,'fighter']]],['black',[[0,'core_2'],[4,'core_2'],[5,'soldier'],[6,'soldier'],[8,'soldier'],[9,'soldier'],[7,'knight'],[1,'scholar'],[2,'general'],[3,'officer']]]])for(const [i,k] of slots)board[i]={side,k};
 const battle={...newBattle(board,{white:'KING',black:'KNIGHT'},0),info:{},actions:[]};
 const result=await frame.evaluate(battle=>{game.phase='battle';game.battle=battle;renderGame();const b=document.getElementById('pboard');const first={thinking:b.dataset.thinking,content:getComputedStyle(b,'::after').content};game.battle.turn='black';renderGame();return {...first,ownTurn:document.getElementById('pboard').dataset.thinking}},battle);
 assert.equal(result.ownTurn,'0');
 assert.equal(result.thinking,'1');assert.match(result.content,/CPU 思考中/);
 assert.deepEqual(errors,[]);assert.equal(claims.length,0);
 console.log('54 direct settings combinations; mobile setup selection, only one ticket on START, no RPS, exact player/CPU units and black side; mission-style thinking overlay passed');
}finally{await browser.close()}
