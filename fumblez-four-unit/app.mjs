import {mountBattleRoyalMusic} from '../fumblez-battleroyal/bgm.mjs';
import {mountBattleSe,battleSe,frameSounds} from '../fumblez-battleroyal/se.mjs';
import {attackPresentation} from './attack-fx.mjs';
import {machineCatalog,pilotCatalog,knightForms,cardAssetPath} from './card-catalog.mjs';
import {battle,createTeam,migrateDraftToNine,ALLOCATION_TOTAL} from './combat.mjs';
import {candidateFrames} from './playback-adapter.mjs';
import {initialView,applyView} from './view-state.mjs';
import {createLocalStreak,seededMatchRandom} from './streak.mjs';
import {mountReference,guideLesson,pilotText,guideOpponent} from './reference.mjs';
import {mountBoard,FORM_SHOWCASE_MS} from './board.mjs';
import {stageInfo,stageEnemy,stageReward,claimGuidePreviewCompletion,randomStageTeam} from './stages.mjs';
import {paidCards,readSharedWallet,exchangeSharedCard} from './shared-shop.mjs';
import {createFourGuideClient,createFourRemoteStreak} from './guide-api-client.mjs';
const $=id=>document.getElementById(id),node=(tag,text)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;return e;};
const key='zaamd-web.four-unit.candidate.team.v1',assetBase='../fumblez-battleroyal/cards/';
let guideTeam=[],guideStep=0;
const defaults=[{machine:'knight',pilot:'bull'},{machine:'soldier',pilot:'jake'},{machine:'guard',pilot:'gil'},{machine:'general',pilot:'oath'}];
const music=mountBattleRoyalMusic();mountBattleSe();
// Keep the existing compact battle header and the shared SOUND preference.
const header=document.querySelector('header'),bgmToggle=header.querySelector('.br-bgm-toggle');
header.style.position='relative';const audioControls=node('div');audioControls.className='four-audio-controls';header.append(audioControls);audioControls.append(bgmToggle);
const seToggle=node('button');seToggle.id='seToggle';seToggle.type='button';audioControls.append(seToggle);
let seEnabled=true;try{seEnabled=localStorage.getItem('fumblez.se')!=='off';}catch{}
function syncSe(){battleSe.setEnabled(seEnabled);seToggle.textContent=seEnabled?'SE ON':'SE OFF';seToggle.setAttribute('aria-pressed',String(seEnabled));}
seToggle.onclick=()=>{seEnabled=!seEnabled;try{localStorage.setItem('fumblez.se',seEnabled?'on':'off');}catch{}syncSe();if(seEnabled)battleSe.unlock('settle');};syncSe();
header.after($('marks'));
function soundFrame(frame,previous,state){
 if(frame.kind==='pilot-lead')return;
 if(frame.kind==='intro'){battleSe.play(frame.cue??'battle-start');return;}
 if(frame.event?.type==='duel'){battleSe.play('reveal-team');return;}
 if(frame.event?.type==='form'&&frame.event.reason==='transformation_lost'){battleSe.play('form-break');return;}
 if(frame.event?.type==='attack'){const visual=attackPresentation(frame.event,state.units[frame.event.from]);const style=visual?.style;if(style?.startsWith('missile-')){battleSe.play(style==='missile-heavy'?'missile-heavy':'missile');return;} battleSe.play(style?.startsWith('beam-')?(visual.heavy?'beam-heavy':'beam-thin'):style==='lunge'?'attack':style??'attack');return;}
 frameSounds(frame,previous).forEach(cue=>battleSe.play(cue));
}
let team=structuredClone(defaults),index,render,token=0,paused=false,speed=1;
try{const stored=JSON.parse(localStorage.getItem(key));const migrated=migrateDraftToNine(stored);createTeam(migrated,'white');team=migrated;}catch{}
let streakStorage=null;try{streakStorage=localStorage;}catch{}
const localStreak=createLocalStreak(streakStorage);let streak=localStreak,guestStreak=null,guestMode=false;
// Only a future reward-enabled page may opt in. Owner preview remains local.
const guideApi=document.documentElement.dataset.guideRewards==='on'?createFourGuideClient(streakStorage):null;let guideTicket=null,streakReady=!guideApi;
const firstGuideKey='zaamd.four.first-guide.playback.v1';let firstGuideSave=null,guideCursor=0,guideReduced=false;
try{const saved=JSON.parse(streakStorage?.getItem(firstGuideKey)||'null');if(saved&&Number.isSafeInteger(saved.cursor)&&saved.cursor>=0&&saved.cursor<1000000&&Array.isArray(saved.seen)){createTeam(saved.team,'white');firstGuideSave={...saved,cursor:saved.timeline===2?saved.cursor:0};}}catch{}
function storeFirstGuide(){try{if(!streakStorage)return false;const saved={timeline:2,team:structuredClone(guideTeam),cursor:guideCursor,reduced:guideReduced,seen:[...guideSeen],enabled:guideEnabled,ticket:guideTicket};if(guidePending)saved.seen=saved.seen.filter(k=>k!==guidePanel.dataset.lesson);streakStorage.setItem(firstGuideKey,JSON.stringify(saved));firstGuideSave=saved;return true;}catch{return false;}}
function clearFirstGuide(){firstGuideSave=null;try{streakStorage?.removeItem(firstGuideKey);}catch{}}
function rewardMessage(r){return r?.pending===15?'15 CHIPの受け取り権を獲得！\nプレイヤー登録時に受け取ろう。':r?.chips>0?r.chips+' CHIP 獲得！':'';}
const startStreak=node('button','連勝モード');startStreak.id='start-streak';startStreak.disabled=true;startStreak.className='gold';$('random').parentNode.append(startStreak);
const continueGuide=node('button','バトルを続けてみる');continueGuide.id='continue-guide';continueGuide.hidden=true;startStreak.after(continueGuide);let continuation=null;const continuationKey='zaamd.four.guide.continue.v1';
try{const c=JSON.parse(streakStorage?.getItem(continuationKey)||'null');if(c&&Array.isArray(c.seen)){createTeam(c.team,'white');continuation=c;continueGuide.hidden=false;}}catch{}
function saveContinuation(c){continuation=c;try{if(c)streakStorage?.setItem(continuationKey,JSON.stringify(c));else streakStorage?.removeItem(continuationKey);}catch{}}
const suspend=node('button','中断');suspend.id='suspend';suspend.hidden=true;$('back').before(suspend);const endRun=node('button','連勝終了');endRun.id='end-run';endRun.hidden=true;startStreak.after(endRun);
const record=node('p');record.id='streak-record';$('editor').querySelector('h2').after(record);
const rankingSection=node('section'),rankingTitle=node('h2','連勝ランキング'),rankingList=node('div'),rankingRefresh=node('button','更新');
rankingSection.id='four-ranking';rankingSection.hidden=true;rankingList.id='four-ranking-list';rankingList.setAttribute('aria-live','polite');rankingRefresh.type='button';rankingSection.append(rankingTitle,rankingList,rankingRefresh);$('editor').prepend(rankingSection);
let rankingBusy=false;
async function refreshFourRanking(){
 if(!streak.remote||streak.guest||rankingBusy)return;rankingSection.hidden=false;rankingBusy=true;rankingRefresh.disabled=true;
 try{const data=await streak.ranking();rankingList.replaceChildren();
  const rows=Array.isArray(data.top)?data.top:[],own=data.own;
  if(!rows.length)rankingList.append(node('p','まだ連勝記録がない。'));
  const append=row=>{const line=node('div'),icon=node('img');line.className='four-rank-row';icon.alt='';const name=/^(guest|king|attendant|guard|fighter|knight|scholar|general|officer|emperor|cannon|sword|shield)$/.test(row.icon)?row.icon:'guest';icon.src='https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-icons/'+name+'.webp';line.append(node('span',row.rank+'位'),icon,node('span',row.name),node('strong',row.streak+'連勝'));rankingList.append(line);};
  rows.forEach(append);if(own&&!rows.some(row=>row.rank===own.rank))append(own);syncRecord();
 }catch{rankingList.replaceChildren(node('p','ランキングを取得できなかった。'));}finally{rankingBusy=false;rankingRefresh.disabled=false;}
}
rankingRefresh.onclick=()=>void refreshFourRanking();
const subtitle=header.querySelector('small');let mode='single',finished=false,activeStage=null;
function syncRecord(){const s=streak.state();record.textContent='自己最高 '+s.best+' 連勝'+(streak.guest?'（登録時に引き継ぎ）':streak.remote?'':'（試遊記録）');startStreak.textContent=s.active?(streak.guide().guided?'ガイド付きバトルを再開':'連勝を再開'):'連勝モード';continueGuide.disabled=s.active||!streakReady;endRun.hidden=!s.active;subtitle.textContent=mode==='streak'?'連勝モード・'+(activeStage?activeStage.stage+'面'+(activeStage.boss?' BOSS':'')+'・':'')+s.current+'連勝':'4機編成・開発用試作';}
syncRecord();
function save(){try{localStorage.setItem(key,JSON.stringify(team));}catch{}}
function art(kind,id,form=1){const img=node('img');img.src=assetBase+cardAssetPath(index,kind,id,form);img.alt=(kind==='machine'?machineCatalog:pilotCatalog)[id].name;return img;}
const nav=node('div');nav.className='controls';$('editor').querySelector(':scope > h2').after(nav);
const refDialog=node('dialog'),refBody=node('div'),refClose=node('button','閉じる');
refDialog.id='reference';refBody.id='reference-content';refClose.onclick=()=>refDialog.close();refDialog.append(refClose,refBody);document.querySelector('main').append(refDialog);
function addMarkControls(host){const group=$('marks').cloneNode(true);group.removeAttribute('id');group.className='controls four-dialog-marks';host.prepend(group);}
addMarkControls($('picker'));addMarkControls(refDialog);
// Shared account ownership controls all player-selected CPU formations.
// Tutorial teams and CPU opponents are predefined/non-player-controlled.
const shopButton=node('button','SHOP');shopButton.id='open-shop';shopButton.disabled=true;nav.append(shopButton);
const shopDialog=node('dialog'),shopBalance=node('p'),shopCards=node('div'),shopStatus=node('p'),shopClose=node('button','閉じる');
shopDialog.id='shared-shop';shopCards.className='shared-shop-cards';shopStatus.setAttribute('role','status');
shopDialog.append(shopClose,node('h2','共通SHOP'),node('p','購入したカードはファンブルズとBattleRoyalで共通。CPU戦・対人戦ともに購入済みカードを使おう。'),shopBalance,shopStatus,shopCards);
document.querySelector('main').append(shopDialog);addMarkControls(shopDialog);
let wallet=null,shopBusy=false,starting=false;
const canUsePilot=id=>Object.hasOwn(pilotCatalog,id)&&(!pilotCatalog[id].chipPrice||wallet?.owned.includes(id)===true);
const allowedTeam=slots=>slots.every(s=>canUsePilot(s.pilot));
shopClose.onclick=()=>shopDialog.close();
function paintShop(){
 shopBalance.textContent=guestMode?'プレイヤー登録後に購入できる。':wallet?wallet.chips+' CHIP':'残高確認中';
 shopCards.replaceChildren();
 for(const id of paidCards){const c=pilotCatalog[id],owned=wallet?.owned.includes(id),entry=node('div'),b=node('button',owned?'購入済み':c.chipPrice+' CHIPで購入');
 entry.className='shared-shop-card';b.dataset.purchase=id;b.disabled=guestMode||shopBusy||!wallet||owned||wallet.chips<c.chipPrice;
 entry.append(art('pilot',id),node('span',c.name+' ／ '+c.grade),b);shopCards.append(entry);
 b.onclick=async()=>{if(shopBusy||!wallet||wallet.owned.includes(id)||!confirm(c.name+'（'+c.grade+'）を50 CHIPで購入する？ 両モード共通で使える。'))return;
 shopBusy=true;paintShop();try{wallet=await exchangeSharedCard(id);shopStatus.textContent='購入済み。両モードで利用できる。';}catch{shopStatus.textContent='購入結果を確認できなかった。残高と購入済みカードを再確認しよう。';wallet=null;try{wallet=await readSharedWallet();}catch{}}finally{shopBusy=false;paintShop();if(!$('editor').hidden)editor();}
 };
 }
}
async function refreshShop(){if(guestMode){wallet={owned:[],chips:0,price:50};paintShop();if(!$('editor').hidden)editor();return true;}if(shopBusy)return false;shopBusy=true;wallet=null;shopStatus.textContent='';paintShop();validate();try{wallet=await readSharedWallet();return true;}catch{shopStatus.textContent='購入記録を取得できなかった。ログイン状態を確認しよう。';return false;}finally{shopBusy=false;paintShop();if(!$('editor').hidden)editor();}}
shopButton.onclick=()=>{shopDialog.showModal();refreshShop();};
window.addEventListener('focus',()=>{if(index&&!$('editor').hidden&&!starting)refreshShop();});
let showReference;
for(const [label,key] of [['RULE','rules'],['CARD LIST','cards']]){const b=node('button',label);b.id='open-'+key;b.disabled=true;b.onclick=()=>{showReference(key);refDialog.showModal();};nav.append(b);}
const guideButton=node('button','初心者ガイド');guideButton.id='open-guide';guideButton.disabled=true;nav.append(guideButton);
const guideDialog=node('dialog'),guideTitle=node('h2'),guideVisual=node('div'),guideProgress=node('small'),guideCopy=node('p'),guideNext=node('button','つづける'),guideSkip=node('button','説明を終了');
guideDialog.id='battle-guide';guideProgress.className='guide-progress';guideVisual.className='guide-visual';guideDialog.append(guideProgress,guideTitle,guideVisual,guideCopy,guideNext,guideSkip);document.querySelector('main').append(guideDialog);
let guideEnabled=false,guideSeen=new Set(),guidePending=null;
const guidePanel=node('section'),guidePanelTitle=node('strong'),guidePanelCopy=node('p'),guideResume=node('button','つづける'),guideEnd=node('button','説明を終了');guidePanel.id='four-live-guide';guidePanel.hidden=true;guidePanel.append(guidePanelTitle,guidePanelCopy);guideResume.className=guideEnd.className='four-guide-action';guideResume.hidden=guideEnd.hidden=true;$('battle').querySelector('.controls').append(guideEnd,guideResume);
function closeLiveGuide(skip=false){if(skip)guideEnabled=false;if(mode==='streak')streak.rememberGuide(guideSeen,guideEnabled);guidePanel.hidden=true;guideResume.hidden=guideEnd.hidden=true;$('battle').classList.remove('guide-explaining');$('board').dataset.paused='false';render?.setPaused(false);const resolve=guidePending;guidePending=null;resolve?.();}
function liveGuide(note){if(!note||!guideEnabled)return Promise.resolve();guideSeen.add(note[0]);guidePanel.dataset.lesson=note[0];guidePanelTitle.textContent=note[1];guidePanelCopy.textContent=note[2];if(!guidePanel.isConnected)$('board').append(guidePanel);guidePanel.hidden=false;guideResume.hidden=guideEnd.hidden=false;$('battle').classList.add('guide-explaining');battleSe.stop();$('board').dataset.paused='true';render.setPaused(true);return new Promise(resolve=>{guidePending=resolve;});}
guideResume.onclick=()=>closeLiveGuide();guideEnd.onclick=()=>closeLiveGuide(true);
let guideEndingLocked=false;
function setEndingLock(value){guideEndingLocked=value;$('back').disabled=value;$('pause').disabled=value;}
function readFarewell(title,body){
 return new Promise(resolve=>{
  const pages=body.split('\n').filter(Boolean);let acknowledged=0,settled=false;
  guideTitle.textContent=title;guideVisual.replaceChildren();guideVisual.hidden=true;guideSkip.hidden=false;guideSkip.textContent='編成へ戻る';
  const settle=completed=>{if(settled)return;settled=true;guideDialog.close();guideSkip.textContent='説明を終了';resolve(completed);};
  const draw=()=>{guideCopy.textContent=body;guideProgress.textContent='';guideNext.disabled=false;guideNext.textContent='読み終えた';};
  let busy=false;guideNext.onclick=async()=>{if(busy||settled)return;if(guideApi&&guideTicket){busy=true;guideNext.disabled=true;try{while(acknowledged<pages.length&&!settled){await guideApi.acknowledge(guideTicket,acknowledged);acknowledged++;}}catch{guideNext.textContent='再確認';return;}finally{busy=false;guideNext.disabled=false;}}if(!settled)settle(true);};
  guideSkip.onclick=()=>settle(false);guideDialog.oncancel=e=>{e.preventDefault();settle(false);};
  draw();guideDialog.showModal();setEndingLock(false);
 });
}
function guideNote(title,body){return new Promise(resolve=>{
 guideTitle.textContent=title;guideCopy.textContent=body;guideProgress.textContent='';guideVisual.replaceChildren();guideVisual.hidden=true;guideNext.textContent='編成へ戻る';guideNext.disabled=false;guideSkip.hidden=true;
 const close=()=>{guideDialog.close();resolve();};guideNext.onclick=close;guideDialog.oncancel=e=>{e.preventDefault();close();};guideDialog.showModal();
});}
function paintGuideTeam(){
 const slot=guideTeam[guideStep];guideProgress.textContent=(guideStep+1)+' / 4';guideTitle.textContent=guideStep===0?'お気に入りを選ぼう！':(guideStep+1)+'機目を選ぼう！';guideCopy.textContent=guideStep===0?'機体とパイロットを1枚ずつ選ぼう。最初は見た目で選んでみよう！':'';
 guideVisual.hidden=false;guideVisual.replaceChildren();guideVisual.classList.add('guide-select-pair');
 for(const kind of ['machine','pilot']){
  const button=node('button');button.type='button';button.dataset.guideKind=kind;const id=slot[kind],label=kind==='machine'?'機体':'パイロット';
  if(id)button.append(art(kind,id));else button.append(node('strong','＋'),node('span',label+'を選ぶ'));
  button.setAttribute('aria-label',label+'を選ぶ');button.onclick=()=>picker(guideStep,kind,guideTeam,paintGuideTeam);guideVisual.append(button);
 }
 guideNext.textContent=guideStep===3?'戦闘開始':'つづける';guideNext.disabled=!(slot.machine&&slot.pilot);guideSkip.hidden=false;
 guideNext.onclick=()=>{if(guideNext.disabled)return;if(guideStep<3){guideStep++;paintGuideTeam();return;}try{createTeam(guideTeam,'white');if(!allowedTeam(guideTeam))return;}catch{return;}guideDialog.close();guideVisual.classList.remove('guide-select-pair');runBattle();};
 const cancel=()=>{guideDialog.close();guideVisual.classList.remove('guide-select-pair');guideEnabled=false;mode='single';guideTeam=[];};guideSkip.onclick=cancel;guideDialog.oncancel=e=>{e.preventDefault();cancel();};
}
const guideEntry=node('dialog'),guideEntryStart=node('button','最初から始める'),guideEntryResume=node('button','続きから始める'),guideEntryClose=node('button','戻る'),guideEntryNote=node('p');
guideEntry.id='guide-entry';guideEntryStart.id='guide-entry-start';guideEntryResume.id='guide-entry-resume';guideEntry.append(node('h2','初心者ガイド'),guideEntryNote,guideEntryStart,guideEntryResume,guideEntryClose);document.querySelector('main').append(guideEntry);
const hasGuidedRun=()=>streak.state().active&&streak.guide().guided;
const canResumeGuide=()=>streakReady&&(!!firstGuideSave||hasGuidedRun()||!!continuation&&!streak.state().active);
guideButton.onclick=()=>{if(starting)return;if(!canResumeGuide()){void guideEntryStart.onclick();return;}guideEntryResume.disabled=false;guideEntryNote.textContent=firstGuideSave?'1面の続きから始められる。':hasGuidedRun()?streak.stage()+'面の続きから始められる。':'2面の続きから始められる。';guideEntry.showModal();};
guideEntryClose.onclick=()=>guideEntry.close();
guideEntryStart.onclick=async()=>{if(starting)return;if(firstGuideSave||hasGuidedRun()){if(!confirm('ガイド戦を最初から始める？ 現在のガイド戦は終了する。最高記録は残る。'))return;starting=true;try{if(firstGuideSave?.ticket&&guideApi)await guideApi.cancel(firstGuideSave.ticket);guideTicket=null;clearFirstGuide();if(hasGuidedRun())await streak.end();}catch{$('error').textContent='連勝の終了を確認できなかった。';return;}finally{starting=false;}}guideEntry.close();saveContinuation(null);continueGuide.hidden=true;guideCursor=0;mode='guide';guideSeen=new Set();guideEnabled=true;guideTeam=Array.from({length:4},()=>({}));guideStep=0;paintGuideTeam();guideDialog.showModal();};
guideEntryResume.onclick=()=>{if(starting||!canResumeGuide())return;guideEntry.close();if(firstGuideSave){guideTeam=structuredClone(firstGuideSave.team);guideCursor=firstGuideSave.cursor;guideReduced=!!firstGuideSave.reduced;guideSeen=new Set(firstGuideSave.seen);guideEnabled=firstGuideSave.enabled!==false;guideTicket=firstGuideSave.ticket??null;mode='guide';runBattle();}else if(hasGuidedRun()){mode='streak';runBattle();}else continueGuide.click();};
function randomTeam(player=false,rng=Math.random){const m=Object.keys(machineCatalog),p=Object.keys(pilotCatalog).filter(id=>!player||canUsePilot(id)),out=[];while(out.length<4){const slot={machine:m[Math.floor(rng()*m.length)],pilot:p[Math.floor(rng()*p.length)]};if(out.some(s=>s.pilot.replace(/-master$/,'')===slot.pilot.replace(/-master$/,'')))continue;const cap=['knight','emperor','king','guard','soldier'].includes(slot.machine)?3:1;if(out.filter(s=>s.machine===slot.machine).length>=cap)continue;out.push(slot);}return out;}
function validate(){try{if(!wallet||shopBusy)throw Error('ownership_unavailable');if(!allowedTeam(team))throw Error('pilot_locked');createTeam(team,'white');$('error').textContent='';startStreak.disabled=!streakReady;return true;}catch(e){$('error').textContent=e.message==='ownership_unavailable'?'カードの所持状況を確認しよう。SHOPから再確認できる。':e.message==='pilot_locked'?'未購入カードがある。SHOPで購入するか、所持カードに変更しよう。':e.message==='card_limit'?'同じカードの編成上限を確認しよう。':'ダイス・変形配分は合計9にしよう。';startStreak.disabled=!(streakReady&&streak.state().active&&wallet&&!shopBusy&&allowedTeam(streak.draft()));return false;}}
// Restore legacy picker flow: list → full card detail → confirm, or return to list.
const pickerDialog=$('picker'),pickerList=$('choices'),pickerDetail=node('div'),pickerActions=node('div'),pickerBack=node('button','一覧へ戻る'),pickerConfirm=node('button','これを選ぶ');
pickerDialog.classList.add('br-card-picker');pickerList.classList.add('br-picker-grid');pickerDetail.id='teamPickerDetail';pickerDetail.className='picker-scroll';pickerActions.className='picker-actions';pickerActions.append(pickerBack,pickerConfirm);pickerDialog.append(pickerDetail,pickerActions);
pickerConfirm.id='teamPickerConfirm';pickerConfirm.className='gold';pickerBack.id='teamPickerBack';
let pickerScroll=0;
function pickerListView(){pickerDetail.hidden=true;pickerActions.hidden=true;pickerList.hidden=false;pickerList.scrollTop=pickerScroll;}
pickerBack.onclick=pickerListView;
function picker(i,kind,draft=team,onPick=null){
 pickerDialog.classList.toggle('guide-picking',!!onPick);
 const cards=kind==='machine'?machineCatalog:pilotCatalog;
 const pickerTitle=$('picker-title'),positionLabel=node('span','POSITION '+(i+1)+'｜'),actionLabel=node('span',(kind==='machine'?'機体':'パイロット')+'を選ぶ');
 positionLabel.style.whiteSpace=actionLabel.style.whiteSpace='nowrap';pickerTitle.replaceChildren(positionLabel,document.createElement('wbr'),actionLabel);
 pickerList.replaceChildren();pickerScroll=0;pickerListView();
 let category=null;
 const order=kind==='machine'?['knight','scholar','general','officer','emperor','guard','king','soldier','army']:['bull','oath','fan','gil','emperor','cannon','sword','shield','arkin','ray','jake','arts','bull-master','emperor-master','arkin-master','kul-master','inma'];
 for(const id of order.filter(id=>cards[id])){
  const c=cards[id];
  if(kind==='pilot'){const next=c.grade==='normal'?'通常パイロット':'CHIP交換パイロット';if(next!==category){const heading=node('strong',next);heading.className='br-picker-category';pickerList.append(heading);category=next;}}
  const b=node('button');b.type='button';b.dataset.card=id;b.className='catalog-card picker-card br-picker-card';b.setAttribute('aria-pressed',String(draft[i][kind]===id));
  b.append(art(kind,id),node('strong',c.name));const summary=node('span',kind==='machine'?'HP '+c.hp+' / DF '+c.df+' / SP '+c.sp:pilotText[id]);summary.className='br-card-summary';b.append(summary);
  const locked=kind==='pilot'&&!canUsePilot(id);
  const same=draft.filter((x,j)=>j!==i&&(kind==='pilot'?x.pilot?.replace(/-master$/,'')===id.replace(/-master$/,''):x.machine===id)).length;
  const cap=kind==='machine'&&['knight','emperor','king','guard','soldier'].includes(id)?3:1;
  const limited=same>=cap;
  b.disabled=locked||limited;
  b.append(node('small',locked?'未購入':limited?'編成上限':draft[i][kind]===id?'選択中':'カードを確認する ›'));
  b.onclick=()=>{
   pickerScroll=pickerList.scrollTop;pickerDetail.replaceChildren();
   const forms=kind==='machine'&&id==='knight'?[1,2,3]:[1];
   for(const form of forms){
    const info=kind==='machine'?(id==='knight'?knightForms[form-1]:c):c;
    const heading=node('h3',c.name+(forms.length>1?'・'+['壱式','弐式','参式'][form-1]:''));
    const img=art(kind,id,form);img.className='picker-detail-img';pickerDetail.append(heading,img);
    if(kind==='machine')pickerDetail.append(node('p','HP '+c.hp+' ／ DF '+c.df+' ／ SP '+c.sp+' ／ 攻撃 '+info.attack.join('・')));else pickerDetail.append(node('p',pilotText[id]));
   }
   pickerList.hidden=true;pickerDetail.hidden=false;pickerActions.hidden=false;pickerDetail.scrollTop=0;
   pickerConfirm.onclick=()=>{if(b.disabled)return;draft[i][kind]=id;pickerDialog.close();if(onPick){onPick();return;}save();editor();document.querySelector('[data-kind="'+kind+'"][data-slot="'+i+'"]')?.focus({preventScroll:true});};
  };
  pickerList.append(b);
 }
 pickerDialog.showModal();
}
function weights(s,prop,caption,parent,j=null){
 const line=node('div');line.className='allocation-group';line.append(node('strong',caption));
 const arr=j==null?(s[prop]??=[3,3,3]):((s[prop]??=[[3,3,3],[3,3,3],[3,3,3]])[j]);
 const cells=node('div');cells.className='allocation-cells';
 const total=node('small');total.className='allocation-total';
 const update=()=>{const sum=arr.reduce((a,b)=>a+b,0);total.textContent='合計 '+sum+' / '+ALLOCATION_TOTAL;total.dataset.valid=String(sum===ALLOCATION_TOTAL&&arr.every(n=>Number.isInteger(n)&&n>=0&&n<=ALLOCATION_TOTAL));};
 for(let i=0;i<3;i++){
  const label=node('label'),name=prop==='forms'?['壱式','弐式','参式'][i]:'ダイス'+(i+1)+'個';
  const input=node('input');input.type='number';input.min=0;input.max=ALLOCATION_TOTAL;input.step=1;input.value=arr[i];input.setAttribute('aria-label',caption+' '+name+'の使用回数');
  input.oninput=()=>{arr[i]=input.value===''?-1:Number(input.value);update();save();validate();};
  label.append(node('span',name),input,node('small','回'));cells.append(label);
 }
 line.append(cells,total);update();parent.append(line);
}
function editor(){$('team').replaceChildren();team.forEach((s,i)=>{const row=node('div');row.className='editor-slot';for(const kind of ['machine','pilot']){const b=node('button');b.dataset.kind=kind;b.dataset.slot=i;b.append(art(kind,s[kind]),node('span',(kind==='machine'?machineCatalog:pilotCatalog)[s[kind]].name));if(kind==='pilot'&&!canUsePilot(s[kind]))b.append(node('small','未購入'));b.onclick=()=>picker(i,kind);row.append(b);}const heading=node('h3','POSITION '+(i+1));row.prepend(heading);const a=node('details');a.className='allocation';a.append(node('summary','戦闘設定'),node('p','9回のうち、ダイスを何個振るかの回数を決めよう。合計は9回。順番は自動で決まる。'));if(s.machine==='knight'){a.append(node('p','変形も9回分の使用回数を決める。各形態のダイス配分は別々に設定する。'));weights(s,'forms','変形配分',a);for(let j=0;j<3;j++)weights(s,'formDice',['壱式','弐式','参式'][j]+'のダイス配分',a,j);a.append(node('span','変形不能時は壱式の配分を使用'));}else weights(s,'dice','ダイス配分',a);row.append(a);$('team').append(row);});validate();}
// Fixed demo opponents and seed: the guide is repeatable, not a random CPU match.

