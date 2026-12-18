// Development-only combat engine. Server authorization, random generation and persistence are separate.
import {initialRing,borrowedPilotOwner,makeBag,recordKnockout} from './core.mjs';
import {hasRepeatedFace,normalCritical,normalWinner,fumbleDoubleDamage,effectiveSpeeds,extraCount,candidateImpact} from './dice.mjs';
import {canChooseKnightForm,inmaNormalCount,artsAttackBonus,kulSelfDamage,respawnBasics} from './pilot-basics.mjs';
const battleClone=x=>JSON.parse(JSON.stringify(x));
const faceCount=(xs,n)=>xs.filter(x=>x===n).length;
const copies=(ids,...names)=>ids.filter(x=>names.includes(x)).length;
export function newBattle(entries,cards){
 if(!Array.isArray(entries)||entries.length<2||entries.length>6||entries.some(e=>typeof e.id!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(e.id)||['__proto__','constructor','prototype'].includes(e.id)))throw Error('invalid_players');
 const players=entries.map(e=>{
  const m=cards.machines.find(m=>m.name===e.machine),pilot=cards.pilots.find(p=>p.id===e.pilot);
  if(!m||!pilot)throw Error('invalid_card');
  const counts=e.counts??[3,3,3],formCounts=e.formCounts??[3,3,3];makeBag(counts,()=>0);makeBag(formCounts,()=>0);
  return {id:e.id,machine:m.name,pilot:pilot.id,maxHp:m.hp,hp:m.hp,df:m.df,sp:m.sp,attack:[...m.attack],form:1,inmaCount:0,counts:[...counts],formCounts:[...formCounts],bag:[],formBag:[],cpu:e.cpu===true};
 });
 const ring=initialRing(players);
 return {ring,players:Object.fromEntries(players.map(p=>[p.id,p])),scores:Object.fromEntries(ring.map(id=>[id,0])),turn:ring[0],round:1,phase:'ready',winner:null,pending:null,events:[]};
}
export function pilotIds(s,id){const p=s.players[id];if(!p)throw Error('unknown_player');const right=borrowedPilotOwner(s.ring,id);return right?[p.pilot,s.players[right].pilot]:[p.pilot];}
export function stats(s,id){const p=s.players[id];return {sp:p.sp,df:p.df+50*copies(pilotIds(s,id),'gil'),hp:p.hp,maxHp:p.maxHp};}
export function setForm(state,form){if(state.phase!=='ready'||![1,2,3].includes(form))throw Error('wrong_phase');const p=state.players[state.turn];if(!canChooseKnightForm(p.machine,p.pilot))throw Error('form_not_allowed');const s=battleClone(state);s.players[s.turn].form=form;return s;}
// Within each timing window: turn own, turn right, opponent own, opponent right.
export function pilotOrder(s,a,b){
 return [a,b].flatMap((id,i)=>{const right=borrowedPilotOwner(s.ring,id);return [{user:id,other:i===0?b:a,owner:id,pilot:s.players[id].pilot},...(right?[{user:id,other:i===0?b:a,owner:right,pilot:s.players[right].pilot}]:[])];});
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
function attackValue(p,ids,faces){
 const n=faces.length,base=p.machine==='騎'?[[250,300,350],[350,300,250],[250,350,300]][p.form-1][n-1]:p.attack[n-1];
 let value=base+normalCritical(faces)+artsAttackBonus(faces)*copies(ids,'arts')+50*copies(ids,'bull','bull-master','kul-master');
 if(p.machine==='帝'&&base===250&&ids.includes('emperor-master'))value+=100;
 if(p.machine==='王'&&base===350&&ids.includes('arkin-master'))value+=100;
 if(ids.includes('inma'))value+=50*p.inmaCount;return value;
}
function heal(s,id,n,reason){const p=s.players[id],amount=Math.max(0,Math.min(n,p.maxHp-p.hp));if(amount){p.hp+=amount;s.events.push({kind:'heal',id,amount,reason});}}
function harm(s,id,n,reason){const p=s.players[id],amount=Math.max(0,n);if(amount){p.hp=Math.max(0,p.hp-amount);s.events.push({kind:'damage',id,amount,reason});}}
// Legacy damage-triggered healing is per successful opponent damage event,
// not once per roll. Self damage and zero damage never trigger recovery.
function dealOpponentDamage(s,from,to,amount,reason,order){
 if(amount<=0||s.players[to].hp<=0)return;
 harm(s,to,amount,reason);
 if(s.players[from].hp>0)for(const {user,pilot} of order)if(user===from&&['emperor','emperor-master','kul-master'].includes(pilot))heal(s,from,50,reason==='attack'?'attack-pilot':'damage-pilot');
}
function stepTurn(s){const i=s.ring.indexOf(s.turn);s.turn=s.ring[(i+1)%s.ring.length];s.round++;s.phase='ready';s.pending=null;}
function settle(s,a,b){
 const defeated=[a,b].filter(id=>s.players[id].hp===0);
 if(!defeated.length){stepTurn(s);return s;}
 if(defeated.length===2&&s.ring.length>2){for(const id of defeated){s.scores[id]=Math.max(0,s.scores[id]-1);Object.assign(s.players[id],respawnBasics(s.players[id].maxHp));}s.events.push({kind:'double-ko',ids:defeated});stepTurn(s);return s;}
 const victim=defeated[0],killer=victim===a?b:a,result=recordKnockout(s.ring,s.scores,killer,victim);
 s.scores=result.scores;s.winner=result.winner;s.events.push({kind:'ko',killer,victim});
 if(s.winner){s.phase='finished';s.pending=null;return s;}
 Object.assign(s.players[victim],respawnBasics(s.players[victim].maxHp));s.phase='relocate';s.pending={killer,victim};return s;
}
export function relocate(state,move){
 if(state.phase!=='relocate'||typeof move!=='boolean')throw Error('wrong_phase');
 const s=battleClone(state),{killer,victim}=s.pending;
 if(move){s.ring=s.ring.filter(id=>id!==victim);s.ring.splice(s.ring.indexOf(killer),0,victim);s.events.push({kind:'relocate',killer,victim});}
 for(const id of s.ring)if(!pilotIds(s,id).includes('inma'))s.players[id].inmaCount=0;
 stepTurn(s);return s;
}
export function beginDuel(state,target,rawTurn,rawTarget){
 if(state.phase!=='ready'||target===state.turn||!state.ring.includes(target))throw Error('wrong_phase');
 const s=battleClone(state),a=s.turn,b=target,ai=pilotIds(s,a),bi=pilotIds(s,b),order=pilotOrder(s,a,b),converted=resolveFaces(rawTurn,rawTarget,order,a,b),af=converted.faces[a],bf=converted.faces[b];
 const win=normalWinner(af,bf),ids=[a,b],faces=[af,bf],pilots=[ai,bi];
 s.events=[{kind:'normal-roll',turn:a,target:b,rawTurn:[...rawTurn],rawTarget:[...rawTarget],turnFaces:af,targetFaces:bf,winner:win==='a'?a:win==='b'?b:null}];
 for(const change of converted.changes)s.events.push({kind:'pilot-conversion',...change});
 for(const id of ids)if(!pilotIds(s,id).includes('inma'))s.players[id].inmaCount=0;
 const counted=new Set();
 // Same normal-roll timing: execute each pilot in the agreed order.
 // Common fumble self damage is separate, and all normal effects settle together.
 for(const id of ids)if(!pilotIds(s,id).includes('oath'))harm(s,id,fumbleDoubleDamage(converted.faces[id]),'normal-self');
 for(const {user:id,other,pilot} of order){
  const own=converted.faces[id],op=converted.faces[other],p=s.players[id];
  if(pilot==='inma'&&!counted.has(id)){p.inmaCount=inmaNormalCount(p.inmaCount,own);counted.add(id);}
  if(pilot==='jake'||pilot==='oath')heal(s,id,50*faceCount(own,pilot==='jake'?1:6),'normal-pilot');
  if(pilot==='kul-master')harm(s,id,kulSelfDamage(own),'normal-self');
  const fires=(pilot==='ray'&&hasRepeatedFace(op))||(pilot==='shield'&&own.includes(6))||(pilot==='cannon'&&op.includes(6))||(pilot==='sword'&&win===null)||(pilot==='kul-master'&&(own.includes(1)||op.includes(1)));
  if(fires)dealOpponentDamage(s,id,other,50,'normal-pilot',order);
 }
 if(ids.some(id=>s.players[id].hp===0)||win===null)return settle(s,a,b);
 const i=win==='a'?0:1,j=1-i,attacker=ids[i],defender=ids[j],speeds=effectiveSpeeds(stats(s,attacker),stats(s,defender));
 s.phase='extra';s.pending={a,b,attacker,defender,attack:attackValue(s.players[attacker],pilots[i],faces[i]),defense:stats(s,defender).df,required:extraCount(speeds.a,speeds.b)};return s;
}
export function finishDuel(state,extra){
 if(state.phase!=='extra')throw Error('wrong_phase');
 const s=battleClone(state),{a,b,attacker,defender,attack,defense,required}=s.pending,impact=candidateImpact(attack,defense,extra,required);
 s.events.push({kind:'extra-roll',id:attacker,faces:[...extra],attack,defense,...impact});
 if(impact.damage>0){dealOpponentDamage(s,attacker,defender,impact.damage,'attack',pilotOrder(s,a,b));if(pilotIds(s,attacker).includes('inma'))s.players[attacker].inmaCount=0;}
 if(impact.reflection>0)harm(s,attacker,impact.reflection,'reflection');
 return settle(s,a,b);
}
