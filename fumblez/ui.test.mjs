import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {BATTLE_TRACKS} from './bgm.mjs';
import {resolve,extname,sep} from 'node:path';
const root=resolve('fumblez');
const mime={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp'};
const server=createServer(async(req,res)=>{
 try{const p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+sep))throw Error('path');res.setHeader('Content-Type',mime[extname(p)]??'application/octet-stream');res.end(await readFile(p));}catch{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true});
try{
test('all 22 original cards decode at exact size and battle loads original images',{skip:!existsSync(resolve(root,'cards/manifest.json'))},async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740},reducedMotion:'no-preference'});
 try{
  await page.goto(base+'/index.html');
  const info=await page.evaluate(async()=>{
   return Promise.all(Array.from({length:22},async(_,i)=>{
    const img=new Image();img.src='./cards/card-'+String(i+1).padStart(2,'0')+'.webp';await img.decode();
    return [img.naturalWidth,img.naturalHeight];
   }));
  });
  assert.deepEqual(info,Array.from({length:22},()=>[720,1019]));
  await page.locator('#start').click();
  await page.waitForFunction(()=>[...document.querySelectorAll('#board img')].length===16&&[...document.querySelectorAll('#board img')].every(i=>i.complete&&i.naturalWidth===720&&!i.hidden));
  assert.equal(await page.locator('#board .missing:visible').count(),0);
  const before=await page.locator('#board').boundingBox();
  await page.locator('#speed').selectOption('4');
  await page.locator('.die[data-locked="true"]').first().waitFor({timeout:10000});
  assert.deepEqual(await page.locator('#board').boundingBox(),before);
  console.log('Verified 22 original card images; all 16 live battle card images loaded.');
 }finally{await page.close();}
});
test('expansion preview decodes 25 new images and enforces team constraints in both picker modes',{skip:!existsSync(resolve(root,'cards/expansion-manifest.json'))},async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740},reducedMotion:'no-preference'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  const template=await readFile(resolve(root,'index.html'),'utf8');
  await page.route(base+'/expansion-preview',r=>r.fulfill({contentType:'text/html',body:template.replace('<body>','<body data-fumblez-expansion="1">')}));
  await page.goto(base+'/expansion-preview');
  const info=await page.evaluate(()=>Promise.all(Array.from({length:25},async(_,i)=>{const img=new Image();img.src='./cards/card-'+(i+23)+'.webp';await img.decode();return [img.naturalWidth,img.naturalHeight];})));
  assert.deepEqual(info,Array.from({length:25},()=>[1086,1536]));
  const pick=(slot,kind)=>page.locator('[data-pick-slot="'+slot+'"][data-pick-kind="'+kind+'"]');
  const grid=page.locator('#teamPickerGrid');
  const card=id=>grid.locator('[data-card-id="'+id+'"]');
  const choose=async(slot,kind,id)=>{await pick(slot,kind).click();await card(id).click();await page.locator('#teamPickerConfirm').click();};
  await choose(0,'machine','knight');await choose(1,'machine','knight');await choose(2,'machine','king');
  await pick(3,'machine').click();assert.equal(await grid.locator('.picker-card').count(),19);assert.ok(await card('knight').isDisabled());assert.ok(!await card('king').isDisabled());assert.ok(!await card('emperor').isDisabled());await card('king').click();await page.locator('#teamPickerConfirm').click();
  await pick(0,'pilot').click();assert.equal(await grid.locator('.picker-card').count(),26);assert.ok(await card('kur').isDisabled());assert.ok(await card('bull_alt').isDisabled());await page.locator('#teamPickerClose').click();
  await choose(0,'pilot','anna_leen');
  await page.locator('#blackTab').click();await pick(0,'pilot').click();assert.equal(await grid.locator('.picker-card').count(),22);for(const id of ['bull_alt','emperor_alt','arkin_alt','kur'])assert.equal(await card(id).count(),0);await page.locator('#teamPickerClose').click();
  await page.locator('#whiteTab').click();await page.locator('#simplePickerMode').click();
  const sel=page.locator('#slots .slot').nth(3).locator('select').first();assert.ok(!await sel.locator('option[value=king]').isDisabled());assert.equal(await sel.inputValue(),'king');assert.ok(!await sel.locator('option[value=emperor]').isDisabled());
  await page.locator('#openCards').click();assert.equal(await page.locator('#referenceContent .catalog-card').count(),47);await page.locator('#referenceBack').click();
  await page.locator('#start').click();await page.locator('#pause').click();
  await page.waitForFunction(()=>[...document.querySelectorAll('#board img')].length===16&&[...document.querySelectorAll('#board img')].every(i=>i.complete&&i.naturalWidth>0));
  assert.equal(await page.locator('#board .missing:visible').count(),0);
  assert.deepEqual(errors,[]);
 }finally{await page.close();}
});

test('expanded registered UI exchanges once, unlocks owned cards, and keeps old active streak picker',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740},reducedMotion:'reduce'});
 const errors=[],calls=[];page.on('pageerror',e=>errors.push(e.message));
 const {completeTeam,seededRandom}=await import('./engine.mjs');
 const team=completeTeam([],seededRandom(123)),old={best:5,current:5,bestTeam:team,team,pending:null,last:null};
 let wallet={chips:200,price:100,owned:[]};
 try{
  await page.route(base+'/index.html',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('<body>','<body data-arena-entry="1" data-fumblez-menu="1" data-fumblez-streak="1" data-fumblez-expansion="1">')});});
  await page.route(base+'/arena-api',async r=>{const input=r.request().postDataJSON();calls.push(input);
   if(input.action==='fumblez-shop'){if(input.mode==='exchange'&&!wallet.owned.includes(input.card))wallet={...wallet,chips:wallet.chips-100,owned:[...wallet.owned,input.card]};return r.fulfill({json:wallet});}
   if(input.action==='fumblez-streak')return r.fulfill({json:input.mode==='ranking'?{top:[]}:old});
   return r.fulfill({json:{version:1,ready:false,team:[{},{},{},{}],revision:0,updatedAt:0}});
  });
  await page.goto(base+'/index.html');await page.locator('#menuShop').click();
  const buy=page.locator('[data-shop-card="kur"]');
  await buy.waitFor();await page.waitForFunction(()=>!document.querySelector('[data-shop-card="kur"]').disabled);
  page.once('dialog',d=>d.accept());await buy.click();await page.waitForFunction(()=>document.querySelector('[data-shop-card="kur"]').textContent==='交換済み');
  assert.equal(wallet.chips,100);assert.equal(calls.filter(x=>x.mode==='exchange').length,1);
  await page.locator('#referenceBack').click();await page.locator('#menuCpu').click();
  await page.locator('[data-pick-slot="0"][data-pick-kind="pilot"]').click();
  assert.ok(!await page.locator('[data-card-id="kur"]').isDisabled());assert.ok(await page.locator('[data-card-id="bull_alt"]').isDisabled());
  await page.locator('[data-card-id="kur"]').click();await page.locator('#teamPickerConfirm').click();
  assert.match(await page.locator('[data-pick-slot="0"][data-pick-kind="pilot"]').textContent(),/クル/);
  await page.locator('#blackTab').click();await page.locator('[data-pick-slot="0"][data-pick-kind="pilot"]').click();assert.equal(await page.locator('#teamPickerGrid .picker-card').count(),23);assert.ok(!await page.locator('[data-card-id="kur"]').isDisabled());for(const id of ['bull_alt','emperor_alt','arkin_alt'])assert.equal(await page.locator('[data-card-id="'+id+'"]').count(),0);await page.locator('#teamPickerClose').click();
  await page.locator('#menuBack').click();await page.locator('#menuStreak').click();
  await page.waitForFunction(()=>document.querySelector('#streakStats').textContent.includes('連勝 5'));
  assert.ok(await page.locator('#slots').evaluate(e=>e.inert));assert.equal(await page.locator('#start').textContent(),'NEXT BATTLE');
  assert.deepEqual(errors,[]);
 }finally{await page.close();}
});
test('Fumblez actual presence client reports menu, editor, battle, return and watch; roster renders each label',async()=>{
 const {withPresence,STATUS_LABELS,validVisitStatus,presenceInterval,visitState}=await import('../rear-line-presence.mjs');
 const {rearLinePreviewPage}=await import('../rear-line-preview.mjs');
 const expected={fumblez:'FUMBLEZ滞在中',fumblez_edit:'FUMBLEZ編成中',fumblez_battle:'FUMBLEZ対戦中',fumblez_watch:'FUMBLEZ観戦中'};
 for(const [status,label] of Object.entries(expected)){
  assert.equal(STATUS_LABELS[status],label);assert.equal(validVisitStatus(status),true);assert.equal(presenceInterval(status,true,0),120000);
  assert.equal(visitState({id:'p',lastActive:1},{p:{at:1000,status}},2000).status,status);
  assert.equal(visitState({id:'p',lastActive:1},{p:{at:1000,status}},302000).status,'offline');
 }
 const page=await browser.newPage({viewport:{width:360,height:740},reducedMotion:'reduce'});
 const pulses=[];const errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  const template=await readFile(resolve(root,'index.html'),'utf8');
  const composed=(watch=false)=>withPresence(template.replace('<body>',watch?'<body data-arena-watch="1">':'<body data-arena-entry="1" data-fumblez-menu="1">'),true);
  await page.route(base+'/fumblez',r=>r.fulfill({contentType:'text/html',body:composed()}));
  await page.route(base+'/fumblez-watch',r=>r.fulfill({contentType:'text/html',body:composed(true)}));
  await page.route(base+'/rear-presence',r=>{pulses.push(r.request().postDataJSON().status);return r.fulfill({json:{ok:true}});});
  await page.addInitScript(()=>{localStorage.setItem('zaamd-web.bgm.v1','off');localStorage.setItem('fumblez.se','off');});
  await page.goto(base+'/fumblez');await page.locator('#fumblezMenu').waitFor({state:'visible'});
  const waitPulse=async status=>{await page.waitForFunction(()=>true);for(let i=0;i<120&&pulses.at(-1)!==status;i++)await new Promise(r=>setTimeout(r,100));assert.equal(pulses.at(-1),status);};
  await waitPulse('fumblez');
  await page.locator('#menuCpu').click();await waitPulse('fumblez_edit');
  await page.locator('#start').click();await page.locator('#pause').click();await waitPulse('fumblez_battle');
  await page.locator('#exit').click();await waitPulse('fumblez_edit');
  await page.locator('#menuBack').click();await waitPulse('fumblez');
  await page.goto(base+'/fumblez-watch');await waitPulse('fumblez_watch');
  const player={name:'Test',icon:'guest',comment:'test',wins:0,losses:0,net:0,online:true,status:'fumblez',title:null};
  await page.route(base+'/rear-line',r=>r.fulfill({contentType:'text/html',body:rearLinePreviewPage([player])}));
  await page.goto(base+'/rear-line');
  assert.equal(await page.locator('#onlineRoster small').textContent(),expected.fumblez);
  await page.locator('#onlineRoster .profile-open').click();
  for(const [status,label] of Object.entries(expected)){
   await page.evaluate(p=>window.dispatchEvent(new CustomEvent('zaamd-rear-roster',{detail:[p]})),{...player,status});
   assert.equal(await page.locator('#onlineRoster small').textContent(),label);
   assert.equal(await page.locator('#profileStatus').textContent(),label);
   assert.ok(await page.locator('#onlineRoster .roster-details').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  }
  assert.deepEqual(errors,[]);
 }finally{await page.close();}
});

test('card picker defaults to original card art, confirms or cancels, preserves limits and saves simple mode',async()=>{
 for(const viewport of [{width:320,height:520},{width:393,height:780}]){
  const page=await browser.newPage({viewport,reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto(base+'/index.html');
   const pick=(slot,kind)=>page.locator('[data-pick-slot="'+slot+'"][data-pick-kind="'+kind+'"]');
   const dialog=page.locator('#teamPicker'),grid=page.locator('#teamPickerGrid');
   assert.equal(await page.locator('#cardPickerMode').getAttribute('aria-pressed'),'true');
   assert.equal(await pick(0,'machine').count(),1);
   await pick(0,'machine').click();
   assert.equal(await grid.locator('.picker-card').count(),8);
   assert.equal(await grid.locator('img').count(),8);
   assert.equal(await grid.locator('[data-card-id=knight]').count(),1);
   assert.ok(await dialog.evaluate(d=>{const r=d.getBoundingClientRect();return r.width<=innerWidth&&r.height<=innerHeight&&d.scrollWidth<=d.clientWidth+1;}));
   await grid.locator('[data-card-id=knight]').click();
   assert.equal(await page.locator('#teamPickerDetail img').count(),3);
   assert.ok(await page.locator('#teamPickerConfirm').isVisible());
   assert.ok(await page.locator('#teamPickerConfirm').evaluate(b=>b.getBoundingClientRect().bottom<=innerHeight));
   await page.locator('#teamPickerBack').click();
   await grid.locator('[data-card-id=knight]').click();
   await page.locator('#teamPickerConfirm').click();
   assert.equal(await dialog.isVisible(),false);
   assert.match(await pick(0,'machine').textContent(),/騎/);
   await pick(1,'machine').click();assert.equal(await grid.locator('[data-card-id=knight]').isDisabled(),true);
   assert.match(await grid.locator('[data-card-id=knight]').textContent(),/使用上限/);
   await page.locator('#teamPickerClose').click();
   await pick(0,'pilot').click();
   assert.equal(await grid.locator('.picker-card').count(),12);
   await grid.locator('[data-card-id=bull]').click();
   await page.locator('#teamPickerConfirm').click();assert.match(await pick(0,'pilot').textContent(),/ブル・キル/);
   await pick(1,'pilot').click();assert.equal(await grid.locator('[data-card-id=bull]').isDisabled(),true);
   await page.locator('#teamPickerClose').click();
   for(const slot of [1,2,3]){await pick(slot,'machine').click();await grid.locator('[data-card-id=guard]').click();await page.locator('#teamPickerConfirm').click();}
   await pick(0,'machine').click();assert.equal(await grid.locator('[data-card-id=guard]').isDisabled(),true);await page.locator('#teamPickerClose').click();
   await page.locator('#simplePickerMode').click();
   assert.equal(await page.locator('#slots .slot').first().locator('select').first().inputValue(),'knight');
   await page.reload();
   assert.equal(await page.locator('#simplePickerMode').getAttribute('aria-pressed'),'true');
   assert.equal(await page.locator('#slots .slot').first().locator('select').nth(1).inputValue(),'bull');
   await page.locator('#cardPickerMode').click();await pick(0,'pilot').click();await page.locator('#teamPickerRandom').click();
   assert.match(await pick(0,'pilot').textContent(),/RANDOM/);
   await page.reload();assert.equal(await page.locator('#cardPickerMode').getAttribute('aria-pressed'),'true');
   assert.match(await pick(0,'machine').textContent(),/騎/);
   assert.deepEqual(errors,[]);
  }finally{await page.close();}
 }
});

test('mobile editor preserves explicit selections, rejects duplicates and invalid allocations; battle stays fixed',async()=>{
 for(const viewport of [{width:320,height:520},{width:360,height:740},{width:393,height:780},{width:853,height:384}]){
  const page=await browser.newPage({viewport,reducedMotion:'no-preference'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{if(localStorage.getItem('fumblez.picker-mode.v1')===null)localStorage.setItem('fumblez.picker-mode.v1','simple');});
  await page.goto(base+'/index.html');
  const slots=page.locator('#slots .slot');assert.equal(await slots.count(),4);
  await slots.nth(0).locator('select').nth(0).selectOption('knight');
  await slots.nth(0).locator('select').nth(1).selectOption('arts');
  assert.equal(await slots.nth(1).locator('select').nth(0).locator('option[value=knight]').isDisabled(),true);
  assert.equal(await slots.nth(1).locator('select').nth(1).locator('option[value=arts]').isDisabled(),true);
  await slots.nth(0).locator('summary').click();
  await slots.nth(0).getByLabel('騎：形態配分を固定').check();
  await slots.nth(0).getByLabel('騎：形態配分 壱式',{exact:true}).fill('10');
  await page.locator('#start').click();
  assert.match(await page.locator('#error').textContent(),/invalid allocation/);
  await slots.nth(0).getByLabel('騎：形態配分 弐式',{exact:true}).fill('0');
  await slots.nth(0).getByLabel('騎：形態配分 参式',{exact:true}).fill('0');
  await page.locator('#blackTab').click();
  await slots.nth(0).locator('select').nth(0).selectOption('general');
  await page.locator('#whiteTab').click();
  assert.equal(await slots.nth(0).locator('select').nth(0).inputValue(),'knight');
  await page.locator('#start').click();
  await page.locator('#battle').waitFor({state:'visible'});
  assert.equal(await page.locator('#board .card-cell').count(),16);
  const first=await page.locator('#board .card-cell').evaluateAll(xs=>xs.slice(0,4).map(e=>e.dataset.unit+':'+e.dataset.kind));
  assert.deepEqual(first,['black:0:pilot','black:0:machine','white:0:machine','white:0:pilot']);
  await page.waitForFunction(()=>document.querySelector('[data-unit="white:0"][data-kind="machine"] .card-name').textContent.includes('騎'));
  assert.match(await page.locator('[data-unit="white:0"][data-kind="machine"] .card-name').textContent(),/騎/);
  const geom=()=>page.evaluate(()=>{const b=document.getElementById('board').getBoundingClientRect();const c=document.querySelector('.controls').getBoundingClientRect();return {board:[b.x,b.y,b.width,b.height],bottom:c.bottom,viewport:innerHeight,scroll:document.documentElement.scrollHeight,scrollWidth:document.documentElement.scrollWidth,width:innerWidth};});
  const g=await geom();assert.ok(g.bottom<=g.viewport+1);assert.ok(g.scroll<=g.viewport+1);assert.ok(g.scrollWidth<=g.width+1);
  await page.locator('#speed').selectOption('4');
  await page.locator('.die[data-locked="true"]').first().waitFor({timeout:10000});
  await page.locator('#pause').click();
  const still=await page.locator('#status').textContent();
  await page.waitForTimeout(200);
  assert.equal(await page.locator('#status').textContent(),still);
  assert.deepEqual((await geom()).board,g.board);
  await page.locator('#pause').click();
  await page.locator('#exit').click();
  await page.locator('#editor').waitFor({state:'visible'});
  assert.equal(await slots.nth(0).locator('select').nth(0).inputValue(),'knight');
  assert.deepEqual(errors,[]);
  console.log('mobile layout',viewport,g);
  await page.close();
 }
});
test('WIN STREAK menu ranking, fixed team, random opponent, saved record and explicit edit termination',async()=>{
 const {streakRequest}=await import('./streak-service.mjs');
 const {completeTeam,seededRandom,simulate}=await import('./engine.mjs');
 const fixed=completeTeam([],seededRandom(12345));
 const wins=[];for(let seed=1;seed<=100&&wins.length<2;seed++)if(simulate([],fixed,{seed}).winner==='white')wins.push(seed);
 assert.equal(wins.length,2);
 const p={id:'browser-player',name:'検証騎士',icon:'king',ownedIcons:['king']},store=new Map();
 const tx={get:async k=>structuredClone(store.get(k)),put:async(k,v)=>store.set(k,structuredClone(v)),delete:async k=>store.delete(k)};
 let seq=0,seeds=[42,wins[0],wins[1],42,wins[0]],now=100;
 const page=await browser.newPage({viewport:{width:360,height:740},reducedMotion:'reduce'});
 const errors=[],calls=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 let entry={version:1,ready:true,team:[{},{},{},{}],revision:1,updatedAt:0};
 try{
  await page.addInitScript(team=>{if(!localStorage.getItem('fumblez.streak.draft.v1'))localStorage.setItem('fumblez.streak.draft.v1',JSON.stringify(team));},fixed);
  await page.route(base+'/index.html',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text()).replace(/<button id="menuGuide"[^>]*>[\s\S]*?<\/button>/,'').replace('<body>','<body data-arena-entry="1" data-fumblez-menu="1" data-fumblez-streak="1">')});});
  await page.route(base+'/arena-api',async route=>{const input=route.request().postDataJSON();calls.push(input);if(input.action==='fumblez-entry'){if(input.mode==='save')entry={...entry,team:input.team,revision:entry.revision+1};await route.fulfill({json:entry});return;}const result=await streakRequest(tx,[p],p,input,++now,{random:()=>seeds.shift(),id:()=>String(++seq)});await route.fulfill({status:result.status,json:result.body});});
  await page.goto(base+'/index.html');
  await page.waitForFunction(()=>document.querySelector('#streakRanking').textContent.includes('まだ記録がありません'));
  assert.equal(await page.locator('#fumblezMenu').evaluate(e=>e.firstElementChild.id),'streakRanking');
  await page.locator('#menuGuide').click();assert.equal(await page.locator('#referenceTitle').textContent(),'メニューガイド');assert.equal(await page.locator('.menu-guide-card').count(),6);assert.match(await page.locator('#referenceContent').textContent(),/自動保存/);assert.match(await page.locator('#referenceContent').textContent(),/出撃準備をON/);assert.match(await page.locator('#referenceContent').textContent(),/最高連勝時の編成/);assert.match(await page.locator('#referenceContent').textContent(),/練習中の試合は放送されません/);assert.ok(await page.locator('#referenceContent').evaluate(e=>e.scrollWidth<=e.clientWidth+1));await page.getByRole('button',{name:'RULEへ ›',exact:true}).click();assert.equal(await page.locator('#ruleGuide').isVisible(),true);await page.locator('#referenceBack').click();assert.equal(await page.locator('#fumblezMenu').isVisible(),true);await page.locator('#menuGuide').click();await page.locator('#referenceBack').click();
  await page.locator('#menuStreak').click();await page.waitForFunction(()=>!document.getElementById('start').disabled);
  assert.equal(await page.locator('#editorTitle').textContent(),'WIN STREAK');
  assert.equal(await page.locator('#streakImport').textContent(),'CPU BATTLEの自分の編成をコピー');
  assert.ok(await page.locator('#streakImport').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  assert.equal(await page.locator('#blackTab').isVisible(),false);assert.equal(await page.locator('#cpuRecord').isVisible(),false);
  await page.locator('#start').click();await page.locator('#battle').waitFor();
  assert.equal(await page.locator('#exit').textContent(),'中断');assert.equal(await page.locator('#battleStreakEnd').isVisible(),true);assert.equal(await page.locator('#battleStreakEnd').textContent(),'編成へ');
  for(const viewport of [{width:320,height:580},{width:360,height:740},{width:853,height:384}]){await page.setViewportSize(viewport);assert.ok(await page.locator('.controls').evaluate(e=>e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().bottom<=innerHeight+1));}
  await page.setViewportSize({width:360,height:740});
  await page.waitForFunction(()=>{if(!/ダメージ|撃破/.test(document.getElementById('status').textContent))return false;document.getElementById('pause').click();return true;},null,{polling:4});
  const snapshot=await page.evaluate(()=>({status:document.getElementById('status').textContent,hp:Array.from(document.querySelectorAll('#board .hp'),e=>e.textContent),dead:Array.from(document.querySelectorAll('#board .card-cell.dead'),e=>e.dataset.unit),dice:Array.from(document.querySelectorAll('#dice .die'),e=>[e.dataset.face,e.dataset.locked])}));
  const cursor=await page.evaluate(()=>JSON.parse(localStorage.getItem('fumblez.streak.checkpoint.v1')).cursor);
  assert.ok(cursor>11);
  await page.locator('#exit').click();await page.locator('#editor').waitFor();
  assert.equal(await page.locator('#start').textContent(),'対戦を再開');assert.match(await page.locator('#streakStatus').textContent(),/中断/);
  assert.equal(calls.filter(c=>c.mode==='start').length,1);assert.equal(calls.filter(c=>c.mode==='finish').length,0);
  assert.equal(calls.filter(c=>c.mode==='checkpoint').length,1);
  assert.equal(calls.find(c=>c.mode==='checkpoint').cursor,cursor);
  await page.reload();await page.locator('#menuStreak').click();await page.waitForFunction(()=>!document.getElementById('start').disabled);
  // Also verify server checkpoint restoration with the device cache removed.
  await page.evaluate(()=>localStorage.removeItem('fumblez.streak.checkpoint.v1'));
  await page.locator('#start').click();await page.waitForFunction(()=>{if(document.getElementById('battle').hidden||document.getElementById('status').textContent==='READY')return false;document.getElementById('pause').click();return true;},null,{polling:4});
  const resumed=await page.evaluate(()=>({status:document.getElementById('status').textContent,hp:Array.from(document.querySelectorAll('#board .hp'),e=>e.textContent),dead:Array.from(document.querySelectorAll('#board .card-cell.dead'),e=>e.dataset.unit),dice:Array.from(document.querySelectorAll('#dice .die'),e=>[e.dataset.face,e.dataset.locked])}));
  assert.deepEqual(resumed,snapshot);
  await page.locator('#speed').selectOption('4');await page.locator('#pause').click();
  await page.waitForFunction(()=>!document.getElementById('again').disabled,{},{timeout:30000});
  assert.match(await page.locator('#cpuResultRecord').textContent(),/1連勝/);
  assert.equal(await page.locator('#again').textContent(),'NEXT');assert.equal(await page.locator('#exit').textContent(),'中断');assert.equal(await page.locator('#battleStreakEnd').isVisible(),true);
  await page.locator('#again').click();await page.waitForFunction(()=>!document.getElementById('again').disabled,{},{timeout:30000});
  assert.match(await page.locator('#cpuResultRecord').textContent(),/2連勝/);
  await page.locator('#exit').click();assert.equal(await page.locator('#slots').evaluate(e=>e.inert),true);
  assert.equal(await page.locator('#reset').isDisabled(),true);
  await page.locator('#streakEnd').click();await page.waitForFunction(()=>!document.getElementById('slots').inert);
  assert.match(await page.locator('#streakStats').textContent(),/連勝 0 ／ 最高 2/);
  await page.locator('#reset').click();await page.locator('#streakBest').click();
  await page.locator('#simplePickerMode').click();assert.equal(await page.locator('#slots .slot').first().locator('select').first().inputValue(),fixed[0].machine);
  await page.locator('#menuBack').click();await page.waitForFunction(()=>document.querySelector('#streakRanking').textContent.includes('2連勝'));
  assert.equal(await page.locator('.streak-rank-name').textContent(),p.name);
  assert.match(await page.locator('.streak-rank-row img').getAttribute('src'),/king\.webp$/);
  await page.locator('#menuTeam').click();await page.waitForFunction(()=>!document.getElementById('importStreakBest').disabled);
  await page.locator('#importStreakBest').click();await page.waitForFunction(()=>document.getElementById('entryDirty').textContent==='自動保存済み'&&document.getElementById('streakTeamImport').textContent.includes('最高2連勝の編成を読み込みました'));
  const {normalizeDraft}=await import('./arena-entry.mjs');assert.deepEqual(entry.team,normalizeDraft(fixed));assert.equal(entry.ready,true);
  await page.reload();await page.locator('#menuStreak').click();await page.waitForFunction(()=>!document.getElementById('start').disabled);
  assert.match(await page.locator('#streakStats').textContent(),/最高 2/);assert.equal(calls.filter(c=>c.mode==='start').length,1);assert.equal(calls.filter(c=>c.mode==='next').length,1);
  await page.locator('#start').click();await page.locator('#battle').waitFor();await page.locator('#pause').click();await page.locator('#battleStreakEnd').click();
  await page.waitForFunction(()=>!document.getElementById('slots').inert&&!document.getElementById('editor').hidden);
  assert.match(await page.locator('#streakStats').textContent(),/連勝 0 ／ 最高 2/);assert.equal(await page.locator('#start').textContent(),'CHALLENGE START');assert.equal(calls.filter(c=>c.mode==='end').length,2);assert.equal(calls.filter(c=>c.mode==='finish').length,2);assert.deepEqual(errors,[]);
 }finally{await page.close();}
});

