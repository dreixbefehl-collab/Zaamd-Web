import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cards} from './cards-data.mjs';
import {specialDisplayReady,specialPresentationSteps,specialReviveFrame,canAcknowledgeElimination,markFumbleReady,specialCounterBeat,specialCounterDuration} from './deck-play.mjs';
import {newBattle,drawTurn,chooseOpponent,chooseAttackTarget,declareStance,beginStanceDuel,publicDeckCombat} from './deck-battle.mjs';
function ready(skill,otherSkill=null,{aHp=150,bHp=400,aPilot='arts',bPilot='arts',aMachine='士',bMachine='将',specialTrial=true}={}){
 const entries=[{id:'a',machine:aMachine,pilot:aPilot,special:skill,unlocked:[aPilot]},{id:'b',machine:bMachine,pilot:bPilot,special:otherSkill},{id:'c',machine:'騎',pilot:'bull'}];
 let s=newBattle(entries,cards,()=>.99,{fastRules:true,survivalRules:true,specialTrial});s.turn='a';s.players.a.hp=aHp;s.players.b.hp=bHp;s.players.c.hp=650;
 s=chooseAttackTarget(chooseOpponent(drawTurn(s,cards),cards,'b'));
 return declareStance(declareStance(s,'a','attack'),'b','attack');
}
const duel=(s,a,b,rng=()=>0)=>beginStanceDuel(s,'b',a,b,cards,{rng});
const event=(s,k)=>s.events.find(e=>e.kind===k);
test('Zhift rerolls only self with winning count, resets old critical and Arts',()=>{
 const s=duel(ready('Zhift'),[1,5],[1,2],()=>0);
 const e=event(s,'god-eyes');assert.equal(e.special,'Zhift');assert.deepEqual(e.faces,[1,1,1]);assert.equal(e.swap,undefined);
 assert.deepEqual(s.events.filter(e=>e.kind==='normal-roll').at(-1).targetFaces,[1,2]);
 assert.equal(event(s,'attack-result').attack,650);
});
test('Zhift can fail; count always beats opponent including equal count',()=>{
 for(const [a,b,n] of [[[4],[2],2],[[4,5],[2,3],3],[[4,4,5],[2,2,3],1],[[4],[2,3],3]]){
  const fixture=ready('Zhift');for(const id of ['a','b'])fixture.players[id].deck.activeSubKeys=[];
  const s=duel(fixture,a,b,()=>.999);
  assert.equal(event(s,'god-eyes').faces.length,n);assert.ok(event(s,'god-eyes').faces.every(v=>v===6));
  assert.equal(s.events.filter(e=>e.kind==='god-eyes').length,1);
 }
});
test('ZechsFever replaces the opponent dice; only one dice special per roll',()=>{
 const s=duel(ready('ZechsFever','GodEyez',{aHp:200,bHp:200}),[4,5],[2,3]);
 assert.equal(s.events.filter(e=>e.kind==='god-eyes').length,1);assert.equal(event(s,'god-eyes').special,'ZechsFever');
 assert.deepEqual(event(s,'god-eyes').faces,[6,6]);
 assert.ok(s.events.some(e=>e.kind==='damage'&&e.id==='b'&&e.reason==='normal-self'&&e.amount===50));
});
test('Zero&Pain restores HP only and does not award a KO',()=>{
 const fixture=ready('Zero&Pain',null,{aHp:50});for(const id of ['a','b'])fixture.players[id].deck.activeSubKeys=[];
 const s=duel(fixture,[6,6],[2,3]);
 assert.equal(s.players.a.hp,50);assert.equal(event(s,'special-revive').special,'Zero&Pain');assert.ok(!s.eliminated.includes('a'));assert.ok(!s.events.some(e=>e.kind==='ko'&&e.victim==='a'));
});
test('Anastasiz needs a real increase and can revive after attack',()=>{
 const s=duel(ready('Anastasiz',null,{aHp:50,aPilot:'jake'}),[1,5],[2,2]);
 assert.ok(s.events.some(e=>e.kind==='heal'&&e.id==='a'));assert.equal(event(s,'special-revive')?.special,'Anastasiz');assert.equal(s.players.a.hp,650);
 const no=duel(ready('Anastasiz',null,{aHp:50,aPilot:'jake'}),[4,5],[2,2]);
 assert.ok(!event(no,'special-revive'));
});
test('GodEyez accumulates original and replacement critical and Arts only inside trial',()=>{
 const s=duel(ready('GodEyez'),[1,5],[2,3]);
 assert.equal(event(s,'god-eyes')?.special,'GodEyez');assert.equal(event(s,'attack-result').attack,Math.min(650,s.players.a.attack[1]+300));
 const plain=duel(ready('Zhift',null,{specialTrial:false}),[4,5],[2,3]);assert.ok(!event(plain,'god-eyes'));assert.equal(publicDeckCombat(plain).players.a.special,undefined);
});

