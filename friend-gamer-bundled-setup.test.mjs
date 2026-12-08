import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {testPage} from './friend-test-page.mjs';
import {makeArenaPage} from './arena-lobby.mjs';
import {withScreenSettings} from './screen-settings.mjs';
import {matchTransition} from './friend-match.mjs';
import {transition} from './friend-room.mjs';
import {createGamerSearchClient} from './friend-gamer-search-client.mjs';
import {createLevelProgress,levelEvidenceKey} from './level-progress.mjs';
import {gamerEvidenceKey} from './friend-cpu-safefocus.mjs';
import {gamerBrowserFunctions} from './friend-gamer-preview-page.mjs';
for(const [k,f] of Object.entries({search:createGamerSearchClient,key:levelEvidenceKey,progress:createLevelProgress,evidence:gamerEvidenceKey}))assert.equal(gamerBrowserFunctions[k],f.toString());
const bundled=await build({stdin:{contents:"export {makeGamerPreviewPage} from './friend-gamer-preview-page.mjs';",resolveDir:process.cwd()},bundle:true,keepNames:true,format:'esm',platform:'browser',write:false});
const {makeGamerPreviewPage}=await import('data:text/javascript;base64,'+Buffer.from(bundled.outputFiles[0].text).toString('base64'));
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 const rooms={},queue=[],budget={total:0,creates:0,joins:0},errors=[],tickets=[];let seq=0;
 const token=()=>String(++seq).padStart(64,'0'),code=()=>String(100000+seq++);
 const p=await browser.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true});
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',async r=>{
  const url=new URL(r.request().url());
  if(url.origin!=='https://setup.invalid')return r.abort();
  if(url.pathname==='/test')return r.fulfill({contentType:'text/html',body:withScreenSettings(testPage)});
  if(url.pathname==='/arena')return r.fulfill({contentType:'text/html',body:withScreenSettings(makeArenaPage())});
  if(url.pathname==='/practice')return r.fulfill({contentType:'text/html',body:withScreenSettings(makeGamerPreviewPage({rewards:true,levels:true})),headers:{'content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; worker-src 'self'; connect-src 'self'; img-src https://dreixbefehl-collab.github.io; media-src https://dreixbefehl-collab.github.io"}});
  if(url.pathname==='/account-api/profile')return r.fulfill({json:{levelProgress:{gamer:2,gamerUnits:{KING:1,KNIGHT:0,EMPEROR:2}},progressOwner:'a'.repeat(32)}});
  if(url.pathname==='/account-api/cpuTicket'){const t=r.request().postDataJSON();tickets.push(t);return r.fulfill({json:{ticket:{id:'a'.repeat(32),version:3,seed:123,difficulty:t.difficulty,level:t.level,cpuUnit:t.cpuUnit,cleared:2,expiresAt:Date.now()+3600000}}})}
  if(url.pathname.startsWith('/test-api/')){
   const a=url.pathname.slice(10),input=r.request().postDataJSON(),now=Date.now();
   const v=['match','cancelMatch'].includes(a)?matchTransition(rooms,queue,a,input,now,budget,code,token):transition(rooms,a,input,now,code,token);
   return r.fulfill({status:v.status,json:v.body});
  }
  return r.abort();
 });
 await p.goto('https://setup.invalid/test?online=1');
 const frame=p.frameLocator('#practiceFrame');
 await frame.locator('#cpuSetup').waitFor();
 await p.locator('#zaamdScreenOpen').click();await p.locator('#zaamdScreenTop').focus();await p.keyboard.press('ArrowRight');await p.locator('#zaamdScreenDone').click();await frame.locator('#zaamdScreenTop').evaluate(e=>new Promise((resolve,reject)=>{if(e.value==='5')return resolve();const timer=setInterval(()=>{if(e.value==='5'){clearInterval(timer);resolve()}},20);setTimeout(()=>{clearInterval(timer);reject(Error('iframe preference not synchronized'))},3000)}));
 await p.locator('#zaamdScreenOpen').click();await p.locator('#zaamdScreenReset').click();await p.locator('#zaamdScreenDone').click();
 assert.equal(await frame.locator('#cpuDifficultyBar').isVisible(),false);
 await frame.locator('[data-cpu-group=difficulty][data-value=GAMER]').click();
 await frame.locator('#gamerLevelButtons [data-level="3"]:not(:disabled)').waitFor();
 assert.equal(await frame.locator('#gamerLevelButtons button:not(:disabled)').count(),3);
 await frame.locator('[data-cpu-group=cpuUnit][data-value=KING]').click();
 assert.equal(await frame.locator('#gamerLevelButtons button:not(:disabled)').count(),2);
 await frame.locator('[data-cpu-group=cpuUnit][data-value=KNIGHT]').click();
 assert.equal(await frame.locator('#gamerLevelButtons button:not(:disabled)').count(),1);
 await frame.locator('[data-cpu-group=cpuUnit][data-value=EMPEROR]').click();
 assert.equal(await frame.locator('#gamerLevelButtons button:not(:disabled)').count(),3);
 const f=p.frames().find(f=>f.url().includes('/practice?'));assert.ok(f);
 await f.waitForFunction(()=>document.getElementById('cpuStart').getBoundingClientRect().bottom<=innerHeight);
 assert.equal(await frame.locator('#cpuDifficultyBar').isVisible(),false);
 assert.equal(tickets.length,0);
 await frame.locator('#cpuStart').click();
 await f.waitForFunction(()=>!starting&&!busy&&game?.phase==='placement');
 assert.deepEqual(tickets,[{difficulty:'GAMER',level:3,cpuUnit:'EMPEROR'}]);
 // Enter a real battle through the normal placement controls.
 const slots=[27,31,32,33];
 for(const [i,name] of ['王','仕','護','闘'].entries()){
  await frame.getByRole('button',{name,exact:true}).click();
  await frame.locator('#pboard>button').nth(slots[i]).click();
 }
 await frame.getByRole('button',{name:'配置確定',exact:true}).click();
 await frame.locator('#game.battle-active #pboard').waitFor();
 await f.waitForFunction(()=>document.documentElement.style.getPropertyValue('--cpu-board-width')&&document.querySelector('main').hasAttribute('data-cpu-fit'));
 await p.waitForFunction(()=>document.querySelector('main').classList.contains('practice-battle'));
 // Wait for the actual parent and iframe resize cycle to settle after entering battle.
 await f.waitForFunction(()=>{const b=document.getElementById('pboard').getBoundingClientRect(),m=document.querySelector('main').getBoundingClientRect();return b.width>=290&&m.height<=innerHeight+1});
 await p.waitForFunction(()=>document.documentElement.scrollHeight<=innerHeight+2);
 assert.ok(await frame.locator('#zaamdScreenOpen').isVisible());
 assert.ok(await p.locator('#cancelMatch').isVisible());
 assert.equal(await p.locator('.footer-note').isVisible(),false);
 await frame.locator('#zaamdScreenOpen').click();
 const fullSupported=await p.evaluate(()=>!!(document.fullscreenEnabled&&document.documentElement.requestFullscreen));
 assert.equal(await frame.locator('#zaamdScreenFull').isVisible(),fullSupported);
 await frame.locator('#zaamdScreenDone').click();


 const fit=await f.evaluate(()=>{const b=document.getElementById('pboard').getBoundingClientRect(),m=document.querySelector('main').getBoundingClientRect();return {width:b.width,height:b.height,mainWidth:m.width,mainHeight:m.height,frameHeight:innerHeight}});
 assert.equal(await frame.locator('#pboard>button').count(),35);
 assert.ok(fit.width>=290&&fit.width<=fit.mainWidth&&fit.mainHeight<=fit.frameHeight+1,JSON.stringify(fit));
 console.log('CPU battle measured layout',fit);


 async function assertActualSelectionAndDialogue(battleFrame){
  await battleFrame.waitForFunction(()=>!busy&&game?.battle?.turn===(game.white===session.seat?'white':'black'),{},{timeout:30000});
  const before=await battleFrame.evaluate(()=>{const b=document.getElementById('pboard').getBoundingClientRect();return {width:b.width,top:b.top}});
  const index=await battleFrame.evaluate(()=>game.battle.actions.find(a=>Number.isInteger(a.a)&&a.a>=0&&a.a<35&&game.battle.cells[a.a]?.at(-1)?.side===game.battle.turn)?.a);
  assert.ok(Number.isInteger(index),'actual selectable unit');
  await battleFrame.locator('#pboard>button').nth(index).click();
  const selected=await battleFrame.evaluate(()=>{const b=document.getElementById('pboard').getBoundingClientRect(),a=document.getElementById('battle-actions'),f=window.frameElement.getBoundingClientRect();return {width:b.width,top:b.top,commands:a?.children.length||0,bottom:a?.getBoundingClientRect().bottom||0,frameHeight:innerHeight,screenBottom:f.top+(a?.getBoundingClientRect().bottom||0),viewport:Math.min(parent.innerHeight,parent.visualViewport?.height||parent.innerHeight),childScroll:scrollY,parentScroll:parent.scrollY}});
  console.log('CPU actual selection visibility',JSON.stringify(selected));
  assert.ok(selected.commands>0&&selected.bottom<=selected.frameHeight+1&&selected.screenBottom<=selected.viewport+1&&selected.childScroll===0&&selected.parentScroll===0,JSON.stringify(selected));
  assert.ok(Math.abs(before.width-selected.width)<1&&Math.abs(before.top-selected.top)<1,JSON.stringify({before,selected}));
  await battleFrame.addScriptTag({content:readFileSync('battle-effects.js','utf8')});
  const dialogue=await battleFrame.evaluate(async()=>{
   window.ZaamdPilotDialogue.setEnabled(true);
   const board=document.getElementById('pboard'),measure=()=>{const current=document.getElementById('pboard');if(!current?.isConnected)throw Error('live board missing');const b=current.getBoundingClientRect();if(b.width<=0)throw Error('live board not visible');return {width:b.width,top:b.top,childScroll:scrollY,parentScroll:parent.scrollY}},before=measure();
   const task=window.ZaamdPilotDialogue.run(board,{k:'knight'},'transform',{remote:true,form:2},false,()=>true,async()=>{renderGame()});
   await new Promise(resolve=>setTimeout(resolve,120));
   const panel=document.querySelector('.zaamd-pilot-dialogue'),during=measure(),visible=panel&&getComputedStyle(panel).visibility==='visible';
   await task;return {before,during,after:measure(),visible};
  });
  console.log('CPU actual pilot dialogue stability',JSON.stringify(dialogue));
  assert.ok(dialogue.visible,JSON.stringify(dialogue));
  assert.deepEqual(dialogue.during,dialogue.before);assert.deepEqual(dialogue.after,dialogue.before);
 }
 async function assertCommandsFit(battleFrame){
  const result=await battleFrame.evaluate(async()=>{
   const a=document.getElementById('battle-actions'),old=[...a.childNodes],hidden=a.hidden;
   a.hidden=false;a.replaceChildren(...Array.from({length:6},(_,i)=>{const button=document.createElement('button');button.textContent=['選択解除','変形 弐式','変形 参式','格闘','射撃','制圧'][i];return button}));
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   const f=window.frameElement.getBoundingClientRect(),b=a.getBoundingClientRect(),bottom=Math.max(...[...a.children].map(el=>el.getBoundingClientRect().bottom)),v=Math.min(parent.innerHeight,parent.visualViewport?.height||parent.innerHeight);
   const result={actionBottom:bottom,frameHeight:innerHeight,screenBottom:f.top+bottom,viewport:v,boardWidth:document.getElementById('pboard').getBoundingClientRect().width,childScroll:scrollY,parentScroll:parent.scrollY};
   a.replaceChildren(...old);a.hidden=hidden;return result;
  });
  console.log('CPU six-command visibility',JSON.stringify(result));
  assert.ok(result.actionBottom<=result.frameHeight+1&&result.screenBottom<=result.viewport+1&&result.childScroll===0&&result.parentScroll===0,JSON.stringify(result));
 }
 async function assertStableBattleBoard(battleFrame){
  const sizes=await battleFrame.evaluate(async()=>{
   const board=()=>{const b=document.getElementById('pboard').getBoundingClientRect(),f=window.frameElement.getBoundingClientRect();return {width:b.width,top:f.top+b.top,frameHeight:f.height,parentScroll:parent.scrollY,childScroll:scrollY}};
   const game=document.getElementById('game'),measure=()=>new Promise(resolve=>setTimeout(()=>requestAnimationFrame(()=>resolve(board())),100));
   const initial=await measure(),panel=document.createElement('div');panel.style.height='85px';panel.textContent='command / dialogue layout fixture';game.append(panel);
   const expanded=await measure();panel.remove();const restored=await measure();
   return [initial,expanded,restored];
  });
  for(const v of sizes)for(const k of Object.keys(v))assert.ok(Math.abs(v[k]-sizes[0][k])<1,JSON.stringify(sizes));
  console.log('CPU board position and frame height stable',JSON.stringify(sizes));
 }
 await assertActualSelectionAndDialogue(f);
 await assertCommandsFit(f);
 await assertStableBattleBoard(f);

 // The ARENA parent is a separate layout from ONLINE; reproduce the reported path.
 await p.goto('https://setup.invalid/arena');
 await p.locator('#arenaSolo').click();
 await frame.locator('#cpuSetup').waitFor();
 await frame.locator('#cpuStart').click();
 const af=p.frames().find(f=>f.url().includes('/practice?'));assert.ok(af);
 await af.waitForFunction(()=>!starting&&!busy&&game?.phase==='placement');
 for(const [i,name] of ['王','仕','護','闘'].entries()){
  await frame.getByRole('button',{name,exact:true}).click();
  await frame.locator('#pboard>button').nth(slots[i]).click();
 }
 await frame.getByRole('button',{name:'配置確定',exact:true}).click();
 await frame.locator('#game.battle-active #pboard').waitFor();
 await p.waitForFunction(()=>document.querySelector('main').classList.contains('arena-solo-battle'));
 await af.waitForFunction(()=>document.getElementById('pboard').getBoundingClientRect().width>=288);
 await p.waitForFunction(()=>document.documentElement.scrollHeight<=innerHeight+2);
 assert.equal(await p.locator('#zaamdScreenOpen').isVisible(),false);
 assert.ok(await frame.locator('#zaamdScreenOpen').isVisible());
 assert.ok(await p.locator('#arenaBack').isVisible());
 assert.equal(await frame.locator('#battle-actions').isVisible(),false);
 const arenaFit=await af.evaluate(()=>{const b=document.getElementById('pboard').getBoundingClientRect(),r=document.querySelector('.resign').getBoundingClientRect(),c=document.getElementById('cpuRestart').getBoundingClientRect();return {width:b.width,footerAligned:Math.abs(r.top-c.top)<5}});
 assert.ok(arenaFit.footerAligned,JSON.stringify(arenaFit));
 console.log('ARENA CPU actual battle layout',arenaFit);
 await assertActualSelectionAndDialogue(af);
 await assertCommandsFit(af);
 await assertStableBattleBoard(af);
 p.once('dialog',d=>d.accept());await p.locator('#arenaBack').click();await p.locator('#arenaMenu').waitFor();
 assert.ok(await p.locator('#zaamdScreenOpen').isVisible());
 assert.deepEqual(errors,[]);
 console.log('Bundled Worker browser source, actual ONLINE iframe height, single difficulty selection, level selection and one ticket on START passed');
}finally{await browser.close()}
