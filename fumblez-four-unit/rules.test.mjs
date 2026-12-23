import test from 'node:test';
import assert from 'node:assert/strict';
import {additionalDiceGroups,resolveAdditionalRolls} from './sp-check.mjs';
import {machineCatalog,pilotCatalog,knightForms,cardAssetKey} from './card-catalog.mjs';
test('current card pool only',()=>{
 assert.equal(Object.keys(machineCatalog).length,9);assert.equal(Object.keys(pilotCatalog).length,17);assert.equal(knightForms.length,3);
 assert.equal(cardAssetKey('pilot','bull_alt'),'pilots/bull-master.jpg');
 assert.equal(cardAssetKey('machine','knight',3),'machines/knight-3.png');
});
test('exact SP difference, at most three dice per roll',()=>{
 for(let gap=0;gap<=12;gap++){const groups=additionalDiceGroups(1,1+gap);assert.equal(groups.reduce((a,b)=>a+b,0),gap);assert.ok(groups.every(n=>n>=1&&n<=3));}
 assert.deepEqual(additionalDiceGroups(3,8),[3,2]);assert.deepEqual(additionalDiceGroups(8,3),[]);
});
test('any additional six cancels both attacks; no reversal',()=>{
 let n=0;const result=resolveAdditionalRolls(3,8,size=>{n++;return Array(size).fill(n===2?6:2);});
 assert.deepEqual(result,{attackAllowed:false,counterattack:false,rolls:[[2,2,2],[6,6]]});
 assert.deepEqual(resolveAdditionalRolls(3,8,size=>Array(size).fill(1)),{attackAllowed:true,counterattack:false,rolls:[[1,1,1],[1,1]]});
 assert.deepEqual(resolveAdditionalRolls(8,3,()=>{throw Error('unexpected roll');}),{attackAllowed:true,counterattack:false,rolls:[]});
});


import {createTeam,sources,frontTarget,battle} from './combat.mjs';
const sample=[{machine:'knight',pilot:'bull-master'},{machine:'knight',pilot:'inma'},{machine:'knight',pilot:'gil'},{machine:'general',pilot:'oath'}];
test('four units, current cards, limits, fixed printed SP and adjacent sources',()=>{
 const team=createTeam(sample,'white');
 assert.deepEqual(team.map(u=>u.sp),[3,3,3,8]);
 assert.deepEqual(sources(team,team[1]).map(u=>u.pilot),['inma','bull-master','gil']);
 assert.throws(()=>createTeam(sample.map(s=>({...s,machine:'knight'})),'white'),/card_limit/);
 assert.throws(()=>createTeam(sample.map((s,i)=>i? s:{...s,patch:'reboot'}),'white'),/invalid_card/);
 team[1].hp=0;assert.equal(frontTarget(team,{slot:1}).slot,0);
 assert.equal(sources(team,team[2]).some(u=>u.pilot==='inma'),false);
});
test('automated four-unit matches terminate or safely stop at explicit test cap',()=>{
 const enemy=[{machine:'general',pilot:'fan'},{machine:'king',pilot:'arkin-master'},{machine:'emperor',pilot:'kul-master'},{machine:'guard',pilot:'jake'}];
 let seed=12345,random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<30;i++){
  const events=[...battle(sample,enemy,random)];
  assert.equal(events[0].kind,'start');assert.equal(events.at(-1).kind,'end');
  assert.ok(['white','black',null].includes(events.at(-1).winner));
  for(const e of events.filter(e=>e.kind==='duel'))for(const u of [...e.teams.white,...e.teams.black])assert.ok(u.hp>=0&&u.hp<=u.maxHp&&u.count>=0&&u.count<=6);
 }
});

import {duel} from './combat.mjs';
test('normal tie retries within duel and extra fumble never reverses attack',()=>{
 const low=[{machine:'knight',pilot:'jake',dice:[9,0,0]},{machine:'soldier',pilot:'gil'},{machine:'king',pilot:'oath'},{machine:'guard',pilot:'inma'}];
 const high=[{machine:'general',pilot:'emperor',dice:[9,0,0]},{machine:'soldier',pilot:'arts'},{machine:'king',pilot:'bull'},{machine:'guard',pilot:'oath'}];
 const teams={white:createTeam(low,'white'),black:createTeam(high,'black')};
 const a=teams.white[0],b=teams.black[0];a.bags.dice1=[1];b.bags.dice1=[1];
 const seq=[2,2,1,3,2,2,6];let i=0;
 const events=duel(teams,a,b,()=>((seq[i++]??2)-0.5)/6);
 assert.equal(events.filter(e=>e.kind==='reroll').length,1);
 assert.equal(events.filter(e=>e.kind==='roll'&&e.additional).length,1);
 assert.ok(events.some(e=>e.kind==='miss'&&e.noCounterattack));
 assert.ok(!events.some(e=>e.kind==='attack'));
});

import {playbackMatch,candidateFrames} from './playback-adapter.mjs';
test('legacy animation timeline accepts candidate events without changing combat',()=>{
 const result=[...battle(sample,sample,Math.random,{maxRounds:2})];
 const start=result[0],end=result.at(-1),duels=result.slice(1,-1),before=JSON.stringify(result);
 const match=playbackMatch(start,duels,end);
 assert.ok(match.events.some(e=>e.type==='roll'));
 const timeline=[...candidateFrames(start,duels,end,{reducedMotion:true})];
 assert.ok(timeline.some(e=>e.kind==='dice'));
 assert.equal(timeline.at(-1).kind,'finish');
 assert.equal(JSON.stringify(result),before);
});

import {initialView,applyView,printedStats} from './view-state.mjs';
test('candidate display uses current printed stats and authoritative HP',()=>{
 const start=[...battle(sample,sample,()=>0.4,{maxRounds:1})][0];
 let v=initialView(start);assert.equal(printedStats(v.units['white:0']).maxHp,500);assert.equal(printedStats(v.units['white:3']).sp,8);
 v=applyView(v,{kind:'event',event:{type:'form',unit:'white:0',form:2}});
 assert.deepEqual(printedStats(v.units['white:0']).attack,[350,300,250]);
 v=applyView(v,{kind:'event',event:{type:'damage',to:'white:0',hp:150}});
 assert.equal(v.units['white:0'].hp,150);assert.equal(start.teams.white[0].hp,500);
 v=applyView(v,{kind:'event',event:{type:'counter',card:'white:1',count:5}});
 assert.equal(v.units['white:1'].count,5);
});


