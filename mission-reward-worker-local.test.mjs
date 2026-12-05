import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {mission05Win} from './mission05-win-log.test.mjs';
import {createMissionReplay} from './mission02-replay.mjs';
const dir=await mkdtemp(join(tmpdir(),'zaamd-mission-rewards-'));
const base='http://127.0.0.1:8793',cfg='wrangler-mission.local-test.jsonc',community='wrangler-community.mission-test.jsonc';
const config=JSON.parse(await readFile('wrangler.jsonc','utf8'));
config.vars={...config.vars,REAR_SOCIAL_ENABLED:'1',REAR_HOME_PREVIEW:'1',MISSION_REWARDS_ENABLED:'1'};
await writeFile(cfg,JSON.stringify(config));
await writeFile(community,await readFile('wrangler-community.jsonc','utf8'));
const proc=spawn('./node_modules/.bin/wrangler',['dev','--local','--ip','127.0.0.1','--port','8793','--persist-to',dir,'--config',cfg,'--config',community],{stdio:['ignore','pipe','pipe'],env:{...process.env,WRANGLER_SEND_METRICS:'false'}});
let logs='';for(const stream of [proc.stdout,proc.stderr])stream.on('data',x=>logs=(logs+x.toString()).slice(-7000));
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function post(action,data,cookie='',origin=base){
 const headers={'Content-Type':'application/json',Origin:origin,'CF-Connecting-IP':'192.0.2.51'};if(cookie)headers.Cookie=cookie;
 const r=await fetch(base+'/account-api/'+action,{method:'POST',headers,body:JSON.stringify(data),signal:AbortSignal.timeout(18000)});
 return {status:r.status,body:await r.json(),cookie:r.headers.get('set-cookie')};
}
const good=async p=>{const r=await p;assert.equal(r.status,200,JSON.stringify(r.body));return r};
let browser;
try{
 let ready=false;for(let i=0;i<50;i++){try{if((await fetch(base+'/health',{signal:AbortSignal.timeout(1000)})).ok){ready=true;break}}catch{}await pause(1000)}assert.ok(ready,'local worker not ready');
 const a=await good(post('register',{name:'任務検証騎士',password:'local test password',agreed:true}));
 const cookie=a.cookie.split(';')[0];
 assert.equal((await post('missionTicket',{mission:'mission05'})).status,401);
 assert.equal((await post('missionTicket',{mission:'mission05'},cookie,'https://example.invalid')).status,403);
 assert.equal((await post('missionTicket',{mission:'mission'},cookie)).status,400);
 assert.equal((await post('missionProofSettle',{won:true},cookie)).status,404);
 const ticket=(await good(post('missionTicket',{mission:'mission05'},cookie))).body.ticket;
 assert.equal((await post('missionClaim',{id:ticket.id,events:mission05Win,won:true},cookie)).status,400);
 assert.equal((await post('missionClaim',{id:ticket.id},cookie)).status,429);
 await pause(3100);
 const started=performance.now();
 const first=await good(post('missionClaim',{id:ticket.id},cookie));
 const elapsed=performance.now()-started;
 assert.deepEqual(first.body.receipt,{mission:'mission05',awarded:4,chips:4});
 assert.deepEqual((await good(post('missionClaim',{id:ticket.id},cookie))).body,first.body);
 assert.equal((await good(post('profile',{},cookie))).body.player.chips,4);
 console.log(JSON.stringify({test:'local_worker_mission05_claim',claimBytes:Buffer.byteLength(JSON.stringify({id:ticket.id})),wallMs:Math.round(elapsed)}));
 const guest=await fetch(base+'/rear-mission/mission05.html');assert.equal(guest.status,200);assert.ok(!(await guest.text()).includes('missionRewardClient.start();'));
 const member=await fetch(base+'/rear-mission/mission05.html',{headers:{Cookie:cookie}});assert.equal(member.status,200);assert.ok((await member.text()).includes('missionRewardClient.start();'));
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
 const ctx=await browser.newContext({viewport:{width:384,height:800},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 const page=await ctx.newPage(),errors=[],requests=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(/\/account-api\/mission(?:Ticket|Claim)$/.test(r.url()))requests.push({url:r.url(),body:r.postDataJSON()})});
 const fx=await readFile('battle-effects.js','utf8');
 await page.route('https://dreixbefehl-collab.github.io/**',r=>new URL(r.request().url()).pathname.endsWith('/battle-effects.js')?r.fulfill({contentType:'application/javascript',body:fx}):r.abort());
 await page.goto(base+'/player');
 assert.equal(await page.evaluate(async()=>{const r=await fetch('/account-api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'任務検証騎士',password:'local test password'})});return r.status}),200);
 await page.evaluate(()=>{for(const key of ['training','mission01','mission02','mission03','mission04'])localStorage.setItem('zaamd-web.progress.v1.'+key,'1')});
 await page.goto(base+'/rear-mission/mission05.html');
 await page.locator('#introSound').click();
 await page.locator('#introRead').click();
 const dialogToggle=page.locator('#introDialogue');if(await dialogToggle.getAttribute('aria-pressed')==='true')await dialogToggle.click();
 await page.locator('#missionStart').click();
 const replay=createMissionReplay('mission05');
 for(const [kind,index] of mission05Win){
  const before=replay.state();
  assert.equal(replay.input([kind,index]),true);
  const after=replay.state();
  const selector=kind==='board'?'#lcBoard > button':'#lcActions > button';
  await page.locator(selector).nth(index).click();
  if(after.phase!=='end'&&after.round!==before.round){
   await page.waitForFunction(round=>!document.body.classList.contains('mission-animating')&&document.getElementById('lcStatus').textContent.includes('残り '+(11-round)+' 手')&&document.getElementById('lcStatus').textContent.includes('あなたの手番'),after.round,{timeout:15000});
  }else if(after.phase!=='end'){
   await page.waitForFunction(()=>!document.body.classList.contains('mission-animating'),null,{timeout:15000});
  }
 }
 const next=page.locator('.mission-story button');
 for(let i=0;i<3;i++)await next.click({timeout:15000});
 await page.locator('.lc-result .mission-chip-result').getByText('4 CHIP 獲得！',{exact:true}).count().catch(()=>0);
 await page.waitForFunction(()=>document.querySelector('.lc-result .mission-chip-result')?.textContent==='4 CHIP 獲得！',null,{timeout:25000});
 // A confirmed reward must share CLEAR's actual computed typography.
 for(const width of [320,384,460]){
  await page.setViewportSize({width,height:800});
  const styles=await page.evaluate(()=>{
   const title=document.querySelector('.lc-result-side > strong'),reward=document.querySelector('.mission-chip-result');
   const a=getComputedStyle(title),b=getComputedStyle(reward),r=reward.getBoundingClientRect();
   return {tag:reward.tagName,same:['fontSize','fontWeight','color','textShadow','letterSpacing'].every(k=>a[k]===b[k]),fits:r.left>=0&&r.right<=innerWidth&&reward.scrollWidth<=reward.clientWidth+1};
  });
  assert.deepEqual(styles,{tag:'STRONG',same:true,fits:true},'reward typography at '+width+'px');
 }
 assert.equal(requests.length,2,JSON.stringify(requests));
 assert.deepEqual(Object.keys(requests[1].body),['id']);
 assert.equal(await page.evaluate(()=>localStorage.getItem('zaamd-web.progress.v1.mission05')),'1');
 const p=(await good(post('profile',{},cookie))).body.player;
 assert.equal(p.chips,8);assert.equal(p.wins,0);assert.equal(p.losses,0);
 const r=await fetch(base+'/account-ranking');assert.equal(r.status,200);
 const ranking=await r.json();assert.equal(ranking.monthlyTop.find(x=>x.name==='任務検証騎士').earned,8);
 assert.deepEqual(errors,[]);
 console.log('Actual local Worker + mobile browser: real mission05 win, exactly two reward requests, receipt, progress, balance and monthly ranking passed');
} catch(e){console.error(logs);throw e}
finally{if(browser)await browser.close();proc.kill();await pause(500);await rm(dir,{recursive:true,force:true});await rm(cfg,{force:true});await rm(community,{force:true})}
