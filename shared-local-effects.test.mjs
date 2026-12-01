import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright-core';
const source=readFileSync('index.html','utf8'),anchor="$('lcOpen').onclick=";
assert.equal(source.split(anchor).length,2);
const html=source.replace(anchor,()=> "window.localEffectsTest={fixture:(kind)=>{clearInterval(timer);phase='play';turn='white';round=1;sel=null;mode='';cells=Array.from({length:35},()=>[]);cells[34]=[piece('core_2','white')];cells[0]=[piece('core_2','black')];cells[17]=[piece(kind==='transform'?'knight':'fighter','white')];cells[11]=[piece('soldier','black')];cells[29]=[piece('soldier','black')];if(kind==='merge')cells[11]=[piece('soldier','white')];if(kind==='melee')cells[12]=[piece('soldier','black')];if(kind==='win'){cells[11]=[piece('core_2','black')];score.white=1.5}else score.white=0;score.black=0;clock={white:900,black:900};last=Date.now();deadline=last+90000;render()},state:()=>({phase,turn,clock:{...clock},round,deadline,last,busy:lcBusy,cells:structuredClone(cells),score:{...score}})};"+anchor);
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
const p=await browser.newPage({viewport:{width:360,height:800},isMobile:true,hasTouch:true});const errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.route('**/*',r=>{const u=new URL(r.request().url());if(u.pathname==='/battle-effects.js')return r.fulfill({contentType:'application/javascript',body:readFileSync('battle-effects.js','utf8')});return u.pathname==='/'?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.abort()});
await p.goto('https://effects.invalid/');await p.locator('#trOpen').click();await p.locator('#trStart').click();
await p.evaluate(()=>{window.events=[];const snd=window.ZaamdBattleSound,play=snd.play;snd.play=name=>{events.push(name);play(name)}});
await p.locator('#trSE').click();assert.equal(await p.locator('#trSE').getAttribute('aria-pressed'),'false');await p.locator('#trSE').click();assert.equal(await p.locator('#trSE').getAttribute('aria-pressed'),'true');
await p.getByRole('button',{name:'つぎへ',exact:true}).click();await p.getByRole('button',{name:'つぎへ',exact:true}).click();await p.locator('#trBoard button').nth(33).click();await p.locator('#trBoard button').nth(22).click();await p.locator('.zaamd-effect-layer').waitFor();await p.waitForFunction(()=>!trBusy);assert.equal(await p.evaluate(()=>trCells[22].at(-1).k),'fighter');assert.equal(await p.evaluate(()=>trCells[18].at(-1).k),'king');assert.ok((await p.evaluate(()=>events)).includes('move'));
await p.locator('#trBack').click();await p.locator('#trBack').click();await p.locator('#lcOpen').click();await p.getByRole('button',{name:'KING',exact:true}).click();await p.getByRole('button',{name:'KNIGHT',exact:true}).click();await p.getByRole('button',{name:'先攻 WHITE',exact:true}).click();
assert.equal(await p.evaluate(()=>document.getElementById('bgm').volume),.24);assert.equal(await p.locator('#lcSE').getAttribute('aria-pressed'),'true');
const board=p.locator('#lcBoard button'),state=()=>p.evaluate(()=>localEffectsTest.state()),fixture=k=>p.evaluate(k=>localEffectsTest.fixture(k),k);
await fixture('transform');await board.nth(17).click();await p.getByRole('button',{name:'変形 2',exact:true}).click();await p.locator('.zaamd-transform-piece').waitFor();assert.match(await p.locator('.zaamd-transform-piece').getAttribute('src'),/white_knight_2\.png$/);assert.equal((await state()).turn,'white');await p.waitForFunction(()=>!localEffectsTest.state().busy);assert.equal((await state()).cells[17][0].form,2);assert.equal((await state()).cells[17][0].lv,1);assert.equal((await state()).turn,'black');assert.ok((await p.evaluate(()=>events)).includes('transform_land'));await fixture('move');await board.nth(17).click();const originalBoard=await p.locator('#lcBoard').boundingBox();await board.nth(21).click();await p.locator('.zaamd-pilot-dialogue').first().waitFor();assert.equal(await p.locator('.zaamd-pilot-dialogue').count(),2);assert.deepEqual(await p.locator('#lcBoard').boundingBox(),originalBoard);await p.waitForFunction(()=>[...document.querySelectorAll('.zaamd-pilot-line')].every(e=>e.textContent==='急かすなよ。'));assert.equal(await p.locator('.zaamd-pilot-dialogue[data-side=black]').evaluate(e=>getComputedStyle(e).transform),'matrix(-1, 0, 0, -1, 0, 0)');assert.equal(await p.locator('.zaamd-pilot-dialogue[data-side=white]').evaluate(e=>getComputedStyle(e).transform),'none');assert.equal(await p.locator('.zaamd-effect-layer').count(),0);await p.locator('.zaamd-effect-layer').waitFor();assert.equal((await state()).turn,'white');assert.equal((await state()).cells[17][0].k,'fighter');await p.waitForFunction(()=>!localEffectsTest.state().busy);assert.equal((await state()).cells[21][0].k,'fighter');assert.equal((await state()).turn,'black');
await fixture('merge');await board.nth(17).click();await board.nth(11).click();await p.getByRole('button',{name:'合流',exact:true}).click();await p.waitForFunction(()=>!localEffectsTest.state().busy);assert.equal((await state()).cells[11].length,2);
await fixture('melee');await board.nth(17).click();await board.nth(11).click();await p.getByRole('button',{name:'格闘',exact:true}).click();await p.waitForFunction(()=>!localEffectsTest.state().busy);assert.equal((await state()).cells[11][0].k,'fighter');assert.equal((await state()).cells[11][0].lv,2);
await fixture('win');await board.nth(17).click();await board.nth(11).click();await p.getByRole('button',{name:'射撃',exact:true}).click();await p.locator('.zaamd-effect-layer').waitFor();assert.equal(await p.getByRole('dialog').count(),0);await p.getByRole('dialog').waitFor();assert.equal((await state()).score.white,3);assert.equal((await state()).cells[17][0].lv,2);const ev=await p.evaluate(()=>events);assert.ok(ev.includes('merge')&&ev.includes('melee')&&ev.includes('shoot')&&ev.includes('impact'));
// Verify all four combinations: type audio only when both toggles are on.
await p.evaluate(()=>{window.typeCalls=0;const original=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){if(this.src.startsWith('data:audio/')){typeCalls++;return Promise.resolve()}return original.call(this)}});
for(const [dialogue,se] of [[true,true],[true,false],[false,true],[false,false]]){
 await fixture('move');
 for(const [id,on] of [['lcDialogue',dialogue],['lcSE',se]])if((await p.locator('#'+id).getAttribute('aria-pressed'))!==String(on))await p.locator('#'+id).click();
 await p.evaluate(()=>{typeCalls=0;events.length=0});
 await board.nth(17).click();await board.nth(21).click();
 if(dialogue){await p.locator('.zaamd-pilot-dialogue').first().waitFor();assert.equal(await p.locator('.zaamd-pilot-dialogue').count(),2)}else{await p.locator('.zaamd-effect-layer').waitFor();assert.equal(await p.locator('.zaamd-pilot-dialogue').count(),0)}
 await p.waitForFunction(()=>!localEffectsTest.state().busy);
 assert.equal(await p.evaluate(()=>typeCalls),dialogue&&se?1:0);
 assert.equal((await state()).turn,'black');
 assert.equal(await p.evaluate(()=>localStorage.getItem('zaamd-web.pilot-dialogue')),dialogue?'on':'off');
 assert.equal(await p.evaluate(()=>localStorage.getItem('zaamd-web.battle-se')),se?'on':'off');
}
await p.reload();assert.equal(await p.evaluate(()=>ZaamdPilotDialogue.isEnabled()),false);assert.equal(await p.evaluate(()=>ZaamdBattleSound.isEnabled()),false);
assert.deepEqual(errors,[]);console.log('Training scripted moves, local move, merge, melee, shot and victory ordering passed');
}finally{await browser.close()}
