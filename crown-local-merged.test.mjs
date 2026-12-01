import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright-core';
const source=readFileSync('index.html','utf8');
const anchor="$('lcOpen').onclick=";
assert.equal(source.split(anchor).length,2);
const html=source.replace(anchor,()=> "window.testMergedCrown=()=>{clearInterval(timer);phase='play';cells[12]=[piece('emperor','black'),piece('cannon','black')];cells[22]=[piece('knight','white'),piece('scholar','white')];cells[7]=[piece('emperor','black')];cells[27]=[piece('knight','white')];render()};"+anchor);
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 const p=await browser.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true});const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>new URL(r.request().url()).pathname==='/battle-effects.js'?r.fulfill({contentType:'application/javascript',body:readFileSync('battle-effects.js','utf8')}):new URL(r.request().url()).pathname==='/'?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.abort());
 await p.goto('https://crown.invalid/');await p.locator('#lcOpen').click();
 await p.getByRole('button',{name:'KNIGHT',exact:true}).click();await p.getByRole('button',{name:'EMPEROR',exact:true}).click();await p.getByRole('button',{name:'先攻 WHITE',exact:true}).click();
 await p.evaluate(()=>window.testMergedCrown());
 const board=p.locator('#lcBoard button'),rot='matrix(-1, 0, 0, -1, 0, 0)';
 for(const [i,expected] of [[12,rot],[22,'none']]){
  const cell=board.nth(i);assert.equal(await cell.locator('.tr-state').textContent(),'合流');
  const crown=cell.locator('.tr-stack-label .piece-crown');assert.equal(await crown.count(),1);assert.equal(await crown.textContent(),'♛ 1.5');
  assert.equal(await crown.evaluate(e=>getComputedStyle(e).transform),'none');
  assert.equal(await cell.locator('.tr-stack-label').evaluate(e=>getComputedStyle(e).transform),expected);
 }
 for(const [i,expected] of [[0,rot],[7,rot],[27,'none'],[30,'none']]){
  const crown=board.nth(i).locator(':scope > .piece-crown-solo');assert.equal(await crown.textContent(),'♛ 1.5');assert.equal(await crown.evaluate(e=>getComputedStyle(e).transform),expected);
 }
 assert.deepEqual(errors,[]);console.log('Local merged crown follows label orientation; white/black standalone crowns unchanged.');
}finally{await browser.close()}
