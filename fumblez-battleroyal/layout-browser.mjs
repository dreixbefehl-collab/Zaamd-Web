// Run live preview in actual Chromium at all player counts, phases and sizes.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright-core';
const root=resolve(process.env.BR_PREVIEW_ROOT||'fumblez-battleroyal');
const types={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.json':'application/json','.zip':'application/zip','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
const server=createServer(async(req,res)=>{try{const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!path.startsWith(root+'/'))throw Error();const data=await readFile(path);res.writeHead(200,{'Content-Type':types[extname(path)]??'application/octet-stream'}).end(data);}catch{if(!res.headersSent)res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,headless:true,args:['--no-sandbox']});
 // Portrait is the supported smartphone play orientation. Landscape is an
 // opt-in diagnostic, not a release gate; keep the full portrait assertions.
 const viewports=[[320,568],[384,640],[430,740]];
 if(process.env.BR_CHECK_LANDSCAPE==='1')viewports.push([853,384]);
 for(const [width,height] of viewports){
  const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const page=await context.newPage();
  await page.goto('http://127.0.0.1:'+server.address().port+'/preview.html');
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now()+1000));
  for(let size=2;size<=6;size++){
   for(const phase of ['opening','target','target-showcase','stance-turn','stance-target','stance-attack-showcase','stance-defense-showcase','stance-sp-showcase','social-notice','duel','form-turn','form-target','transform','transform-borrowed','transform-own-hunt','result','dice-win','dice-draw','dice-raw','dice-conversion','relocate','skill-hunt-showcase','hunt-active','hunt-cleared','pilot-activation','finished']){
    if(size===2&&['skill-hunt-showcase','hunt-active','hunt-cleared','pilot-activation','transform-borrowed','transform-own-hunt'].includes(phase))continue;
    await page.evaluate(async({size,phase})=>{
     const {createMatch,cpuEntries,advanceMatch}=await import('./play.mjs');
     const cards=await fetch('./cards.json').then(r=>r.json());
     const entry={id:'me',machine:phase.startsWith('transform')?'騎':'将',pilot:phase==='transform-borrowed'?'bull':phase.startsWith('transform')?'bull-master':'bull',counts:[3,3,3],formCounts:[3,3,3]};
     const now=Date.now(),match=createMatch(cpuEntries(size,entry,cards,()=>.25),cards,now,()=>.25,{opening:phase==='opening'});
     if(phase==='pilot-activation'){
      const victim=match.battle.ring.find(x=>x!=='me');
      const target=match.battle.ring.find(x=>x!=='me'&&x!==victim);
      match.battle.ring=match.battle.ring.filter(x=>x!==victim);match.battle.ring.splice(match.battle.ring.indexOf('me'),0,victim);
      match.battle.players[victim].hunted=true;match.battle.players[victim].pilot='inma';match.battle.players[victim].inmaCount=3;
      match.battle.events=[{kind:'normal-roll',turn:'me',target,turnFaces:[6],targetFaces:[2],winner:target},{kind:'pilot-activation',owner:victim,user:'me',pilot:'inma'}];
      match.window.kind='result';match.window.deadline=now+1600;match.window.openedAt=now-1400;match.window.options={};
     }else if(phase==='dice-raw'||phase==='dice-conversion'){
      const target=match.battle.ring.find(x=>x!=='me');match.window.kind='result';match.window.options={};match.window.impactMs=1500;match.window.normalMs=3700;match.window.effectSequence=true;match.window.before={ring:[...match.battle.ring],players:Object.fromEntries(match.battle.ring.map(id=>[id,{...match.battle.players[id],maxHp:match.battle.players[id].maxHp}])),scores:{...match.battle.scores},turn:match.battle.turn};match.window.deadline=now+(phase==='dice-raw'?4900:4100);match.window.openedAt=now-600;match.battle.events=[{kind:'normal-roll',turn:'me',target,rawTurn:[6,6],rawTarget:[2,2],turnFaces:[1,1],targetFaces:[2,2],winner:'me'},{kind:'pilot-conversion',owner:'me',user:'me',id:'me',pilot:'arkin',from:6,to:1,indices:[0,1]}];
     }else if(phase==='dice-win'||phase==='dice-draw'){
      const target=match.battle.ring.find(x=>x!=='me');
      match.window.kind='result';match.window.options={};match.window.impactMs=1500;match.window.normalMs=2000;match.window.deadline=now+2500;match.window.openedAt=now-1600;
      match.battle.events=[{kind:'normal-roll',turn:'me',target,turnFaces:[2,3,4],targetFaces:phase==='dice-win'?[2,4,6]:[2,3,4],winner:phase==='dice-win'?'me':null}];
     }else if(phase==='result'){
      for(let i=0;i<15&&match.window.kind!=='result';i++)advanceMatch(match,match.window.deadline,()=>.25);
      match.window.deadline=now+450;match.window.openedAt=now-650;delete match.window.postMs;delete match.window.effectSequence;
      // Layout-only stress fixture: long confirmed damage readout.
      const target=match.battle.ring.find(x=>x!=='me');
      match.battle.events=[{kind:'normal-roll',turn:'me',target,turnFaces:[1,2,3],targetFaces:[4,5,6]},...Array.from({length:6},(_,i)=>({kind:'damage',id:i%2?'me':target,amount:100})),{kind:'attack-result',id:'me',defender:target,attack:650,defense:150,damage:500}];
     }else if(phase==='social-notice'){
      match.window.kind='social-notice';match.window.options={};match.window.showcase={type:'nice',seq:1,name:'TEST',at:now};match.window.deadline=now+2200;
      }else if(['skill-hunt-showcase','hunt-active','hunt-cleared'].includes(phase)){
      const victim=match.battle.ring.find(x=>x!=='me');
      match.battle.ring=match.battle.ring.filter(x=>x!==victim);match.battle.ring.splice(match.battle.ring.indexOf('me'),0,victim);
      match.battle.players[victim].hunted=phase!=='hunt-cleared';
      match.window.kind=phase==='skill-hunt-showcase'?phase:'target';
      match.window.showcase=phase==='skill-hunt-showcase'?{killer:'me',victim}:undefined;
      match.window.options=phase==='skill-hunt-showcase'?{}:{me:{target:match.battle.ring.filter(x=>x!=='me')}};
      match.window.deadline=now+1000;
     }else if(phase==='target-showcase'||phase.endsWith('-showcase')){
      match.target=match.battle.ring.find(x=>x!=='me');
      const stance=phase.split('-')[1];
      if(phase==='target-showcase'){match.window.kind=phase;match.window.showcase={id:match.target,side:'target'};}
      else{match.window.kind='stance-showcase';match.window.showcase={id:'me',side:'turn',stance};match.battle.players.me.stance=stance;match.battle.players.me.spUsed=false;}
      match.window.options={};match.window.deadline=now+(stance==='sp'?3250:750);match.window.openedAt=now-750;
     }else if(phase==='target'||phase==='stance-turn'){
      match.window.attentionMs=0;match.window.kind=phase;match.target=phase==='target'?null:match.battle.ring.find(x=>x!=='me');match.window.options={me:phase==='target'?{target:match.battle.ring.filter(x=>x!=='me')}:{stance:['attack','defense','sp']}};
     }else if(phase==='stance-target'||phase==='duel'){
      match.window.attentionMs=0;match.target='me';match.window.kind=phase;match.window.options={me:phase==='duel'?{dice:[1,2,3]}:{stance:['attack','defense','sp']}};
     }else if(phase.startsWith('transform')){
      const {knightFormOwner}=await import('./battle.mjs');
      if(phase!=='transform'){const victim=match.battle.ring.find(x=>x!=='me');match.battle.ring=match.battle.ring.filter(x=>x!==victim);match.battle.ring.splice(match.battle.ring.indexOf('me'),0,victim);match.battle.players[victim].hunted=true;match.battle.players[victim].pilot='bull-master';}
      const owner=knightFormOwner(match.battle,'me');if(!owner)throw Error('missing transformation owner');
      match.battle.players.me.form=2;match.window.kind='transform';match.window.transformation={id:'me',from:1,to:2,...(owner==='me'?{}:{owner})};match.window.options={};match.window.deadline=now+850;match.window.openedAt=now-150;
     }else if(phase==='form-turn'||phase==='form-target'||phase==='relocate'){
      if(phase==='form-target')match.target='me';
      match.window.attentionMs=0;match.window.kind=phase;match.window.options={me:phase.startsWith('form-')?{form:[1,2,3]}:{move:[false,true]}};
     }else if(phase==='finished'){match.window=null;match.battle.winner='me';match.battle.players.me.spUsed=true;}
     localStorage.setItem('battleroyal-preview-v1',JSON.stringify({match,run:{size,wins:0},entry,pausedAt:now}));
    },{size,phase});
    await page.reload();
    await page.locator('#resume').waitFor({state:'visible'});
    await page.locator('#resume').evaluate(button=>button.click());
    await page.locator('#game').waitFor({state:'visible'});
    if(['skill-hunt-showcase','hunt-active','hunt-cleared'].includes(phase)){
     const rotated=page.locator('#ring .hunted-pilot img');
     assert.equal(await rotated.count(),phase==='hunt-cleared'?0:1);
     if(phase!=='hunt-cleared'){
      await page.waitForFunction(()=>document.querySelector('#ring .hunted-pilot img')?.naturalWidth>0);
      const card=await rotated.evaluate(e=>{const r=e.getBoundingClientRect(),p=e.parentElement.getBoundingClientRect();return {inside:r.width>0&&r.height>0&&r.left>=p.left-1&&r.right<=p.right+1&&r.top>=p.top-1&&r.bottom<=p.bottom+1,transform:getComputedStyle(e).transform,rect:{x:r.x,y:r.y,w:r.width,h:r.height},slot:{x:p.x,y:p.y,w:p.width,h:p.height}};});
      assert.ok(card.inside,JSON.stringify({width,height,size,phase,card}));assert.equal(card.transform,'matrix(0, 1, -1, 0, 0, 0)');
     }
     if(phase==='skill-hunt-showcase'){assert.equal(await page.locator('.br-skill-hunt').innerText(),'ՏKIᒪᒪ HUNT');assert.equal(await page.locator('#choices button').count(),0);}
     else assert.equal(await page.locator('.br-skill-hunt').count(),0);
    }
    if(phase==='pilot-activation'){
     const lifted=page.locator('#ring .pilot-activated');assert.equal(await lifted.count(),1);assert.equal(await lifted.evaluate(e=>e.classList.contains('hunted-pilot')),true);
     assert.equal(await page.locator('#ring .fighter.me .pilot-activated').count(),0);assert.equal(await page.locator('#ring .fighter.me .br-pilot-caption').count(),0);assert.match(await page.locator('#ring .br-pilot-caption').innerText(),/INMA！/);
     assert.equal(await lifted.locator('img').evaluate(e=>getComputedStyle(e).transform),'matrix(0, 1, -1, 0, 0, 0)');
     assert.equal(await page.locator('#ring .inma-counter').innerText(),'3/6');
    }
    if(['target','target-showcase','stance-turn','duel'].includes(phase)){assert.equal(await page.locator('#ring .br-turn-machine').count(),1);assert.equal(await page.locator('#ring .br-combat-banner').count(),1);}
    if(phase==='target'){assert.equal(await page.locator('#ring .br-active-turn').count(),1);assert.equal(await page.locator('#ring .br-active-target').count(),0);assert.equal(await page.locator('#ring .br-inactive').count(),size-1);}
    if(phase==='target-showcase'){assert.equal(await page.locator('#ring .br-clash-card').count(),2);assert.equal(await page.locator('#ring .br-clash-contact').count(),1);}
    if(phase==='target-showcase'||phase==='stance-turn'){assert.equal(await page.locator('#ring .br-active-turn').count(),1);assert.equal(await page.locator('#ring .br-active-target').count(),1);assert.equal(await page.locator('#ring .br-inactive').count(),size-2);}
    if(phase==='target'){assert.equal(await page.locator('#ring .br-target-selectable').count(),size-1);assert.equal(await page.locator('#ring .fighter.me.br-target-selectable').count(),0);assert.ok(await page.locator('#ring .br-target-selectable').evaluateAll(es=>es.every(e=>getComputedStyle(e).animationName.includes('br-target-heartbeat'))));}
    if(phase==='dice-raw'||phase==='dice-conversion'){assert.equal(await page.locator('#duel').getAttribute('data-stage'),'normal');assert.equal(await page.locator('#duel [data-outcome]').count(),0);const dice=await page.locator('#duel .dice-side.green .br-pip-die').evaluateAll(es=>es.map(e=>e.dataset.face));assert.deepEqual(dice,phase==='dice-raw'?['6','6']:['1','1']);assert.equal(await page.locator('#ring .pilot-activated').count(),phase==='dice-raw'?0:1);assert.equal(await page.locator('#duel .br-die-converted').count(),phase==='dice-raw'?0:2);if(phase==='dice-conversion')assert.equal(await page.locator('#duel .br-die-static').count(),2);}
    if(phase==='dice-win'||phase==='dice-draw'){
     assert.equal(await page.locator('#duel').getAttribute('data-stage'),'normal');
     const sizes=await page.locator('#duel .dice-side').evaluateAll(es=>es.map(e=>({outcome:e.dataset.outcome,width:e.querySelector('.br-pip-die').offsetWidth,inside:[...e.querySelectorAll('.br-pip-die')].every(d=>{const r=d.getBoundingClientRect(),b=e.getBoundingClientRect();return r.left>=b.left-2&&r.right<=b.right+2&&r.top>=b.top-2&&r.bottom<=b.bottom+2})})));
     assert.equal(sizes.length,2);if(phase==='dice-win'){assert.ok(sizes.find(x=>x.outcome==='win').width>=sizes.find(x=>x.outcome==='lose').width*1.2,JSON.stringify(sizes));}else{assert.ok(sizes.every(x=>x.outcome==='draw'));assert.equal(sizes[0].width,sizes[1].width);}
     assert.ok(sizes.every(x=>x.inside),JSON.stringify({width,height,size,phase,sizes}));
    }
    if(phase==='duel'){const dice=await page.locator('#choices .br-pip-die').evaluateAll(es=>es.map(e=>({w:e.getBoundingClientRect().width,h:e.getBoundingClientRect().height,pips:e.children.length})));assert.equal(dice.length,6);assert.ok(dice.every(d=>d.w>=25&&d.h>=25&&d.pips>=1&&d.pips<=6),JSON.stringify(dice));}
    if(phase==='result'){assert.equal(await page.locator('#ring .br-attack-impact').count(),1);assert.equal(await page.locator('#ring').getAttribute('data-attack-style'),'scatter');assert.equal(await page.locator('#ring .br-attack-fx[data-effect=scatter] .br-projectile').count(),7);assert.equal(await page.locator('#ring .br-card-hole').count(),7);assert.equal(await page.locator('#duel .br-pip-die').count(),6);assert.equal(await page.locator('#duel .br-critical').count(),1);assert.equal(await page.locator('#duel .br-fumble').count(),1);}
    if(phase==='finished'){assert.equal(await page.locator('.br-victory-banner>strong').innerText(),'VICTORY');assert.equal(await page.locator('.br-victory-icon').count(),1);assert.equal(await page.locator('.br-victory').evaluate(e=>getComputedStyle(e).pointerEvents),'none');const back=page.locator('#ring .fighter.me img.pilot-back');assert.equal(await back.count(),1);await page.waitForFunction(()=>document.querySelector('#ring .fighter.me img.pilot-back')?.naturalWidth>0);assert.match(await back.getAttribute('src'),/card-back\.webp$/);}
    if(phase==='opening'){assert.equal(await page.locator('#ring .opening-fighter').count(),size);assert.deepEqual(await page.locator('#ring .opening-fighter').evaluateAll(es=>es.map(e=>Number(e.dataset.entryOrder))),Array.from({length:size},(_,i)=>i+1));assert.equal(await page.locator('#choices button').count(),0);
     const descent=await page.locator('#ring .opening-fighter').first().evaluate(e=>{const art=e.querySelector('.art'),a=art.getAnimations().find(x=>x.animationName==='br-entry-drop');if(!a)return null;const time=a.currentTime,delay=a.effect.getTiming().delay,duration=a.effect.getTiming().duration;a.pause();const ys=[.15,.50,.70,1].map(r=>{a.currentTime=delay+duration*r;return new DOMMatrix(getComputedStyle(art).transform).m42});a.currentTime=time;a.play();return {ys,overflow:getComputedStyle(e).overflow,artOverflow:getComputedStyle(art).overflow,duration};});assert.ok(descent&&descent.overflow==='visible'&&descent.artOverflow==='visible'&&descent.duration===350&&descent.ys[0]<descent.ys[1]&&descent.ys[1]<descent.ys[2]&&descent.ys[2]<-5&&Math.abs(descent.ys[3])<1,JSON.stringify(descent));
     const perspective=await page.locator('#ring .opening-fighter').first().evaluate(e=>{const m=e.querySelector('.art>img'),a=m.getAnimations().find(x=>x.animationName==='br-entry-machine-scale');if(!a)return null;const time=a.currentTime,delay=a.effect.getTiming().delay,duration=a.effect.getTiming().duration;a.pause();const scales=[.12,.32,.67,.76,1].map(r=>{a.currentTime=delay+duration*r;return new DOMMatrix(getComputedStyle(m).transform).a});a.currentTime=time;a.play();return scales;});assert.ok(perspective&&perspective[0]>1.7&&perspective[1]>1.4&&perspective[2]<1.15&&Math.abs(perspective[3]-1)<.01&&Math.abs(perspective[4]-1)<.01,JSON.stringify(perspective));assert.equal(await page.locator('.br-deploy-title').innerText(),'BATTLE START！');
     const first=page.locator('#ring .br-first-turn-banner'),firstId=await first.getAttribute('data-player');
     assert.equal(await page.locator('#ring .br-first-turn').getAttribute('data-player'),firstId);
     assert.equal(await first.locator('small').innerText(),'FIRST TURN');
     assert.equal(firstId,await page.evaluate(()=>JSON.parse(localStorage.getItem('battleroyal-preview-v1')).match.battle.turn));
     assert.equal(await first.locator('strong').innerText(),firstId==='me'?'YOU':firstId.toUpperCase());
     // Geometry checks below concern the landed board, not the intentionally enlarged moving art.
     await page.locator('#ring').evaluate(e=>{for(const a of e.getAnimations({subtree:true})){const end=a.effect.getComputedTiming().endTime;if(Number.isFinite(end)){a.pause();a.currentTime=end;}}});

    }
    if(phase.startsWith('transform')){const lifted=page.locator('#ring .pilot-activated');assert.equal(await lifted.count(),1);assert.equal(await page.locator('#ring .fighter.me .pilot-activated').count(),phase==='transform-borrowed'?0:1);assert.equal(await lifted.evaluate(e=>e.classList.contains('hunted-pilot')),phase==='transform-borrowed');await page.locator('.form-showcase').waitFor({state:'visible'});await page.waitForFunction(()=>[...document.querySelectorAll('.form-showcase img')].every(i=>i.naturalWidth>0));assert.match(await page.locator('.form-announcement').innerText(),/弐式へ変形/);const stacking=await page.locator('#ring>.form-showcase').evaluate(panel=>{const ring=panel.parentElement,seat=ring.querySelector('.fighter.br-pilot-focus'),r=seat.getBoundingClientRect(),p=panel.getBoundingClientRect();const left=Math.max(r.left,p.left),right=Math.min(r.right,p.right),top=Math.max(r.top,p.top),bottom=Math.min(r.bottom,p.bottom);const old=panel.style.pointerEvents;panel.style.pointerEvents='auto';try{const first=document.elementsFromPoint((left+right)/2,(top+bottom)/2).find(e=>panel.contains(e)||seat.contains(e));return {overlap:right>left&&bottom>top,foreground:!!first&&panel.contains(first),panelZ:Number(getComputedStyle(panel).zIndex),fighterZ:Number(getComputedStyle(seat).zIndex)};}finally{panel.style.pointerEvents=old;}});assert.ok(stacking.overlap&&stacking.foreground&&stacking.panelZ>stacking.fighterZ,JSON.stringify({width,height,size,phase,stacking}));}
    if(phase.startsWith('stance-')&&phase.endsWith('-showcase')){
     await page.locator('.stance-showcase-card').waitFor({state:'visible'});
     await page.waitForFunction(()=>document.querySelector('.stance-showcase-card').naturalWidth>0);
     const inside=await page.locator('.stance-showcase-card').evaluate(e=>{const r=e.getBoundingClientRect(),p=e.parentElement.getBoundingClientRect();return r.width>=60&&r.height>=60&&r.left>=p.left-1&&r.right<=p.right+1&&r.top>=p.top-1&&r.bottom<=p.bottom+1;});
     assert.ok(inside,JSON.stringify({width,height,size,phase}));assert.equal(await page.locator('#choices button').count(),0);
    }
    if(phase==='stance-turn'||phase==='stance-target'){
     await page.waitForFunction(()=>document.querySelectorAll('#choices .stance-choice img').length===3&&[...document.querySelectorAll('#choices .stance-choice img')].every(i=>i.naturalWidth>0));
     const cards=await page.locator('#choices .stance-choice img').evaluateAll(images=>images.map(img=>{const r=img.getBoundingClientRect(),b=img.parentElement.getBoundingClientRect();return {width:r.width,height:r.height,inside:r.left>=b.left-1&&r.right<=b.right+1&&r.top>=b.top-1&&r.bottom<=b.bottom+1};}));
     assert.ok(cards.every(c=>c.width>=60&&c.height>=60&&c.inside),JSON.stringify({width,height,size,phase,cards}));
     const myDf=Number((await page.locator('#ring .fighter.me .br-df-value').innerText()).replace('DF ','')),mySp=Number((await page.locator('#ring .fighter.me .stats').innerText()).replace('SP ',''));
     const defense=page.locator('#choices [data-stance=defense]'),sp=page.locator('#choices [data-stance=sp]');assert.equal(await defense.locator('.br-df-choice-bonus').textContent(),'DF＋'+myDf+'攻撃−50');assert.equal(await sp.locator('.br-sp-choice-bonus').textContent(),'攻撃＋'+mySp*50);assert.ok(await defense.locator('.br-df-choice-bonus').evaluate(e=>{const r=e.getBoundingClientRect(),b=e.parentElement.getBoundingClientRect();return r.top>=b.top&&r.bottom<=b.bottom&&r.left>=b.left&&r.right<=b.right&&e.scrollWidth<=e.clientWidth+1;}));
    }
    if(phase==='form-turn'||phase==='form-target'){const buttons=await page.locator('#choices .br-form-choice').evaluateAll(es=>es.map(e=>({name:e.querySelector('.br-form-name').textContent,values:[...e.querySelectorAll('.br-form-stat b')].map(b=>Number(b.textContent)),best:e.querySelector('.br-form-best').textContent,fits:[...e.querySelectorAll('.br-form-stat,.br-form-name,.br-form-subtitle')].every(x=>{const r=x.getBoundingClientRect(),b=e.getBoundingClientRect();return r.top>=b.top&&r.bottom<=b.bottom&&r.left>=b.left&&r.right<=b.right&&x.scrollWidth<=x.clientWidth+1;})})));assert.deepEqual(buttons,[{name:'壱式',values:[250,300,350],best:'350',fits:true},{name:'弐式',values:[350,300,250],best:'350',fits:true},{name:'参式',values:[250,350,300],best:'350',fits:true}],JSON.stringify({width,height,size,phase,buttons}));}
    assert.equal(await page.locator('#ring .fighter .art + .who').count(),size);
    if(phase==='stance-defense-showcase'){const overlap=page.locator('#ring .fighter.me .art.br-overlap.br-machine-sideways');assert.equal(await overlap.count(),1);const geometry=await overlap.evaluate(e=>{const a=e.getBoundingClientRect(),m=e.children[0].getBoundingClientRect(),p=e.children[1].getBoundingClientRect();return {ok:m.left>=a.left-2&&m.right<=a.right+2&&m.top>=a.top-2&&m.bottom<=a.bottom+2&&p.left>=a.left-4&&p.right<=a.right+4&&p.top>=a.top-4&&p.bottom<=a.bottom+4,a:a.toJSON(),m:m.toJSON(),p:p.toJSON()};});assert.ok(geometry.ok,JSON.stringify({width,height,size,phase,geometry}));}
    if(phase.startsWith('stance-')&&phase.endsWith('-showcase')){const mode=phase.split('-')[1],color={attack:'rgb(161, 38, 50)',defense:'rgb(36, 83, 168)',sp:'rgb(212, 163, 0)'}[mode];assert.equal(await page.locator('#ring .fighter.me').getAttribute('data-stance'),mode);assert.equal(await page.locator('#ring .fighter.me').evaluate(e=>getComputedStyle(e,'::after').borderTopColor),color);}
    if(phase==='target'){const prompt=page.locator('#game .br-choice-prompt');assert.equal(await prompt.isVisible(),true);assert.match(await prompt.innerText(),/攻撃する相手カードをタップ/);}
    if(height>width&&size<=4&&phase==='target'){const cardSizes=await page.locator('#ring .fighter .art>img:first-child').evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return {w:r.width,h:r.height};}));assert.ok(cardSizes.every(c=>c.w>=width*.19&&c.h>=45),JSON.stringify({width,height,size,cardSizes}));}
    if(size>=3){const order=await page.locator('#ring .fighter .art').evaluateAll(es=>es.map(a=>({direction:getComputedStyle(a).flexDirection,machine:a.children[0].offsetLeft,pilot:a.children[1].offsetLeft})));assert.ok(order.every(x=>x.direction==='row'&&(phase==='stance-defense-showcase'||phase==='hunt-active'||phase==='skill-hunt-showcase'||phase==='pilot-activation'||x.machine<x.pilot)),JSON.stringify({width,height,size,phase,order}));}
    if(size===2){const geometry=await page.locator('#ring .fighter').evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect(),a=e.querySelector('.art'),[machine,pilot]=a.children;return {x:r.x,y:r.y,w:r.width,h:r.height,dx:machine.offsetLeft-pilot.offsetLeft,reverse:getComputedStyle(a).flexDirection};}));const [left,right]=geometry;assert.ok(left.x+left.w<=right.x+1&&Math.abs(left.y-right.y)<1&&Math.abs(left.h-right.h)<1,JSON.stringify({width,height,phase,geometry}));if(!['stance-defense-showcase','hunt-active','skill-hunt-showcase'].includes(phase))assert.ok(left.dx>0&&right.dx<0,JSON.stringify({width,height,phase,geometry}));assert.equal(left.reverse,'row-reverse');assert.equal(right.reverse,'row');if(phase==='result')assert.equal(await page.locator('#duel.horizontal .dice-side').count(),2);}
    assert.equal(await page.locator('#ring .hp').count(),0);assert.equal(await page.locator('#ring .br-hp-value').count(),size);assert.ok(await page.locator('#ring .br-hp-value').evaluateAll(es=>es.every(e=>/^HP \d+$/.test(e.textContent)&&parseFloat(getComputedStyle(e).fontSize)>=14)));
    assert.equal(await page.locator('#ring .br-df-value').count(),size);assert.ok(await page.locator('#ring .br-df-value').evaluateAll(es=>es.every(e=>/^DF \d+$/.test(e.textContent)&&parseFloat(getComputedStyle(e).fontSize)>=14)));
    if(phase==='stance-sp-showcase'){const sp=await page.locator('#ring .fighter.me .stats').innerText(),n=Number(sp.replace('SP ','')),value=page.locator('.br-sp-transform-value');assert.equal(await value.count(),1);assert.ok(await value.evaluate(e=>parseFloat(getComputedStyle(e).fontSize)>=28));assert.equal(await page.locator('#ring .fighter.me .br-sp-bonus').innerText(),'攻撃＋'+n*50);assert.ok(['SP '+n,'攻撃値＋'+n*50].includes(await value.innerText()));}
    if(phase==='stance-defense-showcase'){const df=page.locator('#ring .fighter.me .br-df-value');assert.equal(await df.evaluate(e=>getComputedStyle(e).color),'rgb(184, 227, 255)');const value=page.locator('.br-df-showcase-value');assert.equal(await value.innerText(),(await df.innerText())+'！');assert.ok(await value.evaluate(e=>parseFloat(getComputedStyle(e).fontSize)>=28));}
    assert.equal(await page.locator('#ring .br-score').count(),size);assert.ok(await page.locator('#ring .br-score').evaluateAll(es=>es.every(e=>parseFloat(getComputedStyle(e).fontSize)>=13&&e.getAttribute('aria-label').includes('勝ち点'))));
    const state=await page.evaluate(()=>{
     const rect=e=>{const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,height:r.height,width:r.width};};
     const all=[...document.querySelectorAll('#game .fighter,#game .fighter .stats,#game #choices button,#game .dice-side,#game #status,#game #result,#game #pause,#game .form-showcase,#game .form-announcement,#game .br-skill-hunt')];
     const outside=all.filter(e=>{const r=rect(e);return r.top<0||r.left<0||r.bottom>innerHeight+1||r.right>innerWidth+1||r.height<=0||r.width<=0;}).map(e=>e.className||e.id||e.textContent);
     const clippedMeta=[...document.querySelectorAll('#game .fighter')].flatMap(f=>{const r=f.getBoundingClientRect();return [...f.querySelectorAll('.br-hp-value,.br-df-value,.br-score,.stats')].filter(e=>{const b=e.getBoundingClientRect();return b.left<r.left+2||b.right>r.right-2||b.top<r.top||b.bottom>r.bottom||e.scrollWidth>e.clientWidth+1;}).map(e=>({text:e.textContent,rect:e.getBoundingClientRect().toJSON(),card:r.toJSON(),scroll:e.scrollWidth,client:e.clientWidth}));});
     const clippedSeats=[...document.querySelectorAll('#game .fighter')].filter(e=>e.scrollHeight>e.clientHeight+2||e.scrollWidth>e.clientWidth+2).map(e=>({id:e.dataset.player,scroll:[e.scrollWidth,e.scrollHeight],client:[e.clientWidth,e.clientHeight],seat:rect(e),art:rect(e.querySelector('.art')),children:[...e.querySelector('.art').children].map(c=>({className:c.className,rect:rect(c)}))}));const clipped=clippedSeats.length;
     const result=document.querySelector('#result'), controls=document.querySelector('.battle-controls'),audience=document.querySelector('#audience');
     return {outside,clipped,clippedSeats,clippedMeta,ring:rect(document.querySelector('#ring')),count:document.querySelectorAll('#ring .fighter').length,scroll:scrollY,overflow:document.documentElement.scrollHeight>innerHeight+1,overlap:result.scrollHeight>result.clientHeight+1||result.getBoundingClientRect().bottom>audience.getBoundingClientRect().top+1||controls.getBoundingClientRect().bottom>innerHeight+1,button:[...document.querySelectorAll('#choices button')].every(e=>e.getBoundingClientRect().height>=39)};
    });
    assert.equal(state.count,size);assert.deepEqual(state.outside,[],JSON.stringify({width,height,size,phase,state}));assert.deepEqual(state.clippedMeta,[],JSON.stringify({width,height,size,phase,state}));assert.equal(state.clipped,0,JSON.stringify({width,height,size,phase,state}));assert.equal(state.scroll,0);assert.equal(state.overflow,false);assert.equal(state.overlap,false,JSON.stringify({width,height,size,phase,state}));assert.equal(state.button,true);
    // Compare the actual shared renderer from every seat and from a spectator.
    // No viewpoint-dependent rotation, including after a Hunt relocation.
    if(phase==='opening'||phase==='hunt-active'){
     const check=await page.evaluate(async({phase})=>{
      const {publicMatch}=await import('./play.mjs');
      const {createBattleView}=await import('./battle-view.mjs');
      const {seatPositions}=await import('./layout.mjs');
      const {match}=JSON.parse(localStorage.getItem('battleroyal-preview-v1'));
      const ring=match.battle.ring;
      const original=document.querySelector('#game');
      const host=document.createElement('div'),copy=original.cloneNode(true);
      host.append(copy);document.body.append(host);
      const out=[];
      try{
       for(const self of [...ring,null]){
        const view=createBattleView({root:host,playerId:self,clock:()=>Date.now(),artNode:()=>document.createElement('img'),playerName:id=>id});
        const snapshot=publicMatch(match,self);
        view.render(snapshot,{size:ring.length,wins:0});
        const seatMap=()=>[...host.querySelectorAll('#ring .fighter')].map(e=>[e.querySelector('.fighter-profile-name').textContent,e.style.gridRow,e.style.gridColumn]);
        const originalSeats=seatMap();
        if(phase==='hunt-active'){for(const turn of ring){view.render({...snapshot,turn},{size:ring.length,wins:0});if(JSON.stringify(seatMap())!==JSON.stringify(originalSeats))throw Error('seat changed during turn');}view.render(snapshot,{size:ring.length,wins:0});}
        if(phase==='opening'){for(const a of host.getAnimations({subtree:true})){const end=a.effect.getComputedTiming().endTime;if(Number.isFinite(end)){a.pause();a.currentTime=end;}}}
        const fighters=[...host.querySelectorAll('#ring .fighter')];
        out.push({self,seats:fighters.map(el=>({name:el.querySelector('.fighter-profile-name').textContent,row:Number(el.style.gridRow),col:Number(el.style.gridColumn),machine:(()=>{const v=getComputedStyle(el.querySelector('.art>img')).transform;return v==='matrix(1, 0, 0, 1, 0, 0)'?'none':v;})(),pilot:getComputedStyle(el.querySelector('.art>img:nth-child(2),.hunted-pilot img')).transform,seat:getComputedStyle(el).transform,order:getComputedStyle(el.querySelector('.art')).flexDirection})),own:fighters.filter(el=>el.classList.contains('me')).map(el=>el.querySelector('.fighter-profile-name').textContent)});
       }
      }finally{host.remove();}
      return {out,expected:ring.map((id,i)=>({name:id,row:seatPositions(ring.length)[i][0],col:seatPositions(ring.length)[i][1],machine:'none',pilot:match.battle.players[id].hunted?'matrix(0, 1, -1, 0, 0, 0)':'none',seat:'none',order:ring.length===2&&i===0?'row-reverse':'row'})),sp:ring.map(id=>match.battle.players[id].sp)};
     },{phase});
     for(const v of check.out){assert.deepEqual(v.seats,check.expected,JSON.stringify({width,height,size,phase,self:v.self}));assert.deepEqual(v.own,v.self===null?[]:[v.self]);}
     if(phase==='opening')assert.deepEqual(check.sp,[...check.sp].sort((a,b)=>b-a));
    }
    if(phase==='finished'){
     const outcomes=await page.evaluate(async()=>{const {publicMatch}=await import('./play.mjs'),{createBattleView}=await import('./battle-view.mjs');const {match}=JSON.parse(localStorage.getItem('battleroyal-preview-v1'));const host=document.createElement('div');host.append(document.querySelector('#game').cloneNode(true));document.body.append(host);try{return ['me',match.battle.ring.find(id=>id!=='me'),null].map(self=>{const view=createBattleView({root:host,playerId:self,artNode:()=>document.createElement('img'),playerName:()=> 'Zar1.',playerIcon:()=> 'knight',playerComment:()=> '逃げきれん。'});view.render(publicMatch(match,self),{size:match.battle.ring.length,wins:1,rewardChips:5});assertReward();function assertReward(){const reward=host.querySelector('.br-victory-reward');if(self==='me'){if(reward?.textContent!=='5 CHIP 獲得！')throw Error('missing confirmed chip display');}else if(reward)throw Error('reward shown to nonwinner');}const banner=host.querySelector('.br-victory-banner');return [banner.querySelector('strong').textContent,banner.querySelector('b').textContent,banner.querySelector('.br-victory-icon').getAttribute('src').endsWith('/knight.webp'),banner.querySelector('.br-victory-comment').textContent];});}finally{host.remove();}});
     assert.deepEqual(outcomes,[['VICTORY','Zar1.',true,'逃げきれん。'],['DEFEAT','Zar1.',true,'逃げきれん。'],['VICTORY','Zar1.',true,'逃げきれん。']]);
    }
    if(phase==='social-notice'){
     const info=await page.locator('.br-social-notice').evaluate(n=>{const s=getComputedStyle(n);return {background:s.backgroundColor,alpha:s.color,pointerEvents:s.pointerEvents,fontSize:parseFloat(s.fontSize),width:n.getBoundingClientRect().width,screen:innerWidth};});
     assert.equal(info.background,'rgba(44, 46, 50, 0.55)');assert.match(info.alpha,/0\.9/);assert.equal(info.pointerEvents,'none');assert.ok(info.fontSize<=38);assert.ok(info.width<=info.screen*.72+2);
     assert.equal(await page.locator('#choices button').count(),0);assert.equal(await page.locator('#pause').isEnabled(),true);
    }

   }
  }
  // A single DOM text element changes from SP 8 into attack +400 after 2.5 seconds, retaining SP until the conversion beat.
  const spMorph=await page.evaluate(async()=>{
   const {createBattleView}=await import('./battle-view.mjs'),{createMatch,publicMatch,SP_SHOWCASE_MS,SP_CONVERT_AT_MS}=await import('./play.mjs');
   const cards=await fetch('./cards.json').then(r=>r.json()),host=document.createElement('div');host.append(document.querySelector('#game').cloneNode(true));document.body.append(host);
   try{let now=1000;const g=createMatch([{id:'a',machine:'将',pilot:'bull'},{id:'b',machine:'博',pilot:'bull'}],cards,now,()=>.3),p=publicMatch(g,'a');p.players.a.sp=8;p.players.a.stance='sp';p.window={id:200,kind:'stance-showcase',deadline:now+SP_SHOWCASE_MS,showcase:{id:'a',stance:'sp',side:'turn'},options:{},submitted:{}};
    const view=createBattleView({root:host,playerId:'a',clock:()=>now,artNode:()=>document.createElement('img'),playerName:id=>id});view.render(p,{size:2,wins:0});const value=host.querySelector('.br-sp-transform-value'),initial=value.textContent;now+=SP_CONVERT_AT_MS-1;view.render(p,{size:2,wins:0});const before=value.textContent;now+=1;view.render(p,{size:2,wins:0});return {initial,before,after:value.textContent,same:value===host.querySelector('.br-sp-transform-value'),count:host.querySelectorAll('.br-sp-transform-value').length};
   }finally{host.remove();}
  });assert.deepEqual(spMorph,{initial:'SP 8',before:'SP 8',after:'攻撃値＋400',same:true,count:1});
  // Exercise each animation family on the actual shared renderer, including counterattacks.
  const fxChecks=await page.evaluate(async()=>{
   const {createBattleView}=await import('./battle-view.mjs');
   const {attackStyle}=await import('./layout.mjs');
   const {createMatch,publicMatch}=await import('./play.mjs');
   const cards=await fetch('./cards.json').then(r=>r.json()),host=document.createElement('div');
   host.append(document.querySelector('#game').cloneNode(true));document.body.append(host);const game=host.querySelector('#game');game.hidden=false;
   const out=[];
   try{
    for(const [machine,form,count] of [['将',1,1],['王',1,2],['騎',1,2],['騎',1,3],['騎',2,1],['騎',3,2],['士',1,3],['帝',1,3],['衛',1,3],['博',1,3],['官',1,2]]){
     const now=Date.now(),g=createMatch([{id:'a',machine:'将',pilot:'bull'},{id:'b',machine,pilot:'bull'}],cards,now,()=>.3);
     const p=publicMatch(g,'a');p.players.b.form=form;
     const before=structuredClone(p);delete before.window;delete before.events;
     const impactMs=attackStyle(machine,form,count).endsWith('-heavy')?2300:1500;
     p.window={id:99,kind:'result',deadline:now+impactMs-50,before,impactMs,target:'b',options:{},submitted:{}};
     p.events=[{kind:'normal-roll',turn:'a',target:'b',turnFaces:[6],targetFaces:Array(count).fill(2),winner:'b'},{kind:'attack-result',id:'b',defender:'a',attack:350,defense:0,damage:350},{kind:'damage',id:'a',amount:350}];
     const view=createBattleView({root:host,playerId:'a',clock:()=>now,artNode:()=>document.createElement('img'),playerName:id=>id});view.render(p,{size:2,wins:0});
     const ring=host.querySelector('#ring'),fx=ring.querySelector('.br-attack-fx'),source=ring.querySelector('[data-player=b]'),target=ring.querySelector('[data-player=a]');
     const kind=attackStyle(machine,form,count);
     out.push({kind,actual:ring.dataset.attackStyle,target:target.classList.contains('br-attack-impact'),seats:ring.querySelectorAll('.fighter').length,source:kind==='lunge'?source.classList.contains('br-attack-lunge'):!!fx,ram:kind==='ram'?!!fx?.querySelector('.br-ram-card'):true,heavy:kind.endsWith('-heavy')?fx?.classList.contains('br-heavy-beam'):true});
    }
   }finally{host.remove();}
   return out;
  });
  assert.ok(fxChecks.every(x=>x.kind===x.actual&&x.target&&x.seats===2&&x.source&&x.ram&&x.heavy),JSON.stringify(fxChecks));
  // Real engine events through the actual shared renderer, including the borrowed card and post-hit recovery.
  const pilotChecks=await page.evaluate(async()=>{
   const {createBattleView}=await import('./battle-view.mjs'),{createMatch,publicMatch,effectPlan,normalPresentationMs,postPresentationMs,resultTail,resultDuration,RAW_DICE_MS,PILOT_EFFECT_MS,RESULT_ROLL_MS,applyPresentationBoard}=await import('./play.mjs'),{declareStance,beginStanceDuel,setForm}=await import('./battle.mjs'),{battleSe}=await import('./se.mjs');
   const cards=await fetch('./cards.json').then(r=>r.json()),host=document.createElement('div');host.append(document.querySelector('#game').cloneNode(true));document.body.append(host);host.querySelector('#game').hidden=false;
   const out=[],originalPlay=battleSe.play;let sounds=[];battleSe.play=(name)=>sounds.push(name);
   const cases=[['arkin',[6,6],[2]],['fan',[2],[1,1]],['ray',[2],[2,2]],['jake',[1],[2,3,4]],['arts',[1],[2,3,4]],['bull',[2],[2,3,4]],['gil',[2],[2,3]],['oath',[6,6],[6]],['emperor',[2],[2,3,4]],['shield',[6],[2]],['sword',[2],[3]],['cannon',[2],[6]],['kul-master',[1],[2,3,4]],['kul-master',[6,6],[6]],['emperor-master',[2],[2,3,4]],['arkin-master',[6,6,2],[2,3]],['bull-master',[2],[2,3,4]],['inma',[6],[2]],['inma',[2],[2,3,4]],['sword',[2],[3],true]];
   try{for(const [pilot,a,b,borrowed] of cases){const machine=pilot==='emperor-master'?'帝':pilot==='arkin-master'?'王':pilot==='bull-master'?'騎':'将',owner=borrowed?'c':'a';const entries=[{id:'a',machine,pilot:borrowed?'gil':pilot},{id:'b',machine:'博',pilot:'jake'},...(borrowed?[{id:'c',machine:'軍',pilot}]:[])];const g=createMatch(entries,cards,0,()=>.3);g.battle.turn='a';if(borrowed){g.battle.ring=['a','b','c'];g.battle.players.c.hunted=true;}g.battle.players.a.hp=150;if(pilot==='inma')g.battle.players.a.inmaCount=2;g.battle=declareStance(g.battle,'a',pilot==='gil'?'defense':'attack');g.battle=declareStance(g.battle,'b','attack');if(pilot==='bull-master')g.battle=setForm(g.battle,2);const before=publicMatch(g,'a');delete before.window;delete before.events;g.battle=beginStanceDuel(g.battle,'b',a,b);const p=publicMatch(g,'a'),plan=effectPlan(p.events),normalMs=normalPresentationMs(p.events),postMs=postPresentationMs(p.events),impactMs=1500,tail=resultTail(p.events,p.players);p.window={id:99,kind:'result',deadline:resultDuration(p.events,impactMs,tail),before,impactMs,normalMs,postMs,pilotEffectMs:PILOT_EFFECT_MS,effectSequence:2,...tail,target:'b',options:{},submitted:{}};let now=0;const view=createBattleView({root:host,playerId:'a',clock:()=>now,artNode:()=>document.createElement('img'),playerName:id=>id});let seen=0;
   const frames=[...plan.normal.map((f,i)=>({f,now:RESULT_ROLL_MS+RAW_DICE_MS+i*PILOT_EFFECT_MS+50,prior:plan.normal.slice(0,i+1)})),...plan.post.map((f,i)=>({f,now:RESULT_ROLL_MS+normalMs+impactMs+i*PILOT_EFFECT_MS+50,prior:[...plan.normal,{changes:plan.impact},...plan.post.slice(0,i+1)]}))];for(const item of frames){const call=item.f.call;if(call?.pilot!==pilot||call.owner!==owner)continue;seen++;now=item.now;sounds=[];view.render(p,{size:entries.length,wins:0});const focus=[...host.querySelectorAll('#ring .fighter.br-pilot-focus')].map(e=>e.dataset.player),card=host.querySelector('#ring [data-player='+owner+'] .pilot-activated'),caption=host.querySelector('#ring [data-player='+owner+'] .br-pilot-caption')?.textContent??'',expectedBoard=applyPresentationBoard(before,item.prior);const numbers=item.f.changes.every(e=>{const f=host.querySelector('#ring [data-player='+e.id+']');return f.querySelector('.br-hp-value')?.textContent==='HP '+expectedBoard.players[e.id].hp&&[...f.querySelectorAll('.br-ability-hp .br-hp-change')].some(n=>n.textContent===(e.kind==='heal'?'+':'−')+e.amount);});const expectedCue=call.kind==='pilot-conversion'?(call.to===1?'conversion-good':'conversion-bad'):'ability';const bonus=call.bonusKind?(call.bonusKind==='df'?'DF':'攻撃')+'＋'+call.bonus:null;out.push({pilot,owner,focus,card:!!card,animation:card?getComputedStyle(card).animationName:'',duration:card?getComputedStyle(card).animationDuration:'',caption:!!caption,bonus:!bonus||caption.includes(bonus),numbers,sound:sounds.includes(expectedCue),conversion:call.kind!=='pilot-conversion'||host.querySelectorAll('#duel .br-die-converted').length===call.indices.length});}if(!seen)out.push({pilot,owner,missing:true});}
   }finally{battleSe.play=originalPlay;host.remove();}return out;
  });assert.ok(pilotChecks.every(x=>!x.missing&&x.focus?.length===1&&x.focus[0]===x.owner&&x.card&&x.animation.includes('br-pilot-lift')&&x.duration==='2s'&&x.caption&&x.bonus&&x.numbers&&x.sound&&x.conversion),JSON.stringify(pilotChecks));
  await context.close();
  console.log('BattleRoyal fixed screen '+width+'x'+height+': 2–6 players across battle phases, no scroll, clipping or overlap.');
 }
}finally{await browser?.close();await new Promise(r=>server.close(r));}
