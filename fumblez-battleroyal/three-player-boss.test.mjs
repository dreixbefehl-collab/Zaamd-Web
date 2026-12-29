import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {mustRerollSpLoss,bossReroll,ordinaryReroll,bossTarget,bossStance,bossSpForecast,createMatch,cpuStance,advanceMatch,cpuStandby,bossFinishingDice,bossBurnReroll,bossFinishingRoll} from './deck-play.mjs';import {stagedCpuEntries} from './three-player-stages.mjs';
const cards=JSON.parse(readFileSync(new URL('./cards.json',import.meta.url),'utf8'));
const player={id:'me',machine:'騎',pilot:'bull'};
function board(){return createMatch(stagedCpuEntries(player,cards,7,()=>.42),cards,0,()=>.42,{opening:true,speedReroll:true}).battle;}
test('boss chooses beneficial rerolls and keeps certain advantage',()=>{const b=board();b.players.cpu1.hp=650;b.players.me.hp=650;b.pending={a:'cpu1',b:'me',eligible:'cpu1',faces:{cpu1:[6],me:[2]}};assert.equal(bossReroll(b,'cpu1'),'cpu1');b.pending.faces={cpu1:[1],me:[6]};assert.equal(bossReroll(b,'cpu1'),'keep');b.pending.faces={cpu1:[5],me:[1]};assert.ok(['me','cpu1'].includes(bossReroll(b,'cpu1')));});
test('boss targets highest current HP without consuming randomness unless tied',()=>{
 const b=board(),noRoll=()=>assert.fail('unexpected tie roll');
 b.players.me.hp=25;b.players.cpu2.hp=650;
 assert.equal(bossTarget(b,'cpu1',noRoll),'cpu2');
 b.players.me.hp=300;b.players.cpu2.hp=250;
 assert.equal(bossTarget(b,'cpu1',noRoll),'me');
 b.survivalRules=true;b.players.me.hp=0;
 assert.equal(bossTarget(b,'cpu1',noRoll),'cpu2');
});
test('match retains boss flag only for specified CPU',()=>{const g=createMatch(stagedCpuEntries(player,cards,7,()=>.42),cards,0,()=>.42,{opening:true});assert.deepEqual(g.bossIds,['cpu1']);const n=createMatch(stagedCpuEntries(player,cards,4,()=>.42),cards,0,()=>.42,{opening:true});assert.equal(n.bossIds,undefined);});

test('fast boss conserves SP until a decisive point and accounts for relative speed',()=>{const b=board();b.fastRules=true;const p=b.players.cpu1,q=b.players.me,r=b.players.cpu2;for(const x of [p,q,r]){x.deck.subs=[];x.deck.main={key:'main',pilot:'bull'};x.stanceDeclared=false;x.spUsed=false;x.hp=500;x.attack=[200,200,200];x.machine='士';x.df=0;}p.sp=8;q.sp=3;r.sp=4;p.counts=[3,3,3];q.hp=500;b.turn='cpu1';b.attackTarget={kind:'machine'};assert.equal(bossStance(b,'cpu1','me','attack'),'attack');b.scores.cpu1=2;const chance=bossSpForecast(b,'cpu1','me','sp','defense');assert.ok(chance.kill>.60,JSON.stringify(chance));assert.equal(bossStance(b,'cpu1','me','attack'),'sp');q.hp=10;assert.equal(bossStance(b,'cpu1','me','attack'),'attack');q.hp=500;b.attackTarget={kind:'pilot',key:'sub-0'};assert.equal(bossStance(b,'cpu1','me','attack'),'attack');b.attackTarget={kind:'machine'};p.spUsed=true;assert.equal(bossStance(b,'cpu1','me','attack'),'attack');});

