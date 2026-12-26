import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import * as engine from './deck-battle.mjs';
const cards=JSON.parse(readFileSync(new URL('./cards.json',import.meta.url),'utf8'));
function checks(e,cards,assert,throws){
 const start=cards.pilots.filter(p=>p.chipPrice===0).map(p=>p.id);const ordered=['gil','gil',...start.filter(x=>x!=='gil'&&x!=='ray')];const machine=cards.machines[0].name;
 const make=(n=3)=>e.newBattle(Array.from({length:n},(_,i)=>({id:'p'+i,machine,pilot:i===0?'gil':'bull',deck:i===0?ordered:start})),cards,()=>0.9999);
 let m=make();const a=m.turn,b=m.ring[1],ring=m.ring.join();assert(m.players[a].deck.drawPile.length===12,'initial deck');
 m=e.drawTurn(m,cards);assert(m.players[a].deck.drawPile.length===11,'draw once');throws(()=>e.drawTurn(m,cards),'no duplicate turn draw');
 m=e.chooseOpponent(m,cards,b);assert(m.players[b].deck.drawPile.length===11,'target draw');throws(()=>e.chooseOpponent(m,cards,b),'no duplicate target draw');
 m=e.chooseAttackTarget(m);assert(!('drawPile' in e.publicDeckCombat(m).players[a].deck),'private draw pile');
 const x=m.players[a];x.deck.subs.push(x.deck.drawPile.shift());assert(e.pilotIds(m,a).join()==='gil,gil,gil','triple gil');assert(e.stats(m,a).df===x.df+150,'triple defense');
 assert(e.pilotOrder(m,a,b).filter(q=>q.user===a).map(q=>q.cardKey).join()==='main,sub-0,sub-1','card effect order');
 x.deck.subs.push(x.deck.drawPile.shift());m=e.chooseSubPilots(m,a,['sub-2','sub-1']);assert(e.pilotIds(m,a).join()==='gil,arkin,gil','standby selection');
 const removed=e.removeTargetPilot(m,cards,a,'sub-0');assert(removed.players[a].deck.main===null,'main removed through reserve');assert(removed.players[a].deck.grave.length===3,'all same-name cards removed');throws(()=>e.declareStance(removed,a,'sp'),'SP unavailable without main');assert(removed.ring.join()===ring,'fixed seating');
 let n=make();n=e.drawTurn(n,cards);n=e.chooseOpponent(n,cards,n.ring[1]);n=e.chooseAttackTarget(n);let t=n.turn,u=n.deckTarget;n.players[u].hp=1;const deckBefore=JSON.stringify(n.players[u].deck);n=e.declareStance(n,t,'attack');n=e.declareStance(n,u,'attack');n=e.beginStanceDuel(n,u,[2,3],[2]);assert(n.phase==='ready'&&n.ring.join()===ring&&n.turn===u,'KO skips hunt and proceeds fixed order');assert(JSON.stringify(n.players[u].deck)===deckBefore,'respawn deck persists');assert(n.players[u].hp===n.players[u].initialHp,'HP restored');
 let two=make(2);two=e.drawTurn(two,cards);two=e.chooseOpponent(two,cards,two.ring[1]);two=e.chooseAttackTarget(two);let v=two.turn,w=two.deckTarget;two.players[w].hp=1;two=e.declareStance(two,v,'attack');two=e.declareStance(two,w,'attack');two=e.beginStanceDuel(two,w,[2,3],[2]);assert(two.winner===null&&two.scores[v]===1&&two.players[w].hp===two.players[w].initialHp,'1v1 first KO respawns');
}
test('deck combat foundation',()=>checks(engine,cards,(ok,msg)=>assert.ok(ok,msg),(fn,msg)=>assert.throws(fn,undefined,msg)));

function targetChecks(e,cards,check,throws){
 const start=cards.pilots.filter(x=>x.chipPrice===0).map(x=>x.id), deck=['gil','gil',...start.filter(x=>x!=='gil'&&x!=='ray')], machine=cards.machines[0].name;
 function setup(){let s=e.newBattle([{id:'a',machine,pilot:'bull'},{id:'b',machine,pilot:'gil',deck},{id:'c',machine,pilot:'bull'}],cards,()=>0.9999);s=e.drawTurn(s,cards);s=e.chooseOpponent(s,cards,'b');s.players.b.deck.subs.push(s.players.b.deck.drawPile.shift());return s;}
 let s=setup();s.players.b.deck.subs.push(s.players.b.deck.drawPile.shift());check(e.attackOptions(s).map(c=>c.key??'machine').join()==='machine,sub-0,sub-1','machine and two active subs only');throws(()=>e.chooseAttackTarget(s,{kind:'pilot',key:'sub-2'}),'no reserve targeting');throws(()=>e.chooseAttackTarget(s,{kind:'pilot',key:'main'}),'no main targeting');throws(()=>e.chooseAttackTarget(s,{kind:'pilot',key:'fake'}),'no unknown target');s=e.chooseAttackTarget(s,{kind:'pilot',key:'sub-1'});throws(()=>e.chooseAttackTarget(s),'no second target');s=e.declareStance(s,'a','attack');s=e.declareStance(s,'b','defense');const hp=s.players.b.hp;const scores=JSON.stringify(s.scores);const original=s;s=e.beginStanceDuel(s,'b',[2,3],[2],cards);check(s.players.b.hp===hp,'pilot attack no machine attack damage');check(s.players.b.deck.main===null&&s.players.b.deck.grave.length===3,'all three gil removed');check(JSON.stringify(s.scores)===scores,'no points');check(s.events.some(x=>x.kind==='pilot-attack'&&x.diceCount===2),'attack presentation metadata');check(s.players.b.deck.banishedNames.includes('ギル・ターク'),'name persisted');throws(()=>e.declareStance(s,'b','sp'),'SP permanently unavailable');check(original.players.b.deck.main!==null,'immutable prior');
 let q=setup();q=e.chooseAttackTarget(q,{kind:'pilot',key:'sub-0'});q=e.declareStance(q,'a','attack');q=e.declareStance(q,'b','attack');q.players.a.hp=1;q=e.beginStanceDuel(q,'b',[2],[2,3],cards);check(q.scores.b===1&&q.players.a.hp===q.players.a.initialHp,'counterattack normal KO');check(q.players.b.deck.main!==null&&q.players.b.deck.grave.length===0,'failed removal');check(q.ring.join()==='a,b,c','fixed seats after counterattack');
 let t=setup();t=e.chooseAttackTarget(t,{kind:'pilot',key:'sub-0'});t=e.declareStance(t,'a','attack');t=e.declareStance(t,'b','attack');const left=t.players.a.deck.drawPile.length;t=e.beginStanceDuel(t,'b',[2],[2],cards);check(t.events.some(x=>x.kind==='reroll'),'tie');check(t.attackTarget.key==='sub-0'&&t.players.a.deck.drawPile.length===left,'reroll preserves target and no extra draw');t=e.beginStanceDuel(t,'b',[2,3],[2],cards);check(t.players.b.deck.main===null,'reroll attack resolves');
 let u=setup();u=e.chooseAttackTarget(u);u=e.declareStance(u,'a','attack');u=e.declareStance(u,'b','attack');const prev=u.players.b.hp;u=e.beginStanceDuel(u,'b',[2,3],[2],cards);check(u.players.b.hp<prev||u.scores.a===1,'machine attack unchanged');check(u.players.b.deck.main!==null,'machine attack does not remove pilots');
}
test('pilot attacks, counterattacks and rerolls',()=>targetChecks(engine,cards,(ok,msg)=>assert.ok(ok,msg),(fn,msg)=>assert.throws(fn,undefined,msg)));

