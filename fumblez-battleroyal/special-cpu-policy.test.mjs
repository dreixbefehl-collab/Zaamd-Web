import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cards} from './cards-data.mjs';
import {newBattle,resolveSpeedReroll} from './deck-battle.mjs';
import {cpuStandby,chooseCpuStandby,bossFinishingDice,specialCpuPairScore,specialCpuForm,specialCpuThreeDiceChance,specialCpuDice,bossPilotDefenseStance,specialCpuTarget,ownTurnBurnPlan,specialCpuStance,lowHpFumbleEscape,survivalRerollDecision,redEmperorReservesSp,redEmperorReserveStance,adaptiveInmaStandby,anastasizStandby,specialReviveFrame,SPECIAL_REVIVE_MS} from './deck-play.mjs';
function board(own='GodEyez',enemy='Zero&Pain',specialTrial=true){
 const entry=(id,pilot,special)=>({id,pilot,special,machine:'騎',deck:Array(12).fill('arts'),unlocked:cards.pilots.filter(p=>p.chipPrice>0).map(p=>p.id),cpu:true});
 const b=newBattle([entry('a','inma',own),entry('b','kul-master',enemy),entry('c','jake',null)],cards,()=>.4,{fastRules:true,spTurnRules:true,survivalRules:true,spRerollRules:true,specialTrial});
 b.players.a.hp=150;b.players.b.hp=50;
 b.players.a.deck.subs=['shield','cannon','arts','jake','sword','kul-master'].map((pilot,i)=>({pilot,key:'sub-'+i,deckIndex:i}));
 b.players.a.deck.activeSubKeys=['sub-0','sub-1'];
 return b;
}
test('Zero&Pain target: boss and ordinary special CPU may use burn',()=>{
 const b=board();
 const pair=(...pilots)=>pilots.map((pilot,i)=>({pilot,key:'x'+i}));
 const score=specialCpuPairScore(b,'a','b',pair('shield','cannon'));
 b.players.b.specialHurt=true;assert.equal(specialCpuPairScore(b,'a','b',pair('shield','cannon')),score);
 b.players.b.specialHurt=false;
 const chosen=chooseCpuStandby(b,'a','b',{boss:true,rng:()=>0})??b.players.a.deck.activeSubKeys;
 assert.ok(chosen.some(k=>['sub-0','sub-1'].includes(k)));
 assert.notEqual(bossFinishingDice(b,'a','b'),null);
});
test('public boss retains prior burn finishing policy',()=>{
 const b=board('GodEyez','Zero&Pain',false);
 const r=cpuStandby(b,'a','b',{boss:true})??b.players.a.deck.activeSubKeys;
 assert.deepEqual([...r].sort(),['sub-0','sub-1']);
 assert.notEqual(bossFinishingDice(b,'a','b'),null);
});
test('skill changes pair preference independently of pilot identity',()=>{
 const b=board('GodEyez','Anastasiz'),a=b.players.a;
 const pair=(...pilots)=>pilots.map((pilot,i)=>({pilot,key:'x'+i}));
 assert.ok(specialCpuPairScore(b,'a','b',pair('arts','jake'))>specialCpuPairScore(b,'a','b',pair('oath','emperor')));
 a.special='Zhift';
 assert.ok(specialCpuPairScore(b,'a','b',pair('emperor','kul-master'))>specialCpuPairScore(b,'a','b',pair('arts','jake')));
 a.special='Anastasiz';
 assert.ok(specialCpuPairScore(b,'a','b',pair('oath','jake'))>specialCpuPairScore(b,'a','b',pair('arts','bull')));
 a.special='ZechsFever';
 assert.ok(specialCpuPairScore(b,'a','b',pair('inma','cannon'))>specialCpuPairScore(b,'a','b',pair('sword','shield')));
 a.special='Zero&Pain';
 assert.ok(specialCpuPairScore(b,'a','b',pair('kul-master','bull-master'))>specialCpuPairScore(b,'a','b',pair('oath','jake')));
});
test('special knight form follows own dice distribution',()=>{
 const b=board();b.players.a.counts=[9,0,0];assert.equal(specialCpuForm(b,'a','b'),2);
 b.players.a.counts=[0,9,0];assert.equal(specialCpuForm(b,'a','b'),3);
 b.players.a.counts=[0,0,9];assert.equal(specialCpuForm(b,'a','b'),1);
});