test('WIN STREAK shows accrued reward and confirmed payout after voluntary end',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740},reducedMotion:'reduce'});
 try{
  const {completeTeam,seededRandom}=await import('./engine.mjs');
  const team=completeTeam([],seededRandom(42));
  let state={best:9,bestTeam:team,current:9,team,pending:null,last:null,rewardEnabled:true};
  await page.route(base+'/index.html',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text()).replace('<body>','<body data-arena-entry="1" data-fumblez-menu="1" data-fumblez-streak="1">')});});
  await page.route(base+'/arena-api',async route=>{const input=route.request().postDataJSON();if(input.mode==='ranking')return route.fulfill({json:{top:[]}});if(input.mode==='end')state={...state,team:null,current:0,reward:{streak:9,chips:5,reason:'end'}};return route.fulfill({json:state});});
  await page.goto(base+'/index.html');await page.locator('#menuStreak').click();
  await page.locator('#streakRewardNotice').waitFor({state:'visible'});
  assert.equal(await page.locator('#streakRewardNotice').textContent(),'終了時の報酬：5 CHIP');
  page.once('dialog',d=>d.accept());await page.locator('#streakEnd').click();
  await page.waitForFunction(()=>document.querySelector('#streakRewardNotice').textContent.includes('獲得'));
  assert.equal(await page.locator('#streakRewardNotice').textContent(),'9連勝！ ＋5 CHIP獲得！');
  await page.reload();await page.locator('#menuStreak').click();await page.locator('#streakRewardNotice').waitFor({state:'visible'});
  assert.equal(await page.locator('#streakRewardNotice').textContent(),'9連勝！ ＋5 CHIP獲得！');
 }finally{await page.close();}
});
test('WIN STREAK starts despite inactive allocations and explains rejected starts next to the button',async()=>{
 const {streakRequest}=await import('./streak-service.mjs');
 const {completeTeam,seededRandom}=await import('./engine.mjs');
 const team=completeTeam([{machine:'king'},{machine:'knight'},{machine:'guard'},{machine:'emperor'}],seededRandom(23456));
 // Simulate switching machines after editing an unfinished allocation.
 team[0].forms=[2,2,2];team[0].formDice=[[1,1,1],null,null];team[1].dice=[1,2,3];
 const player={id:'diagnostic-player',name:'test',icon:'guest'},map=new Map();
 const tx={get:async k=>structuredClone(map.get(k)),put:async(k,v)=>map.set(k,structuredClone(v)),delete:async k=>map.delete(k)};
 const page=await browser.newPage({viewport:{width:360,height:740},reducedMotion:'reduce'});
 const calls=[],errors=[];let reject=true;
 page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.addInitScript(team=>localStorage.setItem('fumblez.streak.draft.v1',JSON.stringify(team)),team);
  await page.route(base+'/index.html',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('<body>','<body data-arena-entry="1" data-fumblez-menu="1" data-fumblez-streak="1">')});});
  await page.route(base+'/arena-api',async r=>{const input=r.request().postDataJSON();calls.push(input);if(input.mode==='start'&&reject)return r.fulfill({status:429,json:{error:'arena_protection'}});const result=await streakRequest(tx,[player],player,input,Date.now(),{random:()=>1234,id:()=>'diagnostic-match'});return r.fulfill({status:result.status,json:result.body});});
  await page.goto(base+'/index.html');await page.locator('#menuStreak').click();await page.waitForFunction(()=>!document.getElementById('start').disabled);
  await page.locator('#start').click();await page.waitForFunction(()=>document.getElementById('error').textContent.includes('通信量保護'));
  assert.equal(await page.locator('#battle').isVisible(),false);
  const payload=calls.find(c=>c.mode==='start').team;assert.equal(payload[0].forms,undefined);assert.equal(payload[0].formDice,undefined);assert.equal(payload[1].dice,undefined);assert.deepEqual(payload[1].formDice,team[1].formDice);
  assert.equal(await page.locator('#error').isVisible(),true);
  assert.equal(await page.locator('#start').isEnabled(),true);
  // A visible invalid allocation is reported by position before any API write.
  const slot=page.locator('#slots .slot').first();await slot.locator('summary').click();
  const n=slot.getByRole('spinbutton',{name:'通常ダイス配分 1個',exact:true});const old=await n.inputValue();await n.fill(old==='10'?'9':'10');
  await page.locator('#start').click();await page.waitForFunction(()=>document.getElementById('error').textContent.includes('POSITION 1'));
  assert.equal(calls.filter(c=>c.mode==='start').length,1);
  await n.fill(old);reject=false;await page.locator('#start').click();await page.locator('#battle').waitFor();await page.locator('#pause').click();
  assert.equal(calls.filter(c=>c.mode==='start').length,2);assert.deepEqual(errors,[]);
 }finally{await page.close();}
});
test('full browser match with reduced motion and rematch',async()=>{
 const page=await browser.newPage({viewport:{width:393,height:780},reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/index.html');
 await page.evaluate(()=>localStorage.setItem('fumblez.cpu.record.v1',JSON.stringify({wins:3,losses:1,streak:2,best:2})));await page.reload();
 assert.equal(await page.locator('#cpuRecord-streak').textContent(),'2');assert.equal(await page.locator('#cpuRecord-rate').textContent(),'75.0%');
 await page.locator('#start').click();
 await page.locator('#again').waitFor({state:'visible'});
 await page.waitForFunction(()=>!document.getElementById('again').disabled,{},{timeout:30000});
 assert.match(await page.locator('#status').textContent(),/WIN/);
 const dead=await page.locator('.card-cell.dead').count();assert.ok(dead>=8&&dead<=14);
 assert.equal(await page.locator('#victory').isVisible(),true);
 const winner=await page.locator('#victoryTeam').textContent();assert.ok(['WHITE TEAM','BLACK TEAM'].includes(winner));
 const expected=winner==='WHITE TEAM'?{wins:4,losses:1,streak:3,best:3}:{wins:3,losses:2,streak:0,best:2};
 assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('fumblez.cpu.record.v1'))),expected);
 assert.equal(await page.locator('#cpuResultRecord').isVisible(),true);
 assert.match(await page.locator('#cpuResultRecord').textContent(),new RegExp('連勝 '+expected.streak+' ／ 最高 '+expected.best));

 const survivors=await page.locator('.card-cell.victorious[data-kind="machine"]').count();
 assert.ok(survivors>=1&&survivors<=4);assert.equal(await page.locator('#survivors').textContent(),'生存機体 '+survivors+' / 4');
 await page.locator('#again').click();assert.equal(await page.locator('#again').isDisabled(),true);
 await page.locator('#exit').click();assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('fumblez.cpu.record.v1'))),expected);
 await page.reload();assert.equal(await page.locator('#cpuRecord-streak').textContent(),String(expected.streak));assert.equal(await page.locator('#cpuRecord-best').textContent(),String(expected.best));
 assert.deepEqual(errors,[]);await page.close();
});
test('opening reveals eight machines and both pilot groups in white-first order',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740},reducedMotion:'no-preference'});
 try{
  await page.goto(base+'/index.html');
  await page.evaluate(()=>{
   window.reveals=[];
   const board=document.getElementById('board');
   const collect=()=>{
    const a=[...board.querySelectorAll('.card-cell:not(.covered)')].map(c=>c.dataset.unit+':'+c.dataset.kind);
    if(board.children.length===16&&JSON.stringify(a)!==JSON.stringify(window.reveals.at(-1)))window.reveals.push(a);
   };
   new MutationObserver(collect).observe(board,{subtree:true,attributes:true,childList:true,attributeFilter:['class']});
  });
  const back=await page.evaluate(async()=>{const img=new Image();img.src='./card-back.webp';await img.decode();return [img.naturalWidth,img.naturalHeight];});
  assert.deepEqual(back,[200,283]);
  await page.locator('#start').click();
  assert.equal(await page.locator('#board .covered:visible').count(),16);
  assert.equal(await page.locator('#board .covered[data-kind="pilot"]:visible').count(),8);
  const background=await page.locator('#board .covered[data-kind="pilot"]').first().evaluate(e=>getComputedStyle(e,'::after').backgroundImage);
  assert.match(background,/card-back\.webp/);
  await page.waitForFunction(()=>document.querySelectorAll('#board .card-cell:not(.covered)').length===16,{},{timeout:10000});
  const actual=await page.evaluate(()=>window.reveals);
  assert.deepEqual(actual.map(x=>x.length),[0,1,2,3,4,8,9,10,11,12,16]);
  let prev=[];
  const delta=actual.slice(1).map((x,i)=>x.filter(k=>!actual[i].includes(k)));
  assert.deepEqual(delta,[['white:0:machine'],['white:1:machine'],['white:2:machine'],['white:3:machine'],Array.from({length:4},(_,i)=>'white:'+i+':pilot'),['black:0:machine'],['black:1:machine'],['black:2:machine'],['black:3:machine'],Array.from({length:4},(_,i)=>'black:'+i+':pilot')]);
  await page.locator('#exit').click();assert.equal(await page.locator('#victory').isVisible(),false);
 }finally{await page.close();}
});
test('Critical and Fumble calls appear only on matching settled dice',async()=>{
 const page=await browser.newPage({viewport:{width:320,height:520},reducedMotion:'reduce'});
 try{
  await page.goto(base+'/index.html');
  await page.evaluate(()=>{
   window.calls={critical:0,fumble:0,wrong:0};
   Object.defineProperty(crypto,'getRandomValues',{value:a=>{a.fill(42);return a;}});
   new MutationObserver(()=>{
    for(const wrap of document.querySelectorAll('.die-wrap')){
     const d=wrap.querySelector('.die'),t=wrap.querySelector('.die-call').textContent;
     const expect=d.dataset.locked==='true'?(d.dataset.face==='1'?'Critical！！':d.dataset.face==='6'?'Fumble！！':''):'';
     if(t!==expect)window.calls.wrong++;
     if(t==='Critical！！')window.calls.critical++;
     if(t==='Fumble！！')window.calls.fumble++;
    }
   }).observe(document.getElementById('dice'),{childList:true,subtree:true});
  });
  await page.locator('#start').click();
  await page.waitForFunction(()=>window.calls.critical>0&&window.calls.fumble>0,{},{timeout:15000});
  assert.equal(await page.evaluate(()=>window.calls.wrong),0);
  await page.locator('#exit').click();
 }finally{await page.close();}
});
test('Large special dice callouts flash once per newly settled or converted special face',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740},reducedMotion:'no-preference'});
 try{
  await page.goto(base+'/index.html');
  await page.evaluate(()=>{
   Object.defineProperty(crypto,'getRandomValues',{value:a=>{a.fill(42);return a;}});
   const root=document.getElementById('dice'),overlay=document.getElementById('diceCallouts');
   const seen=new Map(),previous=new WeakMap(),p=window.specialProbe={critical:0,fumble:0,repeat:0,wrong:[]};
   new MutationObserver(()=>{
    for(const side of ['black','white']){
     const specials=[];
     for(const d of root.querySelectorAll('#'+side+'Dice .die')){
      const now=d.dataset.locked==='true'?d.dataset.face:null,old=previous.get(d);
      if((now==='1'||now==='6')&&old!==now)specials.push(now);
      previous.set(d,now);
     }
     const call=overlay.querySelector('[data-side="'+side+'"]'),seq=call.dataset.sequence;
     const changed=seq&&seen.get(side)!==seq;
     if(changed){
      seen.set(side,seq);
      if(!specials.length)p.wrong.push('unexpected repeat');
      if(call.hidden||parseFloat(getComputedStyle(call).fontSize)<20||getComputedStyle(call).animationName!=='dice-call-pop')p.wrong.push('not large or animated');
      if(call.textContent.includes('Critical！'))p.critical++;
      if(call.textContent.includes('Fumble！'))p.fumble++;
     }
     if(specials.length&&!changed)p.wrong.push('missing fresh flash');
    }
   }).observe(root,{subtree:true,childList:true,attributes:true});
  });
  await page.locator('#start').click();await page.locator('#speed').selectOption('4');
  await page.waitForFunction(()=>window.specialProbe.critical>=2&&window.specialProbe.fumble>=2,{},{timeout:60000});
  assert.deepEqual(await page.evaluate(()=>window.specialProbe.wrong),[]);
  await page.locator('#exit').click();
 }finally{await page.close();}
});
test('Soldier and Guard selectable three times on either team, fourth blocked',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740},reducedMotion:'reduce'});
 try{
  await page.addInitScript(()=>{if(localStorage.getItem('fumblez.picker-mode.v1')===null)localStorage.setItem('fumblez.picker-mode.v1','simple');});
  await page.goto(base+'/index.html');
  const slots=page.locator('#slots .slot');
  for(const [side,machine] of [['white','soldier'],['black','guard']]){
   await page.locator('#'+side+'Tab').click();
   for(let i=0;i<3;i++)await slots.nth(i).locator('select').first().selectOption(machine);
   const last=slots.nth(3).locator('select').first().locator('option[value="'+machine+'"]');
   assert.equal(await last.isDisabled(),true);assert.match(await last.textContent(),/3\/3/);
   await slots.nth(3).locator('select').first().selectOption('king');
   await slots.nth(0).locator('select').nth(1).selectOption('arts');
   assert.equal(await slots.nth(1).locator('select').nth(1).locator('option[value="arts"]').isDisabled(),true);
  }
  await page.locator('#start').click();
  await page.waitForFunction(()=>document.querySelectorAll('#board .card-cell:not(.covered)').length===16);
  for(const [side,name] of [['white','士'],['black','衛']]){
   const names=await page.locator('[data-unit^="'+side+':"][data-kind="machine"] .card-name').allTextContents();
   assert.equal(names.filter(x=>x===name).length,3);
  }
  await page.locator('#exit').click();
 }finally{await page.close();}
});
test('ARENA editor automatically loads saved team and isolates CPU edits',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740}});
 let entry={version:1,ready:false,team:[{machine:'guard'},{},{},{}],revision:1,updatedAt:0},calls=[];
 try{
  await page.route('**/index.html',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text()).replace('<body>','<body data-arena-entry="1" data-fumblez-menu="1">')});});
  await page.route('**/arena-api',async route=>{
   const request=route.request().postDataJSON();calls.push(request);
   if(request.mode!=='read')entry={...entry,team:request.team??entry.team,ready:request.mode==='enable'?true:request.mode==='disable'?false:entry.ready,revision:entry.revision+1};
   await route.fulfill({json:entry});
  });
  await page.addInitScript(()=>{if(localStorage.getItem('fumblez.picker-mode.v1')===null)localStorage.setItem('fumblez.picker-mode.v1','simple');});
  await page.goto(base+'/index.html');
  await page.locator('#menuCpu').click();
  const slot=page.locator('#slots .slot').first().locator('select').first();
  await slot.selectOption('emperor');assert.equal(calls.length,0);
  await page.locator('#menuBack').click();await page.locator('#menuTeam').click();
  await page.waitForFunction(()=>document.getElementById('entryStatus').textContent==='出撃準備 OFF');
  assert.equal(await slot.inputValue(),'guard');
  assert.equal(await page.locator('#arenaEntry .entry-actions button:visible').count(),1);
  assert.equal(await page.locator('#entrySave').count(),0);
  assert.equal(await page.locator('#entryRefresh').isVisible(),false);
  await slot.selectOption('soldier');
  await page.waitForFunction(()=>document.getElementById('entryDirty').textContent==='自動保存済み');
  assert.equal(entry.team[0].machine,'soldier');
  await page.locator('#entryEnable').click();
  await page.waitForFunction(()=>document.getElementById('entryStatus').dataset.ready==='true');
  assert.equal(entry.team[0].machine,'soldier');assert.equal(calls.at(-1).mode,'enable');
  await page.locator('#menuBack').click();await page.locator('#menuCpu').click();assert.equal(await slot.inputValue(),'emperor');
  await slot.selectOption('knight');assert.equal(entry.team[0].machine,'soldier');
  await page.locator('#menuBack').click();await page.locator('#menuTeam').click();
  await page.waitForFunction(()=>document.getElementById('entryStatus').dataset.ready==='true');
  assert.equal(await slot.inputValue(),'soldier');
  await slot.selectOption('king');await page.locator('#menuBack').click();
  await page.locator('#menuTeam').click();await page.waitForFunction(()=>document.getElementById('entryDirty').textContent==='自動保存済み');
  assert.equal(entry.team[0].machine,'king');assert.equal(entry.ready,true);
  await page.locator('#entryDisable').click();await page.waitForFunction(()=>document.getElementById('entryStatus').textContent==='出撃準備 OFF');
  assert.equal(entry.ready,false);assert.equal(entry.team[0].machine,'king');
  await page.reload();await page.locator('#menuTeam').click();await page.waitForFunction(()=>document.getElementById('entryStatus').textContent==='出撃準備 OFF');
  assert.equal(await slot.inputValue(),'king');
 }finally{await page.close();}
});
test('Fumblez spectator uses shared board, server deadline and explicit prediction',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740},reducedMotion:'reduce'});
 const id='abcdef12-1234-1234-1234-abcdef123456',now=1000000;
 const cards={black:[{machine:'guard',pilot:'arts'},{machine:'guard',pilot:'gil'},{machine:'king',pilot:'bull'},{machine:'soldier',pilot:'jake'}],white:[{machine:'knight',pilot:'ray'},{machine:'guard',pilot:'fan'},{machine:'soldier',pilot:'oath'},{machine:'emperor',pilot:'sword'}]};
 const profiles={black:{name:'BLACK OWNER',icon:'king'},white:{name:'WHITE OWNER',icon:'knight'}};
 const calls=[];
 try{
  await page.route('**/index.html',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text()).replace('<body>','<body data-arena-watch="1">')});});
  await page.route('**/arena-api',async route=>{
   const q=route.request().postDataJSON();calls.push(q);
   if(q.action==='stake'){await route.fulfill({json:{accepted:true,stake:{side:q.side,currency:q.currency,amount:q.amount}}});return;}
   await route.fulfill({json:{id,kind:'FUMBLEZ',cards,profiles,serverNow:now,startsAt:now+30000,introAt:now,phase:'prediction',events:[],nextCursor:0,prediction:{eligible:true,remainingMs:30000,wallet:{chips:100,expect:20,chipAllowance:50}}}});
  });
  await page.goto(base+'/index.html#'+id);
  await page.locator('#watchPrediction').waitFor({state:'visible'});
  assert.equal(await page.locator('#board .card-cell').count(),16);
  assert.match(await page.locator('#watchWallet').textContent(),/EXPECT 20/);
  for(const [side,icon,name] of [['Black','king','BLACK OWNER'],['White','knight','WHITE OWNER']]){
   const button=page.locator('#watch'+side);assert.equal(await button.locator('.watch-profile-name').textContent(),name);
   assert.match(await button.locator('img').getAttribute('src'),new RegExp('/'+icon+'\\.webp
  await page.locator('#watchBlack').click();await page.locator('#watchAmount').fill('51');assert.equal(await page.locator('#watchConfirm').isDisabled(),true);
  await page.locator('#watchAmount').fill('10');await page.locator('#watchConfirm').click();
  await page.locator('#watchPrediction').waitFor({state:'hidden'});
  assert.deepEqual(calls.at(-1),{action:'stake',side:'black',currency:'CHIP',amount:10,id});
 }finally{await page.close();}
});
test('late spectator reconstructs completed battle and retrieves receipt without reopening prediction',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740},reducedMotion:'reduce'});
 const {simulate}=await import('./engine.mjs');
 const m=simulate([],[],{seed:37}),id='abcdef12-1234-1234-1234-abcdef123456',calls=[];
 const cards=Object.fromEntries(['black','white'].map(side=>[side,m.configs[side].map(({machine,pilot})=>({machine,pilot}))]));
 const profiles={black:{name:'BLACK OWNER',icon:'king'},white:{name:'WHITE OWNER',icon:'knight'}};
 try{
  await page.route('**/index.html',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text()).replace('<body>','<body data-arena-watch="1">')});});
  await page.route('**/arena-api',async route=>{
   const q=route.request().postDataJSON();calls.push(q);
   if(q.action==='receipt'){await route.fulfill({json:{accepted:true,outcome:'CORRECT',stake:{side:m.winner,currency:'CHIP',amount:10}}});return;}
   await route.fulfill({json:{id,kind:'FUMBLEZ',cards,profiles,serverNow:10000000,startsAt:1000,introAt:0,phase:'finished',events:m.events.map((event,i)=>({at:i*300,event})),nextCursor:m.events.length,winner:m.winner}});
  });
  await page.goto(base+'/index.html#'+id);
  await page.locator('#victory').waitFor({state:'visible'});
  assert.equal(await page.locator('#victoryName').textContent(),profiles[m.winner].name);
  await page.locator('#watchReceipt').waitFor({state:'visible'});
  assert.match(await page.locator('#watchReceipt').textContent(),/的中/);
  for(const u of [...m.teams.black,...m.teams.white])assert.equal(await page.locator('[data-unit="'+u.id+'"][data-kind="machine"] .hp').textContent(),'HP '+u.hp);
  assert.deepEqual(calls.map(x=>x.action),['fumblez-view','receipt']);
 }finally{await page.close();}
});
test('spectator NICE updates allowance and latest icon without resizing board',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740},reducedMotion:'reduce'});
 const id='abcdef12-1234-1234-1234-abcdef123456',cards={black:Array.from({length:4},()=>({machine:'guard',pilot:'arts'})),white:Array.from({length:4},()=>({machine:'soldier',pilot:'jake'}))},profiles={black:{name:'B'},white:{name:'W'}};
 let requests=0;
 try{
  await page.route('**/index.html',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text()).replace('<body>','<body data-arena-watch="1">')});});
  await page.route('https://dreixbefehl-collab.github.io/**',route=>route.abort());
  await page.route('**/arena-api',async route=>{
   const q=route.request().postDataJSON();
   if(q.action==='fumblez-nice'){requests++;await route.fulfill({json:{ok:true,remaining:1,cooldownMs:5000,events:[{seq:1,name:'先の応援',icon:'king',at:1000},{seq:2,name:'新しい応援',icon:'knight',at:6000}]}});return;}
   await route.fulfill({json:{id,cards,profiles,serverNow:7000,startsAt:5000,introAt:0,phase:'battle',events:[],nextCursor:0,nice:{remaining:2,cooldownMs:0,events:[]}}});
  });
  await page.goto(base+'/index.html#'+id);
  await page.locator('#watchNice').waitFor({state:'visible'});
  const before=await page.locator('#board').boundingBox();await page.locator('#watchNice').click();
  await page.locator('#watchNiceOverlay').waitFor({state:'visible'});
  assert.equal(await page.locator('#watchNiceName').textContent(),'By 新しい応援');
  assert.equal(await page.locator('#watchNiceIcons img').first().getAttribute('alt'),'新しい応援');
  assert.equal(await page.locator('#watchNice').textContent(),'NICE 1');assert.equal(await page.locator('#watchNice').isDisabled(),true);
  assert.deepEqual(await page.locator('#board').boundingBox(),before);assert.equal(requests,1);
 }finally{await page.close();}
});

