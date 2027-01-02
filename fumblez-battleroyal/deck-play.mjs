// Local prototype / authoritative engine adapter. No network or chip grants here.
// Every choice is fixed before the shared selection window opens. Dice faces are
// generated only after the deadline, never by the rolling animation.
import {activeRing,newBattle,beginDuel,canUseSp,declareStance,beginStanceDuel,resolveSpeedReroll,setForm,stats,pilotIds,stanceAttackPreview,knightFormOwner,knightFormCard,drawTurn,chooseOpponent,attackOptions,chooseAttackTarget,chooseSubPilots,publicDeckCombat,redundantCpuSubPair} from './deck-battle.mjs';
import {starterDeck,validateDeck,pilotName,activeSubCards,selectSubs} from './pilot-deck.mjs';
import {neighbours,selectRoll} from './core.mjs';
import {normalWinner,normalCritical,deckFumbleDamage} from './dice.mjs';
import {attackVisual,attackStyle,hpTone} from './layout.mjs';
import {SELECTION_MS,CPU_SELECTION_MS,createRun,advanceRun} from './session.mjs';
import {inmaDialogue,inmaEnding,INMA_WARP_MS,INMA_CHAR_MS,INMA_READ_MS} from './inma-dialogue.mjs';
import {challengeStage,FINAL_WIN_LINE} from './eleven-stage-challenge.mjs';
const copyPlay=x=>JSON.parse(JSON.stringify(x));
const rollFaces=(n,rng)=>Array.from({length:n},()=>1+Math.floor(rng()*6));
const selectAuto=(p,form,rng)=>selectRoll(form?p.formCounts:p.counts,form?p.formBag:p.bag,null,rng);
const stances=(b,id,enemy)=>canUseSp(b,id,enemy)?['attack','defense','sp']:['attack','defense'];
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
 const left=neighbours(activeRing(b),id).left,others=activeRing(b).filter(x=>x!==id);
 const p=b.players[id],normal=Math.max(...stanceAttackPreview(b,id,'attack'));
 const burst=p.spUsed||!p.deck.main?normal:Math.max(...stanceAttackPreview(b,id,'sp'));
 // Reliable finishing opportunities first, then burst opportunities, then HP.
 const score=x=>{const q=b.players[x],effective=q.hp+stats(b,x).df;return [effective<=normal?0:effective<=burst?1:2,q.hp,-b.scores[x],x===left?0:1];};
 return others.sort((a,c)=>{const x=score(a),y=score(c);for(let i=0;i<x.length;i++)if(x[i]!==y[i])return x[i]-y[i];return 0;})[0];
}
// Use visible cards and current HP/stance only; never inspect hidden choices.
// Coordinate Gil with the already public mode, without changing draw order.
function canAvoidSubGil(b,id){
 const subs=b.players[id]?.deck.subs??[],other=subs.filter(c=>c.pilot!=='gil');
 if(!subs.some(c=>c.pilot==='gil'))return true;
 if(subs.length<=2)return false;
 return other.some(a=>other.some(c=>a.key!==c.key&&(!b.spRerollRules||!redundantCpuSubPair(a,c))));
}
function cpuStandbyPool(b,id){
 const p=b.players[id],subs=p?.deck.subs??[];
 return p?.stance!=='defense'&&canAvoidSubGil(b,id)?subs.filter(c=>c.pilot!=='gil'):subs;
}
// Draw two distinct eligible cards uniformly, preserving their effect order.
export function randomCpuStandby(b,id,rng){
 if((b.players[id]?.deck.subs??[]).length<=2)return null;
 const pool=[...cpuStandbyPool(b,id)],first=pool.splice(Math.floor(rng()*pool.length),1)[0];
 const eligible=b.spRerollRules?pool.filter(c=>!redundantCpuSubPair(first,c)):pool;
 if(!eligible.length)return null;
 return [first.key,eligible[Math.floor(rng()*eligible.length)].key];
}
// Special-only policy: visible cards, HP and selected skills, never future rolls.
const burnPilots=new Set(['ray','sword','shield','cannon','kul-master']);
const healingPilots=new Set(['jake','oath','emperor','emperor-master','kul-master']);
function specialReviveReady(p){return p.special==='Zero&Pain'?!!p.specialHurt:p.special==='Anastasiz'?!!p.specialHealed:false;}
function cleanZero(p){return p.special==='Zero&Pain'&&!p.specialHurt;}
function inmaGilHunt(b,id){const p=b.players[id];return b.specialTrial&&p?.deck.main?.pilot==='inma'&&p.special==='GodEyez'&&b.turn!==id&&b.deckTarget===id&&b.attackTarget?.kind==='pilot'&&p.deck.subs.some(c=>c.key===b.attackTarget.key&&c.pilot==='gil');}
// Revised owner trial boss strategy, enabled by the server for new trial matches.
function zhiftPlan(b,id,enemy){
 const p=b.players[id],q=b.players[enemy],mix=.6;
 if(!b.specialTrial||!b.adaptiveBossTrial||p?.special!=='Zhift'||!q)return null;
 const hunted=b.turn!==id&&b.deckTarget===id&&b.attackTarget?.kind==='pilot';
 const gilHunted=hunted&&p.deck.subs.some(c=>c.key===b.attackTarget.key&&c.pilot==='gil');
 const gilGone=p.deck.banishedNames?.includes('ギル')||p.deck.banishedNames?.includes('gil');
 const high=p.hp>q.hp;
 const gilReady=high&&!hunted&&!gilGone&&p.deck.subs.filter(c=>c.pilot==='gil').length>=2;
 return {high,gilReady,gilHunted,gilGone,mix,weights:b.tacticalBossTrial?[.6,.2,.2]:high?[1,0,0]:[0,mix,1-mix],preferred:high?(gilReady?'gil':'kul-master'):'emperor'};
}
function kulMachinePlan(b,id,enemy){
 const p=b.players[id];
 if(!b.specialTrial||!b.adaptiveBossTrial||p?.special!=='Zero&Pain'||!b.players[enemy]||!['騎','王','帝'].includes(p.machine))return null;
 return {twoShare:p.machine==='帝'?.5:p.machine==='王'?.6:.4,partner:p.machine==='騎'||p.machine==='帝'?'bull-master':'arkin-master'};
}
function zechsPlan(b,id,enemy){
 const p=b.players[id],q=b.players[enemy];
 if(!b.specialTrial||!b.adaptiveBossTrial||p?.special!=='ZechsFever'||!q)return null;
 const finish=b.turn===id&&q.hp<=100&&b.attackTarget?.kind!=='pilot';
 const charge=q.hp>=350&&p.hp<=q.hp;
 const hunted=b.turn!==id&&b.deckTarget===id&&b.attackTarget?.kind==='pilot';
 const huntPlan=hunted;
 return {finish,charge,hunted,huntPlan,weights:huntPlan?[.3,.7,0]:charge?[.4,.6,0]:[.4,.4,.2],preferred:finish?'cannon':charge||huntPlan?'inma':'kul-master'};
}
function adaptiveInmaPlan(b,id,enemy){
 const p=b.players[id],q=b.players[enemy];
 if(!b.specialTrial||!b.adaptiveBossTrial||p?.special!=='GodEyez'||!q)return null;
 const hunt=b.turn!==id&&b.deckTarget===id&&b.attackTarget?.kind==='pilot';
 const finish=b.turn===id&&q.hp<=100&&b.attackTarget?.kind!=='pilot';
 const fifty=finish&&q.hp<=50;
 const hasKul=p.deck.subs.some(c=>c.pilot==='kul-master');
 return {hunt,finish,fifty,hasKul,low:p.hp<=q.hp};
}
export function adaptiveInmaStandby(b,id,enemy){
 const plan=adaptiveInmaPlan(b,id,enemy);if(!plan)return null;
 const p=b.players[id],pool=[...p.deck.subs];
 const pick=k=>{const i=pool.findIndex(c=>c.pilot===k);return i<0?null:pool.splice(i,1)[0];};
 if(b.tacticalBossTrial){const first=plan.hunt?'arts':!plan.low?'kul-master':p.hp<=300?'jake':'arts';const order=[first,...['kul-master','jake','arts'].filter(x=>x!==first)];const keys=[];while(keys.length<Math.min(2,p.deck.subs.length)){const card=order.map(x=>pool.find(c=>c.pilot===x)).find(Boolean);if(!card)break;keys.push(pick(card.pilot).key);}return keys.length===Math.min(2,p.deck.subs.length)?keys:null;}
 const first=plan.hunt||plan.finish||!plan.low?'kul-master':'jake';
 const backup=first==='jake'?'kul-master':'jake';
 const a=pick(first)??pick(backup)??pick('gil');
 const c=(plan.fifty&&a?.pilot==='kul-master'?pick('gil'):null)??pick(first)??pick(backup)??pick('gil');
 const keys=[a,c].filter(Boolean).map(c=>c.key);
 return keys.length===Math.min(2,p.deck.subs.length)?keys:null;
}
function anastasizPlan(b,id){
 return b.specialTrial&&b.adaptiveBossTrial===true&&b.players[id]?.special==='Anastasiz';
}
// Explicit slot order, including when only two drawn cards are available.
export function anastasizStandby(b,id){
 const p=b.players[id],pool=[...p.deck.subs],pick=pilot=>{const i=pool.findIndex(c=>c.pilot===pilot);return i<0?null:pool.splice(i,1)[0];};
 const first=pick('shield')??pick('kul-master')??pick('cannon');
 const second=pick('kul-master')??pick('cannon')??pick('shield');
 const keys=[first,second].filter(Boolean).map(c=>c.key);
 return keys.length===Math.min(2,p.deck.subs.length)?keys:null;
}
export function specialCpuPairScore(b,id,enemy,pair){
 const p=b.players[id],q=b.players[enemy],low=p.hp<=200,missing=p.maxHp-p.hp;
 const ids=pair.map(c=>c.pilot),main=p.spUsed?null:p.deck.main?.pilot;
 let v=0;
 for(const c of pair){
  const k=c.pilot;
  // Enemy burn no longer arms Zero&Pain; ordinary burn scoring applies.
  if(k==='bull-master')v+=p.machine==='騎'?80:30;
  if(k==='emperor-master'&&p.machine==='帝')v+=65;
  if(k==='arkin-master'&&p.machine==='王')v+=75;
  if(k==='inma')v+=45;
  if(k==='inma'&&main==='inma')v-=100;
  if(p.special==='GodEyez'){
   if(k==='arts')v+=95;
   if(k==='jake')v+=missing>0?110:35;
  }
  if(p.special==='ZechsFever'){
   if(k==='inma')v+=85;
   if(k==='cannon')v+=70;
   if(k==='arts'||k==='jake')v+=['arkin','arkin-master'].includes(main)?65:20;
  }
  if(p.special==='Zhift'){
   if(['emperor','emperor-master','kul-master'].includes(k))v+=missing>0?85:40;
   if(k==='inma')v+=45;
   if(k==='jake'||k==='oath')v+=low?20:0;
  }
  if(p.special==='Anastasiz'){
   if(k==='jake'||k==='oath')v+=missing>0?115:65;
   if(['emperor','emperor-master','kul-master'].includes(k))v+=healingPilots.has(main)?15:55;
   if(healingPilots.has(main)&&['shield','cannon'].includes(k))v+=80;
  }
  if(p.special==='Zero&Pain'){
   if(k==='kul-master')v+=low?75:25;
   if(k==='oath')v-=low?95:30;
  }
  if(q.special==='Anastasiz'&&k==='bull-master')v+=25;
 }
 if(b.specialTrial&&main==='inma'&&p.special==='GodEyez'){if(inmaGilHunt(b,id)&&p.stance==='attack'&&ids.every(k=>k==='arts'))v+=2000;else if(p.stance==='defense'){v+=180*ids.filter(k=>k==='gil').length;}}
 if(b.specialTrial&&p.special==='GodEyez'){
  const hunted=b.turn!==id&&b.deckTarget===id&&b.attackTarget?.kind==='pilot';
  const jakes=ids.filter(k=>k==='jake').length,kuls=ids.filter(k=>k==='kul-master').length;
  if(b.turn===id&&q.hp<=100)v+=1500*kuls;
  else if(!hunted&&p.hp<=q.hp&&missing>=150)v+=700*jakes;
  else if(!hunted&&p.hp>=350)v+=700*kuls;
  else if(!hunted&&missing>=150)v+=400*jakes;
  else if(!hunted)v+=200*kuls;
 }
 const k=kulMachinePlan(b,id,enemy);
 if(k){const emperor=ids.filter(x=>x==='emperor-master').length,partner=ids.filter(x=>x===k.partner).length;v+=1500*(emperor+partner)+1000*Number(emperor>0&&partner>0);}
 const z=zhiftPlan(b,id,enemy);
 if(z){for(const k of ids){if(k===z.preferred)v+=2000;else if(k===(z.high?'emperor':'kul-master'))v+=300;else if(k==='gil'&&!z.gilReady)v-=200;}}
 const a=zechsPlan(b,id,enemy);
 if(a){
  const counts=k=>ids.filter(x=>x===k).length,mainCannon=Number(main==='cannon');
  const cannon=counts('cannon'),kul=counts('kul-master'),inma=counts('inma');
  // Finishing takes priority only during own turn. Use one cannon at HP50 and two at HP100 (main if present counts).
  if(a.finish){const need=Math.max(0,Math.ceil(q.hp/50)-mainCannon);v+=30000*Math.min(need,cannon)+10000*kul-1000*Math.max(0,cannon-need);}
  else if(a.charge||a.huntPlan)v+=30000*inma+10000*kul;
  else v+=30000*kul+10000*cannon;
 }
 if(ids.filter(k=>k==='inma').length>1)v-=110;
 if(p.special==='Anastasiz'&&ids.includes('jake')&&ids.includes('oath'))v+=35;
 return v;
}