test('GodEyez only biases three dice while HP is no greater than current opponent',()=>{
 const b=board();b.players.a.bag=[1,2,3];
 assert.equal(specialCpuThreeDiceChance(b,'a','b'),0);
 b.players.a.hp=50;b.players.c.hp=25;
 assert.equal(specialCpuThreeDiceChance(b,'a','b'),2/3);
 assert.deepEqual(specialCpuDice(b,'a','b',()=>.2),{value:3,bag:[1,2,3]});
 assert.equal(specialCpuDice(b,'a','b',()=>.9),null);
 b.players.b.hp=0;b.players.c.hp=100;assert.equal(specialCpuThreeDiceChance(b,'a','c'),2/3);
 b.players.a.hp=650;assert.equal(specialCpuThreeDiceChance(b,'a','c'),0);
});
test('Zero&Pain biases risky three dice when threatened and not already armed',()=>{
 const b=board(),p=b.players.b;p.bag=[2,1,3];
 assert.equal(specialCpuThreeDiceChance(b,'b','a'),2/3);
 assert.deepEqual(specialCpuDice(b,'b','a',()=>.1),{value:3,bag:[2,1,3]});
 p.specialHurt=true;assert.equal(specialCpuThreeDiceChance(b,'b','a'),0);
 p.specialHurt=false;p.hp=650;assert.equal(specialCpuThreeDiceChance(b,'b','a'),0);
 p.hp=100;p.spUsed=true;p.deck.subs=[{pilot:'oath',key:'sub-0',deckIndex:0}];p.deck.activeSubKeys=['sub-0'];
 assert.equal(specialCpuThreeDiceChance(b,'b','a'),0);
 p.deck.main={key:'main',pilot:'kul-master'};p.spUsed=false;
 assert.equal(specialCpuThreeDiceChance(b,'b','a'),2/3);
 b.specialTrial=false;assert.equal(specialCpuThreeDiceChance(b,'b','a'),0);
});

test('only special trial boss targeted by pilot HUNT avoids DF mode',()=>{const b=board();b.turn='a';b.deckTarget='b';b.attackTarget={kind:'pilot',key:'sub-0'};assert.equal(bossPilotDefenseStance(b,'b','defense',true),'attack');assert.equal(bossPilotDefenseStance(b,'b','sp',true),'sp');assert.equal(bossPilotDefenseStance(b,'a','defense',true),'defense');assert.equal(bossPilotDefenseStance(b,'b','defense',false),'defense');b.attackTarget={kind:'machine'};assert.equal(bossPilotDefenseStance(b,'b','defense',true),'defense');b.specialTrial=false;b.attackTarget={kind:'pilot'};assert.equal(bossPilotDefenseStance(b,'b','defense',true),'defense');});
test('revive presentation holds zero, charges, then restores',()=>{const w={selectAt:100,deadline:100+SPECIAL_REVIVE_MS};assert.equal(specialReviveFrame(w,100),'fallen');assert.equal(specialReviveFrame(w,1000),'power');assert.equal(specialReviveFrame(w,1800),'restored');});

test('GodEyez adaptive pairs prioritize recovery and finishing burn in special trial',()=>{const b=board(),p=b.players.a,q=b.players.b;const pair=(...pilots)=>pilots.map((pilot,i)=>({pilot,key:'x'+i}));b.turn='a';q.hp=100;assert.ok(specialCpuPairScore(b,'a','b',pair('kul-master','kul-master'))>specialCpuPairScore(b,'a','b',pair('jake','jake')));q.hp=500;p.hp=150;assert.ok(specialCpuPairScore(b,'a','b',pair('jake','jake'))>specialCpuPairScore(b,'a','b',pair('kul-master','kul-master')));p.deck.subs=[{pilot:'jake',key:'sub-0'},{pilot:'jake',key:'sub-1'}];p.deck.activeSubKeys=['sub-0','sub-1'];assert.equal(specialCpuDice(b,'a','b',()=>.99).value,3);});