function inmaChecks(e,cards,check,throws){
 const start=cards.pilots.filter(x=>x.chipPrice===0).map(x=>x.id),deck=['inma','inma',...start.slice(0,10)],machine=cards.machines[0].name;
 function setup(pilot='inma'){let s=e.newBattle([{id:'a',machine,pilot,deck,unlocked:['inma']},{id:'b',machine,pilot:'bull'}],cards,()=>0.9999);s=e.drawTurn(s,cards);s=e.chooseOpponent(s,cards,'b');s.players.a.deck.subs.push(s.players.a.deck.drawPile.shift(),s.players.a.deck.drawPile.shift());return s;}
 function declare(s,choice){s=e.chooseAttackTarget(s,choice);s=e.declareStance(s,'a','attack');return e.declareStance(s,'b','attack');}
 let s=declare(setup());s=e.beginStanceDuel(s,'b',[6],[6],cards);check(s.events.some(x=>x.kind==='reroll'),'INMA tie');check(s.players.a.pilotCounters.main===3&&s.players.a.pilotCounters['sub-0']===0&&s.players.a.pilotCounters['sub-1']===0,'three active INMA stack one six into one shared count of three');
 check(Object.keys(e.publicDeckCombat(s).players.a.pilotCounters).join()==='main','only top counter visible');
 s=e.chooseSubPilots(s,'a',['sub-1','sub-2']);check(s.players.a.pilotCounters['sub-0']===0&&s.players.a.pilotCounters['sub-1']===0&&s.players.a.pilotCounters.main===3,'top counter remains');
 s=e.chooseSubPilots(s,'a',['sub-0','sub-1']);check(e.publicDeckCombat(s).players.a.pilotCounters['sub-0']===undefined,'reactivated starts zero');
 let t=declare(setup());const base=t.players.a.attack[1];t=e.beginStanceDuel(t,'b',[6,2],[6],cards);const attack=t.events.find(x=>x.kind==='attack-result');
 check(attack?.attack===Math.min(650,base+150),'three active INMA add 150 on same successful attack');
 check(t.events.filter(x=>x.kind==='pilot-activation'&&x.pilot==='inma'&&x.bonus===150).length===1,'one current-roll attack bonus event');
 check(['main','sub-0','sub-1'].every(k=>t.players.a.pilotCounters[k]===0),'consume all three counters');
 let u=declare(setup(),{kind:'pilot',key:'sub-0'});u=e.beginStanceDuel(u,'b',[6,2],[6],cards);check(u.events.some(x=>x.kind==='pilot-attack'),'pilot attack success');
 check(['main','sub-0','sub-1'].every(k=>u.players.a.pilotCounters[k]===0),'consume on successful pilot attack');
}
test('INMA single top counter, reserve reset and same-roll attack bonus',()=>inmaChecks(engine,cards,(ok,msg)=>assert.ok(ok,msg),(fn,msg)=>assert.throws(fn,undefined,msg)));

function emperorChecks(e,cards,check){const machine=cards.machines[0].name;function setup(choice){let s=e.newBattle([{id:'a',machine,pilot:'emperor'},{id:'b',machine,pilot:'bull'}],cards,()=>0.9999);s=e.drawTurn(s,cards);s=e.chooseOpponent(s,cards,'b');s=e.chooseAttackTarget(s,choice);s.players.a.hp-=150;s=e.declareStance(s,'a','attack');return e.declareStance(s,'b','attack');}let s=setup({kind:'pilot',key:'sub-0'});const before=s.players.a.hp;s=e.beginStanceDuel(s,'b',[2,3],[2],cards);check(s.events.some(x=>x.kind==='pilot-attack'),'pilot attack succeeded');check(s.players.a.hp===before&&!s.events.some(x=>x.kind==='heal'&&x.id==='a'),'pilot removal alone does not heal emperor');let t=setup({kind:'machine'});const hp=t.players.a.hp;t=e.beginStanceDuel(t,'b',[2,3],[2],cards);check(t.players.a.hp===hp+50,'machine damage heals emperor');}
test('Emperor recovery requires machine HP damage',()=>emperorChecks(engine,cards,(ok,msg)=>assert.ok(ok,msg)));


