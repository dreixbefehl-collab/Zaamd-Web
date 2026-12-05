// Test-only route injects the real learner into a copy of the published HTML.
// No change to mission05.html or production scripts.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {mission05Win} from './mission05-win-log.test.mjs';
import {createMissionReplay} from './mission02-replay.mjs';
const read=p=>readFileSync(p,'utf8');
const exact=(s,a,b)=>{assert.equal(s.split(a).length,2,a.slice(0,90));return s.replace(a,()=>b)};
let html=read('mission05.html');
const learner=read('mission05-learning-browser-experiment.mjs').replaceAll('export function ','function ');
const storage=read('mission05-learning-storage-experiment.mjs').replaceAll('export function ','function ').replaceAll('export const ','const ');
html=exact(html,'function cpuChoose(){',`const learningStore=createLearningStore(window.localStorage);
const learningLife=createLearningLifecycle({store:learningStore,createLearner:createWinAwareLearner});
let learningMemory=new Map(),learningTrace=[];
function cpuChoose(){`);
html=exact(html,'let best=null,bestKey=null;\n try{for(const m of options){','let best=null,bestKey=null;const ranked=[];\n try{for(const m of options){');
html=exact(html,'if(!bestKey||tacticalCompare(key,bestKey)>0){best=m;bestKey=key}','ranked.push({m,key});if(!bestKey||tacticalCompare(key,bestKey)>0){best=m;bestKey=key}');
html=exact(html,' return best\n}\nfunction cpuAct()',` if(!best)return best;
 const stateKey=round+":"+initial,id=m=>JSON.stringify(m);
 const eligible=ranked.filter(x=>x.key.slice(0,6).every((v,i)=>v===bestKey[i])&&x.key.at(-2)>=bestKey.at(-2)&&x.key.at(-1)>=bestKey.at(-1)).sort((a,b)=>-tacticalCompare(a.key,b.key));
 const used=learningMemory.get(stateKey)||[],isTrial=learningMemory.trialKeys?.has(stateKey)||false;
 const blocked=isTrial&&learningTrace.some(x=>x.trial);
 const pick=!blocked&&used.includes(id(best))?eligible.find(x=>!used.includes(id(x.m))):null;
 const chosen=pick?.m||best;
 const decision={stateKey,chosen:id(chosen),base:id(best),eligible:eligible.map(x=>id(x.m)),changed:!!pick,trial:isTrial&&!!pick};
 learningTrace.push(decision);learningLife.record(decision);return chosen
}
function cpuAct()`);
html=exact(html,'function setup(){','function setup(){learningMemory=learningLife.begin();learningTrace=[];');
html=exact(html,'function finish(w,why){','function finish(w,why){learningLife.finish(w);');
const boot="if(progressRead('training')&&progressRead('mission01')&&progressRead('mission02')&&progressRead('mission03')&&progressRead('mission04'))intro();else location.replace('index.html#training');";
html=exact(html,boot,`window.learningTest={state:()=>({phase,round,turn,animating}),trace:()=>learningTrace,read:()=>learningStore.read(),key:LEARNING_KEY,chooseReply:()=>{
 const choices=tacticalReplies().filter(m=>['move','merge','melee','shoot','suppress','transform','destroy','deploy'].includes(m.kind));
 const ranked=choices.map(m=>{const before=tacticalSnapshot();try{tacticalApply(m);if(!alliesAlive())return {m,score:-100000};if(!bossesRemaining())return {m,score:100000};const map=tacticalMap(),k=knightIndex(),dist=i=>Math.abs(i%5-k%5)+Math.abs(Math.floor(i/5)-Math.floor(k/5));return {m,score:-1000*map.black.filter(x=>x.range.has(k)).length+12*Math.min(12,...map.black.map(x=>dist(x.i)))+5*Math.min(12,...map.black.filter(x=>x.p.k==='cannon').map(x=>dist(x.i)))+7*(cells.flat().filter(p=>p.side==='white').length-cells.flat().filter(p=>p.side==='black').length)+3*stock.white+Number(cells[k].length===2)*8}}finally{tacticalRestore(before)}}).sort((a,b)=>b.score-a.score);return ranked[0]?.m||null
 }};window.addEventListener('pagehide',()=>learningLife.abandon());`+boot);
