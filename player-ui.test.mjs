import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {chromium} from 'playwright-core';
import {accountPageWithBackground} from './player-page.mjs';
const accountPage=accountPageWithBackground(true);
const home=await readFile('index.html','utf8');
const player={name:'アーキン',wins:3,losses:1,net:2,chips:15,ownedIcons:[],icon:'guest'};
const password='test password 123';
let signed=false,registerCalls=0;
const server=createServer((req,res)=>{
 res.setHeader('Content-Type','text/html; charset=utf-8');
 res.end(req.url==='/player'?accountPage:home);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:360,height:800},isMobile:true,deviceScaleFactor:2});
 await page.route('https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-icons/*.webp',route=>route.fulfill({contentType:'image/webp',body:execFileSync('unzip',['-p','Zaamd_Profile_Icons.zip',new URL(route.request().url()).pathname.split('/Zaamd-Web/')[1]])}));
 await page.route('https://zaamd-friend.zaamd-support.workers.dev/rear-home-ready',route=>route.fulfill({status:503,json:{ready:false},headers:{'Access-Control-Allow-Origin':'*'}}));
 await page.route('https://zaamd-friend.zaamd-support.workers.dev/account-ranking',route=>route.fulfill({json:{registeredCount:9,month:'2026-12',top:[{name:'六光柱の騎士',title:'Sechs Lichtsäulen'}],monthlyTop:Array.from({length:7},(_,i)=>({name:'騎士'+i,earned:60-i*5}))},headers:{'Access-Control-Allow-Origin':'*'}}));
 await page.route('**/account-api/*',async route=>{
  const action=route.request().url().split('/').at(-1),body=route.request().postDataJSON()||{};
  if(action==='register'){registerCalls++;assert.equal(Object.hasOwn(body,'passwordConfirm'),false);if(body.agreed===true&&body.password===password){signed=true;return route.fulfill({json:{player}})}}
  if(action==='login'&&body.name===player.name&&body.password===password){signed=true;return route.fulfill({json:{player}})}
  if(action==='exchangeIcon'&&signed&&player.chips>=15){player.chips-=15;player.ownedIcons.push(body.icon);return route.fulfill({json:{player}})}
  if(action==='updateProfile'&&signed){Object.assign(player,{icon:body.icon,quoteId:body.quoteId});return route.fulfill({json:{player}})}
  if(action==='profile'&&signed)return route.fulfill({json:{player}});
  if(action==='logout'||action==='delete'){signed=false;return route.fulfill({json:{deleted:true}})}
  return route.fulfill({status:401,json:{error:'invalid_credential'}});
 });
 await page.goto(origin+'/');await page.waitForFunction(()=>document.querySelector('#playerCount').textContent==='9');
 assert.equal(await page.locator('#playerRanking tr').count(),6);
  assert.equal(await page.locator('#rankingMonth').innerText(),'2026年12月 獲得CHIPランキング');
 assert.equal(await page.locator('#playerRanking tr').first().innerText(),'1\t騎士0\t60 CHIP');
 assert.equal(await page.locator('#sechsHolders').innerText(),'六光柱の騎士');
 assert.equal(await page.locator('#sechsPanel details').getAttribute('open'),null);
 await page.locator('#sechsPanel summary').click();assert.ok(await page.locator('#sechsPanel details p').isVisible());
 assert.ok(await page.locator('#lcOpen').isVisible());
 await page.locator('#trOpen').click();assert.equal(await page.locator('#playerHub').isVisible(),false);
 await page.locator('#trBack').click();assert.equal(await page.locator('#playerHub').isVisible(),true);
 await page.goto(origin+'/player');assert.equal(await page.locator('.home-link').count(),2);
 assert.equal(await page.locator('#profileBackgroundShop').isVisible(),false);
 await page.locator('#name').fill('アーキン');await page.locator('#password').fill(password);await page.locator('#agreement').check();
 await page.locator('#register button').click();assert.equal(registerCalls,0);assert.equal(await page.locator('#passwordConfirm').evaluate(e=>e.validity.valueMissing),true);
 await page.locator('#passwordConfirm').fill('wrong password');assert.equal(await page.locator('#passwordError').isVisible(),true);
 await page.locator('#register button').click();assert.equal(registerCalls,0);
 assert.equal(await page.locator('#password').getAttribute('type'),'password');
 await page.locator('#showRegisterPassword').check();assert.equal(await page.locator('#password').getAttribute('type'),'text');assert.equal(await page.locator('#passwordConfirm').getAttribute('type'),'text');
 await page.locator('#showRegisterPassword').uncheck();assert.equal(await page.locator('#password').getAttribute('type'),'password');assert.equal(await page.locator('#passwordConfirm').getAttribute('type'),'password');
 await page.locator('#passwordConfirm').fill(password);assert.equal(await page.locator('#passwordError').isVisible(),false);
 await page.locator('#showRegisterPassword').check();await page.locator('#register button').click();
 await page.locator('#profile').waitFor({state:'visible'});assert.equal(registerCalls,1);assert.equal(await page.locator('#chipUseGuide').evaluate(e=>e.open),true);assert.match(await page.locator('#chipUseGuide').textContent(),/君自身でサイトを散策してみよう/);assert.equal(await page.locator('#chipGuideBackground').getAttribute('href'),'/rear-line');assert.equal(await page.locator('#password').inputValue(),'');assert.equal(await page.locator('#passwordConfirm').inputValue(),'');assert.equal(await page.locator('#password').getAttribute('type'),'password');
 assert.equal(await page.locator('#net').innerText(),'+2');
 assert.equal(await page.locator('#rate').innerText(),'75%');
 assert.equal(await page.locator('#profileComment option').count(),83);
 assert.equal(await page.locator('#profileIconGrid button').count(),13);assert.equal(await page.locator('#profileIconGrid button[data-icon="king"] span').textContent(),'アーキン・バーン');assert.equal(await page.locator('#profileIconGrid button[data-icon="knight"] span').textContent(),'ブル・キル');
 await page.locator('#iconChooser summary').click();const geometry=await page.locator('#profileIconGrid').evaluate(grid=>{const b=[...grid.querySelectorAll('button')],r=b.map(x=>x.getBoundingClientRect()),g=grid.getBoundingClientRect();return {ids:b.map(x=>x.dataset.icon),center:Math.abs(r[0].left+r[0].width/2-(g.left+g.width/2)),pairs:r.slice(1).every((x,i)=>i%2===0||Math.abs(x.top-r[i].top)<1),width:Math.abs(r[0].width-r[1].width),separate:r[0].bottom<r[1].top}});assert.deepEqual(geometry.ids,['guest','king','attendant','guard','fighter','knight','scholar','general','officer','emperor','cannon','sword','shield']);assert.ok(geometry.center<1&&geometry.pairs&&geometry.width<1&&geometry.separate,JSON.stringify(geometry));await page.locator('#iconChooser summary').click();
 for(const icon of ['king','attendant','guard','fighter','knight','scholar','general','officer','emperor','cannon','sword','shield']){
  await page.locator('#iconChooser summary').click();const card=page.locator('#profileIconGrid button[data-icon="'+icon+'"]');await card.locator('img').waitFor({state:'visible'});await card.click();
  await page.waitForFunction(icon=>{const img=document.querySelector('#profileIconPreview');return img.src.endsWith('/assets/profile-icons/'+icon+'.webp')&&img.complete&&img.naturalWidth===320&&img.naturalHeight===320},icon);
 }
 await page.locator('#iconChooser summary').click();await page.locator('#profileIconGrid button[data-icon="knight"]').click();
 assert.equal(await page.locator('#chips').innerText(),'15');
 assert.equal(await page.locator('#profileBackgroundShop').isVisible(),true);
 assert.equal(await page.locator('#editProfile button[type="submit"]').isDisabled(),true);
 page.once('dialog',dialog=>dialog.accept());
 await page.locator('#exchangeIcon').click();
 await page.getByText('アイコンを交換しました。',{exact:false}).waitFor();
 assert.equal(await page.locator('#chips').innerText(),'0');
 assert.deepEqual(player.ownedIcons,['knight']);
 await page.locator('#profileComment').selectOption('王:database');
 await page.locator('#editProfile button[type="submit"]').click();
 await page.getByText('プロフィールを保存しました。',{exact:true}).waitFor();
 assert.equal(player.icon,'knight');assert.equal(player.quoteId,'王:database');
 await page.locator('#logout').click();await page.locator('#login').waitFor({state:'visible'});
 await page.locator('#loginName').fill('アーキン');await page.locator('#loginPassword').fill(password);await page.locator('#showLoginPassword').check();assert.equal(await page.locator('#loginPassword').getAttribute('type'),'text');await page.locator('#showLoginPassword').uncheck();assert.equal(await page.locator('#loginPassword').getAttribute('type'),'password');await page.locator('#showLoginPassword').check();await page.locator('#login button').click();
 await page.locator('#profile').waitFor({state:'visible'});
 assert.equal(await page.locator('#loginPassword').inputValue(),'');assert.equal(await page.locator('#loginPassword').getAttribute('type'),'password');
 await page.reload();await page.locator('#profile').waitFor({state:'visible'});
 page.once('dialog',dialog=>dialog.accept());
 await page.locator('#delete').click();await page.locator('#guest').waitFor({state:'visible'});
 assert.equal(await page.locator('#profile').isVisible(),false);
 console.log('Player mobile UI prototype tests passed (mock API only)');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