function kulChecks(e,cards,check){
 const machine=cards.machines[0].name;
 function setup(n=3,hpA=50,hpB=50,kulSide='a',oath=false){
  let s=e.newBattle(Array.from({length:n},(_,i)=>{const id=['a','b','c'][i];return {id,machine,pilot:id===kulSide?'kul-master':'bull',unlocked:['kul-master']};}),cards,()=>.9999);
  s=e.drawTurn(s,cards);s=e.chooseOpponent(s,cards,'b');
  for(const id of ['a','b']){const d=s.players[id].deck;d.drawPile.unshift(...d.subs);d.subs=[];}
  if(oath){const d=s.players.a.deck;const i=d.drawPile.findIndex(c=>c.pilot==='oath');d.subs.push(d.drawPile.splice(i,1)[0]);}
  s=e.chooseAttackTarget(s);s=e.declareStance(s,'a','attack');s=e.declareStance(s,'b','attack');
  s.players.a.hp=hpA;s.players.b.hp=hpB;
  if(n>2)s.scores={a:2,b:1,c:1};
  return s;
 }
 // With HP100, common fumble 50 first, then deal 50, heal to 100, self damage 100.
 let s=e.beginStanceDuel(setup(3,100),'b',[1,6,6],[2],cards);
 const hp=s.events.filter(x=>x.kind==='damage'||x.kind==='heal');
 check(hp[0].id==='a'&&hp[0].amount===50&&hp[0].reason==='normal-self','common 166 fumble first');
 check(hp[1].id==='b'&&hp[1].amount===50&&hp[1].kind==='damage','opponent damage next');
 check(hp[2].id==='a'&&hp[2].amount===50&&hp[2].kind==='heal','heal after opponent damage');
 check(hp[3].id==='a'&&hp[3].amount===100&&hp[3].reason==='normal-self','self last');
 check(s.events.some(x=>x.kind==='double-ko'&&x.ordered),'ordered double KO event');
 check(s.scores.a===2&&s.scores.b===0&&s.scores.c===1,'Kul plus one minus one, victim loses one');
 check(s.winner===null,'temporary third point not a win after self KO');
 check(s.players.a.hp===s.players.a.initialHp&&s.players.b.hp===s.players.b.initialHp,'both respawn');
 let t=e.beginStanceDuel(setup(2,100),'b',[1,6,6],[2],cards);
 check(t.winner===null&&t.scores.a===0&&t.scores.b===0,'ordered 1v1 KO and self KO net zero');
 let u=e.beginStanceDuel(setup(2,50,50,'b'),'b',[1],[6,6],cards);
 // Common 66 damages B first; no healing from zero, first lethal wins.
 check(u.scores.a===1&&u.winner===null,'common lethal precedes pilot effects');
 let v=e.beginStanceDuel(setup(3,50,50),'b',[1,6],[2],cards);
 check(v.players.a.hp===50&&v.scores.a===3&&v.winner==='a','one six survives with recovery');
 let w=e.beginStanceDuel(setup(3,50,200),'b',[6],[2],cards);
 check(w.scores.a===1&&w.scores.b===2&&w.events.some(x=>x.kind==='ko'&&x.killer==='b'&&x.victim==='a'),'self KO gives living opponent point');
 let q=e.beginStanceDuel(setup(3,50,50,'a',true),'b',[1,6,6],[2],cards);
 check(!q.events.some(x=>x.kind==='heal'&&x.id==='a'&&x.reason==='normal-pilot'),'later Oath cannot revive zero HP');
 check(q.scores.a===2&&q.scores.b===0&&q.winner===null,'Oath does not change KO');
 let d=e.beginStanceDuel(setup(3,50,50,'none'),'b',[6,6],[6,6],cards);
 check(d.scores.a===1&&d.scores.b===0&&d.events.some(x=>x.kind==='double-ko'&&!x.ordered),'true simultaneous common fumble unchanged');
 let l=e.beginStanceDuel(setup(2,50,50,'none'),'b',[6,6],[6,6],cards);
 check(l.scores.a===0&&l.scores.b===0&&l.winner===null,'true simultaneous 1v1 no gains');
 let zero=setup(3,100);zero.scores.a=0;zero=e.beginStanceDuel(zero,'b',[1,6,6],[2],cards);check(zero.scores.a===0,'zero score gains then loses');
 let low=e.beginStanceDuel(setup(3,50,50),'b',[1,6,6],[2],cards);
 check(low.events.find(x=>x.kind==='damage').lethal===true,'166 common damage lethal at HP50');
 check(!low.events.some(x=>x.kind==='heal'&&x.id==='a'),'no revival from zero after common fumble');
 check(low.scores.a===1&&low.scores.b===2,'common fumble KO awards living opponent one point');
 check(low.events.filter(x=>x.kind==='damage').length===1,'no Kul damage after common fumble KO');
 check(!low.events.some(x=>x.kind==='pilot-activation'&&x.pilot==='kul-master'),'no Kul activation after common fumble KO');
 check(!q.events.some(x=>x.kind==='damage'&&x.id==='a'&&x.amount===50),'Oath prevents mixed-six common damage');
}
test('Kul card order, lethal HP lock and ordered knockout scoring',()=>kulChecks(engine,cards,(ok,msg)=>assert.ok(ok,msg)));

