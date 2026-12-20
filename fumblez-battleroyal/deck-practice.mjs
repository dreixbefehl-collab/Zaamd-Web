import {orderedPickerCards,appendPickerCategory} from './card-picker.mjs';
import {createMatch,choose,advanceMatch,publicMatch,cpuEntries,resultStage,RESULT_NORMAL_MS,dicePresentation} from './deck-play.mjs';
import {practiceLesson,guideReady,GUIDE_DICE_VIEW_MS,lessonAttackOptions,nextLessonProgress} from './deck-guide.mjs';
import {createDeckBattleView} from './deck-battle-view.mjs';
import {pilotDetails} from './deck-editor.mjs';
import {mountBattleRoyalMusic} from './bgm.mjs';
import {mountBattleSe,battleSe} from './se.mjs';
import {attackStyle,attackContactMs} from './layout.mjs';
import {showPilotStrike,showPilotRemoval} from './deck-visuals.mjs';
import {renderPilotStack} from './deck-view-parts.mjs';
const $=id=>document.getElementById(id),me='me',art=new Map(),names={'将':'general','帝':'emperor','官':'officer','士':'soldier','王':'king','騎':'knight','軍':'army','衛':'guard','博':'scholar'};
const music=mountBattleRoyalMusic();mountBattleSe();
let progress={machineDone:false,pilotAttempted:false};
let match=null,size=2,active=false,waiting=null,seen=null,cards=null,selected={machine:null,pilot:null},hintText='',pausedAt=null,taught=new Set(),lessonPages=[],lessonPage=0;
const el=(tag,t)=>{const n=document.createElement(tag);if(t!=null)n.textContent=t;return n;};
const artNode=(p,k)=>{const n=el('img');const key=k==='machine'?'machines/'+names[p.machine]+(p.machine==='騎'&&p.form>1?'-'+p.form:'')+'.png':'pilots/'+p.pilot+(['emperor-master','arkin-master','bull-master'].includes(p.pilot)?'.jpg':'.png');n.alt=k==='machine'?p.machine:p.pilot;if(art.has(key))n.src=art.get(key);return n;};
const clock=()=>pausedAt??Date.now();
function showHint(copy){if(copy===hintText)return;hintText=copy;$('practiceGuideText').textContent=copy;}
function setGuidePaused(value){$('practiceContinue').disabled=!value;$('practiceGuide').dataset.paused=String(value);$('ring').inert=value;$('choices').inert=value;}
function stopForLesson(lesson){taught.add(lesson.key);lessonPages=lesson.pages??[lesson.text];lessonPage=0;pausedAt=Date.now();$('game').querySelector('.br-deck-choice-screen')?.setAttribute('inert','');showHint(lessonPages[0]);setGuidePaused(true);$('practiceContinue').textContent=lessonPages.length>1?'次へ':'OK';$('clock').textContent='ガイド中';}
function resumeGuide(){if(pausedAt===null)return;if(lessonPage+1<lessonPages.length){lessonPage++;showHint(lessonPages[lessonPage]);$('practiceContinue').textContent=lessonPage+1<lessonPages.length?'次へ':'OK';return;}lessonPages=[];lessonPage=0;const elapsed=Date.now()-pausedAt;if(match?.window){match.window.openedAt+=elapsed;match.window.deadline+=elapsed;}pausedAt=null;$('game').querySelector('.br-deck-choice-screen')?.removeAttribute('inert');setGuidePaused(false);showHint('');render();}
$('practiceContinue').onclick=resumeGuide;
const view=createDeckBattleView({playerId:me,clock,artNode,assetVersion:()=>art.size,playerName:id=>id==='me'?'YOU':id.toUpperCase(),onChoose:(id,field,value)=>{if(!active||!match.window||pausedAt!==null)return;try{choose(match,me,id,field,value,clock());if(field==='attack'&&value!=='machine')progress.pilotAttempted=true;waiting=null;match.window.deadline=clock()+350;render();}catch{}},onNext:()=>{finish();$('practiceError').textContent='練習終了。もう一度戦うか、3人戦にも挑戦しよう。';}});
function finish(){active=false;pausedAt=null;setGuidePaused(false);showHint('');waiting=null;view.reset();battleSe.stop();music.setScene('menu');document.body.classList.remove('in-battle','in-practice');$('game').hidden=true;$('practiceIntro').hidden=false;}
$('pause').onclick=finish;
function pick(kind){
 const dlg=el('dialog');dlg.className='br-card-picker';const head=el('div');head.className='br-picker-head';head.append(el('h2',kind==='machine'?'機体を選ぼう':'パイロットを選ぼう'));const close=el('button','閉じる');close.onclick=()=>dlg.close();head.append(close);
 const grid=el('div');grid.className='br-picker-grid';
 let previousGrade=null;
 for(const c of orderedPickerCards(cards,kind).filter(c=>kind==='machine'||!c.chipPrice)){if(kind==='pilot'){appendPickerCategory(grid,c,previousGrade);previousGrade=c.grade;}const id=c.id??c.name,b=el('button');b.className='br-picker-card';b.dataset.cardId=id;b.append(artNode(kind==='machine'?{machine:id,form:1}:{pilot:id},kind),el('strong',c.name),el('small',kind==='machine'?'HP '+c.hp+' / DF '+c.df+' / SP '+c.sp:(pilotDetails[c.id]?.join(' ')??c.effect)));b.onclick=()=>{selected[kind]=id;drawCards();dlg.close();};grid.append(b);}
 dlg.append(head,grid);document.body.append(dlg);dlg.addEventListener('close',()=>dlg.remove(),{once:true});dlg.showModal();
}
function drawCards(){const wrap=$('practiceCards');wrap.replaceChildren();for(const k of ['machine','pilot']){const b=el('button');b.className='practice-pick';if(selected[k])b.append(artNode({machine:selected.machine,pilot:selected.pilot,form:1},k));else b.append(el('span',k==='machine'?'機体カード':'パイロットカード'));b.append(el('strong',(k==='machine'?'機体':'パイロット')+'を選ぶ'));b.onclick=()=>pick(k);wrap.append(b);}for(const id of ['practiceStart','practiceThree'])$(id).disabled=!selected.machine||!selected.pilot;}
function start(n){if(!selected.machine||!selected.pilot)return;progress={machineDone:false,pilotAttempted:false};taught=new Set();lessonPages=[];lessonPage=0;pausedAt=null;setGuidePaused(false);showHint('');size=n;const now=clock();match=createMatch(cpuEntries(n,{id:me,...selected,counts:[3,3,3],formCounts:[3,3,3],defenseCount:5},cards,Math.random,{practice:true}),cards,now,Math.random,{opening:true,practice:true});active=true;waiting=null;seen=null;view.reset();$('practiceIntro').hidden=true;$('game').hidden=false;document.body.classList.add('in-battle','in-practice');music.setScene('battle');render();}
function render(){
 if(!active||pausedAt!==null)return;const w=match.window;
 if(w&&w.id!==seen){seen=w.id;if(w.kind==='result'){progress=nextLessonProgress(progress,match.battle.events);w.deadline+=GUIDE_DICE_VIEW_MS;w.normalMs=(w.normalMs??RESULT_NORMAL_MS)+GUIDE_DICE_VIEW_MS;}if(w.kind==='attack-target'&&w.options[me]?.attack)w.options[me].attack=lessonAttackOptions(w.options[me].attack,progress);waiting=Object.keys(w.options[me]??{}).length?w.id:null;if(waiting!==null){w.attentionMs=0;w.deadline=clock()+86400000;}}
 const snapshot=publicMatch(match,me);if(snapshot.window)snapshot.window.unlimitedChoices=true;if(w?.kind==='result')snapshot.window.normalMs=w.normalMs;view.render(snapshot,{size,wins:0,label:'ガイド付き練習',unlimitedChoices:true});
 if(waiting!==null)$('clock').textContent='時間制限なし';
 const stage=w?.kind==='result'?resultStage(snapshot.events,w.deadline,clock(),w.impactMs,w.normalMs,w):null;
 const lesson=practiceLesson(snapshot,stage==='normal'&&dicePresentation(snapshot.events,w,clock()).key!=='verdict'?'rolling':stage,me,progress.machineDone);
 if(w&&lesson&&!taught.has(lesson.key)&&guideReady(w,stage,clock()))stopForLesson(lesson);
 else showHint('');
}
setInterval(()=>{if(!active||!match||pausedAt!==null)return;if(waiting===null&&match.window&&clock()>=match.window.deadline)advanceMatch(match,clock());render();},100);
try{cards=await fetch('./cards.json').then(r=>{if(!r.ok)throw Error();return r.json();});const index=await fetch('./asset-index.json').then(r=>{if(!r.ok)throw Error();return r.json();});for(const file of index.files)art.set(file,'./cards/'+index.paths[file]);if(new URLSearchParams(location.search).get('attack-review')==='1')startAttackReview();else{drawCards();$('practiceStart').onclick=()=>start(2);$('practiceThree').onclick=()=>start(3);}}catch{$('practiceError').textContent='カードの読み込みに失敗した。再読み込みしよう。';}

