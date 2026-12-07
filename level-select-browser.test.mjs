import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {withMissionGrowth} from './mission-growth-client.mjs';
import {withMission05LearningV2} from './mission05-learning-v2-client.mjs';
import {withMissionLevelSelect} from './mission-level-select-client.mjs';
import {withMissionRewardClient} from './mission-reward-client.mjs';
import {makeGamerPreviewPage} from './friend-gamer-preview-page.mjs';
import {gamerWorkerSource} from './friend-gamer-worker-source.mjs';
import {newBattle,legal} from './friend-battle.mjs';
const b=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 const p=await b.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true,reducedMotion:'reduce'}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{for(const k of ['training','mission01','mission02','mission03','mission04','mission05','mission06','mission07','mission07loss','mission08','mission08win'])localStorage.setItem('zaamd-web.progress.v1.'+k,'1')});
 await p.route('**/*',async r=>{
  const url=new URL(r.request().url());if(url.origin!=='https://level.invalid')return r.abort();
  if(url.pathname==='/practice')return r.fulfill({contentType:'text/html',body:makeGamerPreviewPage()});
  if(url.pathname==='/gamer-search-worker.js')return r.fulfill({contentType:'application/javascript',body:gamerWorkerSource});
  if(url.pathname==='/battle-effects.js')return r.fulfill({contentType:'application/javascript',body:readFileSync('battle-effects.js','utf8')});
  if(/^\/mission0[58]\.html$/.test(url.pathname)){
   const id=url.pathname.slice(1,-5),raw=readFileSync(id+'.html','utf8');
   let html=withMissionLevelSelect(id==='mission05'?withMission05LearningV2(raw):withMissionGrowth(raw,id),id);
   // Test-only bridge to the real enclosed game functions; not shipped.
   html=html.replace('})();</script></body></html>','window.testLevel={status:()=>missionLevelProgress.status(),level:()=>missionLevelActive,start:()=>setup(),win:()=>finish("white","fixture"),retry:()=>missionLevelRetry()};})();</script></body></html>');
   return r.fulfill({contentType:'text/html',body:html});
  }
  return r.abort();
 });
 await p.goto('https://level.invalid/practice');await p.locator('#cpuSetup').waitFor();
 await p.locator('[data-cpu-group=difficulty][data-value=GAMER]').click();
 assert.equal(await p.locator('#gamerLevelButtons button:not(:disabled)').count(),1);
 await p.locator('#cpuStart').click();await p.waitForFunction(()=>!starting&&!busy&&game?.phase==='placement');
 assert.equal(await p.evaluate(()=>activeGamerLevel),1);
 const board=Array(35).fill(null);
 for(const [side,slots] of [['white',[[30,'core_2'],[34,'core_2'],[25,'soldier'],[26,'soldier'],[28,'soldier'],[29,'soldier'],[27,'king'],[31,'servant'],[32,'guard'],[33,'fighter']]],['black',[[0,'core_2'],[4,'core_2'],[5,'soldier'],[6,'soldier'],[8,'soldier'],[9,'soldier'],[7,'emperor'],[1,'cannon'],[2,'sword'],[3,'shield']]]])for(const [i,k] of slots)board[i]={side,k};
 const root=newBattle(board,{white:'KING',black:'EMPEROR'},0);
 const result=await p.evaluate(root=>gamerClient.search(root,{level:1,evidence:[],variety:true}),root);
 assert.ok(legal(root).some(m=>JSON.stringify(m)===JSON.stringify(result.move)));assert.equal(result.target,1);
 await p.evaluate(root=>{gamerTrace=[gamerEvidenceKey(root,{kind:'move',a:27,b:16})];const winner=game.white==='host'?'white':'black';finishReward({...game,battle:{result:{winner}}});openCpuSetup()},root);
 assert.equal(await p.locator('#gamerLevelButtons button:not(:disabled)').count(),2);
 assert.equal(await p.locator('#gamerLevelButtons button[data-level="1"]').innerText(),'Lv.1\nCLEAR');
 await p.locator('[data-cpu-group=cpuUnit][data-value=KING]').click();
 assert.equal(await p.locator('#gamerLevelButtons button:not(:disabled)').count(),1);
 assert.equal(await p.evaluate(()=>gamerProgress.evidence(2).size),0);
 await p.locator('[data-cpu-group=cpuUnit][data-value=KNIGHT]').click();
 assert.equal(await p.locator('#gamerLevelButtons button:not(:disabled)').count(),1);
 await p.locator('[data-cpu-group=cpuUnit][data-value=EMPEROR]').click();
 assert.equal(await p.locator('#gamerLevelButtons button:not(:disabled)').count(),2);
 assert.equal(await p.evaluate(()=>gamerProgress.evidence(2).size),1);
 await p.locator('#gamerLevelButtons button[data-level="1"]').click();await p.locator('#cpuStart').click();await p.waitForFunction(()=>!starting&&!busy&&game?.phase==='placement');
 assert.equal(await p.evaluate(()=>activeGamerLevel),1);
 await p.evaluate(()=>{gamerTrace=['repeat'];const winner=game.white==='host'?'white':'black';finishReward({...game,battle:{result:{winner}}});openCpuSetup()});
 assert.equal(await p.evaluate(()=>gamerProgress.evidence(2).get('repeat')),undefined);
 console.log('Gamer real mobile level selector, Lv1 worker, victory unlock and lower replay freeze passed');
 for(const id of ['mission08','mission05']){
  await p.goto('https://level.invalid/'+id+'.html');await p.waitForFunction(()=>!!window.testLevel);
  await p.evaluate(()=>document.getElementById('missionStart').hidden=false);
  await p.locator('#missionLevelSelect').waitFor();
  assert.equal(await p.locator('#missionLevelSelect button:not(:disabled)').count(),1);
  await p.evaluate(()=>testLevel.start());assert.equal(await p.evaluate(()=>testLevel.level()),1);
  await p.evaluate(()=>testLevel.win());
  await p.locator('.lc-result button').filter({hasText:'もう一度挑戦'}).click();
  const overlay=p.locator('.mission-level-overlay');await overlay.waitFor();
  assert.equal(await overlay.locator('.mission-level-row button:not(:disabled)').count(),2);
  await overlay.locator('.mission-level-row button').nth(1).click();await overlay.getByRole('button',{name:'MISSION START',exact:true}).click();
  assert.equal(await p.evaluate(()=>testLevel.level()),2);
  console.log(id+' real mobile level selector, clear, retry and selected Lv2 passed');
 }
 assert.deepEqual(errors,[]);
}finally{await b.close()}