import {boardModel} from './board.mjs';
test('board uses current asset index and printed values for all eight slots',()=>{
 const start=[...battle(sample,sample,()=>0.4,{maxRounds:1})][0];
 const units=Object.fromEntries(Object.values(start.teams).flat().map(u=>[u.side+':'+u.slot,u]));
 const paths={};for(const u of Object.values(units))for(const kind of ['machine','pilot']){const k=cardAssetKey(kind,u[kind]);paths[k]=k;}
 const rows=boardModel({units,duel:['white:0','black:0']},{paths});
 assert.equal(rows.flat().length,8);assert.equal(rows[1][0].sp,3);assert.equal(rows[1][0].active,true);
 assert.equal(rows[1][0].pilotImage,'pilots/bull-master.jpg');
});

import {attackPresentation} from './attack-fx.mjs';
import {attackStyle} from '../fumblez-battleroyal/layout.mjs';
import {machineNames} from './card-catalog.mjs';
test('four-unit attack visual matches BR for every current machine/form/count, including defender wins and rebound',()=>{
 for(const [machine,name] of Object.entries(machineNames))for(const form of machine==='knight'?[1,2,3]:[1])for(const diceCount of [1,2,3]){
  const event={type:'attack',from:'black:2',to:'white:0',diceCount,attack:100,df:150};const v=attackPresentation(event,{machine,form});assert.equal(v.style,attackStyle(name,form,diceCount));assert.equal(v.source,'black:2');assert.equal(v.rebound,true);assert.ok(v.duration>=v.contact);
 }
 assert.equal(attackPresentation({type:'miss'},{machine:'knight',form:1}),null);
});

import {createLocalStreak,STREAK_KEY,seededMatchRandom} from './streak.mjs';
test('trial streak freezes team, settles only once, saves best team and stops on loss',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
 const s=createLocalStreak(storage),draft=structuredClone(sample);s.start(draft);draft[0].pilot='fan';
 const a=s.next();assert.equal(a.team[0].pilot,'bull-master');assert.throws(()=>s.next(),/streak_unavailable/);
 assert.equal(s.finish(a.id,'white'),true);assert.equal(s.finish(a.id,'white'),false);
 const b=s.next();assert.equal(s.finish(b.id,'white'),true);assert.equal(s.state().current,2);
 const c=s.next();assert.equal(s.finish(c.id,'black'),true);assert.equal(s.state().active,false);
 assert.throws(()=>s.next(),/streak_unavailable/);assert.equal(s.state().current,2);
 const restored=createLocalStreak(storage);assert.equal(restored.state().best,2);assert.deepEqual(restored.state().bestTeam,sample);
 restored.start(sample);const d=restored.next();restored.end();assert.equal(restored.finish(d.id,'white'),false);assert.equal(restored.state().best,2);
 assert.deepEqual([...map.keys()],[STREAK_KEY]);
});

test('three slow units share one INMA counter, extra fumbles charge it, successful ally spends it',()=>{
 const slow=[{machine:'guard',pilot:'gil'},{machine:'scholar',pilot:'inma'},{machine:'army',pilot:'oath'},{machine:'soldier',pilot:'jake'}];
 const fast=[{machine:'general',pilot:'emperor'},{machine:'emperor',pilot:'shield'},{machine:'king',pilot:'jake'},{machine:'guard',pilot:'gil'}];
 const teams={white:createTeam(slow,'white'),black:createTeam(fast,'black')};
 const [a,card,c,outside]=teams.white,b=teams.black[0];
 function fight(u,v,faces){u.bags.dice1=[1];v.bags.dice1=[1];let i=0;return duel(teams,u,v,()=>((faces[i++]??2)-0.5)/6);}
 assert.ok(sources(teams.white,a).includes(card)&&sources(teams.white,c).includes(card));
 assert.ok(!sources(teams.white,outside).includes(card));
 for(const [i,u] of [a,card,c].entries()){
  const events=fight(u,b,[2,3,6,6,6]);
  assert.deepEqual(events.filter(e=>e.kind==='counter').map(e=>[e.before,e.count]),i===0?[[0,3]]:i===1?[[3,6]]:[]);
  assert.ok(events.some(e=>e.kind==='miss'&&e.noCounterattack));
  assert.ok(!events.some(e=>e.kind==='attack'));
 }
 assert.equal(card.count,6);assert.equal(a.count,0);assert.equal(c.count,0);
 const hit=fight(c,b,[2,3,2,2,2,2,2,2]);
 assert.equal(hit.find(e=>e.kind==='attack').attack,550);
 assert.deepEqual(hit.filter(e=>e.kind==='counter').map(e=>[e.before,e.count]),[[6,0]]);
 const noCharge=fight(c,b,[2,3,2,2,2,2,2,2]);assert.equal(noCharge.filter(e=>e.kind==='counter').length,0);
 assert.equal(card.count,0);
 // Removing the central carrier removes the shared ability.
 card.hp=0;assert.ok(!sources(teams.white,a).includes(card));assert.ok(!sources(teams.white,c).includes(card));
});

test('low-SP normal winner rolls the full SP difference even when high-SP opponent fumbles',()=>{
 const low=[{machine:'knight',pilot:'jake'},{machine:'soldier',pilot:'gil'},{machine:'king',pilot:'oath'},{machine:'guard',pilot:'inma'}];
 const high=[{machine:'general',pilot:'emperor'},{machine:'soldier',pilot:'arts'},{machine:'king',pilot:'bull'},{machine:'guard',pilot:'oath'}];
 for(const opponentFace of [6,3])for(const extraFace of [2,6]){
  const teams={white:createTeam(low,'white'),black:createTeam(high,'black')};
  const a=teams.white[0],b=teams.black[0];a.bags.dice1=[1];b.bags.dice1=[1];
  const seq=[2,opponentFace,2,2,2,2,extraFace];let i=0;
  const events=duel(teams,a,b,()=>((seq[i++]??2)-0.5)/6);
  assert.equal(events.find(e=>e.kind==='judge').winner,a.id);
  assert.deepEqual(events.filter(e=>e.kind==='roll'&&e.additional).map(e=>e.values[0].length),[3,2]);
  if(extraFace===6){
   assert.ok(events.some(e=>e.kind==='miss'&&e.noCounterattack));
   assert.ok(!events.some(e=>e.kind==='attack'));
  }else assert.equal(events.find(e=>e.kind==='attack').from,a.id);
 }
});

import {migrateDraftToNine,ALLOCATION_TOTAL} from './combat.mjs';
test('nine-count allocations are enforced and old trial drafts are migrated without mutation',()=>{
 assert.equal(ALLOCATION_TOTAL,9);
 const old=structuredClone(sample);old[0].forms=[4,2,4];old[0].formDice=[[0,0,10],[10,0,0],[0,10,0]];old[1].dice=[3,4,3];
 assert.throws(()=>createTeam(old,'white'),/invalid_allocation/);
 const next=migrateDraftToNine(old);assert.deepEqual(next[0].forms,[3,2,4]);assert.deepEqual(next[0].formDice,[[0,0,9],[9,0,0],[0,9,0]]);assert.deepEqual(next[1].dice,[3,3,3]);assert.deepEqual(old[0].forms,[4,2,4]);
 assert.doesNotThrow(()=>createTeam(next,'white'));assert.deepEqual(migrateDraftToNine(next),next);
 assert.throws(()=>createTeam(sample.map((s,i)=>i===0?{...s,dice:[2,2,2]}:s),'white'),/invalid_allocation/);
});

