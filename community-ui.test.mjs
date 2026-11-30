import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {page as html} from './community-page.mjs';
import {forum} from './community-store.mjs';
const store=new Map(),storage={get:async k=>structuredClone(store.get(k)),put:async(k,v)=>store.set(k,structuredClone(v)),delete:async k=>store.delete(k)};
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 const p=await browser.newPage({viewport:{width:384,height:720},isMobile:true,hasTouch:true});
 let enabled=false,n=0;const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',async r=>{const req=r.request(),url=new URL(req.url());if(url.origin!=='https://community.invalid')return r.abort();if(url.pathname==='/')return r.fulfill({contentType:'text/html; charset=utf-8',body:html});const a=url.pathname.split('/').pop(),admin=req.headers()['authorization']==='Bearer test-only-admin-key';const v=await forum(storage,a,req.postDataJSON(),Date.now(),admin,enabled,()=>String(++n).padStart(24,'0'));return r.fulfill({status:v.status,contentType:'application/json',body:JSON.stringify(v.data)});});
 await p.goto('https://community.invalid/');await p.getByText('現在は投稿受付を停止しています。').waitFor();assert.equal(await p.locator('#newThread').isDisabled(),true);
 enabled=true;await p.locator('#refresh').click();await p.waitForFunction(()=>!document.getElementById('newThread').disabled);
 await p.locator('#newThread').click();await p.locator('#title').fill('テスト');await p.locator('#createBody').fill('最初の書き込み');await p.getByRole('button',{name:'スレッドを作成',exact:true}).click();await p.locator('#post-1').waitFor();assert.match(await p.locator('#post-1').innerText(),/名無しの騎士/);
 await p.locator('#post-1').getByRole('button',{name:'返信',exact:true}).click();assert.ok((await p.locator('#postBody').inputValue()).startsWith('>>1'));await p.locator('#postBody').fill('>>1 <script>bad</script>');await p.getByRole('button',{name:'書き込む',exact:true}).click();await p.locator('#post-2').waitFor();assert.equal(await p.locator('#post-2 a').getAttribute('href'),'#post-1');assert.equal(await p.locator('#post-2 script').count(),0);
 p.once('dialog',d=>d.accept('テスト通報'));await p.locator('#post-2').getByRole('button',{name:'通報',exact:true}).click();await p.getByText('通報を受け付けました。').waitFor();
 await p.locator('#adminPanel summary').click();await p.locator('#adminKey').fill('test-only-admin-key');await p.locator('#reports').click();await p.getByText('2：テスト通報').waitFor();
 p.once('dialog',d=>d.accept());await p.locator('#post-2').getByRole('button',{name:'管理削除',exact:true}).click();await p.getByText('この書き込みは削除されました。').waitFor();
 p.once('dialog',d=>d.accept());await p.locator('#lockThread').click();await p.waitForFunction(()=>document.getElementById('postForm').hidden);
 p.once('dialog',d=>d.accept());await p.locator('#deleteThread').click();await p.getByText('まだスレッドがありません。').waitFor();assert.equal((await storage.get('index')).length,0);
 assert.deepEqual(errors,[]);console.log('Mobile forum UI passed; all network mocked, no production traffic.');
}finally{await browser.close();}
