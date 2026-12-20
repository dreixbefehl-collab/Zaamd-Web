import {mountBattleSe,battleSe} from './se.mjs';
import {mountCardPicker} from './card-picker.mjs';
import {mountBattleRoyalMusic} from './bgm.mjs';
import {createMatch,choose,advanceMatch,publicMatch,cpuEntries,createCpuRun,nextCpuRun} from './deck-play.mjs';
import {createDeckBattleView} from './deck-battle-view.mjs';
import {mountDeckEditor,pilotDetails} from './deck-editor.mjs';
const $=id=>document.getElementById(id),cards=await fetch('./cards.json').then(r=>{if(!r.ok)throw Error('cards');return r.json();});
const mNames={'将':'general','帝':'emperor','官':'officer','士':'soldier','王':'king','騎':'knight','軍':'army','衛':'guard','博':'scholar'};
const art=new Map(),playerId='me',storageKey='battleroyal-deck-preview-v1',deckKey='battleroyal-deck-preview-configuration-v1';
let match=null,run=createCpuRun(),entry=null,active=false,pausedAt=0,lastRender=0;
const clock=()=>Date.now();
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
function assetPath(p,type){if(type==='pilot')return 'pilots/'+p.pilot+(['emperor-master','arkin-master','bull-master'].includes(p.pilot)?'.jpg':'.png');return 'machines/'+mNames[p.machine]+(p.machine==='騎'&&p.form>1?'-'+p.form:'')+'.png';}

