// Public release route integration. All accounts, fixtures and balances live in disposable local storage.
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {createServer} from 'node:http';
import {mkdtemp,rm,readFile,writeFile,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
const dir=await mkdtemp(join(tmpdir(),'br-public-')),out='/tmp/br-public-mobile';
await mkdir(out,{recursive:true});
const iconRoot=join(dir,'profile-assets');execFileSync('unzip',['-q','Zaamd_Profile_Icons.zip','assets/profile-icons/*.webp','-d',iconRoot]);
const cfg='wrangler-br-public-local.json',harness='br-public-local-harness.mjs';
const config=JSON.parse(await readFile('wrangler-live.jsonc','utf8'));
const release=process.env.BR_PROLOGUE_RELEASE==='1';
const publicSkills=release&&config.vars.BR_PUBLIC_SPECIALS_ENABLED==='1';
if(!release)delete config.vars.BR_PUBLIC_SPECIALS_ENABLED;
const {SPECIAL_INFO}=await import('./fumblez-battleroyal/special-info.mjs');
if(!release)for(const key of ['BATTLEROYAL_PROLOGUE_ENABLED','BATTLEROYAL_CARD_PROGRESSION_ENABLED','BATTLEROYAL_GOD_EYES_ENABLED'])delete config.vars[key];
else for(const key of ['BATTLEROYAL_PROLOGUE_ENABLED','BATTLEROYAL_CARD_PROGRESSION_ENABLED','BATTLEROYAL_GOD_EYES_ENABLED'])assert.equal(config.vars[key],'1');
assert.equal(config.vars.BATTLEROYAL_THREE_PLAYER_ENABLED,'1');
config.main=harness;config.ratelimits=config.ratelimits.map(x=>({...x,simple:{...x.simple,limit:1000}}));
await writeFile(cfg,JSON.stringify(config));
await writeFile(harness,`import worker,{FriendRoom as Base,CpuReplayVerifier} from './friend-worker.js';
import {guideKey} from './fumblez-battleroyal/guide-service.mjs';
import {matchKey} from './fumblez-battleroyal/pvp-service.mjs';
import {cpuRunKey,beginnerRunKey,beginnerClearKey,bossRewardKey} from './fumblez-battleroyal/cpu-service.mjs';
import {advanceMatch} from './fumblez-battleroyal/deck-play.mjs';
import {ANALYTICS_KEY,PROGRESS_KEY,analyticsPage} from './rear-line-analytics.mjs';
export {CpuReplayVerifier};
export class FriendRoom extends Base {
 async fetch(request){
  if(new URL(request.url).pathname==='/__public_br_fixture'){
   const input=await request.json();
   return this.ctx.storage.transaction(async tx=>{
    if(input.analytics){const raw=await tx.get(ANALYTICS_KEY),p=await tx.get(PROGRESS_KEY);const data=raw?{...raw,progressSince:p?.since??null,progressDays:p?.days??[]}:null;return Response.json({data,html:data?analyticsPage({...data,day:Math.floor((Date.now()+9*3600000)/86400000)}):null});}
    const p=(await tx.get('players-v2')??[]).find(p=>p.name===input.name);if(!p)throw Error('missing local fixture account');
    if(input.ownerPin)await tx.put('rear-line-preview-owner-v1',{id:p.id});
    if(input.paid){const ps=await tx.get('players-v2'),target=ps.find(x=>x.id===p.id);target.ownedBattleRoyalPilots=input.paid;if(Number.isInteger(input.chips))target.chips=input.chips;await tx.put('players-v2',ps);}
    if(input.beginnerUnlock){const key=beginnerRunKey(p.id),r=await tx.get(key),g=r?.match?.state,b=g?.battle;if(!g||!r.challenge||r.match.reward)throw Error('missing beginner fixture');r.challenge.stage=3;r.match.stage=3;await tx.put(beginnerClearKey(p.id),2);const gil=Object.values(b.players).find(x=>x.cpu);gil.machine='官';gil.hp=0;b.winner=p.id;b.phase='finished';b.events=[];g.window=null;await tx.put(key,r);}
    if(input.finalClear){const key=cpuRunKey(p.id),r=await tx.get(key),g=r?.match?.state,b=g?.battle;if(!g||!r.challenge||r.match.reward)throw Error('missing final clear fixture');r.challenge.stage=11;r.challenge.continues=0;r.match.stage=11;b.winner=p.id;b.phase='finished';for(const id of b.ring)if(id!==p.id)b.players[id].hp=0;b.eliminated=b.ring.filter(id=>id!==p.id);b.events=[];g.window=null;await tx.put(key,r);}
    if(input.bossAdvance){const key=bossRewardKey(p.id),r=await tx.get(key),g=r?.match?.state;if(!g)throw Error('missing boss match');let seed=input.seed>>>0;const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);let n=0;while(g.window&&n++<10000){if(!advanceMatch(g,g.window.deadline,rng))throw Error('stuck boss window '+g.window.kind);}if(g.window||!g.battle.winner)throw Error('unfinished boss battle');await tx.put(key,r);return Response.json({ok:true,winner:g.battle.winner,rounds:g.battle.round,windows:n});}
    if(input.cpuResult){const key=cpuRunKey(p.id),r=await tx.get(key),g=r?.match?.state,b=g?.battle;if(!g||!r.challenge||r.match.reward)throw Error('missing challenge fixture');b.winner=input.cpuResult==='win'?p.id:b.ring.find(id=>id!==p.id);b.phase='finished';b.events=[];g.window={kind:'result',deadline:Date.now()-1,openedAt:Date.now()-100,options:{},inputs:{}};await tx.put(key,r);}
    if(input.guide){const key=guideKey(p.id),r=await tx.get(key);if(!r?.match)throw Error('missing guide');r.match.battle.winner='me';r.match.battle.phase='finished';r.match.battle.scores.me=3;r.match.window=null;await tx.put(key,r);}
    if(input.eliminate){const key=matchKey(input.eliminate),r=await tx.get(key),g=r?.state,b=g?.battle;if(!b?.survivalRules||!b.ring.includes(p.id))throw Error('missing survival fixture');b.players[p.id].hp=0;b.eliminated=[p.id];const live=b.ring.filter(id=>id!==p.id);b.turn=live[0];b.phase='ready';b.events=[];b.pending=null;b.turnDrawn=true;b.deckTarget=live[1];b.attackTarget={kind:'machine'};g.target=live[1];g.window={id:++g.sequence,kind:'stance-turn',openedAt:Date.now(),deadline:Date.now()+30000,options:{[live[0]]:{stance:['attack','defense']}},inputs:{},fixed:{},updates:{}};await tx.put(key,r);}
    if(input.match){const key=matchKey(input.match),r=await tx.get(key);if(!r?.state?.battle?.ring.includes(p.id))throw Error('missing local match');r.state.battle.winner=p.id;r.state.battle.phase='finished';r.state.battle.scores[p.id]=3;r.state.window=null;await tx.put(key,r);}
    return Response.json({ok:true,id:p.id});
   });
  }return super.fetch(request);
 }
}
export default {async fetch(request,env){if(new URL(request.url).pathname==='/__public_br_fixture')return env.ROOMS.get(env.ROOMS.idFromName('connection-test-v1')).fetch('https://internal/__public_br_fixture',{method:'POST',body:await request.text()});return worker.fetch(request,env);}};`);
const base='http://127.0.0.1:8798',proc=spawn('node_modules/.bin/wrangler',['dev','--local','--ip','127.0.0.1','--port','8798','--persist-to',dir,'--config',cfg,'--config','wrangler-community.jsonc'],{stdio:['ignore','pipe','pipe'],env:{...process.env,WRANGLER_SEND_METRICS:'false'}});
let logs='';for(const stream of [proc.stdout,proc.stderr])stream.on('data',x=>logs=(logs+x.toString()).slice(-20000));
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function post(path,body,cookie=''){const r=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',Origin:base,Cookie:cookie},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});return {status:r.status,body:await r.json(),cookie:r.headers.get('set-cookie')};}
const good=async p=>{const r=await p;assert.equal(r.status,200,JSON.stringify(r));return r;};
const req=async(cookie,action,input)=>(await good(post('/battleroyal-api',{action,input},cookie))).body;
const register=async name=>(await good(post('/account-api/register',{name,password:'isolated public test 123',agreed:true}))).cookie.split(';')[0];
const servers=[];let browser;
async function pageFor(cookie){
 const server=createServer(async(request,response)=>{try{
  const path=new URL(request.url,'http://localhost').pathname;
  if(request.method==='POST'&&!['/battleroyal-api','/arena-api','/battleroyal-special-preview-api'].includes(path)&&!path.startsWith('/test-api/')){response.writeHead(403).end();return;}
  const chunks=[];for await(const chunk of request)chunks.push(chunk);
  const r=await fetch(base+request.url,{method:request.method,...(release?{redirect:'manual'}:{}),headers:{Cookie:cookie,Origin:base,'Content-Type':'application/json'},...(request.method==='POST'?{body:Buffer.concat(chunks)}:{})});
  const headers={'Content-Type':r.headers.get('content-type')??'application/octet-stream','Cache-Control':'no-store'};
  for(const k of ['content-security-policy','x-content-type-options','referrer-policy'])if(r.headers.has(k))headers[k]=r.headers.get(k);
  if(release&&r.headers.has('location')){const to=new URL(r.headers.get('location'),base);headers.Location=to.pathname+to.search;}
  if(release&&path==='/rear-home'&&r.ok){const html=await r.text();response.writeHead(r.status,headers).end(html.replaceAll(base+'/battleroyal','http://'+request.headers.host+'/battleroyal'));return;}
  response.writeHead(r.status,headers).end(Buffer.from(await r.arrayBuffer()));
 }catch{response.writeHead(502).end();}});
 servers.push(server);await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 const context=await browser.newContext({viewport:{width:384,height:740},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 // No external requests; actual local BGM files and public assets are used.
 await context.route('https://dreixbefehl-collab.github.io/Zaamd-Web/**',async route=>{try{const file=decodeURIComponent(new URL(route.request().url()).pathname.slice('/Zaamd-Web/'.length));if(file.includes('..'))return route.abort();if(/^assets\/profile-icons\/[a-z]+\.webp$/.test(file))return route.fulfill({contentType:'image/webp',body:await readFile(join(iconRoot,file))});if(file==='fumblez-cm-thumb.webp')return route.fulfill({contentType:'image/webp',body:await readFile(file)});if(!file.endsWith('.mp3')&&file!=='fumblez-cm.mp4')return route.abort();const body=await readFile(file),range=route.request().headers().range,headers={'accept-ranges':'bytes','content-type':file==='fumblez-cm.mp4'?'video/mp4':'audio/mpeg'};if(range){const m=/^bytes=(\d+)-(\d*)$/.exec(range);if(m){const start=Number(m[1]),end=Math.min(body.length-1,m[2]?Number(m[2]):body.length-1);if(start>=body.length||end<start)return route.fulfill({status:416,headers:{...headers,'content-range':'bytes */'+body.length},body:''});return route.fulfill({status:206,headers:{...headers,'content-range':'bytes '+start+'-'+end+'/'+body.length,'content-length':String(end-start+1)},body:body.subarray(start,end+1)});}}await route.fulfill({status:200,headers:{...headers,'content-length':String(body.length)},body});}catch{return route.abort();}});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.stack??e.message));return {page,origin,context,errors};
}
try{
 let ready=false;for(let i=0;i<45;i++){try{if((await fetch(base+'/health',{signal:AbortSignal.timeout(1000)})).ok){ready=true;break;}}catch{}await pause(1000);}assert.ok(ready,'local public worker not ready');
 if(release){
  const name='公開プロローグ',member=await register(name),direct=await register('直接URL検証');
  await good(post('/__public_br_fixture',{name,ownerPin:true}));
  const entry=async(cookie,path='/battleroyal/online.html')=>fetch(base+path,{headers:{Cookie:cookie},redirect:'manual'});
  const isPrologue=async(cookie,path)=>{const r=await entry(cookie,path);assert.equal(r.status,302);assert.equal(new URL(r.headers.get('location'),base).pathname,'/battleroyal/prologue.html');};
  await isPrologue(member);await isPrologue(direct);await isPrologue('');
  assert.equal((await entry(member,'/battleroyal/online.html?broadcast=abc')).status,200);
  assert.equal((await entry(member,'/battleroyal/beginner.html')).status,404);
  assert.equal((await post('/battleroyal-api',{action:'guide',input:{mode:'read'}},member)).status,404);
  assert.equal((await post('/battleroyal-api',{action:'beginner-shop',input:{mode:'read'}},member)).status,404);
  await isPrologue(member,'/battleroyal/deck-practice.html');
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
  if(config.vars.BR_SPECIAL_TRIAL_ENABLED==='1'){
   const path='/battleroyal-special-preview/',api='/battleroyal-special-preview-api';
   const preview=async(action,input)=>(await good(post(api,{action,input},member))).body;
   for(const cookie of [direct,'']){
    const html=await (await entry(cookie,'/rear-home')).text();assert.ok(!html.includes('id="specialTrialEntrance"'));
    assert.equal((await entry(cookie,path)).status,cookie?403:401);
    assert.equal((await entry(cookie,path+'online.mjs')).status,cookie?403:401);
    assert.equal((await post(api,{action:'cpu',input:{mode:'read'}},cookie)).status,cookie?403:401);
   }
   const html=await (await entry(member,'/rear-home')).text();
   assert.ok(html.includes('id="battleRoyalEntrance"'));
   if(config.vars.BR_PUBLIC_SPECIALS_ENABLED==='1')assert.ok(!html.includes('id="specialTrialEntrance"'));
   else {assert.ok(html.includes('id="specialTrialEntrance"'));assert.ok(html.indexOf('id="specialTrialEntrance"')>html.indexOf('id="battleRoyalEntrance"'));}
   assert.equal((await entry(member,path)).status,302);
   const draft={machine:'士',pilot:'arts',deck:Array(12).fill('arts'),counts:[3,3,3],formCounts:[3,3,3],defenseCount:5};
   const before=await preview('shop',{mode:'read'});
   assert.equal((await post('/battleroyal-api',{action:'cpu',input:{mode:'start',draft,special:'Zhift'}},member)).status,400);
   const one=await preview('cpu',{mode:'start',draft,special:'Zhift'});
   assert.equal(one.match.players[one.self].special,'Zhift');assert.equal(one.match.ring.length,3);
   assert.ok(one.match.ring.filter(id=>id!==one.self).every(id=>one.match.players[id].special===null));
   await preview('cpu',{mode:'end'});
   const all=await preview('special-all',{mode:'start',draft,special:'GodEyez',cpuSpecials:['Zero&Pain','Anastasiz']});
   assert.equal(all.match.players[all.self].special,'GodEyez');
   assert.deepEqual(all.match.ring.map(id=>all.match.players[id].special).sort(),['Anastasiz','GodEyez','Zero&Pain'].sort());
   assert.equal(all.match.players['bot-1'].deck.main.pilot,'kul-master');
   assert.equal(all.match.players['bot-2'].deck.main.pilot,'emperor-master');
   await preview('special-all',{mode:'end'});
   const P=await pageFor(member);await P.page.goto(P.origin+path+'online.html');
   await P.page.waitForFunction(()=>!document.getElementById('start').disabled);
   assert.equal(await P.page.locator('#specialSelect option').count(),6);
   assert.equal(await P.page.locator('#passwordMatch').isVisible(),false);
   for(const [skill,pilot] of [['GodEyez','INMA'],['Zero&Pain','クル'],['ZechsFever','アーキン'],['Zhift','ブル'],['Anastasiz','皇帝']]){
    await P.page.locator('#specialSelect').selectOption(skill);
    await P.page.locator('#specialHelp').tap();
    assert.equal(await P.page.locator('#specialHelpDialog').isVisible(),true);
    assert.equal(await P.page.locator('#specialHelpTitle').textContent(),SPECIAL_INFO[skill].title);
    assert.equal(await P.page.locator('#specialHelpDialog p').first().textContent(),pilot+'による戦闘サポートシステム。');
    assert.equal(await P.page.locator('#specialHelpDialog p').nth(1).textContent(),SPECIAL_INFO[skill].condition);assert.equal(await P.page.locator('#specialHelpDialog p').nth(2).textContent(),SPECIAL_INFO[skill].effect);
    if(['GodEyez','ZechsFever','Zhift'].includes(skill))assert.ok((await P.page.locator('#specialHelpDialog').textContent()).includes('HPが戦闘相手と同じか、それより低い時'));
    const rect=await P.page.locator('#specialHelpDialog').boundingBox();assert.ok(rect.x>=0&&rect.x+rect.width<=P.page.viewportSize().width+1);
    await P.page.locator('#specialHelpDialog button').tap();
    assert.equal(await P.page.locator('#specialHelpDialog').isVisible(),false);
   }
   await P.page.locator('#specialSelect').selectOption('');assert.equal(await P.page.locator('#specialHelp').isDisabled(),true);
   await P.page.locator('#specialSelect').selectOption('Zhift');
   await P.page.screenshot({path:out+'/special-trial-setup.png',fullPage:true});
   await P.page.locator('#start').tap();
   await P.page.locator('.br-special-name').first().waitFor({state:'attached'});
   assert.ok((await P.page.locator('.br-special-name').allTextContents()).includes('Zhift'));
   await P.page.screenshot({path:out+'/special-trial-challenge.png'});
   await P.context.close();await preview('cpu',{mode:'end'});
   const A=await pageFor(member);await A.page.goto(A.origin+path+'online.html');
   await A.page.waitForFunction(()=>document.getElementById('inmaTest')?.disabled===false);
   await A.page.locator('details.br-special-settings summary').tap();
   assert.equal(await A.page.locator('#allSelfControl').inputValue(),'human');
   await A.page.locator('#allSelfControl').selectOption('cpu');
   await A.page.locator('#allSelfBoss').selectOption('arkin-master');
   await A.page.locator('#allCpu1Boss').selectOption('inma');
   await A.page.locator('#allCpu2Boss').selectOption('bull-master');
   await A.page.locator('#allSelfSpecial').selectOption('ZechsFever');
   await A.page.locator('#allCpu1Special').selectOption('Zero&Pain');
   await A.page.locator('#allCpu2Special').selectOption('Anastasiz');
   await A.page.locator('#inmaTest').tap();
   await A.page.locator('.br-special-name').first().waitFor({state:'attached'});
   assert.deepEqual((await A.page.locator('.br-special-name').allTextContents()).sort(),['Anastasiz','ZechsFever','Zero&Pain'].sort());
   const state=await preview('special-all',{mode:'read'});
   assert.equal(state.match.players[state.self].pilot,'arkin-master');
   assert.ok(state.match.ring.every(id=>state.match.players[id].cpu));
   assert.deepEqual(state.match.window.options,{});
   assert.equal(await A.page.locator('.fighter.me').count(),0);
   assert.deepEqual((await A.page.locator('.fighter-profile-name').allTextContents()).sort(),['CPU1','CPU2','CPU3']);
   assert.equal(state.match.players['bot-1'].pilot,'inma');
   assert.equal(state.match.players['bot-1'].special,'Zero&Pain');
   assert.equal(state.match.players['bot-2'].pilot,'bull-master');
   assert.equal(state.match.players['bot-2'].special,'Anastasiz');
   await A.page.screenshot({path:out+'/special-trial-all.png'});
   assert.deepEqual(P.errors,[]);assert.deepEqual(A.errors,[]);await A.context.close();
   await preview('special-all',{mode:'end'});
   assert.equal((await preview('shop',{mode:'read'})).chips,before.chips);
   console.log('Owner-only special trial API, portrait setup and both battle modes passed');
  }
  // Actual FRIEND endpoint: two independent portrait browsers, existing READY flow.
  {
   const F=await pageFor(member),J=await pageFor(direct);
   await F.page.goto(F.origin+'/test');await J.page.goto(J.origin+'/test');
   await F.page.locator('#joinCode').fill('猫');await F.page.locator('#create').tap();
   await F.page.locator('#room').waitFor({state:'visible'});assert.equal(await F.page.locator('#code').textContent(),'猫');
   await F.page.screenshot({path:out+'/friend-password-wait.png'});
   const f=await F.page.evaluate(()=>JSON.parse(sessionStorage.getItem('zaamd-friend-session')));
   assert.equal((await post('/test-api/join',{code:f.code},direct)).status,404);
   assert.equal((await post('/test-api/password',{password:'猫'},member)).status,409);
   await J.page.locator('#joinCode').fill('猫');await J.page.locator('#create').tap();
   await J.page.locator('#room').waitFor({state:'visible'});
   const j=await J.page.evaluate(()=>JSON.parse(sessionStorage.getItem('zaamd-friend-session')));assert.equal(j.code,f.code);assert.notEqual(j.token,f.token);
   await F.page.reload();await F.page.locator('#ready').waitFor({state:'visible'});
   await F.page.locator('#ready').tap();await J.page.locator('#ready').tap();
   await F.page.waitForFunction(()=>document.getElementById('game').innerText.includes('ジャンケン'));
   const status=(await good(post('/test-api/status',{code:f.code,token:f.token},member))).body;
   assert.equal(status.game.phase,'rps');assert.equal(status.watch,undefined);assert.equal(status.players,undefined);assert.equal(status.rewards,undefined);
   assert.equal(await F.page.locator('#watchAudience').isVisible(),false);
   await F.page.screenshot({path:out+'/friend-password-ready.png'});
   await F.page.locator('#leave').tap();await F.page.locator('#lobby').waitFor({state:'visible'});
   await J.page.locator('#refresh').tap();await J.page.locator('#lobby').waitFor({state:'visible'});
   assert.deepEqual(F.errors,[]);assert.deepEqual(J.errors,[]);await F.context.close();await J.context.close();
  }
  const M=await pageFor(member),p=M.page;
  await p.goto(M.origin+'/rear-home');await p.locator('#battleRoyalEntrance').tap();
  await p.locator('.lesson-talk').waitFor({state:'visible'});
  assert.match(p.url(),/prologue\.html$/);
  assert.equal(await p.locator('.lesson-copy strong').textContent(),'アーツ');
  assert.ok(await p.locator('.lesson-opening img, .lesson-portrait').evaluateAll(es=>es.length===3&&es.every(e=>e.complete&&e.naturalWidth>0)));
  await p.screenshot({path:out+'/public-prologue-first.png'});
  await p.locator('#pause').tap();
  await p.waitForURL('**/online.html');await p.waitForFunction(()=>document.querySelector('#setup').dataset.cardAssets==='ready'&&!document.querySelector('#start').disabled);
  assert.equal(await p.locator('#openGuide').textContent(),'プロローグ');
  assert.equal(await p.locator('#newGuide,#beginnerTrial').count(),0);
  if(publicSkills){assert.equal(await p.locator('#specialSelect').inputValue(),'GodEyez');assert.equal(await p.locator('#specialSelect option').count(),1);assert.equal(await p.locator('#godEyesSetting').isVisible(),false);}else assert.equal(await p.locator('#godEyesToggle').isChecked(),true);
  const access=(await req(member,'shop',{mode:'read'})).access;
  assert.deepEqual(access,{machines:['士'],pilots:['arts']});
  assert.deepEqual((await req(member,'shop',{mode:'deck-read'})).deck,Array(12).fill('arts'));
  await p.goto(M.origin+'/battleroyal/online.html');assert.match(p.url(),/online\.html$/);
  await p.locator('#openGuide').tap();await p.locator('.lesson-talk').waitFor();assert.equal(await p.locator('.lesson-copy strong').textContent(),'アーツ');await p.locator('#pause').tap();await p.waitForURL('**/online.html');
  const D=await pageFor(direct);const firstProgress=D.page.waitForResponse(r=>r.url().endsWith('/battleroyal-api')&&r.request().method()==='POST'&&r.request().postDataJSON()?.input?.mode==='lesson-progress');await D.page.goto(D.origin+'/battleroyal/online.html');await D.page.locator('.lesson-talk').waitFor();assert.equal(await D.page.locator('.lesson-copy strong').textContent(),'アーツ');assert.equal((await firstProgress).status(),200);await D.page.locator('#practiceContinue').tap();assert.equal(await D.page.locator('.lesson-copy strong').textContent(),'INMA');
  await D.page.goto(D.origin+'/battleroyal/online.html');assert.match(D.page.url(),/online\.html$/);await D.context.close();
  const fresh=await entry('','/battleroyal/prologue.html'),guestCookie=fresh.headers.get('set-cookie')?.split(';')[0];assert.ok(guestCookie?.startsWith('__Host-zaamd-rear-guest='));
  const G=await pageFor(guestCookie);await G.page.goto(G.origin+'/battleroyal/online.html');await G.page.locator('.lesson-talk').waitFor();assert.equal(await G.page.locator('.lesson-copy strong').textContent(),'アーツ');await G.page.locator('#pause').tap();await G.page.waitForURL('**/online.html');assert.equal((await entry(guestCookie)).status,200);if(publicSkills){await G.page.locator('#specialSelect').waitFor({state:'visible'});assert.equal(await G.page.locator('#specialSelect').inputValue(),'GodEyez');assert.deepEqual((await req(guestCookie,'shop',{mode:'read'})).specials,['GodEyez']);}await G.context.close();
  for(const [id,machine] of [['emperor-master','帝'],['bull-master','騎'],['inma','騎'],['kul-master','騎'],['arkin-master','王']]){
   await good(post('/__public_br_fixture',{name,paid:[id]}));const v=await req(member,'shop',{mode:'read'});
   assert.deepEqual(v.access,{machines:['士',machine],pilots:['arts',id]});
   const draft={machine,pilot:id,counts:[3,3,3],formCounts:[3,3,3],deck:Array(12).fill(id)};
   const started=await req(member,'cpu',{mode:'start',draft,...(publicSkills?{special:'GodEyez'}:{godEyes:true})});if(publicSkills)assert.equal(started.match.players[started.self].special,'GodEyez');else assert.equal(started.challenge.godEyes,true);
   await req(member,'cpu',{mode:'end'});
  }
  await good(post('/__public_br_fixture',{name,paid:[],chips:50}));
  const exchanged=await req(member,'shop',{mode:'exchange',card:'arkin-master'});assert.equal(exchanged.chips,0);assert.deepEqual(exchanged.owned,['arkin-master']);
  assert.deepEqual((await req(member,'shop',{mode:'read'})).access,{machines:['士','王'],pilots:['arts','arkin-master']});
  const {steps}=await import('./fumblez-battleroyal/inma-lesson.mjs');
  const saved=await req(direct,'guide',{mode:'lesson-read'});
  for(let index=saved.cursor;index<steps.length;index++){const s=steps[index];if(s.kind||index===steps.length-1)await req(direct,'guide',{mode:'lesson-step',id:saved.id,index,answer:s.kind?s.answer:'next'});}
  assert.equal((await req(direct,'guide',{mode:'lesson-read'})).phase,'reward');await req(direct,'guide',{mode:'lesson-ack',id:saved.id});assert.equal((await entry(direct)).status,200);
  const report=await fetch(base+'/rear-analytics',{headers:{Cookie:member}});assert.equal(report.status,200);const analytics=await report.text();assert.match(analytics,/プロローグ詳細/);assert.match(analytics,/プロローグ完了/);assert.match(analytics,/途中終了 ｜ 01/);assert.equal((await fetch(base+'/rear-analytics',{headers:{Cookie:direct}})).status,403);
  // Real mobile menu, separate sessions, private queue polling and shared arena.
  const third=await register('合言葉検証C'),observer=await register('合言葉観戦');
  await good(post('/__public_br_fixture',{name:'合言葉観戦',paid:[],chips:10}));
  const P2=await pageFor(direct),P3=await pageFor(third);
  await p.goto(M.origin+'/battleroyal/online.html');await P2.page.goto(P2.origin+'/battleroyal/online.html');
  await P3.page.goto(P3.origin+'/battleroyal/online.html');await P3.page.locator('.lesson-talk').waitFor();await P3.page.locator('#pause').tap();await P3.page.waitForURL('**/online.html');
  const pages=[p,P2.page,P3.page],cookies=[member,direct,third];
  const balances=await Promise.all(cookies.map(async c=>(await req(c,'shop',{mode:'read'})).chips));
  async function passwordJoin(page,code){
   await page.locator('#passwordMatch').tap();await page.locator('#passwordDialog[open]').waitFor();
   await page.locator('#passwordInput').fill(code);await page.locator('#passwordForm button[type=submit]').tap();
  }
  await p.locator('#passwordMatch').tap();
  await p.locator('#passwordInput').fill('ポテトチップス');await p.screenshot({path:out+'/password-dialog.png'});
  await p.locator('#passwordCancel').tap();
  assert.equal((await req(member,'pvp',{mode:'read'})).kind,'idle');
  await passwordJoin(p,'猫');
  await p.waitForFunction(()=>document.querySelector('#lobby').textContent.includes('1/3'));
  await p.locator('#leave').tap();await p.locator('#passwordMatch').waitFor({state:'visible'});
  assert.equal((await req(member,'pvp',{mode:'read'})).kind,'idle');
  await passwordJoin(p,'ポテトチップス');await p.waitForFunction(()=>document.querySelector('#lobby').textContent.includes('1/3'));
  await passwordJoin(P2.page,'ポテトチップス');
  await p.waitForFunction(()=>document.querySelector('#lobby').textContent.includes('2/3'));
  for(const [width,height] of [[320,640],[384,740],[430,844]]){
   await p.setViewportSize({width,height});await p.locator('#passwordWaiting').evaluate(e=>e.scrollIntoView({block:'center'}));
   const clear=await p.locator('#passwordWaiting').evaluate(e=>{const r=e.getBoundingClientRect(),back=document.querySelector('#backHome').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth&&(r.bottom<=back.top||r.top>=back.bottom||r.right<=back.left||r.left>=back.right);});
   assert.equal(clear,true,'password waiting controls clear at '+width);await p.screenshot({path:out+'/password-wait-'+width+'.png'});
  }
  await p.setViewportSize({width:384,height:740});
  await passwordJoin(P3.page,'ポテトチップス');
  await Promise.all(pages.map(page=>page.locator('#game').waitFor({state:'visible'})));
  const matches=await Promise.all(cookies.map(c=>req(c,'pvp',{mode:'read'})));
  assert.ok(matches.every(m=>m.privateMatch&&m.id===matches[0].id&&m.broadcastId===matches[0].broadcastId&&m.match.ring.length===3));
  assert.ok(matches[0].broadcastId);
  await p.screenshot({path:out+'/password-pvp.png'});
  const bid=matches[0].broadcastId;
  const pred=await req(observer,'prediction',{mode:'read',id:bid});assert.equal(pred.open,true);assert.equal(pred.predictionBoard.length,3);assert.equal(pred.receipt.wallet.chips,10);
  const O=await pageFor(observer);await O.page.goto(O.origin+'/battleroyal/online.html?broadcast='+encodeURIComponent(bid));
  const form=O.page.locator('#spectatorPredictionForm');await form.waitFor({state:'visible'});
  const target=pred.predictionBoard.find(p=>p.name===name);assert.ok(target);
  await form.locator('[data-seat="'+target.seat+'"]').tap();await form.locator('input').fill('1');
  await O.page.screenshot({path:out+'/password-prediction.png'});
  const staked=O.page.waitForResponse(r=>r.url().endsWith('/battleroyal-api')&&r.request().postDataJSON()?.action==='prediction'&&r.request().postDataJSON()?.input?.mode==='stake');
  await form.locator('button[type=submit]').tap();assert.equal((await staked).status(),200);
  await O.page.locator('#closeSpectatorReceipt').waitFor({state:'visible'});
  await O.page.locator('#closeSpectatorReceipt').tap();
  await O.page.waitForFunction(()=>document.querySelector('#run').textContent.includes('ARENA 観戦'));
  await O.page.screenshot({path:out+'/password-arena.png'});
  assert.deepEqual(O.errors,[]);await O.context.close();
  await good(post('/__public_br_fixture',{name,match:matches[0].id}));
  const finish=await req(member,'pvp',{mode:'read'});assert.equal(finish.reward.chips,5);
  const paidPrediction=await req(observer,'prediction',{mode:'read',id:bid});assert.equal(paidPrediction.receipt.outcome,'CORRECT');assert.equal(paidPrediction.receipt.credit.chip,1);assert.equal(paidPrediction.receipt.credit.expect,1);assert.equal(paidPrediction.receipt.wallet.chips,10);
  for(let i=0;i<cookies.length;i++){assert.equal((await req(cookies[i],'shop',{mode:'read'})).chips,balances[i]+(i===0?5:0));}
  assert.deepEqual(P2.errors,[]);assert.deepEqual(P3.errors,[]);await P2.context.close();await P3.context.close();
  if(publicSkills){
   const rn='BR特典検証',rc=await register(rn),R=await pageFor(rc),rp=R.page;
   await rp.goto(R.origin+'/battleroyal/online.html');await rp.locator('.lesson-talk').waitFor();await rp.locator('#pause').tap();await rp.waitForURL('**/online.html');
   await rp.locator('#start').tap();await rp.locator('#game').waitFor({state:'visible'});
   await good(post('/__public_br_fixture',{name:rn,finalClear:true}));
   await req(rc,'cpu',{mode:'read'});await rp.reload();await rp.locator('#start').tap();
   await rp.locator('#br-special-unlocked-title').waitFor({state:'visible'});assert.equal(await rp.locator('#br-special-unlocked-title').textContent(),'Anastasiz解放！');
   await rp.locator('dialog[open]').getByRole('button',{name:'OK',exact:true}).tap();
   await rp.locator('#br-boss-reward-title').waitFor({state:'visible'});assert.equal(await rp.locator('#br-boss-reward-title').textContent(),'0コンティニュークリア\nおめでとう！');
   for(const [width,height] of [[320,640],[384,740],[430,844]]){await rp.setViewportSize({width,height});const rect=await rp.locator('dialog[open]').boundingBox();assert.ok(rect&&rect.x>=0&&rect.x+rect.width<=width+1&&rect.y>=0&&rect.y+rect.height<=height+1);await rp.screenshot({path:out+'/zero-continue-'+width+'.png'});}
   await rp.locator('dialog[open]').getByRole('button',{name:'OK',exact:true}).tap();
   await req(rc,'cpu',{mode:'end'});await rp.reload();
   await rp.getByRole('button',{name:'ボス三つ巴戦',exact:true}).waitFor({state:'visible'});
   const wallet=await req(rc,'shop',{mode:'read'});assert.equal(wallet.bossPlay,true);assert.ok(wallet.specials.includes('Anastasiz'));
   const choices=rp.locator('details.br-special-settings select');
   const trios=[['inma','kul-master','arkin-master'],['bull-master','emperor-master','inma'],['arkin-master','bull-master','emperor-master']];
   for(const [i,trio] of trios.entries()){
    await rp.locator('details.br-special-settings summary').tap();for(let k=0;k<3;k++)await choices.nth(k).selectOption(trio[k]);await choices.nth(3).selectOption('cpu');
    await rp.getByRole('button',{name:'ボス三つ巴戦',exact:true}).tap();await rp.locator('#game').waitFor({state:'visible'});
    assert.ok((await req(rc,'boss',{mode:'read'})).match.ring.length===3);
    await rp.screenshot({path:out+'/boss-trio-'+i+'-opening.png'});
    const result=(await good(post('/__public_br_fixture',{name:rn,bossAdvance:true,seed:813+i}))).body;
    const settled=await req(rc,'boss',{mode:'read'});assert.equal(settled.match.winner,result.winner);assert.equal(settled.last.chips,0);
    await rp.waitForFunction(()=>document.querySelector('#choices').textContent.includes('メニューへ戻る'),null,{timeout:30000});
    await rp.screenshot({path:out+'/boss-trio-'+i+'-result.png'});
    await rp.getByRole('button',{name:'メニューへ戻る',exact:true}).tap();await rp.locator('#setup').waitFor({state:'visible'});
    if(await rp.locator('details.br-special-settings').getAttribute('open')!==null)await rp.locator('details.br-special-settings summary').tap();
    console.log('PUBLIC_BOSS_MATCH',JSON.stringify(result));
   }
   assert.equal((await req(rc,'shop',{mode:'read'})).chips,wallet.chips);assert.deepEqual(R.errors,[]);await R.context.close();
  }
  assert.deepEqual(M.errors,[]);await M.context.close();console.log('Public prologue: first TOP/direct/guest entry, owner reset, replay/skip/finish, real CHIP exchange and server card entitlements, GodEyez verified.');
 }else{
 const a=await register('BR公開検証A'),b=await register('BR公開検証B'),c=await register('BR公開検証C'),d=await register('BR公開検証D'),e=await register('BR公開検証E');
 await good(post('/__public_br_fixture',{name:'BR公開検証D',paid:[],chips:10}));
 for(const cookie of [a,''])for(const path of ['/battleroyal-original-preview/online.html','/battleroyal-original-preview-api','/battleroyal-preview/online.html','/battleroyal-preview-api','/fumblez-preview/','/fumblez-preview-api'])assert.equal((await fetch(base+path,{headers:{Cookie:cookie}})).status,404,path);
 const home=await fetch(base+'/rear-home',{headers:{Cookie:a,'X-Zaamd-Static-Check':'1'}}),html=await home.text();assert.equal(home.status,200);assert.match(html,/id="battleRoyalEntrance"/);assert.doesNotMatch(html,/id="(?:originalRoyalPreviewEntrance|fourPreviewEntrance|royalPreviewEntrance)"/);
 assert.equal((await post('/battleroyal-api',{action:'guide',input:{mode:'read'}})).status,401);
 const guestPage=await fetch(base+'/battleroyal/online.html');const guestCookie=guestPage.headers.get('set-cookie')?.split(';')[0];assert.ok(guestCookie?.startsWith('__Host-zaamd-rear-guest='));
 const guestWallet=await req(guestCookie,'shop',{mode:'read'});assert.equal(guestWallet.guest,true);assert.equal(guestWallet.chips,0);
 assert.equal((await req(guestCookie,'guide',{mode:'read'})).phase,'none');
 const guestDeck=(await req(guestCookie,'shop',{mode:'deck-read'})).deck;const guestDraft={machine:'将',pilot:'bull',counts:[3,3,3],formCounts:[3,3,3],defenseCount:5,deck:guestDeck};
 assert.equal((await req(guestCookie,'cpu',{mode:'start',draft:guestDraft})).match.ring.length,3);
 assert.equal((await req(guestCookie,'pvp',{mode:'join',draft:guestDraft})).kind,'waiting');await req(guestCookie,'pvp',{mode:'leave'});await req(guestCookie,'cpu',{mode:'end'});
 assert.equal((await post('/battleroyal-api',{action:'shop',input:{mode:'exchange',card:'inma'}},guestCookie)).status,409);
 assert.equal((await fetch(base+'/battleroyal/guide-service.mjs')).status,404);
 for(const path of ['/rear-home','/rear-info/news.html','/rear-info/sound.html','/rear-info/novel.html','/rear-mission/mission03.html','/practice','/test','/arena','/player','/community','/battleroyal/online.html','/battleroyal/practice.html','/battleroyal/deck-practice.html','/battleroyal/deck-rules.html']){
  const r=await fetch(base+path,{headers:{Cookie:a,'X-Zaamd-Static-Check':'1'}});assert.equal(r.status,200,path);assert.match(await r.text(),/id="zaamd-refresh-guard"/,path);
 }
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
 const A=await pageFor(a),p=A.page;
 await p.goto(A.origin+'/battleroyal/online.html');await p.waitForFunction(()=>document.querySelector('#setup').dataset.cardAssets==='ready'&&!document.querySelector('#start').disabled);
 assert.equal(await p.locator('#inmaTest').count(),0);assert.equal(await p.locator('#join').isVisible(),false);assert.equal(await p.locator('#start').isVisible(),true);assert.equal(await p.locator('#start').innerText(),'自動バトルスタート！');assert.equal(await p.locator('#alloc').isVisible(),false);await p.locator('#autoSettings summary').tap();assert.equal(await p.locator('#alloc').isVisible(),true);await p.locator('#autoSettings summary').tap();await p.screenshot({path:out+'/01-public-menu.png',fullPage:true});
 assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).overscrollBehaviorY),'none');
 const touch=await A.context.newCDPSession(p);
 async function dragBR(from,to){await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:185,y:from}]});for(let i=1;i<=12;i++){await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:185,y:Math.round(from+(to-from)*i/12)}]});await p.waitForTimeout(20);}await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
 await p.evaluate(()=>{scrollTo(0,0);window.__refreshGuardProbe=true;});
 await dragBR(550,180);await p.waitForFunction(()=>scrollY>50);
 await p.evaluate(()=>scrollTo(0,0));await p.waitForFunction(()=>scrollY===0);
 await dragBR(180,550);assert.equal(await p.evaluate(()=>window.__refreshGuardProbe),true);assert.equal(await p.evaluate(()=>scrollY),0);
 await touch.detach();
 await p.locator('#start').tap();await p.locator('#game').waitFor({state:'visible'});assert.equal(await p.locator('#ring .fighter').count(),3);
 await p.locator('#pause').tap();await p.locator('#setup').waitFor({state:'visible'});
 const saved=await req(a,'cpu',{mode:'read'});assert.equal(saved.challenge.stage,1);assert.equal(saved.paused,true);assert.equal(saved.match.fastRules,true);assert.equal(saved.match.survivalRules,true);assert.equal(saved.stage,1);
 await p.locator('#start').tap();await p.locator('#game').waitFor({state:'visible'});
 for(const [name,line] of [['アーツ','なんだ？俺たちと遊びてえのか？'],['レイ','遊んでやろうじゃないの！！']]){
  const dialogue=p.locator('.br-inma-dialogue');await dialogue.waitFor({state:'visible'});await p.waitForFunction(n=>document.querySelector('.br-inma-copy strong')?.textContent===n,name);assert.equal(await dialogue.locator('p').getAttribute('aria-label'),line);await dialogue.locator('button').waitFor({state:'visible'});assert.ok(await dialogue.locator('img').evaluate(e=>e.complete&&e.naturalWidth>0));assert.ok(await p.evaluate(()=>[...document.querySelectorAll('audio')].every(e=>e.paused)));await p.screenshot({path:out+'/challenge-intro-'+name+'.png'});await dialogue.locator('button').tap();
 }
 await p.locator('.br-inma-dialogue').waitFor({state:'hidden'});
 const toggle=p.locator('#join');await toggle.waitFor({state:'visible'});assert.equal(await toggle.getAttribute('aria-pressed'),'false');
 for(const [width,height] of [[320,640],[430,844],[384,740]]){
  await p.setViewportSize({width,height});await toggle.waitFor({state:'visible'});
  const placement=await toggle.evaluate(e=>{const r=e.getBoundingClientRect(),pile=document.querySelector('#ring>.br-deck-count').getBoundingClientRect(),fighters=[...document.querySelectorAll('#ring>.fighter')].map(x=>x.getBoundingClientRect());return {under:r.top>=pile.bottom-1,inside:r.right<=innerWidth&&r.left>=0&&r.height>=44,clear:fighters.every(f=>r.right<=f.left||r.left>=f.right||r.bottom<=f.top||r.top>=f.bottom)};});assert.deepEqual(placement,{under:true,inside:true,clear:true},'online wait '+width);
  await p.screenshot({path:out+'/01c-online-wait-off-'+width+'.png'});
 }
 // Force the tap to coincide with an actual pending CPU read.
 let releaseRead,signalRead,held=false;
 const readGate=new Promise(resolve=>{releaseRead=resolve;}),readSeen=new Promise(resolve=>{signalRead=resolve;});
 const holdCpuRead=async route=>{const body=route.request().postDataJSON();if(!held&&body?.action==='cpu'&&body.input?.mode==='read'){held=true;signalRead();await readGate;}await route.continue();};
 await p.route(A.origin+'/battleroyal-api',holdCpuRead);
 try{
  await Promise.race([readSeen,pause(15000).then(()=>{throw Error('CPU read did not start');})]);
  assert.equal(await toggle.isEnabled(),true,'online toggle stays enabled during CPU read');
  await toggle.tap({timeout:4000});
  assert.equal(await toggle.isDisabled(),true,'one pending online toggle is retained');
  assert.equal(await toggle.getAttribute('aria-pressed'),'false','no optimistic matchmaking state');
 }finally{releaseRead();}
 await p.waitForFunction(()=>document.querySelector('#join').getAttribute('aria-pressed')==='true');await p.unroute(A.origin+'/battleroyal-api',holdCpuRead);
 assert.equal((await req(a,'pvp',{mode:'read'})).kind,'waiting');
 await p.screenshot({path:out+'/01b-online-wait-on.png'});
 await toggle.tap();await p.waitForFunction(()=>document.querySelector('#join').getAttribute('aria-pressed')==='false');assert.equal((await req(a,'pvp',{mode:'read'})).kind,'idle');
 await toggle.tap();await p.waitForFunction(()=>document.querySelector('#run').textContent.includes('募集中'));
 const draft={machine:'将',pilot:'bull',counts:[3,3,3],formCounts:[3,3,3],defenseCount:5,deck:(await req(b,'shop',{mode:'deck-read'})).deck};
 assert.equal((await req(b,'pvp',{mode:'join',draft})).kind,'waiting');
 assert.equal((await req(a,'pvp',{mode:'read'})).kind,'waiting');
 const joined=await req(c,'pvp',{mode:'join',draft});assert.equal(joined.kind,'match');assert.equal(joined.rankedMusic,undefined);assert.equal(joined.match.ring.length,3);assert.equal(joined.match.fastRules,true);assert.equal(joined.match.survivalRules,true);assert.ok(joined.broadcastId);
 await p.waitForFunction(()=>document.querySelector('#run').textContent.includes('対人戦'));assert.equal(await p.locator('#join').isVisible(),false);
 assert.equal(await p.locator('body').evaluate(e=>e.classList.contains('br-pvp-perspective')),true);
 const pv=await req(a,'pvp',{mode:'read'});const identities=await p.locator('#ring .fighter').evaluateAll(es=>es.map(e=>{const n=e.querySelector('.fighter-profile-name');return [e.dataset.player,n.textContent,getComputedStyle(n).color];}));
 assert.equal(identities.length,3);for(const [id,name,color] of identities){assert.equal(name,Array.from(pv.profiles[id].name).slice(0,8).join(''));assert.equal(color,id===pv.self?'rgb(114, 231, 163)':'rgb(255, 133, 133)');}
 await p.screenshot({path:out+'/02-public-pvp.png'});
 const current=(await good(post('/arena-api',{action:'current'},d))).body;assert.equal(current.kind,'BATTLEROYAL');assert.equal(current.id,joined.broadcastId);
 const prediction=await req(d,'prediction',{mode:'read',id:joined.broadcastId});assert.equal(prediction.open,true);assert.equal(prediction.predictionBoard.length,3);
 const W=await pageFor(d),w=W.page;await w.goto(W.origin+'/battleroyal/online.html?broadcast='+encodeURIComponent(joined.broadcastId));
 const form=w.locator('#spectatorPredictionForm');await form.waitFor({state:'visible'});
 const seats=form.locator('.br-prediction-seat');assert.equal(await seats.count(),3);
 await w.waitForFunction(()=>[...document.querySelectorAll('.br-prediction-seat img')].every(x=>x.complete&&x.naturalWidth>0));
 await w.screenshot({path:out+'/02b-public-prediction.png'});
 const seat=await seats.first().getAttribute('data-seat');await seats.first().tap();await form.locator('input').fill('1');
 const stakeResponse=w.waitForResponse(r=>r.url()===W.origin+'/battleroyal-api'&&r.request().postDataJSON()?.action==='prediction'&&r.request().postDataJSON()?.input.mode==='stake');
 await form.locator('button[type=submit]').tap();const stake=await stakeResponse;assert.equal(stake.status(),200);const receipt=(await stake.json()).receipt;assert.equal(receipt.stake.amount,1);assert.equal(receipt.stake.seat,seat);
 await w.waitForFunction(()=>document.querySelector('#spectatorReceiptPanel')?.textContent.includes('予想済'));
 await w.locator('#closeSpectatorReceipt').tap();
 await w.waitForFunction(()=>document.querySelector('#run').textContent.includes('ARENA 観戦'));
 assert.equal(await w.locator('#ring .fighter').count(),3);assert.equal(await w.locator('#ring .fighter.me').count(),0);assert.equal(await w.locator('body').evaluate(e=>e.classList.contains('br-pvp-perspective')),false);assert.equal(await w.locator('#ring .fighter-profile-name:is(.br-name-self,.br-name-cpu)').count(),0);
 // The prediction's accepted-stake notice shares the server-owned NICE cooldown.
 const niceButton=w.locator('#spectatorNice');await niceButton.waitFor({state:'visible'});
 // Wait for the authoritative cooldown, not only the browser's estimated server clock.
 let niceAccepted=false;
 const niceDeadline=Date.now()+60000;
 while(Date.now()<niceDeadline&&!niceAccepted){
  const social=await req(d,'spectate',{mode:'read',id:joined.broadcastId});
  assert.equal(social.finished,false,'battle ended before NICE verification');
  assert.ok(social.niceRemaining>0);
  if(social.nicePending||social.cooldownMs>0){await pause(Math.min(1000,Math.max(100,social.cooldownMs)));continue;}
  await w.waitForFunction(()=>{const b=document.querySelector('#spectatorNice');return b&&!b.disabled;},{},{timeout:10000});
  const niceResponse=w.waitForResponse(r=>r.url()===W.origin+'/battleroyal-api'&&r.request().postDataJSON()?.action==='spectate'&&r.request().postDataJSON()?.input.mode==='nice');
  await niceButton.tap();const nice=await niceResponse;assert.equal(nice.status(),200);const result=await nice.json();niceAccepted=result.accepted;
  if(!niceAccepted){assert.ok(result.nicePending||result.cooldownMs>0,'NICE unexpectedly rejected');await pause(150);}
 }
 assert.equal(niceAccepted,true,'NICE must be accepted after authoritative cooldown');
 await w.screenshot({path:out+'/03-public-arena.png'});
 const knocked=(await good(post('/__public_br_fixture',{name:'BR公開検証B',eliminate:joined.id}))).body.id;
 const B=await pageFor(b),loser=B.page;await loser.goto(B.origin+'/battleroyal/online.html');await loser.locator('#game').waitFor({state:'visible'});
 await loser.locator('.fighter.me.br-eliminated').waitFor({state:'visible'});assert.equal(await loser.locator('.fighter.me .art>img:first-child').getAttribute('alt'),'裏向きの機体カード');assert.equal(await loser.locator('.fighter .br-score-earned').count(),0);assert.equal(await loser.locator('#pause').innerText(),'終了');await loser.screenshot({path:out+'/03b-survival-defeated.png'});
 const still=(await req(b,'pvp',{mode:'read'}));assert.equal(still.match.winner,null);assert.ok(still.match.eliminated.includes(knocked));assert.deepEqual(still.match.window.options,{});
 const watchAfter=await req(d,'spectate',{mode:'read',id:joined.broadcastId});assert.equal(watchAfter.match.eliminated.length,1);assert.match(watchAfter.match.eliminated[0],/^seat-/);
 await loser.locator('#pause').tap();await loser.locator('#setup').waitFor({state:'visible'});assert.equal((await req(b,'pvp',{mode:'read'})).kind,'idle');const remaining=await req(a,'pvp',{mode:'read'});assert.equal(remaining.kind,'match');assert.equal(remaining.match.winner,null);assert.ok(remaining.match.eliminated.includes(knocked));
 assert.deepEqual(B.errors,[]);await B.context.close();
 await A.context.close();await W.context.close();
 await good(post('/__public_br_fixture',{name:'BR公開検証A',match:joined.id}));
 const settled=await req(a,'pvp',{mode:'read'});assert.equal(settled.reward.chips,20);await req(a,'pvp',{mode:'ack',matchId:joined.id});const restored=await req(a,'cpu',{mode:'read'});assert.equal(restored.matchId,saved.matchId);assert.equal(restored.suspended,false);
 const G=await pageFor(e),g=G.page;
 const before=(await req(e,'shop',{mode:'read'})).chips;
 await g.goto(G.origin+'/battleroyal/deck-practice.html');
 await g.locator('#practiceCards .practice-pick').first().tap();await g.locator('.br-picker-card[data-card-id="将"]').tap();
 await g.locator('#practiceCards .practice-pick').nth(1).tap();await g.locator('.br-picker-card[data-card-id="bull"]').tap();
 await g.locator('#practiceStart').tap();await g.locator('#game').waitFor({state:'visible'});await g.locator('#practiceContinue').waitFor({state:'visible'});
 const intro=await req(e,'guide',{mode:'read'});assert.equal(intro.phase,'intro');assert.equal(intro.match.ring.length,3);assert.equal(intro.match.survivalRules,true);
 await g.locator('#pause').tap();await g.locator('#practiceResume').waitFor({state:'visible'});assert.equal((await req(e,'guide',{mode:'read'})).paused,true);
 await g.reload();await g.locator('#practiceResume').waitFor({state:'visible'});await g.locator('#practiceResume').tap();await g.locator('#game').waitFor({state:'visible'});assert.equal((await req(e,'guide',{mode:'read'})).id,intro.id);
 await g.screenshot({path:out+'/04-guide-intro.png'});
 const expectedIntro=['このゲームは全て設定された\n行動を自動で行う\nオートバトル！','ただ、操作したくなったら\nポチポチと画面をタップしてみよう。','さあ君の選んだ編成が\nバトルを始めるようだ！\n見てみよう！\n\n最後まで生き残れば勝利だ！'];
 for(let i=0;i<3;i++){const old=await g.locator('#practiceGuideText').textContent();assert.equal(old,expectedIntro[i]);await g.screenshot({path:out+'/04-guide-intro-'+(i+1)+'.png'});await g.locator('#practiceContinue').tap();await g.waitForFunction(t=>document.querySelector('#practiceGuideText').textContent!==t,old);}
 await good(post('/__public_br_fixture',{name:'BR公開検証E',guide:true}));
 await g.locator('#practiceFarewell[open]').waitFor({timeout:30000});
 for(let i=0;i<7;i++){assert.equal((await req(e,'shop',{mode:'read'})).chips,before);const old=await g.locator('#practiceFarewellText').textContent();await g.locator('#practiceFarewellNext').tap();await g.waitForFunction(t=>document.querySelector('#practiceFarewellText').textContent!==t,old);}
 assert.match(await g.locator('#practiceFarewellText').textContent(),/15 CHIP GET/);assert.equal((await req(e,'shop',{mode:'read'})).chips,before+15);
 await g.screenshot({path:out+'/05-guide-reward.png'});await g.locator('#practiceFarewellNext').tap();await g.waitForURL('**/battleroyal/online.html');
 assert.equal((await req(e,'guide',{mode:'read'})).phase,'none');
 // Defeat exit: cancel preserves the saved run, confirm ends it; ordinary pause stays locked.
 const exitCookie=await register('BR終了検証'),E=await pageFor(exitCookie),ep=E.page;
 await ep.goto(E.origin+'/battleroyal/online.html');await ep.locator('#start').tap();await ep.locator('.br-inma-dialogue').waitFor();
 const beforeExit=await req(exitCookie,'cpu',{mode:'read'});
 await ep.locator('#pause').tap();await ep.locator('#setup').waitFor({state:'visible'});for(const id of ['#machinePicker','#pilotPicker','#deckEdit'])assert.equal(await ep.locator(id).isEnabled(),false);
 await ep.locator('#start').tap();await ep.locator('.br-inma-dialogue').waitFor();assert.equal((await req(exitCookie,'cpu',{mode:'read'})).matchId,beforeExit.matchId);
 await good(post('/__public_br_fixture',{name:'BR終了検証',cpuResult:'loss'}));await req(exitCookie,'cpu',{mode:'read'});await ep.reload();await ep.locator('#start').tap();
 const exitButton=ep.locator('#challengeEnd'),continueButton=ep.getByRole('button',{name:'コンティニュー LOSE×1',exact:true});
 await exitButton.waitFor({state:'visible'});await continueButton.waitFor({state:'visible'});
 const cb=await continueButton.boundingBox(),eb=await exitButton.boundingBox();assert.ok(cb&&eb&&cb.x+cb.width<=eb.x+1&&Math.abs(cb.y-eb.y)<=2&&eb.x+eb.width<=384);
 await ep.screenshot({path:out+'/challenge-defeat-exit.png'});
 ep.once('dialog',d=>d.dismiss());await exitButton.tap();assert.equal((await req(exitCookie,'cpu',{mode:'read'})).matchId,beforeExit.matchId);
 ep.once('dialog',d=>d.accept());await exitButton.tap();await ep.locator('#setup').waitFor({state:'visible'});const endedExit=await req(exitCookie,'cpu',{mode:'read'});assert.equal(endedExit.match,null);assert.equal(endedExit.challenge,undefined);
 await E.context.close();
 // New challenge: only local fixtures decide combat results; real API and UI handle progression.
 const cc=await register('BR攻略検証'),C=await pageFor(cc),cp=C.page;
 const cd={...draft,deck:(await req(cc,'shop',{mode:'deck-read'})).deck};
 let cs=await req(cc,'cpu',{mode:'start',draft:cd});
 const forceResult=won=>good(post('/__public_br_fixture',{name:'BR攻略検証',cpuResult:won?'win':'loss'}));
 await forceResult(false);cs=await req(cc,'cpu',{mode:'read'});assert.equal(cs.challenge.awaitingContinue,true);
 await cp.goto(C.origin+'/battleroyal/online.html');await cp.locator('#start').tap();const firstContinue=cp.getByRole('button',{name:'コンティニュー LOSE×1',exact:true});await firstContinue.waitFor({state:'visible'});assert.ok(await firstContinue.evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth&&e.scrollWidth<=e.clientWidth+1;}));assert.match(await cp.locator('#status').textContent(),/敗北回数 1回/);await cp.screenshot({path:out+'/challenge-loss.png'});
 await firstContinue.tap();await cp.locator('.br-inma-dialogue').waitFor();cs=await req(cc,'cpu',{mode:'read'});assert.equal(cs.stage,1);assert.equal(cs.challenge.continues,1);assert.deepEqual(cs.draft,cd);
 await cp.locator('#pause').tap();await cp.locator('#setup').waitFor({state:'visible'});await req(cc,'cpu',{mode:'resume'});await forceResult(false);cs=await req(cc,'cpu',{mode:'read'});assert.equal(cs.challenge.awaitingContinue,true);
 await cp.reload();await cp.locator('#start').tap();const secondContinue=cp.getByRole('button',{name:'コンティニュー LOSE×2',exact:true});await secondContinue.waitFor({state:'visible'});assert.ok(await secondContinue.evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth&&e.scrollWidth<=e.clientWidth+1;}));await cp.screenshot({path:out+'/challenge-loss-2.png'});await cp.locator('#pause').tap();await cp.locator('#setup').waitFor({state:'visible'});assert.equal(await cp.locator('#machine').isEnabled(),true);assert.equal(await cp.locator('#deckEdit').isEnabled(),true);assert.match(await cp.locator('#sharedRun').textContent(),/敗北回数 2回/);await cp.screenshot({path:out+'/challenge-edit.png'});await cp.locator('#machinePicker').tap();await cp.locator('.br-card-picker .br-picker-card[data-card-id="士"]').tap();await cp.getByRole('button',{name:'このカードを選ぶ',exact:true}).tap();await cp.locator('#pilotPicker').tap();await cp.locator('.br-card-picker .br-picker-card[data-card-id="ray"]').tap();await cp.getByRole('button',{name:'このカードを選ぶ',exact:true}).tap();await cp.locator('#start').tap();await cp.locator('.br-inma-dialogue').waitFor();cs=await req(cc,'cpu',{mode:'read'});assert.equal(cs.stage,1);assert.equal(cs.draft.machine,'士');assert.equal(cs.draft.pilot,'ray');
 await C.context.close();
 for(let n=1;n<=6;n++){assert.equal(cs.stage,n);await forceResult(true);cs=await req(cc,'cpu',{mode:'read'});cs=await req(cc,'cpu',{mode:'next',matchId:cs.matchId});}
 const bossTracks=['STREET FLOWER2.mp3','STREET FLOWER2.mp3',"What's right(baby) .mp3","What's right(baby) .mp3","What's Right Where's The Dream (1).mp3"];
 const bossNames=['INMA','クル','橙アーキン','青ブル','赤皇帝'];
 for(let n=7;n<=11;n++){
  assert.equal(cs.stage,n);const P=await pageFor(cc),bp=P.page;await bp.goto(P.origin+'/battleroyal/online.html');await bp.locator('#start').tap();const dialogue=bp.locator('.br-inma-dialogue');await dialogue.waitFor();assert.equal(await dialogue.locator('strong').textContent(),bossNames[n-7]);
  for(let k=0;k<(n===7?2:1);k++){await dialogue.locator('button').waitFor({state:'visible'});assert.ok(await dialogue.locator('img').evaluate(e=>e.complete&&e.naturalWidth>0));await bp.screenshot({path:out+'/challenge-boss-'+n+'-'+k+'.png'});const text=await dialogue.locator('p').getAttribute('aria-label');await dialogue.locator('button').tap();if(n===7&&k===0)await bp.waitForFunction(t=>document.querySelector('.br-inma-copy p')?.getAttribute('aria-label')!==t,text);}
  await bp.locator('.br-inma-warp-card').waitFor({state:'visible'});await bp.locator('.br-inma-warp-card').waitFor({state:'hidden'});await bp.waitForFunction(file=>[...document.querySelectorAll('audio')].some(a=>a.src&&decodeURIComponent(new URL(a.src).pathname).endsWith('/'+file)&&!a.paused&&a.readyState>=2&&a.currentTime>0),bossTracks[n-7],{timeout:20000});
  await bp.screenshot({path:out+'/challenge-bgm-'+n+'.png'});
  if(n===11){await forceResult(true);await bp.reload();await bp.locator('#start').tap();await dialogue.waitFor();assert.equal(await dialogue.locator('p').getAttribute('aria-label'),'お前が救世主だったのか。');await dialogue.locator('button').waitFor({state:'visible'});await bp.screenshot({path:out+'/challenge-final-line.png'});await dialogue.locator('button').tap();await bp.locator('.br-deck-remove-card').waitFor();await bp.screenshot({path:out+'/challenge-final-vanish.png'});await bp.waitForFunction(()=>document.querySelector('#status').textContent.includes('全11面クリア'));assert.match(await bp.locator('#status').textContent(),/敗北回数 2回/);await bp.screenshot({path:out+'/challenge-final-clear.png'});await bp.getByRole('button',{name:'終了',exact:true}).tap();await bp.locator('#setup').waitFor();assert.match(await bp.locator('#ranking').textContent(),/BR攻略検証.*コンティニュー 2回/);}
  else{await P.context.close();await forceResult(true);cs=await req(cc,'cpu',{mode:'read'});if(n===7){assert.equal(cs.match.window.kind,'inma-dialogue');const w=cs.match.window;await pause(Math.max(0,w.selectAt-Date.now())+50);await req(cc,'cpu',{mode:'choose',matchId:cs.matchId,windowId:w.id,field:'dialogue',value:'next'});cs=await req(cc,'cpu',{mode:'read'});}cs=await req(cc,'cpu',{mode:'next',matchId:cs.matchId});}
  assert.deepEqual(P.errors,[]);if(n===11)await P.context.close();
 }
 assert.deepEqual(C.errors,[]);
 // The completed challenge above is the only rank entry: no synthetic privilege.
 const rankedCpu=await req(cc,'cpu',{mode:'start',draft:cd});assert.equal(rankedCpu.stage,1);assert.equal(rankedCpu.rankedMusic,undefined);await req(cc,'cpu',{mode:'end'});
 const ra=await register('BR特典検証A'),rb=await register('BR特典検証B');
 assert.equal((await req(cc,'pvp',{mode:'join',draft:cd})).kind,'waiting');
 assert.equal((await req(ra,'pvp',{mode:'join',draft})).kind,'waiting');
 const rankedMatch=await req(rb,'pvp',{mode:'join',draft});
 assert.equal(rankedMatch.kind,'match');assert.equal(rankedMatch.rankedMusic,true);
 const rankedCookies=[cc,ra,rb];
 for(const cookie of rankedCookies){const m=await req(cookie,'pvp',{mode:'read'});assert.equal(m.id,rankedMatch.id);assert.equal(m.rankedMusic,true);}
 const rankedPages=await Promise.all(rankedCookies.map(pageFor));
 const activeTrack=async page=>page.evaluate(()=>{const a=document.querySelector('audio');return a?.src?decodeURIComponent(new URL(a.src).pathname).split('/').at(-1):null;});
 const waitTrack=async(page,file)=>{try{await page.waitForFunction(file=>{const a=document.querySelector('audio');return a?.src&&decodeURIComponent(new URL(a.src).pathname).endsWith('/'+file)&&!a.paused&&a.readyState>=2&&a.currentTime>0;},file,{timeout:20000});}catch(e){console.error('ranked BGM expected',file,await page.evaluate(()=>{const a=document.querySelector('audio');return {src:a.src,time:a.currentTime,duration:a.duration,paused:a.paused,ended:a.ended,seeking:a.seeking,readyState:a.readyState,error:a.error?.message,seekable:Array.from({length:a.seekable.length},(_,i)=>[a.seekable.start(i),a.seekable.end(i)]),phase:document.querySelector('#run')?.textContent};}));throw e;}};
 const seekToEnd=async page=>{await page.waitForFunction(()=>{const a=document.querySelector('audio');return Number.isFinite(a.duration)&&a.duration>1&&a.seekable.length&&a.seekable.end(a.seekable.length-1)>=a.duration-1;});await page.evaluate(()=>{const a=document.querySelector('audio');a.currentTime=Math.max(0,a.duration-1);});};
 await Promise.all(rankedPages.map(async ({page,origin})=>{await page.goto(origin+'/battleroyal/online.html');await page.locator('#game').waitFor({state:'visible'});await page.locator('#run').tap();await waitTrack(page,'STREET FLOWER2.mp3');}));
 const rankedPage=rankedPages[0].page,toggleMusic=rankedPage.locator('#game .br-bgm-toggle');
 await toggleMusic.tap();await rankedPage.waitForFunction(()=>document.querySelector('audio').paused&&document.querySelector('#game .br-bgm-toggle').textContent==='BGM OFF');
 assert.equal(await activeTrack(rankedPage),'STREET FLOWER2.mp3');await rankedPage.screenshot({path:out+'/ranked-bgm-off.png'});
 await toggleMusic.tap();await waitTrack(rankedPage,'STREET FLOWER2.mp3');
 for(const file of ["What's right(baby) .mp3","What's Right Where's The Dream (1).mp3"]){
  // Seek to the end of the real MP3; natural ended event must select the next.
  await Promise.all(rankedPages.map(async ({page})=>{await seekToEnd(page);await waitTrack(page,file);}));
 }
 await rankedPage.screenshot({path:out+'/ranked-bgm-third.png'});
 await Promise.all(rankedPages.map(async ({page})=>{await seekToEnd(page);await page.waitForFunction(file=>{const a=document.querySelector('audio');return a.src&&!decodeURIComponent(new URL(a.src).pathname).endsWith('/'+file)&&!a.paused&&a.readyState>=2&&a.currentTime>0;}, "What's Right Where's The Dream (1).mp3",{timeout:20000});}));
 const shuffled=await Promise.all(rankedPages.map(({page})=>activeTrack(page)));assert.ok(shuffled.every(x=>x===shuffled[0]&&!bossTracks.includes(x)));
 for(const P of rankedPages){assert.deepEqual(P.errors,[]);await P.context.close();}
 await good(post('/__public_br_fixture',{name:'BR攻略検証',match:rankedMatch.id}));
 for(const cookie of rankedCookies){await req(cookie,'pvp',{mode:'read'});await req(cookie,'pvp',{mode:'ack',matchId:rankedMatch.id});}
 // Render a mixed draw with the actual served module, CSS and card images.
 const F=await pageFor(e),f=F.page;
 await f.goto(F.origin+'/battleroyal/cards.json');
 await f.setContent('<html><head><link rel="stylesheet" href="'+F.origin+'/battleroyal/deck-view-parts.css"><style>body{margin:0;background:#16181c}#ring{position:relative;width:384px;height:620px}.br-deck-fx-card,.br-deck-fx-flip{animation-play-state:paused!important}</style></head><body><div id="game"><div id="ring"><div class="br-deck-count" style="position:absolute;left:170px;top:530px;width:40px;height:60px"><i data-layer="0" style="display:block;width:40px;height:60px"></i></div><div class="fighter" data-player="me" style="position:absolute;left:265px;top:65px"><div class="art"><img style="width:85px;height:120px" src="'+F.origin+'/battleroyal/cards/machines/knight.webp"></div></div></div></div></body></html>');
 const frame=async (elapsed,single=null)=>f.evaluate(async ({elapsed,single})=>{
   const ring=document.querySelector('#ring'),{showDraw}=await import('/battleroyal/deck-visuals.mjs');
   ring.querySelectorAll('.br-deck-batch-card').forEach(x=>x.remove());
   const img=src=>Object.assign(document.createElement('img'),{src});
   const artNode=({pilot})=>img('/battleroyal/cards/pilots/'+pilot+'.webp'),backNode=()=>img('/battleroyal/card-back.webp');
   showDraw({ring,event:{id:'me',batch:true,cards:single===null?[{card:{key:'sub-3',pilot:'bull-master'},discarded:true,slot:'grave'},{card:{key:'sub-4',pilot:'oath'},discarded:false,slot:'reserve'},{card:{key:'sub-5',pilot:'fan'},discarded:false,slot:'reserve'}]:[single]},artNode,backNode,elapsed,duration:4500});
   await Promise.all([...ring.querySelectorAll('img')].map(x=>x.decode()));await new Promise(requestAnimationFrame);
   return [...ring.querySelectorAll('.br-deck-batch-card')].map(n=>{const r=n.getBoundingClientRect(),c=getComputedStyle(n);return {x:r.x+r.width/2,y:r.y+r.height/2,width:r.width,mask:c.maskPosition,opacity:Number(c.opacity),animation:c.animationName,discard:n.classList.contains('br-deck-batch-discard')};});
 },{elapsed,single});
 const shown=await frame(2700);assert.deepEqual(shown.map(x=>x.discard),[true,false,false]);assert.match(shown[0].animation,/br-deck-batch-dissolve/);assert.equal(shown[1].animation,'br-deck-batch');
 await f.screenshot({path:out+'/06-mixed-draw-dissolve.png'});
 const late=await frame(3870);for(const i of [0]){assert.ok(Math.abs(late[i].x-shown[i].x)<1);assert.ok(Math.abs(late[i].y-shown[i].y)<1);assert.notEqual(late[i].mask,shown[i].mask);}
 for(const i of [1,2]){assert.equal(shown[i].animation,'br-deck-batch');assert.ok(late[i].width<shown[i].width*.7);assert.ok(late[i].y<shown[i].y-20);}
 await f.screenshot({path:out+'/07-mixed-draw-arrival.png'});
 // Current one-card draw: center a single card and retain the original dissolve/arrival branches.
 for(const discard of [false,true]){
  const item={card:{key:'sub-3',pilot:discard?'bull-master':'oath'},discarded:discard,slot:discard?'grave':'reserve'};
  const [shown]=await frame(2000,item);assert.equal(shown.discard,discard);assert.ok(Math.abs(shown.x-192)<3);assert.ok(Math.abs(shown.y-310)<3);
  const [late]=await frame(3870,item);
  if(discard){assert.ok(Math.abs(late.x-shown.x)<1&&Math.abs(late.y-shown.y)<1);assert.notEqual(late.mask,shown.mask);}
  else{assert.ok(late.width<shown.width*.7);assert.ok(late.y<shown.y-20);}
  await f.screenshot({path:out+'/08-single-'+(discard?'discard':'arrival')+'.png'});
 }
 // Verify the actual public rendering modules for both current and saved legacy matches.
 await f.setContent('<html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="'+F.origin+'/battleroyal/preview.css"><link rel="stylesheet" href="'+F.origin+'/battleroyal/deck-editor.css"><link rel="stylesheet" href="'+F.origin+'/battleroyal/deck-view-parts.css"></head><body class="in-battle"><main><section id="game"><div class="topline"><span id="run"></span><span id="clock"></span><button id="pause">中断・保存</button></div><div id="ring"></div><div class="battle-controls"><div id="status"></div><div id="duel"></div><div id="choices"></div><div id="result"></div><div id="audience"></div></div></section></main></body></html>');
 for(const legacy of [false,true]){
  for(const id of ['me','target']){
   await f.evaluate(async ({legacy,id})=>{
    const {createMatch,publicMatch}=await import(legacy?'/battleroyal/play.mjs':'/battleroyal/deck-play.mjs');
    const {createBattleView}=await import('/battleroyal/battle-view.mjs'),{createDeckBattleView}=await import('/battleroyal/deck-battle-view.mjs');
    const cards=await fetch('/battleroyal/cards.json').then(r=>r.json()),index=await fetch('/battleroyal/asset-index.json').then(r=>r.json());
    const names={'騎':'knight','士':'soldier'},artNode=(p,t)=>{const img=document.createElement('img');const key=t==='pilot'?'pilots/'+p.pilot+'.png':'machines/'+names[p.machine]+(p.machine==='騎'&&p.form>1?'-'+p.form:'')+'.png';img.src='/battleroyal/cards/'+index.paths[key];return img;};
    const g=createMatch([{id:'me',machine:'騎',pilot:'bull-master',unlocked:['bull-master']},{id:'target',machine:'騎',pilot:'bull-master',unlocked:['bull-master'],cpu:true},{id:'third',machine:'士',pilot:'jake',cpu:true}],cards,0,()=>.42);
    g.battle.players[id].form=2;const p=publicMatch(g,'me');p.turn='me';p.players[id].form=2;
    p.window={id:123,kind:'transform',target:'target',options:{},submitted:{},transformation:{id,from:1,to:2},deadline:1500};
    const view=(legacy?createBattleView:createDeckBattleView)({playerId:'me',clock:()=>1000,artNode,playerName:who=>who==='target'?'CPU A':who});
    view.render(p,{size:3,wins:0,threePlayerOnly:true});
    for(const anim of document.getAnimations())anim.pause();
    window.transformTest={view,p};
   },{legacy,id});
   const caption=f.locator('.form-showcase:not(.stance-showcase) .form-announcement');
   assert.equal(await caption.count(),1);
   assert.equal(await caption.textContent(),id==='me'?'弐式へ変形！':'CPU A：弐式へ変形！');
   assert.equal(await f.locator('#status').textContent(),'');assert.equal(await f.locator('#clock').textContent(),'');assert.equal(await f.locator('.br-choice-prompt').isVisible(),false);
   await f.waitForFunction(()=>[...document.querySelectorAll('.form-showcase img')].every(i=>i.complete&&i.naturalWidth>0));
   await f.screenshot({path:out+'/09-transform-'+(legacy?'legacy':'deck')+'-'+id+'.png'});
   if(!legacy){await f.evaluate(()=>{const {view,p}=window.transformTest;p.window={id:125,kind:'stance-showcase',target:'target',options:{},submitted:{},showcase:{id:'me',stance:'attack',side:'turn'},deadline:2500};view.render(p,{size:3,wins:0,threePlayerOnly:true});});assert.equal(await f.locator('.stance-showcase .form-announcement').count(),1);assert.equal(await f.locator('.br-choice-prompt').isVisible(),false);assert.equal(await f.locator('#status').isVisible(),false);assert.equal(await f.locator('#result').isVisible(),false);await f.screenshot({path:out+'/09-stance-single-'+id+'.png'});}
   await f.evaluate(()=>{const {view,p}=window.transformTest;p.window={id:124,kind:'target',target:null,options:{target:['target','third']},submitted:{},deadline:6000};view.render(p,{size:3,wins:0,threePlayerOnly:true});view.reset();});
   assert.equal(await f.locator('.br-choice-prompt').isVisible(),true);
   assert.equal(await f.locator('.form-showcase').count(),0);
  }
 }
 // Special skill scenes use real staged card assets and fit the portrait ring.
 for(const width of [320,384,430]){
  await f.setViewportSize({width,height:740});
  for(const skill of ['Zero&Pain','Anastasiz','GodEyez','ZechsFever','Zhift']){
   const frames=await f.evaluate(async skill=>{
    const {createMatch,publicMatch}=await import('/battleroyal/deck-play.mjs');
    const {createDeckBattleView}=await import('/battleroyal/deck-battle-view.mjs');
    const cards=await fetch('/battleroyal/cards.json').then(r=>r.json()),index=await fetch('/battleroyal/asset-index.json').then(r=>r.json());
    const artNode=(p,t)=>Object.assign(document.createElement('img'),{src:'/battleroyal/cards/'+index.paths[t==='pilot'?'pilots/'+p.pilot+(['emperor-master','arkin-master','bull-master'].includes(p.pilot)?'.jpg':'.png'):'machines/knight.png']});
    const ids=['me','target','third'],pilot=({'Zero&Pain':'kul-master',Anastasiz:'emperor-master',GodEyez:'inma',ZechsFever:'arkin-master',Zhift:'bull-master'})[skill],revive=['Zero&Pain','Anastasiz'].includes(skill);
    const g=createMatch(ids.map(id=>({id,machine:'騎',pilot:'jake',cpu:id!=='me'})),cards,0,()=>.42,{opening:true,fastRules:true,survivalRules:true,specialTrial:true});
    g.battle.players.me.hp=650;
    const p=publicMatch(g,'me');p.window={id:500,kind:revive?'special-revive':'god-eyes',target:'target',options:{},submitted:{},selectAt:0,deadline:revive?3000:3500,showcase:{id:'me',pilot,special:skill,hp:skill==='Zero&Pain'?50:650,reason:skill==='Zhift'?'reroll':'fumble',original:[6,2,2],faces:skill==='ZechsFever'?[6,6,6]:skill==='Zhift'?[2]:[1,1,1]}};
    let now=0;const view=createDeckBattleView({playerId:'me',clock:()=>now,artNode}),run={size:3,wins:0,threePlayerOnly:true},frames=[];
    for(const at of revive?[0,1000,1800]:[0,1400,2300,3000]){now=at;view.render(p,run);const scene=document.querySelector('.br-god-eyes');await Promise.all([...scene.querySelectorAll('img')].map(i=>i.decode()));const ring=document.querySelector('#ring').getBoundingClientRect();const inside=[...scene.children].every(e=>{const r=e.getBoundingClientRect();return r.left>=ring.left-2&&r.right<=ring.right+2&&r.top>=ring.top-2&&r.bottom<=ring.bottom+2});frames.push({part:scene.dataset.fxPart,inside,hp:scene.querySelector('.br-special-revive-hp')?.textContent??null});}
    window.specialReview=view;return frames;
   },skill);
   assert.ok(frames.every(x=>x.inside),JSON.stringify({width,skill,frames}));
   assert.deepEqual(frames.map(x=>x.part),['Zero&Pain','Anastasiz'].includes(skill)?['fallen','power','restored']:['line','reveal','rolling','result']);
   if(['Zero&Pain','Anastasiz'].includes(skill))assert.deepEqual(frames.map(x=>x.hp),['HP 0','HP 0','HP 0 → '+(skill==='Zero&Pain'?50:650)]);
   await f.screenshot({path:out+'/special-fx-'+width+'-'+skill.replace('&','-')+'.png'});await f.evaluate(()=>window.specialReview.reset());
  }
 }

 // Opponent-specific glow and final Zero&Pain counter/KO, with the actual served renderer.
 for(const width of [320,384,430]){
  await f.setViewportSize({width,height:740});
  const checks=await f.evaluate(async()=>{
   const {createMatch,publicMatch,advanceMatch,specialPresentationSteps,specialCounterDuration}=await import('/battleroyal/deck-play.mjs');
   const {beginDuel}=await import('/battleroyal/deck-battle.mjs');
   const {createDeckBattleView}=await import('/battleroyal/deck-battle-view.mjs');
   const cards=await fetch('/battleroyal/cards.json').then(r=>r.json()),index=await fetch('/battleroyal/asset-index.json').then(r=>r.json());
   const artNode=(p,t)=>Object.assign(document.createElement('img'),{src:'/battleroyal/cards/'+index.paths[t==='pilot'?'pilots/'+p.pilot+(['emperor-master','arkin-master','bull-master'].includes(p.pilot)?'.jpg':'.png'):'machines/knight.png']});
   const g=createMatch(['me','target','third'].map(id=>({id,machine:'騎',pilot:'jake',cpu:id!=='me'})),cards,0,()=>.42,{opening:true,fastRules:true,survivalRules:true,specialTrial:true,adaptiveBossTrial:true,tacticalBossTrial:true});
   g.battle.ring=['me','target','third'];g.battle.turn='me';g.battle.deckTarget='target';
   for(const id of g.battle.ring){g.battle.players[id].deck.subs=[];g.battle.players[id].deck.activeSubKeys=[];}
   const a=g.battle.players.me,b=g.battle.players.target,c=g.battle.players.third;
   a.special='GodEyez';b.special='Zhift';c.special='ZechsFever';a.hp=100;b.hp=150;c.hp=50;
   let now=0;const view=createDeckBattleView({playerId:'me',clock:()=>now,artNode}),run={size:3,wins:0,threePlayerOnly:true},p=publicMatch(g,'me');
   p.window={id:501,kind:'duel',target:'target',options:{},submitted:{},selectAt:0,deadline:6000};view.render(p,run);
   const glow=Object.fromEntries([...document.querySelectorAll('.fighter .br-special-name')].map(e=>[e.closest('.fighter').dataset.player,[e.dataset.ready,getComputedStyle(e).textShadow!=='none']]));
   a.special='Zero&Pain';a.hp=50;b.special=null;b.hp=50;c.hp=0;g.battle.eliminated=['third'];
   a.deck.main={key:'main',pilot:'kul-master'};a.deck.subs=[{key:'sub-0',pilot:'emperor',deckIndex:0}];a.deck.activeSubKeys=['sub-0'];
   const before=publicMatch(g,'me');g.battle=beginDuel(g.battle,'target',[6,6],[2,3],true,cards);
   const steps=specialPresentationSteps(before,g.battle.events),frames=[];
   g.window={id:++g.sequence,kind:'result',openedAt:0,deadline:0,specialRevives:steps,options:{},fixed:{},updates:{},inputs:{}};
   for(const step of steps){
    if(!advanceMatch(g,g.window.deadline,()=>.42))throw Error('special presentation did not advance');
    const final=publicMatch(g,'me'),ko=step.kind==='special-ko',start=final.window.selectAt;
    if(final.window.kind!==(ko?'special-ko':'special-revive'))throw Error('unexpected window '+final.window.kind);
    if(step.counterOnly&&final.window.deadline-start!==specialCounterDuration(step))throw Error('counter duration mismatch');
    for(const at of ko?[0]:step.counterOnly?[0,1400,2400,3400,4400]:[0,1000,1800]){
     now=start+at;view.render(final,run);const scene=document.querySelector('.br-special-revive');if(scene)await Promise.all([...scene.querySelectorAll('img')].map(i=>i.decode()));
     const ring=document.querySelector('#ring').getBoundingClientRect(),inside=!scene||[...scene.children].every(e=>{const r=e.getBoundingClientRect();return r.left>=ring.left-2&&r.right<=ring.right+2&&r.top>=ring.top-2&&r.bottom<=ring.bottom+2});
     const own=document.querySelector('.fighter[data-player="me"]'),target=document.querySelector('.fighter[data-player="target"]'),ability=document.querySelector('.br-deck-ability-card'),notice=document.querySelector('.br-deck-effect-result');
     if(ability)await Promise.all([...ability.querySelectorAll('img')].map(i=>i.decode()));
     frames.push({text:scene?.querySelector('.br-special-revive-hp')?.textContent??null,inside,ko:target.classList.contains('br-ko-showcase'),targetFace:!target.classList.contains('br-eliminated'),hit:target.classList.contains('impact-hit'),heal:own.classList.contains('impact-heal'),ownHP:own.querySelector('.br-hp-value').textContent,targetHP:target.querySelector('.br-hp-value').textContent,ability:!!ability,notice:notice?.textContent??null,owner:notice?.dataset.noticeOwner??null,covered:!!scene});
    }
   }
   window.counterReview=view;return {glow,frames,winner:g.battle.winner,hp:g.battle.players.me.hp};
  });
  assert.deepEqual(checks.glow,{me:['true',true],target:['false',false],third:['false',false]});
  assert.equal(checks.winner,'me');assert.equal(checks.hp,150);
  assert.ok(checks.frames.every(x=>x.inside),JSON.stringify({width,checks}));
  assert.deepEqual(checks.frames.map(x=>x.text),['HP 0','HP 0','HP 0 → 50',null,null,null,null,null,null]);
  const beats=checks.frames.slice(3,8);
  assert.ok(beats.every(x=>!x.covered&&x.targetFace&&!x.ko));
  assert.deepEqual(beats.map(x=>x.ownHP),['HP 50','HP 50','HP 100','HP 100','HP 150']);
  assert.ok(beats.every(x=>x.targetHP==='HP 0'));
  assert.deepEqual(beats.map(x=>x.notice),['50ダメージ',null,'50回復',null,'50回復']);
  assert.deepEqual(beats.map(x=>x.owner),['target',null,'me',null,'me']);
  assert.deepEqual(beats.map(x=>x.ability),[false,true,false,true,false]);
  assert.equal(beats[0].hit,true);assert.equal(beats[2].heal,true);assert.equal(beats[4].heal,true);
  assert.equal(checks.frames[8].ko,true);assert.equal(checks.frames[8].targetFace,false);
  assert.ok(checks.frames.slice(0,8).every(x=>!x.ko));
  await f.screenshot({path:out+'/special-counter-ko-'+width+'.png'});await f.evaluate(()=>window.counterReview.reset());
 }

 // A non-Kul Zero&Pain holder must not receive phantom healing, and mixed
 // resurrection skills must show in the authoritative event order.
 for(const width of [320,384,430]){
  await f.setViewportSize({width,height:740});
  for(const bothDead of [false,true]){
   const result=await f.evaluate(async bothDead=>{
    const {createMatch,publicMatch,advanceMatch,specialPresentationSteps,specialCounterDuration}=await import('/battleroyal/deck-play.mjs');
    const {beginDuel}=await import('/battleroyal/deck-battle.mjs');
    const {createDeckBattleView}=await import('/battleroyal/deck-battle-view.mjs');
    const cards=await fetch('/battleroyal/cards.json').then(r=>r.json()),index=await fetch('/battleroyal/asset-index.json').then(r=>r.json());
    const artNode=(p,t)=>Object.assign(document.createElement('img'),{src:'/battleroyal/cards/'+index.paths[t==='pilot'?'pilots/'+p.pilot+(['emperor-master','arkin-master','bull-master'].includes(p.pilot)?'.jpg':'.png'):'machines/knight.png']});
    const g=createMatch(['me','target','third'].map(id=>({id,machine:'騎',pilot:'arts',cpu:id!=='me'})),cards,0,()=>.42,{opening:true,fastRules:true,survivalRules:true,specialTrial:true,adaptiveBossTrial:true,tacticalBossTrial:true});
    g.battle.ring=['me','target','third'];g.battle.turn='me';g.battle.deckTarget='target';
    for(const id of g.battle.ring){g.battle.players[id].deck.subs=[];g.battle.players[id].deck.activeSubKeys=[];}
    const a=g.battle.players.me,b=g.battle.players.target;a.special='Zero&Pain';b.special='Anastasiz';a.hp=b.hp=50;b.specialHealed=true;
    const before=publicMatch(g,'me');g.battle=beginDuel(g.battle,'target',[6,6],bothDead?[6,6]:[2,3],true,cards);
    const steps=specialPresentationSteps(before,g.battle.events),frames=[];
    let now=0;const view=createDeckBattleView({playerId:'me',clock:()=>now,artNode}),run={size:3,wins:0,threePlayerOnly:true};
    g.window={id:++g.sequence,kind:'result',openedAt:0,deadline:0,specialRevives:steps,options:{},fixed:{},updates:{},inputs:{}};
    for(const step of steps){
     if(!advanceMatch(g,g.window.deadline,()=>.42))throw Error('mixed revival did not advance');
     const p=publicMatch(g,'me');now=p.window.selectAt+(step.counterOnly?0:1800);view.render(p,run);
     const overlay=document.querySelector('.br-special-revive'),notice=document.querySelector('.br-deck-effect-result');
     if(overlay)await Promise.all([...overlay.querySelectorAll('img')].map(i=>i.decode()));
     frames.push({skill:overlay?.dataset.skill??null,notice:notice?.textContent??null,owner:notice?.dataset.noticeOwner??null,ownHP:document.querySelector('.fighter[data-player="me"] .br-hp-value').textContent,targetHP:document.querySelector('.fighter[data-player="target"] .br-hp-value').textContent,duration:p.window.deadline-p.window.selectAt,ko:!!document.querySelector('.br-ko-showcase')});
    }
    window.mixedReview=view;return {frames,initial:g.battle.players.target.initialHp,hp:g.battle.players.target.hp,own:g.battle.players.me.hp};
   },bothDead);
   assert.deepEqual(result.frames.map(x=>x.skill),bothDead?['Zero&Pain','Anastasiz',null]:['Zero&Pain',null,'Anastasiz']);
   assert.ok(result.frames.every(x=>!x.ko&&x.ownHP==='HP 50'));
   const hit=result.frames[bothDead?2:1];assert.equal(hit.notice,'50ダメージ');assert.equal(hit.owner,'target');assert.equal(hit.duration,1400);
   assert.equal(hit.targetHP,'HP '+(bothDead?result.initial-50:0));
   assert.equal(result.hp,bothDead?result.initial-50:result.initial);assert.equal(result.own,50);
   await f.screenshot({path:out+'/special-mixed-'+width+'-'+(bothDead?'simultaneous':'chained')+'.png'});await f.evaluate(()=>window.mixedReview.reset());
  }
 }
 // Oath: actual engine events and served renderer, every portrait seat.
 for(const width of [320,384,430]){
  await f.setViewportSize({width,height:740});
  for(const owner of ['me','target','third']){
   const state=await f.evaluate(async owner=>{
    const {createMatch,publicMatch,effectPlan,normalPresentationMs,PILOT_EFFECT_MS,RAW_DICE_MS}=await import('/battleroyal/deck-play.mjs');
    const {beginDuel}=await import('/battleroyal/deck-battle.mjs');
    const {createDeckBattleView}=await import('/battleroyal/deck-battle-view.mjs');
    const cards=await fetch('/battleroyal/cards.json').then(r=>r.json()),index=await fetch('/battleroyal/asset-index.json').then(r=>r.json());
    const artNode=(p,t)=>Object.assign(document.createElement('img'),{src:'/battleroyal/cards/'+index.paths[t==='pilot'?'pilots/'+p.pilot+'.png':'machines/soldier.png']});
    const ids=['me','target','third'],other=ids.find(id=>id!==owner);
    const g=createMatch(ids.map(id=>({id,machine:'士',pilot:id===owner?'oath':'bull',cpu:id!=='me'})),cards,0,()=>.42,{opening:true,fastRules:true,survivalRules:true});
    g.battle.ring=ids;g.battle.turn=owner;for(const id of ids){g.battle.players[id].deck.subs=[];}g.battle.players[owner].hp=400;
    const before=publicMatch(g,'me');
    g.battle=beginDuel(g.battle,other,[6,6],[2],true,cards);
    const events=g.battle.events,normalMs=normalPresentationMs(events),impactMs=1500,frames=effectPlan(events).normal;
    const prevention=frames.findIndex(x=>x.call?.preventedSelfDamage),healing=frames.findIndex(x=>x.call?.pilot==='oath'&&x.changes.some(e=>e.kind==='heal'));
    if(prevention<0||healing<0)throw Error('missing actual Oath effect events '+JSON.stringify(events));
    const p=publicMatch(g,'me');p.window={id:200,kind:'result',target:other,options:{},submitted:{},before,deadline:normalMs+impactMs,normalMs,impactMs,postMs:0,pilotEffectMs:PILOT_EFFECT_MS,pilotShowcase:true,effectSequence:2};
    let now=RAW_DICE_MS+prevention*PILOT_EFFECT_MS+500;
    const view=createDeckBattleView({playerId:'me',clock:()=>now,artNode,playerName:id=>id}),run={size:3,wins:0,threePlayerOnly:true};
    view.render(p,run);
    const card=!!document.querySelector('.br-deck-ability-card'),early=!!document.querySelector('.br-deck-effect-result');
    if(document.querySelector('.br-dice-you')||getComputedStyle(document.querySelector('#status')).visibility!=='hidden'||getComputedStyle(document.querySelector('.br-choice-prompt')).visibility!=='hidden'||[...document.querySelectorAll('#duel .br-dice-name,#duel .br-dice-call')].some(e=>getComputedStyle(e).visibility!=='hidden')||document.querySelector('.br-focus-ability-caption,.br-focus-caption,.br-focus-formula'))throw Error('duplicated or added ability notices');
    now=RAW_DICE_MS+prevention*PILOT_EFFECT_MS+1500;view.render(p,run);
    await Promise.all([...document.querySelectorAll('#ring img')].map(img=>img.decode()));
    if(document.querySelector('.br-focus-caption,.br-focus-formula,.br-focus-ability-caption'))throw Error('unrequested effect captions');
    const label=document.querySelector('.br-deck-effect-result'),rect=label?.getBoundingClientRect();
    const avoid={text:label?.textContent,tone:label?.dataset.tone,inside:!!rect&&rect.left>=0&&rect.right<=innerWidth&&rect.top>=0&&rect.bottom<=innerHeight,cardGone:!document.querySelector('.br-deck-ability-card'),hp:document.querySelector('.fighter[data-player="'+owner+'"] .br-hp-value')?.textContent};
    window.oathReview={view,p,run,heal:()=>{now=RAW_DICE_MS+healing*PILOT_EFFECT_MS+1500;view.render(p,run);const label=document.querySelector('.br-deck-effect-result');return {text:label?.textContent,tone:label?.dataset.tone,hp:document.querySelector('.fighter[data-player="'+owner+'"] .br-hp-value')?.textContent};}};
    return {card,early,avoid};
   },owner);
   assert.equal(state.card,true);assert.equal(state.early,false);assert.deepEqual(state.avoid,{text:'自滅回避！',tone:'special',inside:true,cardGone:true,hp:'HP 400'},JSON.stringify({width,owner,state}));
   await f.screenshot({path:out+'/16-oath-avoid-'+width+'-'+owner+'.png'});
   const heal=await f.evaluate(()=>window.oathReview.heal());assert.deepEqual(heal,{text:'100回復',tone:'heal',hp:'HP 500'});
   await f.screenshot({path:out+'/17-oath-heal-'+width+'-'+owner+'.png'});
   await f.evaluate(()=>window.oathReview.view.reset());
  }
 }
 // Self damage: real engine events, separate notice and damage, all portrait seats.
 for(const width of [320,384,430]){
  await f.setViewportSize({width,height:740});
  for(const owner of ['me','target','third']){
   const state=await f.evaluate(async owner=>{
    const {createMatch,publicMatch,effectPlan,normalPresentationMs,PILOT_EFFECT_MS,RAW_DICE_MS}=await import('/battleroyal/deck-play.mjs');
    const {beginDuel}=await import('/battleroyal/deck-battle.mjs');
    const {createDeckBattleView}=await import('/battleroyal/deck-battle-view.mjs');
    const cards=await fetch('/battleroyal/cards.json').then(r=>r.json()),index=await fetch('/battleroyal/asset-index.json').then(r=>r.json());
    const artNode=(p,t)=>Object.assign(document.createElement('img'),{src:'/battleroyal/cards/'+index.paths[t==='pilot'?'pilots/'+p.pilot+'.png':'machines/soldier.png']});
    const ids=['me','target','third'],other=ids.find(id=>id!==owner);
    const g=createMatch(ids.map(id=>({id,machine:'士',pilot:'bull',cpu:id!=='me'})),cards,0,()=>.42,{opening:true,fastRules:true,survivalRules:true});
    g.battle.ring=ids;g.battle.turn=owner;for(const id of ids)g.battle.players[id].deck.subs=[];
    const before=publicMatch(g,'me');g.battle=beginDuel(g.battle,other,[6,6,6],[2],true,cards);
    const events=g.battle.events,normalMs=normalPresentationMs(events,PILOT_EFFECT_MS,true),impactMs=1500,frames=effectPlan(events,true).normal;
    const i=frames.findIndex(x=>x.selfNotices?.some(e=>e.id===owner));if(i<0)throw Error('missing self damage frame');
    const amount=frames[i+1].changes[0].amount,p=publicMatch(g,'me');p.window={id:203,kind:'result',target:other,options:{},submitted:{},before,deadline:normalMs+impactMs,normalMs,impactMs,postMs:0,pilotEffectMs:PILOT_EFFECT_MS,pilotShowcase:true,effectSequence:2,selfDamageSequence:true};
    let now=RAW_DICE_MS+i*PILOT_EFFECT_MS+500;
    const view=createDeckBattleView({playerId:'me',clock:()=>now,artNode,playerName:id=>id}),run={size:3,wins:0,threePlayerOnly:true};
    const read=()=>{const label=document.querySelector('.br-deck-effect-result'),r=label?.getBoundingClientRect();return {count:document.querySelectorAll('.br-deck-effect-result').length,text:label?.textContent,tone:label?.dataset.tone,inside:!!r&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight,hp:document.querySelector('.fighter[data-player="'+owner+'"] .br-hp-value')?.textContent};};
    view.render(p,run);await Promise.all([...document.querySelectorAll('#ring img')].map(img=>img.decode()));
    const notice=read();window.selfReview={view,damage:()=>{now=RAW_DICE_MS+(i+1)*PILOT_EFFECT_MS+500;view.render(p,run);return read();}};
    return {notice,amount};
   },owner);
   assert.equal(state.amount,100);assert.deepEqual(state.notice,{count:1,text:'自滅！！',tone:'damage',inside:true,hp:'HP 450'});
   await f.screenshot({path:out+'/self-notice-'+width+'-'+owner+'.png'});
   const damage=await f.evaluate(()=>window.selfReview.damage());
   assert.deepEqual(damage,{count:1,text:'100ダメージ',tone:'damage',inside:true,hp:'HP 350'});
   await f.screenshot({path:out+'/self-damage-'+width+'-'+owner+'.png'});
   await f.evaluate(()=>window.selfReview.view.reset());
  }
 }
 // Confirmed standby: one fixed main and two animated sub cards, visible on all portrait widths.
 for(const width of [320,384,430]){
  await f.setViewportSize({width,height:740});
  for(const owner of ['me','target','third']){
   const state=await f.evaluate(async owner=>{
    const {createMatch,publicMatch,advanceMatch,choose}=await import('/battleroyal/deck-play.mjs');
    const {createDeckBattleView}=await import('/battleroyal/deck-battle-view.mjs');
    const cards=await fetch('/battleroyal/cards.json').then(r=>r.json()),index=await fetch('/battleroyal/asset-index.json').then(r=>r.json());
    const artNode=(p,t)=>Object.assign(document.createElement('img'),{src:'/battleroyal/cards/'+index.paths[t==='pilot'?'pilots/'+p.pilot+'.png':'machines/soldier.png']});
    const ids=['me','target','third'],other=ids.find(id=>id!==owner);
    const g=createMatch(ids.map(id=>({id,machine:'士',pilot:'bull',cpu:id!=='me'})),cards,0,()=>.42,{opening:true,fastRules:true,survivalRules:true});
    g.battle.ring=ids;g.battle.turn=owner;g.target=other;g.battle.turnDrawn=true;g.battle.deckTarget=other;g.battle.attackTarget={kind:'machine'};
    for(const id of [owner,other]){const p=g.battle.players[id];p.stance='attack';p.stanceDeclared=true;p.deck.subs=[{key:'s1',pilot:'gil'},{key:'s2',pilot:'oath'},{key:'s3',pilot:'shield'}];delete p.deck.activeSubKeys;}
    g.window={kind:'stance-showcase',deadline:1,showcase:{side:'target'}};advanceMatch(g,1,()=>0);if(owner==='me')choose(g,'me',g.window.id,'subs',['s1','s3'],g.window.openedAt);advanceMatch(g,g.window.deadline,()=>0);
    const p=publicMatch(g,'me');let now=g.window.openedAt+500;const view=createDeckBattleView({playerId:'me',clock:()=>now,artNode,playerName:id=>id==='me'?(owner==='me'?'Zar1':'皇月鋼王騎帝戦士'):id==='target'?'CPU1':'CPU2'}),run={size:3,wins:0,threePlayerOnly:true};
    view.render(p,run);const panel=document.querySelector('.br-standby-reveal'),imgs=[...panel.querySelectorAll('.br-standby-picked')],main=panel.querySelector('.br-standby-main img');await Promise.all([main,...imgs].map(img=>img.decode()));
    const boxes=imgs.map(img=>img.getBoundingClientRect()),ring=document.querySelector('#ring').getBoundingClientRect(),rect=panel.getBoundingClientRect();
    const tilt=imgs.map(img=>img.getAnimations()[0]);for(const an of tilt){an.pause();an.currentTime=540-500;}const left=imgs.map(img=>new DOMMatrix(getComputedStyle(img).transform).m13);for(const an of tilt)an.currentTime=1620-500;const right=imgs.map(img=>new DOMMatrix(getComputedStyle(img).transform).m13);for(const an of tilt)an.currentTime=0;const names=[...document.querySelectorAll('#ring .fighter-profile-name')];const mainRect=main.getBoundingClientRect(),mainWidth=main.offsetWidth,subWidth=imgs[0].offsetWidth;const info={mainKey:main.dataset.cardKey,mainFixed:main.getAnimations().length===0&&getComputedStyle(main).transform==='none',mainHalf:Math.abs(mainWidth/subWidth-.5)<.04,mainLeft:mainRect.right<=boxes[0].left,mainLoaded:main.naturalWidth>0,cardCount:panel.querySelectorAll('img').length,prompt:document.querySelector('.br-choice-prompt strong').textContent,promptVisible:getComputedStyle(document.querySelector('.br-choice-prompt')).visibility==='visible',statusVisible:getComputedStyle(document.querySelector('#status')).visibility==='visible',title:panel.querySelector('strong').textContent,tilt:left.every((v,i)=>v*right[i]<0),names:names.map(n=>n.textContent),namesFit:names.every(n=>n.scrollWidth<=n.clientWidth+1),owner:panel.dataset.owner,keys:imgs.map(img=>img.dataset.cardKey),expected:p.window.showcase.cards.map(c=>c.key),loaded:imgs.every(img=>img.naturalWidth>0),inside:rect.left>=ring.left&&rect.right<=ring.right&&rect.top>=ring.top&&rect.bottom<=ring.bottom&&rect.left>=0&&rect.right<=innerWidth&&rect.top>=0&&rect.bottom<=innerHeight,sideBySide:boxes[0].right<=boxes[1].left,options:Object.keys(p.window.options).length};
    window.standbyReview={view,mainState:spent=>{const snap=structuredClone(p);snap.window.id+=100+(spent?1:2);snap.players[owner].spUsed=spent;if(!spent)snap.players[owner].deck.main=null;view.render(snap,run);const slot=document.querySelector('.br-standby-main'),img=slot.querySelector('img');return {cards:document.querySelectorAll('.br-standby-picked').length,main:!!img,back:!!img&&img.src.includes('card-back'),fixed:!img||img.getAnimations().length===0};},next:()=>{advanceMatch(g,g.window.deadline,()=>0);now=g.window.openedAt;view.render(publicMatch(g,'me'),run);return {panel:!!document.querySelector('.br-standby-reveal'),kind:g.window.kind};}};
    return info;
   },owner);
   assert.deepEqual(state,{mainKey:'main',mainFixed:true,mainHalf:true,mainLeft:true,mainLoaded:true,cardCount:3,promptVisible:false,statusVisible:false,prompt:owner==='me'?'Zar1 PICK':owner==='target'?'CPU1 PICK':'CPU2 PICK',title:owner==='me'?'Zar1 PICK':owner==='target'?'CPU1 PICK':'CPU2 PICK',tilt:true,names:[owner==='me'?'Zar1':'皇月鋼王騎帝戦士','CPU1','CPU2'],namesFit:true,owner,keys:state.expected,expected:state.expected,loaded:true,inside:true,sideBySide:true,options:0});assert.equal(state.keys.length,2);
   await f.screenshot({path:out+'/standby-reveal-'+width+'-'+owner+'.png'});
   if(width===384&&owner==='me'){assert.deepEqual(await f.evaluate(()=>window.standbyReview.mainState(true)),{cards:2,main:true,back:true,fixed:true});assert.deepEqual(await f.evaluate(()=>window.standbyReview.mainState(false)),{cards:2,main:false,back:false,fixed:true});}
   assert.deepEqual(await f.evaluate(()=>window.standbyReview.next()),{panel:false,kind:'standby-target'});
   await f.evaluate(()=>window.standbyReview.view.reset());
  }
 }
 // Actual card art: compare with the previous full fan, including its raised sub tips.
 for(const width of [320,384,430]){
  await f.setViewportSize({width,height:740});
  const result=await f.evaluate(async()=>{
   const {renderPilotStack}=await import('/battleroyal/deck-view-parts.mjs'),index=await fetch('/battleroyal/asset-index.json').then(r=>r.json());
   const artNode=({pilot})=>Object.assign(document.createElement('img'),{src:'/battleroyal/cards/'+index.paths['pilots/'+pilot+'.png']});
   const ring=document.querySelector('#ring');ring.replaceChildren();ring.dataset.size='3';
   const seat=document.createElement('div');seat.className='fighter';seat.style.cssText='grid-column:1/span 2;grid-row:2';
   const art=document.createElement('div');art.className='art';const machine=Object.assign(document.createElement('img'),{src:'/battleroyal/cards/'+index.paths['machines/knight.png']});art.append(machine);
   const player={deck:{main:{key:'main',pilot:'bull'},subs:[{key:'sub-1',pilot:'fan'},{key:'sub-2',pilot:'jake'}]}};
   const stack=renderPilotStack(player,{artNode,backNode:()=>artNode({pilot:'bull'})});art.append(stack);seat.append(art);ring.append(seat);
   await Promise.all([...art.querySelectorAll('img')].map(img=>img.decode()));
   const cards=[...stack.querySelectorAll('.br-deck-stack-card')];
   const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,w:r.width,h:r.height,transform:getComputedStyle(e).transform};};
   const after=cards.map(rect),machineAfter=rect(machine),slots=cards.map(c=>c.dataset.slot);
   const main=after[slots.indexOf('main')],m=machineAfter;
   const machineBase=m.y+Math.min(m.h,m.w*machine.naturalHeight/machine.naturalWidth)/2;
   const mainBase=main.y+Math.min(main.h,main.w*1536/1086)/2;
   stack.style.setProperty('--fan-width','min(56cqw,44cqh)');stack.style.setProperty('--fan-height','min(65cqh,80cqw)');
   for(const c of cards){const slot=c.dataset.slot;c.style.top=slot==='main'?'62%':'calc(39% - min(8px,6cqh))';c.style.left=slot==='main'?'50%':slot==='1'?'30%':'70%';}
   const before=cards.map(rect),machineBefore=rect(machine);
   stack.style.removeProperty('--fan-width');stack.style.removeProperty('--fan-height');
   for(const c of cards){c.style.removeProperty('top');c.style.removeProperty('left');}
   return {before,after,machineBefore,machineAfter,slots,machineBase,mainBase};
  });
  assert.deepEqual(result.machineBefore,result.machineAfter);
  for(const [i,a] of result.after.entries()){
   const b=result.before[i];
   const main=result.slots[i]==='main';
   assert.ok(Math.abs(a.w/b.w-1.05)<.003&&Math.abs(a.h/b.h-1.05)<.003&&a.transform===b.transform,JSON.stringify({width,a,b}));
   if(main){
    assert.ok(Math.abs(a.x-b.x)<.15);
    const delta=result.mainBase-result.machineBase;
    console.log('Pilot bottom offset',width,delta);
    assert.ok(delta>=-.2&&delta<=a.w*.15,JSON.stringify({width,delta}));
   }else assert.ok(Math.abs((a.y-a.h/2)-(b.y-b.h/2))<.15,JSON.stringify({width,a,b}));
  }
  await f.screenshot({path:out+'/10-pilot-size-'+width+'.png'});
 }
 // New SP turn counters use the actual main-card art and never rotate the machine or sub pilots.
 for(const width of [320,384,430]){
  await f.setViewportSize({width,height:740});
  for(const count of [0,1,2,3]){
   const rendered=await f.evaluate(async count=>{
    const {renderPilotStack}=await import('/battleroyal/deck-view-parts.mjs'),index=await fetch('/battleroyal/asset-index.json').then(r=>r.json());
    const artNode=({pilot})=>Object.assign(document.createElement('img'),{src:'/battleroyal/cards/'+index.paths['pilots/'+pilot+'.png']});
    const backNode=()=>Object.assign(document.createElement('img'),{src:'/battleroyal/card-back.webp'});
    const ring=document.querySelector('#ring');ring.replaceChildren();ring.dataset.size='3';
    const seat=document.createElement('div');seat.className='fighter';seat.style.cssText='grid-column:1/span 2;grid-row:2';
    const art=document.createElement('div');art.className='art';const machine=Object.assign(document.createElement('img'),{src:'/battleroyal/cards/'+index.paths['machines/knight.png']});art.append(machine);
    const player={spTurns:count,spUsed:count===3,spPermanent:true,deck:{main:{key:'main',pilot:'bull'},subs:[{key:'sub-1',pilot:'fan'},{key:'sub-2',pilot:'jake'}]}};
    const stack=renderPilotStack(player,{artNode,backNode});art.append(stack);seat.append(art);ring.append(seat);await Promise.all([...art.querySelectorAll('img')].map(x=>x.decode()));
    const main=stack.querySelector('[data-slot="main"]'),img=main.querySelector('img'),bounds=img.getBoundingClientRect();
    return {rotate:getComputedStyle(img).rotate,spent:main.dataset.spSpent??null,back:img.src.endsWith('/card-back.webp'),subs:[...stack.querySelectorAll('[data-slot="1"] img,[data-slot="2"] img')].map(x=>getComputedStyle(x).rotate),machine:getComputedStyle(machine).rotate,inside:bounds.left>=0&&bounds.right<=innerWidth};
   },count);
   assert.equal(rendered.rotate,count===1?'90deg':count===2?'180deg':'none');assert.equal(rendered.spent,count===3?'true':null);assert.equal(rendered.back,count===3);assert.deepEqual(rendered.subs,['none','none']);assert.equal(rendered.machine,'none');assert.ok(rendered.inside);
   await f.screenshot({path:out+'/11-sp-turn-'+width+'-'+count+'.png'});
  }
 }
 // Compare the actual rendered pilot marks, not just the card boxes. Use the
 // same art, game phase, machine, deck and screen size before and after.
 for(const [width,height] of [[320,640],[384,740],[430,850]]){
  await f.setViewportSize({width,height});
  const data=await f.evaluate(async()=>{
   const {createMatch,publicMatch}=await import('/battleroyal/deck-play.mjs');
   const {createDeckBattleView}=await import('/battleroyal/deck-battle-view.mjs');
   const cards=await fetch('/battleroyal/cards.json').then(r=>r.json()),index=await fetch('/battleroyal/asset-index.json').then(r=>r.json());
   localStorage.removeItem('zaamd-web.br.ability-marks.v1');
   const {markPlacement,PILOT_MARKS}=await import('/battleroyal/pilot-marks.mjs');
   const artNode=(p,t)=>Object.assign(document.createElement('img'),{src:'/battleroyal/cards/'+index.paths[t==='pilot'?'pilots/'+p.pilot+'.png':'machines/knight.png']});
   const ids=['me','target','third'],g=createMatch(ids.map(id=>({id,machine:'騎',pilot:'bull',cpu:id!=='me'})),cards,0,()=>.42,{opening:true,fastRules:true,survivalRules:true});
   g.battle.ring=ids;g.battle.turn='me';
   const p=publicMatch(g,'me');p.window={id:301,kind:'duel',target:'target',options:{},submitted:{},deadline:6000};
   for(const id of ids){const q=p.players[id];q.deck.subs=[{key:'sub1',pilot:'kul-master'},{key:'sub2',pilot:'fan'}];q.deck.activeSubKeys=['sub1','sub2'];}
   p.players.target.stance='defense';
   const view=createDeckBattleView({playerId:'me',clock:()=>1000,artNode}),run={size:3,wins:0,threePlayerOnly:true};view.render(p,run);
   const images=[...document.querySelectorAll('#ring .br-deck-stack-card img')];if(images.length!==9)throw Error('expected nine pilot faces: '+images.length);
   // The production mark observer replaces the original src after load. Wait
   // for the final composite before decoding; decoding the original can reject
   // when the observer switches src during the pending decode.
   const ready=x=>x.dataset.brAbilityPilot&&x.src.startsWith('data:image/')&&x.currentSrc===x.src&&x.complete&&x.naturalWidth>0;
   for(let i=0;i<240&&!images.every(ready);i++)await new Promise(requestAnimationFrame);
   if(!images.every(ready))throw Error('missing composited pilot marks '+JSON.stringify(images.map(x=>({src:x.dataset.brAbilityOriginal??x.src.slice(0,180),pilot:x.dataset.brAbilityPilot,complete:x.complete,width:x.naturalWidth}))));
   await Promise.all(images.map(x=>x.decode()));
   // Actual painted object-fit rectangle, transformed about its center.
   function geometry(img){
    const tile=img.parentElement,r=tile.getBoundingClientRect(),s=getComputedStyle(tile),w=img.clientWidth,h=img.clientHeight,scale=Math.min(w/img.naturalWidth,h/img.naturalHeight),iw=img.naturalWidth*scale,ih=img.naturalHeight*scale,mat=new DOMMatrix(s.transform==='none'?undefined:s.transform);
    const cx=r.left+r.width/2,cy=r.top+r.height/2;
    return {img,cx,cy,iw,ih,scale,mat,z:Number(s.zIndex)||0,slot:tile.dataset.slot,
     project(x,y){const q=mat.transformPoint(new DOMPoint(x-iw/2,y-ih/2));return {x:cx+q.x,y:cy+q.y};},
     contains(x,y){const q=mat.inverse().transformPoint(new DOMPoint(x-cx,y-cy));return Math.abs(q.x)<iw/2&&Math.abs(q.y)<ih/2;}};
   }
   const measure=()=>[...document.querySelectorAll('#ring .fighter')].map(seat=>{
    const gs=[...seat.querySelectorAll('.br-deck-stack-card img')].map(geometry),clip=seat.getBoundingClientRect(),machine=seat.querySelector('.art>img:first-child').getBoundingClientRect();
    return {id:seat.dataset.player,machine:{x:machine.x,y:machine.y,w:machine.width,h:machine.height},cards:gs.map(g=>({slot:g.slot,x:g.cx,y:g.cy,w:g.iw,h:g.ih})),marks:gs.filter(g=>g.slot!=='main').flatMap(g=>{
     const count=PILOT_MARKS[g.img.dataset.brAbilityPilot].length,mark=markPlacement(g.img.naturalWidth,g.img.naturalHeight,count);
     return Array.from({length:count},(_,i)=>{
      let visible=0,center=false;for(const x of [.08,.29,.5,.71,.92])for(const y of [.08,.29,.5,.71,.92]){
       const p=g.project((mark.left+i*(mark.size+mark.gap)+mark.size*x)*g.scale,(mark.top+mark.size*y)*g.scale);
       const ok=p.x>=clip.left&&p.x<=clip.right&&p.y>=clip.top&&p.y<=clip.bottom&&p.x>=0&&p.x<=innerWidth&&!gs.some(h=>h.z>g.z&&h.contains(p.x,p.y));if(ok)visible++;if(x===.5&&y===.5)center=ok;
      }
      return {slot:g.slot,i,visible,center};
     });
    })};
   });
   const rear=[...document.querySelectorAll('#ring .br-deck-stack-card:is([data-slot="1"],[data-slot="2"])')];
   const after=measure();for(const t of rear)t.style.top='39%';const before=measure();for(const t of rear)t.style.removeProperty('top');
   window.markReview={view,before:()=>{for(const t of rear)t.style.top='39%'},after:()=>{for(const t of rear)t.style.removeProperty('top')}};
   return {before,after};
  });
  await f.evaluate(()=>window.markReview.before());await f.screenshot({path:out+'/18-marks-before-'+width+'.png'});
  await f.evaluate(()=>window.markReview.after());await f.screenshot({path:out+'/19-marks-after-'+width+'.png'});
  for(let i=0;i<data.after.length;i++){
   const a=data.after[i],b=data.before[i];
   assert.deepEqual(a.machine,b.machine);assert.deepEqual(a.cards.find(x=>x.slot==='main'),b.cards.find(x=>x.slot==='main'));
   for(const [j,m] of a.marks.entries()){assert.ok(m.center&&m.visible>=23&&m.visible>=b.marks[j].visible,JSON.stringify({width,height,seat:a.id,before:b.marks,after:a.marks}));}
  }
  await f.evaluate(()=>window.markReview.view.reset());
 }
 // RULE return control remains reachable throughout the long portrait document.
 const R=await pageFor(a),rp=R.page;
 for(const width of [320,384,430]){
  await rp.setViewportSize({width,height:740});await rp.goto(R.origin+'/battleroyal/deck-rules.html');
  await rp.waitForFunction(()=>document.querySelectorAll('#pilotRules img').length>0&&[...document.querySelectorAll('[data-rule-asset]')].every(i=>i.complete&&i.naturalWidth>0));
  const back=rp.locator('#ruleBack');
  assert.equal(await back.textContent(),'戻る');
  assert.equal(await rp.locator('main>p a[href="./online.html"]').count(),1);
  for(const position of [0,.5,1]){
   await rp.evaluate(f=>window.scrollTo(0,(document.documentElement.scrollHeight-innerHeight)*f),position);
   const box=await back.boundingBox();assert.ok(box&&box.y>=0&&box.y<=8&&box.x+box.width<=width&&box.height>=44);
   assert.equal(await back.evaluate(e=>document.elementFromPoint(e.getBoundingClientRect().x+e.clientWidth/2,e.getBoundingClientRect().y+e.clientHeight/2)?.closest('#ruleBack')===e),true);
   if(position===.5)await rp.screenshot({path:out+'/12-rule-back-'+width+'.png'});
  }
  await back.tap();await rp.waitForURL('**/battleroyal/online.html');
  await rp.goBack();await rp.waitForURL('**/battleroyal/deck-rules.html');
 }
 const analyticsSnapshot=async()=> (await good(post('/__public_br_fixture',{analytics:true}))).body;
 const first=await analyticsSnapshot();
 const count=(data,kind,page)=>data.days.reduce((n,r)=>n+(r[kind]?.pages?.[page]??0),0);
 const guestR=await pageFor(guestCookie),gp=guestR.page;
 for(const [page,file] of [['brRules','deck-rules.html'],['brGuide','deck-practice.html'],['fumblez','online.html']]){
  const viewed=gp.waitForResponse(r=>r.url()===guestR.origin+'/battleroyal-api'&&r.request().postDataJSON()?.action==='view'&&r.request().postDataJSON()?.input.page===page);
  await gp.goto(guestR.origin+'/battleroyal/'+file);assert.equal((await viewed).status(),200);
 }
 const after=await analyticsSnapshot();
 for(const page of ['brRules','brGuide','fumblez'])assert.equal(count(after.data,'guest',page)-count(first.data,'guest',page),1,page);
 assert.ok(after.data.days.some(r=>r.guest?.brStarts?.cpu>=1&&r.member?.brStarts?.pvp>=3));
 assert.match(after.html,/FUMBLEZ BattleRoyal/);
 assert.match(after.html,/初回案内・FUMBLEZ導線/);
 // Verify real public menu and actual Worker home events without modifying game UI.
 const journeyCount=(data,kind,event)=>data.days.reduce((n,r)=>n+(r[kind]?.journey?.[event]??0),0);
 const beforeJourney=await analyticsSnapshot();
 assert.equal((await post('/battleroyal-api',{action:'journey',input:{event:'not-allowed'}},guestCookie)).status,400);
 assert.equal((await post('/battleroyal-api',{action:'journey',input:{event:'homePlay'}})).status,401);
 const clicked=gp.waitForRequest(r=>r.url()===guestR.origin+'/battleroyal-api'&&r.postDataJSON()?.action==='journey'&&r.postDataJSON()?.input.event==='menuGuide');
 await gp.locator('#openGuide').tap();await clicked;
 await gp.waitForURL('**/battleroyal/deck-practice.html');
 let menuMeasured=await analyticsSnapshot();
 for(let i=0;i<40&&journeyCount(menuMeasured.data,'guest','menuGuide')===journeyCount(beforeJourney.data,'guest','menuGuide');i++){await pause(250);menuMeasured=await analyticsSnapshot();}
 assert.equal(journeyCount(menuMeasured.data,'guest','menuGuide')-journeyCount(beforeJourney.data,'guest','menuGuide'),1);
 // Load the actual Worker home, including its external asset base and CSP.
 const opened=gp.waitForResponse(r=>r.url()===guestR.origin+'/battleroyal-api'&&r.request().postDataJSON()?.action==='journey'&&r.request().postDataJSON()?.input.event==='characterOpen');
 await gp.goto(guestR.origin+'/rear-home');
 assert.equal(await gp.evaluate(()=>document.baseURI),'https://dreixbefehl-collab.github.io/Zaamd-Web/');
 // Fresh visitors can use the real PLAY link without dismissing any introduction.
 await gp.locator('#battleRoyalEntrance').waitFor();assert.equal(await gp.locator('#characterGuide[open],#christmasNotice[open]').count(),0);
 await gp.locator('#battleRoyalEntrance').tap({trial:true});await gp.locator('#characterGuideOpen').tap();
 await gp.locator('#characterGuide[open]').waitFor();assert.equal((await opened).status(),200);
 const skipped=gp.waitForResponse(r=>r.url()===guestR.origin+'/battleroyal-api'&&r.request().postDataJSON()?.input.event==='characterSkip');
 await gp.locator('#characterGuideClose').tap();assert.equal((await skipped).status(),200);
 // Repeated click event in this same page must not increment the counter.
 await gp.locator('#characterGuideClose').dispatchEvent('click');
 assert.equal(await gp.locator('#christmasNotice[open]').count(),0);await gp.screenshot({path:out+'/15-free-home.png'});
 // The old document may detach before Chromium delivers its keepalive response.
 // Require the actual request and persisted increment, not a response event on a detached page.
 const tapped=gp.waitForRequest(r=>r.url()===guestR.origin+'/battleroyal-api'&&r.postDataJSON()?.action==='journey'&&r.postDataJSON()?.input.event==='homePlay');
 await gp.locator('#battleRoyalEntrance').tap();await tapped;
 await gp.waitForURL('**/battleroyal/online.html');
 let measured=await analyticsSnapshot();
 for(let i=0;i<40&&journeyCount(measured.data,'guest','homePlay')===journeyCount(beforeJourney.data,'guest','homePlay');i++){await pause(250);measured=await analyticsSnapshot();}
 for(const event of ['menuGuide','characterOpen','characterSkip','homePlay'])assert.equal(journeyCount(measured.data,'guest',event)-journeyCount(beforeJourney.data,'guest',event),1,event);
 assert.match(measured.html,/トップ Fumblez PLAY/);
 await gp.locator('#start').waitFor({state:'visible'});
 await gp.waitForFunction(()=>!document.querySelector('#start').disabled);
 const progressTotal=(d,k)=>d.progressDays.reduce((n,r)=>n+(r.guest?.[k]??0),0);
 for(let i=0;i<40&&progressTotal(measured.data,'menuReady')===0;i++){await pause(250);measured=await analyticsSnapshot();}
 assert.ok(progressTotal(measured.data,'menuReady')>0);
 await gp.bringToFront();
 const deckDialog=gp.locator('.br-deck-editor');
 await gp.locator('#deckEdit').tap();
 await deckDialog.waitFor({state:'visible',timeout:5000});
 for(let i=0;i<40;i++){measured=await analyticsSnapshot();if(progressTotal(measured.data,'deck')>0)break;await pause(250);}
 assert.ok(progressTotal(measured.data,'deck')>0,'opened deck must be recorded; visibility='+await gp.evaluate(()=>document.visibilityState)+' errors='+guestR.errors.join(';'));
 await gp.locator('.br-deck-editor').getByRole('button',{name:'閉じる',exact:true}).tap();
 assert.match(measured.html,/日別の導線・プレイ開始/);

 await gp.setContent(measured.html);await gp.screenshot({path:out+'/14-br-journey.png',fullPage:true});
 // Both fold controls must remain tappable from deep inside the daily table.
 for(const width of [320,384]){
  await gp.setViewportSize({width,height:740});
  await gp.setContent(measured.html);
  const outer=gp.locator('details.daily').first(),outerSummary=outer.locator(':scope > summary'),inner=outer.locator('details.daily-date').first(),innerSummary=inner.locator(':scope > summary');
  assert.equal(await outer.evaluate(e=>e.open),false);
  await outerSummary.tap();await innerSummary.tap();
  const deep=async()=>{await inner.evaluate(e=>window.scrollTo(0,scrollY+e.getBoundingClientRect().bottom-innerHeight/2));};
  const tapVisible=async summary=>{
   const p=await summary.evaluate(e=>{const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return {x,y,visible:y>0&&y<innerHeight&&e.contains(document.elementFromPoint(x,y))};});
   assert.ok(p.visible,'fold control not visible while scrolled at '+width);
   await gp.touchscreen.tap(p.x,p.y);
  };
  await deep();await tapVisible(innerSummary);assert.equal(await inner.evaluate(e=>e.open),false);assert.equal(await outer.evaluate(e=>e.open),true);
  await innerSummary.tap();await deep();await tapVisible(outerSummary);assert.equal(await outer.evaluate(e=>e.open),false);
 }
 await gp.setViewportSize({width:384,height:740});
 await gp.setContent(after.html);await gp.screenshot({path:out+'/13-br-analytics.png',fullPage:true});
 await guestR.context.close();
 // Public CM: both registered and guest visitors see the same button, without access to private analytics.
 for(const cookie of [a,guestCookie,'']){const response=await fetch(base+'/rear-home',{headers:{Cookie:cookie,'X-Zaamd-Static-Check':'1'}});const html=await response.text();assert.match(html,/id="fumblezCmOpen"/);assert.doesNotMatch(html,/id="rearAnalyticsLink"/);assert.equal((await fetch(base+'/rear-analytics',{headers:{Cookie:cookie}})).status,403);}
 const CM=await pageFor(guestCookie),cm=CM.page;
 await cm.addInitScript(()=>{if(window.top===window)localStorage.setItem('zaamd-web.bgm.v1','on');});
 let movieRequests=0;cm.on('request',req=>{if(new URL(req.url()).pathname.endsWith('/fumblez-cm.mp4'))movieRequests++;});
 await cm.goto(CM.origin+'/rear-home');
 const cmButton=cm.locator('#fumblezCmOpen'),cmVideo=cm.locator('#fumblezCmVideo');
 await cmButton.scrollIntoViewIfNeeded();await cm.waitForFunction(()=>document.querySelector('#fumblezCmOpen img')?.naturalWidth>0);
 assert.equal(movieRequests,0);assert.equal(await cmVideo.getAttribute('src'),null);
 // Unlock the existing music controller without opening another dialog.
 await cm.locator('#rearMusicPlay').tap();await cm.locator('#rearMusicPlay').tap();
 await cm.waitForFunction(()=>{const a=document.querySelector('#bgm');return a&&!a.paused&&a.readyState>=2;},{},{timeout:20000});
 for(const width of [320,384,430]){
  await cm.setViewportSize({width,height:740});await cmButton.scrollIntoViewIfNeeded();
  assert.ok(await cmButton.evaluate(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.height>=44;}));
  await cm.screenshot({path:out+'/cm-thumbnail-'+width+'.png'});
  await cmButton.tap();
  await cm.waitForFunction(()=>{const v=document.querySelector('#fumblezCmVideo');return v.readyState>=2&&!v.paused&&v.currentTime>0;},{},{timeout:20000});
  assert.ok(await cm.evaluate(()=>{const v=document.querySelector('#fumblezCmVideo'),a=document.querySelector('#bgm'),r=v.getBoundingClientRect();return a.paused&&!v.muted&&v.videoWidth===720&&v.videoHeight===1280&&v.duration>64&&v.duration<67&&r.top>=0&&r.bottom<=innerHeight+1&&r.left>=0&&r.right<=innerWidth+1&&localStorage.getItem('zaamd-web.bgm.v1')==='on';}));
  await cm.screenshot({path:out+'/cm-playing-'+width+'.png'});
  await cm.locator('#fumblezCmClose').tap();await cm.waitForFunction(()=>!document.querySelector('#fumblezCmDialog').open&&document.querySelector('#fumblezCmVideo').paused&&!document.querySelector('#bgm').paused);
  assert.equal(await cmVideo.getAttribute('src'),null);
 }
 await cm.evaluate(()=>window.ZaamdBgm.set(false));
 await cmButton.tap();await cm.waitForFunction(()=>!document.querySelector('#fumblezCmVideo').paused);
 await cm.locator('#fumblezCmClose').tap();assert.ok(await cm.evaluate(()=>document.querySelector('#bgm').paused&&localStorage.getItem('zaamd-web.bgm.v1')==='off'));
 assert.ok(movieRequests>0);assert.deepEqual(CM.errors,[]);await CM.context.close();
 assert.deepEqual(R.errors,[]);
 await R.context.close();
 // Owner-only beginner layout: actual registered eight-character name and real stage-3 unlock assets.
 const ownerName='皇月茜鋼王騎帝龍',ownerCookie=await register(ownerName);
 await good(post('/__public_br_fixture',{name:ownerName,ownerPin:true}));
 for(const cookie of [a,''])assert.equal((await fetch(base+'/battleroyal/beginner.html',{headers:{Cookie:cookie}})).status,404);
 const O=await pageFor(ownerCookie),op=O.page;
 // The actual private prologue must display decoded opening art before its dialogue,
 // keep the original speakers, and use the authenticated player's battle name.
 for(const cookie of [a,''])assert.equal((await fetch(base+'/battleroyal/new-guide.html',{headers:{Cookie:cookie}})).status,404);
 await op.setViewportSize({width:384,height:740});
 await op.goto(O.origin+'/battleroyal/new-guide.html');
 await op.locator('.lesson-talk').waitFor({state:'visible'});
 assert.equal(await op.locator('.lesson-copy strong').textContent(),'アーツ');
 assert.ok(await op.locator('.lesson-opening img, .lesson-portrait').evaluateAll(es=>es.length===3&&es.every(e=>e.complete&&e.naturalWidth>0)));
 await op.locator('#practiceContinue').tap();
 assert.equal(await op.locator('.lesson-copy strong').textContent(),'INMA');
 assert.ok(await op.locator('.lesson-portrait').evaluate(e=>e.complete&&e.naturalWidth>0));
 for(let j=0;j<8&&!(await op.locator('.fighter[data-player="me"] .fighter-profile-name').count());j++){
  await op.locator('#practiceContinue').tap();
 }
 await op.waitForFunction(()=>document.querySelectorAll('.fighter .fighter-profile-name').length===3);
 const lessonNames=await op.locator('.fighter .fighter-profile-name').evaluateAll(es=>es.map(e=>[e.textContent,getComputedStyle(e).color]).sort((a,b)=>a[0].localeCompare(b[0])));
 assert.deepEqual(lessonNames,[[ownerName,'rgb(114, 231, 163)'],['ブル','rgb(255, 133, 133)'],['ファン','rgb(255, 133, 133)']].sort((a,b)=>a[0].localeCompare(b[0])));
 await op.waitForFunction(()=>[...document.querySelectorAll('.fighter .fighter-profile-icon')].length===3&&[...document.querySelectorAll('.fighter .fighter-profile-icon')].every(x=>x.complete&&x.naturalWidth>0));
 assert.equal(await op.locator('.fighter .fighter-profile-placeholder').count(),0);
 const lessonMetrics={};
 for(const width of [320,384,430]){await op.setViewportSize({width,height:740});lessonMetrics[width]=await op.evaluate(()=>{const ring=document.querySelector('#ring'),banner=document.createElement('div');banner.className='br-first-turn-banner';banner.innerHTML='<small>FIRST TURN</small><strong class="br-name-self">WWWWWWWW</strong>';ring.append(banner);const small=getComputedStyle(banner.firstChild),name=getComputedStyle(banner.lastChild),style=getComputedStyle(banner);const result=[small.fontSize,name.fontSize,style.paddingTop,style.gap];banner.remove();return result;});}
 await op.setViewportSize({width:384,height:740});await op.screenshot({path:out+'/lesson-player-names.png'});
 await op.goto(O.origin+'/battleroyal/beginner.html');
 await op.waitForFunction(()=>document.querySelector('#setup').dataset.cardAssets==='ready'&&!document.querySelector('#start').disabled);
 assert.ok(await op.locator('body').evaluate(e=>e.classList.contains('br-beginner-trial')));
 await op.locator('#godEyesHelp').tap();
 await op.locator('#godEyesExplanation').waitFor({state:'visible'});
 assert.equal(await op.locator('#godEyesExplanation p').first().textContent(),'INMAによる戦闘サポート。');
 await op.locator('#godEyesExplanation').getByRole('button',{name:'閉じる',exact:true}).tap();
 await op.locator('#godEyesExplanation').waitFor({state:'hidden'});
 for(const width of [320,384,430]){
  await op.setViewportSize({width,height:740});
  const fits=await op.evaluate(async name=>{
   const {createMatch,publicMatch}=await import('/battleroyal/deck-play.mjs');
   const {createDeckBattleView}=await import('/battleroyal/deck-battle-view.mjs');
   const cards=await fetch('/battleroyal/cards.json').then(r=>r.json());
   const ids=['me','cpu1','cpu2'],g=createMatch(ids.map((id,i)=>({id,machine:'士',pilot:['arts','bull','arkin'][i],cpu:id!=='me'})),cards,0,()=>.5,{opening:true,fastRules:true,survivalRules:true});
   g.battle.ring=ids;g.battle.turn='me';
   g.window={id:500,kind:'inma-ready',openedAt:0,deadline:1800,options:{},inputs:{},showcase:{id:'me'}};
   const setup=document.querySelector('#setup'),game=document.querySelector('#game');setup.hidden=true;game.hidden=false;document.body.classList.add('in-battle');
   const artNode=(p,type)=>{const im=document.createElement('img');im.src='/battleroyal/cards/'+(type==='pilot'?'pilots/arts.webp':'machines/soldier.webp');return im;};
   let ownName=name;
   const view=createDeckBattleView({playerId:'me',clock:()=>1300,artNode,playerName:id=>id==='me'?ownName:id,cpuPilotCards:cards.pilots});
   view.render(publicMatch(g,'me'),{size:3,wins:0,threePlayerOnly:true});
   const banner=document.querySelector('.br-first-turn-banner'),strong=banner.querySelector('strong'),r=strong.getBoundingClientRect(),b=banner.getBoundingClientRect();
   const range=document.createRange();range.selectNodeContents(strong);const t=range.getBoundingClientRect();
   const enlarged=parseFloat(getComputedStyle(strong).fontSize)>r.width*.10&&parseFloat(getComputedStyle(banner.querySelector('small')).fontSize)>=17;
   const nameFits=()=>{range.selectNodeContents(strong);const x=range.getBoundingClientRect();return x.left>=b.left-1&&x.right<=b.right+1&&strong.scrollWidth<=strong.clientWidth+1;};
   strong.textContent='WWWWWWWW';const wideFits=nameFits();strong.textContent='Zar1';const shortFits=nameFits();strong.textContent=name;
   const identities=()=>Object.fromEntries(ids.map(id=>{const e=document.querySelector('.fighter[data-player="'+id+'"] .fighter-profile-name');return [id,[e.textContent,getComputedStyle(e).color]];}));
   const labels=identities(),selfColor=getComputedStyle(strong).color;
   const layout={name:strong.textContent,position:getComputedStyle(banner).position,inside:t.left>=b.left-1&&t.right<=b.right+1&&r.left>=0&&r.right<=innerWidth+1&&strong.scrollWidth<=strong.clientWidth+1,visible:t.width>0,enlarged,wideFits,shortFits};
   const deck=g.battle.players.cpu1.deck;deck.grave.push(deck.main);deck.main=null;g.battle.turn='cpu1';g.window.id++;g.window.showcase.id='cpu1';
   view.render(publicMatch(g,'me'),{size:3,wins:0,threePlayerOnly:true});
   const cpuFirst=document.querySelector('.br-first-turn-banner strong'),cpuFirstLabel=[cpuFirst.textContent,getComputedStyle(cpuFirst).color],removedMain=identities().cpu1;
   ownName='名無しの騎士';g.battle.turn='me';g.window.id++;g.window.showcase.id='me';
   view.render(publicMatch(g,'me'),{size:3,wins:0,threePlayerOnly:true});
   const defaultFirst=document.querySelector('.br-first-turn-banner strong');
   return {...layout,labels,selfColor,removedMain,cpuFirst:cpuFirstLabel,defaultSelf:identities().me,defaultFirst:[defaultFirst.textContent,getComputedStyle(defaultFirst).color]};
  },ownerName);
  assert.deepEqual(fits,{name:ownerName,position:'absolute',inside:true,visible:true,enlarged:true,wideFits:true,shortFits:true,labels:{me:[ownerName,'rgb(114, 231, 163)'],cpu1:['ブル','rgb(255, 133, 133)'],cpu2:['アーキン','rgb(255, 133, 133)']},selfColor:'rgb(114, 231, 163)',removedMain:['ブル','rgb(255, 133, 133)'],cpuFirst:['ブル','rgb(255, 133, 133)'],defaultSelf:['名無しの騎士','rgb(114, 231, 163)'],defaultFirst:['名無しの騎士','rgb(114, 231, 163)']});
  await op.screenshot({path:out+'/beginner-first-turn-'+width+'.png'});
  const parity=await op.evaluate(async()=>{const {createMatch,publicMatch}=await import('/battleroyal/deck-play.mjs'),{createDeckBattleView}=await import('/battleroyal/deck-battle-view.mjs'),cards=await fetch('/battleroyal/cards.json').then(r=>r.json());const ids=['me','enemy1','enemy2'],g=createMatch(ids.map(id=>({id,machine:'士',pilot:'arts'})),cards,0,()=>.5,{opening:true,fastRules:true,survivalRules:true});g.battle.ring=ids;g.battle.turn='enemy1';const names={me:'Zar1',enemy1:'WWWWWWWW',enemy2:'Player2'};const artNode=()=>document.createElement('img');const run={size:3,wins:0,threePlayerOnly:true};const body=document.body;body.classList.remove('br-pvp-perspective');body.classList.add('br-beginner-trial');const v=createDeckBattleView({playerId:'me',clock:()=>g.window.deadline-500,artNode,playerName:id=>names[id],perspectiveColors:true});v.render(publicMatch(g,'me'),run);const size=()=>{const b=document.querySelector('.br-first-turn-banner');return [getComputedStyle(b.querySelector('small')).fontSize,getComputedStyle(b.querySelector('strong')).fontSize,getComputedStyle(b).paddingTop,getComputedStyle(b).gap];};const cpu=size();body.classList.remove('br-beginner-trial');body.classList.add('br-pvp-perspective');const pvp=size();const strong=document.querySelector('.br-first-turn-banner strong');const range=document.createRange();range.selectNodeContents(strong);const r=range.getBoundingClientRect(),b=strong.parentElement.getBoundingClientRect();return {cpu,pvp,name:strong.textContent,color:getComputedStyle(strong).color,inside:r.left>=b.left-1&&r.right<=b.right+1};});
  assert.deepEqual(parity.pvp,parity.cpu);assert.deepEqual(parity.cpu,lessonMetrics[width]);assert.equal(parity.name,'WWWWWWWW');assert.equal(parity.color,'rgb(255, 133, 133)');assert.equal(parity.inside,true);
  await op.screenshot({path:out+'/pvp-first-turn-'+width+'.png'});
  await op.reload();await op.waitForFunction(()=>document.querySelector('#setup').dataset.cardAssets==='ready'&&!document.querySelector('#start').disabled);
 }
 await op.locator('#start').tap();await op.locator('#game').waitFor({state:'visible'});
 await op.waitForFunction(()=>document.querySelectorAll('.fighter .fighter-profile-name').length===3);
 const actualNames=await op.locator('.fighter .fighter-profile-name').evaluateAll(es=>es.map(e=>[e.textContent,getComputedStyle(e).color]).sort((a,b)=>a[0].localeCompare(b[0])));
 assert.deepEqual(actualNames,[[ownerName,'rgb(114, 231, 163)'],['アーツ','rgb(255, 133, 133)'],['レイ','rgb(255, 133, 133)']].sort((a,b)=>a[0].localeCompare(b[0])));
 await good(post('/__public_br_fixture',{name:ownerName,beginnerUnlock:true}));
 await req(ownerCookie,'beginner-cpu',{mode:'read'});
 const unlock=op.locator('.br-unlocked');await unlock.waitFor({state:'visible'});
 await op.waitForFunction(()=>[...document.querySelectorAll('.br-unlocked img')].length===4&&[...document.querySelectorAll('.br-unlocked img')].every(im=>im.complete&&im.naturalWidth>0));
 for(const width of [320,384,430]){
  await op.setViewportSize({width,height:740});
  const layout=await unlock.evaluate(e=>{const rows=[...e.querySelectorAll('.br-unlocked-row')];const a=rows[0].getBoundingClientRect(),b=rows[1].getBoundingClientRect(),button=e.querySelector('button').getBoundingClientRect();return {types:rows.map(x=>x.dataset.cardType),counts:rows.map(x=>x.children.length),sameRow:rows.every(x=>Math.abs(x.children[0].getBoundingClientRect().top-x.children[1].getBoundingClientRect().top)<1),separate:b.top>=a.bottom,inside:button.bottom<=innerHeight+1&&e.scrollHeight<=e.clientHeight+1};});
  assert.deepEqual(layout,{types:['machine','pilot'],counts:[2,2],sameRow:true,separate:true,inside:true});
  await op.screenshot({path:out+'/beginner-unlock-'+width+'.png'});
 }
 await unlock.getByRole('button',{name:'OK',exact:true}).tap();await unlock.waitFor({state:'hidden'});assert.deepEqual(O.errors,[]);await O.context.close();
 assert.deepEqual([...A.errors,...W.errors,...G.errors,...F.errors],[]);
 console.log('Public Worker: normal menu, CPU shared save, three-player queue, ARENA prediction/NICE, guide pause/resume and real account reward passed.');
 }
} catch(e){console.error(logs);throw e;} finally{await browser?.close();for(const s of servers)await new Promise(r=>s.close(r));proc.kill('SIGTERM');await pause(1000);await rm(dir,{recursive:true,force:true});await rm(cfg,{force:true});await rm(harness,{force:true});}
