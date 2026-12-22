// Staged battle UI, actual card images, real engine snapshots, mobile touch.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright-core';
import {fixture} from './speed-reroll.test.mjs';
import {advanceMatch,publicMatch} from './deck-play.mjs';
import {transformFaces} from './deck-battle.mjs';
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
  // Every pilot has the expected visual aid, attached to the bitmap itself.
  await page.evaluate(async()=>{
   const index=await fetch('/asset-index.json').then(r=>r.json()),holder=document.createElement('div');
   holder.id='mark-fixture';holder.style.cssText='position:fixed;top:0;left:0;width:1px;height:1px;overflow:hidden;pointer-events:none;opacity:0';document.body.append(holder);
   for(const path of index.files.filter(x=>x.startsWith('pilots/'))){const img=document.createElement('img');img.src='/cards/'+index.paths[path];holder.append(img);}
   const machine=document.createElement('img');machine.src='/cards/'+index.paths['machines/general.png'];holder.append(machine);
  });
  await page.waitForFunction(()=>document.querySelectorAll('#mark-fixture img[data-br-ability-pilot]').length===17&&[...document.querySelectorAll('#mark-fixture img')].every(i=>i.complete&&i.naturalWidth>0));
  const marks=await page.evaluate(async()=>{
   const {PILOT_MARKS}=await import('/pilot-marks.mjs');
   const originals=[...document.querySelectorAll('#mark-fixture img[data-br-ability-pilot]')];
   const checks=await Promise.all(originals.map(async marked=>{
    const base=new Image();base.src=marked.dataset.brAbilityOriginal;await base.decode();
    const w=base.naturalWidth,h=base.naturalHeight,canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d');
    ctx.drawImage(base,0,0);const a=ctx.getImageData(0,0,w,h).data;
    ctx.clearRect(0,0,w,h);ctx.drawImage(marked,0,0);const b=ctx.getImageData(0,0,w,h).data;
    // Count differences outside the bottom-right mark band; allow rounding of translucent pixels.
    let outside=0,inside=0;const count=PILOT_MARKS[marked.dataset.brAbilityPilot].length;
    const size=w*.29,right=w*.79,bottom=h*.69,left=right-count*size-(count-1)*w*.012,top=bottom-size;
    const edge=Math.ceil(size*0.65/32)+2; // half of the 1.3-unit scaled border, plus antialiasing
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;if(Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]),Math.abs(a[i+3]-b[i+3]))<=3)continue;if(x<left-edge||x>right+edge||y<top-edge||y>bottom+edge)outside++;else inside++;}
    return {id:marked.dataset.brAbilityPilot,inside,outside,dimensions:marked.naturalWidth===w&&marked.naturalHeight===h};
   }));
   return {checks,machine:!document.querySelector('#mark-fixture img:last-child').dataset.brAbilityOriginal};
  });
  assert.ok(marks.machine&&marks.checks.every(c=>c.inside>0&&c.outside<20&&c.dimensions),JSON.stringify(marks));
  await page.locator('[data-br-marks-choice="off"]').tap();
  await page.waitForFunction(()=>document.querySelectorAll('#mark-fixture img[data-br-ability-original]').length===0&&document.documentElement.dataset.brAbilityMarks==='off');
  assert.ok(await page.locator('#mark-fixture img').evaluateAll(es=>es.every(i=>!i.src.startsWith('data:'))));
  await page.reload();assert.equal(await page.locator('[data-br-marks-choice="off"]').getAttribute('aria-pressed'),'true');
  await page.locator('[data-br-marks-choice="on"]').tap();
  assert.equal(await page.locator('[data-br-marks-choice="on"]').getAttribute('aria-pressed'),'true');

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
  // Actual adaptive choice UI, staged card art, all possible deck sizes.
  await page.evaluate(async()=>{
   const {createDeckChoiceView}=await import('/deck-view-parts.mjs');
   const index=await fetch('/asset-index.json').then(r=>r.json());
   const host=document.querySelector('#game');
   const artNode=(p,k)=>{const img=document.createElement('img');img.src='/cards/'+index.paths[k==='machine'?'machines/general.png':'pilots/'+p.pilot+'.png'];return img;};
   window.layoutPicks=[];
   const view=createDeckChoiceView({host,playerId:'me',artNode,onChoose:(...args)=>window.layoutPicks.push(args),clock:()=>1000});
   window.renderLayout=(n,attack=false)=>{
    view.clear();
    const subs=Array.from({length:n},(_,i)=>({key:'sub-'+i,pilot:['shield','gil','ray','jake','bull','oath'][i%6]}));
    const p={machine:'将',deck:{main:{key:'main',pilot:'bull'},subs,remaining:12-n},pilotCounters:{}};
    view.render({players:{me:p,b:p},window:{id:n,kind:attack?'attack-target':'standby-turn',target:'b',options:attack?{attack:['machine',...subs.slice(0,2).map(c=>c.key)]}:{subs:subs.map(c=>c.key)},submitted:{},selectAt:1000,deadline:12000,unlimitedChoices:true}});
   };
  });
  const grid=page.locator('.br-deck-choice-grid'),tiles=grid.locator('button');
  for(let n=3;n<=12;n++){
   await page.evaluate(n=>window.renderLayout(n),n);
   await page.waitForFunction(()=>[...document.querySelectorAll('.br-deck-choice-card img')].every(i=>i.complete&&i.naturalWidth>0));
   const layout=await grid.evaluate(g=>{
    const r=g.getBoundingClientRect(),rows=[],items=[...g.children].map(e=>{const q=e.getBoundingClientRect(),i=e.querySelector('img'),a=i.getBoundingClientRect();return {x:q.x,y:q.y,w:q.width,h:q.height,artW:Math.min(a.width,a.height*i.naturalWidth/i.naturalHeight)};});
    for(const item of items){let row=rows.find(x=>Math.abs(x.y-item.y)<2);if(!row){row={y:item.y,cards:[]};rows.push(row);}row.cards.push(item);}
    return {rows:rows.map(x=>x.cards.length),noOverflow:g.scrollWidth<=g.clientWidth+2&&g.scrollHeight<=g.clientHeight+2,fullWidth:rows.every(x=>Math.abs(x.cards[0].x-r.x)<3&&Math.abs(x.cards.at(-1).x+x.cards.at(-1).w-r.right)<3),visible:items.every(x=>x.x>=r.x-1&&x.x+x.w<=r.right+1&&x.y>=r.y-1&&x.y+x.h<=r.bottom+1),artWidths:items.map(x=>x.artW),width:r.width};
   });
   const columns=viewport.width<viewport.height?4:6;
   const expectedRows=Array.from({length:Math.ceil(n/columns)},(_,i)=>Math.min(columns,n-i*columns));
   assert.ok(layout.noOverflow&&layout.visible,JSON.stringify({viewport,n,layout}));
   assert.deepEqual(layout.rows,expectedRows);
   assert.ok(await grid.evaluate(g=>{const widths=[...g.children].map(e=>e.getBoundingClientRect().width);return Math.max(...widths)-Math.min(...widths)<=1;}),'standby keeps equal-width columns');
   if(n%columns===0)assert.ok(layout.fullWidth);
   if(n===5){await tiles.first().tap();assert.equal(await tiles.first().getAttribute('data-order'),'1');await tiles.last().tap();assert.deepEqual(await page.evaluate(()=>window.layoutPicks.at(-1)),[5,'subs',['sub-0','sub-4']]);}
   assert.equal(await page.locator('.br-deck-keep').isVisible(),true);
  }
  for(let n=0;n<=2;n++){
   await page.evaluate(n=>window.renderLayout(n,true),n);
   assert.equal(await tiles.count(),n+1);
   await page.waitForFunction(()=>[...document.querySelectorAll('.br-deck-choice-card img')].every(i=>i.complete&&i.naturalWidth>0));
   assert.ok(await grid.evaluate(g=>g.scrollWidth<=g.clientWidth+2&&g.scrollHeight<=g.clientHeight+2));
   const attackLayout=await grid.evaluate(g=>{const r=g.getBoundingClientRect(),cards=[...g.children].map(e=>{const q=e.getBoundingClientRect();return {x:q.x,y:q.y,w:q.width,h:q.height};});return {width:r.width,x:r.x,cards};});
   const columns=viewport.width<viewport.height?4:6,expectedWidth=(attackLayout.width-(columns-1)*4)/columns;
   for(const [i,c] of attackLayout.cards.entries()){
    assert.ok(Math.abs(c.w-expectedWidth)<2,'attack uses original fixed columns');
    assert.ok(Math.abs(c.y-attackLayout.cards[0].y)<2,'all attack choices share one row');
    assert.ok(Math.abs(c.x-(attackLayout.x+i*(expectedWidth+4)))<2,'attack cards are ordered from left');
   }
   for(let i=0;i<=n;i++){
    if(i>0)await page.evaluate(n=>window.renderLayout(n,true),n);
    await tiles.nth(i).tap();assert.deepEqual(await page.evaluate(()=>window.layoutPicks.at(-1)),[n,'attack',i===0?'machine':'sub-'+(i-1)]);
   }
  }
  // RULE uses the same menu music controller and shared preferences as the editor.
  // Serve a deterministic local PCM fixture for the selected existing music URL;
  // this tests real browser playback without downloading production music in CI.
  const musicUrl='https://dreixbefehl-collab.github.io/Zaamd-Web/Fumblez2.mp3';
  const sampleRate=8000,frames=sampleRate*3,wav=Buffer.alloc(44+frames*2);
  wav.write('RIFF',0);wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);
  wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);
  wav.writeUInt32LE(sampleRate,24);wav.writeUInt32LE(sampleRate*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);
  wav.write('data',36);wav.writeUInt32LE(frames*2,40);
  await context.route(musicUrl,r=>r.fulfill({status:200,contentType:'audio/wav',headers:{'access-control-allow-origin':'*'},body:wav}));
  await page.evaluate(()=>{localStorage.setItem('zaamd-web.rear-music.v1',JSON.stringify({file:'Fumblez2.mp3',mode:'repeat'}));localStorage.setItem('zaamd-web.bgm.v1','off');});
  // Actual back art, rotated and upright, no horizontal overflow in RULE.
  await page.goto(origin+'/deck-rules.html');
  const bgmToggle=page.locator('header .br-bgm-toggle');
  await bgmToggle.waitFor();
  assert.equal(await bgmToggle.innerText(),'BGM OFF');
  assert.equal(await page.locator('audio').count(),1);
  await bgmToggle.tap();
  assert.equal(await bgmToggle.innerText(),'BGM ON');
  await page.waitForFunction(url=>{const a=document.querySelector('audio');return a.src===url&&!a.paused&&a.currentTime>0;},musicUrl,{timeout:10000});
  assert.equal(await page.locator('audio').evaluate(a=>a.loop),true);
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})));
  assert.equal(await page.locator('audio').evaluate(a=>a.paused),true);
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
  await page.waitForFunction(()=>!document.querySelector('audio').paused);
  await bgmToggle.tap();
  assert.equal(await page.locator('audio').evaluate(a=>a.paused),true);
  assert.equal(await page.evaluate(()=>localStorage.getItem('zaamd-web.bgm.v1')),'off');
  await page.evaluate(()=>{localStorage.removeItem('zaamd-web.rear-music.v1');localStorage.removeItem('zaamd-web.bgm.v1');});
  await context.unroute(musicUrl);
  assert.doesNotMatch(await page.locator('#win').innerText(),/排除された名前/);
  assert.match(await page.locator('#win').innerText(),/山札・サブパイロット・墓地は維持されます。/);
  const allocation=page.locator('#build .rule-scene').filter({hasText:'自動ダイス配分の例（合計9回）'});
  assert.deepEqual(await allocation.locator('.rule-unit').evaluateAll(es=>es.map(e=>[...e.children].slice(1).map(x=>x.textContent))),[['1個','3回'],['2個','3回'],['3個','3回']]);
  assert.ok(await allocation.locator('.rule-unit').evaluateAll(es=>es.every(e=>{const label=e.querySelector('.rule-label'),metric=e.querySelector('.rule-metric');return label.textContent.endsWith('個')&&metric.textContent==='3回'&&parseFloat(getComputedStyle(metric).fontSize)>parseFloat(getComputedStyle(label).fontSize)&&metric.getBoundingClientRect().top>label.getBoundingClientRect().top;})),'dice count above and smaller than frequency');
  const diagram=page.locator('.sp-rule-diagram');
  await diagram.scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>[...document.querySelectorAll('.sp-rule-back')].every(i=>i.complete&&i.naturalWidth>0));
  assert.ok(await diagram.evaluate(d=>{const [a,b]=[...d.querySelectorAll('img')].map(i=>i.getBoundingClientRect()),r=d.getBoundingClientRect(),figs=[...d.querySelectorAll('figure')].map(x=>x.getBoundingClientRect());return a.width>a.height&&b.height>b.width&&a.left>=figs[0].left-1&&a.right<=figs[0].right+1&&b.left>=figs[1].left-1&&b.right<=figs[1].right+1&&r.right<=innerWidth+1;}));
  assert.match(await page.locator('#turn').innerText(),/合計2回あるまで/);
  await page.waitForFunction(()=>document.querySelectorAll('#pilotRules .rule-pilot').length===17&&document.querySelectorAll('#pilotRules .rule-pilot>img[data-br-ability-pilot]').length===17&&[...document.querySelectorAll('img')].every(i=>i.complete&&i.naturalWidth>0));
  // Damage illustrations match DF mode, and show every Gil card contributing DF.
  for(const [id,expected] of [['#rule-df-damage',[['general',false],['knight',true]]],['#rule-df-recoil',[['general',true],['knight',true]]]]){
   const scene=page.locator(id);
   const cards=await scene.locator('img[data-rule-asset^="machines/"]').evaluateAll(es=>es.map(img=>{const r=img.getBoundingClientRect(),p=img.parentElement.getBoundingClientRect();return [img.dataset.ruleAsset.split('/').at(-1).split('.')[0],r.width>r.height,img.naturalWidth>0&&r.left>=p.left-2&&r.right<=p.right+2&&r.top>=p.top-2&&r.bottom<=p.bottom+2]}));
   assert.deepEqual(cards,expected.map(([name,horizontal])=>[name,horizontal,true]));
   assert.ok(await scene.locator('.rule-unit').evaluateAll(es=>es.every(e=>{const r=e.getBoundingClientRect();return [...e.querySelectorAll('img')].every(img=>{const b=img.getBoundingClientRect();return b.left>=r.left-2&&b.right<=r.right+2&&b.top>=r.top-2&&b.bottom<=r.bottom+2;});})));
  }
  assert.equal(await page.locator('#rule-df-recoil .rule-damage-gil img[data-rule-asset="pilots/gil.png"]').count(),3);
  assert.match(await page.locator('#rule-df-recoil').innerText(),/ギル3枚でDF＋150/);
  assert.match(await page.locator('#dice').innerText(),/DFの反動で機体を撃破した場合も、防御したプレイヤーが勝ち点を得ます。/);
  assert.doesNotMatch(await page.locator('#dice').innerText(),/反動は機体への通常攻撃/);
  assert.equal(await page.locator('.gil-example img').count(),3);
  assert.equal(await page.locator('.gil-example img').evaluateAll(a=>new Set(a.map(i=>i.src)).size),1);
  assert.match(await page.locator('.gil-example').innerText(),/メインパイロット/);
  assert.match(await page.locator('.rule-total').innerText(),/DF＋150/);
  assert.doesNotMatch(await page.locator('#dice').innerText(),/オース/);
  // A phone-first card explanation: readable card above its own text, no forced diagram.
  assert.ok(await page.locator('#pilotRules .rule-pilot').evaluateAll(es=>es.every(e=>{const img=e.querySelector(':scope>img'),copy=e.querySelector('.rule-pilot-copy'),r=img.getBoundingClientRect(),c=copy.getBoundingClientRect();return img.naturalWidth>0&&r.width>=Math.min(320,e.clientWidth)-1&&c.top>=r.bottom&&Math.abs((r.left+r.right)/2-(c.left+c.right)/2)<2&&r.left>=0&&r.right<=innerWidth+1;})),'large card above explanation');
  assert.match(await page.locator('[data-pilot-id="sword"].rule-pilot').innerText(),/どちらのダイスを振り直しても再発動する。/);
  const emperor=page.locator('[data-pilot-id="emperor"].rule-pilot');
  assert.equal(await emperor.locator('.rule-scene').count(),0);
  assert.equal(await emperor.locator('.rule-pilot-copy p').innerText(),'相手の機体にダメージを与えるとHP50回復。');
  assert.doesNotMatch(await emperor.innerText(),/サブパイロットの排除そのもの/);
  const gil=page.locator('[data-pilot-id="gil"].rule-pilot .rule-df-art img');
  assert.equal(await gil.count(),1);
  assert.ok(await gil.evaluate(img=>{const r=img.getBoundingClientRect(),p=img.parentElement.getBoundingClientRect();return r.width>r.height&&r.left>=p.left-2&&r.right<=p.right+2&&r.top>=p.top-2&&r.bottom<=p.bottom+2;}));
  // The illustrated singleton conversion must agree with the actual battle engine.
  for(const id of ['fan','arkin','arkin-master']){
   const fan=id==='fan',before=fan?[2,2,1]:[2,2,6],expected=fan?[2,2,6]:[2,2,1];
   const row=page.locator('#pilotRules .rule-pilot[data-pilot-id="'+id+'"]');
   assert.match(await row.locator('.rule-pilot-copy p').innerText(),fan?/相手が同じ出目を2個以上出した時、相手の1をすべて6に変える。/:/自分が同じ出目を2個以上出した時、自分の6をすべて1に変える。/);
   const illustrated=await row.locator('.rule-scene').first().locator('.rule-dice').evaluateAll(es=>es.map(e=>[...e.querySelectorAll('.rule-die')].map(d=>Number(d.dataset.face))));
   assert.deepEqual(illustrated,[before,expected]);
   assert.deepEqual(illustrated[1],transformFaces(illustrated[0],fan?[]:[id],fan?[id]:[]));
   assert.deepEqual(transformFaces([1,2,3],fan?[]:[id],fan?[id]:[]),[1,2,3]);
   assert.deepEqual(transformFaces([2,3,6],fan?[]:[id],fan?[id]:[]),[2,3,6]);
   assert.deepEqual(transformFaces(fan?[1,1]:[6,6],fan?[]:[id],fan?[id]:[]),fan?[6,6]:[1,1]);
   assert.doesNotMatch(await row.innerText(),/ゾロ目に含まれる/);
  }
  const oathRule=page.locator('#pilotRules .rule-pilot').filter({has:page.locator('.rule-pilot-copy strong').filter({hasText:/オース|OATH/i})});
  assert.equal(await oathRule.count(),1);
  assert.match(await oathRule.innerText(),/共通ファンブルダメージを無効化/);
  assert.match(await oathRule.innerText(),/この無効化はファンブルダメージの処理前に適用されます。/);
  assert.doesNotMatch(await page.locator('main').innerText(),/(?:メイン|サブ)(?!パイロット)/);
  assert.doesNotMatch(await page.locator('main').innerText(),/だ。|しよう。/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&[...document.querySelectorAll('.rule-card-row figure,.rule-pilot')].every(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&e.scrollWidth<=e.clientWidth+1;})),JSON.stringify(viewport));

  // Every core chapter has a visual; each pilot includes its actual face and a trigger/result example.
  const visualAudit=await page.evaluate(()=>{
   const sections=[...document.querySelectorAll('main>section')].map(e=>({id:e.id,visuals:e.querySelectorAll('.rule-scene,.rule-card-row,.sp-rule-diagram').length}));
   const dice=[...document.querySelectorAll('.rule-die')];
   const frames=[...document.querySelectorAll('.rule-focus')];
   const examples=[...document.querySelectorAll('#pilotRules .rule-pilot')];
   const overflow=[...document.querySelectorAll('.rule-scene,.rule-scene-items,.rule-unit,.rule-ability-example,.rule-pilot-copy')].filter(e=>{const r=e.getBoundingClientRect();return r.left< -1||r.right>innerWidth+1||e.scrollWidth>e.clientWidth+2}).map(e=>({class:e.className,copy:e.innerText?.slice(0,70),width:e.clientWidth,scroll:e.scrollWidth}));
   return {sections,diceCount:dice.length,pipsCorrect:dice.every(e=>e.querySelectorAll('circle').length===Number(e.dataset.face)),frames:frames.length,framesFit:frames.every(e=>{const r=e.getBoundingClientRect(),p=e.parentElement.getBoundingClientRect();return r.width>0&&r.height>0&&r.left>=p.left&&r.top>=p.top&&r.right<=p.right&&r.bottom<=p.bottom}),examples:examples.length,examplesComplete:examples.every(e=>e.querySelector('img')?.naturalWidth>0&&(e.dataset.pilotId==='emperor'?!e.querySelector('.rule-ability-example .rule-scene'):!!e.querySelector('.rule-ability-example .rule-scene'))),overflow,steps:document.querySelectorAll('#turn .flow>div>.rule-scene').length};
  });
  assert.ok(visualAudit.sections.length===7&&visualAudit.sections.every(x=>x.visuals>0)&&visualAudit.steps===11&&visualAudit.examples===17&&visualAudit.examplesComplete&&visualAudit.diceCount>40&&visualAudit.pipsCorrect&&visualAudit.frames===0&&!visualAudit.overflow.length,JSON.stringify({viewport,visualAudit}));
  const flow=page.locator('#turn .flow>div');
  assert.equal(await flow.count(),11);
  assert.doesNotMatch(await page.locator('#cards').innerText(),/INMA/);
  assert.doesNotMatch(await flow.nth(5).innerText(),/2枚以下|補充/);
  assert.doesNotMatch(await flow.nth(8).innerText(),/SP|振り直し/);
  assert.match(await flow.nth(9).innerText(),/⑩ SPによる振り直し/);
  assert.equal(await flow.nth(9).locator('img').count(),2);
  const fighters=await flow.nth(10).locator('.rule-unit').evaluateAll(es=>es.map(e=>({card:e.querySelector('img')?.dataset.ruleAsset,dice:e.querySelectorAll('svg.rule-die').length,label:e.querySelector('.rule-label')?.textContent})));
  assert.deepEqual(fighters,[{card:'machines/knight.png',dice:3,label:'勝ち・攻撃する機体'},{card:'machines/general.png',dice:2,label:'負け・攻撃を受ける機体'}]);
  for(const n of [250,200,650])assert.match(await page.locator('#turn').innerText(),new RegExp('攻撃値'+n));
  assert.match(await page.locator('#target').innerText(),/攻撃する相手を選んだ後/);
  assert.match(await page.locator('#target').innerText(),/ダイスロールの出目によって発動するパイロットから機体への効果ダメージは/);
  console.log('RULE illustration audit '+JSON.stringify({viewport,visualAudit}));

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
