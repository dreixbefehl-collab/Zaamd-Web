import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {testPage} from './friend-test-page.mjs';
import {makeCpuPage} from './friend-cpu-page.mjs';
import {matchTransition} from './friend-match.mjs';
import {transition} from './friend-room.mjs';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 const rooms={},queue=[],budget={total:0,creates:0,joins:0},errors=[],requests=[];let seq=0;
 const token=()=>String(++seq).padStart(64,'0'),code=()=>String(100000+seq++);
 async function open(){
  const p=await browser.newPage({viewport:{width:384,height:800},isMobile:true,hasTouch:true});
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',async r=>{
   const url=new URL(r.request().url());
   if(url.origin!=='https://practice.invalid')return r.abort();
   if(url.pathname==='/test')return r.fulfill({contentType:'text/html',body:testPage});
   if(url.pathname==='/practice')return r.fulfill({contentType:'text/html',body:makeCpuPage()});
   if(url.pathname.startsWith('/test-api/')){
    const a=url.pathname.slice(10),input=r.request().postDataJSON(),at=Date.now();
    requests.push({a,input});
    const v=['match','cancelMatch'].includes(a)?matchTransition(rooms,queue,a,input,at,budget,code,token):transition(rooms,a,input,at,code,token);
    return r.fulfill({status:v.status,contentType:'application/json',body:JSON.stringify(v.body)});
   }
   return r.abort()
  });
  await p.goto('https://practice.invalid/test?online=1');return p
 }
 const a=await open();await a.locator('#practiceFrame').waitFor({state:'visible'});
 const cpu=a.frameLocator('#practiceFrame');
 await cpu.getByText('ジャンケン 第1回').waitFor();
 await a.waitForFunction(()=>!!sessionStorage.getItem("zaamd-match-session"));
 const matchSession=await a.evaluate(()=>sessionStorage.getItem("zaamd-match-session"));
 assert.equal(await cpu.locator('#cpuDifficulty').inputValue(),'HARD');
 await cpu.locator('#cpuDifficulty').selectOption('NORMAL');
 await cpu.getByText('ジャンケン 第1回').waitFor();
 await cpu.locator('#cpuDifficulty').selectOption('GAMER');
 await cpu.getByText('ジャンケン 第1回').waitFor();
 assert.equal(await cpu.locator('#cpuDifficulty').inputValue(),'GAMER');
 assert.equal(await a.evaluate(()=>sessionStorage.getItem("zaamd-match-session")),matchSession);
 assert.equal(queue.filter(x=>!x.session).length,1);

 assert.equal(queue.filter(x=>!x.session).length,1);
 await cpu.getByRole('button',{name:'パー',exact:true}).click();
 await cpu.getByText(/前回：自分/).waitFor();
 assert.ok(requests.every(x=>x.a==='match'),'CPU play must not call the room API');
 const b=await open();await b.locator('#room').waitFor({state:'visible'});
 await a.evaluate(()=>checkMatch());
 await a.locator('#room').waitFor({state:'visible'});
 assert.equal(await a.locator('#practiceFrame').count(),0);
 assert.equal(await b.locator('#practiceFrame').count(),0);
 assert.equal(await a.locator('#code').innerText(),await b.locator('#code').innerText());
 assert.ok(await a.locator('#matchFound').isVisible());assert.ok(await b.locator('#matchFound').isVisible());
 await a.locator('#ready').click();await b.locator('#ready').click();
 await a.locator('#refresh').click();
 await a.getByText(/ジャンケン 第/).waitFor();
 assert.equal(Object.keys(rooms).length,1);
 await a.locator('#leave').click();await b.locator('#leave').click();
 const c=await open();await c.locator('#practiceFrame').waitFor({state:'visible'});
 await c.locator('#cancelMatch').click();await c.locator('#practiceFrame').waitFor({state:'detached'});
 assert.equal(queue.some(x=>!x.session),false);
 // A broken match connection must not reset the local game.
 const d=await open();
 await d.locator('#practiceFrame').waitFor({state:'visible'});
 await d.waitForFunction(()=>!!sessionStorage.getItem("zaamd-match-session"));
 await d.route('**/test-api/match',r=>r.abort());
 await d.evaluate(()=>checkMatch());
 await d.getByText('対人戦の検索停止中（CPU戦は続けられます）').waitFor();
 const local=d.frameLocator('#practiceFrame');
 await local.getByText('ジャンケン 第1回').waitFor();
 await local.getByRole('button',{name:'パー',exact:true}).click();
 await local.getByText(/前回：自分/).waitFor();
 await d.unroute('**/test-api/match');
 await d.getByRole('button',{name:'対人戦の検索を再開'}).click();
 await d.getByText('CPU戦をしながら対戦相手を検索中…').waitFor();
 await local.getByText(/前回：自分/).waitFor();
 await d.locator('#cancelMatch').click();
 await d.locator('#practiceFrame').waitFor({state:'detached'});
 assert.equal(queue.some(x=>!x.session),false);
 assert.deepEqual(errors,[]);
 console.log('Mobile browsers: offline CPU while waiting, automatic match, both frames removed, READY and cancellation passed.');
}finally{await browser.close()}
