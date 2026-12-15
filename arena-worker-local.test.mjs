// Actual isolated Worker + Durable Object; never deploy or access production data.
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import {legal} from './friend-battle.mjs';
import {spawn} from 'node:child_process';
import {mkdtemp,rm,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const dir=await mkdtemp(join(tmpdir(),'zaamd-arena-')),base='http://127.0.0.1:8797';
const cfg='wrangler-arena.local-test.jsonc',community='wrangler-community.arena-test.jsonc',harness='arena-worker.local-test-harness.mjs';
const config=JSON.parse(await readFile('wrangler.jsonc','utf8'));
config.main=harness;
// Generated loopback-only harness; no equivalent public production endpoint.
await writeFile(harness,`import worker,{FriendRoom as BaseRoom,CpuReplayVerifier as BaseVerifier} from './friend-worker.js';
// Artificial asynchronous latency exposes the room-lock boundary reliably.
// Actual search is still executed unchanged by the base verifier afterwards.
export class CpuReplayVerifier extends BaseVerifier {
 async fetch(request){
  if(new URL(request.url).pathname==='/arena-search'){
   await new Promise(r=>setTimeout(r,2500));
   // Only the local failure-injection test. Full-match mode never injects errors.
   if(this.env.ARENA_LOCAL_FAIL_SEARCH==='1'&&(await request.clone().json()).position?.revision>=1)return Response.json({error:'search_failed'},{status:409});
  }
  return super.fetch(request);
 }
}
export class FriendRoom extends BaseRoom {
 async fetch(request){
  const path=new URL(request.url).pathname;
  if(path==='/__arena-fixture'){
   // Isolated CI fixture grants Lv4 clear only, never a match result or points.
   const owners=await request.json();
   return this.ctx.blockConcurrencyWhile(async()=>{
    await this.ctx.storage.transaction(async tx=>{const p=await tx.get('players-v2');for(const a of p)if(owners.includes(a.id))a.gamerUnitClears={KING:4};await tx.put('players-v2',p);await tx.delete('arena-cpu-schedule-v1')});
    return Response.json({ok:true});
   });
  }
  if(path==='/__arena-inspect'){const match=await this.ctx.storage.get('arena-cpu-match-v1'),slot=await this.ctx.storage.get('arena-broadcast-slot-v1');return Response.json({match:match?{id:match.id,revision:match.battle.revision,turn:match.battle.turn,job:!!match.job,finish:match.finish,levels:Object.values(match.owners).map(s=>s.entry.level)}:null,slot,fumblezSchedule:await this.ctx.storage.get('arena-fumblez-schedule-v1')??null})}
  return super.fetch(request);
 }
}
export default {async fetch(request,env){const path=new URL(request.url).pathname;if(path==='/__arena-local-search'){const stub=env.CPU_VERIFY.get(env.CPU_VERIFY.idFromName('arena-isolated-search-test'));return stub.fetch('https://internal/arena-search',{method:'POST',body:request.body,headers:{'Content-Type':'application/json'}})}if(['/__arena-fixture','/__arena-inspect'].includes(path)){const stub=env.ROOMS.get(env.ROOMS.idFromName('connection-test-v1'));return stub.fetch('https://internal'+path,{method:'POST',body:request.body})}return worker.fetch(request,env)}};`);
const fullMatch=process.env.ARENA_LOCAL_FULL_MATCH==='1';
config.vars={...config.vars,ARENA_LOCAL_FAIL_SEARCH:fullMatch?'0':'1',REAR_SOCIAL_ENABLED:'1',REAR_HOME_PREVIEW:'1',GAMER_SAFEFOCUS_ENABLED:'1',LEVEL_SELECT_ENABLED:'1',ARENA_RELEASE_ENABLED:'1',ARENA_CPU_RELEASE_ENABLED:'1',FUMBLEZ_RELEASE_ENABLED:'1',FUMBLEZ_RELEASE_DATE:'2026-12-08'};
// Many independent simulated clients share the CI loopback IP; production limits remain unchanged.
config.ratelimits=config.ratelimits.map(x=>({...x,simple:{...x.simple,limit:1000}}));
await writeFile(cfg,JSON.stringify(config));await writeFile(community,await readFile('wrangler-community.jsonc','utf8'));
const proc=spawn('./node_modules/.bin/wrangler',['dev','--local','--ip','127.0.0.1','--port','8797','--persist-to',dir,'--config',cfg,'--config',community],{stdio:['ignore','pipe','pipe'],env:{...process.env,WRANGLER_SEND_METRICS:'false'}});
let logs='';for(const s of [proc.stdout,proc.stderr])s.on('data',x=>logs=(logs+x.toString()).slice(-9000));
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function post(path,body,cookie='',origin=base){
 const res=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json','Origin':origin,'Cookie':cookie},body:JSON.stringify(body),signal:AbortSignal.timeout(path==='/__arena-inspect'?65000:10000)});
 return {status:res.status,body:await res.json(),cookie:res.headers.get('set-cookie')};
}
const good=async p=>{const r=await p;assert.equal(r.status,200,JSON.stringify(r));return r};
const call=(s,action,extra={})=>good(post('/test-api/'+action,{code:s.code,token:s.token,...extra}));
const arena=(cookie,action='current',id)=>post('/arena-api',{action,...(id?{id}:{})},cookie);
const stake=(cookie,id,amount,side='white',currency='CHIP')=>post('/arena-api',{action:'stake',id,currency,amount,side},cookie);
const current=async cookie=>(await good(arena(cookie))).body;
const openSocket=(cookie,id,route='/arena-socket')=>{const ws=new WebSocket(base.replace('http:','ws:')+route+'?id='+id,{headers:{Cookie:cookie,Origin:base}}),messages=[];ws.on('message',b=>messages.push(JSON.parse(b.toString())));ws.on('error',()=>{});return {ws,messages}};
async function until(fn){for(let i=0;i<100;i++){const v=fn();if(v)return v;await pause(25)}throw Error('socket event timeout')}
const denied=(cookie,id)=>new Promise((resolve,reject)=>{const ws=new WebSocket(base.replace('http:','ws:')+'/arena-socket?id='+id,{headers:{Cookie:cookie,Origin:base}});ws.on('unexpected-response',(_,r)=>{r.resume();resolve(r.statusCode)});ws.on('error',reject);ws.on('open',()=>{ws.close();reject(Error('unexpected socket acceptance'))})});
async function guest(){
 const r=await fetch(base+'/test?online=1');assert.equal(r.status,200);const c=r.headers.get('set-cookie');assert.ok(c);return c.split(';')[0];
}
async function online(a,b){
 const h=(await good(post('/test-api/match',{},a))).body;assert.equal(h.state,'waiting');
 const g=(await good(post('/test-api/match',{},b))).body;assert.equal(g.state,'matched');
 const host=(await good(post('/test-api/match',{token:h.token}))).body.session;
 assert.equal(host.code,g.session.code);return [host,g.session];
}
async function start([h,g]){
 await call(h,'ready');const ready=(await call(g,'ready')).body;assert.equal(ready.game.phase,'rps');
 await call(h,'hand',{round:ready.game.round,value:'rock'});await call(g,'hand',{round:ready.game.round,value:'scissors'});
 await call(h,'unit',{value:'KING'});await call(g,'unit',{value:'KNIGHT'});await call(h,'side',{value:'white'});
 for(const [index,value] of [[27,'king'],[31,'servant'],[32,'guard'],[33,'fighter']])await call(h,'place',{side:'white',index,value});
 await call(h,'confirm',{side:'white'});
 for(const [index,value] of [[7,'knight'],[1,'scholar'],[2,'general'],[3,'officer']])await call(g,'place',{side:'black',index,value});
 const v=(await call(g,'confirm',{side:'black'})).body;assert.equal(v.game.phase,'battle');return v;
}
try{
 let ready=false;for(let i=0;i<45;i++){try{if((await fetch(base+'/health',{signal:AbortSignal.timeout(1000)})).ok){ready=true;break}}catch{}await pause(1000)}assert.ok(ready,'local worker not ready');
 // Test actual composed mission routes before allowing a production release.
 const homePage=await fetch(base+'/rear-home');assert.equal(homePage.status,200);const homeHtml=await homePage.text();assert.match(homeHtml,/id="characterGuideOpen"/);assert.match(homeHtml,/id="fumblezEntrance"/);assert.match(homeHtml,/id="homePartyGuideNotice"/);assert.match(homeHtml,/id="homeTrainingNotice"/);assert.match(homeHtml,/\/fumblez\?guide=party/);assert.ok(homeHtml.indexOf('id="fumblezEntrance"')<homeHtml.indexOf('id="latestNews"'));
 assert.match(homeHtml,/news-fumblez-launch/);
 const fNews=await fetch(base+'/rear-info/news.html');assert.equal(fNews.status,200);
 const fNewsHtml=await fNews.text();assert.match(fNewsHtml,/id="news-fumblez-launch"/);assert.ok(fNewsHtml.includes(base+'/fumblez'));
 const fSound=await fetch(base+'/rear-info/sound.html');assert.equal(fSound.status,200);
 const fSoundHtml=await fSound.text();assert.match(fSoundHtml,/全22曲。/);assert.ok(fSoundHtml.includes('Fumblez4.mp3'));

 for(const id of ['mission02','mission03','mission04','mission05','mission06','mission07','mission08','mission08win']){
  const page=await fetch(base+'/rear-mission/'+id+'.html');assert.equal(page.status,200,id+' composed mission page');const html=await page.text();
  assert.match(html,/id="missionLevelSelect"/,id+' level selector');
  if(id==='mission03'){assert.match(html,/id="characterGuide"/);assert.match(html,/zaamd-character-mission03-clear/);assert.match(html,/window\.ZaamdMissionGrowthStatus/);}
 }

 const reg=await good(post('/account-api/register',{name:'アリーナ検証騎士',password:'arena local test 123',agreed:true}));
 const member=reg.cookie.split(';')[0],opponent=await guest(),viewer=await guest();
 // Actual public presence API and roster: registered Fumblez user and anonymous spectator.
 await good(post('/rear-presence',{status:'fumblez_edit'},member));
 const rosterPulse=(await good(post('/rear-presence',{status:'waiting'},viewer))).body;
 assert.equal(rosterPulse.roster.find(x=>x.name==='アリーナ検証騎士').status,'fumblez_edit');
 await good(post('/rear-presence',{status:'fumblez_watch'},opponent));
 const watchedRoster=(await good(post('/rear-presence',{status:'waiting'},viewer))).body.roster;
 assert.ok(watchedRoster.some(x=>x.guest&&x.status==='fumblez_watch'));
 assert.equal((await arena('')).status,401);
 assert.equal((await post('/arena-api',{action:'current'},viewer,'https://example.invalid')).status,403);
 assert.deepEqual(await current(viewer),{active:false});
 // Fumblez is still release-gated in production; local flag exercises actual auth and storage.
 const fentry=(cookie,mode,team)=>post('/arena-api',{action:'fumblez-entry',mode,...(team===undefined?{}:{team})},cookie);
 assert.equal((await fentry(viewer,'read')).status,403);
 assert.equal((await post('/arena-api',{action:'fumblez-entry',mode:'enable'},member,'https://example.invalid')).status,403);
 assert.equal((await good(fentry(member,'read'))).body.ready,false);
 assert.equal((await fentry(member,'save',[{machine:'king'},{machine:'king'},{},{}])).status,400);
 for(const machine of ['soldier','guard']){
  const t=[{machine},{machine},{machine},{}];
  assert.deepEqual((await good(fentry(member,'save',t))).body.team,t);
  assert.equal((await fentry(member,'save',Array.from({length:4},()=>({machine})))).status,400);
 }
 assert.equal((await post('/arena-api',{action:'fumblez-entry',mode:'enable',owner:'other'},member)).status,400);
 const saved=await good(fentry(member,'save',[{machine:'knight',pilot:'arts',forms:[0,10,0]},{},{},{}]));
 assert.equal(saved.body.ready,false);assert.equal(saved.body.team[0].machine,'knight');
 const enabled=await good(fentry(member,'enable'));assert.equal(enabled.body.ready,true);
 assert.deepEqual((await good(fentry(member,'read'))).body,enabled.body);
 assert.equal((await good(fentry(member,'disable'))).body.ready,false);
 const atomic=await good(fentry(member,'enable',[{machine:'guard'},{machine:'guard'},{machine:'soldier'},{}]));
 assert.equal(atomic.body.ready,true);assert.equal(atomic.body.team[0].machine,'guard');
 assert.equal((await fentry(member,'enable',[{machine:'king'},{machine:'king'},{},{}])).status,400);
 assert.deepEqual((await good(fentry(member,'read'))).body,atomic.body);
 assert.equal((await good(fentry(member,'disable'))).body.ready,false);
 // Verify the registered streak challenge via the actual Worker and DO.
 const streak=(cookie,mode,extra={})=>post('/arena-api',{action:'fumblez-streak',mode,...extra},cookie);
 assert.equal((await streak(viewer,'start',{team:[{},{},{},{}]})).status,403);
 assert.deepEqual((await good(streak(viewer,'ranking'))).body.top,[]);
 const sr=(await good(streak(member,'start',{team:[{machine:'knight',pilot:'arts',forms:[0,10,0]},{},{},{}]}))).body;
 assert.equal(sr.team.length,4);assert.equal(sr.team[0].machine,'knight');assert.equal(sr.pending.winner,undefined);
 assert.deepEqual((await good(streak(member,'next'))).body,sr);
 assert.equal((await streak(member,'start',{team:[{},{},{},{}]})).status,409);
 assert.equal((await streak(member,'finish',{id:sr.pending.id,winner:'white'})).status,400);
 const sf=(await good(streak(member,'finish',{id:sr.pending.id}))).body;
 assert.deepEqual((await good(streak(member,'finish',{id:sr.pending.id}))).body,sf);
 assert.equal(sf.best,sf.last.winner==='white'?1:0);
 const rank=(await good(streak(viewer,'ranking'))).body.top;
 assert.equal(rank.length,sf.best);if(sf.best)assert.deepEqual(rank[0],{rank:1,name:'アリーナ検証騎士',icon:'guest',streak:1});
 const ended=(await good(streak(member,'end'))).body;assert.equal(ended.team,null);assert.equal(ended.best,sf.best);assert.deepEqual(ended.bestTeam,sf.bestTeam);
 const fpage=await fetch(base+'/fumblez',{headers:{Cookie:member}});assert.equal(fpage.status,200);const fhtml=await fpage.text();assert.match(fhtml,/data-arena-entry="1"/);assert.match(fhtml,/data-fumblez-menu="1"/);assert.match(fhtml,/data-fumblez-streak="1"/);

 assert.deepEqual(await current(viewer),{active:false});
 console.log('Authenticated Fumblez entry API: guest/foreign origin/owner spoof/duplicate rejected, save/enable/read/disable passed.');
 // Private FRIEND never acquires the slot.
 const f=(await good(post('/test-api/create',{},await guest()))).body;
 const fg=(await good(post('/test-api/join',{code:f.code},await guest()))).body;
 await start([f,fg]);assert.deepEqual(await current(viewer),{active:false});
 await call(fg,'leave');await call(f,'leave');
 const noticeSocket=cookie=>{const ws=new WebSocket(base.replace('http:','ws:')+'/arena-notice-socket',{headers:{Cookie:cookie,Origin:base}}),messages=[];ws.on('message',b=>messages.push(JSON.parse(b.toString())));ws.on('error',()=>{});return {ws,messages}};
 const notice=noticeSocket(viewer),ownNotice=noticeSocket(member);await until(()=>notice.ws.readyState===WebSocket.OPEN&&ownNotice.ws.readyState===WebSocket.OPEN);
 const first=await online(member,opponent);
 assert.deepEqual(await current(viewer),{active:false});
 const v=await start(first);assert.equal(v.watch.arena,true);
 const active=await current(viewer);assert.equal(active.active,true);assert.equal(active.kind,'ONLINE');
 assert.deepEqual(Object.keys(active).sort(),['active','id','kind']);
 const announced=await until(()=>notice.messages.find(m=>m.type==='arena-start'));assert.deepEqual({type:announced.type,id:announced.id,kind:announced.kind},{type:'arena-start',id:active.id,kind:'ONLINE'});assert.deepEqual(Object.values(announced.players).map(p=>p.name).sort(),['アリーナ検証騎士','名無しの騎士'].sort());assert.ok(Object.values(announced.players).every(p=>Object.keys(p).sort().join(',')==='icon,name'));assert.equal(ownNotice.messages.length,0);
 assert.equal((await call(first[0],'status')).body.watch.arena,true);
 assert.equal((await arena(viewer,'read',active.id)).status,400); // retired polling route
 assert.equal(await denied(member,active.id),403);
 const intro=(await good(arena(viewer,'intro',active.id))).body;assert.equal(intro.prediction.eligible,false);assert.equal(intro.prediction.enabled,true);assert.deepEqual(Object.keys(intro.profiles.white).sort(),['background','comment','icon','name','qa','unit']);assert.equal(intro.snapshot,undefined);assert.equal((await arena(member,'intro',active.id)).status,403);
 const watcher=await good(post('/account-api/register',{name:'観戦検証騎士',password:'arena test watcher 123',agreed:true}));const wc=watcher.cookie.split(';')[0];
 const beforeIntro=(await good(arena(wc,'intro',active.id))).body;assert.equal(beforeIntro.prediction.enabled,true);
 const ordinary=await good(post('/rear-watch-api',{action:'read',id:active.id},wc));assert.equal(ordinary.body.snapshot.id,active.id);
 const afterIntro=(await good(arena(wc,'intro',active.id))).body;assert.equal(afterIntro.prediction.eligible,false);
 await good(post('/rear-watch-api',{action:'leave',id:active.id},wc));
 const ordinaryLive=openSocket(wc,active.id,'/rear-watch-socket');const ordinaryInitial=await until(()=>ordinaryLive.messages.find(m=>m.type==='board'));assert.equal(ordinaryInitial.snapshot.revision,v.game.battle.revision);
 const live=openSocket(viewer,active.id);
 const initial=await until(()=>live.messages.find(m=>m.type==='board'));assert.equal(initial.snapshot.revision,v.game.battle.revision);
 assert.equal(initial.snapshot.cells.length,35);assert.equal(initial.profiles.white.name,'アリーナ検証騎士');assert.deepEqual(Object.keys(initial.profiles.white).sort(),['background','comment','icon','name','qa','unit']);assert.equal(await denied(viewer,active.id),429);
 live.ws.send('nice');const cheer=await until(()=>live.messages.find(m=>m.type==='nice'));assert.equal(cheer.name,'名無しの騎士');assert.equal(cheer.seq,1);assert.equal((await until(()=>live.messages.find(m=>m.type==='nice-remaining'))).remaining,1);
 const other=openSocket(await guest(),active.id);const joined=await until(()=>other.messages.find(m=>m.type==='board'));assert.equal(joined.niceRemaining,2);assert.ok(joined.cooldownMs>0);
 other.ws.send('nice');const rejected=await until(()=>other.messages.find(m=>m.type==='nice-remaining'));assert.equal(rejected.remaining,2);assert.ok(rejected.cooldownMs>0);
 live.ws.send('nice');await until(()=>live.messages.filter(m=>m.type==='nice-remaining').length>=2);assert.equal(live.messages.filter(m=>m.type==='nice-remaining').at(-1).remaining,1);assert.equal(live.messages.filter(m=>m.type==='nice').length,1);
 await pause(5100);live.ws.send('nice');await until(()=>live.messages.some(m=>m.type==='nice'&&m.seq===2));assert.equal((await until(()=>other.messages.find(m=>m.type==='nice'&&m.seq===2))).cooldownMs,5000);live.ws.send('nice');await until(()=>live.messages.some(m=>m.type==='nice-remaining'&&m.remaining===0));other.ws.close(1000,'viewer_done');
 const withCheer=(await call(first[0],'status')).body;assert.equal(withCheer.watch.nice.length,2);assert.equal(withCheer.watch.nice[0].seq,1);assert.equal(withCheer.game.battle.revision,v.game.battle.revision);await pause(100);assert.equal(live.messages.filter(m=>m.type==='nice').length,2);
 const hostState=withCheer.game.battle;
 const command=legal(hostState).find(x=>x.kind==='move');assert.ok(command);
 const moved=(await call(first[0],'battle',{command,revision:hostState.revision})).body.game.battle;
 const pushed=await until(()=>live.messages.find(m=>m.type==='board'&&m.snapshot.revision===moved.revision));assert.deepEqual(pushed.snapshot.cells.map(c=>c.map(p=>p.k)),moved.cells.map(c=>c.map(p=>p.k)));
 const ordinaryPushed=await until(()=>ordinaryLive.messages.find(m=>m.type==='board'&&m.snapshot.revision===moved.revision));assert.deepEqual(ordinaryPushed.snapshot,pushed.snapshot);assert.equal(ordinaryPushed.snapshot.lastAction.kind,'move');ordinaryLive.ws.close(1000,'viewer_done');
 const beforeCount=live.messages.filter(m=>m.type==='board').length;await call(first[0],'status');await pause(150);assert.equal(live.messages.filter(m=>m.type==='board').length,beforeCount);
 // The second match starts while the first occupies the arena.
 const second=await online(wc,await guest()),v2=await start(second);
 assert.equal(v2.watch.arena,undefined);assert.deepEqual(await current(viewer),active);assert.equal(notice.messages.length,1);
 await call(first[1],'leave');
 const final=await until(()=>live.messages.find(m=>m.type==='board'&&m.snapshot.result));assert.equal(final.snapshot.result.winner,'white');live.ws.close(1000,'viewer_done');
 // Terminal sockets must release their seat even while the local proxy completes the close handshake.
 console.log('Terminal board received; client close requested, state',live.ws.readyState);
 const finished=(await call(first[0],'status')).body;assert.equal(finished.game.battle.result.winner,'white');assert.equal(finished.rewards.win,10);
 assert.deepEqual(await current(viewer),{active:false}); // no retroactive selection
 const balance=(await good(post('/account-api/profile',{},member))).body.player;
 assert.equal(balance.chips,reg.body.player.chips+10);assert.equal(balance.wins,reg.body.player.wins+1);
 await call(first[0],'status');const again=(await good(post('/account-api/profile',{},member))).body.player;
 assert.equal(again.chips,balance.chips);assert.equal(again.wins,balance.wins);
 await call(first[0],'leave');
 // New start can acquire the free slot despite the old second match continuing.
 const third=await online(await guest(),await guest());const v3=await start(third);
 assert.equal(v3.watch.arena,true);const next=await current(viewer);assert.equal(next.active,true);assert.notEqual(next.id,active.id);
 assert.equal((await until(()=>notice.messages.find(m=>m.id===next.id))).kind,'ONLINE');assert.equal(notice.messages.length,2);notice.ws.close(1000);ownNotice.ws.close(1000);
 const positive=(await good(arena(member,'intro',next.id))).body;assert.equal(positive.prediction.eligible,true);assert.equal(positive.prediction.wallet.chips,10);assert.ok(positive.prediction.remainingMs>0);assert.ok(positive.prediction.remainingMs<=30000);
 const reenter=(await good(arena(member,'intro',next.id))).body;assert.ok(reenter.prediction.remainingMs<=positive.prediction.remainingMs);
 await good(post('/rear-watch-api',{action:'read',id:next.id},member));assert.equal((await good(arena(member,'intro',next.id))).body.prediction.eligible,false);await good(post('/rear-watch-api',{action:'leave',id:next.id},member));
 const nextLive=openSocket(viewer,next.id);await until(()=>nextLive.messages.find(m=>m.type==='board'));
 assert.equal((await call(second[0],'status')).body.watch.arena,undefined);
 await call(second[1],'leave');await call(second[0],'leave');
 const wsIntro=(await good(arena(wc,'intro',next.id))).body;assert.equal(wsIntro.prediction.eligible,true);const accountLive=openSocket(wc,next.id);await until(()=>accountLive.messages.find(m=>m.type==='board'));assert.equal((await good(arena(wc,'intro',next.id))).body.prediction.eligible,false);
 await call(third[1],'leave');await until(()=>accountLive.messages.find(m=>m.type==='board'&&m.snapshot.result));accountLive.ws.close(1000,'viewer_done');await until(()=>nextLive.messages.find(m=>m.type==='board'&&m.snapshot.result));nextLive.ws.close(1000,'viewer_done');assert.deepEqual(await current(viewer),{active:false});
 await call(third[0],'leave');
 assert.deepEqual(await current(viewer),{active:false});
 // Isolated actual point transaction: earn via real PvP above; never seed a live account.
 const fourth=await online(await guest(),await guest());await start(fourth);const fourthId=(await current(viewer)).id;
 assert.equal((await stake(viewer,fourthId,1)).status,403);
 assert.equal((await stake(member,fourthId,1)).status,409); // no intro yet
 const wallet=(await good(arena(member,'intro',fourthId))).body.prediction.wallet;assert.equal(wallet.chips,10);
 assert.equal((await stake(member,fourthId,11)).status,409);assert.equal((await stake(member,fourthId,0)).status,409);
 const a=await good(stake(member,fourthId,7));assert.equal(a.body.wallet.chips,3);assert.equal(a.body.wallet.chipAllowance,43);
 const receipt=(await good(arena(member,'receipt',fourthId))).body;assert.deepEqual(receipt.stake,{currency:'CHIP',amount:7,side:'white'});assert.equal(receipt.outcome,'ACTIVE');assert.equal((await good(arena(wc,'receipt',fourthId))).body.accepted,false);assert.equal((await arena(viewer,'receipt',fourthId)).status,403);
 assert.equal((await stake(member,fourthId,7)).status,409);assert.equal((await good(post('/account-api/profile',{},member))).body.player.chips,3);
 await good(arena(wc,'intro',fourthId));await good(stake(wc,fourthId,5,'black'));
 const memberLive=openSocket(member,fourthId);assert.equal((await until(()=>memberLive.messages.find(m=>m.type==='board'))).hasPrediction,true);assert.equal((await stake(member,fourthId,1)).status,409);
 const absent=openSocket(wc,fourthId);assert.equal((await until(()=>absent.messages.find(m=>m.type==='board'))).hasPrediction,true);const witness=openSocket(viewer,fourthId);assert.equal((await until(()=>witness.messages.find(m=>m.type==='board'))).hasPrediction,false);
 memberLive.ws.close(1000,'viewer_done');absent.ws.close(1000,'viewer_done');await until(()=>witness.messages.some(m=>m.type==='audience'&&m.audience.length===1));
 const rejoined=openSocket(member,fourthId);assert.equal((await until(()=>rejoined.messages.find(m=>m.type==='board'))).hasPrediction,true);assert.equal((await good(arena(member,'intro',fourthId))).body.prediction.eligible,false);assert.equal((await stake(member,fourthId,1)).status,409);
 await call(fourth[1],'leave');await until(()=>rejoined.messages.find(m=>m.type==='board'&&m.snapshot.result));rejoined.ws.close(1000,'viewer_done');witness.ws.close(1000,'viewer_done');const absentReceipt=(await good(arena(wc,'receipt',fourthId))).body;assert.equal(absentReceipt.outcome,'NO_CONTEST');assert.deepEqual(absentReceipt.credit,{chip:5,expect:0});
 assert.equal((await good(post('/account-api/profile',{},member))).body.player.chips,10);assert.equal((await good(post('/account-api/profile',{},wc))).body.player.chips,10);const refund=(await good(arena(member,'receipt',fourthId))).body;assert.equal(refund.outcome,'NO_CONTEST');assert.deepEqual(refund.credit,{chip:7,expect:0});
 await call(fourth[0],'status');assert.equal((await good(post('/account-api/profile',{},member))).body.player.chips,10);await call(fourth[0],'leave');
 const fifth=await online(await guest(),await guest());await start(fifth);const fifthId=(await current(viewer)).id;const after=(await good(arena(member,'intro',fifthId))).body.prediction.wallet;assert.equal(after.chips,10);assert.equal(after.chipAllowance,43);assert.equal((await good(arena(member,'receipt',fourthId))).body.outcome,'NO_CONTEST');await call(fifth[1],'leave');await call(fifth[0],'leave');
 // Real legal actions reach a normal crown victory, without changing clocks,
 // injecting a result, or relying on spectator presence. Both actors cooperate
 // deliberately in this test fixture; it is not a gameplay-strength test.
 async function decisiveWhite(pair,initial){
  let b=initial.game.battle;
  const turn=async(seat,command)=>{
   const s=(await call(seat,'status',{dialogue:false})).body.game.battle;
   assert.ok(legal(s).some(a=>JSON.stringify(a)===JSON.stringify(command)),JSON.stringify(command));
   await pause(Math.max(0,s.startedAt-Date.now())+80);
   b=(await call(seat,'battle',{command,revision:s.revision,dialogue:false})).body.game.battle;
  };
  await turn(pair[0],{kind:'move',a:27,b:17});
  await turn(pair[1],{kind:'core_level',a:0,b:2});
  await turn(pair[0],{kind:'melee',a:17,b:7});
  assert.deepEqual(b.result,{winner:'white',reason:'王冠3'});
 }
 const sixth=await online(await guest(),await guest()),v6=await start(sixth),sixthId=(await current(viewer)).id;
 await good(arena(member,'intro',sixthId));await good(stake(member,sixthId,7,'white'));
 await good(arena(wc,'intro',sixthId));await good(stake(wc,sixthId,5,'white'));
 const leaving=openSocket(member,sixthId);assert.equal((await until(()=>leaving.messages.find(m=>m.type==='board'))).hasPrediction,true);
 leaving.ws.close(1000,'viewer_done');
 // wc predicts but never opens the board; member leaves and never returns.
 await decisiveWhite(sixth,v6);
 const earned=(await good(arena(member,'receipt',sixthId))).body,earnedOther=(await good(arena(wc,'receipt',sixthId))).body;
 assert.equal(earned.outcome,'CORRECT');assert.deepEqual(earned.credit,{chip:7,expect:7});assert.equal(earned.wallet.chips,10);assert.equal(earned.wallet.expect,7);
 assert.equal(earnedOther.outcome,'CORRECT');assert.deepEqual(earnedOther.credit,{chip:5,expect:5});assert.equal(earnedOther.wallet.expect,5);
 await call(sixth[0],'status');assert.deepEqual((await good(arena(member,'receipt',sixthId))).body,earned);
 await call(sixth[0],'leave');await call(sixth[1],'leave');
 const seventh=await online(await guest(),await guest()),v7=await start(seventh),seventhId=(await current(viewer)).id;
 const expectIntro=(await good(arena(member,'intro',seventhId))).body.prediction;
 assert.equal(expectIntro.wallet.expect,7);assert.equal(expectIntro.wallet.chipAllowance,36);
 assert.equal((await stake(member,seventhId,8,'white','EXPECT')).status,409);
 const spent=(await good(stake(member,seventhId,4,'white','EXPECT'))).body;assert.equal(spent.wallet.expect,3);
 await good(arena(wc,'intro',seventhId));await good(stake(wc,seventhId,3,'black','EXPECT'));
 await decisiveWhite(seventh,v7);
 const won=(await good(arena(member,'receipt',seventhId))).body,lost=(await good(arena(wc,'receipt',seventhId))).body;
 assert.equal(won.outcome,'CORRECT');assert.deepEqual(won.credit,{chip:0,expect:8});assert.equal(won.wallet.expect,11);assert.equal(won.wallet.chips,10);assert.equal(won.wallet.chipAllowance,36);
 assert.equal(lost.outcome,'INCORRECT');assert.deepEqual(lost.credit,{chip:0,expect:0});assert.equal(lost.wallet.expect,2);
 await call(seventh[0],'status');assert.deepEqual((await good(arena(member,'receipt',seventhId))).body,won);
 await call(seventh[0],'leave');await call(seventh[1],'leave');
 // Real authenticated CPU entry API: no unlock by claiming a level.
 const owner=(await good(post('/account-api/profile',{},member))).body.progressOwner;
 const entry={version:1,unit:'KING',level:5,evidence:[['h:0000000000000001',1]]};
 const cpu=(cookie,mode,extra={})=>post('/arena-api',{action:'cpu-entry',mode,owner,...extra},cookie);
 assert.equal((await cpu(viewer,'read')).status,403);
 assert.equal((await cpu(wc,'enable')).status,400);
 assert.deepEqual((await good(cpu(member,'read'))).body,{enabled:true,units:[]});
 assert.equal((await good(cpu(member,'enable'))).body.automatic,true);
 assert.equal((await cpu(member,'publish',{entry})).body.error,'arena_level_locked');
 assert.deepEqual((await good(cpu(member,'disable'))).body,{enabled:true,automatic:true});
 // Exercise the actual workerd isolated search instance, never the room DO.
 const initialPosition=v6.game.battle;
 const searchInput={position:initialPosition,entry:{version:1,unit:'KING',level:5,evidence:[]}};
 const search=async input=>{const start=performance.now(),r=await fetch(base+'/__arena-local-search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input),signal:AbortSignal.timeout(65000)});return {status:r.status,body:await r.json(),ms:Math.round(performance.now()-start)}};
 assert.equal((await search({...searchInput,entry:{...searchInput.entry,level:4}})).status,409);
 const actual=await search(searchInput);assert.equal(actual.status,200,JSON.stringify(actual));
 assert.ok(legal(initialPosition).some(m=>JSON.stringify(m)===JSON.stringify(actual.body.move)));assert.ok(actual.body.depth>=1);assert.ok(actual.body.nodes<=120001);
 console.log('ARENA_WORKER_LV5_BENCH '+JSON.stringify({wallMs:actual.ms,depth:actual.body.depth,nodes:actual.body.nodes}));
 assert.equal((await post('/arena-search',searchInput,member)).status,404);
 const ranking=(await good(arena(member,'ranking'))).body;assert.deepEqual(ranking.top,[{rank:1,name:'アリーナ検証騎士',expect:11},{rank:2,name:'観戦検証騎士',expect:2}]);assert.deepEqual(ranking.self,{rank:1,expect:11});const publicRank=(await good(arena(viewer,'ranking'))).body;assert.deepEqual(publicRank.top,ranking.top);assert.equal(publicRank.self,null);assert.deepEqual((await good(arena(wc,'ranking'))).body.self,{rank:2,expect:2});
 // A separate registered spectator obtains CHIP from a real PvP victory.
 const cpuSpectator=(await good(post('/account-api/register',{name:'CPU観戦者',password:'arena local spectator 123',agreed:true}))).cookie.split(';')[0];
 const funding=await online(cpuSpectator,await guest());await start(funding);await call(funding[1],'leave');await call(funding[0],'status');await call(funding[0],'leave');
 assert.equal((await good(post('/account-api/profile',{},cpuSpectator))).body.player.chips,10);
 const cpuNotice=noticeSocket(viewer);await until(()=>cpuNotice.ws.readyState===WebSocket.OPEN);
 // Positive publication and actual scheduled first turn in isolated workerd.
 // Synthetic unlock fixture only; real authenticated automatic publish/presence and real search.
 const owner2=(await good(post('/account-api/profile',{},wc))).body.progressOwner;
 await good(post('/__arena-fixture',[owner,owner2]));
 for(const [cookie,ownerId] of [[member,owner],[wc,owner2]]){
  await good(post('/arena-api',{action:'cpu-entry',mode:'publish',owner:ownerId,entry},cookie));
 }
 const inspect=async()=>(await good(post('/__arena-inspect',{}))).body;
 // Ensure three distinct fresh anonymous viewers in addition to the two owners.
 for(let i=0;i<3;i++)await good(post('/rear-presence',{status:'waiting'},await guest()));
 await good(post('/rear-presence',{status:'waiting'},member));
 await good(post('/rear-presence',{status:'waiting'},wc));
 // First presence may have recorded no pair, so clear only that fixture cooldown,
 // not a live match or ledger, then exercise a fresh authenticated pulse.
 if(!(await inspect()).match){
  await good(post('/__arena-fixture',[owner,owner2]));
  await good(post('/rear-presence',{status:'waiting'},wc));
 }
 const started=await inspect();assert.equal(started.slot.kind,'CPU');assert.equal(started.match.revision,0);assert.deepEqual(started.match.levels,[5,5]);
 const cpuId=started.slot.id;
 assert.deepEqual(await current(viewer),{active:true,id:cpuId,kind:'CPU'});
 const noticeEvent=await until(()=>cpuNotice.messages.find(m=>m.id===cpuId));assert.equal(noticeEvent.kind,'CPU');assert.deepEqual(Object.values(noticeEvent.players).map(p=>p.name).sort(),['アリーナ検証騎士','観戦検証騎士'].sort());assert.ok(Object.values(noticeEvent.players).every(p=>Object.keys(p).sort().join(',')==='icon,name'));cpuNotice.ws.close(1000);
 const ownerIntro=(await good(arena(member,'intro',cpuId))).body;assert.equal(ownerIntro.prediction.eligible,false);
 assert.equal((await stake(member,cpuId,1)).status,409);
 const thirdIntro=(await good(arena(cpuSpectator,'intro',cpuId))).body;
 assert.equal(thirdIntro.prediction.eligible,true);assert.equal(thirdIntro.kind,'CPU');assert.equal(thirdIntro.snapshot,undefined);
 assert.deepEqual(Object.keys(thirdIntro.profiles.white).sort(),['background','comment','icon','name','qa','unit']);
 await good(stake(cpuSpectator,cpuId,5));const cpuWatch=openSocket(cpuSpectator,cpuId);
 const firstBoard=await until(()=>cpuWatch.messages.find(m=>m.type==='board'));assert.equal(firstBoard.hasPrediction,true);assert.equal(firstBoard.snapshot.cells.length,35);
 assert.equal((await good(arena(cpuSpectator,'intro',cpuId))).body.prediction.eligible,false);
 assert.equal((await stake(cpuSpectator,cpuId,1)).status,409);
 const ownerWatch=openSocket(member,cpuId);await until(()=>ownerWatch.messages.find(m=>m.type==='board'));
 cpuWatch.ws.send('nice');assert.equal((await until(()=>cpuWatch.messages.find(m=>m.type==='nice'))).seq,1);
 // A human game can still start and play, but cannot steal the CPU broadcast.
 const overlap=await online(await guest(),await guest());await start(overlap);
 assert.equal((await inspect()).slot.id,started.slot.id);
 let cpuAdvanced=false,checkedDuringSearch=false;
 for(let i=0;i<100;i++){
  const state=await inspect();
  if(state.match?.job&&!checkedDuringSearch){const t=performance.now();await call(overlap[0],'status');assert.ok(performance.now()-t<2000,'human status blocked during isolated async search wait');checkedDuringSearch=true}
  if(state.match?.revision>=1){cpuAdvanced=true;break}
  if(state.match?.finish)throw Error('CPU arena unexpectedly ended '+JSON.stringify(state.match.finish));
  await pause(1000);
 }
 assert.ok(cpuAdvanced,'CPU first turn not completed');assert.ok(checkedDuringSearch,'CPU job not observed during injected async latency');assert.equal((await inspect()).slot.id,started.slot.id);
 const cpuPushed=await until(()=>cpuWatch.messages.find(m=>m.type==='board'&&m.snapshot.revision>=1));assert.equal(cpuPushed.snapshot.id,cpuId);cpuWatch.ws.close(1000);
 assert.equal((await good(arena(cpuSpectator,'receipt',cpuId))).body.outcome,'ACTIVE');
 await call(overlap[0],'leave');await call(overlap[1],'leave');
 // The predicting spectator has left. Wait for the server to settle without them.
 let terminal=null;
 const endBy=Date.now()+(fullMatch?22*60000:90000);
 while(Date.now()<endBy){
  terminal=ownerWatch.messages.find(m=>m.type==='ended'||m.type==='board'&&m.snapshot.result);
  const state=await inspect();
  if(terminal&&!state.match)break;
  await pause(1000);
 }
 assert.ok(terminal,'CPU terminal broadcast missing');assert.equal((await inspect()).match,null,'CPU terminal match not released');
 const cpuReceipt=(await good(arena(cpuSpectator,'receipt',cpuId))).body;
 const whiteWon=terminal.type==='board'&&terminal.snapshot.result.winner==='white',blackWon=terminal.type==='board'&&terminal.snapshot.result.winner==='black';
 const winner=whiteWon?thirdIntro.profiles.white.name:blackWon?thirdIntro.profiles.black.name:null;
 if(!fullMatch)assert.equal(terminal.reason,'NO_CONTEST','injected technical failure must cancel');
 if(winner){
  assert.equal(cpuReceipt.outcome,whiteWon?'CORRECT':'INCORRECT');
  assert.deepEqual(cpuReceipt.credit,whiteWon?{chip:5,expect:5}:{chip:0,expect:0});
 }else{
  assert.equal(terminal.reason,'NO_CONTEST');assert.equal(cpuReceipt.outcome,'NO_CONTEST');assert.deepEqual(cpuReceipt.credit,{chip:5,expect:0});
 }
 assert.equal(cpuReceipt.wallet.chips,blackWon?5:10);assert.equal(cpuReceipt.wallet.expect,whiteWon?5:0);
 const finalRanking=(await good(arena(member,'ranking'))).body.top;
 assert.equal(finalRanking.find(x=>x.name==='アリーナ検証騎士').expect,11+(winner==='アリーナ検証騎士'?5:0));
 assert.equal(finalRanking.find(x=>x.name==='観戦検証騎士').expect,2+(winner==='観戦検証騎士'?5:0));
 assert.deepEqual((await good(arena(cpuSpectator,'receipt',cpuId))).body,cpuReceipt);
 assert.deepEqual(await current(viewer),{active:false});
 ownerWatch.ws.close(1000);
 // Real Fumblez lifecycle on the same isolated DO, with no injected result or altered clock.
 // Use fixed dice allocations to keep the automatic match reasonably bounded.
 const teamA=[{machine:'general',pilot:'bull',dice:[0,0,10]},{machine:'emperor',pilot:'arts',dice:[0,0,10]},{machine:'officer',pilot:'arkin',dice:[0,0,10]},{machine:'soldier',pilot:'gil',dice:[0,0,10]}];
 const teamB=[{machine:'guard',pilot:'fan',dice:[0,10,0]},{machine:'guard',pilot:'shield',dice:[0,10,0]},{machine:'soldier',pilot:'ray',dice:[0,10,0]},{machine:'king',pilot:'cannon',dice:[0,10,0]}];
 const fNotice=noticeSocket(viewer);await until(()=>fNotice.ws.readyState===WebSocket.OPEN);
 const humanConflict=process.env.FUMBLEZ_LOCAL_HUMAN_CONFLICT==='1';
 let fb=null,competingHuman=null;
 for(let i=0;i<3;i++)await good(post('/rear-presence',{status:'waiting'},await guest()));
 if(humanConflict){
  // Establish fresh presence before enabling either team, then let the real
  // no-pair cooldown elapse without another registered pulse.
  await good(post('/rear-presence',{status:'waiting'},member));
  await good(post('/rear-presence',{status:'waiting'},wc));
  const meta=(await inspect()).fumblezSchedule;
  assert.equal(meta.lastKind,'ZAAMD');
  await pause(Math.max(0,(meta.nextCheckAt??0)-Date.now())+100);
  await good(fentry(member,'enable',teamA));await good(fentry(wc,'enable',teamB));
  assert.deepEqual(await current(viewer),{active:false});
  competingHuman=await online(await guest(),await guest());
  const startedHuman=await start(competingHuman);
  assert.equal(startedHuman.game.phase,'battle');
  assert.equal(startedHuman.watch.arena,undefined,'human match must play without taking Fumblez alternating slot');
  fb=await current(viewer);
  assert.equal(fb.kind,'FUMBLEZ');
  console.log('FUMBLEZ_HUMAN_ALTERNATION actual human start gives next broadcast to eligible Fumblez');
 }else{
  await good(fentry(member,'enable',teamA));await good(fentry(wc,'enable',teamB));
  const launchBy=Date.now()+75000;
  while(Date.now()<launchBy){
   await good(post('/rear-presence',{status:'waiting'},member));await good(post('/rear-presence',{status:'waiting'},wc));
   const c=await current(viewer);if(c.active){assert.equal(c.kind,'FUMBLEZ');fb=c;break;}
   await pause(5000);
  }
 }
 assert.ok(fb,'Fumblez automatic scheduling failed');const fid=fb.id;
 assert.equal((await until(()=>fNotice.messages.find(m=>m.id===fid))).kind,'FUMBLEZ');fNotice.ws.close(1000);
 const fview=(cookie,cursor=0)=>good(post('/arena-api',{action:'fumblez-view',id:fid,cursor},cookie));
 const introView=(await fview(viewer)).body;
 assert.equal(introView.winner,undefined);assert.deepEqual(introView.events,[]);
 assert.equal(introView.owners,undefined);assert.ok(introView.cards.black.every(c=>Object.keys(c).sort().join(',')==='machine,pilot'));
 assert.equal((await stake(viewer,fid,1)).status,403);
 assert.equal((await stake(cpuSpectator,fid,1)).status,409);
 await pause(Math.max(0,introView.introAt-Date.now())+100);
 assert.equal((await good(arena(member,'intro',fid))).body.prediction.eligible,false);
 assert.equal((await good(arena(wc,'intro',fid))).body.prediction.eligible,false);
 const prediction=(await good(arena(cpuSpectator,'intro',fid))).body;
 assert.equal(prediction.prediction.eligible,true);assert.equal(prediction.winner,undefined);assert.deepEqual(prediction.events,[]);
 const stakeBefore=prediction.prediction.wallet;
 const fStake=await good(stake(cpuSpectator,fid,1,'white'));assert.equal(fStake.body.wallet.chips,stakeBefore.chips-1);
 assert.equal((await stake(cpuSpectator,fid,1,'white')).status,409);
 // Saving a new team and turning readiness off cannot mutate the active snapshot.
 await good(fentry(member,'save',[{machine:'knight'},{},{},{}]));
 await good(fentry(member,'disable'));await good(fentry(wc,'disable'));
 assert.deepEqual((await fview(viewer)).body.cards,introView.cards);
 if(competingHuman){await call(competingHuman[1],'leave');await call(competingHuman[0],'leave');}
 const fOverlap=await online(await guest(),await guest());const fOverlapStart=await start(fOverlap);
 assert.equal(fOverlapStart.watch.arena,undefined);assert.equal((await current(viewer)).id,fid);
 await call(fOverlap[1],'leave');await call(fOverlap[0],'leave');
 await pause(Math.max(0,introView.startsAt-Date.now())+100);
 assert.equal((await stake(cpuSpectator,fid,1)).status,409);
 const activeView=(await fview(viewer)).body;assert.ok(activeView.events.length);assert.equal(activeView.winner,undefined);
 const reaction=(await good(post('/arena-api',{action:'fumblez-nice',id:fid},viewer))).body;
 assert.equal(reaction.ok,true);assert.equal(reaction.remaining,1);
 const deniedReaction=(await good(post('/arena-api',{action:'fumblez-nice',id:fid},viewer))).body;assert.equal(deniedReaction.ok,false);
 // The predictor leaves; the actual scheduled alarm settles without any spectator.
 let finalReceipt=null;
 const fEndBy=Date.now()+900000;
 while(Date.now()<fEndBy){
  const receipt=(await good(arena(cpuSpectator,'receipt',fid))).body;
  if(['CORRECT','INCORRECT'].includes(receipt.outcome)){finalReceipt=receipt;break;}
  await pause(5000);
 }
 assert.ok(finalReceipt,'Fumblez scheduled settlement did not finish');
 let fCursor=0,terminalView;for(let i=0;i<20;i++){
  terminalView=(await fview(viewer,fCursor)).body;fCursor=terminalView.nextCursor;
  if(terminalView.phase==='finished')break;
 }
 assert.equal(terminalView.phase,'finished');
 assert.equal(finalReceipt.outcome,terminalView.winner==='white'?'CORRECT':'INCORRECT');
 assert.equal(finalReceipt.wallet.chips,stakeBefore.chips-(terminalView.winner==='white'?0:1));
 assert.equal(finalReceipt.wallet.expect,stakeBefore.expect+(terminalView.winner==='white'?1:0));
 assert.deepEqual((await good(arena(cpuSpectator,'receipt',fid))).body,finalReceipt);
 assert.deepEqual(await current(viewer),{active:false});
 console.log('FUMBLEZ_WORKER_FULL '+JSON.stringify({id:fid,winner:terminalView.winner,events:fCursor,receipt:finalReceipt.outcome}));
 console.log('Fumblez actual Worker: authenticated automatic selection, shared slot, pre-start privacy, snapshot, NICE, alarm settlement and replay passed');
 console.log('ARENA_CPU_TERMINAL '+JSON.stringify({fullMatch,terminal:terminal.type,result:terminal.snapshot?.result??terminal.reason,cpuReceipt:cpuReceipt.outcome,winner}));
 console.log('ARENA_CPU_RUNTIME first real Lv5 turn, actual authenticated snapshot publication, shared-slot exclusion, responsive human status during injected async search latency passed');
 console.log('Normal crown result: absent spectator CHIP return and EXPECT reward, no-view prediction, EXPECT reuse, loss and exactly-once settlement passed');
 console.log('ARENA actual local Worker: private exclusion, immediate acquisition, single slot, no late selection, release/reacquire, public projection, participant lock, exactly-once 10 CHIP and PvP stats passed');
}catch(e){console.error(logs);throw e}
finally{proc.kill();await pause(600);await rm(dir,{recursive:true,force:true});await rm(cfg,{force:true});await rm(community,{force:true});await rm(harness,{force:true})}
