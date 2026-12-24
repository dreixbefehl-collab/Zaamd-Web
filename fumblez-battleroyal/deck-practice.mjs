import {orderedPickerCards,appendPickerCategory} from './card-picker.mjs';
import {createMatch,choose,advanceMatch,publicMatch,resultStage,RESULT_NORMAL_MS,dicePresentation} from './deck-play.mjs';
import {practiceLesson,guideReady,GUIDE_DICE_VIEW_MS,nextLessonProgress,guideFarewell,createFarewellProgress,claimBattleRoyalGuidePreview} from './deck-guide.mjs';
import {guideCpuEntries} from './three-player-stages.mjs';
import {createDeckBattleView} from './deck-battle-view.mjs';
import {pilotDetails} from './deck-editor.mjs';
import {mountBattleRoyalMusic} from './bgm.mjs';
import {mountBattleSe,battleSe} from './se.mjs';
const $=id=>document.getElementById(id),me='me',art=new Map(),names={'将':'general','帝':'emperor','官':'officer','士':'soldier','王':'king','騎':'knight','軍':'army','衛':'guard','博':'scholar'};
const music=mountBattleRoyalMusic();mountBattleSe();
let progress={machineDone:false,pilotAttempted:false};
let match=null,size=3,active=false,waiting=null,seen=null,cards=null,selected={machine:null,pilot:null},hintText='',pausedAt=null,taught=new Set(),lessonPages=[],lessonPage=0;
const el=(tag,t)=>{const n=document.createElement(tag);if(t!=null)n.textContent=t;return n;};
const artNode=(p,k)=>{const n=el('img');const key=k==='machine'?'machines/'+names[p.machine]+(p.machine==='騎'&&p.form>1?'-'+p.form:'')+'.png':'pilots/'+p.pilot+(['emperor-master','arkin-master','bull-master'].includes(p.pilot)?'.jpg':'.png');n.alt=k==='machine'?p.machine:p.pilot;if(art.has(key))n.src=art.get(key);return n;};
const clock=()=>pausedAt??Date.now();
function showHint(copy){if(copy===hintText)return;hintText=copy;$('practiceGuideText').textContent=copy;}
function setGuidePaused(value){$('practiceContinue').disabled=!value;$('practiceGuide').dataset.paused=String(value);$('ring').inert=value;$('duel').inert=value;$('choices').inert=value;}
function stopForLesson(lesson){taught.add(lesson.key);lessonPages=lesson.pages??[lesson.text];lessonPage=0;pausedAt=Date.now();$('game').querySelector('.br-deck-choice-screen')?.setAttribute('inert','');showHint(lessonPages[0]);setGuidePaused(true);$('practiceContinue').textContent=lessonPages.length>1?'▶︎':'↵';$('clock').textContent='ガイド中';}
function resumeGuide(){if(pausedAt===null)return;if(lessonPage+1<lessonPages.length){lessonPage++;showHint(lessonPages[lessonPage]);$('practiceContinue').textContent=lessonPage+1<lessonPages.length?'▶︎':'↵';return;}lessonPages=[];lessonPage=0;const elapsed=Date.now()-pausedAt;if(match?.window){match.window.openedAt+=elapsed;match.window.deadline+=elapsed;}pausedAt=null;$('game').querySelector('.br-deck-choice-screen')?.removeAttribute('inert');setGuidePaused(false);showHint('');render();}
$('practiceContinue').onclick=resumeGuide;
const view=createDeckBattleView({playerId:me,clock,artNode,assetVersion:()=>art.size,pilotSummary:id=>pilotDetails[id]?.[0]??cards?.pilots.find(p=>p.id===id)?.effect??'',playerName:id=>id==='me'?'YOU':id.toUpperCase(),onChoose:(id,field,value)=>{if(!active||!match.window||pausedAt!==null)return;try{choose(match,me,id,field,value,clock());if(field==='attack'&&value!=='machine')progress.pilotAttempted=true;waiting=null;match.window.deadline=clock()+350;render();}catch{}},onNext:()=>{}});
let endingAt=null,completedWinner=null,farewellProgress=null;
function stopBattle(){
 active=false;endingAt=null;pausedAt=null;setGuidePaused(false);showHint('');waiting=null;view.reset();battleSe.stop();music.setScene('menu');document.body.classList.remove('in-battle','in-practice');$('game').hidden=true;$('practiceIntro').hidden=false;$('pause').disabled=false;
}
function drawFarewell(){const p=farewellProgress.page();$('practiceFarewellText').textContent=p.text;$('practiceFarewell').classList.remove('reward');$('practiceFarewellNext').textContent=p.last?'↵':'▶︎';$('practiceFarewellNext').setAttribute('aria-label',p.last?'閉じる':'次のセリフ');}
function finish(){if(!active||match?.window||!match?.battle?.winner)return;completedWinner=match.battle.winner;stopBattle();farewellProgress=createFarewellProgress(guideFarewell(completedWinner,me));drawFarewell();$('practiceFarewell').showModal();}
$('pause').onclick=()=>{if(!match?.battle?.winner)stopBattle();};
$('practiceFarewellNext').onclick=()=>{
 if(!farewellProgress)return;
 if(!farewellProgress.advance()){drawFarewell();return;}
 if(!farewellProgress.eligible())return;
 let chips=0;try{chips=claimBattleRoyalGuidePreview(localStorage,completedWinner);}catch{}
 farewellProgress=null;completedWinner=null;
 if(chips){$('practiceFarewell').classList.add('reward');$('practiceFarewellText').textContent='15 CHIP GET！！';$('practiceFarewellNext').textContent='↵';$('practiceFarewellNext').setAttribute('aria-label','メニューへ戻る');$('practiceFarewellNext').onclick=()=>location.assign('./online.html');}else location.assign('./online.html');
};
$('practiceFarewell').addEventListener('cancel',()=>{farewellProgress?.abort();farewellProgress=null;completedWinner=null;});
function pick(kind){
 const dlg=el('dialog');dlg.className='br-card-picker';const head=el('div');head.className='br-picker-head';head.append(el('h2',kind==='machine'?'機体を選ぼう':'パイロットを選ぼう'));const close=el('button','閉じる');close.onclick=()=>dlg.close();head.append(close);
 const grid=el('div');grid.className='br-picker-grid';
 let previousGrade=null;
 for(const c of orderedPickerCards(cards,kind).filter(c=>kind==='machine'||!c.chipPrice)){if(kind==='pilot'){appendPickerCategory(grid,c,previousGrade);previousGrade=c.grade;}const id=c.id??c.name,b=el('button');b.className='br-picker-card';b.dataset.cardId=id;b.append(artNode(kind==='machine'?{machine:id,form:1}:{pilot:id},kind),el('strong',c.name),el('small',kind==='machine'?'HP '+c.hp+' / DF '+c.df+' / SP '+c.sp:(pilotDetails[c.id]?.join(' ')??c.effect)));b.onclick=()=>{selected[kind]=id;drawCards();dlg.close();};grid.append(b);}
 dlg.append(head,grid);document.body.append(dlg);dlg.addEventListener('close',()=>dlg.remove(),{once:true});dlg.showModal();
}
function drawCards(){const wrap=$('practiceCards');wrap.replaceChildren();for(const k of ['machine','pilot']){const b=el('button');b.className='practice-pick';if(selected[k])b.append(artNode({machine:selected.machine,pilot:selected.pilot,form:1},k));else b.append(el('span',k==='machine'?'機体カード':'パイロットカード'));b.append(el('strong',(k==='machine'?'機体':'パイロット')+'を選ぶ'));b.onclick=()=>pick(k);wrap.append(b);}$('practiceStart').disabled=!selected.machine||!selected.pilot;}
function start(){if(!selected.machine||!selected.pilot)return;progress={machineDone:false,pilotAttempted:false};taught=new Set();lessonPages=[];lessonPage=0;pausedAt=null;setGuidePaused(false);showHint('');size=3;const now=clock();match=createMatch(guideCpuEntries({id:me,...selected,counts:[3,3,3],formCounts:[3,3,3],defenseCount:5},cards),cards,now,Math.random,{opening:true,practice:true,speedReroll:true,instantChoices:true,cpuDifficulty:'NORMAL',fastRules:true});active=true;waiting=null;seen=null;view.reset();$('practiceIntro').hidden=true;$('game').hidden=false;document.body.classList.add('in-battle','in-practice');music.setScene('battle');render();}
function render(){
 if(!active||pausedAt!==null)return;const w=match.window;
 if(w&&w.id!==seen){seen=w.id;if(w.kind==='result'){progress=nextLessonProgress(progress,match.battle.events);w.deadline+=GUIDE_DICE_VIEW_MS;w.normalMs=(w.normalMs??RESULT_NORMAL_MS)+GUIDE_DICE_VIEW_MS;}waiting=Object.keys(w.options[me]??{}).length?w.id:null;if(waiting!==null){w.attentionMs=0;w.deadline=clock()+86400000;}}
 const snapshot=publicMatch(match,me);if(snapshot.window)snapshot.window.unlimitedChoices=true;if(w?.kind==='result')snapshot.window.normalMs=w.normalMs;view.render(snapshot,{size,wins:0,label:'ガイド付き練習',unlimitedChoices:true,guideEnding:true});
 if(snapshot.winner){$('pause').disabled=true;if(!w){if(endingAt===null)endingAt=Date.now()+2000;if(Date.now()>=endingAt)finish();return;}}
 if(waiting!==null)$('clock').textContent='時間制限なし';
 const stage=w?.kind==='result'?resultStage(snapshot.events,w.deadline,clock(),w.impactMs,w.normalMs,w):null;
 const lesson=practiceLesson(snapshot,stage==='normal'&&dicePresentation(snapshot.events,w,clock()).key!=='verdict'?'rolling':stage,me,progress.machineDone);
 if(w&&lesson&&!taught.has(lesson.key)&&guideReady(w,stage,clock()))stopForLesson(lesson);
 else showHint('');
}
setInterval(()=>{if(!active||!match||pausedAt!==null)return;if(waiting===null&&match.window&&clock()>=match.window.deadline)advanceMatch(match,clock());render();},100);
try{cards=await fetch('./cards.json').then(r=>{if(!r.ok)throw Error();return r.json();});const index=await fetch('./asset-index.json').then(r=>{if(!r.ok)throw Error();return r.json();});for(const file of index.files)art.set(file,'./cards/'+index.paths[file]);drawCards();$('practiceStart').onclick=start;}catch{$('practiceError').textContent='カードの読み込みに失敗した。再読み込みしよう。';}
