import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {battleRoyalShop,allowedBattleRoyalPilots,settleBattleRoyalReward} from './wallet.mjs';
const cards=JSON.parse(readFileSync(new URL('./cards.json',import.meta.url),'utf8'));
test('purchase retry costs only 50, no legacy ownership mutation',async()=>{const players=[{id:'a',chips:100,ownedFumblezCards:['old']}];const tx={put:async()=>{}};for(let i=0;i<2;i++)assert.equal((await battleRoyalShop(tx,'players',players,{id:'a'},{mode:'exchange',card:'inma'})).status,200);assert.equal(players[0].chips,50);assert.deepEqual(players[0].ownedFumblezCards,['old']);assert.ok(allowedBattleRoyalPilots(players[0],cards).includes('inma'));assert.equal(allowedBattleRoyalPilots(players[0],cards).length,13);});
test('winner only, repeat settlement and CPU loss',async()=>{for(const n of [2,3,4,5,6])for(const mode of ['pvp','cpu']){const players=[{id:'a',chips:0},{id:'b',chips:0}];const tx={get:async()=>players,put:async()=>{}};const ring=Array.from({length:n},(_,i)=>i===0?'a':'p'+i);const m={finishedAt:1,state:{window:null,battle:{winner:'a',ring,players:{a:{cpu:false}}}}};await settleBattleRoyalReward(tx,'players',m,1,mode);await settleBattleRoyalReward(tx,'players',m,2,mode);assert.equal(players[0].chips,n*(mode==='pvp'?5:1));assert.equal(players[1].chips,0);const lost={finishedAt:1,state:{window:null,battle:{winner:'p1',ring,players:{p1:{cpu:true}}}}};assert.equal((await settleBattleRoyalReward(tx,'players',lost,1,'cpu')).chips,0);}});

test('new stage rewards credit real wallet once, preserving PvP and existing receipts',async()=>{
 const players=[{id:'a',chips:0}],tx={get:async()=>players,put:async()=>{}};
 for(let stage=1;stage<=11;stage++){
  const m={stage,finishedAt:1,state:{window:null,battle:{fastRules:true,winner:'a',ring:['a','b','c'],players:{a:{cpu:false}}}}};
  const reward=await settleBattleRoyalReward(tx,'players',m,1,'cpu');
  assert.equal(reward.chips,stage<=6?3:stage<=8?5:10);assert.deepEqual(await settleBattleRoyalReward(tx,'players',m,2,'cpu'),reward);
 }
 assert.equal(players[0].chips,58);
 const pvp={finishedAt:3,state:{window:null,battle:{fastRules:true,winner:'a',ring:['a','b','c'],players:{a:{cpu:false}}}}};
 assert.equal((await settleBattleRoyalReward(tx,'players',pvp,3,'pvp')).chips,20);assert.equal(players[0].chips,78);
 const old={reward:{winner:'a',chips:15,mode:'cpu',at:0}};assert.equal((await settleBattleRoyalReward(tx,'players',old,4,'cpu')).chips,15);assert.equal(players[0].chips,78);
});
