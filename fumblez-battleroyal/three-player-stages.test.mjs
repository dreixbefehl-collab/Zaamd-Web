import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cpuStageInfo,challengeCpuEntries,stagedCpuEntries,guideCpuEntries,stageCpuDeck} from './three-player-stages.mjs';
import {validateDeck} from './pilot-deck.mjs';
const cards=JSON.parse(readFileSync(new URL('./cards.json',import.meta.url),'utf8'));
const player={id:'me',machine:'騎',pilot:'bull'};
const featured={4:'arkin',5:'bull',6:'emperor',7:'inma',8:'kul-master',9:'arkin-master',10:'bull-master',11:'emperor-master'};
const debut={arkin:4,bull:5,emperor:6,inma:7,'kul-master':8,'arkin-master':9,'bull-master':10,'emperor-master':11};
const unlocked=cards.pilots.filter(p=>p.chipPrice>0).map(p=>p.id);
let seed=127;const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
test('all stages use exactly three players and preserve specified main-pilot debuts',()=>{
 for(let i=1;i<=40;i++){const phase=(i-1)%20+1;assert.equal(cpuStageInfo(i).phase,phase);assert.equal(cpuStageInfo(i).boss,phase>=7&&phase<=11);assert.equal(cpuStageInfo(i).random,phase>=12);for(let j=0;j<12;j++){const [me,a,b]=stagedCpuEntries(player,cards,i,rng);assert.deepEqual(me,{...player,cpu:false});assert.ok(a.cpu&&b.cpu);assert.notEqual(a.pilot,b.pilot);if(featured[phase])assert.equal(a.pilot,featured[phase]);for(const x of [a,b]){assert.equal(x.deck.length,12);assert.deepEqual(validateDeck(cards,x.deck,unlocked),x.deck);if(phase<=11){assert.ok((debut[x.pilot]??1)<=phase);assert.ok(x.deck.every(id=>(debut[id]??1)<=phase));}}}}
});
test('guide uses the exact two starter opponents and their first-stage deck construction',()=>{
 const entries=guideCpuEntries(player,cards,rng);assert.deepEqual(entries.slice(1).map(p=>[p.machine,p.pilot]),[['士','ray'],['士','jake']]);assert.ok(entries.slice(1).every(p=>p.deck.every(id=>(debut[id]??1)<=1)));
});

import {threePlayerVictoryChips} from './three-player-stages.mjs';
test('preserve agreed rewards through two complete stage cycles',()=>{
 const expected=[3,3,3,3,3,3,5,5,10,10,10,3,3,3,3,3,3,3,3,3];
 assert.equal(expected.slice(0,11).reduce((a,b)=>a+b,0),58);
 for(let i=1;i<=40;i++)assert.equal(threePlayerVictoryChips('cpu',i),expected[(i-1)%20]);
 assert.equal(threePlayerVictoryChips('pvp'),20);
 for(const i of [0,-1,1.5,null,NaN])assert.throws(()=>threePlayerVictoryChips('cpu',i));
});

test('only featured CPU in boss stages gets stronger decision flag',()=>{for(let stage=1;stage<=40;stage++){const e=stagedCpuEntries(player,cards,stage,rng);assert.equal(e.filter(p=>p.boss===true).length,cpuStageInfo(stage).boss?1:0);assert.equal(e[2].boss,undefined);assert.equal(e[0].boss,undefined);}assert.ok(guideCpuEntries(player,cards,rng).every(p=>!p.boss));});

test('Fan and either Arkin exclude their own name in every eligible stage; other deck limits are unchanged',()=>{for(let stage=1;stage<=40;stage++){const phase=cpuStageInfo(stage).phase;for(const main of ['fan','arkin','arkin-master']){if((debut[main]??1)>phase)continue;for(let i=0;i<20;i++){const deck=stageCpuDeck(cards,main,stage,rng),name=cards.pilots.find(p=>p.id===main).name;assert.equal(deck.length,12);assert.deepEqual(validateDeck(cards,deck,unlocked),deck);assert.ok(deck.every(id=>cards.pilots.find(p=>p.id===id).name!==name),stage+':'+main);}}}});

 test('Gil uses officer or army in every stage, including randomized phases and later cycles',()=>{
 let localSeed=91265;const next=()=>((localSeed=(Math.imul(localSeed,1664525)+1013904223)>>>0)/4294967296);
 for(let stage=1;stage<=40;stage++){
  const seen=new Set();
  for(let i=0;i<400;i++)for(const p of stagedCpuEntries(player,cards,stage,next).slice(1))if(p.pilot==='gil'){
   assert.ok(['官','軍'].includes(p.machine),stage+':'+p.machine);seen.add(p.machine);
  }
  assert.deepEqual([...seen].sort(),['官','軍'].sort(),String(stage));
 }
});

test('only the featured bosses have fixed decks, with ordinary CPU name caps preserved',()=>{
 const expected=[{gil:8,oath:4},{'kul-master':6,gil:6},{arts:3,jake:3,gil:3,'kul-master':3},{gil:8,'kul-master':4},{cannon:6,'kul-master':6}];
 for(const build of [challengeCpuEntries,stagedCpuEntries]){
  for(let stage=1;stage<=(build===challengeCpuEntries?11:40);stage++){
   for(const e of build(player,cards,stage,rng).slice(1)){
    const counts={};
    for(const id of e.deck){
     const key=e.boss?id:cards.pilots.find(p=>p.id===id).name;
     counts[key]=(counts[key]??0)+1;
    }
    const phase=cpuStageInfo(stage).phase;
    if(e.boss)assert.deepEqual(counts,expected[phase-7]);
    else assert.ok(Object.values(counts).every(n=>n<=2));
   }
  }
 }
});
