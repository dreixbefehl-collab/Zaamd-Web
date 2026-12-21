// Actual staged online UI + authenticated dispatcher, simulated completed match.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright-core';
import {battleRoyalRequest} from './api.mjs';
import {cpuRunKey} from './cpu-service.mjs';
import {withRewardNotice} from '../rear-line-presence.mjs';
const root=resolve('/tmp/br-staged'),origin='http://br-golden.invalid';
const time=Date.parse('2026-12-21T22:59:00+09:00');
const data=new Map([['players',[{id:'a',name:'Alice',chips:100},{id:'b',name:'Bob',chips:20}]]]);
const tx={get:async k=>structuredClone(data.get(k)),put:async(k,v)=>data.set(k,structuredClone(v)),delete:async k=>data.delete(k)};
let serial=0,at=time,actor='a',ackCount=0;
const call=async(action,input)=>battleRoyalRequest(tx,'players',await tx.get('players'),{id:actor},{action,input},at,{random:()=>.4,newId:()=> 'm'+ ++serial,christmasEvent:true});
await call('cpu',{mode:'start',draft:{machine:'将',pilot:'bull',counts:[3,3,3],formCounts:[3,3,3]}});
const run=await tx.get(cpuRunKey('a'));run.match.state.battle.winner='a';run.match.state.window=null;await tx.put(cpuRunKey('a'),run);
at+=120000;await call('cpu',{mode:'read'});await call('cpu',{mode:'end'});assert.equal(data.get('players')[0].chips,107);
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 const context=await browser.newContext({viewport:{width:384,height:740},isMobile:true,hasTouch:true});
 await context.route('**/*',async r=>{
  const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();
  if(u.pathname==='/battleroyal-api'){const q=r.request().postDataJSON();if(q.action==='golden')ackCount++;const result=await call(q.action,q.input);return r.fulfill({status:result.status,json:result.body});}
  const path=resolve(root,'.'+u.pathname);if(!path.startsWith(root+'/'))return r.abort();
  try{const bytes=await readFile(path);if(u.pathname==='/online.html')return r.fulfill({contentType:'text/html',headers:{'Content-Security-Policy':"default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; media-src 'self'; base-uri 'none'"},body:withRewardNotice(bytes.toString())});
   return r.fulfill({contentType:{'.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg'}[extname(path)]||'application/octet-stream',body:bytes});
  }catch{return r.abort()}
 });
 const page=await context.newPage();
 await page.goto(origin+'/online.html');
 const notice=page.locator('.rear-golden-notice');
 await notice.waitFor({state:'visible'});assert.match(await notice.innerText(),/12月21日分/);assert.equal(await page.locator('#wallet').innerText(),'107 CHIP');
 assert.ok(await page.locator('[data-golden-spark] .rear-like-spark').count()>0);
 // No tap: reopening must recover from server record, not session storage.
 await page.reload();await notice.waitFor({state:'visible'});assert.equal(ackCount,0);
 await notice.tap();await page.waitForFunction(()=>!document.querySelector('.rear-golden-notice'));
 await page.waitForTimeout(300);assert.equal(ackCount,1);assert.deepEqual(data.get('players')[0].christmasFumblezNoticeDays2026,['2026-12-21']);
 await page.reload();await page.waitForFunction(()=>document.querySelector('#wallet').textContent==='107 CHIP');await page.waitForTimeout(600);assert.equal(await notice.count(),0);
 actor='b';await page.reload();await page.waitForFunction(()=>document.querySelector('#wallet').textContent==='20 CHIP');await page.waitForTimeout(600);assert.equal(await notice.count(),0);
 assert.equal(data.get('players')[0].chips,107);assert.equal(data.get('players')[1].chips,20);
}finally{await browser.close()}
console.log('Staged online UI recovers earned receipt after CPU end/reload, acknowledges on tap and preserves both balances');
