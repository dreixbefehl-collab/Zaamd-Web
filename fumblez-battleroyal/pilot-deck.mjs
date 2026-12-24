// Isolated pilot-deck model. No combat, wallet or production integration yet.
export const DECK_SIZE=12,MAX_SAME_NAME=2;
function cardFor(cards,id){const card=cards.pilots.find(p=>p.id===id);if(!card)throw Error('unknown_pilot');return card;}
export function pilotName(cards,id){return cardFor(cards,id).name;}
export function starterDeck(cards){const ids=cards.pilots.filter(p=>p.chipPrice===0).map(p=>p.id);if(ids.length!==DECK_SIZE)throw Error('invalid_starter_cards');return ids;}
function allowedCard(cards,id,unlocked){const p=cardFor(cards,id);return p.chipPrice===0||unlocked.includes(id);}
export function validateDeck(cards,ids,unlocked=[],complete=true){if(!Array.isArray(ids)||ids.length>DECK_SIZE||(complete&&ids.length!==DECK_SIZE))throw Error('invalid_deck_size');const counts=new Map();for(const id of ids){if(!allowedCard(cards,id,unlocked))throw Error('pilot_locked');const name=pilotName(cards,id);const n=(counts.get(name)??0)+1;if(n>MAX_SAME_NAME)throw Error('duplicate_pilot_limit');counts.set(name,n);}return [...ids];}
export function addDeckCard(cards,ids,id,unlocked=[]){return validateDeck(cards,[...ids,id],unlocked,false);}
export function removeDeckCard(ids,index){if(!Number.isInteger(index)||index<0||index>=ids.length)throw Error('invalid_deck_index');return ids.filter((_,i)=>i!==index);}
export function shuffleDeck(ids,random){if(typeof random!=='function')throw Error('random_required');const a=[...ids];for(let i=a.length-1;i>0;i--){const x=random();if(!Number.isFinite(x)||x<0||x>=1)throw Error('invalid_random');const j=Math.floor(x*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
export function createPilotDeck(cards,main,ids,unlocked,random,{constructionOrder=false}={}){if(!allowedCard(cards,main,unlocked))throw Error('pilot_locked');const validated=validateDeck(cards,ids,unlocked);const drawPile=constructionOrder?shuffleDeck(validated.map((_,i)=>i),random).map((deckIndex,i)=>({key:'sub-'+i,pilot:validated[deckIndex],deckIndex})):shuffleDeck(validated,random).map((pilot,i)=>({key:'sub-'+i,pilot}));return {main:{key:'main',pilot:main},drawPile,subs:[],grave:[],banishedNames:[]};}
// Old saved decks lack individual construction positions. Recover them from the original match draft without touching draw order or active slots.
export function restoreConstructionOrder(deck,ids){
 if(!Array.isArray(ids)||ids.length!==DECK_SIZE)return false;
 const all=[...deck.drawPile,...deck.subs,...deck.grave.filter(c=>c.key!=='main')];
 if(all.length!==DECK_SIZE||all.every(c=>Number.isInteger(c.deckIndex)))return false;
 const positions=new Map();for(const [i,pilot] of ids.entries()){if(!positions.has(pilot))positions.set(pilot,[]);positions.get(pilot).push(i);}
 const ranked=[...all].sort((a,b)=>Number(a.key.slice(4))-Number(b.key.slice(4))).map(c=>[c,positions.get(c.pilot)?.shift()]);
 if(ranked.some(([,i])=>!Number.isInteger(i)))return false;
 for(const [c,i] of ranked)c.deckIndex=i;
 return true;
}
export function drawPilot(cards,state){if(!state.drawPile.length)return {state,event:null};const [card,...drawPile]=state.drawPile;const discarded=state.banishedNames.includes(pilotName(cards,card.pilot));return {state:{...state,drawPile,subs:discarded?state.subs:[...state.subs,card],grave:discarded?[...state.grave,card]:state.grave},event:{kind:'pilot-draw',card,discarded,remaining:drawPile.length}};}
// A removed active card leaves a vacancy until the next standby, even across draws.
export function activeSubSlots(state){return Array.isArray(state.activeSubKeys)?state.activeSubKeys.map(key=>state.subs.find(c=>c.key===key)??null):state.subs.slice(0,2);}
export function activeSubCards(state){return activeSubSlots(state).filter(Boolean);}
export function selectSubs(state,keys,{constructionOrder=false}={}){if(keys===null){if(!Array.isArray(state.activeSubKeys))return state;
 if(constructionOrder){
  // At standby, keep surviving active slots and fill only vacancies, using
  // the visible construction order instead of draw or previous selection order.
  const slots=Array.from({length:2},(_,i)=>activeSubSlots(state)[i]?.key??null);
  const reserve=state.subs.filter(c=>!slots.includes(c.key));
  if(reserve.every(c=>Number.isInteger(c.deckIndex)))reserve.sort((a,b)=>a.deckIndex-b.deckIndex);
  for(let i=0;i<slots.length;i++)if(slots[i]===null&&reserve.length)slots[i]=reserve.shift().key;
  return {...state,activeSubKeys:slots};
 }
 const {activeSubKeys,...rest}=state;return rest;}const n=Math.min(2,state.subs.length);if(!Array.isArray(keys)||keys.length!==n||new Set(keys).size!==n)throw Error('invalid_sub_selection');const selected=keys.map(k=>{const c=state.subs.find(x=>x.key===k);if(!c)throw Error('invalid_sub_selection');return c;});const {activeSubKeys,...rest}=state;return {...rest,subs:[...selected,...state.subs.filter(c=>!keys.includes(c.key))]};}
export function activePilotCards(state,mainSpent=false){return [...(state.main&&!mainSpent?[state.main]:[]),...activeSubCards(state)];}
export function attackableSubs(state){return state.subs.map(c=>({...c}));}
export function removePilotName(cards,state,targetKey){const target=state.subs.find(c=>c.key===targetKey);if(!target)throw Error('invalid_pilot_target');const name=pilotName(cards,target.pilot);const same=c=>pilotName(cards,c.pilot)===name;const mainLost=!!state.main&&same(state.main);const removed=[...(mainLost?[state.main]:[]),...state.subs.filter(same)];const active=activeSubSlots(state);const vacancies=active.some(c=>c&&same(c))?{activeSubKeys:Array.from({length:2},(_,i)=>active[i]&&!same(active[i])?active[i].key:null)}:{};return {state:{...state,...vacancies,main:mainLost?null:state.main,subs:state.subs.filter(c=>!same(c)),grave:[...state.grave,...removed],banishedNames:[...new Set([...state.banishedNames,name])]},event:{kind:'pilot-remove',targetKey,name,removed,mainLost}};}
export function publicPilotDeck(state){return {main:state.main?{...state.main}:null,remaining:state.drawPile.length,...(Array.isArray(state.activeSubKeys)?{activeSubKeys:[...state.activeSubKeys]}:{}),subs:state.subs.map(c=>({...c})),grave:state.grave.map(c=>({...c})),banishedNames:[...state.banishedNames]};}

// A batch is one draw phase, with existing active slots and banishment preserved.
export function drawPilotBatch(cards,state,count=1){
 const first=state.drawPile.length===DECK_SIZE;let next=state;const drawn=[];
 if(count>1&&!first&&state.drawPile.length&&!Array.isArray(state.activeSubKeys)&&activeSubCards(state).length<2){const slots=activeSubSlots(state);next={...state,activeSubKeys:[slots[0]?.key??null,slots[1]?.key??null]};}
 for(let i=0;i<count&&next.drawPile.length;i++){const r=drawPilot(cards,next);next=r.state;drawn.push(r.event);}
 if(!drawn.length)return {state,event:null};
 const active=activeSubSlots(next);return {state:next,event:{kind:'pilot-draw',batch:true,first,remaining:next.drawPile.length,cards:drawn.map(e=>({...e,slot:e.discarded?'grave':active.some(c=>c?.key===e.card.key)?'sub':'reserve'}))}};
}