test('ordinary CPU uses five of ten useful rerolls, skips nonbeneficial chances, and keeps quota across a save',()=>{let b=board();b.fastRules=true;b.players.cpu1.hp=650;b.players.me.hp=650;const id='cpu1';let count=0;for(let i=0;i<20;i++){b.pending={a:id,b:'me',eligible:id,faces:{cpu1:[6],me:[2]}};const r=ordinaryReroll(b,id,()=>.42);assert.ok(['keep',id].includes(r.value));if(r.value!=='keep')count++;b.players[id].rerollBag=r.bag;b.pending.faces={cpu1:[1],me:[6]};const skipped=ordinaryReroll(b,id,()=>{throw Error('unnecessary random')});assert.equal(skipped.value,'keep');assert.deepEqual(skipped.bag,r.bag);b=JSON.parse(JSON.stringify(b));if(i===9||i===19){assert.equal(count,5);assert.deepEqual(b.players[id].rerollBag,[]);count=0;}}});


test('only the featured boss may choose SP at a real new-rules stance window',()=>{
 for(const id of ['cpu1','cpu2'])for(const difficulty of ['NORMAL','HARD','GAMER']){
  const rng=()=>.42,g=createMatch(stagedCpuEntries(player,cards,11,rng),cards,0,rng,{opening:true,speedReroll:true,fastRules:true,spTurnRules:false,cpuDifficulty:difficulty});
  assert.deepEqual(g.bossIds,['cpu1']);
  const b=g.battle,p=b.players[id],q=b.players.me;
  for(const x of Object.values(b.players)){x.deck.subs=[];x.deck.main={key:'main',pilot:'bull'};x.stanceDeclared=false;x.spUsed=false;x.hp=500;x.attack=[200,200,200];x.machine='士';x.df=0;x.sp=4;}
  p.sp=8;p.counts=[3,3,3];p.defenseCount=0;q.sp=3;b.turn=id;b.scores[id]=1;b.attackTarget={kind:'machine'};g.target='me';
  assert.equal(cpuStance(b,id,'me','attack'),'sp','legacy ordinary decision would spend SP');
  g.window={kind:'target-showcase',deadline:1};
  assert.ok(advanceMatch(g,1,rng));assert.equal(g.window.kind,'stance-turn');
  assert.equal(g.window.fixed[id].stance,id==='cpu1'?'sp':'attack',difficulty);
 }
});

test('all five featured bosses prefer high HP, break ties randomly and retain burn and dice tactics',()=>{
 const rng=()=>.42;
 for(let stage=7;stage<=11;stage++){
  const g=createMatch(stagedCpuEntries(player,cards,stage,rng),cards,0,rng,{opening:true,speedReroll:true,fastRules:true,spTurnRules:false,cpuDifficulty:'NORMAL'}),b=g.battle,id='cpu1',p=b.players[id],q=b.players.me,r=b.players.cpu2;
  assert.deepEqual(g.bossIds,[id]);
  for(const x of [p,q,r]){x.hp=500;x.spUsed=false;x.df=0;x.attack=[250,300,350];x.stanceDeclared=false;}
  p.sp=5;q.sp=3;r.sp=8;q.hp=300;r.hp=300;
  const opponents=b.ring.filter(x=>x!==id);
  for(const [i,roll] of [0,.999].entries()){
   const match=structuredClone(g);match.battle.turn=id;
   match.window={kind:'draw-turn',deadline:1};
   advanceMatch(match,1,()=>roll);
   assert.equal(match.window.fixed[id].target,opponents[i],stage);
  }
  q.hp=50;r.hp=500;q.sp=8;r.sp=3;assert.equal(bossTarget(b,id),'cpu2',stage);
  p.deck.subs=[{key:'a',pilot:'shield'},{key:'b',pilot:'shield'},{key:'c',pilot:'cannon'},{key:'d',pilot:'gil'},{key:'e',pilot:'cannon'}];p.deck.main={key:'main',pilot:'bull'};p.bag=[1,2,3];
  const pilots=keys=>keys===null?p.deck.subs.slice(0,2).map(c=>c.pilot):keys.map(k=>p.deck.subs.find(c=>c.key===k).pilot);
  assert.deepEqual(pilots(cpuStandby(b,id,'me',{boss:true})).sort(),['cannon','shield'],stage);
  q.hp=100;assert.deepEqual(pilots(cpuStandby(b,id,'me',{boss:true})),['shield','shield'],stage);
  assert.equal(bossFinishingDice(b,id,'me'),3);p.hp=50;assert.equal(bossFinishingDice(b,id,'me'),1);p.hp=100;assert.equal(bossFinishingDice(b,id,'me'),2);p.hp=500;
  q.hp=150;assert.equal(bossFinishingDice(b,id,'me'),null);q.hp=100;
  // Actual standby and duel windows use the same boss decision and do not
  // consume the automatic dice allocation bag when manually choosing three.
  b.turn=id;b.deckTarget='me';b.attackTarget={kind:'machine'};b.turnDrawn=true;g.target='me';p.machine='士';q.machine='士';q.deck.subs=[];p.stanceDeclared=true;q.stanceDeclared=true;
  g.window={kind:'stance-showcase',deadline:1,showcase:{side:'target'}};
  assert.equal(advanceMatch(g,1,rng),true);assert.equal(g.window.kind,'standby-turn');assert.deepEqual(pilots(g.window.fixed[id].subs),['shield','shield']);
  assert.equal(advanceMatch(g,g.window.deadline,rng),true);assert.equal(g.window.kind,'duel');assert.ok([2,3].includes(g.window.fixed[id].dice));assert.deepEqual(g.window.updates[id].bag,[1,2,3]);assert.equal(g.window.updates[id].shieldFinishBag.length,9);
 }
});
test('ordinary CPU standby and dice are unchanged; boss falls back to available cards',()=>{
 const b=board();b.fastRules=true;const p=b.players.cpu1,q=b.players.me;p.deck.main={key:'main',pilot:'bull'};p.deck.subs=[{key:'a',pilot:'gil'},{key:'b',pilot:'cannon'},{key:'c',pilot:'cannon'},{key:'d',pilot:'oath'}];q.hp=100;
 assert.deepEqual(cpuStandby(b,'cpu1','me',{boss:true}),['b','c']);assert.notDeepEqual(cpuStandby(b,'cpu1','me'),['b','c']);
 p.deck.subs=[{key:'a',pilot:'gil'},{key:'b',pilot:'oath'},{key:'c',pilot:'bull'}];assert.deepEqual(cpuStandby(b,'cpu1','me',{boss:true}),cpuStandby(b,'cpu1','me'));assert.equal(bossFinishingDice(b,'cpu1','me'),null);
});

