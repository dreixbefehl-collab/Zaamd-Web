// Isolated deck-combat candidate, based on existing BattleRoyal combat. Not wired to live play.
import {initialRing,makeBag,recordKnockout} from './core.mjs';
import {starterDeck,createPilotDeck,drawPilot,drawPilotBatch,selectSubs,activeSubCards,activePilotCards,publicPilotDeck,removePilotName} from './pilot-deck.mjs';
import {hasRepeatedFace,normalCritical,normalWinner,diceCountWinner,deckFumbleDamage,effectiveSpeeds,extraCount,candidateImpact} from './dice.mjs';
import {canChooseKnightForm,inmaNormalCount,artsAttackBonus,kulSelfDamage,respawnBasics} from './pilot-basics.mjs';
export const KNIGHT_FORM_ATTACKS=Object.freeze([[250,300,350],[350,300,250],[250,350,300]].map(Object.freeze));
export const HP_CAP=650;
export const SPECIAL_NAMES=Object.freeze(['GodEyez','Zero&Pain','ZechsFever','Zhift','Anastasiz']);
export const SPECIAL_PILOTS=Object.freeze({GodEyez:'inma','Zero&Pain':'kul-master',ZechsFever:'arkin-master',Zhift:'bull-master',Anastasiz:'emperor-master'});
function lowerThanOpponent(s,id,other){const p=s.players[id],q=s.players[other];return !!(p&&q&&p.hp>0&&q.hp>0&&p.hp<=q.hp);}
function specialReady(s,id){const p=s.players[id];return p.hp>0&&(p.special==='Zero&Pain'?!p.specialRevived&&!!p.specialHurt:p.special==='Anastasiz'?!p.specialRevived&&!!p.specialHealed:!!p.special&&lowerThanOpponent(s,id,id===s.turn?s.deckTarget:id===s.deckTarget?s.turn:null));}
function creditTrialRoll(s,id,faces,reset=false){
 if(!s.specialTrial)return;
 s.rollCredits??={};
 const previous=s.rollCredits[id],old=!reset&&previous?.count===faces.length?previous:{critical:0,arts:0};
 s.rollCredits[id]={count:faces.length,critical:old.critical+normalCritical(faces),arts:old.arts+artsAttackBonus(faces)};
}
// Older saved matches stored the printed starting HP as maxHp.
const battleClone=x=>{const s=JSON.parse(JSON.stringify(x));for(const p of Object.values(s.players)){p.initialHp??=p.maxHp;p.maxHp=HP_CAP;}return s;};
const faceCount=(xs,n)=>xs.filter(x=>x===n).length;
const copies=(ids,...names)=>ids.filter(x=>names.includes(x)).length;
export function newBattle(entries,cards,random,{fastRules=false,spTurnRules=fastRules,survivalRules=false,spRerollRules=survivalRules&&spTurnRules,specialTrial=false,adaptiveBossTrial=false,tacticalBossTrial=false}={}){
 if(!Array.isArray(entries)||entries.length<2||entries.length>6||entries.some(e=>typeof e.id!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(e.id)||['__proto__','constructor','prototype'].includes(e.id)))throw Error('invalid_players');
 const players=entries.map(e=>{
  const m=cards.machines.find(m=>m.name===e.machine),pilot=cards.pilots.find(p=>p.id===e.pilot);
  if(!m||!pilot)throw Error('invalid_card');
  const counts=e.counts??[3,3,3],formCounts=e.formCounts??[3,3,3],defenseCount=e.defenseCount??5;if(!Number.isInteger(defenseCount)||defenseCount<0||defenseCount>10)throw Error('invalid_defense_count');makeBag(counts,()=>0);makeBag(formCounts,()=>0);
  const deck=createPilotDeck(cards,pilot.id,e.deck??starterDeck(cards),e.unlocked??[],random,{constructionOrder:fastRules});
  return {id:e.id,...(specialTrial?{special:SPECIAL_NAMES.includes(e.special)?e.special:null}:{}),deck,pilotCounters:{},initialHp:Math.min(HP_CAP,m.hp),maxHp:HP_CAP,hp:Math.min(HP_CAP,m.hp),machine:m.name,stance:'attack',stanceDeclared:false,spUsed:false,spRecovery:0,...(spTurnRules?{spTurns:0}:{}),df:m.df,sp:m.sp,attack:[...m.attack],form:1,inmaCount:0,counts:[...counts],formCounts:[...formCounts],bag:[],formBag:[],defenseCount,stanceBag:[],cpu:e.cpu===true};
 });
 const ring=initialRing(players);
 return {rulesVersion:2,...(specialTrial?{specialTrial:true,rollCredits:{},...(adaptiveBossTrial?{adaptiveBossTrial:true,...(tacticalBossTrial?{tacticalBossTrial:true}:{})}:{})}:{}),...(survivalRules?{survivalRules:true,eliminated:[],...(spRerollRules?{spRerollRules:true}:{})}:{}),...(fastRules?{fastRules:true,victoryTarget:spTurnRules?1:2,...(spTurnRules?{spTurnRules:true}:{})}:{}),ring,players:Object.fromEntries(players.map(p=>[p.id,p])),scores:Object.fromEntries(ring.map(id=>[id,0])),turn:ring[0],round:1,phase:'ready',winner:null,pending:null,events:[],turnDrawn:false,deckTarget:null,attackTarget:null};
}
export function activeRing(s){return s.survivalRules?s.ring.filter(id=>s.players[id].hp>0):s.ring;}
function activeSlots(s,id){const p=s.players[id];if(!p)throw Error('unknown_player');if(s.survivalRules&&p.hp<=0)return [];return activePilotCards(p.deck,p.spUsed).map(c=>({owner:id,cardKey:c.key,pilot:c.pilot}));}
export function pilotIds(s,id){return activeSlots(s,id).map(c=>c.pilot);}
export function knightFormOwner(s,id){const p=s.players[id];return p&&canChooseKnightForm(p.machine,...pilotIds(s,id))?id:null;}
export function knightFormCard(s,id){return activeSlots(s,id).find(c=>c.pilot==='bull-master')??null;}
// Fan and Arkin conversions cannot be applied twice to the same die.
export function redundantCpuSubPair(a,c){
 const group=x=>x?.pilot==='fan'?'fan':['arkin','arkin-master'].includes(x?.pilot)?'arkin':null;
 const key=group(a);return key!==null&&key===group(c);
}
export function drawTurn(state,cards){if(state.phase!=='ready'||state.turnDrawn||state.deckTarget)throw Error('wrong_phase');const s=battleClone(state);s.events=[];const p=s.players[s.turn],r=(s.fastRules?drawPilotBatch:drawPilot)(cards,p.deck,s.spTurnRules?3:1);p.deck=r.state;s.turnDrawn=true;if(r.event)s.events.push({...r.event,id:p.id});return s;}
export function chooseOpponent(state,cards,target){if(state.phase!=='ready'||!state.turnDrawn||state.deckTarget||target===state.turn||!activeRing(state).includes(target))throw Error('invalid_target');const s=battleClone(state),p=s.players[target],r=(s.fastRules?drawPilotBatch:drawPilot)(cards,p.deck,s.spTurnRules?3:1);p.deck=r.state;s.deckTarget=target;if(r.event)s.events.push({...r.event,id:p.id});return s;}
export function attackOptions(state){if(state.phase!=='ready'||!state.deckTarget)return [];return [{kind:'machine'},...activeSubCards(state.players[state.deckTarget].deck).map(c=>({kind:'pilot',key:c.key,pilot:c.pilot}))];}
export function chooseAttackTarget(state,choice={kind:'machine'}){if(state.phase!=='ready'||!state.deckTarget||state.attackTarget||!choice||typeof choice!=='object')throw Error('wrong_phase');const options=attackOptions(state);const target=options.find(x=>x.kind===choice.kind&&(x.kind==='machine'||x.key===choice.key));if(!target)throw Error('invalid_attack_target');const s=battleClone(state);s.attackTarget=target;s.events.push({kind:'attack-target',id:s.turn,target:s.deckTarget,...target});return s;}
export function chooseSubPilots(state,id,keys){if(state.phase!=='ready'||!state.deckTarget||!state.attackTarget||![state.turn,state.deckTarget].includes(id))throw Error('wrong_phase');const s=battleClone(state);const p=s.players[id];const previous=inmaSlots(s,id)[0];p.deck=selectSubs(p.deck,keys,{constructionOrder:s.fastRules===true});for(const c of p.deck.subs.filter(c=>!activeSubCards(p.deck).some(a=>a.key===c.key))){if(c.pilot==='inma'&&(p.pilotCounters[c.key]??0)>0){p.pilotCounters[c.key]=0;s.events.push({kind:'pilot-counter-reset',id,cardKey:c.key,pilot:c.pilot,reason:'reserve'});}}normalizeInma(s,id,previous);resetUnavailableForms(s);return s;}
export function publicDeckCombat(state){return {rulesVersion:state.rulesVersion??1,...(state.survivalRules?{survivalRules:true,eliminated:[...state.eliminated],...(state.spRerollRules?{spRerollRules:true}:{})}:{}),...(state.fastRules?{fastRules:true,victoryTarget:state.victoryTarget??3,...(state.spTurnRules?{spTurnRules:true}:{})}:{}),ring:[...state.ring],turn:state.turn,attackTarget:state.attackTarget?{...state.attackTarget}:null,target:state.deckTarget,scores:{...state.scores},players:Object.fromEntries(state.ring.map(id=>{const p=state.players[id];return [id,{id,...(state.specialTrial?{special:p.special,specialReady:specialReady(state,id)}:{}),machine:p.machine,form:p.form,stance:p.stance,spUsed:p.spUsed,...(state.spTurnRules?{spTurns:p.spTurns??0}:{}),...(state.fastRules?{spPermanent:true,spBase:p.sp}:{}),spRecovery:p.spUsed?(p.spRecovery??1):0,...stats(state,id),deck:publicPilotDeck(p.deck),pilotCounters:Object.fromEntries([...(p.deck.main?[p.deck.main]:[]),...p.deck.subs].filter(c=>c.key===inmaSlots(state,id)[0]?.cardKey).map(c=>[c.key,Math.min(6,p.pilotCounters[c.key]??0)]))}];}))};}
function resetUnavailableForms(s){for(const p of Object.values(s.players))if(p.machine==='騎'&&p.form!==1&&!knightFormOwner(s,p.id)){const from=p.form;p.form=1;s.events.push({kind:'form-return',id:p.id,from,to:1});}}
export function stats(s,id){const p=s.players[id];return {sp:s.fastRules&&p.spUsed?0:p.sp,df:p.df+50*copies(pilotIds(s,id),'gil'),hp:p.hp,maxHp:HP_CAP};}
export function canUseSp(s,id,enemy){const p=s.players[id];return !!(p&&!p.spUsed&&p.deck.main&&(!s.spTurnRules||(s.players[enemy]&&(p.spTurns??0)<3&&stats(s,id).sp>stats(s,enemy).sp)));}
export function setForm(state,form,id=state.turn){if(state.phase!=='ready'||![1,2,3].includes(form))throw Error('wrong_phase');const p=state.players[id];if(!p||!state.ring.includes(id)||!knightFormOwner(state,id)||(id!==state.turn&&(!p.stanceDeclared||!state.players[state.turn].stanceDeclared)))throw Error('form_not_allowed');const s=battleClone(state);s.players[id].form=form;return s;}
// Within each timing window: TP main, TP sub 1/2, then opponent main, sub 1/2.
export function pilotOrder(s,a,b){
 return [a,b].flatMap((id,i)=>activeSlots(s,id).map(slot=>({user:id,other:i===0?b:a,...slot})));
}
// Legacy pilot trigger uses repeated ORIGINAL faces, not an all-identical roll.
// Keep the BattleRoyal-specific source priority and lock each converted die.
export function resolveFaces(rawTurn,rawTarget,order,a,b){
 const eligible={[a]:hasRepeatedFace(rawTurn),[b]:hasRepeatedFace(rawTarget)};
 const faces={[a]:[...rawTurn],[b]:[...rawTarget]},locked=new Set(),changes=[];
 for(const slot of order){
  const arkin=['arkin','arkin-master'].includes(slot.pilot),fan=slot.pilot==='fan';
  if(!arkin&&!fan)continue;
  const id=arkin?slot.user:slot.other,from=arkin?6:1,to=arkin?1:6;
  if(!eligible[id])continue;
  const indices=[];
  faces[id]=faces[id].map((face,i)=>{
   const key=id+':'+i;if(face!==from||locked.has(key))return face;
   locked.add(key);indices.push(i);return to;
  });
  if(indices.length)changes.push({...slot,id,from,to,indices});
 }
 return {faces,changes};
}
// Compatibility helper for single-roll tests; not used by the duel engine.
export function transformFaces(raw,own,other){
 return resolveFaces(raw,[2],[...own.map(pilot=>({user:'a',other:'b',owner:'a',pilot})),...other.map(pilot=>({user:'b',other:'a',owner:'b',pilot}))],'a','b').faces.a;
}
function inmaSlots(s,id){return activeSlots(s,id).filter(slot=>slot.pilot==='inma').slice(0,1);}
// One active INMA counter. Preserve its charge only while its previous card remains active.
function normalizeInma(s,id,previous=null){const p=s.players[id],slots=activeSlots(s,id).filter(c=>c.pilot==='inma'),top=slots[0],prior=previous??top;const value=prior&&slots.some(c=>c.cardKey===prior.cardKey)?Math.min(6,Math.max(0,p.pilotCounters[prior.cardKey]??0)):0;for(const c of [...(p.deck.main?[p.deck.main]:[]),...p.deck.subs])if(c.pilot==='inma')p.pilotCounters[c.key]=0;if(top)p.pilotCounters[top.cardKey]=value;}
// Combine identical card abilities at the first active slot; different color variants retain their own effects.
function groupedOrder(order){const groups=new Map();for(const slot of order){const key=JSON.stringify([slot.user,slot.pilot]);if(groups.has(key))groups.get(key).multiplicity++;else groups.set(key,{...slot,multiplicity:1});}return [...groups.values()];}
function inmaCount(s,slot){return Math.min(6,s.players[slot.owner].pilotCounters[slot.cardKey]??0);}
function spendInma(s,id){for(const slot of inmaSlots(s,id)){const p=s.players[slot.owner],before=inmaCount(s,slot);p.pilotCounters[slot.cardKey]=0;if(before)s.events.push({kind:'pilot-counter-reset',id:slot.owner,cardKey:slot.cardKey,pilot:slot.pilot,reason:'attack',countBefore:before,countAfter:0});}}
function attackValue(s,id,ids,faces,stanceRules=false,carriedCritical=0,trialCredits=null){
 const p=s.players[id];
 const n=faces.length,base=p.machine==='騎'?KNIGHT_FORM_ATTACKS[p.form-1][n-1]:p.attack[n-1];
 let value=base+(trialCredits?.critical??normalCritical(faces))+carriedCritical+(trialCredits?.arts??artsAttackBonus(faces))*copies(ids,'arts')+50*copies(ids,'bull','bull-master','kul-master');
 if(p.machine==='帝'&&base===250)value+=100*copies(ids,'emperor-master');
 if(p.machine==='王'&&base===350)value+=100*copies(ids,'arkin-master');
 value+=50*inmaSlots(s,id).reduce((sum,slot)=>sum+inmaCount(s,slot),0);
 if(stanceRules){if(p.stance==='defense')value-=50;if(p.stance==='sp'&&!s.spTurnRules)value+=50*p.sp;return Math.min(650,Math.max(0,value));}return value;
}
function pilotActivation(s,slot,detail={}){s.events.push({kind:'pilot-activation',owner:slot.owner,user:slot.user,pilot:slot.pilot,cardKey:slot.cardKey,...detail});}
function attackActivations(s,attacker,defender,faces,order){
 const p=s.players[attacker],base=p.machine==='騎'?KNIGHT_FORM_ATTACKS[p.form-1][faces.length-1]:p.attack[faces.length-1];
 for(const slot of order){const {user,pilot,owner}=slot;
  if(user===attacker){let bonus=['bull','bull-master','kul-master'].includes(pilot)?50:pilot==='arts'?(s.specialTrial?s.rollCredits?.[attacker]?.arts??artsAttackBonus(faces):artsAttackBonus(faces)):pilot==='inma'?50*inmaCount(s,slot):pilot==='emperor-master'&&p.machine==='帝'&&base===250||pilot==='arkin-master'&&p.machine==='王'&&base===350?100:0;if(bonus)pilotActivation(s,slot,{bonus:bonus*(pilot==='inma'?1:slot.multiplicity??1),bonusKind:'attack'});}
  if(user===defender&&pilot==='gil'&&s.players[defender].stance==='defense')pilotActivation(s,slot,{bonus:50*(slot.multiplicity??1),bonusKind:'df'});
 }
}
function heal(s,id,n,reason){const p=s.players[id];if(p.hp<=0)return;const amount=Math.max(0,Math.min(n,p.maxHp-p.hp));if(amount){p.hp+=amount;if(s.specialTrial)p.specialHealed=true;s.events.push({kind:'heal',id,amount,reason});}}
// A lethal hit invalidates all pre-existing actions of this fighter, even
// if a support skill immediately returns the machine to the fight.
function canceled(s,id){return !!(s.tacticalBossTrial&&s.players[id].turnDefeated);}
function harm(s,id,n,reason,credit=null,simultaneous=false){
 const p=s.players[id],amount=Math.max(0,n);
 if(amount&&p.hp>0&&(!s.survivalRules||activeRing(s).length>1)){
  p.hp=Math.max(0,p.hp-amount);const lethal=p.hp===0;
  s.events.push({kind:'damage',id,amount,reason,...(lethal?{lethal:true,credit,simultaneous}:{}),...(reason==='special-counter'?{source:credit}:{})});
  if(lethal&&s.tacticalBossTrial&&s.specialTrial){
   p.turnDefeated=true;
   if(!p.specialRevived&&(p.special==='Zero&Pain'&&p.specialHurt||p.special==='Anastasiz'&&p.specialHealed)){
    p.specialRevived=true;p.hp=p.special==='Zero&Pain'?50:p.initialHp;
    const event={kind:'special-revive',id,special:p.special,pilot:SPECIAL_PILOTS[p.special],hp:p.hp,immediate:true};s.events.push(event);
    const other=id===s.turn?s.deckTarget??credit:s.turn;
    if(p.special==='Zero&Pain'&&other&&other!==id&&s.players[other]?.hp>0){
     const before=s.players[other].hp,start=s.events.length;
     // New counter actions belong to the revived machine, not the discarded queue.
     dealOpponentDamage(s,id,other,50,'special-counter',groupedOrder(pilotOrder(s,s.turn,id===s.turn?other:id)));
     const counterEvents=s.events.slice(start),hit=counterEvents.find(e=>e.kind==='damage'&&e.reason==='special-counter'&&e.source===id);
     event.counter={target:other,amount:50,before,after:Math.max(0,before-(hit?.amount??0)),ownAfter:p.hp,events:counterEvents.filter(e=>e===hit||e.counterOwner===id)};
    }
   }
  }
 }
}
// Legacy damage-triggered healing is per successful opponent damage event,
// not once per roll. Self damage and zero damage never trigger recovery.
function dealOpponentDamage(s,from,to,amount,reason,order){
 if(amount<=0||s.players[from].hp<=0||s.players[to].hp<=0)return;
 const sourceWasDefeated=canceled(s,from),start=s.events.length;
 harm(s,to,amount,reason,from);
 // A nested counter may kill the source. Its previously queued recovery
 // cannot fire after that death, even if it came back with another skill.
 if(s.events.slice(start).some(e=>e.kind==='damage'&&e.id===from&&e.lethal))return;
 if(s.players[from].hp>0&&(reason==='special-counter'||!s.survivalRules||activeRing(s).length>1)&&(!sourceWasDefeated||reason==='special-counter'))for(const slot of order)if(slot.user===from&&['emperor','emperor-master','kul-master'].includes(slot.pilot)){
  const at=s.events.length;
  if(s.players[from].hp<s.players[from].maxHp)pilotActivation(s,slot);
  heal(s,from,50*(slot.multiplicity??1),reason==='attack'?'attack-pilot':'damage-pilot');
  if(reason==='special-counter')for(const e of s.events.slice(at))e.counterOwner=from;
 }
}
function stepTurn(s,next=null){if(s.specialTrial){s.rollCredits={};for(const p of Object.values(s.players)){delete p.specialHurt;delete p.specialHealed;delete p.specialRevived;delete p.turnDefeated;}}const i=s.ring.indexOf(s.turn);s.turn=next??(s.survivalRules?Array.from({length:s.ring.length},(_,j)=>s.ring[(i+j+1)%s.ring.length]).find(id=>s.players[id].hp>0):s.ring[(i+1)%s.ring.length]);s.round++;s.phase='ready';s.pending=null;s.turnDrawn=false;s.deckTarget=null;s.attackTarget=null;delete s.speedRerollUsed;}
function resetStances(s){
 // SP keeps the pilot active through the whole duel, including any rerolls.
 // Only after all damage, recovery and attack effects have resolved is it spent.
 for(const p of Object.values(s.players)){
  if(s.spTurnRules&&p.stanceDeclared&&p.stance==='sp'&&!p.spUsed){if(!s.spRerollRules){p.spTurns=Math.min(3,(p.spTurns??0)+1);s.events.push({kind:'sp-turn-used',id:p.id,count:p.spTurns});}if(p.spTurns===3){p.spUsed=true;p.spRecovery=0;delete p.pilotCounters.main;normalizeInma(s,p.id);s.events.push({kind:'sp-spent',id:p.id});}}else if(!s.spTurnRules&&p.stanceDeclared&&p.stance==='sp'&&!p.spUsed){p.spUsed=true;if(s.rulesVersion===2)p.spRecovery=s.fastRules?0:2;delete p.pilotCounters.main;normalizeInma(s,p.id);s.events.push({kind:'sp-spent',id:p.id});}
  p.stance='attack';p.stanceDeclared=false;
 }
 resetUnavailableForms(s);
}
function revive(p,keepSp=false){Object.assign(p,respawnBasics(p.initialHp??p.maxHp),{...(keepSp?{}:{spUsed:false,spRecovery:0}),stance:'attack',stanceDeclared:false,pilotCounters:{}});}
function progressSp(s,id,reason){const p=s.players[id];if(s.fastRules||s.rulesVersion!==2||!p?.deck.main||!p.spUsed)return;const before=p.spRecovery??1;p.spRecovery=Math.max(0,before-1);p.spUsed=p.spRecovery>0;s.events.push({kind:'sp-recovery',id,reason,before,remaining:p.spRecovery});}

