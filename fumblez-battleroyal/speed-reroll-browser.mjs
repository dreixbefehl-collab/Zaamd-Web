// Staged battle UI, actual card images, real engine snapshots, mobile touch.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright-core';
import {fixture} from './speed-reroll.test.mjs';
import {advanceMatch,publicMatch} from './deck-play.mjs';
const root=resolve('/tmp/br-staged'),origin='http://br-speed.invalid';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 for(const viewport of [{width:320,height:568},{width:384,height:740},{width:740,height:384}]){
  const context=await browser.newContext({viewport,isMobile:true,hasTouch:true});
  await context.route('**/*',async r=>{
   const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();
   const path=resolve(root,'.'+u.pathname);if(!path.startsWith(root+'/'))return r.abort();
   try{const bytes=await readFile(path);if(u.pathname==='/online.html')return r.fulfill({contentType:'text/html',body:bytes.toString().replace(/<script type="module" src="\.\/online\.mjs"><\/script>/,'')});
   return r.fulfill({contentType:{'.html':'text/html','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg'}[extname(path)]||'application/octet-stream',body:bytes});}catch{return r.abort()}
  });
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'/online.html');
  await page.evaluate(async()=>{
   const {createDeckBattleView}=await import('/deck-battle-view.mjs'),index=await fetch('/asset-index.json').then(r=>r.json()),names={'将':'general','帝':'emperor','官':'officer','士':'soldier','王':'king','騎':'knight','軍':'army','衛':'guard','博':'scholar'};
   document.querySelector('#setup').hidden=true;document.querySelector('#game').hidden=false;document.body.classList.add('in-battle');
   let at=0;
   const view=createDeckBattleView({playerId:'me',clock:()=>at,playerName:id=>id,artNode:(p,kind)=>{const n=document.createElement('img'),key=kind==='machine'?'machines/'+names[p.machine]+(p.machine==='騎'&&p.form>1?'-'+p.form:'')+'.png':'pilots/'+p.pilot+(['emperor-master','arkin-master','bull-master'].includes(p.pilot)?'.jpg':'.png');n.src='/cards/'+index.paths[key];return n;},onChoose:(...args)=>window.chosen=args});
   window.show=(snap,now)=>{at=now;window.chosen=null;view.reset();view.render(snap,{size:snap.ring.length,wins:0})};
  });
  for(const size of [2,4]){
   const g=fixture(size);await page.evaluate(({p,at})=>window.show(p,at),{p:publicMatch(g,'me'),at:g.window.openedAt+100});
   assert.equal(await page.locator('#duel .br-dice-you').innerText(),'You');
   advanceMatch(g,g.window.deadline,()=>.34);const w=g.window,p=publicMatch(g,'me');
   await page.evaluate(({p,at})=>window.show(p,at),{p,at:w.openedAt});
   await page.locator('.br-speed-reroll-banner').waitFor({state:'visible'});
   assert.equal(await page.locator('.br-speed-reroll-banner').innerText(),'どっちを振り直す？');
   assert.equal(await page.locator('.br-speed-reroll-banner').evaluate(e=>getComputedStyle(e).pointerEvents),'none');
   const dice=page.locator('.br-speed-reroll-dice'),keep=page.locator('.br-speed-reroll-keep');
   assert.equal(await dice.count(),2);assert.equal(await page.locator('.br-dice-you').count(),1);
   assert.equal(await dice.first().isEnabled(),true);assert.equal(await dice.last().isEnabled(),true);
   assert.equal(await keep.isEnabled(),true);
   const boxes=await Promise.all([dice.first().boundingBox(),dice.last().boundingBox(),keep.boundingBox()]);
   for(const b of boxes)assert.ok(b&&b.x>=-1&&b.y>=-1&&b.x+b.width<=viewport.width+1&&b.y+b.height<=viewport.height+1,JSON.stringify({viewport,b}));
   assert.ok(boxes[2].y>=Math.max(boxes[0].y+boxes[0].height,boxes[1].y+boxes[1].height)-1,'keep below both dice groups');
   await dice.first().tap();assert.equal((await page.evaluate(()=>window.chosen))[1],'reroll');
   await keep.tap();assert.deepEqual(await page.evaluate(()=>window.chosen),[w.id,'reroll','keep']);
  }
  // Use the actual guide controller, card art, and exit flow.
  await page.goto(origin+'/deck-practice.html');
  await page.locator('.practice-pick').first().tap();
  await page.locator('dialog[open] [data-card-id="将"]').tap();
  await page.locator('.practice-pick').nth(1).tap();
  await page.locator('dialog[open] [data-card-id="bull"]').tap();
  await page.locator('#practiceStart').tap();
  await page.waitForFunction(()=>document.querySelector('#practiceGuideText').textContent.includes('このゲームは全て自動で進むぞ！'));
  const guide=page.locator('#practiceGuideText');
  assert.match(await guide.innerText(),/自分で決めた編成が戦ってくれる！/);
  const fits=()=>page.locator('#practiceGuide').evaluate(e=>{const t=e.querySelector('p'),r=e.getBoundingClientRect(),q=t.getBoundingClientRect();return q.top>=r.top&&q.bottom<=r.bottom&&q.left>=r.left&&q.right<=r.right;});
  assert.ok(await fits(),'first guide page fits');
  await page.locator('#practiceContinue').tap();
  assert.match(await guide.innerText(),/今回はその操作の仕方を少しだけ教えよう！/);
  assert.ok(await fits(),'second guide page fits');
  // Check every revised lesson page in the actual practice guide container.
  // The engine/lesson trigger ordering is separately verified by node tests.
  const lessonCases=await page.evaluate(async()=>{
   const {practiceLesson}=await import('/deck-guide.mjs');
   const duel={window:{kind:'duel',options:{dice:[1,2,3]}},players:{me:{machine:'将',form:1}},ring:['me','b']};
   const speedReroll={eligible:'me',faces:{me:[1,6],b:[6,2,3]}};
   const high={window:{kind:'speed-reroll',options:{reroll:['keep','me','b']}},speedReroll};
   const low={window:{kind:'speed-reroll',options:{}},speedReroll:{...speedReroll,eligible:'b'}};
   const double={window:{kind:'result'},events:[{kind:'normal-roll',turn:'me',target:'b',turnFaces:[6],targetFaces:[6,2],winner:'me'}]};
   return [[duel,null],[high,null],[low,null],[double,'normal']].flatMap(([p,stage])=>practiceLesson(p,stage,'me').pages);
  });
  for(const copy of lessonCases){
   await guide.evaluate((el,text)=>el.textContent=text,copy);
   assert.ok(await fits(),JSON.stringify({viewport,copy,reason:'guide text outside container'}));
   assert.ok(await page.locator('#practiceGuide').evaluate(e=>{const p=e.querySelector('p'),b=e.querySelector('button'),r=p.getBoundingClientRect(),q=b.getBoundingClientRect();return e.scrollHeight<=e.clientHeight+2&&p.scrollWidth<=p.clientWidth+2&&r.right<=q.left+1;}),JSON.stringify({viewport,copy,reason:'guide overflow or button overlap'}));
  }
  await page.locator('#pause').tap();
  assert.equal(await page.locator('#practiceFarewell[open]').count(),1);
  const farewell=page.locator('#practiceFarewellText');
  assert.equal(await farewell.textContent(),'まずはお気に入りの編成とデッキを組み、自動バトルでCPUと戦ってみよう！さらばだ！');
  assert.ok(await farewell.evaluate(e=>{const rows=[...e.querySelectorAll('.br-farewell-line')],last=rows.at(-1),r=last.getBoundingClientRect(),p=rows.at(-2).getBoundingClientRect(),dialog=e.closest('dialog').getBoundingClientRect();return rows.length===3&&last.innerText==='さらばだ！'&&r.top>=p.bottom-1&&last.querySelector('span').getClientRects().length===1&&[...e.querySelectorAll('.br-farewell-line>span')].every(s=>{const q=s.getBoundingClientRect();return q.left>=dialog.left&&q.right<=dialog.right&&q.top>=dialog.top&&q.bottom<=dialog.bottom;});}),'farewell is a separate intact line, phrases fit');
  assert.equal(await page.locator('#game').isVisible(),false);
  await page.locator('#practiceRetry').tap();
  assert.equal(await page.locator('#practiceFarewell[open]').count(),0);
  assert.equal(await page.locator('#practiceIntro').isVisible(),true);
  assert.deepEqual(errors,[]);await context.close();
 }
}finally{await browser.close()}
console.log('Gold reroll banner and both touch dice, You label, keep below both groups on three mobile viewports');
