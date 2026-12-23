// Local prototype / authoritative engine adapter. No network or chip grants here.
// Every choice is fixed before the shared selection window opens. Dice faces are
// generated only after the deadline, never by the rolling animation.
import {newBattle,declareStance,beginStanceDuel,beginUnifiedDuel,resolveSpeedReroll,setForm,stats,pilotIds,stanceAttackPreview,knightFormOwner,knightFormCard,drawTurn,chooseOpponent,attackOptions,chooseAttackTarget,chooseSubPilots,publicDeckCombat} from './deck-battle.mjs';
import {starterDeck,validateDeck,pilotName,activeSubCards} from './pilot-deck.mjs';
import {neighbours,selectRoll} from './core.mjs';
import {attackVisual,attackStyle} from './layout.mjs';
import {SELECTION_MS,CPU_SELECTION_MS,createRun,advanceRun} from './session.mjs';
const copyPlay=x=>JSON.parse(JSON.stringify(x));
const rollFaces=(n,rng)=>Array.from({length:n},()=>1+Math.floor(rng()*6));
const selectAuto=(p,form,rng)=>selectRoll(form?p.formCounts:p.counts,form?p.formBag:p.bag,null,rng);
const stances=p=>p.spUsed||!p.deck.main?['attack','defense']:['attack','defense','sp'];
function autoStance(p,rng){
 const bag=p.stanceBag?.length?[...p.stanceBag]:[...Array(10-(p.defenseCount??5)).fill('attack'),...Array(p.defenseCount??5).fill('defense')];
 if(!p.stanceBag?.length)for(let i=bag.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]];}
 return {value:bag.shift(),bag};
}
// CPU only: plan from public HP, declared stance, visible abilities and its own cards.
 // Keep the configured attack/defense bag unless spending the one-use SP creates
 // a credible new knockout opportunity. Never inspect hidden enemy choices.
export function cpuStance(b,id,enemy,automatic){
 const p=b.players[id],q=b.players[enemy];if(!p||!q||p.spUsed||!p.deck.main||p.stanceDeclared)return automatic;
 const normal=stanceAttackPreview(b,id,automatic),burst=stanceAttackPreview(b,id,'sp');
 const shield=q.stanceDeclared?(q.stance==='defense'?stats(b,enemy).df:0):stats(b,enemy).df;
 const threshold=q.hp+shield;
 const weighted=xs=>xs.reduce((sum,v,i)=>sum+(v>=threshold?p.counts[i]:0),0);
 const gain=weighted(burst)-weighted(normal);
 // Prefer preserving a useful pilot unless at least a third of the configured
 // roll distribution changes from nonlethal to lethal, or at low HP.
 if(gain>=3||(gain>0&&p.hp<=150))return 'sp';
 return automatic;
}
function cpuTarget(b,id){
 const left=neighbours(b.ring,id).left,others=b.ring.filter(x=>x!==id);
 const p=b.players[id],normal=Math.max(...stanceAttackPreview(b,id,'attack'));
 const burst=p.spUsed||!p.deck.main?normal:Math.max(...stanceAttackPreview(b,id,'sp'));
 // Reliable finishing opportunities first, then burst opportunities, then HP.
 const score=x=>{const q=b.players[x],effective=q.hp+stats(b,x).df;return [effective<=normal?0:effective<=burst?1:2,q.hp,-b.scores[x],x===left?0:1];};
 return others.sort((a,c)=>{const x=score(a),y=score(c);for(let i=0;i<x.length;i++)if(x[i]!==y[i])return x[i]-y[i];return 0;})[0];
}
// Use visible cards and current HP/stance only; never inspect hidden choices.
export function cpuStandby(b,id,enemy){
 const p=b.players[id],q=b.players[enemy],subs=p?.deck.subs??[];
 if(!q||subs.length<=2)return null;
 const low=p.hp<=150,finish=q.hp<=100,defense=p.stance==='defense';
 const score=c=>{switch(c.pilot){
 case 'inma':return 35+50*(p.pilotCounters[c.key]??0);
 case 'shield':return finish?105:40;
 case 'gil':return defense?90:15;
 case 'oath':return low?100:55;
 case 'kul-master':return low?15:65;
 case 'emperor':case 'emperor-master':return low?85:50;
 case 'arkin':case 'arkin-master':return low?85:55;
 case 'jake':return low?70:30;
 case 'bull':case 'bull-master':return 55;
 case 'fan':return 50;
 case 'arts':return 35;
 default:return 40;
 }};
 let best=null,bestScore=-Infinity;const current=activeSubCards(p.deck).map(c=>c.key);
 for(const a of subs)for(const c of subs){if(a.key===c.key)continue;
 let v=score(a)+score(c);
 if(a.pilot==='oath'&&c.pilot==='kul-master')v+=12;
 if(a.pilot==='shield'&&c.pilot==='kul-master'&&finish)v+=12;
 if(a.pilot==='kul-master'&&c.pilot!=='kul-master'&&low)v-=12;
 if(a.pilot==='shield'&&c.pilot==='shield'&&finish)v+=50;
 if(a.key===current[0]&&c.key===current[1])v+=0.5;
 if(v>bestScore){bestScore=v;best=[a.key,c.key];}
 }
 return best.every((k,i)=>k===current[i])?null:best;
}