// Isolated opt-in comparison. Original renderers copied verbatim from the two reviewed commits.
function startAttackReview(){
 const node=(tag,text,cls)=>{const n=el(tag,text);if(cls)n.className=cls;return n;};
 const backNode=()=>{const n=node('img');n.src='./card-back.webp';return n;};
 function previousAttack(visual,fighters,before,w,pilotCard=null){
 if(!visual)return;
 const source=fighters.find(f=>f.dataset.player===visual.source),target=fighters.find(f=>f.dataset.player===visual.target);
 const machine=source?.querySelector('.art>img'),other=pilotCard??target?.querySelector('.art>img');if(!machine||!other)return;
 const ring=$('ring'),r=ring.getBoundingClientRect(),a=machine.getBoundingClientRect(),b=pilotCard?{x:r.left+r.width/2-other.offsetWidth/2,y:r.top+r.height/2-other.offsetHeight/2,width:other.offsetWidth,height:other.offsetHeight}:other.getBoundingClientRect();
 const x=a.x+a.width/2-r.x-ring.clientLeft,y=a.y+a.height/2-r.y-ring.clientTop,tx=b.x+b.width/2-r.x-ring.clientLeft,ty=b.y+b.height/2-r.y-ring.clientTop;
 const dx=tx-x,dy=ty-y,len=Math.hypot(dx,dy)||1,angle=Math.atan2(dy,dx)*180/Math.PI;
 const style=visual.style,heavy=visual.heavy,hitMs=attackContactMs(visual);
 const elapsed=Math.max(0,(w.impactMs??1500)-(w.deadline-clock()));
 source.style.setProperty('--fx-elapsed',-elapsed+'ms');if(!pilotCard)target.classList.add('br-attack-impact');const hp=pilotCard?null:target.querySelector('.br-hp-value');if(hp&&before.players[visual.target])hp.dataset.beforeHp='HP '+before.players[visual.target].hp;target.style.setProperty('--fx-hit',Math.max(0,hitMs-elapsed)+'ms');
 ring.dataset.attackStyle=style;ring.style.setProperty('--fx-hit',Math.max(0,hitMs-elapsed)+'ms');
 if(style==='lunge'){source.style.setProperty('--lunge-x',Math.round(dx/len*17)+'px');source.style.setProperty('--lunge-y',Math.round(dy/len*17)+'px');source.classList.add('br-attack-lunge');if(!pilotCard)return;}
 const fx=node('div',undefined,'br-attack-fx');fx.dataset.effect=style;fx.setAttribute('aria-hidden','true');
 fx.style.setProperty('--fx-elapsed',-elapsed+'ms');fx.style.setProperty('--fx-travel-x',dx+'px');fx.style.setProperty('--fx-travel-y',dy+'px');fx.style.setProperty('--fx-angle',angle+'deg');fx.style.setProperty('--fx-length',len+'px');
 const at=(cls,cx,cy)=>{const n=node('span',undefined,cls);n.style.left=cx+'px';n.style.top=cy+'px';fx.append(n);return n;};
 if(style==='ram'){
  const card=artNode(before.players[visual.source],'machine');card.className='br-ram-card';card.style.left=(x-a.width/2)+'px';card.style.top=(y-a.height/2)+'px';card.style.width=a.width+'px';card.style.height=a.height+'px';fx.append(card);
  source.classList.add('br-ram-source');
 }else if(style.startsWith('beam-')){
  const color=style.split('-')[1];fx.dataset.color=color;fx.classList.toggle('br-heavy-beam',heavy);
  at('br-beam-charge',x,y);
  const ray=at('br-beam-track',x,y);ray.append(node('i',undefined,'br-beam-ray'));
  if(heavy){
   // Adapt Android _ShotBeamPainter FINAL BLOW: white core, colored middle,
   // blurred halo, wavering energy bands, muzzle flash and impact ring.
   const ns='http://www.w3.org/2000/svg',wave=document.createElementNS(ns,'svg');wave.setAttribute('viewBox','0 0 300 64');wave.setAttribute('preserveAspectRatio','none');wave.classList.add('br-beam-waves');
   for(let i=0;i<3;i++){const path=document.createElementNS(ns,'path');const y=19+i*13;path.setAttribute('d','M0 32 Q25 '+(y-12)+' 50 '+y+' T100 '+y+' T150 '+y+' T200 '+y+' T250 '+y+' T300 32');path.setAttribute('fill','none');path.setAttribute('stroke',i===1?'white':'var(--beam-glow)');path.setAttribute('stroke-width',i===1?'2':'3.5');path.setAttribute('stroke-linecap','round');path.style.setProperty('--wave-delay',(-i*130)+'ms');wave.append(path);}ray.firstChild.append(wave);
   at('br-beam-muzzle',x,y);at('br-beam-impact-ring',tx,ty);at('br-beam-screen-flash',r.width/2,r.height/2);
  }
 }else if(style==='slash'){
  const marks=at('br-slash-marks',tx,ty);
  for(let i=0;i<3;i++){const n=node('i');n.style.setProperty('--slash-angle',(-45+i*42)+'deg');n.style.setProperty('--slash-delay',(i*90)+'ms');marks.append(n);}
 }else if(style==='scatter'||style==='bullet'){
  const count=style==='scatter'?7:1;
  for(let i=0;i<count;i++){
   const spread=style==='scatter'?(i-3)*5:0,px=tx+Math.cos((angle+90)*Math.PI/180)*spread,py=ty+Math.sin((angle+90)*Math.PI/180)*spread;
   const pellet=at('br-projectile',x,y);pellet.style.setProperty('--px',(px-x)+'px');pellet.style.setProperty('--py',(py-y)+'px');pellet.style.setProperty('--pellet-delay',(style==='scatter'?(i%3)*25:0)+'ms');
   if(style==='scatter'){const hole=at('br-card-hole',px,py);hole.style.setProperty('--pellet-delay',(i%3)*25+'ms');}
  }
 }
 const flash=at('br-fx-impact',tx,ty);flash.style.setProperty('--fx-contact',hitMs+'ms');
 ring.append(fx);
}
 function currentAttack(visual,fighters,before,w,pilotCard=null){
 if(!visual)return;
 const source=fighters.find(f=>f.dataset.player===visual.source),target=fighters.find(f=>f.dataset.player===visual.target);
 const machine=source?.querySelector('.art>img'),other=pilotCard??target?.querySelector('.art>img');if(!machine||!other)return;
 const ring=$('ring'),r=ring.getBoundingClientRect(),a=machine.getBoundingClientRect(),b=pilotCard?{x:r.left+r.width/2-other.offsetWidth/2,y:r.top+r.height/2-other.offsetHeight/2,width:other.offsetWidth,height:other.offsetHeight}:other.getBoundingClientRect();
 const x=a.x+a.width/2-r.x-ring.clientLeft,y=a.y+a.height/2-r.y-ring.clientTop,tx=b.x+b.width/2-r.x-ring.clientLeft,ty=b.y+b.height/2-r.y-ring.clientTop;
 const dx=tx-x,dy=ty-y,len=Math.hypot(dx,dy)||1,angle=Math.atan2(dy,dx)*180/Math.PI;
 const style=visual.style,heavy=visual.heavy,hitMs=attackContactMs(visual);
 const elapsed=Math.max(0,(w.impactMs??1500)-(w.deadline-clock()));
 source.style.setProperty('--fx-elapsed',-elapsed+'ms');if(pilotCard){pilotCard.classList.add('br-pilot-struck');pilotCard.style.setProperty('--fx-hit',Math.max(0,hitMs-elapsed)+'ms');}else target.classList.add('br-attack-impact');const hp=pilotCard?null:target.querySelector('.br-hp-value');if(hp&&before.players[visual.target])hp.dataset.beforeHp='HP '+before.players[visual.target].hp;target.style.setProperty('--fx-hit',Math.max(0,hitMs-elapsed)+'ms');
 ring.dataset.attackStyle=style;ring.style.setProperty('--fx-hit',Math.max(0,hitMs-elapsed)+'ms');
 if(style==='lunge'){source.style.setProperty('--lunge-x',Math.round(dx/len*17)+'px');source.style.setProperty('--lunge-y',Math.round(dy/len*17)+'px');source.classList.add('br-attack-lunge');return;}
 const fx=node('div',undefined,'br-attack-fx');fx.dataset.effect=style;fx.setAttribute('aria-hidden','true');
 fx.style.setProperty('--fx-elapsed',-elapsed+'ms');fx.style.setProperty('--fx-travel-x',dx+'px');fx.style.setProperty('--fx-travel-y',dy+'px');fx.style.setProperty('--fx-angle',angle+'deg');fx.style.setProperty('--fx-length',len+'px');
 const at=(cls,cx,cy)=>{const n=node('span',undefined,cls);n.style.left=cx+'px';n.style.top=cy+'px';fx.append(n);return n;};
 if(style==='ram'){
  const card=artNode(before.players[visual.source],'machine');card.className='br-ram-card';card.style.left=(x-a.width/2)+'px';card.style.top=(y-a.height/2)+'px';card.style.width=a.width+'px';card.style.height=a.height+'px';fx.append(card);
  source.classList.add('br-ram-source');
 }else if(style.startsWith('beam-')){
  const color=style.split('-')[1];fx.dataset.color=color;fx.classList.toggle('br-heavy-beam',heavy);
  at('br-beam-charge',x,y);
  const ray=at('br-beam-track',x,y);ray.append(node('i',undefined,'br-beam-ray'));
  if(heavy){
   // Adapt Android _ShotBeamPainter FINAL BLOW: white core, colored middle,
   // blurred halo, wavering energy bands, muzzle flash and impact ring.
   const ns='http://www.w3.org/2000/svg',wave=document.createElementNS(ns,'svg');wave.setAttribute('viewBox','0 0 300 64');wave.setAttribute('preserveAspectRatio','none');wave.classList.add('br-beam-waves');
   for(let i=0;i<3;i++){const path=document.createElementNS(ns,'path');const y=19+i*13;path.setAttribute('d','M0 32 Q25 '+(y-12)+' 50 '+y+' T100 '+y+' T150 '+y+' T200 '+y+' T250 '+y+' T300 32');path.setAttribute('fill','none');path.setAttribute('stroke',i===1?'white':'var(--beam-glow)');path.setAttribute('stroke-width',i===1?'2':'3.5');path.setAttribute('stroke-linecap','round');path.style.setProperty('--wave-delay',(-i*130)+'ms');wave.append(path);}ray.firstChild.append(wave);
   at('br-beam-muzzle',x,y);at('br-beam-impact-ring',tx,ty);at('br-beam-screen-flash',r.width/2,r.height/2);
  }
 }else if(style==='slash'){
  const marks=at('br-slash-marks',tx,ty);
  for(let i=0;i<3;i++){const n=node('i');n.style.setProperty('--slash-angle',(-45+i*42)+'deg');n.style.setProperty('--slash-delay',(i*90)+'ms');marks.append(n);}
 }else if(style==='scatter'||style==='bullet'){
  const count=style==='scatter'?7:1;
  for(let i=0;i<count;i++){
   const spread=style==='scatter'?(i-3)*5:0,px=tx+Math.cos((angle+90)*Math.PI/180)*spread,py=ty+Math.sin((angle+90)*Math.PI/180)*spread;
   const pellet=at('br-projectile',x,y);pellet.style.setProperty('--px',(px-x)+'px');pellet.style.setProperty('--py',(py-y)+'px');pellet.style.setProperty('--pellet-delay',(style==='scatter'?(i%3)*25:0)+'ms');
   if(style==='scatter'){const hole=at('br-card-hole',px,py);hole.style.setProperty('--pellet-delay',(i%3)*25+'ms');}
  }
 }
 const flash=at('br-fx-impact',tx,ty);flash.style.setProperty('--fx-contact',hitMs+'ms');
 ring.append(fx);
}
 const ring=$('ring'),game=$('game'),controls=$('choices');
 $('practiceIntro').hidden=true;game.hidden=false;document.body.classList.add('in-battle','br-attack-review');
 $('practiceGuide').hidden=true;controls.style.cssText='position:relative;z-index:60;min-height:88px;height:auto;overflow:visible;flex-shrink:0';$('result').style.pointerEvents='none';$('run').textContent='攻撃演出 比較用';$('clock').textContent='記録・報酬なし';
 $('pause').textContent='練習へ戻る';$('pause').onclick=()=>location.href='./deck-practice.html';
 ring.dataset.size='2';ring.dataset.combat='true';ring.style.minHeight='120px';
 const select=(id,items)=>{const n=node('select');n.id=id;for(const [value,label] of items){const o=node('option',label);o.value=value;n.append(o);}return n;};
 const variants=cards.machines.flatMap(c=>c.name==='騎'?[1,2,3].map(f=>[c.name+':'+f,c.name+' '+['壱式','弐式','参式'][f-1]]):[[c.name+':1',c.name]]);
 const version=select('reviewVersion',[['previous','修正前（再確認）'],['current','現在の修正版']]);
 const machine=select('reviewMachine',variants),dice=select('reviewDice',[['1','1個'],['2','2個'],['3','3個']]),target=select('reviewTarget',[['machine','機体へ'],['pilot','パイロットへ']]);
 const play=node('button','再生'),all=node('button','全種類を順番に再生'),stop=node('button','停止');
 const fields=node('div');fields.style.cssText='position:relative;display:flex;flex-wrap:wrap;justify-content:center;gap:4px;pointer-events:auto';fields.append(version,machine,dice,target,play,all,stop);controls.replaceChildren(fields);
 let generation=0,timer=null;
 const halt=()=>{generation++;clearTimeout(timer);};
 function fixture(m,form){ring.replaceChildren();delete ring.dataset.attackStyle;ring.style.removeProperty('--fx-hit');
  const players={me:{machine:m,form,hp:500,deck:{main:{key:'main',pilot:'bull'},subs:[]}},other:{machine:'王',form:1,hp:500,deck:{main:{key:'main',pilot:'bull'},subs:[{key:'sub-0',pilot:'gil'}]}}};
  const fighters=Object.entries(players).map(([id,p],i)=>{const f=node('div',null,'fighter br-engaged '+(i?'red br-active-target':'green me duel-left br-active-turn'));f.dataset.player=id;f.style.gridColumn=String(i+1);f.style.gridRow='1';const pair=node('div',null,'art');pair.append(artNode(p,'machine'),renderPilotStack(p,{artNode,backNode}));f.append(pair,node('span',i?'CPU':'YOU','who'),node('strong','HP '+p.hp,'br-hp-value'));ring.append(f);return f;});
  return {players,fighters};
 }
 function replay(onDone){const token=++generation;clearTimeout(timer);const [m,form]=machine.value.split(':'),count=+dice.value,pilot=target.value==='pilot',previous=version.value==='previous',style=attackStyle(m,+form,count),visual={source:'me',target:'other',style,heavy:style.endsWith('-heavy'),count};const duration=visual.heavy?2300:1500;const {players,fighters}=fixture(m,+form);
  $('status').textContent=variants.find(x=>x[0]===machine.value)[1]+' ／ '+count+'個振り ／ '+(pilot?'パイロット':'機体');$('result').textContent=previous?'修正前の攻撃演出':'現在の攻撃演出';
  const event={kind:'pilot-attack',id:'me',defender:'other',targetKey:'sub-0',pilot:'gil',diceCount:count};
  let card=null;if(pilot){card=showPilotStrike({ring,event,artNode,backNode,elapsed:0,duration});if(previous)card.style.zIndex='18';}
  else fighters[1].classList.add('impact-hit');
  (previous?previousAttack:currentAttack)(visual,fighters,{players},{impactMs:duration,deadline:clock()+duration},card);
  battleSe.play(style.startsWith('beam-')?(visual.heavy?'beam-heavy':'beam-thin'):style==='lunge'?'attack':style);
  if(!pilot)battleSe.play('damage',attackContactMs(visual)/1000);
  timer=setTimeout(()=>{if(token!==generation)return;if(pilot){ring.querySelectorAll('.br-attack-fx,.br-deck-strike-card').forEach(x=>x.remove());showPilotRemoval({ring,event:{removed:[{pilot:'gil'}]},artNode,backNode,elapsed:0});battleSe.play('pilot-remove');timer=setTimeout(()=>{if(token===generation)onDone?.();},1700);}else onDone?.();},duration+100);
 }
 play.onclick=()=>replay();stop.onclick=()=>{halt();const [m,f]=machine.value.split(':');fixture(m,+f);$('result').textContent='停止';};all.onclick=()=>{halt();const queue=variants.flatMap(([m])=>[1,2,3].flatMap(d=>['machine','pilot'].map(t=>[m,d,t])));const next=()=>{const c=queue.shift();if(!c){$('result').textContent='全種類の再生終了';return;}machine.value=c[0];dice.value=String(c[1]);target.value=c[2];replay(next);};next();};
 for(const n of [version,machine,dice,target])n.onchange=()=>{halt();const [m,f]=machine.value.split(':');fixture(m,+f);};
 fixture('将',1);$('status').textContent='機体・ダイス数・攻撃先を選択';$('result').textContent='修正前と現在を切り替えて再生できる。';
}
