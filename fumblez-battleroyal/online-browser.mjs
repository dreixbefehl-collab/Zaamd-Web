// Actual Chromium + local authenticated Wrangler worker. Test-only asset proxy.
// No production account, network or wallet mutations.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright-core';
export async function checkOnlineBrowser({workerOrigin,cookie,root=resolve('/tmp/br-worker-staged'),broadcastId=null,participantMatchId=null,testPrediction=false,ownerPreview=false,fourPreview=false}){
 const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.mjs':'text/javascript','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
 // HTTP loopback cannot reliably install __Host secure cookies in CDP.
 // Use a test-only alias, forwarding the actual issued session to Wrangler.
 const alias='br-test-session=local-browser-fixture';
 let predictionTestActive=false;const posts=[];
 const server=createServer(async(req,res)=>{
  try{
   if(['/battleroyal-api','/arena-api','/battleroyal-preview-api'].includes(req.url)&&req.method==='POST'){
    posts.push(req.url);if(ownerPreview&&req.url!=='/battleroyal-preview-api'){res.writeHead(403,{'Content-Type':'application/json'}).end(JSON.stringify({error:'live_api_forbidden'}));return;}
    if(!(req.headers.cookie??'').split(';').map(x=>x.trim()).includes(alias)){res.writeHead(401,{'Content-Type':'application/json'}).end(JSON.stringify({error:'unauthorized'}));return;}
    const chunks=[];for await(const chunk of req)chunks.push(chunk);
    const body=Buffer.concat(chunks),payload=JSON.parse(body.toString()),action=payload.action;
    if(fourPreview&&(req.url!=='/battleroyal-api'||action!=='shop'||payload.input?.mode!=='read')){res.writeHead(403,{'Content-Type':'application/json'}).end(JSON.stringify({error:'unexpected_four_write'}));return;}
    const route=predictionTestActive&&action==='prediction'?'/__br-prediction-test':req.url;
    const r=await fetch(workerOrigin+route,{method:'POST',headers:{'Content-Type':'application/json',Origin:workerOrigin,Cookie:cookie},body});
    const data=await r.text();res.writeHead(r.status,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(data);return;
   }
   // Serve public assets through the real Worker gate. The proxy only adapts test cookies.
   const pathname=new URL(req.url,'http://localhost').pathname;
   const privateView=ownerPreview||fourPreview;
   const asset=await fetch(workerOrigin+(privateView?pathname:'/battleroyal'+pathname),{method:req.method,headers:privateView?{Cookie:cookie}:{}});
   const headers={'Content-Type':asset.headers.get('content-type')??'application/octet-stream','Cache-Control':'no-store'};
   for(const k of ['content-security-policy','x-content-type-options','referrer-policy'])if(asset.headers.has(k))headers[k]=asset.headers.get(k);
   res.writeHead(asset.status,headers).end(Buffer.from(await asset.arrayBuffer()));
  }catch{if(!res.headersSent)res.writeHead(404);res.end();}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:384,height:fourPreview?740:640},isMobile:true,hasTouch:true,deviceScaleFactor:1,...(fourPreview?{reducedMotion:'reduce'}:{})});
  await context.addCookies([{name:'br-test-session',value:'local-browser-fixture',url:origin+'/',httpOnly:true}]);
  const page=await context.newPage(),errors=[],responses=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',async r=>{if(r.url()===origin+'/battleroyal-api'){try{responses.push({request:r.request().postDataJSON(),status:r.status(),body:await r.json()});}catch{}}});
  if(fourPreview){
   // Decode actual checked-in MP3 bytes instead of a silent PCM substitute.
   // No external network, and no production account or wallet writes.
   const menu='1Dawn After the War (Remastered).mp3',battle='Fumblez1.mp3',musicBase='https://dreixbefehl-collab.github.io/Zaamd-Web/';
   const tracks=new Map([[menu,await readFile(menu)],[battle,await readFile(battle)]]);
   await context.route(musicBase+'**',async route=>{const file=decodeURIComponent(new URL(route.request().url()).pathname.slice('/Zaamd-Web/'.length));const bytes=tracks.get(file);if(!bytes)return route.abort();await route.fulfill({contentType:'audio/mpeg',body:bytes});});
   await page.addInitScript(({menu,battle})=>{
    localStorage.setItem('zaamd-web.bgm.v1','on');
    localStorage.setItem('zaamd-web.rear-music.v1',JSON.stringify({file:menu,on:true,mode:'repeat'}));
    localStorage.setItem('fumblez.battle-bgm-bag.v1',JSON.stringify({previous:'../Fumblez2.mp3',queue:['../'+battle]}));
   },{menu,battle});
   await page.goto(origin+'/fumblez-preview/fumblez-four-unit/index.html',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>!document.querySelector('#start-streak').disabled&&document.querySelectorAll('.editor-slot').length===4&&[...document.querySelectorAll('.editor-slot img')].every(i=>i.complete&&i.naturalWidth>0));
   const bgm=page.locator('header .br-bgm-toggle');await bgm.tap();await bgm.tap();
   await page.waitForFunction(menu=>{const a=document.querySelector('audio');return a&&decodeURIComponent(a.src).endsWith('/'+menu)&&a.readyState>=2&&!a.paused&&a.currentTime>.1&&a.duration>10;},menu);
   await page.locator('#open-shop').tap();
   await page.waitForFunction(()=>document.querySelector('#shared-shop [data-purchase="inma"]')?.textContent==='購入済み');
   await page.locator('#shared-shop > button').tap();
   await page.locator('#start-streak').tap();
   await page.waitForFunction(battle=>{const a=document.querySelector('audio');return a&&decodeURIComponent(a.src).endsWith('/'+battle)&&a.readyState>=2&&!a.paused&&a.currentTime>.1&&a.duration>10;},battle);
   assert.equal(await page.locator('#board .four-unit').count(),8);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   page.once('dialog',d=>d.accept());await page.locator('#back').tap();await page.locator('#editor').waitFor({state:'visible'});
   await page.waitForFunction(menu=>{const a=document.querySelector('audio');return a&&decodeURIComponent(a.src).endsWith('/'+menu)&&!a.paused&&a.readyState>=2;},menu);
   assert.ok(posts.length>0&&posts.every(p=>p==='/battleroyal-api'));assert.deepEqual(errors,[]);
   await context.close();console.log('Four-unit authenticated Worker browser: actual cards, owned INMA, eight fighters, real MP3 menu/battle playback and return, read-only test traffic passed.');return;
  }
  await page.goto(origin+(ownerPreview?'/battleroyal-preview/online.html':'/online.html'),{waitUntil:'domcontentloaded'});
  if(ownerPreview){
   await page.waitForFunction(()=>!document.querySelector('#start').disabled&&document.querySelector('#setup').dataset.cardAssets==='ready'&&document.querySelector('#machineArt').naturalWidth>0);
   for(const id of ['join','ranking','openShop','defenseCount'])assert.equal(await page.locator('#'+id).isVisible(),false,id);
   assert.equal(await page.locator('#openGuide').isVisible(),true);
   assert.equal(await page.locator('#openGuide').getAttribute('href'),'./deck-practice.html');
   const ruleLink=page.locator('a[href="./deck-rules.html"]');
   assert.equal(await ruleLink.isVisible(),true);
   await ruleLink.tap();
   await page.waitForFunction(()=>document.querySelectorAll('#pilotRules .rule-pilot').length===17&&[...document.querySelectorAll('img[data-rule-asset],#pilotRules img')].every(i=>i.complete&&i.naturalWidth>0));
   assert.equal(await page.locator('main > section').count(),7);
   assert.ok(await page.locator('main figure').count()>=60);
   assert.match(await page.locator('#dice').innerText(),/命中判定ダイス/);
   assert.doesNotMatch(await page.locator('main').innerText(),/DFモード|SPモード|SPによる振り直し|自動防御配分/);
   const returnMenu=page.locator('#rule-menu-return a');
   for(const fraction of [0,.5,1]){await page.evaluate(f=>window.scrollTo(0,(document.documentElement.scrollHeight-innerHeight)*f),fraction);assert.ok(await returnMenu.evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight+1&&r.height>=44&&document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===e;}),'RULE return stays tappable at every scroll position');}
   await returnMenu.tap();
   await page.waitForFunction(()=>!document.querySelector('#start').disabled&&document.querySelector('#setup').dataset.cardAssets==='ready');
   await page.locator('#openGuide').tap();await page.locator('#practiceCards .practice-pick').first().waitFor({state:'visible'});
   await page.locator('#practiceIntro a').tap();await page.waitForFunction(()=>!document.querySelector('#start').disabled&&document.querySelector('#setup').dataset.cardAssets==='ready');
   assert.match(await page.locator('#wallet').innerText(),/参照のみ.*50 CHIP/);
   assert.match(await page.locator('#sharedRun').innerText(),/試遊専用/);
   await page.locator('#deckEdit').tap();const editor=page.locator('.br-deck-editor'),list=editor.locator('[data-token^="deck:"]');
   assert.equal(await list.count(),12);await list.first().tap();await list.first().tap();assert.equal(await list.count(),11);
   const add=editor.locator('[data-token="pool:shield"]');await add.tap();await add.tap();assert.equal(await list.count(),12);
   await editor.getByRole('button',{name:'保存',exact:true}).tap();await editor.waitFor({state:'hidden'});
   const localDeck=await page.evaluate(()=>{const key=Object.keys(localStorage).find(k=>k.startsWith('zaamd.br.owner-preview.deck.v1:'));return JSON.parse(localStorage.getItem(key));});
   assert.equal(localDeck.filter(x=>x==='shield').length,2);
   // Simulate a slow script load after reload. The initial HTML must not permit a dead tap.
   let releaseScript;const scriptGate=new Promise(r=>{releaseScript=r;});
   const scriptUrl=origin+'/battleroyal-preview/online.mjs';
   await page.route(scriptUrl,async route=>{await scriptGate;await route.continue();});
   try{await page.reload({waitUntil:'commit'});await page.locator('#start').waitFor({state:'visible'});assert.equal(await page.locator('#start').isDisabled(),true);}finally{releaseScript();}
   // Wait for the held request to finish before removing the interception.
   await page.waitForFunction(()=>!document.querySelector('#start').disabled&&document.querySelector('#setup').dataset.cardAssets==='ready'&&document.querySelector('#sharedRun').textContent.includes('試遊専用'));
   await page.unroute(scriptUrl);
   const call=async(mode,button)=>{const pending=page.waitForResponse(r=>r.url()===origin+'/battleroyal-preview-api'&&r.request().postDataJSON()?.action==='cpu'&&r.request().postDataJSON()?.input.mode===mode);await button.tap();const r=await pending;assert.equal(r.status(),200,await r.text());return r.json();};
   const started=await call('start',page.locator('#start'));assert.equal(started.match.unifiedCombat,true);assert.equal(started.match.ring.length,3);assert.deepEqual(started.draft.deck,localDeck);
   await page.locator('#game').waitFor({state:'visible'});assert.equal(await page.locator('#ring .fighter').count(),3);
   const paused=await call('pause',page.locator('#pause'));assert.equal(paused.paused,true);await page.locator('#setup').waitFor({state:'visible'});
   await page.reload();await page.waitForFunction(()=>!document.querySelector('#start').disabled&&document.querySelector('#sharedRun').textContent.includes('試遊記録'));
   const resumed=await call('resume',page.locator('#start'));assert.equal(resumed.matchId,paused.matchId);assert.deepEqual(resumed.match.players,paused.match.players);
   await page.locator('#game').waitFor({state:'visible'});await call('pause',page.locator('#pause'));await page.locator('#setup').waitFor({state:'visible'});
   page.once('dialog',d=>d.accept());const ended=await call('end',page.locator('#end'));assert.equal(ended.match,null);
   assert.ok(posts.length>0&&posts.every(p=>p==='/battleroyal-preview-api'),JSON.stringify(posts));assert.deepEqual(errors,[]);
   await context.close();console.log('Owner preview browser: gated assets, read-only wallet, isolated local deck, three-player CPU start/pause/reload/resume/end, no live API calls passed.');return;
  }
  if(participantMatchId){
   await page.locator('#game').waitFor({state:'visible'});
   assert.match(await page.locator('#run').innerText(),/対人戦/);
   const first=responses.find(x=>x.request.action==='pvp'&&x.body.id===participantMatchId);
   assert.ok(first);assert.equal(first.body.match.rulesVersion,2);
   assert.equal(await page.locator('#ring .br-deck-stack').count(),3);
   await page.locator('#pause').tap();await page.locator('#setup').waitFor({state:'visible'});
   if(testPrediction){
    await page.waitForFunction(()=>document.querySelector('#wallet').textContent==='50 CHIP');
    await page.locator('#openShop').tap();
    assert.deepEqual(await page.locator('.br-picker-card').evaluateAll(es=>es.map(e=>e.dataset.cardId)),['bull-master','emperor-master','arkin-master','kul-master','inma']);
    const purchased=page.locator('.br-picker-card[data-card-id="inma"]');assert.equal(await purchased.getAttribute('data-owned'),'true');assert.equal(await purchased.locator('.br-owned-label').innerText(),'購入済み');assert.match(await purchased.locator('img').evaluate(e=>getComputedStyle(e).filter),/brightness\(0\.42\)/);
    await purchased.tap();assert.equal(await page.locator('.br-card-picker').getByRole('button',{name:'購入済み'}).isDisabled(),true);
    await page.locator('.br-card-picker').getByRole('button',{name:'閉じる'}).tap();
   }
   await page.locator('#watchOwn').tap();await page.locator('#game').waitFor({state:'visible'});
   if(testPrediction){
    await page.waitForFunction(()=>document.querySelector('#run').textContent.includes('ARENA 勝敗予想'));
    assert.equal(await page.locator('#ring .fighter').count(),0);
    assert.ok(!responses.some(x=>x.request.action==='spectate'));
    const form=page.locator('#spectatorPredictionForm');await form.waitFor({state:'visible'});
    const seats=form.locator('.br-prediction-seat');assert.equal(await seats.count(),3);
    assert.deepEqual(await seats.evaluateAll(es=>es.map(e=>[e.style.gridRow,e.style.gridColumn])),[['1','2'],['3','3'],['3','1']]);
    assert.equal(await form.locator('button[type=submit]').isDisabled(),true);assert.equal(await seats.locator('img').count(),3);
    const selected=await seats.nth(1).getAttribute('data-seat');await seats.nth(1).tap();await form.locator('input').fill('5');
    const submitted=page.waitForResponse(r=>r.url()===origin+'/battleroyal-api'&&r.request().postDataJSON()?.action==='prediction'&&r.request().postDataJSON()?.input.mode==='stake');
    await form.locator('button[type=submit]').tap();const stake=await submitted;assert.equal(stake.status(),200,await stake.text());
    const result=await stake.json();assert.equal(result.receipt.stake.amount,5);assert.equal(result.receipt.stake.seat,selected);assert.equal(result.receipt.wallet.chips,45);
    await page.waitForFunction(()=>document.querySelector('#spectatorReceiptPanel')?.textContent.includes('予想済 5 CHIP'));
    await page.locator('#closeSpectatorReceipt').tap();
   }
   await page.waitForFunction(()=>document.querySelector('#run').textContent.includes('ARENA 観戦'));
   assert.equal(await page.locator('#ring .fighter.me').count(),0);
   assert.equal(await page.locator('#ring .br-deck-stack').count(),3);
   assert.equal(await page.locator('.br-deck-choice-screen').count(),0);
   assert.equal(await page.locator('#choices button:not(#spectatorNice):not(#spectatorReceipt)').count(),0);
   const receipt=page.locator('#spectatorReceipt');await receipt.evaluate(e=>{window.__brReceiptNode=e;});
   await receipt.tap();await page.locator('#spectatorReceiptPanel').waitFor({state:'visible'});
   assert.match(await page.locator('#spectatorReceiptPanel').innerText(),testPrediction?/予想済 5 CHIP/:/予想なし/);
   assert.equal(await page.locator('#spectatorPredictionForm').count(),0);
   await page.locator('#closeSpectatorReceipt').tap();await page.locator('#spectatorReceiptPanel').waitFor({state:'detached'});
   assert.equal(await receipt.evaluate(e=>e===window.__brReceiptNode),true,'spectator receipt button must survive phase updates');
    const nice=page.locator('#spectatorNice');
   if(await nice.isEnabled()){
    const response=page.waitForResponse(r=>r.url()===origin+'/battleroyal-api'&&r.request().postDataJSON()?.action==='spectate'&&r.request().postDataJSON()?.input.mode==='nice');
    await nice.tap();assert.equal((await response).status(),200);
    await page.waitForFunction(()=>document.querySelector('#spectatorNice').disabled);
   }
   await page.locator('#pause').tap();
   await page.waitForFunction(()=>!document.querySelector('#game').hidden&&document.querySelector('#run').textContent.includes('対人戦'));
   assert.equal(await page.locator('#ring .fighter.me').count(),1);
   assert.equal(new URL(page.url()).searchParams.has('broadcast'),false);
   assert.ok(responses.filter(x=>x.request.action==='pvp'&&x.body.kind==='match').every(x=>x.body.id===participantMatchId));
   if(testPrediction){
    await page.locator('#pause').tap();await page.locator('#setup').waitFor({state:'visible'});
    assert.equal(await page.locator('#latestPrediction').count(),0);
    const own=await page.evaluate(async()=>{const r=await fetch('/arena-api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'latest-receipts'})});if(!r.ok)throw Error('arena receipt '+r.status);return r.json()});
    assert.equal(own.battleroyal.stake.amount,5);assert.equal(own.wallet.chips,45);
    await page.locator('#resume').tap();await page.waitForFunction(()=>!document.querySelector('#game').hidden&&document.querySelector('#run').textContent.includes('対人戦'));
   }
   assert.deepEqual(errors,[]);await context.close();
   console.log('BattleRoyal participant browser: same PvP > menu > own broadcast > NICE > same PvP.');
   return;
  }
  await page.waitForFunction(()=>!document.querySelector('#start').disabled&&document.querySelector('#wallet').textContent.includes('CHIP')&&document.querySelector('#wallet').textContent!=='CHIP —');
  await page.waitForFunction(()=>document.querySelector('#setup')?.dataset.cardAssets==='ready'&&['machineArt','pilotArt'].every(id=>document.getElementById(id)?.naturalWidth>0));
  assert.equal(await page.locator('#assetStatus').count(),0);assert.doesNotMatch(await page.locator('#setup').innerText(),/カード画像\d+枚読み込み完了|カード素材を読み込み中/);
  await page.evaluate(()=>{window.nativePickerClicks=0;document.addEventListener('click',e=>{if(e.target.matches('#machine,#pilot'))window.nativePickerClicks++;},true);});
  for(const k of ['machine','pilot']){
   assert.ok(await page.locator('#'+k).evaluate(e=>e.hidden&&e.labels.length===0&&getComputedStyle(e).display==='none'),'native select cannot be activated by its image');
   await page.locator('#'+k+'Art').tap();await page.locator('.br-card-picker[open]').waitFor({state:'visible'});assert.equal(await page.locator('.br-card-picker[open]').count(),1);
   assert.equal(await page.evaluate(()=>window.nativePickerClicks),0,'no forwarded native select click');
   assert.ok(await page.locator('.br-card-picker[open] .br-picker-card').count()>0);
   await page.locator('.br-card-picker').getByRole('button',{name:'閉じる'}).tap();
  }
  await page.locator('#pilotPicker').tap();assert.equal(await page.locator('.br-picker-card[data-card-id="bull-master"]').count(),0);assert.deepEqual(await page.locator('.br-picker-card').evaluateAll(es=>es.map(e=>e.dataset.cardId)),['bull','oath','fan','gil','emperor','cannon','sword','shield','arkin','ray','jake','arts']);await page.locator('.br-card-picker').getByRole('button',{name:'閉じる'}).tap();await page.locator('#openShop').tap();assert.equal(await page.locator('.br-picker-card[data-card-id="bull-master"]').count(),1);await page.locator('.br-card-picker').getByRole('button',{name:'閉じる'}).tap();
  await page.locator('#machinePicker').tap();assert.deepEqual(await page.locator('.br-picker-card').evaluateAll(es=>es.map(e=>e.dataset.cardId)),['騎','博','将','官','帝','衛','王','士','軍']);await page.locator('.br-picker-card[data-card-id="将"]').tap();await page.locator('.br-card-picker').getByRole('button',{name:'このカードを選ぶ'}).tap();assert.equal(await page.locator('#machine').inputValue(),'将');await page.locator('#pilotPicker').tap();await page.locator('.br-picker-card[data-card-id="bull"]').tap();await page.locator('.br-card-picker').getByRole('button',{name:'このカードを選ぶ'}).tap();assert.equal(await page.locator('#pilot').inputValue(),'bull');
  await page.locator('#deckEdit').tap();const editor=page.locator('.br-deck-editor');
  const deckList=editor.locator('[data-token^="deck:"]');assert.equal(await deckList.count(),12);
  await deckList.first().tap();await deckList.first().tap();assert.equal(await deckList.count(),11);
  const add=editor.locator('[data-token="pool:shield"]');await add.tap();await add.tap();assert.equal(await deckList.count(),12);
  const saved=page.waitForResponse(r=>r.url()===origin+'/battleroyal-api'&&r.request().postDataJSON()?.action==='shop'&&r.request().postDataJSON()?.input.mode==='deck-save');
  await editor.getByRole('button',{name:'保存',exact:true}).tap();const saveResult=await saved;assert.equal(saveResult.status(),200);const savedDeck=(await saveResult.json()).deck;assert.equal(savedDeck.filter(x=>x==='shield').length,2);
  await editor.waitFor({state:'hidden'});
  await page.reload();await page.waitForFunction(()=>!document.querySelector('#start').disabled);await page.locator('#deckEdit').tap();assert.equal(await deckList.count(),12);await editor.getByRole('button',{name:'閉じる',exact:true}).tap();
  await page.locator('#start').tap();await page.locator('#game').waitFor({state:'visible'});
  const call=async(action,mode,button)=>{
   await button.waitFor({state:'visible'});
   const promise=page.waitForResponse(r=>r.url()===origin+'/battleroyal-api'&&r.request().postDataJSON()?.action===action&&r.request().postDataJSON()?.input.mode===mode);
   await button.tap();const r=await promise;assert.equal(r.status(),200);return r.json();
  };
  assert.equal(await page.locator('#ring .fighter > .who .fighter-profile-icon').count(),3);
  assert.ok(await page.locator('#ring .fighter.me .fighter-profile-name').innerText()!=='YOU');
  const paused=await call('cpu','pause',page.locator('#pause'));
  await page.locator('#setup').waitFor({state:'visible'});assert.ok(paused.paused);assert.equal(paused.match.rulesVersion,2);assert.deepEqual(paused.draft.deck,savedDeck);
  const home=page.locator('#backHome');assert.equal(await home.getAttribute('href'),'/rear-home');
  // The exit is reachable at either end of the scrollable menu, without ending the saved run.
  for(const bottom of [false,true]){
   await page.evaluate(b=>window.scrollTo(0,b?document.documentElement.scrollHeight:0),bottom);
   assert.ok(await home.evaluate(e=>{const r=e.getBoundingClientRect();return r.height>=44&&r.bottom<=innerHeight&&r.right<=innerWidth&&r.top>=0&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===e;}));
  }
  await page.route(origin+'/rear-home',route=>route.fulfill({contentType:'text/html',body:'<title>Home fixture</title>ホーム'}));
  await home.tap();await page.waitForURL(origin+'/rear-home');
  await page.goto(origin+'/online.html');
  await page.waitForFunction(()=>!document.querySelector('#join').disabled&&document.querySelector('#sharedRun').textContent.includes('共通セーブ'));
  const resumed=await call('cpu','resume',page.locator('#join'));
  assert.equal(resumed.matchId,paused.matchId);assert.equal(resumed.match.window.id,paused.match.window.id);assert.deepEqual(resumed.match.players,paused.match.players);
  await page.locator('#game').waitFor({state:'visible'});await page.waitForFunction(()=>document.querySelector('#run').textContent.includes('募集中'));
  const pausedAgain=await call('cpu','pause',page.locator('#pause'));await page.locator('#setup').waitFor({state:'visible'});
  const cpuOnly=await call('cpu','resume',page.locator('#start'));await page.locator('#game').waitFor({state:'visible'});
  assert.equal(cpuOnly.matchId,pausedAgain.matchId);assert.deepEqual(cpuOnly.match.players,pausedAgain.match.players);
  assert.doesNotMatch(await page.locator('#run').innerText(),/募集中/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.documentElement.scrollHeight<=innerHeight+1));
  assert.equal(await page.locator('#pause').innerText(),'中断・保存');
  // Force only a test account's result in the local Worker. Read/resume/next/end are real APIs.
  const finishLoss=async()=>{const fixture=await fetch(workerOrigin+'/__br-cpu-loss-fixture',{method:'POST',headers:{Cookie:cookie}});assert.equal(fixture.status,200);await page.reload();await page.waitForFunction(()=>!document.querySelector('#start').disabled&&document.querySelector('#sharedRun').textContent.includes('共通セーブ'));await call('cpu','resume',page.locator('#start'));await page.locator('.br-victory[data-outcome="defeat"]').waitFor({state:'visible'});assert.equal(await page.locator('#pause').innerText(),'終了');assert.equal(await page.locator('#choices').getByRole('button',{name:'再挑戦'}).count(),1);};
  await finishLoss();const retry=await call('cpu','next',page.locator('#choices').getByRole('button',{name:'再挑戦'}));assert.equal(retry.match.ring.length,3);assert.ok(retry.match.window);await page.waitForFunction(()=>document.querySelector('#pause').textContent==='中断・保存'&&document.querySelector('#game').dataset.phase!=='finished');
  await finishLoss();const ended=await call('cpu','end',page.locator('#pause'));assert.equal(ended.match,null);await page.locator('#setup').waitFor({state:'visible'});await page.waitForFunction(()=>document.querySelector('#end').hidden&&!document.querySelector('#machinePicker').disabled);await page.reload();await page.waitForFunction(()=>!document.querySelector('#start').disabled&&!document.querySelector('#sharedRun').textContent.includes('共通セーブ'));assert.equal(await page.locator('#end').isVisible(),false);
  if(broadcastId){
   // Spectator entry shares the exact board renderer, with no combat controls.
   await page.goto(origin+'/online.html?broadcast='+encodeURIComponent(broadcastId),{waitUntil:'domcontentloaded'});
   await page.locator('#game').waitFor({state:'visible'});
   await page.waitForFunction(()=>document.querySelector('#run').textContent.includes('ARENA 勝敗予想'));
   assert.equal(await page.locator('#ring .fighter').count(),0);
   await page.locator('#closeSpectatorReceipt').tap();await page.waitForFunction(()=>document.querySelector('#run').textContent.includes('ARENA 観戦'));
   await page.locator('#spectatorReceipt').tap();await page.locator('#spectatorReceiptPanel').waitFor({state:'visible'});assert.equal(await page.locator('#spectatorPredictionForm').count(),0);await page.locator('#closeSpectatorReceipt').tap();
   assert.equal(await page.locator('#choices button:not(#spectatorNice):not(#spectatorReceipt)').count(),0);
   assert.equal(await page.locator('#ring .fighter.me').count(),0);
   assert.equal(await page.locator('#spectatorNice').count(),1);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1));
   await page.locator('#pause').tap();await page.locator('#setup').waitFor({state:'visible'});
   assert.equal(new URL(page.url()).searchParams.has('broadcast'),false);
   assert.equal(await page.locator('#latestPrediction').count(),0);
   const latest=await page.evaluate(async()=>{const r=await fetch('/arena-api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'latest-receipts'})});if(!r.ok)throw Error('arena receipt '+r.status);return r.json()});assert.equal(latest.battleroyal.accepted,false);
  }
  assert.deepEqual(errors,[]);await context.close();
  console.log('BattleRoyal real online browser: CPU-only > pause > reload > ONLINE > pause > CPU-only, same match and HP, no queue in CPU-only, no page error or scroll.');
 }finally{await browser?.close();await new Promise(r=>server.close(r));}
}