test('borrowed blue Bull loss immediately reverts knight and preserves form-I allocation only',()=>{
 const white=[{machine:'knight',pilot:'bull-master'},{machine:'knight',pilot:'inma',forms:[4,2,3],formDice:[[0,0,9],[9,0,0],[0,9,0]]},{machine:'scholar',pilot:'oath'},{machine:'army',pilot:'gil'}];
 const black=[{machine:'general',pilot:'jake'},{machine:'general',pilot:'gil'},{machine:'king',pilot:'oath'},{machine:'guard',pilot:'emperor'}];
 black[1].machine='emperor';
 const teams={white:createTeam(white,'white'),black:createTeam(black,'black')};
 const [blue,borrower]=teams.white,enemy=teams.black[0];
 borrower.form=3;borrower.bags.dice1=[3,3];borrower.bags.forms=[2,3];
 blue.hp=50;blue.bags.forms=[1];blue.bags.dice1=[1];enemy.bags.dice1=[1];
 let seq=[6,2],i=0;const events=duel(teams,blue,enemy,()=>((seq[i++]??2)-0.5)/6);
 assert.equal(blue.hp,0);assert.equal(borrower.form,1);
 assert.ok(events.some(e=>e.kind==='form'&&e.id===borrower.id&&e.form===1&&e.reason==='transformation_lost'));
 assert.deepEqual(borrower.bags.dice1,[3,3]);assert.deepEqual(borrower.bags.forms,[2,3]);
 enemy.bags.dice1=[1];seq=[2,2,2,3];i=0;
 const after=duel(teams,borrower,enemy,()=>((seq[i++]??2)-0.5)/6);
 assert.equal(after.find(e=>e.kind==='roll'&&!e.additional).raw[0].length,3);
 assert.equal(borrower.form,1);assert.deepEqual(borrower.bags.forms,[2,3]);
});

import {stageInfo,stageEnemy} from './stages.mjs';
import {createBattleBgm} from '../fumblez-battleroyal/bgm.mjs';
test('exact fixed enemy order and repeated twenty-stage cycle',()=>{
 const expected=[
  ['king:arkin','soldier:ray','soldier:jake','soldier:arts'],
  ['knight:bull','scholar:oath','general:fan','officer:gil'],
  ['emperor:emperor','guard:cannon','guard:sword','guard:shield'],
  ['soldier:arts','king:arkin-master','soldier:jake','soldier:ray'],
  ['scholar:oath','knight:bull-master','army:gil','general:fan'],
  ['guard:cannon','emperor:emperor-master','guard:sword','guard:shield'],
  ['army:gil','knight:bull-master','knight:inma','scholar:oath']
 ];
 for(let cycle=0;cycle<4;cycle++){
  for(let phase=1;phase<=7;phase++){const n=cycle*20+phase,enemy=stageEnemy(n,()=>{throw Error('unexpected random');});assert.deepEqual(enemy.map(s=>s.machine+':'+s.pilot),expected[phase-1]);assert.equal(stageInfo(n).boss,phase===7);assert.doesNotThrow(()=>createTeam(enemy,'black'));}
  for(let phase=9;phase<=20;phase++){const n=cycle*20+phase;assert.deepEqual(stageInfo(n),{stage:n,phase,boss:false,random:true});assert.equal(stageEnemy(n,()=>sample),sample);}
 }
 const x=stageEnemy(1,()=>sample);x[0].pilot='inma';assert.equal(stageEnemy(21,()=>sample)[0].pilot,'arkin');
 for(const bad of [0,-1,1.5,NaN])assert.throws(()=>stageInfo(bad),/invalid_stage/);
});
test('boss pool chooses four distinct valid units and shuffles their seats every eighth phase',()=>{
 const possible=new Set(['knight:inma','knight:kul-master','knight:bull-master','king:arkin-master','emperor:emperor-master']),omitted=new Set(),layouts=new Set();
 let seed=77;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<500;i++){const stage=8+(i%4)*20;assert.equal(stageInfo(stage).boss,true);const team=stageEnemy(stage,()=>{throw Error('unexpected random');},random);const keys=team.map(s=>s.machine+':'+s.pilot);assert.equal(new Set(keys).size,4);assert.ok(keys.every(k=>possible.has(k)));for(const k of possible)if(!keys.includes(k))omitted.add(k);layouts.add(keys.join('|'));createTeam(team,'black');}
 assert.equal(omitted.size,5);assert.ok(layouts.size>20);
});
test('boss music uses existing STREET FLOWER exclusively in boss scene and restores normal music after',()=>{
 const audio=new EventTarget();Object.assign(audio,{paused:true,loop:false,currentTime:0,readyState:1,src:'',play(){this.paused=false;return Promise.resolve();},pause(){this.paused=true;},getAttribute(key){return this[key]||null;},removeAttribute(key){this[key]='';},load(){}});
 const bgm=createBattleBgm(audio,()=>{},()=>0.5);
 bgm.startBoss();assert.match(audio.src,/STREET%20FLOWER2\.mp3$/);assert.equal(audio.loop,false);
 audio.dispatchEvent(new Event('ended'));assert.doesNotMatch(audio.src,/STREET%20FLOWER/);assert.equal(audio.loop,false);
 bgm.setForeground(false);assert.equal(audio.paused,true);
 bgm.setEnabled(false);bgm.start('STREET FLOWER2.mp3');assert.equal(audio.src,'');assert.equal(audio.loop,false);
 bgm.setForeground(true);bgm.setEnabled(true);assert.ok(audio.src);assert.doesNotMatch(audio.src,/STREET%20FLOWER/);
 bgm.startBoss();assert.match(audio.src,/STREET%20FLOWER2\.mp3$/);
 bgm.startMenu({file:'Fumblez1.mp3',title:'Fumblez1',mode:'repeat'},0);assert.match(audio.src,/Fumblez1\.mp3$/);
});

