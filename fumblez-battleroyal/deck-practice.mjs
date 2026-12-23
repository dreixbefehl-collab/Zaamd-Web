import {orderedPickerCards,appendPickerCategory} from './card-picker.mjs';
import {createMatch,choose,advanceMatch,publicMatch,cpuEntries,guideCpuEntries,stagedCpuEntries,resultStage,RESULT_NORMAL_MS,dicePresentation} from './deck-play.mjs';
import {practiceLesson,guideReady,GUIDE_DICE_VIEW_MS,nextLessonProgress,GUIDE_FAREWELL,guideFarewell,claimBattleRoyalGuidePreview,createBattleRoyalGuideClient,createFarewellProgress} from './deck-guide.mjs';
import {createDeckBattleView} from './deck-battle-view.mjs';
import {pilotDetails} from './deck-editor.mjs';
import {mountBattleRoyalMusic} from './bgm.mjs';
import {mountBattleSe,battleSe} from './se.mjs';
const $=id=>document.getElementById(id),art=new Map(),names={'将':'general','帝':'emperor','官':'officer','士':'soldier','王':'king','騎':'knight','軍':'army','衛':'guard','博':'scholar'};
const ownerPreview=location.pathname.startsWith('/battleroyal-preview/');
let me='me',remote=null,remoteBusy=false,remoteOffset=0,remoteState=null,remoteFailed=false,guestReplay=false;
let guideStorage=null;try{guideStorage=localStorage;}catch{}
const guideApi=document.documentElement.dataset.guideRewards==='on'?createBattleRoyalGuideClient(fetch,guideStorage):null;
const candidate=ownerPreview||!!guideApi;
let guidedStage=1,canContinue=false,rankedContinuation=false;const continueBattle=document.createElement('button');continueBattle.id='continue-guide';continueBattle.type='button';continueBattle.textContent='バトルを続けてみる';continueBattle.hidden=true;$('practiceStart').before(continueBattle);
const resumeBattle=document.createElement('button');resumeBattle.id='resume-guide';resumeBattle.type='button';resumeBattle.textContent='ガイド付きバトルを再開';resumeBattle.hidden=true;continueBattle.before(resumeBattle);
const suspendBattle=document.createElement('button');suspendBattle.id='suspend-guide';suspendBattle.type='button';suspendBattle.textContent='中断';suspendBattle.hidden=true;$('pause').before(suspendBattle);
const music=mountBattleRoyalMusic();mountBattleSe();
let progress={machineDone:false,pilotAttempted:false};
let match=null,size=3,active=false,waiting=null,seen=null,cards=null,selected={machine:null,pilot:null},hintText='',pausedAt=null,taught=new Set(),lessonPages=[],lessonPage=0;
const el=(tag,t)=>{const n=document.createElement(tag);if(t!=null)n.textContent=t;return n;};
const artNode=(p,k)=>{const n=el('img');const key=k==='machine'?'machines/'+names[p.machine]+(p.machine==='騎'&&p.form>1?'-'+p.form:'')+'.png':'pilots/'+p.pilot+(['emperor-master','arkin-master','bull-master'].includes(p.pilot)?'.jpg':'.png');n.alt=k==='machine'?p.machine:p.pilot;if(art.has(key))n.src=art.get(key);return n;};
const clock=()=>pausedAt??Date.now()+remoteOffset;
const checkpointKey='zaamd.br.guide.playback.v1';
function saveCheckpoint(){if(!rankedContinuation||guidedStage<2||!remoteState?.matchId)return;try{guideStorage?.setItem(checkpointKey,JSON.stringify({id:remoteState.matchId,taught:[...taught],progress,lessonPages,lessonPage,windowId:remoteState.match?.window?.id??null}));}catch{}}
function restoreCheckpoint(state){try{const c=JSON.parse(guideStorage?.getItem(checkpointKey)||'null');if(c?.id!==state.matchId)return false;taught=new Set(Array.isArray(c.taught)?c.taught.filter(x=>typeof x==='string').slice(0,100):[]);progress={machineDone:!!c.progress?.machineDone,pilotAttempted:!!c.progress?.pilotAttempted};if(state.pausedAt!=null&&c.windowId===state.match?.window?.id&&Array.isArray(c.lessonPages)&&c.lessonPages.length&&c.lessonPages.every(x=>typeof x==='string')&&Number.isInteger(c.lessonPage)&&c.lessonPage>=0&&c.lessonPage<c.lessonPages.length){lessonPages=c.lessonPages;lessonPage=c.lessonPage;return true;}}catch{}return false;}
function showHint(copy){if(copy===hintText)return;hintText=copy;$('practiceGuideText').textContent=copy;}
function setGuidePaused(value){$('practiceContinue').disabled=!value;$('practiceGuide').dataset.paused=String(value);$('ring').inert=value;$('duel').inert=value;$('choices').inert=value;}
function stopForLesson(lesson){taught.add(lesson.key);lessonPages=lesson.pages??[lesson.text];lessonPage=0;pausedAt=clock();$('game').querySelector('.br-deck-choice-screen')?.setAttribute('inert','');showHint(lessonPages[0]);setGuidePaused(true);$('practiceContinue').textContent=lessonPages.length>1?'次へ':'OK';$('clock').textContent='ガイド中';saveCheckpoint();}
async function resumeGuide(){if(pausedAt===null||remoteBusy)return;if(lessonPage+1<lessonPages.length){lessonPage++;saveCheckpoint();showHint(lessonPages[lessonPage]);$('practiceContinue').textContent=lessonPage+1<lessonPages.length?'次へ':'OK';return;}if(remote){try{await remoteCall({mode:'resume',matchId:remoteState.matchId,windowId:remoteState.match.window.id});}catch{showHint('通信を確認できなかった。もう一度OKを押そう。');return;}}
lessonPages=[];lessonPage=0;saveCheckpoint();const elapsed=Date.now()-pausedAt;if(!remote&&match?.window){match.window.openedAt+=elapsed;match.window.deadline+=elapsed;}pausedAt=null;$('game').querySelector('.br-deck-choice-screen')?.removeAttribute('inert');setGuidePaused(false);showHint('');render();}
$('practiceContinue').onclick=resumeGuide;
const makeView=()=>createDeckBattleView({playerId:me,clock,artNode,assetVersion:()=>art.size,playerName:id=>id===me?'YOU':id==='guide-cpu-0'?'CPU 1':id==='guide-cpu-1'?'CPU 2':id.toUpperCase(),onChoose:(id,field,value)=>{if(remote){if(active&&pausedAt===null&&!remoteBusy)void remoteCall({mode:'choose',matchId:remoteState.matchId,windowId:id,field,value}).then(()=>{if(field==='attack'&&value!=='machine')progress.pilotAttempted=true;render();}).catch(remoteError);return;}if(!active||!match.window||pausedAt!==null)return;try{choose(match,me,id,field,value,clock());if(field==='attack'&&value!=='machine')progress.pilotAttempted=true;waiting=null;match.window.deadline=clock()+350;render();}catch{}},onNext:finish,autoGuideFarewell:candidate});
let view=makeView();
let completedWinner=null,returnAfterFarewell=false,endingAt=null,farewellProgress=null,farewellRead=false,settling=false;
function finish(fromResult=false){if(!active||remoteBusy||candidate&&!fromResult&&(endingAt!==null||(remote?remoteState?.match?.winner:match?.battle?.winner)))return;returnAfterFarewell=false;completedWinner=remote?(remoteState?.match?.window==null?remoteState?.match?.winner??null:null):match?.window==null?match?.battle?.winner??null:null;if(remote&&!completedWinner){const id=remoteState.matchId;void remoteCall({mode:'cancel',matchId:id}).catch(remoteError);}active=false;endingAt=null;suspendBattle.hidden=true;$('pause').disabled=false;pausedAt=null;setGuidePaused(false);showHint('');waiting=null;view.reset();battleSe.stop();music.setScene('menu');document.body.classList.remove('in-battle','in-practice');$('game').hidden=true;$('practiceIntro').hidden=false;const farewell=$('practiceFarewellText');farewell.replaceChildren();for(const [i,line] of (candidate&&completedWinner?guideFarewell(completedWinner,me):GUIDE_FAREWELL).split('\n').entries()){const row=el('span');row.className='br-farewell-line';const phrases=candidate&&completedWinner?[line]:i===0?['まずはお気に入りの','編成とデッキを組み、']:i===1?['自動バトルでCPUと','戦ってみよう！']:[line];for(const phrase of phrases)row.append(el('span',phrase));farewell.append(row);}if(guidedStage>1){canContinue=completedWinner===me&&(!remote||remoteState?.receipt?.won===true);continueBattle.hidden=!canContinue;completedWinner=null;return;}if(candidate&&!completedWinner)return;if(candidate){farewellRead=false;farewellProgress=createFarewellProgress(guideFarewell(completedWinner,me));drawFarewell();}$('practiceFarewell').showModal();}
function drawFarewell(){const p=farewellProgress.page();$('practiceFarewellText').textContent=p.text;farewellNext.textContent=p.last?'読み終えた':'つづける';farewellCount.textContent=(p.index+1)+' / '+p.total;}
const farewellNext=el('button','つづける'),farewellCount=el('small');farewellNext.type='button';farewellNext.hidden=farewellCount.hidden=!candidate;$('practiceFarewellText').before(farewellCount);$('practiceFarewellText').after(farewellNext);
farewellNext.onclick=async()=>{if(settling||!farewellProgress)return;if(farewellRead&&farewellProgress.eligible()){$('practiceFarewell').close();return;}
 if(remote){settling=true;farewellNext.disabled=true;try{await guideApi.request({mode:'farewell',matchId:remoteState.matchId,page:farewellProgress.page().index});}catch{$('practiceError').textContent='通信を確認できなかった。';return;}finally{settling=false;farewellNext.disabled=false;}}
 if(farewellProgress.advance()){farewellRead=true;$('practiceFarewell').close();}else drawFarewell();};
