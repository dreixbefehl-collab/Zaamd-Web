import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
const root=resolve('/tmp/br-staged'),origin='http://br-rule.invalid',out=resolve('/tmp/br-rule-screens');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try {
 for(const viewport of [{width:320,height:568},{width:384,height:740},{width:740,height:384}]){
  const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await context.route('**/*',async r=>{
   const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();
   const path=resolve(root,'.'+u.pathname);if(!path.startsWith(root+'/'))return r.abort();
   try{return r.fulfill({contentType:{'.html':'text/html','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg'}[extname(path)]||'application/octet-stream',body:await readFile(path)});}catch{return r.abort();}
  });
  const page=await context.newPage();await page.goto(origin+'/deck-rules.html');
  await page.waitForFunction(()=>document.querySelectorAll('#pilotRules .rule-pilot').length===17&&[...document.images].every(i=>i.complete&&i.naturalWidth>0));
  await page.evaluate(()=>document.fonts.ready);
  const key=viewport.width+'x'+viewport.height;
  const order=await page.locator('main>section').evaluateAll(els=>els.map(el=>el.id));assert.deepEqual(order,['cards','turn','dice-details','target','win','build','abilities']);
  assert.equal(await page.locator('#dice').evaluate(el=>el.parentElement.id),'cards');
  assert.equal(await page.locator('#dice').evaluate(el=>el.previousElementSibling.querySelector('figcaption').textContent),'将のダイス3個の攻撃値');
  assert.equal(await page.locator('#dice').evaluate(el=>el.nextElementSibling.textContent),'サブパイロット');
  const dice=await page.locator('#dice').innerText();assert.ok(dice.indexOf('1個より2個が強い。')<dice.indexOf('2個より3個が強い。')&&dice.indexOf('2個より3個が強い。')<dice.indexOf('3個より1個が強い。')&&dice.indexOf('3個より1個が強い。')<dice.indexOf('片方だけ6が出た場合'));assert.ok(!dice.includes('パイロットの能力によって出目が変わる'));assert.ok(!dice.includes('スタンバイ')&&!dice.includes('追加ドロー')&&!dice.includes('能力による撃破'));assert.ok((await page.locator('#dice-details').innerText()).includes('追加ドローはありません。'));assert.ok(!(await page.locator('#cards').innerText()).includes('発動順が最初のカードにまとめて処理'));assert.ok(!(await page.locator('#turn').innerText()).includes('あいこで再び振り直した場合も1回分を消費します。'));assert.ok((await page.locator('#abilities').innerText()).includes('変更後の出目で判定します。'));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  for(const id of ['cards','dice','turn','dice-details','target','win','build','abilities']){
   await page.locator('#'+id).screenshot({path:out+'/'+key+'-'+id+'.png',animations:'disabled'});
  }
  if(viewport.width===384){
   const card=await page.locator('#turn .flow>div').nth(10).screenshot({type:'jpeg',quality:80});
   console.log('RULE_CARD_JPEG:'+card.toString('base64'));
   const dice=await page.locator('#dice .rule-scene').nth(3).screenshot({type:'jpeg',quality:75});
   console.log('RULE_DICE_JPEG:'+dice.toString('base64'));
   for(const id of ['fan','arkin','arkin-master','gil','emperor']){
    const shot=await page.locator('#pilotRules [data-pilot-id="'+id+'"]').screenshot({type:'jpeg',quality:85,animations:'disabled'});
    console.log('RULE_CONVERSION_'+id+'_JPEG:'+shot.toString('base64'));
   }
   for(const [id,label] of [['rule-df-damage','DAMAGE'],['rule-df-recoil','RECOIL']]){
    const detail=await page.locator('#'+id).screenshot({type:'jpeg',quality:85,animations:'disabled'});
    console.log('RULE_'+label+'_JPEG:'+detail.toString('base64'));
   }
  }
  await context.close();
 }
}finally{await browser.close();}
