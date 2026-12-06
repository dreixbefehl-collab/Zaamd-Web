import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
const dir=await mkdtemp(join(tmpdir(),'zaamd-mission-rewards-'));
const base='http://127.0.0.1:8793',cfg='wrangler-mission.local-test.jsonc',community='wrangler-community.mission-test.jsonc';
const config=JSON.parse(await readFile('wrangler.jsonc','utf8'));
const testWorker='friend-worker.learning-local-test.js',testHtml='mission05.learning-local-test.html';
const workerSource=await readFile('friend-worker.js','utf8');
assert.ok(workerSource.includes("import {withMission05LearningV2} from './mission05-learning-v2-client.mjs';"));
assert.equal(workerSource.split("import mission05 from './mission05.html';").length,2);
// Only diagnostic read-only hooks are added to the local template. The actual
// candidate is installed by the Worker feature flag, not by the test injector.
const originalHtml=await readFile('mission05.html','utf8');
const diagnostic="window.candidateTest={state:()=>({phase,round,turn,animating}),read:()=>JSON.parse(localStorage.getItem('zaamd-web.mission05.learning.v6')||'null'),memory:()=>['zaamd-web.mission05.learning.v6','zaamd-web.mission05.similarity.v5'].map(k=>localStorage.getItem(k)),ready:()=>learningLife.canPlan(),trace:()=>learningTrace,choices:({policy,seed})=>{const before=tacticalSnapshot(),ranked=[];try{for(const m of tacticalReplies()){tacticalRestore(before);tacticalApply(m);const wins=Number(!bossesRemaining()&&alliesAlive()),safe=Number(alliesAlive()&&(wins||!canFinishKnight()));const map=tacticalMap(),k=knightIndex(),c=bossIndex('cannon'),dist=(i,j)=>Math.max(Math.abs(i%5-j%5),Math.abs(Math.floor(i/5)-Math.floor(j/5)));const mobility=k>=0&&top(k)?.k==='knight'?[...ranges(k)].filter(([j,e])=>e.active&&!map.blackRange.has(j)&&!top(j)).length:0,form=k>=0?top(k)?.form||1:1,avoid=-1000*map.black.filter(a=>a.range.has(k)).length+22*mobility;let v=policy==='attack'?avoid-20*dist(c,k)+30*Number(form===2)+10*Number(m.kind==='melee'||m.kind==='shoot'):avoid+8*dist(c,k)+25*map.white.length-25*map.black.length+14*stock.white+20*Number(form===2);let hash=seed;for(const ch of JSON.stringify(m))hash=Math.imul(hash^ch.charCodeAt(0),16777619)>>>0;ranked.push({m,key:[wins,safe,0,0,0,0,v+(hash%13),0,0]})}}finally{tacticalRestore(before)}ranked.sort((a,b)=>-tacticalCompare(a.key,b.key));return ranked.map(x=>x.m)}}";
const boot="if(progressRead('training')&&progressRead('mission01')&&progressRead('mission02')&&progressRead('mission03')&&progressRead('mission04'))intro();";
assert.equal(originalHtml.split(boot).length,2);
await writeFile(testHtml,originalHtml.replace(boot,()=>diagnostic+';'+boot));
await writeFile(testWorker,workerSource.replace("import mission05 from './mission05.html';","import mission05 from './"+testHtml+"';"));
config.main=testWorker;
config.vars={...config.vars,REAR_SOCIAL_ENABLED:'1',REAR_HOME_PREVIEW:'1',MISSION_REWARDS_ENABLED:'1',REAR_MISSION_WATCH_ENABLED:'1'};
config.vars.MISSION05_LEARNING_ENABLED='1';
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
 const a=await good(post('register',{name:'候補検証騎士',password:'local candidate test password',agreed:true}));
 const cookie=a.cookie.split(';')[0];
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
 const ctx=await browser.newContext({viewport:{width:384,height:800},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 const page=await ctx.newPage(),errors=[],claims=[],tickets=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.message)});
 page.on('request',r=>{if(r.url().endsWith('/account-api/missionTicket'))tickets.push(r.postDataJSON());if(r.url().endsWith('/account-api/missionClaim'))claims.push(r.postDataJSON())});
 const fx=await readFile('battle-effects.js','utf8');
 await page.route('https://dreixbefehl-collab.github.io/**',r=>new URL(r.request().url()).pathname.endsWith('/battle-effects.js')?r.fulfill({contentType:'application/javascript',body:fx}):r.abort());
 let dropped=false;
 await page.route('**/account-api/missionClaim',async route=>{
  if(dropped)return route.continue();
  const res=await route.fetch();assert.equal(res.status(),200);
  const body=await res.json();assert.equal(body.receipt.awarded,4);dropped=true;
  // The real isolated Worker already committed the award. Lose only its response.
  await route.abort('failed');
 });
 await page.goto(base+'/player');
 assert.equal(await page.evaluate(async()=>{const r=await fetch('/account-api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'候補検証騎士',password:'local candidate test password'})});return r.status}),200);
 await page.evaluate(()=>{for(const k of ['training','mission01','mission02','mission03','mission04'])localStorage.setItem('zaamd-web.progress.v1.'+k,'1')});
 await page.goto(base+'/rear-mission/mission05.html');
 await page.locator('#introSound').click();await page.locator('#introRead').click();
 if(await page.locator('#introSkip').isEnabled())await page.locator('#introSkip').click();
 if(await page.locator('#introDialogue').getAttribute('aria-pressed')==='true')await page.locator('#introDialogue').click();
 await page.locator('#missionStart').click({timeout:15000});
 await page.waitForFunction(()=>window.candidateTest.state().phase==='play');
 assert.equal(await page.locator('#lcBoard > button').count(),35);
 assert.ok((await page.locator('#lcStatus').innerText()).includes('25'));
 await page.evaluate(()=>{window.thinkingLabels=[];const el=document.querySelector('#lcBoard');new MutationObserver(()=>{window.thinkingLabels.push({state:el.getAttribute('data-thinking'),text:getComputedStyle(el,'::after').content})}).observe(el,{attributes:true,attributeFilter:['data-thinking']})});
 async function finishLegally(policy,seed){
  for(let i=0;i<25;i++){
   const s=await page.evaluate(()=>candidateTest.state());
   if(s.phase!=='play')break;
   assert.equal(s.turn,'white');
   const choices=await page.evaluate(p=>candidateTest.choices(p),{policy,seed});const m=choices[0];
   assert.ok(m,'legal continuation exists');
   const board=i=>page.locator('#lcBoard > button').nth(i).click();
   const action=async text=>{const b=page.locator('#lcActions > button').filter({hasText:text});assert.equal(await b.count(),1);await b.click()};
   if(m.kind==='deploy'){await action(/^兵投入 /);await board(m.j)}
   else {await board(m.i);if(m.kind==='transform')await action(new RegExp('^変形 '+m.form+'$'));else if(m.kind==='destroy')await action(/^制圧破壊$/);else{await board(m.j);if(m.kind!=='move')await action(new RegExp('^'+({merge:'合流',melee:'格闘',shoot:'射撃',suppress:'制圧'}[m.kind])+'$'))}}
   await page.waitForFunction(n=>{const s=candidateTest.state();return s.phase!=='play'||(s.round>n&&s.turn==='white'&&!s.animating)},s.round,{timeout:15000});
  }
  if((await page.evaluate(()=>candidateTest.state())).phase==='finale')for(let i=0;i<3;i++)await page.locator('.mission-story button').click({timeout:15000});
  const title=page.locator('.lc-result-side > strong');await title.waitFor();return {title:await title.textContent(),round:await page.evaluate(()=>candidateTest.state().round),saved:await page.evaluate(()=>candidateTest.read())};
 }

 const result=await finishLegally('attack',27011);
 const thinkingLabels=await page.evaluate(()=>window.thinkingLabels);assert.ok(thinkingLabels.some(s=>s.state==='1'&&s.text.includes('CPU 思考中')),'centered thinking mark must be shown before computation');assert.ok(thinkingLabels.some(s=>s.state==='0'),'thinking mark switches off');assert.equal(await page.locator('#lcBoard').getAttribute('data-thinking'),'0');
 assert.equal(result.title,'CLEAR');assert.ok(result.round>=1&&result.round<=25);
 await page.waitForFunction(()=>document.querySelector('.lc-result .mission-chip-result')?.textContent==='4 CHIP 獲得！',null,{timeout:40000});
 assert.equal(dropped,true);assert.equal(tickets.length,1);assert.equal(claims.length,2);assert.deepEqual(claims[0],claims[1]);
 const p=(await good(post('profile',{},cookie))).body.player;assert.equal(p.chips,4);assert.equal(p.wins,0);assert.equal(p.losses,0);
 const ranking=await (await fetch(base+'/account-ranking')).json();assert.equal(ranking.monthlyTop.find(x=>x.name==='候補検証騎士').earned,4);
 const diag=await page.evaluate(()=>window.ZaamdMissionLearningStatus());assert.equal(diag.status,'saved');assert.equal(diag.changed,0);assert.ok(diag.observations>0);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({test:'adapt_worker_clear_retry',round:result.round,chips:p.chips,tickets:tickets.length,claims:claims.length,dropped,diagnostics:diag}));
 let expected=4,clearCount=1;
 for(let encounter=2;encounter<=3;encounter++){
  // Reload, not just retry, to prove browser persistence across navigation.
  await page.goto(base+'/rear-mission/mission05.html');
  await page.locator('#introSound').click();await page.locator('#introRead').click();
  if(await page.locator('#introSkip').isEnabled())await page.locator('#introSkip').click();
  if(await page.locator('#introDialogue').getAttribute('aria-pressed')==='true')await page.locator('#introDialogue').click();
  await page.locator('#missionStart').click({timeout:15000});
  await page.waitForFunction(()=>window.candidateTest.state().phase==='play');
  const memoryBefore=await page.evaluate(()=>candidateTest.memory());
  const priorLosses=JSON.parse(memoryBefore[1]||'{}').completedLosses||0;
  const again=await finishLegally('attack',encounter===2?29:60001);
  const d=await page.evaluate(()=>window.ZaamdMissionLearningStatus());
  assert.equal(d.status,again.title==='CLEAR'?'saved':'ignored_win');
  if(again.title==='CLEAR')assert.ok(d.bytes<=65536);
  if(priorLosses){const trace=await page.evaluate(()=>candidateTest.trace());assert.ok(trace.some(t=>t.searchTarget===Math.min(5,1+priorLosses)&&t.searchDepth>=1),'deeper adversarial search activates after first loss');}if(again.title==='FAILED')assert.deepEqual(await page.evaluate(()=>candidateTest.memory()),memoryBefore);
  if(again.title==='CLEAR'){
   const award=4*Math.min(5,1+clearCount);await page.waitForFunction(n=>document.querySelector('.lc-result .mission-chip-result')?.textContent===n+' CHIP 獲得！',award,{timeout:40000});
   expected+=award;clearCount++;
  }else assert.equal(again.title,'FAILED');
  const account=(await good(post('profile',{},cookie))).body.player;
  assert.equal(account.chips,expected);assert.equal(account.wins,0);assert.equal(account.losses,0);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({test:'adapt_worker_persistence',encounter,title:again.title,round:again.round,chips:account.chips,diagnostics:d}));
 }
 assert.equal(tickets.length,3);assert.equal(claims.length,clearCount+1);
}catch(e){console.error(logs);throw e}finally{
 if(browser)await browser.close();proc.kill('SIGTERM');
 await rm(dir,{recursive:true,force:true});for(const f of [cfg,community,testWorker,testHtml])await rm(f,{force:true});
}