test('four-unit hit checks keep each neutral group visible for one full second',()=>{
 const start={teams:{white:createTeam(sample,'white'),black:createTeam(sample,'black')}};
 const duels=[{attacker:'white0',target:'black0',events:[
  {kind:'roll',units:['white0','black0'],raw:[[2,4,5],null],values:[[2,4,5],[]],additional:true},
  {kind:'roll',units:['white0','black0'],raw:[[1,6],null],values:[[1,6],[]],additional:true},
  {kind:'miss',id:'white0',noCounterattack:true}]}];
 const timeline=[...candidateFrames(start,duels,{winner:null})],hit=timeline.filter(f=>f.hitCheck);
 assert.equal(hit.length,10);assert.equal(hit.filter(f=>f.hitCheckStart).length,2);
 assert.deepEqual(hit.filter(f=>f.active===null).map(f=>[f.faces[0],f.duration]),[[[2,4,5],2000],[[1,6],2000]]);
 assert.equal(hit.filter(f=>f.active!==null).reduce((n,f)=>n+f.duration,0),480);
 let state=initialView(start);for(const frame of timeline){state=applyView(state,frame);if(frame.event?.type==='miss')assert.equal(state.label,'');}
 const reduced=[...candidateFrames(start,duels,{winner:null},{reducedMotion:true})].filter(f=>f.hitCheck);
 assert.deepEqual(reduced.map(f=>f.duration),[2000,2000]);
 assert.deepEqual(timeline.filter(f=>f.kind==='hit-intro').map(f=>f.duration),[1200,1200]);
});

test('trial resume restores frozen team, exact seed and cursor across reload without awarding twice',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
 const original=createLocalStreak(storage);original.start(sample);const match=original.next(true);
 assert.equal(original.checkpoint(match.id,17),true);
 const restored=createLocalStreak(storage);const resumed=restored.resume();
 assert.equal(resumed.id,match.id);assert.equal(resumed.seed,match.seed);assert.equal(resumed.cursor,17);assert.equal(resumed.reduced,true);assert.deepEqual(resumed.team,sample);
 const a=seededMatchRandom(match.seed),b=seededMatchRandom(resumed.seed);assert.deepEqual(Array.from({length:20},a),Array.from({length:20},b));
 assert.equal(restored.checkpoint(match.id,16),false);
 assert.equal(restored.finish(match.id,'white'),true);assert.equal(restored.finish(match.id,'white'),false);
 const next=createLocalStreak(storage);assert.equal(next.state().current,1);assert.equal(next.state().active,true);assert.equal(next.resume(),null);assert.equal(next.state().best,1);
 next.end();assert.equal(createLocalStreak(storage).state().active,false);
});

test('additional dice trigger conversion, Arts, critical and real source IDs before hit result',()=>{
 const low=[{machine:'knight',pilot:'arkin'},{machine:'soldier',pilot:'arts'},{machine:'king',pilot:'oath'},{machine:'guard',pilot:'inma'}];
 const high=[{machine:'general',pilot:'emperor'},{machine:'soldier',pilot:'gil'},{machine:'king',pilot:'bull'},{machine:'guard',pilot:'jake'}];
 const teams={white:createTeam(low,'white'),black:createTeam(high,'black')};
 const a=teams.white[0],b=teams.black[0];a.bags.dice1=[1];b.bags.dice1=[1];
 const seq=[2,3,6,6,2,2,2];let i=0;
 const events=duel(teams,a,b,()=>((seq[i++]??2)-.5)/6);
 const extra=events.filter(e=>e.kind==='roll'&&e.additional);
 assert.deepEqual(extra.map(e=>e.values[0]),[[1,1,2],[2,2]]);
 assert.equal(events.filter(e=>e.kind==='conversion'&&e.card==='white0').length,2);
 const arts=events.find(e=>e.kind==='ability'&&e.additional);
 assert.deepEqual({source:arts.card,amount:arts.amount,id:arts.id},{source:'white1',amount:100,id:'white0'});
 assert.equal(events.find(e=>e.kind==='attack').attack,knightForms[0].attack[0]+200);
 assert.deepEqual(events.filter(e=>e.kind==='hit-result').map(e=>e.success),[true,true]);
 const start={teams:{white:createTeam(low,'white'),black:createTeam(high,'black')}};
 const match=playbackMatch(start,[{attacker:a.id,target:b.id,events}],{winner:null});
 assert.ok(match.events.some(e=>e.type==='ability'&&e.card==='white:1'&&e.unit==='white:0'));
});
test('additional fumble triggers both sides applicable pilot abilities and then cancels normal attack',()=>{
 const low=[{machine:'knight',pilot:'oath'},{machine:'soldier',pilot:'shield'},{machine:'king',pilot:'arts'},{machine:'guard',pilot:'inma'}];
 const high=[{machine:'general',pilot:'cannon'},{machine:'soldier',pilot:'gil'},{machine:'king',pilot:'bull'},{machine:'guard',pilot:'jake'}];
 const teams={white:createTeam(low,'white'),black:createTeam(high,'black')};
 const a=teams.white[0],b=teams.black[0];a.hp=250;a.bags.dice1=[1];b.bags.dice1=[1];
 const seq=[2,3,6,2,2];let i=0;
 const events=duel(teams,a,b,()=>((seq[i++]??2)-.5)/6);
 assert.ok(events.some(e=>e.kind==='heal'&&e.card==='white0'&&e.amount===50));
 assert.ok(events.some(e=>e.kind==='damage'&&e.card==='white1'&&e.id==='black0'&&e.amount===50));
 assert.ok(events.some(e=>e.kind==='damage'&&e.card==='black0'&&e.id==='white0'&&e.amount===50));
 assert.ok(events.some(e=>e.kind==='hit-result'&&e.success===false));
 assert.ok(!events.some(e=>e.kind==='attack'));
});

import {guideLesson,guideOpponent} from './reference.mjs';
test('beginner opponent uses only normal free pilots',()=>{
 assert.equal(guideOpponent.length,4);
 assert.ok(guideOpponent.every(s=>pilotCatalog[s.pilot].grade==='normal'&&pilotCatalog[s.pilot].chipPrice===0));
 assert.deepEqual(guideOpponent.map(s=>[s.machine,s.pilot]),[['king','arkin'],['soldier','ray'],['soldier','jake'],['soldier','arts']]);
 assert.equal(createTeam(guideOpponent,'black').length,4);
});
test('guide ending preserves the approved win/loss wording and handles draws separately',()=>{
 assert.deepEqual(guideLesson({kind:'finish',winner:'white'},new Set()),['finish',"君の見立ては正しかったようだな！","君の選んだ編成は見事勝利した。\nだがこの世界のどこかにまだ見ぬ強敵が待ち構えている。\nこれからも頑張ってくれたまえ。\nさらばだ！"]);
 assert.deepEqual(guideLesson({kind:'finish',winner:'black'},new Set()),['finish',"惜しかったな。","だがこれからはその気に入った機体やパイロットでどうやったら勝てるのか、君自身の手で見つけていくんだ。\nこれからが君の戦いの始まりなんだ。\n幸運を祈る！"]);
 assert.equal(guideLesson({kind:'finish',winner:null},new Set())[1],'編成を強くしよう！');
});

