// UI-only order: keep card data, CPU random selection and saved IDs untouched.
const MACHINE_ORDER=['騎','博','将','官','帝','衛','王','士','軍'];
const PILOT_ORDER=['bull','oath','fan','gil','emperor','cannon','sword','shield','arkin','ray','jake','arts','bull-master','emperor-master','arkin-master','kul-master','inma'];
// Preferences are local to this browser and the authenticated account, not a match.
export const DEFAULT_SETUP=Object.freeze({machine:'騎',pilot:'bull',counts:Object.freeze([3,3,3]),formCounts:Object.freeze([3,3,3]),defenseCount:5});
const validCounts=a=>Array.isArray(a)&&a.length===3&&a.every(n=>Number.isInteger(n)&&n>=0&&n<=9)&&a.reduce((s,n)=>s+n,0)===9;
const validDefense=n=>Number.isInteger(n)&&n>=0&&n<=10;
export function normalizeSetup(cards,value,owned=[],fallback=DEFAULT_SETUP){
 const machine=cards.machines.some(c=>c.name===value?.machine)?value.machine:fallback.machine;
 const pilot=cards.pilots.find(c=>c.id===value?.pilot&&(!c.chipPrice||owned.includes(c.id)))?.id??fallback.pilot;
 return {machine,pilot,counts:[...(validCounts(value?.counts)?value.counts:fallback.counts)],formCounts:[...(validCounts(value?.formCounts)?value.formCounts:fallback.formCounts)],defenseCount:validDefense(value?.defenseCount)?value.defenseCount:fallback.defenseCount};
}
const setupKey=id=>'zaamd.br.setup.v1:'+id;
export function loadSetup(storage,id,cards,owned=[]){
 let saved=null;
 if(typeof id==='string'&&id)try{saved=JSON.parse(storage?.getItem(setupKey(id))??'null');}catch{}
 return normalizeSetup(cards,saved,owned);
}
export function saveSetup(storage,id,cards,value,owned=[]){
 if(typeof id!=='string'||!id)return false;
 try{if(!storage)return false;const key=setupKey(id),raw=JSON.stringify(normalizeSetup(cards,value,owned,loadSetup(storage,id,cards,owned)));if(storage.getItem(key)!==raw)storage.setItem(key,raw);return true;}catch{return false;}
}
export function orderedPickerCards(cards,kind){
 const order=kind==='machine'?MACHINE_ORDER:PILOT_ORDER,items=kind==='machine'?cards.machines:cards.pilots;
 const rank=c=>{const i=order.indexOf(c.id??c.name);return i<0?order.length:i;};
 return [...items].sort((a,b)=>rank(a)-rank(b));
}
export function appendPickerCategory(grid,card,previousGrade){
 if(previousGrade!==null&&Boolean(card.chipPrice)===(previousGrade!=='normal'))return;
 const heading=document.createElement('strong');heading.className='br-picker-category';heading.style.gridColumn='1 / -1';heading.textContent=card.chipPrice?'CHIP交換パイロット':'通常パイロット';grid.append(heading);
}
const CHIP_PAIRS=[['bull-master','emperor-master'],['arkin-master','kul-master'],['inma',null]];
// Keep each purchased pilot in its assigned column even when only one of a pair is available.
export function pilotPickerSlots(values){
 const byId=new Map(values.map(c=>[c.id,c]));
 return [...values.filter(c=>!c.chipPrice),...CHIP_PAIRS.filter(pair=>pair.some(id=>byId.has(id))).flatMap(pair=>pair.map(id=>byId.get(id)??null))];
}
// The native selects remain the internal draft values, not a visible picker.
export function mountCardPicker({cards,available=()=>true,artNode,owned=()=>[],preview=false,onExchange=async()=>false,balance=()=>0,canExchange=()=>false,pilotSummary=c=>c.effect}){
 const dialog=document.createElement('dialog');dialog.className='br-card-picker';dialog.setAttribute('aria-label','カードを選ぶ');document.body.append(dialog);
 const el=(tag,t,cls)=>{const n=document.createElement(tag);if(t!=null)n.textContent=t;if(cls)n.className=cls;return n;};
 const button=(t,fn)=>{const b=el('button',t);b.type='button';b.onclick=fn;return b;};
 const selects={},triggers={};let kind=null,chosen=null,scroll=0;
 for(const k of ['machine','pilot']){
  const select=document.getElementById(k),trigger=button('',()=>open(k));selects[k]=select;triggers[k]=trigger;
  // A wrapping label forwards image taps to its native select on Android.
  // Remove that implicit activation, including when a cached older HTML shell is used.
  const field=select.closest('label');if(field){const group=document.createElement('div');group.className='br-card-field';group.append(...field.childNodes);field.replaceWith(group);}
  select.classList.add('br-native-select');select.hidden=true;select.tabIndex=-1;select.setAttribute('aria-hidden','true');trigger.className='br-card-trigger';trigger.id=k+'Picker';trigger.setAttribute('aria-label',k==='machine'?'機体カードを選ぶ':'パイロットカードを選ぶ');
  select.after(trigger);const img=document.getElementById(k+'Art');img.onclick=e=>{e.preventDefault();e.stopPropagation();if(!trigger.disabled)open(k);};img.style.cursor='pointer';
 }
 const get=(k,id)=>k==='machine'?cards.machines.find(c=>c.name===id):cards.pilots.find(c=>c.id===id);
 const label=c=>c.name+(c.grade&&c.grade!=='normal'?' / '+c.grade:'');
 const summary=(k,c)=>k==='machine'?'HP '+c.hp+' / DF '+c.df+' / SP '+c.sp+'\n攻撃 '+c.attack.join(' / '):pilotSummary(c);
 const status=(k,c)=>k==='pilot'&&c.chipPrice&&!owned().includes(c.id)?(preview?'限定カード':'未所持・'+c.chipPrice+' CHIP'):'';
 const art=(k,c,form=1)=>artNode(k==='machine'?{machine:c.name,form}:{pilot:c.id},k);
 function refresh(){
  for(const o of selects.pilot.options){const c=get('pilot',o.value);o.disabled=!preview&&!!c?.chipPrice&&!owned().includes(c.id);}
  if(selects.pilot.selectedOptions[0]?.disabled&&!selects.pilot.disabled)selects.pilot.value=DEFAULT_SETUP.pilot;
  for(const k of ['machine','pilot']){const select=selects[k],b=triggers[k],c=get(k,select.value);b.textContent=(c?label(c):'選ぶ')+'  ›';b.disabled=select.disabled;}
  if(dialog.open&&kind&&kind!=='shop'&&selects[kind].disabled)dialog.close();
 }
 const observer=new MutationObserver(refresh);for(const s of Object.values(selects))observer.observe(s,{attributes:true,attributeFilter:['disabled']});
 function shell(title){dialog.replaceChildren();const head=el('div',null,'br-picker-head');head.append(el('h2',title),button('閉じる',()=>dialog.close()));dialog.append(head);}
 function list(){
  shell(kind==='shop'?'SHOP｜カード交換':kind==='machine'?'機体を選ぼう！':'パイロットを選ぼう！');
  const grid=el('div',null,'br-picker-grid');const k=kind==='shop'?'pilot':kind;const values=orderedPickerCards(cards,k).filter(c=>kind==='shop'||available(k,c)).filter(c=>k==='machine'||(kind==='shop'?c.chipPrice:preview||!c.chipPrice||owned().includes(c.id)));if(kind==='shop'){dialog.append(el('p','残高 '+balance()+' CHIP'));if(!values.length)dialog.append(el('p','交換できるカードはありません。'));}
  let previousGrade=null;
  for(const c of (k==='pilot'?pilotPickerSlots(values):values)){
   if(!c){if(previousGrade===null||previousGrade==='normal'){const paid=values.find(x=>x.chipPrice);if(paid){appendPickerCategory(grid,paid,previousGrade);previousGrade=paid.grade;}}const gap=el('span');gap.setAttribute('aria-hidden','true');grid.append(gap);continue;}
   if(k==='pilot'){appendPickerCategory(grid,c,previousGrade);previousGrade=c.grade;}
   const id=c.id??c.name,b=button('',()=>{scroll=grid.scrollTop;chosen=id;detail();});b.className='br-picker-card';b.dataset.cardId=id;b.setAttribute('aria-label',label(c));b.setAttribute('aria-pressed',String(id===selects[k]?.value));
   b.append(art(k,c),el('strong',label(c)),el('span',summary(k,c),'br-card-summary'));
   const purchased=kind==='shop'&&owned().includes(id);if(purchased){b.classList.add('br-shop-owned');b.dataset.owned='true';b.setAttribute('aria-label',label(c)+' 購入済み');}
   const badge=purchased?'購入済み':status(k,c);if(badge)b.append(el('small',badge,purchased?'br-owned-label':'br-card-lock'));grid.append(b);
  }
  dialog.append(grid);grid.scrollTop=scroll;
 }
 function detail(){
  const k=kind==='shop'?'pilot':kind,c=get(k,chosen);if(!c)return; shell(label(c));
  const body=el('div',null,'br-picker-detail');body.append(art(k,c),el('p',summary(k,c)));
  if(kind==='machine'&&c.name==='騎'){const forms=el('div',null,'br-picker-forms');for(let i=0;i<cards.knightForms.length;i++){const f=cards.knightForms[i],cell=el('div');cell.append(art(kind,c,i+1),el('strong',f.name),el('small','攻撃 '+f.attack.join(' / ')));forms.append(cell);}body.append(forms);}
  const badge=status(kind,c);if(badge)body.append(el('p',badge+'（カード選択だけではCHIPを消費しません）','br-card-lock'));
  const footer=el('div',null,'br-picker-footer');if(kind==='shop'){const purchased=owned().includes(c.id);const msg=el('p',''),buy=button(purchased?'購入済み':c.chipPrice+' CHIPで交換',async()=>{if(!canExchange()||balance()<c.chipPrice||owned().includes(c.id))return;buy.disabled=true;try{if(await onExchange(c.id)){list();return;}msg.textContent='交換できませんでした。';}finally{buy.disabled=owned().includes(c.id)||!canExchange()||balance()<c.chipPrice;}});buy.disabled=owned().includes(c.id)||!canExchange()||balance()<c.chipPrice;footer.append(button('一覧に戻る',list),buy);dialog.append(body,msg,footer);return;}footer.append(button('一覧に戻る',list),button('このカードを選ぶ',()=>{const s=selects[kind];if(s.disabled){dialog.close();return;}s.value=chosen;s.dispatchEvent(new Event('change',{bubbles:true}));dialog.close();refresh();}));dialog.append(body,footer);
 }
 function open(k){if(selects[k].disabled||dialog.open)return;kind=k;scroll=0;list();dialog.showModal();}
 dialog.addEventListener('close',()=>{if(kind&&triggers[kind])triggers[kind].focus({preventScroll:true});});
 if(!preview){const shop=button('SHOP｜カード交換',()=>{kind='shop';scroll=0;list();dialog.showModal();});shop.id='openShop';shop.className='guide-launch';document.getElementById('openGuide').after(shop);}refresh();return {refresh};
}
