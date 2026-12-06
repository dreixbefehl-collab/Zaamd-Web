// Candidate HTML + shipped learning overlay; browser traffic is isolated.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {withMission05LearningV2} from './mission05-learning-v2-client.mjs';
const read=p=>readFileSync(p,'utf8');
const exact=(s,a,b)=>{assert.equal(s.split(a).length,2,a.slice(0,90));return s.replace(a,()=>b)};
let html=withMission05LearningV2(read('mission05-candidate.html'));
assert.ok(html.includes('const LIMIT=15;'));
const boot="if(progressRead('training')&&progressRead('mission01')&&progressRead('mission02')&&progressRead('mission03')&&progressRead('mission04'))intro();else location.replace('index.html#training');";
html=exact(html,boot,`window.learningTest={state:()=>({phase,round,turn,animating}),trace:()=>learningTrace,read:()=>JSON.parse(localStorage.getItem('zaamd-web.mission05.learning.v2')||'null'),key:'zaamd-web.mission05.learning.v2',chooseReply:()=>{
 const forced=round===1?{i:27,j:19,kind:'move'}:round===2?{i:19,j:19,kind:'transform',form:2}:null;const legal=forced&&tacticalReplies().find(m=>JSON.stringify(m)===JSON.stringify(forced));if(legal)return legal;const choices=tacticalReplies().filter(m=>['move','merge','melee','shoot','suppress','transform','destroy','deploy'].includes(m.kind));
 const ranked=choices.map(m=>{const before=tacticalSnapshot();try{tacticalApply(m);if(!alliesAlive())return {m,score:-100000};if(!bossesRemaining())return {m,score:100000};const map=tacticalMap(),k=knightIndex(),dist=i=>Math.abs(i%5-k%5)+Math.abs(Math.floor(i/5)-Math.floor(k/5));return {m,score:-1000*map.black.filter(x=>x.range.has(k)).length+12*Math.min(12,...map.black.map(x=>dist(x.i)))+5*Math.min(12,...map.black.filter(x=>x.p.k==='cannon').map(x=>dist(x.i)))+7*(cells.flat().filter(p=>p.side==='white').length-cells.flat().filter(p=>p.side==='black').length)+3*stock.white+Number(cells[k].length===2)*8}}finally{tacticalRestore(before)}}).sort((a,b)=>b.score-a.score);return ranked[0]?.m||null
 }};window.addEventListener('pagehide',()=>learningLife.abandon());`+boot);
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 const ctx=await browser.newContext({viewport:{width:384,height:800},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 const page=await ctx.newPage(),errors=[],apiRequests=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(/account-api|rear-mission-socket/.test(r.url()))apiRequests.push(r.url())});
 await page.route('**/*',r=>{
  const p=new URL(r.request().url()).pathname;
  if(p==='/mission05.html')return r.fulfill({contentType:'text/html; charset=utf-8',body:html});
  if(p==='/battle-effects.js')return r.fulfill({contentType:'application/javascript',body:read('battle-effects.js')});
  return r.abort();
 });
 await page.addInitScript(()=>{for(const k of ['training','mission01','mission02','mission03','mission04'])localStorage.setItem('zaamd-web.progress.v1.'+k,'1')});
 async function open(){
  await page.goto('https://learning.invalid/mission05.html');
  await page.locator('#introSound').click();await page.locator('#introRead').click();
  if(await page.locator('#introSkip').isEnabled())await page.locator('#introSkip').click();
  if(await page.locator('#introDialogue').getAttribute('aria-pressed')==='true')await page.locator('#introDialogue').click();
  await page.locator('#missionStart').click();
  await page.waitForFunction(()=>window.learningTest.state().phase==='play');
 }
 async function finishLegally(){
  for(let i=0;i<15;i++){
   const s=await page.evaluate(()=>learningTest.state());
   if(s.phase!=='play')break;
   assert.equal(s.turn,'white');
   const m=await page.evaluate(()=>learningTest.chooseReply());
   assert.ok(m,'legal continuation exists');
   const board=i=>page.locator('#lcBoard > button').nth(i).click();
   const action=async text=>{const b=page.locator('#lcActions > button').filter({hasText:text});assert.equal(await b.count(),1);await b.click()};
   if(m.kind==='deploy'){await action(/^兵投入 /);await board(m.j)}
   else {await board(m.i);if(m.kind==='transform')await action(new RegExp('^変形 '+m.form+'$'));else if(m.kind==='destroy')await action(/^制圧破壊$/);else{await board(m.j);if(m.kind!=='move')await action(new RegExp('^'+({merge:'合流',melee:'格闘',shoot:'射撃',suppress:'制圧'}[m.kind])+'$'))}}
   await page.waitForFunction(n=>{const s=learningTest.state();return s.phase!=='play'||(s.round>n&&s.turn==='white'&&!s.animating)},s.round,{timeout:15000});
  }
  if((await page.evaluate(()=>learningTest.state())).phase==='finale')for(let i=0;i<3;i++)await page.locator('.mission-story button').click({timeout:15000});
  const title=page.locator('.lc-result-side > strong');await title.waitFor();return {title:await title.textContent(),round:await page.evaluate(()=>learningTest.state().round),saved:await page.evaluate(()=>learningTest.read())};
 }

 await open();
 assert.equal(await page.locator('#lcBoard > button').count(),35);
 assert.ok((await page.locator('body').innerText()).includes('15'));
 await page.evaluate(()=>localStorage.setItem('zaamd-web.mission05.learning.v1','legacy-preserved-test'));const result=await finishLegally();
 assert.ok(['CLEAR','FAILED'].includes(result.title));assert.ok(result.round<=15);
 const diag=await page.evaluate(()=>window.ZaamdMissionLearningStatus());
 assert.equal(diag.status,'saved');assert.ok(diag.bytes<=65536);assert.ok(result.saved);
 assert.deepEqual(errors,[]);assert.deepEqual(apiRequests,[]);
 await open();
 assert.deepEqual(await page.evaluate(()=>learningTest.read()),result.saved);assert.equal(await page.evaluate(()=>localStorage.getItem('zaamd-web.mission05.learning.v1')),'legacy-preserved-test');
 console.log(JSON.stringify({test:'candidate_real_browser',result:result.title,round:result.round,diagnostics:diag}));
}finally{await browser.close()}
