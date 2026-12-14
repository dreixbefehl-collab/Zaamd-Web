// Isolated local Worker + DO: no production account or balance access.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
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
    await this.ctx.storage.transaction(async tx=>{const players=await tx.get('players-v2');const p=players.find(p=>p.name==='交換検証');if(!p)throw Error('missing fixture');p.chips=200;await tx.put('players-v2',players);});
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
config.vars={...config.vars,REAR_SOCIAL_ENABLED:'1',REAR_HOME_PREVIEW:'1',GAMER_SAFEFOCUS_ENABLED:'1',LEVEL_SELECT_ENABLED:'1',ARENA_RELEASE_ENABLED:'1',ARENA_CPU_RELEASE_ENABLED:'1',FUMBLEZ_RELEASE_ENABLED:'1',FUMBLEZ_RELEASE_DATE:'2026-12-08',FUMBLEZ_EXPANSION_ENABLED:'1',FUMBLEZ_CUSTOMIZATION_ENABLED:'1'};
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
 const entry=(cookie,team)=>post('/arena-api',{action:'fumblez-entry',mode:'save',clientRulesVersion:4,team},cookie);
 const streak=(cookie,mode,extra={})=>post('/arena-api',{action:'fumblez-streak',mode,clientRulesVersion:4,...extra},cookie);
 assert.deepEqual((await good(shop(owner,'read'))).body,{chips:200,owned:[],price:100});
 assert.equal((await shop(other,'exchange','kur')).status,409);
 assert.equal((await shop(owner,'exchange','carly')).status,400);
 assert.equal((await shop(owner,'exchange','kur',{price:0})).status,400);
 assert.equal((await post('/arena-api',{action:'fumblez-shop',mode:'exchange',card:'kur'},owner,'https://example.invalid')).status,403);
 const draft=[{machine:'knight',pilot:'kur'},{machine:'knight'},{machine:'king'},{machine:'phantom'}];
 assert.equal((await entry(owner,draft)).body.error,'unowned_pilot');
 const concurrent=await Promise.all([shop(owner,'exchange','kur'),shop(owner,'exchange','kur')]);for(const r of concurrent){assert.equal(r.status,200);assert.equal(r.body.chips,100);}
 assert.deepEqual((await good(shop(owner,'read'))).body,{chips:100,owned:['kur'],price:100});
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
 const run=(await good(streak(owner,'start',{team:draft}))).body;assert.equal(run.rulesVersion,4);assert.equal(run.pending.rulesVersion,4);assert.equal(run.team[0].pilot,'kur');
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
 console.log('Expansion real local Worker: authenticated exchange, concurrent retry, entitlement, CHIP balance, expanded draft and v2 streak passed.');
}catch(e){console.error(logs);throw e}
finally{proc.kill();await pause(600);await rm(dir,{recursive:true,force:true});for(const p of [cfg,community,harness])await rm(p,{force:true});}