$('pause').onclick=()=>finish(false);
$('practiceRetry').onclick=()=>{if(settling)return;farewellProgress?.abort();farewellRead=false;$('practiceFarewell').close();};
$('practiceFarewell').addEventListener('cancel',e=>{if(settling){e.preventDefault();return;}farewellProgress?.abort();farewellRead=false;});
function autoFarewell(snapshot){
 if(!candidate||!snapshot?.winner)return false;
 suspendBattle.hidden=true;$('pause').disabled=true;
 if(snapshot.window)return false;
 if(endingAt===null)endingAt=Date.now()+2000;
 if(Date.now()>=endingAt){finish(true);return true;}return false;
}
$('practiceFarewell').addEventListener('close',async()=>{if(!candidate||!completedWinner||settling)return;
 const go=()=>{if(returnAfterFarewell)location.href='./online.html';};
 if(!farewellRead||!farewellProgress?.eligible()){completedWinner=null;if(remote){try{await remoteCall({mode:'cancel',matchId:remoteState.matchId});}catch{}}go();return;}
 settling=true;let label='';
 if(remote){try{const receipt=await guideApi.finish(remoteState.matchId);rankedContinuation=receipt.pending===0;label=receipt.pending===15?'15 CHIPの受け取り権を獲得！ プレイヤー登録時に受け取ろう。':receipt.chips?receipt.chips+' CHIP 獲得！':'';}catch{$('practiceError').textContent='報酬を確認できなかった。もう一度報酬を確認しよう。';settling=false;farewellNext.textContent='報酬を再確認';$('practiceFarewell').showModal();return;}}
 else if(ownerPreview&&!guestReplay) {const chips=claimBattleRoyalGuidePreview(guideStorage,completedWinner);if(chips)label='試遊報酬 '+chips+' CHIP';}
 settling=false;completedWinner=null;canContinue=true;continueBattle.hidden=false;if(label){const d=el('dialog'),p=el('p',label),b=el('button','閉じる');b.onclick=()=>d.close();d.append(p,b);d.addEventListener('close',()=>{d.remove();go();},{once:true});document.body.append(d);d.showModal();}else go();});