test('red emperor can sacrifice dice victory to reroll own three dice for lethal double shield',async()=>{
 const {beginStanceDuel,resolveSpeedReroll}=await import('./deck-battle.mjs');
 const rng=()=>.42,g=createMatch(stagedCpuEntries(player,cards,11,rng),cards,0,rng,{opening:true,speedReroll:true,fastRules:true,spTurnRules:false,cpuDifficulty:'NORMAL'}),b=g.battle,id='cpu1',p=b.players[id],q=b.players.me;
 assert.equal(p.machine,'帝');p.hp=400;p.sp=7;p.deck.main={key:'main',pilot:'emperor-master'};p.deck.subs=[{key:'a',pilot:'shield'},{key:'b',pilot:'shield'}];q.hp=100;q.sp=3;q.df=0;q.deck.main={key:'main',pilot:'bull'};q.deck.subs=[];p.stance='attack';q.stance='attack';p.stanceDeclared=true;q.stanceDeclared=true;b.turn=id;b.turnDrawn=true;b.deckTarget='me';b.attackTarget={kind:'machine'};g.target='me';
 const pending=beginStanceDuel(b,'me',[2,3,4],[2],cards,{speedReroll:true});
 assert.equal(pending.phase,'speed-reroll');assert.equal(pending.pending.eligible,id);assert.equal(pending.players.me.hp,100);
 const kept=resolveSpeedReroll(pending,id,'keep',null,cards);assert.ok(kept.events.some(e=>e.kind==='attack-result'&&e.id==='me'));
 const before=JSON.stringify(pending);assert.equal(bossBurnReroll(pending,id,cards),id);assert.equal(JSON.stringify(pending),before);
 const result=resolveSpeedReroll(pending,id,id,[6,2,3],cards);assert.ok(result.events.some(e=>e.kind==='ko'&&e.killer===id&&e.victim==='me'));assert.equal(result.scores[id],pending.scores[id]+1);assert.ok(!result.events.some(e=>e.kind==='attack-result'));
 g.battle=pending;g.window={kind:'result',deadline:1};assert.equal(advanceMatch(g,1,()=>{throw Error('forecast must not roll RNG')}),true);assert.equal(g.window.kind,'speed-reroll');assert.equal(g.window.fixed[id].reroll,id);
 // Single shield at 100 is chip damage only: do not force a three-dice roll.
 const x=p.deck.subs.pop();p.deck.subs.push({key:'c',pilot:'gil'});assert.equal(bossFinishingDice(b,id,'me'),null);q.hp=50;assert.equal(bossFinishingDice(b,id,'me'),3);q.hp=100;p.deck.subs[1]=x;assert.equal(bossFinishingDice(b,id,'me'),3);
});
test('burn reroll keeps an already certain machine knockout and does not reroll an ineligible boss',async()=>{
 const {beginStanceDuel}=await import('./deck-battle.mjs');
 const g=createMatch(stagedCpuEntries(player,cards,11,()=>.42),cards,0,()=>.42,{opening:true,speedReroll:true,fastRules:true,spTurnRules:false}),b=g.battle,id='cpu1',p=b.players[id],q=b.players.me;
 p.hp=400;p.sp=7;p.deck.subs=[{key:'a',pilot:'shield'},{key:'b',pilot:'shield'}];q.hp=100;q.sp=3;q.deck.subs=[];q.deck.main={key:'main',pilot:'bull'};p.stance='attack';q.stance='attack';p.stanceDeclared=true;q.stanceDeclared=true;b.turn=id;b.turnDrawn=true;b.deckTarget='me';b.attackTarget={kind:'machine'};
 const pending=beginStanceDuel(b,'me',[2],[3,4,5],cards,{speedReroll:true});assert.equal(pending.phase,'speed-reroll');assert.equal(bossBurnReroll(pending,id,cards),'keep');
});