test('revised INMA chooses Jake at equal HP, Kul when ahead, and fixed two dice for HUNT and finishing',()=>{
 const b=board('GodEyez','Zero&Pain');b.adaptiveBossTrial=true;b.turn='a';b.deckTarget='b';b.attackTarget={kind:'machine'};
 const p=b.players.a,q=b.players.b;p.deck.subs=['jake','jake','kul-master','kul-master','gil'].map((pilot,i)=>({key:'s'+i,pilot}));p.hp=q.hp=300;
 assert.deepEqual(adaptiveInmaStandby(b,'a','b'),['s0','s1']);p.hp=350;assert.deepEqual(adaptiveInmaStandby(b,'a','b'),['s2','s3']);q.hp=50;assert.deepEqual(adaptiveInmaStandby(b,'a','b'),['s2','s4']);assert.equal(specialCpuDice(b,'a','b',()=>.99).value,2);
 b.turn='b';b.deckTarget='a';b.attackTarget={kind:'pilot',key:'s0'};assert.deepEqual(adaptiveInmaStandby(b,'a','b'),['s2','s3']);assert.equal(specialCpuDice(b,'a','b',()=>.99).value,2);
});
test('revised emperor orders shield before Kul and uses cannon as available backup',()=>{
 const b=board('Anastasiz','GodEyez');b.adaptiveBossTrial=true;const p=b.players.a;p.deck.subs=['kul-master','cannon','shield'].map((pilot,i)=>({key:'s'+i,pilot}));assert.deepEqual(anastasizStandby(b,'a'),['s2','s0']);p.deck.subs=p.deck.subs.filter(c=>c.pilot!=='kul-master');assert.deepEqual(anastasizStandby(b,'a'),['s2','s1']);
});

test('revised Zhift defaults to DF at every HP and visible deck state except incoming HUNT; dice still use relative HP',()=>{
 const b=board('Zhift','Zero&Pain'),p=b.players.a,q=b.players.b;b.adaptiveBossTrial=true;b.turn='a';b.deckTarget='b';b.attackTarget={kind:'machine'};
 for(const pilots of [[],['gil'],['gil','gil'],['emperor','emperor'],['kul-master','kul-master']]){
  p.deck.subs=pilots.map((pilot,i)=>({pilot,key:'s'+i}));
  for(const hp of [350,400,450]){p.hp=hp;q.hp=400;for(const normal of ['attack','defense','sp'])assert.equal(specialCpuStance(b,'a','b',normal),'defense');assert.equal(specialCpuDice(b,'a','b',()=>.1).value,hp>400?1:2);assert.equal(specialCpuDice(b,'a','b',()=>.9).value,hp>400?1:3);}
 }
 p.deck.banishedNames=['ギル'];assert.equal(specialCpuStance(b,'a','b','attack'),'defense');
 b.turn='b';b.deckTarget='a';b.attackTarget={kind:'pilot',key:'s0'};assert.equal(specialCpuStance(b,'a','b','defense'),'attack');
 b.turn='a';b.deckTarget='b';assert.equal(specialCpuStance(b,'a','b','attack'),'defense');
 b.adaptiveBossTrial=false;assert.equal(specialCpuStance(b,'a','b','attack'),'attack');
});

test('revised dice-special CPU target priority includes equal HP, never selects a weaker target over an eligible one, and preserves fallback',()=>{
 for(const skill of ['GodEyez','ZechsFever','Zhift']){
  const b=board(skill,'Zero&Pain');b.adaptiveBossTrial=true;const p=b.players.a,q=b.players.b,c=b.players.c;p.hp=400;q.hp=50;c.hp=400;
  assert.equal(specialCpuTarget(b,'a','b'),'c',skill+' equality');c.hp=500;assert.equal(specialCpuTarget(b,'a','b'),'c',skill+' higher');
  q.hp=400;c.hp=0;assert.equal(specialCpuTarget(b,'a','c'),'b',skill+' live only');q.hp=50;c.hp=100;
  const legacy=structuredClone(b);legacy.adaptiveBossTrial=false;assert.equal(specialCpuTarget(b,'a','b'),specialCpuTarget(legacy,'a','b'),skill+' no eligible');
 }
 for(const skill of ['Zero&Pain','Anastasiz']){const b=board(skill,'GodEyez');b.adaptiveBossTrial=true;b.players.a.hp=400;b.players.b.hp=50;b.players.c.hp=500;const legacy=structuredClone(b);legacy.adaptiveBossTrial=false;assert.equal(specialCpuTarget(b,'a','b'),specialCpuTarget(legacy,'a','b'));}
});



