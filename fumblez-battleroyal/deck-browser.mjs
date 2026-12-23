// Actual Chromium, staged card assets, no production writes.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright-core';
import {battleRoyalGuideRequest,prepareGuestBattleRoyalGuide} from './guide-reward.mjs';
import {guideFarewell} from './deck-guide.mjs';
const root=resolve(process.env.BR_PREVIEW_ROOT||'/tmp/br-staged');
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.mjs':'text/javascript','.json':'application/json','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg'};
const server=createServer(async(req,res)=>{try{const file=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!file.startsWith(root+'/'))throw Error('path');res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream'}).end(await readFile(file));}catch{if(!res.headersSent)res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox']});
 for(const viewport of [{width:320,height:740},{width:384,height:853},{width:430,height:740}]){
  const ctx=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port+'/deck-preview.html');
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
  await page.locator('#deckEdit').tap();
  const dialog=page.locator('.br-deck-editor');
  const pool=dialog.locator('[data-token^="pool:"]'),list=dialog.locator('[data-token^="deck:"]');
  assert.equal(await list.count(),12);
  const columns=await dialog.evaluate(d=>{
   const pool=d.querySelector('.br-deck-pool'),deck=d.querySelector('.br-deck-list'),p=pool.closest('.br-deck-scroll'),q=deck.closest('.br-deck-scroll'),pr=p.getBoundingClientRect(),qr=q.getBoundingClientRect();
   const count=e=>getComputedStyle(e).gridTemplateColumns.split(' ').length;
   const start=q.scrollTop;p.scrollTop=40;const independent=p.scrollTop>0&&q.scrollTop===start;p.scrollTop=0;
   const detail=d.querySelector('.br-deck-detail'),footer=d.querySelector('.br-picker-footer');
   return {twoEach:count(pool)===2&&count(deck)===2,sideBySide:pr.right<=qr.left&&Math.abs(pr.top-qr.top)<2,independent,visible:pr.height>40&&qr.height>40&&detail.getBoundingClientRect().bottom<=pr.top&&footer.getBoundingClientRect().bottom<=d.getBoundingClientRect().bottom+1,noOverflow:p.scrollWidth<=p.clientWidth+1&&q.scrollWidth<=q.clientWidth+1};
  });
  assert.ok(Object.values(columns).every(Boolean),JSON.stringify(columns));
  assert.deepEqual(await pool.evaluateAll(es=>es.map(e=>e.dataset.token.slice(5))),['bull','oath','fan','gil','emperor','cannon','sword','shield','arkin','ray','jake','arts','bull-master','emperor-master','arkin-master','kul-master','inma']);
  await list.first().tap();assert.equal(await list.count(),12);
  await list.first().tap();assert.equal(await list.count(),11);
  await list.first().tap();assert.equal(await list.count(),11); // shifted different card: details only
  await list.first().tap();assert.equal(await list.count(),10);
  const inma=dialog.locator('[data-token="pool:inma"]');
  await inma.tap();assert.match(await dialog.locator('.br-deck-detail').innerText(),/カウント/);
  await inma.tap();assert.equal(await list.count(),11);assert.equal(await inma.getAttribute('aria-pressed'),'true');
  await inma.tap();assert.equal(await list.count(),12);assert.equal(await inma.getAttribute('aria-pressed'),'true');
  await inma.tap();assert.equal(await list.count(),12);assert.match(await dialog.locator('.br-deck-status').innerText(),/12枚|2枚/);
  await list.nth(10).tap();assert.equal(await list.count(),12);
  await list.nth(10).tap();assert.equal(await list.count(),11);
  await list.nth(10).tap();assert.equal(await list.count(),10);
  await inma.tap();assert.equal(await list.count(),10);
  await inma.tap();assert.equal(await list.count(),11);
  await inma.tap();assert.equal(await list.count(),12);
  await dialog.getByRole('button',{name:'保存',exact:true}).tap();
  await dialog.waitFor({state:'hidden'});
  await page.reload();
  await page.waitForFunction(()=>document.querySelector('#setup')?.dataset.cardAssets==='ready'&&['machineArt','pilotArt'].every(id=>document.getElementById(id)?.naturalWidth>0));
  assert.equal(await page.locator('#assetStatus').count(),0);assert.doesNotMatch(await page.locator('#setup').innerText(),/カード画像\d+枚読み込み完了|カード素材を読み込み中/);
  await page.locator('#deckEdit').tap();
  assert.ok(await dialog.locator('[data-token^="deck:"]').evaluateAll(es=>es.some(e=>e.textContent.includes('INMA'))));
  await dialog.getByRole('button',{name:'閉じる',exact:true}).tap();
  await page.locator('#start').tap();
  await page.locator('#game').waitFor({state:'visible'});
  await page.waitForFunction(()=>document.querySelectorAll('#ring .br-deck-stack').length===2);
  await page.waitForFunction(()=>[...document.querySelectorAll('#ring img')].every(i=>i.complete&&i.naturalWidth>0));
  assert.equal(await page.locator('#ring .br-deck-count').count(),1);
  assert.equal(await page.locator('#ring > .br-deck-count').count(),1);
  const pile=await page.locator('#ring > .br-deck-count').evaluate(e=>{const a=[...e.querySelectorAll('img')],top=a.find(c=>c.dataset.layer==='0'),back=a.find(c=>c.dataset.layer==='2'),t=top.getBoundingClientRect(),b=back.getBoundingClientRect();return {count:a.length,label:e.textContent.trim(),width:t.width,height:t.height,upright:getComputedStyle(top).transform==='none'&&getComputedStyle(top).rotate==='none',diagonal:b.left>t.left&&b.top>t.top&&b.left<t.left+t.width*.25&&b.top<t.top+t.height*.25,portrait:top.naturalHeight>top.naturalWidth};});
  assert.ok(pile.count===3&&pile.label===''&&pile.width>=32&&pile.height>=45&&pile.height>pile.width&&pile.upright&&pile.diagonal&&pile.portrait,JSON.stringify(pile));
  assert.ok(await page.locator('#ring').evaluate(r=>{const d=r.querySelector(':scope > .br-deck-count').getBoundingClientRect();return d.width>0&&d.height>0&&[...r.querySelectorAll('.fighter')].every(f=>d.top>=f.getBoundingClientRect().bottom-1); }),'one draw pile below all fighter areas');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.waitForFunction(()=>document.querySelector('#game')?.dataset.phase==='draw-turn',{},{timeout:30000});
  await page.locator('#ring .br-deck-draw').waitFor({state:'visible'});
  await page.locator('#pause').tap();
  await page.reload();
  await page.locator('#resume').waitFor({state:'visible'});
  await page.locator('#resume').tap();
  await page.waitForFunction(()=>document.querySelectorAll('#ring .br-deck-stack').length===2);
  await page.locator('#pause').tap();
  // Isolated DOM fixture for the actual deck-choice renderer, including reserves.
  await page.evaluate(async()=>{
   const {createDeckChoiceView}=await import('./deck-view-parts.mjs');
   const cards=await fetch('./cards.json').then(r=>r.json()),index=await fetch('./asset-index.json').then(r=>r.json());
   const artNode=(p,type)=>{const img=document.createElement('img');img.alt=type==='pilot'?cards.pilots.find(c=>c.id===p.pilot).name:'機体';const name=type==='pilot'?'pilots/'+p.pilot+(['emperor-master','arkin-master','bull-master'].includes(p.pilot)?'.jpg':'.png'):'machines/general.png';img.src='./cards/'+index.paths[name];return img;};
   const host=document.getElementById('game');host.hidden=false;document.getElementById('setup').hidden=true;document.body.classList.add('in-battle');
   const subs=[{key:'sub-0',pilot:'shield'},{key:'sub-1',pilot:'gil'},{key:'sub-2',pilot:'inma'},{key:'sub-3',pilot:'inma'}];
   const p={machine:'将',deck:{main:{key:'main',pilot:'bull'},subs,remaining:8},pilotCounters:{'sub-2':4,'sub-3':0}};
   window.deckTest={picked:[],now:1000};
   const test=window.deckTest;
   test.view=createDeckChoiceView({host,playerId:'me',artNode,onChoose:(id,field,value)=>test.picked.push({id,field,value}),clock:()=>test.now});
   test.render=(kind)=>test.view.render({players:{me:p,other:p},window:{id:kind==='attack-target'?1:kind==='standby-turn'?2:3,kind,target:'other',options:kind==='attack-target'?{attack:['machine',...subs.map(c=>c.key)]}:{subs:subs.map(c=>c.key)},submitted:{},selectAt:1000,deadline:kind==='attack-target'?6000:9000}});
   test.render('attack-target');
  });
  const choice=page.locator('.br-deck-choice-screen'),tiles=choice.locator('.br-deck-choice-card');
  assert.equal(await tiles.count(),3);
  assert.equal(await choice.locator('[data-key="main"]').count(),0);
  assert.equal(await choice.locator('[data-key="sub-2"]').count(),0);
  assert.equal(await choice.locator('[data-key="sub-3"]').count(),0);
  assert.equal(await choice.locator('.br-deck-choice-timer').innerText(),'5秒');
  const attackGeometry=await tiles.evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect(),i=n.querySelector('img').getBoundingClientRect();return {height:r.height,image:i.height,width:i.width};}));assert.ok(attackGeometry.every(x=>x.image>0&&x.height<=x.image+35),JSON.stringify(attackGeometry));
  await choice.locator('[data-key="sub-1"]').tap();
  assert.deepEqual(await page.evaluate(()=>window.deckTest.picked),[{id:1,field:'attack',value:'sub-1'}]);
  await page.evaluate(()=>window.deckTest.render('standby-turn'));
  assert.equal(await tiles.count(),4);
  assert.equal(await choice.locator('[data-key="sub-2"] .br-deck-counter').count(),0);
  assert.equal(await choice.locator('[data-key="sub-3"] .br-deck-counter').count(),0);
  assert.equal(await choice.locator('.br-deck-choice-timer').innerText(),'8秒');
  await choice.locator('[data-key="sub-2"]').tap();
  assert.equal(await choice.locator('[data-key="sub-2"]').getAttribute('data-order'),'1');
  await choice.locator('[data-key="sub-2"]').tap();
  assert.equal(await choice.locator('[data-key="sub-2"]').getAttribute('data-order'),'');
  assert.equal(await choice.locator('[data-key="sub-2"]').getAttribute('aria-pressed'),'false');
  await choice.locator('[data-key="sub-2"]').tap();
  assert.equal(await page.evaluate(()=>window.deckTest.picked.length),1);
  await choice.locator('[data-key="sub-0"]').tap();
  assert.deepEqual(await page.evaluate(()=>window.deckTest.picked.at(-1)),{id:2,field:'subs',value:['sub-2','sub-0']});
  await page.evaluate(()=>window.deckTest.render('standby-target'));
  await choice.getByRole('button',{name:'そのまま',exact:true}).tap();
  assert.deepEqual(await page.evaluate(()=>window.deckTest.picked.at(-1)),{id:3,field:'subs',value:null});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.deepEqual(errors,[]);
  // The real stack renderer fans both subs and raises each current ability card.
  const fan=await page.evaluate(async()=>{
   const {renderPilotStack}=await import('./deck-view-parts.mjs');
   const artNode=()=>document.createElement('img'),backNode=artNode;
   const f=document.createElement('div');f.className='fighter';f.style.cssText='position:relative;width:180px;height:130px';
   const art=document.createElement('div');art.className='art';art.style.cssText='width:170px;height:100px';
   f.append(art);document.querySelector('#game').append(f);
   const player={deck:{main:{key:'main',pilot:'bull'},subs:[{key:'sub-1',pilot:'gil'},{key:'sub-2',pilot:'inma'},{key:'reserve-1',pilot:'fan'}]}};
   const draw=keys=>{art.replaceChildren(renderPilotStack(player,{artNode,backNode,activeKeys:keys}));return [...art.querySelectorAll('.br-deck-stack-card')];};
   let cards=draw([]);const get=(k)=>cards.find(e=>e.dataset.cardKey===k);
   const l=get('sub-1').getBoundingClientRect(),r=get('sub-2').getBoundingClientRect();
   const opposite=getComputedStyle(get('sub-1')).transform!==getComputedStyle(get('sub-2')).transform&&l.left<r.left;
   const front=['main','sub-1','sub-2'].every(k=>{cards=draw([k]);const a=get(k);return +getComputedStyle(a).zIndex>Math.max(...cards.filter(c=>c!==a).map(c=>+getComputedStyle(c).zIndex));});
   player.spUsed=true;player.spRecovery=2;cards=draw([]);const horizontal=get('main').dataset.spRecovery==='2'&&getComputedStyle(get('main').querySelector('img')).transform!=='none';player.spRecovery=1;cards=draw([]);const vertical=get('main').dataset.spRecovery==='1'&&getComputedStyle(get('main').querySelector('img')).transform==='none';player.spUsed=false;player.spRecovery=0;cards=draw([]);const faceUp=!get('main').hasAttribute('data-sp-recovery');const reserveHidden=!art.querySelector('.br-deck-reserve,[data-card-key="reserve-1"]');player.deck.subs=player.deck.subs.filter(c=>c.key!=='sub-1');player.deck.activeSubKeys=[null,'sub-2'];cards=draw([]);const vacancy=cards.length===2&&get('sub-2')?.dataset.slot==='2'&&!get('reserve-1');player.deck.activeSubKeys=[null,null];cards=draw([]);const bothVacant=cards.length===1&&!get('reserve-1');f.remove();return {opposite,front,reserveHidden,vacancy,bothVacant,horizontal,vertical,faceUp};
  });
  assert.ok(fan.opposite&&fan.front&&fan.reserveHidden&&fan.vacancy&&fan.bothVacant&&fan.horizontal&&fan.vertical&&fan.faceUp,'fan geometry and every active card in front');
  // Each eliminated pilot stays readable, then disappears from its own bottom edge.
  const wipe=await page.evaluate(async()=>{
   const {showPilotRemoval,showDraw,pilotImpactStage}=await import('./deck-visuals.mjs');
   const ring=document.querySelector('#ring'),artNode=()=>document.createElement('img');
   showPilotRemoval({ring,event:{removed:[{pilot:'gil'},{pilot:'gil'}]},artNode,backNode:artNode,duration:3200});
   const row=ring.querySelector('.br-deck-remove-row'),cards=[...row.children],animations=cards.map(c=>c.getAnimations()[0]);
   for(const a of animations){a.pause();a.currentTime=800;}
   const held=cards.every(c=>getComputedStyle(c).maskPosition==='0px 0px'||getComputedStyle(c).maskPosition==='0px 0%');
   for(const a of animations)a.currentTime=2000;
   const midway=cards.map(c=>parseFloat(getComputedStyle(c).maskPosition.split(' ')[1]));
   for(const a of animations)a.currentTime=3200;
   const gone=cards.every(c=>Number(getComputedStyle(c).opacity)===0&&getComputedStyle(c).maskPosition.endsWith('100%'));
   const noRowClip=getComputedStyle(row).maskImage==='none';
   const mask=getComputedStyle(cards[0]).maskImage;row.remove();
   showDraw({ring,event:{id:'test',card:{key:'banished',pilot:'gil'},discarded:true},artNode,backNode:artNode,duration:3200});
   const draw=ring.querySelector('.br-deck-draw-discard'),anims=draw.getAnimations(),fade=anims.find(a=>a.animationName==='br-deck-remove');
   for(const a of anims){a.pause();a.currentTime=1000;}
   const box=draw.getBoundingClientRect(),rb=ring.getBoundingClientRect(),centered=Math.abs(box.left+box.width/2-rb.left-rb.width/2)<2&&Math.abs(box.top+box.height/2-rb.top-rb.height/2)<2;
   const shared=!!fade&&getComputedStyle(draw).maskImage===mask;fade.currentTime=2000;const drawMid=parseFloat(getComputedStyle(draw).maskPosition.split(' ')[1]);fade.currentTime=3200;const drawGone=Number(getComputedStyle(draw).opacity)===0;draw.remove();
   return {held,midway,gone,noRowClip,centered,shared,drawMid,drawGone,stages:[pilotImpactStage([{kind:'pilot-attack'}],3201,3200),pilotImpactStage([{kind:'pilot-attack'}],3200,3200)]};
  });
  assert.ok(wipe.held&&wipe.gone&&wipe.noRowClip&&wipe.centered&&wipe.shared&&wipe.drawGone,JSON.stringify(wipe));
  assert.ok(wipe.midway.every(n=>n>0&&n<100)&&wipe.drawMid>0&&wipe.drawMid<100,JSON.stringify(wipe));
  assert.deepEqual(wipe.stages,['strike','remove']);
  // Actual shared deck renderer: only the two original machine images move.
  const clashes=await page.evaluate(async()=>{
   const {createDeckBattleView}=await import('./deck-battle-view.mjs');
   const wrapper=document.createElement('main'),game=document.querySelector('#game').cloneNode(false);
   game.hidden=false;game.innerHTML='<div class="topline"><span id="run"></span><span id="clock"></span></div><div id="ring"></div><div class="battle-controls"><div id="status"></div><div id="duel"></div><div id="choices"></div><div id="result"></div></div>';
   wrapper.style.cssText='position:fixed;inset:0;z-index:1000;max-width:none;background:#17171e';wrapper.append(game);document.body.append(wrapper);
   let now=1000;const artNode=(p,k)=>{const img=document.createElement('img');img.src='./card-back.webp';img.dataset.testForm=String(p?.form??'');img.dataset.testPilot=p?.pilot??'';return img;},view=createDeckBattleView({root:wrapper,playerId:'p0',clock:()=>now,artNode});
   const out=[];
   const center=e=>{const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2];};
   const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
   const geometry=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return {center:center(e),width:r.width,height:r.height,transform:s.transform,opacity:Number(s.opacity)};};
   for(let n=2;n<=6;n++){
    const ring=Array.from({length:n},(_,i)=>'p'+i),players=Object.fromEntries(ring.map((id,i)=>[id,{id,machine:'騎',form:1,stance:i===0?'defense':i===1?'sp':'attack',spUsed:false,hp:500,maxHp:500,sp:3,df:150,deck:{main:{key:'main',pilot:'bull'},subs:[],remaining:12}}]));
    const snapshot={ring,players,scores:Object.fromEntries(ring.map(id=>[id,0])),turn:'p0',events:[],window:{id:n*2,kind:'target-showcase',target:'p1',deadline:2000,options:{},submitted:{}}};
    view.render({...snapshot,window:{...snapshot.window,id:n*10,kind:'stance-turn'}},{size:n,wins:0});const board=game.querySelector('#ring'),pile=board.querySelector(':scope > .br-deck-count').getBoundingClientRect();const overlaps=[...board.querySelectorAll('.fighter')].some(e=>{const r=e.getBoundingClientRect();return Math.min(pile.right,r.right)-Math.max(pile.left,r.left)>1&&Math.min(pile.bottom,r.bottom)-Math.max(pile.top,r.top)>1;});if(overlaps)throw new Error('draw pile overlaps fighter in '+n+' player board');const getImages=()=>[...board.querySelectorAll('.fighter .art>img:first-child')],rest=getImages().map(geometry);
    view.render(snapshot,{size:n,wins:0});const images=getImages(),moving=images.filter(e=>e.classList.contains('br-deck-clash-machine')),overlay=board.querySelector('.br-target-clash');
    const anims=moving.map(e=>e.getAnimations().find(a=>a.animationName==='br-deck-clash-move'));
    const ready=moving.length===2&&anims.every(Boolean)&&!!overlay&&overlay.querySelectorAll('img').length===0&&images.length===n;
    if(!ready){out.push({n,ready,moving:moving.length,images:images.length});continue;}
    for(const a of anims)a.pause();await Promise.all(anims.map(a=>a.ready));for(const a of anims)a.currentTime=0;
    const before=images.map(center);
    for(const a of anims)a.currentTime=400;
    const hit=images.map(center),approach=distance(hit[0],hit[1])<distance(before[0],before[1])-1&&distance(hit[0],before[0])>1&&distance(hit[1],before[1])>1;
    const fixed=images.slice(2).every((e,i)=>distance(hit[i+2],before[i+2])<1);
    for(const a of anims)a.currentTime=1000;
    const final=images.map(geometry),returned=final.every((g,i)=>distance(g.center,rest[i].center)<1&&Math.abs(g.width-rest[i].width)<1&&Math.abs(g.height-rest[i].height)<1&&g.transform===rest[i].transform&&Math.abs(g.opacity-rest[i].opacity)<.01);
    view.render({...snapshot,window:{...snapshot.window,id:n*2+1,kind:'stance-turn'}},{size:n,wins:0});
    const clean=!board.querySelector('.br-deck-clash-machine,.br-target-clash');
    // Real renderer: target the defender's sub area, even in an SP/DF layout.
    const pilotHit={kind:'pilot-attack',id:'p0',defender:'p1',targetKey:'sub',pilot:'gil',diceCount:3};
    const removed={kind:'pilot-remove',id:'p1',name:'ギル',removed:[{key:'sub',pilot:'gil'},{key:'reserve',pilot:'gil'}]};
    const prior={...snapshot,players:{...players,p0:{...players.p0,stance:'attack',form:1},p1:{...players.p1,deck:{...players.p1.deck,subs:[{key:'sub',pilot:'gil'},{key:'reserve',pilot:'gil'}]}}}};
    const events=[{kind:'normal-roll',turn:'p0',target:'p1',turnFaces:[2,3,4],targetFaces:[2],winner:'p0'},pilotHit,removed];
    const result={...prior,players:{...prior.players,p1:{...players.p1,deck:{...players.p1.deck,subs:[]}}},events,window:{id:n*100,kind:'result',target:'p1',deadline:6000,impactMs:5000,pilotRemoveMs:1600,normalMs:1000,effectSequence:2,before:prior,options:{},submitted:{}}};
    now=1200;view.render(result,{size:n,wins:0});
    const card=board.querySelector(':scope > .br-deck-strike-card'),flash=board.querySelector('.br-fx-impact'),targetStack=board.querySelector('[data-player="p1"] .br-deck-stack'),machine=board.querySelector('[data-player="p1"] .art>img'),fx=board.querySelector('.br-attack-fx');
    if(!card||!flash||!fx)throw Error('missing pilot strike in '+n+' player board');
    const cb=card.getBoundingClientRect(),mb=machine.getBoundingClientRect(),rb=board.getBoundingClientRect();
    const local=distance(center(card),center(targetStack))<1&&Math.min(cb.right,mb.right)-Math.max(cb.left,mb.left)<2&&cb.left>=rb.left-1&&cb.right<=rb.right+1&&cb.top>=rb.top-1&&cb.bottom<=rb.bottom+1;
    const impactPoint=[rb.left+board.clientLeft+parseFloat(flash.style.left),rb.top+board.clientTop+parseFloat(flash.style.top)];
    const contact=distance(center(card),impactPoint)<2&&Number(getComputedStyle(fx).zIndex)>Number(getComputedStyle(card).zIndex)&&card.querySelector('[data-test-pilot="gil"]')&&board.querySelectorAll(':scope > .br-deck-local-target').length===1&&getComputedStyle(targetStack).visibility==='hidden';
    now=4600;view.render(result,{size:n,wins:0});const wipe=board.querySelector(':scope > .br-deck-remove-row');
    const central=!!wipe&&distance(center(wipe),center(board))<2&&wipe.children.length===2&&[...wipe.children].every(e=>e.querySelector('[data-test-pilot="gil"]'))&&!board.querySelector('.br-attack-fx,.br-deck-local-target');
    now=1000;view.render({...snapshot,window:{...snapshot.window,id:n*100+1,kind:'stance-turn'}},{size:n,wins:0});
    const restored=!board.querySelector('.br-deck-local-target')&&getComputedStyle(board.querySelector('[data-player="p1"] .br-deck-stack')).visibility==='visible';
    out.push({n,ready,approach,fixed,returned,clean,local,contact:!!contact,central,restored,...(!returned?{rest,final}: {})});
   }
   const ring=['p0','p1'],players=Object.fromEntries(ring.map(id=>[id,{id,machine:'騎',form:2,stance:'attack',spUsed:false,hp:500,maxHp:650,sp:3,df:150,deck:{main:{key:'main',pilot:'bull'},subs:[{key:'blue',pilot:'bull-master'}],remaining:11}}]));
   const w={id:1000,kind:'transform',target:'p1',deadline:3000,options:{},submitted:{},transformation:{id:'p0',owner:'p0',cardKey:'blue',from:1,to:2,abilityMs:1000}},snapshot={ring,players,scores:{p0:0,p1:0},turn:'p0',events:[],window:w};const board=game.querySelector('#ring');
   now=1000;view.render(snapshot,{size:2,wins:0});if(!board.querySelector('.br-deck-ability-card [data-test-pilot="bull-master"]')||board.querySelector('.form-showcase,.pilot-activated')||board.querySelector('[data-player="p0"] .art>img').dataset.testForm!=='1')throw Error('Blue Bull must appear alone before transformation');
   now=1999;view.render(snapshot,{size:2,wins:0});if(!board.querySelector('.br-deck-ability-card')||board.querySelector('.form-showcase'))throw Error('ability phase must remain distinct');
   now=2000;view.render(snapshot,{size:2,wins:0});if(board.querySelector('.br-deck-ability-card,.pilot-activated')||!board.querySelector('.form-showcase .form-next[data-test-form="2"]')||board.querySelector('[data-player="p0"] .art>img').dataset.testForm!=='2')throw Error('Knight transforms only after Blue Bull leaves');
   wrapper.remove();return out;
  });
  assert.ok(clashes.every(c=>c.ready&&c.approach&&c.fixed&&c.returned&&c.clean&&c.local&&c.contact&&c.central&&c.restored),JSON.stringify(clashes));
  // Real guide page: opening pause, draw lesson, machine-only first target.
  await page.goto('http://127.0.0.1:'+server.address().port+'/deck-practice.html');
  await page.locator('#practiceCards .practice-pick').first().tap();
  const fastest=await page.evaluate(async()=>{const c=await fetch('./cards.json').then(r=>r.json());return c.machines.slice().sort((a,b)=>b.sp-a.sp)[0].name;});
  await page.locator('.br-picker-card[data-card-id="'+fastest+'"]').tap();
  await page.locator('#practiceCards .practice-pick').nth(1).tap();
  await page.locator('.br-picker-card[data-card-id="bull"]').tap();
  await page.locator('#practiceStart').tap();
  const next=page.locator('#practiceContinue');
  await page.waitForFunction(()=>!document.querySelector('#practiceContinue').disabled,{},{timeout:30000});
  const hint=page.locator('#practiceGuideText');
  const visibleCopy=async(pattern)=>{
   assert.match(await hint.innerText(),pattern);
   assert.ok(await hint.evaluate(e=>e.scrollHeight<=e.clientHeight+1&&e.getBoundingClientRect().bottom<=e.parentElement.getBoundingClientRect().bottom+1),'guide text must not be clipped');
   assert.equal(await page.locator('#ring').getAttribute('inert'),'');
  };
  await visibleCopy(/このゲームは全て自動で進むぞ！/);await next.tap();
  await visibleCopy(/今回はその操作の仕方を少しだけ教えよう！/);await next.tap();
  await visibleCopy(/メインパイロット/);await next.tap();
  await visibleCopy(/HPを0/);await next.tap();
  await visibleCopy(/手番/);await next.tap();
  await page.waitForFunction(()=>!document.querySelector('#practiceContinue').disabled,{},{timeout:30000});
  await visibleCopy(/12枚の山札/);await next.tap();
  await visibleCopy(/能力は君の機体を助ける/);await next.tap();
  // Three-player practice requires a defender selection before its sub-pilot draw.
  await page.waitForFunction(()=>!document.querySelector('#practiceContinue').disabled,{},{timeout:30000});
  await visibleCopy(/攻撃を仕掛ける相手を1人選ぼう/);await next.tap();
  await page.locator('#ring .br-target-selectable').first().tap();
  await page.waitForFunction(()=>document.querySelector('.br-deck-choice-screen')&& !document.querySelector('#practiceContinue').disabled,{},{timeout:30000});
  await visibleCopy(/機体同士/);
  assert.equal(await page.locator('.br-deck-choice-screen .br-deck-choice-card').count(),2);
  assert.equal(await page.locator('.br-deck-choice-screen [data-key="sub-0"]').count(),1);
  assert.equal(await page.locator('.br-deck-choice-screen [data-key="machine"]').count(),1);
  await next.tap();
  await page.locator('.br-deck-choice-screen [data-key="machine"]').tap();
  await page.waitForFunction(()=>!document.querySelector('#practiceContinue').disabled,{},{timeout:30000});
  await visibleCopy(/通常の攻撃モードは縦。[\s\S]*防御態勢のDFモードは横。[\s\S]*速攻決着のSPモードは逆さ。/);await next.tap();
  await visibleCopy(/DFモードは守りを固める態勢/);await next.tap();
  await visibleCopy(/SPモードを使うとしばらくの間メインパイロットとSPモードが使えなくなる。いざという時に使うんだ。/);await next.tap();
  assert.equal(await page.locator('#ring').getAttribute('inert'),null);
  await page.locator('#choices .stance-choice[data-stance="defense"]').tap();
  const showcase=page.locator('#ring > .stance-showcase');
  await showcase.waitFor({state:'visible'});
  assert.equal(await showcase.locator('.stance-showcase-cards .br-df-showcase-value').count(),0);
  assert.equal(await showcase.locator('.form-announcement .br-df-showcase-value').count(),1);
  assert.equal(await page.locator('#ring > .br-combat-banner').evaluate(e=>getComputedStyle(e).visibility),'hidden');
  assert.equal(await page.locator('#ring > .br-deck-count').evaluate(e=>getComputedStyle(e).visibility),'hidden');
  // Three-player portrait board: DF machine and pilot fan must be separate;
  // the draw pile belongs in the empty top-right quarter, not below a duel.
  const player=page.locator('#ring .fighter.me');
  await page.waitForFunction(()=>document.querySelector('#ring .fighter.me .art.br-machine-sideways'),{},{timeout:30000});
  const geometry=await player.evaluate(f=>{
   const ring=f.parentElement,m=f.querySelector('.art>img'),p=f.querySelector('.br-deck-stack'),d=ring.querySelector(':scope > .br-deck-count');
   const r=m.getBoundingClientRect(),s=p.getBoundingClientRect(),dr=d.getBoundingClientRect(),rr=ring.getBoundingClientRect();
   const separate=(a,b)=>a.right<=b.left+1||b.right<=a.left+1||a.bottom<=b.top+1||b.bottom<=a.top+1;
   const fighters=[...ring.querySelectorAll(':scope > .fighter')];
   return {seats:ring.dataset.size,fighters:fighters.length,machineZ:+getComputedStyle(m).zIndex,pilotZ:+getComputedStyle(p).zIndex,distinct:r.right<=s.left+1||s.right<=r.left+1,pileInTopRight:dr.width>0&&dr.height>0&&dr.left>=rr.left+rr.width*.75-1&&dr.right<=rr.right+1&&dr.top>=rr.top-1&&dr.bottom<=rr.top+rr.height/2+1,pileClear:fighters.every(card=>separate(dr,card.getBoundingClientRect()))};
  });
  assert.equal(geometry.seats,'3',JSON.stringify(geometry));
  assert.equal(geometry.fighters,3,JSON.stringify(geometry));
  assert.ok(geometry.machineZ>geometry.pilotZ&&geometry.distinct&&geometry.pileInTopRight&&geometry.pileClear,JSON.stringify(geometry));
  await page.locator('#pause').tap();
  assert.equal(await page.locator('#practiceIntro').isVisible(),true);
  assert.deepEqual(errors,[]);
  await ctx.close();console.log('Deck preview '+viewport.width+'x'+viewport.height+': editor, save, reload, stack, draw, resume pass');
 }
 // Candidate-only remote guide finale: exercise actual browser UI and server
 // acknowledgement/receipt logic. The ending fixture isolates navigation
 // from the separate naturally completed full-engine regression.
 const ctx=await browser.newContext({viewport:{width:384,height:853},isMobile:true,hasTouch:true});
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const origin='http://127.0.0.1:'+server.address().port,cards=JSON.parse(await readFile(root+'/cards.json','utf8'));
 const actor={id:'a'.repeat(32),guest:true},runKey='br:guide:v1:guest:'+actor.id,db=new Map(),calls=[];
 const tx={get:async k=>structuredClone(db.get(k)),put:async(k,v)=>db.set(k,structuredClone(v)),delete:async k=>db.delete(k)};
 let serial=0,firstStarts=0;
 const opts={cards,playerKey:'players',newToken:()=>String(++serial).padStart(64,'0'),random:()=>0.31};
 await ctx.route(origin+'/deck-practice.html',async route=>route.fulfill({contentType:'text/html',body:(await readFile(root+'/deck-practice.html','utf8')).replace('<html lang="ja">','<html lang="ja" data-guide-rewards="on">')}));
 await ctx.route(origin+'/fumblez-guide-api',async route=>{
  const {game,input}=route.request().postDataJSON();assert.equal(game,'br');calls.push(input);
  const now=Date.now();let result=await battleRoyalGuideRequest(tx,actor,input,now,opts);
  if(input.mode==='start'&&result.status===200&&++firstStarts<=3){const k=actor.guest?runKey:'br:guide:v1:account:'+actor.id;const run=db.get(k);run.game.window=null;run.game.battle.winner=serial===1||!actor.guest?'guide-cpu-0':actor.id;db.set(k,run);result=await battleRoyalGuideRequest(tx,actor,{mode:'read'},now,opts);}
  if(!actor.guest&&input.mode==='stage-start'&&result.status===200&&result.body.stage===2){const k='br:guide:v1:account:'+actor.id,run=db.get(k);run.continuation.game.window=null;run.continuation.game.battle.winner=actor.id;db.set(k,run);result=await battleRoyalGuideRequest(tx,actor,{mode:'stage-read'},now,opts);}
  return route.fulfill({status:result.status,contentType:'application/json',body:JSON.stringify(result.body)});
 });
 await page.goto(origin+'/deck-practice.html');
 await page.locator('#practiceCards .practice-pick').first().tap();
 await page.locator('.br-picker-card[data-card-id="士"]').tap();
 await page.locator('#practiceCards .practice-pick').nth(1).tap();
 await page.locator('.br-picker-card[data-card-id="ray"]').tap();
 assert.doesNotMatch(await page.locator('#practiceIntro').innerText(),/報酬|CHIP|チップ/);
 assert.equal(await page.locator('#resume-guide').isVisible(),false);
 assert.equal(await page.locator('#practiceStart').textContent(),'3人戦を練習する！');
 const key='zaamd.guest.guide.br.v1',saved=()=>page.evaluate(k=>localStorage.getItem(k),key);
 for(const [attempt,winner] of ['guide-cpu-0',actor.id].entries()){
  await page.locator('#practiceStart').tap();
  await page.locator('.br-victory').waitFor({state:'visible'});
  assert.equal(await page.locator('#pause').isDisabled(),true);
  assert.equal(await page.locator('#choices button').count(),0);
  assert.doesNotMatch(await page.locator('#game').innerText(),/操作不可|2秒間は/);
  await page.locator('#practiceFarewell[open]').waitFor({state:'visible'});
  assert.equal(await page.locator('#pause').isDisabled(),false);
  const pages=guideFarewell(winner,actor.id).split('\n'),next=page.locator('#practiceFarewell > button');
  assert.equal(await saved(),null);assert.doesNotMatch(await page.locator('#practiceFarewell').innerText(),/報酬|CHIP|チップ/);
  if(attempt===0){
   assert.equal(await page.locator('#practiceFarewellText').textContent(),pages[0]);
   await next.tap();await page.waitForFunction(copy=>document.querySelector('#practiceFarewellText').textContent===copy,pages[1]);
   await page.locator('#practiceRetry').tap();
   await page.waitForFunction(()=>!document.querySelector('#practiceFarewell').open);
   for(let i=0;i<100&&db.has(runKey);i++)await new Promise(r=>setTimeout(r,20));
   assert.equal(db.has(runKey),false);assert.equal(await saved(),null);assert.equal(calls.some(x=>x.mode==='finish'),false);
  }else{
   for(const [i,copy] of pages.entries()){
    await page.waitForFunction(copy=>document.querySelector('#practiceFarewellText').textContent===copy,copy);
    assert.equal(await saved(),null);assert.equal(await next.textContent(),i===pages.length-1?'読み終えた':'つづける');await next.tap();
   }
   await page.getByText('15 CHIPの受け取り権を獲得！ プレイヤー登録時に受け取ろう。',{exact:true}).waitFor({state:'visible'});
   const token=await saved();assert.match(token,/^[a-f0-9]{64}$/);assert.ok((await prepareGuestBattleRoyalGuide(tx,token)).receipt);
   // A completed guest can replay the same unified guide without starting
   // a second reward run; even a lost local receipt is recovered first.
   await page.locator('dialog[open]').getByRole('button',{name:'閉じる',exact:true}).tap();
   const beforeContinue=calls.length;
   await page.locator('#continue-guide').tap();
   await page.locator('#game').waitFor({state:'visible'});
   assert.match(await page.locator('#run').textContent(),/2面/);
   assert.ok(calls.slice(beforeContinue).some(x=>x.mode==='stage-start'&&x.matchId===token));
   assert.equal(await saved(),token);
   await Promise.all([page.waitForResponse(res=>res.url().endsWith('/fumblez-guide-api')&&res.request().postDataJSON().input.mode==='stage-cancel'),page.locator('#pause').tap()]);
   await page.locator('#practiceIntro').waitFor({state:'visible'});
   assert.equal(await page.locator('#continue-guide').isVisible(),false);
   await page.evaluate(k=>localStorage.removeItem(k),key);
   const before=calls.length;
   await page.locator('#practiceStart').tap();
   await page.locator('#game').waitFor({state:'visible'});
   assert.equal(await saved(),token);
   assert.ok(calls.slice(before).some(x=>x.mode==='replay-start'));
   assert.equal(firstStarts,2);assert.equal(serial,4);
   assert.equal(db.get(runKey).claimToken,token);
   assert.ok((await prepareGuestBattleRoyalGuide(tx,token)).receipt);
   await page.waitForFunction(()=>!document.querySelector('#practiceContinue').disabled);
   const copyBefore=await page.locator('#practiceGuideText').textContent();
   await page.locator('#suspend-guide').tap();
   await page.locator('#practiceIntro').waitFor({state:'visible'});
   const savedId=db.get(runKey).id;assert.ok(db.get(runKey).pausedAt!=null);
   await page.reload();await page.locator('#resume-guide').waitFor({state:'visible'});
   await page.locator('#resume-guide').tap();
   await page.waitForFunction(()=>!document.querySelector('#practiceContinue').disabled);
   assert.equal(await page.locator('#practiceGuideText').textContent(),copyBefore);
   assert.equal(await saved(),token);assert.equal(db.get(runKey).id,savedId);
   await Promise.all([page.waitForResponse(res=>res.url().endsWith('/fumblez-guide-api')&&res.request().postDataJSON().input.mode==='cancel'),page.locator('#pause').tap()]);
   await page.locator('#practiceIntro').waitFor({state:'visible'});

  }
 }
 // Registered continuation uses server settlement even after losing the first guide.
 actor.guest=false;db.set('players',[{id:actor.id,chips:0}]);
 await page.goto(origin+'/deck-practice.html');
 await page.locator('#practiceCards .practice-pick').first().tap();
 await page.locator('.br-picker-card[data-card-id="士"]').tap();
 await page.locator('#practiceCards .practice-pick').nth(1).tap();
 await page.locator('.br-picker-card[data-card-id="ray"]').tap();
 await page.locator('#practiceStart').tap();
 await page.locator('#practiceFarewell[open]').waitFor({state:'visible'});
 for(const copy of guideFarewell('guide-cpu-0',actor.id).split('\n')){
  await page.waitForFunction(copy=>document.querySelector('#practiceFarewellText').textContent===copy,copy);
  await page.locator('#practiceFarewell > button').tap();
 }
 await page.getByText('15 CHIP 獲得！',{exact:true}).waitFor({state:'visible'});
 await page.locator('dialog[open]').getByRole('button',{name:'閉じる',exact:true}).tap();
 await page.locator('#continue-guide').tap();
 await page.locator('.br-victory').waitFor({state:'visible'});
 assert.match(await page.locator('#run').textContent(),/2面/);
 assert.equal(await page.locator('.br-victory-reward').textContent(),'5 CHIP 獲得！');
 assert.equal(db.get('players')[0].chips,20);
 assert.equal(db.get('br:v1:cpu-rank')[actor.id].wins,1);
 await page.locator('#practiceIntro').waitFor({state:'visible'});
 await page.locator('#continue-guide').tap();
 await page.locator('#game').waitFor({state:'visible'});
 assert.match(await page.locator('#run').textContent(),/3面/);
 const savedStage=db.get('br:guide:v1:account:'+actor.id).continuation.id;
 await page.locator('#suspend-guide').tap();
 await page.locator('#practiceIntro').waitFor({state:'visible'});
 await page.reload();
 await page.locator('#resume-guide').waitFor({state:'visible'});
 assert.equal(await page.locator('#resume-guide').textContent(),'続きから始める');
 assert.equal(await page.locator('#practiceStart').textContent(),'最初から始める');
 await page.locator('#resume-guide').tap();
 await page.locator('#game').waitFor({state:'visible'});
 assert.match(await page.locator('#run').textContent(),/3面/);
 assert.equal(db.get('br:guide:v1:account:'+actor.id).continuation.id,savedStage);
 assert.equal(db.get('players')[0].chips,20);
 await Promise.all([page.waitForResponse(res=>res.url().endsWith('/fumblez-guide-api')&&res.request().postDataJSON().input.mode==='stage-cancel'),page.locator('#pause').tap()]);
 await page.locator('#practiceIntro').waitFor({state:'visible'});
 await page.waitForFunction(()=>document.querySelector('#game').hidden);
 assert.equal(await page.locator('#resume-guide').isVisible(),false);
 assert.equal(await page.locator('#practiceStart').textContent(),'3人戦を練習する！');
 await page.locator('#practiceStart').tap();
 await page.getByText('このゲームは全て自動で進むぞ！',{exact:false}).waitFor({state:'visible'});
 assert.equal(await page.locator('#continue-guide').isVisible(),false);
 assert.equal(db.get('players')[0].chips,20);
 assert.deepEqual(errors,[]);await ctx.close();console.log('Candidate guide: result lock, abort, ordered farewell, deferred reward pass');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