test('dice specials compare only the current opponent HP, including ties',()=>{
 for(const skill of ['GodEyez','ZechsFever','Zhift']){
  for(const [hp,expected] of [[150,true],[200,true],[250,false]]){
   const s=ready(skill,null,{aHp:hp,bHp:200});s.players.c.hp=50;
   const view=publicDeckCombat(s);assert.equal(view.players.a.specialReady,expected);
   assert.equal(!!event(duel(s,[4,5],[2,3]),'god-eyes'),expected,skill+' '+hp);
  }
 }
});

test('Zero&Pain arms on a single resolved six even without self damage, not enemy burn',()=>{
 const s=duel(ready('Zero&Pain',null,{aHp:50}),[6],[2]);
 assert.equal(event(s,'special-revive')?.hp,50);assert.ok(!s.events.some(e=>e.kind==='damage'&&e.id==='a'&&e.reason==='normal-self'));
 const no=duel(ready('Zero&Pain',null,{aHp:50,bPilot:'ray'}),[4,4],[2,3]);
 assert.ok(no.events.some(e=>e.kind==='damage'&&e.id==='a'&&e.reason==='normal-pilot'));assert.ok(!event(no,'special-revive'));
});

test('Anastasiz restores grave, main and SP without returning cards to the draw pile',()=>{
 const fixture=ready('Anastasiz',null,{aHp:50,aPilot:'jake'}),p=fixture.players.a;
 p.deck.main=null;p.deck.subs=[{key:'sub-0',pilot:'jake',deckIndex:4},{key:'sub-1',pilot:'arts',deckIndex:5}];p.deck.activeSubKeys=['sub-0','sub-1'];p.deck.grave=[{key:'main',pilot:'jake'},{key:'sub-2',pilot:'shield',deckIndex:0}];p.deck.banishedNames=['盾'];p.spUsed=true;p.spTurns=3;const remaining=p.deck.drawPile.length;
 const s=duel(fixture,[1,5],[2,2]),q=s.players.a;
 assert.equal(q.hp,650);assert.equal(q.spTurns,0);assert.equal(q.spUsed,false);assert.equal(q.spRecovery,0);assert.equal(q.deck.main.pilot,'jake');assert.equal(q.deck.drawPile.length,remaining);assert.deepEqual(q.deck.grave,[]);assert.deepEqual(q.deck.banishedNames,[]);assert.deepEqual(q.deck.activeSubKeys,['sub-0','sub-1']);assert.ok(q.deck.subs.some(c=>c.key==='sub-2'));
});

test('new owner trial Zero&Pain revives at 300 without restoring pilots or SP',()=>{
 const fixture=ready('Zero&Pain',null,{aHp:50});fixture.adaptiveBossTrial=true;for(const id of ['a','b'])fixture.players[id].deck.activeSubKeys=[];
 const p=fixture.players.a;p.spUsed=true;p.spTurns=3;p.deck.main=null;p.deck.banishedNames=['ギル'];p.deck.grave=[{key:'main',pilot:'arts'}];
 const s=duel(fixture,[6,6],[2,3]);assert.equal(s.players.a.hp,300);assert.equal(event(s,'special-revive').hp,300);assert.equal(s.players.a.spUsed,true);assert.equal(s.players.a.spTurns,3);assert.equal(s.players.a.deck.main,null);assert.deepEqual(s.players.a.deck.banishedNames,['ギル']);assert.ok(!s.eliminated.includes('a'));
});

