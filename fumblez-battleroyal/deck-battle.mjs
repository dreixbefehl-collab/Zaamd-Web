// Isolated deck-combat candidate, based on existing BattleRoyal combat. Not wired to live play.
import {initialRing,makeBag,recordKnockout} from './core.mjs';
import {starterDeck,createPilotDeck,drawPilot,selectSubs,activeSubCards,activePilotCards,publicPilotDeck,removePilotName} from './pilot-deck.mjs';
import {hasRepeatedFace,normalCritical,normalWinner,deckFumbleDamage,effectiveSpeeds,extraCount,candidateImpact} from './dice.mjs';
import {canChooseKnightForm,inmaNormalCount,artsAttackBonus,kulSelfDamage,respawnBasics} from './pilot-basics.mjs';
export const KNIGHT_FORM_ATTACKS=Object.freeze([[250,300,350],[350,300,250],[250,350,300]].map(Object.freeze));
export const HP_CAP=650;
// Older saved matches stored the printed starting HP as maxHp.
const battleClone=x=>{const s=JSON.parse(JSON.stringify(x));for(const p of Object.values(s.players)){p.initialHp??=p.maxHp;p.maxHp=HP_CAP;}return s;};
const faceCount=(xs,n)=>xs.filter(x=>x===n).length;
const copies=(ids,...names)=>ids.filter(x=>names.includes(x)).length;
export function newBattle(entries,cards,random){
 if(!Array.isArray(entries)||entries.length<2||entries.length>6||entries.some(e=>typeof e.id!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(e.id)||['__proto__','constructor','prototype'].includes(e.id)))throw Error('invalid_players');
 const players=entries.map(e=>{
  const m=cards.machines.find(m=>m.name===e.machine),pilot=cards.pilots.find(p=>p.id===e.pilot);
  if(!m||!pilot)throw Error('invalid_card');
  const counts=e.counts??[3,3,3],formCounts=e.formCounts??[3,3,3],defenseCount=e.defenseCount??5;if(!Number.isInteger(defenseCount)||defenseCount<0||defenseCount>10)throw Error('invalid_defense_count');makeBag(counts,()=>0);makeBag(formCounts,()=>0);
  const deck=createPilotDeck(cards,pilot.id,e.deck??starterDeck(cards),e.unlocked??[],random);
  return {id:e.id,deck,pilotCounters:{},initialHp:Math.min(HP_CAP,m.hp),maxHp:HP_CAP,hp:Math.min(HP_CAP,m.hp),machine:m.name,stance:'attack',stanceDeclared:false,spUsed:false,spRecovery:0,df:m.df,sp:m.sp,attack:[...m.attack],form:1,inmaCount:0,counts:[...counts],formCounts:[...formCounts],bag:[],formBag:[],defenseCount,stanceBag:[],cpu:e.cpu===true};
 });
 const ring=initialRing(players);
 return {rulesVersion:2,ring,players:Object.fromEntries(players.map(p=>[p.id,p])),scores:Object.fromEntries(ring.map(id=>[id,0])),turn:ring[0],round:1,phase:'ready',winner:null,pending:null,events:[],turnDrawn:false,deckTarget:null,attackTarget:null};
}
function activeSlots(s,id){const p=s.players[id];if(!p)throw Error('unknown_player');return activePilotCards(p.deck,p.spUsed).map(c=>({owner:id,cardKey:c.key,pilot:c.pilot}));}
export function pilotIds(s,id){return activeSlots(s,id).map(c=>c.pilot);}
export function knightFormOwner(s,id){const p=s.players[id];return p&&canChooseKnightForm(p.machine,...pilotIds(s,id))?id:null;}
export function knightFormCard(s,id){return activeSlots(s,id).find(c=>c.pilot==='bull-master')??null;}
export function drawTurn(state,cards){if(state.phase!=='ready'||state.turnDrawn||state.deckTarget)throw Error('wrong_phase');const s=battleClone(state);s.events=[];const p=s.players[s.turn],r=drawPilot(cards,p.deck);p.deck=r.state;s.turnDrawn=true;if(r.event)s.events.push({...r.event,id:p.id});return s;}
export function chooseOpponent(state,cards,target){if(state.phase!=='ready'||!state.turnDrawn||state.deckTarget||target===state.turn||!state.ring.includes(target))throw Error('invalid_target');const s=battleClone(state),p=s.players[target],r=drawPilot(cards,p.deck);p.deck=r.state;s.deckTarget=target;if(r.event)s.events.push({...r.event,id:p.id});return s;}
export function attackOptions(state){if(state.phase!=='ready'||!state.deckTarget)return [];return [{kind:'machine'},...activeSubCards(state.players[state.deckTarget].deck).map(c=>({kind:'pilot',key:c.key,pilot:c.pilot}))];}
export function chooseAttackTarget(state,choice={kind:'machine'}){if(state.phase!=='ready'||!state.deckTarget||state.attackTarget||!choice||typeof choice!=='object')throw Error('wrong_phase');const options=attackOptions(state);const target=options.find(x=>x.kind===choice.kind&&(x.kind==='machine'||x.key===choice.key));if(!target)throw Error('invalid_attack_target');const s=battleClone(state);s.attackTarget=target;s.events.push({kind:'attack-target',id:s.turn,target:s.deckTarget,...target});return s;}
export function chooseSubPilots(state,id,keys){if(state.phase!=='ready'||!state.deckTarget||!state.attackTarget||![state.turn,state.deckTarget].includes(id))throw Error('wrong_phase');const s=battleClone(state);const p=s.players[id];const previous=inmaSlots(s,id)[0];p.deck=selectSubs(p.deck,keys);for(const c of p.deck.subs.filter(c=>!activeSubCards(p.deck).some(a=>a.key===c.key))){if(c.pilot==='inma'&&(p.pilotCounters[c.key]??0)>0){p.pilotCounters[c.key]=0;s.events.push({kind:'pilot-counter-reset',id,cardKey:c.key,pilot:c.pilot,reason:'reserve'});}}normalizeInma(s,id,previous);resetUnavailableForms(s);return s;}
export function publicDeckCombat(state){return {rulesVersion:state.rulesVersion??1,ring:[...state.ring],turn:state.turn,attackTarget:state.attackTarget?{...state.attackTarget}:null,target:state.deckTarget,scores:{...state.scores},players:Object.fromEntries(state.ring.map(id=>{const p=state.players[id];return [id,{id,machine:p.machine,form:p.form,stance:p.stance,spUsed:p.spUsed,spRecovery:p.spUsed?(p.spRecovery??1):0,...stats(state,id),deck:publicPilotDeck(p.deck),pilotCounters:Object.fromEntries([...(p.deck.main?[p.deck.main]:[]),...p.deck.subs].filter(c=>c.key===inmaSlots(state,id)[0]?.cardKey).map(c=>[c.key,Math.min(6,p.pilotCounters[c.key]??0)]))}];}))};}
function resetUnavailableForms(s){for(const p of Object.values(s.players))if(p.machine==='騎'&&p.form!==1&&!knightFormOwner(s,p.id)){const from=p.form;p.form=1;s.events.push({kind:'form-return',id:p.id,from,to:1});}}
export function stats(s,id){const p=s.players[id];return {sp:p.sp,df:p.df+50*copies(pilotIds(s,id),'gil'),hp:p.hp,maxHp:HP_CAP};}
export function setForm(state,form,id=state.turn){if(state.phase!=='ready'||![1,2,3].includes(form))throw Error('wrong_phase');const p=state.players[id];if(!p||!state.ring.includes(id)||!knightFormOwner(state,id)||(id!==state.turn&&(state.unifiedCombat===true?id!==state.deckTarget:(!p.stanceDeclared||!state.players[state.turn].stanceDeclared))))throw Error('form_not_allowed');const s=battleClone(state);s.players[id].form=form;return s;}
// Within each timing window: TP main, TP sub 1/2, then opponent main, sub 1/2.
export function pilotOrder(s,a,b){
 return [a,b].flatMap((id,i)=>activeSlots(s,id).map(slot=>({user:id,other:i===0?b:a,...slot})));
}
// Legacy pilot trigger uses repeated ORIGINAL faces, not an all-identical roll.
// Keep the BattleRoyal-specific source priority and lock each converted die.
export function resolveFaces(rawTurn,rawTarget,order,a,b){
 const eligible={[a]:rawTurn.length>0&&hasRepeatedFace(rawTurn),[b]:rawTarget.length>0&&hasRepeatedFace(rawTarget)};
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
function attackValue(s,id,ids,faces,stanceRules=false,carriedCritical=0){
 const p=s.players[id];
 const n=faces.length,base=p.machine==='騎'?KNIGHT_FORM_ATTACKS[p.form-1][n-1]:p.attack[n-1];
 let value=base+normalCritical(faces)+carriedCritical+artsAttackBonus(faces)*copies(ids,'arts')+50*copies(ids,'bull','bull-master','kul-master');
 if(p.machine==='帝'&&base===250)value+=100*copies(ids,'emperor-master');
 if(p.machine==='王'&&base===350)value+=100*copies(ids,'arkin-master');
 value+=50*inmaSlots(s,id).reduce((sum,slot)=>sum+inmaCount(s,slot),0);
 if(stanceRules){if(p.stance==='defense')value-=50;if(p.stance==='sp')value+=50*p.sp;return Math.min(650,Math.max(0,value));}return value;
}
function pilotActivation(s,slot,detail={}){s.events.push({kind:'pilot-activation',owner:slot.owner,user:slot.user,pilot:slot.pilot,cardKey:slot.cardKey,...detail});}
function attackActivations(s,attacker,defender,faces,order,alwaysDf=false){
 const p=s.players[attacker],base=p.machine==='騎'?KNIGHT_FORM_ATTACKS[p.form-1][faces.length-1]:p.attack[faces.length-1];
 for(const slot of order){const {user,pilot,owner}=slot;
  if(user===attacker){let bonus=['bull','bull-master','kul-master'].includes(pilot)?50:pilot==='arts'?artsAttackBonus(faces):pilot==='inma'?50*inmaCount(s,slot):pilot==='emperor-master'&&p.machine==='帝'&&base===250||pilot==='arkin-master'&&p.machine==='王'&&base===350?100:0;if(bonus)pilotActivation(s,slot,{bonus:bonus*(pilot==='inma'?1:slot.multiplicity??1),bonusKind:'attack'});}
  if(user===defender&&pilot==='gil'&&(alwaysDf||s.players[defender].stance==='defense'))pilotActivation(s,slot,{bonus:50*(slot.multiplicity??1),bonusKind:'df'});
 }
}
function heal(s,id,n,reason){const p=s.players[id];if(p.hp<=0)return;const amount=Math.max(0,Math.min(n,p.maxHp-p.hp));if(amount){p.hp+=amount;s.events.push({kind:'heal',id,amount,reason});}}
function harm(s,id,n,reason,credit=null,simultaneous=false){const p=s.players[id],amount=Math.max(0,n);if(amount&&p.hp>0){p.hp=Math.max(0,p.hp-amount);s.events.push({kind:'damage',id,amount,reason,...(p.hp===0?{lethal:true,credit,simultaneous}: {})});}}
// Legacy damage-triggered healing is per successful opponent damage event,
// not once per roll. Self damage and zero damage never trigger recovery.
function dealOpponentDamage(s,from,to,amount,reason,order){
 if(amount<=0||s.players[from].hp<=0||s.players[to].hp<=0)return;
 harm(s,to,amount,reason,from);
 if(s.players[from].hp>0)for(const slot of order)if(slot.user===from&&['emperor','emperor-master','kul-master'].includes(slot.pilot)){if(s.players[from].hp<s.players[from].maxHp)pilotActivation(s,slot);heal(s,from,50*(slot.multiplicity??1),reason==='attack'?'attack-pilot':'damage-pilot');}
}
function stepTurn(s,next=null){const i=s.ring.indexOf(s.turn);s.turn=next??s.ring[(i+1)%s.ring.length];s.round++;s.phase='ready';s.pending=null;s.turnDrawn=false;s.deckTarget=null;s.attackTarget=null;delete s.speedRerollUsed;}
function resetStances(s){
 // SP keeps the pilot active through the whole duel, including any rerolls.
 // Only after all damage, recovery and attack effects have resolved is it spent.
 for(const p of Object.values(s.players)){
  if(p.stanceDeclared&&p.stance==='sp'&&!p.spUsed){p.spUsed=true;if(s.rulesVersion===2)p.spRecovery=2;delete p.pilotCounters.main;normalizeInma(s,p.id);s.events.push({kind:'sp-spent',id:p.id});}
  p.stance='attack';p.stanceDeclared=false;
 }
 resetUnavailableForms(s);
}
function revive(p,keepSp=false){Object.assign(p,respawnBasics(p.initialHp??p.maxHp),{...(keepSp?{}:{spUsed:false,spRecovery:0}),stance:'attack',stanceDeclared:false,pilotCounters:{}});}
function progressSp(s,id,reason){const p=s.players[id];if(s.rulesVersion!==2||!p?.deck.main||!p.spUsed)return;const before=p.spRecovery??1;p.spRecovery=Math.max(0,before-1);p.spUsed=p.spRecovery>0;s.events.push({kind:'sp-recovery',id,reason,before,remaining:p.spRecovery});}

function settle(s,a,b){
 resetStances(s);
 const defeated=[a,b].filter(id=>s.players[id].hp===0);
 if(!defeated.length){stepTurn(s);return s;}
 const kills=s.events.filter(e=>e.kind==='damage'&&e.lethal&&defeated.includes(e.id));
 const simultaneous=kills.length===2&&kills.every(e=>e.simultaneous);
 if(s.ring.length===2&&s.rulesVersion!==2){
  // A true simultaneous common fumble retains the TP-loss tie breaker.
  // Otherwise the first lethal effect decides the one-point match.
  const victim=simultaneous?a:kills[0]?.id??defeated[0],killer=victim===a?b:a;
  const result=recordKnockout(s.ring,s.scores,killer,victim);s.scores=result.scores;s.winner=result.winner;
  s.events.push({kind:'ko',killer,victim});
  if(defeated.length===2)s.events.push({kind:'double-ko',ids:defeated,ordered:!simultaneous});
  s.phase='finished';s.pending=null;return s;
 }
 if(simultaneous){for(const id of defeated)s.scores[id]=Math.max(0,s.scores[id]-1);s.events.push({kind:'double-ko',ids:defeated});}
 else {
  for(const kill of kills){const victim=kill.id,killer=kill.credit;
   const changes=[];
   if(killer&&killer!==victim){s.scores[killer]=(s.scores[killer]??0)+1;changes.push({id:killer,delta:1});progressSp(s,killer,'ko');}
   const previous=s.scores[victim]??0;s.scores[victim]=Math.max(0,previous-1);if(previous>0)changes.push({id:victim,delta:-1});
   s.events.push({kind:'ko',killer,victim,changes});
  }
  if(defeated.length===2)s.events.push({kind:'double-ko',ids:defeated,ordered:true});
 }
 // Finish all already-triggered effects and score changes before checking 3 points.
 s.winner=s.ring.find(id=>s.scores[id]>=3)??null;
 if(s.winner){s.phase='finished';s.pending=null;return s;}
 for(const id of defeated){revive(s.players[id],s.rulesVersion===2);progressSp(s,id,'respawn');}stepTurn(s);return s;
}
export function beginDuel(state,target,rawTurn,rawTarget,stanceRules=false,cards=null,{speedReroll=false,unifiedRoll=null}={}){
 if(state.phase!=='ready'||target===state.turn||!state.ring.includes(target))throw Error('wrong_phase');
 const s=battleClone(state),a=s.turn,b=target;normalizeInma(s,a);normalizeInma(s,b);const ai=pilotIds(s,a),bi=pilotIds(s,b),order=groupedOrder(pilotOrder(s,a,b)),converted=resolveFaces(rawTurn,rawTarget,order,a,b),af=converted.faces[a],bf=converted.faces[b];
 const win=normalWinner(af,bf),ids=[a,b];
 s.events=[{kind:'normal-roll',turn:a,target:b,rawTurn:[...rawTurn],rawTarget:[...rawTarget],turnFaces:af,targetFaces:bf,winner:win==='a'?a:win==='b'?b:null}];
 for(const change of converted.changes)s.events.push({kind:'pilot-conversion',...change});
 
 applyNormalEffects(s,a,b,converted.faces,order,ids);
 if(ids.some(id=>s.players[id].hp===0))return settle(s,a,b);
 if(stanceRules&&speedReroll&&s.players[a].sp!==s.players[b].sp&&!s.speedRerollUsed){s.speedRerollUsed=true;s.phase='speed-reroll';s.pending={a,b,eligible:s.players[a].sp>s.players[b].sp?a:b,faces:{[a]:af,[b]:bf}};s.events[0].winner=null;return s;}
 if(unifiedRoll)return resolveUnifiedAttack(s,a,b,af,bf,cards,unifiedRoll);
 return resolveNormalAttack(s,a,b,af,bf,stanceRules,cards);
}
// Only newly rolled dice trigger their roll-dependent effects. Both pilots may
// react to a newly rolled opponent die. Sword compares both dice counts and
// fires once whenever either side rolls, including a one-sided speed reroll.
function applyNormalEffects(s,a,b,rolledFaces,order,rolled,{additional=false}={}){
 const ids=[a,b],converted={faces:rolledFaces};
 // Same normal-roll timing: execute each pilot in the agreed order.
 // Common fumble self damage is separate, and all normal effects settle together.
 const commonDamage=Object.fromEntries(ids.map(id=>[id,additional||!rolled.includes(id)||pilotIds(s,id).includes('oath')?0:deckFumbleDamage(converted.faces[id])]));
 const commonDouble=ids.every(id=>commonDamage[id]>=s.players[id].hp);
 if(!additional)for(const id of rolled){const other=id===a?b:a,damage=deckFumbleDamage(converted.faces[id]);if(!pilotIds(s,id).includes('oath'))harm(s,id,damage,'normal-self',commonDouble?null:other,commonDouble);else if(damage>0)for(const slot of order)if(slot.user===id&&slot.pilot==='oath')pilotActivation(s,slot,{preventedSelfDamage:damage});}
 // A defeated player's remaining effects are skipped; the living opponent
 // still resolves their own effects in the established order.
 for(const {user:id,other,owner,pilot,cardKey,multiplicity=1} of order){
  if(s.players[id].hp<=0)continue;
  const own=converted.faces[id],op=converted.faces[other],p=s.players[id];
  const slot={user:id,owner,pilot,cardKey,multiplicity};
  // The extra Arts bonus is already carried into attackValue; this is presentation only.
  if(additional&&rolled.includes(id)&&pilot==='arts'){const bonus=artsAttackBonus(own)*multiplicity;if(bonus)pilotActivation(s,slot,{bonus,bonusKind:'attack',additional:true});}
  if(rolled.includes(id)&&pilot==='inma'){const card=s.players[owner],before=inmaCount(s,slot),after=inmaNormalCount(before,own,multiplicity);card.pilotCounters[cardKey]=after;if(after!==before)pilotActivation(s,slot,{countBefore:before,countAfter:after});}
  if(rolled.includes(id)&&(pilot==='jake'||pilot==='oath')){const n=50*faceCount(own,pilot==='jake'?1:6)*multiplicity;if(n>0&&p.hp>0&&p.hp<p.maxHp)pilotActivation(s,slot);heal(s,id,n,'normal-pilot');}
  const fires=(!additional&&pilot==='sword'&&own.length===op.length&&(rolled.includes(id)||rolled.includes(other)))||(rolled.includes(other)&&((pilot==='ray'&&hasRepeatedFace(op))||(pilot==='cannon'&&op.includes(6))))||(rolled.includes(id)&&((pilot==='shield'&&own.includes(6))||(pilot==='kul-master'&&own.includes(1))));
  if(fires){if(s.players[other].hp>0)pilotActivation(s,slot);dealOpponentDamage(s,id,other,50*multiplicity,'normal-pilot',order);}
  // Kul card order: opponent damage, damage-triggered healing, finally self damage.
  if(rolled.includes(id)&&pilot==='kul-master'){const n=kulSelfDamage(own)*multiplicity;if(n>0&&p.hp>0)pilotActivation(s,slot);harm(s,id,n,'normal-self',s.players[other].hp>0?other:null);}
 }
}
// Finish the deferred duel without repeating the first roll's effects.
export function resolveSpeedReroll(state,actor,selection,newFaces,cards){
 if(state.phase!=='speed-reroll'||state.pending?.eligible!==actor)throw Error('invalid_speed_reroll');
 const s=battleClone(state),{a,b,faces}=s.pending;
 if(selection!=='keep'&&selection!==a&&selection!==b)throw Error('invalid_speed_reroll');
 if([a,b].some(id=>s.players[id].hp<=0))throw Error('invalid_speed_reroll');
 const order=groupedOrder(pilotOrder(s,a,b));
 // Carry only the replaced group's already-resolved critical bonus; unchanged dice still count once.
 const carriedCritical=selection==='keep'?{}:{[selection]:normalCritical(faces[selection])};
 s.phase='ready';s.pending=null;
 // Events for the second presentation start from the already-applied HP and counters.
 s.events=[];
 if(selection!=='keep'){
  if(!Array.isArray(newFaces)||newFaces.length!==faces[selection].length||newFaces.some(n=>!Number.isInteger(n)||n<1||n>6))throw Error('invalid_speed_reroll_faces');
  const other=selection===a?b:a;
  const raw={...faces,[selection]:[...newFaces]};
  const eligibleOrder=order.filter(slot=>((['arkin','arkin-master'].includes(slot.pilot)&&slot.user===selection)||(slot.pilot==='fan'&&slot.other===selection)));
  const converted=resolveFaces(raw[a],raw[b],eligibleOrder,a,b);
  faces[selection]=converted.faces[selection];
  s.events.push({kind:'normal-roll',turn:a,target:b,rawTurn:raw[a],rawTarget:raw[b],turnFaces:faces[a],targetFaces:faces[b],winner:null},{kind:'speed-reroll',actor,selection});
  for(const change of converted.changes)s.events.push({kind:'pilot-conversion',...change});
  applyNormalEffects(s,a,b,faces,order,[selection]);
 }else s.events.push({kind:'normal-roll',turn:a,target:b,rawTurn:faces[a],rawTarget:faces[b],turnFaces:faces[a],targetFaces:faces[b],winner:null});
 if([a,b].some(id=>s.players[id].hp===0))return settle(s,a,b);
 return resolveNormalAttack(s,a,b,faces[a],faces[b],true,cards,carriedCritical);
}
function resolveNormalAttack(s,a,b,af,bf,stanceRules,cards,carriedCritical={}){
 const win=normalWinner(af,bf),ids=[a,b],faces=[af,bf],pilots=[pilotIds(s,a),pilotIds(s,b)],order=groupedOrder(pilotOrder(s,a,b));
 const event=s.events.find(e=>e.kind==='normal-roll');if(event)event.winner=win==='a'?a:win==='b'?b:null;
 // Equal dice counts and sums are a tie followed by a reroll.
 // Resolve normal pilot/self effects first; a KO ends the duel as usual.
 if(stanceRules&&win===null&&af.length===bf.length){s.events.push({kind:'reroll',turn:a,target:b,count:af.length});return s;}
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
 if(stanceRules){attackActivations(s,attacker,defender,faces[i],order);const priorCritical=carriedCritical[attacker]??0,attack=attackValue(s,attacker,pilots[i],faces[i],true,priorCritical),defense=s.players[defender].stance==='defense'?stats(s,defender).df:0,damage=Math.max(0,attack-defense),rebound=Math.max(0,defense-attack);s.events.push({kind:'attack-result',id:attacker,defender,attack,defense,damage,...(priorCritical?{carriedCritical:priorCritical}:{}),...(rebound?{rebound}: {})});if(damage>0){dealOpponentDamage(s,attacker,defender,damage,'attack',order);spendInma(s,attacker);}else if(rebound>0){dealOpponentDamage(s,defender,attacker,rebound,'df-rebound',order);}return settle(s,a,b);}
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
 const p=state.players[id];if(state.phase!=='ready'||!p||p.stanceDeclared||!['attack','defense','sp'].includes(stance)||(stance==='sp'&&(p.spUsed||!p.deck.main)))throw Error('invalid_stance');
 const s=battleClone(state),q=s.players[id];q.stance=stance;q.stanceDeclared=true;
 return s;
}
export function beginStanceDuel(state,target,rawTurn,rawTarget,cards=null,options={}){
 if(!state.turnDrawn||!state.attackTarget||state.deckTarget!==target||!state.players[state.turn]?.stanceDeclared||!state.players[target]?.stanceDeclared||state.ring.some(id=>id!==state.turn&&id!==target&&state.players[id].stanceDeclared))throw Error('stances_not_ready');
 return beginDuel(state,target,rawTurn,rawTarget,true,cards,options);
}

// Deterministic no-critical attack preview for CPU planning; never rolls dice.
export function stanceAttackPreview(state,id,stance){
 const s=declareStance(state,id,stance),p=s.players[id];return [1,2,3].map(n=>attackValue(s,id,pilotIds(s,id),Array(n).fill(2),true));
}

// Removal is intentionally separate from damage resolution until the pilot-attack
// success condition and phase integration have been checked. Caller must authorize a resolved hit.
export function removeTargetPilot(state,cards,id,key){if(!state.players[id])throw Error('unknown_player');const s=battleClone(state),p=s.players[id],r=removePilotName(cards,p.deck,key);p.deck=r.state;for(const c of r.event.removed)delete p.pilotCounters[c.key];s.events.push({...r.event,id});resetUnavailableForms(s);return s;}

// Opt-in isolated three-seat rules candidate. No old save or live caller uses
// this entry point until the result timeline and selection UI are connected.
export function beginUnifiedDuel(state,target,rawTurn,rawTarget,cards,roll){
 if(typeof roll!=='function'||!state.turnDrawn||!state.attackTarget||state.deckTarget!==target)throw Error('unified_duel_not_ready');
 return beginDuel(state,target,rawTurn,rawTarget,false,cards,{unifiedRoll:roll});
}
function resolveUnifiedAttack(s,a,b,af,bf,cards,roll){
 const win=normalWinner(af,bf);
 if(win===null){s.events.push({kind:'reroll',turn:a,target:b,count:af.length});return s;}
 // Only a successful TP strike at a selected sub pilot bypasses machine stats.
 // A defender's normal dice victory is still a machine counterattack.
 if(win==='a'&&s.attackTarget?.kind==='pilot'){
  const key=s.attackTarget.key,r=removePilotName(cards,s.players[b].deck,key);s.players[b].deck=r.state;
  for(const card of r.event.removed)delete s.players[b].pilotCounters[card.key];
  s.events.push({kind:'pilot-attack',id:a,defender:b,targetKey:key,diceCount:af.length,pilot:s.attackTarget.pilot},{...r.event,id:b});spendInma(s,a);return settle(s,a,b);
 }
 const attacker=win==='a'?a:b,defender=win==='a'?b:a,faces=win==='a'?af:bf;
 const order=groupedOrder(pilotOrder(s,a,b));
 let critical=0,arts=0;
 for(let gap=Math.max(0,s.players[defender].sp-s.players[attacker].sp);gap>0;gap-=3){
  const size=Math.min(3,gap),raw=roll(size);
  if(!Array.isArray(raw)||raw.length!==size||raw.some(n=>!Number.isInteger(n)||n<1||n>6))throw Error('invalid_additional_roll');
  const converted=resolveFaces(attacker===a?raw:[],attacker===b?raw:[],order,a,b),values=converted.faces[attacker];
  s.events.push({kind:'extra-roll',id:attacker,raw:[...raw],faces:[...values],remaining:Math.max(0,gap-size)});
  for(const change of converted.changes)s.events.push({kind:'pilot-conversion',...change});
  critical+=normalCritical(values);arts+=artsAttackBonus(values)*copies(pilotIds(s,attacker),'arts');
  applyNormalEffects(s,a,b,converted.faces,order,[attacker],{additional:true});
  if([a,b].some(id=>s.players[id].hp===0)||values.includes(6)){s.events.push({kind:'extra-miss',id:attacker,defender,noCounterattack:true});return settle(s,a,b);}
 }
 attackActivations(s,attacker,defender,faces,order,true);
 const attack=attackValue(s,attacker,pilotIds(s,attacker),faces,false,critical+arts),defense=stats(s,defender).df,damage=Math.max(0,attack-defense),rebound=Math.max(0,defense-attack);
 s.events.push({kind:'attack-result',id:attacker,defender,attack,defense,damage,...(rebound?{rebound}:{}),diceCount:faces.length});
 if(damage){dealOpponentDamage(s,attacker,defender,damage,'attack',order);spendInma(s,attacker);}
 else if(rebound)dealOpponentDamage(s,defender,attacker,rebound,'df-rebound',order);
 return settle(s,a,b);
}