test('guide result remains readable before the ending dialogue',()=>{
 const start={teams:{white:createTeam(sample,'white'),black:createTeam(sample,'black')}};
 for(const winner of ['white','black',null]){const frames=[...candidateFrames(start,[],{winner})];assert.deepEqual([frames.at(-1).kind,frames.at(-1).winner,frames.at(-1).duration,frames.at(-1).readable],['finish',winner,2000,true]);}
});

import {stageReward} from './stages.mjs';
test('four unit stage reward repeats with the twenty-stage cycle',()=>{for(let n=1;n<=80;n++){const p=(n-1)%20+1;assert.equal(stageReward(n),p===7?10:p===8?15:5);}});

import {claimGuidePreviewCompletion} from './stages.mjs';
test('first completed guide grants fifteen once regardless of win, loss or draw',()=>{
 for(const first of ['white','black',null]){
  const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
  assert.equal(claimGuidePreviewCompletion(storage,undefined),0);
  assert.equal(claimGuidePreviewCompletion(storage,first),15);
  for(const winner of ['white','black',null])assert.equal(claimGuidePreviewCompletion(storage,winner),0);
 }
 assert.equal(claimGuidePreviewCompletion(null,'white'),0);
});

import {guideRewardRequest,guideRunKey,fourFarewellCount,fourStreakKey,FOUR_RANK_KEY,fourStageBattle} from './guide-reward.mjs';
test('server guide reward checks ownership, completion and account identity and pays once',async()=>{
 const id='a'.repeat(32),other='b'.repeat(32),actor={id},team=[{machine:'king',pilot:'arkin'},{machine:'soldier',pilot:'ray'},{machine:'soldier',pilot:'jake'},{machine:'soldier',pilot:'arts'}];
 const db=new Map([['players',[{id,chips:15},{id:other,chips:15}]]]);
 const tx={get:async k=>structuredClone(db.get(k)),put:async(k,v)=>db.set(k,structuredClone(v)),delete:async k=>db.delete(k)};
 let serial=0;const ctx={playerKey:'players',newId:()=>('guide-match-'+String(++serial).padStart(8,'0'))},now=1766400000000;
 const request=(a,input,t=now)=>guideRewardRequest(tx,a,input,t,ctx);
 assert.equal((await request({}, {mode:'start',team})).status,403);
 assert.equal((await request(actor,{mode:'start',team:sample})).status,403);
 const first=(await request(actor,{mode:'start',team})).body.id;
 assert.equal((await request(actor,{mode:'finish',id:first})).body.error,'guide_incomplete');
 assert.equal((await request({id:other},{mode:'finish',id:first},now+99999999)).body.error,'guide_changed');
 assert.equal((await request(actor,{mode:'finish',id:first,winner:'white'},now+99999999)).status,400);
 assert.equal((await request(actor,{mode:'cancel',id:first})).body.cancelled,true);
 assert.equal(db.get('players')[0].chips,15);
 const second=(await request(actor,{mode:'start',team})).body.id;
 const ready=db.get(guideRunKey(id)).readyAt;
 assert.equal((await request(actor,{mode:'finish',id:second},ready)).body.error,'guide_farewell_incomplete');
 assert.equal((await request(actor,{mode:'farewell',id:second,page:1},ready)).body.error,'guide_page_order');
 for(let page=0;page<fourFarewellCount(db.get(guideRunKey(id)).winner);page++){const ack={mode:'farewell',id:second,page};assert.equal((await request(actor,ack,ready)).body.next,page+1);assert.equal((await request(actor,ack,ready)).body.next,page+1);}
 const receipt=(await request(actor,{mode:'finish',id:second},ready)).body;
 assert.equal(receipt.chips,15);assert.equal(receipt.balance,30);
 assert.equal((await request(actor,{mode:'finish',id:second},ready)).body.replayed,true);
 assert.equal(db.get('players')[0].chips,30);
 const third=(await request(actor,{mode:'start',team},ready)).body.id;
 const thirdRun=db.get(guideRunKey(id));for(let page=0;page<fourFarewellCount(thirdRun.winner);page++)await request(actor,{mode:'farewell',id:third,page},thirdRun.readyAt);
 assert.equal((await request(actor,{mode:'finish',id:third},thirdRun.readyAt)).body.chips,0);
 assert.equal(db.get('players')[0].chips,30);assert.equal(db.get('players')[1].chips,15);
});

import {guestGuideRequest,guestGuideKey,prepareGuestGuideReward,applyGuestGuideReward} from './guest-guide-reward.mjs';
test('guest guide completion survives later registration, cannot be forged or claimed twice',async()=>{
 const actor={id:'c'.repeat(32),guest:true},other={id:'d'.repeat(32),guest:true},team=[{machine:'king',pilot:'arkin'},{machine:'soldier',pilot:'ray'},{machine:'soldier',pilot:'jake'},{machine:'soldier',pilot:'arts'}];
 const db=new Map(),tx={get:async k=>structuredClone(db.get(k)),put:async(k,v)=>db.set(k,structuredClone(v)),delete:async k=>db.delete(k)},now=1766400000000,token='e'.repeat(64);
 const request=(a,input,t=now)=>guestGuideRequest(tx,a,input,t,{newToken:()=>token});
 assert.equal((await request({id:actor.id},{mode:'start',team})).status,403);
 assert.equal((await request(actor,{mode:'start',team:sample})).status,403);
 assert.equal((await request(actor,{mode:'start',team})).body.token,token);
 assert.equal((await prepareGuestGuideReward(tx,token)).error,'guest_guide_unavailable');
 assert.equal((await request(actor,{mode:'finish',token})).body.error,'guide_incomplete');
 assert.equal((await request(other,{mode:'finish',token},now+99999999)).body.error,'guide_changed');
 const ready=db.get(guestGuideKey(actor.id)).readyAt;
 assert.equal((await request(actor,{mode:'finish',token},ready)).body.error,'guide_farewell_incomplete');
 assert.equal((await request(actor,{mode:'farewell',token,page:0},ready-1)).body.error,'guide_incomplete');
 for(let page=0;page<fourFarewellCount(db.get(guestGuideKey(actor.id)).winner);page++)assert.equal((await request(actor,{mode:'farewell',token,page},ready)).body.next,page+1);
 assert.deepEqual((await request(actor,{mode:'finish',token},ready)).body,{pending:15,token,replayed:false});
 assert.deepEqual((await request(actor,{mode:'finish',token},ready)).body,{pending:15,token,replayed:true});
 assert.equal((await request(actor,{mode:'start',team},ready)).body.error,'guide_completed');
 assert.deepEqual((await request(actor,{mode:'read'},ready)).body,{guest:true,completed:true,receipt:{pending:15,token}});
 assert.deepEqual((await request(other,{mode:'read'},ready)).body,{guest:true,completed:false,receipt:null});
 assert.equal((await request({id:actor.id},{mode:'read'},ready)).status,403);
 const prepared=await prepareGuestGuideReward(tx,token),p={id:'f'.repeat(32),chips:15};
 assert.equal((await applyGuestGuideReward(tx,p,prepared,ready+7*86400000)).awarded,15);
 assert.equal(p.chips,30);assert.equal(p.fourGuideCompletionV1,true);
 assert.deepEqual((await request(actor,{mode:'read'},ready+7*86400000)).body,{guest:true,completed:true,receipt:null});
 assert.equal((await prepareGuestGuideReward(tx,token)).error,'guest_guide_unavailable');
 await assert.rejects(()=>applyGuestGuideReward(tx,{id:'a'.repeat(32),chips:15},prepared,ready),/guest_guide_unavailable/);
});

