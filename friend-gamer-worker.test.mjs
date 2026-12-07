import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {newBattle,legal} from './friend-battle.mjs';
import {gamerWorkerSource,gamerSearchSource} from './friend-gamer-worker-source.mjs';
import {createGamerSearchClient} from './friend-gamer-search-client.mjs';
import {gamerSafeFocus} from './friend-cpu-safefocus.mjs';
import * as E from './friend-battle.mjs';
assert.equal(gamerSearchSource,readFileSync('friend-cpu-safefocus.mjs','utf8').replace('export function gamerSafeFocus','function gamerSafeFocus'));
const board=Array(35).fill(null);
for(const [side,slots] of [['white',[[30,'core_2'],[34,'core_2'],[25,'soldier'],[26,'soldier'],[28,'soldier'],[29,'soldier'],[27,'king'],[31,'servant'],[32,'guard'],[33,'fighter']]],['black',[[0,'core_2'],[4,'core_2'],[5,'soldier'],[6,'soldier'],[8,'soldier'],[9,'soldier'],[7,'emperor'],[1,'cannon'],[2,'sword'],[3,'shield']]]])for(const [i,k] of slots)board[i]={side,k};
const root=newBattle(board,{white:'KING',black:'EMPEROR'},0),expected=gamerSafeFocus(E,root);
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:384,height:853},isMobile:true,hasTouch:true}),errors=[],requests=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{
  const path=new URL(route.request().url()).pathname;requests.push(path);
  if(path==='/gamer-search-worker.js')return route.fulfill({contentType:'application/javascript',body:gamerWorkerSource});
  if(path==='/practice')return route.fulfill({contentType:'text/html',headers:{'content-security-policy':"default-src 'none'; script-src 'unsafe-inline'; worker-src 'self'; connect-src 'none'"},body:'<script>const make='+createGamerSearchClient.toString()+';window.client=make();window.ticks=0;setInterval(()=>ticks++,100);</script>'});
  return route.abort();
 });
 await page.goto('https://preview.invalid/practice');
 const result=await page.evaluate(async root=>{const begin=performance.now(),before=ticks;const result=await client.search(root);return {result,ms:performance.now()-begin,ticks:ticks-before}},root);
 assert.deepEqual(result.result,expected);assert.ok(result.ticks>=3,'main page heartbeat should continue');assert.ok(legal(root).some(m=>JSON.stringify(m)===JSON.stringify(result.result.move)));
 const cancelled=await page.evaluate(async root=>{const p=client.search(root).catch(e=>e.message);client.cancel();return p},root);
 assert.equal(cancelled,'search_cancelled');
 const again=await page.evaluate(root=>client.search(root),root);
 assert.deepEqual(again,expected);
 assert.deepEqual(errors,[]);
 assert.ok(requests.every(p=>['/practice','/gamer-search-worker.js','/favicon.ico'].includes(p)));
 console.log(JSON.stringify({test:'browser_worker',ms:result.ms,heartbeatTicks:result.ticks,move:result.result.move,depth:result.result.completedDepth,cancelled,deterministic:true}));
}finally{await browser.close()}