test('each boss shuffles exactly five two-die and five three-die lethal shield choices per ten safe chances at each HP threshold, including resumed matches',()=>{
 for(let stage=7;stage<=11;stage++){
  let b=createMatch(stagedCpuEntries(player,cards,stage,()=>.42),cards,0,()=>.42,{opening:true,fastRules:true,spTurnRules:false}).battle;
  const id='cpu1';let p=b.players[id],q=b.players.me;p.hp=400;q.hp=100;p.deck.main={key:'main',pilot:'bull'};p.deck.subs=[{key:'a',pilot:'shield'},{key:'b',pilot:'shield'}];p.bag=[1,3,2];
  let rngCalls=0;const rng=()=>{rngCalls++;return .42;};const choices=[],choices50=[];
  for(let i=0;i<20;i++){
   const before=JSON.stringify(b);const r=bossFinishingRoll(b,id,'me',rng);assert.equal(JSON.stringify(b),before);
   choices.push(r.value);assert.deepEqual(r.bag,[1,3,2]);p.shieldFinishBag=r.shieldFinishBag;
   const saved=[...p.shieldFinishBag];q.hp=150;assert.equal(bossFinishingRoll(b,id,'me',rng),null);
   q.hp=50;p.deck.subs[1].pilot='cannon';const r50=bossFinishingRoll(b,id,'me',rng);choices50.push(r50.value);assert.deepEqual(r50.bag,[1,3,2]);p.shieldFinish50Bag=r50.shieldFinish50Bag;const saved50=[...p.shieldFinish50Bag];
   p.deck.subs[1].pilot='shield';q.hp=100;
   p.hp=100;assert.equal(bossFinishingRoll(b,id,'me',rng).value,2);p.hp=50;assert.equal(bossFinishingRoll(b,id,'me',rng).value,1);q.hp=50;assert.equal(bossFinishingRoll(b,id,'me',rng).value,1);q.hp=100;p.hp=400;
   assert.deepEqual(p.shieldFinishBag,saved);assert.deepEqual(p.shieldFinish50Bag,saved50);
   b=JSON.parse(JSON.stringify(b));p=b.players[id];q=b.players.me;
   if(i===9||i===19){for(const xs of [choices,choices50])assert.deepEqual(xs.splice(0).sort(),[2,2,2,2,2,3,3,3,3,3]);assert.deepEqual(p.shieldFinishBag,[]);assert.deepEqual(p.shieldFinish50Bag,[]);}
  }
  assert.equal(rngCalls,36);
 }
});
test('real boss dice window consumes exactly its planned shield quota once, including when saved',()=>{
 const rng=()=>.42,g=createMatch(stagedCpuEntries(player,cards,11,rng),cards,0,rng,{opening:true,fastRules:true,spTurnRules:false,speedReroll:true}),b=g.battle,id='cpu1',p=b.players[id],q=b.players.me;
 p.hp=400;p.sp=7;p.deck.main={key:'main',pilot:'emperor-master'};p.deck.subs=[{key:'a',pilot:'shield'},{key:'b',pilot:'shield'}];p.bag=[1,2,3];p.shieldFinishBag=[2,3];q.hp=100;q.sp=3;q.deck.main={key:'main',pilot:'bull'};q.deck.subs=[];b.turn=id;b.turnDrawn=true;b.deckTarget='me';b.attackTarget={kind:'machine'};p.stanceDeclared=true;q.stanceDeclared=true;g.target='me';
 g.window={kind:'stance-showcase',deadline:1,showcase:{side:'target'}};
 assert.equal(advanceMatch(g,1,()=>{throw Error('quota already shuffled')}),true);assert.equal(g.window.kind,'duel');assert.equal(g.window.fixed[id].dice,2);assert.deepEqual(g.window.updates[id].shieldFinishBag,[3]);assert.deepEqual(p.shieldFinishBag,[2,3]);
 const restored=JSON.parse(JSON.stringify(g));assert.equal(advanceMatch(restored,restored.window.deadline,rng),true);assert.deepEqual(restored.battle.players[id].shieldFinishBag,[3]);assert.deepEqual(restored.battle.players[id].bag,[1,2,3]);
});

