import assert from 'node:assert/strict';
import {test} from 'node:test';
import {cards} from './cards-data.mjs';
import {beginStanceDuel, chooseAttackTarget, chooseOpponent, declareStance, drawTurn, newBattle, resolveSpeedReroll} from './deck-battle.mjs';
import {advanceMatch, createMatch, godEyesFrame, publicMatch, tickMatch} from './deck-play.mjs';
import {challengeCpuEntries} from './three-player-stages.mjs';
import {cpuRequest, cpuRunKey} from './cpu-service.mjs';
import {CHALLENGE_RANK_KEY} from './ranking.mjs';

const deck=Array(12).fill('arts');
const setup=[
 {id:'you',machine:'士',pilot:'arts',deck},
 {id:'fan',machine:'将',pilot:'fan',deck,cpu:true},
 {id:'other',machine:'騎',pilot:'bull',deck,cpu:true},
];
function ready({lowest=true, fanStance='attack', enabled=true, knockedOut=false, playerSp=false}={}){
 const entries=playerSp?setup.map(e=>e.id==='you'?{...e,machine:'将'}:e.id==='fan'?{...e,machine:'士'}:e):setup;
 let battle=newBattle(entries,cards,()=>0.999,{fastRules:true,survivalRules:true});
 battle.turn='you';
 battle.players.you.hp=100;
 battle.players.fan.hp=lowest?350:90;
 battle.players.other.hp=knockedOut?0:400;
 if(enabled)battle.godEyesPlayer='you';
 battle=chooseAttackTarget(chooseOpponent(drawTurn(battle,cards),cards,'fan'));
 return declareStance(declareStance(battle,'you',playerSp?'sp':'defense'),'fan',fanStance);
}
const intervention=b=>b.events.find(e=>e.kind==='god-eyes');

test('GodEyez replaces the same number of dice and protects all ones from Fan',()=>{
 for(const faces of [[6],[1,6],[6,4,6],[1,1,4]]){
  const b=beginStanceDuel(ready(),'fan',faces,faces.length===1?[4]:[4,5],cards);
  assert.deepEqual(intervention(b)?.faces,faces.map(()=>1));
  const at=b.events.indexOf(intervention(b));
  assert.deepEqual(b.events[at+1].turnFaces,faces.map(()=>1));
  assert(!b.events.slice(at+1).some(e=>e.kind==='pilot-conversion'&&e.id==='you'));
  if(faces.length===3)assert(b.events.slice(0,at).some(e=>e.kind==='damage'&&e.id==='you'&&e.reason==='normal-self'));
 }
 for(const config of [{lowest:false},{enabled:false}]){
  assert(!intervention(beginStanceDuel(ready(config),'fan',[6],[4],cards)));
 }
});

test('GodEyez compares only living machines, including the final duel',()=>{
 for(const [opponentHP,expected] of [[350,true],[100,true],[90,false]]){
  const b=ready({knockedOut:true});
  b.eliminated=['other'];
  b.players.fan.hp=opponentHP;
  const result=beginStanceDuel(b,'fan',[6,2],[4],cards);
  assert.equal(!!intervention(result),expected);
  if(expected)assert.deepEqual(intervention(result).faces,[1,1]);
 }
 const b=ready({knockedOut:true,enabled:false});
 b.eliminated=['other'];
 assert(!intervention(beginStanceDuel(b,'fan',[6,2],[4],cards)));
 const dead=ready({knockedOut:true});
 dead.eliminated=['other'];
 assert(!intervention(beginStanceDuel(dead,'fan',[6,6,6],[4],cards)));
 const sp=ready({knockedOut:true,fanStance:'sp'});
 sp.eliminated=['other'];
 const opening=beginStanceDuel(sp,'fan',[2,3],[2],cards,{speedReroll:true});
 const rescue=resolveSpeedReroll(opening,'fan','you',[6,2],cards);
 assert.deepEqual(intervention(rescue)?.faces,[1,1]);
});
test('a shared lowest HP qualifies for GodEyez, including a three-way tie',()=>{
 for(const thirdHP of [400,100]){
  const battle=ready();
  battle.players.fan.hp=100;
  battle.players.other.hp=thirdHP;
  const result=beginStanceDuel(battle,'fan',[6],[4],cards);
  assert.deepEqual(intervention(result)?.faces,[1]);
 }
});
test('GodEyez rescues only actual losses that all ones turn into wins or ties',()=>{
 const duel=(mine,theirs)=>{
  const b=ready();
  b.players.you.hp=200;
  b.players.fan.deck.main.pilot='arts';
  return intervention(beginStanceDuel(b,'fan',mine,theirs,cards));
 };
 for(const [mine,theirs] of [[1,2],[2,3],[3,1]]){
  const roll=count=>[2,3,4].slice(0,count);
  const six=count=>[6,...[2,3].slice(0,count-1)];
  assert(!duel(roll(mine),roll(theirs)));
  assert(!duel(six(mine),roll(theirs)));
  assert(!duel(roll(mine),six(theirs)));
  assert.deepEqual(duel(six(mine),six(theirs))?.faces,Array(mine).fill(1));
  assert(!duel(roll(theirs),roll(mine)));
 }
 assert.deepEqual(duel([5],[2])?.faces,[1]);
 assert.equal(duel([5],[2])?.reason,'dice-value');
 assert.deepEqual(duel([4,5],[1,1])?.faces,[1,1]);
 assert.deepEqual(duel([6],[1])?.faces,[1]);
 assert(!duel([2],[5]));
 assert(!duel([2],[2]));
 assert(!duel([6],[6]));
 assert(!duel([1,6],[2,6])); // Both fumble, but our sum already wins.
});

