import {SPECIAL_NAMES} from './deck-battle.mjs';
import {SPECIAL_INFO} from './special-info.mjs';
import {normalizePasswordCode} from './password-code.mjs';
import {mountBattleSe,battleSe} from './se.mjs';
import {mountCardPicker,DEFAULT_SETUP,loadSetup,saveSetup} from './card-picker.mjs';
import {mountBattleRoyalMusic} from './bgm.mjs';
import {SPECIAL_TRACKS,challengeOpeningTracks} from './eleven-stage-challenge.mjs';
import {createRemoteBattle,createGoldenNoticeQueue,createDurableGoldenNoticeQueue} from './remote-client.mjs';
import {createBattleView} from './battle-view.mjs';
import {createDeckBattleView} from './deck-battle-view.mjs';
import {mountDeckEditor,pilotDetails} from './deck-editor.mjs';
import {seatPositions} from './layout.mjs';
const $=id=>document.getElementById(id),cards=await fetch('./cards.json').then(r=>{if(!r.ok)throw Error('cards');return r.json();});
const beginner=location.pathname.endsWith('/beginner.html');
const released=document.body.classList.contains('br-prologue-release');
if(beginner)document.body.classList.add('br-beginner-trial');
const specialTrial=location.pathname.startsWith('/battleroyal-special-preview/');
const ownerPreview=specialTrial||beginner||location.pathname.startsWith('/battleroyal-original-preview/');
const endpoint=specialTrial?'/battleroyal-special-preview-api':ownerPreview&&!beginner?'/battleroyal-original-preview-api':'/battleroyal-api';
let godEyesEnabled=false;
const godEyesToggle=$('godEyesToggle');
const godEyesExplanation=$('godEyesExplanation');
$('godEyesHelp')?.addEventListener('click',()=>{if(godEyesExplanation&&!godEyesExplanation.open)godEyesExplanation.showModal();});
const godEyesPreference='zaamd.br.god-eyes.v1'+(beginner?'.trial':'');
let preferGodEyes=beginner||released;
try{const saved=localStorage.getItem(godEyesPreference);if(saved!==null)preferGodEyes=saved==='on';}catch{}
godEyesToggle.checked=preferGodEyes;
godEyesToggle.onchange=()=>{
 preferGodEyes=godEyesToggle.checked;
 try{localStorage.setItem(godEyesPreference,preferGodEyes?'on':'off');}catch{}
};
const mNames={'将':'general','帝':'emperor','官':'officer','士':'soldier','王':'king','騎':'knight','軍':'army','衛':'guard','博':'scholar'};
const art=new Map();
let access=null;
const available=(kind,c)=>!access||(kind==='machine'?access.machines.includes(c.name):access.pilots.includes(c.id));
let owned=[],chips=0,authenticated=false,guestMode=false,setupAccount=null;
let setupStorage=null;try{setupStorage=localStorage}catch{}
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
 throw Error('staged assets required');

}
function fillSelect(id,values,format){for(const x of values){const o=node('option',format(x));o.value=x.id??x.name;$(id).append(o);}}
fillSelect('machine',cards.machines,x=>x.name);fillSelect('pilot',cards.pilots,x=>x.name+(x.grade==='normal'?'':' / '+x.grade));
function alloc(id){for(let i=1;i<=3;i++){const label=node('label',String(i)+'個');if(id==='forms')label.textContent=['壱式','弐式','参式'][i-1];const input=node('input');input.type='number';input.min=0;input.max=9;input.value=3;input.inputMode='numeric';label.append(input);$(id).append(label);}}
alloc('alloc');alloc('forms');
const numberValue=x=>x.value.trim()===''?NaN:Number(x.value);
const counts=id=>[...$(id).querySelectorAll('input')].map(numberValue);
function applySetup(d){$('machine').value=d.machine;$('pilot').value=d.pilot;for(const [id,values] of [['alloc',d.counts],['forms',d.formCounts]])[...$(id).querySelectorAll('input')].forEach((input,i)=>{input.value=values[i];});$('defenseCount').value=d.defenseCount??5;}
function currentSetup(){return {machine:$('machine').value,pilot:$('pilot').value,counts:counts('alloc'),formCounts:counts('forms'),defenseCount:numberValue($('defenseCount'))};}
const setupStorageId=id=>specialTrial?'special-trial:'+id:beginner?'beginner:'+id:ownerPreview?'original-three-player-preview:'+id:id;
const previewDeckKey=()=> 'zaamd.br.'+(specialTrial?'special-trial':beginner?'beginner':'original-three-player-preview')+'.deck.v1:'+setupAccount;
function rememberSetup(d=currentSetup()){if(authenticated&&setupAccount)saveSetup(setupStorage,setupStorageId(setupAccount),cards,d,owned);}
applySetup(DEFAULT_SETUP);
const picker=mountCardPicker({cards,available,artNode,pilotSummary:c=>pilotDetails[c.id]?.join('\n')??c.effect,owned:()=>owned,balance:()=>chips,canExchange:()=>!ownerPreview&&authenticated&&!guestMode&&!working,onExchange:async id=>{if(ownerPreview||!confirm('50 CHIPで交換しますか？'))return false;const r=await perform(async()=>{const x=await cpu.request('shop',{mode:'exchange',card:id});if(x.ok)await refreshWallet();return x;});return !!r?.ok;}}),music=mountBattleRoyalMusic();mountBattleSe();
function updateSetup(){picker.refresh();const p={machine:$('machine').value,pilot:$('pilot').value,form:1};for(const [id,type] of [['machineArt','machine'],['pilotArt','pilot']]){const path=assetPath(p,type);if(art.has(path))$(id).src=art.get(path);else $(id).removeAttribute('src');}const pilot=cards.pilots.find(x=>x.id===p.pilot);$('ability').textContent=(pilotDetails[pilot.id]?.join(' ')??pilot.effect)+(pilot.chipPrice&&!owned.includes(pilot.id)?'（50 CHIPで交換）':'');$('formSettings').hidden=p.machine!=='騎';$('buy').hidden=true;}
$('machine').onchange=$('pilot').onchange=()=>{updateSetup();rememberSetup();};
for(const input of document.querySelectorAll('#alloc input,#forms input,#defenseCount')){input.addEventListener('input',()=>rememberSetup());input.addEventListener('change',()=>rememberSetup());}
updateSetup();loadArt().catch(error=>{$('setup').dataset.cardAssets='error';console.warn('Card assets unavailable',error);});

