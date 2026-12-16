// Isolated local Worker + DO: no production account or balance access.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {simulate} from './fumblez/engine.mjs';
const dir=await mkdtemp(join(tmpdir(),'fumblez-expansion-')),base='http://127.0.0.1:8798';
const cfg='wrangler-fumblez.local-test.jsonc',community='wrangler-community.fumblez-test.jsonc',harness='fumblez-worker.local-test-harness.mjs';
const config=JSON.parse(await readFile('wrangler.jsonc','utf8'));
config.main=harness;
await writeFile(harness,`import worker,{FriendRoom as BaseRoom,CpuReplayVerifier} from './friend-worker.js';
export {CpuReplayVerifier};
export class FriendRoom extends BaseRoom {
 async fetch(request){
  if(new URL(request.url).pathname==='/__shop-fixture'){
   return this.ctx.blockConcurrencyWhile(async()=>{
    await this.ctx.storage.transaction(async tx=>{const players=await tx.get('players-v2');const p=players.find(p=>p.name==='交換検証');if(!p)throw Error('missing fixture');p.chips=200;p.expect=100;await tx.put('players-v2',players);});
    return Response.json({ok:true});
   });
  }
  if(new URL(request.url).pathname==='/__reward-fixture'){
   const {count,winner}=await request.json();
   return this.ctx.blockConcurrencyWhile(async()=>{
    await this.ctx.storage.transaction(async tx=>{const players=await tx.get('players-v2');const p=players.find(p=>p.name==='交換検証');const key='fumblez-streak-v1:'+p.id;const run=await tx.get(key);if(!run?.team)throw Error('missing active run');run.current=count;run.best=count;run.bestTeam=run.team;run.pending.winner=winner;await tx.put(key,run);});
    return Response.json({ok:true});
   });
  }
  return super.fetch(request);
 }
}
export default {async fetch(request,env){if(['/__shop-fixture','/__reward-fixture'].includes(new URL(request.url).pathname)){const stub=env.ROOMS.get(env.ROOMS.idFromName('connection-test-v1'));return stub.fetch('https://internal'+new URL(request.url).pathname,{method:'POST',body:request.body});}return worker.fetch(request,env)}};`);
config.vars={...config.vars,REAR_SOCIAL_ENABLED:'1',REAR_HOME_PREVIEW:'1',GAMER_SAFEFOCUS_ENABLED:'1',LEVEL_SELECT_ENABLED:'1',ARENA_RELEASE_ENABLED:'1',ARENA_CPU_RELEASE_ENABLED:'1',FUMBLEZ_RELEASE_ENABLED:'1',FUMBLEZ_RELEASE_DATE:'2026-12-08',FUMBLEZ_EXPANSION_ENABLED:'1',FUMBLEZ_CUSTOMIZATION_ENABLED:'1',...(process.env.FUMBLEZ_PATCH_TEST==='1'||['1','2','3','4','5','6','7','8','9','10','11','12','13','14','15','16','17','18'].includes(process.env.FUMBLEZ_CPU_TEST)?{FUMBLEZ_PATCHES_ENABLED:'1'}:{}),...(['1','2','3','4','5','6','7','8','9','10','11','12','13','14','15','16','17','18'].includes(process.env.FUMBLEZ_CPU_TEST)?{FUMBLEZ_CPU_CUSTOMIZATION_ENABLED:process.env.FUMBLEZ_CPU_TEST}:{})};
const rulesVersion=process.env.FUMBLEZ_CPU_TEST==='18'?23:process.env.FUMBLEZ_CPU_TEST==='17'?22:process.env.FUMBLEZ_CPU_TEST==='16'?21:process.env.FUMBLEZ_CPU_TEST==='15'?20:process.env.FUMBLEZ_CPU_TEST==='14'?19:process.env.FUMBLEZ_CPU_TEST==='13'?18:process.env.FUMBLEZ_CPU_TEST==='12'?17:process.env.FUMBLEZ_CPU_TEST==='11'?16:process.env.FUMBLEZ_CPU_TEST==='10'?15:process.env.FUMBLEZ_CPU_TEST==='9'?14:process.env.FUMBLEZ_CPU_TEST==='8'?13:process.env.FUMBLEZ_CPU_TEST==='7'?12:process.env.FUMBLEZ_CPU_TEST==='6'?11:process.env.FUMBLEZ_CPU_TEST==='5'?10:process.env.FUMBLEZ_CPU_TEST==='4'?9:process.env.FUMBLEZ_CPU_TEST==='3'?8:process.env.FUMBLEZ_CPU_TEST==='2'?7:process.env.FUMBLEZ_CPU_TEST==='1'?6:process.env.FUMBLEZ_PATCH_TEST==='1'?5:4;
config.ratelimits=config.ratelimits.map(x=>({...x,simple:{...x.simple,limit:1000}}));
await writeFile(cfg,JSON.stringify(config));await writeFile(community,await readFile('wrangler-community.jsonc','utf8'));
const proc=spawn('./node_modules/.bin/wrangler',['dev','--local','--ip','127.0.0.1','--port','8798','--persist-to',dir,'--config',cfg,'--config',community],{stdio:['ignore','pipe','pipe'],env:{...process.env,WRANGLER_SEND_METRICS:'false'}});
let logs='';for(const s of [proc.stdout,proc.stderr])s.on('data',x=>logs=(logs+x.toString()).slice(-12000));
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function post(path,body,cookie='',origin=base){const r=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',Origin:origin,Cookie:cookie},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});return {status:r.status,body:await r.json(),cookie:r.headers.get('set-cookie')};}
const good=async p=>{const r=await p;assert.equal(r.status,200,JSON.stringify(r));return r};
try{
 let ready=false;for(let i=0;i<45;i++){try{if((await fetch(base+'/health',{signal:AbortSignal.timeout(1000)})).ok){ready=true;break}}catch{}await pause(1000)}assert.ok(ready,'local worker not ready');
 const register=async name=>(await good(post('/account-api/register',{name,password:'isolated shop test 123',agreed:true}))).cookie.split(';')[0];
 const owner=await register('交換検証'),other=await register('未交換検証');
 await good(post('/__shop-fixture',{}));
 const shop=(cookie,mode,card,extra={})=>post('/arena-api',{action:'fumblez-shop',mode,...(card?{card}:{}),...extra},cookie);
 const entry=(cookie,team)=>post('/arena-api',{action:'fumblez-entry',mode:'save',clientRulesVersion:rulesVersion,team},cookie);
 const streak=(cookie,mode,extra={})=>post('/arena-api',{action:'fumblez-streak',mode,clientRulesVersion:rulesVersion,...extra},cookie);
 if(rulesVersion>=13){
  const vshop=(cookie,mode,card,extra={})=>shop(cookie,mode,card,{...extra,...(mode==='read'?{}:{clientRulesVersion:rulesVersion})});
  const wallet=(await good(vshop(owner,'read'))).body;
  assert.equal(wallet.price,50);assert.equal(wallet.expectPrice,10);assert.equal(wallet.patchExpectPrice,10);
  assert.equal((await shop(owner,'exchange','kur',{currency:'EXPECT'})).body.error,'upgrade_required');
  const team=[{machine:'king',pilot:'kur',patch:'zar',...(rulesVersion>=17?{zarTarget:1}:{}),customization:{attack:[-50,0,0],hp:0,sp:1,df:0}},{},{},{}];
  assert.equal((await entry(other,team)).body.error,'unowned_pilot');
  const free=(await good(streak(other,'start',{team}))).body;
  assert.equal(free.team[0].pilot,'kur');assert.equal(free.team[0].patch,'zar');assert.equal(free.pending.rulesVersion,rulesVersion);assert.ok(free.pending.cpuAllowedPilots.includes('bull_alt'));
  const replay=simulate([],free.team,{seed:free.pending.seed,rulesVersion,blackAutoCustomize:true,whiteAllowCustomization:true,whiteAllowPatches:true,blackAllowedPilots:free.pending.cpuAllowedPilots});
  const checkpoint=(await good(streak(other,'checkpoint',{id:free.pending.id,cursor:17,reduced:true,version:2}))).body;
  assert.deepEqual((await good(streak(other,'next'))).body,checkpoint);
  const settled=(await good(streak(other,'finish',{id:free.pending.id}))).body;assert.equal(settled.last.winner,replay.winner);
  await good(streak(other,'end'));assert.equal((await good(vshop(other,'read'))).body.chips,0);
  const cards=await Promise.all([vshop(owner,'exchange','kur',{currency:'EXPECT'}),vshop(owner,'exchange','kur',{currency:'EXPECT'})]);for(const r of cards){assert.equal(r.status,200);assert.equal(r.body.expect,90);}
  for(const card of ['zar','booster','barrier','reboot'])await good(vshop(owner,'patch-exchange',card,{expectedCount:0,free:true}));
  const req=()=>vshop(owner,'patch-exchange','zar',{expectedCount:1,free:false,currency:'EXPECT'});
  for(const r of await Promise.all([req(),req()])){assert.equal(r.status,200);assert.equal(r.body.expect,80);assert.equal(r.body.patches.zar,2);}
  const bought=await good(vshop(owner,'exchange','bull_alt'));assert.equal(bought.body.chips,150);
  assert.deepEqual((await good(entry(owner,team))).body.team,team);
  if(rulesVersion>=17){const draft=[{machine:'knight',pilot:'bull_alt',patch:'zar',zarTarget:2,formOrder:[2,1]},{},{},{}];assert.equal((await entry(owner,[{...draft[0],zarTarget:0},{},{},{}])).body.error,'invalid_zar_target');assert.equal((await entry(owner,[{...draft[0],formOrder:[2,3]},{},{},{}])).body.error,'invalid_form_order');const expected=rulesVersion>=21?[{...draft[0],formOrder:[2,3,1]},{},{},{}]:draft;assert.deepEqual((await good(entry(owner,draft))).body.team,expected);const stored=(await good(post('/arena-api',{action:'fumblez-entry',mode:'read'},owner))).body;assert.deepEqual(stored.team,expected);}
  const page=await fetch(base+'/fumblez',{headers:{Cookie:owner}});assert.equal(page.status,200);assert.ok((await page.text()).includes(`data-fumblez-cpu-customization="${rulesVersion>=13?rulesVersion-5:8}"`));
  console.log('v'+rulesVersion+' real Worker: free unowned practice, locked arena, 50 CHIP/10 EXPECT, idempotent payment, checkpoint/replay and HTML marker passed.');
 }else{
 const basicWallet=({chips,owned,price})=>({chips,owned,price});
 assert.deepEqual(basicWallet((await good(shop(owner,'read'))).body),{chips:200,owned:[],price:100});
 assert.equal((await shop(other,'exchange','kur')).status,409);
 assert.equal((await shop(owner,'exchange','carly')).status,400);
 assert.equal((await shop(owner,'exchange','kur',{price:0})).status,400);
 assert.equal((await post('/arena-api',{action:'fumblez-shop',mode:'exchange',card:'kur'},owner,'https://example.invalid')).status,403);
 const draft=[{machine:'knight',pilot:'kur'},{machine:'knight'},{machine:'king'},{machine:'phantom'}];
 assert.equal((await entry(owner,draft)).body.error,'unowned_pilot');
 const concurrent=await Promise.all([shop(owner,'exchange','kur'),shop(owner,'exchange','kur')]);for(const r of concurrent){assert.equal(r.status,200);assert.equal(r.body.chips,100);}
 assert.deepEqual(basicWallet((await good(shop(owner,'read'))).body),{chips:100,owned:['kur'],price:100});
 assert.equal((await good(post('/account-api/profile',{},owner))).body.player.chips,100);
 assert.equal((await entry(other,draft)).body.error,'unowned_pilot');
 assert.deepEqual((await good(entry(owner,draft))).body.team,draft);
 assert.equal((await entry(owner,[{machine:'king'},{machine:'king'},{machine:'emperor'},{machine:'emperor'}])).status,200);assert.equal((await entry(owner,[{machine:'king'},{machine:'king'},{machine:'king'},{machine:'emperor'}])).body.error,'duplicate_machine');
 const custom=[{machine:'emperor',customization:{attack:[100,-200,-250],hp:50,sp:1,df:50}},{},{},{}];
 assert.equal((await entry(owner,[{machine:'emperor',customization:{attack:[0,0,0],hp:50,sp:0,df:0}},{},{},{}])).status,400);
 assert.deepEqual((await good(entry(owner,custom))).body.team,custom);
 assert.equal((await post('/arena-api',{action:'fumblez-entry',mode:'save',team:draft},owner)).body.error,'upgrade_required');
 const customRun=(await good(streak(owner,'start',{team:custom}))).body;
 assert.deepEqual(customRun.team[0].customization,custom[0].customization);
 assert.equal((await post('/arena-api',{action:'fumblez-streak',mode:'next',clientRulesVersion:3},owner)).body.error,'upgrade_required');
 await good(streak(owner,'end'));
 const run=(await good(streak(owner,'start',{team:draft}))).body;assert.equal(run.rulesVersion,rulesVersion);assert.equal(run.pending.rulesVersion,rulesVersion);assert.equal(run.team[0].pilot,'kur');
 assert.deepEqual((await good(streak(owner,'next'))).body,run);
 assert.equal((await streak(other,'start',{team:draft})).body.error,'unowned_pilot');
 // Inject only a test run count in isolated storage; settle through real public API.
 await good(post('/__reward-fixture',{count:9,winner:'black'}));
 const finish=()=>streak(owner,'finish',{id:run.pending.id});
 const results=await Promise.all([finish(),finish()]);
 for(const r of results){assert.equal(r.status,200);assert.deepEqual(r.body.reward,{streak:9,chips:5,reason:'loss'});}
 assert.equal((await good(shop(owner,'read'))).body.chips,105);
 assert.equal((await good(streak(owner,'end'))).body.reward.chips,5);
 assert.equal((await good(shop(owner,'read'))).body.chips,105);
 const second=(await good(streak(owner,'start',{team:draft}))).body;assert.equal(second.reward,undefined);
 await good(post('/__reward-fixture',{count:25,winner:'white'}));
 const ends=await Promise.all([streak(owner,'end'),streak(owner,'end')]);
 for(const r of ends){assert.equal(r.status,200);assert.deepEqual(r.body.reward,{streak:25,chips:25,reason:'end'});}
 assert.equal((await good(post('/account-api/profile',{},owner))).body.player.chips,130);
 assert.equal((await streak(owner,'finish',{id:second.pending.id})).status,409);
 assert.equal((await good(shop(other,'read'))).body.chips,0);
 console.log('Real Worker streak payout: simultaneous loss/end retries credited exactly once; actual profile and shop balances agree.');
 const page=await fetch(base+'/fumblez',{headers:{Cookie:owner}});assert.equal(page.status,200);const html=await page.text();assert.match(html,/data-fumblez-expansion="1"/);assert.match(html,/data-fumblez-royal-pairs="1"/);assert.match(html,/data-fumblez-customization="1"/);
 if(rulesVersion>=5){
  assert.match(html,/data-fumblez-patches="1"/);
  const gift=await Promise.all([shop(owner,'patch-exchange','booster',{expectedCount:0,free:true}),shop(owner,'patch-exchange','booster',{expectedCount:0,free:true})]);
  for(const r of gift){assert.equal(r.status,200);assert.equal(r.body.freePatches,3);assert.equal(r.body.patches.booster,1);assert.equal(r.body.chips,130);}
  const patched=[{machine:'emperor',patch:'booster'},{},{},{}];
  assert.equal((await entry(other,patched)).body.error,'unowned_patch');
  assert.equal((await entry(owner,[...patched.slice(0,1),{machine:'king',patch:'booster'},{},{}])).body.error,'unowned_patch');
  assert.deepEqual((await good(entry(owner,patched))).body.team,patched);
  for(const id of ['barrier','reboot','last_stand'])await good(shop(owner,'patch-exchange',id,{expectedCount:0,free:true}));
  const paid=await Promise.all([shop(owner,'patch-exchange','booster',{expectedCount:1,free:false}),shop(owner,'patch-exchange','booster',{expectedCount:1,free:false})]);
  for(const r of paid){assert.equal(r.status,200);assert.equal(r.body.chips,80);assert.equal(r.body.patches.booster,2);assert.equal(r.body.freePatches,0);}
  const run5=(await good(streak(owner,'start',{team:patched}))).body;
  assert.equal(run5.rulesVersion,rulesVersion);assert.equal(run5.team[0].patch,'booster');
  assert.equal((await post('/arena-api',{action:'fumblez-streak',mode:'next',clientRulesVersion:4},owner)).body.error,'upgrade_required');
  if(rulesVersion>=6){
   assert.ok(html.includes('data-fumblez-cpu-customization="'+(rulesVersion-5)+'"'));
   assert.equal((await post('/arena-api',{action:'fumblez-streak',mode:'next',clientRulesVersion:5},owner)).body.error,'upgrade_required');
   if(rulesVersion>=7)assert.equal((await post('/arena-api',{action:'fumblez-streak',mode:'next',clientRulesVersion:rulesVersion-1},owner)).body.error,'upgrade_required');
   const pending=run5.pending;
   const replay=simulate([],run5.team,{seed:pending.seed,rulesVersion,blackAutoCustomize:true,whiteAllowCustomization:true,whiteAllowPatches:true,blackAllowedPilots:pending.cpuAllowedPilots});
   assert.ok(replay.configs.black.every(u=>u.customization&&u.patch));
   const saved=(await good(streak(owner,'checkpoint',{id:pending.id,cursor:17,reduced:true,version:2}))).body;
   assert.deepEqual((await good(streak(owner,'next'))).body,saved);
   const result=(await good(streak(owner,'finish',{id:pending.id}))).body;
   assert.equal(result.last.winner,replay.winner);
   console.log('v6 CPU Worker: fixed opponent, checkpoint and authoritative winner agree.');
  }
  await good(streak(owner,'end'));
 }
 if(rulesVersion>=5){
  const before=(await good(shop(other,'read'))).body;
  if(rulesVersion>=11){
   assert.equal(before.patches.zar,0);
   const zarTeam=[{machine:'emperor',patch:'zar'},{},{},{}];
   assert.equal((await entry(other,zarTeam)).body.error,'unowned_patch');
   const claims=await Promise.all([shop(other,'patch-exchange','zar',{expectedCount:0,free:true}),shop(other,'patch-exchange','zar',{expectedCount:0,free:true})]);
   for(const claim of claims){assert.equal(claim.status,200);assert.equal(claim.body.patches.zar,1);assert.equal(claim.body.freePatches,before.freePatches-1);}
   assert.equal((await good(shop(other,'read'))).body.patches.zar,1);
   assert.deepEqual((await good(entry(other,zarTeam))).body.team,zarTeam);
   assert.equal((await entry(other,[zarTeam[0],{machine:'knight',patch:'zar'},{},{}])).body.error,'unowned_patch');
  }else{
   assert.ok(!Object.hasOwn(before.patches,'zar'));
   assert.equal((await shop(other,'patch-exchange','zar',{expectedCount:0,free:true})).body.error,'invalid_patch');
  }
 }
 // All payments use the real authenticated endpoints with independent balances.
 const balance=async()=>{const p=(await good(post('/account-api/profile',{},owner))).body.player;return [p.chips,p.expect];};
 const startChips=rulesVersion>=5?80:130;
 assert.deepEqual(await balance(),[startChips,100]);
 const icons=await Promise.all([post('/account-api/exchangeIcon',{icon:'king',currency:'EXPECT'},owner),post('/account-api/exchangeIcon',{icon:'king',currency:'EXPECT'},owner)]);
 for(const r of icons)assert.equal(r.status,200);
 assert.deepEqual(await balance(),[startChips,97]);
 await good(post('/rear-background',{action:'exchange',id:'vault',currency:'EXPECT'},owner));
 await good(post('/rear-background',{action:'exchange',id:'hangar',currency:'EXPECT'},owner));
 assert.deepEqual(await balance(),[startChips,61]);
 const selected=[{question:'dream',answer:5},{question:'reason',answer:7}];
 await good(post('/rear-qa',{action:'save',selected,maxCost:15,currency:'EXPECT'},owner));
 await good(post('/rear-qa',{action:'save',selected,maxCost:15,currency:'EXPECT'},owner));
 assert.deepEqual(await balance(),[startChips,58]);
 await good(shop(owner,'exchange','bull_alt',{currency:'EXPECT'}));
 assert.deepEqual(await balance(),[startChips,38]);
 if(rulesVersion>=5){
  const req=()=>shop(owner,'patch-exchange','booster',{expectedCount:2,free:false,currency:'EXPECT'});
  const both=await Promise.all([req(),req()]);for(const r of both){assert.equal(r.status,200);assert.equal(r.body.expect,28);assert.equal(r.body.patches.booster,3);}
  assert.deepEqual(await balance(),[startChips,28]);
 }
 assert.equal((await post('/account-api/exchangeIcon',{icon:'king',currency:'EXPECT'},other)).body.error,'insufficient_expect');
 console.log('Real Worker EXPECT: all shop categories, balances and duplicate requests passed.');
 console.log('Expansion real local Worker: authenticated exchange, concurrent retry, entitlement, CHIP balance, expanded draft and v2 streak passed.');
 }
}catch(e){console.error(logs);throw e}
finally{proc.kill();await pause(600);await rm(dir,{recursive:true,force:true});for(const p of [cfg,community,harness])await rm(p,{force:true});}
