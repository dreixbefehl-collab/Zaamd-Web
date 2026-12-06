import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {playCpuFixture} from './friend-cpu-fixture.test.mjs';
import {chromium} from 'playwright-core';
const dir=await mkdtemp(join(tmpdir(),'zaamd-account-'));
const base='http://127.0.0.1:8791';
const localConfig='wrangler-community.local-test.jsonc';
const communityConfig=JSON.parse(await readFile('wrangler-community.jsonc','utf8'));
communityConfig.vars.ADMIN_KEY='local-only-test-admin-key';
await writeFile(localConfig,JSON.stringify(communityConfig));
const child=spawn('./node_modules/.bin/wrangler',['dev','--local','--ip','127.0.0.1','--port','8791','--persist-to',dir,'--config','wrangler.jsonc','--config',localConfig],{stdio:['ignore','pipe','pipe'],env:{...process.env,WRANGLER_SEND_METRICS:'false'}});
let logs='';
for(const s of [child.stdout,child.stderr])s.on('data',x=>{logs=(logs+x.toString()).slice(-4000)});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function post(path,data={},cookie='',origin=base,ip='192.0.2.1'){
 const headers={'Content-Type':'application/json','Origin':origin,'CF-Connecting-IP':ip};
 if(cookie)headers.Cookie=cookie;
 const r=await fetch(base+path,{method:'POST',headers,body:JSON.stringify(data),signal:AbortSignal.timeout(10000)});
 const body=await r.json();
 return {status:r.status,body,cookie:r.headers.get('set-cookie')};
}
const acct=(action,data={},cookie='',ip='192.0.2.1')=>post('/account-api/'+action,data,cookie,base,ip);
const game=(action,data={},cookie='',ip='192.0.2.2')=>post('/test-api/'+action,data,cookie,base,ip);
const good=async promise=>{const r=await promise;assert.equal(r.status,200,'HTTP '+r.status+' '+String(r.body.error||''));return r};
try{
 let ready=false;
 for(let i=0;i<40;i++){try{const h=await fetch(base+'/health',{signal:AbortSignal.timeout(1000)});if(h.ok){ready=true;break}}catch{}await pause(1000)}
 assert.ok(ready,'Local Worker not ready');
 const password='test password 123';
 assert.equal((await post('/account-api/register',{name:'偽登録',password,agreed:true},'','https://example.invalid')).status,403);
 const registered=await good(acct('register',{name:'アーキン',password,agreed:true}));
 assert.match(registered.cookie,/HttpOnly/i);assert.match(registered.cookie,/Secure/i);
 assert.equal(registered.body.session,undefined);
 const cookie=registered.cookie.split(';')[0];
  const noRear=await fetch(base+'/rear-line');assert.equal(noRear.status,403);assert.match(await noRear.text(),/COMING SOON/);
  const nonOwnerRear=await fetch(base+'/rear-line',{headers:{Cookie:cookie}});assert.equal(nonOwnerRear.status,403);assert.ok(!(await nonOwnerRear.text()).includes('アーキン'));
  assert.equal((await post('/rear-line-preview',{},cookie)).status,404);
  assert.equal((await post('/rear-presence',{},'')).status,401);
  assert.equal((await post('/rear-presence',{},cookie,'https://example.invalid')).status,403);
  assert.equal((await post('/rear-presence',{id:'another'},cookie)).status,400);
  assert.equal((await post('/rear-presence',{},cookie)).status,200);
  assert.equal((await post('/rear-presence',{status:'offline'},cookie)).status,400);
  assert.equal((await post('/rear-background',{action:'read'},cookie)).status,403);
  assert.equal((await post('/rear-background',{action:'read'},'')).status,401);
  assert.equal((await post('/rear-background',{action:'read'},cookie,'https://example.invalid')).status,403);
  assert.equal((await post('/rear-qa',{action:'save',selected:[]},cookie)).status,403);
  assert.equal((await post('/rear-likes',{action:'read'},cookie)).status,403);
  assert.equal((await post('/rear-likes',{action:'read'},'')).status,401);
  assert.equal((await post('/rear-likes',{action:'read'},cookie,'https://example.invalid')).status,403);
  assert.equal((await post('/rear-qa',{action:'read'},'')).status,401);
  assert.equal((await post('/rear-qa',{action:'read'},cookie,'https://example.invalid')).status,403);
  assert.equal((await post('/rear-chat',{action:'post',text:'test'},cookie)).status,403);
  assert.equal((await post('/rear-chat',{action:'read'},'')).status,401);
  assert.equal((await post('/rear-chat',{action:'read'},cookie,'https://example.invalid')).status,403);
  const blockedRoster=await post('/rear-presence',{status:'waiting'},cookie);assert.equal(blockedRoster.status,200);assert.equal(blockedRoster.body.roster,undefined);assert.equal(blockedRoster.body.chat,undefined);
 // Test actual bundled Worker HTML, real CSP and actual account API in Chromium.
 // Mock-HTML tests do not detect bundler-generated references in serialized functions.
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
 const fxSource=await readFile('battle-effects.js','utf8');
 try{
  for(const authenticated of [false,true]){
   const ctx=await browser.newContext({viewport:{width:384,height:800},isMobile:true,hasTouch:true});
   const page=await ctx.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   if(authenticated){
    await page.goto(base+'/player',{waitUntil:'domcontentloaded'});
    const login=await page.evaluate(async password=>{
     const response=await fetch('/account-api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'アーキン',password})});
     return {status:response.status,body:await response.json()};
    },password);
    assert.equal(login.status,200,'Real browser login');
    const profile=await page.evaluate(async()=>{
     const response=await fetch('/account-api/profile',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
     return {status:response.status,body:await response.json()};
    });
    assert.equal(profile.status,200,'Browser must retain the real login cookie');
    assert.equal(profile.body.player.name,'アーキン');
   }
   // Use the repository's actual effects script, not a disabled animation stub.
   await page.route('https://dreixbefehl-collab.github.io/**',route=>new URL(route.request().url()).pathname.endsWith('/battle-effects.js')?route.fulfill({contentType:'application/javascript',body:fxSource}):route.abort());
   await page.goto(base+'/test?online=1',{waitUntil:'domcontentloaded'});
   const cpu=page.frameLocator('#practiceFrame');
   await cpu.locator('#cpuStart').waitFor({timeout:15000});await cpu.locator('#cpuStart').click();await cpu.locator('#pboard').waitFor({timeout:10000});
   assert.equal(await cpu.locator('#cpuLabel').getAttribute('data-reward-state'),authenticated?'勝利でチップ獲得':'ゲスト：報酬対象外');assert.equal(await cpu.locator('#cpuLabel').isVisible(),false);
   assert.equal(await cpu.locator('#cpuDifficultyBar').isVisible(),false);
   await page.locator('#cancelMatch').click();
   await page.locator('#practiceFrame').waitFor({state:'detached'});
   assert.deepEqual(errors,[]);
   await ctx.close();
  }
  console.log('Actual bundled Worker browser: guest and registered CPU startup, hand and cancellation passed.');
  // Separate account, genuine login/ticket, real time and real animation code.
  // This must use the Worker-generated HTML and its isolated replay verifier.
  const name='報酬ブラウザ試験',password2='browser reward test 123';

  const ctx=await browser.newContext({viewport:{width:384,height:800},isMobile:true,hasTouch:true});
  const page=await ctx.newPage(),errors=[],claims=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://dreixbefehl-collab.github.io/**',route=>new URL(route.request().url()).pathname.endsWith('/battle-effects.js')?route.fulfill({contentType:'application/javascript',body:fxSource}):route.abort());
  await page.goto(base+'/player',{waitUntil:'domcontentloaded'});
  await page.locator('#guest').waitFor({state:'visible'});
  let registerRequests=0;page.on('request',req=>{if(req.url().endsWith('/account-api/register'))registerRequests++});
  await page.locator('#name').fill(name);await page.locator('#password').fill(password2);await page.locator('#agreement').check();
  await page.locator('#passwordConfirm').fill('wrong password');await page.locator('#register button').click();
  assert.equal(await page.locator('#passwordError').isVisible(),true);assert.equal(registerRequests,0);
  await page.locator('#showRegisterPassword').check();assert.equal(await page.locator('#passwordConfirm').getAttribute('type'),'text');
  await page.locator('#passwordConfirm').fill(password2);await page.locator('#register button').click();
  await page.locator('#profile').waitFor({state:'visible'});assert.equal(registerRequests,1);assert.equal(await page.locator('#playerName').innerText(),name);assert.equal(await page.locator('#passwordConfirm').inputValue(),'');assert.equal(await page.locator('#password').getAttribute('type'),'password');
  await page.locator('#logout').click();await page.locator('#guest').waitFor({state:'visible'});
  await page.locator('#loginName').fill(name);await page.locator('#loginPassword').fill(password2);await page.locator('#showLoginPassword').check();assert.equal(await page.locator('#loginPassword').getAttribute('type'),'text');await page.locator('#login button').click();
  await page.locator('#profile').waitFor({state:'visible'});assert.equal(await page.locator('#loginPassword').getAttribute('type'),'password');assert.equal(await page.locator('#loginPassword').inputValue(),'');
  console.log('Actual Worker registration: required matching password, visibility toggle, registration and login passed');
  await page.evaluate(()=>localStorage.setItem('zaamd-web.pilot-dialogue','on'));
  page.on('response',async res=>{if(res.url().endsWith('/account-api/cpuClaim')){try{claims.push({status:res.status(),body:await res.json(),proof:res.request().postDataJSON()})}catch{}}});
  await page.goto(base+'/test?online=1',{waitUntil:'domcontentloaded'});
  const cpu=page.frameLocator('#practiceFrame');
  await cpu.locator('#cpuStart').waitFor({timeout:15000});
  const frame=page.frames().find(f=>f.url().includes('/practice?'));assert.ok(frame);
  await cpu.locator('#cpuDifficulty').selectOption('NORMAL');await cpu.locator('#cpuStart').click();
  await frame.waitForFunction(()=>!starting&&!busy&&localDifficulty==='NORMAL'&&rewardTicket?.difficulty==='NORMAL');
  // Select a real issued seed likely to produce a win against NORMAL, without changing it.
  let planned=false;
  for(let n=0;n<8;n++){
   const t=await frame.evaluate(()=>rewardTicket);
   const p=playCpuFixture(t,{selectedCpuUnit:'KNIGHT',playerUnit:'KING',playerSide:'white'});
   if(p.verdict.won&&p.stats.round<=20){planned=true;break}
   await pause(1100);await frame.evaluate(()=>{showSetup();return startCpu()});
   await frame.waitForFunction(()=>!starting&&!busy&&rewardTicket?.difficulty==='NORMAL');
  }
  assert.ok(planned,'Could not find a short legal winning NORMAL match');
  assert.equal(await frame.evaluate(()=>!!window.ZaamdBattleEffects&&window.ZaamdPilotDialogue?.isEnabled()),true);
  const played=await frame.evaluate(async()=>{
   const player=createLocalCpu(cpuEngine,makeRandom(888),0,'HARD',true);
   const end=Date.now()+240000,wait=ms=>new Promise(r=>setTimeout(r,ms));
   const click=label=>{const b=[...document.querySelectorAll('#game button')].find(b=>!b.disabled&&b.textContent===label);if(!b)return false;b.click();return true};
   while(Date.now()<end){
    if(busy||starting||!game){await wait(100);continue}
    const g=game,side=g.white==='host'?'white':'black';
    if(g.battle?.result)return {won:g.battle.result.winner===side,round:g.battle.round,reason:g.battle.result.reason};
    if(g.phase==='rps'&&!g.submitted&&Date.now()>=rpsLock){click('パー');await wait(100)}
    else if(g.phase==='unit_winner'&&g.winner==='host'||g.phase==='unit_loser'&&g.winner==='guest'){click('KING');await wait(100)}
    else if(g.phase==='side'&&g.winner==='host'){click('先攻 WHITE');await wait(100)}
    else if(g.phase==='placement'&&g.placing===side){
     if(!g.pool.length)click('配置確定');
     else{const index=(side==='white'?[27,31,32,33]:[7,1,2,3]).find(i=>!g.board[i]);click(battleNames[g.pool[0]]);document.querySelector('#pboard').children[side==='white'?index:34-index].click()}
     await wait(100);
    }else if(g.phase==='battle'&&g.battle.turn===side&&cpuAt()>=g.battle.startedAt&&cpuAt()<g.battle.deadline){
     if(!document.getElementById('cpuDifficultyBar').hidden||!document.getElementById('cpuDifficulty').disabled)throw Error('Difficulty must be hidden and disabled in live battle');
     const difficulty=document.getElementById('cpuDifficulty'),before=localDifficulty;difficulty.value=before==='GAMER'?'NORMAL':'GAMER';difficulty.dispatchEvent(new Event('change'));if(localDifficulty!==before||difficulty.value!==before)throw Error('Difficulty change during battle must be rejected');
     const command=player.chooseBattle(g.battle,cpuAt());if(command)await run('battle',{command,revision:g.battle.revision});
    }else await wait(100);
   }
   throw Error('Timed out in actual animated game');
  });
  assert.equal(played.won,true,JSON.stringify(played));
  await page.waitForFunction(()=>document.querySelector('#pendingCpuRewardText')?.textContent.includes('CHIP 獲得')||document.querySelector('#pendingCpuRewardText')?.textContent.includes('確認できませんでした'),{},{timeout:60000});
  assert.equal(claims.length,1,JSON.stringify(claims.map(x=>({status:x.status,body:x.body}))));
  console.log(JSON.stringify({test:'actual_animated_browser_claim',status:claims[0].status,body:claims[0].body,played,events:claims[0].proof.events.length,maxStepGap:Math.max(...claims[0].proof.events.slice(1).map((e,i)=>e[0]-claims[0].proof.events[i][0]))}));
  assert.equal(claims[0].status,200,JSON.stringify(claims[0].body));
  assert.equal(claims[0].body.receipt.awarded,1);
  const setup=claims[0].proof.events.filter(e=>e[1]==='request'&&e[2]==='cpuSetup');assert.equal(setup.length,1);assert.equal(setup[0][3].playerUnit,'KING');assert.equal(setup[0][3].cpuUnit,'KNIGHT');assert.equal(setup[0][3].playerSide,'white');assert.ok(!Object.hasOwn(setup[0][3],'round'));
  console.log('Actual setup button clicks and canonical reward payload passed');
  assert.deepEqual(errors,[]);
  await page.locator('#cancelMatch').click();await page.locator('#practiceFrame').waitFor({state:'detached'});
  await page.goto(base+'/player');await page.locator('#profile').waitFor({state:'visible'});
  page.once('dialog',d=>d.accept());await page.locator('#delete').click();await page.locator('#guest').waitFor({state:'visible'});await ctx.close();
 }finally{await browser.close()}
 await pause(1100);
 assert.equal((await good(acct('profile',{},cookie))).body.player.name,'アーキン');
 assert.equal((await acct('login',{name:'アーキン',password:'wrong password'})).status,401);
 const ranking=await fetch(base+'/account-ranking');assert.ok(ranking.ok);assert.equal((await ranking.json()).registeredCount,1);
 // Exercise real HTTP and isolated verifier DO with a server-issued random ticket.
 assert.equal((await acct('cpuTicket',{difficulty:'NORMAL'})).status,401);
 assert.equal((await acct('cpuProofSettle',{verdict:{verified:true,won:true}},cookie)).status,404);
 assert.equal((await acct('cpuProofContext',{},cookie)).status,404);
 let ticket,proof,issuedAt;
 for(let i=0;i<12;i++){
  issuedAt=Date.now();
  ticket=(await good(acct('cpuTicket',{difficulty:'NORMAL'},cookie))).body.ticket;
  proof=playCpuFixture(ticket);
  if(proof.verdict.won&&proof.verdict.elapsed<=180000)break;
  proof=null;await pause(1100);
 }
 assert.ok(proof,'A legal NORMAL winning fixture was not found in 12 issued tickets');
 assert.equal((await acct('cpuClaim',{id:ticket.id,events:proof.events})).status,401);
 assert.equal((await acct('cpuClaim',{id:ticket.id,events:[[0,'win',true]],won:true},cookie)).status,409);
 // Do not modify the server clock or seed: the real elapsed-time gate must pass.
 await pause(Math.max(0,issuedAt+proof.verdict.elapsed+1000-Date.now()));
 const claimStart=performance.now();
 const claim=await good(acct('cpuClaim',{id:ticket.id,events:proof.events},cookie));
 console.log(JSON.stringify({test:'local_workerd_cpu_claim',elapsedMs:Math.round(performance.now()-claimStart),proofBytes:Buffer.byteLength(JSON.stringify(proof.events)),gameMs:proof.verdict.elapsed}));
 assert.equal(claim.body.receipt.awarded,1);
 assert.equal((await good(acct('cpuClaim',{id:ticket.id,events:proof.events},cookie))).body.receipt.chips,1);
 const cpuProfile=(await good(acct('profile',{},cookie))).body.player;
 assert.equal(cpuProfile.chips,1);assert.equal(cpuProfile.wins,0);assert.equal(cpuProfile.losses,0);
 assert.equal((await acct('exchangeIcon',{icon:'king'},cookie)).body.error,'insufficient_chips');
 const interrupted=(await good(acct('cpuTicket',{difficulty:'HARD'},cookie))).body.ticket;
 const start=(await good(game('match',{},cookie))).body;assert.equal(start.state,'waiting');
 assert.equal((await game('match',{},cookie)).body.error,'account_busy');
 const other=(await good(game('match',{playerId:'f'.repeat(32)},'','192.0.2.3'))).body;
 assert.equal(other.state,'matched');
 const host=(await good(game('match',{token:start.token},cookie))).body.session,guest=other.session;
 const state=(await good(game('status',guest))).body;
 assert.equal(state.players.host.name,'アーキン');assert.equal(state.players.guest.name,'名無しの騎士');
 assert.equal(state.players.host.wins,0);assert.equal(state.players.guest.wins,null);
 const step=async(action,data,ip='192.0.2.4')=>(await good(game(action,data,'',ip))).body;
 await step('ready',{...host,interruptedCpuTicket:interrupted.id});
 assert.equal((await good(acct('profile',{},cookie))).body.player.chips,1);
 await step('ready',guest);
 assert.deepEqual((await step('status',host)).rewards,{interruption:2,win:0});
 assert.deepEqual((await step('status',guest)).rewards,{interruption:0,win:0});
 assert.equal((await good(acct('profile',{},cookie))).body.player.chips,3);
 assert.equal((await good(acct('cpuClaim',{id:interrupted.id,events:[[0,'request','status',{}]]},cookie))).body.receipt.awarded,2);
 await step('hand',{...host,round:1,value:'rock'});await step('hand',{...guest,round:1,value:'scissors'});
 await step('unit',{...host,value:'KING'});await step('unit',{...guest,value:'KNIGHT'});
 await step('side',{...host,value:'white'});
 for(const [index,value] of [[27,'king'],[31,'servant'],[32,'guard'],[33,'fighter']])await step('place',{...host,side:'white',index,value});
 await step('confirm',{...host,side:'white'});
 for(const [index,value] of [[7,'knight'],[1,'scholar'],[2,'general'],[3,'officer']])await step('place',{...guest,side:'black',index,value});
 const battle=await step('confirm',{...guest,side:'black'});
 assert.equal(battle.game.phase,'battle');
 await step('leave',guest);
 const ended=await step('status',host);assert.equal(ended.game.battle.result.winner,'white');
 assert.equal(ended.players.host.wins,1);assert.deepEqual(ended.rewards,{interruption:2,win:10});
 await step('status',host);await step('leave',host);
 const result=(await good(acct('profile',{},cookie))).body.player;
 assert.equal(result.wins,1);assert.equal(result.losses,0);assert.equal(result.chips,13);
 const final=await fetch(base+'/account-ranking',{cache:'no-store'});const finalRank=await final.json();assert.equal(finalRank.top[0].net,1);assert.equal(finalRank.monthlyTop[0].earned,13);
 const forum=(action,data={},cookie='')=>post('/community-api/'+action,data,cookie,base,'192.0.2.5');
 const thread=(await good(forum('create',{title:'交流テスト',body:'本人の投稿',name:'偽名',registered:false},cookie))).body;
 assert.equal((await forum('post',{id:thread.id,body:'なりすまし',name:'アーキン',registered:true,verifiedName:'アーキン'})).body.error,'reserved_name');
 assert.equal((await forum('post',{id:thread.id,body:'なりすまし',name:' ｱｰｷﾝ ' })).body.error,'reserved_name');
 await good(forum('post',{id:thread.id,body:'ゲストの投稿',name:'別の騎士',registered:true,verifiedName:'アーキン'}));
 const posts=(await good(forum('read',{id:thread.id}))).body.thread.posts;
 assert.equal(posts[0].name,'アーキン');assert.equal(posts[0].registered,true);
 assert.equal(posts[1].name,'別の騎士');assert.equal(posts[1].registered,undefined);
 assert.equal((await forum('deleteThread',{id:thread.id},cookie)).status,404);
 assert.equal((await post('/community-api/post',{id:thread.id,body:'bad'},cookie,'https://example.invalid')).status,403);
 const login=await good(acct('login',{name:'アーキン',password}));const second=login.cookie.split(';')[0];
 await good(acct('logout',{},cookie));assert.equal((await acct('profile',{},cookie)).status,401);
 await good(acct('delete',{confirm:true},second));assert.equal((await acct('profile',{},second)).status,401);
 console.log('Local workerd: registration, legal CPU win, proof replay, duplicate claim, 2-chip interruption, 10-chip online win, guest match, TOP6, logout and deletion passed.');
}catch(e){console.error(logs);throw e}finally{child.kill('SIGTERM');await Promise.race([new Promise(r=>child.once('exit',r)),pause(2000)]);await rm(dir,{recursive:true,force:true});await rm(localConfig,{force:true})}
