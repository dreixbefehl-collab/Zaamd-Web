import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {testPage} from './friend-test-page.mjs';
import {makeCpuPage} from './friend-cpu-page.mjs';
import {registerPlayer} from './player-account.mjs';
import {accountRequest} from './player-service.mjs';
import {verifyCpuReplay} from './friend-cpu-replay.mjs';
import {engine,winningFixture} from './friend-cpu-fixture.test.mjs';
const fixture=winningFixture(),now=Date.now(),players=[];
const registration=await registerPlayer(players,'ブラウザ試験','test password',now);
const db=new Map([['players-v2',players]]);
const storage={async transaction(fn){const copy=structuredClone(db);const result=await fn({get:async k=>structuredClone(copy.get(k)),put:async(k,v)=>copy.set(k,structuredClone(v))});db.clear();for(const [k,v] of copy)db.set(k,v);return result}};
const call=(action,input={},at=now)=>accountRequest(storage,action,input,at,registration.session);
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:384,height:800},isMobile:true,hasTouch:true});
 const errors=[],claims=[];let ticketCount=0;
 page.on('pageerror',e=>errors.push(e.message));
 // Drive the real page's run/cpuTick at exact fixture times. No production code is patched.
 await page.addInitScript(()=>{if(location.pathname==='/practice'){
  const base=Date.now();window.fixtureAt=0;Date.now=()=>base+window.fixtureAt;
  const native=window.setInterval;window.setInterval=(fn,ms,...args)=>fn?.name==='cpuTick'?0:native(fn,ms,...args);
 }});
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.origin!=='https://reward.invalid')return route.abort();
  if(url.pathname==='/test')return route.fulfill({contentType:'text/html',body:testPage});
  if(url.pathname==='/practice')return route.fulfill({contentType:'text/html',body:makeCpuPage()});
  if(url.pathname==='/test-api/match')return route.fulfill({json:{state:'waiting',token:'a'.repeat(64),expiresAt:Date.now()+60000}});
  if(url.pathname==='/account-api/cpuTicket'){
   const input=route.request().postDataJSON(),at=now+(++ticketCount)*2000;
   const res=await call('cpuTicket',input,at);
   if(res.status===200&&input.difficulty==='NORMAL'){
    db.get('players-v2')[0].cpuTicket.seed=fixture.ticket.seed;
    res.body.ticket.seed=fixture.ticket.seed;
   }
   return route.fulfill({status:res.status,json:res.body});
  }
  if(url.pathname==='/account-api/cpuClaim'){
   const proof=route.request().postDataJSON();claims.push(proof);
   const at=now+ticketCount*2000+proof.events.at(-1)[0]+1000;
   const ctx=await call('cpuProofContext',{id:proof.id},at);
   if(ctx.status!==200||ctx.body.receipt)return route.fulfill({status:ctx.status,json:ctx.body});
   const verdict=verifyCpuReplay(engine,ctx.body.ticket,proof.events);
   const res=await call('cpuProofSettle',{id:proof.id,lease:ctx.body.lease,verdict},at+1);
   // Lose the response AFTER the real account transaction commits.
   if(claims.length===1&&res.status===200)return route.abort();
   return route.fulfill({status:res.status,json:res.body});
  }
  return route.abort();
 });
 await page.goto('https://reward.invalid/test?online=1');
 const cpu=page.frameLocator('#practiceFrame');
 await cpu.getByText('ジャンケン 第1回').waitFor();
 await cpu.locator('#cpuDifficulty').selectOption('NORMAL');
 await cpu.locator('#cpuLabel[data-reward-state="勝利でチップ獲得"]').waitFor({state:'attached'});assert.equal(await cpu.locator('#cpuLabel').isVisible(),false);
 const frame=page.frames().find(f=>f.url().includes('/practice?'));
 assert.ok(frame);
 await frame.waitForFunction(()=>!starting&&!busy&&localDifficulty==='NORMAL'&&rewardTicket?.difficulty==='NORMAL'&&events.length===1);
 for(const event of fixture.events.slice(1)){
  await frame.evaluate(async e=>{
   window.fixtureAt=e[0];
   if(e[1]==='step')await cpuTick();else await run(e[2],e[3]);
  },event);
 }
 await cpu.getByText('VICTORY',{exact:true}).first().waitFor();
 await cpu.getByText('報酬は通信回復後に自動確認します。',{exact:true}).waitFor();
 assert.equal(db.get('players-v2')[0].chips,1);
 assert.equal(claims.length,1);assert.deepEqual(claims[0].events,fixture.events);
 // No manual retry: the parent replays the exact proof and the victory screen updates.
 await cpu.getByText('+1 CHIP',{exact:true}).waitFor({timeout:15000});
 assert.equal(claims.length,2);assert.deepEqual(claims[1],claims[0]);
 assert.equal(await page.locator('#pendingCpuRewardPanel').count(),0);
 assert.equal(await cpu.locator('#cpuRewardRetry').count(),0);
 const style=await frame.evaluate(()=>{const a=getComputedStyle(document.getElementById('resultTitle')),b=getComputedStyle(document.getElementById('cpuRewardResult'));return {title:[a.fontSize,a.color,a.textShadow],reward:[b.fontSize,b.color,b.textShadow]}});
 assert.deepEqual(style.reward,style.title);
 assert.equal(await page.evaluate(()=>sessionStorage.getItem('zaamd-pending-cpu-reward-v1')),null);
 assert.equal(db.get('players-v2')[0].chips,1);
 assert.equal(db.get('players-v2')[0].wins,0);
 // Replaying a saved pending proof after reload must settle automatically before a new ticket.
 await page.evaluate(proof=>sessionStorage.setItem('zaamd-pending-cpu-reward-v1',JSON.stringify(proof)),claims[0]);
 await page.reload();
 await page.frameLocator('#practiceFrame').getByText('ジャンケン 第1回').waitFor();
 assert.equal(ticketCount,3);
 assert.equal(claims.length,3);assert.deepEqual(claims[2],claims[0]);
 assert.equal(await page.evaluate(()=>sessionStorage.getItem('zaamd-pending-cpu-reward-v1')),null);
 assert.equal(db.get('players-v2')[0].chips,1);
 // Once a new ticket is issued, an old saved proof cannot be paid again.
 // A stale legacy rejection is retried once, diagnosed and must not block the next ticket.
 await page.evaluate(proof=>sessionStorage.setItem('zaamd-rejected-cpu-reward-v1',JSON.stringify({proof,code:'invalid_proof / invalid_input',at:Date.now()})),claims[0]);
 await page.reload();
 await page.frameLocator('#practiceFrame').getByText('ジャンケン 第1回').waitFor();
 assert.equal(ticketCount,4);
 assert.equal(claims.length,4);assert.equal(db.get('players-v2')[0].chips,1);
 assert.equal(await page.evaluate(()=>JSON.parse(sessionStorage.getItem('zaamd-rejected-cpu-reward-v1'))?.code),'invalid_ticket');
 assert.equal(await page.evaluate(()=>sessionStorage.getItem('zaamd-pending-cpu-reward-v1')),null);
 assert.equal(await page.locator('#pendingCpuRewardPanel').count(),0);
 assert.deepEqual(errors,[]);
 console.log('Mobile browser: legal complete CPU win, actual replay and account settlement, lost response, reload and exactly-once UI receipt passed');
}finally{await browser.close()}
