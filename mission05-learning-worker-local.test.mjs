import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {mission05Win} from './mission05-win-log.test.mjs';
import {createMissionReplay} from './mission02-replay.mjs';
import {injectMissionLearning} from './mission05-learning-inject-test.mjs';
const dir=await mkdtemp(join(tmpdir(),'zaamd-mission-rewards-'));
const base='http://127.0.0.1:8793',cfg='wrangler-mission.local-test.jsonc',community='wrangler-community.mission-test.jsonc';
const config=JSON.parse(await readFile('wrangler.jsonc','utf8'));
const testWorker='friend-worker.learning-local-test.js',testHtml='mission05.learning-local-test.html';
const workerSource=await readFile('friend-worker.js','utf8');
assert.equal(workerSource.split("import mission05 from './mission05.html';").length,2);
// Only diagnostic read-only hooks are added to the local template. The actual
// candidate is installed by the Worker feature flag, not by the test injector.
const originalHtml=await readFile('mission05.html','utf8');
const instrumented=injectMissionLearning(originalHtml);
const hook=instrumented.match(/window\.learningTest=\{[\s\S]*?\}\};window\.addEventListener\('pagehide'/);
assert.ok(hook,'test diagnostic hook');
const diagnostic=hook[0].slice(0,hook[0].lastIndexOf(';window.addEventListener')).replace('key:LEARNING_KEY',"key:'zaamd-web.mission05.learning.v1'");
const boot="if(progressRead('training')&&progressRead('mission01')&&progressRead('mission02')&&progressRead('mission03')&&progressRead('mission04'))intro();";
assert.equal(originalHtml.split(boot).length,2);
await writeFile(testHtml,originalHtml.replace(boot,()=>diagnostic+';'+boot));
await writeFile(testWorker,workerSource.replace("import mission05 from './mission05.html';","import mission05 from './"+testHtml+"';"));
config.main=testWorker;
config.vars={...config.vars,REAR_SOCIAL_ENABLED:'1',REAR_HOME_PREVIEW:'1',MISSION_REWARDS_ENABLED:'1',REAR_MISSION_WATCH_ENABLED:'1'};
const learningEnabled=process.env.LEARNING_DISABLED!=='1';if(learningEnabled)config.vars.MISSION05_LEARNING_ENABLED='1';else delete config.vars.MISSION05_LEARNING_ENABLED;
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
 const member=await fetch(base+'/rear-mission/mission05.html',{headers:{Cookie:cookie}});assert.equal(member.status,200);const memberHtml=await member.text();assert.ok(memberHtml.includes('missionRewardClient.start();'));assert.equal(memberHtml.includes('window.ZaamdMissionLearning'),learningEnabled,'candidate flag state');
 const other=await fetch(base+'/rear-mission/mission06.html',{headers:{Cookie:cookie}});assert.equal(other.status,200);assert.ok(!(await other.text()).includes('window.ZaamdMissionLearning'),'other mission unaffected');
 if(!learningEnabled){console.log('Default-off Worker route: Mission 05 learning absent; rewards and watch retained; Mission 06 unchanged.');assert.ok(memberHtml.includes('missionWatchClient.changed();'));}else{
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
 const ctx=await browser.newContext({viewport:{width:384,height:800},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 const page=await ctx.newPage(),errors=[],requests=[],frames=[];
 page.on('websocket',ws=>{if(ws.url().includes('/rear-mission-socket')){console.log('mission socket opened in browser');ws.on('framesent',f=>frames.push(f.payload));ws.on('socketerror',e=>console.error('mission socket error',e))}});
 page.on('pageerror',e=>{errors.push(e.message);console.error('mission browser error:',e.message)});
 page.on('request',r=>{if(/\/account-api\/mission(?:Ticket|Claim)$/.test(r.url()))requests.push({url:r.url(),body:r.postDataJSON()})});
 const fx=await readFile('battle-effects.js','utf8');
 await page.route('https://dreixbefehl-collab.github.io/**',r=>new URL(r.request().url()).pathname.endsWith('/battle-effects.js')?r.fulfill({contentType:'application/javascript',body:fx}):r.abort());
 // The local Worker serves the test template directly; no document interception.
 await page.goto(base+'/player');
 assert.equal(await page.evaluate(async()=>{const r=await fetch('/account-api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'任務検証騎士',password:'local test password'})});return r.status}),200);
 await page.evaluate(()=>{for(const key of ['training','mission01','mission02','mission03','mission04'])localStorage.setItem('zaamd-web.progress.v1.'+key,'1')});
 await page.goto(base+'/rear-mission/mission05.html');
 await page.locator('#introSound').click();
 await page.locator('#introRead').click();
 await page.locator('#missionNarration').waitFor();
 if(await page.locator('#introSkip').isEnabled())await page.locator('#introSkip').click();
 const dialogToggle=page.locator('#introDialogue');if(await dialogToggle.getAttribute('aria-pressed')==='true')await dialogToggle.click();
 await page.locator('#missionStart').click();
 await page.waitForFunction(()=>document.querySelector('#missionWatchNotice')?.textContent==='◉ 観戦公開中'&&!document.querySelector('#missionWatchNotice').hidden,null,{timeout:15000}).catch(async e=>{console.error('host state',await page.evaluate(()=>({state:window.learningTest?.state(),notice:document.querySelector('#missionWatchNotice')?.outerHTML,origin:location.origin})));throw e});
 assert.equal(frames.length,0,'no board frames without spectators');
 const viewerContext=await browser.newContext({viewport:{width:384,height:800},isMobile:true,hasTouch:true});
 const viewer=await viewerContext.newPage(),viewerErrors=[];
 viewer.on('pageerror',e=>{viewerErrors.push(e.message);console.error('viewer browser error:',e.message)});
 await viewer.route('https://dreixbefehl-collab.github.io/**',r=>r.abort());
 await viewer.goto(base+'/rear-line');
 const profile=viewer.getByRole('button',{name:'任務検証騎士のプロフィール',exact:true});
 // Refresh by the existing roster endpoint, not a new polling loop.
 const roster=await viewer.evaluate(async()=>{const r=await fetch('/rear-presence',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({status:'waiting'})});return (await r.json()).roster});
 const host=roster.find(p=>p.name==='任務検証騎士');
 assert.equal(host.status,'mission');assert.equal(host.missionWatch.mission,'mission05');
 await viewer.evaluate(roster=>window.dispatchEvent(new CustomEvent('zaamd-rear-roster',{detail:roster})),roster);
 await profile.click();
 assert.equal(await viewer.locator('#profileWatch').isVisible(),false,'locked viewer must not get watch button');
 await viewer.goto(base+'/rear-mission-watch#'+host.missionWatch.id+',mission05');
 await viewer.getByText('未解禁のミッションは観戦できません。',{exact:true}).waitFor();
 assert.equal(await viewer.locator('#watchBoard').isVisible(),false);
 assert.equal(frames.length,0);
 await viewer.evaluate(()=>{for(const k of ['training','mission01','mission02','mission03','mission04'])localStorage.setItem('zaamd-web.progress.v1.'+k,'1')});
 await viewer.goto(base+'/rear-line');
 await profile.click();
 await viewer.waitForFunction(()=>document.querySelector('#profileWatch')?.textContent==='◉ ミッションを観戦する'&&!document.querySelector('#profileWatch').hidden);
 await viewer.locator('#profileWatch').click();
 await viewer.locator('#watchBoard').waitFor({timeout:15000});
 assert.equal(await viewer.locator('#watchBoard>div').count(),35);
 assert.equal(await viewer.locator('#watchBoard button').count(),0);
 await page.waitForFunction(()=>document.querySelector('#missionWatchNotice')?.textContent==='◉ 観戦中 1人'&&!document.querySelector('#missionWatchNotice').hidden);
 assert.equal(frames.length,1,'only the requested initial snapshot');
 const initial=JSON.parse(frames[0]);assert.equal(initial.cells.length,35);
 // Hidden spectators stop receiving. Re-enter normally to verify a new snapshot.
 await viewer.goto(base+'/rear-line');
 await page.waitForFunction(()=>document.querySelector('#missionWatchNotice')?.textContent==='◉ 観戦公開中'&&!document.querySelector('#missionWatchNotice').hidden);
 assert.equal(frames.length,1);
 await profile.click();await viewer.locator('#profileWatch').click();
 await viewer.locator('#watchBoard').waitFor({timeout:15000});
 await page.waitForFunction(()=>document.querySelector('#missionWatchNotice')?.textContent==='◉ 観戦中 1人'&&!document.querySelector('#missionWatchNotice').hidden);
 assert.equal(frames.length,2);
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
 await viewer.getByText('MISSION CLEAR',{exact:true}).waitFor({timeout:15000});
 assert.ok(frames.length>2,'changed board frames');
 const boardFrames=frames.map(f=>JSON.parse(f));
 assert.equal(boardFrames.at(-1).result,'white');
 for(let i=2;i<boardFrames.length;i++)assert.notEqual(frames[i],frames[i-1],'duplicate board frame');
 assert.deepEqual(viewerErrors,[]);
 console.log(JSON.stringify({test:'mission05_live_spectator',frames:frames.length,bytes:frames.reduce((n,s)=>n+Buffer.byteLength(s),0),noViewerFrames:0}));
 await viewer.goto(base+'/rear-line');
 assert.equal(requests.length,2,JSON.stringify(requests));
 assert.deepEqual(Object.keys(requests[1].body),['id']);
 assert.equal(await page.evaluate(()=>localStorage.getItem('zaamd-web.progress.v1.mission05')),'1');
 const p=(await good(post('profile',{},cookie))).body.player;
 assert.equal(p.chips,8);assert.equal(p.wins,0);assert.equal(p.losses,0);
 const r=await fetch(base+'/account-ranking');assert.equal(r.status,200);
 const ranking=await r.json();assert.equal(ranking.monthlyTop.find(x=>x.name==='任務検証騎士').earned,8);
 const saved=await page.evaluate(()=>learningTest.read());
 assert.ok(saved,'first completed CPU loss saved');
 assert.equal(saved.core.pending.length,1);
 assert.ok(await page.evaluate(()=>learningTest.trace().every(t=>!t.changed)));
 // Reload then take the known legal prefix up to the actual learned move.
 await page.goto(base+'/rear-mission/mission05.html');
 await page.locator('#introSound').click();await page.locator('#introRead').click();
 if(await page.locator('#introSkip').isEnabled())await page.locator('#introSkip').click();
 if(await page.locator('#introDialogue').getAttribute('aria-pressed')==='true')await page.locator('#introDialogue').click();
 await page.locator('#missionStart').click();
 await page.waitForFunction(()=>document.querySelector('#missionWatchNotice')?.textContent==='◉ 観戦公開中',null,{timeout:15000});
 const secondRoster=await viewer.evaluate(async()=>{const r=await fetch('/rear-presence',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({status:'waiting'})});return (await r.json()).roster});
 const secondHost=secondRoster.find(p=>p.name==='任務検証騎士');
 assert.ok(secondHost?.missionWatch?.id);
 const frameOffset=frames.length;
 await viewer.goto(base+'/rear-mission-watch#'+secondHost.missionWatch.id+',mission05');
 await viewer.locator('#watchBoard').waitFor({timeout:15000});
 await page.waitForFunction(()=>document.querySelector('#missionWatchNotice')?.textContent==='◉ 観戦中 1人');
 assert.equal(frames.length,frameOffset+1);
 const nextReplay=createMissionReplay('mission05');
 let changed=false;
 for(const [kind,index] of mission05Win){
  const before=nextReplay.state();assert.ok(nextReplay.input([kind,index]));const after=nextReplay.state();
  await page.locator(kind==='board'?'#lcBoard > button':'#lcActions > button').nth(index).click();
  if(after.phase!=='end'&&after.round!==before.round)await page.waitForFunction(n=>{const s=learningTest.state();return s.phase!=='play'||(s.round===n&&s.turn==='white'&&!s.animating)},after.round,{timeout:15000});
  else if(after.phase!=='end')await page.waitForFunction(()=>!learningTest.state().animating);
  if(await page.evaluate(()=>learningTest.trace().some(t=>t.changed))){changed=true;break}
 }
 assert.equal(changed,true);assert.deepEqual(await page.evaluate(()=>learningTest.read()),saved);
 // Continue the changed match legally to a real CLEAR, not a forced result.
 for(let i=0;i<10;i++){
  const s=await page.evaluate(()=>learningTest.state());if(s.phase!=='play')break;
  assert.equal(s.turn,'white');
  const m=await page.evaluate(()=>learningTest.chooseReply());assert.ok(m);
  const board=i=>page.locator('#lcBoard > button').nth(i).click();
  const action=async text=>{const b=page.locator('#lcActions > button').filter({hasText:text});assert.equal(await b.count(),1);await b.click()};
  if(m.kind==='deploy'){await action(/^兵投入 /);await board(m.j)}
  else {await board(m.i);if(m.kind==='transform')await action(new RegExp('^変形 '+m.form+'$'));else if(m.kind==='destroy')await action(/^制圧破壊$/);else{await board(m.j);if(m.kind!=='move')await action(new RegExp('^'+({merge:'合流',melee:'格闘',shoot:'射撃',suppress:'制圧'}[m.kind])+'$'))}}
  await page.waitForFunction(n=>{const s=learningTest.state();return s.phase!=='play'||(s.round>n&&s.turn==='white'&&!s.animating)},s.round,{timeout:15000});
 }
 if((await page.evaluate(()=>learningTest.state())).phase==='finale')for(let i=0;i<3;i++)await page.locator('.mission-story button').click({timeout:15000});
 await page.locator('.lc-result-side > strong').getByText('CLEAR',{exact:true}).waitFor();
 await page.waitForFunction(()=>document.querySelector('.lc-result .mission-chip-result')?.textContent==='4 CHIP 獲得！',null,{timeout:25000});
 await viewer.getByText('MISSION CLEAR',{exact:true}).waitFor({timeout:15000});
 const changedFrames=frames.slice(frameOffset).map(x=>JSON.parse(x));
 assert.ok(changedFrames.length>1);assert.equal(changedFrames.at(-1).result,'white');
 assert.equal(requests.length,4,JSON.stringify(requests));
 assert.deepEqual(Object.keys(requests[3].body),['id']);
 assert.equal((await good(post('profile',{},cookie))).body.player.chips,12);
 const finalRanking=await (await fetch(base+'/account-ranking')).json();
 assert.equal(finalRanking.monthlyTop.find(x=>x.name==='任務検証騎士').earned,12);
 assert.ok(await page.evaluate(()=>learningTest.read()));assert.deepEqual(errors,[]);assert.deepEqual(viewerErrors,[]);
 await viewerContext.close();
 console.log(JSON.stringify({test:'learned_mission05_real_clear',rewardRequests:requests.length,secondFrames:changedFrames.length,chips:12}));
 // Surrender cannot reinforce a lesson or earn CHIP, even after a real move.
 const learnedBeforeSurrender=await page.evaluate(()=>localStorage.getItem('zaamd-web.mission05.learning.v1'));
 await page.goto(base+'/rear-mission/mission05.html');
 await page.locator('#introSound').click();await page.locator('#introRead').click();
 if(await page.locator('#introSkip').isEnabled())await page.locator('#introSkip').click();
 if(await page.locator('#introDialogue').getAttribute('aria-pressed')==='true')await page.locator('#introDialogue').click();
 await page.locator('#missionStart').click();
 const surrenderReplay=createMissionReplay('mission05');
 for(const [kind,index] of mission05Win){const before=surrenderReplay.state();assert.ok(surrenderReplay.input([kind,index]));const after=surrenderReplay.state();await page.locator(kind==='board'?'#lcBoard > button':'#lcActions > button').nth(index).click();if(after.round!==before.round){await page.waitForFunction(()=>{const s=learningTest.state();return s.turn==='white'&&!s.animating&&s.round>1});break}await page.waitForFunction(()=>!learningTest.state().animating)}
 assert.ok(await page.evaluate(()=>learningTest.trace().length>0));
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'投了',exact:true}).click();
 await page.locator('.lc-result-side > strong').getByText('FAILED',{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>localStorage.getItem('zaamd-web.mission05.learning.v1')),learnedBeforeSurrender);
 assert.equal(requests.filter(x=>x.url.endsWith('/missionClaim')).length,2);
 assert.equal((await good(post('profile',{},cookie))).body.player.chips,12);
 assert.deepEqual(errors,[]);
 console.log('Release candidate surrender: saved learning unchanged, no reward claim.');
 console.log('Actual local Worker: baseline and learned legal CLEAR, reward receipts, progress, monthly ranking and spectator terminal state passed');
 }
} catch(e){console.error(logs);throw e}
finally{if(browser)await browser.close();proc.kill();await pause(500);await rm(dir,{recursive:true,force:true});await rm(cfg,{force:true});await rm(community,{force:true});await rm(testWorker,{force:true});await rm(testHtml,{force:true})}
