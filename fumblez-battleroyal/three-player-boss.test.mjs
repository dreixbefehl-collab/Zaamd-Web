import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {bossReroll,ordinaryReroll,bossTarget,bossStance,bossSpForecast,createMatch,cpuStance,advanceMatch} from './deck-play.mjs';import {stagedCpuEntries} from './three-player-stages.mjs';
const cards=JSON.parse(readFileSync(new URL('./cards.json',import.meta.url),'utf8'));
const player={id:'me',machine:'騎',pilot:'bull'};
function board(){return createMatch(stagedCpuEntries(player,cards,7,()=>.42),cards,0,()=>.42,{opening:true,speedReroll:true}).battle;}
test('boss chooses beneficial rerolls and keeps certain advantage',()=>{const b=board();b.players.cpu1.hp=650;b.players.me.hp=650;b.pending={a:'cpu1',b:'me',eligible:'cpu1',faces:{cpu1:[6],me:[2]}};assert.equal(bossReroll(b,'cpu1'),'cpu1');b.pending.faces={cpu1:[1],me:[6]};assert.equal(bossReroll(b,'cpu1'),'keep');b.pending.faces={cpu1:[5],me:[1]};assert.ok(['me','cpu1'].includes(bossReroll(b,'cpu1')));});
test('boss targets wounded opponent',()=>{const b=board();b.players.me.hp=25;b.players.cpu2.hp=650;assert.equal(bossTarget(b,'cpu1'),'me');});
test('match retains boss flag only for specified CPU',()=>{const g=createMatch(stagedCpuEntries(player,cards,7,()=>.42),cards,0,()=>.42,{opening:true});assert.deepEqual(g.bossIds,['cpu1']);const n=createMatch(stagedCpuEntries(player,cards,4,()=>.42),cards,0,()=>.42,{opening:true});assert.equal(n.bossIds,undefined);});

test('fast boss conserves SP until a decisive point and accounts for relative speed',()=>{const b=board();b.fastRules=true;const p=b.players.cpu1,q=b.players.me,r=b.players.cpu2;for(const x of [p,q,r]){x.deck.subs=[];x.deck.main={key:'main',pilot:'bull'};x.stanceDeclared=false;x.spUsed=false;x.hp=500;x.attack=[200,200,200];x.machine='士';x.df=0;}p.sp=8;q.sp=3;r.sp=4;p.counts=[3,3,3];q.hp=500;b.turn='cpu1';b.attackTarget={kind:'machine'};assert.equal(bossStance(b,'cpu1','me','attack'),'attack');b.scores.cpu1=2;const chance=bossSpForecast(b,'cpu1','me','sp','defense');assert.ok(chance.kill>.60,JSON.stringify(chance));assert.equal(bossStance(b,'cpu1','me','attack'),'sp');q.hp=10;assert.equal(bossStance(b,'cpu1','me','attack'),'attack');q.hp=500;b.attackTarget={kind:'pilot',key:'sub-0'};assert.equal(bossStance(b,'cpu1','me','attack'),'attack');b.attackTarget={kind:'machine'};p.spUsed=true;assert.equal(bossStance(b,'cpu1','me','attack'),'attack');});

test('ordinary CPU uses five of ten useful rerolls, skips nonbeneficial chances, and keeps quota across a save',()=>{let b=board();b.fastRules=true;b.players.cpu1.hp=650;b.players.me.hp=650;const id='cpu1';let count=0;for(let i=0;i<20;i++){b.pending={a:id,b:'me',eligible:id,faces:{cpu1:[6],me:[2]}};const r=ordinaryReroll(b,id,()=>.42);assert.ok(['keep',id].includes(r.value));if(r.value!=='keep')count++;b.players[id].rerollBag=r.bag;b.pending.faces={cpu1:[1],me:[6]};const skipped=ordinaryReroll(b,id,()=>{throw Error('unnecessary random')});assert.equal(skipped.value,'keep');assert.deepEqual(skipped.bag,r.bag);b=JSON.parse(JSON.stringify(b));if(i===9||i===19){assert.equal(count,5);assert.deepEqual(b.players[id].rerollBag,[]);count=0;}}});


test('only the featured boss may choose SP at a real new-rules stance window',()=>{
 for(const id of ['cpu1','cpu2'])for(const difficulty of ['NORMAL','HARD','GAMER']){
  const rng=()=>.42,g=createMatch(stagedCpuEntries(player,cards,11,rng),cards,0,rng,{opening:true,speedReroll:true,fastRules:true,cpuDifficulty:difficulty});
  assert.deepEqual(g.bossIds,['cpu1']);
  const b=g.battle,p=b.players[id],q=b.players.me;
  for(const x of Object.values(b.players)){x.deck.subs=[];x.deck.main={key:'main',pilot:'bull'};x.stanceDeclared=false;x.spUsed=false;x.hp=500;x.attack=[200,200,200];x.machine='士';x.df=0;x.sp=4;}
  p.sp=8;p.counts=[3,3,3];p.defenseCount=0;q.sp=3;b.turn=id;b.scores[id]=2;b.attackTarget={kind:'machine'};g.target='me';
  assert.equal(cpuStance(b,id,'me','attack'),'sp','legacy ordinary decision would spend SP');
  g.window={kind:'target-showcase',deadline:1};
  assert.ok(advanceMatch(g,1,rng));assert.equal(g.window.kind,'stance-turn');
  assert.equal(g.window.fixed[id].stance,id==='cpu1'?'sp':'attack',difficulty);
 }
});