function fumbleStopChecks(e,cards,check){
 const machine=cards.machines[0].name;
 function setup(pilot='shield',op='kul-master',n=3,hpA=50,hpB=100){
  let s=e.newBattle(Array.from({length:n},(_,i)=>({id:['a','b','c'][i],machine,pilot:i===0?pilot:i===1?op:'bull',unlocked:['kul-master','inma']})),cards,()=>.9999);
  s=e.drawTurn(s,cards);s=e.chooseOpponent(s,cards,'b');
  for(const id of ['a','b']){const d=s.players[id].deck;d.drawPile.unshift(...d.subs);d.subs=[];}
  s=e.chooseAttackTarget(s);s=e.declareStance(s,'a','attack');s=e.declareStance(s,'b','attack');
  s.players.a.hp=hpA;s.players.b.hp=hpB;
  return s;
 }
 for(const pilot of ['shield','kul-master','inma','jake','cannon','sword','ray']){
  const q=e.beginStanceDuel(setup(pilot),'b',[1,6,6],[1],cards);
  check(!q.events.some(x=>x.kind==='pilot-activation'&&x.user==='a'||x.kind==='heal'&&x.id==='a'||x.kind==='attack-result'),'stop defeated pilot and ordinary attack after common KO: '+pilot);
  check(q.events.filter(x=>x.kind==='damage').length===1&&q.players.b.hp===100&&q.scores.b===1,'only common damage and KO score: '+pilot);
 }
 let d=e.beginStanceDuel(setup('shield','kul-master',3,50,100),'b',[1,6,6],[6,6,6],cards);
 check(d.events.some(x=>x.kind==='double-ko'&&!x.ordered)&&d.scores.a===0&&d.scores.b===0,'common simultaneous no gains');
 check(!d.events.some(x=>x.kind==='pilot-activation'),'both dead no pilot effects');
 let u=e.beginStanceDuel(setup('shield','kul-master',2,50,100),'b',[1,6,6],[1],cards);
 check(u.scores.b===1&&u.winner===null&&!u.events.some(x=>x.kind==='pilot-activation'),'1v1 common lethal ends round');
 let v=e.beginStanceDuel(setup('oath','bull',3,50,100),'b',[1,6,6],[2],cards);
 check(v.events.some(x=>x.kind==='pilot-activation'&&x.preventedSelfDamage===50),'Oath still prevents common fumble before KO check');
 check(v.events.some(x=>x.kind==='heal'&&x.id==='a'&&x.reason==='normal-pilot'),'surviving Oath still heals');
 let w=e.beginStanceDuel(setup('shield','bull',3,100,50),'b',[1,6,6],[2],cards);
 check(w.events.some(x=>x.kind==='pilot-activation'&&x.pilot==='shield')&&w.scores.a===1,'nonlethal common fumble allows pilot attack');
}
test('lethal common fumble stops defeated player abilities',()=>fumbleStopChecks(engine,cards,(ok,msg)=>assert.ok(ok,msg)));

function defeatedEffectsChecks(e,cards,check){
 const machine=cards.machines[0].name;
 function setup(aMain,bMain,aSubs=[],bSubs=[],hpA=50,hpB=150){
  let s=e.newBattle([{id:'a',machine,pilot:aMain,unlocked:['kul-master','inma']},{id:'b',machine,pilot:bMain,unlocked:['kul-master','inma']},{id:'c',machine,pilot:'bull'}],cards,()=>.9999);
  s=e.drawTurn(s,cards);s=e.chooseOpponent(s,cards,'b');
  for(const [id,subs] of [['a',aSubs],['b',bSubs]]){const d=s.players[id].deck;d.drawPile.unshift(...d.subs);d.subs=subs.map((pilot,i)=>({key:'test-'+i,pilot}));}
  s=e.chooseAttackTarget(s);s=e.declareStance(s,'a','attack');s=e.declareStance(s,'b','attack');
  s.players.a.hp=hpA;s.players.b.hp=hpB;return s;
 }
 let x=e.beginStanceDuel(setup('shield','inma',[],[],50,150),'b',[1,6,6],[6],cards);
 check(!x.events.some(e=>e.kind==='pilot-activation'&&e.user==='a'),'common KO skips defeated shield');
 check(x.events.some(e=>e.kind==='pilot-activation'&&e.user==='b'&&e.pilot==='inma'&&e.countAfter===1),'survivor INMA still charges');
 check(x.players.b.pilotCounters.main===1&&x.scores.b===1,'surviving counter and point retained');
 let y=e.beginStanceDuel(setup('kul-master','jake',['inma','shield'],[],50,150),'b',[6],[1,2],cards);
 check(y.events.filter(e=>e.kind==='damage').length===1&&y.events.some(e=>e.kind==='damage'&&e.id==='a'&&e.reason==='normal-self'),'opponent one cannot trigger Kul damage');
 // Kul damages and heals first, so use two sixes and enough HP for common fumble survival but not own self damage.
 let z=e.beginStanceDuel(setup('kul-master','jake',['inma','shield'],[],100,150),'b',[6,6,2],[2],cards);
 check(z.events.some(e=>e.kind==='pilot-activation'&&e.user==='a'&&e.pilot==='kul-master'),'Kul own self damage fires');
 check(!z.events.some(e=>e.kind==='pilot-activation'&&e.user==='a'&&['inma','shield'].includes(e.pilot)),'later slots after Kul lethal self skipped');
 check(z.players.b.hp===150&&z.scores.b===1,'no shield damage after own KO');
 let q=e.beginStanceDuel(setup('shield','kul-master',['inma'],['jake','shield'],200,50),'b',[6],[1],cards);
 check(q.events.some(e=>e.kind==='pilot-activation'&&e.user==='a'&&e.pilot==='shield'),'first shield fires');
 check(q.events.some(e=>e.kind==='pilot-activation'&&e.user==='a'&&e.pilot==='inma'),'living source later INMA fires');
 check(!q.events.some(e=>e.kind==='pilot-activation'&&e.user==='b'),'opponent lethal pilot damage prevents all later slots');
 check(q.scores.a===1&&q.players.a.hp===200,'no dead Kul retaliation');
 let h=e.beginStanceDuel(setup('shield','jake',[],[],50,150),'b',[6,6],[1],cards);
 check(h.players.b.hp===200&&h.events.some(e=>e.kind==='heal'&&e.id==='b'),'surviving Jake heals after opponent common KO');
 let k=e.beginStanceDuel(setup('shield','kul-master',[],[],50,50),'b',[1,6,6],[6],cards);
 check(k.events.some(e=>e.kind==='double-ko'&&e.ordered),'survivor can subsequently self KO');
 check(k.scores.a===0&&k.scores.b===0,'survivor gains then loses point, dead opponent not credited');
 check(!k.events.some(e=>e.kind==='attack-result'||e.kind==='reroll'),'no ordinary attack or reroll after either KO');
}
test('only the defeated player loses subsequent pilot effects',()=>defeatedEffectsChecks(engine,cards,(ok,msg)=>assert.ok(ok,msg)));