function guideRandom(){let seed=12345;return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function fxWait(ms,run){let left=ms;while(left>0&&run===token){if(paused){await sleep(30);continue;}const tick=Math.min(left,30);await sleep(tick);if(!paused)left-=tick;}}
async function play(){if(mode==='guide'&&guideApi){if(starting)return;starting=true;try{if(firstGuideSave){if(guideTicket)guideTicket=await guideApi.resume(guideTicket);}else{const recovered=await guideApi.recover();if(recovered&&rewardMessage(recovered))await guideNote('ガイド報酬',rewardMessage(recovered));const replay=await guideApi.prepareReplay();if(replay){const status=await guideApi.status();guideTicket=status.receipt?await guideApi.start(guideTeam,{replay:true}):null;}else guideTicket=await guideApi.start(guideTeam);}}finally{starting=false;}}if(mode!=='guide'){if(starting)return;starting=true;try{if(!await refreshShop()||(mode==='streak'?!allowedTeam(streak.draft()??team):!validate())){if(mode==='streak'){returnToEditor(false);$('error').textContent='所持カードを確認できない。連勝記録は保持している。';}return;}}finally{starting=false;}}save();const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;if(mode==='guide'&&!firstGuideSave)guideReduced=reduced;let match=null;if(mode==='streak'){if(!streakReady||starting)return;starting=true;try{match=streak.resume()??await streak.next(reduced);}finally{starting=false;}}if(match){const g=streak.guide();guideEnabled=g.enabled;guideSeen=new Set(g.seen);}const rng=match?seededMatchRandom(match.seed):Math.random;activeStage=match?stageInfo(streak.stage()):null;const run=++token;paused=false;finished=false;setEndingLock(false);$('pause').hidden=false;$('pause').disabled=false;$('pause').textContent='一時停止';$('back').textContent=match?'終了':'編成へ戻る';suspend.hidden=!match&&mode!=='guide';syncRecord();$('editor').hidden=true;$('battle').hidden=false;music.setScene(activeStage?.boss?'boss':'battle',match?.id??null);const result=mode==='guide'?[...battle(guideTeam,guideOpponent,guideRandom())]:[...battle(match?.team??team,activeStage?stageEnemy(activeStage.stage,()=>streak.remote?randomStageTeam(rng):randomTeam(false,rng),rng):randomTeam(false,rng),rng)];let state=initialView(result[0]),fxTail=0,previous=null,guideAttack=null;render.clearFx();$('board').dataset.paused='false';render(state);let cursor=0;for(const frame of candidateFrames(result[0],result.slice(1,-1),result.at(-1),{version:3,reducedMotion:mode==='guide'?guideReduced:match?.reduced??reduced})){if(cursor<(mode==='guide'?guideCursor:match?.cursor??0)){state=applyView(state,frame);previous=frame;cursor++;continue;}if(run!==token)return;if(match)streak.checkpoint(match.id,cursor);if(mode==='guide')guideCursor=cursor;cursor++;while(paused&&run===token)await sleep(50);if(run!==token)return;
 // Complete the whole attack/defeat sequence before reviewing damage.
 if((mode==='guide'||mode==='streak')&&guideEnabled&&guideAttack&&(frame.event?.type==='duel'||frame.kind==='finish')){await liveGuide(guideLesson({kind:'attack-review',event:guideAttack},guideSeen,state));guideAttack=null;if(run!==token)return;}
 if((mode==='guide'||match&&streak.remote)&&frame.kind==='finish'){setEndingLock(true);suspend.hidden=true;}
 state=applyView(state,frame);if(frame.kind==='finish'&&match&&!streak.remote&&frame.winner==='white')state={...state,previewReward:stageReward(activeStage.stage)};render(state);soundFrame(frame,previous,state);previous=frame;
 if((mode==='guide'||mode==='streak')&&guideEnabled&&frame.event?.type==='attack'&&!guideSeen.has('attack')&&!guideAttack)guideAttack=frame.event;
 const motion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(frame.event?.type==='form'&&state.formChange?.from!==state.formChange?.to){await fxWait(motion?FORM_SHOWCASE_MS:160,run);continue;}
 if(motion&&frame.event?.type==='attack'){const a=frame.event,visual=attackPresentation(a,state.units[a.from]);if(visual){await fxWait(visual.hit?visual.contact:visual.duration,run);fxTail=visual.hit?visual.duration-visual.contact:0;continue;}}
 if(fxTail&&frame.event?.type==='damage'){await fxWait(fxTail,run);fxTail=0;render.clearFx();}
 if(frame.kind==='impact'&&fxTail)continue;
 if(frame.duration)await fxWait((frame.readable||frame.kind==='hit-intro'||['form','ability','conversion','damage','heal','destroy'].includes(frame.event?.type))?frame.duration:frame.duration/speed,run);
 if((mode==='guide'||mode==='streak')&&guideEnabled){const lesson=guideLesson(frame,guideSeen,state);if(lesson&&lesson[0]!=='finish')await liveGuide(lesson);if(run!==token)return;}
 }
 if(run!==token)return;finished=true;const winner=result.at(-1).winner;
 if(match){const receipt=await streak.finish(match.id,winner);if(run!==token)return;if(streak.remote&&(receipt?.chips>0||receipt?.pending>0)){state={...state,rewardChips:receipt.chips,pendingChips:receipt.pending};render(state);await fxWait(1500,run);if(run!==token)return;}if(streak.remote){setEndingLock(false);void refreshFourRanking();}}suspend.hidden=!match||winner!=='white';syncRecord();
 if(mode==='guide'){const lesson=guideLesson({kind:'finish',winner},new Set());const readAll=await readFarewell(lesson[1],lesson[2]);if(run===token&&!readAll){returnToEditor();return;}if(run===token){const completedGuideId=guideTicket?.id??null;if(guideApi&&guideTicket){const receipt=await guideApi.complete(guideTicket);guideTicket=null;if(guestMode&&guestStreak)await guestStreak.load();if(rewardMessage(receipt))await guideNote('ガイド報酬',rewardMessage(receipt));}const previewChips=guideApi?0:claimGuidePreviewCompletion(streakStorage,winner);if(previewChips){state={...state,previewReward:previewChips};render(state);$('pause').hidden=true;$('pause').disabled=true;$('back').textContent='編成へ戻る';await guideNote('15 CHIP 獲得！','試遊報酬：15 CHIP\n実際の所持チップには加算されない。');}if(run===token){clearFirstGuide();team=structuredClone(guideTeam);saveContinuation({team:structuredClone(guideTeam),seen:[...guideSeen],enabled:guideEnabled,guideId:completedGuideId});save();editor();returnToEditor();continueGuide.hidden=false;syncRecord();}}return;}
 $('pause').textContent='続ける';$('pause').disabled=!(match&&winner==='white');$('pause').hidden=$('pause').disabled;$('back').textContent='終了';
}
function returnToEditor(end=true){setEndingLock(false);if(end&&mode==='guide'){clearFirstGuide();if(guideApi&&guideTicket){const ticket=guideTicket;guideTicket=null;void guideApi.cancel(ticket).catch(()=>{});}}token++;if(guidePending){if(!end)guideSeen.delete(guidePanel.dataset.lesson);closeLiveGuide(end);}paused=false;finished=false;if(end&&mode==='streak'){starting=true;Promise.resolve(streak.end()).catch(()=>{$('error').textContent='連勝の終了を確認できなかった。';}).finally(()=>{starting=false;syncRecord();validate();});}suspend.hidden=true;mode='single';activeStage=null;battleSe.stop();music.setScene('menu');render?.clearFx();$('board').dataset.paused='false';$('battle').hidden=true;$('editor').hidden=false;syncRecord();validate();}
continueGuide.onclick=async()=>{if(starting||!streakReady||!continuation||streak.state().active)return;const c=continuation;starting=true;try{if(guestMode&&guestStreak&&c.guideId)streak=guestStreak;else if(guestMode)streak=localStreak;await streak.start(c.team,{fromGuide:true,guideId:c.guideId,seen:c.seen,enabled:c.enabled});}catch(e){$('error').textContent='連勝開始を確認できなかった。'+e.message;return;}finally{starting=false;}saveContinuation(null);continueGuide.hidden=true;mode='streak';runBattle();};
const runBattle=()=>play().catch(e=>{returnToEditor(false);$('error').textContent='試作エラー：'+e.message;});
startStreak.onclick=async()=>{if(starting||!streakReady)return;if(!streak.state().active){if(guestMode)streak=localStreak;if(!validate())return;starting=true;try{await streak.start(team);}catch(e){$('error').textContent='連勝開始を確認できなかった。'+e.message;return;}finally{starting=false;}}mode='streak';runBattle();};endRun.onclick=async()=>{if(starting)return;if(!confirm('連勝を終了する？ 最高記録は残る。'))return;starting=true;try{await streak.end();syncRecord();validate();}catch{$('error').textContent='連勝の終了を確認できなかった。';}finally{starting=false;}};suspend.onclick=()=>{if(mode==='guide'&&!guideEndingLocked&&!finished){if(storeFirstGuide())returnToEditor(false);else $('error').textContent='ガイド戦を保存できなかった。';}else if(mode==='streak')returnToEditor(false);};$('random').onclick=()=>{team=randomTeam(true);save();editor();};$('close').onclick=()=>$('picker').close();$('back').onclick=()=>{if(guideEndingLocked)return;if(mode==='streak'&&!finished&&!confirm('連勝を終了する？ 最高記録は残る。'))return;returnToEditor();};$('pause').onclick=()=>{if(guideEndingLocked)return;if(finished){if(mode==='streak'&&streak.state().active)runBattle();return;}paused=!paused;if(paused)battleSe.stop();$('board').dataset.paused=String(paused);render?.setPaused(paused);$('pause').textContent=paused?'再開':'一時停止';};$('speed').onclick=()=>{speed=speed===1?2:speed===2?4:1;$('speed').textContent=speed+'倍速';};
try{const response=await fetch('../fumblez-battleroyal/asset-index.json');if(!response.ok)throw Error('card assets');index=await response.json();render=mountBoard($('board'),index,assetBase);showReference=mountReference(refBody,art);for(const b of nav.querySelectorAll('button'))b.disabled=false;editor();if(guideApi){try{const status=await guideApi.status();guestMode=status.guest===true;if(!guestMode){const remote=createFourRemoteStreak(guideApi,streakStorage);await remote.load();streak=remote;void refreshFourRanking();}else{guestStreak=createFourRemoteStreak(guideApi,streakStorage,{guest:true});if(status.completed&&status.receipt){await guideApi.prepareReplay();await guestStreak.load();if(guestStreak.state().active)streak=guestStreak;}}streakReady=true;}catch{$('error').textContent='連勝記録を確認できなかった。再読み込みしよう。';}}await refreshShop();syncRecord();validate();}catch(e){$('error').textContent='カードの読み込みに失敗した。';}
