import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {page,playerCommunityPage} from './community-page.mjs';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 for(const [label,html] of [['legacy',page],['player',playerCommunityPage]]){
  const p=await browser.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true});
  const errors=[],requests=[];p.on('pageerror',e=>errors.push(e.message));
  const threads=[{id:'a',title:'FUMBLEZ 攻略',count:3,updated:1},{id:'b',title:'ツァームド交流',count:1,updated:2}];
  const posts=[{n:1,name:'Zar1.',body:'騎の使い方',at:1},{n:2,name:'テスト騎士',body:'>>1 ＦＵＭＢＬＥＺ の話題',at:2},{n:3,deleted:true,name:'秘密',body:'削除された本文',at:3}];
  await p.route('**/*',async r=>{
   const u=new URL(r.request().url());if(u.origin!=='https://community.invalid')return r.abort();
   if(u.pathname==='/')return r.fulfill({contentType:'text/html; charset=utf-8',body:html});
   requests.push(u.pathname);
   if(u.pathname==='/account-api/profile')return r.fulfill({json:{player:{name:'テスト騎士'}}});
   if(u.pathname.endsWith('/list'))return r.fulfill({json:{enabled:true,threads}});
   if(u.pathname.endsWith('/read')){const id=r.request().postDataJSON().id;return r.fulfill({json:{enabled:true,thread:{...threads.find(t=>t.id===id),posts:id==='a'?posts:[{n:1,name:'別の人',body:'別スレッド',at:1}]}}});}
   return r.fulfill({status:400,json:{error:'invalid'}});
  });
  await p.goto('https://community.invalid/');await p.locator('#threads button').first().waitFor();
  assert.equal(await p.locator('#threadSearchBox').isVisible(),false);
  await p.locator('#threadSearchToggle').tap();await p.locator('#threadSearch').fill('ｆｕｍｂｌｅｚ');
  assert.equal(await p.locator('#threads button:visible').count(),1);assert.match(await p.locator('#threadSearchResult').textContent(),/1件/);
  await p.locator('#threadSearch').fill('ありません');assert.equal(await p.locator('#threads button:visible').count(),0);
  await p.locator('#threadSearchClear').tap();assert.equal(await p.locator('#threads button:visible').count(),2);
  await p.locator('#threads button').first().tap();await p.locator('#post-1').waitFor();
  assert.equal(await p.locator('#postSearchBox').isVisible(),false);
  const count=requests.length;
  await p.locator('#postSearchToggle').tap();await p.locator('#postSearch').fill('fumblez');
  assert.equal(await p.locator('#posts article:visible').count(),1);assert.equal(await p.locator('#post-2').isVisible(),true);
  await p.locator('#post-2 a').tap();assert.equal(await p.locator('#postSearchBox').isVisible(),false);assert.equal(await p.locator('#post-1').isVisible(),true);
  await p.locator('#postSearchToggle').tap();await p.locator('#postSearch').fill('ZAR1');assert.equal(await p.locator('#post-1').isVisible(),true);assert.equal(await p.locator('#post-2').isVisible(),false);
  await p.locator('#postSearch').fill('削除された本文');assert.equal(await p.locator('#posts article:visible').count(),0);
  assert.equal(requests.length,count,'filtering never contacts server');
  await p.locator('#postSearchClear').tap();assert.equal(await p.locator('#posts article:visible').count(),3);
  await p.locator('#back').tap();await p.locator('#threads button').nth(1).tap();await p.getByText('別スレッド',{exact:true}).waitFor();
  assert.equal(await p.locator('#postSearchBox').isVisible(),false);
  assert.deepEqual(errors,[]);console.log(label+' COMMUNITY local search, mobile, links, reset and zero additional network passed');
  await p.close();
 }
}finally{await browser.close();}