test('new owner trial restores only initial machine HP for Anastasiz, no cards or SP',()=>{
 const fixture=ready('Anastasiz',null,{aHp:50,aPilot:'jake',aMachine:'帝'}),p=fixture.players.a;fixture.tacticalBossTrial=true;
 p.deck.main=null;p.deck.subs=[{key:'sub-0',pilot:'jake',deckIndex:4},{key:'sub-1',pilot:'arts',deckIndex:5}];p.deck.activeSubKeys=['sub-0','sub-1'];p.deck.grave=[{key:'main',pilot:'jake'},{key:'sub-2',pilot:'shield',deckIndex:0}];p.deck.banishedNames=['盾'];p.spUsed=true;p.spTurns=3;const remaining=p.deck.drawPile.length;
 const s=duel(fixture,[1,5],[2,2]),q=s.players.a;assert.equal(q.hp,400);assert.equal(event(s,'special-revive').hp,400);assert.equal(q.spTurns,3);assert.equal(q.spUsed,true);assert.equal(q.deck.main,null);assert.equal(q.deck.drawPile.length,remaining);assert.deepEqual(q.deck.grave,p.deck.grave);assert.deepEqual(q.deck.banishedNames,['盾']);assert.ok(!q.deck.subs.some(c=>c.key==='sub-2'));
});
test('new owner trial Zero&Pain returns to 50',()=>{const fixture=ready('Zero&Pain',null,{aHp:50});fixture.adaptiveBossTrial=true;fixture.tacticalBossTrial=true;for(const id of ['a','b'])fixture.players[id].deck.activeSubKeys=[];const s=duel(fixture,[6,6],[2,3]);assert.equal(s.players.a.hp,50);assert.equal(event(s,'special-revive').hp,50);});

test('tactical Zero&Pain counters for 50 after revival, with active Kul and Emperor healing',()=>{
 for(const [pilots,hp] of [[['arts'],50],[['kul-master'],100],[['kul-master','emperor'],150]]){
  const fixture=ready('Zero&Pain',null,{aHp:50,bHp:400,aPilot:pilots[0]});
  fixture.adaptiveBossTrial=true;fixture.tacticalBossTrial=true;
  for(const id of ['a','b'])fixture.players[id].deck.activeSubKeys=[];
  if(pilots.length>1){fixture.players.a.deck.subs=[{key:'sub-0',pilot:pilots[1],deckIndex:0}];fixture.players.a.deck.activeSubKeys=['sub-0'];}
  const s=duel(fixture,[6,6],[2,3]),revive=event(s,'special-revive');
  assert.equal(revive.hp,50);assert.equal(s.players.a.hp,hp);assert.equal(s.players.b.hp,350);
  assert.equal(revive.counter.amount,50);assert.equal(revive.counter.ownAfter,hp);
  assert.ok(s.events.indexOf(revive)<s.events.findIndex(e=>e.reason==='special-counter'));
  assert.equal(s.events.filter(e=>e.kind==='heal'&&e.id==='a').reduce((n,e)=>n+e.amount,0),hp-50);
 }
});
test('Zero&Pain counter can defeat an opponent and decide the match',()=>{
 const fixture=ready('Zero&Pain',null,{aHp:50,bHp:50});fixture.adaptiveBossTrial=true;fixture.tacticalBossTrial=true;
 for(const id of ['a','b'])fixture.players[id].deck.activeSubKeys=[];
 fixture.players.c.hp=0;fixture.eliminated=['c'];
 const s=duel(fixture,[6,6],[2,3]);assert.equal(s.winner,'a');assert.equal(s.players.a.hp,50);assert.equal(s.players.b.hp,0);
 assert.ok(s.events.some(e=>e.kind==='ko'&&e.victim==='b'&&e.killer==='a'));
});