test('mobile RULE and original CARD LIST open, enlarge and preserve edited team',async()=>{
 const page=await browser.newPage({viewport:{width:320,height:580}});
 try{
  await page.addInitScript(()=>{if(localStorage.getItem('fumblez.picker-mode.v1')===null)localStorage.setItem('fumblez.picker-mode.v1','simple');});
  await page.goto(base+'/index.html');
  const slot=page.locator('#slots .slot').first().locator('select').first();
  await slot.selectOption('guard');
  await page.locator('#openRule').click();
  assert.equal(await page.locator('#referenceTitle').textContent(),'RULE');
  const guide=page.locator('#ruleGuide');
  const titles=['パイロットと機体を組み合わせよう！','それぞれのパイロットには効果があるぞ！','攻撃する側を決めるダイスロール！','でも、6には気をつけよう！','やることはサイコロジャンケンだ！','相手の4機を倒せば勝利！'];
  for(let i=0;i<titles.length;i++){
   assert.equal(await guide.locator('.guide-title').textContent(),titles[i]);
   assert.equal(await guide.getAttribute('data-step'),String(i+1));
   assert.equal(await page.locator('#referenceContent details').count(),0);
   if(i===0)assert.equal(await guide.locator('.rule-intro-pair img').first().getAttribute('alt'),'騎・壱式');
   if(i===1){
    assert.match(await guide.locator('.guide-definition').textContent(),/攻撃値＝攻撃の威力/);
    assert.ok(await guide.evaluate(n=>n.querySelector('.guide-definition').getBoundingClientRect().bottom<=n.querySelector('.rule-intro-effect').getBoundingClientRect().top));
   }
   if(i===2){
    assert.match(await guide.locator('.guide-roll-purpose').textContent(),/どちらが攻撃するか/);
    assert.equal(await guide.locator('.guide-attack-card img').getAttribute('alt'),'騎・壱式');
    assert.deepEqual(await guide.locator('.guide-dice-choices .guide-dice-group').evaluateAll(nodes=>nodes.map(n=>[Number(n.dataset.diceCount),n.querySelectorAll('.rule-die').length,n.querySelector('.guide-attack-value').textContent])),[[1,1,'攻撃値 250'],[2,2,'攻撃値 300'],[3,3,'攻撃値 350']]);
    assert.ok(await guide.locator('.guide-attack-example').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
   }
   if(i===3){
    assert.match(await guide.locator('.guide-fumble-rule').textContent(),/片方だけ6が出たら負け。両方に出たら振り直し/);
    assert.deepEqual(await guide.locator('.guide-risk-label').allTextContents(),['6が出にくい','6が出やすい']);
    assert.deepEqual(await guide.locator('.guide-risk-compare .guide-dice-group').evaluateAll(nodes=>nodes.map(n=>n.querySelectorAll('.rule-die').length)),[1,3]);
    assert.doesNotMatch(await guide.textContent(),/%/);
   }
   if(i===4)assert.deepEqual(await guide.locator('.guide-match-row:not(.guide-match-head)').evaluateAll(nodes=>nodes.map(n=>[Number(n.querySelector('.guide-winner').dataset.diceCount),Number(n.querySelector('.guide-loser').dataset.diceCount)])),[[3,2],[2,1],[1,3]]);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   assert.ok(await page.evaluate(()=>{const r=document.querySelector('.guide-nav').getBoundingClientRect();return r.bottom<=innerHeight+1;}),'guide next button below screen '+i);
   if(i<titles.length-1)await page.locator('#guideNext').click();
  }
  assert.match(await guide.textContent(),/お気に入りの機体とパイロットで4機部隊/);assert.equal(await guide.locator('.rule-dead').count(),4);assert.equal(await page.locator('#guideBuild').isVisible(),true);
  await page.locator('#guidePrev').click();assert.equal(await guide.getAttribute('data-step'),'5');
  await page.locator('#guideNext').click();
  await page.locator('#guideDetails').click();
  assert.match(await page.locator('#referenceContent').textContent(),/士と衛は各3機まで/);
  assert.match(await page.locator('#referenceContent > p').textContent(),/黒と白の2人対戦（各陣営4機/);
  assert.doesNotMatch(await page.locator('#referenceContent').textContent(),/4人戦|4人対戦|4対4/);
  const sections=page.locator('#referenceContent details');
  assert.equal(await sections.count(),8);
  assert.deepEqual(await sections.evaluateAll(nodes=>nodes.map(n=>n.dataset.ruleSection)),['0','3','5','1','2','4','6','7']);
  assert.equal(await sections.first().locator('.rule-board .rule-card').count(),16);
  assert.equal(await page.locator('.rule-diagrams').count(),8);
  for(let i=0;i<8;i++){
   const section=sections.nth(i);
   if(!await section.evaluate(n=>n.open))await section.locator('summary').click();
   assert.ok(await section.locator('.rule-figure').count()>0);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'section '+i+' overflows');
   if(existsSync(resolve(root,'cards/manifest.json'))){
    const imgs=section.locator('.rule-card img');
    for(const img of await imgs.all()){
     await img.scrollIntoViewIfNeeded();
     await img.evaluate(async n=>{await n.decode();if(!n.naturalWidth)throw Error('missing rule image '+n.src);});
    }
   }
  }
  assert.equal(await sections.nth(3).locator('.rule-neighbor.shared').count(),3);
  assert.equal(await sections.nth(4).locator('.rule-token').count(),10);
  assert.equal(await sections.nth(1).locator('.rule-count-win').count(),3);
  assert.equal(await sections.nth(6).locator('.rule-cross').count(),1);
  assert.match(await sections.nth(7).textContent(),/自動保存/);
  if(await sections.nth(6).evaluate(n=>n.open))await sections.nth(6).locator('summary').click();

  await page.locator('#referenceContent summary').filter({hasText:'騎の変形'}).click();
  assert.equal(await sections.nth(6).evaluate(n=>n.open),true);
  assert.match(await sections.nth(6).textContent(),/使用不能/);
  await page.locator('#referenceBack').click();assert.equal(await slot.inputValue(),'guard');
  await page.locator('#openCards').click();
  assert.equal(await page.locator('.catalog-card').count(),22);
  const card=page.locator('.catalog-card').filter({has:page.getByText('衛',{exact:true})});
  assert.match(await card.textContent(),/HP 600 \/ DF 100 \/ SP 2/);assert.match(await card.textContent(),/3枚まで/);
  await card.click();
  assert.equal(await page.locator('#cardDetail').evaluate(n=>n.open),true);
  assert.equal(await page.locator('#cardDetailImage').getAttribute('alt'),'衛');
  if(existsSync(resolve(root,'cards/manifest.json')))await page.waitForFunction(()=>document.getElementById('cardDetailImage').naturalWidth===720);
  await page.locator('#cardDetailClose').click();
  assert.equal(await page.locator('#cardDetail').evaluate(n=>n.open),false);
  await page.locator('#referenceBack').click();
  assert.equal(await slot.inputValue(),'guard');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }finally{await page.close();}
});
test('all six guide titles keep semantic lines without orphaned suffixes at mobile widths',async()=>{
 const page=await browser.newPage({viewport:{width:320,height:580}});
 const lines=[["パイロットと機体を","組み合わせよう！"],["それぞれのパイロットには","効果があるぞ！"],["攻撃する側を決める","ダイスロール！"],["でも、6には","気をつけよう！"],["やることは","サイコロジャンケンだ！"],["相手の4機を倒せば勝利！"]];
 try{
  await page.goto(base+'/index.html');await page.locator('#openRule').click();
  for(let i=0;i<lines.length;i++){
   assert.deepEqual(await page.locator('.guide-title-line').allTextContents(),lines[i]);
   for(const width of [320,360,384,430]){
    await page.setViewportSize({width,height:580});
    await page.evaluate(()=>document.fonts.ready);
    const layout=await page.locator('.guide-title-line').evaluateAll(nodes=>nodes.map(n=>{
     const range=document.createRange();range.selectNodeContents(n);
     const rects=[...range.getClientRects()].filter(r=>r.width>0&&r.height>0);
     const bounds=n.getBoundingClientRect();
     return {rows:new Set(rects.map(r=>Math.round(r.top))).size,fits:rects.every(r=>r.left>=bounds.left-1&&r.right<=bounds.right+1)};
    }));
    assert.ok(layout.every(x=>x.rows===1&&x.fits),'Unexpected wrap at page '+(i+1)+' width '+width+': '+JSON.stringify(layout));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.ok(await page.evaluate(()=>document.querySelector('.guide-nav').getBoundingClientRect().bottom<=innerHeight+1),'Navigation below viewport');
   }
   if(i<lines.length-1)await page.locator('#guideNext').click();
  }
 }finally{await page.close();}
});
test('official Fumblez menu separates local CPU, registered team and reference screens',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740}});let requests=0;
 try{
  await page.route('**/index.html',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text()).replace('<body>','<body data-arena-entry="1" data-fumblez-menu="1">')});});
  await page.route('**/arena-api',async route=>{requests++;await route.fulfill({json:{version:1,ready:false,team:[{},{},{},{}],revision:0,updatedAt:0}});});
  await page.addInitScript(()=>{if(localStorage.getItem('fumblez.picker-mode.v1')===null)localStorage.setItem('fumblez.picker-mode.v1','simple');});
  await page.goto(base+'/index.html');await page.locator('#fumblezMenu').waitFor({state:'visible'});
  assert.equal(requests,0);
  assert.match(await page.locator('#ruleGuideHint').textContent(),/まずはルールを見てみよう！/);
  await page.locator('#ruleGuideHint').click();assert.equal(await page.locator('#ruleGuide').getAttribute('data-step'),'1');
  for(let i=0;i<5;i++)await page.locator('#guideNext').click();
  await page.locator('#guideBuild').click();
  assert.equal(await page.locator('#editor').isVisible(),true);assert.equal(await page.locator('#editorTitle').textContent(),'CPU BATTLE');
  assert.equal(await page.locator('#slots .slot').count(),4);assert.equal(requests,0);
  await page.locator('#menuBack').click();assert.equal(await page.locator('#ruleGuideHint').isVisible(),false);
  await page.locator('#menuCpu').click();
  assert.equal(await page.locator('#blackTab').isVisible(),true);assert.equal(await page.locator('#arenaEntry').isVisible(),false);
  await page.locator('#slots .slot').first().locator('select').first().selectOption('guard');
  await page.locator('#menuBack').click();await page.locator('#menuTeam').click();
  await page.waitForFunction(()=>document.getElementById('entryStatus').textContent==='出撃準備 OFF');
  assert.equal(await page.locator('#blackTab').isVisible(),false);assert.equal(await page.locator('#start').isVisible(),false);
  assert.equal(await page.locator('#slots .slot').first().locator('select').first().inputValue(),'');
  assert.equal(requests,1);
  await page.locator('#menuBack').click();await page.locator('#menuRule').click();await page.locator('#referenceBack').click();
  assert.equal(await page.locator('#fumblezMenu').isVisible(),true);
  await page.locator('#menuCards').click();assert.equal(await page.locator('.catalog-card').count(),22);
  await page.locator('#referenceBack').click();assert.equal(await page.locator('#fumblezMenu').isVisible(),true);
  assert.equal(await page.locator('#menuArena').getAttribute('href'),base+'/arena');
 }finally{await page.close();}
});
test('official menu inherits real top audio position and preference, keeps menu track across screens and restores after battle',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740}});
 // Local, valid 12-second PCM audio fixture. Real browser media playback and
 // seeking, without downloading large soundtrack files in this isolated test.
 const sampleRate=8000,bytes=sampleRate*12*2,wav=Buffer.alloc(44+bytes);
 wav.write('RIFF',0);wav.writeUInt32LE(36+bytes,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(sampleRate,24);wav.writeUInt32LE(sampleRate*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(bytes,40);
 try{
  const {fumblezHomeLink}=await import('../fumblez-home.mjs');
  const home=fumblezHomeLink('<html><body><audio id="bgm" preload="auto" src="/community-bgm/community-04.mp3"></audio><select id="rearMusicTrack"><option>転がる歯車</option></select><!-- LATEST_NEWS_START --></body></html>',base);
  const menu=(await readFile(resolve(root,'index.html'),'utf8')).replace('<body>','<body data-arena-entry="1" data-fumblez-menu="1">');
  await page.route(base+'/rear-home',route=>route.fulfill({contentType:'text/html',body:home}));
  await page.route(base+'/fumblez',route=>route.fulfill({contentType:'text/html',body:menu}));
  await page.route(/\.(mp3|m4a)(?:\?.*)?$/i,route=>route.fulfill({status:200,contentType:'audio/wav',body:wav}));
  await page.goto(base+'/rear-home');
  await page.evaluate(async()=>{
   localStorage.setItem('zaamd-web.bgm.v1','on');
   localStorage.setItem('zaamd-web.rear-music.v1',JSON.stringify({file:'community-bgm/community-04.mp3',on:true}));
   const a=document.getElementById('bgm');if(a.readyState<1)await new Promise(r=>a.addEventListener('loadedmetadata',r,{once:true}));a.currentTime=3;
  });
  await page.locator('#fumblezEntrance').click();await page.locator('#fumblezMenu').waitFor({state:'visible'});
  const audio=page.locator('#battleBgm');
  assert.equal(await audio.evaluate(a=>a.volume),.45);
  assert.match(await audio.getAttribute('src'),/community-04\.mp3$/);assert.equal(await audio.evaluate(a=>a.loop),true);
  await page.locator('#menuRule').click();await page.waitForFunction(()=>{const a=document.getElementById('battleBgm');return !a.paused&&a.currentTime>=2.9;});
  await page.locator('#referenceBack').click();assert.match(await audio.getAttribute('src'),/community-04\.mp3$/);
  // Exercise actual audio playback, while simulating the mobile document lifecycle.
  await page.evaluate(()=>{let hidden=false;Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden});window.testVisibility=v=>{hidden=v;document.dispatchEvent(new Event('visibilitychange'))};});
  const srcBefore=await audio.getAttribute('src');
  await page.evaluate(()=>window.testVisibility(true));
  assert.equal(await audio.evaluate(a=>a.paused),true);
  const position=await audio.evaluate(a=>a.currentTime);
  await page.waitForTimeout(180);assert.ok(Math.abs(await audio.evaluate(a=>a.currentTime)-position)<.1);
  assert.equal(await page.evaluate(()=>localStorage.getItem('zaamd-web.bgm.v1')),'on');
  await page.evaluate(()=>window.testVisibility(false));await page.waitForFunction(()=>!document.getElementById('battleBgm').paused);
  assert.equal(await audio.getAttribute('src'),srcBefore);
  await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));assert.equal(await audio.evaluate(a=>a.paused),true);
  await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));await page.waitForFunction(()=>!document.getElementById('battleBgm').paused);
  await page.locator('#bgmToggle').click();assert.equal(await audio.evaluate(a=>a.paused),true);assert.equal(await page.evaluate(()=>localStorage.getItem('zaamd-web.bgm.v1')),'off');
  await page.evaluate(()=>{window.testVisibility(true);window.testVisibility(false)});assert.equal(await audio.evaluate(a=>a.paused),true);
  await page.locator('#bgmToggle').click();await page.waitForFunction(()=>!document.getElementById('battleBgm').paused);
  await page.locator('#menuCpu').click();await page.locator('#start').click();
  assert.equal(await audio.evaluate(a=>a.loop),false);assert.equal(await audio.evaluate(a=>a.volume),.45);const awaitedBattleSource=await audio.getAttribute('src');assert.ok(BATTLE_TRACKS.some(t=>t.file===awaitedBattleSource));
  await page.evaluate(()=>window.testVisibility(true));assert.equal(await audio.evaluate(a=>a.paused),true);
  await page.evaluate(()=>window.testVisibility(false));await page.waitForFunction(()=>!document.getElementById('battleBgm').paused);
  assert.equal(await audio.getAttribute('src'),awaitedBattleSource);
  await page.locator('#exit').click();assert.equal(await audio.evaluate(a=>a.volume),.45);assert.match(await audio.getAttribute('src'),/community-04\.mp3$/);assert.equal(await audio.evaluate(a=>a.loop),true);
  await page.waitForFunction(()=>!document.getElementById('battleBgm').paused&&document.getElementById('battleBgm').currentTime>=2.9);
 }finally{await page.close();}
});
test('TEAM EDIT imports both CPU drafts, autosaves nested settings and isolates source drafts',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740}}),calls=[];
 const white=[{machine:'knight',pilot:'arts',forms:[0,10,0],formDice:[[10,0,0],[0,10,0],[0,0,10]],target:[3,2,1,0]},{},{},{}];
 const black=[{machine:'guard',pilot:'gil',dice:[2,3,5],target:[1,0,3,2]},{machine:'soldier',pilot:'bull'},{},{}];
 const saved={black,white};let entry={version:1,ready:true,team:[{machine:'king'},{},{},{}],revision:1,updatedAt:0};
 try{
  await page.addInitScript(s=>localStorage.setItem('fumblez.cpu.drafts.v1',JSON.stringify(s)),saved);
  await page.route('**/index.html',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text()).replace('<body>','<body data-arena-entry="1" data-fumblez-menu="1">')});});
  await page.route('**/arena-api',async route=>{const q=route.request().postDataJSON();calls.push(q);if(q.mode==='save')entry={...entry,team:q.team,revision:entry.revision+1};await route.fulfill({json:entry});});
  await page.addInitScript(()=>{if(localStorage.getItem('fumblez.picker-mode.v1')===null)localStorage.setItem('fumblez.picker-mode.v1','simple');});
  await page.goto(base+'/index.html');await page.locator('#menuCpu').click();assert.equal(await page.locator('#cpuTeamImport').isVisible(),false);
  await page.locator('#menuBack').click();await page.locator('#menuTeam').click();
  await page.waitForFunction(()=>document.getElementById('entryStatus').dataset.ready==='true');
  const first=page.locator('#slots .slot').first();
  await page.locator('#importCpuWhite').click();
  assert.equal(await first.locator('select').first().inputValue(),'knight');
  assert.equal(await first.locator('select').nth(1).inputValue(),'arts');
  assert.equal(await page.locator('#slots .slot').nth(1).locator('select').first().inputValue(),'');
  await page.waitForFunction(()=>document.getElementById('entryDirty').textContent==='自動保存済み');
  assert.equal(entry.team[0].machine,'knight');assert.deepEqual(entry.team[0].formDice,white[0].formDice);
  await first.locator('summary').click();
  assert.equal(await first.locator('input[aria-label="騎：形態配分 弐式"]').inputValue(),'10');
  assert.equal(await first.locator('select').nth(2).inputValue(),'3,2,1,0');
  await page.locator('#importCpuBlack').click();
  assert.equal(await first.locator('select').first().inputValue(),'guard');
  await page.waitForFunction(()=>document.getElementById('entryDirty').textContent==='自動保存済み');
  assert.equal(calls.length,3);assert.equal(calls[2].mode,'save');assert.deepEqual(calls[2].team,black.map(s=>{const {machine,pilot,target,dice}=s;return Object.fromEntries(Object.entries({machine,pilot,target,dice}).filter(([,v])=>v!==undefined));}));
  assert.equal(entry.ready,true);
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('fumblez.cpu.drafts.v1'))),saved);
  await page.locator('#importCpuWhite').click();
  await first.locator('select').nth(1).selectOption('jake');
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('fumblez.cpu.drafts.v1'))),saved);
  await page.locator('#menuBack').click();await page.locator('#menuTeam').click();
  await page.waitForFunction(()=>document.getElementById('entryStatus').dataset.ready==='true');
  assert.equal(await first.locator('select').first().inputValue(),'knight');assert.equal(await first.locator('select').nth(1).inputValue(),'jake');assert.equal(entry.ready,true);
 }finally{await page.close();}
});
test('menu HOME is thumb-friendly, points to the original site and does not cover controls',async()=>{
 for(const viewport of [{width:320,height:580},{width:384,height:740},{width:853,height:384}]){
  const page=await browser.newPage({viewport,reducedMotion:'reduce'});
  try{
   await page.route('**/index.html',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text()).replace('<body>','<body data-arena-entry="1" data-fumblez-menu="1">').replace('href="../index.html"','href="/rear-home"')});});
   await page.goto(base+'/index.html');await page.locator('#fumblezMenu').waitFor({state:'visible'});
   const home=page.locator('#menuHomeLink'),original=page.locator('#app > header > a');
   assert.equal(await original.isVisible(),false);
   assert.equal(await home.getAttribute('href'),'/rear-home');
   assert.ok(await home.evaluate(el=>{const r=el.getBoundingClientRect(),last=document.getElementById('menuCards').getBoundingClientRect();return r.width>=144&&r.height>=48&&r.left>=innerWidth/2-30&&r.right<=innerWidth&&r.top>=last.bottom;}));
   await home.scrollIntoViewIfNeeded();
   assert.ok(await home.evaluate(el=>{const r=el.getBoundingClientRect();return r.bottom<=innerHeight+1&&r.top>=0&&document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===el;}));
   await page.locator('#menuCpu').click();assert.equal(await home.isVisible(),false);assert.equal(await original.isVisible(),true);
   await page.locator('#menuBack').click();assert.equal(await home.isVisible(),true);
   await page.route(base+'/rear-home',r=>r.fulfill({contentType:'text/html',body:'HOME OK'}));
   await home.click();await page.waitForURL(base+'/rear-home');
  }finally{await page.close();}
 }
});

