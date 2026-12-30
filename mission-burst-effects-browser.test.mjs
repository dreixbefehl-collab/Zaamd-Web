import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright-core';
import {withMissionWatchClient} from './rear-line-mission-client.mjs';
const files=['mission.html',...Array.from({length:7},(_,i)=>'mission0'+(i+2)+'.html'),'mission08win.html'];
const hook="window.burstTest={state:()=>({turn,phase,mode,animating,cells:structuredClone(cells),stock:{...stock}}),stop:()=>clearTimeout(cpuTimer),fixture:(side)=>{setup();actionEpoch++;document.querySelectorAll('.mission-story,.m3-hint,.lc-result').forEach(e=>e.remove());clearTimeout(cpuTimer);phase='play';turn=side;sel=null;mode='';const enemy=side==='white'?'black':'white';let found;outer:for(let a=0;a<35;a++)for(let b=0;b<35;b++)for(let c=b+1;c<35;c++){if(a===b||a===c)continue;cells=Array.from({length:35},()=>[]);cells[a]=[piece('king',side)];cells[b]=[piece('soldier',enemy)];cells[c]=[piece('soldier',enemy)];let first=firstShots(a);if(first.length){found={a,b:first[0],c:first[0]===b?c:b};break outer}}if(!found)throw Error('No legal burst fixture');const place=(k,s)=>{const i=cells.findIndex((x,i)=>i>=5&&!x.length);cells[i]=[piece(k,s)]};place('fighter','white');place('knight','white');place('knight','black');place('general','black');if(typeof bossKinds!=='undefined')for(const k of bossKinds)if(!cells.flat().some(p=>p.k===k&&p.side==='black'))place(k,'black');render();if(!firstShots(found.a).includes(found.b))throw Error('Fixture invalid');return found},cpu:(a,b,c)=>{const original=cpuChoose;cpuChoose=()=>({i:a,j:b,k:c,kind:'burst'});try{cpuAct()}finally{cpuChoose=original}}};";
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 for(const file of files){
  const raw=readFileSync(file,'utf8'),anchor=raw.lastIndexOf("if(progressRead('training')");assert.ok(anchor>0,file);
  const html=raw.slice(0,anchor)+hook+raw.slice(anchor);
  // Check the published mission-watch wrapper can still instrument the individual confirmed shots.
  const published=withMissionWatchClient(html,file.replace('.html','').replace(/^mission$/,'mission01'));
  const page=await browser.newPage({viewport:{width:360,height:800},isMobile:true,hasTouch:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(10000);
  const images=new Map();
  await page.route('**/*',r=>{const u=new URL(r.request().url());if(u.pathname==='/'+file)return r.fulfill({contentType:'text/html; charset=utf-8',body:published});if(u.pathname==='/battle-effects.js')return r.fulfill({contentType:'application/javascript',body:readFileSync('battle-effects.js','utf8')});if(/^\/assets\/pieces\/(white|black)_[a-z0-9_]+\.png$/.test(u.pathname)){if(!images.has(u.pathname))images.set(u.pathname,execFileSync('unzip',['-p','Zaamd_Web_DATABASE_assets.zip',u.pathname.slice(1)]));return r.fulfill({contentType:'image/png',body:images.get(u.pathname)})}return r.abort()});
  await page.addInitScript(()=>{for(const k of ['training','mission01','mission02','mission03','mission04','mission05','mission06','mission07','mission07win','mission07loss'])localStorage.setItem('zaamd-web.progress.v1.'+k,'1');localStorage.setItem('zaamd-web.pilot-dialogue','off');window.WebSocket=class{constructor(){this.readyState=0}close(){}}});
  await page.goto('https://mission.test/'+file);
  const prepare=side=>page.evaluate(side=>{const f=burstTest.fixture(side);window.events=[];window.sounds=[];if(!window.instrumented){window.instrumented=true;const original=ZaamdBattleEffects.play;ZaamdBattleEffects.play=async function(...args){const [board,a,b,kind]=args;events.push({a,b,kind,side:args[4],source:!!board.children[a].querySelector('img'),target:!!board.children[b].querySelector('img'),locked:document.body.classList.contains('mission-animating')});return original.apply(this,args)};const sound=ZaamdBattleSound.play;ZaamdBattleSound.play=function(name){sounds.push(name);return sound.call(this,name)}}return f},side);
  const board=page.locator('#lcBoard button'),state=()=>page.evaluate(()=>burstTest.state());
  const f=await prepare('white');await page.waitForFunction(()=>[...document.querySelectorAll('#lcBoard img')].every(i=>i.complete&&i.naturalWidth>0));
  await board.nth(f.a).click();await page.getByRole('button',{name:'連射',exact:true}).click();
  await board.nth(f.b).click();await page.locator('.zaamd-effect-layer').waitFor();assert.equal((await state()).cells[f.b].length,1,file+' first target survives during animation');
  await page.waitForFunction(()=>burstTest.state().mode==='連射2'&&!burstTest.state().animating);
  assert.equal((await state()).cells[f.b].length,0);assert.equal((await state()).cells[f.c].length,1);
  await board.nth(f.c).click();await page.locator('.zaamd-effect-layer').waitFor();assert.equal((await state()).cells[f.c].length,1);
  await page.waitForFunction(()=>burstTest.state().turn==='black'&&!burstTest.state().animating);await page.evaluate(()=>burstTest.stop());
  assert.equal((await state()).cells[f.c].length,0);assert.equal((await state()).stock.white,2);
  assert.deepEqual(await page.evaluate(()=>events.map(x=>[x.a,x.b,x.kind,x.side,x.source,x.target,x.locked])),[[f.a,f.b,'shoot','white',true,true,true],[f.a,f.c,'shoot','white',true,true,true]]);
  assert.deepEqual(await page.evaluate(()=>sounds.filter(x=>['shoot','impact'].includes(x))),['shoot','impact','shoot','impact']);
  if(file!=='mission.html'){
   const g=await prepare('black');await page.evaluate(g=>burstTest.cpu(g.a,g.b,g.c),g);await page.waitForFunction(()=>burstTest.state().turn==='white'&&!burstTest.state().animating);
   assert.equal((await state()).cells[g.b].length,0);assert.equal((await state()).cells[g.c].length,0);assert.equal((await state()).stock.black,2);
   assert.deepEqual(await page.evaluate(()=>events.map(x=>[x.a,x.b,x.kind,x.side,x.source,x.target,x.locked])),[[g.a,g.b,'shoot','black',true,true,true],[g.a,g.c,'shoot','black',true,true,true]]);
   assert.deepEqual(await page.evaluate(()=>sounds.filter(x=>['shoot','impact'].includes(x))),['shoot','impact','shoot','impact']);
  }
  assert.deepEqual(errors,[],file);console.log(file+' burst animation, sound and commit order passed');await page.close();
 }
}finally{await browser.close()}