// Estimate own-turn lethal burn from visible cards only. Use the real engine's
// ordered effects, conversions, HP, and revival, with independent local RNG.
// No future draws or actual match RNG are consulted. First-roll lethal chance
// >=35% is the experimental priority threshold; use the highest-HP target otherwise.
export function ownTurnBurnPlan(b,id,enemy){
 const p=b.players[id],q=b.players[enemy];
 if(!b.tacticalBossTrial||!b.specialTrial||!b.adaptiveBossTrial||b.turn!==id||!p||!q||q.hp<=0||q.hp>100)return null;
 const main=!p.spUsed?p.deck.main?.pilot:null,subs=p.deck.subs,types=new Set(),pairs=[];
 const count=Math.min(2,subs.length);
 const add=pair=>{const sig=pair.map(c=>c.pilot).join('+');if(types.has(sig))return;types.add(sig);if(b.spRerollRules&&pair.length===2&&redundantCpuSubPair(...pair))return;const ids=[main,...pair.map(c=>c.pilot)];if(50*ids.filter(x=>burnPilots.has(x)).length>=q.hp)pairs.push(pair);};
 if(count===0)add([]);else if(count===1)add(subs);else for(const a of subs)for(const c of subs)if(a.key!==c.key)add([a,c]);
 if(!pairs.length)return null;
 const weights=(s,actor,other)=>{const v=s.players[actor],i=adaptiveInmaPlan(s,actor,other),a=zechsPlan(s,actor,other),k=kulMachinePlan(s,actor,other),z=zhiftPlan(s,actor,other);return i?[.2,.6,.2]:anastasizPlan(s,actor)?s.turn===actor&&s.players[other].hp===50?[0,1,0]:[.4,.4,.2]:a?a.weights:k?[0,k.twoShare,1-k.twoShare]:z?z.weights:v.counts??[1,1,1];};
 const pickCount=(w,u)=>{const total=w.reduce((a,c)=>a+c,0)||1;return u*total<w[0]?1:u*total<w[0]+w[1]?2:3;};
 const ow=weights(b,id,enemy),ew=weights(b,enemy,id);
 let best=null;
 for(const pair of pairs){
  const keys=pair.map(c=>c.key);
  const preview={...b,phase:'ready',deckTarget:enemy,attackTarget:{kind:'machine'},players:{...b.players,[id]:{...p,deck:selectSubs(p.deck,keys,{constructionOrder:true})}}};
  let wins=0;const samples=48;
  for(let j=0;j<samples;j++){
   let seed=(Math.imul(j+1,2654435761)>>>0);const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
   const n=pickCount(ow,(j+.5)/samples),m=pickCount(ew,rng());
   const result=beginDuel(preview,enemy,rollFaces(n,rng),rollFaces(m,rng),true,null,{rng});
   if(result.players[id].hp>0&&result.players[enemy].hp===0&&result.events.some(e=>e.kind==='damage'&&e.id===enemy&&e.reason==='normal-pilot'&&e.lethal))wins++;
  }
  const chance=wins/samples;
  if(!best||chance>best.chance)best={keys,chance};
 }
 return best&&best.chance>=.35?best:null;
}

export function specialCpuTarget(b,id,fallback){
 const p=b.players[id],attack=Math.max(...stanceAttackPreview(b,id,'attack'));
 const main=p.spUsed?null:p.deck.main?.pilot;
 const score=x=>{
  const q=b.players[x],ready=specialReviveReady(q);
  const burnRisk=cleanZero(q)&&p.special==='ZechsFever';
  const finish=!ready&&!burnRisk&&attack>=q.hp+stats(b,x).df;
  return (finish?500:0)-(ready?250:0)-(burnRisk?180:0)+(x===fallback?90:0)-q.hp/10;
 };
 const enemies=activeRing(b).filter(x=>x!==id);
 // The three dice-conversion skills require HP no higher than the current opponent.
 // Prefer an eligible living target before applying the usual finishing score.
 const eligible=b.adaptiveBossTrial&&['GodEyez','ZechsFever','Zhift'].includes(p.special)?enemies.filter(x=>b.players[x].hp>=p.hp):[];
 const group=eligible.length?eligible:enemies;
 if(b.tacticalBossTrial&&b.turn===id){const finish=enemies.map(x=>({x,plan:ownTurnBurnPlan(b,id,x)})).filter(x=>x.plan).sort((a,c)=>c.plan.chance-a.plan.chance||score(c.x)-score(a.x))[0];if(finish)return finish.x;}
 if(b.adaptiveBossTrial&&b.tacticalBossTrial&&['GodEyez','ZechsFever','Zhift','Zero&Pain','Anastasiz'].includes(p.special))return [...enemies].sort((a,c)=>b.players[c].hp-b.players[a].hp||score(c)-score(a))[0]??fallback;
 return group.sort((a,c)=>score(c)-score(a))[0]??fallback;
}
// Bias selection only when the current skill can benefit. No dice faces or
// unannounced opposing choices are consulted; keep the normal bag intact.
export function specialCpuThreeDiceChance(b,id,enemy){
 if(!b.specialTrial)return 0;
 const p=b.players[id],q=b.players[enemy];if(!p||!q||p.hp<=0||q.hp<=0)return 0;
 if(p.special==='GodEyez'&&p.hp<=q.hp)return 2/3;
 if(p.special!=='Zero&Pain'||p.specialHurt)return 0;
 const ids=pilotIds(b,id);
 if(ids.includes('oath')&&!ids.includes('kul-master'))return 0;
 const defense=p.stance==='defense'?stats(b,id).df:0;
 const incoming=Math.max(...stanceAttackPreview(b,enemy,q.stanceDeclared?q.stance:'attack'))-defense;
 return p.hp<=150||p.hp<=300&&incoming>=p.hp?2/3:0;
}
export function specialCpuDice(b,id,enemy,rng=Math.random){
 const i=adaptiveInmaPlan(b,id,enemy);if(i){const p=b.players[id],x=b.tacticalBossTrial?rng():i.hunt||i.finish?null:rng();return selectRoll(p.counts,p.bag,b.tacticalBossTrial?(x<.2?1:x<.8?2:3):x===null?2:x<.3?1:x<.8?2:3,rng);}
 if(anastasizPlan(b,id)){
  const p=b.players[id],q=b.players[enemy],roll=b.turn===id&&q.hp===50?null:rng();
  return selectRoll(p.counts,p.bag,roll===null?2:roll<.4?1:roll<.8?2:3,rng);
 }
 const a=zechsPlan(b,id,enemy);
 if(a){const roll=rng();return selectRoll(b.players[id].counts,b.players[id].bag,roll<a.weights[0]?1:roll<a.weights[0]+a.weights[1]?2:3,rng);}
 const k=kulMachinePlan(b,id,enemy);if(k)return selectRoll(b.players[id].counts,b.players[id].bag,rng()<k.twoShare?2:3,rng);
 const z=zhiftPlan(b,id,enemy);
 if(z&&b.tacticalBossTrial){const x=rng();return selectRoll(b.players[id].counts,b.players[id].bag,x<.6?1:x<.8?2:3,rng);}
 if(z)return selectRoll(b.players[id].counts,b.players[id].bag,z.high?1:z.mix===1?2:z.mix===0?3:rng()<z.mix?2:3,rng);
 if(inmaGilHunt(b,id)&&b.players[id].stance==='attack'&&activeSubCards(b.players[id].deck).filter(c=>c.pilot==='arts').length===2)return selectRoll(b.players[id].counts,b.players[id].bag,2,rng);
 if(b.specialTrial&&b.players[id].special==='GodEyez'&&!(b.turn!==id&&b.deckTarget===id&&b.attackTarget?.kind==='pilot')&&activeSubCards(b.players[id].deck).filter(c=>c.pilot==='jake').length===2)return selectRoll(b.players[id].counts,b.players[id].bag,3,rng);
 const chance=specialCpuThreeDiceChance(b,id,enemy);
 return chance>0&&rng()<chance?selectRoll(b.players[id].counts,b.players[id].bag,3,rng):null;
}
export function specialCpuForm(b,id,enemy,rng=Math.random){
 if(b.tacticalBossTrial&&zhiftPlan(b,id,enemy)&&b.players[id].deck.main?.pilot==='bull-master'){const x=rng();return x<.2?1:x<.8?2:3;}
 if(kulMachinePlan(b,id,enemy)&&b.players[id].machine==='騎')return 1;
 const p=b.players[id],q=b.players[enemy],threshold=q.hp+(q.stanceDeclared&&q.stance!=='defense'?0:stats(b,enemy).df);
 const chance=specialCpuThreeDiceChance(b,id,enemy),counts=p.counts??[3,3,3];
 const weights=zechsPlan(b,id,enemy)?.weights??zhiftPlan(b,id,enemy)?.weights??counts.map((n,i)=>n*(1-chance)+(i===2?9*chance:0));
 let best=1,value=-Infinity;
 for(let form=1;form<=3;form++){
  const board={...b,players:{...b.players,[id]:{...p,form}}};
  const attack=stanceAttackPreview(board,id,p.stance);
  const score=attack.reduce((n,a,i)=>n+weights[i]*(a+(a>=threshold&&!specialReviveReady(q)?150:0)),0);
  if(score>value){best=form;value=score;}
 }
 return best;
}
export function bossPilotDefenseStance(b,id,selected,boss){
 // Only the targeted boss, never the attacker or human. DF cannot protect a pilot from HUNT.
 return b.specialTrial&&boss&&id!==b.turn&&id===b.deckTarget&&b.attackTarget?.kind==='pilot'&&selected==='defense'?'attack':selected;
}
export function redEmperorReservesSp(b,id,boss){
 const p=b.players[id];
 return !!(boss&&b.tacticalBossTrial&&anastasizPlan(b,id)&&p.cpu&&p.deck.main?.pilot==='emperor-master'&&(p.spTurns??0)>=2);
}
export function redEmperorReserveStance(b,id,boss,rng=Math.random){
 return redEmperorReservesSp(b,id,boss)?(rng()<.5?'attack':'defense'):null;
}
export function specialCpuStance(b,id,enemy,normal){
 const p=b.players[id],q=b.players[enemy];
 const i=adaptiveInmaPlan(b,id,enemy);if(i){if(i.hunt)return 'attack';if(i.finish&&i.hasKul&&canUseSp(b,id,enemy))return 'sp';return 'defense';}
 if(anastasizPlan(b,id)){
  if(p.hp>=p.maxHp)return 'defense';
  return canUseSp(b,id,enemy)?'sp':'attack';
 }
 const a=zechsPlan(b,id,enemy);
 if(a){
  if(a.hunted)return 'attack';
  // Last SP charge reserved except when a normal hit threatens immediate defeat
  // and the existing boss forecast recommends SP.
  if(canUseSp(b,id,enemy)&&((p.spTurns??0)<2||normal==='sp'&&p.hp<=Math.max(...stanceAttackPreview(b,enemy,q.stanceDeclared?q.stance:'attack'))-stats(b,id).df))return 'sp';
  return 'defense';
 }
 const k=kulMachinePlan(b,id,enemy);if(k)return p.machine==='帝'?(canUseSp(b,id,enemy)?'sp':'attack'):'defense';
 const z=zhiftPlan(b,id,enemy);if(z)return b.turn!==id&&b.deckTarget===id&&b.attackTarget?.kind==='pilot'?'attack':'defense';
 if(inmaGilHunt(b,id)&&p.deck.subs.filter(c=>c.pilot==='arts').length>=2)return 'attack';
 if(normal==='sp'||!canAvoidSubGil(b,id))return normal;
 const shield=q.stanceDeclared&&q.stance!=='defense'?0:stats(b,enemy).df;
 if(!specialReviveReady(q)&&p.hp>150&&Math.max(...stanceAttackPreview(b,id,'attack'))>=q.hp+shield&&Math.max(...stanceAttackPreview(b,id,'defense'))<q.hp+shield)return 'attack';
 return normal;
}
export function chooseCpuStandby(b,id,enemy,{boss=false,practice=false,rng=Math.random}={}){
 if((b.players[id]?.deck.subs??[]).length<=2)return null;
 if(b.specialTrial)return cpuStandby(b,id,enemy,{boss});
 if(boss)return cpuStandby(b,id,enemy,{boss:true});
 if(practice||rng()<.7)return randomCpuStandby(b,id,rng);
 return cpuStandby(b,id,enemy);
}
export function cpuStandby(b,id,enemy,{boss=false}={}){
 const p=b.players[id],q=b.players[enemy];
 const burn=ownTurnBurnPlan(b,id,enemy);if(burn)return burn.keys;
 if(adaptiveInmaPlan(b,id,enemy))return adaptiveInmaStandby(b,id,enemy);
 if(anastasizPlan(b,id))return anastasizStandby(b,id);
 if(!q||(p?.deck.subs??[]).length<=2)return null;
 const subs=cpuStandbyPool(b,id);
 const low=p.hp<=150,finish=q.hp<=100,defense=p.stance==='defense';
 const protect=boss&&b.spTurnRules&&p.df>=100&&defense&&p.hp<=50?bossIncomingFloor(b,id,enemy):null;
 const mainGil=Number(!p.spUsed&&p.deck.main?.pilot==='gil');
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
 for(const a of subs)for(const c of subs){if(a.key===c.key||b.spRerollRules&&redundantCpuSubPair(a,c))continue;
 let v=score(a)+score(c)+(b.specialTrial?specialCpuPairScore(b,id,enemy,[a,c]):0);
 if(a.pilot==='oath'&&c.pilot==='kul-master')v+=12;
 if(a.pilot==='shield'&&c.pilot==='kul-master'&&finish)v+=12;
 if(a.pilot==='kul-master'&&c.pilot!=='kul-master'&&low)v-=12;
 if(a.pilot==='shield'&&c.pilot==='shield'&&finish)v+=50;
 if(boss&&b.fastRules&&finish){
  const pair=[a.pilot,c.pilot],shields=pair.filter(x=>x==='shield').length,cannons=pair.filter(x=>x==='cannon').length;
  const main=!p.spUsed?p.deck.main?.pilot:null;
  // HP 50: cover both sides' sixes. HP 100: a single trigger from two
  // identical cards can deal 100. If the main already supplies one trigger,
  // count it as well. Do not pull unseen cards from the deck.
  const totalShield=shields+Number(main==='shield'),totalCannon=cannons+Number(main==='cannon');
  const burn=shields+cannons;
  if(q.hp<=50)v+=(shields&&cannons?3000:burn?1500+burn*100:0);
  else v+=(totalShield>=2&&shields?4000:totalCannon>=2&&cannons?3500:shields&&cannons?3000:burn?1500:0);
 }
 // At HP 50, prefer a pair that makes a direct normal hit survivable.
 if(protect!==null&&protect<p.hp+p.df+50*(mainGil+Number(a.pilot==='gil')+Number(c.pilot==='gil')))v+=5000;
 if(a.key===current[0]&&c.key===current[1])v+=0.5;
 if(v>bestScore){bestScore=v;best=[a.key,c.key];}
 }
 return !best||best.every((k,i)=>k===current[i])?null:best;
}