test('initial pilot and self effects happen first, then Jake and Sword activate on the reroll',()=>{
 const battle=ready();
 battle.players.you.hp=240;
 battle.players.you.deck.main.pilot='jake';
 battle.players.fan.deck.subs[0].pilot='sword';
 const result=beginStanceDuel(battle,'fan',[1,1,4],[2,4,5],cards);
 const at=result.events.indexOf(intervention(result));
 assert(at>0);
 const before=result.events.slice(0,at),after=result.events.slice(at+1);
 assert(before.some(e=>e.kind==='pilot-conversion'&&e.pilot==='fan'));
 assert(before.some(e=>e.kind==='damage'&&e.reason==='normal-self'&&e.amount===50));
 assert.equal(before.filter(e=>e.kind==='pilot-activation'&&e.pilot==='sword').length,1);
 assert.equal(after.filter(e=>e.kind==='pilot-activation'&&e.pilot==='sword').length,1);
 assert(after.some(e=>e.kind==='heal'&&e.reason==='normal-pilot'&&e.amount===150));
 const dead=ready();
 assert(!intervention(beginStanceDuel(dead,'fan',[6,6,6],[3],cards)));
 const arkin=ready();
 arkin.players.you.deck.main.pilot='arkin';
 assert(!intervention(beginStanceDuel(arkin,'fan',[6,6],[4,5],cards)));
});

test('GodEyez checks HP after the initial pilot and self damage effects',()=>{
 const battle=ready();
 battle.players.you.hp=370;
 const result=beginStanceDuel(battle,'fan',[6,6],[2,3],cards);
 assert.deepEqual(intervention(result)?.faces,[1,1]);
 const healed=ready();
 healed.players.you.deck.main.pilot='jake';
 healed.players.fan.deck.main.pilot='arts';
 healed.players.fan.hp=140;
 const recovery=beginStanceDuel(healed,'fan',[1,2,6],[2,3],cards);
 assert(recovery.events.some(e=>e.kind==='heal'&&e.id==='you'&&e.amount===50));
 assert(!intervention(recovery));

});

test('eligible SP rerolls trigger GodEyez again and CPU dice never receive it',()=>{
 const opening=beginStanceDuel(ready({fanStance:'sp'}),'fan',[2,3],[2],cards,{speedReroll:true});
 assert.equal(opening.pending.eligible,'fan');
 const rescue=resolveSpeedReroll(opening,'fan','you',[6,2],cards);
 assert.deepEqual(intervention(rescue)?.faces,[1,1]);
 assert(!intervention(resolveSpeedReroll(opening,'fan','fan',[6],cards)));
});

