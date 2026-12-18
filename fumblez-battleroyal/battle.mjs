// Development-only combat engine. Server authorization, random generation and persistence are separate.
import {initialRing,borrowedPilotOwner,makeBag,recordKnockout} from './core.mjs';
import {isDouble,normalCritical,normalWinner,fumbleDoubleDamage,effectiveSpeeds,extraCount,candidateImpact} from './dice.mjs';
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
export function transformFaces(raw,own,other){
 if(!isDouble(raw))return [...raw];
 if(raw[0]===6&&copies(own,'arkin','arkin-master'))return raw.map(()=>1);
 if(raw[0]===1&&copies(other,'fan'))return raw.map(()=>6);
 return [...raw];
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
 const s=battleClone(state),a=s.turn,b=target,ai=pilotIds(s,a),bi=pilotIds(s,b),af=transformFaces(rawTurn,ai,bi),bf=transformFaces(rawTarget,bi,ai);
 const win=normalWinner(af,bf),ids=[a,b],faces=[af,bf],pilots=[ai,bi];
 s.events=[{kind:'normal-roll',turn:a,target:b,rawTurn:[...rawTurn],rawTarget:[...rawTarget],turnFaces:af,targetFaces:bf,winner:win==='a'?a:win==='b'?b:null}];
 const outgoing=[0,0],self=[0,0];
 for(let i=0;i<2;i++){
  const id=ids[i],p=s.players[id],own=faces[i],op=faces[1-i],ps=pilots[i];
  if(ps.includes('inma'))p.inmaCount=inmaNormalCount(p.inmaCount,own);else p.inmaCount=0;
  heal(s,id,50*(faceCount(own,1)*copies(ps,'jake')+faceCount(own,6)*copies(ps,'oath')),'normal-pilot');
  self[i]=fumbleDoubleDamage(own)+kulSelfDamage(own)*copies(ps,'kul-master');
  outgoing[i]=50*((isDouble(op)?copies(ps,'ray'):0)+(own.includes(6)?copies(ps,'shield'):0)+(op.includes(6)?copies(ps,'cannon'):0)+(win===null?copies(ps,'sword'):0)+(own.includes(1)||op.includes(1)?copies(ps,'kul-master'):0));
 }
 for(let i=0;i<2;i++){harm(s,ids[i],self[i],'normal-self');harm(s,ids[i],outgoing[1-i],'normal-pilot');}
 for(let i=0;i<2;i++)if(outgoing[i]>0&&s.players[ids[i]].hp>0)heal(s,ids[i],50*copies(pilots[i],'emperor','emperor-master','kul-master'),'damage-pilot');
 if(ids.some(id=>s.players[id].hp===0)||win===null)return settle(s,a,b);
 const i=win==='a'?0:1,j=1-i,attacker=ids[i],defender=ids[j],speeds=effectiveSpeeds(stats(s,attacker),stats(s,defender));
 s.phase='extra';s.pending={a,b,attacker,defender,attack:attackValue(s.players[attacker],pilots[i],faces[i]),defense:stats(s,defender).df,required:extraCount(speeds.a,speeds.b)};return s;
}
export function finishDuel(state,extra){
 if(state.phase!=='extra')throw Error('wrong_phase');
 const s=battleClone(state),{a,b,attacker,defender,attack,defense,required}=s.pending,impact=candidateImpact(attack,defense,extra,required);
 s.events.push({kind:'extra-roll',id:attacker,faces:[...extra],attack,defense,...impact});
 if(impact.damage>0){harm(s,defender,impact.damage,'attack');heal(s,attacker,50*copies(pilotIds(s,attacker),'emperor','emperor-master','kul-master'),'attack-pilot');if(pilotIds(s,attacker).includes('inma'))s.players[attacker].inmaCount=0;}
 if(impact.reflection>0)harm(s,attacker,impact.reflection,'reflection');
 return settle(s,a,b);
}