import {accountRequest} from '../player-service.mjs';
test('register consumes completed guest guide and rejects reused or forged token',async()=>{
 const actor={id:'1'.repeat(32),guest:true},token='2'.repeat(64),team=[{machine:'king',pilot:'arkin'},{machine:'soldier',pilot:'ray'},{machine:'soldier',pilot:'jake'},{machine:'soldier',pilot:'arts'}],now=1766400000000;
 const db=new Map(),tx={get:async k=>structuredClone(db.get(k)),put:async(k,v)=>db.set(k,structuredClone(v)),delete:async k=>db.delete(k)},storage={transaction:fn=>fn(tx)};
 await guestGuideRequest(tx,actor,{mode:'start',team},now,{newToken:()=>token});
 const ready=db.get(guestGuideKey(actor.id)).readyAt;
 for(let page=0;page<fourFarewellCount(db.get(guestGuideKey(actor.id)).winner);page++)await guestGuideRequest(tx,actor,{mode:'farewell',token,page},ready);
 await guestGuideRequest(tx,actor,{mode:'finish',token},ready);
 const input={agreed:true,name:'GuideOne',password:'test-pass-123',guestGuideToken:token};
 assert.equal((await accountRequest(storage,'register',input,ready,null)).status,409);
 const created=await accountRequest(storage,'register',input,ready,null,{guestGuideRewards:true});
 assert.equal(created.status,200);assert.equal(created.body.guestGuideReward.awarded,15);
 assert.equal(db.get('players-v2')[0].fourGuideCompletionV1,true);
 assert.equal((await accountRequest(storage,'register',{...input,name:'GuideTwo'},ready+1,null,{guestGuideRewards:true})).status,409);
 assert.equal(db.get('players-v2').length,1);
});

import {battleRoyalGuideRequest} from '../fumblez-battleroyal/guide-reward.mjs';
import {cards as brGuideCards} from '../fumblez-battleroyal/cards-data.mjs';
test('registration receives both independent completed guide rewards in one transaction',async()=>{
 const actor={id:'3'.repeat(32),guest:true},fourToken='4'.repeat(64),brToken='5'.repeat(64),team=[{machine:'king',pilot:'arkin'},{machine:'soldier',pilot:'ray'},{machine:'soldier',pilot:'jake'},{machine:'soldier',pilot:'arts'}],now=1766400000000;
 const db=new Map(),tx={get:async k=>structuredClone(db.get(k)),put:async(k,v)=>db.set(k,structuredClone(v)),delete:async k=>db.delete(k)},storage={transaction:fn=>fn(tx)};
 await guestGuideRequest(tx,actor,{mode:'start',team},now,{newToken:()=>fourToken});const ready=db.get(guestGuideKey(actor.id)).readyAt;for(let page=0;page<fourFarewellCount(db.get(guestGuideKey(actor.id)).winner);page++)await guestGuideRequest(tx,actor,{mode:'farewell',token:fourToken,page},ready);await guestGuideRequest(tx,actor,{mode:'finish',token:fourToken},ready);
 const ctx={cards:brGuideCards,playerKey:'players-v2',newToken:()=>brToken,random:()=>0.31};
 assert.equal((await battleRoyalGuideRequest(tx,actor,{mode:'start',machine:brGuideCards.machines[0].name,pilot:'gil'},ready,ctx)).status,200);
 const k='br:guide:v1:guest:'+actor.id,run=db.get(k);run.game.window=null;run.game.battle.winner='guide-cpu-0';db.set(k,run);
 for(let page=0;page<5;page++)await battleRoyalGuideRequest(tx,actor,{mode:'farewell',matchId:brToken,page},ready,ctx);
 await battleRoyalGuideRequest(tx,actor,{mode:'finish',matchId:brToken},ready,ctx);
 const input={agreed:true,name:'BothTest',password:'test-pass-123',guestGuideToken:fourToken,guestBrGuideToken:brToken};
 const created=await accountRequest(storage,'register',input,ready,null,{guestGuideRewards:true});assert.equal(created.status,200);assert.equal(created.body.guestGuideReward.awarded,15);assert.equal(created.body.guestBrGuideReward.awarded,15);assert.equal(created.body.player.chips,30);assert.equal(db.get('players-v2')[0].brGuideCompletionV1,true);
});

import {GUIDE_RECEIPT_KEYS,readGuideTokens,saveGuideToken,consumeGuideTokens} from './guide-registration-client.mjs';
import {accountPage,accountPageWithGuideRewards} from '../player-page.mjs';
test('registration bridge carries both guide receipts without altering the default PLAYER page',()=>{
 const m=new Map(),storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)},a='a'.repeat(64),b='b'.repeat(64);
 assert.equal(saveGuideToken(storage,GUIDE_RECEIPT_KEYS.guestGuideToken,{pending:0,token:a}),false);
 assert.equal(saveGuideToken(storage,GUIDE_RECEIPT_KEYS.guestGuideToken,{pending:15,token:a}),true);
 assert.equal(saveGuideToken(storage,GUIDE_RECEIPT_KEYS.guestBrGuideToken,{pending:15,token:b}),true);
 const sent=readGuideTokens(storage,GUIDE_RECEIPT_KEYS);
 assert.deepEqual(sent,{guestGuideToken:a,guestBrGuideToken:b});
 assert.equal(consumeGuideTokens(storage,GUIDE_RECEIPT_KEYS,sent,{}),0);
 assert.deepEqual(readGuideTokens(storage,GUIDE_RECEIPT_KEYS),sent);
 assert.equal(consumeGuideTokens(storage,GUIDE_RECEIPT_KEYS,sent,{guestGuideReward:{awarded:15},guestBrGuideReward:{awarded:15}}),30);
 assert.deepEqual(readGuideTokens(storage,GUIDE_RECEIPT_KEYS),{});
 assert.ok(!accountPage.includes('id="guestGuidePreview"'));
 const html=accountPageWithGuideRewards(true);assert.ok(html.includes('id="guestGuidePreview"'));assert.ok(html.includes('...guideTokens'));
 for(const [,script] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(script);
});

