import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright-core';
import vm from 'node:vm';
const original=readFileSync('mission.html','utf8');
assert.ok(readFileSync('index.html','utf8').includes('id="trMissionLink" href="mission.html?v=continue1"'));
for(const m of original.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(m[1]);
const anchor="if(progressRead('training'))intro();else location.replace('index.html#training');})();";assert.equal(original.split(anchor).length,2);
const html=original.replace(anchor,()=> "window.missionTest={state:()=>({turn,round,phase,patrol,stock:{...stock},cells:structuredClone(cells)}),fixture:(kind)=>{setRetryHint(false);setup();clearTimeout(cpuTimer);cells=Array.from({length:35},()=>[]);cells[2]=[piece('knight','black')];cells[32]=[piece('fighter','white')];if(kind==='danger'){cells[32]=[];cells[7]=[piece('fighter','white')];turn='black'}if(kind==='respawn'){turn='black'}if(kind==='patrol'){cells[32]=[];cells[30]=[piece('fighter','white')];cells[27]=[piece('soldier','black')];turn='black'}if(kind==='lateral'){cells[32]=[];cells[34]=[piece('fighter','white')];cells[27]=[piece('soldier','black')];cells[26]=[piece('soldier','white')];turn='black'}if(kind==='knightSoldier'){cells[7]=[piece('soldier','white')];cells[17]=[piece('soldier','black')];turn='black'}if(kind==='suppressedSoldier'){cells[32]=[];cells[22]=[piece('soldier','black'),piece('fighter','white')];turn='black'}if(kind==='multipleSoldiers'){cells[32]=[];cells[34]=[piece('fighter','white')];cells[11]=[piece('soldier','black')];cells[13]=[piece('soldier','black')];turn='black'}if(kind==='limit'){round=10;cells[9]=[piece('soldier','white')];cells[28]=[piece('soldier','white')];cells[7]=[piece('soldier','black')]}if(kind==='escape'){setRetryHint(true);round=10;cells[32]=[];cells[6]=[piece('fighter','white')]}if(kind==='kill'){cells[32]=[];cells[8]=[piece('fighter','white')];cells[8][0].lv=2}if(kind==='stock'){cells[32]=[];cells[17]=[piece('fighter','white')];cells[11]=[piece('soldier','black')]}render()},cpuAct,end};"+anchor);
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
const p=await browser.newPage({viewport:{width:360,height:800},isMobile:true,hasTouch:true});p.setDefaultTimeout(8000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.route('**/*',r=>{const u=new URL(r.request().url());if(u.pathname==='/battle-effects.js')return r.fulfill({contentType:'application/javascript',body:readFileSync('battle-effects.js','utf8')});return u.pathname==='/mission.html'?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.abort()});
await p.addInitScript(()=>localStorage.setItem('zaamd-web.progress.v1.training','1'));await p.goto('https://mission.invalid/mission.html');const narration=p.locator('#missionNarration');assert.equal(await narration.isVisible(),false);assert.equal(await p.locator('#introSound').getAttribute('aria-pressed'),'true');await p.getByRole('button',{name:'タップして説明を表示'}).click();await p.waitForFunction(()=>document.querySelector('#missionNarration span').textContent.length>0);assert.ok((await narration.innerText()).trim().length<30);await p.getByRole('button',{name:'全文表示',exact:true}).click();assert.equal(await narration.locator('span').count(),7);assert.equal(await narration.locator('span').nth(5).innerText(),'残された猶予は10ターン。');assert.equal(await p.locator('#introSkip').isDisabled(),true);assert.equal(await p.evaluate(()=>[...document.querySelectorAll('#missionNarration span')].every(e=>e.scrollWidth<=e.clientWidth)),true);assert.equal(await p.locator('#introSound').getAttribute('aria-pressed'),'true');await p.locator('#introSound').click();assert.equal(await p.locator('#introSound').getAttribute('aria-pressed'),'false');assert.equal(await p.locator('#introBattleSE').getAttribute('aria-pressed'),'true');await p.locator('#introBattleSE').click();assert.equal(await p.locator('#introBattleSE').getAttribute('aria-pressed'),'false');await p.locator('#introBattleSE').click();await p.getByRole('button',{name:'MISSION START',exact:true}).click();
assert.equal(await p.locator('#battleSE').getAttribute('aria-pressed'),'true');assert.equal(await p.locator('#missionDialogue').getAttribute('aria-pressed'),'true');await p.locator('#missionDialogue').click();assert.equal(await p.locator('#introDialogue').getAttribute('aria-pressed'),'false');assert.equal(await p.evaluate(()=>ZaamdPilotDialogue.isEnabled()),false);await p.locator('#missionDialogue').click();assert.equal(await p.locator('#introDialogue').getAttribute('aria-pressed'),'true');
await p.evaluate(()=>{window.soundEvents=[];const audio=window.ZaamdBattleSound,original=audio.play;audio.play=name=>{window.soundEvents.push(name);original(name)};});
await p.locator('#battleSE').click();assert.equal(await p.evaluate(()=>window.ZaamdBattleSound.isEnabled()),false);assert.equal(await p.evaluate(()=>localStorage.getItem('zaamd-web.battle-se')),'off');
await p.locator('#battleSE').click();assert.equal(await p.evaluate(()=>window.ZaamdBattleSound.isEnabled()),true);
const board=p.locator('#lcBoard button'),state=()=>p.evaluate(()=>window.missionTest.state()),fixture=k=>p.evaluate(k=>window.missionTest.fixture(k),k);
assert.equal(await board.count(),35);assert.equal((await state()).cells.flat().length,3);assert.equal((await state()).cells[2][0].k,'knight');assert.equal((await state()).cells[7][0].k,'soldier');assert.equal((await state()).cells[32][0].k,'fighter');assert.equal((await state()).round,1);assert.ok((await p.locator('#lcStatus').innerText()).includes('10 手'));assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
const retryHint=p.locator('#mission01RetryHint'),retryKey='zaamd-web.mission01.retry-hint.v1';
assert.equal(await retryHint.count(),0);
async function verifyRetryHint(){
 await retryHint.waitFor();
 assert.deepEqual(await retryHint.locator('li').allTextContents(),['敵の駒をタップして、行動範囲を確認しよう！','騎の行動範囲に入らないように進もう！']);
 assert.equal((await state()).phase,'hint');
 assert.equal((await state()).round,1);
 assert.ok(await retryHint.evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1}));
 const before=await state();await board.nth(32).evaluate(el=>el.click());assert.deepEqual(await state(),before);
 await retryHint.getByRole('button',{name:'OK',exact:true}).click();
 assert.equal((await state()).phase,'play');assert.equal(await retryHint.count(),0);
 await board.nth(2).click();assert.ok(await p.locator('#lcBoard .tr-range.active').count()>0);
 await board.nth(2).click();
}
// Real opening: fighter moves diagonally, patrol advances one.
await board.nth(32).click();const originalBoard=await p.locator('#lcBoard').boundingBox();await board.nth(26).click();await p.locator('.zaamd-pilot-dialogue').waitFor();assert.equal(await p.locator('.zaamd-pilot-dialogue').count(),1);assert.deepEqual(await p.locator('#lcBoard').boundingBox(),originalBoard);await p.waitForFunction(()=>document.querySelector('.zaamd-pilot-line')?.textContent==='急かすなよ。');await p.waitForFunction(()=>window.missionTest.state().turn==='black');await p.waitForFunction(()=>window.missionTest.state().turn==='white');assert.equal((await state()).cells[12][0].k,'soldier');assert.equal((await state()).round,2);assert.ok((await p.evaluate(()=>window.soundEvents)).includes('move'));
// Continue from the real opening to a complete escape with no injected board state.
for(const [a,b] of [[26,20],[20,11],[11,0]]){
 await board.nth(a).click();await board.nth(b).click();
 await p.waitForFunction(()=>{const s=window.missionTest.state();return !document.body.classList.contains('mission-animating')&&(s.phase==='end'||s.turn==='white'&&document.querySelector('.mission-animating')===null&&document.getElementById('lcStatus').textContent.includes('あなたの手番'))});await p.waitForTimeout(1200);
}
assert.ok((await p.getByRole('dialog').innerText()).includes('CLEAR'));
assert.equal((await state()).round,4);
// Knight takes priority over respawn.
await fixture('danger');await p.evaluate(()=>window.missionTest.cpuAct());await p.locator('.zaamd-effect-layer').waitFor();assert.equal(await p.getByRole('dialog').count(),0);assert.equal(await p.evaluate(()=>document.getElementById('bgm').volume),.24);await p.getByRole('dialog').waitFor();assert.ok((await p.getByRole('dialog').innerText()).includes('FAILED'));assert.equal((await state()).cells.flat().some(q=>q.k==='soldier'),false);assert.ok((await p.evaluate(()=>window.soundEvents)).includes('melee'));assert.equal(await p.evaluate(()=>document.getElementById('bgm').volume),.24);
assert.equal(await p.evaluate(k=>localStorage.getItem(k),retryKey),'1');
assert.equal(await retryHint.count(),0);
await p.getByRole('button',{name:'もう一度挑戦',exact:true}).click();await verifyRetryHint();
assert.equal((await state()).cells.flat().length,3);
// Respawn.
await fixture('respawn');await p.evaluate(()=>window.missionTest.cpuAct());assert.equal((await state()).cells[7][0].k,'soldier');
// Patrol reaches end then returns.
await fixture('patrol');await p.evaluate(()=>window.missionTest.cpuAct());await p.waitForFunction(()=>window.missionTest.state().turn==='white');assert.equal((await state()).cells[32][0].k,'soldier');await p.evaluate(()=>window.missionTest.end());await p.waitForFunction(()=>window.missionTest.state().turn==='white');assert.equal((await state()).cells[27][0].k,'soldier');
// CPU attacks white soldiers and then patrols the new column.
await fixture('lateral');await p.evaluate(()=>window.missionTest.cpuAct());await p.waitForFunction(()=>window.missionTest.state().turn==='white');assert.equal((await state()).cells[26][0].side,'black');assert.equal((await state()).cells[27].length,0);await p.evaluate(()=>window.missionTest.end());await p.waitForFunction(()=>window.missionTest.state().turn==='white');assert.equal((await state()).cells[31][0].side,'black');
await fixture('knightSoldier');await p.evaluate(()=>window.missionTest.cpuAct());await p.waitForFunction(()=>window.missionTest.state().turn==='white');assert.equal((await state()).cells[7][0].k,'knight');assert.equal((await state()).cells[2].length,0);await p.evaluate(()=>window.missionTest.end());await p.waitForFunction(()=>window.missionTest.state().turn==='white');assert.equal((await state()).cells[7][0].k,'knight');
// Kill a soldier, earn stock, deploy.
await fixture('stock');await board.nth(17).click();await board.nth(11).click();await p.getByRole('button',{name:'射撃',exact:true}).click();await p.waitForFunction(()=>window.missionTest.state().turn==='black');await p.waitForFunction(()=>window.missionTest.state().turn==='white');assert.equal((await state()).stock.white,1);const se=await p.evaluate(()=>window.soundEvents);assert.ok(se.indexOf('shoot')>=0&&se.indexOf('impact')>se.indexOf('shoot'));await p.getByRole('button',{name:'兵投入 1',exact:true}).click();await board.nth(30).click();assert.equal((await state()).stock.white,0);assert.equal((await state()).cells[30][0].side,'white');
// Suppressed soldier is replaced; multiple free patrols make exactly one move.
await fixture('suppressedSoldier');await p.evaluate(()=>window.missionTest.cpuAct());assert.equal((await state()).cells[7][0].k,'soldier');assert.equal((await state()).cells[22].length,2);assert.equal((await state()).cells[22][0].replacementIssued,true);
await fixture('multipleSoldiers');await p.evaluate(()=>window.missionTest.cpuAct());await p.waitForFunction(()=>window.missionTest.state().turn==='white');const patrols=(await state()).cells.flatMap((a,i)=>a.at(-1)?.k==='soldier'&&a.at(-1).side==='black'?[i]:[]);assert.ok(JSON.stringify(patrols)===JSON.stringify([13,16])||JSON.stringify(patrols)===JSON.stringify([11,18]));
// Time limit.
await fixture('limit');await board.nth(32).click();await board.nth(26).click();await p.getByRole('dialog').waitFor();assert.ok((await p.getByRole('dialog').innerText()).includes('FAILED'));assert.deepEqual((await state()).cells.slice(0,10).map(a=>a.at(-1)?.k),['core_2','officer','general','scholar','core_2','soldier','soldier','knight','soldier','soldier']);assert.equal((await state()).cells[17][0].k,'fighter');assert.deepEqual((await state()).cells.flatMap((a,i)=>a.some(q=>q.side==='white')?[i]:[]),[17]);assert.equal((await state()).cells.flat().length,11);assert.equal((await state()).stock.white,0);
assert.equal(await p.evaluate(k=>localStorage.getItem(k),retryKey),'1');
await p.reload();await p.locator('#introSound').click();await p.locator('#introRead').click();await p.locator('#introSkip').click();await p.locator('#missionStart').click();await verifyRetryHint();
// Arrival on move 10 wins before reinforcement.
await fixture('escape');assert.equal(await p.evaluate(k=>localStorage.getItem(k),retryKey),'1');await board.nth(6).click();await board.nth(0).click();await p.getByRole('dialog').waitFor();assert.ok((await p.getByRole('dialog').innerText()).includes('CLEAR'));assert.equal(await p.evaluate(k=>localStorage.getItem(k),retryKey),null);
// Defeating knight wins.
await fixture('kill');await board.nth(8).click();await board.nth(2).click();await p.getByRole('button',{name:'射撃',exact:true}).click();await p.getByRole('dialog').waitFor();assert.ok((await p.getByRole('dialog').innerText()).includes('CLEAR'));
await p.getByRole('button',{name:'もう一度挑戦'}).click();assert.equal((await state()).round,1);assert.equal((await state()).cells.flat().length,3);assert.equal(await retryHint.count(),0);assert.equal(await p.evaluate(k=>localStorage.getItem(k),retryKey),null);
assert.deepEqual(errors,[]);console.log('Mission 01 intro, opening, CPU priority, patrol reversal, respawn, stock, reinforcement and both win conditions passed');
}finally{await browser.close()}