const onlineWait=$('join');
let onlineWaitQueued=null,onlineWaitInFlight=false;
let deckReady=false;
let wantsMatching=false,cpuState=null,pvpState=null,activeMode=null,view=null,viewKey='',menu=true,working=false,queuedChoice=null,lastQueuePoll=0,retryAt=0,ready=false,pauseRequested=false;
const errors={invalid_password:'合言葉は1〜16文字で入力しよう。',queue_active:'先に現在の募集を取り消そう。',password_rooms_full:'募集が混み合っている。',invalid_credential:'接続情報を確認できない。画面を開き直そう。',registration_required:'カード交換・報酬受取にはPLAYER登録が必要だ。',connection_lost:'通信が切れました。接続を確認してください。',rate_limit:'通信が混み合っています。',selection_closed:'選択時間が終了しました。',pvp_active:'対人戦へ移動します。',cpu_run_active:'中断中の連勝があります。',invalid_draft:'カードの所持状況と配分を確認してください。',insufficient_chips:'CHIPが足りません。',not_found:'現在準備中です。',forbidden:'ログインしてください。'};
function error(e,status){$('setupError').textContent=errors[e]??'通信エラー：'+e;if(status===401||status===403){authenticated=false;setupAccount=null;$('accountLink').hidden=false;syncMenu();}if(status===429||!status)retryAt=clock()+3000;if(!menu)$('clock').textContent='通信確認';}
let noticeStorage=null;try{noticeStorage=sessionStorage}catch{}
const deliverGolden=day=>{if(document.hidden||!window.zaamdRearNoticeReady||document.querySelector('.rear-golden-notice'))return false;window.dispatchEvent(new CustomEvent('zaamd-golden-reward',{detail:5}));const n=document.querySelector('.rear-golden-notice');if(n&&typeof day==='string'){const date=node('span',Number(day.slice(5,7))+'月'+Number(day.slice(8,10))+'日分');date.style.cssText='display:block;font-size:12px;color:#e7d9b4';n.insertBefore(date,n.querySelector('small'));}return !!n;};
const legacyGolden=createGoldenNoticeQueue({storage:noticeStorage,deliver:deliverGolden});
const goldenNotice=createDurableGoldenNoticeQueue({deliver:deliverGolden,acknowledge:async day=>{if(ownerPreview)return false;const r=await fetch(endpoint,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'golden',input:{mode:'ack',day}}),cache:'no-store',signal:AbortSignal.timeout(8000)});return r.ok&&(await r.json()).ok===true;}});
const acceptGolden=s=>{if(ownerPreview)return;if(Number.isSafeInteger(s.goldenBalance)&&s.goldenBalance>=0){chips=s.goldenBalance;$('wallet').textContent=chips+' CHIP';}if(!goldenNotice.accept(s))legacyGolden.accept(s);};
const flushGolden=()=>{goldenNotice.flush();legacyGolden.flush();};
window.addEventListener('zaamd-golden-notice-closed',()=>{goldenNotice.close();flushGolden();});
document.addEventListener('visibilitychange',flushGolden);
const trialFetch=(url,options)=>{
 const body=JSON.parse(options.body);
 return fetch(url,{...options,body:JSON.stringify({...body,action:'beginner-'+body.action})});
};
const cpu=createRemoteBattle({endpoint,...(beginner?{fetcher:trialFetch}:{}),onState:s=>{cpuState=s;if(s.match&&s.draft&&s.self===setupAccount)rememberSetup({...s.draft,defenseCount:s.draft.defenseCount??5});},onReceipt:acceptGolden,onError:error});
let inmaActive=false,inmaState=null;
const inmaButton=ownerPreview?node('button',specialTrial?'必殺技3人対戦':'INMA戦を試遊する'):null;
let publicSpecials=false,bossPlay=false,unlockedSpecials=['GodEyez'];
let bossRewardButton=null,bossRewardSettings=null,bossRewardSelects=[],bossRewardControl=null;
let specialSelect=null,allSelects=[],bossSelects=[],selfControl=null;
if(specialTrial||!ownerPreview){
 const selectSkill=(id,label,allowNone,initial)=>{
  const wrap=node('label',label,'br-special-select');const sel=node('select');sel.id=id;
  for(const name of [...(allowNone?['']:[]),...SPECIAL_NAMES]){const opt=node('option',name||'なし');opt.value=name;sel.append(opt);}
  sel.value=initial;wrap.append(sel);return {wrap,sel};
 };
 const own=selectSkill('specialSelect','必殺技',specialTrial,'GodEyez');specialSelect=own.sel;
 try{const saved=localStorage.getItem('zaamd.br.special-trial.skill.v1');if(saved!==null&&['',...SPECIAL_NAMES].includes(saved))specialSelect.value=saved;}catch{}
 specialSelect.onchange=()=>{try{localStorage.setItem('zaamd.br.special-trial.skill.v1',specialSelect.value);}catch{}};
 const skillHelp=SPECIAL_INFO;
 const row=node('div',undefined,'br-special-help-row'),help=node('button','？','br-special-help');help.id='specialHelp';help.type='button';help.setAttribute('aria-label','必殺技の説明');help.setAttribute('aria-haspopup','dialog');
 const dialog=node('dialog',undefined,'br-special-help-dialog');dialog.id='specialHelpDialog';dialog.setAttribute('aria-labelledby','specialHelpTitle');
 const title=node('h2');title.id='specialHelpTitle';const intro=node('p'),condition=node('p'),common=node('p');intro.className=condition.className=common.className='br-special-copy';const form=node('form');form.method='dialog';const close=node('button','閉じる');close.type='submit';form.append(close);dialog.append(title,intro,condition,common,form);
 help.onclick=()=>{const name=specialSelect.value,info=skillHelp[name];if(!info)return;title.textContent=info.title;intro.textContent=info.intro;condition.textContent=info.condition+info.effect;common.textContent=info.common;if(!dialog.open)dialog.showModal();};
 const syncHelp=()=>{help.disabled=!Object.hasOwn(skillHelp,specialSelect.value);};specialSelect.addEventListener('change',syncHelp);syncHelp();
 row.append(own.wrap,help);row.hidden=!specialTrial;$('godEyesSetting').after(row,dialog);
 if(specialTrial){
 const details=node('details',undefined,'br-special-settings');details.append(node('summary','必殺技3人対戦の設定'));
 const bosses=[['inma','INMA'],['kul-master','クル'],['arkin-master','橙アーキン'],['bull-master','青ブル'],['emperor-master','赤皇帝']];
 for(const [i,[id,label,skill,initialBoss]] of [['allSelfSpecial','自分','GodEyez',''],['allCpu1Special','対戦相手A','Zhift','bull-master'],['allCpu2Special','対戦相手B','Anastasiz','emperor-master']].entries()){
  const group=node('div',undefined,'br-special-boss-group');
  const wrap=node('label',label,'br-special-select'),sel=node('select');sel.id=['allSelfBoss','allCpu1Boss','allCpu2Boss'][i];
  for(const [value,name] of [...(i===0?[['','現在の編成']]:[]),...bosses]){const opt=node('option',name);opt.value=value;sel.append(opt);}
  sel.value=initialBoss;wrap.append(sel);bossSelects.push(sel);
  const item=selectSkill(id,'必殺技',false,skill);allSelects.push(item.sel);group.append(wrap,item.wrap);
  if(i===0){const control=node('label','操作','br-special-select');selfControl=node('select');selfControl.id='allSelfControl';for(const [value,label] of [['human','自分で操作'],['cpu','CPU']]){const opt=node('option',label);opt.value=value;selfControl.append(opt);}control.append(selfControl);group.append(control);}
  details.append(group);
 }
 $('start').closest('.mode-entry').after(details);
 }
}
if(inmaButton){inmaButton.id='inmaTest';inmaButton.type='button';inmaButton.disabled=true;if(specialTrial)document.querySelector('.br-special-settings').after(inmaButton);else $('start').closest('.mode-entry').after(inmaButton);}
const inmaClient=ownerPreview&&!beginner?createRemoteBattle({endpoint,fetcher:(url,options)=>{const body=JSON.parse(options.body);if(body.action!=='cpu')throw Error('inma_cpu_only');return fetch(url,{...options,body:JSON.stringify({...body,action:specialTrial?'special-all':'inma-test',...(specialTrial&&body.input.mode==='start'?{input:{...body.input,special:allSelects[0].value,cpuSpecials:allSelects.slice(1).map(x=>x.value),selfBoss:bossSelects[0].value||null,selfCpu:selfControl.value==='cpu',cpuBosses:bossSelects.slice(1).map(x=>x.value)}}:{})})});},onState:s=>{inmaState=s;},onError:error}):null;
if(!ownerPreview){
 bossRewardSettings=node('details',undefined,'br-special-settings');bossRewardSettings.hidden=true;bossRewardSettings.append(node('summary','ボス三つ巴戦の設定'));
 const bosses=[['inma','INMA'],['kul-master','クル'],['arkin-master','橙アーキン'],['bull-master','青ブル'],['emperor-master','赤皇帝']];
 for(const [i,label] of ['自分','対戦相手A','対戦相手B'].entries()){
  const wrap=node('label',label,'br-special-select'),sel=node('select');
  for(const [value,name] of bosses){const opt=node('option',name);opt.value=value;sel.append(opt);}
  sel.value=bosses[i][0];wrap.append(sel);bossRewardSettings.append(wrap);bossRewardSelects.push(sel);
 }
 const control=node('label','操作','br-special-select');bossRewardControl=node('select');
 for(const [value,label] of [['human','自分で操作'],['cpu','全員CPU']]){const opt=node('option',label);opt.value=value;bossRewardControl.append(opt);}
 control.append(bossRewardControl);bossRewardSettings.append(control);
 bossRewardButton=node('button','ボス三つ巴戦');bossRewardButton.type='button';bossRewardButton.hidden=true;
 $('start').closest('.mode-entry').after(bossRewardSettings,bossRewardButton);
}
const bossRewardClient=!ownerPreview?createRemoteBattle({endpoint,fetcher:(url,options)=>{const body=JSON.parse(options.body);return fetch(url,{...options,body:JSON.stringify({...body,action:'boss',...(body.input.mode==='start'?{input:{mode:'start',bosses:bossRewardSelects.map(s=>s.value),selfCpu:bossRewardControl.value==='cpu'}}:{})})});},onState:s=>{inmaState=s;},onError:error}):null;
const pvp=createRemoteBattle({endpoint,onState:s=>{pvpState=s;},onReceipt:acceptGolden,onError:error});
const deckEditor=mountDeckEditor({cards,available,artNode,owned:()=>owned,trigger:$('deckEdit'),canEdit:()=>authenticated&&deckReady&&!working&&!cpuState?.match&&pvpState?.kind!=='waiting'&&pvpState?.kind!=='match',onSave:async ids=>{if(ownerPreview){try{if(!setupAccount||!setupStorage)return false;setupStorage.setItem(previewDeckKey(),JSON.stringify(ids));return true;}catch{return false;}}const r=await perform(()=>cpu.request('shop',{mode:'deck-save',deck:ids}));return !!r?.ok;}});
let spectatorState=null,lastWatchPoll=0,receiptView=null;
function closeReceipt(){document.getElementById('spectatorReceiptPanel')?.remove();}
function showReceiptError(message){
 closeReceipt();const panel=node('div',undefined,'br-receipt-panel');panel.id='spectatorReceiptPanel';panel.setAttribute('role','status');panel.append(node('span',message));const close=node('button','閉じる');close.id='closeSpectatorReceipt';close.onclick=activeMode==='prediction-intro'?()=>void perform(enterLiveWatch):closeReceipt;if(activeMode==='prediction-intro')close.textContent='観戦する';panel.append(close);$('game').append(panel);
}
function showReceipt(own,open=false,initial=null){
 closeReceipt();const panel=node('div',undefined,'br-receipt-panel');panel.id='spectatorReceiptPanel';panel.setAttribute('role','region');panel.setAttribute('aria-label','勝敗予想結果');
 panel.append(node('strong',open&&!own.accepted?'誰が勝つ？':receiptText(own)),node('span','残高 '+own.wallet.chips+' CHIP / '+own.wallet.expect+' EXPECT'));
 if(open&&!own.accepted){
  const max=Math.min(own.wallet.chips,own.wallet.chipAllowance),id=broadcastId;
  if(max>0&&id){
   if(!Array.isArray(initial)||initial.length<2||initial.length>6){panel.append(node('span','開始時の配置を確認できません。'));}else{
   panel.classList.add('br-prediction-panel');
   const form=node('form');form.id='spectatorPredictionForm';
   const board=node('div',undefined,'br-prediction-board');board.dataset.size=initial.length;board.setAttribute('role','group');board.setAttribute('aria-label','開始時の配置から勝つと思うプレイヤーを選択');
   let selected=null;const buttons=[];
   for(const [i,p] of initial.entries()){const [row,col]=seatPositions(initial.length)[i],button=node('button',undefined,'br-prediction-seat');button.type='button';button.dataset.seat=p.seat;button.style.gridRow=row;button.style.gridColumn=col;button.setAttribute('aria-pressed','false');const icon=node('img');icon.alt='';const code=/^(guest|king|attendant|guard|fighter|knight|scholar|general|officer|emperor|cannon|sword|shield)$/.test(p.icon)?p.icon:'guest';icon.src='https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-icons/'+code+'.webp';button.append(icon,node('span',p.name));button.onclick=()=>{selected=p.seat;for(const x of buttons)x.setAttribute('aria-pressed',String(x===button));submit.disabled=false;};buttons.push(button);board.append(button);}
   const amount=node('input');amount.type='number';amount.inputMode='numeric';amount.min='1';amount.max=String(max);amount.step='1';amount.value='1';amount.required=true;amount.setAttribute('aria-label','予想に使うCHIP');
   const submit=node('button','予想する');submit.type='submit';submit.disabled=true;form.append(board,node('span','開始時の配置から選んでね！','br-prediction-hint'),amount,node('span','CHIP（あと '+own.wallet.chipAllowance+' CHIP / 日）'),submit);
   form.onsubmit=e=>{e.preventDefault();if(working||broadcastId!==id||!selected)return;const n=Number(amount.value);if(!Number.isSafeInteger(n)||n<1||n>max)return;submit.disabled=true;void perform(async()=>{const result=await spectator.request('prediction',{mode:'stake',id,seat:selected,amount:n});if(broadcastId===id){if(result.ok){receiptView={id,receipt:result.body.receipt};if(activeMode==='prediction-intro'){await enterLiveWatch();}showReceipt(result.body.receipt);}else showReceiptError(result.error==='closed'?'予想の受付は終了しました。':'予想を受け付けられませんでした。予想確認から受付状況をご確認ください。');}return result;});};
   panel.append(form);}
  }else panel.append(node('span','使用できるCHIPがありません。'));
 }
 if(own.accepted)panel.append(node('span','返却 '+own.credit.chip+' CHIP / 獲得 '+own.credit.expect+' EXPECT'));
 const intro=activeMode==='prediction-intro';const close=node('button',intro?'予想せず観戦する':'閉じる');close.id='closeSpectatorReceipt';close.onclick=intro?()=>void perform(enterLiveWatch):closeReceipt;panel.append(close);$('game').append(panel);
}
const receiptText=r=>!r.accepted?'予想なし':({ACTIVE:'予想済',PENDING:'精算待ち',CORRECT:'的中',INCORRECT:'外れ',NO_CONTEST:'返金'}[r.outcome]??'予想確認')+' '+r.stake.amount+' CHIP';
async function readWatchReceipt(){
 const id=broadcastId;if(!id)return false;
 const r=await spectator.request('prediction',{mode:'read',id});
 if(broadcastId===id){if(r.ok){receiptView={id,receipt:r.body.receipt};showReceipt(r.body.receipt,false);}else showReceiptError(r.error==='broadcast_unavailable'?'この放送の予想結果はありません。':'予想結果を確認できませんでした。もう一度お試しください。');}
 return r;
}
const spectator=createRemoteBattle({endpoint,onState:s=>{spectatorState=s;},onError:error});
const initialBroadcast=ownerPreview?null:new URL(location.href).searchParams.get('broadcast');
let broadcastId=initialBroadcast&&/^[a-zA-Z0-9_-]{1,100}$/.test(initialBroadcast)?initialBroadcast:null;
const client=()=>activeMode==='spectate'?spectator:activeMode==='pvp'?pvp:inmaActive?(ownerPreview?inmaClient:bossRewardClient):cpu;
const current=()=>activeMode==='spectate'?spectatorState:activeMode==='pvp'?pvpState:inmaActive?inmaState:cpuState;
async function watchRequest(mode){
 lastWatchPoll=clock();
 const r=await spectator.request('spectate',{mode,id:broadcastId});
 if(!r.ok&&mode==='read'&&r.error==='broadcast_unavailable'&&activeMode==='spectate')return exitWatch();
 if(!r.ok)retryAt=Math.max(retryAt,clock()+1000);
 return r;
}
async function enterLiveWatch(){
 const r=await watchRequest('read');if(r.ok){closeReceipt();queuedChoice=null;showBattle('spectate');}else if(activeMode==='prediction-intro'){showReceiptError('放送を終了したか、通信できませんでした。');}return r;
}
async function beginWatch(){
 const id=broadcastId;
 const r=await spectator.request('prediction',{mode:'read',id});
 if(r.ok&&r.body.open&&r.body.predictionBoard){
  receiptView={id,receipt:r.body.receipt};spectatorState=null;activeMode='prediction-intro';menu=false;
  document.body.classList.add('in-battle');$('game').hidden=false;$('setup').hidden=true;$('guide').hidden=true;
  for(const el of ['ring','duel','choices','result','audience'])$(el).replaceChildren();
  $('run').textContent='ARENA 勝敗予想';$('clock').textContent='';$('status').textContent='';$('pause').textContent='戻る';view?.reset();viewKey='';
  showReceipt(r.body.receipt,true,r.body.predictionBoard);return r;
 }
 return enterLiveWatch();
}
async function exitWatch(){
 clearWatch();activeMode=null;view?.reset();viewKey='';queuedChoice=null;showMenu();
 const q=await pvp.read('pvp');
 if(q.ok&&q.body.kind==='match')showBattle('pvp');else if(q.ok)await cpu.read('cpu');
 return q;
}
function clearWatch(){
 broadcastId=null;receiptView=null;closeReceipt();const url=new URL(location.href);url.searchParams.delete('broadcast');history.replaceState(null,'',url);
}
function showBattle(mode){
 if(released)document.body.classList.toggle('br-beginner-trial',mode==='cpu');
 document.body.classList.toggle('br-pvp-perspective',mode==='pvp');
 activeMode=mode;menu=false;$('pause').textContent=mode==='spectate'?'観戦を終了':mode==='cpu'?'中断・保存':'メニューへ';document.body.classList.add('in-battle');$('game').hidden=false;$('setup').hidden=true;$('guide').hidden=true;window.scrollTo(0,0);render();
}
function showMenu(){document.body.classList.remove('br-pvp-perspective');if(released)document.body.classList.remove('br-beginner-trial');battleSe.stop();music.setScene('menu');music.setDialogue(false);
 menu=true;$('pause').textContent='メニュー';document.body.classList.remove('in-battle');$('game').hidden=true;$('setup').hidden=false;view?.reset();syncMenu();
}
let shownUnlockMatch=null;
function showBossRewardUnlock(){
 const dialog=node('dialog',undefined,'br-special-help-dialog');
 const title=node('h2','0コンティニュークリア\nおめでとう！');title.id='br-boss-reward-title';title.style.whiteSpace='pre-line';title.style.textAlign='center';
 dialog.setAttribute('aria-labelledby',title.id);
 const heading=node('h3','ボス三つ巴戦 解放！');
 const intro=node('p','5人のボスを自由に選んで戦えるようになったぞ！');
 const effect=node('p','ボスを自分で操作することも、CPU同士の戦いを観戦することもできる。');
 for(const el of [heading,intro,effect])el.style.textAlign='center';
 const ok=node('button','OK');ok.type='button';ok.onclick=()=>dialog.close();
 dialog.append(title,heading,intro,effect,ok);
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 document.body.append(dialog);dialog.showModal();
}
function showSpecialUnlocks(names,bossReward=false){
 const [name,...rest]=names,info=SPECIAL_INFO[name];
 if(!info){if(rest.length)showSpecialUnlocks(rest,bossReward);else if(bossReward)showBossRewardUnlock();return;}
 const dialog=node('dialog',undefined,'br-special-help-dialog');
 const title=node('h2',name+'解放！');title.id='br-special-unlocked-title';
 dialog.setAttribute('aria-labelledby',title.id);
 const heading=node('h3',info.title),intro=node('p',info.intro),condition=node('p',info.condition+info.effect),common=node('p',info.common);intro.className=condition.className=common.className='br-special-copy';
 const ok=node('button','OK');ok.type='button';ok.onclick=()=>dialog.close();
 dialog.append(title,heading,intro,condition,common,ok);
 dialog.addEventListener('close',()=>{dialog.remove();showSpecialUnlocks(rest,bossReward);},{once:true});
 document.body.append(dialog);dialog.showModal();
}
function showCardUnlock(s){
 const notice=s.last;
 const machines=notice?.unlockedMachines??[],pilots=notice?.unlocked??[],specials=(notice?.unlockedSpecials??[]).filter(name=>Object.hasOwn(SPECIAL_INFO,name));
 const bossReward=notice?.unlockedBossPlay===true;
 if(s.match.window||!notice?.won||notice.id!==s.matchId||shownUnlockMatch===notice.id||!(machines.length||pilots.length||specials.length||bossReward))return;
 shownUnlockMatch=notice.id;
 if(!machines.length&&!pilots.length){showSpecialUnlocks(specials,bossReward);return;}
 const dialog=node('dialog',undefined,'br-unlocked');
 const title=node('h2','解放！');
 title.id='br-unlocked-title';
 dialog.setAttribute('aria-labelledby',title.id);
 const images=node('div',undefined,'br-unlocked-cards');
 if(beginner||released){
  if(machines.length){const row=node('div',undefined,'br-unlocked-row');row.dataset.cardType='machine';for(const machine of machines)row.append(artNode({machine,form:1},'machine'));images.append(row);}
  if(pilots.length){const row=node('div',undefined,'br-unlocked-row');row.dataset.cardType='pilot';for(const pilot of pilots)row.append(artNode({pilot},'pilot'));images.append(row);}
 }else{
  for(const machine of machines)images.append(artNode({machine,form:1},'machine'));
  for(const pilot of pilots)images.append(artNode({pilot},'pilot'));
 }
 const ok=node('button','OK');ok.type='button';ok.onclick=()=>dialog.close();
 dialog.append(title,images,ok);
 dialog.addEventListener('close',()=>{dialog.remove();showSpecialUnlocks(specials,bossReward);},{once:true});
 document.body.append(dialog);dialog.showModal();
}
function render(){
 if(menu||activeMode==='prediction-intro'){syncOnlineWait();return;}const s=current();if(!s?.match)return;
 const allCpu=inmaActive&&(specialTrial||bossPlay)&&s.match.ring.every(id=>s.match.players[id].cpu===true);
 const key=activeMode+':'+(s.matchId??s.id)+':'+s.self+':'+allCpu;
 if(key!==viewKey){view?.reset();viewKey=key;for(const id of ['spectatorNice','spectatorReceipt'])$(id)?.remove();view=(s.match.rulesVersion===2?createDeckBattleView:createBattleView)({preserveChoiceIds:activeMode==='spectate'?['spectatorNice','spectatorReceipt']:[],playerId:allCpu?null:s.self,...(!allCpu&&(beginner||released)&&activeMode==='cpu'?{cpuPilotCards:cards.pilots}:{}),...(activeMode==='pvp'?{perspectiveColors:true}:{}),clock:()=>client().now(),artNode,assetVersion:()=>art.size,playerName:id=>allCpu?(id===s.self?'CPU3':id==='bot-1'?'CPU1':'CPU2'):current()?.profiles?.[id]?.name??((beginner||released)&&activeMode==='cpu'&&id===current()?.self?'名無しの騎士':'CPU'),playerIcon:id=>allCpu?'guest':current()?.profiles?.[id]?.icon??'guest',playerComment:id=>allCpu?'':current()?.profiles?.[id]?.comment??'',onChoose:enqueueChoice,onNext:nextMatch});}
 const r=activeMode==='cpu'?{size:s.match.ring.length,wins:s.run.wins,threePlayerOnly:ownerPreview||s.match.fastRules===true,...(s.challenge?{challenge:s.challenge,label:s.stage+'面 / 3人戦'}:{})}:{size:s.match.ring.length,wins:0,label:activeMode==='spectate'?'ARENA 観戦':'対人戦'};
 if(!s.match.window&&s.match.winner===s.self){const chips=activeMode==='cpu'&&s.last?.won&&s.last.id===s.matchId?(ownerPreview?s.last.previewChips:s.last.chips):activeMode==='pvp'&&s.finished?s.reward?.chips:undefined;if((s.match.rulesVersion===2||!guestMode)&&Number.isSafeInteger(chips)&&chips>0){r.rewardChips=chips;if(guestMode)r.rewardGuest=true;}}
 const phase=activeMode==='cpu'&&Number.isSafeInteger(s.stage)?(s.stage-1)%20+1:s.match.inmaId?7:0;
 const silent=(!!(s.match.inmaId||s.match.challengeStage)&&['opening','inma-dialogue','inma-warp','inma-vanish'].includes(s.match.window?.kind))|| (!!s.match.inmaId&&!s.match.window&&[s.self,s.match.inmaId].includes(s.match.winner))||!!s.challenge?.finished;
 const special=s.match.challengeStage?challengeOpeningTracks(s.match.challengeStage):phase>=7&&phase<=11?[SPECIAL_TRACKS[0]]:[];
 if(activeMode==='pvp'&&!special.length&&s.rankedMusic)special.push(...SPECIAL_TRACKS);
 if(silent)music.setDialogue(true);music.setScene(special.length?'boss':'battle',special.length?(s.matchId??s.id):null,special.length?special:undefined,s.rankedMusic&&activeMode==='pvp'?s.id:null);if(!silent)music.setDialogue(false);
 view.render(s.match,r);syncPause();syncOnlineWait();
 if(activeMode==='spectate'){
  let nice=$('spectatorNice');
  if(!nice){nice=node('button','NICE');nice.id='spectatorNice';nice.onclick=()=>void perform(()=>watchRequest('nice'));$('choices').append(nice);}
  const wait=Math.max(0,s.cooldownMs-Math.max(0,spectator.now()-s.serverNow));
  nice.textContent='NICE 残り'+s.niceRemaining+'回'+(s.nicePending?' / 通知待ち':wait>0?' / '+Math.ceil(wait/1000)+'秒':'');
  nice.disabled=working||s.finished||!s.niceRemaining||s.nicePending||wait>0||s.match.window?.kind==='social-notice';
  let receipt=$('spectatorReceipt');
  if(!receipt){receipt=node('button','予想確認');receipt.id='spectatorReceipt';receipt.onclick=()=>void perform(readWatchReceipt);$('choices').append(receipt);}
  const own=receiptView?.id===s.id?receiptView.receipt:null;
  receipt.textContent=own?.accepted?receiptText(own):'予想確認';
  receipt.disabled=working||!!(s.finished&&own&&!own.accepted);
  receipt.title=own?'CHIP '+own.wallet.chips+' / EXPECT '+own.wallet.expect+(own.accepted?' / 返却 '+own.credit.chip+' CHIP / 獲得 '+own.credit.expect+' EXPECT':''):'自分の勝敗予想を確認';
  // A queued notice's lock is server-owned; refresh only at a phase boundary.
  if(s.cooldownMs>0&&!s.match.window)nice.disabled=true;
 }
 if(activeMode==='cpu')showCardUnlock(s);
 $('game').dataset.noticeNetwork=String(retryAt>clock());if(retryAt>clock())$('clock').textContent='通信確認';

 if(Number.isSafeInteger(s.stage))$('run').textContent=inmaActive?(!ownerPreview?'ボス三つ巴戦':specialTrial?'必殺技3人対戦':'INMA戦 ｜ 試遊'):s.challenge?s.stage+'面 / 3人戦':s.stage+'面 / 3人戦 / '+Math.max(0,s.stage-1)+'連勝';
 if(activeMode==='cpu'&&pvpState?.kind==='waiting')$('run').textContent+=' / 募集中';
 if(s.last&&!s.match.window&&activeMode==='cpu'&&!allCpu)$('status').textContent=(s.last.won?'WIN！':'LOSE')+(s.last.won&&!ownerPreview&&!inmaActive?' ＋'+s.last.chips+' CHIP'+(guestMode?'（登録後に受取）':''):'');
 if(activeMode==='cpu'&&s.challenge&&survivalDefeated(s)&&!s.match.winner){$('status').textContent='LOSE ／ 敗北回数 '+(s.challenge.continues+1)+'回';if(!$('challengeContinue')){const button=node('button','コンティニュー');button.id='challengeContinue';button.onclick=()=>void nextMatch();$('choices').append(button);}$('challengeContinue').textContent='コンティニュー　LOSE×'+(s.challenge.continues+1);}
 if(activeMode==='cpu'&&s.challenge&&!s.match.window&&s.match.winner){const next=$('choices').querySelector('button');if(next)next.textContent=s.challenge.finished?'終了':s.challenge.awaitingContinue?'コンティニュー　LOSE×'+(s.challenge.continues+1):'次の対戦へ';if(s.challenge.awaitingContinue||s.challenge.finished)$('status').textContent=(s.challenge.finished?'全11面クリア':'LOSE')+' ／ 敗北回数 '+(s.challenge.continues+(s.challenge.awaitingContinue?1:0))+'回';}
 const lossMenu=activeMode==='cpu'&&s.challenge&&!s.challenge.finished&&cpuDefeated();
 if(lossMenu){
  const choices=$('choices'),next=$('challengeContinue')??choices.querySelector('button:not(#challengeEnd)');
  if(next){next.classList.add('br-challenge-continue');let end=$('challengeEnd');if(!end){end=node('button','終了');end.id='challengeEnd';end.type='button';end.onclick=()=>void endChallenge();}if(next.nextElementSibling!==end)next.after(end);end.disabled=working||pauseRequested;}
 }else{$('challengeEnd')?.remove();}
 if(inmaActive&&!s.match.window&&s.match.winner){let next=$('choices').querySelector('button');if(allCpu&&!next){next=node('button','メニューへ戻る');next.type='button';next.onclick=()=>void nextMatch();$('choices').append(next);}if(next)next.textContent='メニューへ戻る';}
 if(activeMode==='pvp'&&s.finished){$('status').textContent=s.match.winner===s.self?'WIN！ ＋'+(s.reward?.chips??0)+' CHIP'+(guestMode?'（登録後に受取）':''):'LOSE';const next=$('choices').querySelector('button');if(next)next.textContent='対戦を終了';}
 if(s.match.rulesVersion===2&&activeMode==='cpu'&&s.challenge&&(s.challenge.finished||s.challenge.awaitingContinue||lossMenu)){
  const banner=$('ring').querySelector('.br-victory-banner');if(banner){let detail=banner.querySelector('.br-final-detail');if(!detail){detail=node('small',undefined,'br-final-detail');banner.append(detail);}detail.textContent=(s.challenge.finished?'全11面クリア ／ ':'')+'敗北回数 '+(s.challenge.continues+(s.challenge.awaitingContinue?1:0))+'回';}else if(!s.match.window)$('game').dataset.noticeFocus='status';
 }
}
function survivalDefeated(s=current()){return !!(s?.match?.survivalRules&&s.match.eliminated?.includes(s.self)&&(!['special-revive','special-ko','god-eyes'].includes(s.match.window?.kind)&&(s.match.window?.kind!=='result'||s.match.window.before?.eliminated?.includes(s.self))));}
function cpuDefeated(){if(inmaActive)return false;const m=cpuState?.match;return activeMode==='cpu'&&(survivalDefeated(cpuState)||!!m?.winner&&!m.window&&m.winner!==cpuState.self);}
function syncPause(){const lost=cpuDefeated(),challenge=activeMode==='cpu'&&!!cpuState?.challenge,button=$('pause');button.disabled=pauseRequested||!!(challenge&&cpuState.stage===11&&cpuState.match?.winner===cpuState.self&&cpuState.match.window)||current()?.match?.window?.kind==='inma-vanish'||(current()?.match?.window?.kind==='inma-dialogue'&&current()?.match?.window?.showcase?.scene!=='intro');if(inmaActive){button.title=specialTrial?'必殺技3人対戦を終了してメニューへ戻る':'INMA戦を終了してメニューへ戻る';button.textContent=pauseRequested?'終了中…':'終了';return;}button.title=activeMode==='pvp'?'対人戦は継続したままメニューへ戻ります':challenge?'攻略を中断・保存':lost?'連勝を終了して編成へ戻る':'CPU連勝を中断・保存';if(pauseRequested)button.textContent=lost&&!challenge?'終了中…':'保存中…';else if(!menu)button.textContent=activeMode==='spectate'?'観戦を終了':activeMode==='prediction-intro'?'戻る':activeMode==='cpu'?(lost&&!challenge?'終了':'中断・保存'):survivalDefeated()?'終了':'メニューへ';}
function syncOnlineWait(){
 const visible=!menu&&activeMode==='cpu'&&!ownerPreview&&!inmaActive&&!!cpuState?.match&&!cpuDefeated();
 const ring=$('ring'),host=visible&&ring.dataset.size==='3'&&matchMedia('(orientation: portrait)').matches?ring:visible?$('game').querySelector('.topline'):$('game');
 if(onlineWait.parentElement!==host)host.append(onlineWait);
 const on=wantsMatching||pvpState?.kind==='waiting';
 if(!visible||!authenticated||pauseRequested)onlineWaitQueued=null;
 onlineWait.hidden=!visible;onlineWait.disabled=!visible||onlineWaitQueued!==null||onlineWaitInFlight||!authenticated||pauseRequested;
 onlineWait.setAttribute('aria-pressed',String(on));onlineWait.querySelector('strong').textContent=on?'ON':'OFF';
}
function syncMenu(){
 $('godEyesSetting').hidden=specialTrial||publicSpecials||!godEyesEnabled;
 if(!specialTrial&&specialSelect){specialSelect.closest('.br-special-help-row').hidden=!publicSpecials;specialSelect.disabled=working||!!cpuState?.match;if(cpuState?.special&&cpuState?.match)specialSelect.value=cpuState.special;$('specialHelp').disabled=!specialSelect.value;}
 godEyesToggle.disabled=working||!!cpuState?.challenge;
 godEyesToggle.checked=cpuState?.challenge?cpuState.challenge.godEyes===true:preferGodEyes;
 if(menu&&cpuState?.draft){applySetup(cpuState.draft);updateSetup();}
 const waiting=pvpState?.kind==='waiting',inPvp=pvpState?.kind==='match',inCpu=!!cpuState?.match,retrySetup=!!cpuState?.challenge&&!inCpu&&!cpuState.challenge.finished;
 const privateWaiting=waiting&&pvpState.lobby.privateMatch===true,waitingHost=$('passwordWaiting'),moveWaiting=privateWaiting&&waitingHost.hidden;
 waitingHost.hidden=!privateWaiting;
 if(privateWaiting&&$('lobby').parentElement!==waitingHost)waitingHost.append($('lobby'),$('leave'));
 else if(!privateWaiting&&$('lobby').parentElement===waitingHost)$('end').before($('leave'),$('lobby'));
 $('leave').hidden=!waiting;
 $('lobby').textContent=inPvp?'対人戦が成立しています':privateWaiting?'合言葉対戦　'+pvpState.lobby.count+'/'+pvpState.lobby.max+'人':waiting?'募集中 '+pvpState.lobby.count+'/'+pvpState.lobby.max+'人 ／ 3人揃うまで待っています':'';
 if(moveWaiting&&menu)waitingHost.scrollIntoView({block:'center'});
 syncPause();
 $('watchOwn').hidden=!inPvp||!pvpState?.broadcastId||pvpState.finished;$('watchOwn').disabled=!authenticated||working;
 $('start').hidden=inPvp;$('start').textContent=inCpu?'自動バトル再開！':retrySetup?cpuState.challenge.stage+'面から再挑戦！':'自動バトルスタート！';$('resume').hidden=!inPvp;$('end').hidden=(!inCpu&&!retrySetup)||inPvp;
 $('sharedRun').hidden=!inCpu&&!retrySetup&&!ownerPreview;$('sharedRun').textContent=cpuState?.challenge?(cpuState.challenge.finished?'全11面クリア':cpuState.challenge.stage+'面')+' / 敗北回数 '+(cpuState.challenge.continues+(cpuState.challenge.awaitingContinue?1:0))+'回':inCpu?'共通セーブ：'+cpuState.run.wins+'連勝 / '+cpuState.match.ring.length+'人戦'+(cpuState.match.rulesVersion===1?'。旧ルールの対戦終了後、次の連戦から新デッキを使用する。':''):'';
 for(const id of ['machine','pilot'])$(id).disabled=working||inCpu||waiting||inPvp;
 for(const input of document.querySelectorAll('#alloc input,#forms input,#defenseCount'))input.disabled=working||inCpu||waiting||inPvp;
 for(const id of ['start','leave','resume','end','buy'])$(id).disabled=!ready||!authenticated||working;
 $('start').disabled||=!deckReady&&!inCpu||!!(waiting&&pvpState.lobby.privateMatch);$('passwordMatch').hidden=ownerPreview||inPvp||waiting;$('passwordMatch').disabled=!ready||!authenticated||working||!deckReady;syncOnlineWait();if(ownerPreview&&!beginner&&!specialTrial)$('sharedRun').textContent=inCpu?'試遊記録：'+cpuState.run.wins+'連勝':'試遊専用。通常のCHIP・ランキングには反映されない。';if(specialTrial){if(!inCpu&&!retrySetup)$('sharedRun').textContent='試遊専用。通常のCHIP・ランキングには反映されない。';if(inCpu&&cpuState.special!==undefined)specialSelect.value=cpuState.special??'';specialSelect.disabled=working||inCpu;$('specialHelp').disabled=!specialSelect.value;for(const sel of [...allSelects,...bossSelects,selfControl])sel.disabled=working;}if(inmaButton)inmaButton.disabled=!ready||!authenticated||working||!deckReady;if(bossRewardButton){bossRewardButton.hidden=bossRewardSettings.hidden=!publicSpecials||!bossPlay;bossRewardButton.disabled=!ready||!authenticated||working||waiting||inPvp;for(const s of [...bossRewardSelects,bossRewardControl])s.disabled=working;}deckEditor.refresh();
}
function draft(){
 if(cpuState?.draft)return cpuState.draft;
 if(!deckReady)throw Error('デッキを読み込めなかった。再読み込みしよう。');
 const d={...currentSetup(),deck:deckEditor.value()};
 if(!Number.isInteger(d.defenseCount)||d.defenseCount<0||d.defenseCount>10)throw Error('防御配分は0〜10回の範囲で設定しよう。');
 if([d.counts,d.formCounts].some(a=>a.some(n=>!Number.isInteger(n)||n<0||n>9)||a.reduce((s,n)=>s+n,0)!==9))throw Error('各配分は0〜9回、合計9回になるように設定しよう。');
 const p=cards.pilots.find(x=>x.id===d.pilot);if(p.chipPrice&&!owned.includes(p.id))throw Error('このパイロットを使うには、先にCHIPで交換しよう。');return d;
}
async function perform(fn){
 if(working)return false;working=true;syncMenu();if(activeMode==='spectate'){for(const id of ['spectatorNice','spectatorReceipt'])if($(id))$(id).disabled=true;}
 try{const r=await fn();if(r?.ok)$('setupError').textContent='';return r;}
 finally{working=false;syncMenu();if(!broadcastId&&pvpState?.kind==='match'&&activeMode!=='pvp')showBattle('pvp');else render();}
}
async function refreshWallet(){
 const r=await cpu.request('shop',{mode:'read'});
 if(r.ok){authenticated=true;guestMode=r.body.guest===true;owned=r.body.owned;access=r.body.access??null;godEyesEnabled=r.body.godEyesEnabled===true;publicSpecials=!ownerPreview&&r.body.publicSpecials===true;bossPlay=publicSpecials&&r.body.bossPlay===true;if(publicSpecials&&specialSelect){const prev=specialSelect.value;unlockedSpecials=r.body.specials??['GodEyez'];specialSelect.replaceChildren(...unlockedSpecials.map(name=>{const opt=node('option',name);opt.value=name;return opt;}));specialSelect.value=unlockedSpecials.includes(prev)?prev:'GodEyez';}chips=r.body.chips;$('wallet').textContent=guestMode?'登録後に受取：'+(r.body.pendingChips??0)+' CHIP':(ownerPreview?'実残高（参照のみ） ':'')+chips+' CHIP';$('accountLink').hidden=!guestMode;const id=typeof r.body.self==='string'?r.body.self:null;if(id!==setupAccount){setupAccount=id;applySetup(loadSetup(setupStorage,setupStorageId(id),cards,owned));}
 if(access){
  if(!access.machines.includes($('machine').value))$('machine').value='士';
  if(!access.pilots.includes($('pilot').value))$('pilot').value='arts';
 }
 updateSetup();}
 return r;
}
async function refreshRanking(){
 if(ownerPreview)return;
 const r=await cpu.request('cpu',{mode:'ranking'});if(!r.ok)return;
 const rows=r.body.top??[];$('ranking').replaceChildren();if(r.body.challenge)$('ranking').previousElementSibling.textContent='記録ランキング';
 if(!rows.length)$('ranking').textContent=r.body.challenge?'まだクリア記録がありません':'まだ連勝記録がありません';
 const add=row=>{const line=node('div',undefined,'rank-row');line.append(node('span',row.rank+'位'));const img=node('img');img.alt='';if(/^(guest|king|attendant|guard|fighter|knight|scholar|general|officer|emperor|cannon|sword|shield)$/.test(row.icon))img.src='https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-icons/'+row.icon+'.webp';line.append(img,node('span',row.name),node('strong',r.body.challenge?'コンティニュー '+row.continues+'回':row.streak+'連勝'));$('ranking').append(line);};
 rows.slice(0,r.body.challenge?6:10).forEach(add);if(!r.body.challenge&&r.body.own&&!rows.some(x=>x.rank===r.body.own.rank))add(r.body.own);
}
function enqueueChoice(windowId,field,value){
 if(menu||activeMode==='spectate'||!current()?.match?.window)return;
 // At most two queued distinct choices; no automatic retry after a failed write.
 const key=activeMode+':'+windowId+':'+field;
 if(queuedChoice?.some(q=>q.key===key))return;
 (queuedChoice??=[]).push({key,mode:activeMode,windowId,field,value});
}
async function exitInma(){const r=await (ownerPreview?inmaClient:bossRewardClient).request('cpu',{mode:'end'});if(r.ok){inmaActive=false;queuedChoice=null;activeMode=null;showMenu();}return r;}
async function endChallenge(){
 if(working||pauseRequested||!cpuDefeated()||!cpuState?.challenge||!confirm('この攻略を終了しますか？ 次回は1面からになります。'))return;
 await perform(async()=>{
  if(pvpState?.kind==='waiting'){const left=await pvp.request('pvp',{mode:'leave'});if(!left.ok||left.body.kind==='match')return left;}
  const r=await cpu.request('cpu',{mode:'end'});if(r.ok){queuedChoice=null;wantsMatching=false;activeMode=null;await refreshWallet();await refreshRanking();showMenu();}return r;
 });
}
async function nextMatch(){
 if(working)return;
 if(inmaActive){await perform(exitInma);return;}
 if(activeMode==='pvp'){await perform(async()=>{const r=await pvp.ack();if(r.ok){activeMode=null;await cpu.request('cpu',{mode:'resume'});await refreshWallet();await refreshRanking();if(cpuState?.match)showBattle('cpu');else showMenu();}return r;});}
 else await perform(async()=>{if(cpuState?.challenge?.finished){const r=await cpu.request('cpu',{mode:'end'});if(r.ok){activeMode=null;await refreshWallet();await refreshRanking();showMenu();}return r;}if(cpuState?.challenge?.awaitingContinue||cpuState?.challenge&&survivalDefeated(cpuState)&&!cpuState.match.winner){if(pvpState?.kind==='waiting'){const left=await pvp.request('pvp',{mode:'leave'});if(!left.ok||left.body.kind==='match')return left;}const r=await cpu.request('cpu',{mode:'continue',matchId:cpuState.matchId});if(r.ok){queuedChoice=null;wantsMatching=false;await refreshWallet();showBattle('cpu');}return r;}const r=await cpu.next();if(r.ok){await refreshWallet();await refreshRanking();showBattle('cpu');}return r;});
}
const joinPvp=d=>pvp.request('pvp',{mode:'join',draft:d,...(publicSpecials?{special:cpuState?.match&&cpuState.special?cpuState.special:specialSelect.value}:{})});
const startCpu=d=>cpu.request('cpu',{mode:'start',draft:d,...(specialTrial?{special:specialSelect.value||null}:publicSpecials?{special:specialSelect.value}:godEyesEnabled&&preferGodEyes?{godEyes:true}:{})});
function enterCpu(withMatching){
 try{const d=draft();void perform(async()=>{
  // Resolve existing membership first, including a lobby that just launched.
  if(ownerPreview){const r=cpuState?.match?await cpu.request('cpu',{mode:'resume'}):await startCpu(d);if(r.ok)showBattle('cpu');return r;}
  const q=await pvp.read('pvp');if(!q.ok||q.body.kind==='match')return q;
  if(!withMatching&&q.body.kind==='waiting'){
   const left=await pvp.request('pvp',{mode:'leave'});if(!left.ok||left.body.kind==='match')return left;
  }
  const r=cpuState?.match?await cpu.request('cpu',{mode:'resume'}):await startCpu(d);
  if(!r.ok)return r;
  if(withMatching){const j=await joinPvp(d);if(!j.ok)return j;if(j.body.kind==='match')return j;}
  wantsMatching=withMatching;
  showBattle('cpu');return r;
 });}catch(e){if(/配分/.test(e.message))$('autoSettings').open=true;$('setupError').textContent=e.message;}
}
if(inmaButton)inmaButton.onclick=()=>{try{const d=draft();void perform(async()=>{const r=await inmaClient.start(d);if(r.ok){inmaActive=true;queuedChoice=null;wantsMatching=false;showBattle('cpu');}return r;});}catch(e){$('setupError').textContent=e.message;}};
if(bossRewardButton)bossRewardButton.onclick=()=>void perform(async()=>{const q=await pvp.read('pvp');if(!q.ok||q.body.kind==='match'||q.body.kind==='waiting')return q;const prior=await bossRewardClient.read('cpu');if(!prior.ok)return prior;const r=prior.body.match?prior:await bossRewardClient.start({});if(r.ok){inmaActive=true;queuedChoice=null;wantsMatching=false;showBattle('cpu');}return r;});
$('start').onclick=()=>enterCpu(false);
const passwordDialog=$('passwordDialog'),passwordInput=$('passwordInput');
$('passwordMatch').onclick=()=>{passwordInput.value='';passwordInput.setCustomValidity('');passwordDialog.showModal();};
passwordInput.addEventListener('input',()=>passwordInput.setCustomValidity(''));
$('passwordCancel').onclick=()=>passwordDialog.close();
$('passwordForm').onsubmit=e=>{
 e.preventDefault();if(working)return;
 const password=normalizePasswordCode(passwordInput.value);
 if(password===null){passwordInput.setCustomValidity('合言葉は1〜16文字で入力しよう。');passwordInput.reportValidity();return;}
 try{const d=draft();passwordDialog.close();
  void perform(async()=>{const r=await pvp.request('pvp',{mode:'join',draft:d,password,...(publicSpecials?{special:cpuState?.match&&cpuState.special?cpuState.special:specialSelect.value}:{})});if(r.ok){wantsMatching=false;lastQueuePoll=clock();}return r;});
 }catch(e){passwordDialog.close();$('setupError').textContent=e.message;}
};
function drainOnlineWait(){
 if(working||onlineWaitInFlight||onlineWaitQueued===null)return;
 if(menu||activeMode!=='cpu'||ownerPreview||inmaActive||pauseRequested||!authenticated||!cpuState?.draft||cpuDefeated()){onlineWaitQueued=null;syncOnlineWait();return;}
 const requested=onlineWaitQueued;onlineWaitQueued=null;onlineWaitInFlight=true;
 void perform(async()=>{
  const on=wantsMatching||pvpState?.kind==='waiting';
  if(requested===on)return;
  const r=requested?await joinPvp(cpuState.draft):await pvp.request('pvp',{mode:'leave'});
  if(r.ok){wantsMatching=requested&&r.body.kind!=='idle';lastQueuePoll=clock();}
  return r;
 }).finally(()=>{onlineWaitInFlight=false;syncOnlineWait();});
}
onlineWait.onclick=()=>{
 if(menu||activeMode!=='cpu'||ownerPreview||inmaActive||pauseRequested||!authenticated||!cpuState?.draft||cpuDefeated()||onlineWaitQueued!==null||onlineWaitInFlight)return;
 // Preserve a tap during a CPU or matchmaking read; never overlap writes.
 onlineWaitQueued=!(wantsMatching||pvpState?.kind==='waiting');
 syncOnlineWait();drainOnlineWait();
};
$('leave').onclick=()=>void perform(async()=>{const r=await pvp.request('pvp',{mode:'leave'});if(r.ok)wantsMatching=false;return r;});
function drainPause(){
 if(!pauseRequested||working)return;
 const w=current()?.match?.window;if(w?.kind==='inma-vanish'||w?.kind==='inma-dialogue'&&w.showcase?.scene!=='intro'){pauseRequested=false;syncPause();return;}
 if(inmaActive){void perform(async()=>{try{return await exitInma();}finally{pauseRequested=false;}});return;}
 if(['spectate','prediction-intro'].includes(activeMode)&&!menu){void perform(async()=>{try{return await exitWatch();}finally{pauseRequested=false;}});return;}
 if(activeMode==='pvp'&&!menu&&survivalDefeated(pvpState)){void perform(async()=>{try{const r=await pvp.request('pvp',{mode:'ack',matchId:pvpState.id});if(r.ok){queuedChoice=null;wantsMatching=false;activeMode=null;await cpu.request('cpu',{mode:'resume'});await refreshWallet();showMenu();}return r;}finally{pauseRequested=false;}});return;}
 if(activeMode==='pvp'&&!menu&&pvpState?.goldenTracking&&!pvpState.finished){void perform(async()=>{try{const r=await pvp.request('pvp',{mode:'depart',matchId:pvpState.id});if(r.ok){queuedChoice=null;showMenu();}return r;}finally{pauseRequested=false;}});return;}
 if(menu||activeMode==='pvp'){pauseRequested=false;queuedChoice=null;showMenu();return;}
 void perform(async()=>{
  try{
   if(cpuDefeated()&&!cpuState?.challenge){
    if(pvpState?.kind==='waiting'){const left=await pvp.request('pvp',{mode:'leave'});if(!left.ok||left.body.kind==='match')return left;}
    const ended=await cpu.request('cpu',{mode:'end'});if(!ended.ok)return ended;
    queuedChoice=null;wantsMatching=false;activeMode=null;await refreshWallet();showMenu();return ended;
   }
   const r=await cpu.request('cpu',{mode:'pause'});if(!r.ok)return r;
   if(pvpState?.kind==='waiting'){const left=await pvp.request('pvp',{mode:'leave'});if(!left.ok||left.body.kind==='match')return left;}
   queuedChoice=null;wantsMatching=false;await refreshWallet();showMenu();return r;
  }finally{pauseRequested=false;}
 });
}
$('pause').onclick=()=>{
 if(menu)return;
 pauseRequested=true;syncMenu();drainPause();
};
$('watchOwn').onclick=()=>void perform(async()=>{
 const id=pvpState?.broadcastId;if(!id)return false;
 broadcastId=id;const url=new URL(location.href);url.searchParams.set('broadcast',id);history.replaceState(null,'',url);
 const r=await beginWatch();if(!r.ok)clearWatch();return r;
});
$('resume').onclick=()=>void perform(async()=>{const r=await pvp.read('pvp');if(r.ok&&r.body.match)showBattle('pvp');return r;});
$('end').onclick=()=>{if(confirm(cpuState?.challenge?'この攻略を終了しますか？':'この連勝を終了しますか？'))void perform(()=>cpu.request('cpu',{mode:'end'}));};

