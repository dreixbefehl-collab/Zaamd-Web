import {withScreenSettings} from './screen-settings.mjs';
import {watchPage} from './rear-line-watch-page.mjs';
import {withRearMusic,soundCatalog} from './rear-line-music.mjs';
import {fumblezSound} from './fumblez-release-content.mjs';
import {withHomeMenuGuide,homeMenuSteps,withPlayerHubGuide,playerHubSteps,PLAYER_HUB_GUIDE_KEY} from './rear-line-menu-guide.mjs';
import {accountPageWithBackground} from './player-page.mjs';
import {withMenuGuide} from './menu-guide.mjs';
import {arenaHomeLink} from './arena-lobby.mjs';
import {playerCommunityPage} from './community-page.mjs';
import {testPage} from './friend-test-page.mjs';
import {withMissionBgm,BGM_KEY} from './shared-bgm.mjs';
import {withCompactLearning} from './compact-learning-layout.mjs';
import {rearMissionPage,rearHomePage} from './rear-line-home.mjs';
import {withMissionGrowth} from './mission-growth-client.mjs';
import {withMission05LearningV2} from './mission05-learning-v2-client.mjs';
import {withMissionLevelSelect} from './mission-level-select-client.mjs';
import {withCharacterGuide} from './rear-line-character-guide.mjs';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {withPresence} from './rear-line-presence.mjs';
import {rearLinePreviewPage} from './rear-line-preview.mjs';
const p={name:'Zar1.',icon:'guest',comment:'あいつには借りがある。',wins:12,losses:3,net:9,title:'Sechs Lichtsäulen',online:true,status:'waiting'};
const q={name:'<script> & "テスト"',icon:'guest',comment:'<b>こんにちは</b>',wins:1,losses:2,net:-1,title:null,online:false,status:'offline'};
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:384,height:800},isMobile:true,hasTouch:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>r.abort());
 await page.setContent(rearLinePreviewPage([p,q]),{waitUntil:'domcontentloaded'});

 assert.equal(await page.locator('#onlineRoster .roster-comment').textContent(),p.comment);
 await page.evaluate(p=>window.dispatchEvent(new CustomEvent('zaamd-rear-roster',{detail:[p]})),{...p,rosterComment:'リアライン開設！！'});
 assert.equal(await page.locator('#onlineRoster .roster-comment').textContent(),'リアライン開設！！');
 await page.evaluate(players=>window.dispatchEvent(new CustomEvent('zaamd-rear-roster',{detail:players})),[p,q]);
 assert.equal(await page.locator('#onlineRoster .roster-comment').isVisible(),true);
 assert.equal(await page.locator('#profileDialog').evaluate(el=>el.open),false);
 assert.equal(await page.locator('#offlineRoster .roster-comment').textContent(),q.comment);
 assert.equal(await page.locator('#offlineRoster .roster-comment b').count(),0);
 assert.equal(await page.locator('#onlineRoster .profile-open').evaluate(el=>getComputedStyle(el).flexDirection),'row');
 const longQuote='長い一言コメントでも最後まで読めるようにする。'.repeat(4);
 await page.evaluate(p=>window.dispatchEvent(new CustomEvent('zaamd-rear-roster',{detail:[p]})),{...p,comment:longQuote});
 assert.equal(await page.locator('#onlineRoster .roster-comment').textContent(),longQuote);
 assert.ok(await page.locator('#onlineRoster .roster-comment').evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1));
 await page.evaluate(players=>window.dispatchEvent(new CustomEvent('zaamd-rear-roster',{detail:players})),[p,q]);
 await page.getByRole('button',{name:p.name+'のプロフィール',exact:true}).click();
 assert.equal(await page.locator('#profileDialog').evaluate(el=>el.open),true);
 assert.equal(await page.locator('#profileName').textContent(),p.name);
 assert.equal(await page.locator('#profileWins').textContent(),'12');
 assert.equal(await page.locator('#profileNet').textContent(),'+9');
 assert.equal(await page.locator('#profileTitle').isVisible(),true);
 await page.getByRole('button',{name:'閉じる',exact:true}).click();
 await page.getByRole('button',{name:q.name+'のプロフィール',exact:true}).click();
 assert.equal(await page.locator('#profileComment').textContent(),q.comment);
 assert.equal(await page.locator('#profileComment b').count(),0);
 assert.equal(await page.locator('#profileTitle').isVisible(),false);
 await page.evaluate(p=>window.dispatchEvent(new CustomEvent('zaamd-rear-roster',{detail:[p]})),{...q,online:true,status:'cpu'});
 assert.equal(await page.locator('#profileStatus').textContent(),'CPU戦中');
 assert.equal(await page.locator('#onlineRoster button').count(),1);
 assert.equal(await page.locator('#onlineRoster .roster-comment').textContent(),q.comment);
 assert.equal(await page.locator('#onlineRoster .roster-comment b').count(),0);
 await page.getByRole('button',{name:'閉じる',exact:true}).click();
 await page.getByRole('button',{name:q.name+'のプロフィール',exact:true}).click();
 assert.equal(await page.locator('#profileDialog').evaluate(el=>el.open),true);
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent('zaamd-rear-roster',{detail:[]})));
 assert.equal(await page.locator('#profileDialog').evaluate(el=>el.open),false);
 await page.unroute('**/*');
 await page.route('**/*',r=>r.abort());
 // A rendered page without a real origin is tested by serving it from a local mock.
 assert.ok(!accountPageWithBackground(false).includes('id="profileBackgroundShop"'));
 assert.ok(accountPageWithBackground(true).includes('href="/rear-line#background-shop"'));
 let writes=0,shop={chips:23,background:'default',ownedBackgrounds:[],ready:false,previewProfile:p,catalog:[{id:'default',name:'標準',price:0},...['wasteland','hangar','palace','moonflowers','crystal','aurora','teddy','hotspring'].map(id=>({id,name:id,price:30})),{id:'vault',name:'黄金の金庫',price:150}]};
 await page.route('https://rear-line.invalid/**',async r=>{const u=new URL(r.request().url());if(u.pathname==='/rear-background'){const {action,id}=r.request().postDataJSON();if(action!=='read')writes++;if(action==='exchange'&&id==='vault')shop={...shop,chips:30,ownedBackgrounds:['vault']};if(action==='equip'&&id==='vault')shop={...shop,background:id};return r.fulfill({json:shop})}return r.fulfill({contentType:'text/html',body:rearLinePreviewPage([p,q])})});
 await page.goto('https://rear-line.invalid/rear-line#background-shop',{waitUntil:'domcontentloaded'});
 assert.equal(await page.locator('#backgroundShopDialog').evaluate(el=>el.open),true);
 assert.equal(writes,0);
 await page.locator('#backgroundGrid button').first().waitFor();
 assert.match(await page.locator('#backgroundBalance').textContent(),/23 CHIP/);
 assert.equal(await page.locator('[data-background-id="vault"]').isDisabled(),true);
 assert.match(await page.locator('#backgroundStatus').textContent(),/準備中/);
 await page.locator('#backgroundShopClose').click();
 assert.equal(await page.locator('#backgroundShopDialog').evaluate(el=>el.open),false);
 shop={...shop,ready:true};
 await page.getByRole('button',{name:'プロフィール背景',exact:true}).click();
 const vault=page.locator('[data-background-id="vault"]');
 await vault.locator('img').waitFor();
 assert.match(await vault.locator('img').getAttribute('src'),/profile-backgrounds\/vault\.webp$/);
 assert.equal(await vault.isDisabled(),true);
 const grid=page.locator('#backgroundGrid'),close=page.locator('#backgroundShopClose');
 assert.equal(await grid.evaluate(el=>el.scrollHeight>el.clientHeight),true);
 const closeBefore=await close.boundingBox();
 await grid.evaluate(el=>el.scrollTop=el.scrollHeight);
 const closeAfter=await close.boundingBox();
 assert.ok(Math.abs(closeBefore.y-closeAfter.y)<2);
 await page.getByRole('button',{name:'黄金の金庫を試着',exact:true}).click();
 const trial=page.locator('#backgroundTrialDialog');
 assert.equal(await trial.evaluate(el=>el.open),true);
 assert.equal(await trial.locator('#trialName').textContent(),p.name);
 assert.equal(await trial.locator('#trialComment').textContent(),p.comment);
 assert.equal(await trial.locator('#trialWins').textContent(),'12');
 assert.match(await trial.locator('.profile-card').evaluate(el=>el.style.backgroundImage),/vault\.webp/);
 const backgroundLayout=el=>{const c=getComputedStyle(el),r=el.getBoundingClientRect();return {ratio:r.width/r.height,size:c.backgroundSize,repeat:c.backgroundRepeat}};
 const trialLayout=await trial.locator('.profile-card').evaluate(backgroundLayout);
 assert.ok(Math.abs(trialLayout.ratio-9/16)<0.02);assert.match(trialLayout.size,/cover/);assert.match(trialLayout.repeat,/no-repeat/);
 const fullQA=Array.from({length:5},(_,i)=>({question:'質問 '+(i+1),answer:'回答 '+(i+1)+'　平和に暮らす'}));
 const cardContainsAll=el=>{const qa=el.querySelector('.profile-qa'),likes=el.querySelector('p[id$="Likes"]'),r=el.getBoundingClientRect(),last=qa?.lastElementChild?.getBoundingClientRect();return !!likes&&!!last&&qa.children.length===5&&last.bottom<=r.bottom&&last.right<=r.right&&el.scrollWidth<=el.clientWidth+1};
 await page.evaluate(detail=>window.dispatchEvent(new CustomEvent('zaamd-background-trial',{detail})),{name:'黄金の金庫',profile:{...p,background:'vault',qa:fullQA}});
 assert.ok(await trial.locator('.profile-card').evaluate(cardContainsAll));
 assert.equal(await trial.locator('#trialQA > div').count(),5);
 await trial.locator('#trialQA > div').last().scrollIntoViewIfNeeded();
 assert.equal(await trial.locator('#trialQA > div').last().isVisible(),true);
 await page.locator('#backgroundTrialClose').click();
 assert.equal(await page.locator('#backgroundShopDialog').evaluate(el=>el.open),true);
 assert.equal(writes,0);assert.equal(shop.chips,23);assert.equal(shop.background,'default');
 assert.match(await page.locator('#backgroundBalance').textContent(),/23 CHIP/);
 await close.click();
 shop={...shop,chips:180};
 await page.getByRole('button',{name:'プロフィール背景',exact:true}).click();
 await page.getByText('所持チップ：180 CHIP').waitFor();
 page.once('dialog',d=>d.accept());
 await vault.click();
 await page.getByText('所持チップ：30 CHIP').waitFor();
 await vault.click();
 await vault.getByText('装備中').waitFor();
 await page.locator('#backgroundShopClose').click();
 await page.evaluate(p=>window.dispatchEvent(new CustomEvent('zaamd-rear-roster',{detail:[p]})),{...p,background:'vault'});
 await page.getByRole('button',{name:p.name+'のプロフィール',exact:true}).click();
 assert.match(await page.locator('#profileDialog .profile-card').evaluate(el=>el.style.backgroundImage),/vault\.webp/);
 const equippedLayout=await page.locator('#profileDialog .profile-card').evaluate(backgroundLayout);
 assert.ok(Math.abs(equippedLayout.ratio-9/16)<0.02);assert.equal(equippedLayout.size,trialLayout.size);assert.equal(equippedLayout.repeat,trialLayout.repeat);
 await page.evaluate(p=>window.dispatchEvent(new CustomEvent('zaamd-rear-roster',{detail:[p]})),{...p,background:'vault',qa:fullQA});
 assert.ok(await page.locator('#profileDialog .profile-card').evaluate(cardContainsAll));
 assert.equal(await page.locator('#profileQA > div').count(),5);
 await page.locator('#profileQA > div').last().scrollIntoViewIfNeeded();
 await page.locator('#profileClose').click();
 let qaState={catalog:[{id:'dream',label:'将来の夢',answers:['英雄','皇帝','金持ち','平和に暮らす','旅人','隠居','赤ちゃん'],prices:[0,0,0,0,0,5,10]}],selected:[],max:5,chips:23,owned:[],qa:[]},qaWrites=0;
 await page.route('https://rear-line.invalid/rear-qa',async r=>{const b=r.request().postDataJSON();if(b.action==='save'){qaWrites++;const cost=b.selected.reduce((sum,a)=>sum+(qaState.owned.includes(a.question+':'+a.answer)?0:qaState.catalog[0].prices[a.answer]),0);assert.equal(b.maxCost,cost);qaState={...qaState,chips:qaState.chips-cost,selected:b.selected,owned:[...new Set([...qaState.owned,...b.selected.filter(a=>qaState.catalog[0].prices[a.answer]>0).map(a=>a.question+':'+a.answer)])],qa:b.selected.map(a=>({question:'将来の夢',answer:qaState.catalog[0].answers[a.answer]}))}}return r.fulfill({json:{...qaState,roster:b.action==='save'?[{...p,qa:qaState.qa}]:undefined}})});
 await page.locator('#qaEditorOpen').click();
 await page.locator('#qaChoices select').waitFor();
 await page.locator('#qaChoices select').selectOption('6');
 assert.match(await page.locator('#qaCost').textContent(),/10 CHIP/);
 page.once('dialog',d=>d.dismiss());await page.locator('#qaSave').click();
 assert.equal(qaWrites,0);
 page.once('dialog',d=>d.accept());await page.locator('#qaSave').click();
 await page.getByText('保存しました。',{exact:true}).waitFor();
 assert.equal(qaState.chips,13);assert.match(await page.locator('#qaWallet').textContent(),/13 CHIP/);
 assert.match(await page.locator('#qaCost').textContent(),/0 CHIP/);
 page.once('dialog',d=>d.accept());await page.locator('#qaSave').click();
 await page.getByText('保存しました。',{exact:true}).waitFor();
 assert.equal(qaState.chips,13);
 await page.locator('#qaClose').click();
 await page.getByRole('button',{name:p.name+'のプロフィール',exact:true}).click();
 assert.match(await page.locator('#profileQA').textContent(),/将来の夢赤ちゃん/);
 await page.locator('#profileClose').click();
 const otherLike={...q,likeTarget:'b'.repeat(64),canLike:true,likes:2};
 await page.evaluate(players=>window.dispatchEvent(new CustomEvent('zaamd-rear-roster',{detail:players})),[{...p,canLike:false,likes:0},otherLike]);
 let likeWrites=0;
 await page.route('https://rear-line.invalid/rear-likes',async r=>{const b=r.request().postDataJSON();if(b.action==='send'){likeWrites++;assert.equal(b.target,otherLike.likeTarget);assert.match(b.requestId,/^[a-f0-9-]{36}$/);return r.fulfill({json:{ok:true,roster:[p,{...otherLike,likes:2+likeWrites}]}})}return r.fulfill({json:{ok:true}})});
 await page.getByRole('button',{name:q.name+'のプロフィール',exact:true}).click();
 await page.locator('#profileLike').click();
 await page.getByText('いいねを送りました！',{exact:true}).waitFor();
 assert.equal(likeWrites,1);assert.match(await page.locator('#profileLikes').textContent(),/3/);
 await page.locator('#profileLike').click();await page.getByText('いいねを送りました！',{exact:true}).waitFor();assert.equal(likeWrites,2);
 await page.evaluate(players=>window.dispatchEvent(new CustomEvent('zaamd-rear-roster',{detail:players})),[p,{...otherLike,online:true,status:'pvp',canLike:true}]);
 assert.equal(await page.locator('#profileLike').evaluate(el=>el.hidden),false);
 assert.equal(await page.locator('#profileLike').isEnabled(),true);
 await page.locator('#profileClose').click();
 assert.equal(await page.locator('#rearChatList').count(),0);
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent('zaamd-rear-chat',{detail:{messages:[{id:'demo',mine:false,text:'other'}]}})));
 assert.equal(await page.locator('#chatClear').isVisible(),false);
 await page.route('https://rear-line.invalid/rear-chat',async r=>{const b=r.request().postDataJSON();return r.fulfill({json:{messages:b.action==='delete'?[]:[{id:'demo2',mine:true,text:b.text}],roster:[{...p,rosterComment:b.action==='delete'?p.comment:b.text}]}})});
 await page.locator('#chatInput').fill('対戦しよう！');
 await page.locator('#chatSend').click();
 await page.getByText('設定しました。',{exact:true}).waitFor();
 assert.equal(await page.locator('#onlineRoster .roster-comment').textContent(),'対戦しよう！');
 await page.locator('#chatInput').fill('次の対戦募集');
 await page.locator('#chatSend').click();
 await page.waitForFunction(()=>document.querySelector('#onlineRoster .roster-comment')?.textContent==='次の対戦募集');
 await page.locator('#chatClear').click();
 await page.getByText('解除しました。',{exact:true}).waitFor();
 assert.equal(await page.locator('#onlineRoster .roster-comment').textContent(),p.comment);
 const favProfile={...q,likeTarget:'c'.repeat(64),canFavorite:true,favorite:false,online:false,status:'offline'};
 await page.evaluate(players=>window.dispatchEvent(new CustomEvent('zaamd-rear-roster',{detail:players})),[p,favProfile]);
 let favoriteWrites=0;
 await page.route('https://rear-line.invalid/rear-favorites',async r=>{const b=r.request().postDataJSON();favoriteWrites++;assert.equal(b.target,favProfile.likeTarget);assert.equal(b.enabled,favoriteWrites===1);return r.fulfill({json:{ok:true,favorite:b.enabled,roster:[p,{...favProfile,favorite:b.enabled}]}})});
 await page.getByRole('button',{name:q.name+'のプロフィール',exact:true}).click();
 assert.equal(await page.locator('#profileFavorite').getAttribute('aria-pressed'),'false');
 await page.locator('#profileFavorite').click();
 await page.getByText('お気に入りに追加しました。',{exact:true}).waitFor();
 assert.equal(await page.locator('#profileFavorite').getAttribute('aria-pressed'),'true');
 assert.match(await page.locator('#offlineRoster').textContent(),/★/);
 await page.locator('#profileFavorite').click();
 await page.getByText('お気に入りを解除しました。',{exact:true}).waitFor();
 assert.equal(await page.locator('#profileFavorite').getAttribute('aria-pressed'),'false');
 await page.locator('#profileClose').click();
 const home=await readFile(new URL('./index.html',import.meta.url),'utf8');
 assert.ok(home.indexOf('id="playerHub"')<home.indexOf('id="rearLineHome"')&&home.indexOf('id="rearLineHome"')<home.indexOf('<nav aria-label="公開予定のコンテンツ">'));
 assert.match(home,/id="rearLineHome" hidden/);
 const guestList=Array.from({length:36},(_,i)=>({...q,name:'名無しの騎士',guest:true,online:i<18,status:i<18?'waiting':'offline',likeTarget:i.toString(16).padStart(64,'0'),canLike:true}));
 await page.setContent(rearLinePreviewPage([p,...guestList],{guest:true,embedded:true}));
 assert.equal(await page.locator('#backgroundShopOpen').isVisible(),false);
 assert.equal(await page.locator('#qaEditorOpen').isVisible(),false);
 assert.equal(await page.locator('#rearGuestNotice').isVisible(),true);
 const scroller=page.locator('#rearRosterScroll');
 assert.ok(await scroller.evaluate(el=>el.scrollHeight>el.clientHeight&&el.clientHeight<=220));
 await scroller.evaluate(el=>el.scrollTop=150);
 await page.evaluate(players=>window.dispatchEvent(new CustomEvent('zaamd-rear-roster',{detail:players})),[p,...guestList]);
 assert.equal(await scroller.evaluate(el=>el.scrollTop),150);
 await page.locator('#onlineRoster .profile-open').nth(1).click();
 assert.equal(await page.locator('#profileDialog .record').isVisible(),false);
 await page.locator('#profileClose').click();
 await page.route('https://rear-line.invalid/notification-test',r=>r.fulfill({contentType:'text/html',body:withPresence('<!doctype html><html><head><meta charset="utf-8"></head><body>CPU</body></html>')}));
 let acks=0;
 await page.route('https://rear-line.invalid/rear-likes',r=>{acks++;assert.equal(r.request().postDataJSON().action,'ack');return r.fulfill({json:{ok:true}})});
 await page.route('https://rear-line.invalid/rear-presence',r=>r.fulfill({json:{ok:true}}));
 await page.goto('https://rear-line.invalid/notification-test');
 const batch={id:'test-batch',items:[{name:'<b>騎士</b>',count:2,chips:1},{name:'騎士2',count:1,chips:0},{name:'騎士3',count:1,chips:0},{name:'騎士4',count:1,chips:0}],omittedCount:25,totalChips:5};
 await page.evaluate(batch=>window.dispatchEvent(new CustomEvent('zaamd-rear-likes',{detail:batch})),batch);
 await page.locator('.rear-like-notice').waitFor();
 assert.match(await page.locator('.rear-like-notice').textContent(),/<b>騎士<\/b>さんからいいねをもらいました！ ×2/);
 assert.equal(await page.locator('.rear-like-notice b').count(),0);
 assert.equal(await page.locator('.rear-like-spark').count(),24);
 assert.match(await page.locator('.rear-like-notice').textContent(),/\+ 5 CHIP/);
 assert.equal(await page.locator('.rear-like-more').textContent(),'ほか25件のいいね');
 await page.waitForFunction(()=>!!sessionStorage.getItem('rear-like-notice:test-batch'));
 await page.evaluate(batch=>window.dispatchEvent(new CustomEvent('zaamd-rear-likes',{detail:batch})),batch);
 assert.equal(await page.locator('.rear-like-notice').count(),1);
 await page.waitForFunction(()=>document.querySelectorAll('.rear-like-notice').length===1);
 assert.ok(acks>=1);
 // Embedded REAR LINE sends one notification to its own same-origin home.
 const noticeOrigin='https://rear-notice.invalid';
 let embeddedAcks=0;
 await page.route(noticeOrigin+'/**',r=>{
  const path=new URL(r.request().url()).pathname;
  if(path==='/rear-home')return r.fulfill({contentType:'text/html',body:withPresence('<!doctype html><html><head><meta charset="utf-8"></head><body><header><iframe id="rearLineHomeFrame" src="/rear-line"></iframe></header></body></html>',true)});
  if(path==='/rear-line')return r.fulfill({contentType:'text/html',body:withPresence('<!doctype html><html><head><meta charset="utf-8"></head><body>REAR LINE</body></html>',true)});
  if(path==='/rear-likes'){embeddedAcks++;assert.equal(r.request().postDataJSON().id,'embedded-batch');return r.fulfill({json:{ok:true}})}
  return r.fulfill({json:{ok:true}});
 });
 await page.goto(noticeOrigin+'/rear-home');
 const frame=page.frameLocator('#rearLineHomeFrame');
 await frame.locator('body').waitFor();
 await page.waitForFunction(()=>window.zaamdRearNoticeReady===true&&document.getElementById('rearLineHomeFrame').contentWindow.zaamdRearNoticeReady===true);
 const embeddedAck=page.waitForResponse(r=>r.url()===noticeOrigin+'/rear-likes');
 await frame.locator('body').evaluate((_,batch)=>window.dispatchEvent(new CustomEvent('zaamd-rear-likes',{detail:batch})),{...batch,id:'embedded-batch'});
 await page.locator('.rear-like-notice').waitFor();
 assert.equal(await page.locator('.rear-like-spark').count(),24);
 assert.equal(await frame.locator('.rear-like-notice').count(),0);
 await page.waitForFunction(()=>sessionStorage.getItem('rear-like-notice:embedded-batch')==='1');
 await embeddedAck;
 assert.equal(embeddedAcks,1);
 // One actual daily-limit response suppresses further manual and automatic requests.
 let limitedCalls=0;
 await page.route('https://rear-line.invalid/pause-test',r=>r.fulfill({contentType:'text/html',body:rearLinePreviewPage([{...p,canLike:false},{...q,likeTarget:'b'.repeat(64),canLike:true}])}));
 await page.route('https://rear-line.invalid/rear-chat',r=>r.fulfill({json:{messages:[]}}));
 await page.route('https://rear-line.invalid/rear-likes',r=>{limitedCalls++;return r.fulfill({status:429,json:{error:'rear_daily_limit',resetAt:Date.now()+60000}})});
 await page.goto('https://rear-line.invalid/pause-test');
 await page.getByRole('button',{name:q.name+'のプロフィール',exact:true}).click();
 await page.locator('#profileLike').click();
 await page.locator('#profileLikeStatus').getByText('通信保護のため一時休止中です。',{exact:true}).waitFor();
 await page.locator('#profileLike').click();
 await page.waitForFunction(()=>!document.getElementById('profileLike').disabled);
 assert.equal(limitedCalls,1);
 assert.ok(await page.locator('#rear-limit-notice').count());
 // Soft-budget throttling must survive state changes, forced login refresh and tab resume.
 const throttleOrigin='https://rear-throttle.invalid';
 const throttlePage=await browser.newPage({viewport:{width:384,height:800},isMobile:true,hasTouch:true});
 try{
  await throttlePage.addInitScript(()=>{window.testNow=Date.now();Date.now=()=>window.testNow});
  let pulses=[];
  await throttlePage.route(throttleOrigin+'/**',r=>{
   if(new URL(r.request().url()).pathname==='/rear-presence'){
    pulses.push(r.request().postDataJSON().status);
    return r.fulfill({json:{pollMs:120000,roster:[]}});
   }
   return r.fulfill({contentType:'text/html',body:withPresence('<!doctype html><html><head></head><body><script>let game=null,session=null,paired=false;window.testPulses=0;window.addEventListener("zaamd-rear-roster",()=>window.testPulses++);window.beginMatch=()=>{game={battle:{}}};</script></body></html>',true)});
  });
  await throttlePage.goto(throttleOrigin+'/test');
  await throttlePage.waitForFunction(()=>window.testPulses===1);
  assert.deepEqual(pulses,['away']);
  await throttlePage.evaluate(()=>{
   window.testNow+=30000;window.beginMatch();
   document.dispatchEvent(new Event('pointerdown'));
   window.dispatchEvent(new Event('zaamd-player-authenticated'));
   document.dispatchEvent(new Event('visibilitychange'));
  });
  await throttlePage.waitForTimeout(250);
  assert.deepEqual(pulses,['away']);
  await throttlePage.evaluate(()=>{
   window.testNow+=90001;
   document.dispatchEvent(new Event('pointerdown'));
  });
  await throttlePage.waitForFunction(()=>window.testPulses===2);
  assert.deepEqual(pulses,['away','pvp']);
 }finally{await throttlePage.close()}
 // First visit, replay, completion and guest/member guide differences.
 const guideOrigin='https://guide-test.invalid';
 await page.route(guideOrigin+'/**',r=>r.fulfill({contentType:'text/html',body:rearLinePreviewPage([p,q],{guest:true,embedded:true,guide:true})}));
 await page.route(guideOrigin+'/rear-chat',r=>r.fulfill({json:{messages:[]}}));
 await page.goto(guideOrigin+'/rear-line');
 await page.locator('#rearGuide').waitFor();
 assert.match(await page.locator('#rearGuideStep').textContent(),/1 \/ 7/);
 assert.match(await page.locator('#rearGuideTitle').textContent(),/ようこそ/);
 assert.equal(await page.locator('#rearGuide').getAttribute('data-arrow'),'up');
 assert.equal(await page.locator('#rearLineWelcome').evaluate(el=>el.nextElementSibling.id),'rearGuide');
 await page.locator('#rearGuideNext').click();
 assert.equal(await page.locator('#rearGuide').getAttribute('data-arrow'),'down');
 assert.equal(await page.locator('#rearGuide').evaluate(el=>el.nextElementSibling.id),'rearRosterScroll');
 assert.equal(await page.locator('#rearRosterScroll').evaluate(el=>el.classList.contains('rear-guide-focus')),true);
 await page.locator('#rearGuideNext').click();
 await page.locator('#rearGuideNext').click();
 assert.match(await page.locator('#rearGuideTitle').textContent(),/お気に入り/);
 await page.locator('#rearGuideNext').click();
 assert.match(await page.locator('#rearGuideText').textContent(),/チップは発生しません/);
 await page.locator('#rearGuideNext').click();
 assert.match(await page.locator('#rearGuideTitle').textContent(),/挑戦/);
 await page.locator('#rearGuideNext').click();
 assert.equal(await page.locator('#rearChat').evaluate(el=>el.classList.contains('rear-guide-focus')),true);
 assert.equal(await page.locator('#rearGuide').evaluate(el=>el.nextElementSibling.id),'rearChat');
 assert.ok(await page.locator('#rearGuide').evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&el.scrollWidth<=el.clientWidth+1}));
 await page.locator('#rearGuidePrev').click();
 assert.equal(await page.locator('#rearGuide').evaluate(el=>el.nextElementSibling.id),'rearRosterScroll');
 await page.locator('#rearGuideNext').click();
 await page.locator('#rearGuideNext').click();
 assert.equal(await page.locator('#rearGuide').isVisible(),false);
 assert.equal(await page.locator('.rear-guide-focus').count(),0);
 await page.reload();
 assert.equal(await page.locator('#rearGuide').isVisible(),false);
 await page.locator('#rearGuideOpen').click();
 assert.equal(await page.locator('#rearGuide').isVisible(),true);
 await page.locator('#rearGuideSkip').click();
 assert.equal(await page.locator('#rearGuide').isVisible(),false);
 await page.unroute(guideOrigin+'/**');
 await page.route(guideOrigin+'/**',r=>r.fulfill({contentType:'text/html',body:rearLinePreviewPage([p,q],{guest:false,embedded:true,guide:true})}));
 await page.route(guideOrigin+'/rear-chat',r=>r.fulfill({json:{messages:[]}}));
 await page.reload();
 assert.equal(await page.locator('#rearGuide').isVisible(),false);
 await page.locator('#rearGuideOpen').click();
 assert.match(await page.locator('#rearGuideStep').textContent(),/1 \/ 9/);
 for(let i=0;i<7;i++)await page.locator('#rearGuideNext').click();
 assert.match(await page.locator('#rearGuideTitle').textContent(),/プロフィールを彩ろう/);
 assert.equal(await page.locator('#rearGuide').evaluate(el=>el.nextElementSibling.id),'backgroundShopOpen');
 await page.locator('#rearGuideNext').click();
 assert.equal(await page.locator('#rearGuide').evaluate(el=>el.nextElementSibling.id),'qaEditorOpen');
 await page.locator('#rearGuideNext').click();
 assert.equal(await page.locator('#rearGuide').isVisible(),false);
 // Invitation UI: all network is mocked; ordinary FRIEND and ONLINE sessions stay separate.
 const inviteOrigin='https://challenge-ui.invalid',inviteId='a'.repeat(8)+'-1111-4222-8333-'+'b'.repeat(12);
 const targetProfile={...q,name:'名無しの騎士',guest:true,online:true,status:'waiting',canLike:true,likeTarget:'c'.repeat(64)};
 const offer={id:inviteId,name:'名無しの騎士',role:'sender',state:'pending',expiresAt:Date.now()+180000};
 let inviteCalls=[];
 await page.route(inviteOrigin+'/**',async r=>{
  const u=new URL(r.request().url());
  if(u.pathname==='/rear-challenge'){
   const b=r.request().postDataJSON();inviteCalls.push(b);
   if(b.action==='send')return r.fulfill({json:{challenges:[offer]}});
   if(b.action==='cancel'||b.action==='decline')return r.fulfill({json:{challenges:[]}});
   if(b.action==='accept')return r.fulfill({json:{challenges:[{...offer,role:'recipient',state:'accepted'}]}});
   if(b.action==='enter')return r.fulfill({json:{session:{code:'123456',seat:'guest',token:'d'.repeat(64)}}});
  }
  if(u.pathname==='/test')return r.fulfill({contentType:'text/html',body:'<!doctype html><p>接続先</p>'});
  return r.fulfill({contentType:'text/html',body:rearLinePreviewPage([{...p,canLike:false},targetProfile],{guest:true})});
 });
 await page.goto(inviteOrigin+'/rear-line');
 await page.evaluate(()=>{sessionStorage.setItem('zaamd-friend-session','friend-keep');sessionStorage.setItem('zaamd-online-session','online-keep')});
 await page.getByRole('button',{name:p.name+'のプロフィール',exact:true}).click();
 assert.equal(await page.locator('#profileChallenge').isVisible(),false);
 await page.locator('#profileClose').click();
 await page.getByRole('button',{name:targetProfile.name+'のプロフィール',exact:true}).click();
 await page.locator('#profileChallenge').click();
 await page.getByText('対戦を申し込みました！',{exact:true}).waitFor();
 assert.deepEqual(inviteCalls[0],{action:'send',target:targetProfile.likeTarget});
 await page.getByRole('button',{name:'取り消す',exact:true}).click();
 await page.waitForFunction(()=>document.getElementById('rearChallengePanel').hidden);
 const incoming={...offer,role:'recipient'};
 await page.evaluate(v=>window.dispatchEvent(new CustomEvent('zaamd-rear-challenges',{detail:[v]})),incoming);
 await page.getByRole('button',{name:'拒否する',exact:true}).click();
 await page.waitForFunction(()=>document.getElementById('rearChallengePanel').hidden);
 await page.evaluate(v=>window.dispatchEvent(new CustomEvent('zaamd-rear-challenges',{detail:[v]})),incoming);
 await page.getByRole('button',{name:'承諾する',exact:true}).click();
 await page.getByRole('button',{name:'対戦へ進む',exact:true}).click();
 await page.waitForURL(inviteOrigin+'/test?challenge=1&rear=1');
 assert.deepEqual(await page.evaluate(()=>JSON.parse(sessionStorage.getItem('zaamd-rear-battle-session'))),{code:'123456',seat:'guest',token:'d'.repeat(64)});
 assert.equal(await page.evaluate(()=>sessionStorage.getItem('zaamd-friend-session')),'friend-keep');
 assert.equal(await page.evaluate(()=>sessionStorage.getItem('zaamd-online-session')),'online-keep');
 assert.deepEqual(inviteCalls.map(x=>x.action),['send','cancel','decline','accept','enter']);
 // Music uses the actual homepage controller and SOUND catalogue, without media traffic.
 const musicOrigin='https://music-test.invalid',homeAudio=await readFile('index.html','utf8'),rawSound=await readFile('sound.html','utf8'),soundHtml=fumblezSound(rawSound,false),catalog=soundCatalog(soundHtml);
 const releasedCatalog=soundCatalog(fumblezSound(rawSound,true));
 assert.equal(releasedCatalog.length,22);
 assert.deepEqual(releasedCatalog.slice(0,18),catalog);
 assert.equal(releasedCatalog.filter(t=>JSON.stringify(t).includes('Fumblez')).length,4);
 assert.equal(catalog.length,18);
 const audioStart=homeAudio.indexOf("const audio=document.getElementById('bgm')"),audioEnd=homeAudio.indexOf('const units=',audioStart);
 assert.ok(audioStart>=0&&audioEnd>audioStart);
 const fixture='<html><head></head><body><button id="bgmToggle"></button><button id="lcBGM"></button><audio id="bgm" preload="none"></audio><div id="trMusicName"></div><div id="lcMusicName"></div><iframe id="rearLineHomeFrame"></iframe><script>'+homeAudio.slice(audioStart,audioEnd)+'const units=[];window.testScene=musicSwitch;</script></body></html>';
 const musicHtml=withRearMusic(fixture,soundHtml);
 const missionSource=await readFile('mission.html','utf8');
 const missionAudioStart=missionSource.indexOf("const audio=document.getElementById('bgm'),btn=document.getElementById('bgmToggle');");
 const missionAudioTail="audio.addEventListener('pause',musicLabel);";
 const missionAudioEnd=missionSource.indexOf(missionAudioTail,missionAudioStart)+missionAudioTail.length;
 assert.ok(missionAudioStart>=0&&missionAudioEnd>missionAudioStart);
 // Exercise the actual mission controller without the unrelated gated story, board assets or SE.
 const missionHtml=withMissionBgm('<html><head></head><body><button id="bgmToggle"></button><audio id="bgm" preload="none"></audio><div id="trMusicName"></div><div id="lcMusicName"></div><script>'+missionSource.slice(missionAudioStart,missionAudioEnd)+"musicSwitch('battle');</script></body></html>");
 assert.ok(withMissionBgm(missionSource).includes('missionBgmApply'));
 for(const file of ['mission02.html','mission03.html','mission04.html','mission05.html','mission06.html','mission07.html','mission08.html','mission08win.html']){const html=withMissionBgm(await readFile(file,'utf8'));assert.ok(html.includes('missionBgmApply'));assert.ok(!html.includes('musicEnabled=true;setup()'));}
 const musicContext=await browser.newContext({viewport:{width:384,height:800},isMobile:true,hasTouch:true});
 try{
  await musicContext.addInitScript(()=>{let paused=true;Object.defineProperty(HTMLMediaElement.prototype,'paused',{get(){return paused}});HTMLMediaElement.prototype.play=function(){paused=false;this.dispatchEvent(new Event('play'));return Promise.resolve()};HTMLMediaElement.prototype.pause=function(){paused=true;this.dispatchEvent(new Event('pause'))};HTMLMediaElement.prototype.load=function(){}});
  const mp=await musicContext.newPage(),musicErrors=[];mp.on('pageerror',e=>musicErrors.push(e.message));
  await mp.route('**/*',r=>{const u=new URL(r.request().url());if(r.request().resourceType()==='document'&&u.origin===musicOrigin){const body=u.pathname==='/community'?playerCommunityPage:u.pathname==='/test'?testPage:u.pathname==='/mission'?missionHtml:musicHtml;return r.fulfill({contentType:'text/html; charset=utf-8',body})}return r.abort()});
  await mp.goto(musicOrigin+'/rear-home');
  assert.equal(await mp.locator('#rearMusicTrack option').count(),18);
  assert.equal(await mp.locator('#rearMusicPlay').getAttribute('aria-pressed'),'true');
   assert.equal(await mp.locator('#bgm').evaluate(el=>el.paused),false);
   await mp.locator('#rearMusicPlay').click();
   assert.equal(await mp.locator('#rearMusicPlay').getAttribute('aria-pressed'),'false');
  const select=mp.locator('#rearMusicTrack'),mode=mp.locator('#rearMusicMode'),audio=mp.locator('#bgm');
  assert.equal(await audio.evaluate(el=>el.volume),.45);
  for(const i of [14,15,16,17]){await select.selectOption(String(i));assert.match(await audio.getAttribute('src'),/novel-bgm\//);assert.equal(await audio.evaluate(el=>el.paused),true)}
  await select.selectOption('9');
  assert.match(await audio.getAttribute('src'),/STREET%20FLOWER2.mp3/);
  assert.equal(await audio.evaluate(el=>el.paused),true);
  await mp.locator('#rearMusicPlay').click();
  assert.equal(await audio.evaluate(el=>el.paused),false);
  assert.match(await mp.locator('#rearMusicState').textContent(),/STREET FLOWER/);
  await mp.evaluate(()=>{let hidden=false;Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden});window.testVisibility=v=>{hidden=v;document.dispatchEvent(new Event('visibilitychange'))};});
  const retained=await audio.getAttribute('src');
  await mp.evaluate(()=>window.testVisibility(true));assert.equal(await audio.evaluate(el=>el.paused),true);
  assert.equal(await mp.evaluate(k=>localStorage.getItem(k),BGM_KEY),'on');
  await mp.evaluate(()=>window.testVisibility(false));assert.equal(await audio.evaluate(el=>el.paused),false);
  assert.equal(await audio.getAttribute('src'),retained);
  await mp.evaluate(()=>window.dispatchEvent(new Event('pagehide')));assert.equal(await audio.evaluate(el=>el.paused),true);
  await mp.evaluate(()=>window.dispatchEvent(new Event('pageshow')));assert.equal(await audio.evaluate(el=>el.paused),false);
  await mp.locator('#rearMusicPlay').click();await mp.evaluate(()=>{window.testVisibility(true);window.testVisibility(false)});assert.equal(await audio.evaluate(el=>el.paused),true);
  await mp.locator('#rearMusicPlay').click();
  await mode.selectOption('all');
  assert.equal(await audio.evaluate(el=>el.loop),false);
  await audio.dispatchEvent('ended');
  assert.equal(await select.inputValue(),'10');
  assert.match(await audio.getAttribute('src'),/community-bgm\/community-01.mp3/);
  await mp.locator('#rearMusicPrev').click();
  assert.equal(await select.inputValue(),'9');
  await mode.selectOption('shuffle');
  await mp.locator('#rearMusicNext').click();
  assert.notEqual(await select.inputValue(),'9');
  await mp.locator('#rearMusicPrev').click();
  assert.equal(await select.inputValue(),'9');
  await mode.selectOption('repeat');
  assert.equal(await audio.evaluate(el=>el.loop),true);
  await mp.evaluate(()=>window.testScene('battle'));assert.equal(await audio.evaluate(el=>el.volume),.45);
  assert.equal(await audio.evaluate(el=>el.loop),false);
  assert.ok(!(await audio.getAttribute('src')).includes('STREET'));
  assert.equal(await mp.locator('audio').count(),1);
  await mp.evaluate(()=>window.testScene('menu'));assert.equal(await audio.evaluate(el=>el.volume),.45);
  assert.match(await audio.getAttribute('src'),/STREET%20FLOWER2.mp3/);
  assert.equal(await audio.evaluate(el=>el.loop),true);
  await mp.locator('#rearMusicPlay').click();
  assert.equal(await audio.evaluate(el=>el.paused),true);
  await mp.reload();
  assert.equal(await select.inputValue(),'9');
  assert.equal(await mode.inputValue(),'repeat');
  assert.equal(await audio.evaluate(el=>el.paused),true);
  // Cross-page preference, including a cached homepage and a complete community/battle page.
  assert.equal(await mp.evaluate(k=>localStorage.getItem(k),BGM_KEY),'off');
  await mp.goto(musicOrigin+'/community');assert.equal(await mp.locator('audio').first().evaluate(el=>el.volume),.45);assert.equal(await mp.locator('#bgmToggle').getAttribute('aria-pressed'),'false');await mp.locator('#bgmToggle').click();assert.equal(await mp.locator('#bgmToggle').getAttribute('aria-pressed'),'true');
  await mp.goto(musicOrigin+'/test');assert.equal(await mp.locator('#music').evaluate(el=>el.volume),.45);assert.equal(await mp.locator('#musicToggle').getAttribute('aria-pressed'),'true');await mp.locator('#musicToggle').click();assert.equal(await mp.evaluate(k=>localStorage.getItem(k),BGM_KEY),'off');
  await mp.goto(musicOrigin+'/mission');assert.equal(await mp.locator('#bgm').evaluate(el=>el.volume),.45);assert.equal(await mp.locator('#bgmToggle').getAttribute('aria-pressed'),'false');await mp.locator('#bgmToggle').click();assert.equal(await mp.evaluate(k=>localStorage.getItem(k),BGM_KEY),'on');
  await mp.goto(musicOrigin+'/rear-home');assert.equal(await mp.locator('#bgmToggle').getAttribute('aria-pressed'),'true');assert.equal(await mp.locator('#rearMusicTrack').inputValue(),'9');
  await mp.locator('#bgmToggle').click();await mp.goto(musicOrigin+'/community');assert.equal(await mp.locator('#bgmToggle').getAttribute('aria-pressed'),'false');await mp.reload();assert.equal(await mp.locator('#bgmToggle').getAttribute('aria-pressed'),'false');
  assert.deepEqual(musicErrors,[]);
 }finally{await musicContext.close()}


 // Do not stop at rendered markup: exercise the actual composed story controller on every route.
 const storyOrigin='https://mission-story.invalid',storyContext=await browser.newContext({viewport:{width:384,height:711},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 try{
  await storyContext.addInitScript(()=>{for(const id of ['training','mission01','mission02','mission03','mission04','mission05','mission06','mission07','mission07win','mission07loss'])localStorage.setItem('zaamd-web.progress.v1.'+id,'1');localStorage.setItem('zaamd-web.menu-guide.v1.mission','1');localStorage.setItem('zaamd-web.bgm.v1','off')});
  const sp=await storyContext.newPage(),storyErrors=[];sp.on('pageerror',e=>storyErrors.push(e.message));
  const effects=await readFile('battle-effects.js','utf8'),pages=new Map();let blockEffects=false;
  for(const file of ['mission.html','mission02.html','mission03.html','mission04.html','mission05.html','mission06.html','mission07.html','mission08.html','mission08win.html']){
   const raw=await readFile(file,'utf8'),id=file.replace('.html',''),path='/rear-mission/'+file;
   const template=id==='mission05'?withMission05LearningV2(raw):withMissionGrowth(raw,id);
   const composed=rearMissionPage(template,storyOrigin+path,true,true);
   const leveled=template===raw?composed:withMissionLevelSelect(composed,id,{rewards:true});
   pages.set(path,withScreenSettings(withPresence(withMenuGuide(id==='mission03'?withCharacterGuide(leveled,'mission03'):leveled,storyOrigin+path),true)));
  }
  await storyContext.route('**/*',r=>{const u=new URL(r.request().url());if(u.pathname.endsWith('/battle-effects.js'))return blockEffects?r.abort():r.fulfill({contentType:'application/javascript',body:effects});if(u.origin===storyOrigin&&pages.has(u.pathname))return r.fulfill({contentType:'text/html; charset=utf-8',body:pages.get(u.pathname)});if(u.origin===storyOrigin&&u.pathname==='/account-api/profile')return r.fulfill({status:401,json:{error:'unauthorized'}});return r.abort()});
  for(const blocked of [false,true]){
   blockEffects=blocked;
   for(const path of pages.keys()){
    await sp.goto(storyOrigin+path,{waitUntil:'domcontentloaded'});
    const read=sp.locator('#introRead');
    if(await read.count()){
     assert.equal(await read.evaluate(el=>typeof el.onclick),'function',path+' story click handler');
     await read.tap();await sp.locator('#missionNarration').waitFor();
     await sp.waitForFunction(()=>document.getElementById('missionNarration').textContent.trim().length>0);
    }
    await sp.locator('#missionStart').waitFor();
    await sp.waitForFunction(()=>!document.getElementById('missionStart').disabled);
    await sp.locator('#missionStart').tap();await sp.locator('#lcPage').waitFor();
    await sp.waitForFunction(()=>document.getElementById('lcBoard').children.length===35);
    assert.equal(await sp.locator('#missionIntro').isVisible(),false,path+' intro dismissed');
    assert.ok(await sp.locator('#lcBoard').isVisible(),path+' playable board visible');
    await sp.waitForFunction(()=>{const p=document.getElementById('lcPage'),b=document.getElementById('lcBoard');return p.style.getPropertyValue('--learning-board')&&b.getBoundingClientRect().width>=310});
    const missionFit=await sp.locator('#lcBoard').evaluate(el=>({width:el.getBoundingClientRect().width,viewport:innerWidth}));console.log('Mission actual battle layout',path,missionFit);
    assert.equal(await sp.locator('.compact-mission-meta #lcBack').count(),1);
    assert.equal(await sp.locator('#zaamdScreenOpen').count(),1);assert.ok(await sp.locator('#zaamdScreenOpen').isVisible());
    console.log('Mission browser start:',path,'effects blocked:',blocked);
    if(!blocked){
     const widths=await sp.evaluate(async()=>{
      const board=document.getElementById('lcBoard'),actions=document.getElementById('lcActions');
      const measure=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve({width:board.getBoundingClientRect().width,top:board.getBoundingClientRect().top,scroll:scrollY})))));
      const initial=await measure(),extra=document.createElement('div');extra.style.cssText='height:70px;flex:0 0 100%';extra.textContent='command height variation fixture';actions.append(extra);
      const expanded=await measure();extra.remove();const restored=await measure();return [initial,expanded,restored];
     });
     assert.ok(widths.every(v=>Object.keys(v).every(k=>Math.abs(v[k]-widths[0][k])<1)),JSON.stringify({path,widths}));
     console.log('MISSION board width audit',path,JSON.stringify(widths));
    }
    if(!blocked){
     for(const size of [{width:320,height:520},{width:600,height:360}]){
      await sp.setViewportSize(size);
      await sp.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))));
      const fit=await sp.evaluate(()=>{const rect=id=>document.getElementById(id).getBoundingClientRect(),b=rect('lcBoard'),a=rect('lcActions'),cell=document.getElementById('lcBoard').firstElementChild.getBoundingClientRect();return {width:b.width,left:b.left,right:b.right,boardBottom:b.bottom,actionsTop:a.top,actionsBottom:a.bottom,scrollY,scrollHeight:document.documentElement.scrollHeight,scrollWidth:document.documentElement.scrollWidth,viewport:innerWidth,height:innerHeight,cellW:cell.width,cellH:cell.height}});
      assert.ok(fit.width>=190&&fit.left>=-1&&fit.right<=fit.viewport+1&&fit.scrollWidth<=fit.viewport+1&&Math.abs(fit.cellW-fit.cellH)<2&&fit.actionsTop>=fit.boardBottom-1&&fit.actionsBottom+fit.scrollY<=fit.scrollHeight+2,JSON.stringify({path,size,...fit}));
      await sp.locator('#lcActions').scrollIntoViewIfNeeded();
      assert.ok(await sp.locator('#lcActions').evaluate(el=>{const r=el.getBoundingClientRect();return r.top>=-1&&r.bottom<=innerHeight+2}),path+' commands reachable on '+JSON.stringify(size));
      console.log('Mission short/landscape layout',path,size,fit.width);
     }
     await sp.setViewportSize({width:384,height:711});
     await sp.locator('#zaamdScreenOpen').click();
     await sp.locator('#zaamdScreenTop').evaluate(el=>{el.value='40';el.dispatchEvent(new Event('input',{bubbles:true}))});
     await sp.locator('#zaamdScreenBottom').evaluate(el=>{el.value='80';el.dispatchEvent(new Event('input',{bubbles:true}))});
     await sp.locator('#zaamdScreenDone').click();
     await sp.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))));
     const safe=await sp.evaluate(()=>{const b=document.getElementById('lcBoard').getBoundingClientRect(),a=document.getElementById('lcActions').getBoundingClientRect(),top=document.querySelector('.compact-mission-meta').getBoundingClientRect().top+scrollY;return {width:b.width,left:b.left,right:b.right,top,bottom:a.bottom+scrollY,scrollHeight:document.documentElement.scrollHeight,viewport:innerWidth,settings:JSON.parse(localStorage.getItem('zaamd-web.screen.v1'))}});
     assert.ok(safe.top>=39&&safe.width>=190&&safe.left>=-1&&safe.right<=safe.viewport+1&&safe.bottom<=safe.scrollHeight-78,JSON.stringify({path,...safe}));
     assert.deepEqual(safe.settings,{top:40,bottom:80});
     await sp.locator('#zaamdScreenOpen').click();await sp.locator('#zaamdScreenReset').click();await sp.locator('#zaamdScreenDone').click();
    }

   }
  }
  assert.deepEqual(storyErrors,[]);
 }finally{await storyContext.close()}
 // Compact learning: real mission markup/CSS and actual pilot overlay controller.
 const layoutOrigin='https://learning-layout.invalid',layoutContext=await browser.newContext({viewport:{width:384,height:711},isMobile:true,hasTouch:true});
 try{
  await layoutContext.addInitScript(()=>{try{localStorage.setItem('zaamd-web.menu-guide.v1.mission','1');localStorage.setItem('zaamd-web.menu-guide.v1.training','1')}catch{}});
  const lp=await layoutContext.newPage(),layoutErrors=[];lp.on('pageerror',e=>layoutErrors.push(e.message));
  const files=['mission.html','mission02.html','mission03.html','mission04.html','mission05.html','mission06.html','mission07.html','mission08.html','mission08win.html'];
  const layoutPages=new Map();
  const styles=html=>[...html.matchAll(/<style\b[^>]*>[\s\S]*?<\/style>/g)].map(m=>m[0]).join('');
  const section=(html,id)=>{const start=html.indexOf('<section id="'+id+'"'),end=html.indexOf('</section>',start);assert.ok(start>=0&&end>start);return html.slice(start,end+10)};
  const pieces=Array.from({length:35},()=>'<button aria-label="駒"></button>').join('');
  const commands=['格闘','射撃','合流','移動'].map(x=>'<button class="db-btn">'+x+'</button>').join('');
  for(const file of files){
   const raw=await readFile(file,'utf8'),fragment=section(raw,'lcPage').replace('<div class="mission-tools">','<p id="missionWatchNotice">◉ 観戦公開中</p><div class="mission-tools">').replace('<div id="lcBoard"></div>','<div id="lcBoard">'+pieces+'</div>').replace('<div id="lcBlack" class="lc-side"></div>','<div id="lcBlack" class="lc-side">CPU / KNIGHT</div>').replace('<div id="lcWhite" class="lc-side"></div>','<div id="lcWhite" class="lc-side">PLAYER / KING</div>').replace('<p id="lcStatus"></p>','<p id="lcStatus">MISSION 01　残り9手 ｜ あなたの手番</p>').replace('<p id="lcHint" class="mission-hint"></p>','<p id="lcHint" class="mission-hint">黒兵が巡回中</p>').replace('id="lcActions" style="display:flex;gap:8px;flex-wrap:wrap"></div>','id="lcActions" style="display:flex;gap:8px;flex-wrap:wrap">'+commands+'</div>');
   let html=withCompactLearning('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">'+styles(raw)+'</head><body class="lc-match"><main>'+fragment+'</main></body></html>','mission').replace('data-learning-layout="mission" hidden','data-learning-layout="mission"');
   layoutPages.set('/rear-mission/'+file,withMenuGuide(html,layoutOrigin+'/rear-mission/'+file));
  }
  const trainingRaw=await readFile('index.html','utf8'),trainingFragment=section(trainingRaw,'trPage').replace('<div id="trBoard"></div>','<div id="trBoard">'+pieces+'</div>').replace('<div id="trStatus"></div>','<div id="trStatus">WHITE ♛ 0 ／ BLACK ♛ 0 ｜ 1 / 35</div>').replace('<p id="trText" aria-live="polite"></p>','<p id="trText" aria-live="polite">相手の王を選べ。格闘だ。</p>').replace('<div id="trActions"></div>','<div id="trActions">'+commands+'</div>');
  const trainingHtml=withCompactLearning('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">'+styles(trainingRaw)+'</head><body><main><button id="bgmToggle">♫ BGM ON</button>'+trainingFragment+'<footer>© Z_Armed</footer></main></body></html>','training').replace('data-learning-layout="training" hidden','data-learning-layout="training"').replace('<div id="trLesson" hidden>','<div id="trLesson">').replace('<div id="trHub">','<div id="trHub" hidden>');
  layoutPages.set('/rear-home',withMenuGuide(trainingHtml,layoutOrigin+'/rear-home'));
  await layoutContext.route('**/*',r=>{const u=new URL(r.request().url());const body=layoutPages.get(u.pathname);return u.origin===layoutOrigin&&body?r.fulfill({contentType:'text/html; charset=utf-8',body}):r.abort()});
  async function verifyLayout(path,boardId,actionsId,minWidth){
   await lp.goto(layoutOrigin+path);await lp.waitForFunction(id=>document.getElementById(id).closest('[data-learning-layout]')?.style.getPropertyValue('--learning-board')||document.getElementById(id).closest('#trLesson')?.style.getPropertyValue('--learning-board'),boardId);
   const metrics=await lp.evaluate(({boardId,actionsId})=>{const b=document.getElementById(boardId).getBoundingClientRect(),a=document.getElementById(actionsId).getBoundingClientRect(),cell=document.getElementById(boardId).firstElementChild.getBoundingClientRect();return {width:b.width,top:b.top,bottom:b.bottom,actionsTop:a.top,actionsBottom:a.bottom,height:innerHeight,cellW:cell.width,cellH:cell.height,scrollWidth:document.documentElement.scrollWidth,viewportWidth:innerWidth}}, {boardId,actionsId});
   assert.ok(metrics.width>=minWidth,JSON.stringify(metrics));assert.ok(metrics.top>=0&&metrics.bottom<=metrics.actionsTop+1&&metrics.actionsBottom<=metrics.height+2,JSON.stringify(metrics));assert.ok(Math.abs(metrics.cellW-metrics.cellH)<2,JSON.stringify(metrics));assert.ok(metrics.scrollWidth<=metrics.viewportWidth+1,JSON.stringify(metrics));
  }
  for(const file of files){await verifyLayout('/rear-mission/'+file,'lcBoard','lcActions',320);assert.equal(await lp.locator('.compact-mission-meta #lcBack').count(),1);assert.equal(await lp.locator('.compact-mission-meta [data-guide="mission"]').count(),1);assert.equal(await lp.locator('.compact-mission-meta #missionWatchNotice').count(),1);}
  await lp.setViewportSize({width:360,height:740});await verifyLayout('/rear-mission/mission02.html','lcBoard','lcActions',310);
  await verifyLayout('/rear-home','trBoard','trActions',300);
  assert.equal(await lp.locator('.compact-training-tools #bgmToggle').count(),1);assert.equal(await lp.locator('.compact-training-tools #trBack').count(),1);
  await lp.evaluate(()=>document.getElementById('trLesson').hidden=true);await lp.waitForFunction(()=>document.getElementById('bgmToggle').parentElement.tagName==='MAIN');assert.equal(await lp.locator('#trPage>#trBack').count(),1);
  await lp.setViewportSize({width:360,height:640});await verifyLayout('/rear-mission/mission.html','lcBoard','lcActions',250);
  const effects=await readFile('battle-effects.js','utf8');await lp.addScriptTag({content:effects});
  await lp.evaluate(()=>{window.ZaamdPilotDialogue.setEnabled(true);void window.ZaamdPilotDialogue.run(document.getElementById('lcBoard'),{k:'fighter',side:'white'},'move',{},false,()=>true,async()=>{});});
  await lp.locator('.zaamd-pilot-dialogue').waitFor();
  const overlay=await lp.evaluate(()=>{const p=document.querySelector('.zaamd-pilot-dialogue'),r=p.getBoundingClientRect(),b=document.getElementById('lcBoard').getBoundingClientRect(),a=document.getElementById('lcActions').getBoundingClientRect();return {top:r.top,bottom:r.bottom,height:r.height,boardBottom:b.bottom,actionTop:a.top,actionBottom:a.bottom,viewport:innerHeight,visibility:getComputedStyle(p).visibility,pointer:getComputedStyle(p).pointerEvents}});
  assert.ok(overlay.height>=44&&overlay.top>=overlay.boardBottom&&overlay.bottom>overlay.actionTop&&overlay.bottom<=overlay.viewport,JSON.stringify(overlay));assert.equal(overlay.visibility,'visible');assert.equal(overlay.pointer,'none');
  await lp.evaluate(()=>window.ZaamdPilotDialogue.cancel());
  await lp.setViewportSize({width:412,height:820});await verifyLayout('/rear-mission/mission08win.html','lcBoard','lcActions',360);
  assert.deepEqual(layoutErrors,[]);
 }finally{await layoutContext.close()}
 // Real home -> TRAINING menu -> all 38 lesson steps, not just a static layout fixture.
 const trainingOrigin='https://training-play.invalid';
 const trainingSource=await readFile('index.html','utf8'),trainingSound=fumblezSound(await readFile('sound.html','utf8'),false),trainingEffects=await readFile('battle-effects.js','utf8');
 const trainingPage=withScreenSettings(withPresence(withMenuGuide(arenaHomeLink(rearHomePage(trainingSource,trainingOrigin+'/rear-home',trainingSound),trainingOrigin+'/rear-home'),trainingOrigin+'/rear-home'),true));
 const lessonMoves=[null,null,[33],[22],null,[27],[18,'格闘'],null,null,[18],null,[22],[13,'射撃'],null,null,null,[31],[22],null,[22],null,null,[22],[12,'格闘'],null,null,[12,'制圧破壊'],null,null,null,[18],[12,'格闘'],null,null,[12],[4,'格闘'],null,null];
 for(const viewport of [{width:320,height:520},{width:360,height:600},{width:393,height:740}]){
  const tc=await browser.newContext({viewport,isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  try{
   await tc.addInitScript(()=>{for(const id of ['home','training'])localStorage.setItem('zaamd-web.character-guide.v1.'+id,'1');localStorage.setItem('zaamd-web.menu-guide.v1.training','1');localStorage.setItem('zaamd-web.bgm.v1','off')});
   await tc.route('**/*',r=>{const u=new URL(r.request().url());if(u.pathname.endsWith('/battle-effects.js'))return viewport.width===320?r.abort():r.fulfill({contentType:'application/javascript',body:trainingEffects});if(u.origin===trainingOrigin&&u.pathname==='/rear-home')return r.fulfill({contentType:'text/html; charset=utf-8',body:trainingPage});if(u.origin===trainingOrigin&&u.pathname==='/rear-line')return r.fulfill({contentType:'text/html',body:'<!doctype html><html><body></body></html>'});if(u.origin===trainingOrigin&&u.pathname.startsWith('/account-api/'))return r.fulfill({status:401,json:{error:'unauthorized'}});return r.abort()});
   const tp=await tc.newPage(),errs=[];tp.on('pageerror',e=>errs.push(e.message));
   await tp.goto(trainingOrigin+'/rear-home',{waitUntil:'domcontentloaded'});await tp.locator('#trOpen').tap();await tp.locator('#trStart').tap();
   await tp.waitForFunction(()=>document.getElementById('trLesson').style.getPropertyValue('--learning-board')&&document.getElementById('trBoard').children.length===35);
   assert.equal(await tp.locator('#trLesson #zaamdScreenOpen').count(),1);
   if(viewport.width===393){await tp.locator('#zaamdScreenOpen').click();await tp.locator('#zaamdScreenBottom').focus();await tp.keyboard.press('ArrowRight');await tp.locator('#zaamdScreenDone').click();assert.equal(await tp.evaluate(()=>JSON.parse(localStorage.getItem('zaamd-web.screen.v1')).bottom),5);await tp.locator('#zaamdScreenOpen').click();await tp.locator('#zaamdScreenReset').click();await tp.locator('#zaamdScreenDone').click();}
   const trainingWidths=[],trainingTops=[];
   async function fitTraining(){
    await tp.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))));
    const m=await tp.evaluate(()=>{const mScroll=()=>scrollY,rect=id=>document.getElementById(id).getBoundingClientRect(),b=rect('trBoard'),g=rect('trText'),a=rect('trActions'),h=rect('trHint'),t=rect('trLesson'),c=document.getElementById('trBoard').firstElementChild.getBoundingClientRect();return {board:b.width,boardTop:b.top+mScroll(),top:t.top,bottom:Math.max(a.bottom,g.bottom,b.bottom,h.height?h.bottom:0),boardBottom:b.bottom,guideTop:g.top,guideBottom:g.bottom,actionsTop:a.top,viewport:visualViewport.height,scrollY,cellW:c.width,cellH:c.height}});
    trainingWidths.push(m.board);trainingTops.push(m.boardTop);
    assert.ok(m.board>=199&&m.top>=-1&&m.boardBottom<=m.guideTop+1&&m.guideBottom<=m.actionsTop+1&&m.bottom<=m.viewport+3&&m.scrollY<=1&&Math.abs(m.cellW-m.cellH)<2,JSON.stringify({viewport,...m}));
   }
   for(let i=0;i<lessonMoves.length;i++){
    await tp.waitForFunction(n=>document.getElementById('trStatus').textContent.trim().endsWith(n+' / 38')&&!document.body.classList.contains('battle-fx-busy'),i+1);
    await fitTraining();
    const move=lessonMoves[i];if(move){const target=tp.locator('#trBoard>button').nth(move[0]);assert.equal(await target.evaluate(el=>getComputedStyle(el,'::after').backgroundColor),'rgb(124, 255, 122)');assert.equal(await target.evaluate(el=>getComputedStyle(el,'::after').pointerEvents),'none');await target.tap();if(move[1]){await fitTraining();await tp.locator('#trActions').getByRole('button',{name:move[1],exact:true}).tap()}}else await tp.locator('#trActions').getByRole('button',{name:'つぎへ',exact:true}).tap();
   }
   await tp.waitForFunction(()=>document.getElementById('trText').textContent==='TRAINING CLEAR！'&&localStorage.getItem('zaamd-web.progress.v1.training')==='1');
   await fitTraining();await tp.locator('#trReset').tap();await tp.waitForFunction(()=>document.getElementById('trStatus').textContent.trim().endsWith('1 / 38'));await fitTraining();
   await tp.locator('#trBack').tap();await tp.locator('#trHub').waitFor();await tp.waitForFunction(()=>document.getElementById('bgmToggle').parentElement.tagName==='MAIN');
   await tp.locator('#trBack').tap();await tp.locator('#trOpen').waitFor();
   assert.ok(trainingWidths.every(v=>Math.abs(v-trainingWidths[0])<1),JSON.stringify({viewport,trainingWidths}));
   assert.deepEqual(errs,[]);console.log('Full TRAINING lesson and viewport fit:',viewport.width,viewport.height);console.log('TRAINING board width audit',viewport.width,viewport.height,JSON.stringify({min:Math.min(...trainingWidths),max:Math.max(...trainingWidths),distinct:[...new Set(trainingWidths)],topMin:Math.min(...trainingTops),topMax:Math.max(...trainingTops)}));
  }finally{await tc.close()}
 }
 // Watch navigation, full read-only board, and match-end handling.
 const watchOrigin='https://watch-ui.invalid',watchId='aaaaaaaa-1111-4222-8333-bbbbbbbbbbbb',watchProfile={...q,name:'観戦対象',online:true,status:'pvp',canLike:true,watchId};
 const watchCells=Array.from({length:35},()=>[]);watchCells[0]=[{k:'king',side:'black',lv:1,form:1}];watchCells[34]=[{k:'knight',side:'white',lv:2,form:2},{k:'soldier',side:'white',lv:1,form:1}];
 let watchReads=0;
 await page.route(watchOrigin+'/**',r=>{
  const path=new URL(r.request().url()).pathname;
  if(path==='/rear-watch-api'){const data=r.request().postDataJSON();assert.equal(data.id,watchId);assert.equal(data.action,'read');watchReads++;
   if(watchReads===1)return r.fulfill({json:{snapshot:{cells:watchCells,round:3,revision:4,turn:'white',score:{white:1.5,black:0},result:null},pollMs:15000}});
   return r.fulfill({status:404,json:{error:'unavailable'}});
  }
  if(path==='/rear-watch')return r.fulfill({contentType:'text/html',body:watchPage});
  return r.fulfill({contentType:'text/html',body:rearLinePreviewPage([{...p,watchId:undefined},watchProfile],{guest:true})});
 });
 await page.goto(watchOrigin+'/rear-line');
 await page.getByRole('button',{name:'観戦対象のプロフィール',exact:true}).click();
 await page.locator('#profileWatch').click();
 await page.waitForURL(watchOrigin+'/rear-watch#'+watchId);
 await page.locator('#watchBoard').waitFor();
 assert.equal(await page.locator('#watchBoard>div').count(),35);
 assert.equal(await page.locator('#watchBoard button').count(),0);
 assert.equal(await page.locator('#watchBoard .stack img').count(),2);
 assert.match(await page.locator('#whiteScore').textContent(),/1.5/);
 await page.reload();
 await page.getByText('対戦が終了したか、観戦できなくなりました。',{exact:true}).waitFor();
 assert.equal(await page.locator('#watchBoard').isVisible(),false);
 // The top menu tour uses the real menu order and never inserts a sibling between nav and INFORMATION.
 const tourOrigin='https://top-tour.invalid',rawHome=await readFile('index.html','utf8'),menu=rawHome.match(/<nav aria-label="公開予定のコンテンツ">[\s\S]*?<\/nav>/)[0];
 const baseTourHtml=withHomeMenuGuide('<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>nav{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}article{min-width:0} [hidden]{display:none!important}</style></head><body>'+menu+'<section><h2>INFORMATION</h2></section></body></html>');
 const tourHtml=arenaHomeLink(baseTourHtml,tourOrigin+'/rear-home').replace('<section><h2>INFORMATION</h2>','<section id="info"><h2>INFORMATION</h2>');
 assert.equal(homeMenuSteps.length,12);assert.equal(homeMenuSteps.at(-1)[0],'EXPECT Z ARENA');
 await page.route(tourOrigin+'/**',r=>r.fulfill({contentType:'text/html',body:new URL(r.request().url()).pathname==='/no-arena'?baseTourHtml:tourHtml}));
 await page.goto(tourOrigin+'/rear-home');
 assert.equal(await page.locator('#homeMenuGuide').isVisible(),true);
 assert.equal(await page.locator('nav').evaluate(el=>el.nextElementSibling.id),'info');
 for(let i=0;i<homeMenuSteps.length;i++){
  assert.equal(await page.locator('nav>.home-menu-guide-focus h2').textContent(),homeMenuSteps[i][0]);
  assert.match(await page.locator('#homeMenuGuideStep').textContent(),new RegExp((i+1)+' / '+homeMenuSteps.length));
  assert.ok(await page.locator('#homeMenuGuide').evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1}));
  if(i===11){assert.match(await page.locator('#homeMenuGuideText').textContent(),/EXPECTやCHIP/);assert.equal(await page.locator('#homeMenuGuideNext').textContent(),'完了');assert.equal(await page.locator('#homeMenuGuideDots span').count(),12);assert.equal(await page.locator('nav>.home-menu-guide-focus a').getAttribute('href'),tourOrigin+'/arena');}
  await page.locator('#homeMenuGuideNext').click();
 }
 assert.equal(await page.locator('#homeMenuGuide').isVisible(),false);
 await page.reload();
 assert.equal(await page.locator('#homeMenuGuide').isVisible(),false);
 await page.locator('#homeMenuGuideOpen').click();
 await page.locator('#homeMenuGuideNext').click();
 await page.locator('#homeMenuGuidePrev').click();
 assert.equal(await page.locator('nav>.home-menu-guide-focus h2').textContent(),'TRAINING');
 await page.evaluate(()=>document.querySelector('nav').hidden=true);
 await page.waitForFunction(()=>document.getElementById('homeMenuGuide').hidden);
 await page.evaluate(()=>document.querySelector('nav').hidden=false);
 assert.equal(await page.locator('#homeMenuGuide').isVisible(),false);
 await page.goto(tourOrigin+'/no-arena');await page.locator('#homeMenuGuideOpen').click();assert.match(await page.locator('#homeMenuGuideStep').textContent(),/1 \/ 11/);for(let i=0;i<10;i++)await page.locator('#homeMenuGuideNext').click();assert.match(await page.locator('#homeMenuGuideStep').textContent(),/11 \/ 11 — NOVEL/);assert.equal(await page.locator('#homeMenuGuideNext').textContent(),'完了');await page.locator('#homeMenuGuideNext').click();assert.equal(await page.locator('#homeMenuGuide').isVisible(),false);
 // Player hub guide uses real published markup and independent local state.
 const hubOrigin='https://player-hub-tour.invalid',hubMarkup=rawHome.slice(rawHome.indexOf('<div id="playerHub">'),rawHome.indexOf('<section id="rearLineHome"'));
 const hubHtml=withPlayerHubGuide('<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;padding:16px}[hidden]{display:none!important}</style></head><body><header>'+hubMarkup+'</header></body></html>');
 await page.route(hubOrigin+'/**',r=>r.fulfill({contentType:'text/html',body:hubHtml}));
 await page.goto(hubOrigin+'/rear-home');
 assert.equal(await page.locator('#playerHubGuide').isVisible(),true);
 for(let i=0;i<playerHubSteps.length;i++){
  assert.equal(await page.locator('#playerHubGuideTitle').textContent(),playerHubSteps[i][0]);
  assert.equal(await page.locator('#playerHubGuideText').textContent(),playerHubSteps[i][1]);
  assert.equal(await page.locator('#playerHubGuideStep').textContent(),(i+1)+' / 3');
  assert.equal(await page.locator('#playerHubGuide').evaluate(el=>el.nextElementSibling.classList.contains('player-hub-guide-focus')),true);
  assert.ok(await page.locator('#playerHubGuide').evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1}));
  await page.locator('#playerHubGuideNext').click();
 }
 assert.equal(await page.locator('#playerHubGuide').isVisible(),false);
 assert.equal(await page.evaluate(key=>localStorage.getItem(key),PLAYER_HUB_GUIDE_KEY),'1');
 await page.reload();assert.equal(await page.locator('#playerHubGuide').isVisible(),false);
 await page.locator('#playerHubGuideOpen').click();await page.locator('#playerHubGuideNext').click();await page.locator('#playerHubGuidePrev').click();
 assert.equal(await page.locator('#playerHubGuideTitle').textContent(),'PLAYER');
 await page.locator('#playerHubGuideSkip').click();assert.equal(await page.locator('#playerHubGuide').isVisible(),false);
 await page.reload();assert.equal(await page.locator('#playerHubGuide').isVisible(),false);
 // Menu guides appear only when their own section is opened, then stay closed on reload.
 const menuOrigin='https://menu-guide.invalid';
 const menuHtml=withMenuGuide('<!doctype html><html><head></head><body><section id="trPage" hidden><button>TOP MENU</button><h2>TRAINING</h2><div id="trLesson" hidden>盤面</div></section><section id="lcPage" hidden><button>TOP MENU</button><h2>LOCAL</h2></section></body></html>',menuOrigin+'/rear-home');
 await page.route(menuOrigin+'/**',r=>r.fulfill({contentType:'text/html',body:menuHtml}));
 await page.goto(menuOrigin+'/rear-home');
 assert.equal(await page.locator('[data-guide="training"] .menu-guide-panel').isVisible(),false);
 await page.evaluate(()=>{document.getElementById('trPage').hidden=false});
 await page.locator('[data-guide="training"] .menu-guide-panel').waitFor();
 await page.locator('[data-guide="training"] .menu-guide-close').click();
 await page.evaluate(()=>{document.getElementById('trPage').hidden=true;document.getElementById('lcPage').hidden=false});
 await page.locator('[data-guide="local"] .menu-guide-panel').waitFor();
 await page.reload();
 await page.evaluate(()=>{document.getElementById('trPage').hidden=false});
 assert.equal(await page.locator('[data-guide="training"] .menu-guide-panel').isVisible(),false);
 await page.locator('[data-guide="training"] .menu-guide-toggle').click();
 assert.equal(await page.locator('[data-guide="training"] .menu-guide-panel').isVisible(),true);
 // The guide can be reopened per page but must not take space from the battle board.
 const trainingGuide=page.locator('[data-guide="training"]');
 assert.equal(await trainingGuide.locator('.menu-guide-toggle').getAttribute('aria-expanded'),'true');
 await page.evaluate(()=>{document.getElementById('trLesson').hidden=false});
 assert.equal(await trainingGuide.isVisible(),false);
 await page.evaluate(()=>{document.getElementById('trLesson').hidden=true});
 assert.equal(await trainingGuide.isVisible(),true);
 await page.evaluate(()=>{document.getElementById('trPage').hidden=true});
 await page.waitForFunction(()=>document.querySelector('[data-guide="training"] .menu-guide-panel').hidden);
 await page.evaluate(()=>{document.getElementById('trPage').hidden=false});
 assert.equal(await trainingGuide.locator('.menu-guide-panel').isVisible(),false);
 await trainingGuide.locator('.menu-guide-toggle').click();
 assert.equal(await trainingGuide.locator('.menu-guide-panel').isVisible(),true);
 await trainingGuide.locator('.menu-guide-toggle').click();
 assert.equal(await trainingGuide.locator('.menu-guide-panel').isVisible(),false);
 await page.evaluate(()=>{document.getElementById('trPage').hidden=true;document.getElementById('lcPage').hidden=false});
 const localGuide=page.locator('[data-guide="local"]');
 await localGuide.locator('.menu-guide-toggle').click();
 assert.equal(await localGuide.locator('.menu-guide-panel').isVisible(),true);
 await page.evaluate(()=>document.body.classList.add('lc-match'));
 assert.equal(await localGuide.isVisible(),false);
 await page.evaluate(()=>document.body.classList.remove('lc-match'));
 assert.equal(await localGuide.isVisible(),true);
 // Verify real COMMUNITY rendering of registered, historical, guest and deleted posts.
 const forumOrigin='https://community-icon.invalid',threadId='1'.repeat(24);
 await page.route(forumOrigin+'/**',async r=>{
  const path=new URL(r.request().url()).pathname;
  if(path==='/community')return r.fulfill({contentType:'text/html',body:playerCommunityPage});
  if(path.endsWith('/list'))return r.fulfill({json:{threads:[{id:threadId,title:'アイコン試験',count:4,updated:0}],enabled:true}});
  if(path.endsWith('/read'))return r.fulfill({json:{enabled:true,thread:{id:threadId,title:'アイコン試験',locked:false,posts:[
   {n:1,name:'騎士A',registered:true,icon:'king',body:'投稿',at:0},
   {n:2,name:'騎士B',registered:true,body:'旧投稿',at:0},
   {n:3,name:'名無しの騎士',icon:'king',body:'ゲスト',at:0},
   {n:4,deleted:true,registered:true,icon:'king',body:'',at:0}]}}});
  if(path==='/account-api/profile')return r.fulfill({status:401,json:{error:'unauthorized'}});
  return r.fulfill({json:{enabled:true}});
 });
 await page.goto(forumOrigin+'/community');
 await page.getByRole('button',{name:/アイコン試験/}).click();
 await page.locator('#post-1 .post-avatar').waitFor();
 assert.match(await page.locator('#post-1 .post-avatar').getAttribute('src'),/\/king\.webp$/);
 assert.match(await page.locator('#post-2 .post-avatar').getAttribute('src'),/\/guest\.webp$/);
 assert.match(await page.locator('#post-3 .post-avatar').getAttribute('src'),/\/guest\.webp$/);
 assert.equal(await page.locator('#post-4 .post-avatar').count(),0);
 assert.deepEqual(errors,[]);
 console.log('REAR LINE profile mobile interaction and live refresh passed');
}finally{await browser.close()}