function ownFaceChecks(e,cards,check){
 const machine=cards.machines[0].name;
 function setup(aPilot,bPilot,subs=[]){
  let s=e.newBattle([{id:'a',machine,pilot:aPilot,unlocked:['kul-master','inma']},{id:'b',machine,pilot:bPilot,unlocked:['kul-master','inma']}],cards,()=>.9999);
  s=e.drawTurn(s,cards);s=e.chooseOpponent(s,cards,'b');
  for(const id of ['a','b']){const d=s.players[id].deck;d.drawPile.unshift(...d.subs);d.subs=id==='a'?subs.map((pilot,i)=>({key:'test-'+i,pilot})):[];}
  s=e.chooseAttackTarget(s);s=e.declareStance(s,'a','attack');return e.declareStance(s,'b','attack');
 }
 const events=(p,q,a,b,subs=[])=>e.beginStanceDuel(setup(p,q,subs),'b',a,b,cards).events;
 const direct=(ev,id)=>ev.filter(x=>x.kind==='damage'&&x.id===id&&x.reason==='normal-pilot');
 check(direct(events('kul-master','bull',[2],[1]),'b').length===0,'Kul opponent one only no damage');
 check(direct(events('kul-master','bull',[1],[2]),'b').length===1,'Kul own one fires');
 check(direct(events('kul-master','bull',[1,1],[2]),'b').length===1,'Kul own multiple ones one trigger per card');
 check(direct(events('kul-master','bull',[1],[1]),'b').length===1,'both one one trigger');
 check(direct(events('bull','kul-master',[1],[2]),'a').length===0,'defending Kul opponent one no damage');
 check(direct(events('bull','kul-master',[2],[1]),'a').length===1,'defending Kul own one fires');
 const tripleKul=events('kul-master','bull',[1],[2],['kul-master','kul-master']);
 const tripleDamage=direct(tripleKul,'b');
 check(tripleDamage.length===3&&tripleDamage.every(x=>x.amount===50),'three active Kul deal three separate 50 damage events');
 const tripleCalls=tripleKul.filter(x=>x.kind==='pilot-activation'&&x.pilot==='kul-master'&&x.user==='a'&&x.bonusKind===undefined);
 check(['main','test-0','test-1'].every(key=>tripleCalls.some(x=>x.cardKey===key)),'each Kul activates independently');
 const doubleShield=events('shield','bull',[6],[2],['shield']);
 const shieldDamage=direct(doubleShield,'b');
 check(shieldDamage.length===2&&shieldDamage.every(x=>x.amount===50),'two shields each deal 50 damage');
 const shieldCalls=doubleShield.filter(x=>x.kind==='pilot-activation'&&x.pilot==='shield');
 check(shieldCalls.length===2&&shieldCalls.map(x=>x.cardKey).join()==='main,test-0','each shield activates in card order');
 const opSix=events('inma','bull',[2],[6],['inma','inma']);
 check(!opSix.some(x=>x.kind==='pilot-activation'&&x.pilot==='inma'&&x.countAfter!==undefined),'opponent six adds no INMA count');
 const ownSix=events('inma','bull',[6,6,2],[2],['inma','inma']);
 check(ownSix.filter(x=>x.kind==='pilot-activation'&&x.pilot==='inma'&&x.countAfter===6).length===1,'two own sixes with three INMA reach shared cap of six in one event');
}
test('Kul and INMA use only their own final dice faces',()=>ownFaceChecks(engine,cards,(ok,msg)=>assert.ok(ok,msg)));

test('all printed HP values can recover up to 650, never above; initial HP unchanged',()=>{for(const m of cards.machines){let s=engine.newBattle([{id:'a',machine:m.name,pilot:'jake'},{id:'b',machine:m.name,pilot:'bull'}],cards,()=>.9999);assert.equal(s.players.a.hp,m.hp);assert.equal(s.players.a.maxHp,650);s=engine.drawTurn(s,cards);s=engine.chooseOpponent(s,cards,'b');s=engine.chooseAttackTarget(s);s=engine.declareStance(s,'a','attack');s=engine.declareStance(s,'b','attack');s.players.a.hp=600;s=engine.beginStanceDuel(s,'b',[1,1],[2],cards);assert.equal(s.players.a.hp,650);assert.ok(s.events.some(e=>e.kind==='heal'&&e.id==='a'&&e.amount===50));}});
test('one or two eliminated active subs stay vacant across draws and cannot be targeted until standby',()=>{const start=cards.pilots.filter(p=>p.chipPrice===0).map(p=>p.id),machine=cards.machines[0].name;for(const two of [false,true]){const ordered=['gil',two?'gil':'bull','ray',...start.filter(x=>!['gil',two?'arkin':'bull','ray'].includes(x))];let s=engine.newBattle([{id:'a',machine,pilot:'bull'},{id:'b',machine,pilot:'jake',deck:ordered}],cards,()=>.9999);s=engine.drawTurn(s,cards);s=engine.chooseOpponent(s,cards,'b');s.players.b.deck.subs.push(s.players.b.deck.drawPile.shift(),s.players.b.deck.drawPile.shift());s=engine.chooseAttackTarget(s,{kind:'pilot',key:'sub-0'});s=engine.declareStance(s,'a','attack');s=engine.declareStance(s,'b','attack');s=engine.beginStanceDuel(s,'b',[2,3],[2],cards);assert.deepEqual(engine.pilotIds(s,'b'),two?['jake']:['jake','bull']);assert.deepEqual(s.players.b.deck.activeSubKeys,two?[null,null]:[null,'sub-1']);s=engine.drawTurn(s,cards);assert.deepEqual(engine.pilotIds(s,'b'),two?['jake']:['jake','bull']);s=engine.chooseOpponent(s,cards,'a');s=engine.chooseAttackTarget(s);s=engine.chooseSubPilots(s,'b',null);assert.equal(engine.pilotIds(s,'b').length,3);assert.equal(s.players.b.deck.activeSubKeys,undefined);}});

 test('DF rebound uses the difference, awards the defending player, and leaves pilot attacks alone',()=>{
 const machine=cards.machines.find(m=>m.name!=='騎').name;
 function setup(n,df,hp=500,counter=false){let s=engine.newBattle(Array.from({length:n},(_,i)=>({id:['a','b','c'][i],machine,pilot:'gil'})),cards,()=>.9999);s=engine.drawTurn(s,cards);s=engine.chooseOpponent(s,cards,'b');s.players.a.deck.subs=[];s.players.b.deck.subs=[];s.players.a.attack=[200,200,200];s.players.b.attack=[200,200,200];s.players.a.df=df-50;s.players.b.df=df-50;s.players.a.hp=hp;s.players.b.hp=500;s=engine.chooseAttackTarget(s);s=engine.declareStance(s,'a',counter?'defense':'attack');s=engine.declareStance(s,'b',counter?'attack':'defense');return s;}
 let s=engine.beginStanceDuel(setup(3,300),'b',[2,3],[2],cards);assert.equal(s.players.a.hp,400);assert.equal(s.players.b.hp,500);assert.equal(s.events.find(e=>e.kind==='attack-result').rebound,100);assert.equal(s.events.find(e=>e.kind==='damage').reason,'df-rebound');
 let same=engine.beginStanceDuel(setup(3,200),'b',[2,3],[2],cards);assert.equal(same.players.a.hp,500);assert.equal(same.players.b.hp,500);assert.ok(!same.events.some(e=>e.kind==='damage'));
 let ko=engine.beginStanceDuel(setup(3,300,50),'b',[2,3],[2],cards);assert.equal(ko.scores.b,1);assert.equal(ko.events.find(e=>e.kind==='ko').killer,'b');assert.equal(ko.players.a.hp,ko.players.a.initialHp);
 let duel=engine.beginStanceDuel(setup(2,300,50),'b',[2,3],[2],cards);assert.equal(duel.winner,null);assert.equal(duel.scores.b,1);
 let counter=engine.beginStanceDuel(setup(3,300,500,true),'b',[2],[2,3],cards);assert.equal(counter.players.b.hp,400);assert.equal(counter.players.a.hp,500);
 });