import {createFourGuideClient,createFourRemoteStreak} from './guide-api-client.mjs';
test('four guide client retries exact finish, persists only verified deferred reward and recovers after reload',async()=>{
 const m=new Map(),storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)},token='8'.repeat(64),calls=[];let fail=true;
 const fetcher=async(url,options)=>{const {game,input}=JSON.parse(options.body);assert.equal(game,'four');calls.push(input);if(input.mode==='start')return Response.json({token});if(input.mode==='finish'&&fail)throw Error('network');return Response.json({pending:15,token});};
 let c=createFourGuideClient(storage,fetcher);const r=await c.start(sample);assert.equal(readGuideTokens(storage,GUIDE_RECEIPT_KEYS).guestGuideToken,undefined);
 await assert.rejects(()=>c.complete(r),/network/);assert.equal(calls.filter(x=>x.mode==='finish').length,2);
 fail=false;c=createFourGuideClient(storage,fetcher);assert.equal((await c.recover()).pending,15);
 assert.equal(readGuideTokens(storage,GUIDE_RECEIPT_KEYS).guestGuideToken,token);assert.equal(await c.recover(),null);
});

test('four guide replay recovers only its completed receipt without starting another reward run',async()=>{
 const token='9'.repeat(64),m=new Map(),calls=[],storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
 let state={guest:true,completed:true,receipt:{pending:15,token}};
 const client=createFourGuideClient(storage,async(url,options)=>{const {game,input}=JSON.parse(options.body);assert.equal(game,'four');calls.push(input);return Response.json(state);});
 assert.equal(await client.prepareReplay(),true);
 assert.equal(readGuideTokens(storage,GUIDE_RECEIPT_KEYS).guestGuideToken,token);
 assert.deepEqual(calls,[{mode:'read'}]);
 state={guest:true,completed:false,receipt:null};assert.equal(await client.prepareReplay(),false);
 state={claimed:true,run:null};assert.equal(await client.prepareReplay(),false);
 state={guest:true,completed:true,receipt:null};assert.equal(await client.prepareReplay(),true);
 state={guest:true,completed:true,receipt:{pending:15,token:'0'.repeat(64)}};await assert.rejects(()=>client.prepareReplay(),/guide_receipt_not_saved/);
 assert.equal(readGuideTokens(storage,GUIDE_RECEIPT_KEYS).guestGuideToken,token);
});

test('guided continuation counts actual wins toward the shared record without a fictitious first win',()=>{
 const m=new Map(),storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)},s=createLocalStreak(storage);
 s.start(sample);s.finish(s.next().id,'white');s.end();assert.equal(s.state().best,1);
 s.start(sample,{fromGuide:true,seen:['opening','attack']});
 assert.equal(s.stage(),2);assert.equal(s.state().current,0);assert.equal(s.state().best,1);
 assert.throws(()=>s.start(sample,{fromGuide:true}),/streak_active/);
 s.finish(s.next().id,'white');s.finish(s.next().id,'white');
 assert.equal(s.stage(),4);assert.equal(s.state().current,2);assert.equal(s.state().best,2);
 s.rememberGuide(['opening','attack','extra'],false);
 const restored=createLocalStreak(storage);assert.equal(restored.stage(),4);assert.deepEqual(restored.guide(),{guided:true,enabled:false,seen:['opening','attack','extra']});
 restored.finish(restored.next().id,'black');assert.equal(restored.state().active,false);restored.start(sample);assert.equal(restored.stage(),1);assert.equal(restored.guide().enabled,false);
});

test('four-unit ordinary and guided stages settle authoritative battles once and share real-win rankings',async()=>{
 const id='a'.repeat(32),other='b'.repeat(32),actor={id},team=[{machine:'king',pilot:'arkin'},{machine:'soldier',pilot:'ray'},{machine:'soldier',pilot:'jake'},{machine:'soldier',pilot:'arts'}];
 const db=new Map([['players',[{id,name:'A',chips:0},{id:other,name:'B',chips:0}]]]),tx={get:async k=>structuredClone(db.get(k)),put:async(k,v)=>db.set(k,structuredClone(v)),delete:async k=>db.delete(k)},now=1766400000000;
 let serial=0,seed=0;while(seed<100&&fourStageBattle(team,2,seed).winner!=='white')seed++;
 assert.ok(seed<100,'find a natural stage two victory');
 const ctx={playerKey:'players',newId:()=>('four-match-'+String(++serial).padStart(8,'0')),random:()=>seed/4294967296};
 const req=(input,t=now,a=actor)=>guideRewardRequest(tx,a,input,t,ctx);
 assert.equal((await req({mode:'streak-start',guideId:'unknown'})).body.error,'guide_incomplete');
 const first=(await req({mode:'start',team})).body.id;
 const g=db.get(guideRunKey(id));
 for(let page=0;page<fourFarewellCount(g.winner);page++)await req({mode:'farewell',id:first,page},g.readyAt);
 assert.equal((await req({mode:'finish',id:first},g.readyAt)).body.chips,15);
 const second=(await req({mode:'streak-start',guideId:first},g.readyAt)).body.run;
 assert.equal(second.stage,2);assert.equal(second.wins,0);assert.equal(second.match.seed,seed);
 assert.equal((await req({mode:'streak-start',team},g.readyAt)).body.error,'streak_active');
 assert.equal((await req({mode:'streak-finish',id:second.match.id},g.readyAt)).body.error,'streak_incomplete');
 assert.equal((await req({mode:'streak-finish',id:second.match.id,winner:'white'},g.readyAt)).status,400);
 assert.equal((await req({mode:'streak-read'},g.readyAt,{id:other})).body.run,null);
 const at=db.get(fourStreakKey(id)).match.readyAt;
 const result=(await req({mode:'streak-finish',id:second.match.id},at)).body.run;
 assert.equal(result.match.receipt.winner,'white');assert.equal(result.match.receipt.chips,5);assert.equal(result.wins,1);
 assert.equal((await req({mode:'streak-finish',id:second.match.id},at+1)).body.run.wins,1);
 assert.equal(db.get('players')[0].chips,20);assert.equal(db.get(FOUR_RANK_KEY)[id].wins,1);
 assert.equal((await req({mode:'streak-ranking'},at)).body.own.streak,1);
 const third=(await req({mode:'streak-next',id:second.match.id},at+2)).body.run;
 assert.equal(third.stage,3);assert.equal(third.wins,1);
 assert.equal((await req({mode:'streak-next',id:second.match.id},at+3)).body.run.match.id,third.match.id);
 await req({mode:'streak-end',id:third.match.id},at+4);
 const ordinary=(await req({mode:'streak-start',team},at+5)).body.run;
 assert.equal(ordinary.stage,1);assert.equal(ordinary.wins,0);assert.equal(db.get(FOUR_RANK_KEY)[id].wins,1);
});

