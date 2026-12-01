import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright-core';
import vm from 'node:vm';
const original=readFileSync('mission.html','utf8');
assert.ok(readFileSync('index.html','utf8').includes('href="mission.html"'));
for(const m of original.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(m[1]);
const anchor='setup();})();';
assert.equal(original.split(anchor).length,2);
const html=original.replace(anchor,()=> "window.missionTest={state:()=>({turn,round,phase,score:{...score},cells:structuredClone(cells)}),fixture:(kind)=>{clearTimeout(cpuTimer);phase='play';sel=null;mode='';reviveChoice=null;round=kind==='limit'||kind==='win'?15:1;score={white:kind==='win'?1.5:0,black:0};cells=Array.from({length:35},()=>[]);cells[0]=[piece('core_2','black')];cells[30]=[piece('core_2','white')];cells[12]=[piece('soldier','white')];if(kind==='win'){cells[7]=[piece('core_2','black')]}if(kind==='cpu'){cells[7]=[piece('soldier','black')];turn='black'}else turn='white';render()},cpuAct,end};"+anchor);
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
const p=await browser.newPage({viewport:{width:360,height:800},isMobile:true,hasTouch:true});const errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.route('**/*',r=>new URL(r.request().url()).pathname==='/mission.html'?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.abort());
await p.goto('https://mission.invalid/mission.html');const board=p.locator('#lcBoard button');const state=()=>p.evaluate(()=>window.missionTest.state());
assert.equal(await board.count(),35);assert.equal((await state()).cells.flat().length,20);assert.equal((await state()).round,1);assert.ok((await p.locator('#lcStatus').innerText()).includes('15 手'));assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
await board.nth(25).click();await board.nth(20).click();assert.equal((await state()).turn,'black');await board.nth(21).click();assert.equal((await state()).cells[21].length,0);
await p.waitForFunction(()=>window.missionTest.state().turn==='white');assert.equal((await state()).round,2);
await p.evaluate(()=>window.missionTest.fixture('cpu'));await p.evaluate(()=>window.missionTest.cpuAct());assert.equal((await state()).turn,'white');assert.equal((await state()).cells[12].at(-1).side,'black');
await p.evaluate(()=>window.missionTest.fixture('limit'));await board.nth(12).click();await board.nth(11).click();await p.getByRole('dialog').waitFor();assert.ok((await p.getByRole('dialog').innerText()).includes('FAILED'));
await p.getByRole('button',{name:'もう一度挑戦'}).click();assert.equal((await state()).round,1);
await p.evaluate(()=>window.missionTest.fixture('win'));await board.nth(12).click();await board.nth(7).click();await p.getByRole('button',{name:'射撃',exact:true}).click();await p.getByRole('dialog').waitFor();assert.ok((await p.getByRole('dialog').innerText()).includes('CLEAR'));assert.equal((await state()).score.white,3);
assert.deepEqual(errors,[]);console.log('Mission: fixed opening, legal CPU move, input lock, final move loss/win priority, retry passed');
}finally{await browser.close()}