// Special trial: return eliminated cards to reserve, not the draw pile.
function restoreAnastasiz(p){
 const restored=p.deck.grave.filter(c=>c.key!=='main');
 const main=p.deck.main??p.deck.grave.find(c=>c.key==='main')??null;
 const activeSubKeys=p.deck.activeSubKeys??activeSubCards(p.deck).map(c=>c.key);
 p.deck={...p.deck,main,...(restored.length?{activeSubKeys:Array.from({length:2},(_,i)=>activeSubKeys[i]??null)}:{}),subs:[...p.deck.subs,...restored].sort((a,b)=>(a.deckIndex??0)-(b.deckIndex??0)),grave:[],banishedNames:[]};
 p.spUsed=false;p.spRecovery=0;p.spTurns=0;p.stanceDeclared=false;
 return {restored:restored.length,mainRestored:!!main};
}
function settle(s,a,b){
 if(s.specialTrial&&!s.tacticalBossTrial){
  const used=new Set();
  // Resolve initial simultaneous revivals before any counter damage. Each
  // already-triggered revival is consumed once in this duel's settlement.
  const reviveReady=()=>{
   const revived=[];
   for(const id of [a,b]){const p=s.players[id];if(!used.has(id)&&p.hp===0&&(p.special==='Zero&Pain'&&p.specialHurt||p.special==='Anastasiz'&&p.specialHealed)){
    used.add(id);p.hp=p.special==='Zero&Pain'?(s.tacticalBossTrial?50:s.adaptiveBossTrial?300:50):s.tacticalBossTrial?p.initialHp:p.maxHp;
    const full=p.special==='Anastasiz'&&!s.tacticalBossTrial?restoreAnastasiz(p):{};
    const event={kind:'special-revive',id,special:p.special,pilot:SPECIAL_PILOTS[p.special],hp:p.hp,...full};s.events.push(event);revived.push(event);
   }}
   return revived;
  };
  const queue=reviveReady();
  for(let i=0;i<queue.length;i++){
   const e=queue[i],id=e.id,other=id===a?b:a;
   if(!s.tacticalBossTrial||e.special!=='Zero&Pain'||s.players[id].hp<=0||s.players[other].hp<=0)continue;
   const start=s.events.length,opponentBefore=s.players[other].hp;
   dealOpponentDamage(s,id,other,50,'special-counter',groupedOrder(pilotOrder(s,a,b)));
   e.counter={target:other,amount:50,before:opponentBefore,after:s.players[other].hp,ownAfter:s.players[id].hp,events:s.events.slice(start)};
   queue.push(...reviveReady());
  }
 }
 resetStances(s);
 const defeated=[a,b].filter(id=>s.players[id].hp===0);
 if(!defeated.length){stepTurn(s);return s;}
 const kills=s.events.filter(e=>e.kind==='damage'&&e.lethal&&defeated.includes(e.id));
 const simultaneous=kills.length===2&&kills.every(e=>e.simultaneous);
 if(s.survivalRules){
  for(const victim of [...new Set([...kills.map(e=>e.id),...defeated])]){if(s.eliminated.includes(victim))continue;s.eliminated.push(victim);const killer=kills.findLast(e=>e.id===victim)?.credit??null;s.events.push({kind:'ko',killer,victim});}
  if(defeated.length===2)s.events.push({kind:'double-ko',ids:defeated,ordered:!simultaneous});
  const living=activeRing(s);if(living.length===1){s.winner=living[0];s.phase='finished';s.pending=null;return s;}
  if(!living.length)throw Error('survival_no_winner');stepTurn(s);return s;
 }
 if(s.ring.length===2&&s.rulesVersion!==2){
  // A true simultaneous common fumble retains the TP-loss tie breaker.
  // Otherwise the first lethal effect decides the one-point match.
  const victim=simultaneous?a:kills[0]?.id??defeated[0],killer=victim===a?b:a;
  const result=recordKnockout(s.ring,s.scores,killer,victim);s.scores=result.scores;s.winner=result.winner;
  s.events.push({kind:'ko',killer,victim});
  if(defeated.length===2)s.events.push({kind:'double-ko',ids:defeated,ordered:!simultaneous});
  s.phase='finished';s.pending=null;return s;
 }
 if(simultaneous){if(!s.fastRules)for(const id of defeated)s.scores[id]=Math.max(0,s.scores[id]-1);s.events.push({kind:'double-ko',ids:defeated});}
 else {
  for(const kill of kills){const victim=kill.id,killer=kill.credit;
   const changes=[];
   if(killer&&killer!==victim){s.scores[killer]=(s.scores[killer]??0)+1;changes.push({id:killer,delta:1});progressSp(s,killer,'ko');}
   if(!s.fastRules){const previous=s.scores[victim]??0;s.scores[victim]=Math.max(0,previous-1);if(previous>0)changes.push({id:victim,delta:-1});}
   s.events.push({kind:'ko',killer,victim,changes});
  }
  if(defeated.length===2)s.events.push({kind:'double-ko',ids:defeated,ordered:true});
 }
 // Finish all already-triggered effects before checking the match's saved victory target.
 s.winner=s.ring.find(id=>s.scores[id]>=(s.victoryTarget??3))??null;
 if(s.winner){s.phase='finished';s.pending=null;return s;}
 for(const id of defeated){revive(s.players[id],s.rulesVersion===2);progressSp(s,id,'respawn');}stepTurn(s);return s;
}
function resolveNormalRoll(battle,a,b,raw,order,rolled,conversionOrder=order,rollEvents=[],rng=Math.random){
 const {faces,changes}=resolveFaces(raw[a],raw[b],conversionOrder,a,b);
 const winner=normalWinner(faces[a],faces[b]);
 const first={kind:'normal-roll',turn:a,target:b,rawTurn:[...raw[a]],rawTarget:[...raw[b]],turnFaces:faces[a],targetFaces:faces[b],winner:winner==='a'?a:winner==='b'?b:null};
 battle.events.push(first,...rollEvents);
 for(const change of changes)battle.events.push({kind:'pilot-conversion',...change});
 if(battle.specialTrial)for(const id of rolled)creditTrialRoll(battle,id,faces[id]);
 applyNormalEffects(battle,a,b,faces,order,rolled);
 if(battle.specialTrial){
  if(battle.players[a].hp<=0||battle.players[b].hp<=0||canceled(battle,a)||canceled(battle,b))return faces;
  // At most one dice intervention per genuine roll; TP first.
  for(const id of [a,b]){
   const other=id===a?b:a,skill=battle.players[id].special;
   if(!['GodEyez','ZechsFever','Zhift'].includes(skill)||!lowerThanOpponent(battle,id,other)||normalWinner(faces[id],faces[other])!=='b')continue;
   if(skill==='Zhift'){
    const n=faces[other].length%3+1;
    const newRaw={...faces,[id]:Array.from({length:n},()=>1+Math.floor(rng()*6))};
    const eligible=order.filter(slot=>(['arkin','arkin-master'].includes(slot.pilot)&&slot.user===id)||(slot.pilot==='fan'&&slot.other===id));
    const {faces:next,changes}=resolveFaces(newRaw[a],newRaw[b],eligible,a,b);
    first.winner=null;
    battle.events.push({kind:'god-eyes',special:skill,pilot:SPECIAL_PILOTS[skill],id,focus:id,reason:'reroll',original:[...faces[id]],faces:[...next[id]]},{kind:'normal-roll',turn:a,target:b,rawTurn:newRaw[a],rawTarget:newRaw[b],turnFaces:next[a],targetFaces:next[b],winner:null});
    for(const change of changes)battle.events.push({kind:'pilot-conversion',...change});
    creditTrialRoll(battle,id,next[id],true);
    applyNormalEffects(battle,a,b,next,order,[id]);
    return next;
   }
   const changed=skill==='GodEyez'?[id]:[other];
   const next=skill==='GodEyez'?{...faces,[id]:faces[id].map(()=>1)}:skill==='ZechsFever'?{...faces,[other]:faces[other].map(()=>6)}:{[a]:[...faces[b]],[b]:[...faces[a]]};
   if(normalWinner(next[id],next[other])==='b')continue;
   first.winner=null;
   const focus=changed.length===1?changed[0]:id;
   battle.events.push({kind:'god-eyes',special:skill,pilot:SPECIAL_PILOTS[skill],id,focus,reason:faces[id].includes(6)?'fumble':diceCountWinner(faces[id].length,faces[other].length)==='b'?'dice-count':'dice-value',original:[...faces[focus]],faces:[...next[focus]],...(skill==='Zhift'?{swap:{other,original:[...faces[other]],faces:[...next[other]]}}:{})},{kind:'normal-roll',turn:a,target:b,rawTurn:next[a],rawTarget:next[b],turnFaces:next[a],targetFaces:next[b],winner:null});
   for(const side of changed)creditTrialRoll(battle,side,next[side],skill==='Zhift');
   applyNormalEffects(battle,a,b,next,order,changed);
   return next;
  }
  return faces;
 }

 const id=battle.godEyesPlayer;
 if((id!==a&&id!==b)||battle.ring.length!==3)return faces;
 const opponent=id===a?b:a;
 // An SP reroll of the opponent into a fumble may newly make a rescue possible.
 if(!rolled.includes(id)&&!(rolled.includes(opponent)&&faces[opponent].includes(6)))return faces;
 if(battle.players[a].hp<=0||battle.players[b].hp<=0)return faces;
 const hp=battle.players[id].hp;
 // Eliminated machines remain in the original three-seat ring; compare only survivors.
 if(battle.ring.some(other=>battle.players[other].hp>0&&battle.players[other].hp<hp))return faces;
 const fumble=faces[id].includes(6);
 const countLoss=diceCountWinner(faces[id].length,faces[opponent].length)==='b';
 if(normalWinner(faces[id],faces[opponent])!=='b')return faces;

 // Rescue only an actual loss that all ones can turn into a win or tie.
 // Keep the original count and the opponent's resolved faces unchanged.
 const rerolled={...faces,[id]:faces[id].map(()=>1)};
 if(normalWinner(rerolled[id],faces[opponent])==='b')return faces;
 first.winner=null;
 battle.events.push(
  {kind:'god-eyes',id,reason:fumble?'fumble':countLoss?'dice-count':'dice-value',original:[...faces[id]],faces:rerolled[id]},
  {kind:'normal-roll',turn:a,target:b,rawTurn:rerolled[a],rawTarget:rerolled[b],turnFaces:rerolled[a],targetFaces:rerolled[b],winner:null},
 );
 applyNormalEffects(battle,a,b,rerolled,order,[id]);
 return rerolled;
}
export function beginDuel(state,target,rawTurn,rawTarget,stanceRules=false,cards=null,{speedReroll=false,rng=Math.random}={}){
 if(state.phase!=='ready'||target===state.turn||!activeRing(state).includes(target))throw Error('wrong_phase');
 const s=battleClone(state),a=s.turn,b=target,ids=[a,b];
 normalizeInma(s,a);normalizeInma(s,b);
 const order=groupedOrder(pilotOrder(s,a,b));
 s.events=[];
 const faces=resolveNormalRoll(s,a,b,{[a]:rawTurn,[b]:rawTarget},order,ids,order,[],rng);
 const af=faces[a],bf=faces[b];
 if(ids.some(id=>s.players[id].hp===0||canceled(s,id)))return settle(s,a,b);
 const faster=stats(s,a).sp>stats(s,b).sp?a:stats(s,b).sp>stats(s,a).sp?b:null;
 if(stanceRules&&speedReroll&&faster&&!s.speedRerollUsed&&(!s.spTurnRules||s.players[faster].stance==='sp'&&(!s.spRerollRules||(s.players[faster].spTurns??0)<3))){s.speedRerollUsed=true;s.phase='speed-reroll';s.pending={a,b,eligible:faster,faces:{[a]:af,[b]:bf}};s.events.findLast(e=>e.kind==='normal-roll').winner=null;return s;}
 return resolveNormalAttack(s,a,b,af,bf,stanceRules,cards);
}
// Only newly rolled dice trigger their roll-dependent effects. Both pilots may
// react to a newly rolled opponent die. Sword compares both dice counts and
// fires once whenever either side rolls, including a one-sided speed reroll.
function applyNormalEffects(s,a,b,rolledFaces,order,rolled){
 if(s.specialTrial)for(const id of rolled)if(rolledFaces[id].includes(6))s.players[id].specialHurt=true;
 const ids=[a,b],converted={faces:rolledFaces};
 // Same normal-roll timing: execute each pilot in the agreed order.
 // Common fumble self damage is separate, and all normal effects settle together.
 const commonDamage=Object.fromEntries(ids.map(id=>[id,!rolled.includes(id)||pilotIds(s,id).includes('oath')?0:deckFumbleDamage(converted.faces[id])]));
 const commonDouble=(!s.survivalRules||activeRing(s).length>2)&&ids.every(id=>commonDamage[id]>=s.players[id].hp);
 for(const id of rolled){if(s.survivalRules&&activeRing(s).length===1)return;if(canceled(s,id)||s.players[id].hp<=0)continue;const other=id===a?b:a,damage=deckFumbleDamage(converted.faces[id]);if(!pilotIds(s,id).includes('oath'))harm(s,id,damage,'normal-self',commonDouble?null:other,commonDouble);else if(damage>0)for(const slot of order)if(slot.user===id&&slot.pilot==='oath')pilotActivation(s,slot,{preventedSelfDamage:damage});}
 // A defeated player's remaining effects are skipped; the living opponent
 // still resolves their own effects in the established order.
 for(const {user:id,other,owner,pilot,cardKey,multiplicity=1} of order){
  if(s.survivalRules&&activeRing(s).length===1)return;
  if(s.players[id].hp<=0||canceled(s,id))continue;
  const own=converted.faces[id],op=converted.faces[other],p=s.players[id];
  const slot={user:id,owner,pilot,cardKey,multiplicity};
  if(pilot==='inma'){const card=s.players[owner],before=inmaCount(s,slot),after=rolled.reduce((count,side)=>inmaNormalCount(count,converted.faces[side],multiplicity),before);card.pilotCounters[cardKey]=after;if(after!==before)pilotActivation(s,slot,{countBefore:before,countAfter:after});}
  if(rolled.includes(id)&&(pilot==='jake'||pilot==='oath')){const n=50*faceCount(own,pilot==='jake'?1:6)*multiplicity;if(n>0&&p.hp>0&&p.hp<p.maxHp)pilotActivation(s,slot);heal(s,id,n,'normal-pilot');}
  const fires=(pilot==='sword'&&own.length===op.length&&(rolled.includes(id)||rolled.includes(other)))||(rolled.includes(other)&&((pilot==='ray'&&hasRepeatedFace(op))||(pilot==='cannon'&&op.includes(6))))||(rolled.includes(id)&&pilot==='shield'&&own.includes(6))||(pilot==='kul-master'&&rolled.some(side=>converted.faces[side].includes(1)));
  if(fires){if(s.players[other].hp>0)pilotActivation(s,slot);dealOpponentDamage(s,id,other,50*multiplicity,'normal-pilot',order);}
  // Kul card order: opponent damage, damage-triggered healing, finally self damage.
  if(s.survivalRules&&activeRing(s).length===1)return;
  if(rolled.includes(id)&&pilot==='kul-master'&&!canceled(s,id)){const n=kulSelfDamage(own)*multiplicity;if(n>0&&p.hp>0)pilotActivation(s,slot);harm(s,id,n,'normal-self',s.players[other].hp>0?other:null);}
 }
}
// Finish the deferred duel without repeating the first roll's effects.
export function resolveSpeedReroll(state,actor,selection,newFaces,cards,rng=Math.random){
 if(state.phase!=='speed-reroll'||state.pending?.eligible!==actor)throw Error('invalid_speed_reroll');
 const s=battleClone(state),{a,b,faces}=s.pending;
 if(selection!=='keep'&&selection!==a&&selection!==b)throw Error('invalid_speed_reroll');
 if([a,b].some(id=>s.players[id].hp<=0))throw Error('invalid_speed_reroll');
 const order=groupedOrder(pilotOrder(s,a,b));
 // Carry only the replaced group's already-resolved critical bonus; unchanged dice still count once.
 const carriedCritical=s.specialTrial||selection==='keep'?{}:{[selection]:normalCritical(faces[selection])};
 s.phase='ready';s.pending=null;
 // Events for the second presentation start from the already-applied HP and counters.
 s.events=[];
 if(selection!=='keep'){
  if(!Array.isArray(newFaces)||newFaces.length!==faces[selection].length||newFaces.some(n=>!Number.isInteger(n)||n<1||n>6))throw Error('invalid_speed_reroll_faces');
  const other=selection===a?b:a;
  const raw={...faces,[selection]:[...newFaces]};
  const eligibleOrder=order.filter(slot=>((['arkin','arkin-master'].includes(slot.pilot)&&slot.user===selection)||(slot.pilot==='fan'&&slot.other===selection)));
  const rollEvents=[{kind:'speed-reroll',actor,selection}];
  if(s.spRerollRules){
   const p=s.players[actor];
   if((p.spTurns??0)>=3)throw Error('sp_rerolls_exhausted');
   p.spTurns=(p.spTurns??0)+1;
   rollEvents.push({kind:'sp-reroll-used',id:actor,count:p.spTurns});
  }
  const result=resolveNormalRoll(s,a,b,raw,order,[selection],eligibleOrder,rollEvents,rng);
  faces[a]=result[a];faces[b]=result[b];
 }else s.events.push({kind:'normal-roll',turn:a,target:b,rawTurn:faces[a],rawTarget:faces[b],turnFaces:faces[a],targetFaces:faces[b],winner:null});
 if([a,b].some(id=>s.players[id].hp===0||canceled(s,id)))return settle(s,a,b);
 return resolveNormalAttack(s,a,b,faces[a],faces[b],true,cards,carriedCritical);
}
function resolveNormalAttack(s,a,b,af,bf,stanceRules,cards,carriedCritical={}){
 const win=normalWinner(af,bf),ids=[a,b],faces=[af,bf],pilots=[pilotIds(s,a),pilotIds(s,b)],order=groupedOrder(pilotOrder(s,a,b));
 const event=s.events.findLast(e=>e.kind==='normal-roll');if(event)event.winner=win==='a'?a:win==='b'?b:null;
 // Equal dice counts and sums are a tie followed by a reroll.
 // Resolve normal pilot/self effects first; a KO ends the duel as usual.
 if(stanceRules&&win===null&&af.length===bf.length){if(s.specialTrial)s.rollCredits={};delete s.speedRerollUsed;s.events.push({kind:'reroll',turn:a,target:b,count:af.length});return s;}
 if(win===null)return settle(s,a,b);
 const i=win==='a'?0:1,j=1-i,attacker=ids[i],defender=ids[j];
 if(stanceRules&&win==='a'&&s.attackTarget?.kind==='pilot'){
  // A TP dice victory removes the selected name, not machine HP. Existing
  // normal-roll pilot damage/self damage is resolved before this branch.
  if(!cards)throw Error('cards_required');const key=s.attackTarget.key;
  const r=removePilotName(cards,s.players[b].deck,key);s.players[b].deck=r.state;
  for(const card of r.event.removed)delete s.players[b].pilotCounters[card.key];
  s.events.push({kind:'pilot-attack',id:a,defender:b,targetKey:key,diceCount:faces[i].length,pilot:s.attackTarget.pilot});
  s.events.push({...r.event,id:b});spendInma(s,a);return settle(s,a,b);
 }
 if(stanceRules){attackActivations(s,attacker,defender,faces[i],order);const priorCritical=carriedCritical[attacker]??0,attack=attackValue(s,attacker,pilots[i],faces[i],true,priorCritical,s.specialTrial?s.rollCredits?.[attacker]:null),defense=s.players[defender].stance==='defense'?stats(s,defender).df:0,damage=Math.max(0,attack-defense),rebound=Math.max(0,defense-attack);s.events.push({kind:'attack-result',id:attacker,defender,attack,defense,damage,...(priorCritical?{carriedCritical:priorCritical}:{}),...(rebound?{rebound}: {})});if(damage>0){dealOpponentDamage(s,attacker,defender,damage,'attack',order);spendInma(s,attacker);}else if(rebound>0){dealOpponentDamage(s,defender,attacker,rebound,'df-rebound',order);}return settle(s,a,b);}
 const speeds=effectiveSpeeds(stats(s,attacker),stats(s,defender));
 s.phase='extra';s.pending={a,b,attacker,defender,attack:attackValue(s,attacker,pilots[i],faces[i]),defense:stats(s,defender).df,required:extraCount(speeds.a,speeds.b)};return s;
}
export function finishDuel(state,extra){
 if(state.phase!=='extra')throw Error('wrong_phase');
 const s=battleClone(state),{a,b,attacker,defender,attack,defense,required}=s.pending,impact=candidateImpact(attack,defense,extra,required);
 s.events.push({kind:'extra-roll',id:attacker,faces:[...extra],attack,defense,...impact});
 if(impact.damage>0){dealOpponentDamage(s,attacker,defender,impact.damage,'attack',groupedOrder(pilotOrder(s,a,b)));spendInma(s,attacker);}
 if(impact.reflection>0)harm(s,attacker,impact.reflection,'reflection',defender);
 return settle(s,a,b);
}