test('direct CPU BATTLE and TEAM EDIT navigation preserves separate drafts and blocks departure on save failure',async()=>{
 const page=await browser.newPage({viewport:{width:320,height:580}});let entry={version:1,ready:true,team:[{machine:'king'},{},{},{}],revision:1,updatedAt:0},fail=false,calls=[];
 try{
  await page.route('**/index.html',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text()).replace('<body>','<body data-arena-entry="1" data-fumblez-menu="1">')});});
  await page.route('**/arena-api',async route=>{const q=route.request().postDataJSON();calls.push(q);
   if(q.mode==='save'){if(fail){await route.fulfill({status:503,json:{error:'offline'}});return;}await new Promise(r=>setTimeout(r,400));entry={...entry,team:q.team,revision:entry.revision+1};}
   await route.fulfill({json:entry});
  });
  await page.goto(base+'/index.html');await page.locator('#menuCpu').click();
  const change=page.locator('#editorSwitch'),first=page.locator('#slots .slot').first().locator('select').first();
  assert.equal(await change.textContent(),'TEAM EDITへ');
  assert.ok(await change.evaluate(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight;}));
  await page.locator('#simplePickerMode').click();await first.selectOption('guard');
  await page.locator('#blackTab').click();await first.selectOption('soldier');await page.locator('#whiteTab').click();
  assert.equal(calls.length,0);
  await change.click();await page.waitForFunction(()=>document.getElementById('entryDirty').textContent==='自動保存済み');
  assert.equal(await change.textContent(),'CPU BATTLEへ');
  assert.equal(await page.locator('#fumblezMenu').isVisible(),false);
  assert.equal(await first.inputValue(),'king');assert.equal(entry.team[0].machine,'king');
  await page.locator('#importCpuWhite').click();fail=true;
  await change.click();await page.waitForFunction(()=>document.getElementById('entryDirty').textContent.includes('変更を保持'));
  assert.equal(await page.locator('#editorTitle').textContent(),'TEAM EDIT');assert.equal(await first.inputValue(),'guard');assert.equal(entry.team[0].machine,'king');
  fail=false;await change.click();await page.waitForFunction(()=>document.getElementById('editorTitle').textContent==='CPU BATTLE');
  assert.equal(entry.team[0].machine,'guard');assert.equal(entry.ready,true);
  assert.equal(await first.inputValue(),'guard');await page.locator('#blackTab').click();assert.equal(await first.inputValue(),'soldier');
  await change.click();await page.waitForFunction(()=>document.getElementById('entryDirty').textContent==='自動保存済み');
  assert.equal(await first.inputValue(),'guard');
  await first.selectOption('knight');await change.click();await page.waitForFunction(()=>document.getElementById('editorTitle').textContent==='CPU BATTLE');
  assert.equal(entry.team[0].machine,'knight');assert.equal(await first.inputValue(),'guard');
 }finally{await page.close();}
});

test('TEAM EDIT keeps failed autosaves and flushes latest changes before menu navigation',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740}});
 let entry={version:1,ready:true,team:[{machine:'king'},{},{},{}],revision:1,updatedAt:0},fail=true;
 try{
  await page.route('**/index.html',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text()).replace('<body>','<body data-arena-entry="1" data-fumblez-menu="1">')});});
  await page.route('**/arena-api',async route=>{
   const q=route.request().postDataJSON();
   if(q.mode==='save'){
    if(fail){await route.fulfill({status:503,json:{error:'offline'}});return;}
    await new Promise(r=>setTimeout(r,400));
    entry={...entry,team:q.team,revision:entry.revision+1};
   }
   await route.fulfill({json:entry});
  });
  await page.addInitScript(()=>{if(localStorage.getItem('fumblez.picker-mode.v1')===null)localStorage.setItem('fumblez.picker-mode.v1','simple');});
  await page.goto(base+'/index.html');await page.locator('#menuTeam').click();
  await page.waitForFunction(()=>document.getElementById('entryDirty').textContent==='自動保存済み');
  const first=page.locator('#slots .slot').first().locator('select').first();
  await first.selectOption('guard');await page.locator('#menuBack').click();
  await page.waitForFunction(()=>document.getElementById('entryDirty').textContent.includes('変更を保持'));
  assert.equal(await first.inputValue(),'guard');assert.equal(entry.team[0].machine,'king');
  assert.equal(await page.locator('#editor').isVisible(),true);
  fail=false;await page.locator('#entryRefresh').click();
  await page.waitForFunction(()=>document.getElementById('entryDirty').textContent==='同期中…');
  await first.selectOption('knight');
  await page.locator('#menuBack').click();await page.locator('#fumblezMenu').waitFor({state:'visible'});
  assert.equal(entry.team[0].machine,'knight');assert.equal(entry.ready,true);
  await page.locator('#menuTeam').click();await page.waitForFunction(()=>document.getElementById('entryDirty').textContent==='自動保存済み');
  assert.equal(await first.inputValue(),'knight');
 }finally{await page.close();}
});
test('staged cross-origin Pages assets load under exact Worker CSP with same-origin account API',{skip:!existsSync('/tmp/fumblez-site/fumblez/cards/manifest.json')},async()=>{
 const {fumblezPage}=await import('../fumblez-page.mjs');
 const template=await readFile(resolve(root,'index.html'),'utf8');
 const page=await browser.newPage({viewport:{width:360,height:740},reducedMotion:'reduce'});
 const errors=[],blocked=[],assets=new Set(),versioned=new Set(),api=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'&&/Content Security Policy|CORS policy/.test(m.text()))blocked.push(m.text())});
 try{
  await page.route(base+'/fumblez',async route=>{const p=fumblezPage(template,base+'/fumblez');await route.fulfill({status:200,headers:p.headers,body:p.page});});
  await page.route('https://dreixbefehl-collab.github.io/Zaamd-Web/**',async route=>{
   const url=new URL(route.request().url()),name=url.pathname.slice('/Zaamd-Web/'.length),file=resolve('/tmp/fumblez-site',name);
   if(url.searchParams.get('v')==='20261214-r32')versioned.add(name);
   if(!file.startsWith('/tmp/fumblez-site/'))return route.abort();
   const type=mime[extname(file)]??(file.endsWith('.mp3')?'audio/mpeg':'application/octet-stream');
   try{const data=await readFile(file);assets.add(name);await route.fulfill({status:200,headers:{'Content-Type':type,'Access-Control-Allow-Origin':'*','X-Content-Type-Options':'nosniff'},body:data});}catch{await route.fulfill({status:404,body:''});}
  });
  await page.route(base+'/arena-api',async route=>{api.push(route.request().postDataJSON());await route.fulfill({json:{version:1,ready:false,team:[{},{},{},{}],revision:0,updatedAt:0}});});
  await page.goto(base+'/fumblez');await page.locator('#fumblezMenu').waitFor({state:'visible'});
  assert.equal(await page.locator('#menuArena').getAttribute('href'),base+'/arena');
  assert.equal(await page.locator('html').getAttribute('data-fumblez-ui'),'20261214-r32');
  assert.deepEqual([...versioned].sort(),['fumblez/arena-entry.mjs','fumblez/bgm.mjs','fumblez/card-access.mjs','fumblez/engine.mjs','fumblez/playback.mjs','fumblez/reference.mjs','fumblez/se.mjs','fumblez/ui.css','fumblez/ui.mjs']);
  await page.locator('#menuRule').click();assert.match(await page.locator('#referenceContent').textContent(),/パイロットと機体を組み合わせよう！/);
  await page.locator('#referenceBack').click();
  await page.locator('#menuTeam').click();await page.waitForFunction(()=>document.getElementById('entryStatus').textContent==='出撃準備 OFF');
  assert.deepEqual(api,[{action:'fumblez-entry',mode:'read'}]);
  await page.locator('#menuBack').click();await page.locator('#menuCards').click();
  await page.evaluate(async()=>{for(const img of document.querySelectorAll('.catalog-card img')){img.loading='eager';await img.decode();}});
  assert.equal([...assets].filter(p=>/^fumblez\/cards\/card-\d\d\.webp$/.test(p)).length,22);
  await page.locator('#referenceBack').click();await page.locator('#menuCpu').click();
  await page.locator('#start').click();await page.locator('#battle').waitFor({state:'visible'});
  await page.waitForFunction(()=>[...document.querySelectorAll('#board img')].length===16&&[...document.querySelectorAll('#board img')].every(x=>x.complete&&x.naturalWidth===720));
  assert.ok(assets.has('fumblez/ui.css')&&assets.has('fumblez/ui.mjs')&&assets.has('fumblez/reference.mjs'));
  assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
  console.log('FUMBLEZ staged assets: Worker CSP, cross-origin modules, 22 cards and same-origin registration verified');
 }finally{await page.close();}
});
test('default cinematic playback holds each reveal and real Web Audio SE unlocks on a touch',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740},reducedMotion:'no-preference'});
 try{
  await page.addInitScript(()=>{
   const C=window.AudioContext||window.webkitAudioContext;
   window.seProbe={starts:0,contexts:[]};
   if(C){
    const original=C.prototype.createOscillator;
    C.prototype.createOscillator=function(){window.seProbe.contexts.push(this);const o=original.call(this),start=o.start.bind(o);o.start=(...args)=>{window.seProbe.starts++;return start(...args);};return o;};
   }
  });
  await page.goto(base+'/index.html');
  await page.locator('#seToggle').click();assert.equal(await page.locator('#seToggle').textContent(),'SE OFF');
  await page.locator('#seToggle').click();assert.equal(await page.locator('#seToggle').textContent(),'SE ON');
  await page.waitForFunction(()=>window.seProbe.starts>=2&&window.seProbe.contexts.some(c=>c.state==='running'));
  assert.equal(await page.locator('#battleBgm').evaluate(a=>a.volume),.45);
  await page.evaluate(()=>{
   window.revealTimes=[];let count=-1;
   new MutationObserver(()=>{const n=document.querySelectorAll('#board .card-cell:not(.covered)').length;if(n!==count){count=n;window.revealTimes.push([n,performance.now()]);}}).observe(document.getElementById('board'),{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
  });
  await page.locator('#start').click();
  assert.equal(await page.locator('#speed').inputValue(),'2');
   assert.deepEqual(await page.locator('#speed option').allTextContents(),['0.5×','1×','2×']);
  await page.waitForFunction(()=>window.revealTimes.some(([n])=>n===4),{},{timeout:10000});
  const times=await page.evaluate(()=>window.revealTimes);const one=times.find(([n])=>n===1),four=times.find(([n])=>n===4);
  assert.ok(one&&four&&four[1]-one[1]>=850&&four[1]-one[1]<1900,'opening should breathe at standard speed');
  await page.locator('#exit').click();
 }finally{await page.close();}
});
test('battle speed preference persists across reload and invalid stored speed defaults to standard',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740}});
 try{
  await page.goto(base+'/index.html');
  await page.locator('#start').click();
  assert.equal(await page.locator('#speed').inputValue(),'2');
  for(const v of ['1','4']){
   await page.locator('#speed').selectOption(v);
   await page.reload();
   await page.locator('#start').click();
   assert.equal(await page.locator('#speed').inputValue(),v);
  }
  await page.evaluate(()=>localStorage.setItem('fumblez.playback.speed.v1','invalid'));
  await page.reload();await page.locator('#start').click();
  assert.equal(await page.locator('#speed').inputValue(),'2');
 }finally{await page.close();}
});
test('cinematic duel identifies both endpoints, paired hit precedes HP, defeated cards turn over without board movement',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740},reducedMotion:'no-preference'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.goto(base+'/index.html');
  await page.evaluate(()=>{
   Object.defineProperty(crypto,'getRandomValues',{value:a=>{a.fill(42);return a;}});
   window.cinematic={aim:false,attack:false,hit:false,hp:false,dead:false,wrong:[],board:null};
   const board=document.getElementById('board'),p=window.cinematic;
   const rect=()=>{const b=board.getBoundingClientRect();return [b.x,b.y,b.width,b.height].join(',');};
   const group=id=>[...board.querySelectorAll('.card-cell')].filter(c=>c.dataset.unit===id);
   new MutationObserver(()=>{
    if(board.querySelectorAll('.card-cell').length!==16)return;
    if(!p.board)p.board=rect();else if(p.board!==rect())p.wrong.push('board moved');
    if(board.querySelector('.attack-path,svg'))p.wrong.push('arrow overlay');
    const a=[...board.querySelectorAll('.attacker')],z=[...board.querySelectorAll('.targeted')];
    const status=document.getElementById('status').textContent;
    if(a.length&&z.length){
     if(a.length!==2||z.length!==2||a[0].dataset.unit!==a[1].dataset.unit||z[0].dataset.unit!==z[1].dataset.unit||a[0].dataset.unit===z[0].dataset.unit)p.wrong.push('invalid paired roles');
     if(status.includes(' VS ')){p.aim=true;p.pending=null;}
     if(/^攻撃 \d+ − 防御 \d+ ＝ \d+$/.test(status)){
      p.pending={id:z[0].dataset.unit,amount:Number(status.split('＝ ')[1])};
      const moving=board.querySelectorAll('.attack-lunge');
      if(moving.length===1&&moving[0].dataset.kind==='machine'&&moving[0].classList.contains('attacker')&&getComputedStyle(moving[0]).animationName==='card-lunge')p.attack=true;
      else p.wrong.push('incorrect attack lunge');
     }
    }
    if(/追加ダイス|EXTRA ROLL/.test(status))p.wrong.push('obsolete wording');
    if(status==='命中判定！ 6はFumble！'&&document.getElementById('battleAnnouncement').textContent===status&&!document.getElementById('battleAnnouncement').hidden)p.hitLabel=true;
    const bursts=[...board.querySelectorAll('.pilot-burst')];
    if(bursts.length){
     if(bursts.length!==1||bursts[0].dataset.kind!=='pilot'||!bursts[0].classList.contains('pilot-active')||bursts[0].classList.contains('dead'))p.wrong.push('invalid pilot burst');
     else if(getComputedStyle(bursts[0]).animationName==='pilot-lift'){
      p.pilotBurst=true;
      const label=bursts[0].querySelector('.pilot-effect');
      if(label.hidden||!label.textContent||parseFloat(getComputedStyle(label).fontSize)<12)p.wrong.push('missing readable pilot effect');
      else p.pilotEffect=true;
     }
    }
    const hit=board.querySelector('.card-cell.hit');
    if(hit){const cards=group(hit.dataset.unit);if(cards.length===2&&cards.every(c=>c.classList.contains('hit'))){p.hit=true;p.before={id:hit.dataset.unit,hp:cards.find(c=>c.dataset.kind==='machine').querySelector('.hp').textContent,full:p.pending?.id===hit.dataset.unit?p.pending.amount:50};}else p.wrong.push('unpaired impact');}
    const loss=board.querySelector('.hp-loss');
    if(loss&&p.before?.id===loss.dataset.unit&&loss.querySelector('.hp').textContent!==p.before.hp){
     p.hp=true;
     const amount=p.before.full;
     const before=Number(p.before.hp.replace('HP ','')),after=Number(loss.querySelector('.hp').textContent.replace('HP ',''));
     if(after!==Math.max(0,before-amount))p.wrong.push('incorrect clamped HP');
     p.pending=null;
     const overlay=loss.querySelector('.hp-change');
     if(overlay.hidden||overlay.textContent!=='−'+amount)p.wrong.push('incorrect damage overlay');else p.damageValue=true;
    }
    if([...document.querySelectorAll('.power-number')].every(n=>/^\d+$/.test(n.textContent)))p.power=true;
    if([...document.querySelectorAll('.power-label')].some(n=>n.textContent!=='攻撃値'))p.wrong.push('incorrect attack terminology');
    const dead=board.querySelector('.card-cell.dead');
    if(dead){const cards=group(dead.dataset.unit);if(cards.every(c=>c.classList.contains('dead')&&getComputedStyle(c,'::after').backgroundImage.includes('card-back.webp')&&getComputedStyle(c,'::after').filter.includes('brightness')))p.dead=true;else p.wrong.push('unpaired defeat');}
   }).observe(board,{attributes:true,childList:true,subtree:true,characterData:true});
  });
  await page.locator('#start').click();await page.locator('#speed').selectOption('4');
  await page.waitForFunction(()=>window.cinematic.aim&&window.cinematic.attack&&window.cinematic.hit&&window.cinematic.hp&&window.cinematic.dead&&window.cinematic.hitLabel&&window.cinematic.pilotBurst&&window.cinematic.damageValue&&window.cinematic.power&&window.cinematic.pilotEffect,{},{timeout:90000});
  assert.deepEqual(await page.evaluate(()=>window.cinematic.wrong),[]);assert.deepEqual(errors,[]);
  await page.locator('#exit').click();
 }finally{await page.close();}
});
test('one rolling team at a time and each settled die flashes without re-creating its node',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740},reducedMotion:'no-preference'});
 try{
  await page.goto(base+'/index.html');
  await page.evaluate(()=>{
   Object.defineProperty(crypto,'getRandomValues',{value:a=>{a.fill(42);return a;}});
   const p=window.diceProbe={black:false,white:false,waiting:false,flash:0,wrong:[]};
   const root=document.getElementById('dice'),known=new WeakSet();
   new MutationObserver(()=>{
    const active=[...root.querySelectorAll('.rolling-side')];
    if(active.length>1)p.wrong.push('two rolling sides');
    if(active[0])p[active[0].id==='blackDice'?'black':'white']=true;
    for(const die of root.querySelectorAll('.die')){
     if(die.classList.contains('waiting')){p.waiting=true;if(die.children.length||die.dataset.face!=='null')p.wrong.push('waiting face revealed');}
     if(die.classList.contains('rolling')&&!die.closest('.rolling-side'))p.wrong.push('inactive side rolling');
     if(die.classList.contains('settle-flash')&&!known.has(die)){known.add(die);p.flash++;if(die.dataset.locked!=='true')p.wrong.push('unsettled flash');}
    }
   }).observe(root,{subtree:true,childList:true,attributes:true});
  });
  await page.locator('#start').click();await page.locator('#speed').selectOption('4');
  await page.waitForFunction(()=>window.diceProbe.black&&window.diceProbe.white&&window.diceProbe.waiting&&window.diceProbe.flash>=2,{},{timeout:30000});
  assert.deepEqual(await page.evaluate(()=>window.diceProbe.wrong),[]);
  await page.locator('#exit').click();
 }finally{await page.close();}
});
test('Knight transformation and form loss animate with large on-board captions',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740},reducedMotion:'no-preference'});
 const {simulate}=await import('./engine.mjs');
 const white=[{machine:'knight',forms:[0,10,0]},{},{},{}],black=[{},{},{},{}];
 let seed=1;
 for(;seed<500;seed++){
  const m=simulate(black,white,{seed});
  const f=m.events.findIndex(e=>e.type==='form-break'&&e.unit==='white:0'&&e.lost===2);
  if(f>=0&&f<50)break;
 }
 assert.ok(seed<500);
 try{
  await page.goto(base+'/index.html');
  await page.evaluate(({white,black})=>localStorage.setItem('fumblez.cpu.drafts.v1',JSON.stringify({white,black})),{white,black});
  await page.reload();
  await page.evaluate(seed=>{
   Object.defineProperty(crypto,'getRandomValues',{value:a=>{a.fill(seed);return a;}});
   const board=document.getElementById('board'),banner=document.getElementById('battleAnnouncement');
   const p=window.formProbe={transform:false,broken:false,wrong:[]};
   const showcase=document.getElementById('formShowcase');
   new MutationObserver(()=>{
    const card=board.querySelector('[data-unit="white:0"][data-kind="machine"]');
    if(!card)return;
    if(card.classList.contains('form-changing')){
     if(banner.hidden||banner.textContent!=='弐式へ変形！'||getComputedStyle(card).animationName!=='knight-change')p.wrong.push('transform presentation');
     else if(showcase.hidden||showcase.dataset.unit!=='white:0'||showcase.dataset.kind!=='form'||banner.parentElement!==showcase||showcase.querySelector('.form-prior').src===showcase.querySelector('.form-next').src||getComputedStyle(showcase.querySelector('.form-next')).animationName!=='showcase-next')p.wrong.push('missing enlarged transformation');
     else p.transform=true;
    }
    if(card.classList.contains('form-broken')){
     if(banner.hidden||banner.textContent!=='弐式使用不能！'||getComputedStyle(card).animationName!=='knight-break')p.wrong.push('form loss presentation');
     else if(showcase.hidden||showcase.dataset.kind!=='form-break'||banner.parentElement!==showcase||showcase.querySelector('.form-prior').src===showcase.querySelector('.form-next').src)p.wrong.push('missing enlarged form loss');
     else p.broken=true;
    }
   }).observe(document.getElementById('battle'),{subtree:true,attributes:true,childList:true,characterData:true});
  },seed);
  await page.locator('#start').click();await page.locator('#speed').selectOption('4');
  await page.waitForFunction(()=>window.formProbe.transform&&window.formProbe.broken,{},{timeout:90000});
  assert.deepEqual(await page.evaluate(()=>window.formProbe.wrong),[]);
  await page.locator('#exit').click();
 }finally{await page.close();}
});
}finally{
 test.after(async()=>{await browser.close();await new Promise(r=>server.close(r));});
}

test('team editor to battle skips Tactical Velocity even when it is next in the saved bag',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740}});
 try{
  await page.addInitScript(()=>{
   localStorage.setItem('zaamd-web.bgm.v1','on');
   localStorage.setItem('zaamd-web.rear-music.v1',JSON.stringify({file:'10Tactical Velocity.mp3',mode:'repeat',on:true}));
   localStorage.setItem('fumblez.battle-bgm-bag.v1',JSON.stringify({queue:['../10Tactical Velocity.mp3','../Fumblez1.mp3'],previous:'../Fumblez2.mp3'}));
  });
  const menu=(await readFile(resolve(root,'index.html'),'utf8')).replace('<body>','<body data-arena-entry="1" data-fumblez-menu="1">');
  await page.route(base+'/fumblez',route=>route.fulfill({contentType:'text/html',body:menu}));
  const sampleRate=8000,bytes=sampleRate*12*2,wav=Buffer.alloc(44+bytes);
  wav.write('RIFF',0);wav.writeUInt32LE(36+bytes,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(sampleRate,24);wav.writeUInt32LE(sampleRate*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(bytes,40);
  await page.route(/\.(mp3|m4a)(?:\?.*)?$/i,route=>route.fulfill({status:200,contentType:'audio/wav',body:wav}));
  await page.goto(base+'/fumblez');
  await page.locator('#menuCpu').click();
  const audio=page.locator('#battleBgm');
  assert.match(await audio.getAttribute('src'),/10Tactical%20Velocity\.mp3$/);
  await page.locator('#start').click();
  assert.equal(await audio.getAttribute('src'),'../Fumblez1.mp3');
 }finally{await page.close();}
});

