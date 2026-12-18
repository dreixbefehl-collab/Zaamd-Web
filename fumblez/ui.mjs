import {normalizeDraft} from './arena-entry.mjs?v=20261218-r68';
import {createBattleSe,frameSounds} from './se.mjs?v=20261218-r68';
import {createBattleBgm,readMenuMusic,SHARED_BGM_KEY} from './bgm.mjs?v=20261218-r68';
import {ALL_MACHINES as MACHINES,KNIGHT_ATTACK,PILOTS,ALL_PILOTS,LOCKED_PILOTS,pilotIdentity,simulate,cardLimit,validCardCounts,machineStats,attackFloors,normalizeCustomization,customizationBudget,migrateCustomization,migrateStoredTeam,CUSTOM_ATTACK_CAP,customizationDfCap,customizationHpAllowed,PATCHES,PATCH_LIMIT,PATCH_PRICE,PATCH_FREE,validatePatches,patchIds,normalizeFormOrder,normalizeKnightPriority,normalizeZarTarget} from './engine.mjs?v=20261218-r68';
import {PIPS,ALL_PILOT_PAGES as PILOT_PAGES,ALL_MACHINE_PAGES as MACHINE_PAGES,frames,openingFrames,initialPlayback,applyFrame,displayedDamage,displayedSpeed,PRESENTATION_VERSION,FIXED_EFFECT_MS,HP_READOUT_MS,arenaFrameDelay} from './playback.mjs?v=20261218-r68';
import {MACHINE_NAMES,PILOT_NAMES,ALL_MACHINE_NAMES as M,ALL_PILOT_NAMES as P,ALL_PILOT_EFFECTS as A,catalog,cardImage,ruleSections,patchSummary,diceGuideResult,specialGuideLesson} from './reference.mjs?v=20261218-r68';
const $=id=>document.getElementById(id);
// Isolated development preview; production and server-ranked modes remain v1 until migration.
const expansionEnabled=document.body.dataset.fumblezExpansion==='1'&&document.body.dataset.arenaWatch!=='1';
const expansionPreview=expansionEnabled&&document.body.dataset.arenaEntry!=='1';
const customizationEnabled=expansionEnabled&&document.body.dataset.fumblezCustomization==='1';
const patchesEnabled=customizationEnabled&&document.body.dataset.fumblezPatches==='1';
const cpuCustomizationEnabled=patchesEnabled&&['1','2','3','4','5','6','7','8','9','10','11','12','13','14','15','16','17','18','19','20','21'].includes(document.body.dataset.fumblezCpuCustomization);
const previewRules=expansionEnabled?(cpuCustomizationEnabled?(document.body.dataset.fumblezCpuCustomization==='21'?26:document.body.dataset.fumblezCpuCustomization==='20'?25:document.body.dataset.fumblezCpuCustomization==='19'?24:document.body.dataset.fumblezCpuCustomization==='18'?23:document.body.dataset.fumblezCpuCustomization==='17'?22:document.body.dataset.fumblezCpuCustomization==='16'?21:document.body.dataset.fumblezCpuCustomization==='15'?20:document.body.dataset.fumblezCpuCustomization==='14'?19:document.body.dataset.fumblezCpuCustomization==='13'?18:document.body.dataset.fumblezCpuCustomization==='12'?17:document.body.dataset.fumblezCpuCustomization==='11'?16:document.body.dataset.fumblezCpuCustomization==='10'?15:document.body.dataset.fumblezCpuCustomization==='9'?14:document.body.dataset.fumblezCpuCustomization==='8'?13:document.body.dataset.fumblezCpuCustomization==='7'?12:document.body.dataset.fumblezCpuCustomization==='6'?11:document.body.dataset.fumblezCpuCustomization==='5'?10:document.body.dataset.fumblezCpuCustomization==='4'?9:document.body.dataset.fumblezCpuCustomization==='3'?8:document.body.dataset.fumblezCpuCustomization==='2'?7:6):patchesEnabled?5:customizationEnabled?4:document.body.dataset.fumblezRoyalPairs==='1'||expansionPreview?3:2):1;
const manualCpuSetup=previewRules>=9;
if(expansionEnabled)$('menuCards').querySelector('span').textContent='全47枚の原本カード画像';
let cardWallet=null,shopBusy=false,shopMessage='';
import {allowedCpuPilots} from './card-access.mjs?v=20261218-r68';
const availableCpuPilots=()=>allowedCpuPilots({ownedFumblezCards:cardWallet?.owned??[]},previewRules);
const availablePilots=()=>ALL_PILOTS.filter(id=>!LOCKED_PILOTS.includes(id)||cardWallet?.owned.includes(id));
const freePractice=()=>editorRules()>=13&&editing!=='arena';
const patchCount=id=>freePractice()?PATCH_LIMIT:cardWallet?.patches?.[id]??0;
const currentCatalog=()=>catalog({rulesVersion:previewRules});
const editorRules=()=>editing==='streak'&&streakState?.team?(streakState.rulesVersion??1):previewRules;
const playerDraft=team=>normalizeDraft(previewRules>=13?migrateStoredTeam(team,previewRules):team,{rulesVersion:previewRules,allowedPilots:expansionEnabled?availablePilots():null,patchInventory:patchesEnabled?(cardWallet?.patches??{}):null});
document.documentElement.dataset.fumblezUi='20261218-r68';
const editorRuleHint=$('editorRuleHint')??document.querySelector('#editor > p');
if(editorRuleHint&&previewRules>=24)editorRuleHint.textContent='こだわる項目だけ設定。未指定はランダム。士・衛は各3機、騎・王・帝は各3機、その他の機体・パイロットは各1枚まで（同名の色違いを含む）。';
else if(editorRuleHint&&previewRules>=3)editorRuleHint.textContent='こだわる項目だけ設定。未指定はランダム。士・衛は各3機、騎・王・帝は各2機、その他の機体・パイロットは各1枚まで（同名の色違いを含む）。';
else if(editorRuleHint&&previewRules>=2)editorRuleHint.textContent='こだわる項目だけ設定。未指定はランダム。士・衛は各3機、騎・王・帝のうち1種類だけ2機まで、その他の機体・パイロットは各1枚まで（同名の色違いを含む）。';
let localBgmStore=null,sessionBgmStore=null;try{localBgmStore=window.localStorage;}catch{}try{sessionBgmStore=window.sessionStorage;}catch{}
const bgm=createBattleBgm($('battleBgm'),title=>{$('bgmToggle').title=title||'BGM ON/OFF';},Math.random,localBgmStore);
 let menuMusic=readMenuMusic(localBgmStore,sessionBgmStore),menuPosition=menuMusic.position,bgmEnabled=menuMusic.enabled;