test('readiness glow compares only the current duel and preserves revive flags',()=>{
 const board={players:{a:{special:'GodEyez',hp:100},b:{special:'Zhift',hp:150},c:{special:'ZechsFever',hp:50}}};
 assert.equal(specialDisplayReady(board,'a','a','b'),true);
 assert.equal(specialDisplayReady(board,'b','a','b'),false);
 assert.equal(specialDisplayReady(board,'c','a','b'),false);
 board.players.b.hp=100;assert.equal(specialDisplayReady(board,'b','a','b'),true);
 board.players.b.hp=0;assert.equal(specialDisplayReady(board,'a','a','b'),false);
 for(const special of ['Zero&Pain','Anastasiz']){board.players.a.special=special;board.players.a.specialReady=true;assert.equal(specialDisplayReady(board,'a','a','b'),true);board.players.a.specialReady=false;assert.equal(specialDisplayReady(board,'a','a','b'),false);}
});
test('final Zero&Pain counter heals with both active pilots and plays KO last',()=>{
 const fixture=ready('Zero&Pain',null,{aHp:50,bHp:50,aPilot:'kul-master'});fixture.adaptiveBossTrial=true;fixture.tacticalBossTrial=true;
 fixture.players.a.deck.subs=[{key:'sub-0',pilot:'emperor',deckIndex:0}];fixture.players.a.deck.activeSubKeys=['sub-0'];fixture.players.b.deck.activeSubKeys=[];
 fixture.players.c.hp=0;fixture.eliminated=['c'];
 const before=publicDeckCombat(fixture),s=duel(fixture,[6,6],[2,3]);
 assert.equal(s.winner,'a');assert.equal(s.players.a.hp,150);assert.equal(s.players.b.hp,0);
 const scenes=specialPresentationSteps(before,s.events);
 assert.equal(scenes.length,3);assert.equal(scenes[0].hpBefore.a,0);assert.equal(scenes[0].hpBefore.b,50);
 assert.equal(scenes[1].counterOnly,true);assert.equal(scenes[1].hpBefore.a,50);assert.equal(scenes[1].counter.ownAfter,150);
 assert.equal(scenes[2].kind,'special-ko');assert.deepEqual(scenes[2].ids,['b']);assert.equal(scenes[2].hpBefore.a,150);assert.equal(scenes[2].hpBefore.b,0);
 assert.equal(specialReviveFrame({openedAt:0,showcase:scenes[1]},0),'counter');assert.equal(specialReviveFrame({openedAt:0,showcase:scenes[1]},1400),'recovery');
 for(const kind of ['god-eyes','result','special-revive','special-ko'])assert.equal(canAcknowledgeElimination({battle:s,window:{kind,before}},'b'),false);
 assert.equal(canAcknowledgeElimination({battle:s,window:null},'b'),true);
});
test('special presentation preserves both initial revivals before either counter',()=>{
 const before={players:{a:{hp:50,maxHp:650},b:{hp:50,maxHp:650},c:{hp:200,maxHp:650}}};
 const da={kind:'damage',id:'a',amount:50},db={kind:'damage',id:'b',amount:50},hit={kind:'damage',id:'b',amount:50,reason:'special-counter'};
 const a={kind:'special-revive',id:'a',special:'Zero&Pain',hp:50,counter:{target:'b',amount:50,before:50,after:0,ownAfter:50,events:[hit]}},b={kind:'special-revive',id:'b',special:'Zero&Pain',hp:50};
 const steps=specialPresentationSteps(before,[da,db,a,b,hit,{kind:'ko',victim:'b'}]);
 assert.deepEqual(steps.map(e=>e.kind==='special-ko'?'ko':e.counterOnly?'counter':e.id),['a','b','counter','ko']);
 assert.deepEqual(steps[2].hpBefore,{a:50,b:50,c:200});
});

test('Zero&Pain readiness does not glow for a six converted to one before resolution',()=>{
 const board={players:{a:{special:'Zero&Pain',hp:100,specialReady:false},b:{special:'Zero&Pain',hp:100,specialReady:false}}};
 const raw={turn:'a',target:'b',turnFaces:[6,6],targetFaces:[2,6]},resolved={...raw,turnFaces:[1,1]};
 const first=markFumbleReady(board,raw,resolved);
 assert.equal(first.players.a.specialReady,false);assert.equal(first.players.b.specialReady,true);
 const next=markFumbleReady(first,resolved,resolved);
 assert.equal(next.players.a.specialReady,false);assert.equal(next.players.b.specialReady,true);
 assert.equal(markFumbleReady(board,raw).players.a.specialReady,true);
});
test('special presentation preserves the duel participants before advancing the turn',()=>{
 const before={turn:'a',target:'b',players:{a:{hp:50,maxHp:650},b:{hp:100,maxHp:650},c:{hp:200,maxHp:650}}};
 const events=[{kind:'normal-roll',turn:'a',target:'b'},{kind:'damage',id:'a',amount:50},{kind:'special-revive',id:'a',special:'Zero&Pain',hp:50}];
 const steps=specialPresentationSteps(before,events);
 assert.equal(steps[0].duelTurn,'a');assert.equal(steps[0].duelTarget,'b');
});

