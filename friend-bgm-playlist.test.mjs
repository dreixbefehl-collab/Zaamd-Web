import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {makeCpuPage} from './friend-cpu-page.mjs';
import {testPage} from './friend-test-page.mjs';
import {BATTLE_TRACKS,MENU_TRACKS,readMenuMusic,createBattleBgm} from './fumblez/bgm.mjs';

function storage(){const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)}}
function fakeAudio(){let src='',ended=false;const events=new Map();return {
 get src(){return src},set src(v){src=v;ended=false;this.currentTime=0},
 get ended(){return ended},paused:true,readyState:1,duration:120,currentTime:0,error:null,
 addEventListener(k,f){events.set(k,f)},getAttribute(k){return k==='src'?src:null},
 removeAttribute(k){if(k==='src')this.src=''},load(){},pause(){this.paused=true},
 play(){this.paused=false;return Promise.resolve()},
 end(){ended=true;this.paused=true;events.get('ended')?.()}
}}
test('CPU generated page consumes all eight tracks, survives reload, preserves remote room synchronization',()=>{
 const page=makeCpuPage(),start=page.indexOf('// CPU music only:'),end=page.indexOf('function syncMusic(){',start);
 assert.ok(start>=0&&end>start);assert.ok(testPage.includes('const target=musicAt(musicRoom,'));
 assert.ok(!testPage.includes('cpuBgmKey'));
 const code=page.slice(start,end),store=storage(),tracks=Array.from({length:9},(_,i)=>'track'+i);
 const context=()=>{const audio=fakeAudio();const c=vm.createContext({localStorage:store,tracks,music:audio,musicOn:true,musicScene:'battle',musicStart:0,lastTrack:-1,musicGeneration:0,assetRoot:'/',document:{hidden:false},musicLabel(){},playMusic(){return audio.play()},encodeURIComponent});
 vm.runInContext(code,c);return {c,audio,run:s=>vm.runInContext(s,c)}};
 let x=context(),chosen=[];
 x.run('syncBattleMusic()');chosen.push(x.c.lastTrack);
 x.run('syncBattleMusic(true)');assert.equal(x.c.lastTrack,chosen[0]);
 x.run('musicOn=false;syncBattleMusic()');assert.ok(x.audio.paused);
 x.run('musicOn=true;syncBattleMusic()');assert.equal(x.c.lastTrack,chosen[0]);
 // First song on successive battles, including after a page reload.
 for(let i=1;i<8;i++){if(i===4)x=context();x.run('lastTrack=-1;syncBattleMusic()');chosen.push(x.c.lastTrack)}
 assert.equal(new Set(chosen).size,8);assert.ok(chosen.every(i=>i<8));
 x.run('lastTrack=-1;syncBattleMusic()');assert.notEqual(x.c.lastTrack,chosen.at(-1));
 const last=x.c.lastTrack;x.audio.end();x.run('syncBattleMusic(true)');assert.notEqual(x.c.lastTrack,last);
});
test('Fumblez uses each battle track once across short matches and controller reload',()=>{
 const store=storage(),audio=fakeAudio();let ctl=createBattleBgm(audio,()=>{},()=>.2,store);const played=[];
 for(let i=0;i<BATTLE_TRACKS.length;i++){
  if(i===6)ctl=createBattleBgm(audio,()=>{},()=>.2,store);
  ctl.start();played.push(audio.src);ctl.stop();
 }
 assert.deepEqual([...new Set(played)].sort(),BATTLE_TRACKS.map(t=>t.file).sort());
 ctl.start();assert.notEqual(audio.src,played.at(-1));
 const before=audio.src;ctl.setEnabled(false);ctl.setEnabled(true);assert.equal(audio.src,before);
 ctl.setForeground(false);ctl.setForeground(true);assert.equal(audio.src,before);
 audio.end();assert.notEqual(audio.src,before);
});
test('Fumblez menu mirrors catalog and repeat/all/shuffle, preserves track across a battle',()=>{
 const catalog=[...readFileSync(new URL('./sound.html',import.meta.url),'utf8').matchAll(/data-file="([^"]+)" data-title="([^"]+)"/g)].map(m=>({file:m[1],title:m[2]}));
 assert.deepEqual(MENU_TRACKS,catalog);
 for(const mode of ['repeat','all','shuffle']){
  const store=storage(),session=storage(),audio=fakeAudio(),key='zaamd-web.rear-music.v1';
  store.setItem(key,JSON.stringify({file:MENU_TRACKS[0].file,mode,on:true}));
  const menu=readMenuMusic(store,session),ctl=createBattleBgm(audio,()=>{},()=>.3,store);
  assert.equal(menu.mode,mode);ctl.startMenu(menu,5);assert.equal(audio.loop,mode==='repeat');
  const initial=audio.src;audio.end();
  if(mode==='repeat'){assert.equal(audio.src,initial);continue}
  assert.notEqual(audio.src,initial);
  if(mode==='all')assert.equal(menu.file,MENU_TRACKS[1].file);
  else {const files=[MENU_TRACKS[0].file,menu.file];for(let i=2;i<MENU_TRACKS.length;i++){audio.end();files.push(menu.file)}assert.equal(new Set(files).size,MENU_TRACKS.length);const last=menu.file;audio.end();assert.notEqual(menu.file,last)}
  const current=menu.file;assert.equal(JSON.parse(store.getItem(key)).file,current);
  audio.currentTime=4;const pos=ctl.menuPosition();ctl.stop();ctl.start();ctl.stop();ctl.startMenu(menu,pos);assert.equal(menu.file,current);assert.equal(audio.currentTime,4);assert.equal(audio.loop,false);
 }
});

test('Fumblez first battle song never restarts the currently playing menu song',()=>{
 const track=BATTLE_TRACKS.find(t=>t.title==='Tactical Velocity'),other=BATTLE_TRACKS.find(t=>t.file!==track.file);
 for(const remaining of [[track.file,other.file],[track.file]]){
  const store=storage(),audio=fakeAudio();
  store.setItem('fumblez.battle-bgm-bag.v1',JSON.stringify({queue:remaining,previous:BATTLE_TRACKS.find(t=>!remaining.includes(t.file)).file}));
  const ctl=createBattleBgm(audio,()=>{},()=>.2,store),menu={file:track.file.slice(3),title:track.title,mode:'repeat'};
  ctl.startMenu(menu,35);assert.equal(audio.currentTime,35);
  ctl.stop();ctl.start(menu.file);assert.notEqual(audio.src,track.file);
  if(remaining.length===2){assert.equal(audio.src,other.file);audio.end();assert.equal(audio.src,track.file)}
  else {const saved=JSON.parse(store.getItem('fumblez.battle-bgm-bag.v1'));assert.equal(saved.queue.length,BATTLE_TRACKS.length-1);}
 }
});
test('Fumblez preserves the avoided menu song when battle BGM is enabled later',()=>{
 const track=BATTLE_TRACKS.find(t=>t.title==='Tactical Velocity'),other=BATTLE_TRACKS[0],store=storage(),audio=fakeAudio();
 store.setItem('fumblez.battle-bgm-bag.v1',JSON.stringify({queue:[track.file,other.file],previous:BATTLE_TRACKS[1].file}));
 const ctl=createBattleBgm(audio,()=>{},()=>.2,store);ctl.setEnabled(false);ctl.startMenu({file:track.file.slice(3),title:track.title,mode:'repeat'},0);
 ctl.stop();ctl.start(track.file.slice(3));assert.equal(audio.src,'');ctl.setEnabled(true);assert.equal(audio.src,other.file);
});
