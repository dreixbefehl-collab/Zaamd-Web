import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const {chromium}=process.env.CHROME_BIN?await import('playwright-core'):await import('playwright');
import {missionWatchPage,watchPage,liveWatchPage,withWatchAudio} from './rear-line-watch-page.mjs';
import {makeArenaWatchPage} from './arena-live-page.mjs';
import {ranges} from './friend-battle.mjs';
import {withScreenSettings} from './screen-settings.mjs';
const origin='https://mission-watch.invalid',asset='https://dreixbefehl-collab.github.io/Zaamd-Web/',id='aaaaaaaa-1111-4222-8333-bbbbbbbbbbbb';
const csp="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline' "+asset+"battle-effects.js; connect-src 'self' wss: ws:; img-src "+asset+"assets/pieces/ "+asset+"assets/pilots/; media-src "+asset+"; frame-ancestors 'none'; base-uri 'none'";
const worker=readFileSync('friend-worker.js','utf8');assert.ok(worker.includes(csp),'production CSP matches test');
const audio=Buffer.alloc(44+8000*2*30);
audio.write('RIFF',0);audio.writeUInt32LE(audio.length-8,4);audio.write('WAVEfmt ',8);audio.writeUInt32LE(16,16);audio.writeUInt16LE(1,20);audio.writeUInt16LE(1,22);audio.writeUInt32LE(8000,24);audio.writeUInt32LE(16000,28);audio.writeUInt16LE(2,32);audio.writeUInt16LE(16,34);audio.write('data',36);audio.writeUInt32LE(audio.length-44,40);
const effectSource=readFileSync('battle-effects.js','utf8');
const portrait=execFileSync('unzip',['-p','Zaamd_Web_DATABASE_assets.zip','assets/pilots/attendant.webp']);assert.ok(portrait.length>0);
const browser=await chromium.launch({headless:true,...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN,args:['--no-sandbox']}:{})});
try{
 const page=await browser.newPage({viewport:{width:360,height:740}});
 const errors=[],music=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/violates the following Content Security Policy/.test(m.text()))errors.push(m.text())});
 await page.addInitScript(()=>{
  for(const k of ['training','mission01'])localStorage.setItem('zaamd-web.progress.v1.'+k,'1');
  window.WebSocket=class {constructor(url){this.url=url;window.testSocket=this;}close(){this.onclose?.({});}};
 });
 await page.route(origin+'/**',r=>r.fulfill({headers:{'Content-Type':'text/html','Content-Security-Policy':csp},body:withScreenSettings(missionWatchPage,'watch')}));
 await page.route(asset+'**',r=>{const path=new URL(r.request().url()).pathname;if(path.endsWith('/battle-effects.js'))return r.fulfill({contentType:'text/javascript',body:effectSource});if(path.endsWith('/assets/pilots/attendant.webp'))return r.fulfill({contentType:'image/webp',body:portrait});if(path.endsWith('.mp3')){music.push(path);return r.fulfill({contentType:'audio/wav',body:audio});}return r.fulfill({status:404,body:''})});
 await page.goto(origin+'/rear-mission-watch#'+id+',mission02');
 await page.waitForFunction(()=>!!window.testSocket);
 const cells=Array.from({length:35},()=>[]);
 const entries=[['king','王'],['servant','仕'],['guard','護'],['fighter','闘'],['knight','騎'],['scholar','博'],['general','将'],['officer','官'],['emperor','帝'],['cannon','砲'],['sword','剣'],['shield','盾'],['core_2','核'],['soldier','兵']];
 entries.forEach(([k],i)=>cells[i]=[{k,side:i%2?'white':'black',original:i%2?'white':'black',lv:1,form:k==='knight'?2:1}]);
 cells[15]=[{k:'soldier',side:'white',lv:1,form:1},{k:'knight',side:'white',lv:2,form:2}];
 const initial={cells,round:3,turn:'white',score:{white:0,black:0},result:null};
 const send=board=>page.evaluate(board=>window.testSocket.onmessage({data:JSON.stringify({type:'board',board})}),board);
 await send(initial);await page.locator('#watchBoard').waitFor();
 assert.equal(await page.locator('#watchBoard>div').count(),35);
 assert.deepEqual(await page.locator('.watch-piece-name').allTextContents(),[...entries.map(e=>e[1]),'兵/騎']);
 assert.equal(await page.locator('#watchBoard .stack img').count(),2);
 assert.equal(await page.locator('#watchBoard .watch-crown').count(),4);assert.match(await page.locator('#whiteScore').textContent(),/0 \/ 3/);
 const verifyRange=async (p,s,i)=>{await p.locator('#watchBoard>div').nth(i).click();const actual=await p.locator('#watchBoard>div').evaluateAll(nodes=>nodes.flatMap((n,j)=>n.classList.contains('watch-range-active')?[j]:[]));assert.deepEqual(actual,[...ranges(s,i)].filter(([,e])=>e.active).map(([j])=>j).sort((a,b)=>a-b));};
 await verifyRange(page,initial,4);await verifyRange(page,initial,15);await verifyRange(page,initial,0);await page.locator('#watchBoard>div').nth(0).click();assert.equal(await page.locator('.watch-range-active').count(),0);
 assert.match(await page.locator('#watchBoard .stack small').getAttribute('title'),/騎 弐式 Lv 2/);
 for(const viewport of [{width:320,height:580},{width:360,height:740},{width:393,height:780},{width:853,height:384}]){
  await page.setViewportSize(viewport);
  assert.ok(await page.locator('#watchBoard').evaluate(b=>[...b.querySelectorAll('small')].every(x=>x.scrollWidth<=x.clientWidth+1)&&b.getBoundingClientRect().left>=0&&b.getBoundingClientRect().right<=innerWidth+1));
  assert.ok(await page.locator('#watchAudioControls').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
 }
 await page.setViewportSize({width:360,height:740});
 await page.evaluate(()=>{window.cues=[];const original=window.ZaamdBattleSound.play;window.ZaamdBattleSound.play=cue=>{window.cues.push(cue);original(cue)};});
 if(await page.locator('#watchAudioStart').isVisible())await page.locator('#watchAudioStart').click();
 await page.waitForFunction(()=>!document.getElementById('watchBgm').paused);
 assert.equal(await page.locator('#watchBgm').evaluate(a=>a.volume),.45);
 assert.ok(music.length>0);
 const changed=structuredClone(initial);changed.cells[14]=changed.cells[0];changed.cells[0]=[];changed.round=4;
 await send(changed);assert.deepEqual(await page.evaluate(()=>window.cues),['move']);
 await send(changed);assert.deepEqual(await page.evaluate(()=>window.cues),['move']);
 await page.evaluate(()=>{window.watchEffects=[];window.ZaamdBattleEffects.play=async(...args)=>{window.watchEffects.push(args.slice(1,5))}});
 const beforeAction={...changed,revision:1};await send(beforeAction);
 const afterAction=structuredClone(beforeAction);afterAction.revision=2;afterAction.turn='black';afterAction.cells[16]=afterAction.cells[1];afterAction.cells[1]=[];afterAction.lastAction={kind:'move',a:1,b:16,side:'white',revision:2};
 await send(afterAction);await page.locator('#watchDialogue .zaamd-pilot-dialogue img').waitFor();await page.waitForFunction(()=>document.querySelector('#watchDialogue img')?.naturalWidth>0);assert.equal(await page.locator('#watchBoard').evaluate(b=>b.__watchSnapshot.revision),1);assert.match(await page.locator('#watchDialogue img').getAttribute('src'),/assets\/pilots\/attendant\.webp$/);await page.waitForFunction(()=>document.querySelector('#watchBoard').__watchSnapshot?.revision===2);assert.match(await page.locator('#watchAction').textContent(),/WHITE.*仕.*移動/);assert.deepEqual(await page.evaluate(()=>window.watchEffects),[[1,16,'move','white']]);assert.equal(await page.locator('#watchDialogue button').count(),0);assert.deepEqual(await page.evaluate(()=>window.cues),['move','pilot_type']);
 await send(afterAction);assert.equal(await page.evaluate(()=>window.watchEffects.length),1);
 await page.locator('#watchSeToggle').click();assert.equal(await page.locator('#watchSeToggle').textContent(),'SE OFF');
 const removed=structuredClone(changed);removed.cells[14]=[];await send(removed);assert.deepEqual(await page.evaluate(()=>window.cues),['move','pilot_type']);
 await page.locator('#watchBgmToggle').click();assert.equal(await page.locator('#watchBgm').evaluate(a=>a.paused),true);
 await page.locator('#watchBgmToggle').click();await page.waitForFunction(()=>!document.getElementById('watchBgm').paused);
 await send({...removed,story:{asset:'attendant',name:'レイ・コール',line:'次へ進もう！'},stock:{white:2,black:1},display:{white:'PLAYER / KING',black:'CPU / KNIGHT',status:'残り3手'}});await page.locator('#watchStory img').waitFor();await page.waitForFunction(()=>document.querySelector('#watchStory img')?.naturalWidth>0&&document.querySelector('#watchStory p')?.textContent==='次へ進もう！');assert.match(await page.locator('#watchPublicInfo').textContent(),/残り3手/);assert.match(await page.locator('#whiteScore').textContent(),/兵 2/);assert.equal(await page.locator('#watchStory button').count(),0);
 await send({...removed,result:'white',resultReason:'目標達成'});assert.equal(await page.locator('#watchState').textContent(),'MISSION CLEAR ｜ 目標達成');assert.equal(await page.locator('#watchResult strong').textContent(),'CLEAR');assert.equal(await page.locator('#watchStory').isVisible(),false);assert.equal(await page.locator('#watchBgm').evaluate(a=>a.paused),true);
 assert.deepEqual(errors,[]);
 await page.goto('about:blank');await page.goto(origin+'/rear-mission-watch#'+id+',mission08');await page.waitForFunction(()=>document.getElementById('watchState').textContent.includes('未解禁'));assert.match(await page.locator('#watchState').textContent(),/未解禁/);assert.equal(await page.locator('#watchBoard').isVisible(),false);assert.equal(await page.locator('#watchBgm').evaluate(a=>a.paused),true);
 assert.ok(!watchPage.includes('id="watchBgm"'));
 for(const mode of ['normal','live','arena']){
  const p=await browser.newPage({viewport:{width:360,height:740}});const o='https://'+mode+'-watch.invalid';let reads=0;const failures=[];p.on('pageerror',e=>failures.push(e.message));
  await p.addInitScript(()=>{window.WebSocket=class{constructor(){window.testSocket=this}close(){this.onclose?.({})}}});
  await p.route(asset+'**',r=>{const path=new URL(r.request().url()).pathname;if(path.endsWith('/battle-effects.js'))return r.fulfill({contentType:'text/javascript',body:effectSource});if(path.endsWith('/assets/pilots/attendant.webp'))return r.fulfill({contentType:'image/webp',body:portrait});if(path.endsWith('.mp3'))return r.fulfill({contentType:'audio/wav',body:audio});return r.fulfill({status:404,body:''})});
  await p.route(o+'/**',r=>{const path=new URL(r.request().url()).pathname;if(path==='/rear-watch-api'){reads++;return r.fulfill({json:{snapshot:initial,pollMs:15000}})}return r.fulfill({headers:{'Content-Type':'text/html','Content-Security-Policy':csp.replace('assets/pieces/','assets/')},body:withScreenSettings(withWatchAudio(mode==='arena'?makeArenaWatchPage():mode==='live'?liveWatchPage():watchPage),'watch')})});
  await p.goto(o+'/watch#'+id);if(mode!=='normal'){await p.waitForFunction(()=>!!window.testSocket);await p.evaluate(s=>window.testSocket.onmessage({data:JSON.stringify({type:'board',snapshot:{...s,id:'aaaaaaaa-1111-4222-8333-bbbbbbbbbbbb',revision:1},profiles:{},audience:[]})}),initial)}
  await p.locator('#watchBoard').waitFor();await verifyRange(p,initial,4);if(await p.locator('#watchAudioStart').isVisible())await p.locator('#watchAudioStart').click();await p.waitForFunction(()=>!document.getElementById('watchBgm').paused);await verifyRange(p,initial,0);if(mode==='normal')assert.equal(reads,1);else{await p.evaluate(()=>{window.watchEffects=[];window.ZaamdBattleEffects.play=async(...args)=>{window.watchEffects.push(args.slice(1,5))}});await p.evaluate(s=>window.testSocket.onmessage({data:JSON.stringify({type:'board',snapshot:{...s,id:'aaaaaaaa-1111-4222-8333-bbbbbbbbbbbb',revision:2,turn:'black',lastAction:{kind:'move',a:1,b:16,side:'white',revision:2}}})}),initial);await p.locator('#watchDialogue .zaamd-pilot-dialogue img').waitFor();await p.waitForFunction(()=>document.querySelector('#watchDialogue img')?.naturalWidth>0);assert.match(await p.locator('#watchDialogue img').getAttribute('src'),/assets\/pilots\/attendant\.webp$/);await p.waitForFunction(()=>document.querySelector('#watchBoard').__watchSnapshot?.revision===2);assert.match(await p.locator('#watchAction').textContent(),/WHITE.*仕.*移動/);assert.deepEqual(await p.evaluate(()=>window.watchEffects),[[1,16,'move','white']]);if(mode==='arena'){await p.locator('#arenaFlip').click();assert.ok(await p.locator('#watchBoard').evaluate(b=>b.classList.contains('flipped')))}else{assert.equal(reads,0);await p.evaluate(s=>window.testSocket.onmessage({data:JSON.stringify({type:'board',snapshot:{...s,id:'aaaaaaaa-1111-4222-8333-bbbbbbbbbbbb',revision:5,turn:'white',lastAction:{kind:'move',a:1,b:16,side:'black',revision:5}}})}),initial);assert.equal(await p.evaluate(()=>window.watchEffects.length),1);assert.equal(await p.locator('#watchAction').textContent(),'');}}
  await p.evaluate(()=>window.dispatchEvent(new Event('pagehide')));assert.equal(await p.locator('#watchBgm').evaluate(a=>a.paused),true);assert.deepEqual(failures,[]);await p.close();
 }console.log('Mission spectator: Japanese names, stack labels, 4 viewports, actual SE library, local BGM playback, no duplicate SE, mute, result stop and unlock guard passed');
}finally{await browser.close();}
