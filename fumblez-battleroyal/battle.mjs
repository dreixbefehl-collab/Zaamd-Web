// Development-only combat engine. Server authorization, random generation and persistence are separate.
import {initialRing,borrowedPilotOwner,makeBag,recordKnockout} from './core.mjs';
import {hasRepeatedFace,normalCritical,normalWinner,fumbleDoubleDamage,effectiveSpeeds,extraCount,candidateImpact} from './dice.mjs';
import {canChooseKnightForm,inmaNormalCount,artsAttackBonus,kulSelfDamage,respawnBasics} from './pilot-basics.mjs';
export const KNIGHT_FORM_ATTACKS=Object.freeze([[250,300,350],[350,300,250],[250,350,300]].map(Object.freeze));
const battleClone=x=>JSON.parse(JSON.stringify(x));
const faceCount=(xs,n)=>xs.filter(x=>x===n).length;
const copies=(ids,...names)=>ids.filter(x=>names.includes(x)).length;
export function newBattle(entries,cards){
 if(!Array.isArray(entries)||entries.length<2||entries.length>6||entries.some(e=>typeof e.id!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(e.id)||['__proto__','constructor','prototype'].includes(e.id)))throw Error('invalid_players');
 const players=entries.map(e=>{
  const m=cards.machines.find(m=>m.name===e.machine),pilot=cards.pilots.find(p=>p.id===e.pilot);
  if(!m||!pilot)throw Error('invalid_card');
  const counts=e.counts??[3,3,3],formCounts=e.formCounts??[3,3,3],defenseCount=e.defenseCount??5;if(!Number.isInteger(defenseCount)||defenseCount<0||defenseCount>10)throw Error('invalid_defense_count');makeBag(counts,()=>0);makeBag(formCounts,()=>0);
  return {id:e.id,machine:m.name,pilot:pilot.id,maxHp:Math.min(650,m.hp),hp:Math.min(650,m.hp),stance:'attack',stanceDeclared:false,spUsed:false,hunted:false,df:m.df,sp:m.sp,attack:[...m.attack],form:1,inmaCount:0,counts:[...counts],formCounts:[...formCounts],bag:[],formBag:[],defenseCount,stanceBag:[],cpu:e.cpu===true};
 });
 const ring=initialRing(players);
 return {ring,players:Object.fromEntries(players.map(p=>[p.id,p])),scores:Object.fromEntries(ring.map(id=>[id,0])),turn:ring[0],round:1,phase:'ready',winner:null,pending:null,events:[]};
}
function activePilotOwners(s,id){if(!s.players[id])throw Error('unknown_player');const right=borrowedPilotOwner(s.ring,id);return [id,...(right&&s.players[right].hunted===true?[right]:[])].filter(owner=>!s.players[owner].spUsed);}
export function pilotIds(s,id){return activePilotOwners(s,id).map(owner=>s.players[owner].pilot);}
export function knightFormOwner(s,id){const p=s.players[id];if(!p||!canChooseKnightForm(p.machine,...pilotIds(s,id)))return null;return activePilotOwners(s,id).find(owner=>s.players[owner].pilot==='bull-master')??null;}
function resetUnavailableForms(s){for(const p of Object.values(s.players))if(p.machine==='騎'&&p.form!==1&&!knightFormOwner(s,p.id)){const from=p.form;p.form=1;s.events.push({kind:'form-return',id:p.id,from,to:1});}}
export function stats(s,id){const p=s.players[id];return {sp:p.sp,df:p.df+50*copies(pilotIds(s,id),'gil'),hp:p.hp,maxHp:p.maxHp};}
export function setForm(state,form,id=state.turn){if(state.phase!=='ready'||![1,2,3].includes(form))throw Error('wrong_phase');const p=state.players[id];if(!p||!state.ring.includes(id)||!knightFormOwner(state,id)||(id!==state.turn&&(!p.stanceDeclared||!state.players[state.turn].stanceDeclared)))throw Error('form_not_allowed');const s=battleClone(state);s.players[id].form=form;return s;}
// Within each timing window: turn own, turn right, opponent own, opponent right.
export function pilotOrder(s,a,b){
 return [a,b].flatMap((id,i)=>{return activePilotOwners(s,id).map(owner=>({user:id,other:i===0?b:a,owner,pilot:s.players[owner].pilot}));});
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
function inmaOwners(s,id){return activePilotOwners(s,id).filter(owner=>s.players[owner].pilot==='inma');}
function spendInma(s,id){for(const owner of inmaOwners(s,id))s.players[owner].inmaCount=0;}
function attackValue(s,id,ids,faces,stanceRules=false){
 const p=s.players[id];
 const n=faces.length,base=p.machine==='騎'?KNIGHT_FORM_ATTACKS[p.form-1][n-1]:p.attack[n-1];
 let value=base+normalCritical(faces)+artsAttackBonus(faces)*copies(ids,'arts')+50*copies(ids,'bull','bull-master','kul-master');
 if(p.machine==='帝'&&base===250&&ids.includes('emperor-master'))value+=100;
 if(p.machine==='王'&&base===350&&ids.includes('arkin-master'))value+=100;
 value+=50*inmaOwners(s,id).reduce((sum,owner)=>sum+s.players[owner].inmaCount,0);
 if(stanceRules){if(p.stance==='defense')value-=50;if(p.stance==='sp')value+=50*p.sp;return Math.min(650,Math.max(0,value));}return value;
}
function pilotActivation(s,slot,detail={}){s.events.push({kind:'pilot-activation',owner:slot.owner,user:slot.user,pilot:slot.pilot,...detail});}
function attackActivations(s,attacker,defender,faces,order){
 const p=s.players[attacker],base=p.machine==='騎'?KNIGHT_FORM_ATTACKS[p.form-1][faces.length-1]:p.attack[faces.length-1];
 const masterBonuses=new Set();
 for(const slot of order){const {user,pilot,owner}=slot;
  if(user===attacker){let bonus=['bull','bull-master','kul-master'].includes(pilot)?50:pilot==='arts'?artsAttackBonus(faces):pilot==='inma'?50*s.players[owner].inmaCount:pilot==='emperor-master'&&p.machine==='帝'&&base===250||pilot==='arkin-master'&&p.machine==='王'&&base===350?100:0;if(bonus&&['emperor-master','arkin-master'].includes(pilot)){if(masterBonuses.has(pilot))bonus=0;else masterBonuses.add(pilot);}if(bonus)pilotActivation(s,slot,{bonus,bonusKind:'attack'});}
  if(user===defender&&pilot==='gil'&&s.players[defender].stance==='defense')pilotActivation(s,slot,{bonus:50,bonusKind:'df'});
 }
}
function heal(s,id,n,reason){const p=s.players[id],amount=Math.max(0,Math.min(n,p.maxHp-p.hp));if(amount){p.hp+=amount;s.events.push({kind:'heal',id,amount,reason});}}
function harm(s,id,n,reason){const p=s.players[id],amount=Math.max(0,n);if(amount){p.hp=Math.max(0,p.hp-amount);s.events.push({kind:'damage',id,amount,reason});}}
// Legacy damage-triggered healing is per successful opponent damage event,
// not once per roll. Self damage and zero damage never trigger recovery.
function dealOpponentDamage(s,from,to,amount,reason,order){
 if(amount<=0||s.players[to].hp<=0)return;
 harm(s,to,amount,reason);
 if(s.players[from].hp>0)for(const slot of order)if(slot.user===from&&['emperor','emperor-master','kul-master'].includes(slot.pilot)){if(s.players[from].hp<s.players[from].maxHp)pilotActivation(s,slot);heal(s,from,50,reason==='attack'?'attack-pilot':'damage-pilot');}
}
function stepTurn(s,next=null){const i=s.ring.indexOf(s.turn);s.turn=next??s.ring[(i+1)%s.ring.length];s.round++;s.phase='ready';s.pending=null;}
function resetStances(s){
 // SP keeps the pilot active through the whole duel, including any rerolls.
 // Only after all damage, recovery and attack effects have resolved is it spent.
 for(const p of Object.values(s.players)){
  if(p.stanceDeclared&&p.stance==='sp'&&!p.spUsed){p.spUsed=true;p.hunted=false;s.events.push({kind:'sp-spent',id:p.id});}
  p.stance='attack';p.stanceDeclared=false;
 }
 resetUnavailableForms(s);
 for(const p of Object.values(s.players))if(p.pilot!=='inma'||p.spUsed)p.inmaCount=0;
}
// A horizontal card belongs to the Hunt relationship with its left neighbour.
// Defeating either endpoint cancels that relationship before any seat changes.
function clearHuntsOnDefeat(s,defeated){
 for(const id of defeated){
  s.players[id].hunted=false;
  const right=borrowedPilotOwner(s.ring,id);
  if(right)s.players[right].hunted=false;
 }
}
function clearUnusedInma(s){for(const p of Object.values(s.players))if(p.pilot!=='inma'||p.spUsed)p.inmaCount=0;}
function revive(p){Object.assign(p,respawnBasics(p.maxHp),{spUsed:false,hunted:false,stance:'attack',stanceDeclared:false});}
function settle(s,a,b){
 resetStances(s);
 const defeated=[a,b].filter(id=>s.players[id].hp===0);
 if(!defeated.length){stepTurn(s);return s;}
 clearHuntsOnDefeat(s,defeated);
 resetUnavailableForms(s);
 clearUnusedInma(s);
 if(defeated.length===2&&s.ring.length>2){for(const id of defeated){s.scores[id]=Math.max(0,s.scores[id]-1);revive(s.players[id]);}s.events.push({kind:'double-ko',ids:defeated});stepTurn(s);return s;}
 const victim=defeated[0],killer=victim===a?b:a,result=recordKnockout(s.ring,s.scores,killer,victim);
 s.scores=result.scores;s.winner=result.winner;s.events.push({kind:'ko',killer,victim});
 if(s.winner){s.phase='finished';s.pending=null;return s;}
 revive(s.players[victim]);s.phase='relocate';s.pending={killer,victim};return s;
}
export function relocate(state,move){
 if(state.phase!=='relocate'||typeof move!=='boolean')throw Error('wrong_phase');
 const s=battleClone(state),{killer,victim}=s.pending;
 // Use the original left neighbour, skipping only that neighbour if the turn player Hunts them to the right.
 const i=s.ring.indexOf(s.turn),left=s.ring[(i+1)%s.ring.length];
 const next=move&&killer===s.turn&&victim===left?s.ring[(i+2)%s.ring.length]:left;
 if(move){const prior=borrowedPilotOwner(s.ring,killer);if(prior)s.players[prior].hunted=false;s.ring=s.ring.filter(id=>id!==victim);s.ring.splice(s.ring.indexOf(killer),0,victim);s.players[victim].hunted=true;s.events.push({kind:'relocate',killer,victim});}
 resetUnavailableForms(s);
 for(const p of Object.values(s.players))if(p.pilot!=='inma'||p.spUsed)p.inmaCount=0;
 stepTurn(s,next);return s;
}
export function beginDuel(state,target,rawTurn,rawTarget,stanceRules=false){
 if(state.phase!=='ready'||target===state.turn||!state.ring.includes(target))throw Error('wrong_phase');
 const s=battleClone(state),a=s.turn,b=target,ai=pilotIds(s,a),bi=pilotIds(s,b),order=pilotOrder(s,a,b),converted=resolveFaces(rawTurn,rawTarget,order,a,b),af=converted.faces[a],bf=converted.faces[b];
 const win=normalWinner(af,bf),ids=[a,b],faces=[af,bf],pilots=[ai,bi];
 s.events=[{kind:'normal-roll',turn:a,target:b,rawTurn:[...rawTurn],rawTarget:[...rawTarget],turnFaces:af,targetFaces:bf,winner:win==='a'?a:win==='b'?b:null}];
 for(const change of converted.changes)s.events.push({kind:'pilot-conversion',...change});
 
 // Same normal-roll timing: execute each pilot in the agreed order.
 // Common fumble self damage is separate, and all normal effects settle together.
 for(const id of ids){const damage=fumbleDoubleDamage(converted.faces[id]);if(!pilotIds(s,id).includes('oath'))harm(s,id,damage,'normal-self');else if(damage>0)for(const slot of order)if(slot.user===id&&slot.pilot==='oath')pilotActivation(s,slot,{preventedSelfDamage:damage});}
 for(const {user:id,other,owner,pilot} of order){
  const own=converted.faces[id],op=converted.faces[other],p=s.players[id];
  const slot={user:id,owner,pilot};
  if(pilot==='inma'){const card=s.players[owner],before=card.inmaCount;card.inmaCount=inmaNormalCount(before,own);if(card.inmaCount!==before)pilotActivation(s,slot,{countBefore:before,countAfter:card.inmaCount});}
  if(pilot==='jake'||pilot==='oath'){const n=50*faceCount(own,pilot==='jake'?1:6);if(n>0&&p.hp<p.maxHp)pilotActivation(s,slot);heal(s,id,n,'normal-pilot');}
  if(pilot==='kul-master'){const n=kulSelfDamage(own);if(n>0)pilotActivation(s,slot);harm(s,id,n,'normal-self');}
  const fires=(pilot==='ray'&&hasRepeatedFace(op))||(pilot==='shield'&&own.includes(6))||(pilot==='cannon'&&op.includes(6))||(pilot==='sword'&&own.length===op.length)||(pilot==='kul-master'&&(own.includes(1)||op.includes(1)));
  if(fires){if(s.players[other].hp>0)pilotActivation(s,slot);dealOpponentDamage(s,id,other,50,'normal-pilot',order);}
 }
 if(ids.some(id=>s.players[id].hp===0))return settle(s,a,b);
 // Equal dice counts and sums are a tie followed by a reroll.
 // Resolve normal pilot/self effects first; a KO ends the duel as usual.
 if(stanceRules&&win===null&&af.length===bf.length){s.events.push({kind:'reroll',turn:a,target:b,count:af.length});return s;}
 if(win===null)return settle(s,a,b);
 const i=win==='a'?0:1,j=1-i,attacker=ids[i],defender=ids[j];
 if(stanceRules){attackActivations(s,attacker,defender,faces[i],order);const attack=attackValue(s,attacker,pilots[i],faces[i],true),defense=s.players[defender].stance==='defense'?stats(s,defender).df:0,damage=Math.max(0,attack-defense);s.events.push({kind:'attack-result',id:attacker,defender,attack,defense,damage});if(damage>0){dealOpponentDamage(s,attacker,defender,damage,'attack',order);spendInma(s,attacker);}return settle(s,a,b);}
 const speeds=effectiveSpeeds(stats(s,attacker),stats(s,defender));
 s.phase='extra';s.pending={a,b,attacker,defender,attack:attackValue(s,attacker,pilots[i],faces[i]),defense:stats(s,defender).df,required:extraCount(speeds.a,speeds.b)};return s;
}
export function finishDuel(state,extra){
 if(state.phase!=='extra')throw Error('wrong_phase');
 const s=battleClone(state),{a,b,attacker,defender,attack,defense,required}=s.pending,impact=candidateImpact(attack,defense,extra,required);
 s.events.push({kind:'extra-roll',id:attacker,faces:[...extra],attack,defense,...impact});
 if(impact.damage>0){dealOpponentDamage(s,attacker,defender,impact.damage,'attack',pilotOrder(s,a,b));spendInma(s,attacker);}
 if(impact.reflection>0)harm(s,attacker,impact.reflection,'reflection');
 return settle(s,a,b);
}

// New stance rules, isolated entry point until the sequential selection UI is wired.
// Declarations are committed before rolling; SP pilots remain face-up until settlement.
export function declareStance(state,id,stance){
 const p=state.players[id];if(state.phase!=='ready'||!p||p.stanceDeclared||!['attack','defense','sp'].includes(stance)||(stance==='sp'&&p.spUsed))throw Error('invalid_stance');
 const s=battleClone(state),q=s.players[id];q.stance=stance;q.stanceDeclared=true;
 return s;
}
export function beginStanceDuel(state,target,rawTurn,rawTarget){
 if(!state.players[state.turn]?.stanceDeclared||!state.players[target]?.stanceDeclared||state.ring.some(id=>id!==state.turn&&id!==target&&state.players[id].stanceDeclared))throw Error('stances_not_ready');
 return beginDuel(state,target,rawTurn,rawTarget,true);
}

// Deterministic no-critical attack preview for CPU planning; never rolls dice.
export function stanceAttackPreview(state,id,stance){
 const s=declareStance(state,id,stance),p=s.players[id];return [1,2,3].map(n=>attackValue(s,id,pilotIds(s,id),Array(n).fill(2),true));
}