if(candidate){const note=$('practiceStart').nextElementSibling;if(note)note.hidden=true;const link=$('practiceFarewell').querySelector('a');link.onclick=e=>{if(!completedWinner)return;e.preventDefault();if(settling)return;returnAfterFarewell=true;farewellProgress?.abort();farewellRead=false;$('practiceFarewell').close();};}
function pick(kind){
 const dlg=el('dialog');dlg.className='br-card-picker';const head=el('div');head.className='br-picker-head';head.append(el('h2',kind==='machine'?'機体を選ぼう':'パイロットを選ぼう'));const close=el('button','閉じる');close.onclick=()=>dlg.close();head.append(close);
 const grid=el('div');grid.className='br-picker-grid';
 let previousGrade=null;
 for(const c of orderedPickerCards(cards,kind).filter(c=>kind==='machine'||!c.chipPrice)){if(kind==='pilot'){appendPickerCategory(grid,c,previousGrade);previousGrade=c.grade;}const id=c.id??c.name,b=el('button');b.className='br-picker-card';b.dataset.cardId=id;b.append(artNode(kind==='machine'?{machine:id,form:1}:{pilot:id},kind),el('strong',c.name),el('small',kind==='machine'?'HP '+c.hp+' / DF '+c.df+' / SP '+c.sp:(pilotDetails[c.id]?.join(' ')??c.effect)));b.onclick=()=>{if(selected[kind]!==id){canContinue=false;continueBattle.hidden=true;}selected[kind]=id;drawCards();dlg.close();};grid.append(b);}
 dlg.append(head,grid);document.body.append(dlg);dlg.addEventListener('close',()=>dlg.remove(),{once:true});dlg.showModal();
}
function drawCards(){const wrap=$('practiceCards');wrap.replaceChildren();for(const k of ['machine','pilot']){const b=el('button');b.className='practice-pick';if(selected[k])b.append(artNode({machine:selected.machine,pilot:selected.pilot,form:1},k));else b.append(el('span',k==='machine'?'機体カード':'パイロットカード'));b.append(el('strong',(k==='machine'?'機体':'パイロット')+'を選ぶ'));b.onclick=()=>pick(k);wrap.append(b);}for(const id of ['practiceStart'])$(id).disabled=!selected.machine||!selected.pilot;}
async function start(n){if(!selected.machine||!selected.pilot||remoteBusy||settling)return;guidedStage=1;rankedContinuation=false;canContinue=false;resumeBattle.hidden=true;suspendBattle.hidden=true;continueBattle.hidden=true;endingAt=null;$('pause').disabled=false;progress={machineDone:false,pilotAttempted:false};taught=new Set();lessonPages=[];lessonPage=0;pausedAt=null;setGuidePaused(false);showHint('');size=n;guestReplay=false;if(guideApi){try{remote=guideApi;let initial=await remoteCall({mode:'read'});if(initial?.receipt?.pending===15){await guideApi.finish(initial.matchId);guestReplay=true;remote=null;remoteState=null;remoteOffset=0;me='me';}else{if(!initial?.match||initial.receipt)initial=await remoteCall({mode:'start',...selected});if(initial.pausedAt!=null)initial=await remoteCall({mode:'resume',matchId:initial.matchId,windowId:initial.match.window.id});me=initial.self;}view.reset();view=makeView();remoteFailed=false;$('practiceError').textContent='';}catch(e){remoteError(e);return;}}const player={id:me,...selected,counts:[3,3,3],formCounts:[3,3,3],defenseCount:5};match=remote?null:createMatch(ownerPreview||guestReplay?guideCpuEntries(player,cards):cpuEntries(n,player,cards,Math.random,{practice:true}),cards,clock(),Math.random,{opening:true,practice:true,speedReroll:!(ownerPreview||guestReplay),instantChoices:true,unifiedCombat:ownerPreview||guestReplay});active=true;waiting=null;seen=null;view.reset();$('practiceIntro').hidden=true;$('game').hidden=false;document.body.classList.add('in-battle','in-practice');music.setScene('battle');render();}
continueBattle.onclick=async()=>{if(!candidate||!canContinue||active||settling||remoteBusy)return;
 const nextStage=guidedStage+1;
 if(rankedContinuation&&guideApi){try{
  const next=await remoteCall({mode:'stage-start',matchId:remoteState.matchId});
  if(next.stage!==nextStage||!next.match)throw Error('guide_changed');
  remote=guideApi;me=next.self;match=null;
 }catch(e){remoteError(e);return;}}
 else{remote=null;remoteState=null;remoteOffset=0;me='me';const player={id:me,...selected,counts:[3,3,3],formCounts:[3,3,3],defenseCount:5};match=createMatch(stagedCpuEntries(player,cards,nextStage),cards,clock(),Math.random,{opening:true,practice:true,instantChoices:true,unifiedCombat:true});}
 guidedStage=nextStage;canContinue=false;continueBattle.hidden=true;resumeBattle.hidden=true;suspendBattle.hidden=!rankedContinuation;remoteFailed=false;$('practiceError').textContent='';endingAt=null;pausedAt=null;setGuidePaused(false);showHint('');waiting=null;seen=null;view.reset();view=makeView();active=true;$('practiceIntro').hidden=true;$('game').hidden=false;document.body.classList.add('in-battle','in-practice');music.setScene((guidedStage-1)%20+1>=7&&(guidedStage-1)%20+1<=11?'boss':'battle');saveCheckpoint();render();};