test('three-point duel and two-step SP recovery, including SP-turn kills and respawns',()=>{
 const E=engine,make=(n=2)=>E.newBattle(Array.from({length:n},(_,i)=>({id:['a','b','c'][i],machine:'将',pilot:'bull'})),cards,()=>.9999);
 function fight(s,mode='attack',winner='a',kill=true,choice={kind:'machine'}){s.turn='a';s=E.drawTurn(s,cards);s=E.chooseOpponent(s,cards,'b');for(const id of ['a','b'])s.players[id].deck.subs=[];s=E.chooseAttackTarget(s,choice);s=E.declareStance(s,'a',mode);s=E.declareStance(s,'b','attack');s.players.a.hp=winner==='b'&&kill?50:650;s.players.b.hp=winner==='a'&&kill?50:650;return E.beginStanceDuel(s,'b',winner==='a'?[2,3]:[2],winner==='a'?[2]:[2,3],cards);}
 let s=fight(make(),'sp');assert.equal(s.scores.a,1);assert.equal(s.winner,null);assert.equal(s.players.a.spRecovery,1);assert.equal(s.players.a.spUsed,true);assert.equal(E.publicDeckCombat(s).players.a.spRecovery,1);assert.throws(()=>E.declareStance(s,'a','sp'));
 s=fight(s);assert.equal(s.scores.a,2);assert.equal(s.players.a.spRecovery,0);assert.equal(s.players.a.spUsed,false);assert.ok(E.pilotIds(s,'a').includes('bull'));
 s=fight(s,'sp');assert.equal(s.winner,'a');assert.equal(s.scores.a,3);assert.equal(s.players.b.hp,0);
 let t=fight(make(),'sp','b');assert.equal(t.players.a.spRecovery,1);assert.equal(t.scores.b,1);t=fight(t,'attack','b');assert.equal(t.players.a.spRecovery,0);assert.equal(t.scores.b,2);assert.equal(t.winner,null);
 let u=fight(make(),'sp','b',false);assert.equal(u.players.a.spRecovery,2);assert.equal(u.players.a.spUsed,true);u=fight(u,'attack','a');assert.equal(u.players.a.spRecovery,1);u=fight(u,'attack','b');assert.equal(u.players.a.spRecovery,0);assert.equal(u.scores.a,0);assert.equal(u.scores.b,1);
 let comeback=fight(make(),'sp');comeback=fight(comeback,'attack','b');assert.deepEqual(comeback.scores,{a:0,b:1});assert.equal(comeback.players.a.spRecovery,0);comeback=fight(comeback,'attack','b');assert.deepEqual(comeback.scores,{a:0,b:2});comeback=fight(comeback,'attack','a');assert.deepEqual(comeback.scores,{a:1,b:1});assert.equal(comeback.winner,null);
 let m=fight(make(3),'sp');assert.equal(m.players.a.spRecovery,1);m=fight(m,'attack','b');assert.equal(m.players.a.spRecovery,0);assert.equal(m.scores.a,0);
 let legacy=make();delete legacy.rulesVersion;legacy=fight(legacy,'sp');assert.equal(legacy.winner,'a');
});

test('banished main cannot recover SP even after further machine defeats',()=>{
 const E=engine;let s=E.newBattle([{id:'a',machine:'将',pilot:'bull'},{id:'b',machine:'将',pilot:'bull'}],cards,()=>.9999);
 s=E.drawTurn(s,cards);s=E.chooseOpponent(s,cards,'b');s.players.a.deck.subs=[{key:'test-bull',pilot:'bull'}];s.players.a.spUsed=true;s.players.a.spRecovery=1;
 s=E.removeTargetPilot(s,cards,'a','test-bull');assert.equal(s.players.a.deck.main,null);s=E.chooseAttackTarget(s);assert.throws(()=>E.declareStance(s,'a','sp'));
 s=E.declareStance(s,'a','attack');s=E.declareStance(s,'b','attack');s.players.a.hp=50;s=E.beginStanceDuel(s,'b',[2],[2,3],cards);assert.equal(s.players.a.deck.main,null);assert.ok(!s.events.some(e=>e.kind==='sp-recovery'&&e.id==='a'));assert.throws(()=>E.declareStance(s,'a','sp'));
});