function artNode(p,type){const img=node('img');img.alt=type==='pilot'?cards.pilots.find(x=>x.id===p.pilot)?.name??p.pilot:p.machine;const url=art.get(assetPath(p,type));if(url)img.src=url;return img;}
async function loadArt(){
 // Staged pages serve individual immutable card images; the source-only
 // development preview may still load its local archive.
 const index=await fetch('./asset-index.json').catch(()=>null);
 if(index?.ok){
  const data=await index.json();
  if(!Array.isArray(data.files)||data.files.length!==28||new Set(data.files).size!==28||data.files.some(n=>! /^(pilots|machines)\/[a-z0-9-]+\.(png|jpg)$/.test(n)))throw Error('asset index');
  for(const name of data.files){
   const actual=data.paths?.[name]??name;
   if(typeof actual!=='string'||! /^(pilots|machines)\/[a-z0-9-]+\.(png|jpg|webp)$/.test(actual)||actual.replace(/\.[^.]+$/,'')!==name.replace(/\.[^.]+$/,''))throw Error('asset path');
   art.set(name,'./cards/'+actual);
  }
  updateSetup();$('setup').dataset.cardAssets='ready';return;
 }
 const response=await fetch('./battleroyal-cards.zip');if(!response.ok)throw Error('archive');const bytes=await response.arrayBuffer();const v=new DataView(bytes);let off=0;
 while(off+30<=v.byteLength&&v.getUint32(off,true)===0x04034b50){
  const flags=v.getUint16(off+6,true),method=v.getUint16(off+8,true),packed=v.getUint32(off+18,true),size=v.getUint32(off+22,true),nameLen=v.getUint16(off+26,true),extra=v.getUint16(off+28,true),begin=off+30+nameLen+extra,end=begin+packed;
  if(flags&8||end>v.byteLength||size>3000000)throw Error('unsupported archive');
  const name=new TextDecoder().decode(new Uint8Array(bytes,off+30,nameLen));off=end;
  if(!/^(pilots|machines)\/[a-z0-9-]+\.(png|jpg)$/.test(name))continue;
  const compressed=new Blob([bytes.slice(begin,end)]);let blob;
  if(method===0)blob=compressed;else if(method===8)blob=await new Response(compressed.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();else throw Error('compression');
  if(blob.size!==size)throw Error('size');
  art.set(name,URL.createObjectURL(new Blob([blob],{type:name.endsWith('.png')?'image/png':'image/jpeg'})));
 }
 if(art.size!==28)throw Error('asset count');updateSetup();$('setup').dataset.cardAssets='ready';
}
function fillSelect(id,values,format){for(const x of values){const o=node('option',format(x));o.value=x.id??x.name;$(id).append(o);}}
fillSelect('machine',cards.machines,x=>x.name);fillSelect('pilot',cards.pilots,x=>x.name+(x.grade==='normal'?'':' / '+x.grade));
function alloc(id){for(let i=1;i<=3;i++){const label=node('label',String(i)+'個');if(id==='forms')label.textContent=['壱式','弐式','参式'][i-1];const input=node('input');input.type='number';input.min=0;input.max=9;input.value=3;input.inputMode='numeric';label.append(input);$(id).append(label);}}
alloc('alloc');alloc('forms');
const counts=id=>[...$(id).querySelectorAll('input')].map(x=>Number(x.value));
const unlocked=cards.pilots.filter(c=>c.chipPrice>0).map(c=>c.id);
const picker=mountCardPicker({cards,artNode,preview:true,pilotSummary:c=>pilotDetails[c.id]?.join('\n')??c.effect}),music=mountBattleRoyalMusic();mountBattleSe();
const editor=mountDeckEditor({cards,artNode,owned:()=>unlocked,trigger:$('deckEdit'),onSave:ids=>{try{localStorage.setItem(deckKey,JSON.stringify(ids));}catch{}}});
try{const ids=JSON.parse(localStorage.getItem(deckKey));if(ids)editor.replace(ids);}catch{}
$('start').disabled=false;
function updateSetup(){picker.refresh();const p={machine:$('machine').value,pilot:$('pilot').value,form:1};for(const [id,type] of [['machineArt','machine'],['pilotArt','pilot']]){const path=assetPath(p,type);if(art.has(path))$(id).src=art.get(path);else $(id).removeAttribute('src');}const pilot=cards.pilots.find(x=>x.id===p.pilot);$('ability').textContent=(pilotDetails[pilot.id]?.join(' ')??pilot.effect)+(pilot.chipPrice?'（開発用解放・正式版では50 CHIP）':'');$('formSettings').hidden=p.machine!=='騎';}
$('machine').onchange=$('pilot').onchange=updateSetup;updateSetup();loadArt().catch(error=>{$('setup').dataset.cardAssets='error';console.warn('Card assets unavailable',error);});
function save(){try{localStorage.setItem(storageKey,JSON.stringify({match,run,entry,pausedAt:pausedAt||clock()}));}catch{}}
function restore(){try{const saved=JSON.parse(localStorage.getItem(storageKey));if(saved?.match?.battle?.players?.[playerId]?.deck&&saved?.match?.cards&&saved.match.battle.ring.includes(playerId)){match=saved.match;run=saved.run;entry=saved.entry;pausedAt=saved.pausedAt;$('resume').hidden=false;}}catch{}}
restore();
function showBattle(show){if(!show)battleSe.stop();music.setScene(show?'battle':'menu');battleView.reset();document.body.classList.toggle('in-battle',show);$('game').hidden=!show;$('setup').hidden=show;$('guide').hidden=true;window.scrollTo(0,0);}
function startMatch(){match=createMatch(cpuEntries(run.size,entry,cards),cards,clock(),Math.random,{opening:true});active=true;pausedAt=0;showBattle(true);save();render();}
$('start').onclick=()=>{try{entry={id:playerId,machine:$('machine').value,pilot:$('pilot').value,deck:editor.value(),unlocked:[...unlocked],counts:counts('alloc'),formCounts:counts('forms'),defenseCount:Number($('defenseCount').value)};run=createCpuRun();startMatch();}catch(e){$('setupError').textContent='デッキ・カード・配分を確認しよう。（'+e.message+'）';}};
function defeated(){return !!match?.battle?.winner&&!match.window&&match.battle.winner!==playerId;}
$('pause').onclick=()=>{active=false;if(defeated()){match=null;entry=null;run=createCpuRun();pausedAt=0;try{localStorage.removeItem(storageKey);}catch{}showBattle(false);$('resume').hidden=true;return;}pausedAt=clock();save();showBattle(false);$('resume').hidden=false;};
$('resume').onclick=()=>{if(!match)return;const elapsed=Math.max(0,clock()-pausedAt);if(match.window){match.window.openedAt+=elapsed;match.window.deadline+=elapsed;}if(match.noticeResume){match.noticeResume.openedAt+=elapsed;match.noticeResume.deadline+=elapsed;}active=true;pausedAt=0;showBattle(true);render();};
const battleView=createDeckBattleView({playerId,clock,artNode,assetVersion:()=>art.size,playerName:id=>id.toUpperCase(),onChoose:(windowId,field,value)=>{try{choose(match,playerId,windowId,field,value,clock());save();render();}catch{}},onNext:won=>{run=nextCpuRun(run,won);startMatch();}});
function render(){if(match){$('pause').textContent=defeated()?'終了':'中断・保存';battleView.render(publicMatch(match,playerId),run);}}

setInterval(()=>{if(!active||!match)return;const now=clock();if(match.window&&now>=match.window.deadline){try{advanceMatch(match,now);save();}catch(e){active=false;pausedAt=now;save();$('status').textContent='進行エラー：'+e.message;return;}}if(now-lastRender>=250){lastRender=now;render();}},80);