test('player customization modal validates budget, survives reload, and is unavailable for CPU',async()=>{
 const page=await browser.newPage({viewport:{width:320,height:640},reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  const template=await readFile(resolve(root,'index.html'),'utf8');
  await page.route(base+'/custom-preview',r=>r.fulfill({contentType:'text/html',body:template.replace('<body>','<body data-fumblez-expansion="1" data-fumblez-customization="1">')}));
  await page.goto(base+'/custom-preview');await page.locator('#simplePickerMode').click();
  const slot=page.locator('#slots .slot').first(),choose=slot.locator('select').first();
  await choose.selectOption('emperor');await slot.locator('[data-custom-slot="0"]').click();
  const dialog=page.locator('#machineCustomize');
  assert.ok(await dialog.isVisible());
  const save=dialog.getByRole('button',{name:'確定',exact:true});
  assert.ok(await dialog.getByRole('button',{name:'SPを上げる',exact:true}).isDisabled());
  for(let i=0;i<5;i++)await dialog.getByRole('button',{name:'攻撃 3個を下げる',exact:true}).click();
  assert.ok(await save.isDisabled());assert.match(await dialog.locator('.custom-pool').textContent(),/250/);
  await dialog.getByRole('button',{name:'SPを上げる',exact:true}).click();await dialog.getByRole('button',{name:'HPを上げる',exact:true}).click();
  assert.ok(await dialog.getByRole('button',{name:'攻撃 1個を上げる',exact:true}).isDisabled());
  await dialog.getByRole('button',{name:'DFを上げる',exact:true}).click();
  assert.ok(!await save.isDisabled());await save.click();
  assert.match(await slot.locator('.custom-summary').textContent(),/HP 450.*DF 100.*SP 8/);
  assert.match(await slot.locator('.custom-attack').textContent(),/250 \/ 300 \/ 100/);
  await page.reload();assert.match(await slot.locator('.custom-summary').textContent(),/HP 450.*DF 100.*SP 8/);
  await slot.locator('[data-custom-slot="0"]').click();
  await dialog.getByRole('button',{name:'初期性能に戻す'}).click();await dialog.getByRole('button',{name:'閉じる ×'}).click();
  assert.match(await slot.locator('.custom-summary').textContent(),/HP 450.*DF 100.*SP 8/);
  await page.locator('#blackTab').click();await choose.selectOption('emperor');assert.equal(await page.locator('[data-custom-slot]').count(),0);
  await page.locator('#whiteTab').click();
  await page.locator('#start').click();await page.locator('#battle').waitFor({state:'visible'});
  await page.waitForFunction(()=>[...document.querySelectorAll('#board .card-name')].some(x=>x.textContent.includes('CUSTOM')));
  await page.locator('#exit').click();
  await choose.selectOption('king');assert.ok(!await slot.locator('.custom-attack').count());
  await choose.selectOption('knight');await slot.locator('[data-custom-slot="0"]').click();
  await dialog.getByRole('button',{name:'攻撃 250を下げる',exact:true}).click();
  assert.ok(await dialog.getByRole('button',{name:'攻撃 350を上げる',exact:true}).isDisabled());
  await dialog.getByRole('button',{name:'攻撃 250を下げる',exact:true}).click();
  await dialog.getByRole('button',{name:'攻撃 350を上げる',exact:true}).click();
  assert.match(await dialog.locator('.custom-forms').textContent(),/壱式 150\/300\/400.*弐式 400\/300\/150.*参式 150\/400\/300/);
  await dialog.getByRole('button',{name:'攻撃 250を下げる',exact:true}).click();
  await dialog.getByRole('button',{name:'攻撃 250を下げる',exact:true}).click();
  assert.ok(await dialog.getByRole('button',{name:'攻撃 350を上げる',exact:true}).isDisabled());
  await dialog.getByRole('button',{name:'DFを上げる',exact:true}).click();await dialog.getByRole('button',{name:'DFを上げる',exact:true}).click();
  await dialog.getByRole('button',{name:'攻撃 250を下げる',exact:true}).click();
  assert.ok(await dialog.getByRole('button',{name:'DFを上げる',exact:true}).isDisabled());
  await dialog.getByRole('button',{name:'攻撃 250を上げる',exact:true}).click();
  await save.click();
  assert.match(await slot.locator('.custom-attack').textContent(),/50 \/ 300 \/ 400/);
  assert.match(await slot.locator('.custom-summary').textContent(),/DF 250/);
  assert.deepEqual(errors,[]);
 }finally{await page.close();}
});


test('machine dice memory recalls latest valid presets across slots, picker modes, reload and player editors',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const key='fumblez.machine-dice-memory.v1';
 try{
  await page.goto(base+'/index.html');await page.locator('#simplePickerMode').click();
  const slot=i=>page.locator('#slots .slot').nth(i);
  const choose=(i,m)=>slot(i).locator('select').first().selectOption(m);
  const open=async i=>{if(!await slot(i).locator('details').evaluate(e=>e.open))await slot(i).locator('summary').click();};
  const set=async(i,title,labels,values)=>{await open(i);await slot(i).getByLabel(title+'を固定',{exact:true}).check();for(let j=0;j<3;j++)await slot(i).getByLabel(title+' '+labels[j],{exact:true}).fill(String(values[j]));};
  const check=async(i,title,labels,values)=>{await open(i);assert.ok(await slot(i).getByLabel(title+'を固定',{exact:true}).isChecked());for(let j=0;j<3;j++)assert.equal(await slot(i).getByLabel(title+' '+labels[j],{exact:true}).inputValue(),String(values[j]));};
  const normal='通常ダイス配分',labels=['1個','2個','3個'],forms='騎：形態配分',formLabels=['壱式','弐式','参式'];
  await choose(0,'king');await set(0,normal,labels,[10,0,0]);
  await choose(0,'emperor');await open(0);assert.equal(await slot(0).getByLabel(normal+'を固定',{exact:true}).isChecked(),false);
  await set(0,normal,labels,[0,10,0]);
  await choose(0,'king');await check(0,normal,labels,[10,0,0]);
  await slot(0).getByLabel(normal+' 1個',{exact:true}).fill('9');
  await choose(0,'emperor');await check(0,normal,labels,[0,10,0]);
  await choose(0,'king');await check(0,normal,labels,[10,0,0]);
  await choose(0,'knight');await set(0,forms,formLabels,[0,10,0]);
  await set(0,'壱式 ダイス配分',labels,[10,0,0]);await set(0,'弐式 ダイス配分',labels,[0,10,0]);await set(0,'参式 ダイス配分',labels,[0,0,10]);
  await choose(0,'king');await page.locator('#cardPickerMode').click();
  await page.locator('[data-pick-slot="1"][data-pick-kind="machine"]').click();
  await page.locator('#teamPickerGrid [data-card-id="knight"]').click();await page.locator('#teamPickerConfirm').click();
  await check(1,forms,formLabels,[0,10,0]);await check(1,'壱式 ダイス配分',labels,[10,0,0]);await check(1,'弐式 ダイス配分',labels,[0,10,0]);await check(1,'参式 ダイス配分',labels,[0,0,10]);
  await page.locator('#simplePickerMode').click();await page.locator('#blackTab').click();
  await choose(0,'king');await open(0);assert.equal(await slot(0).getByLabel(normal+'を固定',{exact:true}).isChecked(),false);
  await set(0,normal,labels,[0,0,10]);
  await page.locator('#whiteTab').click();await check(0,normal,labels,[10,0,0]);
  await slot(0).getByLabel(normal+'を固定',{exact:true}).uncheck();await choose(0,'emperor');await choose(0,'king');await open(0);assert.equal(await slot(0).getByLabel(normal+'を固定',{exact:true}).isChecked(),false);
  await page.reload();await choose(0,'emperor');await check(0,normal,labels,[0,10,0]);
  const saved=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  assert.equal(saved.player.king.dice,null);assert.deepEqual(saved.cpu.king.dice,[0,0,10]);
  assert.deepEqual(saved.player.knight,{forms:[0,10,0],form0:[10,0,0],form1:[0,10,0],form2:[0,0,10]});
  const template=await readFile(resolve(root,'index.html'),'utf8');
  await page.route(base+'/memory-team',r=>r.fulfill({contentType:'text/html',body:template.replace('<body>','<body data-arena-entry="1" data-fumblez-menu="1" data-fumblez-streak="1">')}));
  let entry={version:1,ready:false,team:[{},{},{},{}],revision:0,updatedAt:0};
  await page.route('**/arena-api',r=>{const q=r.request().postDataJSON();if(q.action==='fumblez-entry'){if(q.mode==='save')entry={...entry,team:q.team,revision:entry.revision+1};return r.fulfill({json:entry});}return r.fulfill({json:q.mode==='ranking'?{top:[]}:{best:0,bestTeam:null,current:0,team:null,pending:null,last:null}});});
  await page.goto(base+'/memory-team');await page.locator('#menuTeam').click();await page.waitForFunction(()=>!document.getElementById('slots').inert);
  await choose(0,'emperor');await check(0,normal,labels,[0,10,0]);
  await page.waitForFunction(()=>document.getElementById('entryDirty').textContent==='自動保存済み');
  assert.deepEqual(entry.team[0].dice,[0,10,0]);
  await page.locator('#menuBack').click();await page.locator('#menuStreak').click();await page.waitForFunction(()=>!document.getElementById('slots').inert);
  // WIN STREAK inherits the CPU white draft, which already contains Knight at slot 1.
  // Release that copy before selecting Knight at slot 0 under the v1 card limit.
  assert.equal(await slot(1).locator('select').first().inputValue(),'knight');
  await choose(1,'');
  await choose(0,'knight');await check(0,forms,formLabels,[0,10,0]);await check(0,'参式 ダイス配分',labels,[0,0,10]);
  assert.deepEqual(errors,[]);
 }finally{await page.close();}
});


test('confirmed customization remembers per-machine presets, reset, and independent copies',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740},reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const key='fumblez.machine-custom-memory.v1';
 try{
  const template=await readFile(resolve(root,'index.html'),'utf8');
  await page.route(base+'/custom-memory',r=>r.fulfill({contentType:'text/html',body:template.replace('<body>','<body data-fumblez-expansion="1" data-fumblez-customization="1">')}));
  await page.goto(base+'/custom-memory');await page.locator('#simplePickerMode').click();
  const slot=i=>page.locator('#slots .slot').nth(i);
  const choose=(i,m)=>slot(i).locator('select').first().selectOption(m);
  const open=i=>slot(i).locator('[data-custom-slot]').click();
  const dialog=page.locator('#machineCustomize');
  const button=name=>dialog.getByRole('button',{name,exact:true});
  const stats=async(i,re)=>assert.match(await slot(i).locator('.custom-summary').textContent(),re);
  await choose(0,'emperor');await open(0);
  await button('攻撃 3個を下げる').click();await button('DFを上げる').click();await button('確定').click();
  await stats(0,/DF 100/);
  await choose(0,'king');assert.equal(await slot(0).locator('.custom-attack').count(),0);
  await choose(0,'emperor');await stats(0,/DF 100/);
  await choose(1,'emperor');await stats(1,/DF 100/);
  await open(1);await button('攻撃 3個を下げる').click();await button('DFを上げる').click();await button('確定').click();
  await stats(0,/DF 100/);await stats(1,/DF 150/);
  await choose(0,'king');await choose(0,'emperor');await stats(0,/DF 150/);
  await open(0);await button('初期性能に戻す').click();await button('閉じる ×').click();
  await choose(0,'king');await choose(0,'emperor');await stats(0,/DF 150/);
  await page.reload();await choose(0,'king');await choose(0,'emperor');await stats(0,/DF 150/);
  await page.locator('#blackTab').click();await choose(0,'emperor');await stats(0,/DF 50/);assert.equal(await page.locator('[data-custom-slot]').count(),0);
  await page.locator('#whiteTab').click();await open(0);await button('初期性能に戻す').click();await button('確定').click();
  await stats(0,/DF 50/);await stats(1,/DF 150/);
  await choose(0,'king');await choose(0,'emperor');await stats(0,/DF 50/);
  assert.equal(await slot(0).locator('.custom-attack').count(),0);
  const saved=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  assert.equal(saved.emperor,null);
  assert.deepEqual(errors,[]);
 }finally{await page.close();}
});


test('v5 patch shop shows four gifts and equips only owned copies, without touching CPU',async()=>{
 const page=await browser.newPage({viewport:{width:320,height:640},reducedMotion:'reduce'});const errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 const {PATCHES}=await import('./engine.mjs');
 const wallet={chips:100,owned:[],price:100,patches:Object.fromEntries(Object.keys(PATCHES).map(id=>[id,0])),freePatches:4,patchPrice:50};
 try{
  const template=await readFile(resolve(root,'index.html'),'utf8');
  await page.route(base+'/patch-preview',r=>r.fulfill({contentType:'text/html',body:template.replace('<body>','<body data-arena-entry="1" data-fumblez-menu="1" data-fumblez-expansion="1" data-fumblez-customization="1" data-fumblez-patches="1">')}));
  await page.route('**/arena-api',r=>{const q=r.request().postDataJSON();if(q.action==='fumblez-shop'){if(q.mode==='patch-exchange'){assert.equal(q.expectedCount,wallet.patches[q.card]);wallet.patches[q.card]++;if(q.free)wallet.freePatches--;else wallet.chips-=50;}return r.fulfill({json:wallet});}return r.fulfill({json:{top:[]}});});
  await page.goto(base+'/patch-preview');await page.locator('#menuPatchShop').click();
  await page.waitForFunction(()=>document.getElementById('patchGifts')?.textContent.includes('4 / 4'));
  await page.locator('[data-shop-patch="booster"]').click();
  await page.waitForFunction(()=>document.getElementById('patchGifts')?.textContent.includes('3 / 4'));
  assert.equal(wallet.chips,100);assert.equal(wallet.patches.booster,1);
  await page.locator('#referenceBack').click();await page.locator('#menuCpu').click();await page.locator('#simplePickerMode').click();
  const slots=page.locator('#slots .slot');
  await slots.nth(0).locator('select').first().selectOption('emperor');
  await slots.nth(1).locator('select').first().selectOption('king');
  await slots.nth(0).locator('[data-patch-slot]').selectOption('booster');
  assert.ok(await slots.nth(1).locator('[data-patch-slot] option[value=booster]').isDisabled());
  await slots.nth(0).locator('[data-patch-slot]').selectOption('');
  await slots.nth(1).locator('[data-patch-slot]').selectOption('booster');
  await page.locator('#blackTab').click();await slots.nth(0).locator('select').first().selectOption('king');
  assert.equal(await page.locator('[data-patch-slot]').count(),0);
  await page.locator('#whiteTab').click();assert.equal(await slots.nth(1).locator('[data-patch-slot]').inputValue(),'booster');
  // Reduced-motion events can be visible for only 4ms. Capture the actual DOM update, not a polling snapshot.
  await page.evaluate(()=>{window.__patchSeen=false;const status=document.getElementById('status');new MutationObserver(()=>{if(status.textContent.includes('BOOSTER'))window.__patchSeen=true;}).observe(status,{childList:true,characterData:true,subtree:true});});
  await page.locator('#start').click();await page.locator('#battle').waitFor({state:'visible'});
  await page.waitForFunction(()=>window.__patchSeen===true,{},{timeout:20000});
  assert.deepEqual(errors,[]);
 }finally{await page.close();}
});


test('EXPECT payment buttons purchase pilots and patches at 5:1, preserve CHIP, and respect free gifts',async()=>{
 const page=await browser.newPage({viewport:{width:320,height:640},reducedMotion:'reduce'});const errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 const {PATCHES}=await import('./engine.mjs');
 const wallet={chips:100,expect:30,owned:[],price:100,patches:Object.fromEntries(Object.keys(PATCHES).map(id=>[id,0])),freePatches:1,patchPrice:50};
 const purchases=[];
 try{
  const template=await readFile(resolve(root,'index.html'),'utf8');
  await page.route(base+'/expect-preview',r=>r.fulfill({contentType:'text/html',body:template.replace('<body>','<body data-arena-entry="1" data-fumblez-menu="1" data-fumblez-expansion="1" data-fumblez-customization="1" data-fumblez-patches="1">')}));
  await page.route('**/arena-api',r=>{
   const q=r.request().postDataJSON();
   if(q.action!=='fumblez-shop')return r.fulfill({json:{top:[]}});
   if(q.mode==='exchange'){assert.equal(q.currency,'EXPECT');assert.equal(q.card,'kur');wallet.expect-=20;wallet.owned.push(q.card);purchases.push(q);}
   if(q.mode==='patch-exchange'){assert.equal(q.expectedCount,wallet.patches[q.card]);wallet.patches[q.card]++;if(q.free){assert.equal(q.currency,undefined);wallet.freePatches--;}else{assert.equal(q.currency,'EXPECT');wallet.expect-=10;}purchases.push(q);}
   return r.fulfill({json:wallet});
  });
  await page.goto(base+'/expect-preview');await page.locator('#menuShop').click();
  const pilot=page.locator('[data-shop-card-expect="kur"]');
  await pilot.waitFor({state:'visible'});assert.match(await pilot.textContent(),/20 EXPECT/);await pilot.click();
  await page.waitForFunction(()=>document.getElementById('shopStatus').textContent.includes('交換しました'));
  assert.equal(wallet.expect,10);assert.equal(wallet.chips,100);
  await page.locator('#referenceBack').click();await page.locator('#menuPatchShop').click();
  await page.waitForFunction(()=>document.getElementById('patchGifts')?.textContent.includes('1 / 4'));
  assert.equal(await page.locator('[data-shop-patch-expect]').count(),0);
  await page.locator('[data-shop-patch="booster"]').click();
  await page.waitForFunction(()=>document.getElementById('patchGifts')?.textContent.includes('0 / 4'));
  assert.equal(wallet.expect,10);assert.equal(wallet.chips,100);
  const patch=page.locator('[data-shop-patch-expect="barrier"]');
  assert.match(await patch.textContent(),/10 EXPECT/);await patch.click();
  await page.waitForFunction(()=>document.querySelector('[data-shop-patch-expect="reboot"]')?.disabled===true);
  assert.equal(wallet.expect,0);assert.equal(wallet.chips,100);assert.equal(wallet.patches.barrier,1);assert.equal(purchases.length,3);
  assert.deepEqual(errors,[]);
 }finally{await page.close();}
});

test('v7 CPU BATTLE generates four upgraded opponents without player purchases',async()=>{
 const page=await browser.newPage({viewport:{width:320,height:640},reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 try{
  const template=await readFile(resolve(root,'index.html'),'utf8');
  await page.route(base+'/cpu-upgrade-preview',r=>r.fulfill({contentType:'text/html',body:template.replace('<body>','<body data-fumblez-expansion="1" data-fumblez-royal-pairs="1" data-fumblez-customization="1" data-fumblez-patches="1" data-fumblez-cpu-customization="2">')}));
  await page.goto(base+'/cpu-upgrade-preview');
  await page.locator('#start').click();await page.locator('#battle').waitFor({state:'visible'});
  await page.waitForFunction(()=>[...document.querySelectorAll('#board .black .card-name')].filter(x=>x.textContent.includes('CUSTOM')).length===4);
  assert.equal(await page.locator('#board .white .card-name').filter({hasText:'CUSTOM'}).count(),0);
  assert.deepEqual(errors,[]);
 }finally{await page.close();}
});

test('v9 BARRIER announces reduction and remaining capacity on the activating card even in reduced-motion 2x playback',async()=>{
 const page=await browser.newPage({viewport:{width:320,height:640},reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const {PATCHES,simulate}=await import('./engine.mjs');
 const white=['king','guard','officer','emperor'].map((machine,i)=>({machine,pilot:['bull','gil','arts','oath'][i],patch:'barrier',dice:[0,0,10]}));
 const black=['general','army','spear','soldier'].map((machine,i)=>({machine,pilot:['fan','ray','sword','cannon'][i]}));
 const wallet={chips:100,expect:10,owned:[],price:100,patches:Object.fromEntries(Object.keys(PATCHES).map(id=>[id,id==='barrier'?4:0])),freePatches:0,patchPrice:50};
 const seed=Array.from({length:100},(_,i)=>i+1).find(seed=>simulate(black,white,{seed,rulesVersion:9,blackAutoCustomize:true,whiteAllowPatches:true}).events.some(e=>e.type==='patch'&&e.patch==='barrier'&&e.unit.startsWith('white:')));
 assert.ok(seed);
 try{
  const template=await readFile(resolve(root,'index.html'),'utf8');
  await page.addInitScript(({white,black,seed})=>{localStorage.setItem('fumblez.cpu.drafts.v1',JSON.stringify({white,black}));localStorage.setItem('fumblez.playback.speed.v1','2');const orig=crypto.getRandomValues.bind(crypto);crypto.getRandomValues=a=>a instanceof Uint32Array&&a.length===1?(a[0]=seed,a):orig(a);},{white,black,seed});
  await page.route(base+'/barrier-preview',r=>r.fulfill({contentType:'text/html',body:template.replace('<body>','<body data-arena-entry="1" data-fumblez-menu="1" data-fumblez-expansion="1" data-fumblez-customization="1" data-fumblez-patches="1" data-fumblez-cpu-customization="4">')}));
  await page.route('**/arena-api',r=>r.fulfill({json:r.request().postDataJSON().action==='fumblez-shop'?wallet:{top:[]}}));
  await page.goto(base+'/barrier-preview');await page.locator('#menuPatchShop').click();await page.locator('[data-shop-patch="barrier"]').waitFor({state:'visible'});await page.locator('#referenceBack').click();await page.locator('#menuCpu').click();
  await page.evaluate(()=>{window.__barrierSeen=false;window.__barrierHeld=false;const board=document.getElementById('board');new MutationObserver(()=>{const badge=[...board.querySelectorAll('.white .patch-notice:not([hidden])')].find(x=>x.textContent.includes('BARRIER！')&&/ダメージ −[0-9]+.*残量[0-9]+/.test(x.textContent));if(badge&&!window.__barrierSeen){window.__barrierSeen=true;setTimeout(()=>{window.__barrierHeld=!badge.hidden;},80);}}).observe(board,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden']});});
  await page.locator('#start').click();await page.waitForFunction(()=>window.__barrierSeen&&window.__barrierHeld,{},{timeout:45000}).catch(async e=>{throw Error(e.message+' status='+await page.locator('#status').textContent()+' editor='+await page.locator('#editor').isVisible()+' error='+await page.locator('#error').textContent().catch(()=>''));});
  assert.deepEqual(errors,[]);
 }finally{await page.close();}
});

test('v9 local black CPU manual equipment is free, persists, and never unlocks white inventory',async()=>{
 const page=await browser.newPage({viewport:{width:320,height:640},reducedMotion:'reduce'}),errors=[],requests=[];
 page.on('pageerror',e=>errors.push(e.message));
 const {PATCHES}=await import('./engine.mjs');
 const wallet={chips:0,expect:0,owned:[],price:100,patches:Object.fromEntries(Object.keys(PATCHES).map(id=>[id,0])),freePatches:0,patchPrice:50};
 try{
  const template=await readFile(resolve(root,'index.html'),'utf8');
  await page.route(base+'/manual-cpu',r=>r.fulfill({contentType:'text/html',body:template.replace('<body>','<body data-arena-entry="1" data-fumblez-menu="1" data-fumblez-expansion="1" data-fumblez-customization="1" data-fumblez-patches="1" data-fumblez-cpu-customization="4">')}));
  await page.route('**/arena-api',r=>{const q=r.request().postDataJSON();requests.push(q);return r.fulfill({json:q.action==='fumblez-shop'?wallet:{top:[]}});});
  await page.goto(base+'/manual-cpu');await page.locator('#menuCpu').click();await page.locator('#simplePickerMode').click();
  const slot=i=>page.locator('#slots .slot').nth(i),pick=i=>slot(i).locator('[data-patch-slot]'),choose=(i,m)=>slot(i).locator('select').first().selectOption(m);
  await choose(0,'king');assert.ok(await pick(0).locator('option[value=barrier]').isDisabled());
  await page.locator('#blackTab').click();await choose(0,'king');await choose(1,'emperor');
  await pick(0).selectOption('barrier');await pick(1).selectOption('none');
  const dialog=page.locator('#machineCustomize'),button=n=>dialog.getByRole('button',{name:n,exact:true});
  await slot(0).locator('[data-custom-slot]').click();await button('攻撃 3個を下げる').click();await button('DFを上げる').click();await button('確定').click();
  await slot(1).locator('[data-custom-slot]').click();await button('確定').click();
  assert.match(await slot(0).locator('.custom-summary').textContent(),/DF 150/);
  await page.reload();await page.locator('#menuCpu').click();await page.locator('#blackTab').click();
  assert.equal(await pick(0).inputValue(),'barrier');assert.equal(await pick(1).inputValue(),'none');assert.match(await slot(0).locator('.custom-summary').textContent(),/DF 150/);
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('fumblez.cpu.drafts.v1')));
  assert.equal(saved.black[0].patch,'barrier');assert.equal(saved.black[1].patch,null);assert.equal(saved.black[1].customization,null);assert.equal(saved.white[0].customization,undefined);
  await page.locator('#whiteTab').click();assert.ok(await pick(0).locator('option[value=barrier]').isDisabled());
  await page.locator('#start').click();await page.locator('#battle').waitFor({state:'visible'});
  assert.ok(!requests.some(q=>q.mode==='patch-exchange'));assert.deepEqual(errors,[]);
 }finally{await page.close();}
});
));
  }
  assert.equal(await page.locator('#watchPrediction').evaluate(e=>e.getBoundingClientRect().left>=0&&e.getBoundingClientRect().right<=innerWidth),true);
  await page.locator('#watchBlack').click();await page.locator('#watchAmount').fill('51');assert.equal(await page.locator('#watchConfirm').isDisabled(),true);
  await page.locator('#watchAmount').fill('10');await page.locator('#watchConfirm').click();
  await page.locator('#watchPrediction').waitFor({state:'hidden'});
  assert.deepEqual(calls.at(-1),{action:'stake',side:'black',currency:'CHIP',amount:10,id});
 }finally{await page.close();}
});
test('late spectator reconstructs completed battle and retrieves receipt without reopening prediction',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740},reducedMotion:'reduce'});
 const {simulate}=await import('./engine.mjs');
 const m=simulate([],[],{seed:37}),id='abcdef12-1234-1234-1234-abcdef123456',calls=[];
 const cards=Object.fromEntries(['black','white'].map(side=>[side,m.configs[side].map(({machine,pilot})=>({machine,pilot}))]));
 const profiles={black:{name:'BLACK OWNER',icon:'king'},white:{name:'WHITE OWNER',icon:'knight'}};
 try{
  await page.route('**/index.html',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text()).replace('<body>','<body data-arena-watch="1">')});});
  await page.route('**/arena-api',async route=>{
   const q=route.request().postDataJSON();calls.push(q);
   if(q.action==='receipt'){await route.fulfill({json:{accepted:true,outcome:'CORRECT',stake:{side:m.winner,currency:'CHIP',amount:10}}});return;}
   await route.fulfill({json:{id,kind:'FUMBLEZ',cards,profiles,serverNow:10000000,startsAt:1000,introAt:0,phase:'finished',events:m.events.map((event,i)=>({at:i*300,event})),nextCursor:m.events.length,winner:m.winner}});
  });
  await page.goto(base+'/index.html#'+id);
  await page.locator('#victory').waitFor({state:'visible'});
  assert.equal(await page.locator('#victoryName').textContent(),profiles[m.winner].name);
  await page.locator('#watchReceipt').waitFor({state:'visible'});
  assert.match(await page.locator('#watchReceipt').textContent(),/的中/);
  for(const u of [...m.teams.black,...m.teams.white])assert.equal(await page.locator('[data-unit="'+u.id+'"][data-kind="machine"] .hp').textContent(),'HP '+u.hp);
  assert.deepEqual(calls.map(x=>x.action),['fumblez-view','receipt']);
 }finally{await page.close();}
});
test('spectator NICE updates allowance and latest icon without resizing board',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740},reducedMotion:'reduce'});
 const id='abcdef12-1234-1234-1234-abcdef123456',cards={black:Array.from({length:4},()=>({machine:'guard',pilot:'arts'})),white:Array.from({length:4},()=>({machine:'soldier',pilot:'jake'}))},profiles={black:{name:'B'},white:{name:'W'}};
 let requests=0;
 try{
  await page.route('**/index.html',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text()).replace('<body>','<body data-arena-watch="1">')});});
  await page.route('https://dreixbefehl-collab.github.io/**',route=>route.abort());
  await page.route('**/arena-api',async route=>{
   const q=route.request().postDataJSON();
   if(q.action==='fumblez-nice'){requests++;await route.fulfill({json:{ok:true,remaining:1,cooldownMs:5000,events:[{seq:1,name:'先の応援',icon:'king',at:1000},{seq:2,name:'新しい応援',icon:'knight',at:6000}]}});return;}
   await route.fulfill({json:{id,cards,profiles,serverNow:7000,startsAt:5000,introAt:0,phase:'battle',events:[],nextCursor:0,nice:{remaining:2,cooldownMs:0,events:[]}}});
  });
  await page.goto(base+'/index.html#'+id);
  await page.locator('#watchNice').waitFor({state:'visible'});
  const before=await page.locator('#board').boundingBox();await page.locator('#watchNice').click();
  await page.locator('#watchNiceOverlay').waitFor({state:'visible'});
  assert.equal(await page.locator('#watchNiceName').textContent(),'By 新しい応援');
  assert.equal(await page.locator('#watchNiceIcons img').first().getAttribute('alt'),'新しい応援');
  assert.equal(await page.locator('#watchNice').textContent(),'NICE 1');assert.equal(await page.locator('#watchNice').isDisabled(),true);
  assert.deepEqual(await page.locator('#board').boundingBox(),before);assert.equal(requests,1);
 }finally{await page.close();}
});