test('fast rules preserve all earned scores, including double fumbles, and SP spent survives respawn',()=>{
 const make=()=>engine.newBattle([{id:'a',machine:'将',pilot:'bull'},{id:'b',machine:'騎',pilot:'bull'},{id:'c',machine:'士',pilot:'bull'}],cards,()=>.9999,{fastRules:true,spTurnRules:false});
 const prep=(s,stance='attack')=>{s=engine.drawTurn(s,cards);s=engine.chooseOpponent(s,cards,'b');s=engine.chooseAttackTarget(s);s=engine.declareStance(s,'a',stance);return engine.declareStance(s,'b','attack');};
 let s=prep(make(),'sp');s.scores.b=1;s.players.b.hp=1;assert.equal(engine.stats(s,'a').sp,8);assert.ok(engine.pilotIds(s,'a').includes('bull'));s=engine.beginStanceDuel(s,'b',[2,3],[2],cards,{speedReroll:true});assert.equal(s.pending.eligible,'a');assert.equal(engine.stats(s,'a').sp,8);s=engine.resolveSpeedReroll(s,'a','keep',null,cards);assert.equal(s.scores.a,1);assert.equal(s.scores.b,1);assert.equal(s.players.a.spUsed,true);assert.equal(engine.stats(s,'a').sp,0);assert.equal(s.events.find(e=>e.kind==='attack-result').attack,650);
 s.turn='b';s=engine.drawTurn(s,cards);s=engine.chooseOpponent(s,cards,'a');s=engine.chooseAttackTarget(s);s=engine.declareStance(s,'b','attack');s=engine.declareStance(s,'a','attack');s.players.a.hp=1;s=engine.beginStanceDuel(s,'a',[2,3],[2],cards);assert.equal(s.players.a.spUsed,true);assert.equal(engine.stats(s,'a').sp,0);assert.equal(s.scores.a,1);assert.equal(s.scores.b,2);assert.equal(s.winner,'b');assert.equal(s.players.a.hp,0);assert.throws(()=>engine.declareStance(s,'a','sp'));
 let t=prep(make());for(const id of ['a','b']){t.players[id].deck.subs=[];t.players[id].deck.main=null;}t.scores.a=1;t.scores.b=1;t.players.a.hp=1;t.players.b.hp=1;t=engine.beginStanceDuel(t,'b',[6,6],[6,6],cards);assert.deepEqual(t.scores,{a:1,b:1,c:0});assert.equal(t.winner,null);
});

test('fast standby follows construction positions, never shuffle or selected slot order',async()=>{
 const {choiceModel}=await import('./deck-view-parts.mjs');
 const {drawPilot,selectSubs,activeSubCards,removePilotName,restoreConstructionOrder,publicPilotDeck}=await import('./pilot-deck.mjs');
 const start=cards.pilots.filter(p=>p.chipPrice===0).map(p=>p.id),ids=['gil','bull','gil',...start.filter(x=>!['gil','bull','ray'].includes(x)),'ray'].slice(0,12);
 assert.equal(ids.length,12);
 const entries=[{id:'a',machine:'騎',pilot:'bull',deck:ids},{id:'b',machine:'士',pilot:'ray'}];
 const legacy=engine.newBattle(entries,cards,()=>.42),fast=engine.newBattle(entries,cards,()=>.42,{fastRules:true,spTurnRules:false});
 let d=fast.players.a.deck;assert.deepEqual(d.drawPile.map(c=>[c.key,c.pilot]),legacy.players.a.deck.drawPile.map(c=>[c.key,c.pilot]));assert.notDeepEqual(d.drawPile.map(c=>c.deckIndex),ids.map((_,i)=>i));
 for(const c of d.drawPile)assert.equal(c.pilot,ids[c.deckIndex]);
 for(let i=0;i<6;i++)d=drawPilot(cards,d).state;
 const model=(deck,kind='standby-turn')=>choiceModel({players:{a:{deck:publicPilotDeck(deck)}},window:{id:1,kind,options:{subs:deck.subs.map(c=>c.key)}}},'a').items;
 const sorted=deck=>[...deck.subs].sort((a,b)=>a.deckIndex-b.deckIndex).map(c=>c.key);
 assert.deepEqual(model(d).map(c=>c.key),sorted(d));const selection=sorted(d).slice(-2).reverse();d=selectSubs(d,selection);assert.deepEqual(activeSubCards(d).map(c=>c.key),selection);assert.deepEqual(model(d,'standby-target').map(c=>c.key),sorted(d));
 while(d.drawPile.length)d=drawPilot(cards,d).state;
 assert.deepEqual(model(d).map(c=>c.pilot),ids);
 d=removePilotName(cards,d,d.subs.find(c=>c.pilot==='gil').key).state;assert.deepEqual(model(d).map(c=>c.pilot),ids.filter(x=>x!=='gil'));
 let old=legacy.players.a.deck;for(let i=0;i<6;i++)old=drawPilot(cards,old).state;old=selectSubs(old,old.subs.slice(-2).map(c=>c.key));const before=JSON.stringify(old);assert.equal(restoreConstructionOrder(old,ids),true);assert.equal(restoreConstructionOrder(old,ids),false);assert.equal(JSON.stringify(old,(k,v)=>k==='deckIndex'?undefined:v),before);
 while(old.drawPile.length)old=drawPilot(cards,old).state;assert.deepEqual(model(old).map(c=>c.pilot),ids);
});

test('fixed standby positions retain undrawn and eliminated holes without changing choice keys',async()=>{
 const {standbySlots}=await import('./deck-view-parts.mjs');
 const a={key:'a',pilot:'shield',deckIndex:0},b={key:'b',pilot:'gil',deckIndex:3},c={key:'c',pilot:'cannon',deckIndex:8};
 const slots=standbySlots([c,b,a]);assert.equal(slots.length,12);assert.equal(slots[0],a);assert.equal(slots[3],b);assert.equal(slots[8],c);assert.equal(slots.filter(Boolean).length,3);
 const added=standbySlots([c,b,a,{key:'d',pilot:'bull',deckIndex:1}]);assert.equal(added[3],b);assert.equal(added[8],c);
 const removed=standbySlots([c,a]);assert.equal(removed[3],null);assert.equal(removed[8],c);
 const legacy=[{key:'x',pilot:'bull'}];assert.equal(standbySlots(legacy),legacy);
});