test('real boss dice window consumes its separate 50-HP shield quota',()=>{
 const rng=()=>.42,g=createMatch(stagedCpuEntries(player,cards,11,rng),cards,0,rng,{opening:true,fastRules:true,spTurnRules:false,speedReroll:true}),b=g.battle,id='cpu1',p=b.players[id],q=b.players.me;
 p.hp=400;p.sp=7;p.deck.main={key:'main',pilot:'emperor-master'};p.deck.subs=[{key:'a',pilot:'shield'},{key:'b',pilot:'cannon'}];p.bag=[1,2,3];p.shieldFinishBag=[3,2];p.shieldFinish50Bag=[2,3];q.hp=50;q.sp=3;q.deck.main={key:'main',pilot:'bull'};q.deck.subs=[];b.turn=id;b.turnDrawn=true;b.deckTarget='me';b.attackTarget={kind:'machine'};p.stanceDeclared=true;q.stanceDeclared=true;g.target='me';
 g.window={kind:'stance-showcase',deadline:1,showcase:{side:'target'}};
 assert.equal(advanceMatch(g,1,()=>{throw Error('quota already shuffled')}),true);assert.equal(g.window.kind,'duel');assert.equal(g.window.fixed[id].dice,2);assert.deepEqual(g.window.updates[id].shieldFinish50Bag,[3]);assert.equal(g.window.updates[id].shieldFinishBag,undefined);
 const restored=JSON.parse(JSON.stringify(g));assert.equal(advanceMatch(restored,restored.window.deadline,rng),true);assert.deepEqual(restored.battle.players[id].shieldFinish50Bag,[3]);assert.deepEqual(restored.battle.players[id].shieldFinishBag,[3,2]);assert.deepEqual(restored.battle.players[id].bag,[1,2,3]);
});

