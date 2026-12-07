import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {makeGamerPreviewPage} from './friend-gamer-preview-page.mjs';
import {newBattle,legal} from './friend-battle.mjs';
const b=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 const p=await b.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{let time=12;window.seekCount=0;Object.defineProperty(HTMLMediaElement.prototype,'currentTime',{get(){return time},set(v){time=v;window.seekCount++}});Object.defineProperty(HTMLMediaElement.prototype,'readyState',{get:()=>4});Object.defineProperty(HTMLMediaElement.prototype,'duration',{get:()=>180});HTMLMediaElement.prototype.play=async function(){};HTMLMediaElement.prototype.pause=function(){};});
 await p.route('**/*',r=>new URL(r.request().url()).pathname==='/trial'?r.fulfill({contentType:'text/html',body:makeGamerPreviewPage()}):r.abort());
 await p.goto('https://local.invalid/trial');await p.locator('#cpuSetup').waitFor();
 const board=Array(35).fill(null);
 for(const [side,slots] of [['white',[[30,'core_2'],[34,'core_2'],[25,'soldier'],[26,'soldier'],[28,'soldier'],[29,'soldier'],[27,'king'],[31,'servant'],[32,'guard'],[33,'fighter']]],['black',[[0,'core_2'],[4,'core_2'],[5,'soldier'],[6,'soldier'],[8,'soldier'],[9,'soldier'],[7,'emperor'],[1,'cannon'],[2,'sword'],[3,'shield']]]])for(const [i,k] of slots)board[i]={side,k};
 const state=newBattle(board,{white:'KING',black:'EMPEROR'},0),battle={...state,info:Object.fromEntries(Array.from({length:35},(_,i)=>[i,{pu:0,lowerPu:0,rangeDetails:[]}])),actions:legal(state)};
 const result=await p.evaluate(battle=>{document.getElementById('cpuSetup').hidden=true;document.getElementById('room').hidden=false;session={seat:'host',code:'000001'};game={phase:'battle',white:'host',battle};clockOffset=-Date.now();battlePick=27;battleTarget=battle.actions.find(a=>a.a===27&&a.kind==='move')?.b;renderGame();musicOn=true;syncMusic();const first=lastTrack;for(let i=0;i<10;i++)syncBattleMusic();music.dispatchEvent(new Event('ended'));return {first,next:lastTrack,seekCount,board:document.getElementById('pboard').getBoundingClientRect().bottom,actions:document.getElementById('battle-actions').getBoundingClientRect().bottom,buttons:[...document.querySelectorAll('#battle-actions button')].map(b=>({text:b.textContent,top:b.getBoundingClientRect().top,bottom:b.getBoundingClientRect().bottom})),height:innerHeight}},battle);
 assert.equal(result.seekCount,0);assert.notEqual(result.first,result.next);assert.ok(result.buttons.length>0);
 console.log(JSON.stringify(result));assert.ok(result.actions<=result.height+1,'action row must be visible without scrolling');
 assert.deepEqual(errors,[]);
}finally{await b.close()}
