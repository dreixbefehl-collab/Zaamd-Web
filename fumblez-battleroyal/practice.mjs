import {orderedPickerCards,appendPickerCategory} from './card-picker.mjs';
import {createMatch,choose,advanceMatch,publicMatch,cpuEntries,resultStage,RESULT_NORMAL_MS} from './play.mjs';
import {practiceLessons,GUIDE_DICE_VIEW_MS,guideDiceLessonReady,guideImpactLessonReady} from './guide.mjs';
import {createBattleView} from './battle-view.mjs';
import {mountBattleRoyalMusic} from './bgm.mjs';
import {mountBattleSe,battleSe} from './se.mjs';
const $=id=>document.getElementById(id),me='me',art=new Map(),names={'将':'general','帝':'emperor','官':'officer','士':'soldier','王':'king','騎':'knight','軍':'army','衛':'guard','博':'scholar'};
const music=mountBattleRoyalMusic();mountBattleSe();
let match=null,size=2,active=false,waiting=null,seen=null,cards=null,selected={machine:null,pilot:null},pausedAt=null,taught=new Set(),lessonQueue=[];
const el=(tag,t)=>{const n=document.createElement(tag);if(t!=null)n.textContent=t;return n;};
const artNode=(p,k)=>{const n=el('img');const key=k==='machine'?'machines/'+names[p.machine]+(p.machine==='騎'&&p.form>1?'-'+p.form:'')+'.png':'pilots/'+p.pilot+(['emperor-master','arkin-master','bull-master'].includes(p.pilot)?'.jpg':'.png');n.alt=k==='machine'?p.machine:p.pilot;if(art.has(key))n.src=art.get(key);return n;};
const clock=()=>pausedAt??Date.now();
function hideLesson(){lessonQueue=[];const panel=$('practiceGuide');panel.hidden=true;delete panel.dataset.stage;if(pausedAt!==null){const delay=Date.now()-pausedAt;if(match?.window){match.window.openedAt+=delay;match.window.deadline+=delay;}pausedAt=null;}}
function displayLesson(){const l=lessonQueue.shift();if(!l)return;taught.add(l.key);$('practiceGuideTitle').textContent=l.title;$('practiceGuideText').textContent=l.text;$('practiceContinue').textContent=lessonQueue.length?'次へ':'ゲームに戻る';}
function showLessons(lessons,stage){if(pausedAt!==null)return;lessonQueue=lessons.filter(l=>!taught.has(l.key));if(!lessonQueue.length)return;pausedAt=Date.now();$('practiceGuide').dataset.stage=stage??'';$('practiceGuide').hidden=false;$('clock').textContent='ガイド中';displayLesson();}
$('practiceContinue').onclick=()=>{if(lessonQueue.length){displayLesson();return;}hideLesson();render();};
const view=createBattleView({playerId:me,clock,artNode,assetVersion:()=>art.size,playerName:id=>id==='me'?'YOU':id.toUpperCase(),onChoose:(id,field,value)=>{if(!active||!match.window||pausedAt!==null)return;try{choose(match,me,id,field,value,clock());waiting=null;match.window.deadline=clock()+350;render();}catch{}},onNext:()=>{finish();$('practiceError').textContent='練習おつかれさま！ 次は3人戦にも挑戦してみよう。';}});
function finish(){active=false;hideLesson();waiting=null;view.reset();battleSe.stop();music.setScene('menu');document.body.classList.remove('in-battle','in-practice');$('game').hidden=true;$('practiceIntro').hidden=false;}
$('pause').onclick=finish;
function pick(kind){
 const dlg=el('dialog');dlg.className='br-card-picker';const head=el('div');head.className='br-picker-head';head.append(el('h2',kind==='machine'?'機体を選ぼう':'パイロットを選ぼう'));const close=el('button','閉じる');close.onclick=()=>dlg.close();head.append(close);
 const grid=el('div');grid.className='br-picker-grid';
 let previousGrade=null;
 for(const c of orderedPickerCards(cards,kind).filter(c=>kind==='machine'||!c.chipPrice)){if(kind==='pilot'){appendPickerCategory(grid,c,previousGrade);previousGrade=c.grade;}const id=c.id??c.name,b=el('button');b.className='br-picker-card';b.dataset.cardId=id;b.append(artNode(kind==='machine'?{machine:id,form:1}:{pilot:id},kind),el('strong',c.name),el('small',kind==='machine'?'HP '+c.hp+' / DF '+c.df+' / SP '+c.sp:c.effect));b.onclick=()=>{selected[kind]=id;drawCards();dlg.close();};grid.append(b);}
 dlg.append(head,grid);document.body.append(dlg);dlg.addEventListener('close',()=>dlg.remove(),{once:true});dlg.showModal();
}
function drawCards(){const wrap=$('practiceCards');wrap.replaceChildren();for(const k of ['machine','pilot']){const b=el('button');b.className='practice-pick';if(selected[k])b.append(artNode({machine:selected.machine,pilot:selected.pilot,form:1},k));else b.append(el('span',k==='machine'?'機体カード':'パイロットカード'));b.append(el('strong',(k==='machine'?'機体':'パイロット')+'を選ぶ'));b.onclick=()=>pick(k);wrap.append(b);}for(const id of ['practiceStart','practiceThree'])$(id).disabled=!selected.machine||!selected.pilot;}
function start(n){if(!selected.machine||!selected.pilot)return;taught=new Set();pausedAt=null;size=n;const now=clock();match=createMatch(cpuEntries(n,{id:me,...selected,counts:[3,3,3],formCounts:[3,3,3],defenseCount:5},cards),cards,now,Math.random,{opening:true});active=true;waiting=null;seen=null;view.reset();$('practiceIntro').hidden=true;$('game').hidden=false;document.body.classList.add('in-battle','in-practice');music.setScene('battle');render();}
function render(){
 if(!active||pausedAt!==null)return;const w=match.window;
 if(w&&w.id!==seen){seen=w.id;if(w.kind==='result'){w.deadline+=GUIDE_DICE_VIEW_MS;w.normalMs=RESULT_NORMAL_MS+GUIDE_DICE_VIEW_MS;}waiting=Object.keys(w.options[me]??{}).length?w.id:null;if(waiting!==null){w.attentionMs=0;w.deadline=clock()+86400000;}}
 const snapshot=publicMatch(match,me);if(w?.kind==='result')snapshot.window.normalMs=w.normalMs;view.render(snapshot,{size,wins:0,label:'ガイド付き練習',unlimitedChoices:true});
 if(waiting!==null)$('clock').textContent='時間制限なし';
 const tips={target:'攻撃したい相手のカードをタップしよう！','stance-turn':'攻撃・防御・SPから、使いたいモードをタップしよう。','stance-target':'相手のモードを見て、自分のモードのボタンをタップしよう。',duel:'振りたいダイスの個数をタップしよう。相手と同時に振るよ。','form-turn':'騎の形態を選ぼう。','form-target':'相手の形態を見て、騎の形態を選ぼう。',relocate:'能力を借りるならSKILL HUNT、借りないなら「そのまま」をタップ。'};
 if(waiting!==null)$('result').textContent=tips[w.kind]??'好きな選択肢をタップしてね。';
 const stage=w?.kind==='result'?resultStage(snapshot.events,w.deadline,clock(),w.impactMs,w.normalMs,w):null;
 if(stage==='normal'&&!guideDiceLessonReady(w,clock()))return;
 if(stage==='impact'&&!guideImpactLessonReady(w,clock()))return;
 if(stage==='ko'&&w.deadline-clock()>(w.respawnMs??0)+300)return;
 if(stage==='respawn'&&w.deadline-clock()>300)return;
 if(w?.kind==='skill-hunt-showcase'&&w.deadline-clock()>300)return;
 showLessons(practiceLessons(snapshot,stage,me),stage??w?.kind);
}
setInterval(()=>{if(!active||!match||pausedAt!==null)return;if(waiting===null&&match.window&&clock()>=match.window.deadline)advanceMatch(match,clock());render();},100);
try{cards=await fetch('./cards.json').then(r=>{if(!r.ok)throw Error();return r.json();});const index=await fetch('./asset-index.json').then(r=>{if(!r.ok)throw Error();return r.json();});for(const file of index.files)art.set(file,'./cards/'+index.paths[file]);drawCards();$('practiceStart').onclick=()=>start(2);$('practiceThree').onclick=()=>start(3);}catch{$('practiceError').textContent='カードを読み込めません。再読み込みしてください。';}
