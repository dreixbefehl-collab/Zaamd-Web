// Deck-specific presentation primitives. The controller owns choice validation.
import {DECK_SIZE,activeSubSlots,activeSubCards} from './pilot-deck.mjs';
function inmaCounter(player,card){const top=[...(player.deck?.main&&!player.spUsed?[player.deck.main]:[]),...activeSubCards(player.deck??{subs:[]})].find(c=>c.pilot==='inma');return card.key===top?.key?Math.min(6,player.pilotCounters?.[card.key]??0):null;}
export function stackModel(player){
 const d=player.deck,subs=d?.subs??[],main=d?.main,slots=activeSubSlots(d??{subs:[]});
 return {remaining:d?.remaining??0,reserveCount:subs.length-slots.filter(Boolean).length,cards:[...(main?[{...main,role:'main',...(player.spTurns!==undefined?{spTurns:player.spTurns}:{}),spent:!!player.spUsed,permanent:!!player.spPermanent,recovery:player.spUsed?(player.spRecovery??1):0}]:[]),...slots.flatMap((c,i)=>c?[{...c,role:'sub',order:i+1}]:[])].map(c=>({...c,count:inmaCounter(player,c)}))};
}
export function choiceModel(snapshot,playerId){
 const w=snapshot.window;if(!w||!playerId)return null;
 if(w.kind==='attack-target'&&w.options?.attack&&!Object.hasOwn(w.submitted??{},'attack')){
  const target=snapshot.players[w.target];if(!target)return null;
  return {kind:'attack',id:w.id,actor:w.target,items:w.options.attack.flatMap(key=>key==='machine'?[{key,kind:'machine',player:target}]:activeSubCards(target.deck).filter(c=>c.key===key).map(c=>({...c,kind:'pilot',count:inmaCounter(target,c)})))};
 }
 if(['standby-turn','standby-target'].includes(w.kind)&&w.options?.subs&&!Object.hasOwn(w.submitted??{},'subs')){
  const player=snapshot.players[playerId];if(!player)return null;
  const available=player.deck.subs.filter(c=>w.options.subs.includes(c.key));
  // Only reorder the presentation; internal slots retain their selected activation order.
  if(available.every(c=>Number.isInteger(c.deckIndex)))available.sort((a,b)=>a.deckIndex-b.deckIndex);
  return {kind:'subs',id:w.id,actor:playerId,items:available.map(c=>({...c,kind:'pilot',count:inmaCounter(player,c)}))};
 }
 return null;
}
// Construction slots are presentation-only. Legacy snapshots without indices
// keep their old compact layout; no unknown position is invented.
export function standbySlots(items){
 const valid=items.every(c=>Number.isInteger(c.deckIndex)&&c.deckIndex>=0&&c.deckIndex<DECK_SIZE)&&new Set(items.map(c=>c.deckIndex)).size===items.length;
 if(!valid)return items;
 const slots=Array(DECK_SIZE).fill(null);for(const c of items)slots[c.deckIndex]=c;return slots;
}
export function selectStandby(previous,key,valid){
 if(!valid.includes(key)||previous.length>=2)return previous;
 if(previous.includes(key))return previous.filter(k=>k!==key);
 return [...previous,key];
}
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
function counter(value){const n=node('b',value+'/6','br-deck-counter');n.setAttribute('aria-label','INMA カウント '+value);return n;}
export function renderPilotStack(player,{artNode,backNode,activeKeys=[]}){
 const m=stackModel(player),wrap=node('span',null,'br-deck-stack');wrap.dataset.reserves=String(m.reserveCount);
 const slot=node('span',null,'br-deck-stack-faces');const cards=m.cards;wrap.dataset.cards=String(cards.length);wrap.dataset.main=String(cards.some(c=>c.role==='main'));wrap.dataset.active=String(cards.some(c=>activeKeys.includes(c.key)));
 if(!cards.some(c=>c.role==='main')){const empty=node('span','メインパイロット喪失','br-deck-main-empty');slot.append(empty);}
 for(const c of [...cards].reverse()){
  const tile=node('span',null,'br-deck-stack-card');tile.dataset.cardKey=c.key;tile.dataset.slot=c.role==='main'?'main':String(c.order);
  if(activeKeys.includes(c.key))tile.classList.add('pilot-activated');
  if(c.spent){if(c.permanent){tile.dataset.spSpent='true';tile.setAttribute('aria-label','SP使用済み');}else{tile.dataset.spRecovery=String(c.recovery);tile.setAttribute('aria-label','SP復活まであと'+c.recovery+'回');}}const art=c.spent?backNode():artNode({pilot:c.pilot},'pilot');if(c.role==='main'&&c.spTurns>0&&!c.spent){tile.dataset.spTurns=String(c.spTurns);tile.setAttribute('aria-label','SPモード '+c.spTurns+'回使用済み');art.style.rotate=c.spTurns===1?'90deg':'180deg';}tile.append(art);if(c.count!==null&&!c.spent)tile.append(counter(c.count));slot.append(tile);
 }
 wrap.append(slot);return wrap;
}
export function deckPileNode(backNode){const n=node('span',null,'br-deck-count');n.setAttribute('role','img');n.setAttribute('aria-label','山札');for(let i=2;i>=0;i--){const card=backNode();card.classList.add('br-deck-pile-card');card.dataset.layer=String(i);card.setAttribute('aria-hidden','true');card.alt='';n.append(card);}return n;}
export function createDeckChoiceView({host,playerId,artNode,onChoose,clock=()=>Date.now(),pilotSummary=null}){
 let current=null,picks=[],sent=false;
 function clear(){host.querySelector('.br-deck-choice-screen')?.remove();current=null;picks=[];sent=false;}
 function render(snapshot){
  const m=choiceModel(snapshot,playerId),w=snapshot.window;
  if(!m){clear();return false;}
  const available=clock()>=(w.selectAt??0)&&clock()<w.deadline;
  if(current!==m.id){clear();current=m.id;const screen=node('div',null,'br-deck-choice-screen');screen.setAttribute('role','group');screen.append(node('strong',m.kind==='attack'?'攻撃対象を選択':'STANDBY｜サブパイロットを2枚選択','br-deck-choice-heading'),node('small',m.kind==='attack'?(m.items.every(c=>c.kind==='machine')?'機体を選択':m.items.every(c=>c.kind==='pilot')?'サブパイロットを選択':'機体またはサブパイロット'):'タップした順に能力が発動する。','br-deck-choice-help'));const grid=node('div',null,'br-deck-choice-grid');const timer=node('strong','','br-deck-choice-timer');timer.setAttribute('aria-live','off');screen.append(timer,grid);
   const cells=m.kind==='subs'?standbySlots(m.items):m.items;
   for(const [i,c] of cells.entries()){if(!c){const empty=node('span',null,'br-deck-choice-empty');empty.dataset.slot=String(i);empty.setAttribute('aria-hidden','true');grid.append(empty);continue;}const btn=node('button',null,'br-deck-choice-card');btn.dataset.slot=String(i);btn.type='button';btn.dataset.key=c.key;btn.append(c.kind==='machine'?artNode(c.player,'machine'):artNode({pilot:c.pilot},'pilot'));if(c.kind==='machine')btn.append(node('small','機体'));if(m.kind==='subs'&&pilotSummary&&c.kind==='pilot')btn.append(node('small',pilotSummary(c.pilot),'br-guide-pilot-summary'));if(c.count!=null)btn.append(counter(c.count));btn.onclick=()=>{if(btn.disabled||sent)return;if(m.kind==='attack'){sent=true;onChoose(m.id,'attack',c.key);}else{picks=selectStandby(picks,c.key,m.items.map(x=>x.key));for(const el of grid.querySelectorAll('button')){const order=picks.indexOf(el.dataset.key);el.dataset.order=order<0?'':String(order+1);el.setAttribute('aria-pressed',String(order>=0));}if(picks.length===2){sent=true;onChoose(m.id,'subs',[...picks]);}}};grid.append(btn);}
   grid.dataset.choiceKind=m.kind;if(m.kind==='subs'&&pilotSummary)grid.dataset.guideSummary='true';
   if(m.kind==='subs'){const keep=node('button','そのまま','br-deck-keep');keep.type='button';keep.onclick=()=>{if(keep.disabled||sent)return;sent=true;onChoose(m.id,'subs',null);};screen.append(keep);}host.append(screen);
  }
  const screen=host.querySelector('.br-deck-choice-screen');screen.querySelector('.br-deck-choice-timer').textContent=w.unlimitedChoices?'時間制限なし':clock()<(w.selectAt??0)?'準備':Math.max(0,Math.ceil((w.deadline-clock())/1000))+'秒';for(const btn of screen.querySelectorAll('button'))btn.disabled=!available||sent;return true;
 }
 return {render,clear};
}
