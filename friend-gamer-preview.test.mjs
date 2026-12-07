import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {makeGamerPreviewPage} from './friend-gamer-preview-page.mjs';
import {gamerWorkerSource} from './friend-gamer-worker-source.mjs';
import {gamerSafeFocus} from './friend-cpu-safefocus.mjs';
import * as E from './friend-battle.mjs';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:384,height:853},isMobile:true,hasTouch:true}),errors=[],requests=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());requests.push(url.origin+url.pathname);
  if(url.origin!=='https://preview.invalid')return route.abort();
  if(url.pathname==='/gamer-search-worker.js')return route.fulfill({contentType:'application/javascript',body:gamerWorkerSource});
  if(url.pathname==='/practice')return route.fulfill({contentType:'text/html',body:makeGamerPreviewPage({setup:false}),headers:{'content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; worker-src 'self'; connect-src 'none'; img-src https://dreixbefehl-collab.github.io; media-src https://dreixbefehl-collab.github.io"}});
  if(url.pathname==='/parent')return route.fulfill({contentType:'text/html',body:'<iframe id="preview" src="/practice"></iframe><script>window.ticks=0;setInterval(()=>ticks++,100)</script>'});
  return route.abort();
 });
 // Real local game screen, but isolated fixture clock and inert audio.
 await page.addInitScript(()=>{if(location.pathname==='/practice'){const base=Date.now();window.fixtureAt=0;Date.now=()=>base+window.fixtureAt;const native=setInterval;window.setInterval=(fn,ms,...a)=>fn?.name==='cpuTick'?0:native(fn,ms,...a);Math.random=()=>0;}});
 await page.goto('https://preview.invalid/parent');
 const frame=page.frames().find(f=>f.url().endsWith('/practice'));assert.ok(frame);
 await frame.waitForFunction(()=>!starting&&!busy&&game?.phase==='rps');
 const request=async(action,data)=>frame.evaluate(async({action,data})=>{window.fixtureAt+=1;await run(action,data)}, {action,data});
 const step=async(delta=1)=>frame.evaluate(async delta=>{window.fixtureAt+=delta;await cpuTick()},delta);
 await request('hand',{value:'paper',round:1});await step();
 await request('unit',{value:'KING'});await step();await request('side',{value:'white'});
 for(const [index,value] of [[27,'king'],[31,'servant'],[32,'guard'],[33,'fighter']])await request('place',{side:'white',index,value});
 await request('confirm',{side:'white'});await step();
 const battle=await frame.evaluate(()=>game.battle);assert.equal(battle.turn,'white');
 await request('battle',{command:battle.actions.find(a=>a.kind==='move'),revision:battle.revision});
 await step(700);
 const pos=await frame.evaluate(()=>localCpu.gamerPending(cpuAt()+700));assert.ok(pos);
 const expected=gamerSafeFocus(E,pos);
 const before=await page.evaluate(()=>ticks);
 // Start the actual page's asynchronous CPU turn. Move virtual time
 // forward while the Worker is running, and verify CPU clock charges it.
 const pending=step(700);
 await frame.waitForFunction(()=>document.getElementById('cpuLabel').textContent.includes('思考中'));
 await frame.evaluate(()=>{window.fixtureAt+=12000});
 await pending;
 const after=await frame.evaluate(()=>({battle:game.battle,stopped:previewStopped,localDifficulty,at:cpuAt()}));
 assert.equal(after.localDifficulty,'GAMER');assert.equal(after.stopped,false);
 assert.equal(after.battle.revision,pos.revision+1);
 assert.equal(after.battle.turn,'white');
 // The next player's startedAt includes a presentation delay, not CPU time.
 assert.equal(after.battle.clock.black,pos.clock.black-(after.at-pos.startedAt));
 assert.ok(after.battle.startedAt>=after.at);
 assert.ok(after.at-pos.startedAt>=12000);
 assert.deepEqual(Object.fromEntries(Object.keys(expected.move).map(k=>[k,after.battle.lastAction[k]])),expected.move);
 assert.ok((await page.evaluate(()=>ticks))-before>=3);
 assert.equal(await frame.evaluate(()=>!!rewardTicket),false);
 assert.ok(!requests.some(x=>x.includes('/account-api/')||x.includes('/test-api/')));
 console.log(JSON.stringify({test:'actual_practice_preview',revision:after.battle.revision,cpuClock:after.battle.clock.black,parentTicks:(await page.evaluate(()=>ticks))-before,expectedMove:expected.move}));
 // Removing the frame models the parent switching to online opponent.
 await page.evaluate(()=>document.getElementById('preview').remove());
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
