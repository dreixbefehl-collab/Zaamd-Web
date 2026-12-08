import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {testPage} from './friend-test-page.mjs';
import {makeCpuPage} from './friend-cpu-page.mjs';
import {matchTransition} from './friend-match.mjs';
import {transition} from './friend-room.mjs';
import {newBattle} from './friend-battle.mjs';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 const rooms={},queue=[],budget={total:0,creates:0,joins:0},errors=[],requests=[],claims=[];let seq=0,releaseClaim;const claimGate=new Promise(r=>releaseClaim=r);
 const token=()=>String(++seq).padStart(64,'0'),code=()=>String(100000+seq++);
 async function open(){
  const p=await browser.newPage({viewport:{width:384,height:800},isMobile:true,hasTouch:true});
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',async r=>{
   const url=new URL(r.request().url());
   if(url.origin==='https://dreixbefehl-collab.github.io'&&/^\/Zaamd-Web\/assets\/profile-icons\/[a-z]+\.webp$/.test(url.pathname))return r.fulfill({contentType:'image/webp',body:execFileSync('unzip',['-p','Zaamd_Profile_Icons.zip',url.pathname.split('/Zaamd-Web/')[1]])});
   if(url.origin!=='https://practice.invalid')return r.abort();
   if(url.pathname==='/test')return r.fulfill({contentType:'text/html',body:testPage});
   if(url.pathname==='/practice')return r.fulfill({contentType:'text/html',body:makeCpuPage()});
   if(url.pathname==='/account-api/cpuClaim'){claims.push(r.request().postDataJSON());await claimGate;return r.fulfill({json:{receipt:{awarded:3,chips:3,difficulty:'HARD'}}})}
   if(url.pathname==='/account-api/cpuTicket')return r.fulfill({status:401,json:{error:'invalid_credential'}});
   if(url.pathname.startsWith('/test-api/')){
    const a=url.pathname.slice(10),input=r.request().postDataJSON(),at=Date.now();
    requests.push({a,input});
    const v=['match','cancelMatch'].includes(a)?matchTransition(rooms,queue,a,input,at,budget,code,token):transition(rooms,a,input,at,code,token);
    if(v.status===200&&v.body.code&&v.body.seat&&rooms[v.body.code]?.autoMatch){
     if(rooms[v.body.code].game)v.body.rewards={interruption:v.body.seat==='host'?2:0,win:rooms[v.body.code].game.battle?.result&&v.body.seat==='host'?10:0};
     v.body.players={host:{name:'テスト騎士',icon:'knight',comment:'後悔してもいいんだ。',wins:1,losses:0},guest:{name:'名無しの騎士',icon:null,comment:'',wins:null,losses:null}};
    }
    return r.fulfill({status:v.status,contentType:'application/json',body:JSON.stringify(v.body)});
   }
   return r.abort()
  });
  await p.goto('https://practice.invalid/test?online=1');return p
 }
 const a=await open();await a.locator('#practiceFrame').waitFor({state:'visible'});
 const cpu=a.frameLocator('#practiceFrame');
 await cpu.getByText('ジャンケン 第1回').waitFor();
 assert.equal(await cpu.locator('#cpuLabel').getAttribute('data-reward-state'),'ゲスト：報酬対象外');assert.equal(await cpu.locator('#cpuLabel').isVisible(),false);assert.equal(await a.locator('.home-link').count(),2);assert.equal(await a.locator('#playerIntro').isVisible(),false);
 await a.waitForFunction(()=>!!sessionStorage.getItem("zaamd-match-session"));
 const matchSession=await a.evaluate(()=>sessionStorage.getItem("zaamd-match-session"));
 assert.equal(await cpu.locator('#cpuDifficulty').inputValue(),'HARD');
 await cpu.locator('#cpuDifficulty').selectOption('NORMAL');
 await cpu.getByText('ジャンケン 第1回').waitFor();
 await cpu.locator('#cpuDifficulty').selectOption('GAMER');
 await cpu.getByText('ジャンケン 第1回').waitFor();
 assert.equal(await cpu.locator('#cpuDifficulty').inputValue(),'GAMER');
 assert.equal(await a.evaluate(()=>sessionStorage.getItem("zaamd-match-session")),matchSession);
 assert.equal(queue.filter(x=>!x.session).length,1);

 assert.equal(queue.filter(x=>!x.session).length,1);
 await cpu.getByRole('button',{name:'パー',exact:true}).click();
 await cpu.locator('.rps-summary').waitFor();
 assert.ok(requests.every(x=>x.a==='match'),'CPU play must not call the room API');
 const proof={id:'a'.repeat(32),events:[[0,'request','status',{}]]};
 // Stand-in for a completed local win; this test concerns transport survival, not proof validity.
 await a.evaluate(proof=>{void window.claimCpuReward(proof)},proof);
 await a.waitForFunction(()=>!!sessionStorage.getItem('zaamd-pending-cpu-reward-v1'));
 assert.equal(claims.length,1);
 const b=await open();await b.locator('#room').waitFor({state:'visible'});
 await a.evaluate(()=>checkMatch());
 await a.locator('#room').waitFor({state:'visible'});
 assert.equal(await a.locator('#practiceFrame').count(),0);
 assert.equal(await b.locator('#practiceFrame').count(),0);
 releaseClaim();await a.waitForFunction(()=>sessionStorage.getItem('zaamd-pending-cpu-reward-v1')===null);assert.equal(await a.locator('#pendingCpuRewardPanel').count(),0);
 assert.equal(await a.evaluate(()=>sessionStorage.getItem('zaamd-pending-cpu-reward-v1')),null);assert.equal(claims.length,1);
 assert.equal(await a.locator('#code').innerText(),await b.locator('#code').innerText());
 assert.ok(await a.locator('#matchFound').isVisible());assert.ok(await b.locator('#matchFound').isVisible());
 for(const p of [a,b]){
  assert.equal(await p.locator('#opponentProfile .player-card').count(),2);
  assert.ok(await p.locator('#opponentProfile').getByText('テスト騎士',{exact:true}).isVisible());
  assert.ok(await p.locator('#opponentProfile').getByText('名無しの騎士',{exact:true}).isVisible());
  assert.ok(await p.locator('#opponentProfile').getByText('後悔してもいいんだ。',{exact:true}).isVisible());
  assert.match(await p.locator('#opponentProfile .player-card').filter({hasText:'テスト騎士'}).locator('img').getAttribute('src'),/\/assets\/profile-icons\/knight\.webp$/);
  assert.match(await p.locator('#opponentProfile .player-card').filter({hasText:'名無しの騎士'}).locator('img').getAttribute('src'),/\/assets\/profile-icons\/guest\.webp$/);
  await p.waitForFunction(()=>[...document.querySelectorAll('#opponentProfile img')].length===2&&[...document.querySelectorAll('#opponentProfile img')].every(img=>img.complete&&img.naturalWidth===320&&img.naturalHeight===320));
 }
 await a.locator('#ready').click();await b.locator('#ready').click();
 await a.locator('#refresh').click();
 await a.getByText(/ジャンケン 第/).waitFor();
 assert.ok(await a.getByText('CPU戦の中断補填：+2 CHIP 獲得！',{exact:true}).isVisible());
 assert.equal(await b.locator('#interruptionBonus').isVisible(),false);
 assert.equal(Object.keys(rooms).length,1);
 const room=Object.values(rooms)[0],at=Date.now();
 room.game={...room.game,phase:'battle',white:'host',battle:newBattle(Array(35).fill(null),{white:'KING',black:'KNIGHT'},at)};
 room.game.battle.result={winner:'white',reason:'テスト勝利'};
 for(const p of [a,b]){
  await p.locator('#refresh').click();await p.locator('#resultOverlay').waitFor();
  assert.ok(await p.locator('#resultWinner').getByText('テスト騎士',{exact:true}).isVisible());
  await p.waitForFunction(()=>{const img=document.querySelector('#resultWinner img');return img?.src.endsWith('/assets/profile-icons/knight.webp')&&img.complete&&img.naturalWidth===320});
  assert.ok(await p.locator('#resultWinner').getByText('後悔してもいいんだ。',{exact:true}).isVisible());
 }
 assert.equal((await Promise.all([a,b].map(p=>p.locator('#resultTitle').textContent()))).sort().join(','),'LOSE,VICTORY');
 assert.ok(await a.getByText('+10 CHIP',{exact:true}).isVisible());assert.equal(await b.locator('#onlineRewardResult').isVisible(),false);
 const resultStyle=await a.evaluate(()=>{const t=getComputedStyle(document.getElementById('resultTitle')),r=getComputedStyle(document.getElementById('onlineRewardResult'));return {title:[t.fontSize,t.color,t.textShadow],reward:[r.fontSize,r.color,r.textShadow]}});assert.deepEqual(resultStyle.title,resultStyle.reward);
 for(const p of [a,b])await p.locator('#resultClose').click({timeout:5000});
 await a.locator('#leave').click();await b.locator('#leave').click();
 const c=await open();await c.locator('#practiceFrame').waitFor({state:'visible'});
 await c.locator('#cancelMatch').click();await c.locator('#practiceFrame').waitFor({state:'detached'});
 assert.equal(queue.some(x=>!x.session),false);
 // A broken match connection must not reset the local game.
 const d=await open();
 await d.locator('#practiceFrame').waitFor({state:'visible'});
 await d.waitForFunction(()=>!!sessionStorage.getItem("zaamd-match-session"));
 await d.route('**/test-api/match',r=>r.abort());
 await d.evaluate(()=>checkMatch());
 await d.getByText('対人戦の検索停止中（CPU戦は続けられます）').waitFor();
 const local=d.frameLocator('#practiceFrame');
 await local.getByText('ジャンケン 第1回').waitFor();
 await local.getByRole('button',{name:'パー',exact:true}).click();
 await local.locator('.rps-summary').waitFor();
 await d.unroute('**/test-api/match');
 await d.getByRole('button',{name:'対人戦の検索を再開'}).click();
 await d.getByText('対人戦を検索中…',{exact:true}).waitFor();
 await local.locator('.rps-summary').waitFor();
 await d.locator('#cancelMatch').click();
 await d.locator('#practiceFrame').waitFor({state:'detached'});
 assert.equal(queue.some(x=>!x.session),false);
 assert.deepEqual(errors,[]);
 console.log('Mobile browsers: offline CPU while waiting, automatic match, both frames removed, READY and cancellation passed.');
}finally{await browser.close()}