// Prefer scoring a machine KO; otherwise disrupt a visible high-value name.
// No information about future rolls, hidden piles or submitted choices.
export function cpuAttackTarget(b,id,enemy,cards,{boss=false}={}){
 const p=b.players[id],q=b.players[enemy];
 if(!p||!q||p.hp<=150||q.hp<=100||!q.deck.subs.length)return 'machine';
 const damage=Math.max(...stanceAttackPreview(b,id,'attack'));
 if(damage>=q.hp+stats(b,enemy).df)return 'machine';
 if(!p.spUsed&&p.deck.main&&Math.max(...stanceAttackPreview(b,id,'sp'))>=q.hp+stats(b,enemy).df)return 'machine';
 const visible=[...(q.deck.main?[q.deck.main]:[]),...q.deck.subs];
 let best='machine',bestValue=0;
 const danger=c=>{if(b.specialTrial&&q.special==='Anastasiz'&&healingPilots.has(c.pilot))return 100;if(b.specialTrial&&q.special==='Zero&Pain'&&c.pilot==='kul-master')return 110;switch(c.pilot){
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
 const threshold=boss?140:b.ring.length===2?175:220;
 for(const sub of activeSubCards(q.deck)){
  const name=pilotName(cards,sub.pilot),matches=visible.filter(c=>pilotName(cards,c.pilot)===name);
  const main=matches.some(c=>c.key==='main');
  const value=matches.reduce((sum,c)=>sum+danger(c),0)+(main?100:0);
  if(value>=threshold&&value>bestValue){bestValue=value;best=sub.key;}
 }
 return best;
}


// Boss-only decisions. All options are evaluated from already visible state.
// Future random rolls are not sampled or read from the battle RNG.
export function mustRerollSpLoss(b,id){const w=b.pending;if(!b.spTurnRules||w?.eligible!==id||!w.faces?.[id])return false;const other=w.a===id?w.b:w.a;return normalWinner(w.faces[id],w.faces[other])==='b';}
export function bossReroll(b,id){
 const f=b.pending.faces,other=b.pending.a===id?b.pending.b:b.pending.a,p=b.players[id],q=b.players[other];
 const score=(own,opp)=>{const w=normalWinner(own,opp);const winValue=w==='a'?100:w==='b'?-100:0;
  const crit=w==='a'?normalCritical(own)*.16:w==='b'?-normalCritical(opp)*.16:0;
  const self=pilotIds(b,id).includes('oath')?0:deckFumbleDamage(own),enemy=pilotIds(b,other).includes('oath')?0:deckFumbleDamage(opp);
  return winValue+crit+(enemy-self)*.25-(self>=p.hp?120:0)+(enemy>=q.hp?100:0);
 };
 const forced=mustRerollSpLoss(b,id);
 let best=forced?id:'keep',value=forced?-Infinity:score(f[id],f[other]);
 // Evaluate every possible result (at most 216 each), using the same odds as the human.
 for(const choice of [id,other]){let sum=0,count=0;const n=f[choice].length;
  const walk=xs=>{if(xs.length===n){sum+=choice===id?score(xs,f[other]):score(f[id],xs);count++;return;}for(let i=1;i<=6;i++)walk([...xs,i]);};walk([]);
  const expected=sum/count;if(expected>value+(forced?0:5)){value=expected;best=choice;}
 }
 return best;
}
// Only the designated fast-rules boss may use this finishing tactic.
// Resolve hypothetical outcomes with the real engine, from the current HP
// AFTER the first roll's pilot effects. No RNG or hidden choices are consumed.
export function bossBurnReroll(b,id,cards){
 const pending=b.pending;
 if(!b.fastRules||b.phase!=='speed-reroll'||pending?.eligible!==id||!cards)return bossReroll(b,id);
 const other=pending.a===id?pending.b:pending.a,own=pilotIds(b,id),hp=b.players[other].hp;
 const shields=own.filter(x=>x==='shield').length,cannons=own.filter(x=>x==='cannon').length;
 if(hp<=0||50*Math.max(shields,cannons)<hp)return bossReroll(b,id);
 const outcome=(choice,faces)=>{
  const next=resolveSpeedReroll(b,id,choice,faces,cards);
  const kill=next.events.some(e=>e.kind==='ko'&&e.killer===id&&e.victim===other);
  const loss=next.events.some(e=>e.kind==='ko'&&e.victim===id)||next.events.some(e=>e.kind==='double-ko'&&e.ids.includes(id));
  const win=next.winner===id,lose=next.winner===other;
  return {kill:+kill,loss:+loss,value:6*Number(win)-6*Number(lose)+3*Number(kill)-2*Number(loss)+(next.players[id].hp-b.players[id].hp)*.0002-(next.players[other].hp-hp)*.0002};
 };
 const keep=outcome('keep',null);if(keep.kill&&!keep.loss&&!mustRerollSpLoss(b,id))return 'keep';
 let best='keep',value=keep.value,hasLethalChance=!!keep.kill;
 for(const side of [id,other]){
  let expected=0,kill=0;
  for(const row of bossFaceSets[pending.faces[side].length-1]){
   const result=outcome(side,row.faces);expected+=row.weight*result.value;kill+=row.weight*result.kill;
  }
  // A real lethal chance is required; do not gamble solely for a burn animation.
  if(kill>0){hasLethalChance=true;if(expected>value+1e-9){best=side;value=expected;}}
 }
 return hasLethalChance&&!(best==='keep'&&mustRerollSpLoss(b,id))?best:bossReroll(b,id);
}
// Actual-reroll survival rules: evaluate the real settlement, not merely dice
// victory. Ignore the cost of SP in the outcome score itself so spending it
// cannot masquerade as a benefit. No random numbers or future rolls are read.
// Compare legal rerolls by actual engine settlement. Stratified samples for
// possible nested Zhift rolls are local deterministic forecasts, never real RNG.
export function anastasizRerollDecision(b,id,cards){
 const pending=b.pending,other=pending.a===id?pending.b:pending.a,p=b.players[id];
 const evaluate=next=>{
  const own=next.players[id],enemy=next.players[other];
  const revived=next.events.some(e=>e.kind==='special-revive'&&e.id===id);
  const healed=p.specialHealed||next.events.some(e=>e.kind==='heal'&&e.id===id&&e.amount>0)||revived;
  const removed=enemy.deck.subs.length+Number(!!enemy.deck.main)*3;
  const saved=own.deck.subs.length+Number(!!own.deck.main)*3;
  return 100000*Number(own.hp>0)+15000*Number(enemy.hp===0)+2000*Number(healed&&own.hp>0)+own.hp*3-enemy.hp+75*(saved-removed);
 };
 const keep=resolveSpeedReroll(b,id,'keep',null,cards,()=>.5);
 let best='keep',bestValue=evaluate(keep);
 // Preserve an already decisive outcome; spend even the third charge when recovery/survival improves.
 if(keep.players[other].hp===0&&keep.players[id].hp>0)return {value:'keep',urgent:false};
 for(const side of [id,other]){
  let expected=0;
  const samples=b.players[other].special==='Zhift'?6:1;
  for(const row of bossFaceSets[pending.faces[side].length-1]){
   for(let j=0;j<samples;j++){
    let index=0;const rng=()=>(((j+[0,2,4][index++%3])%6)+.5)/6;
    expected+=row.weight*evaluate(resolveSpeedReroll(b,id,side,row.faces,cards,rng))/samples;
   }
  }
  if(expected>bestValue+1e-7){best=side;bestValue=expected;}
 }
 return {value:best,urgent:best!=='keep'};
}
export function adaptiveInmaReroll(b,id,cards){
 const pending=b.pending,other=pending.a===id?pending.b:pending.a;
 const value=s=>{const own=s.players[id],opp=s.players[other];
  const burn=s.events.filter(e=>e.kind==='damage'&&e.id===other&&e.reason==='normal-pilot').reduce((n,e)=>n+e.amount,0);
  return 100000*Number(own.hp>0)+30000*Number(opp.hp===0)+100*burn+own.hp-opp.hp;
 };
 const samples=b.players[other].special==='Zhift'?6:1;
 const forecast=(side,faces)=>{
  let expected=0;
  for(let j=0;j<samples;j++){let index=0;const rng=()=>(((j+[0,2,4][index++%3])%6)+.5)/6;expected+=value(resolveSpeedReroll(b,id,side,faces,cards,rng))/samples;}
  return expected;
 };
 let best='keep',bestValue=forecast('keep',null);
 for(const side of [id,other]){let ev=0;for(const row of bossFaceSets[pending.faces[side].length-1])ev+=row.weight*forecast(side,row.faces);if(ev>bestValue+1e-7){best=side;bestValue=ev;}}
 return {value:best,urgent:best!=='keep'};
}
// A living machine at 50 HP is exposed to even a single burn effect.
// In the tactical trial, compare the chance of escaping that danger, rather
// than treating a guaranteed 50 HP as vastly better than a modest KO risk.
export function lowHpFumbleEscape(b,id,cards){
 const w=b.pending,other=w.a===id?w.b:w.a,p=b.players[id];
 if(!b.tacticalBossTrial||!b.spRerollRules||!w.faces[id].includes(6)||w.faces[other].includes(6))return null;
 const forecast=(side,faces)=>{
  const samples=b.specialTrial&&[id,other].some(x=>b.players[x].special==='Zhift')?6:1;
  let safe=0,alive=0;
  for(let j=0;j<samples;j++){let index=0;const rng=()=>(((j+[0,2,4][index++%3])%6)+.5)/6;
   const next=resolveSpeedReroll(b,id,side,faces,cards,rng),hp=next.players[id].hp;
   safe+=Number(hp>50||hp>0&&next.players[other].hp===0)/samples;alive+=Number(hp>0)/samples;
  }
  return {safe,alive};
 };
 const keep=forecast('keep',null);
 if(keep.safe>0||keep.alive===0)return null;
 const evaluate=side=>{let safe=0,alive=0;for(const row of bossFaceSets[w.faces[side].length-1]){
  const v=forecast(side,row.faces);safe+=row.weight*v.safe;alive+=row.weight*v.alive;
 }return {safe,alive};};
 const own=evaluate(id),opp=evaluate(other);
 // Require a majority chance of escaping the low-HP state, with a real
 // survival chance at least as high. Otherwise keep the established policy.
 return own.safe>.5+1e-9&&own.safe>opp.safe+1e-9&&own.alive>=own.safe?{value:id,urgent:true}:null;
}
export function survivalRerollDecision(b,id,cards){
 const escape=lowHpFumbleEscape(b,id,cards);if(escape)return escape;
 const inmaEnemy=b.pending.a===id?b.pending.b:b.pending.a;
 if(adaptiveInmaPlan(b,id,inmaEnemy))return adaptiveInmaReroll(b,id,cards);
 if(anastasizPlan(b,id))return anastasizRerollDecision(b,id,cards);
 const pending=b.pending,other=pending.a===id?pending.b:pending.a;
 const stateValue=next=>{
  const own=next.players[id],enemy=next.players[other];
  const visibleCount=p=>p.deck.subs.length+Number(!!p.deck.main)*3;
  const charge=p=>Object.values(p.pilotCounters??{}).reduce((sum,n)=>sum+n,0);
  return (own.hp>0?10000:0)+(enemy.hp===0?3000:0)+
   own.hp-enemy.hp+75*(visibleCount(own)-visibleCount(enemy))+
   25*(charge(own)-charge(enemy));
 };
 const keep=resolveSpeedReroll(b,id,'keep',null,cards),baseline=stateValue(keep);
 const fatal=keep.players[id].hp===0,currentWin=normalWinner(pending.faces[id],pending.faces[other]);
 const recoil=keep.events.some(e=>e.kind==='attack-result'&&e.id===id&&e.rebound>0);
 // A settled, surviving win is not an opportunity to gamble for extra HP or charge.
 const enemyRevived=b.specialTrial&&keep.events.some(e=>e.kind==='special-revive'&&e.id===other);
 if(!fatal&&(keep.players[other].hp===0||currentWin==='a'&&!recoil&&!enemyRevived))return {value:'keep',urgent:false};
 let best='keep',bestValue=-Infinity,reverse='keep',reverseChance=0,reverseValue=-Infinity;
 for(const side of [id,other]){
  let expected=0,better=false,chance=0;
  for(const row of bossFaceSets[pending.faces[side].length-1]){
   const next=resolveSpeedReroll(b,id,side,row.faces,cards),value=stateValue(next);
   expected+=row.weight*value;if(value>baseline)better=true;
   const own=next.players[id],enemy=next.players[other];
   const wins=enemy.hp===0||next.events.some(e=>e.kind==='normal-roll'&&e.winner===id);
   const improves=own.hp>keep.players[id].hp||enemy.hp<keep.players[other].hp||next.events.some(e=>e.kind==='pilot-attack'&&e.id===id);
   const rebounds=next.events.some(e=>e.kind==='attack-result'&&e.id===id&&e.rebound>0);
   if(own.hp>0&&wins&&improves&&!rebounds)chance+=row.weight;
  }
  // A real reversal is an urgent choice, not a discretionary HP-score gamble.
  // Compare the two sides by actual reversal probability, then expected outcome.
  if(chance>0&&(chance>reverseChance+1e-9||Math.abs(chance-reverseChance)<=1e-9&&expected>reverseValue+1e-9)){reverse=side;reverseChance=chance;reverseValue=expected;}
  if((fatal||better&&expected>baseline+25)&&expected>bestValue+1e-9){best=side;bestValue=expected;}
 }
 if(!fatal&&(currentWin==='b'||recoil)&&reverse!=='keep')return {value:reverse,urgent:true};
 return {value:best,urgent:fatal||best!=='keep'&&mustRerollSpLoss(b,id)};
}
// Ordinary CPUs spend exactly five of every ten beneficial opportunities.
// The shuffled quota lives in the player's match state, not in render state.
// A non-beneficial opportunity does not consume the quota.
export function ordinaryReroll(b,id,rng=Math.random,plan=null){
 const best=plan?plan.value:bossReroll(b,id),saved=b.players[id].rerollBag??[];
 if(plan?plan.urgent:mustRerollSpLoss(b,id))return {value:best,bag:[...saved]};
 if(best==='keep')return {value:'keep',bag:[...saved]};
 const bag=saved.length?[...saved]:[true,true,true,true,true,false,false,false,false,false];
 if(!saved.length)for(let i=bag.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]];}
 return {value:bag.shift()?best:'keep',bag};
}
export function bossTarget(b,id,rng=Math.random){
 const enemies=activeRing(b).filter(x=>x!==id);
 const highest=Math.max(...enemies.map(x=>b.players[x].hp));
 const targets=enemies.filter(x=>b.players[x].hp===highest);
 return targets.length>1?targets[Math.floor(rng()*targets.length)]:targets[0];
}
// Manual dice selection is allowed for the featured boss, just as for the player.
// Preserve the configured automatic bag when the boss intervenes.
export function bossFinishingDice(b,id,enemy){
 const p=b.players[id],q=b.players[enemy];
 if(!b.fastRules||!p||!q||q.hp<=0||q.hp>100)return null;
 const active=pilotIds(b,id),shieldDamage=50*active.filter(x=>x==='shield').length;
 // A six must be sufficient to finish the enemy, not merely chip their HP.
 if(shieldDamage<q.hp)return null;
 // Common fumble damage can kill a critically wounded boss before its shield
 // fires. With Oath active the normal three-dice finishing plan is safe from it.
 if(p.hp<=100&&!pilotIds(b,id).includes('oath'))return p.hp<=50?1:2;
 return 3;
}
// Separate shuffled quotas for safe 50- and 100-damage shield finishers.
// Neither consumes ordinary allocation; avoid forced three-die patterns.
export function bossFinishingRoll(b,id,enemy,rng=Math.random){
 const p=b.players[id],manual=bossFinishingDice(b,id,enemy);
 if(manual===null)return null;
 if(manual!==3)return selectRoll(p.counts,p.bag,manual,rng);
 const field=b.players[enemy].hp<=50?'shieldFinish50Bag':'shieldFinishBag';
 const saved=p[field]??[];
 const bag=saved.length?[...saved]:[2,2,2,2,2,3,3,3,3,3];
 if(!saved.length)for(let i=bag.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]];}
 return {...selectRoll(p.counts,p.bag,bag.shift(),rng),[field]:bag};
}
export function bossStance(b,id,enemy,automatic){
 const p=b.players[id],q=b.players[enemy];if(!p||!q||p.stanceDeclared)return automatic;
 if(b.fastRules)return fastBossStance(b,id,enemy,automatic);
 const original=cpuStance(b,id,enemy,automatic);if(original==='sp')return original;
 if(p.spUsed||!p.deck.main)return original;
 const shield=q.stanceDeclared?(q.stance==='defense'?stats(b,enemy).df:0):stats(b,enemy).df*.5;
 const ordinary=stanceAttackPreview(b,id,automatic),burst=stanceAttackPreview(b,id,'sp');
 const gain=burst.reduce((sum,v,i)=>sum+((v>=q.hp+shield?1:0)-(ordinary[i]>=q.hp+shield?1:0))*p.counts[i],0);
 // More willing than ordinary CPU to finish a dangerous enemy or save a weakened machine.
 return gain>=2&&(q.hp<=300||p.hp<=250||(b.scores[enemy]??0)>=2)?'sp':original;
}