test('fast automatic standby fills vacancies by original construction order while retaining surviving slot and manual override',async()=>{
 const {activeSubSlots,selectSubs,removePilotName}=await import('./pilot-deck.mjs');
 const card=(key,pilot,deckIndex)=>({key,pilot,deckIndex});
 const old=card('old','gil',9),survivor=card('survivor','bull',10),late=card('late','ray',6),first=card('first','shield',1),second=card('second','cannon',3);
 const deck={main:null,subs:[old,survivor,late,second,first],drawPile:[],grave:[],banishedNames:[]};
 const removed=removePilotName(cards,deck,'old').state;assert.deepEqual(activeSubSlots(removed).map(c=>c?.key??null),[null,'survivor']);
 assert.deepEqual(activeSubSlots(selectSubs(removed,null,{constructionOrder:true})).map(c=>c?.key??null),['first','survivor']);
 const both=removePilotName(cards,removed,'survivor').state;assert.deepEqual(activeSubSlots(selectSubs(both,null,{constructionOrder:true})).map(c=>c?.key??null),['first','second']);
 const empty={...both,subs:[]};assert.deepEqual(activeSubSlots(selectSubs(empty,null,{constructionOrder:true})),[null,null]);
 assert.deepEqual(activeSubSlots(selectSubs(removed,['late','second'],{constructionOrder:true})).map(c=>c.key),['late','second']);
 assert.deepEqual(activeSubSlots(selectSubs(removed,null)).map(c=>c.key),['survivor','late']);
 const g=engine.newBattle([{id:'a',machine:'将',pilot:'bull'},{id:'b',machine:'士',pilot:'ray'},{id:'c',machine:'士',pilot:'jake'}],cards,()=>.42,{fastRules:true,spTurnRules:false});
 g.turn='a';g.deckTarget='b';g.attackTarget={kind:'machine'};g.players.a.deck=removed;const after=engine.chooseSubPilots(g,'a',null);assert.deepEqual(activeSubSlots(after.players.a.deck).map(c=>c.key),['first','survivor']);assert.deepEqual(activeSubSlots(g.players.a.deck).map(c=>c?.key??null),[null,'survivor']);
});

 test('new three-player matches finish at two, saved three-point matches keep their target',()=>{
 const make=()=>engine.newBattle([{id:'a',machine:'将',pilot:'bull'},{id:'b',machine:'騎',pilot:'bull'},{id:'c',machine:'士',pilot:'ray'}],cards,()=>.9999,{fastRules:true,spTurnRules:false});
 for(const old of [false,true]){let t=make();if(old)delete t.victoryTarget;assert.equal(engine.publicDeckCombat(t).victoryTarget,old?3:2);for(let point=1;point<=(old?3:2);point++){t.turn='a';t=engine.drawTurn(t,cards);t=engine.chooseOpponent(t,cards,'b');for(const id of ['a','b'])t.players[id].deck.subs=[];t=engine.chooseAttackTarget(t);t=engine.declareStance(t,'a','attack');t=engine.declareStance(t,'b','attack');t.players.b.hp=1;t=engine.beginStanceDuel(t,'b',[2,3],[2],cards);assert.equal(t.scores.a,point);assert.equal(t.winner,point===(old?3:2)?'a':null);}}
});

test('all five burn pilots deal damage separately and Emperor heals after each successful hit',()=>{
 const cases=[['shield',[6],[2]],['cannon',[2],[6]],['sword',[2],[3]],['ray',[2],[2,2]],['kul-master',[1],[2]]];
 function setup(pilot,main='emperor',hp=500){
  let s=engine.newBattle([{id:'a',machine:'帝',pilot:main,unlocked:['kul-master','emperor-master']},{id:'b',machine:'帝',pilot:'gil'},{id:'c',machine:'帝',pilot:'gil'}],cards,()=>.9999,{survivalRules:true,fastRules:true,spTurnRules:true,spRerollRules:true});
  s.turn='a';s=engine.drawTurn(s,cards);s=engine.chooseOpponent(s,cards,'b');
  s.players.a.deck.subs=[{key:'burn-1',pilot},{key:'burn-2',pilot}];delete s.players.a.deck.activeSubKeys;s.players.b.deck.subs=[];s.players.a.hp=300;s.players.b.hp=hp;
  s=engine.chooseAttackTarget(s);s=engine.declareStance(s,'a','attack');return engine.declareStance(s,'b','attack');
 }
 for(const [pilot,a,b] of cases){
  const s=engine.beginStanceDuel(setup(pilot),'b',a,b,cards);
  const hits=s.events.filter(e=>e.kind==='damage'&&e.id==='b'&&e.reason==='normal-pilot');
  assert.deepEqual(hits.map(e=>e.amount),[50,50],pilot);
  assert.deepEqual(s.events.filter(e=>e.kind==='pilot-activation'&&e.pilot===pilot&&e.user==='a'&&e.bonusKind===undefined).map(e=>e.cardKey),['burn-1','burn-2'],pilot);
  const damageHeal=s.events.filter(e=>e.kind==='heal'&&e.id==='a'&&e.reason==='damage-pilot');
  assert.deepEqual(damageHeal.map(e=>e.amount),pilot==='kul-master'?[50,50,50,50,50,50]:[50,50],pilot);
 }
 const lethal=engine.beginStanceDuel(setup('shield','emperor',50),'b',[6],[2],cards);
 assert.deepEqual(lethal.events.filter(e=>e.kind==='damage'&&e.id==='b'&&e.reason==='normal-pilot').map(e=>e.amount),[50]);
 assert.deepEqual(lethal.events.filter(e=>e.kind==='heal'&&e.id==='a'&&e.reason==='damage-pilot').map(e=>e.amount),[50]);
});