test('remote streak adapter uses server seed, restores guidance and never invents rewards',async()=>{
 const team=[{machine:'king',pilot:'arkin'},{machine:'soldier',pilot:'ray'},{machine:'soldier',pilot:'jake'},{machine:'soldier',pilot:'arts'}],m=new Map(),storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};
 let run=null,best=0,rankingOffline=false;const calls=[];
 const api={async streakRequest(mode,fields={}){calls.push({mode,...fields});if(mode==='ranking'){if(rankingOffline)throw Error('offline');return {own:best?{streak:best}:null};}
  if(mode==='start')run={team,guided:true,wins:0,stage:2,match:{id:'server-match-0001',seed:123,receipt:null}};
  if(mode==='finish'){run.wins=best=1;run.match.receipt={winner:'white',won:true,chips:5};rankingOffline=true;throw Error('response_lost');}
  if(mode==='next')run={...run,stage:3,match:{id:'server-match-0002',seed:456,receipt:null}};
  if(mode==='end')run=null;return {run:structuredClone(run)};}};
 let s=createFourRemoteStreak(api,storage);await s.load();await s.start(team,{fromGuide:true,guideId:'first-guide-id',seen:['attack']});
 assert.equal(s.stage(),2);assert.equal(s.state().current,0);assert.equal(s.resume().seed,123);assert.equal(s.checkpoint(s.resume().id,12),true);
 s=createFourRemoteStreak(api,storage);await s.load();assert.equal(s.resume().cursor,12);assert.deepEqual(s.guide().seen,['attack']);
 const r=await s.finish(s.resume().id,'white');assert.equal(r.chips,5);assert.equal(s.state().best,1);assert.ok(calls.some((c,i)=>c.mode==='finish'&&calls[i+1]?.mode==='read'));
 const next=await s.next();assert.equal(next.seed,456);assert.equal(next.cursor,0);assert.deepEqual(s.guide().seen,['attack']);
 await s.end();assert.equal(s.state().active,false);
 assert.deepEqual(calls.find(c=>c.mode==='start'),{mode:'start',guideId:'first-guide-id'});
});

test('guest four-unit stage rewards transfer once with the actual win record',async()=>{
 const actor={id:'c'.repeat(32),guest:true},team=[{machine:'king',pilot:'arkin'},{machine:'soldier',pilot:'ray'},{machine:'soldier',pilot:'jake'},{machine:'soldier',pilot:'arts'}],db=new Map(),tx={get:async k=>structuredClone(db.get(k)),put:async(k,v)=>db.set(k,structuredClone(v)),delete:async k=>db.delete(k)},now=1766400000000;
 let serial=0,seed=0;while(seed<100&&fourStageBattle(team,2,seed).winner!=='white')seed++;assert.ok(seed<100);
 const ctx={newToken:()=>String(++serial).padStart(64,'0'),random:()=>seed/4294967296};
 const req=(input,t=now)=>guestGuideRequest(tx,actor,input,t,ctx);
 const {token}=(await req({mode:'start',team})).body;
 const first=db.get(guestGuideKey(actor.id));
 for(let page=0;page<fourFarewellCount(first.winner);page++)await req({mode:'farewell',token,page},first.readyAt);
 await req({mode:'finish',token},first.readyAt);
 const second=(await req({mode:'streak-start'},first.readyAt)).body.run;assert.equal(second.stage,2);assert.equal(second.wins,0);
 assert.equal((await req({mode:'streak-finish',id:second.match.id},first.readyAt)).status,409);
 const at=db.get(guestGuideKey(actor.id)).continuation.match.readyAt;
 const finish={mode:'streak-finish',id:second.match.id};
 assert.equal((await req(finish,at)).body.run.match.receipt.pending,5);
 assert.equal((await req(finish,at+1)).body.run.wins,1);
 // Replay first stage using a new ticket; the previous win remains deferred.
 await req({mode:'streak-end',id:second.match.id},at+2);
 const replay=(await req({mode:'replay-start',team},at+3)).body;assert.equal(replay.replay,true);assert.notEqual(replay.token,token);
 assert.equal((await req({mode:'streak-start'},at+3)).status,409);
 const savedReplay=db.get(guestGuideKey(actor.id)).replay;
 assert.equal((await req({mode:'finish',token:replay.token},savedReplay.readyAt)).status,409);
 for(let page=0;page<fourFarewellCount(savedReplay.winner);page++)await req({mode:'farewell',token:replay.token,page},savedReplay.readyAt);
 const receipt=(await req({mode:'finish',token:replay.token},savedReplay.readyAt)).body;assert.equal(receipt.pending,0);assert.equal(receipt.token,token);
 const again=(await req({mode:'streak-start'},savedReplay.readyAt)).body.run;assert.equal(again.stage,2);assert.equal(again.wins,0);
 const ready2=db.get(guestGuideKey(actor.id)).continuation.match.readyAt;
 assert.equal((await req({mode:'streak-finish',id:again.match.id},ready2)).body.run.match.receipt.pending,5);
 const prepared=await prepareGuestGuideReward(tx,token),p={id:'d'.repeat(32),chips:0};
 assert.equal((await applyGuestGuideReward(tx,p,prepared,ready2+2)).awarded,25);
 assert.equal(db.get(FOUR_RANK_KEY)[p.id].wins,1);
 assert.equal((await req({mode:'streak-read'},ready2+3)).status,409);
 await assert.rejects(()=>applyGuestGuideReward(tx,p,prepared,ready2+4));
});

test('pilot source leads damage and healing without premature HP change',()=>{
 const team=[{machine:'king',pilot:'arkin'},{machine:'soldier',pilot:'ray'},{machine:'soldier',pilot:'jake'},{machine:'soldier',pilot:'arts'}];
 const start={teams:{white:createTeam(team,'white'),black:createTeam(team,'black')}};
 for(const type of ['damage','heal']){
  const state=initialView(start),id='black:0',hp=state.units[id].hp;
  const event={type,source:'white:1',to:id,unit:id,amount:50,hp:hp+(type==='damage'?-50:50)};
  const lead=applyView(state,{kind:'pilot-lead',event});assert.equal(lead.units[id].hp,hp);assert.equal(lead.highlight,'white:1');
  const effect=applyView(lead,{kind:'event',event});assert.equal(effect.units[id].hp,event.hp);
 }
});
