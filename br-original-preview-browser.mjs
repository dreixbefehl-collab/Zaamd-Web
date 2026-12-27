// Local Worker and real Chromium only. Fixture routes exist solely in this disposable harness.
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {createServer} from 'node:http';
import {mkdtemp,rm,readFile,writeFile,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {chromium} from 'playwright-core';
const root=resolve('..'),assets='/tmp/br-original-staged',out='/tmp/br-original-mobile',dir=await mkdtemp(join(tmpdir(),'br-original-local-'));
await mkdir(out,{recursive:true});
const iconRoot=join(dir,'profile-assets');
execFileSync('unzip',['-q',join(root,'Zaamd_Profile_Icons.zip'),'assets/profile-icons/*.webp','-d',iconRoot]);
const cfg='wrangler-original-local.json',harness='br-original-local-harness.mjs';
const config=JSON.parse(await readFile('wrangler-preview-dry-run.json','utf8'));
config.main=harness;config.assets.directory=assets;config.ratelimits=config.ratelimits.map(x=>({...x,simple:{...x.simple,limit:1000}}));
await writeFile(cfg,JSON.stringify(config));
await writeFile(harness,`import worker,{FriendRoom as Base,CpuReplayVerifier} from './friend-worker.js';
export {CpuReplayVerifier};
export class FriendRoom extends Base {
 async fetch(request){
  if(new URL(request.url).pathname==='/__original_fixture'){
   return this.ctx.storage.transaction(async tx=>{
    const players=await tx.get('players-v2')??[],p=players.find(p=>p.name==='BR原本検証A');
    if(!p)throw Error('missing owner');p.ownedIcons=[...new Set([...(p.ownedIcons??[]),'knight'])];p.icon='knight';await tx.put('players-v2',players);await tx.put('rear-line-preview-owner-v1',{id:p.id});
    const key='br:original-three-player-preview:v1:cpu:'+p.id;
    const input=await request.json();
    if(input.finishStage){const r=await tx.get(key);if(!r?.match)throw Error('missing test match');r.match.stage=input.finishStage;r.match.state.battle.winner=input.won===false?r.match.state.battle.ring.find(id=>id!==p.id):p.id;r.match.state.battle.phase='finished';r.match.state.battle.scores[r.match.state.battle.winner]=3;r.match.state.window=null;r.match.reward=null;r.pausedAt=null;await tx.put(key,r);}
    if(input.finishInma){const k='br:original-three-player-preview:v1:inma-test:'+p.id,r=await tx.get(k);if(!r?.match)throw Error('missing INMA test match');const g=r.match.state;g.battle.winner=input.won?p.id:g.inmaId;g.battle.phase='finished';g.battle.scores[g.battle.winner]=3;g.battle.events=[];g.window={kind:'result',deadline:0};r.match.reward=null;r.pausedAt=null;await tx.put(k,r);}
    if(input.stage7)await tx.put(key,{run:{size:3,wins:6,complete:false},draft:null,match:null,last:null,suspendedAt:null,pausedAt:null});
    return Response.json({ok:true,id:p.id});
   });
  }return super.fetch(request);
 }
}
export default {async fetch(request,env){const path=new URL(request.url).pathname;
 if(path==='/__original_fixture')return env.ROOMS.get(env.ROOMS.idFromName('connection-test-v1')).fetch('https://internal'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:await request.text()});
 return worker.fetch(request,env);
}};`);
const base='http://127.0.0.1:8797',proc=spawn('../node_modules/.bin/wrangler',['dev','--local','--ip','127.0.0.1','--port','8797','--persist-to',dir,'--config',cfg,'--config','wrangler-community.jsonc'],{stdio:['ignore','pipe','pipe'],env:{...process.env,WRANGLER_SEND_METRICS:'false'}});
let logs='';for(const stream of [proc.stdout,proc.stderr])stream.on('data',x=>logs=(logs+x.toString()).slice(-18000));
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function post(path,body,cookie='',origin=base){const r=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',Origin:origin,Cookie:cookie},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});return {status:r.status,body:await r.json(),cookie:r.headers.get('set-cookie')};}
const good=async p=>{const r=await p;assert.equal(r.status,200,JSON.stringify(r));return r;};
const prefix='/battleroyal-original-preview',api=prefix+'-api',req=(cookie,action,input)=>post(api,{action,input},cookie);
let browser,proxy;
try{
 let ready=false;for(let i=0;i<45;i++){try{if((await fetch(base+'/health',{signal:AbortSignal.timeout(1000)})).ok){ready=true;break;}}catch{}await pause(1000);}assert.ok(ready,'local worker not ready');
 const register=async name=>(await good(post('/account-api/register',{name,password:'isolated original test 123',agreed:true}))).cookie.split(';')[0];
 const a=await register('BR原本検証A'),b=await register('BR原本検証B');await good(post('/__original_fixture',{stage7:false}));
 for(const file of ['online.html','online.mjs','inma-dialogue.mjs','three-player-stages.mjs','cards/pilots/inma.png']){
  const url=base+prefix+'/'+file;
  assert.equal((await fetch(url)).status,401,file);
  assert.equal((await fetch(url,{headers:{Cookie:b}})).status,403,file);
  const res=await fetch(url,{headers:{Cookie:a}});assert.equal(res.status,200,file);assert.match(res.headers.get('cache-control'),/private, no-store/);assert.deepEqual(Buffer.from(await res.arrayBuffer()),await readFile(join(assets,prefix.slice(1),file)));
 }
 assert.equal((await fetch(base+'/battleroyal-preview/online.html',{headers:{Cookie:a}})).status,404);
 assert.equal((await req('', 'cpu',{mode:'read'})).status,401);assert.equal((await req(b,'cpu',{mode:'read'})).status,403);
 assert.equal((await req(a,'shop',{mode:'exchange',card:'inma'})).status,403);assert.equal((await req(a,'pvp',{mode:'join'})).status,403);
 for(const [cookie,allowed] of [[a,true],[b,false],['',false]]){const res=await fetch(base+'/rear-home',{headers:{Cookie:cookie}});assert.equal(res.status,200);const html=await res.text();assert.equal(html.includes('id="originalRoyalPreviewEntrance"'),allowed);if(allowed){assert.match(html,/<strong>Fumblez BattleRoyal<\/strong>/);assert.match(html,/<p class="br-entry-copy"><span>自動で進む編成バトル！<\/span><span>デッキを組んでダイスで戦おう。<\/span><\/p>/);}assert.doesNotMatch(html,/id="(?:fourPreviewEntrance|royalPreviewEntrance)"/);}
 const before=(await good(req(a,'shop',{mode:'read'}))).body.chips;
 const starter=(await good(req(a,'shop',{mode:'deck-read'}))).body.deck;
 const start=(await good(req(a,'cpu',{mode:'start',draft:{machine:'騎',pilot:'bull',counts:[3,3,3],formCounts:[3,3,3],defenseCount:5,deck:starter}}))).body;
 assert.equal(start.stage,1);assert.equal(start.match.ring.length,3);
 await good(req(a,'cpu',{mode:'pause'}));
 const normalSaved=(await good(req(a,'cpu',{mode:'read'}))).body;
 assert.equal(normalSaved.stage,1);assert.equal(normalSaved.paused,true);
 assert.equal((await req('', 'inma-test',{mode:'read'})).status,401);assert.equal((await req(b,'inma-test',{mode:'read'})).status,403);
 const posts=[];
 proxy=createServer(async(request,response)=>{
  try{const path=new URL(request.url,'http://localhost').pathname;
   if(request.method==='POST'&&path!==api){response.writeHead(403).end();return;}
   if(request.method==='POST')posts.push(path);
   const chunks=[];for await(const chunk of request)chunks.push(chunk);
   const res=await fetch(base+path,{method:request.method,headers:{Cookie:a,Origin:base,'Content-Type':'application/json'},...(request.method==='POST'?{body:Buffer.concat(chunks)}:{})});
   const headers={'Content-Type':res.headers.get('content-type')??'application/octet-stream','Cache-Control':'no-store'};
   for(const k of ['content-security-policy','x-content-type-options','referrer-policy'])if(res.headers.has(k))headers[k]=res.headers.get(k);
   response.writeHead(res.status,headers).end(Buffer.from(await res.arrayBuffer()));
  }catch{response.writeHead(502).end();}
 });await new Promise(r=>proxy.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+proxy.address().port;
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
 const context=await browser.newContext({viewport:{width:384,height:740},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 const musicBase='https://dreixbefehl-collab.github.io/Zaamd-Web/';
 await context.route(musicBase+'**',async route=>{try{const file=decodeURIComponent(new URL(route.request().url()).pathname.slice('/Zaamd-Web/'.length));if(file.includes('..'))return route.abort();if(/^assets\/profile-icons\/[a-z]+\.webp$/.test(file))return route.fulfill({contentType:'image/webp',body:await readFile(join(iconRoot,file))});if(!file.endsWith('.mp3'))return route.abort();await route.fulfill({contentType:'audio/mpeg',body:await readFile(join(root,file))});}catch{return route.abort();}});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>{errors.push(e.stack??e.message);console.error('PAGE ERROR',page.url(),e.stack??e.message);});page.on('requestfailed',r=>console.error('REQUEST FAILED',r.url(),r.failure()?.errorText));
 // Compare both description lines in the actual rendered owner entrance.
 const homeCheck=await context.newPage();await homeCheck.addInitScript(()=>{localStorage.setItem('zaamd-web.character-guide.v1.home','1');localStorage.setItem('zaamd-web.home-menu-guide.v1.seen','1');});await homeCheck.goto(origin+'/rear-home',{waitUntil:'domcontentloaded'});
 const description=homeCheck.locator('#originalRoyalPreviewEntrance .br-entry-copy span');assert.equal(await description.count(),2);
 assert.deepEqual(await description.allTextContents(),['自動で進む編成バトル！','デッキを組んでダイスで戦おう。']);
 const typography=await description.evaluateAll(els=>els.map(e=>{const c=getComputedStyle(e);return {size:c.fontSize,color:c.color,weight:c.fontWeight,family:c.fontFamily,lineHeight:c.lineHeight,margin:c.margin,spacing:c.letterSpacing};}));
 assert.deepEqual(typography[0],typography[1]);assert.equal(typography[0].size,'14px');
 await homeCheck.locator('#originalRoyalPreviewEntrance').scrollIntoViewIfNeeded();await homeCheck.locator('#originalRoyalPreviewEntrance').click({trial:true});assert.equal(await homeCheck.locator('dialog[open]').count(),0);await homeCheck.locator('#originalRoyalPreviewEntrance').screenshot({path:out+'/entrance-matched-typography.png'});await homeCheck.close();
 await page.goto(origin+prefix+'/online.html');await page.locator('#setup[data-card-assets="ready"]').waitFor();await page.waitForFunction(()=>!document.querySelector('#start').disabled);
 assert.equal(await page.locator('#defenseCount').isVisible(),true);assert.equal(await page.locator('#join').isVisible(),false);
 assert.equal(await page.locator('#inmaTest').count(),1);assert.equal(await page.locator('#inmaTest').isEnabled(),true);assert.match(await page.locator('#start').textContent(),/再開/);
 await page.screenshot({path:out+'/01-setup.png'});await page.locator('#inmaTest').scrollIntoViewIfNeeded();await page.screenshot({path:out+'/01-inma-test-button.png'});await page.locator('#inmaTest').click();
 await page.locator('.br-inma-dialogue').waitFor({timeout:15000});
 assert.equal(await page.locator('.br-inma-next').isVisible(),false);
 await page.locator('.br-inma-next').waitFor();assert.match(await page.locator('.br-inma-copy p').textContent(),/ここまでこれたか。凄いな。だがここからは一筋縄では行かん。/);
 assert.equal(await page.locator('audio').evaluate(e=>e.paused),true);
 assert.equal(await page.locator('.br-inma-speaker-card').evaluate(e=>e.complete&&e.naturalWidth>0),true);
 await page.screenshot({path:out+'/02-inma-intro.png'});
 await pause(1000);assert.match(await page.locator('.br-inma-copy p').textContent(),/ここまで/);
 await page.locator('.br-inma-next').click();await page.waitForFunction(()=>document.querySelector('.br-inma-copy p')?.textContent?.includes('俺も本気'));
 await page.locator('.br-inma-next').waitFor();assert.match(await page.locator('.br-inma-copy p').textContent(),/行くぞ！！/);
 await page.screenshot({path:out+'/03-inma-challenge.png'});await page.locator('.br-inma-next').click();
 await page.locator('.br-inma-warp-card').waitFor({timeout:10000});await page.screenshot({path:out+'/04-inma-warp.png'});
 await page.waitForFunction(()=>{const a=document.querySelector('audio');return a&&!a.paused&&decodeURIComponent(a.currentSrc).includes('STREET FLOWER2.mp3')&&a.currentTime>0;},{},{timeout:15000});
 assert.equal(await page.locator('#ring .fighter').count(),3);assert.match(await page.locator('#run').textContent(),/INMA戦/);await page.screenshot({path:out+'/05-battle.png'});
 await page.locator('#pause').click();await page.locator('#setup').waitFor();assert.equal((await good(req(a,'inma-test',{mode:'read'}))).body.match,null);
 const normalAfter=(await good(req(a,'cpu',{mode:'read'}))).body;assert.equal(normalAfter.matchId,normalSaved.matchId);assert.deepEqual(normalAfter.run,normalSaved.run);assert.equal(normalAfter.paused,true);
 await page.locator('#inmaTest').click();await page.locator('.br-inma-dialogue').waitFor({timeout:15000});await page.locator('#pause').click();await page.locator('#setup').waitFor();
 // Both INMA endings use an authoritative acknowledgement, not an auto timeout.
 for(const won of [true,false]){
  await page.locator('#inmaTest').click();await page.locator('.br-inma-dialogue').waitFor({timeout:15000});
  await page.locator('.br-inma-next').waitFor();await page.locator('.br-inma-next').click();
  await page.waitForFunction(()=>document.querySelector('.br-inma-copy p')?.textContent?.includes('俺も本気'));
  await page.locator('.br-inma-next').waitFor();await page.locator('.br-inma-next').click();
  await page.locator('.br-inma-warp-card').waitFor({timeout:10000});
  await page.waitForFunction(()=>!['opening','inma-dialogue','inma-warp','inma-ready'].includes(document.querySelector('#game').dataset.phase));
  await good(post('/__original_fixture',{finishInma:true,won}));
  const expected=won?'負けた人間に言葉などない。行け……！！':'君には、これからも走り続けてもらいたいもんだな。良い勝負だった。ありがとう。';
  await page.waitForFunction(t=>document.querySelector('.br-inma-copy p')?.textContent===t,expected,{timeout:15000});
  await page.locator('.br-inma-next').waitFor();assert.equal(await page.locator('.br-inma-next').textContent(),'↵');assert.equal(await page.locator('#pause').isDisabled(),true);
  await pause(2800);assert.equal(await page.locator('.br-inma-copy p').textContent(),expected);assert.equal(await page.locator('.br-victory-banner').count(),0);
  const pending=(await good(req(a,'inma-test',{mode:'read'}))).body;assert.equal(pending.match.window.kind,'inma-dialogue');assert.deepEqual(pending.match.window.options.dialogue,['next']);assert.equal(pending.last,null);
  for(const width of [320,384,430]){await page.setViewportSize({width,height:740});await page.screenshot({path:out+'/inma-ending-'+(won?'win':'loss')+'-'+width+'.png'});}
  await page.setViewportSize({width:384,height:740});await page.locator('.br-inma-next').click();await page.locator('.br-victory-banner').waitFor({timeout:15000});assert.equal(await page.locator('.br-inma-dialogue').count(),0);await page.locator('#pause').click();await page.locator('#setup').waitFor();
 }
 // Exercise real CPU settlement and the production online renderer, not a mocked reward.
 for(const [stage,amount,won] of [[1,5,true],[7,10,true],[9,15,true],[10,0,false]]){
  await good(post('/__original_fixture',{finishStage:stage,won}));
  const settled=(await good(req(a,'cpu',{mode:'read'}))).body;
  assert.equal(settled.last.previewChips,amount);assert.equal(settled.last.chips,0);
  await page.reload();await page.locator('#setup[data-card-assets="ready"]').waitFor();await page.waitForFunction(()=>!document.querySelector('#start').disabled);await page.locator('#start').click();
  await page.locator('.br-victory-banner').waitFor({timeout:15000});
  const reward=page.locator('.br-victory-reward');
  if(won){assert.equal(settled.profiles[settled.self].name,'BR原本検証A');assert.equal(settled.profiles[settled.self].icon,'knight');assert.equal(await page.locator('.br-victory-banner>b').textContent(),'BR原本検証A');await page.waitForFunction(()=>{const i=document.querySelector('.br-victory-icon');return i?.complete&&i.naturalWidth>0&&i.src.endsWith('/knight.webp');});assert.equal(await reward.textContent(),amount+' CHIP GET！');assert.equal(await reward.evaluate(e=>e.previousElementSibling.textContent),'VICTORY');assert.ok(await reward.evaluate(e=>parseFloat(getComputedStyle(e).fontSize)>=17));assert.doesNotMatch(await page.locator('#status').textContent(),/試遊報酬/);}
  else assert.equal(await reward.count(),0);
  await page.screenshot({path:out+'/victory-reward-'+amount+'.png',animations:'disabled'});
  assert.equal((await good(req(a,'shop',{mode:'read'}))).body.chips,before);
 }
 // Inject only a terminal-state fixture into the disposable browser response, not into deployed assets.
 await page.route('**/deck-practice.mjs',async route=>{
  const response=await route.fetch();
  const body=await response.text();
  await route.fulfill({response,body:body+`\nwindow.__originalGuideFinish=(winner)=>{if(!active||!match)throw Error('guide inactive');pausedAt=null;waiting=null;setGuidePaused(false);match.battle.winner=winner;match.battle.phase='finished';match.battle.scores[winner]=3;match.window=null;render();};\n`});
 });
 await page.goto(origin+prefix+'/deck-practice.html');await page.locator('#practiceCards .practice-pick').first().waitFor();assert.equal(await page.locator('#practiceStart').textContent(),'3人戦を練習する');assert.equal(await page.locator('#practiceThree').count(),0);
 await page.locator('#practiceCards .practice-pick').first().tap();await page.locator('dialog[open] [data-card-id="騎"]').tap();await page.locator('#practiceCards .practice-pick').nth(1).tap();await page.locator('dialog[open] [data-card-id="bull"]').tap();await page.evaluate(()=>{window.originalOpeningDrops=[];document.addEventListener('animationstart',e=>{if(e.animationName==='br-entry-drop'&&e.target.matches('#ring .fighter .art'))window.originalOpeningDrops.push(e.target.closest('.fighter').dataset.player);});});await page.locator('#practiceStart').tap();await page.waitForFunction(()=>document.querySelectorAll('#ring .fighter').length===3&&[...document.querySelectorAll('#ring .fighter img')].every(i=>i.complete&&i.naturalWidth>0));
 assert.equal(await page.locator('#ring img[alt="ray"]').count(),1);assert.equal(await page.locator('#ring img[alt="jake"]').count(),1);await page.screenshot({path:out+'/06-guide.png'});
 // Use a separate, stable board with the actual production result renderer.
 await page.locator('#practiceGuide[data-paused="true"]').waitFor({timeout:15000});await pause(1200);assert.deepEqual(await page.evaluate(()=>window.originalOpeningDrops),[]);assert.equal(await page.locator('#ring .opening-fighter').count(),0);
 const intro=["このゲームは全て設定された行動を自動で行うオートバトル！","ただ、操作したくなったらポチポチと画面をタップしてみよう。","さあ君の選んだ編成がバトルを始めるようだ！見てみよう！先に1機を倒して、自分が1点になれば勝利だ！"];
 for(const [i,line] of intro.entries()){assert.equal((await page.locator('#practiceGuideText').textContent()).replaceAll('\n',''),line);await page.screenshot({path:out+'/fast-guide-intro-'+(i+1)+'.png'});await page.locator('#practiceContinue').click();}
 await page.locator('#practiceGuide[data-paused="false"]').waitFor({state:'attached',timeout:5000});assert.equal(await page.locator('#practiceGuide').isVisible(),false);
 await page.waitForFunction(()=>document.querySelector('.br-deck-batch-card'),{},{timeout:15000});const drops=await page.evaluate(()=>window.originalOpeningDrops);assert.equal(drops.length,3);assert.equal(new Set(drops).size,3);
 await page.waitForFunction(()=>!document.querySelector('.br-deck-batch-card'),{},{timeout:15000});
 assert.equal(await page.locator('#practiceGuide[data-paused="true"]').count(),0);
 await page.screenshot({path:out+'/06-guide-ready.png'});
 // Restore the actual fixed four-column standby layout, including full 12-card hands.
 await page.evaluate(async()=>{
  const {createDeckChoiceView}=await import('./deck-view-parts.mjs');
  const index=await fetch('./asset-index.json').then(r=>r.json());
  const artNode=({pilot,machine},kind)=>{const img=document.createElement('img');img.alt=kind==='machine'?machine:pilot;img.src='./cards/'+index.paths[kind==='machine'?'machines/general.png':'pilots/'+pilot+'.png'];return img;};
  const host=document.createElement('div');host.id='guideStandbyFixture';document.body.append(host);
  const view=createDeckChoiceView({host,playerId:'me',artNode,onChoose:(...args)=>window.standbySelection=args,clock:()=>100});
  window.testStandbyLayout=(n,removed=-1)=>{view.clear();window.standbySelection=null;const positions=[0,3,8,1,5,11,4,10,2,7,9,6];const subs=['shield','cannon','arts','oath','ray','sword','emperor','gil','jake','fan','bull','arkin'].slice(0,n).map((pilot,i)=>({key:'card-'+i,pilot,deckIndex:positions[i]})).filter(c=>c.deckIndex!==removed);view.render({window:{id:1,kind:'standby-turn',options:{subs:subs.map(c=>c.key)},submitted:{},deadline:5100},players:{me:{deck:{subs}}}});};
  window.testAttackLayout=(n)=>{view.clear();window.standbySelection=null;const subs=[{key:'gil',pilot:'gil'},{key:'fan',pilot:'fan'}].slice(0,n);view.render({window:{id:2,kind:'attack-target',target:'enemy',options:{attack:['machine',...subs.map(c=>c.key)]},submitted:{},deadline:5100},players:{enemy:{machine:'将',form:1,deck:{subs}}}});};
 });
 for(const [width,height] of [[320,568],[384,740],[430,850]]){
  await page.setViewportSize({width,height});
  let originalCells=null;
  for(let n=1;n<=12;n++){
   await page.evaluate(n=>window.testStandbyLayout(n),n);
   const grid=page.locator('#guideStandbyFixture .br-deck-choice-grid'),tiles=grid.locator('.br-deck-choice-card');assert.equal(await tiles.count(),n);const positions=[0,3,8,1,5,11,4,10,2,7,9,6];const expected=Array.from({length:12},(_,i)=>{const draw=positions.indexOf(i);return draw<n?'card-'+draw:null;});assert.deepEqual(await grid.locator(':scope > *').evaluateAll(els=>els.map(e=>e.dataset.key??null)),expected);assert.equal(await grid.locator('.br-deck-choice-empty').count(),12-n);assert.equal(await grid.locator('.br-deck-choice-empty[aria-hidden="true"]').count(),12-n);
   assert.equal(await grid.getAttribute('data-guide-summary'),null);
   await page.waitForFunction(()=>[...document.querySelectorAll('#guideStandbyFixture img')].every(e=>e.complete&&e.naturalWidth>0));
   const geometry=await grid.evaluate(e=>{const r=e.getBoundingClientRect(),cells=[...e.children].map(t=>{const b=t.getBoundingClientRect(),i=t.querySelector('img')?.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height,right:b.right,bottom:b.bottom,imgFits:!i||(i.left>=b.left-1&&i.right<=b.right+1&&i.top>=b.top-1&&i.bottom<=b.bottom+1)};});return {cols:getComputedStyle(e).gridTemplateColumns.split(' ').length,scroll:e.scrollHeight-e.clientHeight,cells,left:r.left,top:r.top,right:r.right,bottom:r.bottom};});
   assert.equal(geometry.cols,4);assert.ok(geometry.scroll<=1,JSON.stringify(geometry));assert.ok(geometry.cells.every((c,i)=>Math.abs(c.w-geometry.cells[0].w)<1&&c.imgFits&&c.x>=geometry.left-1&&c.y>=geometry.top-1&&c.right<=geometry.right+1&&c.bottom<=geometry.bottom+1&&Math.abs(c.x-geometry.cells[i%4].x)<1&&Math.abs(c.y-geometry.cells[Math.floor(i/4)*4].y)<1),JSON.stringify(geometry));
   const coords=geometry.cells.map(c=>[c.x,c.y,c.w,c.h]);if(originalCells===null)originalCells=coords;else assert.deepEqual(coords,originalCells,'all twelve positions stay fixed as cards arrive');
   assert.equal(await page.locator('#guideStandbyFixture .br-deck-choice-timer').textContent(),'5秒');
   assert.equal(await page.locator('#guideStandbyFixture .br-deck-keep').isVisible(),true);
   if(n===3||n===12)await page.screenshot({path:out+'/standby-'+n+'-'+width+'.png'});
   if(n===3){await grid.locator('.br-deck-choice-empty').first().tap({force:true});assert.equal(await page.evaluate(()=>window.standbySelection),null);assert.equal(await grid.locator('[data-order="1"]').count(),0);}
   if(n===12){const last=grid.locator('[data-slot="11"]'),first=grid.locator('[data-slot="0"]');await last.tap();assert.equal(await last.getAttribute('data-order'),'1');await first.tap();assert.deepEqual(await page.evaluate(()=>window.standbySelection),[1,'subs',['card-5','card-0']]);await page.evaluate(()=>window.testStandbyLayout(12,3));assert.equal(await grid.locator('[data-slot="3"].br-deck-choice-empty').count(),1);assert.equal(await grid.locator('[data-slot="8"]').getAttribute('data-key'),'card-2');}
  }
 }
 // The attack target overlay is intentionally distinct: one machine above
 // one or two active pilot targets, all fully visible and directly selectable.
 for(const [width,height] of [[320,568],[384,740],[430,850]]){
  await page.setViewportSize({width,height});
  for(const n of [1,2]){
   await page.evaluate(n=>window.testAttackLayout(n),n);
   const grid=page.locator('#guideStandbyFixture .br-deck-choice-grid'),tiles=grid.locator('.br-deck-choice-card');
   assert.equal(await tiles.count(),n+1);assert.equal(await grid.getAttribute('data-choice-kind'),'attack');assert.equal(await grid.locator('.br-deck-choice-empty').count(),0);
   await page.waitForFunction(()=>[...document.querySelectorAll('#guideStandbyFixture img')].every(e=>e.complete&&e.naturalWidth>0));
   const g=await grid.evaluate(e=>{const r=e.getBoundingClientRect();return {width:r.width,height:r.height,scroll:e.scrollHeight-e.clientHeight,cols:getComputedStyle(e).gridTemplateColumns.split(' ').length,rects:[...e.children].map(c=>{const b=c.getBoundingClientRect(),i=c.querySelector('img').getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height,right:b.right,bottom:b.bottom,imgW:i.width,imgH:i.height,fits:i.left>=b.left-1&&i.right<=b.right+1&&i.top>=b.top-1&&i.bottom<=b.bottom+1};})};});
   assert.equal(g.cols,2);assert.ok(g.scroll<=1&&g.width<width*.9&&g.height<=height*.77,JSON.stringify(g));assert.ok(g.rects.every(r=>r.fits&&r.imgW>0&&r.imgH>0&&r.bottom<=height&&r.x>=0&&r.right<=width),JSON.stringify(g));assert.ok(g.rects[0].bottom<=g.rects[1].y&&g.rects[0].w>g.rects[1].w*1.9&&g.rects[1].imgH>height*.2,JSON.stringify(g));if(n===2){assert.equal(g.rects[1].y,g.rects[2].y);assert.ok(g.rects[1].right<=g.rects[2].x);}else assert.ok(Math.abs(g.rects[1].x+g.rects[1].w/2-width/2)<2);
   await page.screenshot({path:out+'/attack-'+(n+1)+'-'+width+'.png'});await tiles.last().tap();assert.deepEqual(await page.evaluate(()=>window.standbySelection),[2,'attack',n===1?'gil':'fan']);
   await page.evaluate(n=>window.testAttackLayout(n),n);await tiles.first().tap();assert.deepEqual(await page.evaluate(()=>window.standbySelection),[2,'attack','machine']);
  }
 }
 await page.setViewportSize({width:384,height:740});await page.evaluate(()=>document.querySelector('#guideStandbyFixture').remove());

 // Same grid and seat measurements with or without the practice class.
 const geometry=await page.evaluate(()=>{const read=()=>({grid:getComputedStyle(document.querySelector('#game')).gridTemplateRows,ring:document.querySelector('#ring').getBoundingClientRect().toJSON(),seats:[...document.querySelectorAll('#ring .fighter')].map(e=>e.getBoundingClientRect().toJSON())});const guide=read();document.body.classList.remove('in-practice');const streak=read();document.body.classList.add('in-practice');return {guide,streak};});assert.deepEqual(geometry.guide,geometry.streak);
 // Exercise the real terminal renderer and dialogue/reward click handlers with a fixed terminal state.
 const guideKey='zaamd-web.br.original-three-player.preview.guide-completion.v1';
 const farewell=page.locator('#practiceFarewell'),next=page.locator('#practiceFarewellNext'),copy=page.locator('#practiceFarewellText');
 await page.evaluate(()=>window.__originalGuideFinish('me'));
 assert.equal(await page.locator('#pause').isDisabled(),true);
 assert.equal(await farewell.isVisible(),false);
 await page.screenshot({path:out+'/08-guide-victory.png'});
 await pause(1000);assert.equal(await farewell.isVisible(),false);
 await farewell.waitFor({timeout:5000});assert.equal(await copy.textContent(),'おお、\n勝ったか！');
 assert.equal(await page.evaluate(k=>localStorage.getItem(k),guideKey),null);
 await page.screenshot({path:out+'/09-guide-farewell.png'});
 const winPages=["おお、\n勝ったか！","このゲームで\n初戦を勝利で飾るとは、","もしやきみは\nBlez(ブルズ)なのか？","あ、いや、\nなんでもない。","ともかく、\nとても凄いことだ。\n君はセンスがある。","これからは、\n自分好みの\nデッキを構築し、","さらなる強敵に\n挑んでくれたまえ。\n\nさらばだ！"],lossPages=["負けたのか。\nふっ、\n落ち込むことはない。","このゲームの\n難易度は「100」だ。\n勝つ奴が\n凄すぎるんだ。","だが君もこれから\nその凄い奴に\nなって行く。","さらなる\nデッキの強化を図り、\nそして戦場を\n支配して行くんだ。","私には見える。\nその姿が。","幸運を祈る！\n\nさらばだ！"];
 async function verifyFarewellPages(expected,prefixName){
  for(const [i,expectedText] of expected.entries()){
   assert.equal(await copy.textContent(),expectedText);
   assert.equal(await next.textContent(),i===expected.length-1?'↵':'▶︎');
   for(const width of [320,360,384,412]){
    await page.setViewportSize({width,height:740});
    const metrics=await copy.evaluate(e=>{const c=getComputedStyle(e),canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');ctx.font=c.fontWeight+' '+c.fontSize+' '+c.fontFamily;return {available:e.clientWidth,widths:e.textContent.split('\n').map(line=>ctx.measureText(line).width),align:c.textAlign,whiteSpace:c.whiteSpace,height:e.getBoundingClientRect().height,lineHeight:parseFloat(c.lineHeight),lines:e.textContent.split('\n').length};});
    assert.equal(metrics.align,'left');assert.equal(metrics.whiteSpace,'pre-wrap');assert.ok(metrics.widths.every(x=>x<=metrics.available),JSON.stringify({width,expectedText,metrics}));assert.ok(Math.abs(metrics.height-metrics.lines*metrics.lineHeight)<2,JSON.stringify({width,expectedText,metrics}));
   }
   await page.setViewportSize({width:384,height:740});await page.screenshot({path:out+'/'+prefixName+'-'+(i+1)+'.png'});
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),guideKey),null);
   await next.click();
  }
 }
 await verifyFarewellPages(winPages,'guide-win');assert.equal(await copy.textContent(),'15 CHIP GET！！');
 assert.equal(await page.evaluate(k=>localStorage.getItem(k),guideKey),'1');
 await page.screenshot({path:out+'/10-guide-preview-reward.png'});
 await next.click();await page.waitForURL('**/online.html');await page.waitForFunction(()=>document.querySelector('#setup')?.dataset.cardAssets==='ready'&&!document.querySelector('#start')?.disabled);
 await page.evaluate(k=>localStorage.removeItem(k),guideKey);
 await page.goto(origin+prefix+'/deck-practice.html');await page.locator('#practiceCards .practice-pick').first().waitFor();
 await page.locator('#practiceCards .practice-pick').first().tap();await page.locator('dialog[open] [data-card-id="騎"]').tap();await page.locator('#practiceCards .practice-pick').nth(1).tap();await page.locator('dialog[open] [data-card-id="bull"]').tap();await page.locator('#practiceStart').tap();await page.locator('#practiceGuide[data-paused="true"]').waitFor({timeout:15000});for(let i=0;i<intro.length;i++)await page.locator('#practiceContinue').click();
 await page.evaluate(()=>window.__originalGuideFinish('cpu1'));await farewell.waitFor({timeout:5000});await verifyFarewellPages(lossPages,'guide-loss');assert.equal(await copy.textContent(),'15 CHIP GET！！');await next.click();await page.waitForURL('**/online.html');await page.waitForFunction(()=>document.querySelector('#setup')?.dataset.cardAssets==='ready'&&!document.querySelector('#start')?.disabled);

 await page.locator('#setup[data-card-assets="ready"]').waitFor();
 await page.evaluate(async()=>{
  const {createDeckBattleView}=await import('./deck-battle-view.mjs'),{createMatch,publicMatch}=await import('./deck-play.mjs');
  const cards=await fetch('./cards.json').then(r=>r.json()),index=await fetch('./asset-index.json').then(r=>r.json());
  const names={'騎':'knight','王':'king','将':'general','士':'soldier'},artNode=(p,t)=>{const img=document.createElement('img');const key=t==='pilot'?'pilots/'+p.pilot+'.png':'machines/'+names[p.machine]+(p.machine==='騎'&&p.form>1?'-'+p.form:'')+'.png';img.src='./cards/'+index.paths[key];return img;};
  document.querySelector('#setup').hidden=true;document.querySelector('#game').hidden=false;document.body.classList.add('in-battle');
  let clock=1000;const view=createDeckBattleView({playerId:'me',clock:()=>clock,artNode,assetVersion:()=>28});
  const {drawPilotBatch}=await import('./pilot-deck.mjs');
  let batchSnapshot=null;
  window.originalBatchTest=(later=false,owner='me',newRules=false)=>{
   clock=1000;view.reset();const g=createMatch([{id:'me',machine:'将',pilot:'bull'},{id:'target',machine:'士',pilot:'ray',cpu:true},{id:'third',machine:'士',pilot:'jake',cpu:true}],cards,0,()=>.42,{fastRules:true,spTurnRules:newRules});
   if(owner!=='me'||later){let deck=g.battle.players[owner].deck;if(later)while(deck.subs.length<2)deck=drawPilotBatch(cards,deck).state;
    const drawn=drawPilotBatch(cards,deck,newRules?3:1);g.battle.players[owner].deck=drawn.state;g.target=owner==='me'?null:owner;g.window.kind=owner==='me'?'draw-turn':'draw-target';g.window.showcase={...drawn.event,id:owner,duration:4500};}
   batchSnapshot=publicMatch(g,'me');view.render(batchSnapshot,{size:3,wins:0,threePlayerOnly:true});for(const anim of document.getAnimations())anim.pause();
   return {keys:batchSnapshot.window.showcase.cards.map(x=>x.card.key),active:batchSnapshot.players[owner].deck.subs.slice(0,2).map(x=>x.key)};
  };
  window.originalBatchTime=(elapsed)=>{
   clock=elapsed;view.render(batchSnapshot,{size:3,wins:0,threePlayerOnly:true});
   for(const a of document.getAnimations())if(a.animationName==='br-deck-batch'||a.animationName==='br-deck-batch-flip'){a.pause();a.currentTime=elapsed-1000;}
  };
  // Exercise the actual engine reward and public projection through the shared renderer.
  const {beginDuel,drawTurn,chooseOpponent,chooseAttackTarget,declareStance}=await import('./deck-battle.mjs');
  window.originalSurvivalRewardTest=(stage)=>{
   clock=1000;view.reset();
   const g=createMatch([{id:'me',machine:'将',pilot:'bull'},{id:'target',machine:'騎',pilot:'bull',cpu:true},{id:'third',machine:'士',pilot:'bull',cpu:true}],cards,0,()=>.42,{opening:true,fastRules:true,survivalRules:true});
   g.battle.ring=['me','target','third'];g.battle.turn='me';g.target='target';g.battle.players.me.hp=350;
   const rerollStage=stage==='reroll'||stage==='reroll-wait';g.battle.players.me.spTurns=rerollStage?2:3;g.battle.players.me.spUsed=!rerollStage;
   if(stage==='reroll'||stage==='reroll-wait'){
    let b=drawTurn(g.battle,cards);b=chooseOpponent(b,cards,'target');for(const id of ['me','target'])b.players[id].deck.subs=[];b=chooseAttackTarget(b);b=declareStance(b,'me','sp');b=declareStance(b,'target','attack');
    g.battle=beginDuel(b,'target',[2],[3],true,cards,{speedReroll:true});
    const p=publicMatch(g,'me');p.window={id:123,kind:'speed-reroll',target:'target',options:{reroll:['me','target','keep']},submitted:{},selectAt:0,deadline:6000};if(stage==='reroll-wait')p.window.options={};view.render(p,{size:3,wins:0,threePlayerOnly:true});
   }else{
    g.battle.players.target.hp=1;const before=publicMatch(g,'me');delete before.window;delete before.events;
    if(stage==='before'){
     before.events=[];before.window={id:122,kind:'stance-turn',target:'target',options:{},submitted:{},deadline:6000};view.render(before,{size:3,wins:0,threePlayerOnly:true});
    }else{
     g.battle=beginDuel(g.battle,'target',[1],[2],true,cards);const p=publicMatch(g,'me');
     p.window={id:123,kind:'result',target:'target',options:{},submitted:{},before,impactMs:2000,normalMs:900,koMs:1800,deadline:2000};view.render(p,{size:3,wins:0,threePlayerOnly:true});
    }
   }
   for(const anim of document.getAnimations())anim.pause();
  };
  window.originalFxTest=(machine,form,count,elapsed,stance='attack')=>{
   view.reset();const g=createMatch([{id:'me',machine,pilot:'bull'},{id:'target',machine:'士',pilot:'ray',cpu:true},{id:'third',machine:'士',pilot:'jake',cpu:true}],cards,0,()=>.42);
   g.battle.players.me.form=form;g.battle.players.me.stance=stance;const p=publicMatch(g,'me');p.turn='me';p.players.me.form=form;
   const before=structuredClone(p);delete before.window;delete before.events;
   const faces=Array(count).fill(2);p.events=[{kind:'normal-roll',turn:'me',target:'target',turnFaces:faces,targetFaces:[3],winner:'me'},{kind:'attack-result',id:'me',defender:'target',attack:250,defense:0,damage:250,rebound:0},{kind:'damage',id:'target',amount:250}];
   p.players.target.hp=Math.max(1,p.players.target.hp-250);
   p.window={id:123,kind:'result',target:'target',options:{},submitted:{},before,impactMs:2000,normalMs:900,deadline:clock+2000-elapsed};
   view.render(p,{size:3,wins:6,threePlayerOnly:true});for(const anim of document.getAnimations())anim.pause();
  };
 });
 for(const [machine,form,dice,style,elapsed,selector,count] of [['騎',3,2,'knight-gatling',650,'.br-knight-hole',12],['騎',2,1,'knight-cross',980,'.br-knight-scar',2],['将',1,2,'missile-spread',660,'.br-missile',6],['王',1,3,'king-double',450,'.br-king-shot',2]]){
  await page.evaluate(([machine,form,dice,elapsed])=>window.originalFxTest(machine,form,dice,elapsed),[machine,form,dice,elapsed]);await page.waitForFunction(()=>[...document.querySelectorAll('#ring .fighter .art>img')].every(i=>i.complete&&i.naturalWidth>0));
  const layer=page.locator('.br-attack-fx[data-effect="'+style+'"]');assert.equal(await layer.count(),1,style);assert.equal(await layer.locator(selector).count(),count,style);assert.equal(await page.locator('#ring .fighter').count(),3);
  await page.screenshot({path:out+'/07-'+style+'.png'});
  if(style==='knight-cross'){const card=layer.locator('.br-knight-approach');assert.equal(await card.count(),1);const frames=await card.evaluate(e=>e.getAnimations()[0].effect.getKeyframes());assert.equal(frames.length,10);assert.equal(frames[2].transform,frames[3].transform);assert.equal(frames[2].transform,frames[5].transform);assert.equal(frames[4].transform,frames[6].transform);assert.notEqual(frames[2].transform,frames[4].transform);
   await page.evaluate(()=>window.originalFxTest('騎',2,1,500,'defense'));const df=page.locator('.br-knight-approach');const dfFrames=await df.evaluate(e=>e.getAnimations()[0].effect.getKeyframes());assert.match(dfFrames[0].transform,/rotate\(90deg\)/);assert.match(dfFrames[2].transform,/rotate\(0deg\)/);assert.match(dfFrames.at(-1).transform,/rotate\(90deg\)/);await page.screenshot({path:out+'/07-knight-cross-df-approach.png'});
  }

 }

 // Actual single-card draw renderer: verify three full seconds of face-up display and correct slots.
 for(const [later,owner] of [[false,'me'],[true,'me'],[false,'target'],[true,'third']]){
  const expected=await page.evaluate(([later,owner])=>window.originalBatchTest(later,owner),[later,owner]);
  const fan=page.locator('.br-deck-batch-card'),seat=page.locator('.fighter[data-player="'+owner+'"]'),subs=seat.locator('.br-deck-stack-card[data-slot="1"],.br-deck-stack-card[data-slot="2"]');assert.equal(await fan.count(),1);
  assert.deepEqual(await fan.evaluateAll(els=>els.map(e=>e.dataset.drawOwner)),[owner]);
  assert.deepEqual(await subs.evaluateAll(els=>els.sort((a,b)=>Number(a.dataset.slot)-Number(b.dataset.slot)).map(e=>e.dataset.cardKey)),later?expected.active:[]);
  assert.deepEqual(await fan.evaluateAll(els=>els.map(e=>e.dataset.drawSlot)),later?['reserve']:['sub']);
  await page.waitForFunction(()=>[...document.querySelectorAll('.br-deck-batch-card img')].every(i=>i.complete&&i.naturalWidth>0));
  const positions=await fan.evaluateAll(els=>els.map(e=>{const a=e.getAnimations().find(a=>a.animationName==='br-deck-batch');const frames=a.effect.getKeyframes();const rect=e.getBoundingClientRect();const ring=e.parentElement.getBoundingClientRect();return {x:rect.left,right:rect.right,width:rect.width,cardWidth:e.offsetWidth,opacity:Number(getComputedStyle(e).opacity),ringWidth:e.parentElement.clientWidth,ringLeft:ring.left,ringRight:ring.right,hold:(frames[3].offset-frames[2].offset)*a.effect.getTiming().duration};}));
  assert.ok(positions.every(x=>Math.abs(x.hold-3000)<1&&x.opacity===1&&x.cardWidth>=Math.min(x.ringWidth*.30,163)-1&&x.x>=x.ringLeft-1&&x.right<=x.ringRight+1),JSON.stringify(positions));assert.ok(Math.abs((positions[0].x+positions[0].right)/2-(positions[0].ringLeft+positions[0].ringRight)/2)<3,JSON.stringify(positions));
  const suffix=(later?'reserve':'first')+(owner==='me'?'':'-'+owner);
  await page.screenshot({path:out+'/fast-draw-'+suffix+'.png'});
  await page.evaluate(()=>window.originalBatchTime(4050));
  const arrival=await fan.evaluateAll(els=>els.map(e=>{const r=e.getBoundingClientRect(),m=[...e.parentElement.querySelectorAll('.fighter')].find(f=>f.dataset.player===e.dataset.drawOwner).querySelector('.art>img:first-child').getBoundingClientRect();return {distance:Math.hypot(r.left+r.width/2-m.left-m.width/2,r.top+r.height/2-m.top-m.height/2),width:r.width,original:e.offsetWidth};}));
  assert.ok(arrival.every(x=>x.distance<5&&x.width<x.original*.25),JSON.stringify(arrival));
  assert.equal(await subs.count(),later?2:0);
  await page.screenshot({path:out+'/draw-arrival-'+suffix+'.png'});
  await page.evaluate(()=>window.originalBatchTime(4210));assert.equal(await fan.count(),0);
  assert.deepEqual(await subs.evaluateAll(els=>els.sort((a,b)=>Number(a.dataset.slot)-Number(b.dataset.slot)).map(e=>e.dataset.cardKey)),expected.active);
  if(!later)assert.deepEqual(expected.active,expected.keys.slice(0,1));
  await page.waitForFunction(()=>[...document.querySelectorAll('#ring .br-deck-stack-card img')].every(i=>i.complete&&i.naturalWidth>0));
  await page.screenshot({path:out+'/draw-stored-'+suffix+'.png'});
 }
 // The new live three-card draw uses the existing fan and the same storage animation.
 for(const [later,owner] of [[false,'me'],[true,'me'],[false,'target'],[true,'third']]){
  const expected=await page.evaluate(([later,owner])=>window.originalBatchTest(later,owner,true),[later,owner]);
  const fan=page.locator('.br-deck-batch-card'),seat=page.locator('.fighter[data-player="'+owner+'"]'),subs=seat.locator('.br-deck-stack-card[data-slot="1"],.br-deck-stack-card[data-slot="2"]');
  assert.equal(await fan.count(),3);assert.deepEqual(await fan.evaluateAll(els=>els.map(e=>e.dataset.drawOwner)),[owner,owner,owner]);assert.deepEqual(await fan.evaluateAll(els=>els.map(e=>e.dataset.drawSlot)),later?['reserve','reserve','reserve']:['sub','sub','reserve']);
  await page.waitForFunction(()=>[...document.querySelectorAll('.br-deck-batch-card img')].every(i=>i.complete&&i.naturalWidth>0));
  const geometry=await fan.evaluateAll(els=>els.map(e=>{const r=e.getBoundingClientRect(),a=e.getAnimations().find(a=>a.animationName==='br-deck-batch'),f=a.effect.getKeyframes(),ring=e.parentElement.getBoundingClientRect();return {x:r.x+r.width/2,left:r.left,right:r.right,ringLeft:ring.left,ringRight:ring.right,opacity:Number(getComputedStyle(e).opacity),hold:(f[3].offset-f[2].offset)*a.effect.getTiming().duration};}));
  assert.ok(geometry[0].x<geometry[1].x&&geometry[1].x<geometry[2].x,JSON.stringify(geometry));assert.ok(geometry.every(x=>x.left>=x.ringLeft-1&&x.right<=x.ringRight+1&&x.opacity===1&&Math.abs(x.hold-3000)<1),JSON.stringify(geometry));
  const suffix=(later?'reserve':'first')+'-'+owner;await page.screenshot({path:out+'/three-draw-'+suffix+'.png'});
  await page.evaluate(()=>window.originalBatchTime(4050));const arrival=await fan.evaluateAll(els=>els.map(e=>{const r=e.getBoundingClientRect(),m=[...e.parentElement.querySelectorAll('.fighter')].find(f=>f.dataset.player===e.dataset.drawOwner).querySelector('.art>img:first-child').getBoundingClientRect();return {distance:Math.hypot(r.left+r.width/2-m.left-m.width/2,r.top+r.height/2-m.top-m.height/2),width:r.width,original:e.offsetWidth};}));assert.ok(arrival.every(x=>x.distance<5&&x.width<x.original*.25),JSON.stringify(arrival));
  await page.evaluate(()=>window.originalBatchTime(4210));assert.equal(await fan.count(),0);assert.deepEqual(await subs.evaluateAll(els=>els.sort((a,b)=>Number(a.dataset.slot)-Number(b.dataset.slot)).map(e=>e.dataset.cardKey)),expected.active);if(!later)assert.deepEqual(expected.active,expected.keys.slice(0,2));await page.screenshot({path:out+'/three-stored-'+suffix+'.png'});
 }
 // Real-engine reward presentation and remaining reroll counter, at portrait size.
 const rewardSeat=page.locator('#ring .fighter[data-player="me"]'),rewardMain=rewardSeat.locator('.br-deck-stack-card[data-slot="main"]');
 await page.evaluate(()=>window.originalSurvivalRewardTest('before'));
 assert.equal(await rewardMain.getAttribute('data-sp-spent'),'true');assert.equal(await rewardSeat.locator('.br-hp-value').innerText(),'HP 350');assert.match(await rewardSeat.locator('.br-fighter-meta').innerText(),/SP 0/);
 await page.waitForFunction(()=>[...document.querySelectorAll('#ring .art img')].every(i=>i.complete&&i.naturalWidth>0));await page.screenshot({path:out+'/survival-sp-spent.png'});
 await page.evaluate(()=>window.originalSurvivalRewardTest('ko'));
 assert.equal(await rewardMain.getAttribute('data-sp-spent'),'true');assert.equal(await rewardSeat.locator('.br-hp-value').innerText(),'HP 350');assert.match(await rewardSeat.locator('.br-fighter-meta').innerText(),/SP 0/);
 assert.doesNotMatch(await page.locator('#result').innerText(),/HP＋100|メインパイロット1段階回復/);assert.equal(await page.locator('#ring .fighter[data-player="target"] .art>img:first-child').getAttribute('alt'),'裏向きの機体カード');
 await page.waitForFunction(()=>[...document.querySelectorAll('#ring .art img')].every(i=>i.complete&&i.naturalWidth>0));await page.screenshot({path:out+'/survival-ko-reward.png'});
 await page.evaluate(()=>window.originalSurvivalRewardTest('reroll'));
 assert.match(await page.locator('#result').innerText(),/残り1回/);assert.equal(await page.locator('.br-speed-reroll-dice').count(),2);assert.equal(await page.locator('.br-speed-reroll-keep').isEnabled(),true);
 await page.waitForFunction(()=>[...document.querySelectorAll('#ring .art img')].every(i=>i.complete&&i.naturalWidth>0));await page.screenshot({path:out+'/survival-reroll-remaining.png'});
 assert.equal(await page.locator('#ring .br-sp-bonus').count(),0);
 await page.evaluate(()=>window.originalSurvivalRewardTest('reroll-wait'));
 assert.equal(await page.locator('#status').innerText(),'');assert.equal(await page.locator('#ring .br-sp-bonus').count(),0);assert.equal(await page.locator('.br-speed-reroll-dice').count(),0);
 await page.screenshot({path:out+'/survival-reroll-wait.png'});
 await page.goto(origin+prefix+'/deck-rules.html');await page.waitForFunction(()=>document.querySelectorAll('#pilotRules img').length>0&&[...document.querySelectorAll('[data-rule-asset]')].every(e=>e.complete&&e.naturalWidth>0));
 assert.match(await page.locator('#win').innerText(),/最後まで生き残ったプレイヤーが勝利/);assert.match(await page.locator('#turn').innerText(),/SPによる振り直しは3回まで/);
 assert.match(await page.locator('#cards').innerText(),/3枚目は控えに加わります/);
 await page.locator('#turn').getByRole('heading',{name:'SPによる振り直しは3回まで',exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:out+'/fast-rule-sp.png'});
 assert.doesNotMatch(await page.locator('body').innerText(),/勝ち点/);assert.match(await page.locator('#win').innerText(),/機体を撃破してもHPやSPによる振り直しの使用回数は回復しません/);assert.doesNotMatch(await page.locator('#win').innerText(),/HPが100回復|1回分回復します/);
 await page.locator('#win h2').scrollIntoViewIfNeeded();await page.screenshot({path:out+'/survival-rule-win.png'}); 
 assert.deepEqual(errors,[]);assert.ok(posts.length>0&&posts.every(p=>p===api));
 assert.equal((await good(req(a,'shop',{mode:'read'}))).body.chips,before);
 console.log('Real Worker owner gates, separate stage-7 save, manual dialogue and real MP3 playback passed.');
}catch(e){console.error(logs);throw e;}finally{await browser?.close();if(proxy)await new Promise(r=>proxy.close(r));proc.kill('SIGTERM');await pause(500);await rm(dir,{recursive:true,force:true});}