// A small, deterministic estimate using only public battle state and the boss's
// configured dice distribution. The opponent's unannounced choices are not read.
// Equal sorted face combinations are weighted by their actual multiplicities.
const bossFaceSets=Array.from({length:3},(_,i)=>{
 const n=i+1,rows=new Map();const walk=xs=>{if(xs.length===n){const faces=[...xs].sort(),key=faces.join('');const old=rows.get(key);if(old)old.weight++;else rows.set(key,{faces,weight:1,critical:normalCritical(faces),fumble:deckFumbleDamage(faces)});return;}for(let d=1;d<=6;d++)walk([...xs,d]);};walk([]);return [...rows.values()].map(r=>({...r,weight:r.weight/6**n}));
});
function bossAttackPreview(b,id,stance){
 const p=b.players[id];return stanceAttackPreview({...b,phase:'ready',players:{...b.players,[id]:{...p,stanceDeclared:false}}},id,stance);
}
export function bossSpForecast(b,id,enemy,stance,enemyStance){
 const p=b.players[id],q=b.players[enemy],ownAtk=bossAttackPreview(b,id,stance),oppAtk=bossAttackPreview(b,enemy,enemyStance);
 const ownDf=stance==='defense'?stats(b,id).df:0,oppDf=enemyStance==='defense'?stats(b,enemy).df:0;
 const ownOath=pilotIds(b,id).includes('oath'),oppOath=pilotIds(b,enemy).includes('oath');
 const speed=stats(b,id).sp-stats(b,enemy).sp;
 const canHit=(actor)=>b.attackTarget?.kind!=='pilot'||b.turn!==actor;
 const ownWeights=p.counts??[3,3,3],total=ownWeights.reduce((a,v)=>a+v,0)||1;
 let kill=0,loss=0;
 for(let i=0;i<3;i++)for(let j=0;j<3;j++){
  if(!ownWeights[i])continue;
  const a=bossFaceSets[i],c=bossFaceSets[j],weight=ownWeights[i]/total/3;
  // Only the printed/current attack, critical, DF rebound and common fumble
  // damage are forecast; unknown future standby choices are not guessed.
  const outcome=(x,y,carryA=0,carryB=0,hpA=p.hp,hpB=q.hp,rollA=true,rollB=true)=>{
   hpA-=ownOath||!rollA?0:x.fumble;hpB-=oppOath||!rollB?0:y.fumble;
   if(hpA<=0||hpB<=0)return [+(hpB<=0&&hpA>0),+(hpA<=0&&hpB>0)];
   const w=normalWinner(x.faces,y.faces);
   if(w==='a'&&canHit(id)){const net=Math.min(650,ownAtk[i]+x.critical+carryA)-oppDf;return [+(net>=hpB),+(-net>=hpA)];}
   if(w==='b'&&canHit(enemy)){const net=Math.min(650,oppAtk[j]+y.critical+carryB)-ownDf;return [+(-net>=hpB),+(net>=hpA)];}
   return [0,0];
  };
  const value=z=>speed>0?z[0]*2-z[1]:z[1]*2-z[0];
  const cacheA=new Map(),cacheB=new Map();
  for(const x of a)for(const y of c){
   let best=outcome(x,y);
   const hpA=p.hp-(ownOath?0:x.fumble),hpB=q.hp-(oppOath?0:y.fumble);
   if(speed!==0&&hpA>0&&hpB>0&&(!b.spTurnRules||(speed>0?stance==='sp':enemyStance==='sp'))){
    for(const side of [0,1]){
     const cache=side===0?cacheA:cacheB;
     const key=side===0?y.faces.join('')+':'+x.critical+':'+x.fumble:x.faces.join('')+':'+y.critical+':'+y.fumble;
     let z=cache.get(key);if(!z){let k=0,l=0;for(const r of side===0?a:c){const result=side===0?outcome(r,y,x.critical,0,hpA,hpB,true,false):outcome(x,r,0,y.critical,hpA,hpB,false,true);k+=r.weight*result[0];l+=r.weight*result[1];}z=[k,l];cache.set(key,z);}if(value(z)>value(best)+1e-9)best=z;
    }
   }
   kill+=weight*x.weight*y.weight*best[0];loss+=weight*x.weight*y.weight*best[1];
  }
 }
 return {kill,loss};
}
// No future dice or hidden deck is consulted. An undeclared enemy is
// estimated using AT and the visible current active cards.
function bossIncomingFloor(b,id,enemy){
 const q=b.players[enemy];
 if(b.turn===enemy&&b.attackTarget?.kind==='pilot')return 0;
 return Math.min(...bossAttackPreview(b,enemy,q.stanceDeclared?q.stance:'attack'));
}
function maxVisibleDefense(p){
 const gil=Math.min(2,p.deck.subs.filter(c=>c.pilot==='gil').length)+Number(!p.spUsed&&p.deck.main?.pilot==='gil');
 return p.df+50*gil;
}
function bossStandbyPreview(b,id,enemy,stance){
 const s=copyPlay(b),p=s.players[id];p.stance=stance;
 p.deck=selectSubs(p.deck,cpuStandby(s,id,enemy,{boss:true}),{constructionOrder:s.fastRules===true});
 return s;
}
function fastBossStance(b,id,enemy,automatic){
 const p=b.players[id],q=b.players[enemy];
 if(b.spTurnRules){
  if(!canAvoidSubGil(b,id))return 'defense';
  const strongDf=p.df>=100,critical=p.hp>0&&hpTone(p.hp,stats(b,id).maxHp)==='critical';
  const canProtect=!strongDf||bossIncomingFloor(b,id,enemy)<p.hp+maxVisibleDefense(p);
  const normalMode=strongDf?(p.hp<=50&&!canProtect?'attack':'defense'):automatic;
  if(!canUseSp(b,id,enemy))return normalMode;
  if(p.df===50||critical&&(!strongDf||!canProtect))return 'sp';
  const other=q.stanceDeclared?q.stance:'attack';
  const spBoard=strongDf?bossStandbyPreview(b,id,enemy,'sp'):b;
  const normalBoard=strongDf?bossStandbyPreview(b,id,enemy,normalMode):b;
  const sp=bossSpForecast(spBoard,id,enemy,'sp',other),normal=bossSpForecast(normalBoard,id,enemy,normalMode,other);
  return sp.kill>=normal.kill+.10||sp.loss<=normal.loss-.10?'sp':normalMode;
 }
 if(p.spUsed||!p.deck.main||stats(b,id).sp<=0)return automatic;
 const faster=stats(b,id).sp>stats(b,enemy).sp;
 const allFaster=activeRing(b).filter(x=>x!==id).every(x=>stats(b,x).sp>stats(b,id).sp);
 const matchPoint=(b.victoryTarget??3)-1,finalPoint=b.survivalRules?activeRing(b).length===2:(b.scores[id]??0)>=matchPoint,enemyFinal=b.survivalRules?activeRing(b).length===2:(b.scores[enemy]??0)>=matchPoint;
 if(!((finalPoint&&faster)||(enemyFinal&&allFaster)))return automatic;
 // Never waste SP to destroy a pilot card rather than a machine.
 if(b.turn===id&&b.attackTarget?.kind==='pilot')return automatic;
 if(finalPoint&&faster){
  const other=q.stanceDeclared?q.stance:'defense';
  const burst=bossSpForecast(b,id,enemy,'sp',other),attack=bossSpForecast(b,id,enemy,'attack',other),defense=bossSpForecast(b,id,enemy,'defense',other);
  if(burst.kill>=.60&&burst.kill>=Math.max(attack.kill,defense.kill)+.12)return 'sp';
 }
 if(enemyFinal&&allFaster){
  const other=q.stanceDeclared?q.stance:'attack';
  const defense=bossSpForecast(b,id,enemy,'defense',other);
  const burst=bossSpForecast(b,id,enemy,'sp',other);
  if(defense.loss>=.30&&burst.kill>=.35&&burst.kill>=defense.kill+.12&&burst.loss<=defense.loss+.15)return 'sp';
  if(defense.loss>=.30)return 'defense';
 }
 return automatic;
}

