import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 const p=await browser.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true});const html=readFileSync('index.html','utf8');const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>new URL(r.request().url()).pathname==='/battle-effects.js'?r.fulfill({contentType:'application/javascript',body:readFileSync('battle-effects.js','utf8')}):new URL(r.request().url()).pathname==='/'?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.abort());
 await p.goto('https://crown.invalid/');await p.locator('#trOpen').click();await p.locator('#trStart').click();
 const check=async(board,indices)=>{for(const i of indices){const m=p.locator(board+' button').nth(i).locator(':scope > .piece-crown-solo');assert.equal(await m.count(),1);assert.equal(await m.textContent(),'♛ 1.5');const pos=await m.evaluate(e=>{const a=e.getBoundingClientRect(),b=e.parentElement.getBoundingClientRect(),s=getComputedStyle(e);return {l:a.left-b.left,t:a.top-b.top,r:b.right-a.right,d:b.bottom-a.bottom,rot:s.transform,f:parseFloat(s.fontSize)}});assert.ok(i>=15?pos.l<7&&pos.t<7:pos.r<7&&pos.d<7,JSON.stringify(pos));assert.equal(pos.rot,i>=15?'none':'matrix(-1, 0, 0, -1, 0, 0)');assert.ok(pos.f<=12);}};
 await check('#trBoard',[0,4,7,27,30,34]);assert.equal(await p.locator('#trBoard .piece-crown-solo').count(),6);
 await p.locator('#trBack').click();await p.locator('#trBack').click();await p.locator('#lcOpen').click();await p.getByRole('button',{name:'KING',exact:true}).click();await p.getByRole('button',{name:'KNIGHT',exact:true}).click();await p.getByRole('button',{name:'先攻 WHITE',exact:true}).click();await check('#lcBoard',[0,4,30,34]);assert.deepEqual(errors,[]);
 console.log('Training and local crown values and orientation passed');
}finally{await browser.close();}