test('SP turn losing dice always trigger a reroll even when the ordinary CPU quota says keep',()=>{
 for(const [own,opp] of [[[6],[2]],[[5],[1]],[[2],[2,3]],[[2,3,4],[2]]]){
  for(const turn of ['cpu1','me']){
   const b=board(),id='cpu1',other='me';b.fastRules=true;b.spTurnRules=true;b.players[id].hp=150;b.players[other].hp=650;b.players[id].stance='sp';b.players[id].rerollBag=[false,false,true];
   b.pending={a:turn,b:turn===id?other:id,eligible:id,faces:{[id]:own,[other]:opp}};
   assert.equal(mustRerollSpLoss(b,id),true);
   const result=ordinaryReroll(b,id,()=>{throw Error('mandatory reroll must not consume RNG or quota')});
   assert.ok([id,other].includes(result.value));assert.deepEqual(result.bag,[false,false,true]);assert.ok([id,other].includes(bossReroll(b,id)));
  }
 }
});
test('mandatory SP rerolls apply at actual CPU and boss selection windows, including practice',()=>{
 for(const [stage,practice] of [[1,false],[7,false],[1,true]]){
  const rng=()=>.42,g=createMatch(stagedCpuEntries(player,cards,stage,rng),cards,0,rng,{opening:true,fastRules:true,survivalRules:true,practice,speedReroll:true}),b=g.battle,id='cpu1';
  b.turn=id;g.target='me';b.phase='speed-reroll';b.players[id].stance='sp';b.players[id].hp=150;b.players[id].rerollBag=[false];b.pending={a:id,b:'me',eligible:id,faces:{[id]:[6],me:[2]}};g.window={kind:'result',deadline:1};
  assert.equal(advanceMatch(g,1,rng),true);assert.equal(g.window.kind,'speed-reroll');assert.ok([id,'me'].includes(g.window.fixed[id].reroll));
 }
});
test('red HP fragile bosses use eligible SP turns without a forecast threshold; speed, exhausted turns and missing pilot still prohibit SP',()=>{
 for(let stage=7;stage<=11;stage++){
  const g=createMatch(stagedCpuEntries(player,cards,stage,()=>.42),cards,0,()=>.42,{opening:true,fastRules:true,survivalRules:true}),b=g.battle,id='cpu1',p=b.players[id],q=b.players.me;
  p.hp=150;p.df=50;p.sp=8;q.sp=3;p.spUsed=false;p.spTurns=0;p.stanceDeclared=false;
  for(const hp of [50,100,150,162]){p.hp=hp;assert.equal(bossStance(b,id,'me','defense'),'sp');}
  p.hp=150;q.sp=8;assert.equal(bossStance(b,id,'me','defense'),'defense');q.sp=3;p.spTurns=3;assert.equal(bossStance(b,id,'me','defense'),'defense');p.spTurns=0;p.spUsed=true;assert.equal(bossStance(b,id,'me','defense'),'defense');p.spUsed=false;p.deck.main=null;assert.equal(bossStance(b,id,'me','defense'),'defense');
 }
});

