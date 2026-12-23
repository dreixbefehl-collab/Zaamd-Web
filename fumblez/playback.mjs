// Shared CPU BATTLE / ARENA playback. Never changes authoritative combat events.
import {ALL_MACHINES as MACHINES,KNIGHT_ATTACK,seededRandom,priority,machineStats} from './engine.mjs?v=20261216-r62';
export const PIPS = Object.freeze({
 1:[[50,50]],2:[[27,27],[73,73]],3:[[27,27],[50,50],[73,73]],
 4:[[27,27],[73,27],[27,73],[73,73]],
 5:[[27,27],[73,27],[50,50],[27,73],[73,73]],
 6:[[27,25],[73,25],[27,50],[73,50],[27,75],[73,75]]
});
export const PILOT_PAGES=Object.freeze(Object.fromEntries(['bull','fan','oath','gil','emperor','shield','sword','cannon','arkin','ray','arts','jake'].map((id,i)=>[id,i+1])));
export const MACHINE_PAGES=Object.freeze({knight:[13,14,15],general:[16],scholar:[17],officer:[18],emperor:[19],guard:[20],king:[21],soldier:[22]});
export const EXPANSION_MACHINE_PAGES=Object.freeze({army:[23],spear:[38],swift:[39],advance:[40],sub:[41],fly:[42],sky:[43],first:[44],second:[45],castle:[46],phantom:[47]});
export const EXPANSION_PILOT_PAGES=Object.freeze({bull_alt:24,emperor_alt:25,arkin_alt:26,kur:27,leader:28,mite:29,traam:30,mike:31,carly:32,lala:33,mirai:34,aude:35,anna_leen:36,codename1:37});
export const ALL_MACHINE_PAGES=Object.freeze({...MACHINE_PAGES,...EXPANSION_MACHINE_PAGES});
export const ALL_PILOT_PAGES=Object.freeze({...PILOT_PAGES,...EXPANSION_PILOT_PAGES});
export const INTRO_DURATION_MS=2540;
// v1 remains available for already running/archived broadcasts.
// v2 is the new cinematic presentation; combat RNG and decisions are untouched.
export const PRESENTATION_VERSION=2; // local playback/checkpoints remain unchanged
export const ARENA_PRESENTATION_VERSION=3;
const cinematicVersion=version=>version===2||version===3||version===4||version===5;
export const introDuration=version=>cinematicVersion(version)?9100:INTRO_DURATION_MS;
export const FIXED_EFFECT_MS=Object.freeze({patch:800,form:1000,'form-break':1100,'form-clash':900,accel:650,'rage-gain':650,'fumble-gain':650});
// Archived broadcasts retain their original timing. New ones use normal local effect holds.
export const HP_READOUT_MS=800;
export const arenaFrameDelay=(frame,speed,version)=>{
 if(frame.duration<=0)return 0;
 if(version===5&&frame.event?.type==='destroy')return Math.max(800,frame.duration/speed);
 if((version===3||version===4||version===5)&&FIXED_EFFECT_MS[frame.event?.type]!==undefined)return version>=4&&frame.event.type==='patch'?1050:FIXED_EFFECT_MS[frame.event.type];
 return frame.duration/speed;
};
const cinematic={accel:900,'rage-gain':900,'fumble-gain':450,'rage-spend':0,duel:1600,form:1500,'form-break':2300,'form-clash':1400,conversion:1800,judge:1100,'sp-check':850,ability:1800,attack:1400,patch:1200,damage:1000,destroy:1800,heal:1300,reversal:2300};
const legacy={accel:300,'rage-gain':300,'fumble-gain':300,'rage-spend':0,duel:260,form:420,'form-break':650,'form-clash':350,conversion:400,judge:160,'sp-check':220,ability:320,attack:260,patch:320,damage:280,destroy:420,heal:240,reversal:500};
export function* openingFrames({reducedMotion=false,version=1}={}){
 const slow=cinematicVersion(version),hold=n=>reducedMotion?0:n;
 for(const side of ['white','black']){
  for(let i=0;i<4;i++)yield {kind:'intro',keys:[side+':'+i+':machine'],label:side.toUpperCase()+' TEAM',cue:'flip',duration:hold(slow?(i===3?1150:650):150)};
  yield {kind:'intro',keys:Array.from({length:4},(_,i)=>side+':'+i+':pilot'),label:side.toUpperCase()+' / PILOTS',cue:'reveal-team',duration:hold(slow?800:420)};
 }
 yield {kind:'intro',keys:[],label:'BATTLE START',duration:hold(slow?1300:500)};
}
export function* frames(match,{visualSeed=8743,reducedMotion=false,version=1,hitCheckTiming=false}={}) {
 const rng=seededRandom(visualSeed),slow=cinematicVersion(version),hold=n=>reducedMotion?0:n;
 const positions=new Map();
 for(const event of match.events){
  if(event.type!=='roll'){
   if(event.awakened&&Number.isInteger(event.toSlot)){positions.set(event.unit,event.toSlot);positions.set(event.trigger,event.fromSlot);}
   if(slow&&event.type==='damage'&&!reducedMotion)yield {kind:'impact',event,duration:500};
   yield {kind:'event',event,impactPlayed:slow&&event.type==='damage'&&!reducedMotion,duration:hold((slow?cinematic:legacy)[event.type]??0)};continue;
  }
  const raw=event.raw;
  // Opt-in only for the four-unit candidate. Archived and public legacy replays stay unchanged.
  if(hitCheckTiming&&event.additional){
   if(!reducedMotion)for(let elapsed=0;elapsed<240;elapsed+=60)yield {kind:'dice',units:event.units,additional:true,hitCheck:true,hitCheckStart:elapsed===0,locked:raw.map(row=>row?.map(()=>false)??null),faces:raw.map(row=>row?.map(()=>1+Math.floor(rng()*6))??null),active:raw.findIndex(Boolean),duration:60};
   yield {kind:'dice',units:event.units,additional:true,hitCheck:true,hitCheckStart:reducedMotion,active:null,locked:raw.map(row=>row?.map(()=>true)??null),faces:raw.map(row=>row?.slice()??null),duration:1000};continue;
  }
  const participants=event.units.map(id=>{
   const [side,slot]=id.split(':');
   return {...match.configs[side][Number(slot)],side,slot:positions.get(id)??Number(slot)};
  });
  const order=raw.map((row,i)=>row&&(!event.rerolled||event.rerolled.includes(i))?i:null).filter(i=>i!==null).sort((a,b)=>priority(participants[a],participants[b]));
  const offsets=[],step=slow?750:150,tick=slow?100:50;
  let end=slow?1100:100;
  for(const i of order){offsets[i]=end+(slow?700:200);end=offsets[i]+(raw[i].length-1)*step;}
  const settledAt=(i,j)=>offsets[i]===undefined?0:offsets[i]+j*step;
  // Same settlement order and exact total duration; only the active side moves.
  // Pending dice are blank, never expose the real faces until settlement.
  const activeAt=t=>order.find(i=>t<settledAt(i,raw[i].length-1))??null;
  if(!reducedMotion){
   for(let elapsed=0;elapsed<end;elapsed+=tick){
    const locked=raw.map((row,i)=>row?.map((_,j)=>elapsed>=settledAt(i,j))??null);
    const active=activeAt(elapsed);
    const faces=raw.map((row,i)=>row?.map((v,j)=>locked[i][j]?v:i===active?1+Math.floor(rng()*6):null)??null);
    yield {kind:'dice',units:event.units,additional:event.additional,...(event.discarded?{discarded:true}:{}),locked,faces,active, duration:Math.min(tick,end-elapsed)};
   }
  }
  yield {kind:'dice',units:event.units,additional:event.additional,...(event.discarded?{discarded:true}:{}),active:null,locked:raw.map(x=>x?.map(()=>true)??null),faces:raw.map(x=>x?.slice()??null),duration:hold(slow?1500:250)};
 }
 yield {kind:'finish',winner:match.winner,unresolved:match.unresolved,duration:0};
}
export function initialPlayback(configs,rulesVersion=1) {
 const units={};
 for(const side of ['black','white'])configs[side].forEach((c,i)=>{const id=side+':'+i;units[id]={...c,id,...(rulesVersion>=19?{slot:i}:{}),hp:machineStats(c).hp+(configs[side].some((u,j)=>Math.abs(i-j)<=1&&u.pilot==='traam')?50:0),form:1,lostForms:[],destroyed:false};});
 return {units,...(rulesVersion>=13?{modern:true}:{}),...(rulesVersion>=14?{v14:true}:{}),...(rulesVersion>=26?{v26:true}:{}),dice:null,duel:null,attackPair:null,lastAttack:null,combatStats:null,highlight:null,phase:'ready',winner:null,unresolved:null};
}
// Current action-order speed; pair-specific DF/pilot/temporary boosts are shown separately.
export function displayedSpeed(state,id){const u=state.units[id];return machineStats(u).sp+(u.accel??0)+(u.zarSp??0)+(u.berserk?(state.v14?5:3):0)+((u.awakened&&Array.isArray(u.inheritedPatches)?u.inheritedPatches.includes('avenger'):u.patch==='avenger'||u.awakened)?(state.v14?3:1)*Math.min(4,Object.values(state.units).filter(x=>x.id!==id&&x.id.split(':')[0]===id.split(':')[0]).reduce((n,x)=>n+(x.defeats??0),0)):0);}
// All presentation values are derived from already revealed events only.
const baseAttack=(u,n)=>machineStats(u).attack[n-1];
const ones=(faces,locked)=>faces?.filter((n,i)=>n===1&&locked?.[i]).length??0;
function rollStats(state,frame){
 const prior=state.combatStats;
 const continuing=state.phase==='roll'&&state.dice?.additional===frame.additional&&!state.dice.locked.every(row=>!row||row.every(Boolean));
 const stats={};
 for(let i=0;i<frame.units.length;i++){
  const id=frame.units[i],row=frame.faces[i],old=prior?.[id];
  if(!row){if(frame.additional&&old)stats[id]={...old};continue;}
  const carry=continuing?old?.carry??0:frame.additional?(state.dice?.discarded?old?.carry??0:old?.bonus??0):0;
  const count=frame.additional?old?.count??row.length:row.length;
  const base=baseAttack(state.units[id],count),bonus=carry+ones(row,frame.locked[i])*50;
  stats[id]={count,base,carry,bonus,atk:base+bonus+(state.units[id].fumble??0),df:state.units[id].zar?250:machineStats(state.units[id]).df};
 }
 return stats;
}
// The authoritative damage event records actual HP removed (clamped at zero).
// Display the full resolved hit without changing stored events, HP, or old broadcasts.
export function displayedDamage(state,event){
 if(event.kind==='ability')return event.resolvedAmount??50;
 if(event.kind==='normal'&&state.units[event.to]?.patch&&event.resolvedAmount!==undefined&&state.lastAttack?.amount!==event.resolvedAmount)return event.resolvedAmount;
 const a=state.lastAttack;
 return event.kind==='normal'&&a?.from===event.from&&a?.to===event.to?Math.max(event.amount,a.amount):event.amount;
}
export function applyFrame(state,frame) {
 if(frame.kind==='dice'){
  const from=frame.additional?frame.units.find((_,i)=>frame.faces[i]):null;
  const attackPair=from?[from,frame.units.find(id=>id!==from)]:(state.duel??null);
  return {...state,attackPair,combatStats:rollStats(state,frame),dice:{units:frame.units,faces:frame.faces.map(x=>x?.slice()??null),locked:frame.locked,additional:frame.additional,...(frame.discarded?{discarded:true}:{}),active:frame.active??null},highlight:null,phase:'roll'};
 }
 if(frame.kind==='finish')return {...state,highlight:null,winner:frame.winner,unresolved:frame.unresolved,phase:'finish'};
 const e=frame.event;
 if(frame.kind==='impact')return {...state,highlight:e.to,phase:'impact'};
 const update=(id,changes)=>({...state.units,[id]:{...state.units[id],...changes}});
 let next={...state,highlight:null,phase:e.type};
 switch(e.type){
  case 'duel':return {...next,...(e.actions!==undefined?{modern:true,duelActions:e.actions}:{}),duel:[e.attacker,e.defender],attackPair:[e.attacker,e.defender],lastAttack:null,combatStats:null,dice:null,...(e.actions!==undefined?{effectiveSP:null}:{}),highlight:e.attacker};
  case 'form-break':{
   const old=state.combatStats?.[e.unit],base=old?baseAttack({...state.units[e.unit],form:1},old.count):0;
   return {...next,combatStats:old?{...state.combatStats,[e.unit]:{...old,base,atk:base+old.bonus+(state.units[e.unit].fumble??0)}}:state.combatStats,units:update(e.unit,{form:1,lostForms:e.lostForms.slice()}),highlight:e.unit};
  }
  case 'form':return {...next,units:update(e.unit,{form:e.form}),highlight:e.unit};
  case 'conversion':{
   const dice=state.dice,faces=dice.faces.map(x=>x?.slice()??null);
   for(const j of e.indices)faces[dice.units.indexOf(e.target)][j]=e.to;
   const combatStats={...state.combatStats};
   const old=combatStats[e.target],i=dice.units.indexOf(e.target);
   if(old){const bonus=old.carry+ones(faces[i],dice.locked[i])*50;combatStats[e.target]={...old,bonus,atk:old.base+bonus+(state.units[e.target].fumble??0)};}
   return {...next,combatStats,dice:{...dice,faces},highlight:e.source};
  }
  case 'patch':if(e.awakened){const units=update(e.unit,{hp:e.hp,destroyed:false,zar:true,awakened:true,...(Array.isArray(e.inheritedPatches)?{inheritedPatches:e.inheritedPatches.slice()}:{}),form:1,lostForms:[],accel:0,rage:0,berserk:!!e.berserkStarted,inherited:e.inherited,inheritedSource:e.inheritedSource,zarSp:0,zarAttack:0,...(Number.isInteger(e.spAdded)?{inheritedMachineSP:e.spAdded}:{}),...(Number.isInteger(e.toSlot)?{slot:e.toSlot}:{})});if(Number.isInteger(e.fromSlot))units[e.trigger]={...units[e.trigger],slot:e.fromSlot};return {...next,units,highlight:e.unit};}return {...next,...(e.revived?{units:update(e.unit,{hp:e.hp,destroyed:false,...(e.zar?{zar:true,form:1,lostForms:e.lostForms?.slice()??[],...(Object.hasOwn(e,'inherited')?{inherited:e.inherited,inheritedSource:e.sacrificed?.[0]??null,zarSp:e.sp,zarAttack:e.attack,defeats:(state.units[e.unit].defeats??0)+1}:{})}: {})})}:e.berserkStarted?{units:update(e.unit,{berserk:true})}:{}),highlight:e.unit};
 case 'fumble-gain':{const old=state.combatStats?.[e.unit];return {...next,units:update(e.unit,{fumble:e.fumble}),combatStats:old?{...state.combatStats,[e.unit]:{...old,atk:old.atk+e.gain}}:state.combatStats,highlight:e.unit};}
 case 'rage-gain':
 case 'rage-spend':return {...next,units:update(e.unit,{rage:e.rage}),highlight:e.unit};
 case 'accel':return {...next,units:update(e.unit,{accel:e.accel}),highlight:e.unit};
 case 'ability':{
   const old=state.combatStats?.[e.unit],i=state.dice?.units.indexOf(e.unit);
   if(e.pilot==='arts'&&old&&i>=0){
    const bonus=old.bonus+ones(state.dice.faces[i],state.dice.locked[i])*50;
    return {...next,combatStats:{...state.combatStats,[e.unit]:{...old,bonus,atk:old.base+bonus+(state.units[e.unit].fumble??0)}},highlight:e.source};
   }
   return {...next,highlight:e.source};
  }
  case 'judge':return {...next,attackPair:e.winner===null?state.duel:[e.units[e.winner],e.units[1-e.winner]]};
  case 'sp-check':return {...next,...(state.modern?{effectiveSP:Object.fromEntries(e.units.map((id,i)=>[id,e.sp[i]]))}:{}),attackPair:[e.winner,e.units.find(id=>id!==e.winner)]};
  case 'attack':{
   const combatStats={...state.combatStats,[e.from]:{...state.combatStats?.[e.from],base:e.base,bonus:e.critical+(e.bull?50:0)+(e.added??0)+(e.patchAttack??0)+(e.rage??0)+(e.fumble??0),atk:e.base+e.critical+(e.bull?50:0)+(e.added??0)+(e.patchAttack??0)+(e.rage??0)+(e.fumble??0)},[e.to]:{...state.combatStats?.[e.to],df:e.df}};
   return {...next,combatStats,lastAttack:e,attackPair:[e.from,e.to],highlight:e.from};
  }
  case 'damage':return {...next,units:update(e.to,{hp:e.hp}),highlight:e.to};
  case 'destroy':return {...next,units:update(e.unit,{hp:0,destroyed:true,...(state.modern?{defeats:(state.units[e.unit].defeats??0)+1}:{})}),highlight:e.unit};
  case 'heal':return {...next,units:update(e.unit,{hp:e.hp}),highlight:e.source};
  case 'reversal':return {...next,attackPair:[e.winner,state.duel?.find(id=>id!==e.winner)],highlight:e.winner};
  default:return next;
 }
}