// Separate test-only script before original inline IIFE, avoid global collision.
html=exact(html,'<script>','<script>\n'+learner+'\n'+storage+'\n</script><script>');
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
 async function playKnown(){
  const replay=createMissionReplay('mission05');
  for(const [kind,index] of mission05Win){
   const before=replay.state();assert.equal(replay.input([kind,index]),true);const after=replay.state();
   const selector=kind==='board'?'#lcBoard > button':'#lcActions > button';
   await page.locator(selector).nth(index).click();
   if(after.phase!=='end'&&after.round!==before.round)await page.waitForFunction(n=>{const s=learningTest.state();return s.round===n&&s.turn==='white'&&!s.animating},after.round,{timeout:15000});
   else if(after.phase!=='end')await page.waitForFunction(()=>!learningTest.state().animating);
  }
  for(let i=0;i<3;i++)await page.locator('.mission-story button').click({timeout:15000});
  await page.locator('.lc-result-side > strong').getByText('CLEAR',{exact:true}).waitFor();
  return page.evaluate(()=>({trace:learningTest.trace(),saved:learningTest.read(),progress:localStorage.getItem('zaamd-web.progress.v1.mission05')}));
 }
 await open();const first=await playKnown();
 assert.ok(first.trace.length>0);assert.ok(first.trace.every(x=>!x.changed));assert.equal(first.progress,'1');assert.ok(first.saved);
 assert.equal(first.saved.core.pending.length,0,'first defeat records evidence only');
 await page.getByRole('button',{name:'もう一度挑戦',exact:true}).click();const second=await playKnown();
 assert.deepEqual(second.trace,first.trace);assert.ok(second.saved.core.pending.length<=1);
 assert.ok(second.saved.core.pending.length===1,'repeated real loss arms one candidate');
 await open();const restored=await page.evaluate(()=>learningTest.read());assert.deepEqual(restored,second.saved);
 // Follow the known legal input prefix until the learned move is used.
 const replay=createMissionReplay('mission05');let changed=false,prefix=0;
 for(const [kind,index] of mission05Win){
  const before=replay.state();if(!replay.input([kind,index]))break;const after=replay.state();
  await page.locator(kind==='board'?'#lcBoard > button':'#lcActions > button').nth(index).click();prefix++;
  if(after.phase!=='end'&&after.round!==before.round)await page.waitForFunction(n=>{const s=learningTest.state();return s.round===n&&s.turn==='white'&&!s.animating||s.phase!=='play'},after.round,{timeout:15000});
  else if(after.phase!=='end')await page.waitForFunction(()=>!learningTest.state().animating);
  const state=await page.evaluate(()=>({trace:learningTest.trace(),state:learningTest.state()}));
  if(state.trace.some(t=>t.changed)){changed=true;break}
  if(state.state.phase!=='play')break;
 }
 assert.equal(changed,true);
 const beforeResult=await page.evaluate(()=>learningTest.read());
 assert.deepEqual(beforeResult,second.saved,'unfinished third battle has not saved learning');
 async function finishLegally(){
  for(let i=0;i<10;i++){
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
 const third=await finishLegally();
 assert.ok(['CLEAR','FAILED'].includes(third.title));assert.ok(third.saved);
 assert.equal(third.saved.core.pending.length<=second.saved.core.pending.length+1,true);
 // Counterfactual uses the same input prefix, then the same deterministic
 // legal reply policy, without learning. It is a single paired scenario.
 await page.evaluate(()=>localStorage.removeItem(learningTest.key));await open();
 for(const [kind,index] of mission05Win.slice(0,prefix)){
  const s=await page.evaluate(()=>learningTest.state());
  await page.locator(kind==='board'?'#lcBoard > button':'#lcActions > button').nth(index).click();
  await page.waitForFunction(()=>!learningTest.state().animating);
  if((await page.evaluate(()=>learningTest.state())).turn==='black')await page.waitForFunction(n=>{const s=learningTest.state();return s.phase!=='play'||(s.round>n&&s.turn==='white'&&!s.animating)},s.round,{timeout:15000});
 }
 const baseline=await finishLegally();
 assert.deepEqual(errors,[]);assert.deepEqual(apiRequests,[]);
 console.log(JSON.stringify({experiment:'real_mission_completed_pair',learned:third.title,learnedRound:third.round,baseline:baseline.title,baselineRound:baseline.round,prefix,note:'One legal continuation pair, not general strength proof.'}));
}finally{await browser.close()}
