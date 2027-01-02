// Offline only. Mirrors the all-special CPU boss construction, no account or wallet.
import {cards} from './cards-data.mjs';
import {createMatch,advanceMatch} from './deck-play.mjs';
import {specialBossEntries,specialTrialBossDeck,specialTrialBossMachine,SPECIAL_BOSS_PILOTS} from './three-player-stages.mjs';
import {SPECIAL_PILOTS} from './deck-battle.mjs';
import {activePilotCards} from './pilot-deck.mjs';
const skill=Object.fromEntries(Object.entries(SPECIAL_PILOTS).map(([s,p])=>[p,s]));
const rngFor=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const mode=process.argv[3]??'baseline';
const variants={
 baseline:{},
 'inma-gil':{inma:['arts','jake','gil']},
 'emperor-burn':{'emperor-master':['kul-master','cannon','shield']},
 'emperor-full':{'emperor-master':['kul-master','cannon','shield']},
 'full-gil':{inma:['arts','jake','gil'],'emperor-master':['kul-master','cannon','shield']},
 'full-gil-tactics':{inma:['arts','jake','gil'],'emperor-master':['kul-master','cannon','shield']},
 'arkin-ray-cannon':{inma:['arts','jake','gil'],'emperor-master':['kul-master','cannon','shield'],'arkin-master':['inma','ray','cannon']},
 'arkin-gil-cannon':{inma:['arts','jake','gil'],'emperor-master':['kul-master','cannon','shield'],'arkin-master':['inma','gil','cannon']},
 'arkin-inma-kul-gil':{inma:['kul-master','jake','gil'],'emperor-master':['kul-master','cannon','shield'],'arkin-master':['inma','gil','cannon']},
 'arkin-inma-kul-arts':{inma:['kul-master','jake','arts'],'emperor-master':['kul-master','cannon','shield'],'arkin-master':['inma','gil','cannon']},
 'arkin-ray-gil':{inma:['arts','jake','gil'],'emperor-master':['kul-master','cannon','shield'],'arkin-master':['inma','ray','gil']},
 'both':{inma:['arts','jake','gil'],'emperor-master':['kul-master','cannon','shield']},
 'both-tactics':{inma:['arts','jake','gil'],'emperor-master':['kul-master','cannon','shield']},
 'inma-sword':{inma:['arts','bull-master','sword']},
 'inma-cannon':{inma:['arts','bull-master','cannon']},
 'inma-fan':{inma:['arts','bull-master','fan']},
 'emperor-sword':{'emperor-master':['kul-master','oath','sword']},
 'emperor-cannon':{'emperor-master':['kul-master','oath','cannon']},
 'emperor-clean':{'emperor-master':['oath','sword','cannon']}
};
if(!Object.hasOwn(variants,mode))throw Error('invalid variant');
const deckFor=pilot=>variants[mode][pilot]?.flatMap(id=>Array(4).fill(id))??specialTrialBossDeck(cards,pilot);
const all=SPECIAL_BOSS_PILOTS,summary=Object.fromEntries(all.map(p=>[p,{skill:skill[p],games:0,wins:0,unfinished:0,activations:0,gamesActivated:0,rounds:0,durationMs:0,machines:{}}])),groups=[];
const repeats=Number(process.argv[2]??5);
let seed=20270102,total=0,finished=0;
const policy=process.argv[4]??'normal',targetStats=Object.fromEntries(all.map(p=>[p,{machine:0,hunt:0,hits:0,kills:0,huntGames:0,huntGameWins:0}]));
const diagnostic={games:0,wins:0,losses:0,lossSubCounts:{},lossActiveCounts:{},lossSpCounts:{},lossMain:{},lossHealing:{},lossRemovedNames:{},lossNeverRevived:0,lossHadHealInDeathTurn:0,lossNoSubsAndNoMain:0,lossNoHealAndSpSpent:0,lossDrawRemaining:{},lossLethalReasons:{},lossWithKul:0,lossWithoutKul:0,lossHadHunt:0,lossHealingBeforeDeathRoll:true};
const bump=(o,k)=>o[k]=(o[k]??0)+1;
for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++)for(let k=j+1;k<all.length;k++){
 const set=[all[i],all[j],all[k]],wins=Object.fromEntries(set.map(p=>[p,0]));let incomplete=0;
 const orders=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
 for(const order of orders)for(let n=0;n<repeats;n++){
  const ps=order.map(o=>set[o]),rng=rngFor(++seed*971);
  // Keep hypothetical AI forecast randomness separate from real rolls; offline only.
  Math.random=rngFor(seed*7919);
  const entries=specialBossEntries({id:'a'},cards,ps[0],ps.slice(1),rng).map((p,i)=>({...p,id:'p'+i,cpu:true,deck:deckFor(p.pilot),machine:specialTrialBossMachine(p.pilot,p.machine,rng),special:skill[p.pilot]}));
  const g=createMatch(entries,cards,0,rng,{opening:true,speedReroll:true,instantChoices:true,fastRules:true,survivalRules:true,specialTrial:true,skipBossDialogue:true});
  if(['emperor-full','full-gil','full-gil-tactics'].includes(mode)||mode.startsWith('arkin-'))g.battle.offlineFullAnastasiz=true;
  if(mode==='full-gil-tactics'||mode.startsWith('arkin-'))g.battle.offlineInmaGilTactics=true;
  g.battle.offlineInmaTargetPolicy=policy;if(policy==='adaptive')g.battle.offlineInmaAdaptive=true;if(['mixed-defense','jake-pair','jake-three'].includes(policy))g.battle.offlineInmaMixedDefense=true;if(['jake-pair','jake-three'].includes(policy))g.battle.offlineInmaJakePair=true;if(policy==='jake-three')g.battle.offlineInmaJakeThree=true;const byId=Object.fromEntries(entries.map(p=>[p.id,p.pilot])),hunters=new Set();
  const emp=entries.find(p=>p.pilot==='emperor-master')?.id;let death=null,healedTurn=false;
  const count=Object.fromEntries(entries.map(p=>[p.id,0]));let now=0,lastEvents=null;
  for(let n=0;g.window&&n<6000;n++){
   const w=g.window,before=g.battle.round,pre=emp?g.battle.players[emp]:null;now=w.deadline;if(!advanceMatch(g,now,rng))throw Error('stuck '+w.kind);
   if(g.window&&g.window!==w&&['target-showcase','lock-on'].includes(g.window.kind)){const id=g.battle.turn,kind=g.window.kind==='lock-on'?'hunt':'machine';targetStats[byId[id]][kind]++;if(kind==='hunt')hunters.add(id);}
   if(g.battle.events!==lastEvents&&['duel','speed-reroll'].includes(w.kind)){
    for(const e of g.battle.events){if(e.kind==='pilot-attack'&&byId[e.id])targetStats[byId[e.id]].hits++;if(e.kind==='ko'&&byId[e.killer])targetStats[byId[e.killer]].kills++;}
    for(const e of g.battle.events){if((e.kind==='god-eyes'||e.kind==='special-revive')&&e.special&&Object.hasOwn(count,e.id))count[e.id]++;if(e.kind==='heal'&&e.id===emp&&e.amount>0)healedTurn=true;}
    if(emp&&!death&&g.battle.players[emp].hp===0){const p=g.battle.players[emp],active=activePilotCards(pre.deck,pre.spUsed).map(c=>c.pilot),healers=new Set(['emperor','emperor-master','kul-master','oath','jake']);death={subs:p.deck.subs.length,active:active.length-Number(!!pre.deck.main&&!pre.spUsed),sp:p.spTurns??0,main:p.deck.main?(p.spUsed?'spent':'active'):'removed',healing:active.some(k=>healers.has(k)),removed:p.deck.banishedNames,draw:p.deck.drawPile.length,healedTurn,lethal:g.battle.events.findLast(e=>e.kind==='damage'&&e.id===emp&&e.lethal)?.reason??'unknown',revivals:count[emp]};}
    if(before!==g.battle.round)healedTurn=false;
   }
   lastEvents=g.battle.events;
  }
  total++;const winner=g.window?null:g.battle.winner;if(winner){finished++;wins[entries.find(p=>p.id===winner).pilot]++;}else incomplete++;
  for(const id of hunters){targetStats[byId[id]].huntGames++;if(winner===id)targetStats[byId[id]].huntGameWins++;}
  if(emp&&winner){diagnostic.games++;if(winner===emp)diagnostic.wins++;else{diagnostic.losses++;if(!death)throw Error('missing death snapshot');bump(diagnostic.lossSubCounts,death.subs);bump(diagnostic.lossActiveCounts,death.active);bump(diagnostic.lossSpCounts,death.sp);bump(diagnostic.lossMain,death.main);bump(diagnostic.lossHealing,death.healing?'available':'none');bump(diagnostic.lossDrawRemaining,death.draw);bump(diagnostic.lossLethalReasons,death.lethal);for(const name of death.removed)bump(diagnostic.lossRemovedNames,name);diagnostic.lossNeverRevived+=Number(!death.revivals);diagnostic.lossHadHealInDeathTurn+=Number(death.healedTurn);diagnostic.lossNoSubsAndNoMain+=Number(!death.subs&&death.main!=='active');diagnostic.lossNoHealAndSpSpent+=Number(!death.healing&&death.main==='spent');diagnostic.lossHadHunt+=Number(death.removed.length>0);if(set.includes('kul-master'))diagnostic.lossWithKul++;else diagnostic.lossWithoutKul++;}}
  for(const p of entries){const a=summary[p.pilot],m=a.machines[p.machine]??={games:0,wins:0,unfinished:0};a.games++;m.games++;a.activations+=count[p.id];a.gamesActivated+=Number(count[p.id]>0);if(!winner){a.unfinished++;m.unfinished++;}else{a.wins+=Number(winner===p.id);m.wins+=Number(winner===p.id);a.rounds+=g.battle.round;a.durationMs+=now;}}
 }
 groups.push({set,games:orders.length*repeats,uncompleted:incomplete,wins});
 console.log('GROUP '+JSON.stringify(groups.at(-1)));
}
console.log('EMPEROR_DIAGNOSTIC '+JSON.stringify({mode,policy,total,finished,diagnostic,summary,targetStats}));
