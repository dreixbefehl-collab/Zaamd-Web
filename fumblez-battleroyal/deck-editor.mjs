// Deck editor for the isolated 12-card candidate. Does not purchase cards.
import {DECK_SIZE,starterDeck,validateDeck,addDeckCard,removeDeckCard,pilotName} from './pilot-deck.mjs';
import {orderedPickerCards,pilotPickerSlots,appendPickerCategory} from './card-picker.mjs';
const errorCopy={invalid_deck_size:'デッキは12枚までだ。',duplicate_pilot_limit:'同じ名前のカードは色違いも含めて2枚までだ。',pilot_locked:'未解放のカードだ。SHOPで解放しよう。',invalid_deck_index:'カードを選び直そう。'};
export const pilotDetails={
 arkin:['自分が同じ出目を2個以上出した時、自分の6をすべて1に変える。',''],
 ray:['相手のゾロ目で50ダメージ。','相手が同じ出目を2個以上出した時に発動する。'],
 jake:['自分の1につきHP50回復。','通常ダイスの1の個数だけ回復する。HPは最大HPを超えない。'],
 arts:['自分の1につき攻撃値＋50。','通常のCriticalによる攻撃値上昇とは別に加算する。'],
 bull:['攻撃値＋50。','攻撃値に常時加算する。'],
 fan:['相手が同じ出目を2個以上出した時、相手の1をすべて6に変える。',''],
 gil:['DF＋50。','防御モードでDFが有効になる。3枚発動中ならDF＋150。'],
 oath:['自分の6につきHP50回復。','6が2個以上出た時の共通ファンブルダメージを無効化する。'],
 emperor:['相手の機体にダメージを与えるとHP50回復。',''],
 shield:['自分が6を出すと相手に50ダメージ。','通常ダイスに6が1個以上あれば発動する。'],
 sword:['同じ個数のダイスを振った相手に50ダメージ。','どちらのダイスを振り直しても再発動する。'],
 cannon:['相手が6を出すと相手に50ダメージ。','相手の通常ダイスに6が1個以上あれば発動する。'],
 'kul-master':['自分か相手が1を出すと相手に50ダメージ。攻撃値＋50。','1が複数出ても1回発動。相手の機体にダメージを与えるとHP50回復。最後に自分の6につき自分に50ダメージ。'],
 'emperor-master':['相手の機体にダメージを与えるとHP50回復。','帝の元の攻撃値250の攻撃は＋100。同名の皇帝と合わせて山札2枚まで。'],
 'arkin-master':['自分が同じ出目を2個以上出した時、自分の6をすべて1に変える。','王の元の攻撃値350の攻撃は＋100。同名のアーキンと合わせて山札2枚まで。'],
 'bull-master':['攻撃値＋50。騎の変形が可能になる。','発動中なら騎はダイスを振る前に壱式・弐式・参式を選べる。能力を失うと壱式に戻る。通常ブルと合わせて山札2枚まで。'],
 inma:['自分と相手の6につきカウント＋1。攻撃値＋50×カウント。','発動中のINMAが2枚なら6の目1個につき＋2、3枚なら＋3。カウントは最初の1枚にまとめ、合計6が上限（攻撃値＋300）。今回の6も即時加算する。攻撃成功（機体・サブパイロット）、カウンターを持つカードが控えに戻る時、復帰時に0にする。']
};
export function deckPoolSlots(cards){return pilotPickerSlots(orderedPickerCards(cards,'pilot'));}
export function createEditor(cards,ids=null,unlocked=[]){return {ids:validateDeck(cards,ids??starterDeck(cards),unlocked,false),selected:null,error:''};}
export function tapEditor(cards,state,zone,key,unlocked=[]){
 const id=zone==='pool'?key:zone==='deck'?state.ids[key]:null;
 if(!id||!cards.pilots.some(c=>c.id===id))throw Error('invalid_card');
 const token=zone+':'+key;
 const selection={token,id};
 const same=state.selected?.token===token&&state.selected.id===id||zone==='deck'&&state.selected?.token?.startsWith('deck:')&&state.selected.id===id;
 if(!same)return {...state,selected:selection,error:''};
 try{
  const ids=zone==='pool'?addDeckCard(cards,state.ids,id,unlocked):removeDeckCard(state.ids,key);
  // Keep the selected card's details and allow repeated taps. Never remove a different card shifted into its old slot.
  if(zone==='deck'){const next=ids[key]===id?key:ids.indexOf(id);selection.token=next<0?null:'deck:'+next;}
  return {ids,selected:selection,error:''};
 }
 catch(e){return {...state,selected:selection,error:errorCopy[e.message]??'カードを選び直そう。'};}
}
export function clearEditor(state){return {...state,ids:[],selected:null,error:''};}
export function mountDeckEditor({cards,artNode,owned=()=>[],initial=null,onSave=()=>{},canEdit=()=>true,trigger}){
 let saved=validateDeck(cards,initial??starterDeck(cards),owned()),draft=null,saving=false;
 const el=(tag,t,cls)=>{const n=document.createElement(tag);if(t!=null)n.textContent=t;if(cls)n.className=cls;return n;};
 const button=(t,fn)=>{const n=el('button',t);n.type='button';n.onclick=fn;return n;};
 const dialog=el('dialog',null,'br-deck-editor');dialog.setAttribute('aria-label','デッキ構築');document.body.append(dialog);
 const head=el('div',null,'br-picker-head'),title=el('h2','デッキ構築'),close=button('閉じる',()=>dialog.close());head.append(title,close);
 const detail=el('section',null,'br-deck-detail');detail.setAttribute('aria-live','polite');
 const content=el('div',null,'br-deck-columns'),poolPane=el('div',null,'br-deck-pane'),deckPane=el('div',null,'br-deck-pane'),poolScroll=el('div',null,'br-deck-scroll'),deckScroll=el('div',null,'br-deck-scroll'),poolTitle=el('h3','カードプール'),pool=el('div',null,'br-deck-grid br-deck-pool'),deckTitle=el('h3','デッキ 12 / 12'),grid=el('div',null,'br-deck-grid br-deck-list');
 const note=el('p','1回タップで詳細。選択中の同じカードはタップするたびに追加・除去する。','br-deck-help');
 const status=el('p','','br-deck-status');status.setAttribute('role','status');
 const footer=el('div',null,'br-picker-footer');
 const zero=button('全て0にする',()=>{draft=clearEditor(draft);render();});
 const save=button('保存',async()=>{if(saving||!canEdit())return;saving=true;save.disabled=true;close.disabled=true;zero.disabled=true;content.inert=true;status.textContent='保存中…';try{const next=validateDeck(cards,draft.ids,owned());const result=await onSave([...next]);if(result===false)throw Error('save_failed');saved=next;dialog.close();refresh();}catch(e){status.textContent=errorCopy[e.message]??'保存できなかった。もう一度試そう。';}finally{saving=false;close.disabled=false;zero.disabled=false;content.inert=false;if(dialog.open)save.disabled=draft.ids.length!==DECK_SIZE||!canEdit();}});
 footer.append(zero,save);poolScroll.append(pool);deckScroll.append(grid);poolPane.append(poolTitle,poolScroll);deckPane.append(deckTitle,deckScroll);content.append(poolPane,deckPane);dialog.append(head,note,detail,content,status,footer);
 function cardButton(c,zone,key){const label=c.name+(c.grade!=='normal'?' / '+c.grade:'');const n=button('',()=>{const previous=draft.ids;draft=tapEditor(cards,draft,zone,key,owned());if(previous!==draft.ids)render();else update();});n.className='br-deck-card';n.dataset.token=zone+':'+key;n.setAttribute('aria-label',label);n.append(artNode({pilot:c.id},'pilot'),el('small',label));if(zone==='pool'){const num=draft.ids.filter(id=>pilotName(cards,id)===c.name).length;n.append(el('small',c.chipPrice&&!owned().includes(c.id)?'未解放':'同名 '+num+'/2'));}return n;}
 function update(){const c=cards.pilots.find(p=>p.id===draft.selected?.id);detail.replaceChildren();if(c){const [effect,explain]=pilotDetails[c.id]??[c.effect,''];detail.append(el('strong',c.name+(c.grade!=='normal'?' / '+c.grade:'')),el('p',effect),el('small',explain));}else detail.append(el('p','カードをタップすると能力を確認できる。'));for(const n of dialog.querySelectorAll('[data-token]'))n.setAttribute('aria-pressed',String(n.dataset.token===draft.selected?.token));status.textContent=draft.error;save.disabled=draft.ids.length!==DECK_SIZE||!canEdit();deckTitle.textContent='デッキ '+draft.ids.length+' / '+DECK_SIZE;}
 function render(){const poolTop=poolScroll.scrollTop,deckTop=deckScroll.scrollTop;grid.replaceChildren();pool.replaceChildren();for(const [i,id] of draft.ids.entries())grid.append(cardButton(cards.pilots.find(c=>c.id===id),'deck',i));let previousGrade=null;for(const c of deckPoolSlots(cards)){if(!c){const gap=el('span');gap.setAttribute('aria-hidden','true');pool.append(gap);continue;}appendPickerCategory(pool,c,previousGrade);previousGrade=c.grade;pool.append(cardButton(c,'pool',c.id));}update();poolScroll.scrollTop=poolTop;deckScroll.scrollTop=deckTop;}
 function refresh(){if(trigger){trigger.textContent='デッキ構築 '+saved.length+' / '+DECK_SIZE;trigger.disabled=!canEdit();}}
 function open(){if(!canEdit())return;draft=createEditor(cards,saved,owned());render();dialog.showModal();poolScroll.scrollTop=0;deckScroll.scrollTop=0;}
 if(trigger)trigger.onclick=open;dialog.addEventListener('cancel',e=>{if(saving)e.preventDefault();});dialog.addEventListener('close',()=>{draft=null;trigger?.focus({preventScroll:true});});refresh();
 return {open,refresh,value:()=>[...saved],replace(ids){saved=validateDeck(cards,ids,owned());refresh();}};
}