test('mobile RULE and original CARD LIST open, enlarge and preserve edited team',async()=>{
 const page=await browser.newPage({viewport:{width:320,height:580}});
 try{
  await page.addInitScript(()=>{if(localStorage.getItem('fumblez.picker-mode.v1')===null)localStorage.setItem('fumblez.picker-mode.v1','simple');});
  await page.goto(base+'/index.html');
  const slot=page.locator('#slots .slot').first().locator('select').first();
  await slot.selectOption('guard');
  await page.locator('#openRule').click();
  assert.equal(await page.locator('#referenceTitle').textContent(),'RULE');
  const guide=page.locator('#ruleGuide');
  const titles=['パイロットと機体を組み合わせよう！','それぞれのパイロットには効果があるぞ！','攻撃する側を決めるダイスロール！','でも、6には気をつけよう！','やることはサイコロジャンケンだ！','相手の4機を倒せば勝利！'];
  for(let i=0;i<titles.length;i++){
   assert.equal(await guide.locator('.guide-title').textContent(),titles[i]);
   assert.equal(await guide.getAttribute('data-step'),String(i+1));
   assert.equal(await page.locator('#referenceContent details').count(),0);
   if(i===0)assert.equal(await guide.locator('.rule-intro-pair img').first().getAttribute('alt'),'騎・壱式');
   if(i===1){
    assert.match(await guide.locator('.guide-definition').textContent(),/攻撃値＝攻撃の威力/);
    assert.ok(await guide.evaluate(n=>n.querySelector('.guide-definition').getBoundingClientRect().bottom<=n.querySelector('.rule-intro-effect').getBoundingClientRect().top));
   }
   if(i===2){
    assert.match(await guide.locator('.guide-roll-purpose').textContent(),/どちらが攻撃するか/);
    assert.equal(await guide.locator('.guide-attack-card img').getAttribute('alt'),'騎・壱式');
    assert.deepEqual(await guide.locator('.guide-dice-choices .guide-dice-group').evaluateAll(nodes=>nodes.map(n=>[Number(n.dataset.diceCount),n.querySelectorAll('.rule-die').length,n.querySelector('.guide-attack-value').textContent])),[[1,1,'攻撃値 250'],[2,2,'攻撃値 300'],[3,3,'攻撃値 350']]);
    assert.ok(await guide.locator('.guide-attack-example').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
   }
   if(i===3){
    assert.match(await guide.locator('.guide-fumble-rule').textContent(),/片方だけ6が出たら負け。両方に出たら振り直し/);
    assert.deepEqual(await guide.locator('.guide-risk-label').allTextContents(),['6が出にくい','6が出やすい']);
    assert.deepEqual(await guide.locator('.guide-risk-compare .guide-dice-group').evaluateAll(nodes=>nodes.map(n=>n.querySelectorAll('.rule-die').length)),[1,3]);
    assert.doesNotMatch(await guide.textContent(),/%/);
   }
   if(i===4)assert.deepEqual(await guide.locator('.guide-match-row:not(.guide-match-head)').evaluateAll(nodes=>nodes.map(n=>[Number(n.querySelector('.guide-winner').dataset.diceCount),Number(n.querySelector('.guide-loser').dataset.diceCount)])),[[3,2],[2,1],[1,3]]);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   assert.ok(await page.evaluate(()=>{const r=document.querySelector('.guide-nav').getBoundingClientRect();return r.bottom<=innerHeight+1;}),'guide next button below screen '+i);
   if(i<titles.length-1)await page.locator('#guideNext').click();
  }
  assert.match(await guide.textContent(),/お気に入りの機体とパイロットで4機部隊/);assert.equal(await guide.locator('.rule-dead').count(),4);assert.equal(await page.locator('#guideBuild').isVisible(),true);
  await page.locator('#guidePrev').click();assert.equal(await guide.getAttribute('data-step'),'5');
  await page.locator('#guideNext').click();
  await page.locator('#guideDetails').click();
  assert.match(await page.locator('#referenceContent').textContent(),/士と衛は各3機まで/);
  assert.match(await page.locator('#referenceContent > p').textContent(),/黒と白の2人対戦（各陣営4機/);
  assert.doesNotMatch(await page.locator('#referenceContent').textContent(),/4人戦|4人対戦|4対4/);
  const sections=page.locator('#referenceContent details');
  assert.equal(await sections.count(),8);
  assert.deepEqual(await sections.evaluateAll(nodes=>nodes.map(n=>n.dataset.ruleSection)),['0','3','5','1','2','4','6','7']);
  assert.equal(await sections.first().locator('.rule-board .rule-card').count(),16);
  assert.equal(await page.locator('.rule-diagrams').count(),8);
  for(let i=0;i<8;i++){
   const section=sections.nth(i);
   if(!await section.evaluate(n=>n.open))await section.locator('summary').click();
   assert.ok(await section.locator('.rule-figure').count()>0);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'section '+i+' overflows');
   if(existsSync(resolve(root,'cards/manifest.json'))){
    const imgs=section.locator('.rule-card img');
    for(const img of await imgs.all()){
     await img.scrollIntoViewIfNeeded();
     await img.evaluate(async n=>{await n.decode();if(!n.naturalWidth)throw Error('missing rule image '+n.src);});
    }
   }
  }
  assert.equal(await sections.nth(3).locator('.rule-neighbor.shared').count(),3);
  assert.equal(await sections.nth(4).locator('.rule-token').count(),10);
  assert.equal(await sections.nth(1).locator('.rule-count-win').count(),3);
  assert.equal(await sections.nth(6).locator('.rule-cross').count(),1);
  assert.match(await sections.nth(7).textContent(),/自動保存/);
  if(await sections.nth(6).evaluate(n=>n.open))await sections.nth(6).locator('summary').click();

  await page.locator('#referenceContent summary').filter({hasText:'騎の変形'}).click();
  assert.equal(await sections.nth(6).evaluate(n=>n.open),true);
  assert.match(await sections.nth(6).textContent(),/使用不能/);
  await page.locator('#referenceBack').click();assert.equal(await slot.inputValue(),'guard');
  await page.locator('#openCards').click();
  assert.equal(await page.locator('.catalog-card').count(),22);
  const card=page.locator('.catalog-card').filter({has:page.getByText('衛',{exact:true})});
  assert.match(await card.textContent(),/HP 600 \/ DF 100 \/ SP 2/);assert.match(await card.textContent(),/3枚まで/);
  await card.click();
  assert.equal(await page.locator('#cardDetail').evaluate(n=>n.open),true);
  assert.equal(await page.locator('#cardDetailImage').getAttribute('alt'),'衛');
  if(existsSync(resolve(root,'cards/manifest.json')))await page.waitForFunction(()=>document.getElementById('cardDetailImage').naturalWidth===720);
  await page.locator('#cardDetailClose').click();
  assert.equal(await page.locator('#cardDetail').evaluate(n=>n.open),false);
  await page.locator('#referenceBack').click();
  assert.equal(await slot.inputValue(),'guard');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }finally{await page.close();}
});
test('all six guide titles keep semantic lines without orphaned suffixes at mobile widths',async()=>{
 const page=await browser.newPage({viewport:{width:320,height:580}});
 const lines=[["パイロットと機体を","組み合わせよう！"],["それぞれのパイロットには","効果があるぞ！"],["攻撃する側を決める","ダイスロール！"],["でも、6には","気をつけよう！"],["やることは","サイコロジャンケンだ！"],["相手の4機を倒せば勝利！"]];
 try{
  await page.goto(base+'/index.html');await page.locator('#openRule').click();
  for(let i=0;i<lines.length;i++){
   assert.deepEqual(await page.locator('.guide-title-line').allTextContents(),lines[i]);
   for(const width of [320,360,384,430]){
    await page.setViewportSize({width,height:580});
    await page.evaluate(()=>document.fonts.ready);
    const layout=await page.locator('.guide-title-line').evaluateAll(nodes=>nodes.map(n=>{
     const range=document.createRange();range.selectNodeContents(n);
     const rects=[...range.getClientRects()].filter(r=>r.width>0&&r.height>0);
     const bounds=n.getBoundingClientRect();
     return {rows:new Set(rects.map(r=>Math.round(r.top))).size,fits:rects.every(r=>r.left>=bounds.left-1&&r.right<=bounds.right+1)};
    }));
    assert.ok(layout.every(x=>x.rows===1&&x.fits),'Unexpected wrap at page '+(i+1)+' width '+width+': '+JSON.stringify(layout));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.ok(await page.evaluate(()=>document.querySelector('.guide-nav').getBoundingClientRect().bottom<=innerHeight+1),'Navigation below viewport');
   }
   if(i<lines.length-1)await page.locator('#guideNext').click();
  }
 }finally{await page.close();}
});
test('official Fumblez menu separates local CPU, registered team and reference screens',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740}});let requests=0;
 try{
  await page.route('**/index.html',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text()).replace('<body>','<body data-arena-entry="1" data-fumblez-menu="1">')});});
  await page.route('**/arena-api',async route=>{requests++;await route.fulfill({json:{version:1,ready:false,team:[{},{},{},{}],revision:0,updatedAt:0}});});
  await page.addInitScript(()=>{if(localStorage.getItem('fumblez.picker-mode.v1')===null)localStorage.setItem('fumblez.picker-mode.v1','simple');});
  await page.goto(base+'/index.html');await page.locator('#fumblezMenu').waitFor({state:'visible'});
  assert.equal(requests,0);
  assert.match(await page.locator('#ruleGuideHint').textContent(),/まずはルールを見てみよう！/);
  await page.locator('#ruleGuideHint').click();assert.equal(await page.locator('#ruleGuide').getAttribute('data-step'),'1');
  for(let i=0;i<5;i++)await page.locator('#guideNext').click();
  await page.locator('#guideBuild').click();
  assert.equal(await page.locator('#editor').isVisible(),true);assert.equal(await page.locator('#editorTitle').textContent(),'CPU BATTLE');
  assert.equal(await page.locator('#slots .slot').count(),4);assert.equal(requests,0);
  await page.locator('#menuBack').click();assert.equal(await page.locator('#ruleGuideHint').isVisible(),false);
  await page.locator('#menuCpu').click();
  assert.equal(await page.locator('#blackTab').isVisible(),true);assert.equal(await page.locator('#arenaEntry').isVisible(),false);
  await page.locator('#slots .slot').first().locator('select').first().selectOption('guard');
  await page.locator('#menuBack').click();await page.locator('#menuTeam').click();
  await page.waitForFunction(()=>document.getElementById('entryStatus').textContent==='出撃準備 OFF');
  assert.equal(await page.locator('#blackTab').isVisible(),false);assert.equal(await page.locator('#start').isVisible(),false);
  assert.equal(await page.locator('#slots .slot').first().locator('select').first().inputValue(),'');
  assert.equal(requests,1);
  await page.locator('#menuBack').click();await page.locator('#menuRule').click();await page.locator('#referenceBack').click();
  assert.equal(await page.locator('#fumblezMenu').isVisible(),true);
  await page.locator('#menuCards').click();assert.equal(await page.locator('.catalog-card').count(),22);
  await page.locator('#referenceBack').click();assert.equal(await page.locator('#fumblezMenu').isVisible(),true);
  assert.equal(await page.locator('#menuArena').getAttribute('href'),base+'/arena');
 }finally{await page.close();}
});
test('official menu inherits real top audio position and preference, keeps menu track across screens and restores after battle',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740}});
 // Local, valid 12-second PCM audio fixture. Real browser media playback and
 // seeking, without downloading large soundtrack files in this isolated test.
 const sampleRate=8000,bytes=sampleRate*12*2,wav=Buffer.alloc(44+bytes);
 wav.write('RIFF',0);wav.writeUInt32LE(36+bytes,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(sampleRate,24);wav.writeUInt32LE(sampleRate*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(bytes,40);
 try{
  const {fumblezHomeLink}=await import('../fumblez-home.mjs');
  const home=fumblezHomeLink('<html><body><audio id="bgm" preload="auto" src="/community-bgm/community-04.mp3"></audio><select id="rearMusicTrack"><option>転がる歯車</option></select><!-- LATEST_NEWS_START --></body></html>',base);
  const menu=(await readFile(resolve(root,'index.html'),'utf8')).replace('<body>','<body data-arena-entry="1" data-fumblez-menu="1">');
  await page.route(base+'/rear-home',route=>route.fulfill({contentType:'text/html',body:home}));
  await page.route(base+'/fumblez',route=>route.fulfill({contentType:'text/html',body:menu}));
  await page.route(/\.(mp3|m4a)(?:\?.*)?$/i,route=>route.fulfill({status:200,contentType:'audio/wav',body:wav}));
  await page.goto(base+'/rear-home');
  await page.evaluate(async()=>{
   localStorage.setItem('zaamd-web.bgm.v1','on');
   localStorage.setItem('zaamd-web.rear-music.v1',JSON.stringify({file:'community-bgm/community-04.mp3',on:true}));
   const a=document.getElementById('bgm');if(a.readyState<1)await new Promise(r=>a.addEventListener('loadedmetadata',r,{once:true}));a.currentTime=3;
  });
  await page.locator('#fumblezEntrance').click();await page.locator('#fumblezMenu').waitFor({state:'visible'});
  const audio=page.locator('#battleBgm');
  assert.equal(await audio.evaluate(a=>a.volume),.45);
  assert.match(await audio.getAttribute('src'),/community-04\.mp3$/);assert.equal(await audio.evaluate(a=>a.loop),true);
  await page.locator('#menuRule').click();await page.waitForFunction(()=>{const a=document.getElementById('battleBgm');return !a.paused&&a.currentTime>=2.9;});
  await page.locator('#referenceBack').click();assert.match(await audio.getAttribute('src'),/community-04\.mp3$/);
  // Exercise actual audio playback, while simulating the mobile document lifecycle.
  await page.evaluate(()=>{let hidden=false;Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden});window.testVisibility=v=>{hidden=v;document.dispatchEvent(new Event('visibilitychange'))};});
  const srcBefore=await audio.getAttribute('src');
  await page.evaluate(()=>window.testVisibility(true));
  assert.equal(await audio.evaluate(a=>a.paused),true);
  const position=await audio.evaluate(a=>a.currentTime);
  await page.waitForTimeout(180);assert.ok(Math.abs(await audio.evaluate(a=>a.currentTime)-position)<.1);
  assert.equal(await page.evaluate(()=>localStorage.getItem('zaamd-web.bgm.v1')),'on');
  await page.evaluate(()=>window.testVisibility(false));await page.waitForFunction(()=>!document.getElementById('battleBgm').paused);
  assert.equal(await audio.getAttribute('src'),srcBefore);
  await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));assert.equal(await audio.evaluate(a=>a.paused),true);
  await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));await page.waitForFunction(()=>!document.getElementById('battleBgm').paused);
  await page.locator('#bgmToggle').click();assert.equal(await audio.evaluate(a=>a.paused),true);assert.equal(await page.evaluate(()=>localStorage.getItem('zaamd-web.bgm.v1')),'off');
  await page.evaluate(()=>{window.testVisibility(true);window.testVisibility(false)});assert.equal(await audio.evaluate(a=>a.paused),true);
  await page.locator('#bgmToggle').click();await page.waitForFunction(()=>!document.getElementById('battleBgm').paused);
  await page.locator('#menuCpu').click();await page.locator('#start').click();
  assert.equal(await audio.evaluate(a=>a.loop),false);assert.equal(await audio.evaluate(a=>a.volume),.45);const awaitedBattleSource=await audio.getAttribute('src');assert.ok(BATTLE_TRACKS.some(t=>t.file===awaitedBattleSource));
  await page.evaluate(()=>window.testVisibility(true));assert.equal(await audio.evaluate(a=>a.paused),true);
  await page.evaluate(()=>window.testVisibility(false));await page.waitForFunction(()=>!document.getElementById('battleBgm').paused);
  assert.equal(await audio.getAttribute('src'),awaitedBattleSource);
  await page.locator('#exit').click();assert.equal(await audio.evaluate(a=>a.volume),.45);assert.match(await audio.getAttribute('src'),/community-04\.mp3$/);assert.equal(await audio.evaluate(a=>a.loop),true);
  await page.waitForFunction(()=>!document.getElementById('battleBgm').paused&&document.getElementById('battleBgm').currentTime>=2.9);
 }finally{await page.close();}
});
test('TEAM EDIT imports both CPU drafts, autosaves nested settings and isolates source drafts',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740}}),calls=[];
 const white=[{machine:'knight',pilot:'arts',forms:[0,10,0],formDice:[[10,0,0],[0,10,0],[0,0,10]],target:[3,2,1,0]},{},{},{}];
 const black=[{machine:'guard',pilot:'gil',dice:[2,3,5],target:[1,0,3,2]},{machine:'soldier',pilot:'bull'},{},{}];
 const saved={black,white};let entry={version:1,ready:true,team:[{machine:'king'},{},{},{}],revision:1,updatedAt:0};
 try{
  await page.addInitScript(s=>localStorage.setItem('fumblez.cpu.drafts.v1',JSON.stringify(s)),saved);
  await page.route('**/index.html',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text()).replace('<body>','<body data-arena-entry="1" data-fumblez-menu="1">')});});
  await page.route('**/arena-api',async route=>{const q=route.request().postDataJSON();calls.push(q);if(q.mode==='save')entry={...entry,team:q.team,revision:entry.revision+1};await route.fulfill({json:entry});});
  await page.addInitScript(()=>{if(localStorage.getItem('fumblez.picker-mode.v1')===null)localStorage.setItem('fumblez.picker-mode.v1','simple');});
  await page.goto(base+'/index.html');await page.locator('#menuCpu').click();assert.equal(await page.locator('#cpuTeamImport').isVisible(),false);
  await page.locator('#menuBack').click();await page.locator('#menuTeam').click();
  await page.waitForFunction(()=>document.getElementById('entryStatus').dataset.ready==='true');
  const first=page.locator('#slots .slot').first();
  await page.locator('#importCpuWhite').click();
  assert.equal(await first.locator('select').first().inputValue(),'knight');
  assert.equal(await first.locator('select').nth(1).inputValue(),'arts');
  assert.equal(await page.locator('#slots .slot').nth(1).locator('select').first().inputValue(),'');
  await page.waitForFunction(()=>document.getElementById('entryDirty').textContent==='自動保存済み');
  assert.equal(entry.team[0].machine,'knight');assert.deepEqual(entry.team[0].formDice,white[0].formDice);
  await first.locator('summary').click();
  assert.equal(await first.locator('input[aria-label="騎：形態配分 弐式"]').inputValue(),'10');
  assert.equal(await first.locator('select').nth(2).inputValue(),'3,2,1,0');
  await page.locator('#importCpuBlack').click();
  assert.equal(await first.locator('select').first().inputValue(),'guard');
  await page.waitForFunction(()=>document.getElementById('entryDirty').textContent==='自動保存済み');
  assert.equal(calls.length,3);assert.equal(calls[2].mode,'save');assert.deepEqual(calls[2].team,black.map(s=>{const {machine,pilot,target,dice}=s;return Object.fromEntries(Object.entries({machine,pilot,target,dice}).filter(([,v])=>v!==undefined));}));
  assert.equal(entry.ready,true);
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('fumblez.cpu.drafts.v1'))),saved);
  await page.locator('#importCpuWhite').click();
  await first.locator('select').nth(1).selectOption('jake');
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('fumblez.cpu.drafts.v1'))),saved);
  await page.locator('#menuBack').click();await page.locator('#menuTeam').click();
  await page.waitForFunction(()=>document.getElementById('entryStatus').dataset.ready==='true');
  assert.equal(await first.locator('select').first().inputValue(),'knight');assert.equal(await first.locator('select').nth(1).inputValue(),'jake');assert.equal(entry.ready,true);
 }finally{await page.close();}
});
test('menu HOME is thumb-friendly, points to the original site and does not cover controls',async()=>{
 for(const viewport of [{width:320,height:580},{width:384,height:740},{width:853,height:384}]){
  const page=await browser.newPage({viewport,reducedMotion:'reduce'});
  try{
   await page.route('**/index.html',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text()).replace('<body>','<body data-arena-entry="1" data-fumblez-menu="1">').replace('href="../index.html"','href="/rear-home"')});});
   await page.goto(base+'/index.html');await page.locator('#fumblezMenu').waitFor({state:'visible'});
   const home=page.locator('#menuHomeLink'),original=page.locator('#app > header > a');
   assert.equal(await original.isVisible(),false);
   assert.equal(await home.getAttribute('href'),'/rear-home');
   assert.ok(await home.evaluate(el=>{const r=el.getBoundingClientRect(),last=document.getElementById('menuCards').getBoundingClientRect();return r.width>=144&&r.height>=48&&r.left>=innerWidth/2-30&&r.right<=innerWidth&&r.top>=last.bottom;}));
   await home.scrollIntoViewIfNeeded();
   assert.ok(await home.evaluate(el=>{const r=el.getBoundingClientRect();return r.bottom<=innerHeight+1&&r.top>=0&&document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===el;}));
   await page.locator('#menuCpu').click();assert.equal(await home.isVisible(),false);assert.equal(await original.isVisible(),true);
   await page.locator('#menuBack').click();assert.equal(await home.isVisible(),true);
   await page.route(base+'/rear-home',r=>r.fulfill({contentType:'text/html',body:'HOME OK'}));
   await home.click();await page.waitForURL(base+'/rear-home');
  }finally{await page.close();}
 }
});