function playMenuMusic(){bgm.startMenu(menuMusic,menuPosition);}
function syncBgm(){bgm.setEnabled(bgmEnabled);$('bgmToggle').textContent=bgmEnabled?'BGM ON':'BGM OFF';$('bgmToggle').setAttribute('aria-pressed',String(bgmEnabled));}
$('bgmToggle').onclick=()=>{bgmEnabled=!bgmEnabled;for(const store of [localBgmStore,sessionBgmStore])try{store.setItem(SHARED_BGM_KEY,bgmEnabled?'on':'off');break;}catch{}try{localBgmStore.setItem('fumblez.bgm',bgmEnabled?'on':'off');}catch{}syncBgm();};
syncBgm();
const speedSelect=$('speed'),speedKey='fumblez.playback.speed.v2';
const speedOptions=[['1','0.25×'],['2','0.5×'],['4','1×'],['8','2×']];
for(const [value,label] of speedOptions){const option=[...speedSelect.options].find(o=>o.value===value);if(option)option.textContent=label;}
let preferredSpeed='4';try{const stored=localStorage.getItem(speedKey);if(speedOptions.some(([value])=>value===stored))preferredSpeed=stored;}catch{}
speedSelect.value=preferredSpeed;
speedSelect.addEventListener('change',()=>{if(!battleGuide&&speedOptions.some(([value])=>value===speedSelect.value)){preferredSpeed=speedSelect.value;try{localStorage.setItem(speedKey,preferredSpeed);}catch{}}});
let watchPlaybackSpeed=1,watchPresentationVersion=1;
const battleSpeed=()=>document.body.classList.contains('spectating')?watchPlaybackSpeed:Number(speedSelect.value)||4;
const se=createBattleSe();
let audioPageHidden=false;
function syncForegroundAudio(){const foreground=!document.hidden&&!audioPageHidden;bgm.setForeground(foreground);se.setForeground(foreground);}
document.addEventListener('visibilitychange',syncForegroundAudio);
window.addEventListener('pagehide',()=>{audioPageHidden=true;syncForegroundAudio();});
window.addEventListener('pageshow',()=>{audioPageHidden=false;syncForegroundAudio();});
syncForegroundAudio();
let seEnabled=true,previousFrame=null;
try{seEnabled=localStorage.getItem('fumblez.se')!=='off';}catch{}
function syncSe(){se.setEnabled(seEnabled);$('seToggle').textContent=seEnabled?'SE ON':'SE OFF';$('seToggle').setAttribute('aria-pressed',String(seEnabled));}
$('seToggle').onclick=()=>{seEnabled=!seEnabled;try{localStorage.setItem('fumblez.se',seEnabled?'on':'off');}catch{}syncSe();if(seEnabled)se.unlock('settle');};
syncSe();
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
// WIN STREAK result only; ordinary CPU practice has no personal record.
const resultRecord=el('small','cpu-result-record');resultRecord.id='cpuResultRecord';resultRecord.hidden=true;$('survivors').after(resultRecord);
const blank=()=>Array.from({length:4},()=>({}));
const key=previewRules>=13?'fumblez.cpu.drafts.v13':expansionPreview?'fumblez.cpu.drafts.preview.v2':'fumblez.cpu.drafts.v1';
let drafts={black:blank(),white:blank(),arena:blank(),streak:blank()},editing='white';
let partyGuide=null;
try{const saved=JSON.parse(localStorage.getItem(key)??(previewRules>=13?localStorage.getItem(expansionPreview?'fumblez.cpu.drafts.preview.v2':'fumblez.cpu.drafts.v1'):null));if(['black','white'].every(s=>Array.isArray(saved?.[s])&&saved[s].length===4&&saved[s].every(x=>x&&typeof x==='object'&&!Array.isArray(x))))drafts={black:previewRules>=13?migrateStoredTeam(saved.black,previewRules):saved.black,white:previewRules>=13?migrateStoredTeam(saved.white,previewRules):saved.white,arena:blank(),streak:blank()};}catch{}
// Last explicitly configured valid allocation per machine. Share player
// presets across CPU/ARENA/streak editors, but keep the CPU opponent separate.
const diceMemoryKey='fumblez.machine-dice-memory.v1';
const diceMemory={player:Object.create(null),cpu:Object.create(null)};
const validRemembered=v=>v===null||Array.isArray(v)&&v.length===3&&v.every(n=>Number.isInteger(n)&&n>=0&&n<=10)&&v.reduce((a,b)=>a+b,0)===10;
const validRememberedField=(field,v)=>{if(field!=='formOrder')return validRemembered(v);if(v===null)return true;try{normalizeFormOrder(v);return Array.isArray(v);}catch{return false;}};
const memorySide=side=>side==='black'?'cpu':'player';
try{
 const saved=JSON.parse(localStorage.getItem(diceMemoryKey));
 for(const side of ['player','cpu'])for(const [machine,entry] of Object.entries(saved?.[side]??{})){
  if(!Object.hasOwn(MACHINES,machine)||!entry||typeof entry!=='object')continue;
  const record={};
  for(const name of machine==='knight'?['forms','form0','form1','form2','formOrder']:['dice'])if(Object.hasOwn(entry,name)&&validRememberedField(name,entry[name]))record[name]=structuredClone(entry[name]);
  if(Object.keys(record).length)diceMemory[side][machine]=record;
 }
}catch{}
function writeDiceMemory(){try{localStorage.setItem(diceMemoryKey,JSON.stringify(diceMemory));}catch{}}
function rememberDice(side,slot,field,value,{onlyMissing=false}={}){
 if(side==='guide')return;
 if(!Object.hasOwn(MACHINES,slot.machine)||!validRememberedField(field,value))return;
 if(!(slot.machine==='knight'?['forms','form0','form1','form2','formOrder']:['dice']).includes(field))return;
 const table=diceMemory[memorySide(side)],record=table[slot.machine]??(table[slot.machine]={});
 if(onlyMissing&&Object.hasOwn(record,field))return;
 record[field]=structuredClone(value);writeDiceMemory();
}
function seedDiceMemory(side,team){
 // Migration only: never overwrite a more recently edited preset with a
 // previously saved, imported or in-progress challenge lineup.
 for(const slot of team){
  if(slot.machine==='knight'){
   if(slot.forms!=null)rememberDice(side,slot,'forms',slot.forms,{onlyMissing:true});
   if(slot.formOrder!=null)rememberDice(side,slot,'formOrder',slot.formOrder,{onlyMissing:true});
   for(let j=0;j<3;j++)if(slot.formDice?.[j]!=null)rememberDice(side,slot,'form'+j,slot.formDice[j],{onlyMissing:true});
  }else if(slot.dice!=null)rememberDice(side,slot,'dice',slot.dice,{onlyMissing:true});
 }
}
seedDiceMemory('white',drafts.white);seedDiceMemory('black',drafts.black);
// Store confirmed player-only customizations independently from the active
// lineup. A null preset is an intentional reset, not a missing preset.
const customMemoryKey=previewRules>=13?'fumblez.machine-custom-memory.v13':'fumblez.machine-custom-memory.v1';
const cpuCustomMemoryKey=previewRules>=13?'fumblez.cpu-custom-memory.v13':'fumblez.cpu-custom-memory.v1';
const readCustom=(machine,value)=>previewRules>=13?migrateCustomization(machine,value,previewRules):normalizeCustomization(machine,value);
const customMemory=Object.create(null),cpuCustomMemory=Object.create(null);
try{for(const [machine,value] of Object.entries(JSON.parse(localStorage.getItem(cpuCustomMemoryKey)??localStorage.getItem('fumblez.cpu-custom-memory.v1'))??{})){if(Object.hasOwn(MACHINES,machine))try{cpuCustomMemory[machine]=readCustom(machine,value);}catch{}}}catch{}
try{
 const saved=JSON.parse(localStorage.getItem(customMemoryKey)??localStorage.getItem('fumblez.machine-custom-memory.v1'));
 if(saved&&typeof saved==='object'&&!Array.isArray(saved))for(const [machine,value] of Object.entries(saved)){
  if(!Object.hasOwn(MACHINES,machine))continue;
  try{customMemory[machine]=readCustom(machine,value);}catch{}
 }
}catch{}
function rememberCustomization(side,machine,value,{onlyMissing=false}={}){
 if(side==='guide')return;
 const table=side==='black'?cpuCustomMemory:customMemory;
 if(side==='black'&&!manualCpuSetup||!Object.hasOwn(MACHINES,machine)||onlyMissing&&Object.hasOwn(table,machine))return;
 try{
  table[machine]=readCustom(machine,value);
  localStorage.setItem(side==='black'?cpuCustomMemoryKey:customMemoryKey,JSON.stringify(table));
 }catch{}
}
function seedCustomMemory(side,team){
 if(!customizationEnabled||side==='black'&&!manualCpuSetup)return;
 for(const slot of team)if(slot.customization!=null||side==='black'&&Object.hasOwn(slot,'customization'))rememberCustomization(side,slot.machine,slot.customization,{onlyMissing:true});
}
seedCustomMemory('white',drafts.white);seedCustomMemory('black',drafts.black);
function changeMachine(side,slot,id){
 if((slot.machine??'')===id)return;
 // Remembered settings are machine-specific, not position-specific.
 delete slot.customization;delete slot.patch;delete slot.dice;delete slot.forms;delete slot.formDice;delete slot.formOrder;delete slot.zarTarget;
 if(!id){delete slot.machine;return;}
 slot.machine=id;
 if(customizationEnabled&&side!=='black'&&customMemory[id])slot.customization=structuredClone(customMemory[id]);
 if(side==='black'&&manualCpuSetup&&Object.hasOwn(cpuCustomMemory,id))slot.customization=structuredClone(cpuCustomMemory[id]);
 const preset=diceMemory[memorySide(side)][id];
 if(!preset)return;
 if(id==='knight'){
  if(Object.hasOwn(preset,'forms'))slot.forms=structuredClone(preset.forms);
  if(editorRules()>=17&&Object.hasOwn(preset,'formOrder')){if(preset.formOrder==null)delete slot.formOrder;else slot.formOrder=structuredClone(preset.formOrder);delete slot.forms;}
  if([0,1,2].some(j=>Object.hasOwn(preset,'form'+j)))slot.formDice=[0,1,2].map(j=>structuredClone(preset['form'+j]??null));
 }else if(Object.hasOwn(preset,'dice'))slot.dice=structuredClone(preset.dice);
}
const cleanCpuDraft=()=>{for(const slot of drafts.black){if(!manualCpuSetup||!slot.machine){delete slot.customization;delete slot.patch;}else{if(slot.customization!=null)try{normalizeCustomization(slot.machine,slot.customization,previewRules);}catch{delete slot.customization;}if(slot.patch!=null&&!Object.hasOwn(PATCHES,slot.patch))delete slot.patch;}}if(!expansionEnabled)return;const allowed=availableCpuPilots();for(const slot of drafts.black)if(slot.pilot&&!allowed.includes(slot.pilot))delete slot.pilot;};
const save=()=>{if(editing==='guide')return;if(editorRules()>=18)for(const s of drafts[editing])delete s.target;if(editorRules()>=17)for(const s of drafts[editing])if(s.patch!=='zar')delete s.zarTarget;if(editing==='streak'){try{localStorage.setItem('fumblez.streak.draft.v1',JSON.stringify(drafts.streak));}catch{}refreshEntryPanel();return;}if(editing==='arena')queueAutosave();else try{localStorage.setItem(key,JSON.stringify({black:drafts.black,white:drafts.white}));}catch{}refreshEntryPanel();};
const setError=s=>{$('error').textContent=s;};
function select(items,current,callback){
 const n=el('select');for(const [value,label,disabled] of items){const o=el('option',null,label);o.value=value;o.disabled=!!disabled;n.append(o);}
 n.value=current??'';n.addEventListener('change',()=>callback(n.value));return n;
}
function field(name,node){const l=el('label',null,name);l.append(node);return l;}
function formOrderEditor(slot,write){
 if(editorRules()>=21){
  const wrap=el('div','alloc');let order=normalizeKnightPriority(slot.formOrder,slot.forms);
  wrap.append(field('騎：優先形態',select([['2','弐式優先'],['3','参式優先']],String(order[0]),v=>{slot.formOrder=normalizeKnightPriority([Number(v),1]);delete slot.forms;write();})));
  wrap.append(el('small','custom-attack',editorRules()>=22?'実効SPが相手より高い時は弐式・参式を交互に使用。相手以下なら壱式。':'相手よりSPが高い時は弐式・参式を交互に使用。相手以下なら壱式。'));return wrap;
 }
 const names=['壱式','弐式','参式'],orders=[[1],[1,2],[2,1],[1,3],[3,1],[1,2,3],[1,3,2],[2,1,3],[2,3,1],[3,1,2],[3,2,1]];
 const wrap=el('div','alloc');let current=null;try{current=slot.formOrder??(slot.forms?normalizeFormOrder(null,slot.forms):null);}catch{}
 wrap.append(field('騎：変形順',select([['','RANDOM'],...orders.map(o=>[o.join(','),o.map(f=>names[f-1]).join(' → ')+([2,3].some(f=>!o.includes(f))?' ／ '+[2,3].filter(f=>!o.includes(f)).map(f=>names[f-1]+' 0').join(' '):'')])],current?.join(','),v=>{if(v)slot.formOrder=v.split(',').map(Number);else delete slot.formOrder;delete slot.forms;write();})));
 wrap.append(el('small','custom-attack','弐式・参式は各1交戦のみ。0は不使用。指定順の終了後は壱式。'));return wrap;
}
function allocationEditor(title,value,write,labels=['1個','2個','3個']){
 const wrap=el('div','alloc'),head=el('div','alloc-head'),toggle=el('input');toggle.type='checkbox';toggle.checked=Array.isArray(value);toggle.setAttribute('aria-label',title+'を固定');
 head.append(el('span',null,title),el('span',null,'固定'),toggle);wrap.append(head);
 const box=el('div','alloc-counts'),out=el('output');wrap.append(box);
 let vals=Array.isArray(value)?value.slice():[3,3,4];
 const inputs=labels.map((label,i)=>{
  const n=el('input');n.type='number';n.min='0';n.max='10';n.step='1';n.value=String(vals[i]);n.setAttribute('aria-label',title+' '+label);
  n.addEventListener('input',()=>{vals[i]=n.value===''?NaN:Number(n.value);update();});box.append(field(label,n));return n;
 });
 box.append(out);
 function update(){const valid=vals.every(n=>Number.isInteger(n)&&n>=0&&n<=10)&&vals.reduce((a,b)=>a+b,0)===10;out.textContent='合計 '+vals.reduce((a,b)=>a+b,0)+' / 10';out.classList.toggle('invalid',!valid);box.hidden=!toggle.checked;write(toggle.checked?vals.slice():null);}
 toggle.addEventListener('change',update);box.hidden=!toggle.checked;out.textContent='合計 '+vals.reduce((a,b)=>a+b,0)+' / 10';
 return wrap;
}
const permutations=[];
function perm(prefix,rest){if(!rest.length){permutations.push(prefix);return;}for(const n of rest)perm([...prefix,n],rest.filter(x=>x!==n));}
perm([],[0,1,2,3]);
const pickerModeKey='fumblez.picker-mode.v1';
let pickerMode='cards',pickerContext=null,pickerChoice=null,pickerScroll=0;
try{if(localStorage.getItem(pickerModeKey)==='simple')pickerMode='simple';}catch{}
// Maintain compatibility with the previous Worker HTML during asset rollout.
if(!$('cardPickerMode'))$('slots').insertAdjacentHTML('beforebegin',"<div class=\"picker-mode\" role=\"group\" aria-label=\"編成の表示方式\"><span>選択方式</span><button id=\"cardPickerMode\" type=\"button\" aria-pressed=\"true\">カード表示</button><button id=\"simplePickerMode\" type=\"button\" aria-pressed=\"false\">簡易表示</button></div>\n");
if(!$('teamPicker'))$('cardDetail').insertAdjacentHTML('beforebegin',"<dialog id=\"teamPicker\" aria-labelledby=\"teamPickerTitle\"><div class=\"picker-head\"><h2 id=\"teamPickerTitle\"></h2><button id=\"teamPickerClose\" type=\"button\">閉じる ×</button></div><div id=\"teamPickerList\" class=\"picker-scroll\"><button id=\"teamPickerRandom\" type=\"button\">RANDOM（おまかせ）</button><div id=\"teamPickerGrid\" class=\"catalog-grid\"></div></div><div id=\"teamPickerDetail\" class=\"picker-scroll\" hidden></div><div id=\"teamPickerActions\" class=\"picker-actions\" hidden><button id=\"teamPickerBack\" type=\"button\">一覧へ戻る</button><button id=\"teamPickerConfirm\" type=\"button\" class=\"gold\">これを選ぶ</button></div></dialog>");
const pickerDialog=$('teamPicker');
function setPickerMode(mode){pickerMode=mode;try{localStorage.setItem(pickerModeKey,mode);}catch{}renderEditor();}
$('cardPickerMode').onclick=()=>setPickerMode('cards');
$('simplePickerMode').onclick=()=>setPickerMode('simple');
function pickerOptions(prop,i){
 const team=drafts[editing],s=team[i],version=editorRules(),names=prop==='machine'?(version>=2?M:MACHINE_NAMES):(version>=2?P:PILOT_NAMES);
 const other=team.filter((_,j)=>j!==i).map(x=>x[prop]).filter(x=>x!=null);
 return Object.entries(names).filter(([id])=>version<2||prop!=='pilot'||editing!=='black'||availableCpuPilots().includes(id)).map(([id,name])=>{
  const identity=x=>version>=2&&prop==='pilot'?pilotIdentity(x):x;
  const limit=cardLimit(prop,id,version),used=other.filter(x=>identity(x)===identity(id)).length;
  const locked=version>=2&&prop==='pilot'&&editing!=='black'&&!freePractice()&&!availablePilots().includes(id);
  return {id,name,limit,used,selected:s[prop]===id,locked,disabled:locked||!validCardCounts([...other,id],prop,version)};
 });
}
function pickerStatus(option){
 return option.selected?'選択中':option.locked?'未交換':option.disabled?'使用上限に達しています':option.limit>1?'使用中 '+option.used+' / '+option.limit:'選択できます';
}
function choosePicker(id){
 const ctx=pickerContext;if(!ctx||editing!==ctx.team)return;
 if(id&&!pickerOptions(ctx.prop,ctx.index).some(o=>o.id===id&&!o.disabled))return;
 const s=drafts[ctx.team][ctx.index];
 if(ctx.prop==='machine')changeMachine(ctx.team,s,id);
 else if(id)s[ctx.prop]=id;else delete s[ctx.prop];
 pickerDialog.close();save();renderEditor();
 document.querySelector('[data-pick-slot="'+ctx.index+'"][data-pick-kind="'+ctx.prop+'"]')?.focus({preventScroll:true});
}
function openPicker(prop,index){
 pickerContext={prop,index,team:editing};pickerChoice=null;pickerScroll=0;
 $('teamPickerRandom').hidden=editing==='guide';
 $('teamPickerTitle').textContent='POSITION '+(index+1)+'｜'+(prop==='machine'?'機体':'パイロット')+'を選ぶ';
 $('teamPickerList').hidden=false;$('teamPickerDetail').hidden=true;$('teamPickerActions').hidden=true;
 const grid=$('teamPickerGrid');grid.replaceChildren();const cards=catalog({rulesVersion:editorRules()}).filter(c=>c.kind===prop&&pickerOptions(prop,index).some(o=>o.id===c.id));
 const opts=pickerOptions(prop,index);
 for(const c of cards.filter((c,i,a)=>a.findIndex(x=>x.id===c.id)===i)){
  const opt=opts.find(x=>x.id===c.id),button=el('button','catalog-card picker-card');button.type='button';button.dataset.cardId=c.id;
  button.setAttribute('aria-label',opt.name+' '+pickerStatus(opt));button.setAttribute('aria-pressed',String(opt.selected));
  button.disabled=opt.disabled;
  const img=el('img');img.src=cardImage(c.page);img.alt=opt.name;img.loading='lazy';
  const summary=c.id==='knight'&&prop==='machine'?'3形態で1機。タップして各形態を確認':cardSummary(c);
  button.append(img,el('strong',null,opt.name),el('small',null,summary),el('span','picker-status',pickerStatus(opt)));
  button.onclick=()=>showPickerDetail(opt,cards.filter(x=>x.id===c.id));grid.append(button);
 }
 pickerDialog.showModal();$('teamPickerList').scrollTop=0;
}
function showPickerDetail(opt,cards){
 pickerScroll=$('teamPickerList').scrollTop;pickerChoice=opt.id;
 const area=$('teamPickerDetail');area.replaceChildren();
 for(const c of cards){const img=el('img','picker-detail-img');img.src=cardImage(c.page);img.alt=c.name;area.append(el('h3',null,c.name),img,el('p','picker-detail-summary',cardSummary(c)));}
 $('teamPickerList').hidden=true;area.hidden=false;$('teamPickerActions').hidden=false;area.scrollTop=0;$('teamPickerConfirm').disabled=opt.disabled;
 $('teamPickerBack').focus({preventScroll:true});
}
$('teamPickerClose').onclick=()=>pickerDialog.close();
$('teamPickerRandom').onclick=()=>choosePicker('');
$('teamPickerConfirm').onclick=()=>{if(pickerChoice)choosePicker(pickerChoice);};
$('teamPickerBack').onclick=()=>{$('teamPickerDetail').hidden=true;$('teamPickerActions').hidden=true;$('teamPickerList').hidden=false;$('teamPickerList').scrollTop=pickerScroll;};
// One small button per player machine; the actual editor is a modal.
const customDialog=el('dialog','custom-dialog');customDialog.id='machineCustomize';customDialog.setAttribute('aria-label','機体カスタマイズ');document.body.append(customDialog);
function openCustomize(index){
 if(editorRules()<4||editing==='black'&&!manualCpuSetup||editing!=='guide'&&$('slots').inert)return;
 const side=editing,slot=drafts[side][index],machine=slot.machine;
 if(!machine)return;
 let work=structuredClone(slot.customization??{attack:[0,0,0],hp:0,sp:0,df:0});
 try{normalizeCustomization(machine,work,editorRules());}catch{work={attack:[0,0,0],hp:0,sp:0,df:0};}
 const floors=attackFloors(machine),budget=()=>customizationBudget(work,editorRules());
 customDialog.replaceChildren();
 const head=el('div','picker-head'),close=el('button',null,'閉じる ×');close.type='button';close.onclick=()=>customDialog.close();
 head.append(el('h2',null,'CUSTOMIZE｜'+M[machine]+' '+(index+1)),close);
 const body=el('div','custom-body'),pool=el('strong','custom-pool'),rows=el('div','custom-rows'),formInfo=el('small','custom-forms');
 body.append(el('p',null,'攻撃値を下げて、HP・SP・DF・別の攻撃値へ振り分ける。'),pool,rows,formInfo);
 const controls=[];
 function row(label,read,delta,lower,upper,dec,inc){
  const line=el('div','custom-row'),name=el('span',null,label),val=el('strong'),change=el('small'),minus=el('button',null,'−'),plus=el('button',null,'＋');
  minus.type=plus.type='button';minus.setAttribute('aria-label',label+'を下げる');plus.setAttribute('aria-label',label+'を上げる');
  minus.onclick=()=>{if(lower()){dec();refresh();}};plus.onclick=()=>{if(upper()){inc();refresh();}};
  line.append(name,val,change,minus,plus);rows.append(line);controls.push(()=>{val.textContent=String(read());const d=delta();change.textContent=d?(d>0?'+':'')+d:'—';change.dataset.tone=d>0?'up':d<0?'down':'';minus.disabled=!lower();plus.disabled=!upper();});
 }
 for(let i=0;i<3;i++)row(machine==='knight'?'攻撃 '+floors[i]:'攻撃 '+(i+1)+'個',()=>machineStats({machine,customization:work}).attack[i],()=>work.attack[i],()=>work.attack[i]>-floors[i],()=>floors[i]+work.attack[i]<CUSTOM_ATTACK_CAP&&budget()>=(editorRules()>=13||work.attack[i]<0?50:100),()=>work.attack[i]-=50,()=>work.attack[i]+=50);
 row('HP',()=>MACHINES[machine].hp+work.hp,()=>work.hp,()=>work.hp>=50,()=>budget()>=(editorRules()>=13?50:100)&&customizationHpAllowed(work.hp+50,editorRules()),()=>work.hp-=50,()=>work.hp+=50);
 row('SP',()=>MACHINES[machine].sp+work.sp,()=>work.sp,()=>work.sp>=1,()=>budget()>=(editorRules()>=13?50:100)&&work.sp<15,()=>work.sp--,()=>work.sp++);
 row('DF',()=>MACHINES[machine].df+work.df,()=>work.df,()=>work.df>=50,()=>budget()>=50&&MACHINES[machine].df+work.df<customizationDfCap(editorRules()),()=>work.df-=50,()=>work.df+=50);
 const actions=el('div','picker-actions'),reset=el('button',null,'初期性能に戻す'),apply=el('button','gold','確定');reset.type=apply.type='button';
 reset.onclick=()=>{work={attack:[0,0,0],hp:0,sp:0,df:0};refresh();};
 apply.onclick=()=>{if(editing!==side||drafts[side][index]!==slot||slot.machine!==machine||side!=='guide'&&$('slots').inert||budget()!==0)return;try{const c=normalizeCustomization(machine,work,editorRules());if(c||side==='black')slot.customization=c;else delete slot.customization;rememberCustomization(side,machine,c);customDialog.close();save();renderEditor();}catch{}};
 actions.append(reset,apply);if(side==='black'){const auto=el('button',null,'AUTO（自動改造）');auto.type='button';auto.onclick=()=>{if(editing!==side||drafts[side][index]!==slot||slot.machine!==machine||$('slots').inert)return;delete slot.customization;delete cpuCustomMemory[machine];try{localStorage.setItem(cpuCustomMemoryKey,JSON.stringify(cpuCustomMemory));}catch{}customDialog.close();save();renderEditor();};actions.prepend(auto);}customDialog.append(head,body,actions);
 function refresh(){
  pool.textContent='振り分け可能な攻撃値：'+budget();controls.forEach(f=>f());apply.disabled=budget()!==0;
  formInfo.textContent=(editorRules()>=25?'攻撃 +50・HP +50・SP +1・DF +50 は各50消費。機体上限：攻撃400 / DF300。HPは振り分け可能な分だけ増やせる。':editorRules()>=13?'攻撃 +50・HP +50・SP +1・DF +50 は各50消費。機体上限：攻撃400 / DF250。':'攻撃 +50・HP +50・SP +1 は各100消費。DF +50 は50消費。機体上限：攻撃400 / DF250。')+(machine==='knight'?'騎は元の攻撃値250・300・350ごとに全形態で連動。'+[1,2,3].map(f=>['壱式','弐式','参式'][f-1]+' '+machineStats({machine,customization:work},f).attack.join('/')).join(' ｜ '):'');
 }
 refresh();customDialog.showModal();
}
// The effect list is the only patch selector, including on mobile.
function patchEffectPicker(options,current,rulesVersion,onChoose){
 const chosen=options.find(([id])=>id===(current??''));const open=el('button','patch-effect-open');open.type='button';open.dataset.patchValue=current??'';
 open.append(el('strong',null,chosen?.[1]??'パッチを選ぶ'),el('small',null,'効果を見て選ぶ ›'));
 open.onclick=()=>{
  const dialog=el('dialog','custom-dialog patch-effect-dialog');
  dialog.setAttribute('aria-label','パッチの効果と装備');
  const close=el('button','patch-effect-close','閉じる');close.type='button';close.onclick=()=>dialog.close();
  const header=el('div','patch-effect-header');header.append(el('strong',null,'パッチを選ぶ'),close);dialog.append(header);
  const list=el('div','patch-effect-list');
  for(const [id,name,disabled] of options){
   const b=el('button','patch-effect-option');b.type='button';b.disabled=!!disabled;b.dataset.patchOption=id;
   const selected=(current??'')===id;
   b.setAttribute('aria-pressed',String(selected));
   b.append(el('strong',null,name+(selected?' ✓':'')),el('small',null,PATCHES[id]?patchSummary(id,rulesVersion):id===''&&name.startsWith('AUTO')?'CPUが自動でパッチを選択する。':'パッチを装備しない。'));
   b.onclick=()=>{if(b.disabled||!open.isConnected||open.closest('[inert]'))return;dialog.close();onChoose(id);};
   list.append(b);
  }
  if(rulesVersion>=16)dialog.append(el('p','custom-attack','効果を選んで、実際の戦闘で試してみよう。'));else if(rulesVersion>=14)dialog.append(el('p','custom-attack','詳しい発動条件はRULEのパッチ説明へ。'));
  dialog.append(list);dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();
 };
 return open;
}
function renderEditor(){
 if(editing==='guide'&&partyGuide){renderPartyGuide();return;}
 $('cardPickerMode').setAttribute('aria-pressed',String(pickerMode==='cards'));$('simplePickerMode').setAttribute('aria-pressed',String(pickerMode==='simple'));
 const team=drafts[editing];if(!(editing==='streak'&&streakState?.team)){seedDiceMemory(editing,team);seedCustomMemory(editing,team);}$('whiteTab').setAttribute('aria-pressed',String(editing!=='black'));$('blackTab').setAttribute('aria-pressed',String(editing==='black'));
 $('slots').replaceChildren();setError('');
 team.forEach((s,i)=>{
  const block=el('article','slot');block.append(el('h2',null,'POSITION '+(i+1)));
  for(const [prop,names,title] of [['machine',M,'機体'],['pilot',P,'パイロット']]){
   const choices=[['','RANDOM'],...pickerOptions(prop,i).map(o=>[o.id,o.locked?o.name+'（未交換）':o.limit>1?o.name+'（'+(o.used+(o.selected?1:0))+'/'+o.limit+'）':o.name,o.disabled])];
   const picker=select(choices,s[prop],value=>{if(value&&!pickerOptions(prop,i).some(o=>o.id===value&&!o.disabled)){renderEditor();return;}if(prop==='machine')changeMachine(editing,s,value);else if(value)s[prop]=value;else delete s[prop];save();renderEditor();});
   if(pickerMode==='simple')block.append(field(title,picker));
   else{
    const pick=el('button','slot-card-picker');pick.type='button';pick.dataset.pickSlot=String(i);pick.dataset.pickKind=prop;
    const chosen=catalog({rulesVersion:editorRules()}).find(c=>c.kind===prop&&c.id===s[prop]);
    if(chosen){const img=el('img');img.src=cardImage(chosen.page);img.alt='';pick.append(img);}
    const copy=el('span','slot-card-copy');copy.append(el('small',null,title),el('strong',null,names[s[prop]]??'RANDOM'),el('small',null,chosen?'変更する ›':'カードを選ぶ ›'));pick.append(copy);
    pick.setAttribute('aria-label','POSITION '+(i+1)+' '+title+' '+(names[s[prop]]??'RANDOM')+' 選択');pick.onclick=()=>openPicker(prop,i);block.append(pick);
   }
  }
  if(s.machine&&MACHINES[s.machine]){
   const cpuManual=editing==='black'&&manualCpuSetup,canCustomize=editorRules()>=4&&(editing!=='black'||cpuManual),m=machineStats(canCustomize?s:{machine:s.machine});
   const summary=el('div','custom-summary');summary.append(el('span',null,'HP '+m.hp+' / DF '+m.df+' / SP '+m.sp));
   if(canCustomize){const b=el('button','custom-open',s.customization?'CUSTOM ✓':cpuManual?(Object.hasOwn(s,'customization')?'初期性能 ✓':'AUTO 改造'):'CUSTOMIZE');b.type='button';b.dataset.customSlot=String(i);b.onclick=()=>openCustomize(i);summary.append(b);}
   block.append(summary);if(canCustomize&&s.customization)block.append(el('small','custom-attack','攻撃 '+m.attack.join(' / ')));
   if(editorRules()>=5&&cpuManual){
    const options=[['','AUTO（自動装着）'],['none','装着なし'],...patchIds(editorRules()).map(id=>{const p=PATCHES[id];return [id,p.name]})];
    const picker=patchEffectPicker(options,Object.hasOwn(s,'patch')?(s.patch??'none'):'',editorRules(),v=>{if(v==='')delete s.patch;else s.patch=v==='none'?null:v;save();renderEditor();});
    picker.setAttribute('aria-label','POSITION '+(i+1)+' PATCH');picker.dataset.patchSlot=String(i);block.append(field('PATCH',picker));
    if(s.patch&&PATCHES[s.patch])block.append(el('small','custom-attack',patchSummary(s.patch,editorRules())));
   }else if(editorRules()>=5&&editing!=='black'){
    const options=[['','装着なし'],...patchIds(editorRules()).map(id=>{const p=PATCHES[id];const owned=patchCount(id),used=team.filter((x,j)=>j!==i&&x.patch===id).length;return [id,p.name+'（'+Math.max(0,owned-used)+'枚）',s.patch!==id&&used>=owned];})];
    const picker=patchEffectPicker(options,s.patch,editorRules(),v=>{if(v){const owned=patchCount(v);if(team.filter((x,j)=>j!==i&&x.patch===v).length>=owned){renderEditor();return;}s.patch=v;}else delete s.patch;save();renderEditor();});
    picker.setAttribute('aria-label','POSITION '+(i+1)+' PATCH');picker.dataset.patchSlot=String(i);block.append(field('PATCH',picker));
    if(s.patch&&PATCHES[s.patch])block.append(el('small','custom-attack',patchSummary(s.patch,editorRules())));
   }
  }
  if(editorRules()>=17&&s.patch==='zar'){const opts=[0,1,2,3].filter(j=>j!==i).map(j=>[String(j),'POSITION '+(j+1)+(team[j].machine?' '+M[team[j].machine]: '')]);block.append(field('ツァー：覚醒する味方',select(opts,String(normalizeZarTarget(s.zarTarget,i)),v=>{s.zarTarget=Number(v);save();})));}
  if(s.pilot&&A[s.pilot])block.append(el('p',null,A[s.pilot]));
  const details=el('details');details.append(el('summary',null,'戦闘設定'));
  if(editorRules()<18){const targets=[['','RANDOM'],...permutations.map(p=>[p.join(','),p.map(n=>n+1).join(' → ')])];details.append(field('攻撃対象の優先順位',select(targets,s.target?.join(','),v=>{s.target=v?v.split(',').map(Number):null;save();})));}else details.append(el('small','custom-attack','攻撃は正面の敵を優先。いなければ近い敵へ（同距離なら上）。'));
  if(s.machine!=='knight')details.append(allocationEditor('通常ダイス配分',s.dice,v=>{s.dice=v;rememberDice(editing,s,'dice',v);save();}));
  if(!s.machine||s.machine==='knight'){
   if(editorRules()>=17){details.append(formOrderEditor(s,()=>{rememberDice(editing,s,'formOrder',s.formOrder??null);save();}));}else details.append(allocationEditor('騎：形態配分',s.forms,v=>{s.forms=v;rememberDice(editing,s,'forms',v);save();},['壱式','弐式','参式']));
   ['壱式','弐式','参式'].forEach((name,j)=>details.append(allocationEditor(name+' ダイス配分',s.formDice?.[j],v=>{s.formDice??=[null,null,null];s.formDice[j]=v;rememberDice(editing,s,'form'+j,v);save();})));
  }
  block.append(details);$('slots').append(block);
 });
}
$('whiteTab').onclick=()=>{if(practiceImportBusy)return;editing=menuMode==='team'?'arena':menuMode==='streak'?'streak':'white';practiceImportMessage='';renderEditor();refreshEntryPanel();};
$('blackTab').onclick=()=>{if(practiceImportBusy)return;editing='black';practiceImportMessage='';renderEditor();refreshEntryPanel();};
$('reset').onclick=()=>{drafts[editing]=blank();save();renderEditor();};
let match=null,state=null,iterator=null,token=0,timer=null,paused=false,cells=new Map(),revealed=null;
let cpuInput=null,streakPractice=null;
const patchNotices=new Map(),hpNotices=new Map();
function clearHpNotices(){for(const timer of hpNotices.values())clearTimeout(timer);hpNotices.clear();for(const c of cells.values())if(c.change)c.change.hidden=true;}
function showHpNotice(c,id,text,healing){clearTimeout(hpNotices.get(id));c.change.textContent=text;c.change.classList.toggle('healing',healing);c.change.hidden=false;hpNotices.set(id,setTimeout(()=>{c.change.hidden=true;hpNotices.delete(id);},HP_READOUT_MS));}
const LOCAL_PATCH_HOLD_MS=1050;
function localFrameDelay(frame,speed=battleSpeed()){const fixed=frame.event?.type==='patch'?LOCAL_PATCH_HOLD_MS:frame.event?.type==='destroy'&&frame.duration>0?800:FIXED_EFFECT_MS[frame.event?.type];return fixed??Math.max(4,frame.duration/speed);}
function clearPatchNotices(){for(const id of patchNotices.values())clearTimeout(id);patchNotices.clear();for(const c of cells.values()){if(c.patchNotice)c.patchNotice.hidden=true;c.cell.classList.remove('patch-active');}}
function patchDetail(e){return e.zar?(e.hpAdded!==undefined?'覚醒！ HP ＋'+e.hpAdded+' / HP '+e.hp+(Number.isInteger(e.toSlot)?' / POSITION '+(e.toSlot+1):''):'神はただ一人。 HP '+e.hp+' 完全復活')+(Number.isInteger(e.spAdded)?' / SP ＋'+e.spAdded:'')+(e.sacrificeSP!==undefined?' / SP ＋'+e.sacrificeSP:'')+(Array.isArray(e.inheritedPatches)?' / パッチ回復：'+(e.inheritedPatches.map(id=>PATCHES[id].name).join('・')||'なし'):''):e.berserkStarted?'暴走！ 攻撃＋'+e.attack+' / SP＋'+e.sp:e.forcedExtra!==undefined?'追加ロール '+e.forcedExtra+'個強制':e.revived?'HP '+e.hp+' 復活':e.reduction!==undefined?'ダメージ −'+e.reduction+(e.remaining!==undefined?' / 残量'+e.remaining:''):e.sp!==undefined?'SP ＋'+e.sp:e.attack!==undefined?'攻撃 ＋'+e.attack:e.discarded?'振り直し':e.hp!==undefined?'HP '+e.hp+' で耐える':'発動';}
let playbackCursor=0,playbackReduced=false,playbackMatchId=null;
const checkpointKey='fumblez.streak.checkpoint.v1';
function saveCheckpoint(){if(!playbackMatchId)return;try{localStorage.setItem(checkpointKey,JSON.stringify({id:playbackMatchId,cursor:playbackCursor,reduced:playbackReduced,version:PRESENTATION_VERSION}));}catch{}}
function forgetCheckpoint(id){try{const saved=JSON.parse(localStorage.getItem(checkpointKey));if(saved?.id===id)localStorage.removeItem(checkpointKey);}catch{}}
function resumeCheckpoint(pending){const valid=c=>c&&c.id===pending.id&&c.version===PRESENTATION_VERSION&&Number.isSafeInteger(c.cursor)&&c.cursor>=0&&c.cursor<=1000000&&typeof c.reduced==='boolean';let local=null;try{local=JSON.parse(localStorage.getItem(checkpointKey));}catch{}const server=pending.checkpoint;const remote=server?{...server,id:pending.id}:null;if(valid(remote))return valid(local)&&local.reduced===remote.reduced&&local.cursor>remote.cursor?local:remote;return valid(local)?local:null;}
const formNames=['壱式','弐式','参式'];
const cardPath=cardImage;
function cardCell(u,kind){
 const cell=el('div','card-cell '+u.id.split(':')[0]),img=el('img'),missing=el('span','missing','原本カード未登録'),name=el('span','card-name'),hp=el('span','hp'),change=el('span','hp-change'),ability=el('span','pilot-effect');change.hidden=true;ability.hidden=true;const patchNotice=el('span','patch-notice');patchNotice.hidden=true;const combatInfo=el('span','combat-info');combatInfo.hidden=true;
 img.alt='';img.decoding='async';missing.hidden=true;img.addEventListener('error',()=>{img.hidden=true;missing.hidden=false;});
 img.addEventListener('load',()=>{img.hidden=false;missing.hidden=true;});
 cell.dataset.unit=u.id;cell.dataset.kind=kind;cell.append(img,missing,name);if(kind==='machine')cell.append(hp,change,patchNotice,combatInfo);else cell.append(ability);
 cells.set(u.id+':'+kind,{cell,img,missing,name,hp,change,ability,patchNotice,combatInfo,page:null});return cell;
}
function setupBoard(){
 clearPatchNotices();clearHpNotices();cells=new Map();$('board').replaceChildren();
 for(let i=0;i<4;i++){
  const b=state.units['black:'+i],w=state.units['white:'+i];
  $('board').append(cardCell(b,'pilot'),cardCell(b,'machine'),cardCell(w,'machine'),cardCell(w,'pilot'));
 }
}
function visiblePilotSource(id){if(typeof id!=='string')return id;return Object.values(state.units).find(u=>!u.destroyed&&u.inheritedSource===id)?.id??id;}
function pilotEffect(frame,id){
 const e=frame?.event;
 if(!e||visiblePilotSource(e.source)!==id||state.units[id]?.destroyed)return '';
 if(e.type==='conversion')return '出目変換\n'+e.from+' → '+e.to;
 if(e.type==='heal')return 'HP回復\n+'+e.amount;
 if(e.type==='damage'&&e.kind==='traam-loss')return 'トラーム効果消失\n−'+e.amount;
 if(e.type==='damage'&&e.kind==='ability')return '直接ダメージ\n'+displayedDamage(state,e);
 if(e.type!=='ability')return '';
 if(e.pilot==='arts'){
  const i=state.dice?.units.indexOf(e.unit),n=state.dice?.faces[i]?.filter(v=>v===1).length??0;
  return '攻撃値\n+'+n*50;
 }
 return abilityCaption[e.pilot]??'能力発動';
}
function renderCards(frame){
 const e=frame?.event,finished=frame?.kind==='finish'||frame?.kind==='silence';
 const pair=new Set(finished?[]:(state.duel??[]));
 const focus=new Set(pair);
 if(e){for(const id of [visiblePilotSource(e.source),e.unit,e.target,e.from,e.to])if(typeof id==='string')focus.add(id);}
 const roles=finished?[]:(e?.type==='damage'?[e.from,e.to]:(state.attackPair??state.duel??[]));
 const [attacker,target]=roles;
 for(const u of Object.values(state.units)){
  for(const kind of ['pilot','machine']){
   const c=cells.get(u.id+':'+kind);
   if(Number.isInteger(u.slot)){c.cell.style.gridRow=String(u.slot+1);c.cell.style.gridColumn=String(u.id.startsWith('black:')?(kind==='pilot'?1:2):(kind==='machine'?3:4));}
   const page=kind==='pilot'?PILOT_PAGES[u.pilot]:MACHINE_PAGES[u.machine][u.machine==='knight'?u.form-1:0];
   const name=kind==='pilot'?P[u.pilot]:M[u.machine]+(u.machine==='knight'?'・'+formNames[u.form-1]:'')+(u.customization?' CUSTOM':'');
   if(c.page!==page){c.page=page;c.img.alt=name;c.img.hidden=false;c.missing.hidden=true;c.img.src=cardPath(page);}
   const shown=revealed===null||revealed.has(u.id+':'+kind);
   c.cell.classList.toggle('covered',!shown);

   c.cell.classList.toggle('victorious',frame?.kind==='finish'&&state.winner===u.id.split(':')[0]&&!u.destroyed);
   c.name.textContent=shown?name:'　';c.cell.classList.toggle('dead',u.destroyed);
   c.cell.classList.toggle('dimmed',!u.destroyed&&focus.size>0&&!focus.has(u.id));
   c.cell.classList.toggle('engaged',!u.destroyed&&pair.has(u.id));
   c.cell.classList.toggle('attacker',!u.destroyed&&attacker===u.id);
   c.cell.classList.toggle('targeted',!u.destroyed&&target===u.id);
   c.cell.classList.toggle('flip-out',u.destroyed&&e?.type==='destroy'&&e.unit===u.id&&frame.duration>0);
   const pilotEvent=['conversion','ability','heal'].includes(e?.type);
   c.cell.classList.toggle('active',!finished&&(pilotEvent?visiblePilotSource(state.highlight):state.highlight)===u.id&&(pilotEvent?kind==='pilot':kind==='machine'));
   c.cell.classList.toggle('hit',e?.type==='damage'&&e.to===u.id&&(frame.kind==='impact'||!frame.impactPlayed)&&frame.duration>0);
   c.cell.classList.toggle('hp-loss',e?.type==='damage'&&e.to===u.id&&frame.kind==='event'&&kind==='machine');
   const activating=pilotEvent&&visiblePilotSource(e.source)===u.id&&kind==='pilot'&&!u.destroyed;
   c.cell.classList.toggle('pilot-active',activating);
   c.cell.classList.remove('pilot-burst');
   if(activating&&['ability','conversion'].includes(e.type)&&frame.duration>0){
    void c.cell.offsetWidth;c.cell.classList.add('pilot-burst');
   }
   if(kind==='pilot'){
    // Explain the actual activated pilot, including effects shared with adjacent units.
    const effect=pilotEffect(frame,u.id);
    c.ability.hidden=!effect;
    c.ability.textContent=effect&&u.inheritedSource===e?.source?P[u.inherited]+'\n'+effect:effect;
    c.ability.dataset.tone=e?.type==='conversion'&&e.to===6?'bad':'good';
   }
   if(kind==='machine'){
    c.cell.classList.toggle('berserk-mode',!!u.berserk&&!u.destroyed&&!finished);
    if(u.destroyed||finished){clearTimeout(patchNotices.get(u.id));patchNotices.delete(u.id);c.patchNotice.hidden=true;c.cell.classList.remove('patch-active');}
    else if(['patch','accel','rage-gain','fumble-gain'].includes(e?.type)&&e.unit===u.id){
     clearTimeout(patchNotices.get(u.id));c.patchNotice.textContent=e.type==='accel'?'ACCEL！\nSP ＋2':e.type==='rage-gain'?'RAGE！\n攻撃 ＋'+e.gain:e.type==='fumble-gain'?'FUMBLE！\n攻撃 ＋'+e.gain:(PATCHES[e.patch]?.name??'PATCH')+'！\n'+patchDetail(e);c.patchNotice.hidden=false;c.cell.classList.add('patch-active');
     patchNotices.set(u.id,setTimeout(()=>{c.patchNotice.hidden=true;c.cell.classList.remove('patch-active');patchNotices.delete(u.id);},e.type==='patch'&&(!document.body.classList.contains('spectating')||watchPresentationVersion>=4)?LOCAL_PATCH_HOLD_MS:800));
    }
    c.cell.classList.remove('attack-lunge');
    if(e?.type==='attack'&&e.from===u.id&&frame.duration>0){
     const other=cells.get(e.to+':machine')?.cell;
     if(other){
      const dx=other.offsetLeft-c.cell.offsetLeft,dy=other.offsetTop-c.cell.offsetTop,len=Math.hypot(dx,dy)||1;
      c.cell.style.setProperty('--lunge-x',Math.round(dx/len*17)+'px');
      c.cell.style.setProperty('--lunge-y',Math.round(dy/len*17)+'px');
      c.cell.style.setProperty('--lunge-time',Math.min(780,frame.duration/battleSpeed())+'ms');
      void c.cell.offsetWidth;c.cell.classList.add('attack-lunge');
     }
    }
    const damage=e?.type==='damage'&&e.to===u.id,revived=e?.type==='patch'&&e.revived&&e.unit===u.id,healing=(e?.type==='heal'&&e.unit===u.id)||revived;
    if(frame?.kind==='event'&&!frame.suppressHpNotice&&(damage||healing))showHpNotice(c,u.id,(damage?'−':'+')+(damage?displayedDamage(state,e):revived?(e.hpAdded??e.hp):e.amount),healing);
    c.hp.textContent=shown?'HP '+u.hp:'　';c.combatInfo.hidden=!state.modern||!shown||u.destroyed;c.combatInfo.textContent='SP '+displayedSpeed(state,u.id)+'　RAGE '+(u.rage??0)+(state.v26?'\nFUMBLE +'+(u.fumble??0):'');c.combatInfo.style.whiteSpace=state.v26?'pre-line':'';c.combatInfo.dataset.charged=String((u.rage??0)>0);c.cell.classList.toggle('zar-awakened',!!u.zar&&!u.destroyed);c.cell.classList.toggle('form-broken',e?.type==='form-break'&&e.unit===u.id);c.cell.classList.toggle('form-changing',e?.type==='form'&&e.unit===u.id&&frame.duration>0);c.cell.title=u.lostForms?.length?'使用不能：'+u.lostForms.map(n=>formNames[n-1]).join('・'):'';}
  }
 }
}
// Two fixed-position callouts. Only a newly settled special face (or conversion)
// may trigger a fresh flash; rolling ticks never restart it.
const diceCalls=el('div','dice-callouts'),diceCallCells={};
diceCalls.id='diceCallouts';diceCalls.setAttribute('aria-hidden','true');
for(const side of ['black','white']){
 const call=el('div','dice-callout');call.dataset.side=side;call.hidden=true;
 diceCalls.append(call);diceCallCells[side]=call;
}
$('battle').append(diceCalls);
let diceCallSequence=0;
function clearDiceCalls(){
 for(const call of Object.values(diceCallCells)){call.hidden=true;call.classList.remove('dice-callout-pop');}
}
function flashDiceCall(side,specials){
 if(!specials.length)return;
 const call=diceCallCells[side],kind=specials[0]===1?'critical':'fumble';
 const same=specials.every(n=>n===specials[0]);
 call.textContent=same?(kind==='critical'?'Critical！':'Fumble！')+(specials.length>1?' ×'+specials.length:''):'Critical！ / Fumble！';
 call.dataset.kind=same?kind:'mixed';call.dataset.sequence=String(++diceCallSequence);
 const speed=battleSpeed();
 call.style.setProperty('--call-time',Math.max(180,680/speed)+'ms');
 call.hidden=false;call.classList.remove('dice-callout-pop');void call.offsetWidth;call.classList.add('dice-callout-pop');
}
function renderDice(){
 const d=state.dice;
 for(const side of ['black','white']){
  const target=$(side+'Dice');
  const i=d?.units.findIndex(u=>u.startsWith(side+':'))??-1;
  const row=i>=0?d.faces[i]:null;
  target.classList.toggle('rolling-side',!!row&&d.active===i);
  if(!row){target.replaceChildren();continue;}
  // Keep each DOM die through successive frames so the impact animation
  // runs once on lock instead of restarting every animation tick.
  while(target.children.length>row.length)target.lastChild.remove();
  const specials=[];
  row.forEach((n,j)=>{
   let wrap=target.children[j];
   if(!wrap){wrap=el('span','die-wrap');wrap.append(el('span','die'),el('span','die-call'));target.append(wrap);}
   const die=wrap.firstChild,label=wrap.lastChild,locked=d.locked[i][j];
   const fresh=locked&&die.dataset.locked!=='true';
   const converted=locked&&die.dataset.locked==='true'&&die.dataset.face!==String(n);
   const call=locked?(n===1?'Critical！！':n===6?'Fumble！！':''):'';
   die.classList.toggle('critical',locked&&n===1);
   die.classList.toggle('fumble',locked&&n===6);
   die.classList.toggle('waiting',n===null);
   die.classList.toggle('rolling',!locked&&n!==null);
   if(!locked)die.classList.remove('settle-flash');
   if(fresh||converted){die.classList.remove('settle-flash');void die.offsetWidth;die.classList.add('settle-flash');if(n===1||n===6)specials.push(n);}
   die.setAttribute('aria-label',n===null?'順番待ち':String(n)+(locked?' 確定':' 回転中')+(call?' '+call:''));
   if(die.dataset.face!==String(n)){die.replaceChildren();for(const [x,y] of PIPS[n]??[]){const pip=el('i');pip.style.left=x+'%';pip.style.top=y+'%';die.append(pip);}}
   die.dataset.face=String(n);die.dataset.locked=String(locked);
   label.className='die-call'+(n===1?' critical-text':n===6?' fumble-text':'');label.textContent=call;
  });
  flashDiceCall(side,specials);
 }
}
const unitName=id=>{const u=state.units[id];return u?(id.startsWith('white:')?'白':'黒')+'・'+M[u.machine]:'';};
function statusText(f){
 if(f.kind==='intro')return f.label;
 if(f.kind==='silence')return '決着';
 if(f.kind==='finish')return f.winner?(f.winner==='white'?'YOU':'CPU')+' WIN！':'未決着（試験上限）';
 if(f.kind==='impact')return unitName(f.event.to)+'　被弾！';
 if(f.kind==='dice')return f.additional?'命中判定！ 6はFumble！':f.active!=null?(f.units[f.active].startsWith('white:')?'WHITE':'BLACK')+' DICE ROLL':'DICE ROLL';
 const e=f.event;
 switch(e.type){
 case 'duel':return 'ROUND '+e.round+(e.actions>1?'　連続行動 '+(e.step+1)+'/'+e.actions:'')+'　'+unitName(e.attacker)+' VS '+unitName(e.defender);
 case 'form-break':return (e.kind==='spent'?'FORM END！！ ':'FORM BREAK！！ ')+unitName(e.unit)+'・'+formNames[e.lost-1]+' 使用不能';
 case 'form-clash':return '双方変形解除・攻撃なし';
 case 'form':return unitName(e.unit)+'　'+formNames[e.form-1]+'へ変形';
 case 'conversion':return P[e.pilot]+'　'+e.from+' → '+e.to+(e.to===1?' Critical！！':e.to===6?' Fumble！！':'');
 case 'patch':return unitName(e.unit)+'　'+(PATCHES[e.patch]?.name??'PATCH')+(e.revived?'！ HP '+e.hp+'で復活'+(e.inherited?'・'+P[e.inherited]+' 継承':''):' 発動！');
 case 'ability':return P[e.pilot]+'　'+(abilityCaption[e.pilot]??'能力発動');
 case 'judge':{
  const rows=state.dice?.faces??[],a=rows[0],b=rows[1];
  if(e.winner===null)return a?.includes(6)&&b?.includes(6)?'双方Fumble！ 振り直し':'あいこ！ 振り直し';
  const w=unitName(e.units[e.winner]);
  if(e.fumble)return w+' 勝利（相手Fumble）';
  return w+' 勝利（'+(a?.length===b?.length?'合計が小さい':state.duelActions!==undefined?'ダイス個数が多い':'ダイス個数の相性')+'）';
 }
 case 'sp-check':return (state.modern?'実効SP '+e.sp.join(' vs ')+' ｜ ':'')+(e.extra?'命中判定 '+e.extra+'個！ 6はFumble！':'命中判定不要');
 case 'reversal':return '逆転！ '+unitName(e.winner)+' が攻撃';
 case 'accel':return unitName(e.unit)+'　ACCEL！ SP＋2（累計＋'+e.accel+'）';
 case 'fumble-gain':return unitName(e.unit)+'　FUMBLE！ 攻撃＋'+e.gain+'（累計＋'+e.fumble+'）';
 case 'rage-gain':return unitName(e.unit)+'　RAGE！ ＋'+e.gain+'（蓄積 '+e.rage+'）';
 case 'rage-spend':return e.amount?'RAGE '+e.amount+' 消費':'';
 case 'attack':return '攻撃 '+(e.base+e.critical+(e.bull?50:0)+(e.added??0)+(e.patchAttack??0)+(e.rage??0)+(e.fumble??0))+' − 防御 '+e.df+' ＝ '+e.amount;
 case 'damage':return unitName(e.to)+(e.kind==='traam-loss'?'　トラーム効果消失 HP−'+e.amount:'　'+displayedDamage(state,e)+' ダメージ');
 case 'heal':return unitName(e.unit)+'　＋'+e.amount+' HP';
 case 'destroy':return unitName(e.unit)+'　撃破';
 default:return '';
 }
}
// Fixed-height two-sided power readout keeps the board from jumping.
const power=el('div','power-readout');power.id='powerReadout';
const powerCells={};
for(const side of ['black','white']){
 const box=el('div','power-side '+side),label=el('span','power-label','攻撃値'),value=el('strong','power-number','—'),bonus=el('span','power-bonus','');
 box.append(label,value,bonus);power.append(box);powerCells[side]={box,value,bonus};
}
$('combat').insertBefore(power,$('dice'));
function renderPower(frame){
 const show=frame?.kind!=='intro'&&frame?.kind!=='finish'&&frame?.kind!=='silence';
 for(const side of ['black','white']){
  const c=powerCells[side],id=state.duel?.find(x=>x.startsWith(side+':')),v=show&&state.combatStats?.[id];
  const number=v?.atk==null?'—':String(v.atk);
  if(c.value.textContent!==number){
   const increasing=Number(number)>Number(c.value.textContent);
   c.value.textContent=number;c.box.classList.remove('power-rise');
   if(increasing){void c.box.offsetWidth;c.box.classList.add('power-rise');}
  }
  c.bonus.textContent=v?.bonus?'+'+v.bonus:'';
 }
}
// Keep only short, large announcements on the board. No tiny running commentary.
const announcement=el('div','battle-announcement');
announcement.id='battleAnnouncement';announcement.hidden=true;
$('battle').append(announcement);
// The focus layer is outside the board grid, so all sixteen cells stay fixed.
const showcase=el('div','form-showcase'),showcaseCards=el('div','form-showcase-cards');
const priorForm=el('img','form-prior'),nextForm=el('img','form-next');
showcase.id='formShowcase';showcase.hidden=true;showcase.setAttribute('aria-hidden','true');
priorForm.alt='';nextForm.alt='';showcaseCards.append(priorForm,nextForm);
showcase.append(showcaseCards);$('battle').append(showcase);
const formAssets=[13,14,15].map(p=>{const img=new Image();img.src=cardPath(p);return img;});
function renderShowcase(frame){
 const e=frame?.event,active=e?.type==='form'||e?.type==='form-break';
 if(!active){
  showcase.hidden=true;showcase.classList.remove('showcase-play');
  if(announcement.parentElement===showcase)$('battle').append(announcement);
  return;
 }
 const old=cells.get(e.unit+':machine')?.page??MACHINE_PAGES.knight[(e.lost??1)-1];
 const newPage=MACHINE_PAGES.knight[state.units[e.unit].form-1];
 priorForm.src=cardPath(old);nextForm.src=cardPath(newPage);
 showcase.dataset.kind=e.type;showcase.dataset.unit=e.unit;
 const board=$('board').getBoundingClientRect(),battle=$('battle').getBoundingClientRect();
 showcase.style.top=(board.top-battle.top)+'px';showcase.style.height=board.height+'px';
 const speed=battleSpeed();
 showcase.style.setProperty('--form-time',Math.max(1,document.body.classList.contains('spectating')?arenaFrameDelay(frame,speed,watchPresentationVersion):localFrameDelay(frame,speed))+'ms');
 showcase.append(announcement);showcase.hidden=false;
 showcase.classList.remove('showcase-play');void showcase.offsetWidth;
 if(frame.duration>0)showcase.classList.add('showcase-play');
}
function renderAnnouncement(frame){
 const e=frame?.event;let message='',kind='';
 if(frame?.kind==='intro'&&frame.label==='BATTLE START'){message='BATTLE START';kind='start';}
 if(frame?.kind==='dice'&&frame.additional||e?.type==='sp-check'&&e.extra){message='命中判定！ 6はFumble！';kind='check';}
 if(e?.type==='form'){message=formNames[e.form-1]+'へ変形！';kind='transform';}
 if(e?.type==='form-break'){message=formNames[e.lost-1]+'使用不能！';kind='broken';}
 if(e?.type==='form-clash'){message='双方変形解除！';kind='broken';}
 if(e?.type==='reversal'){message='逆転！';kind='reversal';}
 if(e?.type==='patch'){message=(PATCHES[e.patch]?.name??'PATCH')+'！ '+patchDetail(e);kind='patch';}
 if(e?.type==='judge'&&e.winner===null){message='振り直し！';kind='retry';}
 announcement.hidden=!message;
 if(message&&(announcement.textContent!==message||announcement.dataset.kind!==kind)){
  announcement.textContent=message;announcement.dataset.kind=kind;
  announcement.classList.remove('announce-in');void announcement.offsetWidth;announcement.classList.add('announce-in');
 }
 if(!message){announcement.textContent='';announcement.dataset.kind='';}
}
const abilityCaption={arts:'攻撃値加算',oath:'HP回復',jake:'HP回復',shield:'直接ダメージ',cannon:'直接ダメージ',ray:'直接ダメージ',sword:'直接ダメージ',emperor:'HP回復'};
function render(frame){
 if(frame?.kind!=='dice'&&frame?.event?.type!=='conversion')clearDiceCalls();
 renderShowcase(frame);renderCards(frame);renderPower(frame);renderAnnouncement(frame);
 if(frame?.kind==='dice'||frame?.kind==='event'&&['conversion','duel'].includes(frame.event.type)||!frame)renderDice();
 if(frame){$('status').textContent=statusText(frame);$('status').classList.remove('watch-message');}
}
// Pause presentation only, never simulation or ranked playback.
let battleGuide=null;
const battleGuidePanel=el('section','battle-guide-panel');battleGuidePanel.id='battleGuidePanel';battleGuidePanel.hidden=true;battleGuidePanel.setAttribute('aria-label','戦闘ガイド');
$('battle').querySelector('.controls').before(battleGuidePanel);
function clearBattleGuide(){
 if(battleGuide)speedSelect.value=battleGuide.previousSpeed;
 battleGuide=null;battleGuidePanel.hidden=true;battleGuidePanel.replaceChildren();$('battle').classList.remove('guided-battle','guide-paused');
}
function guideBattleMoment(f){
 const e=f.event;
 const seen=battleGuide.seen;
 const special=specialGuideLesson(f.kind==='event'?e:null,seen,unitName,previewRules);
 if(special)return special;
 if(f.kind==='intro'&&f.label==='BATTLE START')return ['start','さあ、戦闘開始！','画面右のYOU / WHITE（白）がきみの部隊。左のCPU / BLACK（黒）が相手。中央2列は機体、外側2列はパイロット。'+(previewRules>=19?'相手の生存機がいなくなれば勝ち！':'相手の機体4機を倒せば勝ち！')];
 if(f.kind==='dice'&&!f.additional&&f.active===null&&f.faces?.every(row=>row?.length)&&f.locked?.every(row=>row?.every(Boolean)))return !seen.has('dice-basics')?['dice-basics','出た目を見てみよう！','6を出した機体は原則負け。両機とも6がなければサイコロの個数が多い機体が勝つ。同じ個数なら出目の合計が小さい機体が勝つよ。']:null;
 if(f.kind!=='event')return null;
 if(e.type==='duel'&&!seen.has('duel-basics'))return ['duel-basics','この2機でダイス勝負！',unitName(e.attacker)+'と'+unitName(e.defender)+'が1〜3個ずつサイコロを振って、どちらの機体が攻撃するか決めるよ。サイコロが多いほど6が出やすくなるぞ！'];
 if(!seen.has('dice-basics'))return null;
 if(e.type==='judge'){
  const rows=state.dice?.faces??[],a=rows[0],b=rows[1];if(!a||!b)return null;
  const key=e.winner===null?'draw':seen.has('result-basics')?(e.fumble?'fumble':a.length!==b.length?'count':'sum'):'result-basics';
  if(seen.has('result-basics')&&(e.winner===null||!seen.has('attack-basics')))return null;
  const [title,body]=diceGuideResult(rows,e.units,e.winner,e.fumble,unitName);
  return [key,title,body+(key==='result-basics'?' 相手のSP（速さ）が高いと追加のサイコロが必要なこともある。そこで6を出すと逆転されるよ。':'')];
 }
 if(!seen.has('result-basics'))return null;
 // The first result introduces SP even if Fumble skips the hit check.
 // Teach the actual extra roll on its first occurrence, including before the first attack.
 if(e.type==='sp-check'&&e.extra>0){
  return ['speed','追加のサイコロ！',unitName(e.winner)+'は追加で'+e.extra+'個振るよ。6を出すと攻撃する側が逆転する。'];
 }
 if(e.type==='reversal')return ['reversal','逆転！',e.reason==='form-break'?'形態が壊れたので、攻撃する側が変わったよ。':'追加のサイコロで勝敗が逆転し、今度は'+unitName(e.winner)+'が攻撃するよ。'];
 if(e.type==='attack'){const power=e.base+e.critical+(e.bull?50:0)+(e.added??0)+(e.patchAttack??0)+(e.rage??0)+(e.fumble??0);if(seen.has('attack-basics')&&e.critical<=0)return null;const key=seen.has('attack-basics')?'critical':'attack-basics';return [key,'攻撃が当たった！',(e.critical>0?'1を出すと攻撃値が上がるよ。':'')+unitName(e.from)+'の攻撃値'+power+' − '+unitName(e.to)+'の防御力'+e.df+' ＝ '+e.amount+'ダメージ。'+unitName(e.to)+'のHP（耐久力）が減るよ。'];}
 // Advanced events must never interrupt the basic dice/result/attack sequence.
 if(!seen.has('attack-basics'))return null;
 if(e.type==='form')return ['form','騎が変形した！',previewRules>=22?'騎はDF差などを含む実効SPが相手より高ければ弐式・参式、相手以下なら壱式になるよ。弐式・参式は交互に使う。':previewRules>=21?'騎は相手よりSPが高ければ弐式・参式、相手以下なら壱式になるよ。弐式・参式は交互に使う。':'騎は戦闘に参加する時、設定した配分に従って形態を選ぶよ。'];
 if(e.type==='form-break'&&e.kind==='spent')return ['break','変形の使用終了！','弐式・参式は1回の交戦で使い切るよ。次は編成で決めた形態に進む。'];
 if(e.type==='form-break')return ['break','形態が壊れた！','騎が弐式・参式の時に通常攻撃でダメージを受けると、壱式に戻るよ。壊れた形態は使えなくなる。ZARで覚醒した騎は形態も復活するよ。'];
 if(e.type==='accel')return ['accel','ACCEL！',unitName(e.unit)+'が通常攻撃でダメージを与えたので、その機体のSP（速さ）が2上がったよ。'];
 if(e.type==='fumble-gain')return ['fumble-growth','FUMBLE！',unitName(e.unit)+'の攻撃値が＋'+e.gain+'！ 6を出すたびに攻撃値が戦闘終了まで上がるよ。'];
 if(e.type==='rage-gain')return ['rage','RAGE！',unitName(e.unit)+'が敵の能力などで受けたダメージをRAGEにためたよ。次の通常攻撃の攻撃値に加わるぞ。'];
 if(e.type==='destroy')return ['destroy','機体が倒された！',unitName(e.unit)+'のHP（耐久力）が0になって撃破されたよ。'+(previewRules>=19?'復活する機体もいなくなれば勝利！':'相手の4機を全部倒した部隊が勝ち！')];
 return null;
}
function maybeBattleGuide(frame,t){
 if(!battleGuide)return false;
 const note=guideBattleMoment(frame);if(!note||battleGuide.seen.has(note[0]))return false;
 battleGuide.seen.add(note[0]);
 const patchUnit=note[0].startsWith('patch-')?frame.event?.unit:null;
 // Keep the on-card notice alive while the player reads this actual patch event.
 if(patchUnit){clearTimeout(patchNotices.get(patchUnit));patchNotices.delete(patchUnit);}
 paused=true;clearTimeout(timer);se.stop();$('battle').classList.add('guide-paused');$('pause').disabled=true;$('pause').textContent='ガイド中';
 const actions=el('div','battle-guide-actions'),resume=el('button','gold','つづける ›'),skip=el('button',null,'説明を終了');
 resume.id='battleGuideContinue';skip.id='battleGuideSkip';resume.type=skip.type='button';
 const proceed=end=>{if(t!==token||!iterator||!battleGuide)return;if(patchUnit){const c=cells.get(patchUnit+':machine');if(c){c.patchNotice.hidden=true;c.cell.classList.remove('patch-active');}}battleGuidePanel.hidden=true;battleGuidePanel.replaceChildren();$('battle').classList.remove('guide-paused');if(end){clearBattleGuide();}paused=false;$('pause').disabled=false;$('pause').textContent='一時停止';se.unlock();next(t);};
 resume.onclick=()=>proceed(false);skip.onclick=()=>proceed(true);actions.append(skip,resume);
 battleGuidePanel.dataset.moment=note[0];const copy=el('div','battle-guide-copy');copy.append(el('strong',null,'GUIDE　'+note[1]),el('p',null,note[2]));battleGuidePanel.replaceChildren(copy,actions);battleGuidePanel.hidden=false;copy.scrollTop=0;return true;
}
function finishBattleGuide(){
 if(!battleGuide)return;
 $('battle').classList.remove('guide-paused');
 const copy=el('div','battle-guide-copy'),actions=el('div','battle-guide-actions'),done=el('button','gold','編成へ戻る');
 done.id='battleGuideDone';done.type='button';done.onclick=()=>returnToEditor();
 copy.append(el('strong',null,'GUIDE　さあ、ここからが本番！'),el('p',null,'機体・パイロット・パッチを組み合わせて、きみだけの強いパーティーを作ろう！ わからないことはRULEを見たり、コミュニティやREAR LINE（リアライン）で質問してみよう。'));
 actions.append(done);battleGuidePanel.dataset.moment='finish';battleGuidePanel.replaceChildren(copy,actions);battleGuidePanel.hidden=false;copy.scrollTop=0;
}
function stop(){streakPractice=null;streakResultReview.hidden=true;clearBattleGuide();clearPatchNotices();clearHpNotices();resultRecord.hidden=true;clearDiceCalls();renderShowcase();announcement.hidden=true;bgm.stop();se.stop();previousFrame=null;revealed=null;$('victory').hidden=true;token++;clearTimeout(timer);timer=null;iterator=null;paused=false;playbackCursor=0;playbackMatchId=null;}
function next(t){
 if(t!==token||paused||!iterator)return;
 const step=iterator.next();
 if(step.done){iterator=null;return;}
 const frame=step.value;
 if(frame.kind==='intro'){
  for(const k of frame.keys){revealed.add(k);const c=cells.get(k);c.cell.classList.add('flip-in');}
  render(frame);if(frame.cue)se.play(frame.cue);
 }else if(frame.kind==='silence'){revealed=null;bgm.stop();se.stop();render(frame);}
 else{revealed=null;state=applyFrame(state,frame);render(frame);for(const cue of frameSounds(frame,previousFrame))se.play(cue);}
 previousFrame=frame;
 if(frame.kind!=='finish'){playbackCursor++;saveCheckpoint();}
 if(frame.kind==='finish'){bgm.stop();if(menuMode==='streak'&&!streakPractice)void settleStreak();if(streakPractice){resultRecord.hidden=false;resultRecord.textContent='練習戦（連勝・報酬には反映されません）';}
 if(state.winner){$('victoryTeam').textContent=state.winner.toUpperCase()+' TEAM';$('victoryName').textContent=state.winner==='white'?'YOU':'CPU';$('survivors').textContent='生存機体 '+Object.values(state.units).filter(u=>u.id.startsWith(state.winner+':')&&!u.destroyed).length+' / 4';$('victory').hidden=false;}
 if(menuMode!=='streak'||streakPractice)$('again').disabled=false;$('pause').disabled=true;iterator=null;syncBattleExit();finishBattleGuide();return;}
 if(maybeBattleGuide(frame,t))return;
 const speed=battleSpeed();timer=setTimeout(()=>next(t),localFrameDelay(frame,speed));
}
function* fullPlayback(m,reduced){
 yield* openingFrames({reducedMotion:reduced,version:PRESENTATION_VERSION});
 for(const f of frames(m,{reducedMotion:reduced,version:PRESENTATION_VERSION})){
  if(f.kind==='finish'&&f.winner)yield {kind:'silence',duration:reduced?0:1800};
  yield f;
 }
}
function begin(black,white,rankedSeed=null,pending=null,withGuide=false,practice=null){
 const manual=manualCpuSetup&&menuMode==='cpu'&&rankedSeed===null;
 if(!manual&&!practice)black=black.map(({customization,patch,...slot})=>slot);
 if(!practice&&expansionEnabled&&menuMode==='cpu'){const allowed=availableCpuPilots();black=black.map(slot=>{if(!slot.pilot||allowed.includes(slot.pilot))return slot;const copy={...slot};delete copy.pilot;return copy;});}
 let candidate;
 try{if(!practice&&patchesEnabled&&rankedSeed===null)validatePatches(white,{rulesVersion:previewRules,allowPatches:true,ownedPatches:previewRules>=13?null:cardWallet?.patches??{}});const seed=rankedSeed===null?crypto.getRandomValues(new Uint32Array(1))[0]:rankedSeed;candidate=simulate(black,white,{seed,...(practice?{rulesVersion:practice.rulesVersion,blackAllowCustomization:practice.rulesVersion>=4,whiteAllowCustomization:practice.rulesVersion>=4,blackAllowPatches:practice.rulesVersion>=5,whiteAllowPatches:practice.rulesVersion>=5}:pending?.rulesVersion>=2?{rulesVersion:pending.rulesVersion,blackAutoCustomize:pending.rulesVersion>=6,whiteAllowCustomization:pending.rulesVersion>=4,whiteAllowPatches:pending.rulesVersion>=5,...(pending.cpuAllowedPilots?{blackAllowedPilots:pending.cpuAllowedPilots}:{})}:expansionEnabled&&menuMode==='cpu'?{rulesVersion:previewRules,blackAutoCustomize:previewRules>=6,blackManualSetup:manual,blackAllowCustomization:manual,blackAllowPatches:manual,whiteAllowCustomization:previewRules>=4,whiteAllowPatches:previewRules>=5,whiteAllowedPilots:previewRules>=13?ALL_PILOTS:availablePilots(),blackAllowedPilots:availableCpuPilots()}:{})});}catch(e){setError('設定を確認してください：'+e.message);return;}
 cpuInput=structuredClone(black);
 const pos=bgm.menuPosition();if(pos!==null)menuPosition=pos;
 stop();streakPractice=practice;se.unlock();bgm.start(pos!==null?menuMusic.file:null);match=candidate;if(withGuide&&menuMode==='cpu'&&rankedSeed===null){battleGuide={seen:new Set(),previousSpeed:speedSelect.value};speedSelect.value='2';$('battle').classList.add('guided-battle');}
 $('again').textContent=menuMode==='streak'&&!practice?'NEXT':'再戦';state=initialPlayback(match.configs,practice?practice.rulesVersion:pending?(pending.rulesVersion??1):previewRules);
 $('editor').hidden=true;$('battle').hidden=false;document.body.classList.add('battling');
 $('status').textContent=practice?'練習戦 / READY':'READY';syncBattleExit();$('again').disabled=true;$('pause').disabled=false;$('pause').textContent='一時停止';
 revealed=new Set();setupBoard();
 const checkpoint=pending?resumeCheckpoint(pending):null;
 playbackMatchId=pending?.id??null;playbackReduced=checkpoint?.reduced??matchMedia('(prefers-reduced-motion: reduce)').matches;
 iterator=fullPlayback(match,playbackReduced);
 // Reconstruct the exact displayed frame without playing old animations, sounds or committing results.
 if(checkpoint){
  for(let i=0;i<checkpoint.cursor;i++){const step=iterator.next();if(step.done||step.value.kind==='finish'){stop();throw Error('中断記録を復元できません。編成へ戻って再読み込みしてください');}
   const frame=step.value;if(frame.kind==='intro'){for(const k of frame.keys)revealed.add(k);}else{revealed=null;if(frame.kind!=='silence')state=applyFrame(state,frame);}previousFrame=frame;playbackCursor++;
  }
 }
 if(previousFrame){render({...previousFrame,duration:0,suppressHpNotice:true});renderDice();clearDiceCalls();for(const die of document.querySelectorAll('.die.settle-flash'))die.classList.remove('settle-flash');if(previousFrame.kind==='silence')bgm.stop();}
 else render();
 saveCheckpoint();
 const speed=battleSpeed();
 timer=setTimeout(()=>next(token),previousFrame?Math.max(200,localFrameDelay(previousFrame,speed)):200);
}
$('start').onclick=()=>menuMode==='streak'?void launchStreak():begin(drafts.black,drafts.white);
$('again').onclick=()=>{if(streakPractice){startStreakPractice(streakPractice);return;}if(menuMode==='streak'){void (streakState?.pending?settleStreak():launchStreak());return;}if(match){const opponent=previewRules>=7?match.configs.black.map((u,i)=>({...cpuInput?.[i],machine:u.machine,pilot:u.pilot,target:cpuInput?.[i]?.target??null})):match.configs.black;begin(opponent,match.configs.white);}};
$('pause').onclick=()=>{if(!iterator)return;paused=!paused;$('pause').textContent=paused?'再開':'一時停止';clearTimeout(timer);if(paused)se.stop();else{se.unlock();next(token);}};
const battleEnd=el('button',null,'編成へ');battleEnd.id='battleStreakEnd';battleEnd.type='button';battleEnd.hidden=true;
 battleEnd.setAttribute('aria-label','連勝を終了して編成へ戻る');$('exit').after(battleEnd);
 function syncBattleExit(){
  const active=menuMode==='streak'&&!streakPractice&&!!streakState?.team;
  $('exit').textContent=active?'中断':'編成へ';
  battleEnd.hidden=!active;battleEnd.disabled=streakBusy;
 }
 function returnToEditor(){
  stop();$('battle').hidden=true;$('editor').hidden=false;document.body.classList.remove('battling');renderEditor();if(menuMode==='streak')refreshEntryPanel();if(menuEnabled&&!watchMode)playMenuMusic();
 }
 // Intercept the shared broadcast link even with the old Worker notification HTML.
 // Only ranked battles need a server checkpoint; ordinary practice is unchanged.
 document.addEventListener('click',async e=>{
  const link=e.target.closest?.('.arena-start-notice a');
  if(!link||menuMode!=='streak'||streakPractice||!streakState?.pending||$('battle').hidden)return;
  const url=new URL(link.href,location.href);
  if(url.origin!==location.origin||!['/arena-intro','/fumblez-watch'].includes(url.pathname))return;
  e.preventDefault();
  if(streakBusy)return;
  const pending=streakState.pending,wasRunning=!!iterator&&!paused;
  // A finished battle must first settle its result rather than checkpointing the finish frame.
  if(!iterator){$('status').textContent='対戦結果を保存してから観戦してください。';return;}
  paused=true;clearTimeout(timer);se.stop();saveCheckpoint();streakBusy=true;
  const againDisabled=$('again').disabled,pauseDisabled=$('pause').disabled;
  $('exit').disabled=true;$('again').disabled=true;$('pause').disabled=true;syncBattleExit();
  $('status').textContent='中断を保存中…';
  let saved=false;
  try{
   const data=await streakRequest('checkpoint',{id:pending.id,cursor:playbackCursor,reduced:playbackReduced,version:PRESENTATION_VERSION});
   if(data.pending?.id!==pending.id||!data.pending.checkpoint)throw Error('checkpoint_missing');
   applyStreak(data);saved=true;stop();location.assign(url.href);
  }catch(e){
   $('status').textContent='中断を保存できません。通信を確認して再試行してください。';
  }finally{
   streakBusy=false;$('exit').disabled=false;$('again').disabled=againDisabled;$('pause').disabled=pauseDisabled;syncBattleExit();syncStreakEditor();
   if(!saved&&wasRunning&&iterator){paused=false;se.unlock();timer=setTimeout(()=>next(token),500);}
  }
 },true);
 $('exit').onclick=async()=>{
  if(menuMode==='streak'&&streakBusy)return;
  if(streakPractice||menuMode!=='streak'||!streakState?.pending){returnToEditor();return;}
  if(!confirm('対戦を中断しますか？ 再開すると中断した場面から続けられます。'))return;
  const pending=streakState.pending,wasRunning=!!iterator&&!paused;
  paused=true;clearTimeout(timer);se.stop();saveCheckpoint();streakBusy=true;
  const againDisabled=$('again').disabled,pauseDisabled=$('pause').disabled;
  $('exit').disabled=true;$('again').disabled=true;$('pause').disabled=true;syncBattleExit();
  try{applyStreak(await streakRequest('checkpoint',{id:pending.id,cursor:playbackCursor,reduced:playbackReduced,version:PRESENTATION_VERSION}));returnToEditor();}
  catch(e){$('status').textContent='中断を保存できません。通信を確認して再試行してください。';if(wasRunning&&iterator){paused=false;se.unlock();next(token);}}
  finally{streakBusy=false;$('exit').disabled=false;$('again').disabled=againDisabled;$('pause').disabled=pauseDisabled;syncBattleExit();syncStreakEditor();}
 };
 battleEnd.onclick=async()=>{
  if(menuMode!=='streak'||streakBusy||!streakState?.team||!confirm('連勝を終了して編成へ戻りますか？ 現在の連勝は終了しますが、最高記録は残ります。'))return;
  streakBusy=true;const wasRunning=!!iterator&&!paused;
  if(iterator){paused=true;clearTimeout(timer);se.stop();$('pause').textContent='再開';}
  const againDisabled=$('again').disabled,pauseDisabled=$('pause').disabled;
  $('exit').disabled=true;$('again').disabled=true;$('pause').disabled=true;syncBattleExit();
  let ended=false;
  try{const id=streakState.pending?.id;applyStreak(await streakRequest('end'));forgetCheckpoint(id);ended=true;returnToEditor();}
  catch(e){$('status').textContent='連勝を終了できません。通信を確認して再試行してください。';}
  finally{
   streakBusy=false;$('exit').disabled=false;$('again').disabled=againDisabled;$('pause').disabled=pauseDisabled;syncBattleExit();syncStreakEditor();
   if(!ended&&wasRunning&&iterator){paused=false;$('pause').textContent='一時停止';se.unlock();next(token);}
  }
 };