if(ownerPreview){
 document.querySelector('header small').textContent=specialTrial?'本人限定試遊':beginner?'初心者試遊モード':'新バトルロイヤル ｜ 本人限定試遊';if(specialTrial){document.title='限定試遊ファンブルズ';document.querySelector('header h1').textContent='限定試遊ファンブルズ';}
 if(beginner){$('openGuide').hidden=true;$('wallet').hidden=true;}
 $('ranking').previousElementSibling.hidden=true;$('ranking').hidden=true;
 $('openGuide').hidden=beginner||specialTrial;document.querySelector('a[href="./deck-rules.html"]').hidden=false;
 $('openShop').hidden=!specialTrial;if(!specialTrial)$('autoSettings').open=true;onlineWait.hidden=true;
}
syncMenu();
await perform(async()=>{
 const r=await refreshWallet();if(!r.ok)return r;
 const savedDeck=await cpu.request('shop',{mode:'deck-read'});if(savedDeck.ok){try{deckEditor.replace(savedDeck.body.deck);deckReady=true;if(ownerPreview){try{const local=JSON.parse(setupStorage?.getItem(previewDeckKey())??'null');if(local&&(!beginner||local.every(id=>access?.pilots.includes(id))))deckEditor.replace(local);}catch{}}}catch{deckReady=false;}}
 if(ownerPreview){await cpu.read('cpu');ready=true;return r;}
 if(broadcastId){const watch=await beginWatch();if(watch.ok){ready=true;return watch;}clearWatch();}
 await refreshRanking();await pvp.read('pvp');if(pvpState?.kind!=='match')await cpu.read('cpu');ready=true;return r;
});
// Deadline-driven reads rather than frame-rate network polling. Selection writes
// take priority; the UI clock and animations run locally from server time.
setInterval(()=>{
 flushGolden();render();if(!ready||!authenticated||working||document.hidden||clock()<retryAt)return;
 if(pauseRequested){drainPause();return;}
 if(onlineWaitQueued!==null){drainOnlineWait();return;}
 if(queuedChoice?.length){const q=queuedChoice.shift();if(!menu&&q.mode===activeMode)void perform(()=>client().choose(q.windowId,q.field,q.value));return;}
 const s=current(),w=s?.match?.window;
 if(!menu&&activeMode==='prediction-intro')return;
 if(!menu&&activeMode==='spectate'){
  if(w&&spectator.now()>=w.deadline+100&&clock()-lastWatchPoll>=500)void perform(()=>watchRequest('read'));
  return;
 }
 // Check ONLINE before a CPU deadline: matchmaking freezes the saved CPU window.
 if(!menu&&activeMode==='cpu'&&wantsMatching&&clock()-lastQueuePoll>=2500){lastQueuePoll=clock();void perform(async()=>{const r=await pvp.read('pvp');if(r.ok&&r.body.kind==='idle'&&cpuState?.draft)return joinPvp(cpuState.draft);return r;});return;}
 if(!menu&&activeMode==='cpu'&&wantsMatching&&cpuState?.suspended)return;
 if(!menu&&w&&client().now()>=w.deadline+30){void perform(()=>client().read(activeMode));return;}
 if(menu&&pvpState?.kind==='waiting'&&pvpState.lobby?.privateMatch&&clock()-lastQueuePoll>=2500){lastQueuePoll=clock();void perform(()=>pvp.read('pvp'));return;}
 if(menu&&pvpState?.kind==='match'&&pvpState.match?.window&&pvp.now()>=pvpState.match.window.deadline+30)void perform(()=>pvp.read('pvp'));
},100);
