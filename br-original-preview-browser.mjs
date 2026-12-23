// Local Worker and real Chromium only. Fixture routes exist solely in this disposable harness.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {mkdtemp,rm,readFile,writeFile,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {chromium} from 'playwright-core';
const root=resolve('..'),assets='/tmp/br-original-staged',out='/tmp/br-original-mobile',dir=await mkdtemp(join(tmpdir(),'br-original-local-'));
await mkdir(out,{recursive:true});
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
    if(!p)throw Error('missing owner');await tx.put('rear-line-preview-owner-v1',{id:p.id});
    const key='br:original-three-player-preview:v1:cpu:'+p.id;
    if((await request.json()).stage7)await tx.put(key,{run:{size:3,wins:6,complete:false},draft:null,match:null,last:null,suspendedAt:null,pausedAt:null});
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
 for(const [cookie,allowed] of [[a,true],[b,false],['',false]]){const res=await fetch(base+'/rear-home',{headers:{Cookie:cookie}});assert.equal(res.status,200);const html=await res.text();assert.equal(html.includes('id="originalRoyalPreviewEntrance"'),allowed);assert.doesNotMatch(html,/id="(?:fourPreviewEntrance|royalPreviewEntrance)"/);}
 const before=(await good(req(a,'shop',{mode:'read'}))).body.chips;
 const starter=(await good(req(a,'shop',{mode:'deck-read'}))).body.deck;
 const start=(await good(req(a,'cpu',{mode:'start',draft:{machine:'騎',pilot:'bull',counts:[3,3,3],formCounts:[3,3,3],defenseCount:5,deck:starter}}))).body;
 assert.equal(start.stage,1);assert.equal(start.match.ring.length,3);
 await good(req(a,'cpu',{mode:'end'}));await good(post('/__original_fixture',{stage7:true}));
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
 await context.route(musicBase+'**',async route=>{try{const file=decodeURIComponent(new URL(route.request().url()).pathname.slice('/Zaamd-Web/'.length));if(!file.endsWith('.mp3')||file.includes('..'))return route.abort();await route.fulfill({contentType:'audio/mpeg',body:await readFile(join(root,file))});}catch{return route.abort();}});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+prefix+'/online.html');await page.locator('#setup[data-card-assets="ready"]').waitFor();await page.waitForFunction(()=>!document.querySelector('#start').disabled);
 assert.equal(await page.locator('#defenseCount').isVisible(),true);assert.equal(await page.locator('#join').isVisible(),false);
 await page.screenshot({path:out+'/01-setup.png'});await page.locator('#start').click();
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
 assert.equal(await page.locator('#ring .fighter').count(),3);await page.screenshot({path:out+'/05-battle.png'});
 await page.goto(origin+prefix+'/deck-practice.html');await page.locator('#practiceCards .practice-pick').first().waitFor();assert.equal(await page.locator('#practiceStart').textContent(),'3人戦を練習する');assert.equal(await page.locator('#practiceThree').count(),0);
 await page.locator('#practiceCards .practice-pick').first().tap();await page.locator('dialog[open] [data-card-id="騎"]').tap();await page.locator('#practiceCards .practice-pick').nth(1).tap();await page.locator('dialog[open] [data-card-id="bull"]').tap();await page.locator('#practiceStart').tap();await page.waitForFunction(()=>document.querySelectorAll('#ring .fighter').length===3&&[...document.querySelectorAll('#ring .fighter img')].every(i=>i.complete&&i.naturalWidth>0));
 assert.equal(await page.locator('#ring img[alt="ray"]').count(),1);assert.equal(await page.locator('#ring img[alt="jake"]').count(),1);await page.screenshot({path:out+'/06-guide.png'});
 // Test the exact production effect helpers with actual three-seat board card images.
 await page.evaluate(async()=>{const fx=await import('./layout.mjs');const ring=document.querySelector('#ring');const nodes=[...ring.querySelectorAll('.fighter .art>img')];if(nodes.length!==3)throw Error('missing card art');const r=ring.getBoundingClientRect(),a=nodes[0].getBoundingClientRect(),b=nodes[1].getBoundingClientRect();const pos={x:a.left+a.width/2-r.left,y:a.top+a.height/2-r.top,tx:b.left+b.width/2-r.left,ty:b.top+b.height/2-r.top,width:r.width,height:r.height};window.originalFxTest=(style,elapsed)=>{ring.querySelector('.br-test-fx')?.remove();const layer=document.createElement('div');layer.className='br-test-fx';layer.style.cssText='position:absolute;inset:0;z-index:80;pointer-events:none';ring.append(layer);const args={...pos,elapsed};if(style.startsWith('knight-'))fx.appendKnightFx(layer,style,nodes[0],nodes[1],args);else if(style==='king-double')fx.appendKingFx(layer,nodes[0],args);else fx.appendMissileFx(layer,style,args);};});
 for(const [style,elapsed,selector,count] of [['knight-gatling',650,'.br-knight-hole',12],['knight-cross',680,'.br-knight-scar',2],['missile-spread',660,'.br-missile',6],['king-double',450,'.br-king-shot',2]]){await page.evaluate(([style,elapsed])=>window.originalFxTest(style,elapsed),[style,elapsed]);assert.equal(await page.locator('.br-test-fx '+selector).count(),count,style);await page.screenshot({path:out+'/07-'+style+'.png'});}

 assert.deepEqual(errors,[]);assert.ok(posts.length>0&&posts.every(p=>p===api));
 assert.equal((await good(req(a,'shop',{mode:'read'}))).body.chips,before);
 console.log('Real Worker owner gates, separate stage-7 save, manual dialogue and real MP3 playback passed.');
}catch(e){console.error(logs);throw e;}finally{await browser?.close();if(proxy)await new Promise(r=>proxy.close(r));proc.kill('SIGTERM');await pause(500);await rm(dir,{recursive:true,force:true});}
