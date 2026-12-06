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
const workerSource=(await readFile('friend-worker.js','utf8')).replace("import {withMission05Learning} from './mission05-learning-client.mjs';","import {withMission05LearningV2 as withMission05Learning} from './mission05-learning-adapt-client.mjs';");
assert.ok(workerSource.includes('withMission05LearningV2 as withMission05Learning'));
assert.equal(workerSource.split("import mission05 from './mission05.html';").length,2);
// Only diagnostic read-only hooks are added to the local template. The actual
// candidate is installed by the Worker feature flag, not by the test injector.
const originalHtml=await readFile('mission05-candidate.html','utf8');
const diagnostic="window.candidateTest={state:()=>({phase,round,turn,animating}),read:()=>JSON.parse(localStorage.getItem('zaamd-web.mission05.learning.v2')||'null'),choices:policy=>{const preview=(m,policy)=>{const before=tacticalSnapshot();try{tacticalApply(m);if(!alliesAlive())return -1000000;if(!bossesRemaining())return 1000000;const map=tacticalMap(),k=knightIndex(),c=bossIndex('cannon'),threat=map.black.filter(a=>a.range.has(k)).length;\n const dist=(i,j)=>Math.max(Math.abs(i%5-j%5),Math.abs(Math.floor(i/5)-Math.floor(j/5)));\n const mobility=top(k)?.k==='knight'?[...ranges(k)].filter(([j,e])=>e.active&&!map.blackRange.has(j)&&!top(j)).length:0;\n const form=top(k)?.form||1,avoid=-1000*threat+22*mobility;\n if(policy==='escape')return avoid+35*Math.min(8,...map.black.map(a=>dist(a.i,k)))+12*dist(c,k)+20*Number(form===2);\n if(policy==='attack')return avoid-20*dist(c,k)+30*Number(form===2)+10*Number(m.kind==='melee'||m.kind==='shoot');\n return avoid+8*dist(c,k)+25*map.white.length-25*map.black.length+14*stock.white+20*Number(form===2);\n }finally{tacticalRestore(before)}};return tacticalReplies().filter(m=>['move','merge','melee','shoot','suppress','destroy','deploy','transform'].includes(m.kind)).map(m=>({m,v:preview(m,policy)})).sort((a,b)=>b.v-a.v).map(x=>x.m)}}";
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
 assert.ok((await page.locator('#lcStatus').innerText()).includes('15'));
 async function finishLegally(policy,seed){
 let rng=seed;
  for(let i=0;i<15;i++){
   const s=await page.evaluate(()=>candidateTest.state());
   if(s.phase!=='play')break;
   assert.equal(s.turn,'white');
   const choices=await page.evaluate(p=>candidateTest.choices(p),policy);rng=(Math.imul(rng,1664525)+1013904223)>>>0;const m=choices[Math.floor(rng/4294967296*Math.min(3,choices.length))];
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

 const result=await finishLegally('mixed',27011);
 assert.equal(result.title,'CLEAR');assert.equal(result.round,15);
 await page.waitForFunction(()=>document.querySelector('.lc-result .mission-chip-result')?.textContent==='4 CHIP 獲得！',null,{timeout:40000});
 assert.equal(dropped,true);assert.equal(tickets.length,1);assert.equal(claims.length,2);assert.deepEqual(claims[0],claims[1]);
 const p=(await good(post('profile',{},cookie))).body.player;assert.equal(p.chips,4);assert.equal(p.wins,0);assert.equal(p.losses,0);
 const ranking=await (await fetch(base+'/account-ranking')).json();assert.equal(ranking.monthlyTop.find(x=>x.name==='候補検証騎士').earned,4);
 const diag=await page.evaluate(()=>window.ZaamdMissionLearningStatus());assert.equal(diag.status,'saved');assert.equal(diag.changed,0);assert.ok(diag.observations>0);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({test:'adapt_worker_clear_retry',round:result.round,chips:p.chips,tickets:tickets.length,claims:claims.length,dropped,diagnostics:diag}));
 let expected=4;
 for(let encounter=2;encounter<=3;encounter++){
  // Reload, not just retry, to prove browser persistence across navigation.
  await page.goto(base+'/rear-mission/mission05.html');
  await page.locator('#introSound').click();await page.locator('#introRead').click();
  if(await page.locator('#introSkip').isEnabled())await page.locator('#introSkip').click();
  if(await page.locator('#introDialogue').getAttribute('aria-pressed')==='true')await page.locator('#introDialogue').click();
  await page.locator('#missionStart').click({timeout:15000});
  await page.waitForFunction(()=>window.candidateTest.state().phase==='play');
  const again=await finishLegally('mixed',27011);
  const d=await page.evaluate(()=>window.ZaamdMissionLearningStatus());
  assert.equal(d.status,'saved');
  assert.ok(d.bytes<=65536);
  if(encounter===2){assert.equal(again.title,'CLEAR');assert.equal(d.changed,0);assert.ok(d.accepted>=1)}
  if(encounter===3){assert.ok(d.changed>=1,'saved lesson must change a move');assert.ok(d.goalsObserved>0,'actual goal planning must activate after two losses');}
  if(again.title==='CLEAR'){
   await page.waitForFunction(()=>document.querySelector('.lc-result .mission-chip-result')?.textContent==='4 CHIP 獲得！',null,{timeout:40000});
   expected+=4;
  }else assert.equal(again.title,'FAILED');
  const account=(await good(post('profile',{},cookie))).body.player;
  assert.equal(account.chips,expected);assert.equal(account.wins,0);assert.equal(account.losses,0);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({test:'adapt_worker_persistence',encounter,title:again.title,round:again.round,chips:account.chips,diagnostics:d}));
 }
 assert.equal(tickets.length,3);assert.equal(claims.length,expected/4+1);
}catch(e){console.error(logs);throw e}finally{
 if(browser)await browser.close();proc.kill('SIGTERM');
 await rm(dir,{recursive:true,force:true});for(const f of [cfg,community,testWorker,testHtml])await rm(f,{force:true});
}
