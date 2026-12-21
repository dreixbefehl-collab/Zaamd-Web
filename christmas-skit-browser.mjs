import assert from 'node:assert/strict';
import {withGoldenDayNotice} from './rear-line-home.mjs';
import {withRewardNotice} from './rear-line-presence.mjs';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
const portraitArchive='Zaamd_Christmas_Portraits_10_v2.zip';
const portraitAssets=new Map([...['knight','fighter','attendant','king','guard','scholar','general','officer'].map(n=>'portraits/'+n+'.webp'),'bull-santa.png','bull-cake.png'].map(n=>[n,execFileSync('unzip',['-p',portraitArchive,'assets/christmas/'+n],{maxBuffer:8*1024*1024})]));
import {chromium} from 'playwright-core';
import {CHRISTMAS_LINES,christmasActive,withChristmasSkit} from './christmas-skit.mjs';
assert.equal(CHRISTMAS_LINES.length,28);
assert.equal(CHRISTMAS_LINES[6][2],'bull-santa.png');
assert.equal(CHRISTMAS_LINES[10][2],'bull-cake.png');
assert.deepEqual(CHRISTMAS_LINES.filter(x=>x[2].startsWith('card:')).map(x=>x[3]),['青色ブル','橙色アーキン','赤色皇帝']);
assert.equal(christmasActive(Date.parse('2026-12-31T23:59:59+09:00')),true);
assert.equal(christmasActive(Date.parse('2027-01-01T00:00:00+09:00')),false);
const bannerFixture='<html><head></head><body><header><h1>HOME</h1></header></body></html>';
for(const [day,name] of [[21,'ファンブルズ'],[22,'ツァームド']]){const html=withGoldenDayNotice(bannerFixture,Date.parse('2026-12-'+day+'T12:00:00+09:00'));assert.ok(html.includes('<header><button id="goldenDayNotice"'));assert.ok(html.includes(name+'の日！'));assert.ok(html.includes('プレイヤー登録後は'+name+'をワンプレイすると</span><span id="goldenDayAmount">5チップ貰える！</span><span id="goldenDayRecommend"'+(day===22?'':' hidden')+'>オススメはミッションだよ！</span><span id="goldenDayInvite">君もプレイしよう！</span>'));}
assert.equal(withGoldenDayNotice(bannerFixture,Date.parse('2027-01-01T00:00:00+09:00')),bannerFixture);
const home=withChristmasSkit(await readFile('index.html','utf8'),'home',{active:true});
assert.match(home,/id="latestNews"[^>]*data-christmas-open/);
assert.doesNotMatch(await readFile('friend-worker.js','utf8'),/withRegistrationSupportNotice/,'No pre-skit registration gift banner on any Worker page');
const source='<!doctype html><html><head><base href="https://dreixbefehl-collab.github.io/Zaamd-Web/"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><header><!-- LATEST_NEWS_START --><a id="latestNews">old</a><!-- LATEST_NEWS_END --></header><nav aria-label="公開予定のコンテンツ">MENU</nav><dialog id="characterGuide">guide</dialog><audio id="bgm"></audio><script>document.getElementById("characterGuide").showModal()</script></body></html>';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
try{
 for(const viewport of [{width:320,height:568},{width:360,height:640},{width:384,height:640},{width:853,height:384}]){const testPage=await browser.newPage({viewport});try{for(const day of [21,22]){await testPage.setContent(withGoldenDayNotice(bannerFixture.replace('<head>','<head><meta name="viewport" content="width=device-width, initial-scale=1">'),Date.parse('2026-12-'+day+'T12:00:00+09:00')));await testPage.locator('#goldenDayNotice').click();assert.equal(await testPage.locator('#goldenDayRecommend').isVisible(),day===22);for(const selector of ['#goldenDayAmount','#goldenDayInvite',...(day===22?['#goldenDayRecommend']:[])]){const measure=await testPage.locator(selector).evaluate(el=>{const range=document.createRange();range.selectNodeContents(el);const rects=Array.from(range.getClientRects()),box=el.getBoundingClientRect();return {lines:rects.length,fits:rects.every(r=>r.left>=box.left-1&&r.right<=box.right+1)}});assert.equal(measure.lines,1,JSON.stringify({viewport,day,measure}));assert.ok(measure.fits,JSON.stringify({viewport,day,measure}));}}}finally{await testPage.close()}}
 // A seasonal reward must remain readable until the recipient explicitly dismisses it.
 for(const viewport of [{width:320,height:568},{width:360,height:640},{width:384,height:640},{width:853,height:384}]){
  const p=await browser.newPage({viewport,hasTouch:true,isMobile:true});try{
   await p.setContent(withRewardNotice('<html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><dialog id="rewardHost">Modal</dialog></body></html>'));
   for(const modal of [false,true]){
    await p.evaluate(modal=>{if(modal)document.querySelector('#rewardHost').showModal();window.dispatchEvent(new CustomEvent('zaamd-golden-reward',{detail:5}))},modal);
    const notice=p.getByRole('button',{name:/GOLDEN TIME.*5 CHIP 獲得！.*タップして閉じる/});
    await notice.waitFor();assert.equal(await notice.evaluate(el=>el.parentElement.tagName),modal?'DIALOG':'BODY');
    const bounds=await notice.boundingBox();assert.ok(bounds.x>=0&&bounds.y>=0&&bounds.x+bounds.width<=viewport.width+1&&bounds.y+bounds.height<=viewport.height+1);
    if(viewport.width===320&&!modal){await p.waitForTimeout(5200);assert.ok(await notice.isVisible(),'Reward must outlive the former 4.8s timeout')}
    await notice.tap();assert.equal(await notice.count(),0);if(modal)assert.equal(await p.locator('#rewardHost').evaluate(el=>el.open),true);
   }
  }finally{await p.close()}
 }
 // Transparent characters retain the original large presentation; nothing extends outside the stage.
 for(const viewport of [{width:320,height:568},{width:360,height:640},{width:384,height:640},{width:853,height:384}]){
  const p=await browser.newPage({viewport});try{
   await p.route('**/*',r=>r.abort());await p.setContent(withChristmasSkit('<html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body></body></html>','news',{active:true}));
   await p.evaluate(()=>document.querySelector('#christmasSkit').showModal());
   for(const label of ['', '青色ブル']){
    await p.locator('#christmasCardName').evaluate((el,label)=>el.textContent=label,label);
    const m=await p.evaluate(()=>{const a=document.querySelector('#christmasPortraitArea').getBoundingClientRect(),i=document.querySelector('#christmasPortrait').getBoundingClientRect();return {area:a.width,w:i.width,h:i.height,inside:i.top>=a.top-1&&i.bottom<=a.bottom+1}});
    assert.ok(m.w>=m.area*.95&&m.w<=m.area&&m.inside,JSON.stringify({viewport,label,m}));
   }
  }finally{await p.close()}
 }
 const context=await browser.newContext({viewport:{width:360,height:640},isMobile:true});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 let signed=false,claimed=false,claims=0,archive=false,claimFailures=0,goldenNext=false;
 await page.addInitScript(()=>{Object.defineProperty(HTMLMediaElement.prototype,'play',{value:function(){this.dataset.played='1';return Promise.resolve()}});Object.defineProperty(HTMLMediaElement.prototype,'pause',{value:function(){this.dataset.played='0'}});});
 const route=async r=>{const p=new URL(r.request().url()).pathname;const asset=p.split('/assets/christmas/')[1];if(portraitAssets.has(asset))return r.fulfill({contentType:asset.endsWith('.webp')?'image/webp':'image/png',body:portraitAssets.get(asset)});if(/^cards\/(bull-master|arkin-master|emperor-master)\.webp$/.test(asset||'')){const body=execFileSync('unzip',['-p','fumblez-battleroyal/battleroyal-cards.zip','pilots/'+asset.split('/')[1].replace('.webp','.jpg')]);assert.equal(body.subarray(0,4).toString(),'RIFF');assert.equal(body.subarray(8,12).toString(),'WEBP');return r.fulfill({contentType:'image/webp',body})}if(asset==='room.png')return r.fulfill({contentType:'image/png',body:await readFile('assets/christmas/room.png')});if(p==='/rear-home')return r.fulfill({contentType:'text/html; charset=utf-8',body:withChristmasSkit(withRewardNotice(source),'home',{active:!archive,now:Date.parse(archive?'2027-01-01T00:00:00+09:00':'2026-12-21T12:00:00+09:00')})});if(p==='/rear-info/news.html')return r.fulfill({contentType:'text/html; charset=utf-8',body:withChristmasSkit('<html><head></head><body><div aria-label="公式ニュース一覧"></div></body></html>','news',{active:!archive,now:Date.parse(archive?'2027-01-01T00:00:00+09:00':'2026-12-21T12:00:00+09:00')})});if(p==='/account-api/profile'&&new URL(r.request().url()).origin==='https://christmas.invalid'){const reward=goldenNext;goldenNext=false;return r.fulfill(signed?{json:{progressOwner:'test-account',...(reward?{goldenReward:5}:{})}}:{status:401,json:{error:'invalid_credential'}});}if(p==='/account-api/christmasComplete'){assert.equal(new URL(r.request().url()).origin,'https://christmas.invalid');if(claimFailures){claimFailures--;return r.fulfill({status:503,json:{error:'unavailable'}})}claims++;const reward=signed&&!claimed?50:0;if(reward)claimed=true;return r.fulfill(signed?{json:{christmasReward:reward}}:{status:401,json:{error:'invalid_credential'}})}if(p==='/battleroyal/asset-index.json')return r.fulfill({json:{paths:{}}});return r.abort()};
 await page.route('**/*',route);
 const goto=async()=>{await page.goto('https://christmas.invalid/rear-home');assert.equal(await page.locator('#christmasNotice').evaluate(x=>x.open),false);await page.evaluate(()=>{document.getElementById('characterGuide').close();window.dispatchEvent(new Event('zaamd-character-guide-close'))})};
 await goto();await page.locator('#christmasNotice').waitFor();assert.equal(await page.locator('#christmasNotice h2').textContent(),'ゲームのキャラクターたちからお知らせです！');assert.doesNotMatch(await page.locator('#christmasNotice').innerText(),/CHIP|チップ|15|30|45|50/);assert.doesNotMatch(await page.locator('#latestNews').innerText(),/CHIP|チップ|15|30|45|50/);await page.locator('#christmasNoticeLater').click();assert.equal(await page.locator('#christmasNotice').evaluate(x=>x.open),false);
 await goto();await page.locator('#christmasNotice').waitFor();await page.locator('#christmasNoticeOpen').click();
 assert.ok(await page.locator('#christmasStage').evaluate(el=>el.classList.contains('christmas-intro')));assert.equal(await page.locator('#christmasPortrait').isVisible(),false);assert.equal(await page.locator('#christmasSpeech').isVisible(),false);await page.waitForTimeout(1000);assert.equal(await page.locator('#christmasPortrait').isVisible(),false);await page.locator('#christmasNext').waitFor({state:'visible'});assert.equal(await page.locator('#christmasText').textContent(),'……。');assert.ok(await page.locator('#christmasPrev').isDisabled());
 await page.waitForFunction(()=>document.querySelector('#christmasAudio').src.includes('Silent%20Christmas.mp3'));
 await page.evaluate(()=>document.querySelector('#christmasAudio').dispatchEvent(new Event('ended')));assert.match(await page.locator('#christmasAudio').getAttribute('src'),/Christmas2\.mp3/);
 for(let i=0;i<10;i++)await page.locator('#christmasNext').click();
 assert.match(await page.locator('#christmasPortrait').getAttribute('src'),/bull-cake\.png/);
 await page.locator('#christmasPrev').click();assert.equal(await page.locator('#christmasSpeaker').textContent(),'レイ');
 await page.locator('#christmasLater').click();assert.equal(claims,0);
 await goto();await page.locator('#christmasNotice').waitFor();await page.locator('#christmasNoticeOpen').click();
 for(let i=0;i<CHRISTMAS_LINES.length;i++){
  const portrait=CHRISTMAS_LINES[i][2];if(portrait.startsWith('card:')){await page.waitForFunction(id=>{const img=document.querySelector('#christmasPortrait');return new URL(img.src).pathname.endsWith('/christmas/cards/'+id+'.webp')&&img.complete&&img.naturalWidth>0&&img.naturalHeight>0},portrait.slice(5));}else{await page.locator('#christmasNext').waitFor({state:'visible'});const asset=portrait.endsWith('.png')?portrait:'portraits/'+portrait+'.webp';await page.waitForFunction(p=>{const img=document.querySelector('#christmasPortrait');return new URL(img.src).pathname.endsWith('/christmas/'+p)&&img.complete&&img.naturalWidth===1536&&img.naturalHeight===1536},asset);}
  await page.locator('#christmasNext').click();
 }
 await page.locator('#christmasSkit').waitFor({state:'hidden'});assert.equal(claims,1);await goto();await page.waitForFunction(()=>localStorage.getItem('zaamd-web.christmas-2026.watched.transparent-v2')==='1');assert.equal(await page.locator('#christmasNotice').evaluate(x=>x.open),false);
 signed=true;goldenNext=true;await goto();const goldenNotice=page.locator('.rear-golden-notice');await goldenNotice.waitFor();assert.equal(await page.locator('#christmasNotice').evaluate(x=>x.open),false);await goldenNotice.click();await page.locator('#christmasNotice').waitFor();await page.evaluate(()=>window.dispatchEvent(new CustomEvent('zaamd-golden-reward',{detail:5})));await goldenNotice.waitFor();assert.equal(await page.locator('#christmasNotice').evaluate(x=>x.open),false);await goldenNotice.click();await page.locator('#christmasNotice').waitFor();await page.evaluate(()=>{localStorage.setItem('zaamd-web.christmas-2026.notified.test-account','1');localStorage.setItem('zaamd-web.christmas-2026.watched.account.test-account','1');localStorage.setItem('zaamd-web.christmas-2026.watched','1')});await page.locator('#christmasNotice').waitFor();await page.locator('#christmasNoticeLater').click();await goto();await page.locator('#christmasNotice').waitFor();await page.locator('#christmasNoticeOpen').click();await page.locator('#christmasLater').click();await goto();await page.locator('#christmasNotice').waitFor();await page.locator('#christmasNoticeOpen').click();
 for(let i=0;i<CHRISTMAS_LINES.length;i++)await page.locator('#christmasNext').click();
 await page.locator('#christmasReward').waitFor();await page.locator('#christmasRewardOk').click();assert.equal(claims,2);assert.equal(await page.evaluate(()=>localStorage.getItem('zaamd-web.christmas-2026.watched.transparent-v2.account.test-account')),'1');await goto();assert.equal(await page.locator('#christmasNotice').evaluate(x=>x.open),false);await page.locator('#latestNews').click();for(let i=0;i<CHRISTMAS_LINES.length;i++)await page.locator('#christmasNext').click();await page.locator('#christmasSkit').waitFor({state:'hidden'});assert.equal(claims,3);
 claimFailures=2;await goto();await page.locator('#latestNews').click();for(let i=0;i<CHRISTMAS_LINES.length;i++)await page.locator('#christmasNext').click();await page.getByRole('button',{name:'報酬を再試行'}).waitFor();await page.locator('#christmasNext').click();await page.getByRole('button',{name:'報酬を再試行'}).waitFor();await page.locator('#christmasExit').click();await page.locator('#christmasSkit').waitFor({state:'hidden'});assert.equal(claims,3);
 await page.goto('https://christmas.invalid/rear-info/news.html');await page.locator('#news-christmas summary').click();await page.locator('[data-christmas-open]').click();assert.equal(await page.locator('#christmasSpeaker').textContent(),'ブル');
 await page.locator('#christmasLater').click();archive=true;await goto();assert.equal(await page.locator('#christmasNotice').evaluate(x=>x.open),false);await page.goto('https://christmas.invalid/rear-info/news.html');await page.locator('#news-christmas summary').click();await page.locator('[data-christmas-open]').click();for(let i=0;i<CHRISTMAS_LINES.length;i++)await page.locator('#christmasNext').click();assert.equal(await page.locator('#christmasText').textContent(),'クリスマスは終了しました。');assert.equal(await page.locator('#christmasSpeaker').textContent(),'');assert.equal(await page.locator('#christmasCount').textContent(),'29 / 29');await page.locator('#christmasPrev').click();assert.equal(await page.locator('#christmasText').textContent(),CHRISTMAS_LINES.at(-1)[1]);await page.locator('#christmasNext').click();await page.locator('#christmasNext').click();await page.locator('#christmasSkit').waitFor({state:'hidden'});assert.equal(claims,3);assert.equal(await page.locator('#christmasReward').isVisible(),false);
 assert.deepEqual(errors,[]);console.log('Christmas skit: mobile navigation, notices, exact portraits, playlist, later, NEWS and mock one-time reward verified');
}finally{await browser.close()}
