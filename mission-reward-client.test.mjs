import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {withMissionRewardClient,missionRewardClientSource} from './mission-reward-client.mjs';
import {MISSION_WIN_CHIPS} from './mission-reward-config.mjs';
for(const [id,n] of Object.entries(MISSION_WIN_CHIPS)){
 const html=readFileSync(new URL('./'+id+'.html',import.meta.url),'utf8');
 const page=withMissionRewardClient(html,id);
 if(!n){assert.equal(page,html);continue}
 assert.ok(page.includes('createMissionRewardClient('+JSON.stringify(id)+','+n+')'));
 assert.equal(page.split('missionRewardClient.start();').length,2);
 assert.equal(page.split('void missionRewardClient.finish(w,panel,why);').length,2);
 assert.ok(page.includes('async function post(action,body)'));
 assert.ok(!html.includes('missionRewardClient.start();'));
}
assert.equal(withMissionRewardClient('test','unknown'),'test');
assert.throws(()=>withMissionRewardClient('test','mission02'));
console.log('Mission reward UI injection: registered-only Worker entry, each approved amount, unchanged static/mission01 source, and exact hook boundaries passed');

 
// Optional actual-browser regression using the real result styles from every
// rewarded mission. No live account, network, ticket or CHIP mutation.
if(process.env.MISSION_REWARD_BROWSER==='1'){
 const {chromium}=await import('playwright');
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage();
  for(const [id,n] of Object.entries(MISSION_WIN_CHIPS)){
   if(!n)continue;
   const html=readFileSync(new URL('./'+id+'.html',import.meta.url),'utf8');
   const styles=[...html.matchAll(/<style\b[^>]*>[\s\S]*?<\/style>/gi)].map(x=>x[0]).join('\n');
   assert.ok(styles.includes('.lc-result-side strong'),id);
   for(const viewport of [{width:320,height:580},{width:360,height:740},{width:393,height:780},{width:853,height:384}]){
    await page.setViewportSize(viewport);
    for(const awarded of [0,n*5]){
     await page.setContent('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">'+styles+'<div class="lc-result"><div class="lc-result-side won"><strong>CLEAR</strong><small>将を倒した ｜ 13 / 15 手</small><button>もう一度挑戦</button><a href="#training">TRAINING MENU</a></div></div>');
     await page.evaluate(async ({source,id,n,awarded})=>{
      window.fetch=async url=>({status:200,json:async()=>url.endsWith('missionTicket')?{ticket:{mission:id,id:'test-ticket',level:5,amount:awarded}}:{receipt:{mission:id,awarded,cleared:5}}});
      const client=new Function(source+';return createMissionRewardClient;')()(id,n);
      client.start();await client.finish('white',document.querySelector('.lc-result-side'));
     },{source:missionRewardClientSource,id,n,awarded});
     const g=await page.locator('.lc-result-side').evaluate(panel=>{
      const title=panel.querySelector('strong'),note=panel.querySelector('.mission-chip-result');
      const range=document.createRange();range.selectNodeContents(note);
      const rect=note.getBoundingClientRect();
      return {title:title.textContent,titleCount:panel.querySelectorAll('strong').length,text:note.textContent,tag:note.tagName,lines:range.getClientRects().length,titleSize:parseFloat(getComputedStyle(title).fontSize),noteSize:parseFloat(getComputedStyle(note).fontSize),left:rect.left,right:rect.right,width:innerWidth,enabled:!panel.querySelector('button').disabled};
     });
     assert.equal(g.title,'CLEAR');assert.equal(g.titleCount,1);assert.equal(g.text,awarded?awarded+' CHIP 獲得！':'報酬受取済み');assert.equal(g.tag,'SMALL');assert.equal(g.lines,1);assert.ok(g.noteSize<g.titleSize);assert.ok(g.left>=0&&g.right<=g.width);assert.equal(g.enabled,true);
    }
   }
  }
  console.log('All 8 rewarded mission result styles: one CLEAR, single-line reward status, 4 viewports, zero/positive receipts passed');
 }finally{await browser.close();}
}

assert.ok(withMissionRewardClient(readFileSync(new URL('./mission.html',import.meta.url),'utf8'),'mission',true).includes('createMissionRewardClient("mission",0)'));
