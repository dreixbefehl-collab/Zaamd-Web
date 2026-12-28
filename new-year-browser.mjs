import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright-core';
import {withNewYearSkit,withNewYearHistory} from './new-year-skit.mjs';
import {newYearRequest} from './new-year-service.mjs';
import {issueSession} from './player-account.mjs';
import {paidPilots} from './fumblez-battleroyal/wallet.mjs';
import {NEW_YEAR_FORTUNES} from './new-year-rewards.mjs';
const root='https://dreixbefehl-collab.github.io/Zaamd-Web/';
const assets=new Map();
const add=(path,body,type)=>assets.set('/Zaamd-Web/'+path,{body,contentType:type});
add('new-year-shrine.webp',await readFile('new-year-shrine.webp'),'image/webp');
for(const file of ["New Year's Fumble.mp3","New Year's Fumble2.mp3"])add(file,await readFile(file),'audio/mpeg');
for(const id of ['knight','fighter','attendant','king','guard','scholar','general','officer']){
 const path='assets/christmas/portraits/'+id+'.webp';
 add(path,execFileSync('unzip',['-p','Zaamd_Christmas_Portraits_10_v4.zip',path],{maxBuffer:8*1024*1024}),'image/webp');
}
for(const id of paidPilots){
 const ext=['emperor-master','arkin-master','bull-master'].includes(id)?'jpg':'png';
 const data=execFileSync('unzip',['-p','fumblez-battleroyal/battleroyal-cards.zip','pilots/'+id+'.'+ext],{maxBuffer:8*1024*1024});
 add('assets/new-year/cards/'+id+'.webp',data,'image/webp');
}
for(const id of ['king','attendant','guard','fighter','knight','scholar','general','officer','emperor','cannon','sword','shield']){
 const path='assets/profile-icons/'+id+'.webp';add(path,execFileSync('unzip',['-p','Zaamd_Profile_Icons.zip',path]),'image/webp');
}
const home='<!doctype html><html lang="ja"><head><base href="https://dreixbefehl-collab.github.io/Zaamd-Web/"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><header><!-- LATEST_NEWS_START --><a id="latestNews">Christmas</a><!-- LATEST_NEWS_END --></header><audio id="bgm" src="'+root+"New%20Year%27s%20Fumble2.mp3"+'"></audio></body></html>';
const profile='<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><section id="profile"><details></details></section></body></html>';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
await mkdir('new-year-screens',{recursive:true});
try{
 for(const scenario of [{w:384,h:711,owner:true,all:false},{w:320,h:568,owner:true,all:true},{w:360,h:640,owner:false,guest:true},{w:360,h:711,owner:false,leaveFirst:true}]){
  const now=Date.parse(scenario.guest||scenario.leaveFirst?'2027-01-01T00:00:00+09:00':'2026-12-28T15:00:00+09:00'),p={id:'1'.repeat(32),name:'Zar1.',createdAt:now-40*86400000,chips:0,ownedBattleRoyalPilots:scenario.all?[...paidPilots]:[]};
  const session=scenario.guest?null:issueSession(p,now),data=new Map([['players-v2',[p]],['rear-line-preview-owner-v1',{id:p.id}]]);
  const storage={transaction:fn=>fn({get:async k=>structuredClone(data.get(k)),put:async(k,v)=>data.set(k,structuredClone(v))})};
  const page=await browser.newPage({viewport:{width:scenario.w,height:scenario.h},hasTouch:true,isMobile:true}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));let actions=[];
  await page.route('**/*',async route=>{
   const u=new URL(route.request().url()),asset=assets.get(decodeURIComponent(u.pathname));
   if(asset)return route.fulfill(asset);
   if(u.pathname==='/rear-home')return route.fulfill({contentType:'text/html; charset=utf-8',body:withNewYearSkit(home,'home',{preview:scenario.owner})});
   if(u.pathname==='/player')return route.fulfill({contentType:'text/html; charset=utf-8',headers:{'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; img-src https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-icons/ https://dreixbefehl-collab.github.io/Zaamd-Web/new-year-shrine.webp; base-uri 'none'; frame-ancestors 'none'"},body:withNewYearHistory(profile)});
   if(u.pathname==='/account-api/newYear'&&u.origin==='https://test.zaamd.invalid'){
    const input=route.request().postDataJSON();actions.push(input.mode);const result=await newYearRequest(storage,input,now,session,()=>scenario.all ? .999 : 0);
    return route.fulfill({status:result.status,contentType:'application/json',body:JSON.stringify(result.body)});
   }
   return route.abort();
  });
  await page.goto('https://test.zaamd.invalid/rear-home');
  const entrance=page.locator(scenario.owner?'#newYearEntrance':'#latestNews'),next=page.locator('#newYearNext'),text=page.locator('#newYearText'),portrait=page.locator('#newYearPortrait');
  const waitText=async copy=>{await page.waitForFunction(s=>document.getElementById('newYearText').textContent===s,copy);};
  const clickNext=async()=>{await next.click()};
  const assertFits=async()=>{const box=await page.locator('#newYearSpeech').boundingBox();assert.ok(box.x>=0&&box.y>=0&&box.x+box.width<=scenario.w+1&&box.y+box.height<=scenario.h+1,JSON.stringify({scenario,box}));};
  await page.evaluate(()=>document.getElementById('bgm').play());
  await entrance.click();await waitText('いやー、新年あけましたね！');await page.screenshot({path:'new-year-screens/character-'+scenario.w+'.png'});
  await page.waitForFunction(()=>{const a=document.getElementById('newYearAudio');return a.duration>0&&!a.paused});
  assert.equal(await page.locator('#bgm').evaluate(a=>a.paused),true);
  if(scenario.owner&&!scenario.all){await page.locator('#newYearAudio').evaluate(a=>a.dispatchEvent(new Event('ended')));await page.waitForFunction(()=>document.getElementById('newYearAudio').src.includes('Fumble2.mp3'));await page.waitForFunction(()=>{const a=document.getElementById('newYearAudio');return a.duration>0&&!a.paused&&a.currentSrc.includes('Fumble2.mp3')});}
  for(let i=0;i<5;i++){await assertFits();await page.waitForFunction(()=>{const el=document.getElementById('newYearPortrait');return !el.hidden&&el.complete&&el.naturalWidth>0});await clickNext();}
  await page.getByRole('button',{name:'お年玉を開ける',exact:true}).click();
  await waitText(scenario.guest?'名無しの騎士は\nプレイヤー登録を\nしてないので\nお年玉の\n10チップを\n貰えなかった！':'Zar1.は\nお年玉として\n10CHIP貰った！');
  for(let i=0;i<6;i++)await clickNext();
  const draw=page.getByRole('button',{name:'10チップでおみくじをひく',exact:true});
  if(scenario.guest){
   assert.equal(await draw.isDisabled(),true);await page.getByRole('button',{name:'ひかずに帰る',exact:true}).click();
   for(let i=0;i<9;i++)await clickNext();await waitText('俺は！？');await clickNext();
   assert.equal(actions.includes('gift'),false);assert.equal(actions.includes('draw'),false);
  }else if(scenario.leaveFirst){
   assert.equal(await draw.isEnabled(),true);const leave=page.getByRole('button',{name:'ひかずに帰る',exact:true});await leave.click();for(let i=0;i<9;i++)await clickNext();await waitText('俺は！？');await clickNext();
   assert.equal(data.get('players-v2')[0].chips,10);assert.equal(data.get('players-v2')[0].newYearEvents['2027'].draw,undefined);
   await entrance.click();await waitText('いやー、新年あけましたね！');for(let i=0;i<5;i++)await clickNext();
   await page.getByRole('button',{name:'お年玉を開ける',exact:true}).click();await waitText('Zar1.は\nお年玉として\n10CHIP貰った！');for(let i=0;i<6;i++)await clickNext();assert.equal(await draw.isEnabled(),true);await leave.click();for(let i=0;i<9;i++)await clickNext();await waitText('俺は！？');await clickNext();assert.equal(data.get('players-v2')[0].chips,10);assert.equal(actions.filter(a=>a==='gift').length,2);
  }else{
   await draw.click();await page.getByRole('button',{name:'お守りを開ける',exact:true}).waitFor();assert.equal(await next.isVisible(),false);
   const fortune=NEW_YEAR_FORTUNES[scenario.all?3:0];
   assert.equal(await page.locator('.newYearBody').textContent(),fortune.body);await assertFits();
   await page.evaluate(()=>document.fonts.ready);await page.locator('.newYearPoem').waitFor({state:'visible'});const metrics=await page.locator('#newYearPaper').evaluate(el=>({height:el.clientHeight,scroll:el.scrollHeight,poem:el.querySelector('p').getBoundingClientRect().height,color:getComputedStyle(el.querySelector('p')).color,font:getComputedStyle(el.querySelector('p')).fontFamily}));assert.ok(metrics.poem>60&&metrics.height>100&&metrics.color==='rgb(48, 35, 25)',JSON.stringify(metrics));console.log('paper',scenario.w,metrics);const originalPaper=await page.locator('#newYearPaper').boundingBox();await page.screenshot({path:'new-year-screens/fortune-'+scenario.w+'.png'});await page.locator('#newYearPaper').evaluate(el=>el.scrollTop=el.scrollHeight);await page.screenshot({path:'new-year-screens/fortune-bottom-'+scenario.w+'.png'});
   // Reopen without another purchase, preserving the actual paid fortune.
   await page.locator('#newYearLater').click();await entrance.click();await page.getByRole('button',{name:'お守りを開ける',exact:true}).click();
   await waitText('カード……？');await page.waitForFunction(()=>{const el=document.getElementById('newYearPortrait');return !el.hidden&&el.complete&&el.naturalWidth>0});await assertFits();
   await page.screenshot({path:'new-year-screens/reward-'+scenario.w+'.png'});
   const reward=data.get('players-v2')[0].newYearEvents['preview-2027'].reward;
   assert.equal(reward.expect,scenario.all?50:0);assert.equal(data.get('players-v2')[0].chips,0);
   assert.equal(actions.filter(a=>a==='draw').length,1);
   for(let i=0;i<6;i++)await clickNext();await waitText('俺は！？');await clickNext();
   assert.equal(await page.locator('#newYearSkit').isVisible(),false);
   await page.waitForFunction(()=>!document.getElementById('bgm').paused);
   // Once drawn and opened, the skit remains replayable, but the draw button is disabled.
   const beforeReplay=structuredClone(data.get('players-v2')[0]);
   const beforeMutations=actions.filter(a=>a==='draw'||a==='open').length;
   await entrance.click();await waitText('いやー、新年あけましたね！');
   for(let i=0;i<5;i++)await clickNext();
   await page.getByRole('button',{name:'お年玉を開ける',exact:true}).click();
   await waitText('Zar1.は\nお年玉として\n10CHIP貰った！');
   for(let i=0;i<6;i++)await clickNext();
   assert.equal(await draw.isDisabled(),true);
   const leave=page.getByRole('button',{name:'ひかずに帰る',exact:true});
   assert.equal(await leave.isEnabled(),true);await leave.click();
   await waitText('うひょー！！！激レアカード出たァ！！！！');
   for(let i=0;i<9;i++)await clickNext();await waitText('俺は！？');await clickNext();
   assert.equal(await page.locator('#newYearSkit').isVisible(),false);
   assert.equal(actions.filter(a=>a==='draw'||a==='open').length,beforeMutations);
   assert.deepEqual(data.get('players-v2')[0],beforeReplay);
   await page.goto('https://test.zaamd.invalid/player');
   const history=page.getByRole('button',{name:'今年のおみくじを開く',exact:true});const backgroundLoaded=page.waitForResponse(res=>res.url()===root+'new-year-shrine.webp'&&res.ok());await history.click();await backgroundLoaded;assert.equal(await page.locator('.newYearBody').textContent(),fortune.body);
   await page.evaluate(()=>document.fonts.ready);const historyPaper=await page.locator('#newYearHistoryPaper').boundingBox();assert.ok(Math.abs(historyPaper.width-originalPaper.width)<=1,JSON.stringify({originalPaper,historyPaper}));assert.ok(Math.abs(historyPaper.height-originalPaper.height)<=12,JSON.stringify({originalPaper,historyPaper}));const dialogBox=await page.locator('#newYearHistory').boundingBox();assert.equal(dialogBox.width,scenario.w);assert.equal(dialogBox.height,scenario.h);await page.screenshot({path:'new-year-screens/history-'+scenario.w+'.png'});await page.locator('#newYearHistoryPaper').evaluate(el=>el.scrollTop=el.scrollHeight);await page.screenshot({path:'new-year-screens/history-bottom-'+scenario.w+'.png'});await page.getByRole('button',{name:'閉じる',exact:true}).click();assert.equal(await page.locator('#newYearHistory').isVisible(),false);
  }
  assert.deepEqual(errors,[]);await page.close();
 }
}finally{await browser.close()}
console.log('New Year: real shrine/portraits/card/MP3 decode, two tracks, both branches, guest refusal, saved draw and private profile checked.');