test('high DF bosses favor DF unless even available Gil cannot protect the final 50 HP',()=>{
 for(const stage of [7,8,9,10]){
  const g=createMatch(stagedCpuEntries(player,cards,stage,()=>.42),cards,0,()=>.42,{opening:true,fastRules:true,survivalRules:true});
  const b=g.battle,id='cpu1',p=b.players[id],q=b.players.me;
  assert.ok(p.df>=100);b.turn='me';b.attackTarget={kind:'machine'};q.sp=p.sp;q.machine='士';q.deck.main={key:'main',pilot:'jake'};q.deck.subs=[];q.stance='attack';q.stanceDeclared=true;q.attack=[250,300,350];
  p.deck.subs=[];p.hp=500;assert.equal(bossStance(b,id,'me','attack'),'defense');
  p.hp=50;assert.equal(bossStance(b,id,'me','attack'),'attack');
  q.attack=[p.df+50,p.df+100,p.df+150];
  p.deck.subs=[{key:'a',pilot:'shield'},{key:'b',pilot:'jake'},{key:'g',pilot:'gil'}];
  assert.equal(bossStance(b,id,'me','attack'),'defense');p.stance='defense';
  const selected=cpuStandby(b,id,'me',{boss:true});assert.ok(selected.includes('g'));
  p.stance='attack';assert.deepEqual(cpuStandby(b,id,'me',{boss:true}),null);
  p.stance='sp';assert.deepEqual(cpuStandby(b,id,'me',{boss:true}),null);
 }
});
test('actual CPU stance and standby agree on Gil for both seats, including guide and bosses',()=>{
 for(const boss of [false,true])for(const practice of [false,true])for(const seat of ['cpu1','me'])for(const unavoidable of [false,true]){
  if(boss&&practice)continue;
  const entries=stagedCpuEntries(player,cards,7,()=>.42).map(e=>({...e,cpu:e.id===seat,boss:boss&&e.id===seat}));
  const g=createMatch(entries,cards,0,()=>.42,{opening:true,fastRules:true,survivalRules:true,practice}),b=g.battle;
  const enemy=seat==='cpu1'?'me':'cpu1',p=b.players[seat],q=b.players[enemy];
  b.turn='cpu1';b.turnDrawn=true;b.deckTarget='me';b.attackTarget={kind:'machine'};g.target='me';
  p.df=50;p.sp=3;q.sp=3;q.deck.subs=[];p.hp=500;p.deck.subs=[{key:'g',pilot:'gil'},{key:'a',pilot:'jake'},...(unavoidable?[]:[{key:'b',pilot:'shield'}])];delete p.deck.activeSubKeys;
  p.stanceBag=['attack'];q.stance='attack';q.stanceDeclared=seat==='me';
  g.window=seat==='cpu1'?{kind:'target-showcase',deadline:1}:{kind:'stance-showcase',deadline:1,showcase:{side:'turn'}};
  assert.equal(advanceMatch(g,1,()=>.42),true);
  assert.equal(g.window.fixed[seat].stance,unavoidable?'defense':'attack');
  advanceMatch(g,g.window.deadline,()=>.42);assert.equal(g.battle.players[seat].stance,unavoidable?'defense':'attack');
  g.battle.players[enemy].stanceDeclared=true;g.window={kind:'stance-showcase',deadline:1,showcase:{side:'target'}};
  advanceMatch(g,1,()=>.42);
  if(!unavoidable){assert.equal(g.window.kind,seat==='cpu1'?'standby-turn':'standby-target');assert.deepEqual([...g.window.fixed[seat].subs].sort(),['a','b']);}
 }
});

 test('actual main Gil CPU mode selection honors 50 percent SP and sub Gil DF priority on both seats',()=>{
 for(const seat of ['cpu1','me'])for(const unavoidable of [false,true])for(const [roll,expected] of [[.499,'sp'],[.5,'attack']]){
  const entries=stagedCpuEntries(player,cards,3,()=>.42).map(e=>({...e,cpu:e.id===seat,boss:false,...(e.id===seat?{machine:'官',pilot:'gil'}:{})}));
  const g=createMatch(entries,cards,0,()=>.42,{opening:true,fastRules:true,survivalRules:true}),b=g.battle;
  const enemy=seat==='cpu1'?'me':'cpu1',p=b.players[seat],q=b.players[enemy];
  b.turn='cpu1';b.turnDrawn=true;b.deckTarget='me';b.attackTarget={kind:'machine'};g.target='me';
  p.sp=6;q.sp=3;p.hp=q.hp=650;p.deck.subs=[{key:'g',pilot:'gil'},{key:'a',pilot:'jake'},...(unavoidable?[]:[{key:'b',pilot:'shield'}])];delete p.deck.activeSubKeys;
  q.deck.subs=[];p.stanceBag=['attack'];q.stance='attack';q.stanceDeclared=seat==='me';
  g.window=seat==='cpu1'?{kind:'target-showcase',deadline:1}:{kind:'stance-showcase',deadline:1,showcase:{side:'turn'}};
  assert.equal(advanceMatch(g,1,()=>roll),true);assert.equal(g.window.fixed[seat].stance,unavoidable?'defense':expected);
  advanceMatch(g,g.window.deadline,()=>roll);assert.equal(g.battle.players[seat].stance,unavoidable?'defense':expected);
  g.battle.players[enemy].stanceDeclared=true;g.window={kind:'stance-showcase',deadline:1,showcase:{side:'target'}};advanceMatch(g,1,()=>roll);
  if(!unavoidable){assert.equal(g.window.kind,seat==='cpu1'?'standby-turn':'standby-target');assert.deepEqual([...g.window.fixed[seat].subs].sort(),['a','b']);}
 }
});