test('an opponent-only SP reroll into six can newly enable GodEyez and changes the actual duel outcome',()=>{
 for(const config of [{},{knockedOut:true},{enabled:false},{lowest:false}]){
  const b=ready({...config,fanStance:'sp'});
  if(config.knockedOut)b.eliminated=['other'];
  const opening=beginStanceDuel(b,'fan',[6],[3,4],cards,{speedReroll:true});
  assert.equal(opening.pending.eligible,'fan');
  assert(!intervention(opening));
  const rescue=resolveSpeedReroll(opening,'fan','fan',[6,4],cards);
  const expected=config.enabled!==false&&config.lowest!==false;
  assert.equal(!!intervention(rescue),expected);
  if(expected){
   assert.deepEqual(intervention(rescue).faces,[1]);
   const roll=rescue.events.findLast(e=>e.kind==='normal-roll');
   assert.deepEqual(roll.turnFaces,[1]);assert.deepEqual(roll.targetFaces,[6,4]);assert.equal(roll.winner,'you');
   assert.equal(rescue.events.find(e=>e.kind==='attack-result')?.id,'you');
   assert.equal(rescue.events.filter(e=>e.kind==='sp-reroll-used').length,1);
  }
  assert(!intervention(resolveSpeedReroll(opening,'fan','fan',[3,4],cards)));
 }
 // If the player already wins after the CPU fumbles, there is no rescue.
 const safe=beginStanceDuel(ready({fanStance:'sp'}),'fan',[2],[3,4],cards,{speedReroll:true});
 assert(!intervention(resolveSpeedReroll(safe,'fan','fan',[6,4],cards)));
});
test('the GodEyez player can deliberately reroll the opponent with their own SP right',()=>{
 for(const config of [{},{knockedOut:true},{enabled:false},{lowest:false}]){
  const b=ready({...config,playerSp:true});
  if(config.knockedOut)b.eliminated=['other'];
  const opening=beginStanceDuel(b,'fan',[6],[3,4],cards,{speedReroll:true});
  assert.equal(opening.pending.eligible,'you');
  assert(!intervention(opening));
  const rescue=resolveSpeedReroll(opening,'you','fan',[6,4],cards);
  const expected=config.enabled!==false&&config.lowest!==false;
  assert.equal(!!intervention(rescue),expected);
  assert.equal(rescue.events.filter(e=>e.kind==='sp-reroll-used'&&e.id==='you').length,1);
  if(expected){
   assert.deepEqual(intervention(rescue).faces,[1]);
   const roll=rescue.events.findLast(e=>e.kind==='normal-roll');
   assert.deepEqual(roll.turnFaces,[1]);assert.deepEqual(roll.targetFaces,[6,4]);assert.equal(roll.winner,'you');
   assert.equal(rescue.events.find(e=>e.kind==='attack-result')?.id,'you');
  }
  assert(!intervention(resolveSpeedReroll(opening,'you','fan',[3,4],cards)));
  assert(!intervention(resolveSpeedReroll(opening,'you','keep',[],cards)));
 }
});
test('GodEyez displays the original result first and the protected reroll second and stage seven removes it',()=>{
 for(const stage of [6,7]){
  const entries=challengeCpuEntries(setup[0],cards,stage,()=>0.9);
  const created=createMatch(entries,cards,1000,()=>0.9,{
   opening:true,survivalRules:true,fastRules:true,challengeStageNumber:stage,godEyesPlayer:'you',
  });
  assert.equal(created.battle.godEyesPlayer,stage===6?'you':undefined);
 }
 const battle=ready(), match={
  battle,cards,sequence:1,target:'fan',window:{id:1,kind:'duel',deadline:1000,options:{},fixed:{},updates:{},inputs:{you:{dice:2},fan:{dice:2}}},
 };
 let draw=0;
 tickMatch(match,1000,()=>draw++<2?0.99:0.5);
 assert.equal(match.window.kind,'result');
 const early=publicMatch(match,'you');
 assert(early.window.godEyezPrelude);
 assert.deepEqual(early.events[0].turnFaces,[6,6]);
 assert(early.events.some(e=>e.kind==='damage'&&e.id==='you'&&e.reason==='normal-self'));
 const when=match.window.deadline;
 advanceMatch(match,when);
 assert.equal(match.window.kind,'god-eyes');
 const scene=publicMatch(match,'you');
 assert.deepEqual(scene.window.showcase.faces,[1,1]);
 assert.equal(scene.players.you.hp,50);
 assert.deepEqual(scene.events,[]);
 assert.equal(godEyesFrame(match.window,when),'line');
 assert.equal(match.window.deadline-when,3500);
 assert.equal(godEyesFrame(match.window,when+1299),'line');
 assert.equal(godEyesFrame(match.window,when+1300),'reveal');
 assert.equal(godEyesFrame(match.window,when+2249),'reveal');
 assert.equal(godEyesFrame(match.window,when+2250),'rolling');
 assert.equal(godEyesFrame(match.window,when+2829),'rolling');
 assert.equal(godEyesFrame(match.window,when+2830),'result');
 assert.equal(godEyesFrame(match.window,when+3499),'result');
 assert.equal(godEyesFrame({selectAt:when,deadline:when+3100},when+2500),'result');
 tickMatch(match,match.window.deadline,()=>0.99);
 assert.equal(match.window.kind,'result');
 assert(intervention(match.battle));
 assert.deepEqual(publicMatch(match,'you').events[0].turnFaces,[1,1]);
});

test('a GodEyez challenge stays off the ranking at its final settlement',async()=>{
 for(const enabled of [true,false]){
  const id='you',player={id,name:'You',chips:0},playerKey='players-v2';
  const map=new Map([[playerKey,[player]]]);
  const tx={get:async key=>structuredClone(map.get(key)),put:async(key,value)=>map.set(key,structuredClone(value)),delete:async key=>map.delete(key)};
  const draft={machine:'士',pilot:'arts',deck,counts:[3,3,3],formCounts:[3,3,3]};
  const options={cards,allowedPilots:['arts'],playerKey,newId:()=> 'fixture',godEyesEnabled:true,threePlayerEnabled:true,challengeEnabled:true};
  const start=await cpuRequest(tx,player,{mode:'start',draft,godEyes:enabled},1000,options);
  assert.equal(start.status,200);
  const stored=map.get(cpuRunKey(id));
  assert.equal(!!stored.challenge.godEyes,enabled);
  stored.challenge.stage=11;
  stored.match.stage=11;
  stored.match.state.window=null;
  stored.match.state.battle.winner=id;
  await cpuRequest(tx,player,{mode:'read'},1001,options);
  assert.equal(!!map.get(CHALLENGE_RANK_KEY)?.[id],!enabled);
 }
});