test('direct CPU BATTLE and TEAM EDIT navigation preserves separate drafts and blocks departure on save failure',async()=>{
 const page=await browser.newPage({viewport:{width:320,height:580}});let entry={version:1,ready:true,team:[{machine:'king'},{},{},{}],revision:1,updatedAt:0},fail=false,calls=[];
 try{
  await page.route('**/index.html',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text()).replace('<body>','<body data-arena-entry="1" data-fumblez-menu="1">')});});
  await page.route('**/arena-api',async route=>{const q=route.request().postDataJSON();calls.push(q);
   if(q.mode==='save'){if(fail){await route.fulfill({status:503,json:{error:'offline'}});return;}await new Promise(r=>setTimeout(r,400));entry={...entry,team:q.team,revision:entry.revision+1};}
   await route.fulfill({json:entry});
  });
  await page.goto(base+'/index.html');await page.locator('#menuCpu').click();
  const change=page.locator('#editorSwitch'),first=page.locator('#slots .slot').first().locator('select').first();
  assert.equal(await change.textContent(),'TEAM EDITへ');
  assert.ok(await change.evaluate(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight;}));
  await page.locator('#simplePickerMode').click();await first.selectOption('guard');
  await page.locator('#blackTab').click();await first.selectOption('soldier');await page.locator('#whiteTab').click();
  assert.equal(calls.length,0);
  await change.click();await page.waitForFunction(()=>document.getElementById('entryDirty').textContent==='自動保存済み');
  assert.equal(await change.textContent(),'CPU BATTLEへ');
  assert.equal(await page.locator('#fumblezMenu').isVisible(),false);
  assert.equal(await first.inputValue(),'king');assert.equal(entry.team[0].machine,'king');
  await page.locator('#importCpuWhite').click();fail=true;
  await change.click();await page.waitForFunction(()=>document.getElementById('entryDirty').textContent.includes('変更を保持'));
  assert.equal(await page.locator('#editorTitle').textContent(),'TEAM EDIT');assert.equal(await first.inputValue(),'guard');assert.equal(entry.team[0].machine,'king');
  fail=false;await change.click();await page.waitForFunction(()=>document.getElementById('editorTitle').textContent==='CPU BATTLE');
  assert.equal(entry.team[0].machine,'guard');assert.equal(entry.ready,true);
  assert.equal(await first.inputValue(),'guard');await page.locator('#blackTab').click();assert.equal(await first.inputValue(),'soldier');
  await change.click();await page.waitForFunction(()=>document.getElementById('entryDirty').textContent==='自動保存済み');
  assert.equal(await first.inputValue(),'guard');
  await first.selectOption('knight');await change.click();await page.waitForFunction(()=>document.getElementById('editorTitle').textContent==='CPU BATTLE');
  assert.equal(entry.team[0].machine,'knight');assert.equal(await first.inputValue(),'guard');
 }finally{await page.close();}
});

test('TEAM EDIT keeps failed autosaves and flushes latest changes before menu navigation',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740}});
 let entry={version:1,ready:true,team:[{machine:'king'},{},{},{}],revision:1,updatedAt:0},fail=true;
 try{
  await page.route('**/index.html',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text()).replace('<body>','<body data-arena-entry="1" data-fumblez-menu="1">')});});
  await page.route('**/arena-api',async route=>{
   const q=route.request().postDataJSON();
   if(q.mode==='save'){
    if(fail){await route.fulfill({status:503,json:{error:'offline'}});return;}
    await new Promise(r=>setTimeout(r,400));
    entry={...entry,team:q.team,revision:entry.revision+1};
   }
   await route.fulfill({json:entry});
  });
  await page.addInitScript(()=>{if(localStorage.getItem('fumblez.picker-mode.v1')===null)localStorage.setItem('fumblez.picker-mode.v1','simple');});
  await page.goto(base+'/index.html');await page.locator('#menuTeam').click();
  await page.waitForFunction(()=>document.getElementById('entryDirty').textContent==='自動保存済み');
  const first=page.locator('#slots .slot').first().locator('select').first();
  await first.selectOption('guard');await page.locator('#menuBack').click();
  await page.waitForFunction(()=>document.getElementById('entryDirty').textContent.includes('変更を保持'));
  assert.equal(await first.inputValue(),'guard');assert.equal(entry.team[0].machine,'king');
  assert.equal(await page.locator('#editor').isVisible(),true);
  fail=false;await page.locator('#entryRefresh').click();
  await page.waitForFunction(()=>document.getElementById('entryDirty').textContent==='同期中…');
  await first.selectOption('knight');
  await page.locator('#menuBack').click();await page.locator('#fumblezMenu').waitFor({state:'visible'});
  assert.equal(entry.team[0].machine,'knight');assert.equal(entry.ready,true);
  await page.locator('#menuTeam').click();await page.waitForFunction(()=>document.getElementById('entryDirty').textContent==='自動保存済み');
  assert.equal(await first.inputValue(),'knight');
 }finally{await page.close();}
});
test('staged cross-origin Pages assets load under exact Worker CSP with same-origin account API',{skip:!existsSync('/tmp/fumblez-site/fumblez/cards/manifest.json')},async()=>{
 const {fumblezPage}=await import('../fumblez-page.mjs');
 const template=await readFile(resolve(root,'index.html'),'utf8');
 const page=await browser.newPage({viewport:{width:360,height:740},reducedMotion:'reduce'});
 const errors=[],blocked=[],assets=new Set(),versioned=new Set(),api=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'&&/Content Security Policy|CORS policy/.test(m.text()))blocked.push(m.text())});
 try{
  await page.route(base+'/fumblez',async route=>{const p=fumblezPage(template,base+'/fumblez');await route.fulfill({status:200,headers:p.headers,body:p.page});});
  await page.route('https://dreixbefehl-collab.github.io/Zaamd-Web/**',async route=>{
   const url=new URL(route.request().url()),name=url.pathname.slice('/Zaamd-Web/'.length),file=resolve('/tmp/fumblez-site',name);
   if(url.searchParams.get('v')==='20261214-r32')versioned.add(name);
   if(!file.startsWith('/tmp/fumblez-site/'))return route.abort();
   const type=mime[extname(file)]??(file.endsWith('.mp3')?'audio/mpeg':'application/octet-stream');
   try{const data=await readFile(file);assets.add(name);await route.fulfill({status:200,headers:{'Content-Type':type,'Access-Control-Allow-Origin':'*','X-Content-Type-Options':'nosniff'},body:data});}catch{await route.fulfill({status:404,body:''});}
  });
  await page.route(base+'/arena-api',async route=>{api.push(route.request().postDataJSON());await route.fulfill({json:{version:1,ready:false,team:[{},{},{},{}],revision:0,updatedAt:0}});});
  await page.goto(base+'/fumblez');await page.locator('#fumblezMenu').waitFor({state:'visible'});
  assert.equal(await page.locator('#menuArena').getAttribute('href'),base+'/arena');
  assert.equal(await page.locator('html').getAttribute('data-fumblez-ui'),'20261214-r32');
  assert.deepEqual([...versioned].sort(),['fumblez/arena-entry.mjs','fumblez/bgm.mjs','fumblez/card-access.mjs','fumblez/engine.mjs','fumblez/playback.mjs','fumblez/reference.mjs','fumblez/se.mjs','fumblez/ui.css','fumblez/ui.mjs']);
  await page.locator('#menuRule').click();assert.match(await page.locator('#referenceContent').textContent(),/パイロットと機体を組み合わせよう！/);
  await page.locator('#referenceBack').click();
  await page.locator('#menuTeam').click();await page.waitForFunction(()=>document.getElementById('entryStatus').textContent==='出撃準備 OFF');
  assert.deepEqual(api,[{action:'fumblez-entry',mode:'read'}]);
  await page.locator('#menuBack').click();await page.locator('#menuCards').click();
  await page.evaluate(async()=>{for(const img of document.querySelectorAll('.catalog-card img')){img.loading='eager';await img.decode();}});
  assert.equal([...assets].filter(p=>/^fumblez\/cards\/card-\d\d\.webp$/.test(p)).length,22);
  await page.locator('#referenceBack').click();await page.locator('#menuCpu').click();
  await page.locator('#start').click();await page.locator('#battle').waitFor({state:'visible'});
  await page.waitForFunction(()=>[...document.querySelectorAll('#board img')].length===16&&[...document.querySelectorAll('#board img')].every(x=>x.complete&&x.naturalWidth===720));
  assert.ok(assets.has('fumblez/ui.css')&&assets.has('fumblez/ui.mjs')&&assets.has('fumblez/reference.mjs'));
  assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
  console.log('FUMBLEZ staged assets: Worker CSP, cross-origin modules, 22 cards and same-origin registration verified');
 }finally{await page.close();}
});
test('default cinematic playback holds each reveal and real Web Audio SE unlocks on a touch',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740},reducedMotion:'no-preference'});
 try{
  await page.addInitScript(()=>{
   const C=window.AudioContext||window.webkitAudioContext;
   window.seProbe={starts:0,contexts:[]};
   if(C){
    const original=C.prototype.createOscillator;
    C.prototype.createOscillator=function(){window.seProbe.contexts.push(this);const o=original.call(this),start=o.start.bind(o);o.start=(...args)=>{window.seProbe.starts++;return start(...args);};return o;};
   }
  });
  await page.goto(base+'/index.html');
  await page.locator('#seToggle').click();assert.equal(await page.locator('#seToggle').textContent(),'SE OFF');
  await page.locator('#seToggle').click();assert.equal(await page.locator('#seToggle').textContent(),'SE ON');
  await page.waitForFunction(()=>window.seProbe.starts>=2&&window.seProbe.contexts.some(c=>c.state==='running'));
  assert.equal(await page.locator('#battleBgm').evaluate(a=>a.volume),.45);
  await page.evaluate(()=>{
   window.revealTimes=[];let count=-1;
   new MutationObserver(()=>{const n=document.querySelectorAll('#board .card-cell:not(.covered)').length;if(n!==count){count=n;window.revealTimes.push([n,performance.now()]);}}).observe(document.getElementById('board'),{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
  });
  await page.locator('#start').click();
  assert.equal(await page.locator('#speed').inputValue(),'2');
   assert.deepEqual(await page.locator('#speed option').allTextContents(),['0.5×','1×','2×']);
  await page.waitForFunction(()=>window.revealTimes.some(([n])=>n===4),{},{timeout:10000});
  const times=await page.evaluate(()=>window.revealTimes);const one=times.find(([n])=>n===1),four=times.find(([n])=>n===4);
  assert.ok(one&&four&&four[1]-one[1]>=850&&four[1]-one[1]<1900,'opening should breathe at standard speed');
  await page.locator('#exit').click();
 }finally{await page.close();}
});
test('battle speed preference persists across reload and invalid stored speed defaults to standard',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740}});
 try{
  await page.goto(base+'/index.html');
  await page.locator('#start').click();
  assert.equal(await page.locator('#speed').inputValue(),'2');
  for(const v of ['1','4']){
   await page.locator('#speed').selectOption(v);
   await page.reload();
   await page.locator('#start').click();
   assert.equal(await page.locator('#speed').inputValue(),v);
  }
  await page.evaluate(()=>localStorage.setItem('fumblez.playback.speed.v1','invalid'));
  await page.reload();await page.locator('#start').click();
  assert.equal(await page.locator('#speed').inputValue(),'2');
 }finally{await page.close();}
});
test('cinematic duel identifies both endpoints, paired hit precedes HP, defeated cards turn over without board movement',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740},reducedMotion:'no-preference'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.goto(base+'/index.html');
  await page.evaluate(()=>{
   Object.defineProperty(crypto,'getRandomValues',{value:a=>{a.fill(42);return a;}});
   window.cinematic={aim:false,attack:false,hit:false,hp:false,dead:false,wrong:[],board:null};
   const board=document.getElementById('board'),p=window.cinematic;
   const rect=()=>{const b=board.getBoundingClientRect();return [b.x,b.y,b.width,b.height].join(',');};
   const group=id=>[...board.querySelectorAll('.card-cell')].filter(c=>c.dataset.unit===id);
   new MutationObserver(()=>{
    if(board.querySelectorAll('.card-cell').length!==16)return;
    if(!p.board)p.board=rect();else if(p.board!==rect())p.wrong.push('board moved');
    if(board.querySelector('.attack-path,svg'))p.wrong.push('arrow overlay');
    const a=[...board.querySelectorAll('.attacker')],z=[...board.querySelectorAll('.targeted')];
    const status=document.getElementById('status').textContent;
    if(a.length&&z.length){
     if(a.length!==2||z.length!==2||a[0].dataset.unit!==a[1].dataset.unit||z[0].dataset.unit!==z[1].dataset.unit||a[0].dataset.unit===z[0].dataset.unit)p.wrong.push('invalid paired roles');
     if(status.includes(' VS ')){p.aim=true;p.pending=null;}
     if(/^攻撃 \d+ − 防御 \d+ ＝ \d+$/.test(status)){
      p.pending={id:z[0].dataset.unit,amount:Number(status.split('＝ ')[1])};
      const moving=board.querySelectorAll('.attack-lunge');
      if(moving.length===1&&moving[0].dataset.kind==='machine'&&moving[0].classList.contains('attacker')&&getComputedStyle(moving[0]).animationName==='card-lunge')p.attack=true;
      else p.wrong.push('incorrect attack lunge');
     }
    }
    if(/追加ダイス|EXTRA ROLL/.test(status))p.wrong.push('obsolete wording');
    if(status==='命中判定！ 6はFumble！'&&document.getElementById('battleAnnouncement').textContent===status&&!document.getElementById('battleAnnouncement').hidden)p.hitLabel=true;
    const bursts=[...board.querySelectorAll('.pilot-burst')];
    if(bursts.length){
     if(bursts.length!==1||bursts[0].dataset.kind!=='pilot'||!bursts[0].classList.contains('pilot-active')||bursts[0].classList.contains('dead'))p.wrong.push('invalid pilot burst');
     else if(getComputedStyle(bursts[0]).animationName==='pilot-lift'){
      p.pilotBurst=true;
      const label=bursts[0].querySelector('.pilot-effect');
      if(label.hidden||!label.textContent||parseFloat(getComputedStyle(label).fontSize)<12)p.wrong.push('missing readable pilot effect');
      else p.pilotEffect=true;
     }
    }
    const hit=board.querySelector('.card-cell.hit');
    if(hit){const cards=group(hit.dataset.unit);if(cards.length===2&&cards.every(c=>c.classList.contains('hit'))){p.hit=true;p.before={id:hit.dataset.unit,hp:cards.find(c=>c.dataset.kind==='machine').querySelector('.hp').textContent,full:p.pending?.id===hit.dataset.unit?p.pending.amount:50};}else p.wrong.push('unpaired impact');}
    const loss=board.querySelector('.hp-loss');
    if(loss&&p.before?.id===loss.dataset.unit&&loss.querySelector('.hp').textContent!==p.before.hp){
     p.hp=true;
     const amount=p.before.full;
     const before=Number(p.before.hp.replace('HP ','')),after=Number(loss.querySelector('.hp').textContent.replace('HP ',''));
     if(after!==Math.max(0,before-amount))p.wrong.push('incorrect clamped HP');
     p.pending=null;
     const overlay=loss.querySelector('.hp-change');
     if(overlay.hidden||overlay.textContent!=='−'+amount)p.wrong.push('incorrect damage overlay');else p.damageValue=true;
    }
    if([...document.querySelectorAll('.power-number')].every(n=>/^\d+$/.test(n.textContent)))p.power=true;
    if([...document.querySelectorAll('.power-label')].some(n=>n.textContent!=='攻撃値'))p.wrong.push('incorrect attack terminology');
    const dead=board.querySelector('.card-cell.dead');
    if(dead){const cards=group(dead.dataset.unit);if(cards.every(c=>c.classList.contains('dead')&&getComputedStyle(c,'::after').backgroundImage.includes('card-back.webp')&&getComputedStyle(c,'::after').filter.includes('brightness')))p.dead=true;else p.wrong.push('unpaired defeat');}
   }).observe(board,{attributes:true,childList:true,subtree:true,characterData:true});
  });
  await page.locator('#start').click();await page.locator('#speed').selectOption('4');
  await page.waitForFunction(()=>window.cinematic.aim&&window.cinematic.attack&&window.cinematic.hit&&window.cinematic.hp&&window.cinematic.dead&&window.cinematic.hitLabel&&window.cinematic.pilotBurst&&window.cinematic.damageValue&&window.cinematic.power&&window.cinematic.pilotEffect,{},{timeout:90000});
  assert.deepEqual(await page.evaluate(()=>window.cinematic.wrong),[]);assert.deepEqual(errors,[]);
  await page.locator('#exit').click();
 }finally{await page.close();}
});
test('one rolling team at a time and each settled die flashes without re-creating its node',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740},reducedMotion:'no-preference'});
 try{
  await page.goto(base+'/index.html');
  await page.evaluate(()=>{
   Object.defineProperty(crypto,'getRandomValues',{value:a=>{a.fill(42);return a;}});
   const p=window.diceProbe={black:false,white:false,waiting:false,flash:0,wrong:[]};
   const root=document.getElementById('dice'),known=new WeakSet();
   new MutationObserver(()=>{
    const active=[...root.querySelectorAll('.rolling-side')];
    if(active.length>1)p.wrong.push('two rolling sides');
    if(active[0])p[active[0].id==='blackDice'?'black':'white']=true;
    for(const die of root.querySelectorAll('.die')){
     if(die.classList.contains('waiting')){p.waiting=true;if(die.children.length||die.dataset.face!=='null')p.wrong.push('waiting face revealed');}
     if(die.classList.contains('rolling')&&!die.closest('.rolling-side'))p.wrong.push('inactive side rolling');
     if(die.classList.contains('settle-flash')&&!known.has(die)){known.add(die);p.flash++;if(die.dataset.locked!=='true')p.wrong.push('unsettled flash');}
    }
   }).observe(root,{subtree:true,childList:true,attributes:true});
  });
  await page.locator('#start').click();await page.locator('#speed').selectOption('4');
  await page.waitForFunction(()=>window.diceProbe.black&&window.diceProbe.white&&window.diceProbe.waiting&&window.diceProbe.flash>=2,{},{timeout:30000});
  assert.deepEqual(await page.evaluate(()=>window.diceProbe.wrong),[]);
  await page.locator('#exit').click();
 }finally{await page.close();}
});
test('Knight transformation and form loss animate with large on-board captions',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740},reducedMotion:'no-preference'});
 const {simulate}=await import('./engine.mjs');
 const white=[{machine:'knight',forms:[0,10,0]},{},{},{}],black=[{},{},{},{}];
 let seed=1;
 for(;seed<500;seed++){
  const m=simulate(black,white,{seed});
  const f=m.events.findIndex(e=>e.type==='form-break'&&e.unit==='white:0'&&e.lost===2);
  if(f>=0&&f<50)break;
 }
 assert.ok(seed<500);
 try{
  await page.goto(base+'/index.html');
  await page.evaluate(({white,black})=>localStorage.setItem('fumblez.cpu.drafts.v1',JSON.stringify({white,black})),{white,black});
  await page.reload();
  await page.evaluate(seed=>{
   Object.defineProperty(crypto,'getRandomValues',{value:a=>{a.fill(seed);return a;}});
   const board=document.getElementById('board'),banner=document.getElementById('battleAnnouncement');
   const p=window.formProbe={transform:false,broken:false,wrong:[]};
   const showcase=document.getElementById('formShowcase');
   new MutationObserver(()=>{
    const card=board.querySelector('[data-unit="white:0"][data-kind="machine"]');
    if(!card)return;
    if(card.classList.contains('form-changing')){
     if(banner.hidden||banner.textContent!=='弐式へ変形！'||getComputedStyle(card).animationName!=='knight-change')p.wrong.push('transform presentation');
     else if(showcase.hidden||showcase.dataset.unit!=='white:0'||showcase.dataset.kind!=='form'||banner.parentElement!==showcase||showcase.querySelector('.form-prior').src===showcase.querySelector('.form-next').src||getComputedStyle(showcase.querySelector('.form-next')).animationName!=='showcase-next')p.wrong.push('missing enlarged transformation');
     else p.transform=true;
    }
    if(card.classList.contains('form-broken')){
     if(banner.hidden||banner.textContent!=='弐式使用不能！'||getComputedStyle(card).animationName!=='knight-break')p.wrong.push('form loss presentation');
     else if(showcase.hidden||showcase.dataset.kind!=='form-break'||banner.parentElement!==showcase||showcase.querySelector('.form-prior').src===showcase.querySelector('.form-next').src)p.wrong.push('missing enlarged form loss');
     else p.broken=true;
    }
   }).observe(document.getElementById('battle'),{subtree:true,attributes:true,childList:true,characterData:true});
  },seed);
  await page.locator('#start').click();await page.locator('#speed').selectOption('4');
  await page.waitForFunction(()=>window.formProbe.transform&&window.formProbe.broken,{},{timeout:90000});
  assert.deepEqual(await page.evaluate(()=>window.formProbe.wrong),[]);
  await page.locator('#exit').click();
 }finally{await page.close();}
});
}finally{
 test.after(async()=>{await browser.close();await new Promise(r=>server.close(r));});
}

test('team editor to battle skips Tactical Velocity even when it is next in the saved bag',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740}});
 try{
  await page.addInitScript(()=>{
   localStorage.setItem('zaamd-web.bgm.v1','on');
   localStorage.setItem('zaamd-web.rear-music.v1',JSON.stringify({file:'10Tactical Velocity.mp3',mode:'repeat',on:true}));
   localStorage.setItem('fumblez.battle-bgm-bag.v1',JSON.stringify({queue:['../10Tactical Velocity.mp3','../Fumblez1.mp3'],previous:'../Fumblez2.mp3'}));
  });
  const menu=(await readFile(resolve(root,'index.html'),'utf8')).replace('<body>','<body data-arena-entry="1" data-fumblez-menu="1">');
  await page.route(base+'/fumblez',route=>route.fulfill({contentType:'text/html',body:menu}));
  const sampleRate=8000,bytes=sampleRate*12*2,wav=Buffer.alloc(44+bytes);
  wav.write('RIFF',0);wav.writeUInt32LE(36+bytes,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(sampleRate,24);wav.writeUInt32LE(sampleRate*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(bytes,40);
  await page.route(/\.(mp3|m4a)(?:\?.*)?$/i,route=>route.fulfill({status:200,contentType:'audio/wav',body:wav}));
  await page.goto(base+'/fumblez');
  await page.locator('#menuCpu').click();
  const audio=page.locator('#battleBgm');
  assert.match(await audio.getAttribute('src'),/10Tactical%20Velocity\.mp3$/);
  await page.locator('#start').click();
  assert.equal(await audio.getAttribute('src'),'../Fumblez1.mp3');
 }finally{await page.close();}
});

