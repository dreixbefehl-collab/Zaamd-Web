import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {testPage} from './friend-test-page.mjs';
import {makeCpuPage} from './friend-cpu-page.mjs';
import {registerPlayer} from './player-account.mjs';
import {accountRequest} from './player-service.mjs';
import {cpuGrowthLevel} from './player-cpu-reward.mjs';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
const players=[],now=Date.now();
const reg=await registerPlayer(players,'GAMER試験','test password',now);
const db=new Map([['players-v2',players]]);
const storage={async transaction(fn){const copy=structuredClone(db);const v=await fn({get:async k=>structuredClone(copy.get(k)),put:async(k,v)=>copy.set(k,structuredClone(v))});db.clear();for(const [k,v] of copy)db.set(k,v);return v}};
let time=now,starts=0,claims=[],legacy=0,errors=[];
try{
 const page=await browser.newPage({viewport:{width:384,height:800},isMobile:true,hasTouch:true});
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url());if(u.origin!=='https://light.invalid')return route.abort();
  if(u.pathname==='/test')return route.fulfill({contentType:'text/html',body:testPage});
  if(u.pathname==='/practice')return route.fulfill({contentType:'text/html',body:makeCpuPage({light:true})});
  if(u.pathname==='/test-api/match')return route.fulfill({json:{state:'waiting',token:'a'.repeat(64),expiresAt:Date.now()+60000}});
  if(u.pathname.startsWith('/account-api/')){
   const a=u.pathname.split('/').at(-1),body=route.request().postDataJSON();time+=4000;
   if(a==='cpuStart')starts++;
   else if(a==='cpuWin')claims.push(body);
   else {legacy++;return route.fulfill({status:400,json:{error:'legacy_not_expected'}})}
   const v=await accountRequest(storage,a,body,time,reg.session);
   if(a==='cpuWin'&&claims.length===1)return route.abort();
   return route.fulfill({status:v.status,json:v.body});
  }
  return route.abort();
 });
 await page.goto('https://light.invalid/test?online=1');
 const cpu=page.frameLocator('#practiceFrame');
 await cpu.locator('#cpuStart').waitFor();
 await cpu.locator('#cpuDifficulty').selectOption('GAMER');
 await cpu.locator('#cpuPlayerUnit').selectOption('EMPEROR');
 await cpu.locator('#cpuEnemyUnit').selectOption('KING');
 await cpu.locator('#cpuPlayerSide').selectOption('black');
 assert.equal(starts,0);
 await cpu.locator('#cpuStart').click();
 await cpu.locator('#pboard').waitFor();
 const frame=page.frames().find(f=>f.url().includes('/practice?'));
 await frame.waitForFunction(()=>!!game&&!busy&&!starting);
 assert.match(await cpu.locator('#cpuMatchSummary').innerText(),/EMPEROR VS KING.*GAMER.*後攻.*CPU Lv.1.*5 CHIP/);
 assert.equal(await frame.evaluate(()=>!!window.getInterruptedCpuTicket()),true);
 // Exercise the actual local worker on a small legal tactical position.
 const result=await frame.evaluate(async()=>{
  if(!searchWorker)throw Error("GAMER worker not created");
  const cells=Array.from({length:35},()=>[]);
  const piece=(k,side)=>({k,side,original:side,lv:1,form:1});
  for(const i of [0,4])cells[i]=[piece("core_2","black")];
  for(const i of [30,34])cells[i]=[piece("core_2","white")];
  cells[22]=[piece("fighter","white")];cells[17]=[piece("soldier","black")];
  const b={cells,units:{white:"KING",black:"KNIGHT"},turn:"white",score:{white:0,black:0},dead:{white:[],black:[]},stock:{white:0,black:0},clock:{white:900000,black:900000},timeouts:{white:0,black:0},startedAt:0,deadline:90000,revision:0,round:1,result:null};
  const result=await new Promise((resolve,reject)=>{searchPending={resolve,reject};searchWorker.postMessage({board:b,at:1})});
  return {legal:cpuEngine.legal(b).some(m=>JSON.stringify(m)===JSON.stringify(result.move)),stats:result.stats};
 });
 assert.equal(result.legal,true);assert.equal(result.stats.target,1);

 // Inject a terminal view only to test browser-to-account transport and UI.
 // Legal game behavior is covered separately by complete fixtures.
 await frame.evaluate(()=>{finishReward({white:'guest',battle:{result:{winner:'black',reason:'王冠3'}}})});
 await page.getByText(/CPU戦の報酬は未確定/).waitFor();
 assert.equal(db.get('players-v2')[0].chips,5);
 assert.equal(cpuGrowthLevel(db.get('players-v2')[0],'KING'),2);
 assert.equal(cpuGrowthLevel(db.get('players-v2')[0],'KNIGHT'),1);
 assert.equal(claims.length,1);assert.deepEqual(Object.keys(claims[0]),['id']);
 await page.reload();await page.getByText('未確定のCPU戦報酬があります。',{exact:true}).waitFor();
 await page.locator('#pendingCpuRewardRetry').click();await page.getByText('CPU戦：+5 CHIP 獲得！',{exact:true}).waitFor();
 assert.deepEqual(claims[0],claims[1]);assert.equal(db.get('players-v2')[0].chips,5);
 await cpu.locator('#cpuDifficulty').selectOption('GAMER');await cpu.locator('#cpuEnemyUnit').selectOption('KING');
 await cpu.locator('#cpuStart').click();await cpu.locator('#pboard').waitFor();
 assert.match(await cpu.locator('#cpuMatchSummary').innerText(),/CPU Lv.2.*10 CHIP/);
 assert.equal(starts,2);assert.equal(legacy,0);assert.deepEqual(errors,[]);
 console.log('Lightweight browser victory transport: no replay, lost response recovery, isolated growth and next reward passed');
}finally{await browser.close()}