// Prefer spending a finite SP turn only when a machine knockout is credible.
export function turnSpCpuStance(b,id,enemy,automatic,practice=false,rng=Math.random){
 if(!canUseSp(b,id,enemy))return automatic;
 // Printed machine DF, not temporary pilot bonuses, identifies fragile machines.
 if(b.players[id].df===50)return 'sp';
 // Main Gil can use the machine's speed even outside immediate knockout situations.
 if(b.players[id].deck.main?.pilot==='gil')return rng()<.5?'sp':automatic;
 // A guide CPU sometimes demonstrates SP even without a decisive opportunity.
 if(practice)return rng()<.3?'sp':automatic;
 const p=b.players[id],q=b.players[enemy];
 const own=Math.max(...stanceAttackPreview(b,id,'attack')),opp=Math.max(...stanceAttackPreview(b,enemy,'attack'));
 const df=automatic==='defense'?stats(b,id).df:0;
 const useful=((b.attackTarget?.kind!=='pilot'||b.turn!==id)&&q.hp<=own+50)||p.hp<=Math.max(0,opp+50-df);
 return useful&&rng()<.5?'sp':automatic;
}
function optionTable(g,kind){
 const b=g.battle;
 if(kind==='speed-reroll'){const {a,b:enemy,eligible}=b.pending;return {[eligible]:{reroll:['keep',a,enemy]}};}
 if(kind==='form'||kind==='form-turn')return {[b.turn]:{form:[1,2,3]}};
 if(kind==='form-target')return {[g.target]:{form:[1,2,3]}};
 if(kind==='attack-target')return {[b.turn]:{attack:attackOptions(b).map(c=>c.kind==='machine'?'machine':c.key)}};
 if(kind==='standby-turn'||kind==='standby-target'){const id=kind==='standby-turn'?b.turn:g.target;return {[id]:{subs:b.players[id].deck.subs.map(c=>c.key)}};}
 if(kind==='target')return {[b.turn]:{target:activeRing(b).filter(x=>x!==b.turn)}};
 if(kind==='stance-turn')return {[b.turn]:{stance:stances(b,b.turn,g.target)}};
 if(kind==='stance-target')return {[g.target]:{stance:stances(b,g.target,b.turn)}};
 return Object.fromEntries([b.turn,g.target].map(id=>[id,{dice:[1,2,3]}]));
}
// Presentation timing only. Selection duration and combat rules are unchanged.
export const FORM_ABILITY_MS=1000;
// Saved legacy windows have no abilityMs and retain their original 1s deadline.
export function transformationStage(w,now){return w?.kind==='transform'?(w.transformation.abilityMs>0&&now<w.deadline-FORM_SHOWCASE_MS?'ability':'form'):null;}
export const FORM_SHOWCASE_MS=1000, TARGET_SHOWCASE_MS=1000, STANCE_SHOWCASE_MS=1500, DRAW_SHOWCASE_MS=2000, DRAW_BATCH_MS=4500, DRAW_DISCARD_MS=3200, LOCK_ON_MS=3500, STANDBY_MS=8000, STANDBY_SHOWCASE_MS=3000;
export const SP_SHOWCASE_MS=4000, SP_CONVERT_AT_MS=2500;
export const stanceShowcaseMs=stance=>stance==='sp'?SP_SHOWCASE_MS:STANCE_SHOWCASE_MS;
export const RESULT_ROLL_MS=600, RESULT_NORMAL_MS=2000, RESULT_IMPACT_MS=1500;
export const PILOT_REMOVE_MS=3200, PILOT_STRIKE_HOLD_MS=1200;
export const KO_SHOW_MS=2100, RESPAWN_SHOW_MS=1100;
export function knockedOutIds(events){return [...new Set(events.flatMap(e=>e.kind==='ko'?[e.victim]:e.kind==='double-ko'?e.ids:[]))];}
export function resultTail(events,players){const ids=knockedOutIds(events);return {koMs:ids.length?KO_SHOW_MS:0,respawnMs:ids.some(id=>players[id]?.hp>0)?RESPAWN_SHOW_MS:0};}
export const RAW_DICE_MS=700, PILOT_EFFECT_MS=2000, CPU_DUEL_SELECTION_MS=1000;
const LEGACY_PILOT_EFFECT_MS=1000;
// Presentation only: replay the already-resolved event stream, never reroll or recalculate combat.
export function presentationEffects(events){const seen=new Set();return events.filter(e=>{if(e.kind==='pilot-conversion')return true;if(e.kind!=='pilot-activation')return false;const key=JSON.stringify([e.owner,e.user,e.pilot,e.cardKey??null]);if(seen.has(key))return false;seen.add(key);return true;});}
// Keep HP events with the actual activation that immediately precedes them. Attack damage is separate.
export function effectPlan(events,selfDamageSequence=false){const normal=[],post=[],impact=[];let afterAttack=false,current=null;for(const e of events){if(e.kind==='attack-result'||e.kind==='pilot-attack'){afterAttack=true;current=null;continue;}const frames=afterAttack?post:normal;if(e.kind==='pilot-conversion'||e.kind==='pilot-activation'){const frame={call:e,changes:[]};frames.push(frame);current=e.kind==='pilot-activation'&&!e.preventedSelfDamage?frame:null;}else if(e.kind==='damage'||e.kind==='heal'){if(e.reason==='ko-reward'){current=null;continue;}if(afterAttack&&['attack','df-rebound'].includes(e.reason)){impact.push(e);current=null;}else if(current){current.changes.push(e);}else{frames.push({call:null,changes:[e]});current=null;}}else if(e.kind!=='normal-roll'){current=null;}}// Preserve the original notice frame (including a triggering Kul card).
 const split=frames=>frames.flatMap(frame=>{
  const self=frame.changes.filter(e=>e.kind==='damage'&&e.reason==='normal-self');
  if(!self.length)return [frame];
  return [{...frame,changes:frame.changes.filter(e=>!self.includes(e)),selfNotices:self},{call:null,changes:self}];
 });
 return {normal:selfDamageSequence?split(normal):normal,post:selfDamageSequence?split(post):post,impact};}