test('player customization modal validates budget, survives reload, and is unavailable for CPU',async()=>{
 const page=await browser.newPage({viewport:{width:320,height:640},reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  const template=await readFile(resolve(root,'index.html'),'utf8');
  await page.route(base+'/custom-preview',r=>r.fulfill({contentType:'text/html',body:template.replace('<body>','<body data-fumblez-expansion="1" data-fumblez-customization="1">')}));
  await page.goto(base+'/custom-preview');await page.locator('#simplePickerMode').click();
  const slot=page.locator('#slots .slot').first(),choose=slot.locator('select').first();
  await choose.selectOption('emperor');await slot.locator('[data-custom-slot="0"]').click();
  const dialog=page.locator('#machineCustomize');
  assert.ok(await dialog.isVisible());
  const save=dialog.getByRole('button',{name:'確定',exact:true});
  assert.ok(await dialog.getByRole('button',{name:'SPを上げる',exact:true}).isDisabled());
  for(let i=0;i<5;i++)await dialog.getByRole('button',{name:'攻撃 3個を下げる',exact:true}).click();
  assert.ok(await save.isDisabled());assert.match(await dialog.locator('.custom-pool').textContent(),/250/);
  await dialog.getByRole('button',{name:'SPを上げる',exact:true}).click();await dialog.getByRole('button',{name:'HPを上げる',exact:true}).click();
  assert.ok(await dialog.getByRole('button',{name:'攻撃 1個を上げる',exact:true}).isDisabled());
  await dialog.getByRole('button',{name:'DFを上げる',exact:true}).click();
  assert.ok(!await save.isDisabled());await save.click();
  assert.match(await slot.locator('.custom-summary').textContent(),/HP 450.*DF 100.*SP 8/);
  assert.match(await slot.locator('.custom-attack').textContent(),/250 \/ 300 \/ 100/);
  await page.reload();assert.match(await slot.locator('.custom-summary').textContent(),/HP 450.*DF 100.*SP 8/);
  await slot.locator('[data-custom-slot="0"]').click();
  await dialog.getByRole('button',{name:'初期性能に戻す'}).click();await dialog.getByRole('button',{name:'閉じる ×'}).click();
  assert.match(await slot.locator('.custom-summary').textContent(),/HP 450.*DF 100.*SP 8/);
  await page.locator('#blackTab').click();await choose.selectOption('emperor');assert.equal(await page.locator('[data-custom-slot]').count(),0);
  await page.locator('#whiteTab').click();
  await page.locator('#start').click();await page.locator('#battle').waitFor({state:'visible'});
  await page.waitForFunction(()=>[...document.querySelectorAll('#board .card-name')].some(x=>x.textContent.includes('CUSTOM')));
  await page.locator('#exit').click();
  await choose.selectOption('king');assert.ok(!await slot.locator('.custom-attack').count());
  await choose.selectOption('knight');await slot.locator('[data-custom-slot="0"]').click();
  await dialog.getByRole('button',{name:'攻撃 250を下げる',exact:true}).click();
  assert.ok(await dialog.getByRole('button',{name:'攻撃 350を上げる',exact:true}).isDisabled());
  await dialog.getByRole('button',{name:'攻撃 250を下げる',exact:true}).click();
  await dialog.getByRole('button',{name:'攻撃 350を上げる',exact:true}).click();
  assert.match(await dialog.locator('.custom-forms').textContent(),/壱式 150\/300\/400.*弐式 400\/300\/150.*参式 150\/400\/300/);
  await dialog.getByRole('button',{name:'攻撃 250を下げる',exact:true}).click();
  await dialog.getByRole('button',{name:'攻撃 250を下げる',exact:true}).click();
  assert.ok(await dialog.getByRole('button',{name:'攻撃 350を上げる',exact:true}).isDisabled());
  await dialog.getByRole('button',{name:'DFを上げる',exact:true}).click();await dialog.getByRole('button',{name:'DFを上げる',exact:true}).click();
  await dialog.getByRole('button',{name:'攻撃 250を下げる',exact:true}).click();
  assert.ok(await dialog.getByRole('button',{name:'DFを上げる',exact:true}).isDisabled());
  await dialog.getByRole('button',{name:'攻撃 250を上げる',exact:true}).click();
  await save.click();
  assert.match(await slot.locator('.custom-attack').textContent(),/50 \/ 300 \/ 400/);
  assert.match(await slot.locator('.custom-summary').textContent(),/DF 250/);
  assert.deepEqual(errors,[]);
 }finally{await page.close();}
});


test('machine dice memory recalls latest valid presets across slots, picker modes, reload and player editors',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const key='fumblez.machine-dice-memory.v1';
 try{
  await page.goto(base+'/index.html');await page.locator('#simplePickerMode').click();
  const slot=i=>page.locator('#slots .slot').nth(i);
  const choose=(i,m)=>slot(i).locator('select').first().selectOption(m);
  const open=async i=>{if(!await slot(i).locator('details').evaluate(e=>e.open))await slot(i).locator('summary').click();};
  const set=async(i,title,labels,values)=>{await open(i);await slot(i).getByLabel(title+'を固定',{exact:true}).check();for(let j=0;j<3;j++)await slot(i).getByLabel(title+' '+labels[j],{exact:true}).fill(String(values[j]));};
  const check=async(i,title,labels,values)=>{await open(i);assert.ok(await slot(i).getByLabel(title+'を固定',{exact:true}).isChecked());for(let j=0;j<3;j++)assert.equal(await slot(i).getByLabel(title+' '+labels[j],{exact:true}).inputValue(),String(values[j]));};
  const normal='通常ダイス配分',labels=['1個','2個','3個'],forms='騎：形態配分',formLabels=['壱式','弐式','参式'];
  await choose(0,'king');await set(0,normal,labels,[10,0,0]);
  await choose(0,'emperor');await open(0);assert.equal(await slot(0).getByLabel(normal+'を固定',{exact:true}).isChecked(),false);
  await set(0,normal,labels,[0,10,0]);
  await choose(0,'king');await check(0,normal,labels,[10,0,0]);
  await slot(0).getByLabel(normal+' 1個',{exact:true}).fill('9');
  await choose(0,'emperor');await check(0,normal,labels,[0,10,0]);
  await choose(0,'king');await check(0,normal,labels,[10,0,0]);
  await choose(0,'knight');await set(0,forms,formLabels,[0,10,0]);
  await set(0,'壱式 ダイス配分',labels,[10,0,0]);await set(0,'弐式 ダイス配分',labels,[0,10,0]);await set(0,'参式 ダイス配分',labels,[0,0,10]);
  await choose(0,'king');await page.locator('#cardPickerMode').click();
  await page.locator('[data-pick-slot="1"][data-pick-kind="machine"]').click();
  await page.locator('#teamPickerGrid [data-card-id="knight"]').click();await page.locator('#teamPickerConfirm').click();
  await check(1,forms,formLabels,[0,10,0]);await check(1,'壱式 ダイス配分',labels,[10,0,0]);await check(1,'弐式 ダイス配分',labels,[0,10,0]);await check(1,'参式 ダイス配分',labels,[0,0,10]);
  await page.locator('#simplePickerMode').click();await page.locator('#blackTab').click();
  await choose(0,'king');await open(0);assert.equal(await slot(0).getByLabel(normal+'を固定',{exact:true}).isChecked(),false);
  await set(0,normal,labels,[0,0,10]);
  await page.locator('#whiteTab').click();await check(0,normal,labels,[10,0,0]);
  await slot(0).getByLabel(normal+'を固定',{exact:true}).uncheck();await choose(0,'emperor');await choose(0,'king');await open(0);assert.equal(await slot(0).getByLabel(normal+'を固定',{exact:true}).isChecked(),false);
  await page.reload();await choose(0,'emperor');await check(0,normal,labels,[0,10,0]);
  const saved=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  assert.equal(saved.player.king.dice,null);assert.deepEqual(saved.cpu.king.dice,[0,0,10]);
  assert.deepEqual(saved.player.knight,{forms:[0,10,0],form0:[10,0,0],form1:[0,10,0],form2:[0,0,10]});
  const template=await readFile(resolve(root,'index.html'),'utf8');
  await page.route(base+'/memory-team',r=>r.fulfill({contentType:'text/html',body:template.replace('<body>','<body data-arena-entry="1" data-fumblez-menu="1" data-fumblez-streak="1">')}));
  let entry={version:1,ready:false,team:[{},{},{},{}],revision:0,updatedAt:0};
  await page.route('**/arena-api',r=>{const q=r.request().postDataJSON();if(q.action==='fumblez-entry'){if(q.mode==='save')entry={...entry,team:q.team,revision:entry.revision+1};return r.fulfill({json:entry});}return r.fulfill({json:q.mode==='ranking'?{top:[]}:{best:0,bestTeam:null,current:0,team:null,pending:null,last:null}});});
  await page.goto(base+'/memory-team');await page.locator('#menuTeam').click();await page.waitForFunction(()=>!document.getElementById('slots').inert);
  await choose(0,'emperor');await check(0,normal,labels,[0,10,0]);
  await page.waitForFunction(()=>document.getElementById('entryDirty').textContent==='自動保存済み');
  assert.deepEqual(entry.team[0].dice,[0,10,0]);
  await page.locator('#menuBack').click();await page.locator('#menuStreak').click();await page.waitForFunction(()=>!document.getElementById('slots').inert);
  // WIN STREAK inherits the CPU white draft, which already contains Knight at slot 1.
  // Release that copy before selecting Knight at slot 0 under the v1 card limit.
  assert.equal(await slot(1).locator('select').first().inputValue(),'knight');
  await choose(1,'');
  await choose(0,'knight');await check(0,forms,formLabels,[0,10,0]);await check(0,'参式 ダイス配分',labels,[0,0,10]);
  assert.deepEqual(errors,[]);
 }finally{await page.close();}
});


test('confirmed customization remembers per-machine presets, reset, and independent copies',async()=>{
 const page=await browser.newPage({viewport:{width:360,height:740},reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const key='fumblez.machine-custom-memory.v1';
 try{
  const template=await readFile(resolve(root,'index.html'),'utf8');
  await page.route(base+'/custom-memory',r=>r.fulfill({contentType:'text/html',body:template.replace('<body>','<body data-fumblez-expansion="1" data-fumblez-customization="1">')}));
  await page.goto(base+'/custom-memory');await page.locator('#simplePickerMode').click();
  const slot=i=>page.locator('#slots .slot').nth(i);
  const choose=(i,m)=>slot(i).locator('select').first().selectOption(m);
  const open=i=>slot(i).locator('[data-custom-slot]').click();
  const dialog=page.locator('#machineCustomize');
  const button=name=>dialog.getByRole('button',{name,exact:true});
  const stats=async(i,re)=>assert.match(await slot(i).locator('.custom-summary').textContent(),re);
  await choose(0,'emperor');await open(0);
  await button('攻撃 3個を下げる').click();await button('DFを上げる').click();await button('確定').click();
  await stats(0,/DF 100/);
  await choose(0,'king');assert.equal(await slot(0).locator('.custom-attack').count(),0);
  await choose(0,'emperor');await stats(0,/DF 100/);
  await choose(1,'emperor');await stats(1,/DF 100/);
  await open(1);await button('攻撃 3個を下げる').click();await button('DFを上げる').click();await button('確定').click();
  await stats(0,/DF 100/);await stats(1,/DF 150/);
  await choose(0,'king');await choose(0,'emperor');await stats(0,/DF 150/);
  await open(0);await button('初期性能に戻す').click();await button('閉じる ×').click();
  await choose(0,'king');await choose(0,'emperor');await stats(0,/DF 150/);
  await page.reload();await choose(0,'king');await choose(0,'emperor');await stats(0,/DF 150/);
  await page.locator('#blackTab').click();await choose(0,'emperor');await stats(0,/DF 50/);assert.equal(await page.locator('[data-custom-slot]').count(),0);
  await page.locator('#whiteTab').click();await open(0);await button('初期性能に戻す').click();await button('確定').click();
  await stats(0,/DF 50/);await stats(1,/DF 150/);
  await choose(0,'king');await choose(0,'emperor');await stats(0,/DF 50/);
  assert.equal(await slot(0).locator('.custom-attack').count(),0);
  const saved=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  assert.equal(saved.emperor,null);
  assert.deepEqual(errors,[]);
 }finally{await page.close();}
});


test('v5 patch shop shows four gifts and equips only owned copies, without touching CPU',async()=>{
 const page=await browser.newPage({viewport:{width:320,height:640},reducedMotion:'reduce'});const errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 const {PATCHES}=await import('./engine.mjs');
 const wallet={chips:100,owned:[],price:100,patches:Object.fromEntries(Object.keys(PATCHES).map(id=>[id,0])),freePatches:4,patchPrice:50};
 try{
  const template=await readFile(resolve(root,'index.html'),'utf8');
  await page.route(base+'/patch-preview',r=>r.fulfill({contentType:'text/html',body:template.replace('<body>','<body data-arena-entry="1" data-fumblez-menu="1" data-fumblez-expansion="1" data-fumblez-customization="1" data-fumblez-patches="1">')}));
  await page.route('**/arena-api',r=>{const q=r.request().postDataJSON();if(q.action==='fumblez-shop'){if(q.mode==='patch-exchange'){assert.equal(q.expectedCount,wallet.patches[q.card]);wallet.patches[q.card]++;if(q.free)wallet.freePatches--;else wallet.chips-=50;}return r.fulfill({json:wallet});}return r.fulfill({json:{top:[]}});});
  await page.goto(base+'/patch-preview');await page.locator('#menuPatchShop').click();
  await page.waitForFunction(()=>document.getElementById('patchGifts')?.textContent.includes('4 / 4'));
  await page.locator('[data-shop-patch="booster"]').click();
  await page.waitForFunction(()=>document.getElementById('patchGifts')?.textContent.includes('3 / 4'));
  assert.equal(wallet.chips,100);assert.equal(wallet.patches.booster,1);
  await page.locator('#referenceBack').click();await page.locator('#menuCpu').click();await page.locator('#simplePickerMode').click();
  const slots=page.locator('#slots .slot');
  await slots.nth(0).locator('select').first().selectOption('emperor');
  await slots.nth(1).locator('select').first().selectOption('king');
  await slots.nth(0).locator('[data-patch-slot]').selectOption('booster');
  assert.ok(await slots.nth(1).locator('[data-patch-slot] option[value=booster]').isDisabled());
  await slots.nth(0).locator('[data-patch-slot]').selectOption('');
  await slots.nth(1).locator('[data-patch-slot]').selectOption('booster');
  await page.locator('#blackTab').click();await slots.nth(0).locator('select').first().selectOption('king');
  assert.equal(await page.locator('[data-patch-slot]').count(),0);
  await page.locator('#whiteTab').click();assert.equal(await slots.nth(1).locator('[data-patch-slot]').inputValue(),'booster');
  // Reduced-motion events can be visible for only 4ms. Capture the actual DOM update, not a polling snapshot.
  await page.evaluate(()=>{window.__patchSeen=false;const status=document.getElementById('status');new MutationObserver(()=>{if(status.textContent.includes('BOOSTER'))window.__patchSeen=true;}).observe(status,{childList:true,characterData:true,subtree:true});});
  await page.locator('#start').click();await page.locator('#battle').waitFor({state:'visible'});
  await page.waitForFunction(()=>window.__patchSeen===true,{},{timeout:20000});
  assert.deepEqual(errors,[]);
 }finally{await page.close();}
});


test('EXPECT payment buttons purchase pilots and patches at 5:1, preserve CHIP, and respect free gifts',async()=>{
 const page=await browser.newPage({viewport:{width:320,height:640},reducedMotion:'reduce'});const errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 const {PATCHES}=await import('./engine.mjs');
 const wallet={chips:100,expect:30,owned:[],price:100,patches:Object.fromEntries(Object.keys(PATCHES).map(id=>[id,0])),freePatches:1,patchPrice:50};
 const purchases=[];
 try{
  const template=await readFile(resolve(root,'index.html'),'utf8');
  await page.route(base+'/expect-preview',r=>r.fulfill({contentType:'text/html',body:template.replace('<body>','<body data-arena-entry="1" data-fumblez-menu="1" data-fumblez-expansion="1" data-fumblez-customization="1" data-fumblez-patches="1">')}));
  await page.route('**/arena-api',r=>{
   const q=r.request().postDataJSON();
   if(q.action!=='fumblez-shop')return r.fulfill({json:{top:[]}});
   if(q.mode==='exchange'){assert.equal(q.currency,'EXPECT');assert.equal(q.card,'kur');wallet.expect-=20;wallet.owned.push(q.card);purchases.push(q);}
   if(q.mode==='patch-exchange'){assert.equal(q.expectedCount,wallet.patches[q.card]);wallet.patches[q.card]++;if(q.free){assert.equal(q.currency,undefined);wallet.freePatches--;}else{assert.equal(q.currency,'EXPECT');wallet.expect-=10;}purchases.push(q);}
   return r.fulfill({json:wallet});
  });
  await page.goto(base+'/expect-preview');await page.locator('#menuShop').click();
  const pilot=page.locator('[data-shop-card-expect="kur"]');
  await pilot.waitFor({state:'visible'});assert.match(await pilot.textContent(),/20 EXPECT/);await pilot.click();
  await page.waitForFunction(()=>document.getElementById('shopStatus').textContent.includes('交換しました'));
  assert.equal(wallet.expect,10);assert.equal(wallet.chips,100);
  await page.locator('#referenceBack').click();await page.locator('#menuPatchShop').click();
  await page.waitForFunction(()=>document.getElementById('patchGifts')?.textContent.includes('1 / 4'));
  assert.equal(await page.locator('[data-shop-patch-expect]').count(),0);
  await page.locator('[data-shop-patch="booster"]').click();
  await page.waitForFunction(()=>document.getElementById('patchGifts')?.textContent.includes('0 / 4'));
  assert.equal(wallet.expect,10);assert.equal(wallet.chips,100);
  const patch=page.locator('[data-shop-patch-expect="barrier"]');
  assert.match(await patch.textContent(),/10 EXPECT/);await patch.click();
  await page.waitForFunction(()=>document.querySelector('[data-shop-patch-expect="reboot"]')?.disabled===true);
  assert.equal(wallet.expect,0);assert.equal(wallet.chips,100);assert.equal(wallet.patches.barrier,1);assert.equal(purchases.length,3);
  assert.deepEqual(errors,[]);
 }finally{await page.close();}
});

test('v7 CPU BATTLE generates four upgraded opponents without player purchases',async()=>{
 const page=await browser.newPage({viewport:{width:320,height:640},reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 try{
  const template=await readFile(resolve(root,'index.html'),'utf8');
  await page.route(base+'/cpu-upgrade-preview',r=>r.fulfill({contentType:'text/html',body:template.replace('<body>','<body data-fumblez-expansion="1" data-fumblez-royal-pairs="1" data-fumblez-customization="1" data-fumblez-patches="1" data-fumblez-cpu-customization="2">')}));
  await page.goto(base+'/cpu-upgrade-preview');
  await page.locator('#start').click();await page.locator('#battle').waitFor({state:'visible'});
  await page.waitForFunction(()=>[...document.querySelectorAll('#board .black .card-name')].filter(x=>x.textContent.includes('CUSTOM')).length===4);
  assert.equal(await page.locator('#board .white .card-name').filter({hasText:'CUSTOM'}).count(),0);
  assert.deepEqual(errors,[]);
 }finally{await page.close();}
});

test('v9 BARRIER announces reduction and remaining capacity on the activating card even in reduced-motion 2x playback',async()=>{
 const page=await browser.newPage({viewport:{width:320,height:640},reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const {PATCHES,simulate}=await import('./engine.mjs');
 const white=['king','guard','officer','emperor'].map((machine,i)=>({machine,pilot:['bull','gil','arts','oath'][i],patch:'barrier',dice:[0,0,10]}));
 const black=['general','army','spear','soldier'].map((machine,i)=>({machine,pilot:['fan','ray','sword','cannon'][i]}));
 const wallet={chips:100,expect:10,owned:[],price:100,patches:Object.fromEntries(Object.keys(PATCHES).map(id=>[id,id==='barrier'?4:0])),freePatches:0,patchPrice:50};
 const seed=Array.from({length:100},(_,i)=>i+1).find(seed=>simulate(black,white,{seed,rulesVersion:9,blackAutoCustomize:true,whiteAllowPatches:true}).events.some(e=>e.type==='patch'&&e.patch==='barrier'&&e.unit.startsWith('white:')));
 assert.ok(seed);
 try{
  const template=await readFile(resolve(root,'index.html'),'utf8');
  await page.addInitScript(({white,black,seed})=>{localStorage.setItem('fumblez.cpu.drafts.v1',JSON.stringify({white,black}));localStorage.setItem('fumblez.playback.speed.v1','2');const orig=crypto.getRandomValues.bind(crypto);crypto.getRandomValues=a=>a instanceof Uint32Array&&a.length===1?(a[0]=seed,a):orig(a);},{white,black,seed});
  await page.route(base+'/barrier-preview',r=>r.fulfill({contentType:'text/html',body:template.replace('<body>','<body data-arena-entry="1" data-fumblez-menu="1" data-fumblez-expansion="1" data-fumblez-customization="1" data-fumblez-patches="1" data-fumblez-cpu-customization="4">')}));
  await page.route('**/arena-api',r=>r.fulfill({json:r.request().postDataJSON().action==='fumblez-shop'?wallet:{top:[]}}));
  await page.goto(base+'/barrier-preview');await page.locator('#menuPatchShop').click();await page.locator('[data-shop-patch="barrier"]').waitFor({state:'visible'});await page.locator('#referenceBack').click();await page.locator('#menuCpu').click();
  await page.evaluate(()=>{window.__barrierSeen=false;window.__barrierHeld=false;const board=document.getElementById('board');new MutationObserver(()=>{const badge=[...board.querySelectorAll('.white .patch-notice:not([hidden])')].find(x=>x.textContent.includes('BARRIER！')&&/ダメージ −[0-9]+.*残量[0-9]+/.test(x.textContent));if(badge&&!window.__barrierSeen){window.__barrierSeen=true;setTimeout(()=>{window.__barrierHeld=!badge.hidden;},80);}}).observe(board,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden']});});
  await page.locator('#start').click();await page.waitForFunction(()=>window.__barrierSeen&&window.__barrierHeld,{},{timeout:45000}).catch(async e=>{throw Error(e.message+' status='+await page.locator('#status').textContent()+' editor='+await page.locator('#editor').isVisible()+' error='+await page.locator('#error').textContent().catch(()=>''));});
  assert.deepEqual(errors,[]);
 }finally{await page.close();}
});

test('v9 local black CPU manual equipment is free, persists, and never unlocks white inventory',async()=>{
 const page=await browser.newPage({viewport:{width:320,height:640},reducedMotion:'reduce'}),errors=[],requests=[];
 page.on('pageerror',e=>errors.push(e.message));
 const {PATCHES}=await import('./engine.mjs');
 const wallet={chips:0,expect:0,owned:[],price:100,patches:Object.fromEntries(Object.keys(PATCHES).map(id=>[id,0])),freePatches:0,patchPrice:50};
 try{
  const template=await readFile(resolve(root,'index.html'),'utf8');
  await page.route(base+'/manual-cpu',r=>r.fulfill({contentType:'text/html',body:template.replace('<body>','<body data-arena-entry="1" data-fumblez-menu="1" data-fumblez-expansion="1" data-fumblez-customization="1" data-fumblez-patches="1" data-fumblez-cpu-customization="4">')}));
  await page.route('**/arena-api',r=>{const q=r.request().postDataJSON();requests.push(q);return r.fulfill({json:q.action==='fumblez-shop'?wallet:{top:[]}});});
  await page.goto(base+'/manual-cpu');await page.locator('#menuCpu').click();await page.locator('#simplePickerMode').click();
  const slot=i=>page.locator('#slots .slot').nth(i),pick=i=>slot(i).locator('[data-patch-slot]'),choose=(i,m)=>slot(i).locator('select').first().selectOption(m);
  await choose(0,'king');assert.ok(await pick(0).locator('option[value=barrier]').isDisabled());
  await page.locator('#blackTab').click();await choose(0,'king');await choose(1,'emperor');
  await pick(0).selectOption('barrier');await pick(1).selectOption('none');
  const dialog=page.locator('#machineCustomize'),button=n=>dialog.getByRole('button',{name:n,exact:true});
  await slot(0).locator('[data-custom-slot]').click();await button('攻撃 3個を下げる').click();await button('DFを上げる').click();await button('確定').click();
  await slot(1).locator('[data-custom-slot]').click();await button('確定').click();
  assert.match(await slot(0).locator('.custom-summary').textContent(),/DF 150/);
  await page.reload();await page.locator('#menuCpu').click();await page.locator('#blackTab').click();
  assert.equal(await pick(0).inputValue(),'barrier');assert.equal(await pick(1).inputValue(),'none');assert.match(await slot(0).locator('.custom-summary').textContent(),/DF 150/);
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('fumblez.cpu.drafts.v1')));
  assert.equal(saved.black[0].patch,'barrier');assert.equal(saved.black[1].patch,null);assert.equal(saved.black[1].customization,null);assert.equal(saved.white[0].customization,undefined);
  await page.locator('#whiteTab').click();assert.ok(await pick(0).locator('option[value=barrier]').isDisabled());
  await page.locator('#start').click();await page.locator('#battle').waitFor({state:'visible'});
  assert.ok(!requests.some(q=>q.mode==='patch-exchange'));assert.deepEqual(errors,[]);
 }finally{await page.close();}
});
