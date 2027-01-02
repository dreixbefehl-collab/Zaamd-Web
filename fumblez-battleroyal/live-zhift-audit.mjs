// Audit the exact deployed owner-trial CPU service, not a variant engine.
import {cards as baseCards} from './cards-data.mjs';
const zechsAdaptive=process.argv[7]==='adaptive',inmaThreshold=process.argv[10]==='baseline'?null:Number(process.argv[10]??350),cards={...baseCards,offlineTacticalRevision:process.argv[13]==='tactical',offlineZechsAdaptive:zechsAdaptive,...(inmaThreshold===null?{}:{offlineInmaThreshold:inmaThreshold})};
import {specialOwnerCpuPreviewRequest,specialTrialKey} from './cpu-service.mjs';
import {SPECIAL_BOSS_PILOTS} from './three-player-stages.mjs';
import {SPECIAL_PILOTS} from './deck-battle.mjs';
import {normalWinner} from './dice.mjs';
const skills=Object.fromEntries(Object.entries(SPECIAL_PILOTS).map(([s,p])=>[p,s]));
const rngFor=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const repeats=Number(process.argv[2]??5),all=SPECIAL_BOSS_PILOTS,mix=Number(process.argv[4]??.6),policy=process.argv[5]??'arkin';
const emperorAdaptive=process.argv[9]==='emperor',empDiag={games:0,wins:0,firstOut:0,revivals:0,reviveHp:{},restoredCards:0,restoredMain:0,dice:{},stances:{},pairs:{},lastSpUsed:0,rerollChoices:{},deathReasons:{},finish50Dice:{},finish100Pairs:{},recoveryEvents:0};
const inmaDiag={games:0,wins:0,firstOut:0,activations:0,heals:0,dice:{},stances:{},pairs:{},lowPairs:{},highPairs:{},huntPairs:{},huntDice:{},huntStances:{},finish50Pairs:{},finish100Pairs:{},finishDice:{},reroll:{}};
const arkinDiag={games:0,wins:0,activations:0,firstOut:0,dice:{},stances:{},pairs:{},chargePairs:{},finishPairs:{},huntPairs:{},huntDice:{},huntStances:{},lastSpUsed:0};
const kulByMachine=Object.fromEntries(['騎','王','帝'].map(m=>[m,{games:0,wins:0,firstOut:0,revivals:0,reviveHp:{},dice:{},stances:{},pairs:{},forms:{}}]));
let seed=Number(process.argv[3]??20270102),total=0,finished=0;
const sums=Object.fromEntries(all.map(p=>[p,{games:0,wins:0,firstOut:0}]));
const diag={forms:{},formsByDice:{},stances:{},huntStances:{},normalStances:{},firstDuel:{},diceViolations:0,stanceViolations:0,games:0,firstOut:0,activationGames:0,winsActivated:0,winsUnactivated:0,activations:0,convertedWin:0,convertedTie:0,convertedLoss:0,rolledSix:0,lossBeforeAnyActivation:0,lossReasons:{},pairs:{},initialDiceCounts:{},rollSizes:{},hpAtFirstActivation:[],unfinished:0};
const targetDiag=Object.fromEntries(['inma','arkin-master','bull-master','kul-master','emperor-master'].map(p=>[p,{decisions:0,eligible:0,violations:0,noEligible:0,notHighest:0,chosen:{}}]));
const bump=(o,k)=>o[k]=(o[k]??0)+1;
const draft={machine:'士',pilot:'arts',deck:Array(12).fill('arts'),counts:[3,3,3],formCounts:[3,3,3],defenseCount:5};
const orders=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++)for(let k=j+1;k<all.length;k++){
 const group=[all[i],all[j],all[k]],wins=Object.fromEntries(group.map(p=>[p,0]));
 let unfinished=0;
 for(const order of orders)for(let n=0;n<repeats;n++){
  const ps=order.map(o=>group[o]),ids=['owner','bot-1','bot-2'],byId=Object.fromEntries(ids.map((id,i)=>[id,ps[i]]));
  const data=new Map([['players',[{id:'owner',chips:30}]]]),tx={get:async k=>data.get(k),put:async(k,v)=>{data.set(k,v);},delete:async k=>data.delete(k)};
  // Production service defaults to Math.random; forecasts and actual rolls use the same stream.
  const rng=rngFor(++seed*971);Math.random=rng;
  const opts={cards,allowedPilots:cards.pilots.map(p=>p.id),playerKey:'players',ownerId:'owner',specialMode:'all',newId:()=> 'match',random:rng};
  let r=await specialOwnerCpuPreviewRequest(tx,{id:'owner'},{mode:'start',draft,special:skills[ps[0]],cpuSpecials:ps.slice(1).map(p=>skills[p]),selfBoss:ps[0],cpuBosses:ps.slice(1),selfCpu:true},0,opts);
  if(r.status!==200)throw Error(JSON.stringify(r));
  const key=specialTrialKey('owner','all'),blue=ids[ps.indexOf('bull-master')],g=data.get(key).match.state;
  // Release engine configures all policies itself.
  g.battle.offlineHighestTarget=['highest','all-highest'].includes(process.argv[12]);
  g.battle.offlineHighestAll=process.argv[12]==='all-highest';
  g.battle.offlineReviveRebalance=['adjusted','forms','tactical'].includes(process.argv[13]);
  g.battle.offlineBlueFormRatio=['forms','tactical'].includes(process.argv[13]);
  g.battle.offlineTacticalRevision=process.argv[13]==='tactical';
  const inma=ids[ps.indexOf('inma')];
  const emp=ids[ps.indexOf('emperor-master')];let empDeath=null;
  const kul=ids[ps.indexOf('kul-master')],km=kul?kulByMachine[g.battle.players[kul].machine]:null,arkin=ids[ps.indexOf('arkin-master')];
  if(g.bossIds?.length!==3||!g.battle.specialTrial||!g.battle.survivalRules||!g.battle.spRerollRules)throw Error('not deployed boss setup');
  for(const id of ids){const p=g.battle.players[id];if(!p.cpu||p.special!==skills[byId[id]]||p.deck.main.pilot!==byId[id])throw Error('wrong boss');}
  let activation=0,firstOut=[],death=null,blueDuelCount=0;
  for(let step=0;g.window&&step<6000;step++){
   const w=g.window,before=g.battle,pre=blue?before.players[blue]:null,active=pre?pre.deck.subs.filter(c=>(pre.deck.activeSubKeys??pre.deck.subs.slice(0,2).map(x=>x.key)).includes(c.key)).map(c=>c.pilot).sort():[];
   if(w.kind==='target'){const id=before.turn,chosen=w.fixed[id]?.target,d=targetDiag[byId[id]];if(d&&chosen){d.decisions++;const maxHp=Math.max(...before.ring.filter(x=>x!==id&&before.players[x].hp>0).map(x=>before.players[x].hp));if(before.players[chosen].hp<maxHp)d.notHighest++;const own=before.players[id].hp,eligible=before.ring.filter(x=>x!==id&&before.players[x].hp>0&&before.players[x].hp>=own);if(eligible.length){d.eligible++;if(!eligible.includes(chosen))d.violations++;}else d.noEligible++;bump(d.chosen,before.players[chosen].hp>=own?'equalOrHigher':'lower');}}
   if(inma&&w.kind==='duel'&&w.fixed[inma]?.dice){const p=before.players[inma],q=before.players[before.turn===inma?before.deckTarget:before.turn],pair=(p.deck.activeSubKeys?p.deck.activeSubKeys.map(k=>p.deck.subs.find(c=>c.key===k)).filter(Boolean):p.deck.subs.slice(0,2)).map(c=>c.pilot).sort().join('+'),dice=w.fixed[inma].dice; bump(inmaDiag.dice,dice);bump(inmaDiag.stances,p.stance);bump(inmaDiag.pairs,pair);if(before.turn!==inma&&before.deckTarget===inma&&before.attackTarget?.kind==='pilot'){bump(inmaDiag.huntPairs,pair);bump(inmaDiag.huntDice,dice);bump(inmaDiag.huntStances,p.stance);}else if(before.turn===inma&&q?.hp<=100&&before.attackTarget?.kind!=='pilot'){bump(q.hp<=50?inmaDiag.finish50Pairs:inmaDiag.finish100Pairs,pair);bump(inmaDiag.finishDice,dice);}else bump(p.hp<=q.hp?inmaDiag.lowPairs:inmaDiag.highPairs,pair);}
   if(inma&&w.kind==='speed-reroll'&&w.fixed[inma]?.reroll){const v=w.fixed[inma].reroll;bump(inmaDiag.reroll,v==='keep'?'keep':v===inma?'self':'enemy');}
   if(emp&&w.kind==='duel'&&w.fixed[emp]?.dice){const p=before.players[emp],q=before.players[before.turn===emp?before.deckTarget:before.turn],pair=(p.deck.activeSubKeys?p.deck.activeSubKeys.map(k=>p.deck.subs.find(c=>c.key===k)).filter(Boolean):p.deck.subs.slice(0,2)).map(c=>c.pilot).join('+');bump(empDiag.dice,w.fixed[emp].dice);bump(empDiag.stances,p.stance);bump(empDiag.pairs,pair);if(before.turn===emp&&q?.hp===50)bump(empDiag.finish50Dice,w.fixed[emp].dice);if(before.turn===emp&&q?.hp===100)bump(empDiag.finish100Pairs,pair);}
   if(emp&&w.kind==='speed-reroll'&&w.fixed[emp]?.reroll){const p=before.players[emp],v=w.fixed[emp].reroll;bump(empDiag.rerollChoices,(p.spTurns===2?'last:':'early:')+(v==='keep'?'keep':v===emp?'self':'enemy'));}
   if(arkin&&w.kind==='duel'&&w.fixed[arkin]?.dice){const p=before.players[arkin],q=before.players[before.turn===arkin?before.deckTarget:before.turn],pair=p.deck.subs.filter(c=>(p.deck.activeSubKeys??p.deck.subs.slice(0,2).map(x=>x.key)).includes(c.key)).map(c=>c.pilot).sort().join('+');bump(arkinDiag.dice,w.fixed[arkin].dice);bump(arkinDiag.stances,p.stance);bump(arkinDiag.pairs,pair);if(q?.hp>=350&&p.hp<=q.hp)bump(arkinDiag.chargePairs,pair);if(before.turn===arkin&&q?.hp<=100)bump(arkinDiag.finishPairs,pair);if(before.turn!==arkin&&before.deckTarget===arkin&&before.attackTarget?.kind==='pilot'){bump(arkinDiag.huntPairs,pair);bump(arkinDiag.huntDice,w.fixed[arkin].dice);bump(arkinDiag.huntStances,p.stance);}}
   if(km&&w.kind==='duel'&&w.fixed[kul]?.dice){const p=before.players[kul];bump(km.dice,w.fixed[kul].dice);bump(km.stances,p.stance);bump(km.forms,p.form);bump(km.pairs,p.deck.subs.filter(c=>(p.deck.activeSubKeys??p.deck.subs.slice(0,2).map(x=>x.key)).includes(c.key)).map(c=>c.pilot).sort().join('+'));}
   if(blue&&w.kind==='duel'&&w.fixed[blue]?.dice){const p=before.players[blue],q=before.players[before.turn===blue?before.deckTarget:before.turn],hunt=before.turn!==blue&&before.deckTarget===blue&&before.attackTarget?.kind==='pilot',dice=w.fixed[blue].dice;const rel=p.hp>q.hp?'higher':p.hp===q.hp?'equal':'lower';bump(diag.forms,p.form);bump(diag.formsByDice,p.form+':'+dice);bump(diag.stances,p.stance);bump(hunt?diag.huntStances:diag.normalStances,p.stance);if(!blueDuelCount++)bump(diag.firstDuel,rel+':'+dice+':'+p.hp+'/'+q.hp);if(!before.offlineTacticalRevision&&(rel==='higher'?dice!==(before.offlineReviveRebalance?2:1):![2,3].includes(dice)))diag.diceViolations++;if(p.stance!==(hunt?'attack':'defense'))diag.stanceViolations++;}
   r=await specialOwnerCpuPreviewRequest(tx,{id:'owner'},{mode:'read'},w.deadline,opts);
   if(r.status!==200)throw Error(JSON.stringify(r));
   const b=g.battle;if(!firstOut.length&&b.eliminated?.length)firstOut=[...b.eliminated];
   if(inma&&b.events!==before.events&&['duel','speed-reroll'].includes(w.kind)){inmaDiag.activations+=b.events.filter(e=>e.kind==='god-eyes'&&e.id===inma&&e.special==='GodEyez').length;inmaDiag.heals+=b.events.filter(e=>e.kind==='heal'&&e.id===inma&&e.amount>0).length;}
   if(emp&&b.events!==before.events&&['duel','speed-reroll'].includes(w.kind)){for(const e of b.events.filter(e=>e.kind==='special-revive'&&e.id===emp&&e.special==='Anastasiz')){empDiag.revivals++;bump(empDiag.reviveHp,e.hp);empDiag.restoredCards+=e.restored??0;empDiag.restoredMain+=Number(!!e.mainRestored);}empDiag.lastSpUsed+=b.events.filter(e=>e.kind==='sp-spent'&&e.id===emp).length;empDiag.recoveryEvents+=b.events.filter(e=>e.kind==='heal'&&e.id===emp&&e.amount>0).length;if(!empDeath&&b.players[emp].hp===0)empDeath=b.events.findLast(e=>e.kind==='damage'&&e.id===emp&&e.lethal)?.reason??'unknown';}
   if(arkin&&b.events!==before.events&&['duel','speed-reroll'].includes(w.kind)){arkinDiag.activations+=b.events.filter(e=>e.kind==='god-eyes'&&e.id===arkin&&e.special==='ZechsFever').length;arkinDiag.lastSpUsed+=b.events.filter(e=>e.kind==='sp-spent'&&e.id===arkin).length;}
   if(km&&b.events!==before.events&&['duel','speed-reroll'].includes(w.kind))for(const e of b.events.filter(e=>e.kind==='special-revive'&&e.id===kul&&e.special==='Zero&Pain')){km.revivals++;bump(km.reviveHp,e.hp);}
   if(blue&&b.events!==before.events&&['duel','speed-reroll'].includes(w.kind)){
    const es=b.events;
    const initial=es.find(e=>e.kind==='normal-roll');
    if(initial&&(initial.turn===blue||initial.target===blue)){
     bump(diag.pairs,active.join('+'));bump(diag.initialDiceCounts,(initial.turn===blue?initial.turnFaces:initial.targetFaces).length);
    }
    for(let z=0;z<es.length;z++){const e=es[z];if(e.kind!=='god-eyes'||e.id!==blue||e.special!=='Zhift')continue;
     if(!activation)diag.hpAtFirstActivation.push(pre.hp);
     activation++;diag.activations++;bump(diag.rollSizes,e.faces.length);diag.rolledSix+=Number(e.faces.includes(6));
     const roll=es.slice(z+1).find(x=>x.kind==='normal-roll');
     if(roll){const own=roll.turn===blue?roll.turnFaces:roll.targetFaces,other=roll.turn===blue?roll.targetFaces:roll.turnFaces;const result=normalWinner(own,other);diag[result==='a'?'convertedWin':result==='b'?'convertedLoss':'convertedTie']++;}
    }
    if(!death&&b.players[blue].hp===0)death=es.findLast(e=>e.kind==='damage'&&e.id===blue&&e.lethal)?.reason??'unknown';
   }
  }
  const winner=g.window?null:g.battle.winner;total++;if(winner){finished++;wins[byId[winner]]++;}else unfinished++;
  for(const id of ids){const s=sums[byId[id]];s.games++;s.wins+=Number(winner===id);s.firstOut+=Number(firstOut.includes(id));}
  if(inma){inmaDiag.games++;inmaDiag.wins+=Number(winner===inma);inmaDiag.firstOut+=Number(firstOut.includes(inma));}
  if(emp){empDiag.games++;empDiag.wins+=Number(winner===emp);empDiag.firstOut+=Number(firstOut.includes(emp));if(winner&&winner!==emp)bump(empDiag.deathReasons,empDeath??'unknown');}
  if(arkin){arkinDiag.games++;arkinDiag.wins+=Number(winner===arkin);arkinDiag.firstOut+=Number(firstOut.includes(arkin));}
  if(km){km.games++;km.wins+=Number(winner===kul);km.firstOut+=Number(firstOut.includes(kul));}
  if(blue){diag.games++;diag.firstOut+=Number(firstOut.includes(blue));diag.activationGames+=Number(activation>0);diag.winsActivated+=Number(winner===blue&&activation>0);diag.winsUnactivated+=Number(winner===blue&&!activation);diag.lossBeforeAnyActivation+=Number(winner&&winner!==blue&&!activation);diag.unfinished+=Number(!winner);if(winner&&winner!==blue)bump(diag.lossReasons,death??'unknown');}
 }
 console.log('GROUP '+JSON.stringify({group,wins,unfinished,games:orders.length*repeats}));
}
const hs=diag.hpAtFirstActivation;diag.meanHpAtFirstActivation=hs.length?hs.reduce((a,b)=>a+b,0)/hs.length:null;delete diag.hpAtFirstActivation;
console.log('LIVE_AUDIT '+JSON.stringify({balancePolicy:process.argv[13],targetPolicy:process.argv[12],targetDiag,zeroRevivePolicy:process.argv[11],zeroInitialHp:process.argv[11]==='initial',inmaThreshold,inmaHpPolicy:inmaThreshold===null?'baseline':'relative',inmaDiag,emperorAdaptive,empDiag,zechsAdaptive,zechsHunt:process.argv[8]==='hunt',arkinDiag,mix,policy,kingTwoShare:Number(process.argv[6]??.6),total,finished,sums,kulByMachine,diag}));