export function normalPresentationMs(events,effectMs=PILOT_EFFECT_MS,selfDamageSequence=false){const n=effectPlan(events,selfDamageSequence).normal.length;return RESULT_NORMAL_MS+(n?RAW_DICE_MS+n*effectMs:0);}
export function postPresentationMs(events,effectMs=PILOT_EFFECT_MS,selfDamageSequence=false){return effectPlan(events,selfDamageSequence).post.length*effectMs;}
export function markFumbleReady(board,roll,resolved=roll){if(!roll)return board;const players={...board.players};for(const [id,faces,final] of [[roll.turn,roll.turnFaces,resolved?.turnFaces],[roll.target,roll.targetFaces,resolved?.targetFaces]])if(players[id]?.special==='Zero&Pain'&&faces?.includes(6)&&faces.length===final?.length&&faces.every((n,i)=>n===final[i]))players[id]={...players[id],specialReady:true};return {...board,players};}
export function applyPresentationBoard(before,frames,changes=[]){const players=Object.fromEntries(Object.entries(before.players).map(([id,p])=>[id,{...p}]));for(const frame of [...frames,{changes}]){const c=frame.call;if(c?.countAfter!==undefined&&players[c.owner]){const p=players[c.owner];p.pilotCounters={...p.pilotCounters,[c.cardKey]:c.countAfter};}for(const e of frame.changes??[]){const p=players[e.id];if(p){p.hp=Math.min(p.maxHp,Math.max(0,p.hp+(e.kind==='heal'?e.amount:-e.amount)));if(p.special==='Anastasiz'&&e.kind==='heal'&&e.amount>0)p.specialReady=true;}}}return {...before,players};}
function legacyDicePresentation(events,w,now){const roll=events.find(e=>e.kind==='normal-roll');const effects=presentationEffects(events);if(!roll||!w?.effectSequence||!effects.length)return {key:'verdict',roll,calls:w?.effectSequence?[]:effects,changed:null};const elapsed=w.normalMs+(w.impactMs??RESULT_IMPACT_MS)+(w.koMs??0)+(w.respawnMs??0)-(w.deadline-now);const index=Math.floor((elapsed-RAW_DICE_MS)/LEGACY_PILOT_EFFECT_MS);if(index>=effects.length)return {key:'verdict',roll,calls:[],changed:null};const a=[...(roll.rawTurn??roll.turnFaces)],b=[...(roll.rawTarget??roll.targetFaces)];for(const e of effects.slice(0,Math.max(0,index+1)))if(e.kind==='pilot-conversion'){const faces=e.id===roll.turn?a:b;for(const i of e.indices)faces[i]=e.to;}const call=effects[index];return {key:index<0?'raw':'effect-'+index,roll:{...roll,turnFaces:a,targetFaces:b,winner:null},calls:call?[call]:[],changed:call?.kind==='pilot-conversion'?call:null};}
export function dicePresentation(events,w,now,stage='normal'){if(w?.effectSequence!==2)return legacyDicePresentation(events,w,now);const roll=events.find(e=>e.kind==='normal-roll'),plan=effectPlan(events,w.selfDamageSequence===true),left=w.deadline-now-(w.koMs??0)-(w.respawnMs??0),postMs=w.postMs??0,effectMs=w.pilotEffectMs??LEGACY_PILOT_EFFECT_MS;let key='verdict',frame=null,frames=[],frameElapsed=0;if(stage==='post'){const i=Math.max(0,Math.min(plan.post.length-1,Math.floor((postMs-left)/effectMs)));frame=plan.post[i];frames=[...plan.normal,{changes:plan.impact},...plan.post.slice(0,i+1)];key='post-'+i;frameElapsed=Math.max(0,postMs-left-i*effectMs);}else if(stage==='impact'){frames=[...plan.normal,{changes:plan.impact}];key='impact';}else if(stage==='normal'){const i=Math.floor((w.normalMs+(w.impactMs??RESULT_IMPACT_MS)+postMs-left-RAW_DICE_MS)/effectMs);frames=plan.normal.slice(0,Math.max(0,i+1));if(plan.normal.length&&i<plan.normal.length){key=i<0?'raw':'effect-'+i;frame=plan.normal[i];frameElapsed=Math.max(0,w.normalMs+(w.impactMs??RESULT_IMPACT_MS)+postMs-left-RAW_DICE_MS-i*effectMs);}}const showcase=!!(w.pilotShowcase&&frame?.call&&frameElapsed<effectMs-1000);if(showcase)frames=frames.slice(0,-1);const a=[...(roll?.rawTurn??roll?.turnFaces??[])],b=[...(roll?.rawTarget??roll?.targetFaces??[])];for(const f of frames){const c=f.call;if(c?.kind==='pilot-conversion'){const faces=c.id===roll.turn?a:b;for(const j of c.indices)faces[j]=c.to;}}return {key:showcase?key+'-card':key,showcase,frameElapsed,effectMs,roll:key==='raw'||key.startsWith('effect-')?{...roll,turnFaces:a,targetFaces:b,winner:null}:roll,calls:frame?.call?[frame.call]:[],changed:!showcase&&frame?.call?.kind==='pilot-conversion'?frame.call:null,frames,selfNotices:showcase?[]:frame?.selfNotices??[],changes:showcase?[]:stage==='impact'?plan.impact:frame?.changes??[],hasEffects:plan.normal.length>0};}
export function resultDuration(events,impactMs=RESULT_IMPACT_MS,{koMs=0,respawnMs=0,selfDamageSequence=false}={}){
 return RESULT_ROLL_MS+normalPresentationMs(events,PILOT_EFFECT_MS,selfDamageSequence)+impactMs+postPresentationMs(events,PILOT_EFFECT_MS,selfDamageSequence)+koMs+respawnMs;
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
  const boss=g.bossIds?.includes(id)===true;
  fixed[id]={};updates[id]={};
  for(const field of Object.keys(fields)){
   if(field==='dice'||field==='form'){const enemy=id===b.turn?g.target:b.turn,finish=field==='dice'?(specialCpuDice(b,id,enemy,rng)??(boss?bossFinishingRoll(b,id,enemy,rng):null)):null;const r=field==='form'&&b.specialTrial?{value:specialCpuForm(b,id,enemy,rng),bag:[...p.formBag]}:finish??selectAuto(p,field==='form',rng);fixed[id][field]=r.value;updates[id][field==='form'?'formBag':'bag']=r.bag;for(const key of ['shieldFinishBag','shieldFinish50Bag'])if(Array.isArray(r[key]))updates[id][key]=r[key];}
   else if(field==='reroll'){
    if(b.spRerollRules){
     const plan=survivalRerollDecision(b,id,g.cards);
     if(redEmperorReservesSp(b,id,boss))fixed[id][field]='keep';
     else if(boss||plan.urgent||plan.value==='keep')fixed[id][field]=plan.value;
     else {const r=ordinaryReroll(b,id,rng,plan);fixed[id][field]=r.value;updates[id].rerollBag=r.bag;}
    }
    else if(boss)fixed[id][field]=bossBurnReroll(b,id,g.cards);
    else if(b.fastRules){const r=ordinaryReroll(b,id,rng);fixed[id][field]=r.value;updates[id].rerollBag=r.bag;}
    else {const f=b.pending.faces,other=b.pending.a===id?b.pending.b:b.pending.a;fixed[id][field]=g.cpuDifficulty==='NORMAL'?'keep':f[id].includes(6)?id:!f[other].includes(6)&&f[other].includes(1)?other:'keep';}
   }
   else if(field==='target'){const fallback=boss?bossTarget(b,id,rng):g.cpuDifficulty==='NORMAL'?neighbours(activeRing(b),id).left:cpuTarget(b,id);fixed[id][field]=b.specialTrial?specialCpuTarget(b,id,fallback):fallback;}
   else if(field==='stance'){const reserved=redEmperorReserveStance(b,id,boss,rng);if(reserved){fixed[id][field]=reserved;updates[id].stanceBag=[...p.stanceBag];continue;}const r=autoStance(p,rng),enemy=kind==='stance-turn'?g.target:b.turn;const selected=!canAvoidSubGil(b,id)?'defense':b.spTurnRules&&!boss?turnSpCpuStance(b,id,enemy,r.value,g.practice,rng):boss?bossStance(b,id,enemy,r.value):(b.fastRules||g.cpuDifficulty==='NORMAL')?r.value:cpuStance(b,id,enemy,r.value);const final=bossPilotDefenseStance(b,id,b.specialTrial?specialCpuStance(b,id,enemy,selected):selected,boss);fixed[id][field]=final;updates[id].stanceBag=final==='sp'?[...p.stanceBag]:r.bag;}
   else if(field==='attack')fixed[id][field]=g.practice?'machine':b.specialTrial?cpuAttackTarget(b,id,g.target,g.cards,{boss}):boss?cpuAttackTarget(b,id,g.target,g.cards,{boss:true}):g.cpuDifficulty==='NORMAL'?'machine':cpuAttackTarget(b,id,g.target,g.cards);
   else if(field==='subs'){
     const enemy=kind==='standby-turn'?g.target:b.turn;
     const skip=!b.fastRules&&(g.practice||g.cpuDifficulty==='NORMAL'||g.cpuDifficulty==='HARD');
     fixed[id][field]=skip?(p.stance!=='defense'&&activeSubCards(selectSubs(p.deck,null)).some(c=>c.pilot==='gil')?cpuStandby(b,id,enemy,{boss}):null):b.fastRules?chooseCpuStandby(b,id,enemy,{boss,practice:g.practice,rng}):cpuStandby(b,id,enemy,{boss});
    }
   else fixed[id][field]=false;
  }
 }
 const human=Object.keys(options).some(id=>!b.players[id].cpu),attentionMs=human&&!g.instantChoices&&!b.fastRules?3000:0;
 // Only automatic choices are shortened. A CPU choosing an attack target has no human decision to await.
 const cpuMs=CPU_DUEL_SELECTION_MS;
 g.window={id:++g.sequence,kind,options,fixed,updates,inputs,openedAt:now,attentionMs,deadline:now+attentionMs+(human?(b.fastRules?5000:((kind.startsWith('standby-')?STANDBY_MS:SELECTION_MS)+(g.instantChoices?3000:0))):cpuMs)};
}
function openShowcase(g,kind,now,duration,showcase){
 g.window={id:++g.sequence,kind,openedAt:now,deadline:now+duration,showcase,options:{},fixed:{},updates:{},inputs:{}};
}
function openInmaLine(g,scene,now){
 openShowcase(g,'inma-dialogue',now,scene.duration,scene);
 const w=g.window;w.options={[g.inmaPlayer]:{dialogue:['next']}};
 w.attentionMs=Array.from(scene.text).length*INMA_CHAR_MS;
 w.deadline=Number.MAX_SAFE_INTEGER-1000000000000;
}
function challengeLine(g,page){
 const line=g.challengeLines?.[page];if(!line)return null;
 return {...line,scene:'intro',page,duration:Array.from(line.text).length*INMA_CHAR_MS+INMA_READ_MS};
}
function openTarget(g,now,rng){
 if(activeRing(g.battle).length===2)afterOpponent(g,neighbours(activeRing(g.battle),g.battle.turn).left,now,rng);else openWindow(g,'target',now,rng);
}
function afterOpponent(g,id,now,rng){
 g.target=id;const before=g.battle.events.length;g.battle=chooseOpponent(g.battle,g.cards,id);
 const draw=g.battle.events.slice(before).find(e=>e.kind==='pilot-draw');
 if(draw)openShowcase(g,'draw-target',now,draw.batch?DRAW_BATCH_MS:draw.discarded?DRAW_DISCARD_MS:DRAW_SHOWCASE_MS,{...draw,duration:draw.batch?DRAW_BATCH_MS:draw.discarded?DRAW_DISCARD_MS:DRAW_SHOWCASE_MS});else openAttackTarget(g,now,rng);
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
 if(draw)openShowcase(g,'draw-turn',now,draw.batch?DRAW_BATCH_MS:draw.discarded?DRAW_DISCARD_MS:DRAW_SHOWCASE_MS,{...draw,duration:draw.batch?DRAW_BATCH_MS:draw.discarded?DRAW_DISCARD_MS:DRAW_SHOWCASE_MS});else openTarget(g,now,rng);
}
// No choice is needed with at most two cards, but vacancies are filled only here.
function standbyNeedsChoice(g,id){const deck=g.battle.players[id].deck;if(deck.subs.length>2)return true;if(g.battle.players[id].cpu&&anastasizPlan(g.battle,id)&&deck.subs.length===2){g.battle=chooseSubPilots(g.battle,id,anastasizStandby(g.battle,id));return false;}if(Array.isArray(deck.activeSubKeys))g.battle=chooseSubPilots(g.battle,id,null);return false;}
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
export function createMatch(entries,cards,now,rng=Math.random,{opening=false,practice=false,speedReroll=false,instantChoices=false,cpuDifficulty=null,fastRules=false,spTurnRules=fastRules,survivalRules=false,spRerollRules=survivalRules&&spTurnRules,challengeStageNumber=null,godEyesPlayer=null,specialTrial=false,adaptiveBossTrial=false,tacticalBossTrial=false,skipBossDialogue=false}={}){
 const g={battle:newBattle(entries,cards,rng,{fastRules,spTurnRules,survivalRules,spRerollRules,specialTrial,adaptiveBossTrial,tacticalBossTrial}),cards:copyPlay(cards),sequence:0,window:null,practice,speedReroll,instantChoices,cpuDifficulty};
 if(!specialTrial&&!practice&&entries.length===3&&challengeStageNumber>=1&&challengeStageNumber<=6&&entries.some(e=>e.id===godEyesPlayer&&!e.cpu))g.battle.godEyesPlayer=godEyesPlayer;
 const bossIds=entries.filter(e=>e.cpu===true&&e.boss===true).map(e=>e.id);if(bossIds.length&&!practice)g.bossIds=bossIds;
 const inma=entries.find(e=>e.cpu===true&&e.boss===true&&e.pilot==='inma');if(inma&&!practice&&opening&&!skipBossDialogue){g.inmaId=inma.id;g.inmaPlayer=entries.find(e=>!e.cpu)?.id;}
 if(!practice&&opening&&challengeStageNumber!==null){
  const stage=challengeStage(challengeStageNumber);
  g.challengeStage=challengeStageNumber;g.inmaPlayer=entries.find(e=>!e.cpu)?.id;
  const cpuFor=pilot=>entries.find(e=>e.cpu&&e.pilot===pilot)?.id;
  g.challengeLines=stage.lines.map(line=>({...line,id:cpuFor(line.pilot)}));
  if(g.challengeLines.some(line=>!line.id))throw Error('missing_challenge_speaker');
  if(challengeStageNumber===11)g.challengeFinal={...FINAL_WIN_LINE,id:cpuFor(FINAL_WIN_LINE.pilot)};
 }
 if(opening)openShowcase(g,'opening',now,openingDuration(g.battle.ring.length),{order:[...g.battle.ring],...(g.inmaId||g.challengeLines?.length?{inmaIntro:true}:{})});else openTurn(g,now,rng);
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
  if(field==='dice'){p.bag=[...w.updates[id].bag];for(const key of ['shieldFinishBag','shieldFinish50Bag'])if(Array.isArray(w.updates[id]?.[key]))p[key]=[...w.updates[id][key]];}
  if(field==='form')p.formBag=[...w.updates[id].formBag];
  if(field==='stance')p.stanceBag=[...w.updates[id].stanceBag];
  if(field==='reroll'&&Array.isArray(w.updates[id]?.rerollBag))p.rerollBag=[...w.updates[id].rerollBag];
  return w.fixed[id][field];
 }
 if(Object.hasOwn(w.inputs[id]??{},field))return w.inputs[id][field];
 if(field==='reroll')return 'keep';
 if(field==='target')return neighbours(activeRing(g.battle),id).left;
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
 if(kind==='speed-reroll'){const actor=b.pending.eligible,selection=choice(g,actor,'reroll',rng),before=publicBoard(b);g.battle=resolveSpeedReroll(b,actor,selection,selection==='keep'?null:rollFaces(b.pending.faces[selection].length,rng),g.cards,rng);return openRollResult(g,before,now,selection==='keep');}
 if(kind==='special-revive'||kind==='special-ko'){const rest=g.window.showcase.remaining??[];if(rest.length){openSpecialRevive(g,rest,now);return true;}return finishRollResult(g,now,rng);}
 if(kind==='god-eyes')return showRollResult(g,g.window.before,g.window.resultEvents??b.events,now,{skipRolling:true});
 if(kind==='opening'){if(g.challengeLines?.length){openInmaLine(g,challengeLine(g,0),now);}else if(g.inmaId){const scene=inmaDialogue(g.inmaId,'intro');openInmaLine(g,scene,now);}else openTurn(g,now,rng);return true;}
 if(kind==='inma-dialogue'){const scene=g.window.showcase;if(g.window.inputs[g.inmaPlayer]?.dialogue!=='next')return false;if(scene.scene==='final'){openShowcase(g,'inma-vanish',now,PILOT_REMOVE_MS,{id:scene.id,pilot:scene.pilot,duration:PILOT_REMOVE_MS});return true;}if(g.challengeLines?.length&&scene.scene==='intro'){const next=challengeLine(g,scene.page+1);if(next)openInmaLine(g,next,now);else if(g.challengeStage>=8)openShowcase(g,'inma-warp',now,INMA_WARP_MS,{id:scene.id,pilot:scene.pilot});else openShowcase(g,'inma-ready',now,ENTRY_HOLD_MS,{id:scene.id});return true;}const next=inmaDialogue(g.inmaId,scene.scene,scene.page+1);if(next)openInmaLine(g,next,now);else if(scene.scene==='intro')openShowcase(g,'inma-warp',now,INMA_WARP_MS,{id:g.inmaId});else g.window=null;return true;}
 if(kind==='inma-vanish'){g.window=null;return true;}
 if(kind==='inma-warp'){openShowcase(g,'inma-ready',now,ENTRY_HOLD_MS,{id:g.window.showcase.id});return true;}
 if(kind==='inma-ready'){openTurn(g,now,rng);return true;}
 if(kind==='draw-turn'){openTarget(g,now,rng);return true;}
 if(kind==='draw-target'){openAttackTarget(g,now,rng);return true;}
 if(kind==='attack-target'){const key=choice(g,b.turn,'attack',rng);commitAttack(g,attackOptions(b).some(c=>(c.kind==='machine'?'machine':c.key)===key)?key:'machine',now,rng);return true;}
 if(kind==='lock-on'){openWindow(g,'stance-turn',now,rng);return true;}
 if(kind==='standby-turn'||kind==='standby-target'){const side=kind==='standby-turn'?'turn':'target',id=side==='turn'?b.turn:g.target;g.battle=chooseSubPilots(b,id,choice(g,id,'subs',rng));if(b.survivalRules){openShowcase(g,'standby-showcase',now,STANDBY_SHOWCASE_MS,{id,side,cards:copyPlay(activeSubCards(g.battle.players[id].deck))});}else if(side==='turn')openStandbyTarget(g,now,rng);else openCombatForms(g,now,rng);return true;}
 if(kind==='standby-showcase'){if(g.window.showcase.side==='turn')openStandbyTarget(g,now,rng);else openCombatForms(g,now,rng);return true;}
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
 if(kind==='target-showcase'){openWindow(g,'stance-turn',now,rng);return true;}
 if(kind==='stance-showcase'){if(g.window.showcase.side==='turn')openWindow(g,'stance-target',now,rng);else openStandby(g,now,rng);return true;}
 if(kind==='stance-turn'){
  // Retain compatibility with already saved combined selection windows.
  const stance=choice(g,b.turn,'stance',rng);
  g.battle=declareStance(b,b.turn,stance);openShowcase(g,'stance-showcase',now,(b.spTurnRules?STANCE_SHOWCASE_MS:stanceShowcaseMs(stance)),{id:b.turn,stance,side:'turn'});return true;
 }
 if(kind==='stance-target'){
  const stance=choice(g,g.target,'stance',rng);g.battle=declareStance(b,g.target,stance);openShowcase(g,'stance-showcase',now,(b.spTurnRules?STANCE_SHOWCASE_MS:stanceShowcaseMs(stance)),{id:g.target,stance,side:'target'});return true;
 }
 const target=g.target,a=choice(g,b.turn,'dice',rng),d=choice(g,target,'dice',rng);
 return resolveRoll(g,target,a,d,now,rng);
}
function resolveRoll(g,target,a,d,now,rng){
 const before=publicBoard(g.battle);
 g.battle=beginStanceDuel(g.battle,target,rollFaces(a,rng),rollFaces(d,rng),g.cards,{rng,speedReroll:g.speedReroll&&(g.battle.fastRules||!g.practice||(!g.battle.players[g.battle.turn].cpu&&stats(g.battle,g.battle.turn).sp>stats(g.battle,target).sp)||(!g.battle.players[target].cpu&&stats(g.battle,target).sp>stats(g.battle,g.battle.turn).sp))});
 return openRollResult(g,before,now);
}
export const SPECIAL_REVIVE_MS=3000;
export function specialReviveFrame(w,now){const elapsed=now-(w.openedAt??w.selectAt??w.deadline-SPECIAL_REVIVE_MS);if(w.showcase?.effectOnly)return elapsed<1000&&w.showcase.call?'effect-ability':'effect-result';if(w.showcase?.counterOnly)return elapsed<1400?'counter':'recovery';return elapsed<900?'fallen':elapsed<1700?'power':!w.showcase?.counter||elapsed<3000?'restored':elapsed<4400?'counter':'recovery';}
// Use the usual two-second pilot ability/result rhythm after the visible hit.
export function specialCounterDuration(step){
 const frames=effectPlan(step.counter?.events??[]).normal.filter(f=>f.changes.some(e=>e.kind==='heal'));
 return 1400+frames.length*PILOT_EFFECT_MS;
}
export function specialCounterBeat(w,now){
 const step=w?.showcase,c=step?.counter;if(!c)return null;
 const elapsed=Math.max(0,now-(w.openedAt??w.selectAt??now));
 if(!step.counterOnly)return elapsed<3000?null:elapsed<4400?{key:'hit',kind:'hit',hp:step.hp,amount:c.amount}:{key:'legacy-heal',kind:'heal',hp:c.ownAfter,amount:c.ownAfter-step.hp};
 if(elapsed<1400)return {key:'hit',kind:'hit',hp:step.hp,amount:c.amount};
 const frames=effectPlan(c.events??[]).normal.filter(f=>f.changes.some(e=>e.kind==='heal'));
 if(!frames.length)return {key:'hit',kind:'hit',hp:step.hp,amount:c.amount};
 const i=Math.min(frames.length-1,Math.floor((elapsed-1400)/PILOT_EFFECT_MS)),frame=frames[i],at=(elapsed-1400)-i*PILOT_EFFECT_MS;
 const amountOf=f=>f.changes.filter(e=>e.kind==='heal'&&e.id===step.id).reduce((n,e)=>n+e.amount,0);
 const before=step.hp+frames.slice(0,i).reduce((n,f)=>n+amountOf(f),0),amount=amountOf(frame),ability=!!frame.call&&at<PILOT_EFFECT_MS-1000;
 return {key:i+':'+(ability?'ability':'heal'),kind:ability?'ability':'heal',hp:before+(ability?0:amount),amount,call:frame.call,elapsed:at};
}
export function specialDisplayReady(board,id,a,b){
 const p=board.players[id];if(!p?.special||p.hp<=0)return false;
 if(['Zero&Pain','Anastasiz'].includes(p.special))return !!p.specialReady;
 const other=id===a?b:id===b?a:null,q=board.players[other];
 return !!(q&&q.hp>0&&p.hp<=q.hp);
}
// Replay actual event order: simultaneous revivals precede counters, and every
// final knockout follows all revival/counter/healing scenes.
// New live settlements interleave lethal damage, immediate revival, counter,
 // further ordinary effects and nested revival in authoritative event order.
 // Older saved settlements still use the compatibility path below.
