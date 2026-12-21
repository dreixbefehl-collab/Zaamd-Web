import {progressEntryScript,staticLaunchScript} from './rear-line-progress.mjs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
const dir=await mkdtemp(join(tmpdir(),'zaamd-social-')),base='http://127.0.0.1:8792';
const cfg='wrangler-rear.local-test.jsonc',community='wrangler-community.rear-test.jsonc';
const config=JSON.parse(await readFile('wrangler.jsonc','utf8'));
config.vars={...config.vars,REAR_SOCIAL_ENABLED:'1',REAR_HOME_PREVIEW:'1'};
await writeFile(cfg,JSON.stringify(config));
await writeFile(community,await readFile('wrangler-community.jsonc','utf8'));
const proc=spawn('./node_modules/.bin/wrangler',['dev','--local','--ip','127.0.0.1','--port','8792','--persist-to',dir,'--config',cfg,'--config',community],{stdio:['ignore','pipe','pipe'],env:{...process.env,WRANGLER_SEND_METRICS:'false'}});
let logs='';for(const s of [proc.stdout,proc.stderr])s.on('data',x=>logs=(logs+x.toString()).slice(-5000));
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function post(path,body,cookie='',origin=base){
 const res=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json','Origin':origin,'Cookie':cookie},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
 return {status:res.status,body:await res.json(),cookie:res.headers.get('set-cookie')};
}
const good=async p=>{const r=await p;assert.equal(r.status,200,JSON.stringify(r));return r};
let browser;
try{
 let ready=false;for(let i=0;i<40;i++){try{if((await fetch(base+'/health',{signal:AbortSignal.timeout(1000)})).ok){ready=true;break}}catch{}await pause(1000)}assert.ok(ready,'local worker not ready');
 const launchProbe=await fetch(base+'/rear-home-ready');assert.equal(launchProbe.status,503);assert.deepEqual(await launchProbe.json(),{ready:false});
 assert.equal((await post('/rear-social',{action:'join'})).status,404);
 assert.equal((await post('/rear-chat',{action:'read'})).status,401);
 assert.equal((await post('/rear-chat',{action:'read'},'','https://example.invalid')).status,403);
 assert.equal((await post('/rear-presence',{status:'waiting'},'__Host-zaamd-player=bad')).status,401);
 const joinGuest=async()=>{const res=await fetch(base+'/rear-line');assert.equal(res.status,200,await res.clone().text());const cookie=res.headers.get('set-cookie');assert.match(cookie,/HttpOnly/);assert.match(cookie,/SameSite=Strict/);const html=await res.text();assert.match(html,/名無しの騎士として参加中/);return cookie.split(';')[0]};
 // Direct visitors can participate without visiting REAR LINE first.
 const probe=await fetch(base+'/test?online=1',{headers:{'X-Zaamd-Static-Check':'1'}});assert.equal(probe.status,200);assert.equal(probe.headers.get('set-cookie'),null,'static release probe creates no guest credential');
 const direct=await fetch(base+'/test?online=1');
 assert.equal(direct.status,200);
 const directCookie=direct.headers.get('set-cookie');
 assert.match(directCookie,/__Host-zaamd-rear-guest=/);
 const dc=directCookie.split(';')[0];
 assert.equal((await good(post('/rear-presence',{status:'cpu'},dc))).body.guest,true);
 const continued=await fetch(base+'/practice',{headers:{Cookie:dc}});
 assert.equal(continued.status,200);
 assert.equal(continued.headers.get('set-cookie').split(';')[0],dc);
 const ga=await joinGuest(),gb=await joinGuest();assert.notEqual(ga,gb);
 const beforePulse=(await good(post('/rear-presence',{status:'waiting'},dc))).body.roster;assert.equal(beforePulse.filter(x=>x.guest).length,1,'GET-only guests must not be online');
 await good(post('/rear-presence',{status:'waiting'},gb));
 const acc=await good(post('/account-api/register',{name:'検証騎士',password:'test password 123',agreed:true}));
 const rc=acc.cookie.split(';')[0];
 const rp=await fetch(base+'/rear-line',{headers:{Cookie:rc+'; '+ga}});
 assert.equal(rp.status,200);assert.equal(rp.headers.get('set-cookie'),null);assert.ok(!(await rp.text()).includes('id="rearGuestNotice"'));
 // GET no longer records presence for either kind of visitor; simulate the browser's initial pulse.
 await good(post('/rear-presence',{status:'waiting'},rc));
 const roster=(await good(post('/rear-presence',{status:'waiting'},ga))).body.roster;
 const target=roster.find(x=>x.name==='検証騎士'),other=(await good(post('/rear-presence',{status:'waiting'},gb))).body.roster.find(x=>x.guest&&!x.canLike),self=roster.find(x=>x.guest&&!x.canLike);
 assert.ok(target&&other&&self);
 const send=(cookie,target)=>post('/rear-likes',{action:'send',target:target.likeTarget,requestId:crypto.randomUUID()},cookie);
 assert.equal((await send(ga,self)).status,400);
 await good(send(ga,target));await good(send(ga,other));await good(send(rc,self));
 const received=(await good(post('/rear-likes',{action:'read'},rc))).body.batch;assert.equal(received.items[0].name,'名無しの騎士');assert.equal(received.items[0].chips,0);
 await good(post('/rear-likes',{action:'ack',id:received.id},rc));
 const chat=(await good(post('/rear-chat',{action:'post',text:'こんにちは！'},ga))).body.messages[0];
 assert.equal(chat.name,'名無しの騎士');assert.equal(chat.mine,true);
 assert.equal((await post('/rear-chat',{action:'delete',id:chat.id},gb)).status,404);
 assert.deepEqual((await good(post('/rear-chat',{action:'read'},rc))).body.messages,[]);
 assert.equal((await post('/rear-background',{action:'read'},ga)).status,403);
 assert.equal((await post('/rear-qa',{action:'read'},ga)).status,403);
 await good(post('/rear-favorites',{target:target.likeTarget,enabled:true},ga));
 assert.equal((await good(post('/rear-presence',{status:'waiting'},ga))).body.roster[0].favorite,true);
 assert.equal((await good(post('/rear-presence',{status:'waiting'},gb))).body.roster.find(x=>x.name==='検証騎士').favorite,false);
 assert.equal((await post('/rear-favorites',{target:other.likeTarget,enabled:true},ga)).status,400);
 await good(post('/rear-favorites',{target:target.likeTarget,enabled:false},ga));
 await good(post('/rear-qa',{action:'read'},rc));await good(post('/rear-background',{action:'read'},rc));
 await good(post('/rear-presence',{status:'pvp'},gb));
 await good(send(ga,other));assert.equal((await good(post('/rear-likes',{action:'read'},gb))).body.batch,null);
 await good(post('/rear-presence',{status:'cpu'},gb));await good(send(ga,other));
 // Actual FRIEND rooms must override a false or stale CPU presence hint.
 const made=await good(post('/test-api/create',{},ga));
 const paired=await good(post('/test-api/join',{code:made.body.code},gb));
 await good(send(rc,self));await good(send(rc,other));
 assert.equal((await good(post('/rear-likes',{action:'read'},ga))).body.batch,null);
 assert.equal((await good(post('/rear-likes',{action:'read'},gb))).body.batch,null);
 await good(post('/test-api/leave',{code:made.body.code,token:made.body.token},ga));
 assert.ok((await good(post('/rear-likes',{action:'read'},ga))).body.batch);
 assert.ok((await good(post('/rear-likes',{action:'read'},gb))).body.batch);
 await good(post('/rear-presence',{status:'cpu'},gb));
 // Real browser receives its own cookie and renders public guest UI without third-party cookies.
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
 const ctx=await browser.newContext({viewport:{width:384,height:800},isMobile:true,hasTouch:true});
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://dreixbefehl-collab.github.io/**',r=>r.abort());
 await page.goto(base+'/rear-line');
 await page.locator('#rearGuestNotice').waitFor();
 assert.equal(await page.locator('#backgroundShopOpen').isVisible(),false);
 await page.getByRole('button',{name:'検証騎士のプロフィール',exact:true}).click();
 await page.locator('#profileLike').click();
 await page.getByText('いいねを送りました！',{exact:true}).waitFor();
 await page.locator('#profileClose').click();
 await page.locator('#chatInput').fill('スマホ試験');
 await page.locator('#chatSend').click();
 await page.locator('#onlineRoster .roster-comment').getByText('スマホ試験',{exact:true}).waitFor();
 assert.deepEqual(errors,[]);
 const wallet=await good(post('/account-api/profile',{},rc));assert.equal(wallet.body.player.chips??0,acc.body.player.chips??0);
 await page.goto(base+'/rear-home');
 const panel=page.frameLocator('#rearLineHomeFrame');
 await panel.locator('#rearGuestNotice').waitFor();
 assert.equal(await page.locator('#rearLineHome').isVisible(),true);
 assert.equal(await page.locator('#rearMusicPlayer').isVisible(),true);
 assert.equal(await page.locator('#rearMusicTrack option').count(),18);
 assert.equal(await page.locator('#bgm').evaluate(el=>el.paused),true);
 assert.equal(await panel.locator('#rearRosterScroll').isVisible(),true);
 assert.equal(await page.locator('#rearLineHomeFrame').evaluate(el=>el.clientHeight),580);
 assert.equal(await page.locator('#rearLineHomeFrame').getAttribute('src'),base+'/rear-line?embedded=1');
 assert.equal(await page.locator('#playerHub a').getAttribute('href'),base+'/player?rear=1');
 const loginContext=await browser.newContext({viewport:{width:384,height:800},isMobile:true,hasTouch:true});
 const loginPage=await loginContext.newPage();
 await loginPage.route('https://dreixbefehl-collab.github.io/**',r=>r.abort());
 await loginPage.goto(base+'/player');
 const login=await loginPage.evaluate(async()=>{const r=await fetch('/account-api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'検証騎士',password:'test password 123'})});return r.status});
 assert.equal(login,200);
 // A passive logged-in visitor is confirmed by the initial browser pulse, without a tap.
 const idlePulse=loginPage.waitForResponse(r=>r.url()===base+'/rear-presence'&&r.status()===200&&r.request().postDataJSON()?.status==='waiting',{timeout:25000});
 await loginPage.goto(base+'/rear-home');
 const idleData=await (await idlePulse).json();assert.ok(idleData.roster?.some(p=>p.name==='検証騎士'&&p.online===true),'logged-in idle visitor appears online');
 const member=loginPage.frameLocator('#rearLineHomeFrame');
 await member.locator('#backgroundShopOpen').waitFor();
 assert.equal(await member.locator('#rearGuestNotice').count(),0);
 // Simulate a visitor arriving from the existing static site with local clears.
 // Only offline flags are merged; the original origin and registered session remain intact.
 const oldOrigin='https://old-zaamd.invalid';
 await loginPage.route(oldOrigin+'/**',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><button id="rearPreviewEntry">プレビュー</button>'+progressEntryScript(base+'/rear-home')}));
 await loginPage.evaluate(()=>localStorage.setItem('zaamd-web.progress.v1.mission02','1'));
 await loginPage.goto(oldOrigin+'/#training');
 await loginPage.evaluate(()=>{localStorage.setItem('zaamd-web.progress.v1.training','1');localStorage.setItem('zaamd-web.progress.v1.mission01','1');localStorage.setItem('unrelated','must-stay-local')});
 await loginPage.locator('#rearPreviewEntry').click();
 await loginPage.waitForURL(base+'/rear-home#training');
 assert.equal(await loginPage.evaluate(()=>localStorage.getItem('zaamd-web.progress.v1.training')),'1');
 assert.equal(await loginPage.evaluate(()=>localStorage.getItem('zaamd-web.progress.v1.mission01')),'1');
 assert.equal(await loginPage.evaluate(()=>localStorage.getItem('zaamd-web.progress.v1.mission02')),'1');
 assert.equal(await loginPage.evaluate(()=>localStorage.getItem('unrelated')),null);
 await loginPage.goto(oldOrigin+'/');
 assert.equal(await loginPage.evaluate(()=>localStorage.getItem('zaamd-web.progress.v1.mission01')),'1');
 assert.equal(await loginPage.evaluate(()=>localStorage.getItem('unrelated')),'must-stay-local');
 await loginPage.goto(base+'/rear-home');
 await loginPage.frameLocator('#rearLineHomeFrame').locator('#backgroundShopOpen').waitFor();
 // Preview MISSION uses its original game code with same-origin presence.
 const missionPulse=loginPage.waitForResponse(r=>r.url()===base+'/rear-presence'&&r.status()===200&&r.request().postDataJSON()?.status==='mission',{timeout:25000});
 await loginPage.goto(base+'/rear-mission/mission.html');
 assert.equal(await loginPage.locator('a[href*="/rear-home#training"]').count()>0,true);
 await loginPage.waitForFunction(()=>typeof window.zaamdPresenceGame==='function');
 assert.equal((await missionPulse).request().postDataJSON().status,'mission');
 await loginPage.goto(base+'/rear-home#training');
 assert.equal(await loginPage.evaluate(()=>localStorage.getItem('zaamd-web.progress.v1.training')),'1');
 assert.equal(await loginPage.locator('#trMissionLink').getAttribute('href'),base+'/rear-mission/mission.html?v=continue1');
 // A normal page entry still returns to the original Pages homepage.
 const originalHome='https://dreixbefehl-collab.github.io/Zaamd-Web/';
 const staticHome=await readFile('index.html','utf8');
 await loginPage.goto(base+'/player');
 assert.equal(await loginPage.locator('.home-link').first().getAttribute('href'),originalHome);
 await loginPage.goto(base+'/rear-home');
 await loginPage.locator('#playerHub a').click();
 await loginPage.waitForURL(base+'/player?rear=1');
 assert.equal(await loginPage.locator('.home-link').first().getAttribute('href'),base+'/rear-home');
 await loginPage.locator('.home-link').first().click();
 await loginPage.waitForURL(base+'/rear-home');
 await loginPage.frameLocator('#rearLineHomeFrame').locator('#backgroundShopOpen').waitFor();
 assert.equal(await loginPage.evaluate(()=>localStorage.getItem('zaamd-web.progress.v1.mission01')),'1');
 for(const path of ['/test?rear=1','/test?online=1&rear=1','/community?rear=1']){
  await loginPage.goto(base+path);
  assert.equal(await loginPage.locator('.home-link').first().getAttribute('href'),base+'/rear-home');
 }
 // Explicit return to the original static origin retains clears in both stores.
 await loginPage.route(originalHome+'*',r=>r.fulfill({contentType:'text/html',body:staticHome}));
 await loginPage.goto(originalHome+'?classic=1');
 await loginPage.evaluate(()=>{localStorage.setItem('zaamd-web.progress.v1.mission03','1');localStorage.setItem('classic-only','keep')});
 await loginPage.goto(base+'/rear-home');
 await loginPage.evaluate(()=>localStorage.setItem('zaamd-web.progress.v1.mission04','1'));
 assert.equal(await loginPage.locator('#rearClassicReturn').count(),0);
 await loginPage.goto(base+'/rear-home?recovery=1');
 await loginPage.locator('#rearClassicReturn').click();
 await loginPage.waitForURL(originalHome+'?classic=1');
 assert.equal(await loginPage.evaluate(()=>localStorage.getItem('zaamd-web.progress.v1.mission04')),'1');
 assert.equal(await loginPage.evaluate(()=>localStorage.getItem('zaamd-web.progress.v1.mission03')),'1');
 assert.equal(await loginPage.evaluate(()=>localStorage.getItem('classic-only')),'keep');
 await loginPage.goto(base+'/rear-home');
 await loginPage.frameLocator('#rearLineHomeFrame').locator('#backgroundShopOpen').waitFor();
 assert.equal(await loginPage.evaluate(()=>localStorage.getItem('zaamd-web.progress.v1.mission04')),'1');

 // Exercise the real generated classic-entry script in mobile Chromium.
 // Both origins are intercepted: no requests to production, no production flag changes.
 for(const scenario of ['ready','unready','false','invalid','timeout','pointer','keyboard','hash','classic','disabled']){
  const switchCtx=await browser.newContext({viewport:{width:384,height:800},isMobile:true,hasTouch:true});
  try{
   const p=await switchCtx.newPage();
   const target='https://rear-launch.invalid/rear-home';
   const source='https://dreixbefehl-collab.github.io/Zaamd-Web/';
   const oldUrl=source+(scenario==='classic'?'?classic=1':'')+'#training';
   const fixture='<!doctype html><meta name="viewport" content="width=device-width"><button id="useClassic">遊ぶ</button><script>localStorage.setItem("zaamd-web.progress.v1.training","1");localStorage.setItem("zaamd-web.progress.v1.mission01","1");localStorage.setItem("unrelated","private-local");</script>'+staticLaunchScript(scenario!=='disabled',target);
   let probes=0,visits=0,seen,release,finished;
   const observed=new Promise(r=>{seen=r}),gate=new Promise(r=>{release=r}),done=new Promise(r=>{finished=r});
   const deferred=['pointer','keyboard','hash'].includes(scenario);
   await p.route(source+'*',route=>route.fulfill({contentType:'text/html',body:fixture}));
   await p.route('https://rear-launch.invalid/**',async route=>{
    if(new URL(route.request().url()).pathname==='/rear-home-ready'){
     probes++;seen();
     try{
      assert.equal(route.request().method(),'GET');
      if(deferred)await gate;
      if(scenario==='timeout')await pause(2800);
      await route.fulfill({status:scenario==='unready'?503:200,headers:{'Access-Control-Allow-Origin':'https://dreixbefehl-collab.github.io','Cache-Control':'no-store','Content-Type':'application/json'},body:scenario==='invalid'?'not-json':JSON.stringify({ready:!['unready','false'].includes(scenario)})});
     }catch(e){if(scenario!=='timeout')throw e}finally{finished()}
    }else{
     visits++;await route.fulfill({contentType:'text/html',body:'<!doctype html><p>new home</p>'});
    }
   });
   await p.goto(oldUrl);
   if(['classic','disabled'].includes(scenario)){
    await pause(200);assert.equal(probes,0,scenario);assert.equal(visits,0,scenario);assert.equal(p.url(),oldUrl,scenario);continue;
   }
   await Promise.race([observed,pause(5000).then(()=>{if(!probes)throw Error('missing launch probe: '+scenario)})]);
   if(scenario==='pointer')await p.locator('#useClassic').dispatchEvent('pointerdown');
   if(scenario==='keyboard')await p.keyboard.press('Enter');
   if(scenario==='hash')await p.evaluate(()=>{location.hash='manual'});
   release();
   await done;
   if(scenario==='ready'){
    await p.waitForURL(target+'#rear-progress-v1=training,mission01&view=training',{timeout:5000});
    assert.equal(visits,1);assert.equal(await p.evaluate(()=>localStorage.getItem('unrelated')),null);
   }else{
    await pause(200);assert.equal(visits,0,scenario);assert.equal(p.url(),scenario==='hash'?source+'#manual':oldUrl,scenario);
    assert.equal(await p.evaluate(()=>localStorage.getItem('zaamd-web.progress.v1.mission01')),'1',scenario);
   }
   assert.equal(probes,1,scenario);
  }finally{await switchCtx.close()}
 }
 console.log('Classic launch: mobile success, fallback, timeout, interaction cancellation and loop guard passed');

 await loginContext.close();
 await ctx.close();

 // The preceding local tests share one IP. Let its unchanged 30/minute window reset.
 await pause(61000);
 // Isolated local member and anonymous guest: consent, separate sessions, legal
 // preparation, a completed result, and a single CHIP receipt.
 const memberAcc=await good(post('/account-api/register',{name:'対戦検証騎士',password:'local test only 123',agreed:true}));
 const memberCookie=memberAcc.cookie.split(';')[0],guestCookie=await joinGuest(),outsider=await joinGuest();
 await good(post('/rear-presence',{status:'waiting'},guestCookie));
 const memberRoster=(await good(post('/rear-presence',{status:'waiting'},memberCookie))).body.roster;
 const memberRow=memberRoster.find(x=>x.name==='対戦検証騎士');
 assert.ok(memberRow);
 const invite=(await good(post('/rear-challenge',{action:'send',target:memberRow.likeTarget},guestCookie))).body.challenges[0];
 assert.equal(invite.state,'pending');
 assert.equal((await post('/rear-challenge',{action:'accept',id:invite.id},outsider)).status,404);
 const inbox=(await good(post('/rear-presence',{status:'waiting'},memberCookie))).body.challenges;
 assert.equal(inbox[0].id,invite.id);assert.equal(inbox[0].role,'recipient');
 await good(post('/rear-challenge',{action:'accept',id:invite.id},memberCookie));
 const guestSession=(await good(post('/rear-challenge',{action:'enter',id:invite.id},guestCookie))).body.session;
 const memberSession=(await good(post('/rear-challenge',{action:'enter',id:invite.id},memberCookie))).body.session;
 assert.equal(guestSession.code,memberSession.code);assert.notEqual(guestSession.token,memberSession.token);
 assert.equal((await post('/rear-challenge',{action:'enter',id:invite.id},outsider)).status,404);
 const call=(session,action,extra={})=>good(post('/test-api/'+action,{code:session.code,token:session.token,...extra}));
 const initial=(await call(memberSession,'status')).body;
 assert.equal(initial.players.host.name,'名無しの騎士');assert.equal(initial.players.guest.name,'対戦検証騎士');
 assert.equal(initial.rewards.win,0);
 assert.equal(initial.watch,undefined);
 const preWatch=(await good(post('/rear-presence',{status:'waiting'},outsider))).body.roster.find(x=>x.name==='対戦検証騎士');assert.equal(preWatch.watchId,undefined);
 await call(guestSession,'ready');
 let v=(await call(memberSession,'ready')).body;assert.equal(v.game.phase,'rps');
 assert.ok(v.expiresAt-Date.now()>59*60000);
 const round=v.game.round;
 await call(guestSession,'hand',{value:'rock',round});
 await call(memberSession,'hand',{value:'paper',round});
 await call(memberSession,'unit',{value:'KING'});
 await call(guestSession,'unit',{value:'KNIGHT'});
 await call(memberSession,'side',{value:'white'});
 for(const [index,value] of [[27,'king'],[31,'servant'],[32,'guard'],[33,'fighter']])await call(memberSession,'place',{side:'white',index,value});
 await call(memberSession,'confirm',{side:'white'});
 for(const [index,value] of [[7,'knight'],[1,'scholar'],[2,'general'],[3,'officer']])await call(guestSession,'place',{side:'black',index,value});
 v=(await call(guestSession,'confirm',{side:'black'})).body;
 assert.equal(v.game.phase,'battle');assert.equal(v.watch.count,0);
 const watchRow=(await good(post('/rear-presence',{status:'waiting'},outsider))).body.roster.find(x=>x.name==='対戦検証騎士');assert.match(watchRow.watchId,/^[0-9a-f-]{36}$/);
 const snapshot=(await good(post('/rear-watch-api',{action:'read',id:watchRow.watchId},outsider))).body.snapshot;
 assert.equal(snapshot.cells.length,35);assert.equal(snapshot.revision,v.game.battle.revision);
 assert.equal((await post('/rear-watch-api',{action:'read',id:watchRow.watchId},memberCookie)).status,403);
 assert.equal((await post('/rear-watch-api',{action:'read',id:watchRow.watchId},outsider)).status,429);
 assert.equal((await call(memberSession,'status')).body.watch.count,1);
 await good(post('/rear-watch-api',{action:'leave',id:watchRow.watchId},outsider));
 assert.equal((await call(memberSession,'status')).body.watch.count,0);
 await call(guestSession,'leave');
 const won=(await call(memberSession,'status')).body;
 assert.equal(won.game.battle.result.winner,'white');assert.equal(won.rewards.win,10);
 const balance=await good(post('/account-api/profile',{},memberCookie));
 assert.equal(balance.body.player.chips,memberAcc.body.player.chips+10);
 assert.equal(balance.body.player.wins,memberAcc.body.player.wins+1);
 await call(memberSession,'status');
 const repeated=await good(post('/account-api/profile',{},memberCookie));
 assert.equal(repeated.body.player.chips,balance.body.player.chips);assert.equal(repeated.body.player.wins,balance.body.player.wins);
 const monthly=await fetch(base+'/account-ranking',{cache:'no-store'});assert.equal(monthly.status,200);const monthRank=await monthly.json();assert.equal(monthRank.monthlyTop.find(p=>p.name==='対戦検証騎士')?.earned,10);
 await call(memberSession,'leave');
 assert.equal((await post('/rear-watch-api',{action:'read',id:watchRow.watchId},outsider)).status,404);
 console.log('Real local REAR LINE invitation, anonymous match, preparation, victory CHIP and exactly-once settlement passed');
 console.log('Actual Worker enabled mode: separate guest cookies, registered priority, chat, like inbox, zero CHIP and mobile UI passed');
}catch(e){console.error(logs);throw e}
finally{if(browser)await browser.close();proc.kill();await pause(500);await rm(dir,{recursive:true,force:true});await rm(cfg,{force:true});await rm(community,{force:true})}
