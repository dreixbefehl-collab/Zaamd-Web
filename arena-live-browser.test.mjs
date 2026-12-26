import {withScreenSettings} from './screen-settings.mjs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {rearLinePreviewPage} from './rear-line-preview.mjs';
import {withRefreshGuard} from './refresh-guard.mjs';
import {makeArenaPage} from './arena-lobby.mjs';
import {makeArenaWatchPage} from './arena-live-page.mjs';
import {watchPage,missionWatchPage} from './rear-line-watch-page.mjs';
import {rearHomePage} from './rear-line-home.mjs';
import {testPage} from './friend-test-page.mjs';
import {makeCpuPage} from './friend-cpu-page.mjs';
import {makeGamerPreviewPage} from './friend-gamer-preview-page.mjs';
import {withArenaStartNotice} from './arena-start-notice.mjs';
import {accountPage} from './player-page.mjs';
import {withCharacterGuide,characterGuideLines} from './rear-line-character-guide.mjs';
import {withHomeMenuGuide} from './rear-line-menu-guide.mjs';
import {withRearMusic} from './rear-line-music.mjs';
import {readFileSync} from 'node:fs';
import {createLevelProgress} from './level-progress.mjs';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
const id='12345678-1234-1234-1234-123456789abc',errors=[];
const characterOnly=process.env.CHARACTER_GUIDE_ONLY==='1';
try{
 if(!characterOnly){
 for(const [width,height] of [[320,640],[360,740],[393,780]]){
  const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true});
  const cells=Array.from({length:35},()=>[]);cells[0]=[{k:'king',side:'black',lv:1,form:1}];cells[34]=[{k:'knight',side:'white',lv:2,form:2}];
  const snapshot={id,cells,score:{white:1.5,black:1.5},round:1,revision:1,turn:'white',result:null};
  const profiles={black:{name:'BLACK PLAYER',icon:'guest',unit:'KING'},white:{name:'WHITE PLAYER',icon:'guest',unit:'KNIGHT'}},audience=Array.from({length:12},(_,i)=>({name:'VIEWER '+i,icon:'guest',ref:'viewer-'+i}));
  let reads=0,connections=0,wire,cheers=0;const hasPrediction=width!==320,outcome=width===360?'CORRECT':'NO_CONTEST';await context.routeWebSocket('wss://arena.test/arena-socket**',ws=>{connections++;wire=ws;ws.onMessage(m=>{if(m==='nice'){cheers++;ws.send(JSON.stringify({type:'nice',id,seq:cheers,name:'VIEWER 8',sender:'viewer-8',cooldownMs:5000}));ws.send(JSON.stringify({type:'nice-remaining',remaining:2-cheers,cooldownMs:5000}))}});ws.send(JSON.stringify({type:'board',snapshot,profiles,audience,niceRemaining:2,cooldownMs:0,hasPrediction}))});await context.route('**/*',async route=>{
   const url=new URL(route.request().url());if(url.origin==='https://arena.test'&&url.pathname==='/arena-watch')return route.fulfill({contentType:'text/html; charset=utf-8',body:makeArenaWatchPage()});
   if(url.origin==='https://arena.test'&&url.pathname==='/arena-api'){reads++;assert.equal(route.request().postDataJSON().action,'receipt');return route.fulfill({contentType:'application/json',body:JSON.stringify({accepted:true,stake:{amount:5,currency:'CHIP',side:'white'},outcome,credit:{chip:5,expect:outcome==='CORRECT'?5:0}})})}
   return route.abort();
  });
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto('https://arena.test/arena-watch#'+id);
  await page.locator('#watchBoard>div').nth(34).waitFor();
  const info=await page.evaluate(()=>{const b=document.querySelector('#watchBoard').getBoundingClientRect(),black=document.querySelector('#blackProfile').getBoundingClientRect(),white=document.querySelector('#whiteProfile').getBoundingClientRect(),nice=document.querySelector('#arenaNice').getBoundingClientRect(),back=document.querySelector('#watchBack').getBoundingClientRect(),a=document.querySelector('#arenaAudience');return {blackBottom:black.bottom,boardTop:b.top,boardBottom:b.bottom,whiteTop:white.top,niceBottom:nice.bottom,backBottom:back.bottom,height:innerHeight,scroll:a.scrollWidth>a.clientWidth,bodyOverflow:document.documentElement.scrollWidth>innerWidth}});
  console.log(width,height,info);
  assert.ok(info.blackBottom<=info.boardTop&&info.boardBottom<=info.whiteTop);
  assert.ok(info.niceBottom<=info.height&&info.backBottom<=info.height+1);
  assert.equal(info.scroll,true);assert.equal(info.bodyOverflow,false);
  assert.equal(await page.locator('#watchBoard>div').count(),35);
  assert.match(await page.locator('#watchBoard>div').first().locator('img').getAttribute('src'),/black_king\.png$/);
  assert.match(await page.locator('#watchBoard>div').last().locator('img').getAttribute('src'),/white_knight_2\.png$/);
  const boardMeasure=()=>page.locator('#watchBoard').evaluate(el=>{const b=el.getBoundingClientRect();return {width:b.width,top:b.top,scroll:scrollY}});
  const stableInitial=await boardMeasure();
  const before=reads;
  await page.locator('#arenaFlip').click();
  assert.equal(await page.locator('#arenaFlip').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('#watchScore').evaluate(b=>b.previousElementSibling.id),'whiteProfile');
  assert.deepEqual(await boardMeasure(),stableInitial,'flipping must not move the board');
  assert.equal(await page.locator('#watchBoard').evaluate(b=>b.nextElementSibling.id),'blackProfile');
  assert.equal(await page.locator('#watchBoard').evaluate(b=>getComputedStyle(b).transform),'matrix(-1, 0, 0, -1, 0, 0)');
  await page.locator('#arenaFlip').click();
  assert.equal(await page.locator('#watchScore').evaluate(b=>b.previousElementSibling.id),'blackProfile');
  assert.deepEqual(await boardMeasure(),stableInitial,'flipping back must not move the board');
  assert.equal(await page.locator('#arenaFlip').getAttribute('aria-pressed'),'false');
  assert.equal(reads,before);assert.equal(reads,0);assert.equal(connections,1);
  await page.locator('#arenaNice').click();await page.locator('#arenaNiceOverlay').waitFor();assert.match(await page.locator('#arenaNiceOverlay').textContent(),/By VIEWER 8/);assert.equal(await page.locator('#arenaNiceOverlay').evaluate(e=>getComputedStyle(e).pointerEvents),'none');assert.match(await page.locator('#arenaAudience>div').first().textContent(),/VIEWER 8/);assert.ok(await page.locator('#arenaNice').isDisabled());await page.waitForFunction(()=>document.querySelector('#arenaNice').textContent.includes('残り1回'));assert.equal(cheers,1);await page.locator('#arenaNiceOverlay').waitFor({state:'detached'});assert.ok(await page.locator('#arenaNice').isDisabled());await page.waitForFunction(()=>!document.querySelector('#arenaNice').disabled,{},{timeout:8000});await page.locator('#arenaNice').click();await page.waitForFunction(()=>document.querySelector('#arenaNice').textContent.includes('残り0回'));assert.equal(cheers,2);
  const moved=structuredClone(snapshot);moved.revision=2;moved.round=2;moved.cells[1]=moved.cells[0];moved.cells[0]=[];wire.send(JSON.stringify({type:'board',snapshot:moved}));await page.getByText('TURN 2 ｜ WHITE',{exact:true}).waitFor();assert.equal(await page.locator('#watchBoard>div').first().locator('img').count(),0);assert.match(await page.locator('#watchBoard>div').nth(1).locator('img').getAttribute('src'),/black_king\.png$/);
  assert.match(await page.locator('#blackProfile').textContent(),/BLACK PLAYER/);wire.send(JSON.stringify({type:'audience',audience:audience.slice(0,2)}));await page.waitForFunction(()=>document.querySelector('#arenaCount').textContent==='2');
  const stableAfter=await boardMeasure();console.log('ARENA watch board stability audit',JSON.stringify({width,height,before:stableInitial,after:stableAfter}));
  assert.deepEqual(stableAfter,stableInitial,'NICE, audience and board updates must not move the board');
  wire.send(JSON.stringify({type:'board',snapshot:{...moved,revision:3,result:{winner:'white',reason:'投了'}}}));await page.getByText('WHITE VICTORY ｜ 投了',{exact:true}).waitFor();if(hasPrediction){await page.locator('#arenaResultTitle').getByText(outcome==='CORRECT'?'的中！':'NO CONTEST',{exact:true}).waitFor();assert.equal(reads,1);assert.match(await page.locator('#arenaResultDetail').textContent(),/5 CHIP返還/)}else{assert.equal(reads,0);assert.equal(await page.locator('#arenaResult').isVisible(),false)}
  assert.ok(await page.locator('#arenaNice').isDisabled());await context.close();
 }
 // Start notification: 8 full-width characters and 8 Latin characters at mobile widths.
 for(const width of [280,320,360,393]){
  const context=await browser.newContext({viewport:{width,height:640},isMobile:true,hasTouch:true});
  let wire,requests=0;
  await context.routeWebSocket('wss://arena.test/arena-notice-socket',ws=>{wire=ws});
  await context.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.origin==='https://arena.test'){requests++;return route.fulfill({contentType:'text/html; charset=utf-8',body:withArenaStartNotice('<html lang="ja"><head><base href="https://dreixbefehl-collab.github.io/Zaamd-Web/"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><button id="under">TEST</button></body></html>')})}
   return route.abort();
  });
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.goto('https://arena.test/');await page.waitForFunction(()=>document.readyState==='complete');
  for(let i=0;!wire&&i<30;i++)await new Promise(r=>setTimeout(r,100));assert.ok(wire);
  const players={white:{name:'天地玄黄宇宙洪荒',icon:'king'},black:{name:'ABCDEFGH',icon:'knight'}};
  for(const [kind,label,noticeId] of [['CPU','CPUバトル ｜ GAMER Lv.5',id],['ONLINE','プレイヤーバトル','22345678-1234-1234-1234-123456789abc']]){
   wire.send(JSON.stringify({type:'arena-start',id:noticeId,kind,players}));
   const note=page.locator('.arena-start-notice');await note.getByText(label,{exact:true}).waitFor();
   assert.deepEqual(await note.locator('.arena-start-player span').allTextContents(),[players.white.name,players.black.name]);
   assert.equal(await note.locator('img').count(),2);
   assert.equal(await note.locator('img').first().evaluate(e=>getComputedStyle(e).opacity),'0.62');
   assert.equal(await note.locator('a').evaluate(a=>a.href),'https://arena.test/arena-intro#'+noticeId);
   assert.ok(await note.evaluate(e=>{const b=e.getBoundingClientRect();return b.left>=0&&b.right<=innerWidth&&[...e.querySelectorAll('.arena-start-player span')].every(n=>n.scrollWidth<=n.clientWidth&&getComputedStyle(n).textOverflow!=='ellipsis')}));
  }
  assert.equal(requests,1);await context.close();
 }
 // Real browser reload: restore the selected lobby view, not the menu.
 {
  const context=await browser.newContext({viewport:{width:360,height:740},isMobile:true,hasTouch:true});
  await context.route('**/*',async route=>{const u=new URL(route.request().url());
   if(u.origin==='https://arena.test'&&u.pathname==='/arena')return route.fulfill({contentType:'text/html; charset=utf-8',body:withRefreshGuard(makeArenaPage())});
   if(u.origin==='https://arena.test'&&u.pathname==='/practice')return route.fulfill({contentType:'text/html; charset=utf-8',body:withRefreshGuard('<html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0}main{height:1100px}</style></head><body><main>CPU setup</main><script>parent.postMessage({type:"zaamd-practice-height",height:1150},location.origin)</script></body></html>')});
   if(u.origin==='https://arena.test'&&u.pathname==='/arena-api')return route.fulfill({contentType:'application/json',body:JSON.stringify({active:false})});
   return route.abort();
  });
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto('https://arena.test/arena');
  assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).overscrollBehaviorY),'none');
  await page.locator('#arenaSolo').click();await page.waitForURL('**/arena?view=solo');await page.reload();await page.locator('#practiceArea').waitFor();
  assert.equal(await page.frameLocator('#practiceFrame').locator('main').textContent(),'CPU setup');
  await page.waitForFunction(()=>document.querySelector('#practiceFrame').getBoundingClientRect().height===1150);
  assert.equal(await page.frameLocator('#practiceFrame').locator('html').evaluate(el=>getComputedStyle(el).overscrollBehaviorY),'auto');
  assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).overscrollBehaviorY),'none');
  // Touch drag starts in the middle of the expanded iframe, not the page margins.
  const cdp=await context.newCDPSession(page);
  async function drag(from,to){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:180,y:from}]});for(let i=1;i<=12;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:180,y:Math.round(from+(to-from)*i/12)}]});await page.waitForTimeout(20)}await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
  await page.evaluate(()=>scrollTo(0,0));await drag(540,180);await page.waitForFunction(()=>scrollY>100);
  const scrolled=await page.evaluate(()=>scrollY);await drag(180,540);await page.waitForFunction(previous=>scrollY<previous-80,scrolled);await cdp.detach();
  await page.locator('#arenaBack').click();await page.waitForURL('**/arena');await page.locator('#arenaLive').click();await page.waitForURL('**/arena?view=live');await page.reload();await page.locator('#arenaWatchPanel').waitFor();
  await page.locator('#arenaBack').click();await page.waitForURL('**/arena');await page.reload();await page.locator('#arenaMenu').waitFor();await context.close();
 }

 // REAR LINE uses a real nested roster scroll area inside the home iframe.
 {
  const context=await browser.newContext({viewport:{width:360,height:740},isMobile:true,hasTouch:true});
  const roster=Array.from({length:12},(_,i)=>({name:'TEST '+i,icon:'guest',online:true,status:'waiting',comment:'Test player'}));
  await context.route('**/*',async route=>{const u=new URL(route.request().url());
   if(u.origin==='https://arena.test'&&u.pathname==='/rear-scroll-test')return route.fulfill({contentType:'text/html; charset=utf-8',body:withRefreshGuard('<html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}iframe{display:block;width:100%;height:580px;border:0}</style></head><body><div style="height:40px">HOME</div><iframe id="rearLineHomeFrame" src="/rear-line?embedded=1"></iframe><div style="height:1200px">MENU</div></body></html>')});
   if(u.origin==='https://arena.test'&&u.pathname==='/rear-line')return route.fulfill({contentType:'text/html; charset=utf-8',body:withRefreshGuard(rearLinePreviewPage(roster,{embedded:true,guest:true}))});
   return route.abort();
  });
  const page=await context.newPage();await page.goto('https://arena.test/rear-scroll-test');
  const frame=page.frameLocator('#rearLineHomeFrame'),list=frame.locator('#rearRosterScroll');
  await list.waitFor();
  assert.equal(await frame.locator('html').evaluate(el=>getComputedStyle(el).overscrollBehaviorY),'auto');
  assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).overscrollBehaviorY),'none');
  assert.equal(await list.evaluate(el=>getComputedStyle(el).overscrollBehaviorY),'auto');
  assert.equal(await frame.locator('#rearChat').count(),1); // Current comment form, not the retired chat list.
  assert.equal(await frame.locator('#rearChatList').count(),0);
  await list.evaluate(el=>{el.scrollTop=el.scrollHeight});
  const rect=await list.boundingBox();assert.ok(rect&&rect.height>100);
  const cdp=await context.newCDPSession(page),x=Math.round(rect.x+rect.width/2),from=Math.round(rect.y+rect.height-20),to=Math.round(rect.y+20);
  const before=await page.evaluate(()=>scrollY+document.querySelector('iframe').contentWindow.scrollY);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:from}]});
  for(let i=1;i<=12;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:Math.round(from+(to-from)*i/12)}]});await page.waitForTimeout(20)}
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForFunction(before=>scrollY+document.querySelector('iframe').contentWindow.scrollY>before+40,before);await cdp.detach();await context.close();
 }

 // Mobile registration imports existing guest progress and shows one receipt.
 {
  const context=await browser.newContext({viewport:{width:360,height:740},isMobile:true,hasTouch:true});
  const owner='f'.repeat(32),missionKey='zaamd.mission.levels.v2.mission02.guest',gamerKey='zaamd.gamer.levels.v3.guest.KING';
  let receipt=null,registrations=0,arenaPublished=0;
  const player={name:'新人',chips:62,wins:0,losses:0,net:0,icon:'guest',ownedIcons:[]};
  await context.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.origin!=='https://arena.test')return route.abort();
   if(u.pathname==='/player')return route.fulfill({contentType:'text/html; charset=utf-8',body:accountPage});
   if(u.pathname==='/account-api/profile')return route.fulfill({status:receipt?200:401,contentType:'application/json',body:JSON.stringify(receipt?{player,guestTransfer:receipt}:{error:'invalid_credential'})});
   if(u.pathname==='/account-api/register'){
    registrations++;const data=route.request().postDataJSON();
    assert.deepEqual(data.guestProgress.missions,{mission02:2});
    assert.deepEqual(data.guestProgress.gamer,{KING:4});
    receipt={...data.guestProgress,owner,awarded:62,missionAwarded:12,gamerAwarded:50};
    return route.fulfill({contentType:'application/json',body:JSON.stringify({player,guestTransfer:receipt})});
   }
   if(u.pathname==='/arena-api'){const data=route.request().postDataJSON();assert.equal(data.owner,owner);assert.equal(data.action,'cpu-entry');if(data.mode==='read')return route.fulfill({contentType:'application/json',body:JSON.stringify({enabled:true,units:[]})});assert.equal(data.mode,'publish');assert.deepEqual(data.entry,{version:1,unit:'KING',level:5,evidence:[['h:1234567890abcdef',1]]});arenaPublished++;return route.fulfill({contentType:'application/json',body:JSON.stringify({enabled:true,unit:'KING',level:5,changed:true})});}
   return route.abort();
  });
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.goto('https://arena.test/player');await page.locator('#guest').waitFor();
  await page.evaluate(({missionKey,gamerKey})=>{const saved=n=>JSON.stringify({version:3,cleared:n,stages:[[],[],[],[]],base:[[],[],[],[],[]],recent:[]});localStorage.setItem(missionKey,saved(2));localStorage.setItem(gamerKey,JSON.stringify({...JSON.parse(saved(4)),stages:[[['h:1234567890abcdef',1]],[],[],[]]}))},{missionKey,gamerKey});
  await page.reload();await page.locator('#guestTransferPreview').waitFor();
  assert.equal(await page.locator('#guestChipAmount').textContent(),'62');assert.equal(await page.locator('#guestTransferBreakdown').textContent(),'MISSION 12 CHIP / GAMER 50 CHIP');
  await page.locator('#name').fill('新人');await page.locator('#password').fill('test password');await page.locator('#passwordConfirm').fill('test password');await page.locator('#agreement').check();await page.locator('#register button').click();
  await page.locator('#guestTransferResult').waitFor();assert.equal(await page.locator('#guestTransferAward').textContent(),'＋62');assert.equal(await page.locator('#chips').textContent(),'62');assert.equal(await page.locator('#guestTransferAwardBreakdown').textContent(),'MISSION 12 CHIP / GAMER 50 CHIP');
  const saved=await page.evaluate(({owner,missionKey,gamerKey})=>({mission:localStorage.getItem('zaamd.mission.levels.v2.mission02.'+owner),gamer:localStorage.getItem('zaamd.gamer.levels.v3.'+owner+'.KING'),guest:localStorage.getItem(missionKey),guestGamer:localStorage.getItem(gamerKey)}),{owner,missionKey,gamerKey});
  assert.equal(createLevelProgress({getItem:()=>saved.mission},'test').status().cleared,2);assert.equal(createLevelProgress({getItem:()=>saved.gamer},'test').status().cleared,4);assert.equal(saved.guest,null);assert.equal(saved.guestGamer,null);
  await page.waitForFunction(()=>document.querySelector('#guestTransferMessage').textContent.includes('ARENA出場データを同期しました'));assert.equal(arenaPublished,1);
  await page.reload();await page.locator('#profile').waitFor();assert.equal(await page.locator('#guestTransferResult').isVisible(),false);assert.equal(registrations,1);assert.equal(arenaPublished,1);await context.close();
 }

 }
 // Character tour: voluntary display, all approved dialogue, replay and milestones.
 {
 const context=await browser.newContext({viewport:{width:360,height:740},isMobile:true,hasTouch:true});
 // Deterministic media state; verify orchestration without fetching copyrighted audio or relying on autoplay policy.
 await context.addInitScript(()=>{const states=new WeakMap();Object.defineProperty(HTMLMediaElement.prototype,'paused',{configurable:true,get(){return !states.get(this)}});HTMLMediaElement.prototype.play=function(){states.set(this,true);this.dispatchEvent(new Event('play'));return Promise.resolve()};HTMLMediaElement.prototype.pause=function(){const was=states.get(this);states.set(this,false);if(was)this.dispatchEvent(new Event('pause'))}});
 const home=withCharacterGuide(withHomeMenuGuide(readFileSync('index.html','utf8')));
 const mission=withCharacterGuide(readFileSync('mission03.html','utf8'),'mission03');
 assert.ok(home.includes("zaamd-character-training-clear"));assert.ok(mission.includes("zaamd-character-mission03-clear"));
 const fixture='<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><audio id="bgm" preload="none" src="original.mp3"></audio><header><div id="playerHub"><a class="db-btn">PLAYER</a></div><div id="rearLineHome">REAR LINE</div></header><nav aria-label="公開予定のコンテンツ"><article><button id="trOpen">TRAINING</button></article><article><h2>ONLINE</h2></article><article><h2>EXPECT Z ARENA</h2></article></nav><section id="trPage" hidden><div id="trLesson"></div></section></body></html>';
 let profileCalls=0;
 await context.route('**/*',async route=>{const u=new URL(route.request().url());
 if(u.origin==='https://arena.test'&&u.pathname==='/rear-home')return route.fulfill({contentType:'text/html; charset=utf-8',body:withScreenSettings(withCharacterGuide(fixture))});
 if(u.origin==='https://arena.test'&&u.pathname==='/mission03')return route.fulfill({contentType:'text/html; charset=utf-8',body:withCharacterGuide("<html><head><meta name='viewport' content='width=device-width,initial-scale=1'></head><body><script>function finish(w){if(w==='white')progressWrite('mission03');}function progressRead(k){return !!localStorage.getItem(k)}function progressWrite(k){localStorage.setItem(k,'1')}</script></body></html>",'mission03')});
 if(u.origin==='https://arena.test'&&u.pathname==='/account-api/profile'){profileCalls++;return route.fulfill({status:401,contentType:'application/json',body:'{}'})}
 return route.abort()});
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto('https://arena.test/rear-home');assert.equal(await page.locator('#characterGuide').isVisible(),false);await page.locator('#characterGuideOpen').click();await page.locator('#characterGuide').waitFor();
 assert.equal(await page.locator('#characterGuideBgm').textContent(),'♫ BGM ON');assert.match(await page.locator('#characterGuideAudio').getAttribute('src'),/community-04\.mp3$/);
 await page.locator('#characterGuideBgm').click();assert.equal(await page.locator('#characterGuideBgm').textContent(),'♫ BGM OFF');
 await page.locator('#characterGuideBgm').click();assert.equal(await page.locator('#characterGuideBgm').textContent(),'♫ BGM ON');
 await page.locator('#characterGuide #zaamdScreenOpen').click();await page.locator('#zaamdScreenBottom').focus();await page.keyboard.press('ArrowRight');await page.locator('#zaamdScreenDone').click();assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('zaamd-web.screen.v1')).bottom),5);await page.locator('#characterGuide #zaamdScreenOpen').click();await page.locator('#zaamdScreenReset').click();await page.locator('#zaamdScreenDone').click();
 await page.setViewportSize({width:360,height:520});
 const lines=characterGuideLines();assert.equal(lines.length,31);
 assert.deepEqual([...new Set(lines.map(l=>l.id))],['welcome','training','mission','gamer','player','chip','online','rear','arena','end']);assert.deepEqual([...new Set(characterGuideLines('training').map(l=>l.id))],['player','chip']);assert.deepEqual([...new Set(characterGuideLines('mission03').map(l=>l.id))],['gamer']);assert.ok(lines.some(l=>l.copy.includes('EXPECTかCHIP')));assert.ok(lines.every(l=>!l.copy.includes('エクスペクト')));
 for(let i=0;i<lines.length;i++){
 const l=lines[i];assert.equal(await page.locator('#characterGuideSpeaker').textContent(),l.speaker);assert.equal(await page.locator('#characterGuideText').textContent(),l.copy);
 assert.ok(await page.locator('#characterGuide').evaluate(el=>{const b=el.getBoundingClientRect(),c=document.getElementById('characterGuideControls').getBoundingClientRect();return b.left>=0&&b.right<=innerWidth+1&&b.top>=0&&b.bottom<=innerHeight-48&&c.bottom<=b.bottom+1}));
 await page.locator('#characterGuideNext').click();
 }
 assert.equal(await page.locator('#characterGuide').isVisible(),false);assert.equal(await page.locator('#characterGuideAudio').evaluate(a=>a.paused),true);assert.equal(await page.locator('#bgm').evaluate(a=>a.paused),true);
 await page.reload();assert.equal(await page.locator('#characterGuide').isVisible(),false);await page.locator('#bgm').evaluate(a=>a.play());
 await page.getByRole('button',{name:'キャラクターによる交流サイト案内ガイド'}).click();await page.locator('#characterGuide').waitFor();
 assert.equal(await page.locator('#bgm').evaluate(a=>a.paused),true);assert.equal(await page.locator('#characterGuideBgm').textContent(),'♫ BGM ON');
 await page.locator('#characterGuideNext').click();await page.locator('#characterGuidePrev').click();assert.equal(await page.locator('#characterGuideSpeaker').textContent(),'ブル');await page.locator('#characterGuideBgm').click();await page.locator('#characterGuideClose').click();
 assert.equal(await page.locator('#bgm').evaluate(a=>a.paused),true);assert.equal(await page.evaluate(()=>localStorage.getItem('zaamd-web.bgm.v1')),'off');assert.equal(await page.locator('#bgm').getAttribute('src'),'original.mp3');assert.equal(await page.locator('#characterGuideAudio').evaluate(a=>a.paused),true);
 await page.evaluate(()=>{document.querySelector('#trPage').hidden=false;window.dispatchEvent(new Event('zaamd-character-training-clear'))});await page.locator('#characterGuide').waitFor();assert.equal(await page.locator('#characterGuideChapter').textContent(),'PLAYER登録');assert.equal(await page.locator('#characterGuideBgm').textContent(),'♫ BGM OFF');assert.equal(profileCalls,1);await page.locator('#characterGuideClose').click();
 await page.goto('https://arena.test/mission03');await page.evaluate(()=>finish('black'));assert.equal(await page.locator('#characterGuide').isVisible(),false);
 await page.evaluate(()=>finish('white'));await page.locator('#characterGuide').waitFor();assert.equal(await page.locator('#characterGuideChapter').textContent(),'CPU戦・GAMER育成');await page.locator('#characterGuideClose').click();
 await page.evaluate(()=>finish('white'));assert.equal(await page.locator('#characterGuide').isVisible(),false);await context.close();
 }
 if(!characterOnly){
 // Menu music: exercise the production transform and original music code in isolation.
 {
 const ctx=await browser.newContext({viewport:{width:360,height:740},isMobile:true,hasTouch:true});
 await ctx.addInitScript(()=>{const states=new WeakMap();let activated=false;Object.defineProperty(HTMLMediaElement.prototype,'paused',{configurable:true,get(){return !states.get(this)}});document.addEventListener('click',()=>{activated=true},{capture:true});HTMLMediaElement.prototype.play=function(){if(!activated)return Promise.reject(new Error('autoplay blocked'));states.set(this,true);this.dispatchEvent(new Event('play'));return Promise.resolve()};HTMLMediaElement.prototype.pause=function(){const was=states.get(this);states.set(this,false);if(was)this.dispatchEvent(new Event('pause'))}});
 const raw=readFileSync('index.html','utf8'),from=raw.indexOf("const audio=document.getElementById('bgm')"),to=raw.indexOf('const units=',from);assert.ok(from>=0&&to>from);
 const mini='<html><head></head><body><button id="bgmToggle">BGM</button><button id="lcBGM">BGM</button><button id="gesture">操作</button><div id="trMusicName"></div><div id="lcMusicName"></div><audio id="bgm" preload="none"></audio><iframe id="rearLineHomeFrame"></iframe><script>(()=>{'+raw.slice(from,to)+'const units=[];})();</script></body></html>';
 await ctx.route('**/*',route=>new URL(route.request().url()).pathname==='/music-test'?route.fulfill({contentType:'text/html; charset=utf-8',body:withRearMusic(mini,readFileSync('sound.html','utf8'))}):route.abort());
 const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto('https://music.test/music-test');
 await p.waitForFunction(()=>document.getElementById('rearMusicState').textContent.includes('最初の操作'));
 assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('zaamd-web.rear-music.v1')).on),true);
 await p.locator('#gesture').click();await p.waitForFunction(()=>!document.getElementById('bgm').paused);
 await p.locator('#bgmToggle').click();assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('zaamd-web.rear-music.v1')).on),false);
 await p.reload();await p.locator('#gesture').click();assert.equal(await p.locator('#bgm').evaluate(a=>a.paused),true);await ctx.close();
 }

 // Board stability audit: measure actual LOCAL placement, selection and both players' turns.
 for(const [width,height] of [[320,520],[360,740],[393,780]]){
  const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true});
  const home='https://local-audit.test/rear-home';
  const published=withRefreshGuard(withScreenSettings(rearHomePage(readFileSync('index.html','utf8'),home,readFileSync('sound.html','utf8'))));
  await ctx.route('**/*',route=>{const p=new URL(route.request().url()).pathname;return p==='/rear-home'?route.fulfill({contentType:'text/html; charset=utf-8',body:published}):p.endsWith('/battle-effects.js')?route.fulfill({contentType:'application/javascript',body:readFileSync('battle-effects.js','utf8')}):route.abort()});
  const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(home);
  if(await page.locator('#characterGuide').isVisible()){await page.locator('#characterGuide').evaluate(d=>d.close());}

  await page.locator('#lcOpen').click();await page.getByRole('button',{name:'KNIGHT',exact:true}).click();await page.getByRole('button',{name:'KNIGHT',exact:true}).click();await page.getByRole('button',{name:'先攻 WHITE',exact:true}).click();
  const board=page.locator('#lcBoard'),cells=board.locator('button'),measure=()=>board.evaluate(el=>{const b=el.getBoundingClientRect();return {width:b.width,top:b.top,scroll:scrollY}});
  for(const [side,slots] of [['white',[27,31,32,33]],['black',[7,1,2,3]]]){
   const commands=page.locator(side==='white'?'#lcActions':'#lcBlackActions');
   for(const [i,name] of ['騎','博','将','官'].entries()){await commands.getByRole('button',{name,exact:true}).click();await cells.nth(slots[i]).click()}
   await commands.getByRole('button',{name:'配置確定',exact:true}).click();
  }
  const initial=await measure();await cells.nth(27).click();const whiteSelected=await measure();
  await page.locator('#lcActions').getByRole('button',{name:'変形 2',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#lcBlack').classList.contains('active'));
  const blackTurn=await measure();await cells.nth(7).click();const blackSelected=await measure();
  await page.locator('#lcBlackActions').getByRole('button',{name:'変形 2',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#lcWhite').classList.contains('active'));
  const whiteTurn=await measure();assert.match(await cells.nth(27).locator('img').getAttribute('src'),/white_knight_2\.png$/);assert.match(await cells.nth(7).locator('img').getAttribute('src'),/black_knight_2\.png$/);
  console.log('LOCAL board stability audit',JSON.stringify({width,height,initial,whiteSelected,blackTurn,blackSelected,whiteTurn}));
  assert.ok(initial.width>0&&Number.isFinite(initial.top));
  for(const m of [whiteSelected,blackTurn,blackSelected,whiteTurn])assert.deepEqual(m,initial,'LOCAL selection and turn change must not move board');
  await ctx.close();
 }
 // REAR LINE live battle and unlocked mission observation: real render on incoming snapshots.
 for(const [width,height] of [[320,520],[360,740],[393,780]])for(const kind of ['battle','mission','arena']){
  const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true});
  await ctx.addInitScript(()=>localStorage.setItem('zaamd-web.progress.v1.training','1'));
  const cells=Array.from({length:35},()=>[]);cells[0]=[{k:'king',side:'black',lv:1}];cells[34]=[{k:'knight',side:'white',lv:1,form:1}];
  cells[12]=[{k:'soldier',side:'black',lv:1},{k:'king',side:'black',lv:1}];cells[22]=[{k:'soldier',side:'black',lv:1},{k:'knight',side:'white',lv:1}];
  const first={id,revision:1,cells,score:{white:0,black:0},round:1,turn:'white'},next=structuredClone(first);next.cells[12]=[next.cells[12][0]];next.cells[22]=[next.cells[22][1]];next.cells[33]=next.cells[34];next.cells[34]=[];next.revision=2;next.round=2;next.turn='black';next.score.white=1.5;
  let wire,reads=0;
  if(kind==='mission')await ctx.routeWebSocket('wss://watch-audit.test/rear-mission-socket**',ws=>{wire=ws;ws.send(JSON.stringify({type:'board',board:first}))});
  if(kind==='arena')await ctx.routeWebSocket('wss://watch-audit.test/arena-socket**',ws=>{wire=ws;ws.send(JSON.stringify({type:'board',snapshot:first,profiles:{black:{name:'BLACK',unit:'KING'},white:{name:'WHITE',unit:'KNIGHT'}},audience:[],niceRemaining:2}))});
  const published=withRefreshGuard(withScreenSettings(kind==='mission'?missionWatchPage:kind==='arena'?makeArenaWatchPage():watchPage,'watch'));
  await ctx.route('**/*',route=>{const p=new URL(route.request().url()).pathname;if(p==='/watch')return route.fulfill({contentType:'text/html; charset=utf-8',body:published});if(p==='/rear-watch-api'){reads++;return route.fulfill({contentType:'application/json',body:JSON.stringify({snapshot:reads===1?first:next,pollMs:15000})})}return route.abort()});
  const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
  if(kind==='battle')await page.clock.install();
  await page.goto('https://watch-audit.test/watch#'+id+(kind==='mission'?',mission':''));
  const board=page.locator('#watchBoard');await board.locator('div').nth(34).locator('img').waitFor();
  const measure=()=>board.evaluate(el=>{const b=el.getBoundingClientRect();return {width:b.width,top:b.top,scroll:scrollY}});
  const before=await measure();
  for(const [i,label,color] of [[12,'合流','rgb(105, 240, 174)'],[22,'制圧','rgb(224, 64, 251)']]){const cell=board.locator(':scope > div').nth(i);assert.equal(await cell.locator('.watch-stack-state').textContent(),label);assert.equal(await cell.locator('img').count(),2);assert.equal(await cell.evaluate(e=>getComputedStyle(e,'::after').borderTopColor),color);assert.equal(await cell.evaluate(e=>getComputedStyle(e,'::after').animationName),'zaamd-stack-glow')}
  if(kind==='arena'){await page.locator('#arenaFlip').click();assert.deepEqual(await measure(),before,'published ARENA flip');await page.locator('#arenaFlip').click();assert.deepEqual(await measure(),before,'published ARENA flip back')}
  if(kind==='mission')wire.send(JSON.stringify({type:'board',board:next}));else if(kind==='arena')wire.send(JSON.stringify({type:'board',snapshot:next,audience:[{name:'VIEWER',icon:'guest',ref:'viewer'}]}));else await page.clock.fastForward(16000);
  await page.getByText('TURN 2 ｜ BLACK',{exact:true}).waitFor();await board.locator('div').nth(33).locator('img').waitFor();
  const after=await measure();console.log('Published watch board stability audit',JSON.stringify({width,height,kind,before,after}));
  assert.ok(before.width>0&&after.width>0);assert.deepEqual(after,before,kind+' live update must not move board');assert.equal(await board.locator('.watch-stack-state').count(),0);await ctx.close();
 }

 // Check the actual stylesheet of every standalone mission and every shared battle renderer.
 {
  const ctx=await browser.newContext({viewport:{width:360,height:740},isMobile:true,hasTouch:true});
  const p=await ctx.newPage();
  const fixtures=[...['index.html','mission.html','mission02.html','mission03.html','mission04.html','mission05.html','mission06.html','mission07.html','mission08.html','mission08win.html'].map(name=>[name,readFileSync(name,'utf8'),'lcBoard']),['TRAINING',readFileSync('index.html','utf8'),'trBoard'],['PVP',testPage,'pboard'],['CPU',makeCpuPage(),'pboard'],['GAMER',makeGamerPreviewPage({rewards:true,levels:true}),'pboard']];
  for(const [name,html,id] of fixtures){
   const styles=[...html.matchAll(/<style\b[^>]*>[\s\S]*?<\/style>/gi)].map(m=>m[0]).join('');
   const remote=id==='pboard',markup=remote?'<button id="merged"><small class="under merged">合流</small></button><button id="suppressed"><small class="under suppressed">制圧</small></button>':'<button id="merged" class="tr-merged">合流</button><button id="suppressed" class="tr-suppressed">制圧</button>';
   await p.setContent('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">'+styles+'<div id="'+id+'">'+markup+'<button id="single">単独</button></div>');
   const state=key=>p.locator('#'+key).evaluate(el=>{const s=getComputedStyle(el,'::after');return {animation:s.animationName,color:s.borderTopColor,events:s.pointerEvents,width:el.getBoundingClientRect().width}});
   assert.equal((await state('merged')).color,'rgb(105, 240, 174)',name);assert.equal((await state('suppressed')).color,'rgb(224, 64, 251)',name);
   assert.equal((await state('merged')).animation,'zaamd-stack-glow',name);assert.equal((await state('suppressed')).animation,'zaamd-stack-glow',name);assert.equal((await state('single')).animation,'none',name);assert.equal((await state('merged')).events,'none',name);
   const width=(await state('merged')).width;await p.locator('#merged').evaluate(el=>el.classList.add('selected'));assert.equal((await state('merged')).animation,'none',name);assert.equal((await state('merged')).width,width,name);
   await p.locator('#merged').evaluate(el=>{el.classList.remove('selected');el.classList.add('target')});assert.equal((await state('merged')).animation,'none',name);
   await p.emulateMedia({reducedMotion:'reduce'});assert.equal((await state('suppressed')).animation,'none',name);assert.equal((await state('suppressed')).color,'rgb(224, 64, 251)',name);await p.emulateMedia({reducedMotion:'no-preference'});
   console.log('stack glow style passed',name);
  }
  await ctx.close();
 }
 }
 assert.deepEqual(errors,[]);
 console.log('Arena compact observation browser checks passed.');
}finally{await browser.close()}
