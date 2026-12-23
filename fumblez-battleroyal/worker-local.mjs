// Real local Worker/SQLite DO regression. Never connects to production.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm,readFile,writeFile,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const dir=await mkdtemp(join(tmpdir(),'br-local-'));
const cfg='wrangler-br.local-test.jsonc',community='wrangler-community.br-test.jsonc',harness='br-worker.local-test-harness.mjs';
const isolatedPublic=process.env.BR_ISOLATED_PUBLIC==='1';
const staged=process.env.BR_WORKER_STAGED||'/tmp/br-worker-staged';
const config=JSON.parse(await readFile('wrangler.jsonc','utf8'));
config.main=harness;
config.assets={directory:staged,binding:'BR_ASSETS',run_worker_first:true,html_handling:'none',not_found_handling:'none'};
config.vars={...config.vars,FUMBLEZ_GUIDE_REWARDS_ENABLED:isolatedPublic?'0':'1',BATTLEROYAL_ENABLED:'1',BATTLEROYAL_OWNER_PREVIEW_ENABLED:'1',FOUR_PREVIEW_ENABLED:'1',BATTLEROYAL_PREDICTION_ENABLED:'1',FUMBLEZ_LEGACY_CLOSING:'1',REAR_SOCIAL_ENABLED:'1',REAR_HOME_PREVIEW:'1',GAMER_SAFEFOCUS_ENABLED:'1',LEVEL_SELECT_ENABLED:'1',ARENA_RELEASE_ENABLED:'1',FUMBLEZ_RELEASE_ENABLED:'1',FUMBLEZ_EXPANSION_ENABLED:'1',FUMBLEZ_CUSTOMIZATION_ENABLED:'1',FUMBLEZ_PATCHES_ENABLED:'1',FUMBLEZ_CPU_CUSTOMIZATION_ENABLED:'21',FUMBLEZ_RELEASE_DATE:'2026-12-08'};
config.ratelimits=config.ratelimits.map(x=>x.name.startsWith('BR_')?x:({...x,simple:{...x.simple,limit:1000}}));
await writeFile(harness,`import worker,{FriendRoom as BaseRoom,CpuReplayVerifier} from './friend-worker.js';
import {ARENA_SLOT_KEY} from './arena-broadcast.mjs';
import {battleRoyalRequest} from './fumblez-battleroyal/api.mjs';
import {readSession,PLAYER_KEY} from './player-integration.mjs';
import {sessionPlayer} from './player-account.mjs';
${isolatedPublic?'':`import {GUEST_KEY,guestActor,joinGuest} from './rear-line-guests.mjs';
import {guestGuideKey} from './fumblez-four-unit/guest-guide-reward.mjs';
import {fourStageBattle} from './fumblez-four-unit/guide-reward.mjs';`}
export {CpuReplayVerifier};
export class FriendRoom extends BaseRoom {
 async fetch(request){
  ${isolatedPublic?'':`if(new URL(request.url).pathname==='/__guide-guest-test'){const joined=await joinGuest(this.ctx.storage,null);return Response.json(joined);}
  if(new URL(request.url).pathname==='/__guide-end-fixture'){
   const {token,game,stage}=await request.json();return this.ctx.storage.transaction(async tx=>{
    const actor=await guestActor(await tx.get(GUEST_KEY),token,Date.now());if(!actor)throw Error('missing fixture guest');
    if(game==='four'){const key=guestGuideKey(actor.id),r=await tx.get(key);if(!r)throw Error('missing four guide');if(stage===1){r.readyAt=Date.now()-1;}else{const c=r.continuation;if(!c||c.match.receipt)throw Error('missing stage');let seed=0,result;for(;seed<100;seed++){result=fourStageBattle(r.team,c.stage,seed);if(result.winner==='white')break;}if(seed===100)throw Error('missing natural victory');Object.assign(c.match,{seed,winner:result.winner,readyAt:Date.now()-1});}await tx.put(key,r);return Response.json({winner:stage===1?r.winner:r.continuation.match.winner});}
    const key='br:guide:v1:guest:'+actor.id,r=await tx.get(key);if(!r)throw Error('missing BR guide');const c=stage===1?r:r.continuation;if(!c||c.receipt)throw Error('missing BR stage');c.game.window=null;c.game.battle.winner=stage===1?'guide-cpu-0':actor.id;await tx.put(key,r);return Response.json({winner:c.game.battle.winner});
   });
  }
  `}
  if(new URL(request.url).pathname==='/__br-prediction-test'){
   const input=await request.json(),session=readSession(request),now=Date.now();
   return this.ctx.blockConcurrencyWhile(async()=>this.ctx.storage.transaction(async tx=>{
    const players=await tx.get(PLAYER_KEY)??[],actor=sessionPlayer(players,session,now,false);
    if(input?.action!=='prediction')return Response.json({error:'invalid_input'},{status:400});
    const result=await battleRoyalRequest(tx,PLAYER_KEY,players,actor,input,now,{predictionAdmission:({match})=>match.broadcastId==='test-broadcast'});
    return Response.json(result.body,{status:result.status});
   }));
  }
  if(new URL(request.url).pathname==='/__br-cpu-loss-fixture'){
   const session=readSession(request),now=Date.now();return this.ctx.storage.transaction(async tx=>{const actor=sessionPlayer(await tx.get(PLAYER_KEY)??[],session,now,false);if(!actor)throw Error('missing fixture actor');const key='br:v1:cpu:'+actor.id,r=await tx.get(key);if(!r?.match?.state?.window||r.match.reward)throw Error('missing active CPU fixture');r.match.state.battle.winner=r.match.state.battle.ring.find(id=>id!==actor.id);r.match.state.window=null;r.pausedAt=null;await tx.put(key,r);return Response.json({ok:true});});
  }
  if(new URL(request.url).pathname==='/__br-broadcast-fixture'){
   const {matchId}=await request.json();
   return this.ctx.storage.transaction(async tx=>{
    const key='br:v1:match:'+matchId,m=await tx.get(key);if(!m)throw Error('missing match');
    if(!m.state.window||m.finishedAt!==null)throw Error('fixture match already finished');
    // Hold this browser-only fixture while Chromium starts and loads its assets.
    // Real deadline progression is exercised separately by the three-player test.
    m.state.window.deadline=Date.now()+90000;
    const due=await tx.get('br:v1:pvp-due')??{};due[matchId]=m.state.window.deadline;await tx.put('br:v1:pvp-due',due);
    m.broadcastId='test-broadcast';await tx.put(key,m);
    await tx.put('br:v1:broadcast',{id:'test-broadcast',matchId});
    await tx.put(ARENA_SLOT_KEY,{kind:'BATTLEROYAL',id:'test-broadcast',startedAt:Date.now()});
    return Response.json({ok:true});
   });
  }
  if(new URL(request.url).pathname==='/__br-fixture'){
   return this.ctx.blockConcurrencyWhile(async()=>{
    await this.ctx.storage.transaction(async tx=>{
      const players=await tx.get('players-v2');
      const p=players.find(p=>p.name==='BR検証A');
      if(!p)throw Error('missing fixture');
      p.chips=100;await tx.put('players-v2',players);await tx.put('rear-line-preview-owner-v1',{id:p.id});
    });
    return Response.json({ok:true});
   });
  }
  return super.fetch(request);
 }
}
export default {async fetch(request,env){
 const path=new URL(request.url).pathname;
 ${isolatedPublic?'':`if(path==='/__guide-guest-test'||path==='/__guide-end-fixture')return env.ROOMS.get(env.ROOMS.idFromName('connection-test-v1')).fetch('https://internal'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:await request.text()});
 if(path==='/__guide-disabled')return worker.fetch(new Request(new URL('/fumblez-guide-api',request.url),request),{...env,FUMBLEZ_GUIDE_REWARDS_ENABLED:'0'});
 `}
 if(path==='/__br-prediction-test')return env.ROOMS.get(env.ROOMS.idFromName('connection-test-v1')).fetch('https://internal/__br-prediction-test',{method:'POST',headers:{'Content-Type':'application/json',Cookie:request.headers.get('Cookie')??''},body:await request.text()});
 if(path==='/__br-cpu-loss-fixture')return env.ROOMS.get(env.ROOMS.idFromName('connection-test-v1')).fetch('https://internal/__br-cpu-loss-fixture',{method:'POST',headers:{Cookie:request.headers.get('Cookie')??''}});
 if(path==='/__br-broadcast-fixture')return env.ROOMS.get(env.ROOMS.idFromName('connection-test-v1')).fetch('https://internal/__br-broadcast-fixture',{method:'POST',body:await request.text()});
 if(path==='/__br-fixture')return env.ROOMS.get(env.ROOMS.idFromName('connection-test-v1')).fetch('https://internal/__br-fixture',{method:'POST'});
 if(path.startsWith('/__br-home-')){const mode=path.slice('/__br-home-'.length);return worker.fetch(new Request(new URL('/rear-home',request.url),{headers:request.headers}),{...env,REAR_SOCIAL_ENABLED:'1',REAR_HOME_PREVIEW:'1',GAMER_SAFEFOCUS_ENABLED:'1',LEVEL_SELECT_ENABLED:'1',ARENA_RELEASE_ENABLED:'1',FUMBLEZ_RELEASE_ENABLED:mode==='legacy'?'1':'0',FUMBLEZ_RELEASE_DATE:'2026-12-08',BATTLEROYAL_HOME_ENABLED:mode==='off'?'0':'1'});}
 if(path==='/__br-old-cutover')return worker.fetch(new Request(new URL('/fumblez?guide=party',request.url)),{...env,FUMBLEZ_RELEASE_ENABLED:'0',BATTLEROYAL_HOME_ENABLED:'1'});
 if(path==='/__br-preview-asset-disabled')return worker.fetch(new Request(new URL('/battleroyal-preview/online.html',request.url),request),{...env,BATTLEROYAL_OWNER_PREVIEW_ENABLED:'0'});
 if(path==='/__br-preview-disabled')return worker.fetch(new Request(new URL('/battleroyal-preview-api',request.url),request),{...env,BATTLEROYAL_OWNER_PREVIEW_ENABLED:'0'});
 if(path==='/__br-disabled')return worker.fetch(new Request(new URL('/battleroyal-api',request.url),{method:'POST'}),{...env,BATTLEROYAL_ENABLED:'0'});
 return worker.fetch(request,env);
}};`);
await writeFile(cfg,JSON.stringify(config));await writeFile(community,await readFile('wrangler-community.jsonc','utf8'));
const base='http://127.0.0.1:8797';
const proc=spawn(process.env.BR_WRANGLER||'./node_modules/.bin/wrangler',['dev','--local','--ip','127.0.0.1','--port','8797','--persist-to',dir,'--config',cfg,'--config',community],{stdio:['ignore','pipe','pipe'],env:{...process.env,WRANGLER_SEND_METRICS:'false'}});
let logs='';for(const stream of [proc.stdout,proc.stderr])stream.on('data',x=>logs=(logs+x.toString()).slice(-18000));
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function post(path,body,cookie='',origin=base,type='application/json'){
 const r=await fetch(base+path,{method:'POST',headers:{'Content-Type':type,Origin:origin,Cookie:cookie},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
 return {status:r.status,body:await r.json(),cookie:r.headers.get('set-cookie')};
}
const good=async p=>{const r=await p;assert.equal(r.status,200,JSON.stringify(r));return r;};
const req=(cookie,action,input)=>post('/battleroyal-api',{action,input},cookie);
const draft={machine:'将',pilot:'bull',counts:[3,3,3],formCounts:[3,3,3]};
try{
 let ready=false;for(let i=0;i<45;i++){try{if((await fetch(base+'/health',{signal:AbortSignal.timeout(1000)})).ok){ready=true;break;}}catch{}await pause(1000);}
 assert.ok(ready,'local worker not ready');
 assert.equal((await post('/__br-disabled',{})).status,404);
 const legacyPage=await fetch(base+'/fumblez');assert.equal(legacyPage.status,200);assert.match(await legacyPage.text(),/id="legacyClosingNotice"/);
 const legacyWatch=await fetch(base+'/fumblez-watch');assert.equal(legacyWatch.status,200);assert.doesNotMatch(await legacyWatch.text(),/id="legacyClosingNotice"/);
 const cutover=await fetch(base+'/__br-old-cutover',{redirect:'manual'});assert.equal(cutover.status,302);assert.equal(cutover.headers.get('location'),base+'/battleroyal');assert.equal(cutover.headers.get('cache-control'),'no-store');
 for(const mode of ['off','legacy','new']){const res=await fetch(base+'/__br-home-'+mode);assert.equal(res.status,200);const html=await res.text();assert.equal(html.includes('id="battleRoyalEntrance"'),mode==='new');assert.equal(html.includes('id="fumblezEntrance"'),mode==='legacy');if(mode==='new')assert.ok(html.includes(base+'/battleroyal'));}
 const entryPage=await fetch(base+'/battleroyal');assert.equal(entryPage.status,200);assert.match(await entryPage.text(),/id="watchOwn"/);
 const client=await fetch(base+'/battleroyal/online.mjs');assert.equal(client.status,200);assert.match(await client.text(),/createRemoteBattle/);
 assert.equal((await fetch(base+'/battleroyal/preview.html')).status,404);
 assert.equal((await fetch(base+'/battleroyal/api.mjs')).status,404);
 assert.equal((await fetch(base+'/battleroyal/asset-index.json')).status,200);
 // Exercise the real Worker public gate, not just the staged-directory proxy.
 for(const name of await readdir(staged)){
  if(!/\.(?:mjs|html|css|json|webp)$/.test(name)||name.startsWith('preview')&&name!=='preview.css')continue;
  const response=await fetch(base+'/battleroyal/'+name);
  assert.equal(response.status,200,'public asset '+name);
  assert.deepEqual(Buffer.from(await response.arrayBuffer()),await readFile(join(staged,name)),'public bytes '+name);
  if(name.endsWith('.html'))assert.ok(response.headers.get('content-security-policy'),'CSP '+name);
 }
 for(const name of ['deck-preview.html','deck-preview.mjs','deck-editor-preview.html','deck-battle.test.mjs','server-deck-draft.mjs','wallet.mjs'])assert.equal((await fetch(base+'/battleroyal/'+name)).status,404,'private asset '+name);
 assert.equal((await req('','shop',{mode:'read'})).status,401);
 const register=async name=>(await good(post('/account-api/register',{name,password:'isolated BR test 123',agreed:true}))).cookie.split(';')[0];
 const a=await register('BR検証A'),b=await register('BR検証B'),third=await register('BR検証第三者');
 await good(post('/__br-fixture',{}));
 assert.equal((await post('/battleroyal-api',{action:'shop',input:{mode:'read'}},a,'https://wrong.invalid')).status,403);
 assert.equal((await post('/battleroyal-api',{action:'shop',input:{mode:'read'}},a,base,'text/plain')).status,403);
 assert.equal((await post('/battleroyal-api',{action:'shop',input:{mode:'read'},oversize:'x'.repeat(2200)},a)).status,400);
 assert.equal((await req(b,'cpu',{mode:'start',draft:{...draft,pilot:'inma'}})).status,400);
 const buy=()=>req(a,'shop',{mode:'exchange',card:'inma'});
 for(const r of await Promise.all([buy(),buy()])){assert.equal(r.status,200,JSON.stringify(r));assert.equal(r.body.chips,50);}
 assert.equal((await good(req(a,'shop',{mode:'read'}))).body.chips,50);
 assert.equal((await good(post('/account-api/profile',{},a))).body.player.chips,50);
 assert.equal((await good(req(b,'shop',{mode:'read'}))).body.chips,0);
 const starter=(await good(req(a,'shop',{mode:'deck-read'}))).body.deck;
 const start=await good(req(a,'cpu',{mode:'start',draft:{...draft,pilot:'inma',deck:starter}}));
 assert.equal(start.body.match.rulesVersion,2);
 assert.ok(start.body.matchId);
 assert.equal((await good(req(b,'cpu',{mode:'read'}))).body.match,null);
 // Actual authenticated Worker route, separate from live CPU and wallet.
 const preview=(cookie,action,input,origin=base)=>post('/battleroyal-preview-api',{action,input},cookie,origin);
 assert.equal((await post('/__br-preview-disabled',{action:'cpu',input:{mode:'read'}},a)).status,404);
 assert.equal((await preview('','cpu',{mode:'read'})).status,401);
 assert.equal((await preview(b,'cpu',{mode:'read'})).status,403);
 assert.equal((await preview(a,'cpu',{mode:'read'},'https://wrong.invalid')).status,403);
 assert.equal((await preview(a,'shop',{mode:'exchange',card:'bull-master'})).status,403);
 assert.equal((await preview(a,'shop',{mode:'deck-save',deck:starter})).status,403);
 assert.equal((await preview(a,'pvp',{mode:'join',draft})).status,403);
 assert.equal((await preview(a,'cpu',{mode:'ranking'})).status,404);
 const privateFiles=['online.html','online.mjs','deck-view-parts.css','asset-index.json','cards/pilots/inma.png'];
 const index=await (await fetch(base+'/battleroyal/asset-index.json')).json();privateFiles[4]='cards/'+(index.paths['pilots/inma.png']??'pilots/inma.png');
 for(const file of privateFiles){
  const url=base+'/battleroyal-preview/'+file;
  assert.equal((await fetch(url)).status,401);
  assert.equal((await fetch(url,{headers:{Cookie:b}})).status,403);
  const ownerAsset=await fetch(url,{headers:{Cookie:a}});assert.equal(ownerAsset.status,200,file);assert.deepEqual(Buffer.from(await ownerAsset.arrayBuffer()),await readFile(join(staged,'battleroyal-preview',file)),'candidate bytes '+file);assert.match(ownerAsset.headers.get('cache-control'),/private, no-store/);assert.match(ownerAsset.headers.get('x-robots-tag'),/noindex/);
 }
 assert.equal((await fetch(base+'/__br-preview-asset-disabled',{headers:{Cookie:a}})).status,404);
 assert.equal((await fetch(base+'/battleroyal-preview',{redirect:'manual',headers:{Cookie:b}})).status,403);
 const root=await fetch(base+'/battleroyal-preview?broadcast=ignored',{redirect:'manual',headers:{Cookie:a}});assert.equal(root.status,302);assert.equal(root.headers.get('location'),base+'/battleroyal-preview/online.html');
 assert.equal((await fetch(base+'/battleroyal-preview/deck-practice.html',{headers:{Cookie:a}})).status,200);
 assert.equal((await fetch(base+'/battleroyal-preview/deck-rules.html',{headers:{Cookie:a}})).status,200);
 assert.equal((await fetch(base+'/battleroyal-preview/deck-rules.html')).status,401);
 assert.equal((await fetch(base+'/battleroyal-preview/deck-rules.html',{headers:{Cookie:b}})).status,403);
 for(const file of ['wallet.mjs','api.mjs'])assert.equal((await fetch(base+'/battleroyal-preview/'+file,{headers:{Cookie:a}})).status,404);
 const pw=await good(preview(a,'shop',{mode:'read'}));assert.equal(pw.body.preview,true);assert.equal(pw.body.chips,50);assert.ok(pw.body.owned.includes('inma'));
 const ps=await good(preview(a,'cpu',{mode:'start',draft:{...draft,pilot:'inma',deck:starter}}));
 assert.equal(ps.body.preview,true);assert.equal(ps.body.match.unifiedCombat,true);assert.equal(ps.body.match.ring.length,3);assert.notEqual(ps.body.matchId,start.body.matchId);
 assert.equal((await good(preview(a,'cpu',{mode:'pause'}))).body.paused,true);
 assert.equal((await good(preview(a,'cpu',{mode:'resume'}))).body.matchId,ps.body.matchId);
 await good(preview(a,'cpu',{mode:'end'}));
 assert.equal((await good(req(a,'cpu',{mode:'read'}))).body.matchId,start.body.matchId);
 assert.equal((await good(req(a,'shop',{mode:'read'}))).body.chips,50);
 console.log('Owner-only isolated CPU preview: disabled flag, session, foreign origin, other account, read-only shop, independent CPU and unchanged live balance passed.');
 if(process.env.CHROME_BIN){const {checkOnlineBrowser}=await import('./online-browser.mjs');await checkOnlineBrowser({workerOrigin:base,cookie:a,ownerPreview:true});assert.equal((await good(req(a,'shop',{mode:'read'}))).body.chips,50);assert.deepEqual((await good(req(a,'shop',{mode:'deck-read'}))).body.deck,starter);assert.equal((await good(req(a,'cpu',{mode:'read'}))).body.matchId,start.body.matchId);}
 if(isolatedPublic){
  // The regular top page must present real preview entrances only to the pinned account.
  for(const [cookie,allowed] of [['',false],[b,false],[third,false],[a,true]]){
   const response=await fetch(base+'/__br-home-new',{headers:{Cookie:cookie,'X-Zaamd-Static-Check':'1'}});
   assert.equal(response.status,200);assert.match(response.headers.get('cache-control'),/no-store/);
   const html=await response.text();
   assert.equal(html.includes('id="ownerFumblezPreview"'),allowed);
   assert.equal(html.includes('id="fourPreviewEntrance"'),allowed);
   assert.equal(html.includes('id="royalPreviewEntrance"'),allowed);
   assert.equal(html.includes(base+'/fumblez-preview/'),allowed);
   assert.equal(html.includes(base+'/battleroyal-preview/'),allowed);
   assert.ok(html.includes('id="battleRoyalEntrance"'));
  }
  const root=await fetch(base+'/fumblez-preview',{redirect:'manual',headers:{Cookie:a}});assert.equal(root.status,302);
  for(const file of ['fumblez-four-unit/index.html','fumblez-four-unit/app.mjs','fumblez-battleroyal/asset-index.json']){
   const url=base+'/fumblez-preview/'+file;
   assert.equal((await fetch(url)).status,403);assert.equal((await fetch(url,{headers:{Cookie:b}})).status,403);
   const r=await fetch(url,{headers:{Cookie:a}});assert.equal(r.status,200);assert.deepEqual(Buffer.from(await r.arrayBuffer()),await readFile(join(staged,'fumblez-preview',file)));
  }
  if(process.env.CHROME_BIN){const {checkOnlineBrowser}=await import('./online-browser.mjs');await checkOnlineBrowser({workerOrigin:base,cookie:a,fourPreview:true});assert.equal((await good(req(a,'shop',{mode:'read'}))).body.chips,50);assert.deepEqual((await good(req(a,'shop',{mode:'deck-read'}))).body.deck,starter);assert.equal((await good(req(a,'cpu',{mode:'read'}))).body.matchId,start.body.matchId);}
  const first=await good(req(a,'pvp',{mode:'join',draft:{...draft,deck:starter}}));assert.equal(first.body.kind,'waiting');assert.equal(first.body.lobby.max,6);
  const second=await good(req(b,'pvp',{mode:'join',draft}));assert.equal(second.body.kind,'waiting');assert.equal(second.body.lobby.max,6);assert.ok(second.body.lobby.remainingMs>0);
  await pause(second.body.lobby.remainingMs+250);
  const match=await good(req(a,'pvp',{mode:'read'}));assert.equal(match.body.kind,'match');assert.equal(match.body.match.ring.length,2);assert.notEqual(match.body.match.unifiedCombat,true);
  assert.equal((await good(req(a,'shop',{mode:'read'}))).body.chips,50);
  console.log('Isolated release-shaped Worker: both owner gates, candidate CPU and old public 2–6-player matchmaking preserved.');
 }else{
 const j1=await good(req(a,'pvp',{mode:'join',draft:{...draft,deck:starter}}));assert.equal(j1.body.kind,'waiting');
 const j2=await good(req(b,'pvp',{mode:'join',draft}));assert.equal(j2.body.kind,'waiting');
 await pause(10200);
 const stillWaiting=await good(req(a,'pvp',{mode:'read'}));assert.equal(stillWaiting.body.kind,'waiting');
 const stillCpu=await good(req(a,'cpu',{mode:'read'}));assert.notEqual(stillCpu.body.suspended,true);assert.equal(stillCpu.body.matchId,start.body.matchId);
 const j3=await good(req(third,'pvp',{mode:'join',draft}));assert.equal(j3.body.kind,'match');
 const m=await good(req(a,'pvp',{mode:'read'}));assert.equal(m.body.kind,'match');assert.equal(m.body.match.ring.length,3);assert.equal(j3.body.id,m.body.id);assert.equal(m.body.match.rulesVersion,2);
 const suspended=await good(req(a,'cpu',{mode:'read'}));assert.equal(suspended.body.suspended,true);assert.equal(suspended.body.matchId,start.body.matchId);
 const other=await good(req(b,'pvp',{mode:'read'}));assert.equal(other.body.id,m.body.id);assert.equal(other.body.match.window.fixed,undefined);
 assert.equal((await req(a,'pvp',{mode:'ack',matchId:m.body.id})).status,409);
 if(process.env.CHROME_BIN){
  const {checkOnlineBrowser}=await import('./online-browser.mjs');
  await good(post('/__br-broadcast-fixture',{matchId:m.body.id}));
  const receipt=await good(req(a,'prediction',{mode:'read',id:'test-broadcast'}));assert.equal(receipt.body.receipt.accepted,false);assert.equal(receipt.body.open,true);
  await checkOnlineBrowser({workerOrigin:base,cookie:a,participantMatchId:m.body.id,testPrediction:true});
  assert.equal((await good(req(a,'shop',{mode:'read'}))).body.chips,45);
  const c=await register('BR検証C');await checkOnlineBrowser({workerOrigin:base,cookie:c,broadcastId:'test-broadcast'});
 }
 // Three independently authenticated humans, through the real local Worker
 // and SQLite DO (not the mock storage and not a CPU-filled match).
 const three=[];for(let i=0;i<3;i++)three.push(await register('BR三人'+(i+1)));
 const joins=await Promise.all(three.map(cookie=>good(req(cookie,'pvp',{mode:'join',draft}))));
 assert.equal(joins.filter(x=>x.body.kind==='waiting').length,2);
 assert.equal(joins.filter(x=>x.body.kind==='match').length,1);
 const all=async()=>Promise.all(three.map(cookie=>good(req(cookie,'pvp',{mode:'read'})).then(x=>x.body)));
 const first=await all(),mid=first[0].id,ring=first[0].match.ring;
 assert.equal(new Set(first.map(x=>x.self)).size,3);
 assert.equal(ring.length,3);assert.notEqual(mid,m.body.id);
 for(const v of first){assert.equal(v.id,mid);assert.deepEqual(v.match.ring,ring);assert.ok(ring.every(id=>v.match.players[id].cpu===false));assert.equal(Object.keys(v.profiles).length,3);assert.equal(v.match.window.fixed,undefined);}
 const afterWindow=async v=>{await pause(Math.max(0,v.match.window.deadline-Date.now())+75);return all();};
 const targetPhase=await afterWindow(first[0]),turn=targetPhase[0].match.turn,turnIndex=targetPhase.findIndex(v=>v.self===turn),target=ring.find(id=>id!==turn),otherIndex=targetPhase.findIndex(v=>v.self===target);
 for(const v of targetPhase){assert.equal(v.match.window.kind,'target');assert.equal(v.match.window.options.target?.length??0,v.self===turn?2:0);}
 await pause(Math.max(0,targetPhase[turnIndex].match.window.selectAt-Date.now())+75);
 const windowId=targetPhase[turnIndex].match.window.id,choice={mode:'choose',matchId:mid,windowId,field:'target',value:target};
 assert.equal((await req(three[otherIndex],'pvp',choice)).status,409);
 assert.equal((await good(req(three[turnIndex],'pvp',choice))).body.match.window.submitted.target,target);
 const hidden=await all();for(const v of hidden)if(v.self!==turn)assert.deepEqual(v.match.window.submitted,{});
 const shown=await afterWindow(hidden[turnIndex]);for(const v of shown){assert.equal(v.match.window.kind,'target-showcase');assert.equal(v.match.window.target,target);}
 const stance=await afterWindow(shown[0]);for(const v of stance){assert.equal(v.match.window.kind,'stance-turn');assert.equal(v.match.window.options.stance?.length??0,v.self===turn?3:0);}
 console.log('BattleRoyal real local Worker: three separate human sessions, immediate matching, identical ring, private target submission and sequential stance ownership passed.');
 const status=await fetch(base+'/health');assert.equal(status.status,200);assert.equal((await status.json()).legacyFumblezSettled,true);
 assert.equal((await post('/battleroyal-migration-audit',{},a)).status,404);
 assert.equal((await post('/battleroyal-migration-refund',{},a)).status,404);
 console.log('BattleRoyal cutover: settlement readiness only; no audit or refund route.');
 console.log('BattleRoyal local Worker: feature gate, origin, JSON, size, session, concurrent purchase, independent accounts, two-player waiting, third-player matching and CPU suspension passed.');
 }
 // Isolated actual Worker/SQLite registration transfer. Only terminal timing
 // and outcome fixtures bypass animation; HTTP auth, ack, settlement and registration are real.
 if(!isolatedPublic){
 const {token}= (await good(post('/__guide-guest-test',{}))).body;
 const guest='__Host-zaamd-rear-guest='+token;
 const guide=(game,input,cookie=guest)=>post('/fumblez-guide-api',{game,input},cookie);
 assert.equal((await post('/__guide-disabled',{game:'four',input:{mode:'read'}},guest)).status,404);
 assert.equal((await guide('four',{mode:'read'},'')).status,401);
 assert.equal((await post('/fumblez-guide-api',{game:'four',input:{mode:'read'}},guest,'https://example.invalid')).status,403);
 const team=[{machine:'king',pilot:'arkin'},{machine:'soldier',pilot:'ray'},{machine:'soldier',pilot:'jake'},{machine:'soldier',pilot:'arts'}];
 const fourToken=(await good(guide('four',{mode:'start',team}))).body.token;
 const fixture=(game,stage)=>good(post('/__guide-end-fixture',{token,game,stage}));
 await fixture('four',1);
 assert.equal((await guide('four',{mode:'finish',token:fourToken})).status,409);
 let page=0,total=1;while(page<total){const r=(await good(guide('four',{mode:'farewell',token:fourToken,page}))).body;total=r.total;page=r.next;assert.ok(page<=10);}
 assert.equal((await good(guide('four',{mode:'finish',token:fourToken}))).body.pending,15);
 const fourStage=(await good(guide('four',{mode:'streak-start'}))).body.run;
 await fixture('four',2);
 for(let i=0;i<2;i++)assert.equal((await good(guide('four',{mode:'streak-finish',id:fourStage.match.id}))).body.run.match.receipt.pending,5);
 const brToken=(await good(guide('br',{mode:'start',machine:'士',pilot:'ray'}))).body.matchId;
 await fixture('br',1);page=0;total=1;
 while(page<total){const r=(await good(guide('br',{mode:'farewell',matchId:brToken,page}))).body;page=r.next;total=r.total;assert.ok(page<=10);}
 assert.equal((await good(guide('br',{mode:'finish',matchId:brToken}))).body.pending,15);
 await good(guide('br',{mode:'stage-start',matchId:brToken}));await fixture('br',2);
 for(let i=0;i<2;i++)assert.equal((await good(guide('br',{mode:'stage-read'}))).body.receipt.pending,5);
 const input={name:'GuideA',password:'isolated guide 123',agreed:true,guestGuideToken:fourToken,guestBrGuideToken:brToken};
 const registered=await good(post('/account-api/register',input,guest));
 assert.equal(registered.body.guestGuideReward.awarded,20);assert.equal(registered.body.guestBrGuideReward.awarded,20);
 const account=registered.cookie.split(';')[0];assert.ok(registered.body.player.chips>=40);
 assert.equal((await good(guide('four',{mode:'streak-ranking'},account))).body.own.streak,1);
 assert.equal((await post('/account-api/register',{...input,name:'GuideB'},guest)).status,409);
 assert.equal((await guide('four',{mode:'streak-read'})).status,409);
 assert.equal((await guide('br',{mode:'stage-read'})).status,409);
 console.log('Guide registration: authenticated guest, both completion and stage receipts, cumulative reward, ranking, duplicate rejection and feature gate passed in local Worker.');
 }
}catch(e){console.error(logs);throw e;}finally{
 proc.kill('SIGTERM');await Promise.race([new Promise(r=>proc.once('exit',r)),pause(3000)]);if(proc.exitCode===null)proc.kill('SIGKILL');
 for(const p of [cfg,community,harness])await rm(p,{force:true});await rm(dir,{recursive:true,force:true,maxRetries:3});
}
