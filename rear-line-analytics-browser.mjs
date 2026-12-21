import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {analyticsPage,recordActivity,ANALYTICS_KEY} from './rear-line-analytics.mjs';
import {withAnalyticsHomeLink} from './rear-line-home.mjs';
const now=Date.parse('2026-12-21T00:00:00+09:00'),map=new Map(),tx={get:async k=>structuredClone(map.get(k)),put:async(k,v)=>map.set(k,structuredClone(v))};
const day=Math.floor((now+9*3600000)/86400000);
for(let i=0;i<6;i++)await recordActivity(tx,now+i,'guest',{page:'novel',actorId:'a'.repeat(32)});
for(let i=0;i<3;i++)await recordActivity(tx,now+i,'member',{page:'fumblez',actorId:'b'.repeat(32)});
const data={day,...map.get(ANALYTICS_KEY)};
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 for(const viewport of [{width:320,height:640},{width:384,height:800},{width:853,height:384}]){
  const page=await browser.newPage({viewport,isMobile:true,hasTouch:true});
  await page.setContent(analyticsPage(data));
  assert.match(await page.locator('.card').nth(0).textContent(),/9回/);
  assert.match(await page.locator('main').textContent(),/運営者本人のログイン中のアクセスは集計対象外/);
  assert.match(await page.locator('.card').nth(1).textContent(),/約2人/);
  assert.match(await page.locator('.rank li').first().textContent(),/NOVEL.*6回/);
  assert.equal(await page.locator('details[open]').count(),0);
  const fits=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
  assert.ok(await fits(),'overview overflows at '+viewport.width);
  await page.locator('summary').first().click();
  assert.equal(await page.locator('details[open]').count(),1);
  assert.ok(await fits(),'details overflow at '+viewport.width);
  for(const card of await page.locator('.card').all())assert.ok(await card.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'card overflow');
  await page.setContent(analyticsPage({day,days:[],visitorSince:null}));
  assert.match(await page.locator('.card').nth(1).textContent(),/未計測/);
  assert.ok(await fits(),'empty view overflow');
  await page.setContent(withAnalyticsHomeLink('<html><head><base href="https://static.invalid/"></head><body><p>登録せずに対戦することもできます。</p></body></html>','https://test.invalid'));
  assert.equal(await page.locator('#ownerAnalyticsLink').getAttribute('href'),'https://test.invalid/rear-analytics');
  assert.ok(await page.locator('#ownerAnalyticsLink').isVisible());
  await page.close();
 }
 console.log('Analytics mobile overview, ranking, details and empty state passed');
}finally{await browser.close()}