// Prefer scoring a machine KO; otherwise disrupt a visible high-value name.
// No information about future rolls, hidden piles or submitted choices.
export function cpuAttackTarget(b,id,enemy,cards){
 const p=b.players[id],q=b.players[enemy];
 if(!p||!q||p.hp<=150||q.hp<=100||!q.deck.subs.length)return 'machine';
 const damage=Math.max(...stanceAttackPreview(b,id,'attack'));
 if(damage>=q.hp+stats(b,enemy).df)return 'machine';
 if(!p.spUsed&&p.deck.main&&Math.max(...stanceAttackPreview(b,id,'sp'))>=q.hp+stats(b,enemy).df)return 'machine';
 const visible=[...(q.deck.main?[q.deck.main]:[]),...q.deck.subs];
 let best='machine',bestValue=0;
 const danger=c=>{switch(c.pilot){
 case 'inma':return 25+50*(q.pilotCounters[c.key]??0);
 case 'shield':return 60;
 case 'gil':return 40;
 case 'oath':return 65;
 case 'emperor':case 'emperor-master':return 55;
 case 'kul-master':return 45;
 case 'bull-master':return q.machine==='騎'?85:35;
 case 'arkin':case 'arkin-master':return 55;
 default:return 30;
 }};
 const threshold=b.ring.length===2?175:220;
 for(const sub of activeSubCards(q.deck)){
  const name=pilotName(cards,sub.pilot),matches=visible.filter(c=>pilotName(cards,c.pilot)===name);
  const main=matches.some(c=>c.key==='main');
  const value=matches.reduce((sum,c)=>sum+danger(c),0)+(main?100:0);
  if(value>=threshold&&value>bestValue){bestValue=value;best=sub.key;}
 }
 return best;
}