test('tactical INMA chooses Arts on hunt and when behind at HP350, Jake when behind at HP300, Kul when ahead',()=>{const b=board('GodEyez','Zero&Pain');b.adaptiveBossTrial=true;b.tacticalBossTrial=true;const p=b.players.a,q=b.players.b;p.deck.subs=['arts','arts','jake','jake','kul-master','kul-master'].map((pilot,i)=>({key:'s'+i,pilot}));b.turn='a';b.deckTarget='b';b.attackTarget={kind:'machine'};q.hp=500;p.hp=300;assert.deepEqual(adaptiveInmaStandby(b,'a','b'),['s2','s3']);p.hp=350;assert.deepEqual(adaptiveInmaStandby(b,'a','b'),['s0','s1']);p.hp=550;assert.deepEqual(adaptiveInmaStandby(b,'a','b'),['s4','s5']);b.turn='b';b.deckTarget='a';b.attackTarget={kind:'pilot',key:'s4'};assert.deepEqual(adaptiveInmaStandby(b,'a','b'),['s0','s1']);assert.equal(specialCpuDice(b,'a','b',()=>.1).value,1);assert.equal(specialCpuDice(b,'a','b',()=>.5).value,2);assert.equal(specialCpuDice(b,'a','b',()=>.9).value,3);});
test('tactical Blue form and dice distribution independent; no off-turn burn priority',()=>{const b=board('Zhift','GodEyez');b.adaptiveBossTrial=true;b.tacticalBossTrial=true;const p=b.players.a;p.deck.main={key:'main',pilot:'bull-master'};for(const hp of [50,500]){p.hp=hp;const forms=[0,0,0],dice=[0,0,0];for(let i=0;i<100;i++){const r=()=> (i+.5)/100;forms[specialCpuForm(b,'a','b',r)-1]++;dice[specialCpuDice(b,'a','b',r).value-1]++;}assert.deepEqual(forms,[20,60,20]);assert.deepEqual(dice,[60,20,20]);}b.turn='b';assert.equal(ownTurnBurnPlan(b,'a','b'),null);});

 test('tactical Red Emperor boss keeps last SP charge and chooses AT/DF equally',()=>{
 const b=board('Anastasiz','GodEyez');b.adaptiveBossTrial=true;b.tacticalBossTrial=true;const p=b.players.a;p.deck.main={key:'main',pilot:'emperor-master'};p.machine='帝';
 for(const used of [0,1]){p.spTurns=used;assert.equal(redEmperorReservesSp(b,'a',true),false);assert.equal(redEmperorReserveStance(b,'a',true,()=>.1),null);}
 p.spTurns=2;assert.equal(redEmperorReservesSp(b,'a',true),true);
 for(const hp of [50,p.maxHp]){p.hp=hp;for(const defenseCount of [2,5,8]){p.defenseCount=defenseCount;for(const turn of ['a','b']){b.turn=turn;const counts={attack:0,defense:0};for(let i=0;i<100;i++)counts[redEmperorReserveStance(b,'a',true,()=> (i+.5)/100)]++;assert.deepEqual(counts,{attack:50,defense:50});}}}
 assert.equal(redEmperorReserveStance(b,'a',false,()=>.1),null);p.cpu=false;assert.equal(redEmperorReservesSp(b,'a',true),false);p.cpu=true;p.deck.main.pilot='inma';assert.equal(redEmperorReservesSp(b,'a',true),false);p.deck.main.pilot='emperor-master';b.tacticalBossTrial=false;assert.equal(redEmperorReservesSp(b,'a',true),false);
 });

test('tactical SP CPU rerolls its own six rather than risking being stranded at 50 HP',()=>{
 const b=board('Anastasiz',null);b.adaptiveBossTrial=true;b.tacticalBossTrial=true;
 const p=b.players.a,q=b.players.b;
 p.machine='帝';p.sp=7;p.hp=300;p.stance='sp';p.stanceDeclared=true;p.deck.main={key:'main',pilot:'emperor-master'};p.deck.subs=[];p.deck.activeSubKeys=[];
 q.machine='王';q.sp=4;q.hp=500;q.attack=[250,300,350];q.stance='attack';q.stanceDeclared=true;q.deck.main={key:'main',pilot:'jake'};q.deck.subs=[];q.deck.activeSubKeys=[];
 b.turn='a';b.deckTarget='b';b.attackTarget={kind:'machine'};b.phase='speed-reroll';b.pending={a:'a',b:'b',eligible:'a',faces:{a:[6],b:[4]}};
 assert.equal(resolveSpeedReroll(b,'a','keep',null,cards,()=>.5).players.a.hp,50);
 assert.deepEqual(lowHpFumbleEscape(b,'a',cards),{value:'a',urgent:true});
 assert.equal(survivalRerollDecision(b,'a',cards).value,'a');
 b.tacticalBossTrial=false;assert.equal(lowHpFumbleEscape(b,'a',cards),null);b.tacticalBossTrial=true;
 b.pending.faces.a=[5];assert.equal(lowHpFumbleEscape(b,'a',cards),null);
 b.pending.faces.a=[6];p.hp=450;assert.equal(lowHpFumbleEscape(b,'a',cards),null);
});