test('counter presentation follows normal pilot ability and each real healing amount',()=>{
 const step={id:'a',hp:50,counterOnly:true,counter:{target:'b',amount:50,before:50,after:0,ownAfter:150,events:[{kind:'damage',id:'b',amount:50},{kind:'pilot-activation',owner:'a',pilot:'kul-master',cardKey:'main'},{kind:'heal',id:'a',amount:50},{kind:'pilot-activation',owner:'a',pilot:'emperor',cardKey:'sub-0'},{kind:'heal',id:'a',amount:50}]}};
 const w={openedAt:100,showcase:step};
 assert.equal(specialCounterDuration(step),5400);
 assert.deepEqual([0,1400,2400,3400,4400].map(t=>{const b=specialCounterBeat(w,100+t);return [b.kind,b.hp,b.amount];}),[['hit',50,50],['ability',50,50],['heal',100,50],['ability',100,50],['heal',150,50]]);
 const noHeal={...step,counter:{...step.counter,ownAfter:50,events:step.counter.events.slice(0,1)}};
 assert.equal(specialCounterDuration(noHeal),1400);
 assert.equal(specialCounterBeat({openedAt:0,showcase:noHeal},1399).kind,'hit');
});

test('all five specials are independent of their named support pilot',()=>{
 for(const skill of ['GodEyez','ZechsFever','Zhift','Zero&Pain','Anastasiz']){
  const pilot=skill==='Anastasiz'?'jake':'arts';
  const fixture=ready(skill,null,{aHp:50,bHp:400,aPilot:pilot});
  fixture.adaptiveBossTrial=true;fixture.tacticalBossTrial=true;
  for(const id of ['a','b'])fixture.players[id].deck.activeSubKeys=[];
  // A resolved heal earlier in the same turn qualifies Anastasiz, regardless of pilot.
  if(skill==='Anastasiz')fixture.players.a.specialHealed=true;
  const s=duel(fixture,['Zero&Pain','Anastasiz'].includes(skill)?[6,6]:[4,5],[2,3]);
  const e=event(s,['Zero&Pain','Anastasiz'].includes(skill)?'special-revive':'god-eyes');
  assert.equal(e?.special,skill);
  assert.equal(s.players.a.deck.main.pilot,pilot);
  if(skill==='Zero&Pain'){assert.equal(s.players.a.hp,50);assert.equal(e.counter.ownAfter,50);assert.equal(specialCounterDuration({hp:50,counter:e.counter}),1400);}
 }
});
test('Zero&Pain interrupts the target self damage before Anastasiz revives',()=>{
 const fixture=ready('Zero&Pain','Anastasiz',{aHp:50,bHp:50,aPilot:'arts',bPilot:'arts'});
 fixture.adaptiveBossTrial=true;fixture.tacticalBossTrial=true;
 for(const id of ['a','b'])fixture.players[id].deck.activeSubKeys=[];
 fixture.players.b.specialHealed=true;
 const before=publicDeckCombat(fixture),s=duel(fixture,[6,6],[6,6]),steps=specialPresentationSteps(before,s.events);
 assert.deepEqual(s.events.filter(e=>e.kind==='special-revive'||e.kind==='damage').map(e=>e.kind==='special-revive'?e.special:e.id+':'+e.reason),['a:normal-self','Zero&Pain','b:special-counter','Anastasiz']);
 assert.equal(s.players.a.hp,50);assert.equal(s.players.b.hp,s.players.b.initialHp);
 assert.deepEqual(steps.map(e=>e.counterOnly?'counter':e.special),['Zero&Pain','counter','Anastasiz']);
 assert.equal(steps[2].hpBefore.b,0);
});
test('Anastasiz first then Zero&Pain: self damage follows the first revival, then counter',()=>{
 const fixture=ready('Anastasiz','Zero&Pain',{aHp:50,bHp:50,aPilot:'arts',bPilot:'arts'});
 fixture.adaptiveBossTrial=true;fixture.tacticalBossTrial=true;
 for(const id of ['a','b'])fixture.players[id].deck.activeSubKeys=[];
 fixture.players.a.specialHealed=true;
 const before=publicDeckCombat(fixture),s=duel(fixture,[6,6],[6,6]),steps=specialPresentationSteps(before,s.events);
 assert.deepEqual(s.events.filter(e=>e.kind==='special-revive'||e.kind==='damage').map(e=>e.kind==='special-revive'?e.special:e.id+':'+e.reason),['a:normal-self','Anastasiz','b:normal-self','Zero&Pain','a:special-counter']);
 assert.equal(s.players.a.hp,s.players.a.initialHp-50);assert.equal(s.players.b.hp,50);
 assert.deepEqual(steps.map(e=>e.counterOnly?'counter':e.effectOnly?'effect':e.special),['Anastasiz','effect','effect','Zero&Pain','counter']);
});
test('two Zero&Pain holders revive once each, nested counter kills original source and discards its old healing',()=>{
 const fixture=ready('Zero&Pain','Zero&Pain',{aHp:50,bHp:50,aPilot:'kul-master',bPilot:'arts'});
 fixture.adaptiveBossTrial=true;fixture.tacticalBossTrial=true;
 for(const id of ['a','b'])fixture.players[id].deck.activeSubKeys=[];
 const before=publicDeckCombat(fixture),s=duel(fixture,[6,6],[6,6]),steps=specialPresentationSteps(before,s.events);
 assert.deepEqual(s.events.filter(e=>e.kind==='special-revive'||e.kind==='damage').map(e=>e.kind==='special-revive'?e.id+':revive':e.id+':'+e.reason),['a:normal-self','a:revive','b:special-counter','b:revive','a:special-counter']);
 assert.equal(s.players.a.hp,0);assert.equal(s.players.b.hp,50);assert.ok(s.eliminated.includes('a'));
 assert.ok(!s.events.some(e=>e.kind==='heal'&&e.id==='a'));
 assert.deepEqual(steps.map(e=>e.counterOnly?'counter:'+e.id:e.kind==='special-ko'?'ko':e.id),['a','counter:a','b','counter:b','ko']);
});
test('revived machine loses previously queued effects but other surviving machine still resolves self damage',()=>{
 const fixture=ready('Zero&Pain',null,{aHp:50,bHp:200,aPilot:'shield',bPilot:'shield'});
 fixture.adaptiveBossTrial=true;fixture.tacticalBossTrial=true;
 for(const id of ['a','b'])fixture.players[id].deck.activeSubKeys=[];
 const s=duel(fixture,[6,6],[6,6]);
 assert.ok(!s.events.some(e=>e.kind==='pilot-activation'&&e.owner==='a'));
 assert.ok(s.events.some(e=>e.kind==='pilot-activation'&&e.owner==='b'&&e.pilot==='shield'));
 assert.ok(s.events.findIndex(e=>e.kind==='damage'&&e.reason==='special-counter')<s.events.findIndex(e=>e.kind==='damage'&&e.id==='b'&&e.reason==='normal-self'));
});
test('Zero&Pain lethal counter triggers previously qualified Anastasiz after the hit',()=>{
 const fixture=ready('Zero&Pain','Anastasiz',{aHp:50,bHp:50,aPilot:'arts',bPilot:'arts'});
 fixture.adaptiveBossTrial=true;fixture.tacticalBossTrial=true;
 for(const id of ['a','b'])fixture.players[id].deck.activeSubKeys=[];
 fixture.players.b.specialHealed=true; // an actual heal was already recorded earlier in the turn
 const before=publicDeckCombat(fixture),s=duel(fixture,[6,6],[2,3]),steps=specialPresentationSteps(before,s.events);
 assert.equal(s.players.a.hp,50);assert.equal(s.players.b.hp,s.players.b.initialHp);
 assert.deepEqual(steps.map(e=>e.counterOnly?'counter':e.special),['Zero&Pain','counter','Anastasiz']);
 assert.equal(steps[1].counter.after,0);assert.equal(steps[2].hpBefore.b,0);
 assert.ok(!s.eliminated.includes('b'));assert.ok(!steps.some(e=>e.kind==='special-ko'));
});