async function checkSavedStage(){if(!guideApi)return;try{const s=await guideApi.request({mode:'stage-status'});resumeBattle.hidden=!s.match;}catch{resumeBattle.hidden=true;}}
resumeBattle.onclick=async()=>{if(active||remoteBusy||settling)return;try{const s=await remoteCall({mode:'stage-status'});if(!s.match){resumeBattle.hidden=true;return;}rankedContinuation=true;remote=guideApi;guidedStage=s.stage;me=s.self;selected=s.draft??selected;drawCards();taught=new Set();progress={machineDone:false,pilotAttempted:false};lessonPages=[];lessonPage=0;pausedAt=null;const teaching=restoreCheckpoint(s);if(s.pausedAt!=null&&!teaching)await remoteCall({mode:'stage-resume',matchId:s.matchId,windowId:s.match.window.id});view.reset();view=makeView();active=true;canContinue=false;resumeBattle.hidden=true;continueBattle.hidden=true;suspendBattle.hidden=false;remoteFailed=false;endingAt=null;seen=null;waiting=null;$('pause').disabled=false;setGuidePaused(false);showHint('');$('practiceIntro').hidden=true;$('game').hidden=false;document.body.classList.add('in-battle','in-practice');music.setScene((guidedStage-1)%20+1>=7&&(guidedStage-1)%20+1<=11?'boss':'battle');if(teaching){const snapshot=remoteState.match;if(snapshot.window)snapshot.window.unlimitedChoices=true;view.render(snapshot,{size:3,wins:remoteState.wins??0,label:guidedStage+'面・ガイド付き練習',unlimitedChoices:true});pausedAt=s.pausedAt;setGuidePaused(true);showHint(lessonPages[lessonPage]);$('practiceContinue').textContent=lessonPage+1<lessonPages.length?'次へ':'OK';$('clock').textContent='ガイド中';}else render();}catch(e){remoteError(e);}};
suspendBattle.onclick=async()=>{if(!active||!rankedContinuation||remoteBusy||remoteState?.match?.winner)return;try{const w=remoteState.match.window;if(remoteState.pausedAt==null&&w)await remoteCall({mode:'pause',matchId:remoteState.matchId,windowId:w.id});saveCheckpoint();active=false;pausedAt=null;setGuidePaused(false);showHint('');view.reset();battleSe.stop();music.setScene('menu');document.body.classList.remove('in-battle','in-practice');$('game').hidden=true;$('practiceIntro').hidden=false;suspendBattle.hidden=true;resumeBattle.hidden=false;}catch(e){remoteError(e);}};
function render(){
 if(remote){renderRemote();return;}
 if(!active||pausedAt!==null)return;const w=match.window;
 if(w&&w.id!==seen){seen=w.id;if(w.kind==='result'){progress=nextLessonProgress(progress,match.battle.events);w.deadline+=GUIDE_DICE_VIEW_MS;w.normalMs=(w.normalMs??RESULT_NORMAL_MS)+GUIDE_DICE_VIEW_MS;}waiting=Object.keys(w.options[me]??{}).length?w.id:null;if(waiting!==null){w.attentionMs=0;w.deadline=clock()+86400000;}}
 const snapshot=publicMatch(match,me);if(ownerPreview||guestReplay||guidedStage>1)snapshot.unifiedCombat=true;if(snapshot.window)snapshot.window.unlimitedChoices=true;if(w?.kind==='result')snapshot.window.normalMs=w.normalMs;view.render(snapshot,{size,wins:0,label:guidedStage>1?guidedStage+'面・ガイド付き練習':'ガイド付き練習',unlimitedChoices:true});if(autoFarewell(snapshot))return;
 if(waiting!==null)$('clock').textContent='時間制限なし';
 const stage=w?.kind==='result'?resultStage(snapshot.events,w.deadline,clock(),w.impactMs,w.normalMs,w):null;
 const lesson=practiceLesson(snapshot,stage==='normal'&&dicePresentation(snapshot.events,w,clock()).key!=='verdict'?'rolling':stage,me,progress.machineDone);
 if(w&&lesson&&!taught.has(lesson.key)&&guideReady(w,stage,clock()))stopForLesson(lesson);
 else showHint('');
}
setInterval(()=>{if(remote){if(!active||pausedAt!==null||remoteBusy||remoteFailed)return;const w=remoteState?.match?.window;if(w&&clock()>=w.deadline){void remoteCall({mode:'read'}).then(render).catch(remoteError);}else render();return;}if(!active||!match||pausedAt!==null)return;if(waiting===null&&match.window&&clock()>=match.window.deadline)advanceMatch(match,clock());render();},100);
async function remoteCall(input){
 if(remoteBusy)throw Error('guide_busy');remoteBusy=true;
 try{const request=guidedStage>1&&rankedContinuation&&!input.mode.startsWith('stage-')?{...input,mode:'stage-'+input.mode}:input;const r=await guideApi.request(request);if(r.match){remoteState=r;remoteOffset=r.serverNow-Date.now();}else if(input.mode==='read')remoteState=r;return r;}finally{remoteBusy=false;}
}
function remoteError(){remoteFailed=true;$('practiceError').textContent='通信を確認できなかった。';if(active){$('status').textContent='通信を確認できなかった。';const b=el('button','再接続');b.onclick=()=>{if(remoteBusy)return;void remoteCall({mode:'read'}).then(r=>{remoteFailed=false;if(r.pausedAt!=null&&pausedAt===null)return remoteCall({mode:'resume',matchId:r.matchId,windowId:r.match.window.id});}).then(render).catch(remoteError);};$('choices').replaceChildren(b);}}
function renderRemote(){
 if(!active||pausedAt!==null||remoteBusy||remoteFailed||!remoteState?.match)return;
 const snapshot=remoteState.match,w=snapshot.window;
 if(w&&w.id!==seen){seen=w.id;if(w.kind==='result')progress=nextLessonProgress(progress,snapshot.events);saveCheckpoint();}
 if(w)w.unlimitedChoices=true;
 view.render(snapshot,{size:3,wins:remoteState.wins??0,label:guidedStage>1?guidedStage+'面・ガイド付き練習':'ガイド付き練習',rewardChips:guidedStage>1?remoteState.receipt?.chips:undefined,unlimitedChoices:true});if(autoFarewell(snapshot))return;
 if(Object.keys(w?.options??{}).length)$('clock').textContent='時間制限なし';
 const stage=w?.kind==='result'?resultStage(snapshot.events,w.deadline,clock(),w.impactMs,w.normalMs,w):null;
 const lesson=practiceLesson(snapshot,stage==='normal'&&dicePresentation(snapshot.events,w,clock()).key!=='verdict'?'rolling':stage,me,progress.machineDone);
 if(w&&lesson&&!taught.has(lesson.key)&&guideReady(w,stage,clock())){void remoteCall({mode:'pause',matchId:remoteState.matchId,windowId:w.id}).then(r=>{if(active){stopForLesson(lesson);pausedAt=r.pausedAt;}}).catch(e=>{if(e.message==='selection_closed'||e.message==='guide_changed'){void remoteCall({mode:'read'}).then(render).catch(remoteError);}else remoteError();});}else showHint('');
}
try{cards=await fetch('./cards.json').then(r=>{if(!r.ok)throw Error();return r.json();});const index=await fetch('./asset-index.json').then(r=>{if(!r.ok)throw Error();return r.json();});for(const file of index.files)art.set(file,'./cards/'+index.paths[file]);drawCards();$('practiceStart').onclick=()=>start(3);void checkSavedStage();}catch{$('practiceError').textContent='カードの読み込みに失敗した。再読み込みしよう。';}