let entry=null,entryBusy=false,entryMessage='',entryTask=null,saveTimer=null,leavingTeam=false;
const entryEnabled=document.body.dataset.arenaEntry==='1';
const menuEnabled=document.body.dataset.fumblezMenu==='1';
// Reuse the existing Worker-rewritten HOME destination, without duplicating URL rules.
const homeSource=document.querySelector('#app > header > a');
const menuHome=homeSource.cloneNode(true);menuHome.id='menuHomeLink';menuHome.textContent='HOMEへ戻る';menuHome.setAttribute('aria-label','交流サイトのホームへ戻る');
const menuHomeRow=el('div','menu-home-row');menuHomeRow.append(menuHome);$('fumblezMenu').append(menuHomeRow);
let menuMode='cpu',referenceReturn='editor';
const streakEnabled=menuEnabled&&document.body.dataset.fumblezStreak==='1';
const shopButton=el('button');shopButton.id='menuShop';shopButton.type='button';shopButton.hidden=!expansionEnabled||!entryEnabled;
shopButton.append(el('strong',null,'CARD SHOP'),el('span',null,'CHIPで限定カードを交換'));$('menuCards').after(shopButton);
shopButton.onclick=()=>openReference('shop');
const patchShopButton=el('button');patchShopButton.id='menuPatchShop';patchShopButton.type='button';patchShopButton.hidden=!patchesEnabled||!entryEnabled;patchShopButton.append(el('strong',null,'PATCH SHOP'),el('span',null,'好きな4枚を受け取る・機体に装着'));shopButton.after(patchShopButton);patchShopButton.onclick=()=>openReference('patch-shop');
const inShop=()=>!$('reference').hidden&&['CARD SHOP','PATCH SHOP'].includes($('referenceTitle').textContent);
async function shopRequest(mode,card,extra={}){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{
  const r=await fetch(location.origin+'/arena-api',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',cache:'no-store',signal:controller.signal,body:JSON.stringify({action:'fumblez-shop',mode,...(previewRules>=13&&mode!=='read'?{clientRulesVersion:previewRules}:{}),...(card?{card}:{}),...extra})});
  const data=await r.json();
  if(!r.ok)throw Error(r.status===403||r.status===401?'PLAYERでログインしてください':data.error==='insufficient_chips'?'CHIPが足りません':data.error==='insufficient_expect'?'EXPECTが足りません':data.error==='arena_protection'?'通信量保護中です。再試行してください':data.error||'通信エラー');
  if(!Number.isSafeInteger(data.chips)||data.chips<0||!Number.isSafeInteger(data.price)||data.price<=0||!Array.isArray(data.owned)||data.owned.some(id=>!LOCKED_PILOTS.includes(id)))throw Error('交換情報を確認できません');
  if(patchesEnabled&&(!data.patches||patchIds(previewRules).some(id=>!Number.isSafeInteger(data.patches[id])||data.patches[id]<0||data.patches[id]>PATCH_LIMIT)||!Number.isSafeInteger(data.freePatches)||data.freePatches<0||data.freePatches>PATCH_FREE||data.patchPrice!==PATCH_PRICE))throw Error('PATCH交換情報を確認できません');
  cardWallet={chips:data.chips,price:data.price,...(Number.isSafeInteger(data.expect)&&data.expect>=0?{expect:data.expect}:{}),owned:[...new Set(data.owned)],...(patchesEnabled?{patches:data.patches,freePatches:data.freePatches,patchPrice:data.patchPrice}:{})};
  return cardWallet;
 }finally{clearTimeout(timer);}
}
let shopReadTask=null;
function readShop(){
 if(!expansionEnabled||!entryEnabled)return Promise.resolve();
 if(shopReadTask)return shopReadTask;
 if(shopBusy)return Promise.resolve();
 const priorOwned=JSON.stringify([cardWallet?.owned??[],cardWallet?.patches??{}]);
 shopReadTask=(async()=>{try{await shopRequest('read');shopMessage='';}catch(e){shopMessage=e.message;}finally{shopReadTask=null;if(cardWallet){cleanCpuDraft();}if(!$('editor').hidden&&priorOwned!==JSON.stringify([cardWallet?.owned??[],cardWallet?.patches??{}]))renderEditor();if(inShop())renderShop();}})();
 return shopReadTask;
}
function renderShop(){
 const area=$('referenceContent');area.replaceChildren();
 const patchShop=$('referenceTitle').textContent==='PATCH SHOP';
 if(!patchShop)area.append(el('p',null,previewRules>=13?'CPU戦・連勝ではすべてのカードを自由に使えます。ARENA出場用の限定カードは、対戦などで集めたCHIP・EXPECTで交換します。':'交換したカードは自分のPLAYERアカウントで使用できます。CPUは色違いを使用しません。クルのみ交換後にCPUも使用できます。'));
 const status=el('p',null,shopBusy?'交換中…':shopMessage||(!cardWallet?'所持ポイントを確認中…':'所持 '+cardWallet.chips+' CHIP'+(Number.isSafeInteger(cardWallet.expect)?' / '+cardWallet.expect+' EXPECT':'')));status.id='shopStatus';status.setAttribute('role','status');area.append(status);
 const reload=el('button',null,'所持ポイント・装備を更新');reload.type='button';reload.disabled=shopBusy;reload.onclick=()=>void readShop();area.append(reload);
 const grid=el('div','catalog-grid');
 if(!patchShop)for(const c of currentCatalog().filter(c=>c.kind==='pilot'&&c.locked)){
  const item=el('section','catalog-card'),img=el('img');img.src=cardImage(c.page);img.alt=c.name;img.loading='lazy';
  const owned=cardWallet?.owned.includes(c.id),buy=el('button','gold',owned?'交換済み':cardWallet?cardWallet.price+' CHIPで交換':'交換状況確認中');buy.type='button';buy.dataset.shopCard=c.id;buy.disabled=shopBusy||!cardWallet||owned||cardWallet.chips<cardWallet.price;
  buy.onclick=async()=>{if(shopBusy||!cardWallet||cardWallet.owned.includes(c.id)||!confirm(c.name+'を'+cardWallet.price+' CHIPで交換しますか？'))return;shopBusy=true;shopMessage='';renderShop();try{await shopRequest('exchange',c.id);shopMessage='交換しました！';}catch(e){shopMessage=e.message;}finally{shopBusy=false;if(inShop())renderShop();}};
  item.append(img,el('strong',null,c.name),el('small',null,c.effect),buy);
  if(!owned&&Number.isSafeInteger(cardWallet?.expect)){const price=(cardWallet.expectPrice??cardWallet.price/5),exp=el('button',null,price+' EXPECTで交換');exp.type='button';exp.dataset.shopCardExpect=c.id;exp.disabled=shopBusy||cardWallet.expect<price;exp.onclick=async()=>{if(shopBusy||!confirm(c.name+'を'+price+' EXPECTで交換しますか？'))return;shopBusy=true;shopMessage='';renderShop();try{await shopRequest('exchange',c.id,{currency:'EXPECT'});shopMessage='交換しました！';}catch(e){shopMessage=e.message;}finally{shopBusy=false;if(inShop())renderShop();}};item.append(exp);}
  grid.append(item);
 }
 if(!patchShop)area.append(grid);
 if(patchesEnabled&&patchShop){
  area.append(el('p',null,previewRules>=13?'機体1機につき1枚装備。各種類4枚まで。最初の4枚はプレゼント！ その後は50 CHIPまたは10 EXPECTで交換。':'機体1機につき1枚装備。各種類4枚まで。最初の4枚はプレゼント！ その後は50 CHIPで交換。'));
  const gifts=el('p',null,'プレゼント 残り '+(cardWallet?.freePatches??'—')+' / 4');gifts.id='patchGifts';area.append(gifts);
  const list=el('div','patch-shop-list');
  for(const id of patchIds(previewRules)){const p=PATCHES[id];
   const row=el('section','catalog-card patch-shop-card'),count=cardWallet?.patches?.[id]??0,free=(cardWallet?.freePatches??0)>0;
   const buy=el('button','gold',count>=PATCH_LIMIT?'所持上限':free?'受け取る':PATCH_PRICE+' CHIPで交換');buy.type='button';buy.dataset.shopPatch=id;buy.disabled=shopBusy||!cardWallet||count>=PATCH_LIMIT||!free&&cardWallet.chips<PATCH_PRICE;
   buy.onclick=async()=>{if(shopBusy||!cardWallet||count>=PATCH_LIMIT||!confirm(p.name+'を'+(free?'受け取りますか？':PATCH_PRICE+' CHIPで交換しますか？')))return;shopBusy=true;shopMessage='';renderShop();try{await shopRequest('patch-exchange',id,{expectedCount:count,free});shopMessage='交換しました！';}catch(e){shopMessage=e.message;}finally{shopBusy=false;if(inShop())renderShop();}};
   row.append(el('strong',null,p.name+'　'+count+' / 4'),el('small',null,patchSummary(id,previewRules)),buy);
   if(!free&&count<PATCH_LIMIT&&Number.isSafeInteger(cardWallet?.expect)){const price=(cardWallet.patchExpectPrice??PATCH_PRICE/5),exp=el('button',null,price+' EXPECTで交換');exp.type='button';exp.dataset.shopPatchExpect=id;exp.disabled=shopBusy||cardWallet.expect<price;exp.onclick=async()=>{if(shopBusy||!confirm(p.name+'を'+price+' EXPECTで交換しますか？'))return;shopBusy=true;shopMessage='';renderShop();try{await shopRequest('patch-exchange',id,{expectedCount:count,free:false,currency:'EXPECT'});shopMessage='交換しました！';}catch(e){shopMessage=e.message;}finally{shopBusy=false;if(inShop())renderShop();}};row.append(exp);}
   list.append(row);
  }
  area.append(list);
 }
}
let streakState=null,streakBusy=false,streakMessage='',streakRankAt=0,streakRankBusy=false;
const ranking=el('section','streak-ranking');ranking.id='streakRanking';ranking.hidden=!streakEnabled;
const rankTitle=el('h2',null,'連勝ランキング'),rankRows=el('div','streak-rank-rows'),rankNote=el('small',null,'読み込み中…');
ranking.append(rankTitle,rankRows,rankNote);$('fumblezMenu').prepend(ranking);
const streakButton=el('button');streakButton.id='menuStreak';streakButton.type='button';streakButton.hidden=!streakEnabled;streakButton.append(el('strong',null,'WIN STREAK'),el('span',null,'ランダムCPUと連戦・最高連勝に挑戦'));$('menuCpu').before(streakButton);
streakButton.onclick=()=>showEditor('streak');
const streakPanel=el('section','streak-panel');streakPanel.id='streakPanel';streakPanel.hidden=true;
const streakStats=el('strong',null,'連勝 0 ／ 最高 0');streakStats.id='streakStats';
const streakInfo=el('p',null,'CPUは毎戦ランダム。自分のチームは固定。編成変更で連勝終了。');
const streakRewardInfo=el('p',null,'5連勝ごとに5 CHIP！ 連勝終了時にまとめて獲得。');streakRewardInfo.hidden=true;
const streakRewardNotice=el('strong',null,'');streakRewardNotice.id='streakRewardNotice';streakRewardNotice.hidden=true;streakRewardNotice.setAttribute('role','status');const streakStatus=el('p');streakStatus.id='streakStatus';streakStatus.setAttribute('role','status');
const streakActions=el('div','entry-actions');
const makeStreakButton=(id,label)=>{const b=el('button',null,label);b.id=id;b.type='button';streakActions.append(b);return b;};
const streakImport=makeStreakButton('streakImport','CPU BATTLEの自分の編成をコピー'),streakBest=makeStreakButton('streakBest','最高記録の編成'),streakEnd=makeStreakButton('streakEnd','連勝終了・編成変更'),streakRetry=makeStreakButton('streakRetry','再読み込み');
const streakView=makeStreakButton('streakLastCpu','最後のCPU編成を見る'),streakRematch=makeStreakButton('streakRematch','もう一度同じ相手と闘う');
const streakResultReview=el('div','streak-result-review entry-actions');streakResultReview.hidden=true;
const resultView=el('button',null,'最後のCPU編成を見る'),resultRematch=el('button',null,'もう一度同じ相手と闘う');
resultView.id='resultLastCpu';resultRematch.id='resultRematch';resultView.type=resultRematch.type='button';streakResultReview.append(resultView,resultRematch);resultRecord.after(streakResultReview);
const lastCpuDialog=el('dialog','custom-dialog last-cpu-dialog');lastCpuDialog.id='lastCpuDialog';
const lastCpuHead=el('div','patch-effect-header'),lastCpuTitle=el('strong',null,'最後のCPU編成'),lastCpuClose=el('button',null,'閉じる');
lastCpuClose.type='button';lastCpuClose.onclick=()=>lastCpuDialog.close();lastCpuHead.append(lastCpuTitle,lastCpuClose);
const lastCpuBody=el('div','last-cpu-body'),lastCpuFight=el('button','gold','もう一度同じ相手と闘う');lastCpuFight.type='button';lastCpuFight.id='lastCpuFight';
lastCpuDialog.append(lastCpuHead,lastCpuBody,lastCpuFight);document.body.append(lastCpuDialog);
function viewLastCpu(){
 const review=streakState?.lastOpponent;if(!review||streakState?.team||streakBusy)return;
 lastCpuTitle.textContent=review.streak+'連勝を止めたCPU編成';lastCpuBody.replaceChildren();
 for(const [i,slot] of review.black.entries()){
  const stats=machineStats(slot),row=el('article','last-cpu-slot'),art=el('div','last-cpu-art'),details=el('div','last-cpu-details');
  for(const [page,name] of [[MACHINE_PAGES[slot.machine][0],M[slot.machine]],[PILOT_PAGES[slot.pilot],P[slot.pilot]]]){const img=el('img');img.src=cardPath(page);img.alt=name;art.append(img);}
  details.append(el('strong',null,'POSITION '+(i+1)+'　'+M[slot.machine]+' / '+P[slot.pilot]),el('p',null,'HP '+stats.hp+' / DF '+stats.df+' / SP '+stats.sp),el('p',null,'パッチ：'+(PATCHES[slot.patch]?.name??'なし')));
  if(slot.machine==='knight'){
   if(review.rulesVersion>=17)details.append(el('p',null,'優先形態：'+(slot.formOrder??[1]).map(n=>formNames[n-1]).join(' → ')));
   else details.append(el('p',null,'形態配分：'+slot.forms.join(' / ')));
   for(let f=1;f<=3;f++)details.append(el('p',null,formNames[f-1]+' 攻撃 '+machineStats(slot,f).attack.join(' / ')+'　ダイス '+slot.formDice[f-1].join(' / ')));
  }else details.append(el('p',null,'攻撃：'+stats.attack.join(' / ')+'　ダイス配分：'+slot.dice.join(' / ')));
  if(slot.target)details.append(el('p',null,'攻撃対象：'+slot.target.map(n=>n+1).join(' → ')));
  if(Number.isInteger(slot.zarTarget))details.append(el('p',null,'ZAR継承先：POSITION '+(slot.zarTarget+1)));
  details.append(el('p',null,A[slot.pilot]??''));row.append(art,details);lastCpuBody.append(row);
 }
 lastCpuDialog.showModal();
}
function startStreakPractice(review=streakState?.lastOpponent){
 if(!review||streakBusy||streakState?.team)return;
 if(lastCpuDialog.open)lastCpuDialog.close();
 begin(review.black,review.white,null,null,false,review);
}
for(const b of [streakView,resultView])b.onclick=viewLastCpu;
for(const b of [streakRematch,resultRematch,lastCpuFight])b.onclick=()=>startStreakPractice();
streakPanel.append(streakStats,streakInfo,streakRewardInfo,streakRewardNotice,streakStatus,streakActions);$('editor').querySelector('.reference-heading').after(streakPanel);
// Validate only settings used by the currently selected machine.
// A prior machine's hidden allocations must never block a new challenge.
function streakDraftForStart(team){
 const cleaned=team.map(s=>{
  const out=structuredClone(s);
  if(out.machine==='knight')delete out.dice;
  else if(out.machine){delete out.forms;delete out.formDice;delete out.formOrder;}
  if(out.patch!=='zar')delete out.zarTarget;
  return out;
 });
 for(const [i,s] of cleaned.entries()){
  const valid=a=>a==null||Array.isArray(a)&&a.length===3&&a.every(n=>Number.isInteger(n)&&n>=0&&n<=10)&&a.reduce((n,v)=>n+v,0)===10;
  for(const [name,a] of [['通常ダイス配分',s.dice],['騎：形態配分',s.forms],...(Array.isArray(s.formDice)?s.formDice.map((a,j)=>[['壱式','弐式','参式'][j]+' ダイス配分',a]):[])]){
   if(!valid(a))throw Error('POSITION '+(i+1)+' の'+name+'を合計10にしてください。');
  }
 }
 return previewRules>=13?normalizeDraft(migrateStoredTeam(cleaned,previewRules),{rulesVersion:previewRules}):playerDraft(cleaned);
}
try{
 const saved=JSON.parse(localStorage.getItem('fumblez.streak.draft.v1'));
 // Retain visible incomplete allocations so they can be corrected, not silently replaced.
 if(!Array.isArray(saved)||saved.length!==4||!saved.every(s=>s&&typeof s==='object'&&!Array.isArray(s)))throw Error('invalid draft');
 drafts.streak=previewRules>=13?migrateStoredTeam(saved,previewRules):saved;
}catch{drafts.streak=structuredClone(drafts.white);}
function streakErrorMessage(e){
 const message=e?.message||'';
 const messages={upgrade_required:'新しいバージョンが公開されました。ページを再読み込みしてください。',arena_protection:'現在、通信量保護のため新しい連勝挑戦を開始できません。時間をおいて再試行してください。',streak_active:'すでに挑戦中の記録があります。再読み込みして続きから再開してください。',streak_inactive:'挑戦の状態が変わりました。再読み込みしてください。',invalid_allocation:'ダイス配分・形態配分は各合計10にしてください。',duplicate_machine:'機体の使用枚数を確認してください。',duplicate_pilot:'同じパイロットは1枚までです。',invalid_team:'4つのPOSITIONの編成を確認してください。',invalid_target:'攻撃対象の優先順位を確認してください。',invalid_slot:'編成を確認してください。',streak_match_missing:'対戦記録が変わりました。再読み込みしてください。'};
 if(messages[message])return messages[message];
 if(e?.name==='AbortError'||e?.name==='TypeError'||e?.name==='SyntaxError')return '通信に失敗しました。編成を保持しています。再試行してください。';
 return message||'開始できませんでした。再試行してください。';
}
async function streakRequest(mode,extra={}){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{const r=await fetch(location.origin+'/arena-api',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',cache:'no-store',signal:controller.signal,body:JSON.stringify({action:'fumblez-streak',mode,...extra,...(previewRules>=3?{clientRulesVersion:previewRules}:{})})});const data=await r.json();if(!r.ok)throw Error(r.status===403||r.status===401?'PLAYER登録・ログインが必要です':data.error||'通信エラー');return data;}finally{clearTimeout(timer);}
}
async function loadStreakRanking(force=false){
 if(!streakEnabled||streakRankBusy||(!force&&Date.now()-streakRankAt<60000))return;
 streakRankBusy=true;
 try{const data=await streakRequest('ranking');rankRows.replaceChildren();
 for(const p of data.top??[]){const row=el('div','streak-rank-row'),img=el('img');img.alt='';img.loading='lazy';img.src='https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-icons/'+(/^(guest|king|attendant|guard|fighter|knight|scholar|general|officer|emperor|cannon|sword|shield)$/.test(p.icon)?p.icon:'guest')+'.webp';row.append(el('span','streak-rank-no',String(p.rank)),img,el('span','streak-rank-name',p.name),el('strong',null,p.streak+'連勝'));rankRows.append(row);}
 rankNote.textContent=rankRows.childElementCount?'最高連勝記録':'まだ記録がありません';streakRankAt=Date.now();
 }catch{rankNote.textContent='ランキングを取得できません';}finally{streakRankBusy=false;}
}
function syncStreakEditor(){
 if(menuMode!=='streak')return;
 const active=!!streakState?.team;
 streakStats.textContent='連勝 '+(streakState?.current??0)+' ／ 最高 '+(streakState?.best??0);
 const reward=streakState?.reward,amount=5*Math.floor((streakState?.current??0)/5);
 streakRewardInfo.hidden=streakState?.rewardEnabled!==true;streakRewardNotice.hidden=streakState?.rewardEnabled!==true||!(active||reward?.chips>0);streakRewardNotice.textContent=active?'終了時の報酬：'+amount+' CHIP':reward?reward.streak+'連勝！ ＋'+reward.chips+' CHIP獲得！':'';
 streakStatus.textContent=streakBusy?'通信中…':streakMessage||(streakState?.pending?'対戦を中断しています。同じ対戦を再開できます。':active?(expansionEnabled&&(streakState.rulesVersion??1)<2?'旧カードプールで連勝中（挑戦終了まで固定）':'挑戦中の編成を固定しています'):'新しい挑戦の編成を設定してください');
 $('slots').inert=streakBusy||!streakState||active;$('reset').disabled=streakBusy||!streakState||active;
 $('start').disabled=streakBusy||!streakState;$('start').textContent=streakBusy?'通信中…':streakState?.pending?'対戦を再開':active?'NEXT BATTLE':'CHALLENGE START';
 streakEnd.hidden=!active;streakEnd.disabled=streakBusy;
 streakImport.hidden=active;streakBest.hidden=active||!streakState?.bestTeam;streakImport.disabled=streakBusy||!streakState;streakBest.disabled=streakBusy;
 streakView.hidden=streakRematch.hidden=active||!streakState?.lastOpponent;streakView.disabled=streakRematch.disabled=streakBusy;streakRetry.hidden=!!streakState&&!streakMessage;streakRetry.disabled=streakBusy;$('menuBack').disabled=streakBusy;editorSwitch.disabled=streakBusy;
}
function applyStreak(data){if(data.reward?.chips>0&&!streakState?.reward)void readShop();streakState=data;streakMessage='';if(data.team)drafts.streak=structuredClone(data.team);}
async function readStreak(){
 if(streakBusy)return;streakBusy=true;syncStreakEditor();
 try{applyStreak(await streakRequest('read'));}catch(e){streakState=null;streakMessage=streakErrorMessage(e);}
 finally{streakBusy=false;if(menuMode==='streak'){renderEditor();refreshEntryPanel();}}
}
async function launchStreak(){
 if(streakBusy||!streakState||menuMode!=='streak')return;
 streakBusy=true;setError('対戦を準備中…');syncStreakEditor();$('again').disabled=true;$('exit').disabled=true;syncBattleExit();
 try{
 const data=streakState.pending?streakState:streakState.team?await streakRequest('next'):await streakRequest('start',{team:streakDraftForStart(drafts.streak)});
 applyStreak(data);
 if(!data.pending||!data.team)throw Error('対戦を開始できません');
 setError('');begin([],data.team,data.pending.seed,data.pending);
 }catch(e){streakMessage=streakErrorMessage(e);setError(streakMessage);resultRecord.textContent=streakMessage;resultRecord.hidden=false;$('again').disabled=false;}
 finally{streakBusy=false;$('exit').disabled=false;syncBattleExit();syncStreakEditor();}
}
async function settleStreak(){
 if(streakBusy||!streakState?.pending||menuMode!=='streak')return;
 streakBusy=true;$('again').disabled=true;$('exit').disabled=true;syncBattleExit();resultRecord.hidden=false;resultRecord.textContent='記録を保存中…';
 const old=streakState.best;
 try{const id=streakState.pending.id;applyStreak(await streakRequest('finish',{id}));forgetCheckpoint(id);const won=streakState.last?.winner==='white';resultRecord.textContent=(streakState.best>old?'NEW RECORD！ ':'')+(won?streakState.current+'連勝！':streakState.reward?streakState.reward.streak+'連勝で終了':'連勝終了')+' ／ 最高 '+streakState.best+(streakState.reward?.chips>0?' ／ ＋'+streakState.reward.chips+' CHIP獲得！':'');$('again').textContent=won?'NEXT':'再挑戦';streakResultReview.hidden=won||!streakState.lastOpponent;streakRankAt=0;}
 catch(e){resultRecord.textContent='保存できません。再試行してください';$('again').textContent='再試行';}
 finally{streakBusy=false;$('again').disabled=false;$('exit').disabled=false;syncBattleExit();syncStreakEditor();}
}
streakRetry.onclick=()=>void readStreak();
streakImport.onclick=()=>{if(streakBusy||streakState?.team)return;drafts.streak=structuredClone(drafts.white);save();renderEditor();};
streakBest.onclick=()=>{if(streakBusy||streakState?.team||!streakState?.bestTeam)return;drafts.streak=previewRules>=13?migrateStoredTeam(streakState.bestTeam,previewRules):structuredClone(streakState.bestTeam);save();renderEditor();};
streakEnd.onclick=async()=>{if(streakBusy||!streakState?.team||!confirm('現在の連勝を終了して編成を変更しますか？ 最高記録は残ります。'))return;streakBusy=true;syncStreakEditor();try{const id=streakState.pending?.id;applyStreak(await streakRequest('end'));forgetCheckpoint(id);}catch(e){streakMessage=e.message;}finally{streakBusy=false;renderEditor();refreshEntryPanel();}};
const editorSwitch=el('button','gold');editorSwitch.id='editorSwitch';editorSwitch.type='button';
const editorNav=el('nav','reference-nav');editorNav.setAttribute('aria-label','編成画面の切り替え');editorNav.hidden=!menuEnabled||!entryEnabled;editorNav.append(editorSwitch);$('editor').querySelector('.reference-nav').before(editorNav);
editorSwitch.onclick=()=>void leaveEditor(menuMode==='team'?'cpu':'team');
// Render from the module so the new UI also works with the previous deployed
// Worker HTML during the assets-first rollout.
$('arenaEntry').innerHTML='<h2>ARENA 出撃準備</h2><p id="entryStatus" role="status">登録状態を確認中…</p><p>編成は自動保存されます。出撃準備 ON のとき、オンライン中に自動出場の候補になります。</p><p id="entryDirty" role="status"></p><div class="entry-actions entry-simple"><button id="entryEnable" class="gold" type="button" disabled>出撃準備 ON</button><button id="entryDisable" type="button" hidden disabled>出撃準備 OFF</button><button id="entryRefresh" type="button" hidden>再試行</button></div><p><a id="entryArenaLink" href="/arena">ARENAへ</a></p>';
$('entryArenaLink').href=location.origin+'/arena';
// Copy the configured CPU editor draft, not the randomly completed battle.
// Use a separate clone and save automatically just like an ordinary edit.
const cpuImport=el('section','cpu-team-import');
cpuImport.id='cpuTeamImport';cpuImport.hidden=true;
const importActions=el('div','entry-actions');
const importButtons={};
const cpuImportNote=el('p',null,'未指定の項目はRANDOMのまま読み込みます。');
cpuImportNote.id='cpuImportStatus';cpuImportNote.setAttribute('role','status');
let cpuImportBusy=false;
for(const [side,label] of [['white','自分の編成'],['black','CPUの編成']]){
 const b=el('button',null,label);b.type='button';b.id=side==='white'?'importCpuWhite':'importCpuBlack';importActions.append(b);importButtons[side]=b;
 b.onclick=async()=>{
  if(menuMode!=='team'||!entry||leavingTeam||cpuImportBusy)return;
  cpuImportBusy=true;cpuImportNote.textContent=label+'を確認中…';refreshEntryPanel();
  try{
   if(expansionEnabled&&!cardWallet){await readShop();if(!cardWallet)throw Error('wallet_unavailable');}
   if(menuMode!=='team'||!entry||leavingTeam)return;
   const raw=structuredClone(drafts[side]),adjustments=[],used={};
   if(previewRules>=13){
    const allowed=availablePilots();
    const valid=a=>a==null||Array.isArray(a)&&a.length===3&&a.every(n=>Number.isInteger(n)&&n>=0&&n<=10)&&a.reduce((n,v)=>n+v,0)===10;
    for(const [i,slot] of raw.entries()){
     if(slot.machine==='knight'){delete slot.dice;if(slot.formDice!=null){if(!Array.isArray(slot.formDice)||slot.formDice.length!==3){delete slot.formDice;adjustments.push('POSITION '+(i+1)+' ダイスをRANDOM');}else slot.formDice=slot.formDice.map(a=>valid(a)?a:(adjustments.push('POSITION '+(i+1)+' ダイスをRANDOM'),null));}}
     else if(slot.machine){delete slot.forms;delete slot.formDice;delete slot.formOrder;if(!valid(slot.dice)){delete slot.dice;adjustments.push('POSITION '+(i+1)+' ダイスをRANDOM');}}
     if(slot.machine==='knight'&&previewRules>=21){slot.formOrder=normalizeKnightPriority(slot.formOrder,valid(slot.forms)?slot.forms:null);delete slot.forms;}
     if(slot.pilot&&!allowed.includes(slot.pilot)){
      const original=slot.pilot,base=pilotIdentity(original);
      if(base!==original&&allowed.includes(base))slot.pilot=base;else delete slot.pilot;
      adjustments.push('POSITION '+(i+1)+' 未交換パイロットを'+(slot.pilot?'通常版':'RANDOM')+'に変更');
     }
     if(slot.patch){const n=used[slot.patch]??0;if(n>=(cardWallet?.patches?.[slot.patch]??0)){delete slot.patch;adjustments.push('POSITION '+(i+1)+' 未所持パッチを外しました');}else used[slot.patch]=n+1;}
     if(slot.patch!=='zar')delete slot.zarTarget;
    }
   }
   const next=playerDraft(raw);
   let same=false;try{same=JSON.stringify(next)===JSON.stringify(playerDraft(drafts.arena));}catch{}
   if(!same){drafts.arena=structuredClone(next);renderEditor();save();}
   else if(entryDirty())queueAutosave();
   cpuImportNote.textContent=label+(same?'と同じ編成です。':'を読み込みました。')+(adjustments.length?' '+adjustments.join('。')+'。':'');
  }catch(e){
   cpuImportNote.textContent=e.message==='wallet_unavailable'?'所持カード・パッチを確認できません。再試行してください。':'CPU戦の編成を読み込めません。元の編成を保持しています。';
  }finally{cpuImportBusy=false;refreshEntryPanel();}
 };
}
cpuImport.append(el('h2',null,'CPU BATTLEから読み込む'),importActions,cpuImportNote);
$('editor').insertBefore(cpuImport,$('slots'));
 const bestImport=el('section','cpu-team-import');bestImport.id='streakTeamImport';bestImport.hidden=true;
 const bestImportButton=el('button',null,'最高連勝時の自分の編成をコピー');bestImportButton.id='importStreakBest';bestImportButton.type='button';
 const bestImportActions=el('div','entry-actions');bestImportActions.append(bestImportButton);
 const bestImportNote=el('p',null,'機体・パイロット・戦闘設定を出撃チームにコピーします。');bestImportNote.setAttribute('role','status');
 bestImport.append(el('h2',null,'WIN STREAKから読み込む'),bestImportActions,bestImportNote);
 $('editor').insertBefore(bestImport,$('slots'));
 bestImportButton.onclick=async()=>{
  if(menuMode!=='team'||!entry||leavingTeam||!streakEnabled)return;
  leavingTeam=true;refreshEntryPanel();bestImportNote.textContent='連勝記録を読み込み中…';
  let imported=false;
  try{
   const data=await streakRequest('read');
   if(!data.bestTeam||!(data.best>0)){bestImportNote.textContent='まだ連勝記録がありません。';return;}
   const team=playerDraft(data.bestTeam);
   if(!confirm('最高'+data.best+'連勝の編成で出撃チームを上書きしますか？')){bestImportNote.textContent='読み込みをキャンセルしました。';return;}
   drafts.arena=structuredClone(team);renderEditor();save();imported=true;
   bestImportNote.textContent='最高'+data.best+'連勝の編成を読み込みました。';
  }catch(e){bestImportNote.textContent=previewRules>=13&&/unowned|patch_inventory/.test(e.message)?'未交換のカード・パッチがあります。TEAM EDITには交換済みのものが必要です。':'連勝記録を読み込めません。再試行してください。';}
  finally{leavingTeam=false;refreshEntryPanel();if(imported)void flushAutosave();}
 };
// Reverse imports: read registered teams without changing entry readiness or streak state.
const practiceImport=el('details','cpu-team-import');practiceImport.id='practiceTeamImport';practiceImport.hidden=true;
const practiceImportTitle=el('summary',null,'他のモードから編成を読み込む');
const practiceImportActions=el('div','entry-actions'),practiceImportNote=el('p',null,'');practiceImportNote.setAttribute('role','status');
let practiceImportBusy=false,practiceImportMessage='';
const practiceButtons=[];
for(const [id,label,available] of [['arena','TEAM EDITの出撃編成',entryEnabled],['streak','WIN STREAKの現在の編成',streakEnabled],['best','WIN STREAKの最高記録',streakEnabled]]){
 if(!available)continue;
 const b=el('button',null,label);b.type='button';b.id='practiceImport-'+id;practiceImportActions.append(b);practiceButtons.push(b);
 b.onclick=()=>void importPracticeTeam(id);
}
practiceImport.append(practiceImportTitle,practiceImportActions,practiceImportNote);$('editor').insertBefore(practiceImport,$('slots'));
async function importPracticeTeam(source){
 if(menuMode!=='cpu'||practiceImportBusy||!['white','black'].includes(editing))return;
 const side=editing;
 practiceImportBusy=true;practiceImportMessage='読み込み中…';refreshEntryPanel();
 try{
  let raw;
  if(source==='arena'){
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
   try{
    const response=await fetch(location.origin+'/arena-api',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',cache:'no-store',signal:controller.signal,body:JSON.stringify({action:'fumblez-entry',mode:'read',...(previewRules>=4?{clientRulesVersion:previewRules}:{})})});
    if(!response.ok)throw Error('read_failed');
    const data=await response.json();if(data.recoveryRequired)throw Error('recovery_required');raw=data.team;
   }finally{clearTimeout(timer);}
  }else{
   const data=await streakRequest('read');
   if(source==='best'&&(!data.bestTeam||!(data.best>0)))throw Error('no_best');
   raw=source==='best'?data.bestTeam:data.team??drafts.streak;
  }
  const next=normalizeDraft(previewRules>=13?migrateStoredTeam(raw,previewRules):raw,{rulesVersion:previewRules,allowedPilots:expansionEnabled?(side==='black'?availableCpuPilots():previewRules>=13?ALL_PILOTS:availablePilots()):null,patchInventory:patchesEnabled&&side==='white'&&previewRules<13?cardWallet?.patches??{}:null});
  if(!next.some(s=>s.machine||s.pilot))throw Error('empty_team');
  if(menuMode!=='cpu'||editing!==side)return;
  const name=side==='white'?'自分（WHITE）':'CPU（BLACK）';
  if(!confirm(name+'の編成を上書きしますか？ 元の編成は変更しません。')){practiceImportMessage='読み込みをキャンセルしました。';return;}
  // Explicit stock/no-patch settings prevent CPU auto-customization from changing a copied team.
  drafts[side]=structuredClone(next.map(s=>side==='black'&&manualCpuSetup&&s.machine?{...s,customization:s.customization??null,patch:s.patch??null}:s));
  save();renderEditor();practiceImportMessage=name+'に編成を読み込みました。';
 }catch(e){practiceImportMessage=e.message==='no_best'?'まだ連勝記録がありません。':e.message==='empty_team'?'読み込める編成がありません。':e.message==='recovery_required'?'TEAM EDITで旧編成を確認してください。':'編成を読み込めません。元の設定は保持しています。';}
 finally{practiceImportBusy=false;refreshEntryPanel();}
}
function entryDirty(){
 if(!entry)return false;
 try{return JSON.stringify(playerDraft(drafts.arena))!==JSON.stringify(entry.team);}catch{return true;}
}
function refreshEntryPanel(){
 const teamMode=entryEnabled&&menuMode==='team';
 const practiceMode=menuMode==='cpu'&&menuEnabled&&practiceButtons.length>0;
 practiceImport.hidden=!practiceMode;
 practiceImportNote.textContent=practiceImportMessage||((editing==='black'?'CPU（BLACK）':'自分（WHITE）')+'にコピーします。');
 for(const b of practiceButtons)b.disabled=practiceImportBusy;
 $('whiteTab').disabled=practiceImportBusy;$('blackTab').disabled=practiceImportBusy;

 streakPanel.hidden=menuMode!=='streak';
 $('arenaEntry').hidden=!teamMode;
 cpuImport.hidden=!teamMode;
 bestImport.hidden=!teamMode||!streakEnabled;bestImportButton.disabled=!entry||leavingTeam;
 for(const b of Object.values(importButtons))b.disabled=!entry||leavingTeam||cpuImportBusy;
 $('slots').inert=practiceImportBusy||teamMode&&(!entry||leavingTeam);
 $('reset').disabled=practiceImportBusy||teamMode&&(!entry||leavingTeam);
 $('menuBack').disabled=practiceImportBusy||teamMode&&leavingTeam;
 editorSwitch.textContent=teamMode?'CPU BATTLEへ':'TEAM EDITへ';
 editorSwitch.disabled=practiceImportBusy||teamMode&&leavingTeam;
 if(menuMode==='streak'){syncStreakEditor();return;}
 $('start').disabled=practiceImportBusy;$('start').textContent='BATTLE START';
 if(!teamMode)return;
 const dirty=entryDirty();
 $('entryStatus').dataset.ready=String(entry?.ready===true);
 $('entryStatus').textContent=entry?(entry.ready?'出撃準備 ON':'出撃準備 OFF'):(entryBusy?'登録編成を読み込み中…':'登録編成を確認できません');
 $('entryDirty').textContent=entryMessage||(entry?(entryBusy?'同期中…':dirty?'自動保存中…':'自動保存済み'):'');
 $('entryEnable').hidden=!entry||entry.ready;
 $('entryEnable').disabled=entryBusy||!entry||leavingTeam;
 $('entryDisable').hidden=!entry||!entry.ready;
 $('entryDisable').disabled=entryBusy||!entry||leavingTeam;
 $('entryRefresh').hidden=entryBusy||(!entryMessage&&!!entry);
 $('entryRefresh').disabled=entryBusy||leavingTeam;
}
function queueAutosave(){
 entryMessage='';clearTimeout(saveTimer);
 if(menuMode!=='team'||!entry)return;
 saveTimer=setTimeout(()=>{saveTimer=null;void flushAutosave();},250);
 refreshEntryPanel();
}
// Serialize writes. A successful older snapshot never replaces newer edits.
function entryAction(mode){
 if(entryTask)return entryTask;
 if(menuMode!=='team')return Promise.resolve(false);
 let team;
 if(['save','enable'].includes(mode)){
  try{team=playerDraft(drafts.arena);}catch(e){entryMessage='配分などの設定を確認してください。変更はまだ送信されていません。';refreshEntryPanel();return Promise.resolve(false);}
 }
 entryBusy=true;entryMessage='';refreshEntryPanel();
 entryTask=(async()=>{
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);
  try{
   const r=await fetch(location.origin+'/arena-api',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',cache:'no-store',signal:controller.signal,body:JSON.stringify({action:'fumblez-entry',mode,...(previewRules>=4?{clientRulesVersion:previewRules}:{}),...(team?{team}:{})})});
   const data=await r.json();
   if(!r.ok)throw Error([401,403].includes(r.status)?'PLAYERでログインしてください':data.error||'通信エラー');
   if(typeof data.ready!=='boolean'||!Array.isArray(data.team)||data.team.length!==4)throw Error('応答を確認できません');
   const normalized=normalizeDraft(data.team,{rulesVersion:previewRules});
   entry={...data,team:normalized};
   if(data.recoveryRequired)entryMessage='旧編成の一部を読み込めませんでした。表示中の編成を確認・編集してから保存してください。';
   if(mode==='read'){drafts.arena=structuredClone(normalized);if(menuMode==='team'&&editing==='arena')renderEditor();}
   return true;
  }catch(e){entryMessage='通信を確認できません。変更を保持しています。再試行してください。';return false;}
  finally{clearTimeout(timeout);entryBusy=false;entryTask=null;refreshEntryPanel();}
 })();
 return entryTask;
}
async function flushAutosave(){
 clearTimeout(saveTimer);saveTimer=null;
 if(entryTask){if(!await entryTask)return false;}
 while(menuMode==='team'&&entry&&entryDirty()){
  if(!await entryAction('save'))return false;
 }
 return true;
}
async function toggleEntry(mode){
 clearTimeout(saveTimer);saveTimer=null;
 if(entryTask||!entry||leavingTeam)return;
 if(!await entryAction(mode))return;
 if(entryDirty())void flushAutosave();
}
$('entryEnable').onclick=()=>void toggleEntry('enable');
$('entryDisable').onclick=()=>void toggleEntry('disable');
$('entryRefresh').onclick=()=>entry&&entryDirty()?void flushAutosave():void entryAction('read');
// Do not silently lose unsynchronized or invalid changes on a full page exit.
window.addEventListener('beforeunload',e=>{
 if(menuMode==='team'&&entryDirty()){e.preventDefault();e.returnValue='';}
});
function cardSummary(c){
 if(c.kind==='pilot')return c.effect+(c.locked?'\n交換限定カード':'');
 return 'HP '+c.hp+' / DF '+c.df+' / SP '+c.sp+'\n攻撃（1・2・3個）：'+c.attack.join(' / ')+'\n'+(c.id==='knight'?(c.limit===1?'3形態で合計1機':'3形態で1機・'+c.limit+'機まで'):c.limit+'枚まで');
}
// RULE uses real card art and HTML diagrams, not generated posters.
// Examples illustrate the live auto-battle rules, not future manual PvP.
function ruleCard(kind,id,form=0,dead=false){
 const item=el('div','rule-card'+(dead?' rule-dead':''));
 const name=kind==='pilot'?P[id]:M[id]+(id==='knight'?'・'+formNames[form]:'');
 const img=el('img');img.alt=dead?'撃破済み '+name:name;img.loading='lazy';
 img.src=dead?'./card-back.webp':cardImage(kind==='pilot'?PILOT_PAGES[id]:MACHINE_PAGES[id][form]);
 item.append(img,el('span',null,dead?'撃破':name));return item;
}
function ruleDice(faces){
 const row=el('div','rule-dice');
 for(const n of faces){
  const die=el('span','rule-die'+(n===1?' rule-critical':n===6?' rule-fumble':''));die.setAttribute('aria-label',String(n));
  for(const [x,y] of PIPS[n]){const dot=el('i');dot.style.left=x+'%';dot.style.top=y+'%';die.append(dot);}
  row.append(die);
 }
 return row;
}
function ruleFigure(title){const f=el('figure','rule-figure');f.append(el('figcaption',null,title));return f;}
function ruleNote(f,t){f.append(el('div','rule-note',t));}
function ruleFlow(f,...steps){const row=el('div','rule-flow');steps.forEach((t,i)=>{if(i)row.append(el('span','rule-arrow','→'));row.append(el('span','rule-step',t));});f.append(row);}
function ruleVersus(f,a,b,result){
 const row=el('div','rule-versus');row.append(ruleDice(a),el('span','rule-vs','VS'),ruleDice(b),el('strong','rule-result',result));f.append(row);
}
function ruleDiagram(index){
 const root=el('div','rule-diagrams');
 const add=t=>{const f=ruleFigure(t);root.append(f);return f;};
 if(index===0){
  let f=add('黒と白の2人対戦・各陣営4機');
  const grid=el('div','rule-board');grid.append(el('div','rule-side black','BLACK / 黒陣営'),el('div','rule-side white','WHITE / 白陣営'));
  const black=[['bull','general'],['gil','guard'],['emperor','emperor'],['fan','soldier']];
  const white=[['arkin','king'],['arts','knight'],['jake','guard'],['ray','officer']];
  for(let i=0;i<4;i++)grid.append(ruleCard('pilot',black[i][0]),ruleCard('machine',black[i][1]),ruleCard('machine',white[i][1]),ruleCard('pilot',white[i][0]));
  f.append(grid);ruleNote(f,'黒は左、白は右。中央が機体、外側がパイロット。');
  f=add('自動戦闘の流れ');ruleFlow(f,'編成','BATTLE START','自動戦闘');ruleNote(f,'BATTLE STARTを押すと戦闘は自動で進む。');
 }else if(index===1){
  let f=add('2段目の騎が使える能力（例）');
  const grid=el('div','rule-neighbors');
  [['bull','king','攻撃値＋50'],['arkin','knight','6 → 1（条件あり）'],['gil','guard','DF＋50'],['jake','soldier','範囲外']].forEach(([p,m,t],i)=>{
   const row=el('div','rule-neighbor'+(i<3?' shared':'')+(i===1?' active':''));
   row.append(el('span','rule-position',String(i+1)),ruleCard('machine',m),ruleCard('pilot',p),el('strong',null,t));grid.append(row);
  });f.append(grid);ruleNote(f,'自分・直上・直下の生存パイロットを共有。4段目の能力は2段目には届かない。');
  f=add('隣が撃破されたら');const row=el('div','rule-pair');row.append(ruleCard('pilot','bull',0,true),ruleCard('machine','king',0,true),ruleCard('machine','knight'),ruleCard('pilot','arkin'));f.append(row);ruleNote(f,'上の段が撃破されるとブルの＋50を失う。位置は詰めない。');
  f=add('行動順');ruleFlow(f,'SPが高い','同SPなら上段','同段なら白');
  if(previewRules>=18){f=add('どの敵を攻撃する？');ruleFlow(f,'正面の敵','いなければ近い敵','同距離なら上');ruleNote(f,'例：2番機の正面が撃破済みなら、1番と3番が生存している場合は1番を狙う。位置は詰めない。ハンター・暴走の特殊効果は例外。');}
 }else if(index===2){
  const f=add('10回分の配分：1個を3回・2個を3回・3個を4回');
  const bag=el('div','rule-bag');[1,1,1,2,2,2,3,3,3,3].forEach(n=>bag.append(el('span','rule-token','×'+n)));f.append(bag);
  ruleFlow(f,'シャッフル','1回ずつ使用','10回で再シャッフル');ruleNote(f,'例：3個 → 1個 → 2個 …。出目ではなく、振る個数を設定する。');
  const k=add('騎は4組の設定');ruleFlow(k,previewRules>=21?'優先形態':'形態の配分','形態ごとのダイス配分');const row=el('div','rule-pair');for(let i=0;i<3;i++)row.append(ruleCard('machine','knight',i));k.append(row);
 }else if(index===3&&previewRules>=15){
  let f=add('① 6が出たら失敗（Fumble）！');ruleVersus(f,[2,3],[2,6],'左の勝ち');ruleVersus(f,[6],[6,4],'両方6 → 振り直し');
  f=add('② 6がなければ、多く振った方が勝ち！');ruleVersus(f,[2,4,5],[2,3],'左の勝ち（3個 ＞ 2個）');
  f=add('③ 同じ個数なら、出目の合計が小さい方が勝ち！');ruleVersus(f,[2,3],[4,5],'左の勝ち（5 ＜ 9）');ruleVersus(f,[2,4],[3,3],'合計も同じ → 振り直し');
  f=add('④ 1が出たら攻撃＋50（Critical）！');ruleVersus(f,[1,3],[4,5],'左の勝ち・攻撃＋50');ruleNote(f,'1が2個なら＋100。');
 }else if(index===3){
  let f=add(previewRules>=13?'多く振った方が勝ち（双方6なし）':'ダイス個数の三すくみ（双方6なし）');
  const cycle=el('div','rule-cycle');for(const [a,b] of (previewRules>=13?[[3,2],[2,1],[3,1]]:[[3,2],[2,1],[1,3]])){const r=el('div','rule-count-win');r.append(el('strong',null,a+'個'),el('span',null,'勝ち ＞'),el('span',null,b+'個'));cycle.append(r);}f.append(cycle);
  f=add('同じ個数なら合計が小さい方が勝ち');ruleVersus(f,[2,3],[4,5],'左の勝ち（5 ＜ 9）');ruleVersus(f,[2,4],[3,3],'あいこ（6 ＝ 6）');
  f=add('Critical / Fumble');ruleVersus(f,[1,3],[2,6],'左の勝ち・攻撃値＋50');ruleVersus(f,[6],[6,4],'双方Fumble → 振り直し');
  f=add('出目変換は元の出目から一度だけ');const row=el('div','rule-versus');row.append(ruleDice([6,6,6]),el('span','rule-vs','→'),ruleDice([1,1,1]),el('strong','rule-result','アーキン：＋150'));f.append(row);ruleNote(f,'変換した1をファンが再変換することはない。');
 }else if(index===4){
  const f=add('実効SPの計算例');
  const row=el('div','rule-stat-pair');row.append(ruleCard('machine','general'),el('div','rule-stat','将：SP8 / DF50\nDF差100 → SP＋2\n実効SP10'),ruleCard('machine','knight'),el('div','rule-stat','騎：SP3 / DF150\n実効SP3'));f.append(row);
  ruleNote(f,previewRules>=13?'DF差50ごとに低DF側の実効SP＋1。命中判定と連続行動に使用。':'DF差50ごとに低DF側の実効SP＋1。基本の行動順は変わらない。');
  const g=add('通常判定の勝者が遅い場合');ruleFlow(g,'騎が勝利','SP差7',previewRules>=21?'命中判定 3＋3＋3個':previewRules>=13?'命中判定 3＋3個':'命中判定 3＋3＋1個');const ok=el('div','rule-hit');ok.append(ruleDice([2,3,4]),el('strong','rule-result','6なし → 次の命中判定へ'));g.append(ok);const hit=el('div','rule-hit');hit.append(ruleDice([2,6,4]),el('strong','rule-result','6あり → 勝敗逆転'));g.append(hit);ruleNote(g,previewRules>=15?'途中で6が出たら逆転（変換後の出目で判定）。Fumble負けでは通常の命中判定なし。':'途中で6が出たら逆転（変換後の出目で判定）。片方だけFumbleで決着した時は命中判定なし。');
   if(previewRules>=13){const h=add('SP差で連続行動');ruleNote(h,'SP差0以下：1回 ／ 1～3：2回 ／ 4以上：3回（同じ敵と交戦）');ruleFlow(h,'実効SP差4','1回目','2回目','3回目');if(previewRules<15){const a=add('ACCEL：攻撃を当てると加速！');ruleFlow(a,'SP3','命中 → SP5','反撃命中 → SP7');ruleNote(a,'実際にダメージを与えた時だけSP＋2。');}}
 }else if(index===5){
  let f=add('通常攻撃の計算例');ruleFlow(f,'攻撃値300','Critical＋50','相手DF −100');const n=el('strong','rule-big','250 ダメージ');f.append(n);
  f=add('HP50でも本来のダメージを表示');ruleFlow(f,'HP 50','−250','HP 0');ruleNote(f,'直接ダメージはDFを無視。HP0で撃破、回復は初期HPを超えても有効。');
  f=add('皇帝の能力は直後に発動');const row=el('div','rule-hit');row.append(ruleCard('pilot','emperor'),el('div','rule-stat','相手にダメージ\n↓\n自分のHP＋50'));f.append(row);
   if(previewRules>=13&&previewRules<15){f=add('RAGE：怒りを次の攻撃へ');ruleFlow(f,'バーン50','自傷50','RAGE＋100');ruleFlow(f,'攻撃値300','RAGE＋100','攻撃値400');ruleNote(f,'通常攻撃でダメージを与えると全消費。回避・完全吸収・回復では減らない。');}
 }else if(index===6){
  if(previewRules>=21){
   let f=add('SPで変形！');ruleFlow(f,previewRules>=22?'相手より実効SPが高い':'相手よりSPが高い','弐式・参式');ruleFlow(f,previewRules>=22?'相手以下の実効SP':'相手以下のSP','壱式');ruleNote(f,previewRules>=22?'攻撃・防御のどちらでも、DF差などを含む命中判定と同じ実効SPで決まる。':'攻撃・防御のどちらでも、交戦開始時のSPで決まる。');
   f=add('弐式優先の例');ruleFlow(f,'弐式','参式','弐式');ruleFlow(f,'弐式','壱式','弐式');ruleNote(f,'弐式・参式は同じ形態を連続使用できない。壱式を挟むと優先形態に戻る。形態は壊れない。');
  }else{
  let f=add(previewRules>=17?'変形順を決めよう':'戦闘参加時に形態を自動抽選');const row=el('div','rule-pair');for(let i=0;i<3;i++)row.append(ruleCard('machine','knight',i));f.append(row);ruleNote(f,previewRules>=17?'攻撃する時も、攻撃される時も指定順で変形。HPは引き継ぎ、あいこ中は維持。':'攻撃する時も、攻撃される時も抽選。HPは引き継ぎ、あいこ中は維持。');
  f=add(previewRules>=17?'弐式で交戦した例':'弐式でダメージを受けた例');const g=el('div','rule-pair');g.append(ruleCard('machine','knight',1),el('span','rule-arrow','→'),ruleCard('machine','knight',0));f.append(g);
  const lost=el('div','rule-pair');for(let i=0;i<3;i++){const c=ruleCard('machine','knight',i);if(i===1){c.classList.add('rule-unavailable');c.append(el('b','rule-cross','×'));}lost.append(c);}f.append(lost);ruleNote(f,previewRules>=17?'弐式は使用終了。次は指定順で進み、残りがなければ壱式。0にした形態は使わない。':'弐式は使用不能。壱式・参式は5回ずつ再配分。回復しても弐式は戻らない。');if(previewRules>=16)ruleNote(f,'ただしZARで復活した時は、すべての形態が戻る。');}
 }else if(index===9){
  let f=add('ACCEL：攻撃を当てると加速');ruleFlow(f,'SP3','命中 → SP5','反撃命中 → SP7');
  f=add('RAGE：受けた能力ダメージや自傷を攻撃に変える');ruleFlow(f,'直接ダメージ50','自傷50','RAGE＋100');ruleFlow(f,'攻撃値300','RAGE＋100','攻撃値400');
 }else if(index===7){
  let f=add('ARENAに出場するまで');ruleFlow(f,'PLAYER登録','TEAM EDIT','出撃準備 ON');ruleNote(f,'編成は自動保存。オンライン中に抽選対象になる。');
  f=add('観戦の流れ');ruleFlow(f,'編成公開','30秒で予想','自動戦闘');ruleNote(f,previewRules>=13?'予想しなくても観戦可能。通常CPU BATTLEは報酬なし。WIN STREAKは5連勝ごとに5 CHIP。':'予想しなくても観戦可能。CPU戦は報酬なし。');
 }
 return root;
}
// Short, paged onboarding; detailed RULE remains available by choice.
const GUIDE_PAGES=[
 [["パイロットと機体を","組み合わせよう！"],'機体1枚とパイロット1枚で1組だ。'],
 [["それぞれのパイロットには","効果があるぞ！"],'例えばブルは機体の攻撃値を50増やす！'],
 [["攻撃する側を決める","ダイスロール！"],'騎・壱式は、多く振るほど攻撃値が高くなるぞ！'],
 [["でも、6には","気をつけよう！"],'多く振るほど6が出やすくなるぞ！'],
 [["ダイスで勝負だ！"],previewRules>=13?'勝った側が攻撃のチャンスを得るぞ！':'同じ個数を振ったら、出目の合計が小さい側が勝ち。'],
 [previewRules>=19?["相手を全滅させれば勝利！"]:["相手の4機を倒せば勝利！"],'お気に入りの機体とパイロットで4機部隊を作ろう！ 戦闘は自動で進むぞ。']
];
const guideKey=previewRules>=13?'fumblez.guide.completed.v13':'fumblez.guide.completed.v1';
let guideCompleted=false;try{guideCompleted=localStorage.getItem(guideKey)==='1';}catch{}
const partySeenKey='fumblez.party-guide.seen.v1';let partySeen=false;for(const name of ['localStorage','sessionStorage'])try{if(window[name].getItem(partySeenKey)==='1')partySeen=true;}catch{}
function markPartySeen(){partySeen=true;guideHint.hidden=true;for(const name of ['localStorage','sessionStorage'])try{window[name].setItem(partySeenKey,'1');}catch{}}
const guideHint=el('button','guide-hint',previewRules>=16?'ガイドと一緒に部隊をつくる！ ›':'まずはルールを見てみよう！　RULE ›');
guideHint.id='ruleGuideHint';guideHint.type='button';guideHint.onclick=()=>{openReference('rule');if(previewRules>=16)beginPartyGuide($('referenceContent'),()=>openRuleGuide($('referenceContent')));};
$('fumblezMenu').insertBefore(guideHint,$('fumblezMenu').querySelector('.fumblez-menu'));
function markGuideComplete(){guideCompleted=true;guideHint.hidden=true;try{localStorage.setItem(guideKey,'1');}catch{}}
function guideButton(id,label,action,cls=''){const b=el('button',cls,label);b.id=id;b.type='button';b.onclick=action;return b;}
function guideDiceGroup(count,kind=''){
 const group=el('div','guide-dice-group'+(kind?' '+kind:''));group.dataset.diceCount=String(count);
 group.append(el('strong','guide-dice-label',count+'個'),ruleDice(Array(count).fill(2)));
 return group;
}
function openRuleGuide(area){
 let step=0;
 function render(){
  $('referenceTitle').textContent='RULE';
  area.replaceChildren();
  const panel=el('section','guide-panel');panel.id='ruleGuide';panel.dataset.step=String(step+1);
  const top=el('div','guide-top');top.append(el('span',null,'はじめてのFUMBLEZ'),el('span','guide-progress',(step+1)+' / '+GUIDE_PAGES.length));panel.append(top);
  const heading=el('h2','guide-title');for(const line of GUIDE_PAGES[step][0])heading.append(el('span','guide-title-line',line));panel.append(heading);
  const visual=el('div','guide-visual');
  if(step===0){
   const row=el('div','rule-pair rule-intro-pair');row.append(ruleCard('machine','knight',0),el('span','rule-arrow','＋'),ruleCard('pilot','bull'));visual.append(row);
  }else if(step===1){
   const meaning=el('p','guide-definition');meaning.append(el('strong',null,'攻撃値＝攻撃の威力'),el('span',null,'高いほど大きなダメージを与えられるぞ！'));visual.append(meaning);
   const row=el('div','rule-hit rule-intro-effect');row.append(ruleCard('pilot','bull'),el('strong','guide-bonus','攻撃値 ＋50'));visual.append(row);
  }else if(step===2){
   const purpose=el('p','guide-roll-purpose','お互いに1〜3個振って、どちらが攻撃するか勝負するぞ！');
   const layout=el('div','guide-attack-example');
   const card=ruleCard('machine','knight',0);card.classList.add('guide-attack-card');layout.append(card);
   const row=el('div','guide-dice-choices guide-attack-values');
   for(let i=1;i<=3;i++){
    const group=guideDiceGroup(i);
    const value=el('strong','guide-attack-value','攻撃値 '+KNIGHT_ATTACK[0][i-1]);
    group.append(value);row.append(group);
   }
   layout.append(row);visual.append(purpose,layout);
  }else if(step===3){
   const example=el('div','guide-fumble-example');
   example.append(ruleDice([6]),el('strong','guide-fumble-label','6はFumble（失敗）！'));
   visual.append(example,el('p','guide-fumble-rule','片方だけ6が出たら負け。両方に出たら振り直しだ。'+(previewRules>=26?' でも6が1個出るたび、その機体の攻撃値が戦闘終了まで50上がる！':'')));
   const risks=el('div','guide-risk-compare');
   for(const [count,label] of [[1,'6が出にくい'],[3,'6が出やすい']]){
    const group=guideDiceGroup(count);
    group.append(el('strong','guide-risk-label',label));risks.append(group);
   }
   visual.append(risks);
  }else if(step===4){
   const cycle=el('div','guide-matchups');
   const headings=el('div','guide-match-row guide-match-head');headings.append(el('strong','guide-win-label','勝ち'),el('span',null,''),el('strong','guide-lose-label','負け'));cycle.append(headings);
   for(const [a,b] of (previewRules>=13?[[3,2],[2,1]]:[[3,2],[2,1],[1,3]])){const row=el('div','guide-match-row');row.append(guideDiceGroup(a,'guide-winner'),el('strong','guide-match-arrow','＞'),guideDiceGroup(b,'guide-loser'));cycle.append(row);}
   if(previewRules>=13){
    visual.append(el('small','guide-footnote','お互いに6が出なかった場合'),cycle,el('strong','guide-dice-principle','多く振った方が勝ち！'));
    const same=el('section','guide-same-count');same.append(el('strong','guide-same-title','振った個数が同じなら？'));
    const row=el('div','guide-match-row guide-sum-row');
    const example=(faces,kind,label)=>{const group=el('div','guide-dice-group '+kind);group.append(el('small',null,label),ruleDice(faces),el('strong','guide-sum-value',faces.join('＋')+'＝'+faces.reduce((a,b)=>a+b,0)));return group;};
    row.append(example([2,3],'guide-winner','勝ち'),el('span',null,'VS'),example([4,5],'guide-loser','負け'));
    same.append(row,el('strong','guide-dice-principle','出目の合計が小さい方が勝ち！'),el('small','guide-footnote','合計も同じなら振り直し。'));visual.append(same);
   }else visual.append(cycle,el('small','guide-footnote','双方に6が出ていない場合'));
  }else if(step===5){
   const row=el('div','guide-four');for(const id of ['king','knight','guard','officer'])row.append(ruleCard('machine',id,0,true));visual.append(row);
  }
  panel.append(visual,el('p','guide-message',GUIDE_PAGES[step][1]));
  const nav=el('div','guide-nav');
  const prev=guideButton('guidePrev','戻る',()=>{step--;render();});prev.disabled=step===0;nav.append(prev);
  if(step===GUIDE_PAGES.length-1){
   nav.append(guideButton('guideBuild',previewRules>=16?'ガイドと一緒にパーティー編成をしてみる':'4機部隊を作る！',()=>{if(previewRules>=16){beginPartyGuide(area,render);return;}markGuideComplete();$('reference').hidden=true;if(referenceReturn==='editor'){$('editor').hidden=false;window.scrollTo(0,0);}else showEditor('cpu');},'gold'));
  }else nav.append(guideButton('guideNext','次へ ›',()=>{step++;render();},'gold'));
  panel.append(nav);if(previewRules>=16&&step<GUIDE_PAGES.length-1)panel.append(guideButton('guideParty','ガイドと一緒にパーティー編成をしてみる',()=>beginPartyGuide(area,render),'guide-secondary'));
  panel.append(guideButton('guideDetails',previewRules>=16?'ガイド付きで戦わせてみる！':'詳しいルールを見る',()=>openDetailedRule(area),'guide-secondary'));
  area.append(panel);window.scrollTo(0,0);
 }
 render();
}
function beginPartyGuide(area,returnToRule){
 if(partyGuide||previewRules<16)return;
 markPartySeen();partyGuide={area,returnToRule,previousEditing:editing,step:0,busy:false,error:''};drafts.guide=blank();editing='guide';renderPartyGuide();window.scrollTo(0,0);
}
function cancelPartyGuide(){
 if(!partyGuide||partyGuide.busy)return;const g=partyGuide;partyGuide=null;delete drafts.guide;editing=g.previousEditing;$('referenceBack').textContent=referenceReturn==='menu'?'MENUへ':'編成へ戻る';g.returnToRule();
}
async function finishPartyGuide(startBattle=false){
 const g=partyGuide;if(!g||g.busy)return;let team;
 try{team=normalizeDraft(drafts.guide,{rulesVersion:previewRules});if(team.some(s=>!s.machine||!s.pilot))throw Error('incomplete');}catch{g.error='カードとダイス配分を確認してね。';renderPartyGuide();return;}
 g.busy=true;renderPartyGuide();
 if(menuMode==='team'&&entry&&!await flushAutosave()){g.busy=false;g.error='出撃編成を保存できませんでした。ガイドを戻って確認してください。';renderPartyGuide();return;}
 if(partyGuide!==g)return;
 partyGuide=null;delete drafts.guide;drafts.white=team;editing='white';
 for(const slot of team){rememberCustomization('white',slot.machine,slot.customization??null);if(slot.machine==='knight'){if(slot.forms)rememberDice('white',slot,'forms',slot.forms);if(slot.formOrder)rememberDice('white',slot,'formOrder',slot.formOrder);for(let i=0;i<3;i++)if(slot.formDice?.[i])rememberDice('white',slot,'form'+i,slot.formDice[i]);}else if(slot.dice)rememberDice('white',slot,'dice',slot.dice);}
 markGuideComplete();$('reference').hidden=true;showEditor('cpu');save();
 if(startBattle)begin(drafts.black,drafts.white,null,null,true);
}
function renderPartyGuide(){
 const g=partyGuide;if(!g)return;const {area,step}=g,team=drafts.guide;
 $('referenceTitle').textContent='パーティー編成ガイド';$('referenceBack').textContent='入門ガイドへ';area.replaceChildren();
 const panel=el('section','guide-panel party-guide');panel.id='partyGuide';panel.dataset.step=String(step+1);
 const top=el('div','guide-top');top.append(el('span',null,step<4?'カードを選ぼう':step<8?'好きなように強化しよう':'完成！'),el('span','guide-progress',(step+1)+' / 9'));panel.append(top);
 const idx=step%4,slot=team[idx];const pick=(prop)=>{const title=prop==='machine'?'機体':'パイロット',id=slot[prop],b=el('button','party-card-pick');b.type='button';b.dataset.pickSlot=String(idx);b.dataset.pickKind=prop;b.setAttribute('aria-label',title+'を選ぶ');if(id)b.append(ruleCard(prop,id));else b.append(el('span','party-card-empty','＋'),el('strong',null,title+'を選ぶ'));if(id)b.append(el('small',null,title+'を変更 ›'));b.onclick=()=>openPicker(prop,idx);return b;};
 if(step<4){
  panel.append(el('h2','guide-title',idx===0?'お気に入りを選ぼう！':(idx+1)+'機目を選ぼう！'),el('p','guide-message','機体とパイロットを1枚ずつ選んでね。見た目で決めてもOK！'));
  const pair=el('div','party-pair');pair.append(pick('machine'),pick('pilot'));panel.append(pair);
  if(editorRules()>=18)panel.append(el('p','guide-message','基本は同じ段の敵と戦うよ。機体の並べ方も大事！'));const count=team.filter(s=>s.machine&&s.pilot).length;panel.append(el('p','guide-message',count+' / 4 組 完成'));
 }else if(step<8){
  panel.append(el('h2','guide-title',(idx+1)+'機目をカスタム！'),el('p','guide-message','攻撃力や耐久力を自分好みに変えてみよう。初期性能のままでもOK！'));
  const pair=el('div','party-pair party-preview');pair.append(ruleCard('machine',slot.machine),ruleCard('pilot',slot.pilot));panel.append(pair);
  const m=machineStats(slot);panel.append(el('p','party-stats','HP '+m.hp+' / DF '+m.df+' / SP '+m.sp+'　攻撃 '+m.attack.join(' / ')),guideButton('partyCustomize','機体を改造する',()=>openCustomize(idx),'gold'));
  if(editorRules()>=5){panel.append(el('p','guide-message','パッチは機体の持ち物。パイロットとは別の効果を追加できるよ！'));const options=[['','装着なし'],...patchIds(editorRules()).map(id=>[id,PATCHES[id].name])];const picker=patchEffectPicker(options,slot.patch,editorRules(),v=>{if(v)slot.patch=v;else delete slot.patch;renderPartyGuide();});picker.id='partyPatch';picker.setAttribute('aria-label','パッチ');panel.append(picker);if(slot.patch)panel.append(el('p','guide-message',patchSummary(slot.patch,editorRules())));if(editorRules()>=17&&slot.patch==='zar'){const opts=[0,1,2,3].filter(j=>j!==idx).map(j=>[String(j),'POSITION '+(j+1)]);panel.append(field('ツァー：覚醒する味方',select(opts,String(normalizeZarTarget(slot.zarTarget,idx)),v=>{slot.zarTarget=Number(v);})));}}
  const more=el('details','party-combat');more.append(el('summary',null,editorRules()>=18?'ダイスや変形を設定する（任意）':'ダイスや攻撃対象も設定する（任意）'),el('p',null,'わからなければおまかせで大丈夫。'));if(editorRules()<18){const targets=[['','RANDOM（おまかせ）'],...permutations.map(p=>[p.join(','),p.map(n=>n+1).join(' → ')])];more.append(field('攻撃対象',select(targets,slot.target?.join(','),v=>{slot.target=v?v.split(',').map(Number):null;})));}if(slot.machine==='knight'){if(editorRules()>=17)more.append(formOrderEditor(slot,()=>{}));else more.append(allocationEditor('変形配分',slot.forms,v=>{slot.forms=v;},['壱式','弐式','参式']));['壱式','弐式','参式'].forEach((name,j)=>more.append(allocationEditor(name+' ダイス配分',slot.formDice?.[j],v=>{slot.formDice??=[null,null,null];slot.formDice[j]=v;})));}else more.append(allocationEditor('ダイス配分',slot.dice,v=>{slot.dice=v;}));panel.append(more);
 }else{
  panel.append(el('h2','guide-title','自分だけの4機部隊が完成！'),el('p','guide-message','さあ、自分で作った部隊を戦わせてみよう！ 戦闘中にガイドが説明するよ。'));const roster=el('div','party-roster');team.forEach((s,i)=>{const row=el('div','party-roster-row');row.append(el('strong',null,String(i+1)),ruleCard('machine',s.machine),ruleCard('pilot',s.pilot),el('small',null,s.patch?PATCHES[s.patch].name:'装着なし'));roster.append(row);});panel.append(roster,el('p','guide-message','今の自分のCPU戦用編成は、この部隊に置き換わるよ。'));
 }
 if(g.error)panel.append(el('p','party-error',g.error));
 const nav=el('div','guide-nav');const prev=guideButton('partyPrev','戻る',()=>{g.error='';g.step--;renderPartyGuide();window.scrollTo(0,0);});prev.disabled=step===0||g.busy;nav.append(prev);
 const next=guideButton('partyNext',step===8?'戦わせてみよう！':step<4?'次へ ›':'この設定で次へ ›',()=>{if(step===8){void finishPartyGuide(true);return;}if(step<4&&(!slot.machine||!slot.pilot))return;try{normalizeDraft(team,{rulesVersion:previewRules});}catch{g.error=previewRules>=17?'ダイス配分と変形順を確認してね。':'ダイス・変形配分は合計10にしてね。';return renderPartyGuide();}g.error='';g.step++;renderPartyGuide();window.scrollTo(0,0);},'gold');next.disabled=g.busy||step<4&&(!slot.machine||!slot.pilot);nav.append(next);panel.append(nav);
 if(step===8){const review=guideButton('partyReview','編成画面で確認する',()=>void finishPartyGuide(false),'guide-secondary');review.disabled=g.busy;panel.append(review);}
 const cancel=guideButton('partyCancel','編成せずに入門ガイドへ',cancelPartyGuide,'guide-secondary');cancel.disabled=g.busy;panel.append(cancel);area.append(panel);
}
// Learn by observing a real CPU battle, not a quiz.
function openLearningHub(area){
 $('referenceTitle').textContent='ガイド付き戦闘';area.replaceChildren();
 const panel=el('section','guide-panel');
 panel.append(el('h2','guide-title','好きな部隊を戦わせてみよう！'),el('p','guide-message','カードを選んで戦闘開始！ 戦闘中、ガイドが大事な場面で説明するよ。'),guideButton('ruleParty','ガイドと一緒に部隊をつくる！',()=>beginPartyGuide(area,()=>openLearningHub(area)),'gold'),guideButton('guideRestart','‹ 入門ガイドへ',()=>openRuleGuide(area),'guide-secondary'));
 area.append(panel);window.scrollTo(0,0);
}
function openDetailedRule(area){
 if(previewRules>=16){openLearningHub(area);return;}
 $('referenceTitle').textContent='詳しいルール';
 area.replaceChildren();
 area.append(guideButton('guideRestart','‹ 入門ガイドへ',()=>openRuleGuide(area),'guide-secondary'));if(previewRules>=16)area.append(guideButton('ruleParty','ガイドと一緒にパーティー編成をしてみる',()=>beginPartyGuide(area,()=>openDetailedRule(area)),'guide-secondary'));
 if(previewRules<15)area.append(el('p',null,'FUMBLEZ — 黒と白の2人対戦（各陣営4機・自動戦闘）'));
 const order=previewRules>=15?[0,3,5,4,1,6,2,9,10,8,7,11]:[0,3,5,1,2,4,6,7];
 const sections=ruleSections(previewRules);
 order.forEach((i,n)=>{const [name,paragraphs]=sections[i];const section=el('details');section.dataset.ruleSection=String(i);section.append(el('summary',null,(n+1)+'. '+name));
  if(previewRules>=15){
   // Show one short explanation and its illustration before optional details.
   const short={
    0:['機体とパイロットを4組選ぼう。'+(previewRules>=19?'相手の生存機がいなくなれば勝ち！':'相手の4機を倒せば勝ち！'),'HP＝耐久力　DF＝防御力　SP＝速さ'],
    1:['自分と上下のパイロットの能力を使える！'],
    2:['振るダイスの個数や狙う敵を、戦う前に決めよう。','RANDOM（おまかせ）なら自動で決まる。'],
    3:['お互いにダイスを1〜3個振って、どちらが攻撃するかを決める。'],
    4:['SPが高いと先に動ける。速い相手には攻撃が当たりにくい。'],
    5:['攻撃値から相手のDFを引いた分だけ、HPを減らす。'],
    6:previewRules>=22?['DF差などを含む実効SPが相手より高いと弐式・参式、相手以下なら壱式。','弐式・参式は交互に使用。形態は壊れない。']:previewRules>=21?['相手よりSPが高いと弐式・参式、相手以下なら壱式。','弐式・参式は交互に使用。形態は壊れない。']:['騎は3つの形態を使い分ける。弐式・参式で通常攻撃のダメージを受けると壊れる。'],
    7:['CPU BATTLE＝練習','WIN STREAK＝連勝に挑戦','TEAM EDIT＝ARENAへの出撃準備'],
    8:[paragraphs[0],'機体1機につき1枚。何度でも使える。'],
    9:['ACCEL：攻撃を当てるとSP＋2！','RAGE：能力で受けたダメージを次の攻撃に上乗せ！',...(previewRules>=26?['FUMBLE：6が1個出るたび攻撃値＋50！ 戦闘終了まで累積。']:[])],
    10:['攻撃値を減らして、HP・DF・SPなどに振り分けよう。'],
    11:['CPU戦・連勝では全カード・パッチを自由に使える！','ARENA出場用の装備は、対戦などで集めたCHIP・EXPECTで交換しよう。']
   };
   for(const p of short[i]??[])section.append(el('p','rule-lead',p));
   if(i<=7||i===9)section.append(ruleDiagram(i));
   if(i===8){const list=el('div','rule-diagrams');for(const id of patchIds(previewRules)){const f=ruleFigure(PATCHES[id].name);ruleNote(f,patchSummary(id,previewRules));list.append(f);}section.append(list);}
   const more=el('details','rule-extra');more.append(el('summary',null,'詳しい条件・例外を見る'));
   for(const p of paragraphs)more.append(el('p',null,p));
   if(i===3){const f=ruleFigure('パイロットによる出目の変換');const row=el('div','rule-versus');row.append(ruleDice([6,6,6]),el('span','rule-vs','→'),ruleDice([1,1,1]),el('strong','rule-result','アーキン：＋150'));f.append(row);more.append(f);}
   section.append(more);
  }else{section.append(ruleDiagram(i));for(const p of paragraphs)section.append(el('p',null,p));}
  area.append(section);
 });
 window.scrollTo(0,0);
}
function openMenuGuide(area){
 $('referenceTitle').textContent='メニューガイド';
 const intro=el('p','menu-guide-intro','何から遊べばいい？ 目的に合わせてメニューを選ぼう！');area.append(intro);
 const cards=[
 ['CPU BATTLE','練習・戦術研究',previewRules>=13?'全カード・パッチを自由に使える！ 自分とCPUの編成を自由に決めて、強い組み合わせを探そう。':'自分とCPUの編成を自由に決めて対戦。機体・パイロット・ダイス配分を試して、強い組み合わせを探そう。','まずはここで練習しよう！',()=>showEditor('cpu')],
 ...(streakEnabled?[['WIN STREAK','連勝記録に挑戦',previewRules>=13?'全カード・パッチを自由に使い、固定編成でランダムCPUと連戦。最高連勝と編成は保存されます。編成変更で連勝終了。':'自分の編成を固定し、毎回ランダムなCPUと連戦。最高連勝はランキングに載り、その時の編成も保存されます。編成を変えると現在の連勝は終了します。','中断した対戦は途中から再開できます。',()=>showEditor('streak')]]:[]),
 ['TEAM EDIT','アリーナに出場する準備',previewRules>=13?'ARENA出撃用チームを作る場所。練習や最高連勝の編成をコピーできるが、限定カード・パッチは所持数の範囲で登録できます。':'自分の出撃チームを作る場所。編成は自動保存されます。CPU BATTLEの自分の編成や、最高連勝時の編成もコピーできます。','① 編成を作る → ② 出撃準備をON → ③ オンライン中に抽選で出場',()=>showEditor('team')],
 ['ARENA','試合を観戦・勝敗予想','出撃準備ONの登録者が2人以上、サイトに5人以上がオンラインなどの開催条件が揃うと、登録チーム同士が自動対戦します。出場者も操作不要。観戦だけでも楽しめます。','勝敗予想・NICEでの応援も可能。開催状況はARENAで確認。',()=>location.assign($('menuArena').href)],
 ['RULE','ゲームのルールを学ぶ',previewRules>=16?'実際の戦闘を見ながら、ダイス勝負や機体の能力を覚えよう！':'カードの組み合わせやダイスの相性を図で確認。初めて遊ぶ人にもおすすめ。',previewRules>=16?'部隊を作って、戦闘中のガイドで学べます。':'入門ガイドと詳しいルールがあります。',()=>openReference('rule')],
 ['CARD LIST','カードの能力を調べる',(expansionEnabled?'全47枚':'全22枚')+'のカード画像を拡大して確認。機体やパイロットの能力を比較できます。','編成に迷ったらチェック！',()=>openReference('cards')],
 ...(expansionEnabled&&entryEnabled?[['CARD SHOP','限定カードを交換','所持CHIPで限定パイロットを交換できます。',previewRules>=13?'交換は50 CHIPまたは10 EXPECT。TEAM EDITの登録に必要です。':'交換済みカードは自分の編成で使えます。',()=>openReference('shop')]]:[])
 ];
 for(const [title,tag,body,note,go] of cards){
  const card=el('section','menu-guide-card');card.append(el('h2',null,title),el('strong','menu-guide-tag',tag),el('p',null,body),el('p','menu-guide-note',note));
  const button=el('button','gold',title+'へ ›');button.type='button';button.onclick=()=>{$('reference').hidden=true;if(title==='RULE'||title==='CARD LIST'||title==='CARD SHOP'){$('fumblezMenu').hidden=false;}go();};card.append(button);area.append(card);
 }
 area.append(el('p','menu-guide-foot','CPU BATTLEとWIN STREAKの練習中の試合は放送されません。ARENAは登録チームによる自動放送です。'));
}
function openReference(kind){
 referenceReturn=$('fumblezMenu').hidden?'editor':'menu';document.body.dataset.fumblezReferenceReturn=referenceReturn;$('fumblezMenu').hidden=true;$('editor').hidden=true;$('reference').hidden=false;
 $('referenceBack').textContent=referenceReturn==='menu'?'MENUへ':'編成へ戻る';
 $('referenceTitle').textContent=kind==='menu-guide'?'メニューガイド':kind==='rule'?'RULE':kind==='shop'?'CARD SHOP':kind==='patch-shop'?'PATCH SHOP':'CARD LIST';
 const area=$('referenceContent');area.replaceChildren();
 if(kind==='menu-guide'){
  openMenuGuide(area);
 }else if(kind==='rule'){
  openRuleGuide(area);
 }else if(kind==='shop'||kind==='patch-shop'){
  renderShop();void readShop();
 }else{
  area.append(el('p',null,expansionEnabled?'パイロット26枚（色違い3枚含む）・機体19種類（全47画像）。カードをタップすると拡大できます。':'パイロット12種類・機体8種類（騎の3形態を含めて全22画像）。カードをタップすると拡大できます。'));
  for(const type of ['pilot','machine']){
   area.append(el('h2',null,type==='pilot'?'PILOT':'MACHINE'));
   const grid=el('div','catalog-grid');
   for(const c of currentCatalog().filter(c=>c.kind===type)){
    const button=el('button','catalog-card');button.type='button';const img=el('img');img.src=cardImage(c.page);img.alt=c.name;img.loading='lazy';
    button.append(img,el('strong',null,c.name),el('small',null,cardSummary(c)));
    button.onclick=()=>{$('cardDetailImage').src=cardImage(c.page);$('cardDetailImage').alt=c.name;$('cardDetailText').textContent=c.name+'\n'+cardSummary(c);$('cardDetail').showModal();};
    grid.append(button);
   }
   area.append(grid);
  }
 }
 window.scrollTo(0,0);
}
$('openRule').onclick=()=>openReference('rule');
$('openCards').onclick=()=>openReference('cards');
$('referenceBack').onclick=()=>{if(partyGuide){cancelPartyGuide();return;}$('reference').hidden=true;if(referenceReturn==='menu')showMenu();else{$('editor').hidden=false;renderEditor();}window.scrollTo(0,0);};
$('cardDetailClose').onclick=()=>$('cardDetail').close();
const watchMode=document.body.dataset.arenaWatch==='1';
function showMenu(){void loadStreakRanking();void readShop();guideHint.hidden=previewRules>=16?partySeen:guideCompleted;menuMode='cpu';refreshEntryPanel();$('editor').hidden=true;$('reference').hidden=true;$('fumblezMenu').hidden=false;window.scrollTo(0,0);}
function showEditor(mode){void readShop();practiceImportMessage='';practiceImport.open=false;menuMode=mode;editing=mode==='team'?'arena':mode==='streak'?'streak':'white';if(mode==='team'){entry=null;entryMessage='';cpuImportNote.textContent='未指定の項目はRANDOMのまま読み込みます。';drafts.arena=blank();bestImportNote.textContent='機体・パイロット・戦闘設定を出撃チームにコピーします。';}$('fumblezMenu').hidden=true;$('editor').hidden=false;$('editorTitle').textContent=mode==='team'?'TEAM EDIT':mode==='streak'?'WIN STREAK':'CPU BATTLE';$('menuBack').hidden=false;$('blackTab').hidden=mode!=='cpu';$('start').hidden=mode==='team';$('whiteTab').textContent=mode==='team'?'出撃チーム':'YOU / WHITE';renderEditor();refreshEntryPanel();if(mode==='team')void entryAction('read');else if(mode==='streak')void readStreak();window.scrollTo(0,0);}
async function leaveEditor(destination){
 if(leavingTeam||streakBusy||practiceImportBusy)return;
 const go=()=>destination==='menu'?showMenu():showEditor(destination);
 if(menuMode!=='team'){go();return;}
 leavingTeam=true;refreshEntryPanel();
 const ok=await flushAutosave();
 leavingTeam=false;refreshEntryPanel();
 if(ok||!entry)go();else window.scrollTo(0,document.body.scrollHeight);
}
$('menuBack').onclick=()=>void leaveEditor('menu');$('menuCpu').onclick=()=>showEditor('cpu');$('menuTeam').onclick=()=>showEditor('team');// Assets may arrive before the new Worker HTML. The previous template has no GUIDE button.
if(!$('menuGuide')){const b=el('button');b.id='menuGuide';b.type='button';b.append(el('strong',null,'GUIDE'),el('span',null,'各メニューの使い方・出撃準備'));$('menuRule').before(b);}
$('menuGuide').onclick=()=>openReference('menu-guide');$('menuRule').onclick=()=>openReference('rule');$('menuCards').onclick=()=>openReference('cards');$('menuArena').href=location.origin+'/arena';
if(watchMode)startWatch();else{renderEditor();if(menuEnabled){showMenu();playMenuMusic();if(previewRules>=16&&new URLSearchParams(location.search).get('guide')==='party'){const url=new URL(location.href);url.searchParams.delete('guide');try{history.replaceState(null,'',url.pathname+url.search+url.hash);}catch{}guideHint.click();}}else if(entryEnabled)showEditor('team');}
 // Mobile browsers may block autoplay on a new document. Retry on the first
 // permitted interaction without resetting the track or fighting battle audio.
 document.addEventListener('click',e=>{if(menuEnabled&&!watchMode&&!document.body.classList.contains('battling')&&!e.target.closest('#bgmToggle,#start'))bgm.resume();});
 window.addEventListener('storage',e=>{if(e.key===SHARED_BGM_KEY&&(e.newValue==='on'||e.newValue==='off')){bgmEnabled=e.newValue==='on';syncBgm();}});
 window.addEventListener('pageshow',()=>{if(menuEnabled&&!watchMode&&!document.body.classList.contains('battling'))bgm.resume();});
function startWatch(){
 const id=location.hash.slice(1),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let cursor=0,configs=null,profiles=null,watchTimer=null,openingDone=false,busy=false,finished=false,skipped=false,chosen=null,deadline=0,wallet=null,stakeBusy=false,clock=null,started=false,stopping=false;
 const request=async(input)=>{const r=await fetch(location.origin+'/arena-api',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',cache:'no-store',body:JSON.stringify({...input,id})});const data=await r.json();if(!r.ok)throw Error(data.error||'通信エラー');return data;};
 let niceSeq=0,niceLeft=0,niceUntil=0,niceBusy=false,niceTimer=null,niceOverlayTimer=null,iconsTimer=null;
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 function syncNiceButton(){
  $('watchNice').textContent='NICE '+niceLeft;
  $('watchNice').disabled=niceBusy||niceLeft<=0||performance.now()<niceUntil||finished;
  clearTimeout(niceTimer);
  if(performance.now()<niceUntil)niceTimer=setTimeout(syncNiceButton,Math.max(10,niceUntil-performance.now()));
 }
 function updateNice(n,active){
  if(!n)return;
  $('watchNice').hidden=!active;
  niceLeft=n.remaining;niceUntil=performance.now()+Math.max(0,n.cooldownMs??0);syncNiceButton();
  const events=Array.isArray(n.events)?n.events:[],newest=events.at(-1);
  if(events.length){
   const icons=events.slice(-6).reverse().map(e=>{const img=el('img');img.alt=e.name;img.title=e.name;img.src='https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-icons/'+(/^[a-z]+$/.test(e.icon)?e.icon:'guest')+'.webp';return img;});
   $('watchNiceIcons').replaceChildren(...icons);$('watchNiceIcons').hidden=false;
   clearTimeout(iconsTimer);iconsTimer=setTimeout(()=>{$('watchNiceIcons').hidden=true;},10000);
  }else $('watchNiceIcons').hidden=true;
  if(active&&newest&&newest.seq>niceSeq){
   niceSeq=newest.seq;$('watchNiceName').textContent='By '+newest.name;$('watchNiceOverlay').hidden=false;
   clearTimeout(niceOverlayTimer);niceOverlayTimer=setTimeout(()=>{$('watchNiceOverlay').hidden=true;},2200);
  }
 }
 $('watchNice').onclick=async()=>{
  if($('watchNice').disabled)return;niceBusy=true;syncNiceButton();
  try{updateNice(await request({action:'fumblez-nice'}),true);}catch{$('watchNice').title='応援を確認できませんでした';}
  finally{niceBusy=false;syncNiceButton();}
 };
 const schedule=ms=>{clearTimeout(watchTimer);if(!finished&&!stopping&&!document.hidden)watchTimer=setTimeout(()=>void poll(),Math.max(100,ms));};
 const hidePrediction=()=>{$('watchPrediction').hidden=true;clearInterval(clock);clock=null;};
 function updateChoice(){
  for(const side of ['black','white'])$(side==='black'?'watchBlack':'watchWhite').setAttribute('aria-pressed',String(chosen===side));
  const limit=$('watchCurrency').value==='CHIP'?Math.min(wallet?.chips??0,wallet?.chipAllowance??0):wallet?.expect??0;
  $('watchAmount').max=String(limit);
  const n=Number($('watchAmount').value);
  $('watchConfirm').disabled=stakeBusy||!chosen||!Number.isSafeInteger(n)||n<1||n>limit||performance.now()>=deadline;
 }
 function prediction(p,remaining){
  if(skipped||!p?.eligible||remaining<=0||p.receipt?.accepted){hidePrediction();return;}
  wallet=p.wallet;deadline=performance.now()+Math.min(remaining,p.remainingMs);
  $('watchWallet').textContent='CHIP '+wallet.chips+'（本日残り '+wallet.chipAllowance+'） ｜ EXPECT '+wallet.expect;
  for(const side of ['black','white']){
   const button=$(side==='black'?'watchBlack':'watchWhite'),profile=profiles[side];
   const icon=el('img','watch-profile-icon');icon.alt='';icon.width=32;icon.height=32;
   icon.src='https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-icons/'+(/^[a-z]+$/.test(profile.icon??'')?profile.icon:'guest')+'.webp';
   icon.addEventListener('error',()=>{icon.hidden=true;},{once:true});
   button.replaceChildren(icon,el('span','watch-profile-name',profile.name));
  }
  $('watchPrediction').hidden=false;
  const tick=()=>{const left=Math.max(0,deadline-performance.now());$('watchClock').textContent='残り '+Math.ceil(left/1000)+' 秒';updateChoice();if(left<=0)hidePrediction();};
  clearInterval(clock);clock=setInterval(tick,250);tick();
 }
 function init(d){
  configs=d.cards;profiles=d.profiles;state=initialPlayback(configs,d.rulesVersion??1);revealed=d.phase==='intro'?new Set():null;setupBoard();render();
  const labels=document.querySelectorAll('.teams strong');labels[0].textContent=profiles.black.name+' / BLACK';labels[1].textContent=profiles.white.name+' / WHITE';
  $('editor').hidden=true;$('battle').hidden=false;document.body.classList.add('battling','spectating');
  $('exit').textContent='ARENAへ';$('exit').onclick=()=>{stopping=true;clearTimeout(watchTimer);hidePrediction();stop();location.href=location.origin+'/arena';};
  $('pause').hidden=true;$('again').hidden=true;$('watchRefresh').hidden=true;
 }
 async function revealOpening(d){
  if(openingDone)return;
  openingDone=true;
  if(d.phase!=='intro'||reduced){revealed=null;render();return;}
  const elapsed=Math.max(0,d.serverNow-d.startedAt),at=performance.now()-elapsed;
  let offset=0;
  for(const frame of openingFrames({version:d.presentationVersion??1})){
   if(stopping)return;
   const delay=at+offset-performance.now();
   if(delay>0&&!document.hidden)await wait(delay);
   if(stopping)return;
   for(const k of frame.keys){revealed.add(k);if(delay>0)cells.get(k).cell.classList.add('flip-in');}
   render(frame);
   if(delay>0&&!document.hidden&&frame.cue)se.play(frame.cue);
   offset+=frame.duration/watchPlaybackSpeed;
  }
  revealed=null;render();
 }
 async function applyEvents(d){
  if(!configs)init(d);
  const items=d.events??[];
  if(items.length&&!started){$('status').classList.remove('watch-message');started=true;hidePrediction();$('status').textContent='BATTLE START';}
  const elapsed=d.serverNow-d.startsAt;
  const received=performance.now();
  for(const item of items){
   if(stopping)return;
   const lag=elapsed+performance.now()-received-item.at;
   const quick=reduced||document.hidden||lag>16000;
   if(item.event.type==='roll')previousFrame=null;
   for(const frame of frames({configs,events:[item.event]},{reducedMotion:quick,version:d.presentationVersion??1})){
    if(stopping)return;
    if(frame.kind==='finish')break;
    state=applyFrame(state,frame);render(quick?{...frame,suppressHpNotice:true}:frame);
    if(!quick&&!document.hidden){for(const cue of frameSounds(frame,previousFrame))se.play(cue);await wait(Math.max(4,arenaFrameDelay(frame,watchPlaybackSpeed,watchPresentationVersion)));}
    previousFrame=frame;
   }
  }
  cursor=d.nextCursor;
  if(d.phase==='finished'&&d.winner){
   finished=true;hidePrediction();$('watchNice').hidden=true;$('watchNiceIcons').hidden=true;$('watchNiceOverlay').hidden=true;$('watchSound').hidden=true;bgm.stop();state=applyFrame(state,{kind:'finish',winner:d.winner});render({kind:'finish',winner:d.winner});
   $('status').textContent=profiles[d.winner].name+' WIN！';$('victoryTeam').textContent=d.winner.toUpperCase()+' TEAM';$('victoryName').textContent=profiles[d.winner].name;
   $('survivors').textContent='生存機体 '+Object.values(state.units).filter(u=>u.id.startsWith(d.winner+':')&&!u.destroyed).length+' / 4';$('victory').hidden=false;
   try{const receipt=await request({action:'receipt'});if(receipt.accepted){$('watchReceipt').hidden=false;$('watchReceipt').textContent=receipt.outcome==='CORRECT'?'的中！ ＋'+receipt.stake.amount+' EXPECT':receipt.outcome==='INCORRECT'?'不的中':receipt.outcome==='NO_CONTEST'?'返還': '精算結果を確認中';}}catch{}
  }
 }
 async function poll(){
  if(busy||finished||stopping||document.hidden)return;busy=true;$('watchRefresh').hidden=true;
  try{
   const requestedAt=performance.now();
   const d=await request({action:'fumblez-view',cursor});
   if(d.id!==id||!d.cards||!Number.isFinite(d.serverNow))throw Error('放送を確認できません');
   watchPresentationVersion=d.presentationVersion??1;watchPlaybackSpeed=watchPresentationVersion===5&&d.playbackSpeed===8?8:d.playbackSpeed===2?2:1;
   if(!configs)init(d);
   updateNice(d.nice,d.phase==='battle');
   await revealOpening(d);
   const remaining=d.startsAt-d.serverNow-(performance.now()-requestedAt);
   if(remaining>0){
    $('status').textContent='開戦まで '+Math.ceil(remaining/1000)+' 秒';$('status').classList.add('watch-message');
    if(d.phase==='intro'){schedule(d.introAt-d.serverNow-(performance.now()-requestedAt)+50);return;}
    if(!skipped){const p=await request({action:'intro'});prediction(p.prediction,p.startsAt-p.serverNow);}
    schedule(remaining+100);
   }else{hidePrediction();await applyEvents(d);if(!finished)schedule(Math.max(1000,8000-(performance.now()-requestedAt)));}
  }catch(e){$('status').textContent='放送確認：'+e.message;$('status').classList.add('watch-message');$('watchRefresh').hidden=false;}
  finally{busy=false;}
 }
 $('watchBlack').onclick=()=>{chosen='black';updateChoice();};$('watchWhite').onclick=()=>{chosen='white';updateChoice();};
 $('watchCurrency').onchange=updateChoice;$('watchAmount').oninput=updateChoice;
 $('watchOnly').onclick=async()=>{
  if(stakeBusy)return;
  stakeBusy=true;updateChoice();$('watchOnly').disabled=true;
  se.unlock();bgm.start();$('watchSound').hidden=true;
  try{const d=await request({action:'fumblez-skip'});if(!d.ok)throw Error('未確認');skipped=true;hidePrediction();}
  catch(e){$('watchFeedback').textContent='観戦のみの受付を確認できません。再試行してください。';}
  finally{stakeBusy=false;$('watchOnly').disabled=false;updateChoice();}
 };
 $('watchConfirm').onclick=async()=>{if($('watchConfirm').disabled)return;stakeBusy=true;updateChoice();$('watchFeedback').textContent='受付中…';
  try{const d=await request({action:'stake',side:chosen,currency:$('watchCurrency').value,amount:Number($('watchAmount').value)});if(!d.accepted)throw Error('未確認');skipped=true;hidePrediction();se.unlock();bgm.start();$('watchSound').hidden=true;$('status').textContent='予想受付完了';}
  catch(e){try{const receipt=await request({action:'receipt'});if(receipt.accepted){skipped=true;hidePrediction();$('status').textContent='予想受付完了';}else $('watchFeedback').textContent='受付できませんでした：'+e.message;}catch{$('watchFeedback').textContent='受付結果を確認できません。再接続してください。';skipped=true;hidePrediction();}}
  finally{stakeBusy=false;updateChoice();}
 };
 $('watchSound').hidden=false;$('watchSound').onclick=()=>{se.unlock();bgm.start();$('watchSound').hidden=true;};
 $('watchRefresh').onclick=()=>void poll();
 window.addEventListener('pagehide',()=>{stopping=true;clearTimeout(watchTimer);hidePrediction();stop();});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(watchTimer);clearHpNotices();se.stop();}else if(!finished&&!stopping)void poll();});
 $('editor').hidden=true;$('battle').hidden=false;document.body.classList.add('battling','spectating');$('status').textContent='放送を確認中…';$('status').classList.add('watch-message');$('pause').hidden=true;$('again').hidden=true;$('exit').textContent='ARENAへ';$('exit').onclick=()=>{location.href=location.origin+'/arena';};
 if(!/^[0-9a-f-]{36}$/.test(id)){$('status').textContent='放送IDが無効です';$('status').classList.add('watch-message');return;}
 void poll();
}