function immediateSpecialSteps(before,events){
 const hp=Object.fromEntries(Object.entries(before.players).map(([id,p])=>[id,p.hp])),steps=[],sources=new Map(),roll=events.find(e=>e.kind==='normal-roll');
 const snapshot=()=>({...hp});
 const apply=e=>{if(e.kind==='damage'||e.kind==='heal')hp[e.id]=Math.max(0,Math.min(before.players[e.id].maxHp,hp[e.id]+(e.kind==='heal'?e.amount:-e.amount)));};
 const add=step=>steps.push({...step,duelTurn:roll?.turn??before.turn,duelTarget:roll?.target??before.target});
 let started=false,ordinary=[];
 const flush=()=>{
  if(!ordinary.length)return;
  const plan=effectPlan(ordinary,true);
  for(const frame of [...plan.normal,...(plan.impact.length?[{call:null,changes:plan.impact}]:[]),...plan.post]){
   if(!frame.call&&!frame.changes.length&&!frame.selfNotices?.length)continue;
   add({kind:'special-effect',effectOnly:true,call:frame.call,changes:frame.changes,selfNotices:frame.selfNotices??[],hpBefore:snapshot()});
   for(const e of frame.changes)apply(e);
  }
  ordinary=[];
 };
 for(let i=0;i<events.length;i++){
  const e=events[i];
  if(e.kind==='special-revive'){
   flush();started=true;const {counter,...revive}=e;sources.set(e.id,e);
   add({...revive,hpBefore:snapshot()});hp[e.id]=e.hp;
  }else if(started&&e.kind==='damage'&&e.reason==='special-counter'){
   flush();
   const source=sources.get(e.source);
   if(!source){ordinary.push(e);continue;}
   const hpBefore=snapshot(),owned=[e];apply(e);
   // Only adjacent effects from this counter belong to its display. If the
   // hit caused another revival, show that before any later healing.
   while(events[i+1]?.counterOwner===e.source){const next=events[++i];owned.push(next);apply(next);}
   const {counter,...revive}=source;
   add({...revive,counterOnly:true,hp:hpBefore[source.id],hpBefore,counter:{target:e.id,amount:e.amount,before:hpBefore[e.id],after:hp[e.id],ownAfter:hp[source.id],events:owned}});
  }else if(started){ordinary.push(e);}else apply(e);
 }
 flush();
 const ids=knockedOutIds(events);if(ids.length)add({kind:'special-ko',ids,hpBefore:snapshot()});
 return steps;
}
export function specialPresentationSteps(before,events){
 if(events.some(e=>e.kind==='special-revive'&&e.immediate))return immediateSpecialSteps(before,events);
 const hp=Object.fromEntries(Object.entries(before.players).map(([id,p])=>[id,p.hp])),steps=[],revives=events.filter(e=>e.kind==='special-revive'),counters=revives.filter(e=>e.counter);
 const apply=e=>{if(e.kind==='damage'||e.kind==='heal')hp[e.id]=Math.max(0,Math.min(before.players[e.id].maxHp,hp[e.id]+(e.kind==='heal'?e.amount:-e.amount)));};
 for(let i=0;i<events.length;i++){const e=events[i];
  if(e.kind==='special-revive'){const {counter,...revive}=e;steps.push({...revive,hpBefore:{...hp}});hp[e.id]=e.hp;}
  else if(e.kind==='damage'&&e.reason==='special-counter'){
   const source=counters.shift();if(!source){apply(e);continue;}
   steps.push({...source,counterOnly:true,hp:hp[source.id],hpBefore:{...hp}});
   const count=source.counter.events.length;for(const change of events.slice(i,i+count))apply(change);i+=count-1;
  }else apply(e);
 }
 const ids=knockedOutIds(events);if(steps.length&&ids.length)steps.push({kind:'special-ko',ids,hpBefore:{...hp}});
 const roll=events.find(e=>e.kind==='normal-roll');
 return steps.map(step=>({...step,duelTurn:roll?.turn??before.turn,duelTarget:roll?.target??before.target}));
}
export function canAcknowledgeElimination(g,id){
 if(!g?.battle?.survivalRules||!g.battle.eliminated?.includes(id))return false;
 const w=g.window;
 if(['special-revive','special-ko','god-eyes'].includes(w?.kind))return false;
 return w?.kind!=='result'||!!w.before?.eliminated?.includes(id);
}
function openSpecialRevive(g,revives,now){const [first,...remaining]=revives;openShowcase(g,first.kind==='special-ko'?'special-ko':'special-revive',now,first.kind==='special-ko'?KO_SHOW_MS:first.effectOnly?PILOT_EFFECT_MS:first.counterOnly?specialCounterDuration(first):first.counter?5800:SPECIAL_REVIVE_MS,{...first,remaining});return true;}
export const GOD_EYES_MS=3500;
export function godEyesFrame(window,now){
 const start=window.openedAt??window.selectAt??window.deadline-GOD_EYES_MS;
 const elapsed=now-start;
 // Existing saved 3.1s scenes keep their original timeline.
 const extended=window.deadline-start>=GOD_EYES_MS;
 return elapsed<(extended?1300:1100)?'line':elapsed<(extended?2250:1850)?'reveal':elapsed<(extended?2830:2430)?'rolling':'result';
}
function openGodEyez(g,before,scene,resultEvents,now){
 openShowcase(g,'god-eyes',now,GOD_EYES_MS,scene);
 g.window.before=before;
 g.window.resultEvents=resultEvents;
 return true;
}
function openRollResult(g,before,now,skipRolling=false){
 const events=g.battle.events;
 const index=events.findIndex(e=>e.kind==='god-eyes');
 if(index<0)return showRollResult(g,before,events,now,{skipRolling});
 const scene=events[index],resultEvents=events.slice(index+1);
 // In-flight saves from the first GodEyez build have only one roll event.
 if(!resultEvents.some(e=>e.kind==='normal-roll'))return openGodEyez(g,before,scene,events,now);
 const initialEvents=events.slice(0,index);
 const afterFirst=markFumbleReady(applyPresentationBoard(before,effectPlan(initialEvents).normal),initialEvents.find(e=>e.kind==='normal-roll'));
 return showRollResult(g,before,initialEvents,now,{skipRolling,godEyezNext:{scene,resultEvents,afterFirst}});
}
function showRollResult(g,before,events,now,{skipRolling=false,godEyezNext=null}={}){
 const pilotHit=events.find(e=>e.kind==='pilot-attack');
 const style=pilotHit?attackStyle(before.players[pilotHit.id].machine,before.players[pilotHit.id].form,pilotHit.diceCount):null;
 const visual=attackVisual(events,before);
 const attackStyleNow=style??visual?.style;
 let impactMs=godEyezNext||g.battle.phase==='speed-reroll'?0:((style?.endsWith('-heavy')||visual?.heavy)?2300:attackStyleNow?.startsWith('missile-')?1800:RESULT_IMPACT_MS)+(pilotHit?PILOT_REMOVE_MS+PILOT_STRIKE_HOLD_MS:0);
 const specialRevives=events.some(e=>e.kind==='special-revive')?specialPresentationSteps(before,events):[];
 // Present all revivals and final knockouts after the initial duel.
 if(specialRevives.length)events=events.slice(0,events.findIndex(e=>e.kind==='special-revive'));
 const tail=resultTail(events,g.battle.players);
 const selfDamageSequence=events.some(e=>e.kind==='damage'&&e.reason==='normal-self');
 // If damage during dice effects already killed a machine, there is no
 // ordinary attack verdict/impact to wait for before its immediate revival.
 const interrupted=specialRevives.some(e=>e.immediate)&&!events.some(e=>e.kind==='attack-result'||e.kind==='pilot-attack');
 const trim=interrupted?RESULT_NORMAL_MS:0;
 if(interrupted)impactMs=0;
 g.window={
  id:++g.sequence,kind:'result',openedAt:now,
  deadline:now+resultDuration(events,impactMs,{...tail,selfDamageSequence})-trim-(skipRolling?RESULT_ROLL_MS:0),
  before,impactMs,...(pilotHit?{pilotRemoveMs:PILOT_REMOVE_MS}:{}),
  normalMs:normalPresentationMs(events,PILOT_EFFECT_MS,selfDamageSequence)-trim,
  postMs:postPresentationMs(events,PILOT_EFFECT_MS,selfDamageSequence),
  ...(selfDamageSequence?{selfDamageSequence:true}:{}),
  ...(events!==g.battle.events?{resultEvents:events}:{}),
  ...(godEyezNext?{godEyezNext}:{}),...(specialRevives.length?{specialRevives}:{}),
  pilotEffectMs:PILOT_EFFECT_MS,pilotShowcase:true,effectSequence:2,...tail,options:{},fixed:{},updates:{},inputs:{},
 };
 return true;
}
function advanceCore(g,now,rng){
 if(g.window?.kind==='result'){
  if(now<g.window.deadline)return false;
  const next=g.window.godEyezNext;
  if(next)return openGodEyez(g,next.afterFirst,next.scene,next.resultEvents,now);
  const revives=g.window.specialRevives;if(revives?.length)return openSpecialRevive(g,revives,now);
  if(g.battle.phase==='speed-reroll'){openWindow(g,'speed-reroll',now,rng);return true;}
  const reroll=g.battle.events.find(e=>e.kind==='reroll');
  if(reroll){g.target=reroll.target;openStandby(g,now,rng);return true;}
  return finishRollResult(g,now,rng);
 }
 return tickMatch(g,now,rng);
}
function finishRollResult(g,now,rng){
 if(g.battle.winner){if(g.challengeFinal&&g.battle.winner===g.inmaPlayer){const line=g.challengeFinal;openInmaLine(g,{...line,scene:'final',page:0,duration:Array.from(line.text).length*INMA_CHAR_MS+INMA_READ_MS},now);return true;}const ending=g.inmaId?inmaEnding(g.battle.winner,g.inmaId,g.inmaPlayer):null;if(ending){const scene=inmaDialogue(g.inmaId,ending);openInmaLine(g,scene,now);}else g.window=null;}else openTurn(g,now,rng);
 return true;
}
// A social notice is an authoritative phase, never an interruption to a live
// selection or a combat animation. The next choice keeps its full duration.
export const SOCIAL_SHOW_MS=2200,SOCIAL_COOLDOWN_MS=5000;
export function advanceMatch(g,now,rng=Math.random){
 // Restore a manual acknowledgement for a still-active legacy ending.
 // A completed/settled match is never reopened.
 if(g.window?.kind==='inma-dialogue'&&g.window.showcase?.scene!=='intro'&&!g.window.options?.[g.inmaPlayer]?.dialogue){
  const w=g.window;w.options={[g.inmaPlayer]:{dialogue:['next']}};w.inputs??={};w.attentionMs=Array.from(w.showcase.text).length*INMA_CHAR_MS;w.deadline=Number.MAX_SAFE_INTEGER-1000000000000;
 }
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
 let board=w?.kind==='god-eyes'?w.before:w?.godEyezNext?.afterFirst??publicBoard(b);
 const hp=w?.kind==='result'?w.specialRevives?.[0]?.hpBefore:w?.showcase?.hpBefore;
 if(hp)board={...board,players:Object.fromEntries(Object.entries(board.players).map(([pid,p])=>[pid,{...p,hp:hp[pid]??p.hp}]))};
 return {...board,...(g.inmaId?{inmaId:g.inmaId}:{}),...(g.challengeStage?{challengeStage:g.challengeStage}:{}),...(g.cpuDifficulty?{cpuDifficulty:g.cpuDifficulty}:{}),...(b.phase==='speed-reroll'?{speedReroll:{eligible:b.pending.eligible,faces:copyPlay(b.pending.faces)}}:{}),events:w?.kind==='god-eyes'?[]:copyPlay(w?.resultEvents??b.events),window:w?{id:w.id,kind:w.kind,deadline:w.deadline,selectAt:w.openedAt+(w.attentionMs??0),target:g.target??null,options:copyPlay(id==null||b.players[id]?.cpu?{}:w.kind==='attack-target'&&w.options[id]?.attack?{attack:w.options[id].attack.filter(key=>attackOptions(b).some(c=>(c.kind==='machine'?'machine':c.key)===key))}:w.options[id]??{}),submitted:copyPlay(id==null?{}:w.inputs[id]??{}),...(w.kind==='result'&&w.before?{before:copyPlay(w.before),...(w.godEyezNext?{godEyezPrelude:true}:{}),impactMs:w.impactMs??RESULT_IMPACT_MS,...(w.pilotRemoveMs?{pilotRemoveMs:w.pilotRemoveMs}:{}),normalMs:w.normalMs??900,...(w.effectSequence?{effectSequence:w.effectSequence}:{}),...(w.selfDamageSequence?{selfDamageSequence:true}:{}),...(w.pilotEffectMs?{pilotEffectMs:w.pilotEffectMs}:{}),...(w.pilotShowcase?{pilotShowcase:true}:{}),...(w.postMs?{postMs:w.postMs}:{}),...(w.koMs?{koMs:w.koMs}:{}),...(w.respawnMs?{respawnMs:w.respawnMs}:{})}:{}),...(w.kind==='transform'?{transformation:copyPlay(w.transformation)}:{}),...(w.showcase?{showcase:copyPlay(w.showcase)}:{})}:null};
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
