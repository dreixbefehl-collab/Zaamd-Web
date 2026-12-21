// Actual staged online UI + authenticated dispatcher, simulated completed match.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright-core';
import {battleRoyalRequest} from './api.mjs';
import {cpuRunKey} from './cpu-service.mjs';
import {withRewardNotice} from '../rear-line-presence.mjs';
const root=resolve('/tmp/br-staged'),origin='http://br-setup.invalid';
const time=Date.parse('2026-12-21T22:59:00+09:00');
const data=new Map([['players',[{id:'a',name:'Alice',chips:100},{id:'b',name:'Bob',chips:20}]]]);
const tx={get:async k=>structuredClone(data.get(k)),put:async(k,v)=>data.set(k,structuredClone(v)),delete:async k=>data.delete(k)};
let serial=0,at=time,actor='a',ackCount=0;
const call=async(action,input)=>battleRoyalRequest(tx,'players',await tx.get('players'),{id:actor},{action,input},at,{random:()=>.4,newId:()=> 'm'+ ++serial,christmasEvent:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 const context=await browser.newContext({viewport:{width:384,height:740},isMobile:true,hasTouch:true});
 await context.route('**/*',async r=>{
  const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();
  if(u.pathname==='/battleroyal-api'){const q=r.request().postDataJSON();if(q.action==='golden')ackCount++;const result=await call(q.action,q.input);return r.fulfill({status:result.status,json:result.body});}
  const path=resolve(root,'.'+u.pathname);if(!path.startsWith(root+'/'))return r.abort();
  try{const bytes=await readFile(path);if(u.pathname==='/online.html')return r.fulfill({contentType:'text/html',headers:{'Content-Security-Policy':"default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; media-src 'self'; base-uri 'none'"},body:withRewardNotice(bytes.toString())});
   return r.fulfill({contentType:{'.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg'}[extname(path)]||'application/octet-stream',body:bytes});
  }catch{return r.abort()}
 });

 const page=await context.newPage();
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const ready=async()=>{await page.waitForFunction(()=>!document.querySelector('#start').disabled&&document.querySelector('#setup').dataset.cardAssets==='ready');};
 const check=async(expected)=>{
  const got=await page.evaluate(()=>({machine:document.querySelector('#machine').value,pilot:document.querySelector('#pilot').value,counts:[...document.querySelectorAll('#alloc input')].map(e=>Number(e.value)),formCounts:[...document.querySelectorAll('#forms input')].map(e=>Number(e.value)),defenseCount:Number(document.querySelector('#defenseCount').value)}));
  assert.deepEqual(got,expected);
 };
 const select=async(kind,id)=>{await page.locator('#'+kind+'Picker').tap();await page.locator('dialog[open] [data-card-id="'+id+'"]').tap();await page.getByRole('button',{name:'このカードを選ぶ',exact:true}).tap();};
 const def={machine:'騎',pilot:'bull',counts:[3,3,3],formCounts:[3,3,3],defenseCount:5};
 const saved={machine:'帝',pilot:'gil',counts:[1,2,6],formCounts:[0,9,0],defenseCount:8};
 await page.goto(origin+'/online.html');await ready();await check(def);
 for(const [selector,vals] of [['#alloc input',saved.counts],['#forms input',saved.formCounts]])for(let i=0;i<3;i++)await page.locator(selector).nth(i).fill(String(vals[i]));
 await page.locator('#defenseCount').fill('8');
 await select('pilot','gil');await select('machine','帝');await check(saved);
 // No battle has been played: choosing the settings alone must save them.
 await page.reload();await ready();await check(saved);
 await page.locator('#alloc input').nth(0).fill('');await page.reload();await ready();await check(saved);
 actor='b';await page.reload();await ready();await check(def);
 actor='a';await page.reload();await ready();await check(saved);
 // Active server save takes priority over the remembered menu settings.
 const active={machine:'騎',pilot:'oath',counts:[0,0,9],formCounts:[9,0,0],defenseCount:2};
 assert.equal((await call('cpu',{mode:'start',draft:active})).status,200);
 await page.reload();await ready();await check(active);
 assert.equal(await page.locator('#machinePicker').isDisabled(),true);
 await call('cpu',{mode:'end'});await page.reload();await ready();await check(active);
 assert.equal(await page.locator('#machinePicker').isDisabled(),false);
 assert.deepEqual(data.get('players').map(p=>p.chips),[100,20]);
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
console.log('Actual mobile card picker + ratios: default knight/Bull, reload, invalid edit fallback, account isolation, active run priority, end persistence');
