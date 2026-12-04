import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {testPage} from './friend-test-page.mjs';
import {matchTransition} from './friend-match.mjs';
import {transition} from './friend-room.mjs';
const b=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 let rooms={},queue=[],budget={total:0,creates:0,joins:0},n=0;
 const createCode=()=>String(100000+n++);
 const createToken=()=>String(++n).padStart(64,'0');
 const errors=[];
 async function make(){
  const p=await b.newPage({viewport:{width:384,height:780},isMobile:true,hasTouch:true});
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(url.origin!=='https://match.invalid')return route.abort();
   if(url.pathname==='/test')return route.fulfill({status:200,contentType:'text/html; charset=utf-8',body:testPage});
   if(url.pathname.startsWith('/test-api/')){
     const action=url.pathname.slice('/test-api/'.length),input=req.postDataJSON(),now=Date.now();
     const result=['match','cancelMatch'].includes(action)?matchTransition(rooms,queue,action,input,now,budget,createCode,createToken):transition(rooms,action,input,now,createCode,createToken);
     if(action==='create')budget.creates++;if(action==='join')budget.joins++;
     budget.total++;
     return route.fulfill({status:result.status,contentType:'application/json',body:JSON.stringify(result.body)});
   }
   return route.abort();
  });
  await p.goto('https://match.invalid/test?online=1&legacy=1');
  return p;
 }
 const a=await make(),c=await make();
 await a.locator('#autoMatch').click();
 await a.locator('#matchPanel').waitFor({state:'visible'});
 assert.match(await a.locator('#matchText').innerText(),/検索中/);
 assert.equal(await a.locator('#create').isDisabled(),true);
 await c.locator('#autoMatch').click();
 await c.locator('#room').waitFor({state:'visible'});
 await a.evaluate(()=>checkMatch());
 await a.locator('#room').waitFor({state:'visible'});
 assert.equal(await a.locator('#code').innerText(),await c.locator('#code').innerText());
 assert.equal(await a.locator('#ready').isDisabled(),false);
 await a.locator('#ready').click();await c.locator('#ready').click();
 await a.waitForFunction(()=>document.getElementById('game').innerText.includes('ジャンケン'));
 await c.locator('#refresh').click();
 await c.waitForFunction(()=>document.getElementById('game').innerText.includes('ジャンケン'));
 assert.equal(Object.keys(rooms).length,1);
 await a.locator('#leave').click();await c.locator('#leave').click();
 const d=await make();
 await d.locator('#autoMatch').click();await d.locator('#matchPanel').waitFor({state:'visible'});
 await d.locator('#cancelMatch').click();await d.waitForFunction(()=>!document.getElementById('autoMatch').hidden);
 assert.match(await d.locator('#status').innerText(),/キャンセル/);
 assert.equal(queue.some(x=>!x.session),false);
 // The public menu advertises the actual wild-match route.
 const fs=await import('node:fs');
 const home=fs.readFileSync('index.html','utf8');
 assert.match(home,/<h2>ONLINE<\/h2><p>野良戦・自動マッチング<\/p><small>β版 OPEN<\/small>/);
 assert.ok(home.includes('https://zaamd-friend.zaamd-support.workers.dev/test?online=1'));
 assert.deepEqual(errors,[]);
 console.log('Two mobile strangers matched, played READY flow, canceled spare queue, all AJAX mocked and no production traffic.');
}finally{await b.close();}