function optionTable(g,kind){
 const b=g.battle;
 if(kind==='speed-reroll'){const {a,b:enemy,eligible}=b.pending;return {[eligible]:{reroll:['keep',a,enemy]}};}
 if(kind==='form'||kind==='form-turn')return {[b.turn]:{form:[1,2,3]}};
 if(kind==='form-target')return {[g.target]:{form:[1,2,3]}};
 if(kind==='attack-target')return {[b.turn]:{attack:attackOptions(b).map(c=>c.kind==='machine'?'machine':c.key)}};
 if(kind==='standby-turn'||kind==='standby-target'){const id=kind==='standby-turn'?b.turn:g.target;return {[id]:{subs:b.players[id].deck.subs.map(c=>c.key)}};}
 if(kind==='target')return {[b.turn]:{target:b.ring.filter(x=>x!==b.turn)}};
 if(kind==='stance-turn')return {[b.turn]:{stance:stances(b.players[b.turn])}};
 if(kind==='stance-target')return {[g.target]:{stance:stances(b.players[g.target])}};
 return Object.fromEntries([b.turn,g.target].map(id=>[id,{dice:[1,2,3]}]));
}
// Presentation timing only. Selection duration and combat rules are unchanged.
export const FORM_ABILITY_MS=1000;
// Saved legacy windows have no abilityMs and retain their original 1s deadline.
export function transformationStage(w,now){return w?.kind==='transform'?(w.transformation.abilityMs>0&&now<w.deadline-FORM_SHOWCASE_MS?'ability':'form'):null;}
export const FORM_SHOWCASE_MS=1000, TARGET_SHOWCASE_MS=1000, STANCE_SHOWCASE_MS=1500, DRAW_SHOWCASE_MS=2000, DRAW_DISCARD_MS=3200, LOCK_ON_MS=3500, STANDBY_MS=8000;
export const SP_SHOWCASE_MS=4000, SP_CONVERT_AT_MS=2500;
export const stanceShowcaseMs=stance=>stance==='sp'?SP_SHOWCASE_MS:STANCE_SHOWCASE_MS;
export const RESULT_ROLL_MS=600, RESULT_NORMAL_MS=2000, RESULT_IMPACT_MS=1500;
export const PILOT_REMOVE_MS=3200, PILOT_STRIKE_HOLD_MS=1200;
export const KO_SHOW_MS=2100, RESPAWN_SHOW_MS=1100;
export function knockedOutIds(events){return [...new Set(events.flatMap(e=>e.kind==='ko'?[e.victim]:e.kind==='double-ko'?e.ids:[]))];}
export function resultTail(events,players){const ids=knockedOutIds(events);return {koMs:ids.length?KO_SHOW_MS:0,respawnMs:ids.some(id=>players[id]?.hp>0)?RESPAWN_SHOW_MS:0};}
export const RAW_DICE_MS=700, PILOT_EFFECT_MS=2000, CPU_DUEL_SELECTION_MS=1000;
export const HIT_ROLL_MS=240,HIT_READ_MS=2000,HIT_INTRO_MS=1500;
export function normalFrameMs(frame,effectMs=PILOT_EFFECT_MS){return frame?.extra?.kind==='extra-roll'?HIT_INTRO_MS+HIT_ROLL_MS+HIT_READ_MS:effectMs;}
const LEGACY_PILOT_EFFECT_MS=1000;
// Presentation only: replay the already-resolved event stream, never reroll or recalculate combat.
export function presentationEffects(events){const seen=new Set();return events.filter(e=>{if(e.kind==='pilot-conversion')return true;if(e.kind!=='pilot-activation')return false;const key=JSON.stringify([e.owner,e.user,e.pilot,e.cardKey??null]);if(seen.has(key))return false;seen.add(key);return true;});}
// Keep HP events with the actual activation that immediately precedes them. Attack damage is separate.
export function effectPlan(events){const normal=[],post=[],impact=[];let afterAttack=false,current=null;for(const e of events){if(e.kind==='attack-result'||e.kind==='pilot-attack'){afterAttack=true;current=null;continue;}const frames=afterAttack?post:normal;if(e.kind==='extra-roll'||e.kind==='extra-miss'){frames.push({extra:e,changes:[]});current=null;}else if(e.kind==='pilot-conversion'||e.kind==='pilot-activation'){const frame={call:e,changes:[]};frames.push(frame);current=e.kind==='pilot-activation'&&!e.preventedSelfDamage?frame:null;}else if(e.kind==='damage'||e.kind==='heal'){if(afterAttack&&['attack','df-rebound'].includes(e.reason)){impact.push(e);current=null;}else if(current){current.changes.push(e);}else{frames.push({call:null,changes:[e]});current=null;}}else if(e.kind!=='normal-roll'){current=null;}}return {normal,post,impact};}
export function normalPresentationMs(events,effectMs=PILOT_EFFECT_MS){const frames=effectPlan(events).normal;return RESULT_NORMAL_MS+(frames.length?RAW_DICE_MS+frames.reduce((sum,f)=>sum+normalFrameMs(f,effectMs),0):0);}
export function postPresentationMs(events,effectMs=PILOT_EFFECT_MS){return effectPlan(events).post.length*effectMs;}
export function applyPresentationBoard(before,frames,changes=[]){const players=Object.fromEntries(Object.entries(before.players).map(([id,p])=>[id,{...p}]));for(const frame of [...frames,{changes}]){const c=frame.call;if(c?.countAfter!==undefined&&players[c.owner]){const p=players[c.owner];p.pilotCounters={...p.pilotCounters,[c.cardKey]:c.countAfter};}for(const e of frame.changes??[]){const p=players[e.id];if(p)p.hp=Math.min(p.maxHp,Math.max(0,p.hp+(e.kind==='heal'?e.amount:-e.amount)));}}return {...before,players};}
function legacyDicePresentation(events,w,now){const roll=events.find(e=>e.kind==='normal-roll');const effects=presentationEffects(events);if(!roll||!w?.effectSequence||!effects.length)return {key:'verdict',roll,calls:w?.effectSequence?[]:effects,changed:null};const elapsed=w.normalMs+(w.impactMs??RESULT_IMPACT_MS)+(w.koMs??0)+(w.respawnMs??0)-(w.deadline-now);const index=Math.floor((elapsed-RAW_DICE_MS)/LEGACY_PILOT_EFFECT_MS);if(index>=effects.length)return {key:'verdict',roll,calls:[],changed:null};const a=[...(roll.rawTurn??roll.turnFaces)],b=[...(roll.rawTarget??roll.targetFaces)];for(const e of effects.slice(0,Math.max(0,index+1)))if(e.kind==='pilot-conversion'){const faces=e.id===roll.turn?a:b;for(const i of e.indices)faces[i]=e.to;}const call=effects[index];return {key:index<0?'raw':'effect-'+index,roll:{...roll,turnFaces:a,targetFaces:b,winner:null},calls:call?[call]:[],changed:call?.kind==='pilot-conversion'?call:null};}
export function dicePresentation(events,w,now,stage='normal'){if(w?.effectSequence!==2)return legacyDicePresentation(events,w,now);const roll=events.find(e=>e.kind==='normal-roll'),plan=effectPlan(events),left=w.deadline-now-(w.koMs??0)-(w.respawnMs??0),postMs=w.postMs??0,effectMs=w.pilotEffectMs??LEGACY_PILOT_EFFECT_MS;let key='verdict',frame=null,frames=[],frameElapsed=0;if(stage==='post'){const i=Math.max(0,Math.min(plan.post.length-1,Math.floor((postMs-left)/effectMs)));frame=plan.post[i];frames=[...plan.normal,{changes:plan.impact},...plan.post.slice(0,i+1)];key='post-'+i;frameElapsed=Math.max(0,postMs-left-i*effectMs);}else if(stage==='impact'){frames=[...plan.normal,{changes:plan.impact}];key='impact';}else if(stage==='normal'){let elapsed=w.normalMs+(w.impactMs??RESULT_IMPACT_MS)+postMs-left-RAW_DICE_MS,i=elapsed<0?-1:0;while(i>=0&&i<plan.normal.length&&elapsed>=normalFrameMs(plan.normal[i],effectMs)){elapsed-=normalFrameMs(plan.normal[i],effectMs);i++;}frames=plan.normal.slice(0,Math.max(0,i+1));if(plan.normal.length&&i<plan.normal.length){key=i<0?'raw':'effect-'+i;frame=plan.normal[i];frameElapsed=Math.max(0,elapsed);}}const showcase=!!(w.pilotShowcase&&frame?.call&&frameElapsed<effectMs-1000);if(showcase)frames=frames.slice(0,-1);const a=[...(roll?.rawTurn??roll?.turnFaces??[])],b=[...(roll?.rawTarget??roll?.targetFaces??[])];let extra=null;for(const f of frames){if(f.extra?.kind==='extra-roll'){extra={...f.extra,shown:[...f.extra.raw]};continue;}const c=f.call;if(c?.kind==='pilot-conversion'){const faces=extra?(c.id===extra.id?extra.shown:null):c.id===roll.turn?a:b;if(faces)for(const j of c.indices)faces[j]=c.to;}}const failed=events.some(e=>e.kind==='extra-miss');const extraIntro=stage==='normal'&&frame?.extra?.kind==='extra-roll'&&frameElapsed<HIT_INTRO_MS;const extraCount=frames.filter(f=>f.extra?.kind==='extra-roll').length;const firstHitIntro=extraIntro&&extraCount===1;const extraVisible=extra&&!extraIntro&&(stage==='normal'&&(key.startsWith('effect-')||key==='verdict')||stage==='impact'&&failed);const displayed=extraVisible?{...roll,turnFaces:extra.id===roll.turn?extra.shown:[],targetFaces:extra.id===roll.target?extra.shown:[],winner:null}:key==='raw'||key.startsWith('effect-')?{...roll,turnFaces:a,targetFaces:b,winner:null}:roll;const extraRolling=!!(extraVisible&&frame?.extra?.kind==='extra-roll'&&frameElapsed>=HIT_INTRO_MS&&frameElapsed<HIT_INTRO_MS+HIT_ROLL_MS);return {key:extraIntro?key+'-intro':extraRolling?key+'-rolling':showcase?key+'-card':key,showcase,frameElapsed,effectMs,roll:firstHitIntro?roll:extraIntro?{...roll,turnFaces:[],targetFaces:[],winner:null}:displayed,extraIntro,firstHitIntro,extra:extraVisible?extra:null,extraRolling,extraMarker:frame?.extra??null,calls:frame?.call?[frame.call]:[],changed:!showcase&&frame?.call?.kind==='pilot-conversion'?frame.call:null,frames,changes:showcase?[]:stage==='impact'?plan.impact:frame?.changes??[],hasEffects:plan.normal.length>0};}
export function resultDuration(events,impactMs=RESULT_IMPACT_MS,{koMs=0,respawnMs=0}={}){
 return RESULT_ROLL_MS+normalPresentationMs(events)+impactMs+postPresentationMs(events)+koMs+respawnMs;
}
export function resultStage(events,deadline,now,impactMs=RESULT_IMPACT_MS,normalMs=RESULT_NORMAL_MS,{koMs=0,respawnMs=0,postMs=0}={}){
 const left=deadline-now;
 if(respawnMs&&left<=respawnMs)return 'respawn';
 if(koMs&&left<=koMs+respawnMs)return 'ko';
 const remaining=left-koMs-respawnMs-postMs;
 if(postMs&&remaining<=0)return 'post';
 if(remaining<=impactMs)return 'impact';
 if(remaining<=impactMs+normalMs)return 'normal';
 return 'rolling';
}
function publicBoard(b){
 const board=publicDeckCombat(b);
 return {...board,round:b.round,winner:b.winner,players:Object.fromEntries(b.ring.map(id=>{const p=b.players[id];return [id,{...board.players[id],pilot:p.deck.main?.pilot??null,cpu:p.cpu,abilities:pilotIds(b,id)}];}))};
}
function openWindow(g,kind,now,rng){
 const b=g.battle,options=optionTable(g,kind),fixed={},updates={},inputs={};
 for(const [id,fields] of Object.entries(options)){
  const p=b.players[id];if(!p.cpu)continue;
  fixed[id]={};updates[id]={};
  for(const field of Object.keys(fields)){
   if(field==='dice'||field==='form'){const r=selectAuto(p,field==='form',rng);fixed[id][field]=r.value;updates[id][field==='form'?'formBag':'bag']=r.bag;}
   else if(field==='reroll'){const f=b.pending.faces,other=b.pending.a===id?b.pending.b:b.pending.a;fixed[id][field]=g.cpuDifficulty==='NORMAL'?'keep':f[id].includes(6)?id:!f[other].includes(6)&&f[other].includes(1)?other:'keep';}
   else if(field==='target'){fixed[id][field]=g.guideDemoTarget??(g.cpuDifficulty==='NORMAL'?neighbours(b.ring,id).left:cpuTarget(b,id));delete g.guideDemoTarget;}
   else if(field==='stance'){const r=autoStance(p,rng),enemy=kind==='stance-turn'?g.target:b.turn;const selected=g.cpuDifficulty==='NORMAL'?r.value:cpuStance(b,id,enemy,r.value);fixed[id][field]=selected;updates[id].stanceBag=selected==='sp'?[...p.stanceBag]:r.bag;}
   else if(field==='attack')fixed[id][field]=g.practice||g.cpuDifficulty==='NORMAL'?'machine':cpuAttackTarget(b,id,g.target,g.cards);
   else if(field==='subs')fixed[id][field]=g.practice||g.cpuDifficulty==='NORMAL'||g.cpuDifficulty==='HARD'?null:cpuStandby(b,id,kind==='standby-turn'?g.target:b.turn);
   else fixed[id][field]=false;
  }
 }
 const human=Object.keys(options).some(id=>!b.players[id].cpu),attentionMs=human&&!g.instantChoices?3000:0;
 // Only automatic choices are shortened. A CPU choosing an attack target has no human decision to await.
 const cpuMs=CPU_DUEL_SELECTION_MS;
 g.window={id:++g.sequence,kind,options,fixed,updates,inputs,openedAt:now,attentionMs,deadline:now+attentionMs+(human?((kind.startsWith('standby-')?STANDBY_MS:SELECTION_MS)+(g.instantChoices?3000:0)):cpuMs)};
}
function openShowcase(g,kind,now,duration,showcase){
 g.window={id:++g.sequence,kind,openedAt:now,deadline:now+duration,showcase,options:{},fixed:{},updates:{},inputs:{}};
}
function openTarget(g,now,rng){
 if(g.battle.ring.length===2)afterOpponent(g,neighbours(g.battle.ring,g.battle.turn).left,now,rng);else openWindow(g,'target',now,rng);
}
function afterOpponent(g,id,now,rng){
 g.target=id;const before=g.battle.events.length;g.battle=chooseOpponent(g.battle,g.cards,id);
 const draw=g.battle.events.slice(before).find(e=>e.kind==='pilot-draw');
 if(draw)openShowcase(g,'draw-target',now,draw.discarded?DRAW_DISCARD_MS:DRAW_SHOWCASE_MS,{...draw,duration:draw.discarded?DRAW_DISCARD_MS:DRAW_SHOWCASE_MS});else openAttackTarget(g,now,rng);
}
function openAttackTarget(g,now,rng){
 if(attackOptions(g.battle).length===1)commitAttack(g,'machine',now,rng);else openWindow(g,'attack-target',now,rng);
}
function commitAttack(g,key,now,rng){
 g.battle=chooseAttackTarget(g.battle,key==='machine'?{kind:'machine'}:{kind:'pilot',key});
 if(key==='machine')openShowcase(g,'target-showcase',now,TARGET_SHOWCASE_MS,{id:g.target,side:'target'});
 else openShowcase(g,'lock-on',now,LOCK_ON_MS,{id:g.battle.turn,target:g.target,...g.battle.attackTarget});
}
function openTurn(g,now,rng){
 if(g.battle.winner){g.window=null;return;}
 g.target=null;g.battle=drawTurn(g.battle,g.cards);const draw=g.battle.events.find(e=>e.kind==='pilot-draw');
 if(draw)openShowcase(g,'draw-turn',now,draw.discarded?DRAW_DISCARD_MS:DRAW_SHOWCASE_MS,{...draw,duration:draw.discarded?DRAW_DISCARD_MS:DRAW_SHOWCASE_MS});else openTarget(g,now,rng);
}
// No choice is needed with at most two cards, but vacancies are filled only here.
function standbyNeedsChoice(g,id){const deck=g.battle.players[id].deck;if(deck.subs.length>2)return true;if(Array.isArray(deck.activeSubKeys))g.battle=chooseSubPilots(g.battle,id,null);return false;}
function openStandbyTarget(g,now,rng){if(standbyNeedsChoice(g,g.target))openWindow(g,'standby-target',now,rng);else openCombatForms(g,now,rng);}
function openStandby(g,now,rng){if(standbyNeedsChoice(g,g.battle.turn))openWindow(g,'standby-turn',now,rng);else openStandbyTarget(g,now,rng);}
function canForm(g,id){return knightFormOwner(g.battle,id)!==null;}
function openDefenderForm(g,now,rng){
 if(canForm(g,g.target))openWindow(g,'form-target',now,rng);else openWindow(g,'duel',now,rng);
}
function openCombatForms(g,now,rng){
 if(canForm(g,g.battle.turn))openWindow(g,'form-turn',now,rng);else openDefenderForm(g,now,rng);
}
function afterForm(g,side,now,rng){
 if(side==='turn')openDefenderForm(g,now,rng);
 else if(side==='target')openWindow(g,'duel',now,rng);
 else throw Error('invalid_form_side');
}
export const ENTRY_STEP_MS=300, ENTRY_DROP_MS=350, ENTRY_HOLD_MS=1800;
export function openingDuration(size){return (size-1)*ENTRY_STEP_MS+ENTRY_DROP_MS+ENTRY_HOLD_MS;}
export function createMatch(entries,cards,now,rng=Math.random,{opening=false,practice=false,speedReroll=false,instantChoices=false,cpuDifficulty=null,unifiedCombat=false,guideDemo=false}={}){
 const g={battle:newBattle(entries,cards,rng),cards:copyPlay(cards),sequence:0,window:null,practice,speedReroll,instantChoices,cpuDifficulty};
 if(unifiedCombat===true){g.unifiedCombat=true;g.battle.unifiedCombat=true;g.speedReroll=false;}
 if(guideDemo&&practice&&unifiedCombat){const bots=g.battle.ring.filter(id=>g.battle.players[id].cpu);if(bots.length===2){g.battle.turn=bots[0];g.guideDemoTarget=bots[1];}}
 if(opening)openShowcase(g,'opening',now,openingDuration(g.battle.ring.length),{order:[...g.battle.ring]});else openTurn(g,now,rng);
 return g;
}
export function choose(g,id,windowId,field,value,now){
 const w=g.window,p=g.battle.players[id],options=w?.options[id]?.[field];
 const valid=field==='attack'?options?.includes(value)&&attackOptions(g.battle).some(c=>(c.kind==='machine'?'machine':c.key)===value):field==='subs'?value===null||(Array.isArray(value)&&value.length===2&&new Set(value).size===2&&value.every(k=>options?.includes(k))):options?.includes(value);
 if(!w||w.id!==windowId||!p||p.cpu||!options||now<w.openedAt+(w.attentionMs??0)||now>=w.deadline||!valid||Object.hasOwn(w.inputs[id]??{},field))throw Error('invalid_selection');
 w.inputs[id]={...w.inputs[id],[field]:copyPlay(value)};
 if(Object.entries(w.options).every(([actor,fields])=>g.battle.players[actor].cpu||Object.keys(fields).every(k=>Object.hasOwn(w.inputs[actor]??{},k))))w.deadline=now;
}
function choice(g,id,field,rng){
 const w=g.window,p=g.battle.players[id];
 if(Object.hasOwn(w.fixed[id]??{},field)){
  if(field==='dice')p.bag=[...w.updates[id].bag];
  if(field==='form')p.formBag=[...w.updates[id].formBag];
  if(field==='stance')p.stanceBag=[...w.updates[id].stanceBag];
  return w.fixed[id][field];
 }
 if(Object.hasOwn(w.inputs[id]??{},field))return w.inputs[id][field];
 if(field==='reroll')return 'keep';
 if(field==='target')return neighbours(g.battle.ring,id).left;
 if(field==='attack')return 'machine';
 if(field==='subs')return null;
 if(field==='stance'){const r=autoStance(p,rng);p.stanceBag=r.bag;return r.value;}
 const r=selectAuto(p,field==='form',rng);
 if(field==='form')p.formBag=r.bag;else p.bag=r.bag;
 return r.value;
}
export function tickMatch(g,now,rng=Math.random){
 if(!g.window||now<g.window.deadline)return false;
 const kind=g.window.kind,b=g.battle;
 if(kind==='speed-reroll'){const actor=b.pending.eligible,selection=choice(g,actor,'reroll',rng),before=publicBoard(b);g.battle=resolveSpeedReroll(b,actor,selection,selection==='keep'?null:rollFaces(b.pending.faces[selection].length,rng),g.cards);return openRollResult(g,before,now,selection==='keep');}
 if(kind==='opening'){openTurn(g,now,rng);return true;}
 if(kind==='draw-turn'){openTarget(g,now,rng);return true;}
 if(kind==='draw-target'){openAttackTarget(g,now,rng);return true;}
 if(kind==='attack-target'){const key=choice(g,b.turn,'attack',rng);commitAttack(g,attackOptions(b).some(c=>(c.kind==='machine'?'machine':c.key)===key)?key:'machine',now,rng);return true;}
 if(kind==='lock-on'){if(g.unifiedCombat)openStandby(g,now,rng);else openWindow(g,'stance-turn',now,rng);return true;}
 if(kind==='standby-turn'||kind==='standby-target'){const id=kind==='standby-turn'?b.turn:g.target;g.battle=chooseSubPilots(b,id,choice(g,id,'subs',rng));if(kind==='standby-turn')openStandbyTarget(g,now,rng);else openCombatForms(g,now,rng);return true;}
 if(['form','form-turn','form-target'].includes(kind)){
  const side=kind==='form-turn'?'turn':kind==='form-target'?'target':'legacy',id=side==='target'?g.target:b.turn;
  const from=b.players[id].form,to=choice(g,id,'form',rng);
  g.battle=setForm(b,to,id);
  if(from===to)afterForm(g,side,now,rng);
  else {const card=knightFormCard(b,id),abilityMs=card?FORM_ABILITY_MS:0;g.window={id:++g.sequence,kind:'transform',openedAt:now,deadline:now+abilityMs+FORM_SHOWCASE_MS,transformation:{id,from,to,...(card?{owner:card.owner,cardKey:card.cardKey,abilityMs}: {})},formSide:side,options:{},fixed:{},updates:{},inputs:{}};}
  return true;
 }
 if(kind==='transform'){afterForm(g,g.window.formSide??'legacy',now,rng);return true;}
 if(kind==='target'){afterOpponent(g,choice(g,b.turn,'target',rng),now,rng);return true;}
 if(kind==='target-showcase'){if(g.unifiedCombat)openStandby(g,now,rng);else openWindow(g,'stance-turn',now,rng);return true;}
 if(kind==='stance-showcase'){if(g.window.showcase.side==='turn')openWindow(g,'stance-target',now,rng);else openStandby(g,now,rng);return true;}
 if(kind==='stance-turn'){
  // Retain compatibility with already saved combined selection windows.
  const stance=choice(g,b.turn,'stance',rng);
  g.battle=declareStance(b,b.turn,stance);openShowcase(g,'stance-showcase',now,stanceShowcaseMs(stance),{id:b.turn,stance,side:'turn'});return true;
 }
 if(kind==='stance-target'){
  const stance=choice(g,g.target,'stance',rng);g.battle=declareStance(b,g.target,stance);openShowcase(g,'stance-showcase',now,stanceShowcaseMs(stance),{id:g.target,stance,side:'target'});return true;
 }
 const target=g.target,a=choice(g,b.turn,'dice',rng),d=choice(g,target,'dice',rng);
 return resolveRoll(g,target,a,d,now,rng);
}
function resolveRoll(g,target,a,d,now,rng){
 const before=publicBoard(g.battle);
 const af=rollFaces(a,rng),df=rollFaces(d,rng);
 g.battle=g.unifiedCombat?beginUnifiedDuel(g.battle,target,af,df,g.cards,n=>rollFaces(n,rng)):beginStanceDuel(g.battle,target,af,df,g.cards,{speedReroll:g.speedReroll});
 return openRollResult(g,before,now);
}
function openRollResult(g,before,now,skipRolling=false){
 // Give confirmed rolls/damage a separate display interval before the next choice.
 const pilotHit=g.battle.events.find(e=>e.kind==='pilot-attack');const style=pilotHit?attackStyle(before.players[pilotHit.id].machine,before.players[pilotHit.id].form,pilotHit.diceCount):null;
 const impactMs=g.battle.phase==='speed-reroll'?0:((style?.endsWith('-heavy')||attackVisual(g.battle.events,before)?.heavy)?2300:RESULT_IMPACT_MS)+(pilotHit?PILOT_REMOVE_MS+PILOT_STRIKE_HOLD_MS:0);
 const tail=resultTail(g.battle.events,g.battle.players);
 g.window={id:++g.sequence,kind:'result',openedAt:now,deadline:now+resultDuration(g.battle.events,impactMs,tail)-(skipRolling?RESULT_ROLL_MS:0),before,impactMs,...(pilotHit?{pilotRemoveMs:PILOT_REMOVE_MS}:{}),normalMs:normalPresentationMs(g.battle.events),postMs:postPresentationMs(g.battle.events),pilotEffectMs:PILOT_EFFECT_MS,pilotShowcase:true,effectSequence:2,...tail,options:{},fixed:{},updates:{},inputs:{}};
 return true;
}
function advanceCore(g,now,rng){
 if(g.window?.kind==='result'){
  if(now<g.window.deadline)return false;
  if(g.battle.phase==='speed-reroll'){openWindow(g,'speed-reroll',now,rng);return true;}
  const reroll=g.battle.events.find(e=>e.kind==='reroll');
  if(reroll){g.target=reroll.target;openStandby(g,now,rng);return true;}
  if(g.battle.winner)g.window=null;
  else openTurn(g,now,rng);
  return true;
 }
 return tickMatch(g,now,rng);
}
// A social notice is an authoritative phase, never an interruption to a live
// selection or a combat animation. The next choice keeps its full duration.
export const SOCIAL_SHOW_MS=2200,SOCIAL_COOLDOWN_MS=5000;
export function advanceMatch(g,now,rng=Math.random){
 if(g.window?.kind==='social-notice'){
  if(now<g.window.deadline)return false;
  const next=g.noticeResume;delete g.noticeResume;
  if(next){const duration=next.deadline-next.openedAt;next.id=++g.sequence;next.openedAt=now;next.deadline=now+duration;}
  g.window=next??null;return true;
 }
 if(!advanceCore(g,now,rng))return false;
 const social=g.social,next=g.window;
 // Do not cover target/stance/transform/result animations. Only insert at
 // the boundary immediately before the next actual selection (or final screen).
 if(social?.pending?.length&&now>=(social.until??0)&&(!next||Object.keys(next.options).length)){
  const event={...social.pending.shift(),at:now};
  social.events=[...social.events,event].slice(-12);social.until=now+SOCIAL_COOLDOWN_MS;
  g.noticeResume=next;openShowcase(g,'social-notice',now,SOCIAL_SHOW_MS,event);
 }
 return true;
}
export function publicMatch(g,id){
 const b=g.battle,w=g.window;
 return {...publicBoard(b),...(g.cpuDifficulty?{cpuDifficulty:g.cpuDifficulty}:{}),...(b.phase==='speed-reroll'?{speedReroll:{eligible:b.pending.eligible,faces:copyPlay(b.pending.faces)}}:{}),events:copyPlay(b.events),window:w?{id:w.id,kind:w.kind,deadline:w.deadline,selectAt:w.openedAt+(w.attentionMs??0),target:g.target??null,options:copyPlay(id==null||b.players[id]?.cpu?{}:w.kind==='attack-target'&&w.options[id]?.attack?{attack:w.options[id].attack.filter(key=>attackOptions(b).some(c=>(c.kind==='machine'?'machine':c.key)===key))}:w.options[id]??{}),submitted:copyPlay(id==null?{}:w.inputs[id]??{}),...(w.kind==='result'&&w.before?{before:copyPlay(w.before),impactMs:w.impactMs??RESULT_IMPACT_MS,...(w.pilotRemoveMs?{pilotRemoveMs:w.pilotRemoveMs}:{}),normalMs:w.normalMs??900,...(w.effectSequence?{effectSequence:w.effectSequence}:{}),...(w.pilotEffectMs?{pilotEffectMs:w.pilotEffectMs}:{}),...(w.pilotShowcase?{pilotShowcase:true}:{}),...(w.postMs?{postMs:w.postMs}:{}),...(w.koMs?{koMs:w.koMs}:{}),...(w.respawnMs?{respawnMs:w.respawnMs}:{})}:{}),...(w.kind==='transform'?{transformation:copyPlay(w.transformation)}:{}),...(w.showcase?{showcase:copyPlay(w.showcase)}:{})}:null};
}
export function createCpuRun(){return createRun();}
export function nextCpuRun(run,won){return won?advanceRun(run,true):createRun();}
// CPUs use legal personal decks, not the same starter list every match.
// Build from public card data only; never inspect a human's hidden pile.
export function cpuDeck(cards,rng=Math.random){
 const ids=[],counts=new Map(),unlocked=cards.pilots.filter(p=>p.chipPrice>0).map(p=>p.id);
 while(ids.length<12){
  const available=cards.pilots.filter(p=>(counts.get(p.name)??0)<2);
  const card=available[Math.floor(rng()*available.length)];
  ids.push(card.id);counts.set(card.name,(counts.get(card.name)??0)+1);
 }
 return validateDeck(cards,ids,unlocked);
}
export function cpuEntries(size,player,cards,rng=Math.random,{practice=false}={}){
 if(!Number.isInteger(size)||size<2||size>6)throw Error('invalid_size');
 const pick=xs=>xs[Math.floor(rng()*xs.length)];
 return [{...player,cpu:false},...Array.from({length:size-1},(_,i)=>({id:'cpu'+(i+1),cpu:true,machine:pick(cards.machines).name,pilot:pick(cards.pilots).id,deck:practice?starterDeck(cards):cpuDeck(cards,rng),unlocked:cards.pilots.filter(p=>p.chipPrice>0).map(p=>p.id),defenseCount:pick([2,5,8]),counts:pick([[3,3,3],[5,2,2],[2,5,2],[2,2,5]])}))];
}

