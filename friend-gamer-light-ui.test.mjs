import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {testPage} from './friend-test-page.mjs';
import {makeGamerPreviewPage} from './friend-gamer-preview-page.mjs';
import {gamerWorkerSource} from './friend-gamer-worker-source.mjs';
import {matchTransition} from './friend-match.mjs';
import {transition} from './friend-room.mjs';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 const rooms={},queue=[],budget={total:0,creates:0,joins:0},errors=[],claims=[],tickets=[];let seq=0;
 const token=()=>String(++seq).padStart(64,'0'),code=()=>String(100000+seq++);
 let releaseProof,releaseWorker,workerRequested=false;const proofGate=new Promise(r=>releaseProof=r),workerGate=new Promise(r=>releaseWorker=r);
 async function open(){
  const p=await browser.newPage({viewport:{width:384,height:800},isMobile:true,hasTouch:true});
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{if(location.pathname==='/practice'){const base=Date.now();window.fixtureAt=0;Date.now=()=>base+window.fixtureAt;const native=setInterval;window.setInterval=(fn,ms,...a)=>fn?.name==='cpuTick'?0:native(fn,ms,...a);Math.random=()=>0;}});
  await p.route('**/*',async r=>{
   const url=new URL(r.request().url());
   if(url.origin!=='https://gamer.invalid')return r.abort();
   if(url.pathname==='/test')return r.fulfill({contentType:'text/html',body:testPage});
   if(url.pathname==='/practice')return r.fulfill({contentType:'text/html',body:makeGamerPreviewPage({rewards:true,setup:false}),headers:{'content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; worker-src 'self'; connect-src 'self'; img-src https://dreixbefehl-collab.github.io; media-src https://dreixbefehl-collab.github.io"}});
   if(url.pathname==='/gamer-search-worker.js'){workerRequested=true;await workerGate;try{return await r.fulfill({contentType:'application/javascript',body:gamerWorkerSource})}catch{return}}
   if(url.pathname==='/account-api/cpuTicket'){tickets.push(r.request().postDataJSON());return r.fulfill({status:401,json:{error:'invalid_credential'}})}
   if(url.pathname==='/account-api/cpuClear'){
    claims.push(r.request().postDataJSON());
    await proofGate;return r.fulfill({json:{receipt:{awarded:5,chips:5,difficulty:'GAMER'}}});
   }
   if(url.pathname.startsWith('/test-api/')){
    const a=url.pathname.slice(10),input=r.request().postDataJSON(),now=Date.now();
    const v=['match','cancelMatch'].includes(a)?matchTransition(rooms,queue,a,input,now,budget,code,token):transition(rooms,a,input,now,code,token);
    return r.fulfill({status:v.status,json:v.body});
   }
   return r.abort();
  });
  await p.goto('https://gamer.invalid/test?online=1');return p;
 }
 const a=await open();await a.locator('#practiceFrame').waitFor();
 const frame=a.frames().find(f=>f.url().includes('/practice?'));assert.ok(frame);
 await frame.waitForFunction(()=>!starting&&!busy&&game?.phase==='rps');
 assert.equal(await frame.evaluate(()=>localDifficulty),'HARD');assert.deepEqual(tickets,[{difficulty:'HARD'}]);
 await frame.locator('#cpuDifficulty').selectOption('NORMAL');await frame.waitForFunction(()=>!starting&&!busy&&localDifficulty==='NORMAL');assert.deepEqual(tickets,[{difficulty:'HARD'},{difficulty:'NORMAL'}]);
 await frame.locator('#cpuDifficulty').selectOption('GAMER');await frame.waitForFunction(()=>!starting&&!busy&&localDifficulty==='GAMER');
 assert.deepEqual(tickets,[{difficulty:'HARD'},{difficulty:'NORMAL'},{difficulty:'GAMER'}]);
 const request=async(action,data)=>frame.evaluate(async({action,data})=>{window.fixtureAt+=1;await run(action,data)}, {action,data});
 const step=async(delta=1)=>frame.evaluate(async delta=>{window.fixtureAt+=delta;await cpuTick()},delta);
 await request('hand',{value:'paper',round:1});await step();
 await request('unit',{value:'KING'});await step();await request('side',{value:'white'});
 for(const [index,value] of [[27,'king'],[31,'servant'],[32,'guard'],[33,'fighter']])await request('place',{side:'white',index,value});
 await request('confirm',{side:'white'});await step();
 const battle=await frame.evaluate(()=>game.battle);
 await request('battle',{command:battle.actions.find(a=>a.kind==='move'),revision:battle.revision});await step(700);
 const think=step(700).catch(()=>null);
 await frame.waitForFunction(()=>document.getElementById('cpuLabel').textContent.includes('思考中'));
 for(let i=0;!workerRequested&&i<100;i++)await new Promise(r=>setTimeout(r,50));
 assert.ok(workerRequested);
 // Stand-in for a completed proof: test transport only, not proof validity.
 const proof={id:'a'.repeat(32),clear:true};
 await a.evaluate(proof=>{void window.claimCpuReward(proof)},proof);
 await a.getByText('CPU戦のチップ獲得を確認中…',{exact:true}).waitFor();
 const b=await open();await b.locator('#room').waitFor({state:'visible'});
 await a.evaluate(()=>checkMatch());await a.locator('#room').waitFor({state:'visible'});
 await a.locator('#practiceFrame').waitFor({state:'detached'});
 assert.equal(await a.locator('#code').innerText(),await b.locator('#code').innerText());
 releaseWorker();await think;
 releaseProof();await a.getByText('CPU戦：+5 CHIP 獲得！',{exact:true}).waitFor();
 assert.deepEqual(claims,[{id:proof.id}]);
 assert.equal(await a.evaluate(()=>sessionStorage.getItem('zaamd-pending-cpu-reward-v1')),null);
 await a.locator('#ready').click();await b.locator('#ready').click();
 await a.locator('#refresh').click();await a.getByText(/ジャンケン 第/).waitFor();
 assert.deepEqual(errors,[]);
 console.log('Two mobile browsers: actual matchmaking while Gamer search is pending, frame removed, single id-only clear survives match switch, receipt delivered, tickets retained for interruption, READY passed');
}finally{await browser.close()}
