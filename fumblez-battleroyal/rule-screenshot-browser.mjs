import {chromium} from 'playwright-core';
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
  for(const id of ['cards','turn','dice','target','win','build','abilities']){
   await page.locator('#'+id).screenshot({path:out+'/'+key+'-'+id+'.png',animations:'disabled'});
  }
  if(viewport.width===384){
   const focus=page.locator('.focus-stats').first();await focus.screenshot({path:out+'/focus-stats.png'});
   for(const selector of ['.focus-attack1','.focus-attack2','.focus-attack3','.focus-df','.focus-sp']){
    await page.locator(selector).first().screenshot({path:out+'/'+selector.slice(1)+'.png'});
   }
   const card=await page.locator('.focus-attack1').first().screenshot({type:'jpeg',quality:80});
   console.log('RULE_CARD_JPEG:'+card.toString('base64'));
   const dice=await page.locator('#dice .rule-scene').nth(3).screenshot({type:'jpeg',quality:75});
   console.log('RULE_DICE_JPEG:'+dice.toString('base64'));
  }
  await context.close();
 }
}finally{await browser.close();}