// Owner candidate: fixed debut stages followed by random CPU opponents.
// Deck restrictions are CPU-only; human deck validation remains unchanged.
export function cpuStageInfo(stage){
 if(!Number.isSafeInteger(stage)||stage<1)throw Error('invalid_stage');
 const phase=(stage-1)%20+1;
 return {stage,phase,boss:phase>=7&&phase<=11,random:phase>=12};
}
const featured={4:'arkin',5:'bull',6:'emperor',7:'inma',8:'kul-master',9:'arkin-master',10:'bull-master',11:'emperor-master'};
const crewA=new Set(['arkin','arkin-master','ray','arts','jake']),crewB=new Set(['emperor','emperor-master','cannon','sword','shield']);
const machineFor={arkin:'王','arkin-master':'王',ray:'士',arts:'士',jake:'士',emperor:'帝','emperor-master':'帝',cannon:'衛',sword:'衛',shield:'衛',bull:'騎','bull-master':'騎',inma:'騎','kul-master':'騎',oath:'博',fan:'将',gil:'官'};
const debut={arkin:4,bull:5,emperor:6,inma:7,'kul-master':8,'arkin-master':9,'bull-master':10,'emperor-master':11};
const gradeNormal=p=>p.grade==='normal';
function stagePool(cards,phase){return cards.pilots.filter(p=>(debut[p.id]??1)<=phase);}
export function stageCpuDeck(cards,main,stage,rng=Math.random){
 const {phase,random}=cpuStageInfo(stage),pilot=cards.pilots.find(p=>p.id===main);if(!pilot)throw Error('unknown_pilot');
 const pool=(random?cards.pilots:stagePool(cards,phase)).filter(p=>
  (!gradeNormal(pilot)||gradeNormal(p))&&(!crewA.has(main)||!crewB.has(p.id))&&(!crewB.has(main)||!crewA.has(p.id))&&
  (random||gradeNormal(p)||p.id===main));
 const ids=[],counts=new Map();
 while(ids.length<12){const eligible=pool.filter(p=>(counts.get(p.name)??0)<2);if(!eligible.length)throw Error('cpu_deck_pool');const p=eligible[Math.floor(rng()*eligible.length)];ids.push(p.id);counts.set(p.name,(counts.get(p.name)??0)+1);}
 return validateDeck(cards,ids,cards.pilots.filter(p=>p.chipPrice>0).map(p=>p.id));
}
export function stagedCpuEntries(player,cards,stage,rng=Math.random){
 const {phase,random}=cpuStageInfo(stage),pick=xs=>xs[Math.floor(rng()*xs.length)],boss=featured[phase];
 const ordinary=(random?cards.pilots:stagePool(cards,phase).filter(gradeNormal)).filter(p=>p.id!==boss);
 const first=boss??pick(ordinary).id,second=pick(ordinary.filter(p=>p.id!==first)).id;
 return [{...player,cpu:false},...[first,second].map((pilot,i)=>stageCpuEntry(cards,pilot,stage,rng,'cpu'+(i+1)))];
}

// Shared CPU construction for the streak and the fixed beginner guide.
// The guide uses the opening-stage pool and the identical faction deck builder.
function stageCpuEntry(cards,pilot,stage,rng,id){
 const {random}=cpuStageInfo(stage),pick=xs=>xs[Math.floor(rng()*xs.length)];
 return {id,cpu:true,machine:random?pick(cards.machines).name:machineFor[pilot],pilot,deck:stageCpuDeck(cards,pilot,stage,rng),unlocked:cards.pilots.filter(p=>p.chipPrice>0).map(p=>p.id),defenseCount:pick([2,5,8]),counts:pick([[3,3,3],[5,2,2],[2,5,2],[2,2,5]])};
}
export function guideCpuEntries(player,cards,rng=Math.random){
 return [{...player,cpu:false},...['ray','jake'].map((pilot,i)=>stageCpuEntry(cards,pilot,1,rng,'cpu'+(i+1)))];
}