// New stance rules, isolated entry point until the sequential selection UI is wired.
// Declarations are committed before rolling; SP pilots remain face-up until settlement.
export function declareStance(state,id,stance){
 const p=state.players[id];if(state.phase!=='ready'||!p||p.stanceDeclared||!['attack','defense','sp'].includes(stance)||(stance==='sp'&&!canUseSp(state,id,id===state.turn?state.deckTarget:state.turn)))throw Error('invalid_stance');
 const s=battleClone(state),q=s.players[id];q.stance=stance;q.stanceDeclared=true;
 return s;
}
export function beginStanceDuel(state,target,rawTurn,rawTarget,cards=null,options={}){
 if(!state.turnDrawn||!state.attackTarget||state.deckTarget!==target||!state.players[state.turn]?.stanceDeclared||!state.players[target]?.stanceDeclared||state.ring.some(id=>id!==state.turn&&id!==target&&state.players[id].stanceDeclared))throw Error('stances_not_ready');
 return beginDuel(state,target,rawTurn,rawTarget,true,cards,options);
}

// Deterministic no-critical attack preview for CPU planning; never rolls dice.
export function stanceAttackPreview(state,id,stance){
 const s=state.spTurnRules?battleClone(state):declareStance(state,id,stance),p=s.players[id];if(state.spTurnRules)p.stance=stance;return [1,2,3].map(n=>attackValue(s,id,pilotIds(s,id),Array(n).fill(2),true));
}

// Removal is intentionally separate from damage resolution until the pilot-attack
// success condition and phase integration have been checked. Caller must authorize a resolved hit.
export function removeTargetPilot(state,cards,id,key){if(!state.players[id])throw Error('unknown_player');const s=battleClone(state),p=s.players[id],r=removePilotName(cards,p.deck,key);p.deck=r.state;for(const c of r.event.removed)delete p.pilotCounters[c.key];s.events.push({...r.event,id});resetUnavailableForms(s);return s;}
