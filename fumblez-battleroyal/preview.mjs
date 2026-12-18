import {createMatch,choose,advanceMatch,publicMatch,cpuEntries,createCpuRun,nextCpuRun,resultStage,FORM_SHOWCASE_MS} from './play.mjs';
import {neighbours} from './core.mjs';
import {seatPositions,diceLayout} from './layout.mjs';
const $=id=>document.getElementById(id),cards=await fetch('./cards.json').then(r=>{if(!r.ok)throw Error('cards');return r.json();});
const mNames={'将':'general','帝':'emperor','官':'officer','士':'soldier','王':'king','騎':'knight','軍':'army','衛':'guard','博':'scholar'};
const art=new Map(),playerId='me',storageKey='battleroyal-preview-v1';
let match=null,run=createCpuRun(),entry=null,active=false,pausedAt=0,lastRender=0,lastKey='';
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
  $('assetStatus').textContent='カード画像28枚読み込み完了';updateSetup();return;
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
 if(art.size!==28)throw Error('asset count');$('assetStatus').textContent='カード画像28枚読み込み完了';updateSetup();
}
function fillSelect(id,values,format){for(const x of values){const o=node('option',format(x));o.value=x.id??x.name;$(id).append(o);}}
fillSelect('machine',cards.machines,x=>x.name);fillSelect('pilot',cards.pilots,x=>x.name+(x.grade==='normal'?'':' / '+x.grade));
function alloc(id){for(let i=1;i<=3;i++){const label=node('label',String(i)+'個');if(id==='forms')label.textContent=['壱式','弐式','参式'][i-1];const input=node('input');input.type='number';input.min=0;input.max=9;input.value=3;input.inputMode='numeric';label.append(input);$(id).append(label);}}
alloc('alloc');alloc('forms');
const counts=id=>[...$(id).querySelectorAll('input')].map(x=>Number(x.value));
function updateSetup(){const p={machine:$('machine').value,pilot:$('pilot').value,form:1};for(const [id,type] of [['machineArt','machine'],['pilotArt','pilot']]){const path=assetPath(p,type);if(art.has(path))$(id).src=art.get(path);else $(id).removeAttribute('src');}const pilot=cards.pilots.find(x=>x.id===p.pilot);$('ability').textContent=pilot.effect+(pilot.chipPrice?'（正式版では50 CHIP）':'');$('formSettings').hidden=!(p.machine==='騎'&&p.pilot==='bull-master');}
$('machine').onchange=$('pilot').onchange=updateSetup;updateSetup();loadArt().catch(()=>{$('assetStatus').textContent='画像を読み込めません。テキストで試遊できます。';});
function save(){try{localStorage.setItem(storageKey,JSON.stringify({match,run,entry,pausedAt:pausedAt||clock()}));}catch{}}
function restore(){try{const saved=JSON.parse(localStorage.getItem(storageKey));if(saved?.match?.battle?.ring?.includes(playerId)){match=saved.match;run=saved.run;entry=saved.entry;pausedAt=saved.pausedAt;$('resume').hidden=false;}}catch{}}
restore();
function showBattle(show){lastKey='';document.body.classList.toggle('in-battle',show);$('game').hidden=!show;$('setup').hidden=show;$('guide').hidden=true;window.scrollTo(0,0);}
function startMatch(){match=createMatch(cpuEntries(run.size,entry,cards),cards,clock());active=true;pausedAt=0;showBattle(true);save();render();}
$('start').onclick=()=>{try{entry={id:playerId,machine:$('machine').value,pilot:$('pilot').value,counts:counts('alloc'),formCounts:counts('forms')};run=createCpuRun();startMatch();}catch{$('setupError').textContent='配分はそれぞれ0〜9、合計9にしてください。';}};
$('pause').onclick=()=>{active=false;pausedAt=clock();save();showBattle(false);$('resume').hidden=false;};
$('resume').onclick=()=>{if(!match)return;const elapsed=Math.max(0,clock()-pausedAt);if(match.window){match.window.openedAt+=elapsed;match.window.deadline+=elapsed;}active=true;pausedAt=0;showBattle(true);render();};
const symbols=['⚀','⚁','⚂','⚃','⚄','⚅'];
function diceBox(title,faces,color,rolling=false){const x=node('div',undefined,'dice-side '+color);x.append(node('div',title));const r=node('div',undefined,'dice-row');for(const v of faces){const die=node('span',symbols[(rolling?Math.floor(Math.random()*6):v-1)],'die');if(rolling)die.dataset.rolling='1';r.append(die);}x.append(r);return x;}
// Keep confirmed damage and recovery compact without discarding their totals.
function resultText(p,extra){
 const totals=new Map(),kos=[];
 const label=id=>id===playerId?'YOU':id.toUpperCase();
 for(const e of p.events){
  if(e.kind==='damage'||e.kind==='heal'){
   const t=totals.get(e.id)??{damage:0,heal:0};t[e.kind]+=e.amount;totals.set(e.id,t);
  }else if(e.kind==='ko')kos.push(label(e.killer)+' 撃破！');
  else if(e.kind==='double-ko')kos.push('双方撃破！');
 }
 const lines=[...totals].map(([id,t])=>label(id)+' '+[t.damage?'被弾 '+t.damage:'',t.heal?'回復 '+t.heal:''].filter(Boolean).join(' / '));
 if(kos.length)lines.push(kos.join(' / '));
 if(extra)lines.push('追加 '+extra.faces.map(v=>symbols[v-1]).join(' ')+'　'+extra.attack+'−'+extra.reduction+'−DF'+extra.defense);
 return lines.join('\n');
}
const formNames=['壱式','弐式','参式'];
function showTransformation(w,board){
 const change=w.transformation;if(!change)return;
 const fighter=board.players[change.id],panel=node('div',undefined,'form-showcase'),cards=node('div',undefined,'form-showcase-cards');
 panel.setAttribute('aria-label','騎 '+formNames[change.from-1]+'から'+formNames[change.to-1]+'へ変形');
 const old=artNode({...fighter,form:change.from},'machine'),next=artNode({...fighter,form:change.to},'machine');
 old.className='form-prior';next.className='form-next';old.alt=formNames[change.from-1];next.alt=formNames[change.to-1];
 cards.append(old,next);
 const label=node('strong',formNames[change.to-1]+'へ変形！','form-announcement');
 panel.append(cards,label);
 panel.style.setProperty('--form-time',FORM_SHOWCASE_MS+'ms');
 panel.style.setProperty('--form-delay',-Math.max(0,FORM_SHOWCASE_MS-(w.deadline-clock()))+'ms');
 $('ring').append(panel);
}
function render(){
 if(!match)return;const p=publicMatch(match,playerId),w=p.window,resultRoll=p.events.find(e=>e.kind==='normal-roll'),result=w?.kind==='result'&&resultRoll;
 const stage=result?resultStage(p.events,w.deadline,clock()):null,board=result&&stage!=='impact'&&w.before?w.before:p;
 const a=result?resultRoll.turn:board.turn,b=result?resultRoll.target:w?.kind==='duel'?(board.turn===playerId&&w.submitted.target?w.submitted.target:neighbours(board.ring,board.turn).left):null;
 $('run').textContent=run.size+'人戦 / '+run.wins+'連勝';$('clock').textContent=w?result?'対決中':w.kind==='transform'?'変形中':Math.max(0,Math.ceil((w.deadline-clock())/1000))+'秒':'終了';
 // Never replace tappable nodes just to update the clock or animate dice.
 const key=JSON.stringify([w?.id,w?.submitted,stage,board.ring,board.players,board.scores,art.size,run.wins]);
 if(key===lastKey){for(const d of document.querySelectorAll('[data-rolling]'))d.textContent=symbols[Math.floor(Math.random()*6)];return;}
 lastKey=key;
 $('ring').replaceChildren();$('ring').dataset.size=board.ring.length;board.ring.forEach((id,i)=>{const f=board.players[id],pos=seatPositions(board.ring.length)[i],button=node('button',undefined,'fighter'+(id===playerId?' me':'')+(id===a?' green':id===b?' red':''));button.style.gridRow=pos[0];button.style.gridColumn=pos[1];button.append(node('span',id===playerId?'YOU':id.toUpperCase(),'who'));const pair=node('div',undefined,'art');pair.append(artNode(f,'machine'),artNode(f,'pilot'));button.append(pair);button.append(node('span',f.machine+' HP '+f.hp+'/'+f.maxHp,'stats'));const hp=node('div',undefined,'hp'),bar=node('span');bar.style.width=(100*f.hp/f.maxHp)+'%';hp.append(bar);button.append(hp,node('span','SP '+f.sp+' / DF '+f.df+' / ★'+board.scores[id],'stats'));button.onclick=()=>{if(w?.options.target?.includes(id)&&!Object.hasOwn(w.submitted,'target')){try{choose(match,playerId,w.id,'target',id,clock());save();render();}catch{}}};$('ring').append(button);});
 $('duel').replaceChildren();$('duel').className='';$('choices').replaceChildren();$('result').textContent='';
 if(result){
  const extra=p.events.find(e=>e.kind==='extra-roll'),rolling=stage==='rolling';
  $('status').textContent=stage==='extra'?'追加ロール':stage==='impact'?'戦闘結果':stage==='normal'?'出目確定'+(p.events.some(e=>e.kind==='pilot-conversion')?'・能力発動':''):'ダイス対決';
  const layout=diceLayout(board.ring,a,b);$('duel').className=layout.direction;
  for(const group of layout.groups)$('duel').append(diceBox(group.id,group.id===a?resultRoll.turnFaces:resultRoll.targetFaces,group.color,rolling));
  if(stage==='normal')$('result').textContent=resultRoll.winner?resultRoll.winner+' ダイス勝利':'あいこ';
  if(stage==='extra'&&extra)$('result').textContent='追加：'+extra.faces.map(v=>symbols[v-1]).join(' ')+'\n攻撃 '+extra.attack+' − '+extra.reduction+' − DF '+extra.defense;
  if(stage==='impact')$('result').textContent=resultText(p,extra);
 }
 else if(w?.kind==='transform'){
  $('status').textContent='騎 '+formNames[w.transformation.to-1]+'へ変形！';showTransformation(w,board);
 }
 else if(w){
  $('status').textContent=w.kind==='duel'?'ダイスをタップ！ 緑：手番／赤：予定対象（確定前）':w.kind==='form'?'騎の形態を選択':'撃破した相手の位置を選択';
  for(const [field,options] of Object.entries(w.options)){if(field==='target')continue;for(const value of options){const label=field==='dice'?'':field==='form'?formNames[value-1]:value?'右隣へ移す':'そのまま';const btn=node('button',label,Object.hasOwn(w.submitted,field)&&w.submitted[field]===value?'selected':'');if(field==='dice'){btn.style.borderColor=p.turn===playerId?'#50db85':'#f46868';btn.setAttribute('aria-label','ダイス'+value+'個');for(let i=0;i<value;i++){const d=node('span',symbols[Math.floor(Math.random()*6)]);d.dataset.rolling='1';btn.append(d);}}btn.disabled=Object.hasOwn(w.submitted,field);btn.onclick=()=>{try{choose(match,playerId,w.id,field,value,clock());save();render();}catch{}};$('choices').append(btn);}}
 }
 if(!w&&p.winner){$('status').textContent=p.winner===playerId?'WIN！':'LOSE';const next=node('button',p.winner===playerId?'次の対戦へ':'2人戦から再挑戦');next.onclick=()=>{run=nextCpuRun(run,p.winner===playerId);startMatch();};$('choices').append(next);}
}
setInterval(()=>{if(!active||!match)return;const now=clock();if(match.window&&now>=match.window.deadline){advanceMatch(match,now);save();}if(now-lastRender>=250){lastRender=now;render();}},80);
