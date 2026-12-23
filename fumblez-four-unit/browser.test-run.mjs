import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright-core';
const root=resolve('/tmp/four-worker-staged'),origin='http://four-candidate.invalid';
// Real browser decoding/playback of an isolated PCM fixture (not a listening test of the production tracks).
const pcm=Buffer.alloc(44+16000*4);pcm.write('RIFF',0);pcm.writeUInt32LE(pcm.length-8,4);pcm.write('WAVEfmt ',8);pcm.writeUInt32LE(16,16);pcm.writeUInt16LE(1,20);pcm.writeUInt16LE(1,22);pcm.writeUInt32LE(16000,24);pcm.writeUInt32LE(32000,28);pcm.writeUInt16LE(2,32);pcm.writeUInt16LE(16,34);pcm.write('data',36);pcm.writeUInt32LE(pcm.length-44,40);
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 await mkdir('/tmp/four-screens',{recursive:true});
 for(const viewport of [{width:320,height:568},{width:384,height:740},{width:430,height:740}]){
  const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  let shopOwned=[],shopChips=100,exchangeRequests=0,walletUnavailable=false;
  await context.route('**/*',async route=>{
   const url=new URL(route.request().url()),file=resolve(root,'.'+url.pathname);
   if(url.origin===origin&&url.pathname==='/rear-home')return route.fulfill({contentType:'text/html',body:'<!doctype html><title>HOME</title><h1>HOME</h1>'});
   if(url.origin===origin&&url.pathname==='/battleroyal-api'){
    const request=route.request().postDataJSON();
    assert.equal(request.action,'shop');
    if(walletUnavailable)return route.fulfill({status:403,contentType:'application/json',body:JSON.stringify({error:'forbidden'})});
    if(request.input.mode==='exchange'){exchangeRequests++;if(!shopOwned.includes(request.input.card)){shopOwned.push(request.input.card);shopChips-=50;}}
    return route.fulfill({contentType:'application/json',body:JSON.stringify({owned:shopOwned,chips:shopChips,price:50})});
   }
   if(url.origin==='https://dreixbefehl-collab.github.io'&&url.pathname.startsWith('/Zaamd-Web/')&&/\.(mp3|m4a)$/i.test(url.pathname))return route.fulfill({contentType:'audio/wav',body:pcm});
   if(url.origin!==origin||!file.startsWith(root+'/'))return route.abort();
   try{return route.fulfill({contentType:{'.html':'text/html','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg'}[extname(file)]||'application/octet-stream',body:await readFile(file)});}catch{return route.abort();}
  });
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  // Playwright's virtual clock advances the unmodified candidate's real
  // reading-time holds. This tests resume without rushing real players.
  await page.clock.install();
  const advanceUntil=async(predicate,label,arg)=>{
   for(let i=0;i<240;i++){
    if(await page.evaluate(predicate,arg))return;
    await page.clock.runFor(10000);
   }
   throw Error('simulated time exceeded: '+label);
  };
  const finishBattle=()=>advanceUntil(()=>/WIN|DRAW/.test(document.querySelector('.four-status')?.textContent??'')&&document.querySelector('#back')?.textContent==='終了'&&(document.querySelector('#pause')?.hidden||document.querySelector('#pause')?.textContent==='続ける'),'finish battle');

  await page.goto(origin+'/fumblez-preview/fumblez-four-unit/index.html');
  await page.waitForFunction(()=>!document.getElementById('start-streak').disabled);
  assert.equal(await page.locator('.editor-slot').count(),4);
  assert.equal(await page.locator('#four-ranking').isVisible(),false);
  for(const id of ['open-shop','open-rules','open-cards','open-guide'])assert.equal(await page.locator('#'+id).isVisible(),true,id);
  assert.equal(await page.locator('#four-ranking #open-shop').count(),0);
  const home=page.locator('#backHome');assert.equal(await home.getAttribute('href'),'/rear-home');
  const assertHomeInViewport=async()=>{const b=await home.boundingBox();assert.ok(b&&b.y>=0&&b.x>=0&&b.y+b.height<=viewport.height&&b.x+b.width<=viewport.width&&b.height>=44,'HOME must stay visible in editor');};
  await assertHomeInViewport();await page.evaluate(()=>document.querySelector('main').scrollTo(0,document.querySelector('main').scrollHeight));await assertHomeInViewport();
  const separation=await page.evaluate(()=>document.querySelector('main').getBoundingClientRect().bottom<=document.querySelector('#backHome').getBoundingClientRect().top);
  assert.ok(separation,'HOME strip must not overlap editor scroll area');
  await home.tap();await page.waitForURL(origin+'/rear-home');await page.goBack();await page.waitForFunction(()=>!document.getElementById('start-streak').disabled);
  await page.locator('[data-kind="pilot"][data-slot="0"]').tap();
  for(const id of ['bull-master','inma','emperor-master','arkin-master','kul-master'])assert.equal(await page.locator('#choices [data-card="'+id+'"]').isDisabled(),true);
  assert.equal(await page.locator('#choices [data-card="bull"]').isEnabled(),true);
  await page.locator('#close').tap();
  await page.locator('#random').tap();
  const chosen=await page.locator('.editor-slot [data-kind="pilot"] img').evaluateAll(es=>es.map(e=>e.dataset.brAbilityOriginal??e.src));
  assert.ok(chosen.every(url=>!/\/(?:bull-master|inma|emperor-master|arkin-master|kul-master)\.(?:png|jpg|webp)/.test(url)));
  shopOwned.push('bull-master');
  const checkPicker=async(kind)=>{
   await page.waitForFunction(()=>[...document.querySelectorAll('#choices img')].every(i=>i.complete&&i.naturalWidth));
   const geometry=await page.locator('#choices').evaluate(grid=>{
    const cards=[...grid.querySelectorAll('button')],rect=e=>e.getBoundingClientRect();
    const overlap=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;
    return {count:cards.length,overlap:cards.some((a,i)=>cards.slice(i+1).some(b=>overlap(rect(a),rect(b)))),imageFits:cards.every(b=>{const r=rect(b),im=rect(b.querySelector('img'));return im.top>=r.top-1&&im.bottom<=r.bottom+1&&im.left>=r.left-1&&im.right<=r.right+1;}),horizontalOverflow:grid.scrollWidth>grid.clientWidth+1};
   });
   assert.deepEqual(geometry,{count:kind==='pilot'?17:9,overlap:false,imageFits:true,horizontalOverflow:false});
   await page.screenshot({path:'/tmp/four-screens/picker-'+kind+'-'+viewport.width+'.png'});
  };
  const weights=()=>page.locator('.allocation-cells').evaluateAll(labels=>labels.map(label=>[...label.querySelectorAll('input')].map(i=>({value:Number(i.value),max:Number(i.max)}))));
  assert.ok((await weights()).every(a=>a.length===3&&a.reduce((sum,x)=>sum+x.value,0)===9&&a.every(x=>x.max===9)));
  await page.evaluate(()=>{const key='zaamd-web.four-unit.candidate.team.v1';localStorage.setItem(key,JSON.stringify([{machine:'knight',pilot:'bull-master',forms:[4,2,4],formDice:[[0,0,10],[10,0,0],[0,10,0]]},{machine:'soldier',pilot:'inma',dice:[3,4,3]},{machine:'guard',pilot:'gil'},{machine:'general',pilot:'oath'}]));});
  await page.reload();await page.waitForFunction(()=>document.getElementById('error').textContent.includes('未購入カード'));
  assert.equal(await page.locator('#start').count(),0);assert.equal(await page.locator('#start-streak').isDisabled(),true);
  assert.ok((await weights()).every(a=>a.reduce((sum,x)=>sum+x.value,0)===9));
  assert.deepEqual((await weights()).slice(0,4).map(a=>a.map(x=>x.value)),[[3,2,4],[0,0,9],[9,0,0],[0,9,0]]);
  const marks=async (host,on)=>{await page.locator(host+' [data-br-marks-choice="'+(on?'on':'off')+'"]').tap();await page.waitForFunction(value=>document.documentElement.dataset.brAbilityMarks===value,on?'on':'off');};
  const markImages=async (selector,count,on)=>page.waitForFunction(({selector,count,on})=>{const imgs=[...document.querySelectorAll(selector)];return imgs.length===count&&imgs.every(i=>i.complete&&i.naturalWidth&&(on?!!i.dataset.brAbilityOriginal&&i.src.startsWith('data:image/'):!i.dataset.brAbilityOriginal&&!i.src.startsWith('data:image/')));},{selector,count,on});
  await markImages('.editor-slot [data-kind="pilot"] img',4,true);
  await marks('#marks',false);await markImages('.editor-slot [data-kind="pilot"] img',4,false);
  await marks('#marks',true);await markImages('.editor-slot [data-kind="pilot"] img',4,true);
  await page.locator('#open-shop').tap();
  await page.waitForFunction(()=>document.querySelector('#shared-shop [data-purchase="bull-master"]')?.textContent==='購入済み');
  assert.equal(await page.locator('#shared-shop [data-purchase="bull-master"]').isDisabled(),true);
  page.once('dialog',d=>d.dismiss());await page.locator('[data-purchase="inma"]').tap();
  assert.equal(exchangeRequests,0);
  page.once('dialog',d=>d.accept());await page.locator('[data-purchase="inma"]').tap();
  await page.waitForFunction(()=>document.querySelector('[data-purchase="inma"]')?.textContent==='購入済み');
  assert.equal(exchangeRequests,1);assert.equal(shopChips,50);
  await page.locator('#shared-shop > button').tap();
  await page.waitForFunction(()=>!document.getElementById('start-streak').disabled);
  await page.locator('[data-kind="pilot"][data-slot="1"]').tap();assert.equal(await page.locator('#choices [data-card="inma"]').isEnabled(),true);await page.locator('#close').tap();
  // Simulate ownership from the other mode; opening SHOP reads it again.
  shopOwned.push('emperor-master');
  await page.locator('#open-shop').tap();
  await page.waitForFunction(()=>document.querySelector('[data-purchase="emperor-master"]')?.textContent==='購入済み');
  assert.equal(await page.locator('[data-purchase="emperor-master"]').isDisabled(),true);
  await page.locator('#shared-shop > button').tap();
  walletUnavailable=true;await page.locator('#open-shop').tap();await page.waitForFunction(()=>document.querySelector('#shared-shop [role="status"]').textContent.includes('取得できなかった'));
  await page.locator('#shared-shop > button').tap();assert.equal(await page.locator('#start').count(),0);assert.equal(await page.locator('#start-streak').isDisabled(),true);
  walletUnavailable=false;await page.locator('#open-shop').tap();await page.waitForFunction(()=>document.querySelector('[data-purchase="inma"]')?.textContent==='購入済み');await page.locator('#shared-shop > button').tap();await page.waitForFunction(()=>!document.getElementById('start-streak').disabled);
  await page.locator('#open-rules').tap();
  assert.equal(await page.locator('#reference').isVisible(),true);
  assert.equal(await page.locator('#reference .rule-dice').count(),4);assert.ok(await page.locator('#reference .rule-figure').count()>=10);assert.match(await page.locator('#reference-content').textContent(),/20面周期/);assert.match(await page.locator('#reference-content').textContent(),/Fumbleダメージ/);
  assert.match(await page.locator('#reference-content').textContent(),/SP3対SP8なら3個、次に2個/);
  await page.locator('#reference > button').tap();
  await page.locator('#open-cards').tap();
  assert.equal(await page.locator('#reference img').count(),28);
  await page.waitForFunction(()=>[...document.querySelectorAll('#reference img')].every(i=>i.complete&&i.naturalWidth));
  await markImages('#reference img[data-br-ability-pilot]',17,true);
  await marks('#reference',false);await markImages('#reference img[src*="/cards/pilots/"]',17,false);
  await marks('#reference',true);await markImages('#reference img[data-br-ability-pilot]',17,true);
  await page.locator('#reference > button').tap();
  await page.locator('#open-guide').tap();
  assert.equal(await page.locator('#guide-entry').evaluate(d=>d.open),false);
  assert.equal(await page.locator('#guide-entry-resume').isVisible(),false);
  assert.equal(await page.locator('#battle-guide').evaluate(d=>d.open),true);
  assert.equal(await page.locator('#battle-guide h2').textContent(),'お気に入りを選ぼう！');
  assert.match(await page.locator('#battle-guide p').textContent(),/最初は見た目で選んでみよう！/);
  assert.doesNotMatch(await page.locator('#battle-guide').innerText(),/報酬|CHIP|チップ/);
  assert.equal(await page.locator('#battle-guide [data-br-marks-choice]').count(),0);
  assert.equal(await page.locator('#battle-guide > button').first().isDisabled(),true);
  await page.screenshot({path:'/tmp/four-screens/guide-intro-'+viewport.width+'.png'});
  const chosenGuide=[['knight','bull-master'],['soldier','inma'],['guard','gil'],['general','oath']];
  for(const [i,pair] of chosenGuide.entries()){
   if(i>0)assert.equal(await page.locator('#battle-guide h2').textContent(),(i+1)+'機目を選ぼう！');
   for(const [j,kind] of ['machine','pilot'].entries()){
    await page.locator('[data-guide-kind="'+kind+'"]').tap();
    assert.equal(await page.locator('#picker .four-dialog-marks').isVisible(),false);
    await page.locator('#choices [data-card="'+pair[j]+'"]').tap();
    await page.locator('#teamPickerConfirm').tap();
   }
   assert.equal(await page.locator('#battle-guide .guide-select-pair img').count(),2);
   if(i===0)await page.screenshot({path:'/tmp/four-screens/guide-selected-'+viewport.width+'.png'});
   await page.locator('#battle-guide > button').first().tap();
  }
  assert.equal(await page.locator('#battle-guide').evaluate(d=>d.open),false);
  // Suspend at the first explanation, reload, then resume the same first stage.
  await advanceUntil(()=>document.querySelector('#four-live-guide:not([hidden])'),'first guided boundary');
  const originalLesson=await page.locator('#four-live-guide').getAttribute('data-lesson');
  await page.locator('#suspend').tap();
  await page.locator('#editor').waitFor({state:'visible'});
  const guideSave=await page.evaluate(()=>JSON.parse(localStorage.getItem('zaamd.four.first-guide.playback.v1')));
  assert.ok(guideSave&&Number.isSafeInteger(guideSave.cursor));
  assert.equal(guideSave.seen.includes(originalLesson),false);
  await page.reload();await page.waitForFunction(()=>!document.getElementById('open-guide').disabled);
  await page.locator('#open-guide').tap();
  assert.equal(await page.locator('#guide-entry').evaluate(d=>d.open),true);
  assert.match(await page.locator('#guide-entry p').textContent(),/1面/);
  await page.locator('#guide-entry-resume').tap();
  await advanceUntil(()=>document.querySelector('#four-live-guide:not([hidden])'),'resumed guided boundary');
  assert.equal(await page.locator('#four-live-guide').getAttribute('data-lesson'),originalLesson);
  const lessons=[];
  // Inspect the real victory banner before the final guide dialog can cover it.
  await page.evaluate(()=>{window.__guideFinishFrames=[];const o=new MutationObserver(()=>{const v=document.querySelector('.four-victory'),d=document.querySelector('#battle-guide');if(v&&!v.hidden)window.__guideFinishFrames.push({at:performance.now(),outcome:v.dataset.outcome,dialog:d.open,backDisabled:document.querySelector('#back').disabled,pauseDisabled:document.querySelector('#pause').disabled});});o.observe(document.querySelector('#board'),{subtree:true,attributes:true,attributeFilter:['hidden','data-outcome']});o.observe(document.querySelector('#battle-guide'),{attributes:true,attributeFilter:['open']});});
  for(let i=0;i<6;i++){
   await advanceUntil(()=>document.querySelector('#four-live-guide:not([hidden])')||document.querySelector('#battle-guide')?.open,'next guided boundary');
   if(await page.locator('#battle-guide').evaluate(d=>d.open))break;
   const panel=page.locator('#four-live-guide');const lesson=await panel.getAttribute('data-lesson');lessons.push(lesson);
   assert.equal(await page.locator('#battle-guide').evaluate(d=>d.open),false);
   assert.equal(await panel.locator('[data-br-marks-choice]').count(),0);
   const geometry=await panel.evaluate(n=>{const r=n.getBoundingClientRect(),d=document.querySelector('.four-dice').getBoundingClientRect(),cards=[...document.querySelectorAll('.four-unit')].map(x=>x.getBoundingClientRect());return {fits:r.bottom<=d.top+1&&cards.every(c=>c.bottom<=r.top+1),scroll:n.scrollHeight>n.clientHeight+1};});
   assert.deepEqual(geometry,{fits:true,scroll:false});
   await page.screenshot({path:'/tmp/four-screens/guide-'+lesson+'-'+viewport.width+'.png'});
   await page.locator('.four-guide-action').last().tap();
  }
  const winner=await page.locator('#board .victory-banner > strong').textContent();
  assert.equal(await page.locator('#board .victory-banner > b').textContent(),winner==='DRAW'?'未決着':'VICTORY');
  const expectedEnding=winner==='YOU'?["君の見立ては正しかったようだな！","君の選んだ編成は見事勝利した。\nだがこの世界のどこかにまだ見ぬ強敵が待ち構えている。\nこれからも頑張ってくれたまえ。\nさらばだ！"]:winner==='CPU'?["惜しかったな。","だがこれからはその気に入った機体やパイロットでどうやったら勝てるのか、君自身の手で見つけていくんだ。\nこれからが君の戦いの始まりなんだ。\n幸運を祈る！"]:['編成を強くしよう！','君の部隊をもっと強くしていこう。分からないことはRULEやREAR LINEで確認しよう！'];
  assert.equal(await page.locator('#battle-guide h2').textContent(),expectedEnding[0]);
  const endingPages=[expectedEnding[1]];
  assert.equal(await page.locator('#battle-guide p').textContent(),endingPages[0]);
  assert.equal(await page.locator('#back').isDisabled(),false);
  const holds=await page.evaluate(()=>window.__guideFinishFrames);const first=holds.find(f=>!f.dialog),last=holds.find(f=>f.dialog);assert.ok(first&&last&&last.at-first.at>=1900,JSON.stringify(holds));assert.ok(first.backDisabled&&first.pauseDisabled,JSON.stringify(first));
  await page.screenshot({path:'/tmp/four-screens/guide-ending-'+viewport.width+'.png'});
  for(const lesson of ['duel','judge','extra','attack'])assert.ok(lessons.includes(lesson),JSON.stringify(lessons));
  assert.equal(new Set(lessons).size,lessons.length);
  assert.equal(await page.locator('#battle-guide [data-br-marks-choice]').count(),0);
  const rewardKey='zaamd-web.four-unit.candidate.guide-first-win.v2';
  const claimed=()=>page.evaluate(k=>localStorage.getItem(k),rewardKey);
  assert.equal(await claimed(),null);
  // Use one independent portrait context to verify the exit path, the
  // other two to verify actual completion and the first reward.
  if(viewport.width===320){
   await page.locator('#battle-guide > button').last().tap();
   await advanceUntil(()=>!document.getElementById('editor').hidden,'leave farewell early');
   assert.equal(await claimed(),null);
  }else{
   for(const [i,copy] of endingPages.entries()){
    assert.equal(await claimed(),null);
    assert.doesNotMatch(await page.locator('#battle-guide').innerText(),/報酬|CHIP|チップ/);
    assert.equal(await page.locator('#battle-guide p').textContent(),copy);
    assert.equal(await page.locator('#battle-guide > button').first().textContent(),i===endingPages.length-1?'読み終えた':'つづける');
    await page.locator('#battle-guide > button').first().tap();
   }
   await advanceUntil(()=>document.querySelector('#battle-guide')?.open&&document.querySelector('#battle-guide h2')?.textContent==='15 CHIP 獲得！','explicit preview reward');
   assert.match(await page.locator('#battle-guide p').textContent(),/試遊報酬：15 CHIP/);
   await page.screenshot({path:'/tmp/four-screens/guide-reward-'+viewport.width+'.png'});
   await page.locator('#battle-guide > button').first().tap();
   await advanceUntil(()=>!document.getElementById('editor').hidden,'return from guide');
   assert.equal(await claimed(),'1');
  }
  await marks('#marks',false);
  const bgm=page.locator('.br-bgm-toggle');assert.equal(await bgm.count(),1);
  const se=page.locator('#seToggle');assert.equal(await se.getAttribute('aria-pressed'),'true');await se.tap();assert.equal(await se.getAttribute('aria-pressed'),'false');assert.equal(await page.evaluate(()=>localStorage.getItem('fumblez.se')),'off');await se.tap();
  await bgm.tap();assert.equal(await bgm.getAttribute('aria-pressed'),'false');
  await bgm.tap();await page.waitForFunction(()=>{const a=document.querySelector('audio');return a&&!a.paused&&a.currentTime>0;});
  const menuTrack=await page.locator('audio').getAttribute('src');
  await page.locator('[data-kind="pilot"][data-slot="0"]').tap();
  assert.equal(await page.locator('#choices button').count(),17);await checkPicker('pilot');
  await page.waitForFunction(()=>[...document.querySelectorAll('#choices img')].every(i=>i.complete&&i.naturalWidth));
  await markImages('#choices img',17,false);
  await marks('#picker',true);await markImages('#choices img',17,true);
  const markRow=await page.locator('#picker .four-dialog-marks').evaluate(row=>{
   const nodes=[...row.children].map(e=>e.getBoundingClientRect()),box=row.getBoundingClientRect();
   return nodes.every(n=>n.left>=box.left-1&&n.right<=box.right+1&&Math.abs((n.top+n.bottom)/2-(nodes[0].top+nodes[0].bottom)/2)<2);
  });assert.ok(markRow,'ability label and both switches must fit on one row');
  await page.locator('#choices [data-card="bull"]').tap();
  await markImages('#teamPickerDetail img',1,true);
  const detailGeometry=await page.locator('#picker').evaluate(dialog=>{
   const r=dialog.getBoundingClientRect(),img=dialog.querySelector('#teamPickerDetail img').getBoundingClientRect(),body=dialog.querySelector('#teamPickerDetail').getBoundingClientRect(),buttons=[...dialog.querySelectorAll('.picker-actions button')].map(e=>e.getBoundingClientRect());
   return {imageFits:img.left>=body.left-1&&img.right<=body.right+1&&img.top>=body.top-1&&img.bottom<=body.bottom+1&&img.height<=Math.max(140,Math.min(innerHeight*.34,280))+1,actionsFit:buttons.every(b=>b.left>=r.left&&b.right<=r.right&&b.bottom<=Math.min(r.bottom,innerHeight)&&b.height>=44),horizontalOverflow:dialog.querySelector('#teamPickerDetail').scrollWidth>dialog.querySelector('#teamPickerDetail').clientWidth+1};
  });assert.deepEqual(detailGeometry,{imageFits:true,actionsFit:true,horizontalOverflow:false});
  await page.screenshot({path:'/tmp/four-screens/picker-pilot-detail-'+viewport.width+'.png'});
  await marks('#picker',false);await markImages('#teamPickerDetail img',1,false);
  await marks('#picker',true);await markImages('#teamPickerDetail img',1,true);
  await page.locator('#teamPickerBack').tap();await page.locator('#choices [data-card="bull"]').tap();await page.locator('#teamPickerConfirm').tap();
  await page.locator('[data-kind="machine"][data-slot="0"]').tap();
  assert.equal(await page.locator('#choices button').count(),9);await checkPicker('machine');
  await page.locator('#choices [data-card="knight"]').tap();assert.equal(await page.locator('#teamPickerDetail img').count(),3);await page.locator('#teamPickerConfirm').tap();
  await page.reload();await page.waitForFunction(()=>!document.getElementById('start-streak').disabled);
  assert.equal(await page.locator('[data-kind="pilot"][data-slot="0"] img').getAttribute('alt'),'ブル・キル');
  await markImages('.editor-slot [data-kind="pilot"] img',4,true);
  await page.screenshot({path:'/tmp/four-screens/editor-'+viewport.width+'.png',fullPage:true});
  await page.locator('.editor-slot').first().locator('summary').tap();
  assert.ok(await page.locator('.editor-slot').first().locator('.allocation-cells label span').allTextContents().then(a=>a.includes('ダイス1個')&&a.includes('ダイス2個')&&a.includes('ダイス3個')));
  await page.screenshot({path:'/tmp/four-screens/allocation-'+viewport.width+'.png'});
  await page.locator('.editor-slot').first().locator('summary').tap();
  await page.locator('#start-streak').tap();
  await page.waitForFunction(menu=>{const a=document.querySelector('audio');return a?.src!==menu&&!a.paused&&a.currentTime>0;},menuTrack);
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})));
  await page.waitForFunction(()=>document.querySelector('audio').paused);
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
  await finishBattle();
  assert.equal(await page.locator('.four-unit').count(),8);
  await page.waitForFunction(()=>[...document.querySelectorAll('#board img')].every(i=>i.complete&&i.naturalWidth));
  await markImages('#board .four-pilot[data-revealed="true"]',await page.locator('#board .four-pilot[data-revealed="true"]').count(),true);
  await marks('#marks',false);await markImages('#board .four-pilot',8,false);
  await marks('#marks',true);await markImages('#board .four-pilot[data-revealed="true"]',await page.locator('#board .four-pilot[data-revealed="true"]').count(),true);
  const layout=await page.locator('#board').evaluate(b=>{
   const row=side=>[...b.querySelectorAll('.four-'+side+' .four-unit')].map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}});
   return {white:row('white'),black:row('black'),width:document.documentElement.scrollWidth,viewport:innerWidth,height:document.documentElement.scrollHeight,screen:innerHeight};
  });
  assert.ok(layout.width<=layout.viewport+1,JSON.stringify(layout));
  assert.ok(layout.white.every((w,i)=>Math.abs(w.y-layout.black[i].y)<2&&w.x>layout.black[i].x),JSON.stringify(layout));
  assert.ok(layout.height<=layout.screen+2,JSON.stringify(layout));
  const cardGeometry=await page.locator('#board').evaluate(b=>[...b.querySelectorAll('.four-unit')].map(c=>{const m=c.querySelector('.four-machine').getBoundingClientRect(),p=c.querySelector('.four-pilot').getBoundingClientRect();return {overlap:Math.min(m.right,p.right)-Math.max(m.left,p.left),width:m.width};}));
  assert.ok(cardGeometry.every(c=>c.overlap>0&&c.overlap<=c.width*.20+1),JSON.stringify(cardGeometry));
  assert.equal(await page.locator('.four-victory').isVisible(),true);
  assert.equal(await page.locator('.four-die').count(),0);
  await page.screenshot({path:'/tmp/four-screens/battle-'+viewport.width+'.png'});
  // Deterministic portrait phase snapshots: require actual pip dice, a distinct
  // engaged pair, readable attack power and on-card HP change, not just a WIN.
  const readable=await page.evaluate(async()=>{
   const {mountBoard}=await import('/fumblez-preview/fumblez-four-unit/board.mjs');
   const {initialView,applyView}=await import('/fumblez-preview/fumblez-four-unit/view-state.mjs');
   const {createTeam}=await import('/fumblez-preview/fumblez-four-unit/combat.mjs');
   const index=await (await fetch('/fumblez-preview/fumblez-battleroyal/asset-index.json')).json();
   const draft=[{machine:'knight',pilot:'bull'},{machine:'soldier',pilot:'jake'},{machine:'guard',pilot:'gil'},{machine:'general',pilot:'oath'}];
   const board=document.querySelector('#board'),prior=[...board.childNodes],render=mountBoard(board,index,'/fumblez-preview/fumblez-battleroyal/cards/');
   let state=initialView({teams:{white:createTeam(draft,'white'),black:createTeam(draft,'black')}});
   const event=e=>{state=applyView(state,{kind:'event',event:e});render(state);};
   render(state);const backs=board.querySelectorAll('img[data-revealed="false"]').length;
   state=applyView(state,{kind:'intro',keys:['white:0:machine'],label:'WHITE TEAM'});render(state);
   const revealed=board.querySelectorAll('img[data-revealed="true"]').length;
   event({type:'duel',attacker:'white:0',defender:'black:0'});
   state=applyView(state,{kind:'dice',units:['white:0','black:0'],faces:[[1,2],[6]],locked:[[true,true],[true]],active:null});render(state);
   const d=board.querySelector('.die.critical'),r=d.getBoundingClientRect();
   const result={backs,revealed,pips:d.querySelectorAll('i').length,dieWidth:r.width,critical:board.querySelector('.critical-text').textContent,dim:board.querySelectorAll('.four-unit.dimmed').length,active:board.querySelectorAll('.four-unit.engaged').length,power:board.querySelectorAll('.power-number').length};
   window.__fourReviewJudge=()=>{event({type:'judge',units:['white:0','black:0'],winner:0});const w=board.querySelector('.four-dice-group[data-side=white]'),b=board.querySelector('.four-dice-group[data-side=black]');return {winner:w.classList.contains('dice-winner'),loser:b.classList.contains('dice-winner'),win:w.querySelector('.four-dice-win').textContent,winVisible:!w.querySelector('.four-dice-win').hidden,loseVisible:!b.querySelector('.four-dice-win').hidden,you:w.querySelector('.four-dice-owner').textContent,enemyLabel:b.querySelector('.four-dice-owner').textContent,enemyHidden:b.querySelector('.four-dice-owner').hidden,youVisible:!w.querySelector('.four-dice-owner').hidden,larger:parseFloat(getComputedStyle(w.querySelector('.die')).width)>parseFloat(getComputedStyle(b.querySelector('.die')).width),status:board.querySelector('.four-status').textContent,announcement:!board.querySelector('.battle-announcement').hidden};};
   window.__fourReviewBothSides=()=>{
    const rect=n=>n.getBoundingClientRect();const w=board.querySelector('.four-dice-group[data-side=white]'),b=board.querySelector('.four-dice-group[data-side=black]');
    const roll=faces=>{state=applyView(state,{kind:'dice',units:['white:0','black:0'],faces,locked:[[true,true,true],[true,true,true]],active:null});render(state);};
    const row=g=>g.querySelector('.four-dice-row'),win=g=>g.querySelector('.four-dice-win'),owner=g=>g.querySelector('.four-dice-owner');
    roll([[4,4,4],[2,2,2]]);const before=rect(row(w)),boardBefore=rect(board.querySelector('.four-unit'));
    event({type:'judge',units:['white:0','black:0'],winner:1});const after=rect(row(w)),boardAfter=rect(board.querySelector('.four-unit'));
    const enemyWin={onlyEnemy:!win(b).hidden&&win(w).hidden&&b.classList.contains('dice-winner')&&!w.classList.contains('dice-winner'),onlyYou:!owner(w).hidden&&owner(w).textContent==='You'&&owner(b).hidden&&!owner(b).textContent,winAbove:rect(win(b)).bottom<=rect(row(b)).top+1,youBelow:rect(owner(w)).top>=rect(row(w)).bottom-1,separate:rect(row(b)).right<=rect(row(w)).left,stable:Math.abs(before.top-after.top)<=1&&Math.abs(boardBefore.height-boardAfter.height)<=1};
    roll([[2,2,2],[2,2,2]]);event({type:'judge',units:['white:0','black:0'],winner:null});const tie=win(w).hidden&&win(b).hidden&&!w.classList.contains('dice-winner')&&!b.classList.contains('dice-winner');
    roll([[1,2,3],[6,2,3]]);event({type:'judge',units:['white:0','black:0'],winner:0});
    return {enemyWin,tie};
   };
   window.__fourReviewHit=()=>{state=applyView(state,{kind:'hit-intro',units:['white:0','black:0'],faces:[[null,null],null],locked:[[false,false],null]});render(state);return {text:board.querySelector('.battle-announcement').textContent,visible:!board.querySelector('.battle-announcement').hidden,win:board.querySelectorAll('.dice-winner').length};};
   window.__fourReviewHitSides=()=>{const r=board.querySelector('.four-dice').getBoundingClientRect(),mid=(r.left+r.right)/2;return ['black','white'].map(side=>{const i=side==='black'?0:1,units=['black:0','white:0'],faces=units.map((_,j)=>i===j?[2,3,4]:null),locked=units.map((_,j)=>i===j?[true,true,true]:null);state=applyView(state,{kind:'dice',units,faces,locked,active:null,additional:true,hitCheck:true});render(state);const g=board.querySelector('.four-dice-group[data-side='+side+']'),other=board.querySelector('.four-dice-group[data-side='+ (side==='black'?'white':'black')+']'),box=g.getBoundingClientRect();return {side,correct:side==='black'?box.right<=mid:box.left>=mid,otherHidden:other.hidden,inside:box.left>=r.left&&box.right<=r.right,owner:!g.querySelector('.four-dice-owner').hidden};});};
   window.__fourReviewDamage=()=>{event({type:'damage',to:'black:0',from:'white:0',amount:100,hp:100});return {damage:board.querySelector('.hp-change:not([hidden])')?.textContent,hp:board.querySelector('.four-black .four-stats').textContent};};
   window.__fourReviewRestore=()=>{board.replaceChildren(...prior);delete window.__fourReviewDamage;delete window.__fourReviewJudge;delete window.__fourReviewBothSides;delete window.__fourReviewHit;delete window.__fourReviewHitSides;delete window.__fourReviewRestore;};return result;
  });
  assert.deepEqual([readable.backs,readable.revealed,readable.pips,readable.dim,readable.active,readable.power],[16,1,1,6,2,2]);
  await page.waitForFunction(()=>[...document.querySelectorAll('#board img')].every(i=>i.complete&&i.naturalWidth));
  await page.screenshot({path:'/tmp/four-screens/duel-dice-'+viewport.width+'.png'});
  const judged=await page.evaluate(()=>window.__fourReviewJudge());assert.deepEqual(judged,{winner:true,loser:false,win:'Win',winVisible:true,loseVisible:false,you:'You',enemyLabel:'',enemyHidden:true,youVisible:true,larger:true,status:'',announcement:false});
  await page.screenshot({path:'/tmp/four-screens/dice-win-'+viewport.width+'.png'});
  assert.deepEqual(await page.evaluate(()=>window.__fourReviewBothSides()),{enemyWin:{onlyEnemy:true,onlyYou:true,winAbove:true,youBelow:true,separate:true,stable:true},tie:true});
  assert.deepEqual(await page.evaluate(()=>window.__fourReviewHit()),{text:'命中判定ダイス！！',visible:true,win:0});
  await page.screenshot({path:'/tmp/four-screens/hit-intro-'+viewport.width+'.png'});
  assert.deepEqual(await page.evaluate(()=>window.__fourReviewHitSides()),[{side:'black',correct:true,otherHidden:true,inside:true,owner:false},{side:'white',correct:true,otherHidden:true,inside:true,owner:true}]);
  await page.screenshot({path:'/tmp/four-screens/hit-right-'+viewport.width+'.png'});
  const damage=await page.evaluate(()=>window.__fourReviewDamage());assert.equal(damage.damage,'−100');assert.match(damage.hp,/^HP 100  DF \d+  SP \d+$/);
  await page.screenshot({path:'/tmp/four-screens/duel-damage-'+viewport.width+'.png'});
  assert.ok(readable.dieWidth>=36&&readable.critical.includes('Critical'),JSON.stringify(readable));
  // Explicitly exercise the transplanted real DOM effect, even with reduced motion for fast battle simulation.
  await page.emulateMedia({reducedMotion:'no-preference'});
  const clash=await page.evaluate(async()=>{
   const {showTargetClash,clearTargetClash}=await import('/fumblez-preview/fumblez-four-unit/board.mjs');
   const board=document.querySelector('#board'),cards=['black','white'].map(side=>board.querySelector('.four-'+side+' .four-machine'));
   showTargetClash(board,cards);const layer=board.querySelector('.br-target-clash'),flash=layer?.querySelector('.br-clash-contact');
   const animations=[...cards,flash].flatMap(n=>n?.getAnimations()??[]);for(const a of animations){a.pause();a.currentTime=400;}
   const result={machines:board.querySelectorAll('.four-clash-machine').length,pilots:board.querySelectorAll('.four-pilot.four-clash-machine').length,flash:!!flash&&Number(getComputedStyle(flash).opacity)>.9,leftMovesRight:parseFloat(cards[0].style.getPropertyValue('--clash-x'))>0,rightMovesLeft:parseFloat(cards[1].style.getPropertyValue('--clash-x'))<0};
   window.__fourClearClash=()=>{clearTargetClash(board);delete window.__fourClearClash;};return result;
  });
  assert.deepEqual(clash,{machines:2,pilots:0,flash:true,leftMovesRight:true,rightMovesLeft:true});
  await page.screenshot({path:'/tmp/four-screens/clash-'+viewport.width+'.png'});
  await page.evaluate(()=>window.__fourClearClash());
  const fx=await page.evaluate(async()=>{const {showAttackFx,clearAttackFx,attackPresentation}=await import('/fumblez-preview/fumblez-four-unit/attack-fx.mjs');const board=document.querySelector('#board'),source=board.querySelector('.four-white .four-unit'),target=board.querySelector('.four-black .four-unit');const v=attackPresentation({type:'attack',from:'white:0',to:'black:0',diceCount:3,attack:400,df:100},{machine:'knight',form:1});showAttackFx(board,v,source,target);const layer=board.querySelector('.br-attack-fx'),result={style:layer?.dataset.effect,ray:!!layer?.querySelector('.br-beam-ray'),waves:!!layer?.querySelector('.br-beam-waves'),animation:getComputedStyle(layer.querySelector('.br-beam-ray')).animationName};clearAttackFx(board);return {...result,cleared:!board.querySelector('.br-attack-fx')};});
  assert.deepEqual(fx,{style:'beam-blue-heavy',ray:true,waves:true,animation:'br-finisher-fire',cleared:true});
  const missiles=await page.evaluate(async()=>{const {showAttackFx,clearAttackFx,attackPresentation}=await import('/fumblez-preview/fumblez-four-unit/attack-fx.mjs');const board=document.querySelector('#board'),source=board.querySelector('.four-white .four-unit'),target=board.querySelector('.four-black .four-unit');return ['guard','scholar','officer','general','emperor','soldier'].map(machine=>{const v=attackPresentation({type:'attack',from:'white:0',to:'black:0',diceCount:2,attack:400,df:100},{machine,form:1});showAttackFx(board,v,source,target);const layer=board.querySelector('.br-attack-fx'),shells=[...layer.querySelectorAll('.br-missile')],result={style:v.style,contact:v.contact,duration:v.duration,missiles:shells.length,bursts:layer.querySelectorAll('.br-missile-burst').length,delays:shells.map(n=>n.getAnimations()[0]?.effect.getTiming().delay)};clearAttackFx(board);return result;});});
  assert.deepEqual(missiles.map(m=>m.style),['missile-vertical','missile-flank','missile-arc','missile-spread','missile-heavy','missile-paired']);
  assert.ok(missiles.every(m=>m.missiles===6&&m.bursts===6&&m.contact===1275&&m.duration===1500&&m.delays.join(',')==='0,75,150,225,300,375'),JSON.stringify(missiles));
  // Inspect the actual animation, not only element existence: drift, ignition and fast flight.
  const launch=await page.evaluate(async()=>{
   const {showAttackFx,clearAttackFx,attackPresentation}=await import('/fumblez-preview/fumblez-four-unit/attack-fx.mjs');
   const board=document.querySelector('#board'),source=board.querySelector('.four-white .four-unit'),target=board.querySelector('.four-black .four-unit');
   showAttackFx(board,attackPresentation({type:'attack',from:'white:0',to:'black:0',diceCount:2,attack:400,df:100},{machine:'soldier',form:1}),source,target);
   const shell=board.querySelector('.br-missile'),flame=shell.querySelector('.br-missile-exhaust');
   const motion=shell.getAnimations()[0],ignition=flame.getAnimations()[0];motion.pause();ignition.pause();
   const sample=ms=>{motion.currentTime=ms;ignition.currentTime=ms;const m=new DOMMatrix(getComputedStyle(shell).transform);return {x:m.m41,y:m.m42,flame:Number(getComputedStyle(flame).opacity)};};
   const a=sample(0),b=sample(260),d=sample(520),w=shell.offsetWidth,h=shell.offsetHeight;
   const before=Math.hypot(b.x-a.x,b.y-a.y),after=Math.hypot(d.x-b.x,d.y-b.y);
   window.__missileReview=ms=>sample(ms);window.__missileReviewClear=()=>{clearAttackFx(board);delete window.__missileReview;delete window.__missileReviewClear;};
   return {w,h,before,after,initialFlame:a.flame,ignited:b.flame};
  });
  assert.equal(launch.w,10);assert.equal(launch.h,3);assert.equal(launch.initialFlame,0);assert.ok(launch.ignited>.9&&launch.after>launch.before*2,JSON.stringify(launch));
  await page.evaluate(()=>window.__missileReview(130));
  await page.evaluate(()=>window.__missileReview(230));
  await page.evaluate(()=>window.__missileReviewClear());
  const king=await page.evaluate(async()=>{const {showAttackFx,clearAttackFx,attackPresentation}=await import('/fumblez-preview/fumblez-four-unit/attack-fx.mjs');const board=document.querySelector('#board'),source=board.querySelector('.four-white .four-unit'),target=board.querySelector('.four-black .four-unit'),v=attackPresentation({type:'attack',from:'white:0',to:'black:0',diceCount:3,attack:400,df:100},{machine:'king',form:1});showAttackFx(board,v,source,target);const layer=board.querySelector('.br-attack-fx'),result={style:v.style,contact:v.contact,duration:v.duration,glow:layer.querySelectorAll('.br-king-glow').length,shots:layer.querySelectorAll('.br-king-shot').length,impacts:layer.querySelectorAll('.br-king-impact').length};clearAttackFx(board);return result;});
  assert.deepEqual(king,{style:'king-double',contact:480,duration:850,glow:1,shots:2,impacts:2});
  const knight=await page.evaluate(async()=>{const {showAttackFx,clearAttackFx,attackPresentation}=await import('/fumblez-preview/fumblez-four-unit/attack-fx.mjs');const board=document.querySelector('#board'),source=board.querySelector('.four-white .four-unit'),target=board.querySelector('.four-black .four-unit');return [[2,1],[3,2]].map(([form,diceCount])=>{const v=attackPresentation({type:'attack',from:'white:0',to:'black:0',diceCount,attack:400,df:100},{machine:'knight',form});showAttackFx(board,v,source,target);const layer=board.querySelector('.br-attack-fx');const marks=[...layer.querySelectorAll('.br-knight-scar,.br-knight-hole')];for(const n of marks){const a=n.getAnimations()[0];a.pause();a.currentTime=800;}const result={style:v.style,duration:v.duration,contact:v.contact,marks:marks.length,retained:marks.every(n=>getComputedStyle(n).opacity==='1'),shots:layer.querySelectorAll('.br-knight-lightshot').length,cuts:layer.querySelectorAll('.br-knight-cut').length};clearAttackFx(board);return {...result,clean:!board.querySelector('.br-knight-marks')&&!board.getAnimations({subtree:true}).some(a=>a.id==='br-knight-fx')};});});
  assert.deepEqual(knight,[{style:'knight-cross',duration:900,contact:410,marks:2,retained:true,shots:0,cuts:2,clean:true},{style:'knight-gatling',duration:1050,contact:645,marks:12,retained:true,shots:12,cuts:0,clean:true}]);

  const recoil=await page.evaluate(async()=>{
   const {showAttackFx,clearAttackFx,attackPresentation}=await import('/fumblez-preview/fumblez-four-unit/attack-fx.mjs');
   const board=document.querySelector('#board'),source=board.querySelector('.four-white .four-unit'),target=board.querySelector('.four-black .four-unit'),machine=source.querySelector('.four-machine');
   showAttackFx(board,attackPresentation({type:'attack',from:'white:0',to:'black:0',diceCount:2,attack:400,df:100},{machine:'knight',form:3}),source,target);
   const animation=machine.getAnimations().find(a=>a.id==='br-knight-fx');animation.pause();
   const position=ms=>{animation.currentTime=ms;const m=new DOMMatrix(getComputedStyle(machine).transform);return Math.hypot(m.m41,m.m42);};
   const pulses=Array.from({length:12},(_,i)=>position(i*45+8)),rests=Array.from({length:12},(_,i)=>position(i*45+44));
   const duration=animation.effect.getTiming().duration;clearAttackFx(board);
   return {pulses,rests,duration,clean:!machine.getAnimations().some(a=>a.id==='br-knight-fx')};
  });
  assert.ok(recoil.pulses.every(n=>n>1.5&&n<2.1)&&recoil.rests.every(n=>n<.1)&&recoil.duration===540&&recoil.clean,JSON.stringify(recoil));

  const pauseFx=await page.evaluate(async()=>{const {showAttackFx,clearAttackFx,attackPresentation,pauseAttackFx}=await import('/fumblez-preview/fumblez-four-unit/attack-fx.mjs');const board=document.querySelector('#board'),source=board.querySelector('.four-white .four-unit'),target=board.querySelector('.four-black .four-unit');showAttackFx(board,attackPresentation({type:'attack',from:'white:0',to:'black:0',diceCount:2,attack:400,df:100},{machine:'soldier',form:1}),source,target);const a=board.querySelector('.br-missile').getAnimations()[0];await a.ready;pauseAttackFx(board,true);await a.ready;const t=a.currentTime;await new Promise(r=>setTimeout(r,70));const stopped=a.playState==='paused'&&a.currentTime===t;pauseAttackFx(board,false);await a.ready;const running=a.playState==='running';clearAttackFx(board);return {stopped,running};});
  assert.deepEqual(pauseFx,{stopped:true,running:true});
  // Render the actual shared Web Audio SE in Chromium, independently of
  // speaker availability. Inspect the scheduled source onsets and PCM peak.
  if(viewport.width===384){
   const sounds=await page.evaluate(async()=>{
    const {createBattleSe}=await import('/fumblez-preview/fumblez-battleroyal/se.mjs');
    const result={};
    for(const cue of ['missile','missile-heavy','knight-gatling','knight-cross']){
     const offline=new OfflineAudioContext(1,48000*2,48000),onsets=[];
     class OfflineAdapter{
      get state(){return 'running';}get currentTime(){return offline.currentTime;}
      get sampleRate(){return offline.sampleRate;}get destination(){return offline.destination;}
      createGain(){return offline.createGain();}
      createBuffer(...args){return offline.createBuffer(...args);}
      createBiquadFilter(){return offline.createBiquadFilter();}
      track(n,type){const start=n.start.bind(n);n.start=(t=0,...args)=>{onsets.push({type,ms:Math.round(t*1000)});return start(t,...args);};return n;}
      createOscillator(){return this.track(offline.createOscillator(),'tone');}
      createBufferSource(){return this.track(offline.createBufferSource(),'noise');}
     }
     const se=createBattleSe({Context:OfflineAdapter});se.unlock();se.play(cue);
     const buffer=await offline.startRendering(),samples=buffer.getChannelData(0);let peak=0,square=0,clipped=0;
     for(const v of samples){peak=Math.max(peak,Math.abs(v));square+=v*v;if(Math.abs(v)>=.999)clipped++;}
     result[cue]={onsets,peak,rms:Math.sqrt(square/samples.length),clipped};
    }
    return result;
   });
   for(const [cue,sound] of Object.entries(sounds)){
    assert.ok(sound.peak>.015&&sound.peak<.999&&sound.rms>.002&&sound.clipped===0,JSON.stringify({cue,sound}));
   }
   const noise=cue=>sounds[cue].onsets.filter(n=>n.type==='noise').map(n=>n.ms);
   assert.deepEqual(noise('knight-gatling'),Array.from({length:12},(_,i)=>i*45));
   assert.deepEqual(noise('knight-cross'),[125,180,355,410]);
   for(const cue of ['missile','missile-heavy'])assert.deepEqual(noise(cue),[0,260,900,975,1050,1125,1200,1275]);
   console.log('Actual offline SE render (not a listening test):',JSON.stringify(sounds));
  }

  // Review each attack on its actual source card and an active target, with
  // no victory overlay or unrelated animations running. Freeze all effect
  // animations at the same clock, including delayed shots and exhaust.
  await page.evaluate(async()=>{
   const {mountBoard}=await import('/fumblez-preview/fumblez-four-unit/board.mjs');
   const {initialView,applyView}=await import('/fumblez-preview/fumblez-four-unit/view-state.mjs');
   const {createTeam}=await import('/fumblez-preview/fumblez-four-unit/combat.mjs');
   const {showAttackFx,clearAttackFx,attackPresentation}=await import('/fumblez-preview/fumblez-four-unit/attack-fx.mjs');
   const index=await (await fetch('/fumblez-preview/fumblez-battleroyal/asset-index.json')).json();
   const board=document.querySelector('#board'),draft=[{machine:'knight',pilot:'bull-master'},{machine:'soldier',pilot:'jake'},{machine:'guard',pilot:'gil'},{machine:'general',pilot:'oath'}];
   window.__reviewAttack=(kind,ms)=>{
    clearAttackFx(board);
    const teams={white:createTeam(draft,'white'),black:createTeam(draft,'black')};
    const slot=kind==='missile'?1:0,form=kind==='cross'?2:kind==='gatling'?3:1;
    teams.white[slot].form=form;
    const render=mountBoard(board,index,'/fumblez-preview/fumblez-battleroyal/cards/');
    let state=initialView({teams});
    state=applyView(state,{kind:'event',event:{type:'duel',attacker:'white:'+slot,defender:'black:'+slot}});render(state);
    // Complete the opening card flips before exercising the actual attack event.
    for(const n of board.querySelectorAll('.four-reveal'))for(const a of n.getAnimations())a.finish();
    const event={type:'attack',from:'white:'+slot,to:'black:'+slot,diceCount:kind==='cross'?1:2,attack:400,df:100};
    state=applyView(state,{kind:'event',event});render(state);
    for(const anim of board.getAnimations({subtree:true})){anim.pause();anim.currentTime=ms;}
    return {style:board.dataset.attackStyle,victory:!board.querySelector('.four-victory').hidden,announcement:!board.querySelector('.battle-announcement').hidden};
   };
   window.__reviewAttackEnd=()=>{clearAttackFx(board);delete window.__reviewAttack;delete window.__reviewAttackEnd;};
  });
  for(const [kind,phase,ms] of [['missile','launch',130],['missile','ignition',260],['missile','flight',450],['gatling','firing',278],['gatling','holes',850],['cross','first',195],['cross','second',425],['cross','scar',800]]){
   const stage=await page.evaluate(([kind,ms])=>window.__reviewAttack(kind,ms),[kind,ms]);
   assert.equal(stage.victory,false);assert.equal(stage.announcement,false);
   assert.equal(stage.style,kind==='missile'?'missile-paired':kind==='gatling'?'knight-gatling':'knight-cross');
   await page.waitForFunction(()=>[...document.querySelectorAll('#board img')].every(i=>i.complete&&i.naturalWidth));
   await page.screenshot({path:'/tmp/four-screens/'+kind+'-'+phase+'-'+viewport.width+'.png'});
  }
  await page.evaluate(()=>{window.__reviewAttackEnd();window.__fourReviewRestore();});




  // Exercise the actual renderer with a forced return from form III, including
  // both card assets, pause, viewport bounds, and cleanup on the next event.
  await page.evaluate(async()=>{
   const {mountBoard}=await import('/fumblez-preview/fumblez-four-unit/board.mjs');
   const {initialView,applyView}=await import('/fumblez-preview/fumblez-four-unit/view-state.mjs');
   const {createTeam}=await import('/fumblez-preview/fumblez-four-unit/combat.mjs');
   const index=await (await fetch('/fumblez-preview/fumblez-battleroyal/asset-index.json')).json();
   const draft=[{machine:'knight',pilot:'bull-master'},{machine:'knight',pilot:'inma'},{machine:'scholar',pilot:'oath'},{machine:'army',pilot:'gil'}];
   const start={teams:{white:createTeam(draft,'white'),black:createTeam(draft,'black')}};
   start.teams.white[1].form=3;
   let state=initialView(start);const board=document.querySelector('#board'),original=[...board.childNodes],render=mountBoard(board,index,'/fumblez-preview/fumblez-battleroyal/cards/');
   // Freeze before inserting the animation: asset decoding must not consume its pause test.
   board.dataset.paused='true';
   render(state);
   state=applyView(state,{kind:'event',event:{type:'duel',attacker:'white:0',defender:'black:0'}});render(state);
   // The duel is already in progress: all face-up cards must have finished opening.
   for(const n of board.querySelectorAll('.four-reveal'))for(const a of n.getAnimations())a.finish();
   state=applyView(state,{kind:'event',event:{type:'destroy',unit:'white:0'}});render(state);
   window.__formAfterDefeat=()=>{state=applyView(state,{kind:'event',event:{type:'form',unit:'white:1',form:1,reason:'transformation_lost'}});render(state);delete window.__formAfterDefeat;};
   window.__finishFormFixture=()=>{render(applyView(state,{kind:'event',event:{type:'duel',attacker:'white:1',defender:'black:1'}}));board.replaceChildren(...original);delete window.__finishFormFixture;};
  });
  const defeated=page.locator('#board .four-white .four-unit').first();
  assert.equal(await defeated.getAttribute('data-destroyed'),'true');
  assert.ok(await defeated.locator('.four-machine').getAttribute('src').then(s=>s.endsWith('/card-back.webp')));
  assert.ok(await defeated.locator('.four-pilot').getAttribute('src').then(s=>s.endsWith('/card-back.webp')));
  assert.equal(await defeated.locator('.four-defeat-front').count(),2);
  const frontSizes=await defeated.locator('.four-defeat-front').evaluateAll(nodes=>nodes.map(n=>Number.parseFloat(n.style.width)));
  assert.ok(frontSizes.every(w=>w>24),JSON.stringify(frontSizes));
  assert.ok(await page.locator('#board .four-unit:not([data-destroyed=true]) img[data-revealed=true]').evaluateAll(nodes=>nodes.length===14&&nodes.every(n=>n.getBoundingClientRect().width>=n.offsetWidth*.95)));
  await page.waitForFunction(()=>[...document.querySelectorAll('#board img')].every(i=>i.complete&&i.naturalWidth));
  await page.evaluate(()=>{for(const e of document.querySelectorAll('.four-defeat-front,.four-defeat-turn'))for(const a of e.getAnimations()){a.pause();a.currentTime=420;}});
  await page.screenshot({path:'/tmp/four-screens/defeat-sink-'+viewport.width+'.png'});
  await page.evaluate(()=>{for(const e of document.querySelectorAll('.four-defeat-front,.four-defeat-turn'))for(const a of e.getAnimations())a.finish();});
  await page.screenshot({path:'/tmp/four-screens/defeat-back-'+viewport.width+'.png'});
  await page.evaluate(()=>window.__formAfterDefeat());
  const panel=page.locator('.four-form-showcase');
  await page.waitForFunction(()=>[...document.querySelectorAll('.four-form-showcase img')].length===2&&[...document.querySelectorAll('.four-form-showcase img')].every(i=>i.complete&&i.naturalWidth));
  assert.equal(await panel.getAttribute('data-unit'),'white:1');assert.equal(await panel.getAttribute('data-lost'),'true');
  assert.match(await panel.textContent(),/変形能力喪失.*参式 → 壱式へ戻る/);
  assert.equal(await panel.locator('.four-form-prior').getAttribute('alt'),'騎・参式');
  assert.equal(await panel.locator('.four-form-next').getAttribute('alt'),'騎・壱式');
  const formPause=await panel.locator('.four-form-next').evaluate(async e=>{
   const a=e.getAnimations().find(a=>a.animationName==='four-form-next');if(!a)throw Error('missing transformation animation');
   await a.ready;const t=a.currentTime;await new Promise(r=>setTimeout(r,80));
   return {paused:getComputedStyle(e).animationPlayState==='paused'&&a.playState==='paused',stationary:a.currentTime===t};
  });
  assert.deepEqual(formPause,{paused:true,stationary:true});
  await page.locator('#board').evaluate(b=>{b.dataset.paused='false';});
  try{
   await page.waitForFunction(()=>{const e=document.querySelector('.four-form-next');return e&&getComputedStyle(e).animationPlayState==='running'&&Number(getComputedStyle(e).opacity)>.95;});
  }catch(error){
   console.error('Transformation resume diagnostics',await page.evaluate(()=>{const e=document.querySelector('.four-form-next');return {hidden:document.hidden,paused:document.querySelector('#board').dataset.paused,exists:!!e,opacity:e&&getComputedStyle(e).opacity,animations:e?.getAnimations().map(a=>({name:a.animationName,state:a.playState,time:a.currentTime,timing:a.effect?.getComputedTiming()}))};}));throw error;
  }
  const bounds=await panel.evaluate(p=>{const b=p.getBoundingClientRect(),c=p.querySelector('.four-form-cards').getBoundingClientRect(),t=p.querySelector('.four-form-title').getBoundingClientRect(),f=p.querySelector('.four-form-caption').getBoundingClientRect(),small=document.querySelector('.four-white .four-unit:nth-child(2) .four-machine').getBoundingClientRect();return {inside:t.top>=b.top-1&&f.bottom<=b.bottom+1&&c.left>=0&&c.right<=innerWidth+1&&c.top>=0&&c.bottom<=innerHeight+1,larger:c.height>small.height,board:b.height,card:c.height};});
  assert.ok(bounds.inside&&bounds.larger,JSON.stringify(bounds));
  await page.screenshot({path:'/tmp/four-screens/form-loss-'+viewport.width+'.png'});
  await page.evaluate(()=>window.__finishFormFixture());assert.equal(await panel.count(),0);
  await page.locator('#back').tap();assert.equal(await page.locator('#editor').isVisible(),true);
  await page.waitForFunction(()=>!document.querySelector('#start-streak').disabled);
  await page.evaluate(()=>{localStorage.removeItem('zaamd-web.four-unit.candidate.streak.v2');});
  await page.reload();await page.waitForFunction(()=>!document.querySelector('#start-streak').disabled);
  await page.waitForFunction(menu=>document.querySelector('audio').src===menu,menuTrack);
  await bgm.tap();await page.waitForFunction(()=>document.querySelector('audio').paused);assert.equal(await bgm.getAttribute('aria-pressed'),'false');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.locator('#start-streak').tap();
  await page.waitForFunction(()=>!document.getElementById('battle').hidden&&document.querySelector('header small')?.textContent?.startsWith('連勝モード'));
  assert.match(await page.locator('header small').textContent(),/1面/);
  await page.locator('#pause').tap();
  await page.locator('#suspend').tap();
  assert.equal(await page.locator('#editor').isVisible(),true);
  assert.equal(await page.locator('#start-streak').textContent(),'連勝を再開');
  const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('zaamd-web.four-unit.candidate.streak.v2')).pending);
  assert.ok(before&&Number.isInteger(before.seed));
  await page.reload();await page.waitForFunction(()=>!document.getElementById('start-streak').disabled);
  assert.equal(await page.locator('#start-streak').textContent(),'連勝を再開');
  await page.locator('#start-streak').tap();await page.waitForFunction(()=>!document.getElementById('battle').hidden);
  const after=await page.evaluate(()=>JSON.parse(localStorage.getItem('zaamd-web.four-unit.candidate.streak.v2')).pending);
  assert.equal(after.id,before.id);assert.equal(after.seed,before.seed);assert.ok(after.cursor>=before.cursor);

  await finishBattle();
  const canContinue=await page.locator('#pause').isEnabled();
  if(canContinue){
   assert.equal(await page.locator('#pause').textContent(),'続ける');
   assert.match(await page.locator('header small').textContent(),/1連勝/);
   assert.match(await page.locator('#streak-record').textContent(),/自己最高 1 連勝/);
  }else assert.match(await page.locator('header small').textContent(),/0連勝/);
  assert.equal(await page.locator('#back').textContent(),'終了');
  await page.locator('#back').tap();assert.equal(await page.locator('#editor').isVisible(),true);
  await page.reload();await page.waitForFunction(()=>!document.getElementById('start-streak').disabled);
  assert.match(await page.locator('#streak-record').textContent(),canContinue?/自己最高 1 連勝/:/自己最高 0 連勝/);
  // Registered candidate ranking: fixture exercises the real portrait layout
  // independently of the authoritative settlement tests.
  let rankingRequests=0;
  await context.route(origin+'/fumblez-guide-api',async route=>{
   const {game,input}=route.request().postDataJSON();assert.equal(game,'four');
   let body;
   if(input.mode==='read')body={claimed:true,run:null};
   else if(input.mode==='streak-read')body={run:null};
   else if(input.mode==='streak-ranking'){rankingRequests++;body={top:Array.from({length:10},(_,i)=>({rank:i+1,name:i===0?'長いプレイヤー名ABCDEFGHIJKLMN':'CPU'+i,icon:'guest',streak:30-i})),own:{rank:12,name:'自分の記録',icon:'guest',streak:3}};}
   else throw Error('unexpected ranking fixture request '+input.mode);
   return route.fulfill({contentType:'application/json',body:JSON.stringify(body)});
  });
  await context.route(origin+'/fumblez-preview/fumblez-four-unit/index.html',async route=>route.fulfill({contentType:'text/html',body:(await readFile(root+'/fumblez-preview/fumblez-four-unit/index.html','utf8')).replace('<html lang="ja">','<html lang="ja" data-guide-rewards="on">')}));
  await page.reload();
  await page.waitForFunction(()=>document.querySelectorAll('#four-ranking .four-rank-row').length===11);
  assert.match(await page.locator('#four-ranking-list').innerText(),/12位.*自分の記録.*3連勝/s);
  assert.match(await page.locator('#streak-record').textContent(),/自己最高 3 連勝/);
  assert.ok(await page.locator('#four-ranking').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  for(const id of ['open-shop','open-rules','open-cards','open-guide'])assert.equal(await page.locator('#'+id).isVisible(),true,id);
  assert.equal(await page.locator('#four-ranking #open-guide').count(),0);
  const beforeRefresh=rankingRequests;
  await page.locator('#four-ranking button').tap();
  await page.waitForFunction(()=>!document.querySelector('#four-ranking button').disabled);
  assert.ok(rankingRequests>beforeRefresh);
  // Guest continuation uses free cards and the real remote adapter, not a
  // registered wallet or local trial reward. This fixture isolates navigation.
  if(viewport.width===384){
   const guestToken='e'.repeat(64),guestTeam=[{machine:'king',pilot:'arkin'},{machine:'soldier',pilot:'ray'},{machine:'soldier',pilot:'jake'},{machine:'soldier',pilot:'arts'}];
   const guestCalls=[];let guestRun=null;
   await context.route(origin+'/fumblez-guide-api',async route=>{
    const {game,input}=route.request().postDataJSON();assert.equal(game,'four');guestCalls.push(input);
    let body;
    if(input.mode==='read')body={guest:true,completed:true,receipt:{pending:15,token:guestToken}};
    else if(input.mode==='streak-read')body={run:guestRun};
    else if(input.mode==='streak-start'){assert.deepEqual(input,{mode:'streak-start'});guestRun={team:guestTeam,guided:true,wins:0,stage:2,match:{id:'guest-stage-000001',seed:123,receipt:null}};body={run:guestRun};}
    else throw Error('unexpected guest fixture '+input.mode);
    return route.fulfill({contentType:'application/json',body:JSON.stringify(body)});
   });
   await page.evaluate(({team,token})=>{localStorage.clear();localStorage.setItem('zaamd.four.guide.continue.v1',JSON.stringify({team,seen:[],enabled:true,guideId:token}));localStorage.setItem('zaamd-web.four-unit.candidate.team.v1',JSON.stringify(team));},{team:guestTeam,token:guestToken});
   walletUnavailable=true;
   await page.reload();await page.waitForFunction(()=>!document.querySelector('#continue-guide').disabled&&!document.querySelector('#continue-guide').hidden);
   assert.equal(await page.locator('#four-ranking').isVisible(),false);
   await page.locator('#open-shop').tap();assert.ok(await page.locator('#shared-shop [data-purchase]').evaluateAll(bs=>bs.every(b=>b.disabled)));
   await page.locator('#shared-shop > button').tap();
   await page.locator('#continue-guide').tap();
   await page.waitForFunction(()=>!document.querySelector('#battle').hidden);
   assert.match(await page.locator('header small').textContent(),/2面/);
   await page.locator('#suspend').tap();await page.locator('#editor').waitFor({state:'visible'});
   await page.reload();await page.waitForFunction(()=>document.querySelector('#start-streak').textContent==='ガイド付きバトルを再開');
   await page.locator('#open-guide').tap();await page.locator('#guide-entry-resume').tap();
   await page.waitForFunction(()=>!document.querySelector('#battle').hidden);
   assert.match(await page.locator('header small').textContent(),/2面/);
   assert.equal(guestCalls.filter(x=>x.mode==='streak-start').length,1);
   assert.equal(guestCalls.some(x=>x.mode==='streak-ranking'),false);
   assert.equal(await page.evaluate(()=>localStorage.getItem('zaamd.guest.guide.four.v1')),guestToken);
  }
  assert.deepEqual(errors,[]);
  await context.close();
 }
}finally{await browser.close();}
