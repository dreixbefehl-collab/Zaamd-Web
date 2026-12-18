import test from 'node:test';
import assert from 'node:assert/strict';
import {MACHINES,PILOTS,KNIGHT_ATTACK,seededRandom,cycle,completeTeam,priority,sources,effectiveSP,transform,judge,simulate,remainingFormAllocation,forcedAttackWinner,cardLimit,validCardCounts} from './engine.mjs';
test('machine stats, unique cards, fixed slots and repeatable random',()=>{
 const rng=seededRandom(9), t=completeTeam([{machine:'knight',pilot:'arts',forms:[0,10,0],formDice:[[10,0,0],[0,10,0],[0,0,10]]},{},{pilot:'gil',machine:'scholar'}],rng);
 assert.equal(Object.keys(MACHINES).length,8);assert.equal(PILOTS.length,12);
 assert.ok(validCardCounts(t.map(x=>x.machine),'machine'));assert.equal(new Set(t.map(x=>x.pilot)).size,4);
 assert.equal(t[0].machine,'knight');assert.equal(t[0].pilot,'arts');assert.equal(t[2].machine,'scholar');assert.equal(t[2].pilot,'gil');
 assert.deepEqual(t[0].forms,[0,10,0]);assert.deepEqual(t[0].formDice[1],[0,10,0]);
 assert.throws(()=>completeTeam([{machine:'knight'},{machine:'knight'}],rng));
 assert.throws(()=>completeTeam([{pilot:'arts'},{pilot:'arts'}],rng));
 assert.throws(()=>completeTeam([{machine:'king',dice:[5,5,5]}],rng));
 assert.deepEqual(KNIGHT_ATTACK,[[250,300,350],[350,300,250],[250,350,300]]);
});
test('ten choices exactly, including after shuffle renewal',()=>{
 const draw=cycle([2,3,5],seededRandom(4));
 for(let k=0;k<20;k++){const xs=Array.from({length:10},draw);assert.deepEqual([1,2,3].map(n=>xs.filter(x=>x===n).length),[2,3,5]);}
});
test('three-way judge, fumbles, sword and true ties',()=>{
 assert.equal(judge([2],[2,3,4]).winner,0);
 assert.equal(judge([2,3],[2]).winner,0);
 assert.equal(judge([2,3,4],[2,3]).winner,0);
 assert.deepEqual(judge([6],[2,3,4]),{winner:1,sword:false,fumble:true});
 assert.deepEqual(judge([6],[6,6]),{winner:null,sword:true,fumble:false});
 assert.deepEqual(judge([2],[3]),{winner:0,sword:true,fumble:false});
 assert.deepEqual(judge([2,3],[1,4]),{winner:null,sword:true,fumble:false});
});
test('base SP ordering, white tie, fixed adjacency and DF adjustment',()=>{
 const a={machine:'king',slot:0,side:'black',hp:500},b={...a,side:'white'},c={machine:'general',slot:2,side:'black',hp:350},d={machine:'scholar',slot:1,side:'black',hp:600};
 assert.deepEqual([a,b,c,d].sort(priority),[c,b,a,d]);
 assert.deepEqual(sources([a,d,c],1),[c,a,d]);
 d.hp=0;assert.deepEqual(sources([a,d,c],0),[a]);
 assert.deepEqual(effectiveSP(a,c,100,50),[4,9]);
 assert.deepEqual(effectiveSP(a,c,150,50),[4,10]);
});
test('simultaneous non-chaining conversion',()=>{
 assert.deepEqual(transform([1,1,6],[{pilot:'arkin'}],[{pilot:'fan'}]),[6,6,1]);
 assert.deepEqual(transform([1,2,6],[{pilot:'arkin'}],[{pilot:'fan'}]),[1,2,6]);
});
test('deterministic full battles and event invariants',()=>{
 let wins={black:0,white:0},forms=0,reversals=0,heals=0,abilities=new Set(),maxEvents=0;
 for(let seed=1;seed<=250;seed++){
  const m=simulate([],[],{seed});
  assert.ok(m.winner,'unresolved seed '+seed+' '+m.unresolved);
  wins[m.winner]++;maxEvents=Math.max(maxEvents,m.events.length);
  const loser=m.winner==='black'?'white':'black';
  assert.ok(m.teams[loser].every(u=>u.hp===0));
  assert.ok(m.teams[m.winner].some(u=>u.hp>0));
  const hp=new Map(),dead=new Set(),slots=new Map();
  for(const side of ['black','white'])m.configs[side].forEach((c,i)=>{const id=side+':'+i;hp.set(id,MACHINES[c.machine].hp);slots.set(id,c);});
  for(const e of m.events){
   if(e.type==='damage'){assert.ok(!dead.has(e.from)&&!dead.has(e.to));assert.equal(hp.get(e.to)-e.amount,e.hp);hp.set(e.to,e.hp);}
   if(e.type==='destroy'){assert.equal(hp.get(e.unit),0);assert.ok(!dead.has(e.unit));dead.add(e.unit);}
   if(e.type==='heal'){heals++;assert.ok(!dead.has(e.unit));assert.ok(!dead.has(e.source));assert.equal(hp.get(e.unit)+e.amount,e.hp);assert.ok(Number.isSafeInteger(e.hp)&&e.hp>0);hp.set(e.unit,e.hp);}
   if(e.type==='ability'){abilities.add(e.pilot);assert.ok(!dead.has(e.source));assert.ok(!dead.has(e.unit));assert.equal(e.source.split(':')[0],e.unit.split(':')[0]);assert.ok(Math.abs(Number(e.source.split(':')[1])-Number(e.unit.split(':')[1]))<=1);}
   if(e.type==='form'){forms++;assert.equal(slots.get(e.unit).machine,'knight');assert.ok(!dead.has(e.unit));}
   if(e.type==='reversal')reversals++;
   if(e.type==='roll'){assert.ok(e.units.every(u=>!dead.has(u)));assert.ok(e.values.every(x=>x===null||x.length>=1&&x.length<=3));}
  }
  for(const u of [...m.teams.black,...m.teams.white])assert.equal(u.hp,hp.get(u.id));
 }
 assert.ok(forms>0&&reversals>0&&heals>0);
 console.log({wins,forms,reversals,heals,abilities:[...abilities],maxEvents});
 assert.deepEqual(simulate([],[],{seed:918}),simulate([],[],{seed:918}));
});
test('fixed Knight form, no other forms, additional dice do not use allocation',()=>{
 const m=simulate([{machine:'knight',pilot:'arts',forms:[0,10,0],formDice:[[10,0,0],[10,0,0],[10,0,0]]}],[],{seed:44});
 const id='black:0';
 const formEvents=m.events.filter(e=>e.type==='form'&&e.unit===id);
 assert.ok(formEvents.length>=1);assert.equal(formEvents[0].form,2);
 const lost=new Set();for(const e of m.events){if(e.unit!==id)continue;if(e.type==='form-break')lost.add(e.lost);if(e.type==='form')assert.ok(!lost.has(e.form));}
 for(const e of m.events.filter(e=>e.type==='roll'&&!e.additional&&e.units.includes(id)))assert.equal(e.values[e.units.indexOf(id)].length,1);
});

test('playback conversion and conditional ordering, immediate emperor interrupt, normal damage math',()=>{
 const seen=new Set();
 let conversions=0,interrupts=0,additional=0,reversals=0,attacks=0;
 for(let seed=1;seed<=350;seed++){
  const m=simulate([],[],{seed});
  const configs=new Map(),hp=new Map(),forms=new Map(),unitInfo=new Map();
  for(const side of ['black','white'])m.configs[side].forEach((c,slot)=>{const id=side+':'+slot;configs.set(id,c);hp.set(id,MACHINES[c.machine].hp);forms.set(id,1);unitInfo.set(id,{...c,side,slot});});
  const neighbors=id=>[...unitInfo.entries()].filter(([k,u])=>hp.get(k)>0&&k.split(':')[0]===id.split(':')[0]&&Math.abs(u.slot-unitInfo.get(id).slot)<=1);
  let previous=null,roll=null,replayed=null,orderLast=null;
  for(let i=0;i<m.events.length;i++){
   const e=m.events[i];
   if(e.type==='roll'){
    if(roll)assert.deepEqual(replayed,roll.values);
    roll=e;replayed=e.raw.map(x=>x?.slice()??null);orderLast=null;
    if(e.additional)additional++;
   }
   if(e.type==='conversion'){
    conversions++;seen.add(e.pilot);
    assert.ok(hp.get(e.source)>0);
    const n=roll.units.indexOf(e.target);
    assert.ok(n>=0);
    assert.ok(new Set(roll.raw[n]).size<roll.raw[n].length);
    for(const j of e.indices){assert.equal(roll.raw[n][j],e.from);replayed[n][j]=e.to;}
   }
   if(e.type==='judge')assert.deepEqual(replayed,roll.values);
   if(e.type==='ability'){
    seen.add(e.pilot);
    assert.ok(neighbors(e.unit).some(([k,u])=>k===e.source&&u.pilot===e.pilot));
    if(e.interrupt){
     interrupts++;assert.equal(e.pilot,'emperor');
     let k=i-1;while(['destroy','form-break'].includes(m.events[k]?.type))k--;const damage=m.events[k];
     assert.equal(damage.type,'damage');assert.equal(damage.from,e.unit);
     const next=m.events[i+1];assert.equal(next.type,'heal');assert.equal(next.unit,e.unit);assert.equal(next.source,e.source);
     assert.equal(next.amount,50);
    }else{
     if(orderLast)assert.ok(priority(unitInfo.get(orderLast),unitInfo.get(e.source))<=0);
     orderLast=e.source;
    }
   }
   if(e.type==='form'||e.type==='form-break')forms.set(e.unit,e.form);
   if(e.type==='attack'){
    attacks++;
    const c=configs.get(e.from);
    assert.equal(e.df,MACHINES[configs.get(e.to).machine].df+(neighbors(e.to).some(([,u])=>u.pilot==='gil')?50:0));
    assert.equal(e.amount,Math.max(0,e.base+e.critical+(e.bull?50:0)-e.df));
    if(e.bull){seen.add('bull');assert.ok(neighbors(e.from).some(([k,u])=>k===e.bull&&u.pilot==='bull'));}
    if(e.gil){seen.add('gil');assert.ok(neighbors(e.to).some(([k,u])=>k===e.gil&&u.pilot==='gil'));}
    assert.ok((c.machine==='knight'?KNIGHT_ATTACK[forms.get(e.from)-1]:MACHINES[c.machine].attack).includes(e.base));
    if(e.amount>0){const next=m.events[i+1];assert.equal(next.type,'damage');assert.equal(next.amount,Math.min(e.amount,hp.get(e.to)));}
   }
   if(e.type==='damage'){
    const emperor=neighbors(e.from).find(([,u])=>u.pilot==='emperor');
    hp.set(e.to,e.hp);
    if(emperor){let k=i+1;while(['destroy','form-break'].includes(m.events[k]?.type))k++;const next=m.events[k];assert.equal(next.type,'ability');assert.equal(next.interrupt,true);}
   }
   if(e.type==='heal')hp.set(e.unit,e.hp);
   if(e.type==='reversal')reversals++;
   previous=e;
  }
  if(roll)assert.deepEqual(replayed,roll.values);
 }
 assert.deepEqual([...seen].sort(),[...PILOTS].sort());
 assert.ok(conversions>0&&interrupts>0&&additional>0&&reversals>0&&attacks>0);
 console.log({conversions,interrupts,additional,reversals,attacks,pilots:[...seen]});
});

import {frames,initialPlayback,applyFrame,displayedDamage,PIPS,PILOT_PAGES,MACHINE_PAGES} from './playback.mjs';
test('animated dice reveal left to right and final playback exactly matches simulation',()=>{
 assert.deepEqual(Object.keys(PIPS).map(n=>PIPS[n].length),[1,2,3,4,5,6]);
 assert.deepEqual([...Object.values(PILOT_PAGES),...Object.values(MACHINE_PAGES).flat()].sort((a,b)=>a-b),Array.from({length:22},(_,i)=>i+1));
 let rollCount=0,conversionCount=0;
 for(let seed=1;seed<=60;seed++){
  const m=simulate([],[],{seed});
  const before=JSON.stringify(m);
  let state=initialPlayback(m.configs),ri=0,ci=0;
  const rolls=m.events.filter(e=>e.type==='roll');
  let previousLocked=null;
  for(const f of frames(m,{visualSeed:seed+200})){
   if(f.kind==='dice'){
    f.locked.forEach((row,i)=>{if(row)row.forEach((v,j)=>{if(v&&j>0)assert.ok(row[j-1]);if(previousLocked?.[i]?.[j])assert.ok(v);});});
    const final=f.locked.every(row=>!row||row.every(Boolean));
    if(final){assert.deepEqual(f.faces,rolls[ri++].raw);rollCount++;previousLocked=null;}
    else previousLocked=f.locked;
   }
   if(f.kind==='event'&&f.event.type==='conversion'){ci++;conversionCount++;}
   state=applyFrame(state,f);
   if(f.kind==='event'&&f.event.type==='judge')assert.deepEqual(state.dice.faces,rolls[ri-1].values);
  }
  assert.equal(ri,rolls.length);assert.equal(ci,m.events.filter(e=>e.type==='conversion').length);
  assert.equal(state.winner,m.winner);
  for(const u of [...m.teams.black,...m.teams.white]){assert.equal(state.units[u.id].hp,u.hp);assert.equal(state.units[u.id].form,u.form);assert.deepEqual(state.units[u.id].lostForms,u.lostForms);assert.equal(state.units[u.id].destroyed,u.hp===0);}
  let reduced=initialPlayback(m.configs);for(const f of frames(m,{reducedMotion:true,visualSeed:999}))reduced=applyFrame(reduced,f);
  assert.deepEqual(reduced,state);
  assert.equal(JSON.stringify(m),before);
 }
 console.log({rollCount,conversionCount});
});

test('both sides roll simultaneously but settle by base SP, slot and white tie before conversions',()=>{
 const examples=[
  {black:'general',white:'knight',b:0,w:0,first:'black:0'},
  {black:'knight',white:'general',b:0,w:0,first:'white:0'},
  {black:'king',white:'king',b:0,w:2,first:'black:0'},
  {black:'king',white:'king',b:2,w:0,first:'white:0'},
  {black:'king',white:'king',b:1,w:1,first:'white:1'}
 ];
 for(const x of examples)for(const reverse of [false,true]){
  const configs={black:Array.from({length:4},()=>({machine:x.black,pilot:'arkin'})),white:Array.from({length:4},()=>({machine:x.white,pilot:'fan'}))};
  const units=['black:'+x.b,'white:'+x.w];if(reverse)units.reverse();
  const raw=units.map(id=>id.startsWith('black')?[6,6,2]:[1,1]);
  const events=[{type:'roll',units,raw,values:raw,additional:false},{type:'conversion',source:units[0],pilot:'arkin',target:units[0],indices:[0],from:raw[0][0],to:3},{type:'judge',units,winner:0}];
  const match={configs,events,winner:null,unresolved:null};
  const fs=[...frames(match)],dice=fs.filter(f=>f.kind==='dice');
  const first=units.indexOf(x.first),other=1-first;
  assert.ok(dice[0].locked.every(row=>row.every(v=>!v)));
  const firstDone=dice.findIndex(f=>f.locked[first].every(Boolean));
  const otherStarts=dice.findIndex(f=>f.locked[other].some(Boolean));
  assert.ok(firstDone>=0&&otherStarts>firstDone);
  const final=dice.at(-1);
  assert.deepEqual(final.faces,raw);assert.ok(final.locked.every(row=>row.every(Boolean)));
  assert.equal(fs[dice.length].event.type,'conversion');assert.equal(fs[dice.length+1].event.type,'judge');
 }
});

test('uncapped healing exceeds 650 and stress tests recovery-heavy teams without inventing winners',()=>{
 const make=(ps,ms)=>ps.map((pilot,i)=>({pilot,machine:ms[i],dice:[0,0,10],...(ms[i]==='knight'?{forms:[10,0,0],formDice:[[0,0,10],[0,0,10],[0,0,10]]}:{})}));
 const a=make(['emperor','jake','oath','gil'],['guard','scholar','king','knight']);
 const b=make(['jake','emperor','oath','gil'],['scholar','guard','knight','king']);
 let maxHP=0,unresolved=0,longest=0,wins={black:0,white:0};
 for(let seed=1;seed<=100;seed++){
  const m=simulate(a,b,{seed});
  longest=Math.max(longest,m.events.length);
  if(m.winner)wins[m.winner]++;else{unresolved++;assert.ok(m.unresolved);}
  for(const e of m.events)if(e.type==='heal'){assert.ok(e.amount>0);maxHP=Math.max(maxHP,e.hp);}
 }
 assert.ok(maxHP>650,'healing must actually exceed previous cap');
 console.log('uncapped recovery stress',{maxHP,unresolved,longest,wins});
});

import {BATTLE_TRACKS,shuffleTracks,createBattleBgm,readMenuMusic,MENU_DEFAULT,SHARED_BGM_KEY,MENU_HANDOFF_KEY} from './bgm.mjs';
test('Fumblez battle music uses all thirteen tracks and no adjacent repeat',()=>{
 const rng=seededRandom(17);
 assert.equal(BATTLE_TRACKS.length,13);assert.ok(BATTLE_TRACKS.some(t=>t.title==='ベビ・インスト'));
 const zaamdFiles=["../5Overdriven Riffs.mp3","../6Target Lock.mp3","../7Target Lock2.mp3","../8Commander's Gambit.mp3","../9Heavy Metal Strategy.mp3","../10Tactical Velocity.mp3","../11Doubt.mp3 （リミックス） (Remastered).mp3","../12Final Tactical Maneuver.mp3"];
 assert.deepEqual(BATTLE_TRACKS.slice(5).map(t=>t.file),zaamdFiles);
 assert.ok(!BATTLE_TRACKS.some(t=>/street flower|novel-bgm|Dawn After the War/i.test(t.title+' '+t.file)));
 let previous=null;
 for(let i=0;i<40;i++){const list=shuffleTracks(rng,previous);assert.equal(new Set(list.map(t=>t.file)).size,BATTLE_TRACKS.length);assert.notEqual(list[0].file,previous);previous=list.at(-1).file;}
 const callbacks={}, played=[];
 const audio={src:'',error:null,addEventListener(k,v){callbacks[k]=v;},play(){played.push(this.src);return Promise.resolve();},pause(){},load(){},removeAttribute(){this.src='';},getAttribute(){return this.src;}};
 const bgm=createBattleBgm(audio,()=>{},rng);
 bgm.start();for(let i=1;i<BATTLE_TRACKS.length;i++)callbacks.ended();
 assert.equal(new Set(played).size,BATTLE_TRACKS.length);callbacks.ended();assert.notEqual(played[BATTLE_TRACKS.length-1],played[BATTLE_TRACKS.length]);
 bgm.stop();callbacks.ended();assert.equal(played.length,BATTLE_TRACKS.length+1);assert.equal(audio.src,'');
});

test('menu music inherits top track and preference, resumes position and switches cleanly to battle',()=>{
 const local=new Map([['zaamd-web.rear-music.v1',JSON.stringify({file:'community-bgm/community-04.mp3',on:true})],[SHARED_BGM_KEY,'off']]);
 const session=new Map([[MENU_HANDOFF_KEY,JSON.stringify({file:'community-bgm/community-04.mp3',title:'転がる歯車',time:23})]]);
 const wrap=m=>({getItem:k=>m.get(k),removeItem:k=>m.delete(k)});
 const selected=readMenuMusic(wrap(local),wrap(session));assert.deepEqual(selected,{file:'community-bgm/community-04.mp3',title:'転がる歯車',position:23,enabled:false,mode:'repeat'});assert.equal(session.size,0);
 local.set('zaamd-web.rear-music.v1',JSON.stringify({file:'../../escape.mp3'}));assert.equal(readMenuMusic(wrap(local),wrap(session)).file,MENU_DEFAULT);
 const callbacks={},played=[];const audio={src:'',error:null,paused:true,currentTime:0,readyState:1,duration:100,addEventListener(k,v){callbacks[k]=v;},play(){played.push(this.src);this.paused=false;return Promise.resolve();},pause(){this.paused=true;},load(){},removeAttribute(){this.src='';},getAttribute(){return this.src;}};
 const bgm=createBattleBgm(audio,()=>{},seededRandom(2));bgm.setEnabled(false);bgm.startMenu(selected,selected.position);assert.equal(played.length,0);
 bgm.setEnabled(true);assert.equal(audio.src,'../community-bgm/community-04.mp3');assert.equal(audio.currentTime,23);assert.equal(audio.loop,true);assert.equal(audio.volume,.45);
 audio.currentTime=35;bgm.startMenu(selected);assert.equal(audio.currentTime,35);assert.equal(played.length,1);assert.equal(bgm.menuPosition(),35);
 bgm.stop();bgm.start();assert.equal(audio.loop,false);assert.equal(audio.volume,.45);assert.ok(BATTLE_TRACKS.some(t=>t.file===audio.src));
 bgm.stop();bgm.startMenu(selected,35);assert.equal(audio.currentTime,35);assert.equal(audio.loop,true);
});
import {frameSounds,createBattleSe} from './se.mjs';
test('sound cues fire once per settled die and match the actual combat event',()=>{
 const a={kind:'dice',locked:[[false,false],null],faces:[[4,6],null]};
 const b={kind:'dice',locked:[[true,false],null],faces:[[1,3],null]};
 const c={kind:'dice',locked:[[true,true],null],faces:[[1,6],null]};
 assert.deepEqual(frameSounds(a,null),['roll']);
 assert.deepEqual(frameSounds(b,a),['critical']);
 assert.deepEqual(frameSounds(c,b),['fumble']);
 assert.deepEqual(frameSounds(c,c),[]);
 assert.deepEqual(frameSounds({kind:'event',event:{type:'conversion',to:1}},c),['conversion-good']);
 assert.deepEqual(frameSounds({kind:'event',event:{type:'conversion',to:6}},c),['conversion-bad']);
 for(const type of ['ability','damage','heal','destroy','reversal'])assert.deepEqual(frameSounds({kind:'event',event:{type}},null),[type]);
 assert.deepEqual(frameSounds({kind:'event',event:{type:'reveal',kind:'pilot'}},null),['reveal-team']);
 assert.deepEqual(frameSounds({kind:'event',event:{type:'reveal',kind:'machine'}},null),['flip']);
 const silent=createBattleSe({Context:null});silent.unlock();silent.play('critical');silent.stop();silent.setEnabled(false);
});

test('Knight alternate form loss is permanent, resets allocation and overrides attack rights',()=>{
 assert.equal(remainingFormAllocation([]),null);
 assert.deepEqual(remainingFormAllocation([2]),[5,0,5]);
 assert.deepEqual(remainingFormAllocation([3]),[5,5,0]);
 assert.deepEqual(remainingFormAllocation([2,3]),[10,0,0]);
 const pair=[{id:'black:0'},{id:'white:0'}];
 assert.equal(forcedAttackWinner(pair,new Set()),undefined);
 assert.equal(forcedAttackWinner(pair,new Set(['black:0'])),1);
 assert.equal(forcedAttackWinner(pair,new Set(['white:0'])),0);
 assert.equal(forcedAttackWinner(pair,new Set(['black:0','white:0'])),null);
 for(const lost of [[2],[3],[2,3]]){
  const draw=cycle(remainingFormAllocation(lost),seededRandom(7));
  for(let k=0;k<10;k++){const xs=Array.from({length:10},draw);assert.deepEqual([1,2,3].map(n=>xs.filter(x=>x===n).length),remainingFormAllocation(lost));}
 }
 const team=(pilot)=>[{machine:'knight',pilot,forms:[0,5,5],formDice:[[0,0,10],[10,0,0],[0,10,0]],target:[0,1,2,3]},{machine:'king',pilot:'shield',target:[0,1,2,3]},{machine:'scholar',pilot:'sword',target:[0,1,2,3]},{machine:'guard',pilot:'gil',target:[0,1,2,3]}];
 let normal=0,ability=0,override=0,both=0,doubleLoss=0;
 for(let seed=1;seed<=300;seed++){
  const m=simulate(team('cannon'),team('ray'),{seed});
  assert.ok(m.winner,'unresolved seed '+seed);
  const forms=new Map(),lost=new Map(),broken=new Set();
  for(const side of ['black','white'])for(let slot=0;slot<4;slot++){forms.set(side+':'+slot,1);lost.set(side+':'+slot,[]);}
  for(let i=0;i<m.events.length;i++){
   const e=m.events[i];
   if(e.type==='duel')broken.clear();
   if(e.type==='form'){assert.ok(!lost.get(e.unit).includes(e.form));forms.set(e.unit,e.form);}
   if(e.type==='form-break'){
    const prior=m.events[i-1];assert.equal(prior.type,'damage');assert.equal(prior.to,e.unit);assert.equal(prior.kind,e.kind);
    assert.equal(forms.get(e.unit),e.lost);assert.ok([2,3].includes(e.lost));assert.ok(!lost.get(e.unit).includes(e.lost));
    lost.get(e.unit).push(e.lost);forms.set(e.unit,1);
    assert.deepEqual(e.lostForms,lost.get(e.unit));assert.deepEqual(e.allocation,remainingFormAllocation(e.lostForms));
    if(e.lostForms.length===2)doubleLoss++;
    if(e.kind==='ability'){ability++;broken.add(e.unit);}else normal++;
   }
   if(e.type==='reversal'&&e.reason==='form-break'){override++;assert.ok(!broken.has(e.winner));assert.equal(broken.size,1);}
   if(e.type==='form-clash'){both++;assert.equal(broken.size,2);}
   if(e.type==='attack'){assert.ok(!broken.has(e.from));if(broken.size)assert.ok(broken.has(e.to));}
  }
  for(const u of [...m.teams.black,...m.teams.white])assert.deepEqual(u.lostForms,lost.get(u.id));
 }
 assert.ok(normal>0&&ability>0&&override>0&&doubleLoss>0);
 console.log('Knight form break coverage',{normal,ability,override,both,doubleLoss});
});

import {normalizeDraft,entryRequest,entryKey,selectFumblezPair,chooseBroadcast} from './arena-entry.mjs';
test('Fumblez readiness requires explicit consent, saves independently and snapshots only online distinct owners',async()=>{
 const store=new Map(),tx={get:async k=>store.get(k),put:async(k,v)=>store.set(k,structuredClone(v))};
 const a={id:'a'},b={id:'b'},c={id:'c'},now=1000000,team=[{machine:'knight',pilot:'arts',forms:[0,10,0]}, {},{},{}];
 assert.equal((await entryRequest(tx,a,{mode:'read'},now)).body.ready,false);
 assert.equal((await entryRequest(tx,null,{mode:'enable'},now)).status,403);
 assert.equal((await entryRequest(tx,a,{mode:'enable',owner:'b'},now)).status,400);
 assert.equal((await entryRequest(tx,a,{mode:'save',team},now)).body.ready,false);
 assert.equal((await entryRequest(tx,a,{mode:'enable'},now)).body.ready,true);
 await entryRequest(tx,b,{mode:'enable'},now);await entryRequest(tx,c,{mode:'enable'},now);
 assert.equal((await entryRequest(tx,a,{mode:'read'},now+86400000)).body.ready,true);
 const entries=Object.fromEntries([a,b,c].map(p=>[p.id,store.get(entryKey(p.id))]));
 const visits={a:now,b:now,c:now-300000};
 const pair=selectFumblezPair([a,b,c,a],visits,entries,now,{seed:12});
 assert.deepEqual(new Set([pair.white.owner,pair.black.owner]),new Set(['a','b']));
 const own=pair.white.owner==='a'?pair.white:pair.black;
 assert.equal(own.team[0].machine,'knight');assert.equal(own.team[0].pilot,'arts');assert.deepEqual(own.team[0].forms,[0,10,0]);
 await entryRequest(tx,a,{mode:'save',team:[{machine:'king'},{},{},{}]},now+1);
 assert.equal(own.team[0].machine,'knight');
 assert.equal((await entryRequest(tx,a,{mode:'disable'},now+2)).body.ready,false);
 assert.equal(selectFumblezPair([a,b],visits,{a:store.get(entryKey('a')),b:entries.b},now+2),null);
 assert.throws(()=>normalizeDraft([{machine:'knight'},{machine:'knight'},{},{}]));
 assert.throws(()=>normalizeDraft([{pilot:'arts'},{pilot:'arts'},{},{}]));
 assert.throws(()=>normalizeDraft([{hp:9999},{},{},{}]));
 assert.throws(()=>normalizeDraft([{dice:[5,5,5]},{},{},{}]));
});
test('broadcast choice preserves existing matches and alternates available types',()=>{
 const base={now:900000,online:5,fumblezAvailable:true};
 assert.equal(chooseBroadcast({...base,occupied:true,zaamdAvailable:true}),null);
 assert.equal(chooseBroadcast({...base,zaamdAvailable:true}), 'ZAAMD');
 assert.equal(chooseBroadcast({...base,zaamdAvailable:true,lastKind:'ZAAMD'}),'FUMBLEZ');
 assert.equal(chooseBroadcast({...base,zaamdAvailable:true,lastKind:'FUMBLEZ'}),'ZAAMD');
 assert.equal(chooseBroadcast({...base,lastFumblezAt:600001}),null);
 assert.equal(chooseBroadcast({...base,lastFumblezAt:600000}),'FUMBLEZ');
 assert.equal(chooseBroadcast({...base,online:4}),null);
});

import {buildFumblezMatch,publicFumblezMatch,reserveFumblezMatch,openFumblezPrediction,closeFumblezPrediction,stakeFumblezPrediction,settleFumblezMatch,FUMBLEZ_MATCH_KEY,FUMBLEZ_LAST_MATCH_KEY} from './arena-match.mjs';
import {ARENA_SLOT_KEY,advanceArenaSlot} from '../arena-broadcast.mjs';
import {EXPECT_ACTIVE_KEY,captureExpectFinish,expectWallet} from '../arena-expect.mjs';
test('Fumblez broadcast prevents overlap and early results, uses common wallet and settles once',async()=>{
 const now=1000000,id='abcdef12-1234-1234-1234-abcdef123456',players=['a','b','c','d'].map(id=>({id,name:id,chips:100,expect:20}));
 const store=new Map([['players',players]]),tx={get:async k=>structuredClone(store.get(k)),put:async(k,v)=>store.set(k,structuredClone(v)),delete:async k=>store.delete(k)};
 const pair=selectFumblezPair(players.slice(0,2),{a:now,b:now},{a:{version:1,ready:true,revision:1,team:[{},{},{},{}]},b:{version:1,ready:true,revision:1,team:[{},{},{},{}]}},now,{seed:22});
 const match=buildFumblezMatch({id,pair,now,seed:19,players});assert.ok(match);assert.ok(match.finishAt>match.startsAt);
 assert.ok(match.timeline.every((e,i)=>i===0||e.at>=match.timeline[i-1].at));
 for(const t of [now,match.introAt,match.startsAt-1]){const p=publicFumblezMatch(match,t,99999);assert.equal(p.events.length,0);assert.equal(p.winner,undefined);assert.equal(p.owners,undefined);assert.equal(p.cards.white.length,4);assert.ok(p.cards.white.every(c=>Object.keys(c).length===2));}
 await tx.put(ARENA_SLOT_KEY,{kind:'CPU',id:'existing'});assert.equal((await reserveFumblezMatch(tx,{rooms:{},match,now})).reason,'occupied');await tx.delete(ARENA_SLOT_KEY);
 assert.equal((await reserveFumblezMatch(tx,{rooms:{},match,now})).started,true);
 const slot=await tx.get(ARENA_SLOT_KEY);assert.equal(slot.kind,'FUMBLEZ');assert.deepEqual(advanceArenaSlot({},now,new Set(),slot),slot);
 const ledger=await tx.get(EXPECT_ACTIVE_KEY);assert.equal(captureExpectFinish(ledger,{}, {},now),ledger);
 const viewer=players[2];assert.equal((await openFumblezPrediction(tx,viewer,id,now)).eligible,false);
 assert.equal((await openFumblezPrediction(tx,players[0],id,match.introAt)).eligible,false);
 assert.equal((await openFumblezPrediction(tx,viewer,id,match.introAt+10000)).remainingMs,20000);
 assert.equal((await stakeFumblezPrediction(tx,'players',viewer,id,{currency:'CHIP',amount:51,side:match.winner},match.introAt+10001)).error,'chip_daily_limit');
 assert.ok((await stakeFumblezPrediction(tx,'players',viewer,id,{currency:'CHIP',amount:30,side:match.winner},match.introAt+10001)).ok);
 assert.equal((await stakeFumblezPrediction(tx,'players',viewer,id,{currency:'CHIP',amount:1,side:match.winner},match.introAt+10002)).error,'closed');
 assert.equal((await openFumblezPrediction(tx,players[3],id,match.startsAt)).eligible,false);
 const early=publicFumblezMatch(match,match.startsAt);assert.equal(early.winner,undefined);assert.ok(early.events.every(e=>e.at===0));
 assert.equal((await settleFumblezMatch(tx,'players',match.finishAt-1)).settled,false);
 assert.equal((await settleFumblezMatch(tx,'players',match.finishAt)).settled,true);
 const after=await tx.get('players'),c=after.find(p=>p.id==='c');assert.equal(c.chips,100);assert.equal(c.expect,50);assert.equal(expectWallet(c,now).chipAllowance,20);
 assert.equal(after.find(p=>p.id===match.owners[match.winner]).expect,25);
 assert.equal(after.find(p=>p.id===match.owners[match.winner==='white'?'black':'white']).expect,20);
 assert.equal(await tx.get(ARENA_SLOT_KEY),null);assert.equal(await tx.get(FUMBLEZ_MATCH_KEY),undefined);
 assert.equal((await tx.get(FUMBLEZ_LAST_MATCH_KEY)).id,id);
 assert.equal((await settleFumblezMatch(tx,'players',match.finishAt+1)).settled,false);assert.deepEqual(await tx.get('players'),after);
 let cursor=0,events=[],result;do{result=publicFumblezMatch(match,match.finishAt,cursor);events.push(...result.events);cursor=result.nextCursor;}while(result.phase!=='finished');
 assert.deepEqual(events,match.timeline);assert.equal(result.winner,match.winner);
});

test('Soldier and Guard have three physical copies each; other machines and pilots remain unique',()=>{
 for(const machine of ['soldier','guard']){
  assert.equal(cardLimit('machine',machine),3);
  const draft=[{machine,pilot:'arts'},{machine,pilot:'jake'},{machine,pilot:'gil'},{machine:'knight',pilot:'bull'}];
  assert.deepEqual(completeTeam(draft,seededRandom(1)).map(x=>x.machine),[machine,machine,machine,'knight']);
  assert.deepEqual(normalizeDraft(draft),draft);
  assert.throws(()=>completeTeam(Array.from({length:4},()=>({machine})),seededRandom(1)));
  assert.throws(()=>normalizeDraft(Array.from({length:4},()=>({machine}))));
 }
 assert.throws(()=>normalizeDraft([{machine:'king'},{machine:'king'},{},{}]));
 assert.throws(()=>normalizeDraft([{pilot:'shield'},{pilot:'shield'},{},{}]));
 let triples=0,mixed=0;
 for(let seed=1;seed<=500;seed++){
  const team=completeTeam([],seededRandom(seed));
  assert.ok(validCardCounts(team.map(x=>x.machine),'machine'));
  assert.equal(new Set(team.map(x=>x.pilot)).size,4);
  const partial=completeTeam([{machine:'guard'},{machine:'guard'},{machine:'guard'}],seededRandom(seed));
  assert.notEqual(partial[3].machine,'guard');
  if(['soldier','guard'].some(m=>team.filter(x=>x.machine===m).length===3))triples++;
  if(team.filter(x=>x.machine==='soldier').length===2&&team.filter(x=>x.machine==='guard').length===2)mixed++;
 }
 assert.ok(triples>0&&mixed>0);
 const a=[{machine:'soldier',pilot:'arts'},{machine:'soldier',pilot:'jake'},{machine:'soldier',pilot:'gil'},{machine:'guard',pilot:'bull'}];
 const b=[{machine:'guard',pilot:'arts'},{machine:'guard',pilot:'jake'},{machine:'guard',pilot:'gil'},{machine:'soldier',pilot:'bull'}];
 for(let seed=1;seed<=100;seed++){
  const m=simulate(a,b,{seed});assert.ok(m.winner);
  for(const side of ['black','white'])assert.equal(new Set(m.teams[side].map(u=>u.id)).size,4);
  let state=initialPlayback(m.configs);for(const f of frames(m,{reducedMotion:true}))state=applyFrame(state,f);
  for(const u of [...m.teams.black,...m.teams.white])assert.equal(state.units[u.id].hp,u.hp);
 }
 console.log('Copy limit coverage: 500 random teams, 500 partial teams, 100 duplicate-machine battles',{triples,mixed});
});

import {tryScheduleFumblez,noteZaamdBroadcast} from './arena-scheduler.mjs';
test('Fumblez scheduler needs online ready owners, obeys protection and never overlaps a broadcast',async()=>{
 const now=1000000,players=['a','b','c','d','e'].map(id=>({id,name:id,lastActive:now,chips:100,expect:0})),visits=Object.fromEntries(players.map(p=>[p.id,{at:now,status:'waiting'}]));
 const store=new Map([['players',players]]),tx={get:async k=>structuredClone(store.get(k)),put:async(k,v)=>store.set(k,structuredClone(v)),delete:async k=>store.delete(k)};
 for(const p of players.slice(0,2))await entryRequest(tx,p,{mode:'enable'},now);
 const args={rooms:{},players,visits,now,id:'abcdef12-1234-1234-1234-abcdef123456',seed:123,pressureCap:6};
 assert.equal((await tryScheduleFumblez(tx,{...args,pressureCap:5})).reason,'pressure');
 assert.equal((await tryScheduleFumblez(tx,{...args,players:players.slice(0,4)})).reason,'online_minimum');
 assert.equal((await tryScheduleFumblez(tx,{...args,zaamdAvailable:true})).reason,'zaamd_priority');
 await noteZaamdBroadcast(tx);
 const r=await tryScheduleFumblez(tx,{...args,zaamdAvailable:true});assert.ok(r.started);
 assert.deepEqual(new Set(Object.values(r.match.owners)),new Set(['a','b']));
 assert.equal((await tryScheduleFumblez(tx,args)).reason,'occupied');
 assert.equal((await settleFumblezMatch(tx,'players',r.match.finishAt)).settled,true);
 const t=r.match.finishAt+1000,nextPlayers=players.map(p=>({...p,lastActive:t})),nextVisits=Object.fromEntries(players.map(p=>[p.id,{at:t,status:'waiting'}]));
 assert.equal((await tryScheduleFumblez(tx,{...args,now:t,players:nextPlayers,visits:nextVisits})).reason,'cooldown');
 const later=t+300000,lp=players.map(p=>({...p,lastActive:later})),lv=Object.fromEntries(players.map(p=>[p.id,{at:later,status:'waiting'}]));
 await entryRequest(tx,players[1],{mode:'disable'},later);
 assert.equal((await tryScheduleFumblez(tx,{...args,now:later,players:lp,visits:lv})).reason,'no_pair');
});

import {openingFrames,INTRO_DURATION_MS} from './playback.mjs';
test('shared opening reveals white then black and matches server clock',()=>{
 const f=[...openingFrames()];
 assert.equal(f.reduce((n,x)=>n+x.duration,0),INTRO_DURATION_MS);
 assert.deepEqual(f.map(x=>x.keys.length),[1,1,1,1,4,1,1,1,1,4,0]);
 assert.deepEqual(f.flatMap(x=>x.keys),['white:0:machine','white:1:machine','white:2:machine','white:3:machine',...Array.from({length:4},(_,i)=>'white:'+i+':pilot'),'black:0:machine','black:1:machine','black:2:machine','black:3:machine',...Array.from({length:4},(_,i)=>'black:'+i+':pilot')]);
 assert.ok([...openingFrames({reducedMotion:true})].every(x=>x.duration===0));
});

import {fumblezNiceInfo,sendFumblezNice} from './arena-nice.mjs';
import {NICE_KEY} from '../arena-nice.mjs';
test('Fumblez NICE shares two reactions and global five second cooldown; public event is private-ID free',async()=>{
 const now=1000000,match={id:'match-f',startsAt:now,finishAt:now+30000},a={id:'private-a',name:'A'},b={id:'private-b',name:'B'};
 const store=new Map(),tx={get:async k=>structuredClone(store.get(k)),put:async(k,v)=>store.set(k,structuredClone(v))};
 assert.equal((await sendFumblezNice(tx,match,a,now-1,'r1')).ok,false);
 const first=await sendFumblezNice(tx,match,a,now,'r1');assert.equal(first.ok,true);assert.equal(first.remaining,1);assert.equal(first.cooldownMs,5000);
 assert.doesNotMatch(JSON.stringify(first),/private-a|r1/);
 assert.equal((await sendFumblezNice(tx,match,b,now+4999,'r2')).ok,false);
 const second=await sendFumblezNice(tx,match,a,now+5000,'r3');assert.equal(second.remaining,0);
 assert.equal((await sendFumblezNice(tx,match,a,now+10000,'r4')).ok,false);
 const third=await sendFumblezNice(tx,match,b,now+10000,'r5');assert.equal(third.ok,true);assert.equal(third.remaining,1);assert.deepEqual(third.events.map(e=>e.seq),[1,2,3]);
 assert.equal(fumblezNiceInfo(await tx.get(NICE_KEY),match,b,now+10000).remaining,1);
 assert.equal((await sendFumblezNice(tx,match,b,match.finishAt,'r6')).ok,false);
 assert.equal(fumblezNiceInfo(await tx.get(NICE_KEY),{...match,id:'next'},b,now+10000).remaining,2);
});

import {tryScheduleArenaCpu,CPU_SCHEDULE_KEY} from '../arena-cpu-scheduler.mjs';
test('Fumblez explicit skip and repeated intro irreversibly close prediction without spending points',async()=>{
 const now=1000000,id='abcdef12-1234-1234-1234-abcdef123456',players=['a','b','c','d'].map(id=>({id,name:id,chips:100,expect:20}));
 const store=new Map([['players',players]]),tx={get:async k=>structuredClone(store.get(k)),put:async(k,v)=>store.set(k,structuredClone(v)),delete:async k=>store.delete(k)};
 const pair={black:{owner:'a',team:[{},{},{},{}]},white:{owner:'b',team:[{},{},{},{}]}};
 const match=buildFumblezMatch({id,pair,now,seed:19,players});assert.ok(match);
 assert.equal((await reserveFumblezMatch(tx,{rooms:{},match,now})).started,true);
 const c=players[2],d=players[3],t=match.introAt;
 assert.equal((await openFumblezPrediction(tx,c,id,t)).eligible,true);
 assert.equal(await closeFumblezPrediction(tx,c,id),true);
 assert.equal((await openFumblezPrediction(tx,c,id,t+1)).eligible,false);
 assert.equal((await stakeFumblezPrediction(tx,'players',c,id,{currency:'CHIP',amount:1,side:'white'},t+2)).error,'closed');
 assert.equal((await openFumblezPrediction(tx,d,id,t)).eligible,true);
 assert.equal((await openFumblezPrediction(tx,d,id,t+1)).eligible,false);
 assert.equal((await stakeFumblezPrediction(tx,'players',d,id,{currency:'EXPECT',amount:1,side:'black'},t+2)).error,'closed');
 assert.deepEqual(await tx.get('players'),players);
});
test('Zaamd GAMER availability probe never mutates reservation, cooldown or wallet',async()=>{
 const now=1000000,players=['a','b','c','d','e'].map(id=>({id,name:id,lastActive:now,chips:100,expect:20}));
 const visits=Object.fromEntries(players.map(p=>[p.id,{at:now,status:'waiting'}]));
 const store=new Map([['players',players]]),tx={get:async k=>structuredClone(store.get(k)),put:async(k,v)=>store.set(k,structuredClone(v)),delete:async k=>store.delete(k)};
 const args={rooms:{},players,visits,now,pressureCap:6,probe:true};
 assert.equal((await tryScheduleArenaCpu(tx,args)).reason,'no_pair');
 assert.equal(await tx.get(CPU_SCHEDULE_KEY),undefined);
 assert.equal(await tx.get(ARENA_SLOT_KEY),undefined);
 assert.deepEqual(await tx.get('players'),players);
 await tx.put(CPU_SCHEDULE_KEY,{nextCheckAt:now+1});
 assert.equal((await tryScheduleArenaCpu(tx,args)).reason,'cooldown');
 assert.deepEqual(await tx.get(CPU_SCHEDULE_KEY),{nextCheckAt:now+1});
});

import {catalog,RULE_SECTIONS,PILOT_EFFECTS} from './reference.mjs';
test('public card reference matches engine machine stats, forms and copy limits',()=>{
 const cards=catalog();assert.equal(cards.length,22);assert.deepEqual(cards.map(c=>c.page),Array.from({length:22},(_,i)=>i+1));
 assert.equal(cards.filter(c=>c.kind==='pilot').length,12);
 assert.equal(cards.filter(c=>c.kind==='machine').length,10);
 for(const c of cards){
  if(c.kind==='pilot'){assert.equal(c.effect,PILOT_EFFECTS[c.id]);assert.equal(c.limit,1);continue;}
  const m=MACHINES[c.id];assert.deepEqual([c.hp,c.df,c.sp],[m.hp,m.df,m.sp]);
  assert.equal(c.limit,cardLimit('machine',c.id));
  assert.deepEqual(c.attack,c.id==='knight'?KNIGHT_ATTACK[c.page-13]:m.attack);
 }
 const rules=JSON.stringify(RULE_SECTIONS);for(const term of ['各3機まで','FORM BREAK','30秒間','1日50','初期HPを超えて','3個＞2個＞1個＞3個'])assert.ok(rules.includes(term),term);
});

import {EXPECT_PENDING_KEY,expectLedgerKey,retryExpectPending} from '../arena-expect.mjs';
test('Fumblez settlement failure preserves debt and releases shared slot only with durable index',async()=>{
 const now=1000000,id='abcdef12-1234-1234-1234-abcdef123456',players=['a','b','c'].map(id=>({id,name:id,chips:100,expect:20}));
 const store=new Map([['players',players]]),tx={get:async k=>structuredClone(store.get(k)),put:async(k,v)=>store.set(k,structuredClone(v)),delete:async k=>store.delete(k)};
 const pair={black:{owner:'a',team:[{},{},{},{}]},white:{owner:'b',team:[{},{},{},{}]}};
 const match=buildFumblezMatch({id,pair,now,seed:19,players});assert.ok(match);
 assert.equal((await reserveFumblezMatch(tx,{rooms:{},match,now})).started,true);
 assert.equal((await openFumblezPrediction(tx,players[2],id,match.introAt)).eligible,true);
 assert.equal((await stakeFumblezPrediction(tx,'players',players[2],id,{currency:'CHIP',amount:5,side:match.winner},match.introAt+1)).ok,true);
 const stored=await tx.get('players');const c=stored.find(p=>p.id==='c');c.expect=Number.MAX_SAFE_INTEGER;await tx.put('players',stored);
 const pending=await settleFumblezMatch(tx,'players',match.finishAt);
 assert.deepEqual(pending,{settled:false,deferred:true,reason:'balance_limit'});
 assert.equal(await tx.get(ARENA_SLOT_KEY),null);assert.equal(await tx.get(FUMBLEZ_MATCH_KEY),undefined);
 assert.deepEqual(await tx.get(EXPECT_PENDING_KEY),[id]);assert.equal((await tx.get(expectLedgerKey(id))).finish.winner,match.winner);
 assert.equal((await tx.get('players')).find(p=>p.id==='c').chips,95);
 const repaired=await tx.get('players');repaired.find(p=>p.id==='c').expect=20;
 const after=await retryExpectPending(tx,repaired,id,match.finishAt+60000);
 assert.equal(after.find(p=>p.id==='c').chips,100);assert.equal(after.find(p=>p.id==='c').expect,25);
 assert.deepEqual(await tx.get(EXPECT_PENDING_KEY),[]);
 assert.deepEqual(await retryExpectPending(tx,after,id,match.finishAt+120000),after);
});

import {admitFumblezViewer,FUMBLEZ_VIEW_KEY} from './arena-view-budget.mjs';
test('Fumblez spectator capacity and lease renewal do not write on every poll',async()=>{
 const now=1000000,store=new Map();let writes=0;
 const tx={get:async k=>structuredClone(store.get(k)),put:async(k,v)=>{writes++;store.set(k,structuredClone(v));}};
 const view=(actor,t=now,cap=3,id='match')=>admitFumblezViewer(tx,{id,actor,now:t,cap});
 for(const a of ['a','b','c'])assert.equal((await view(a)).ok,true);
 assert.equal(writes,3);assert.equal((await view('d')).error,'watch_capacity');
 assert.equal((await view('a',now+8000)).ok,true);assert.equal(writes,3);
 assert.equal((await view('a',now+24000)).ok,true);assert.equal(writes,4);
 assert.equal((await view('a',now+24001,0)).error,'arena_protection');
 assert.equal((await view('d',now+40001)).ok,true);
 assert.equal((await view('a',now+40002,3,'next')).ok,true);
 assert.equal((await tx.get(FUMBLEZ_VIEW_KEY)).filter(v=>v.actor==='a').length,1);
});

test('cinematic opening, duel, impact and result are paced without changing combat',async()=>{
 const {PRESENTATION_VERSION,ARENA_PRESENTATION_VERSION,introDuration,arenaFrameDelay,FIXED_EFFECT_MS}=await import('./playback.mjs');
 assert.equal(PRESENTATION_VERSION,2);
 const duration=xs=>xs.reduce((n,x)=>n+x.duration,0);
 const opening=[...openingFrames({version:2})];
 assert.equal(duration(opening),introDuration(2));assert.equal(introDuration(2),9100);
 assert.equal(opening[3].duration-opening[2].duration,500);assert.equal(opening[8].duration-opening[7].duration,500);
 const m=simulate([{}, {}, {}, {}],[{}, {}, {}, {}],{seed:42});
 const a=[...frames(m,{version:1})],b=[...frames(m,{version:2})];
 assert.deepEqual(b.filter(f=>f.kind==='event').map(f=>f.event),a.filter(f=>f.kind==='event').map(f=>f.event));
 const settled=xs=>xs.filter(f=>f.kind==='dice'&&f.locked.every(row=>!row||row.every(Boolean))).map(f=>f.faces);
 assert.deepEqual(settled(a),settled(b));
 assert.ok(duration(b)>duration(a)*4);
 let state=initialPlayback(m.configs);
 for(const [i,f] of b.entries()){
  if(f.kind==='impact'){const hp=state.units[f.event.to].hp;assert.equal(b[i+1].event,f.event);assert.equal(frameSounds(f,null)[0],'damage');state=applyFrame(state,f);assert.equal(state.units[f.event.to].hp,hp);assert.equal(f.duration,500);continue;}
  state=applyFrame(state,f);
  if(f.kind==='event'&&f.event.type==='damage'){assert.equal(state.units[f.event.to].hp,f.event.hp);assert.deepEqual(frameSounds(f,null),[]);}
 }
 for(const u of [...m.teams.black,...m.teams.white])assert.equal(state.units[u.id].hp,u.hp);
 assert.equal(state.winner,m.winner);
 assert.ok([...frames(m,{version:2,reducedMotion:true})].every(f=>f.duration===0));
 assert.deepEqual(frameSounds({kind:'event',event:{type:'attack'}},null),['attack']);
 const pair={white:{owner:'white',team:m.configs.white},black:{owner:'black',team:m.configs.black}};
 const stored=buildFumblezMatch({id:'00000000-0000-4000-8000-000000000001',pair,seed:42,now:1000000,players:[]});
 assert.equal(stored.presentationVersion,ARENA_PRESENTATION_VERSION);assert.equal(ARENA_PRESENTATION_VERSION,3);assert.equal(stored.introAt-stored.startedAt,4550);assert.equal(stored.playbackSpeed,2);
 assert.equal(stored.startsAt-stored.introAt,30000);
 assert.equal(publicFumblezMatch(stored,stored.startedAt).presentationVersion,3);
 assert.equal(stored.timeline.length,simulate(pair.black.team,pair.white.team,{seed:42}).events.length);
 const expected=[...frames(simulate(pair.black.team,pair.white.team,{seed:42}),{version:3})];
 assert.deepEqual(expected,[...frames(simulate(pair.black.team,pair.white.team,{seed:42}),{version:2})]); // same frames, only arena clock changes
 assert.equal(stored.finishAt-stored.startsAt,expected.reduce((n,f)=>n+arenaFrameDelay(f,2,3),0)+900);
 for(const [type,ms] of Object.entries(FIXED_EFFECT_MS)){
  const f={kind:'event',event:{type},duration:1200};
  for(const speed of [1,2,4]){assert.equal(arenaFrameDelay(f,speed,3),ms);assert.equal(arenaFrameDelay(f,speed,2),1200/speed);assert.equal(arenaFrameDelay(f,speed,1),1200/speed);}
  assert.equal(arenaFrameDelay({...f,duration:0},2,3),0);
 }
 let elapsed=0,index=0;
 for(const f of expected){if(f.kind==='finish')break;if(f.kind==='event'||f.kind==='impact'||f.kind==='dice')assert.ok(stored.timeline[index].at<=elapsed);if(f.kind==='event'||f.kind==='dice'&&f.locked.every(row=>!row||row.every(Boolean)))index++;elapsed+=arenaFrameDelay(f,2,3);}
 assert.equal(index,stored.timeline.length);
 assert.equal(publicFumblezMatch(stored,stored.startedAt).playbackSpeed,2);
 const old={...stored};delete old.presentationVersion;delete old.playbackSpeed;
 assert.equal(publicFumblezMatch(old,old.startedAt).presentationVersion,1);assert.equal(publicFumblezMatch(old,old.startedAt).playbackSpeed,1);
});
test('SE unlock resumes context and audible toggle schedules an oscillator',async()=>{
 let gain=0,starts=0,resumes=0;
 const param={setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}};
 class FakeAudio{
  constructor(){this.state='suspended';this.currentTime=0;this.destination={};}
  createGain(){const p={...param};Object.defineProperty(p,'value',{set(v){gain=v;}});return {gain:p,connect(){},disconnect(){}};}
  createOscillator(){return {frequency:param,connect(){},disconnect(){},start(){starts++;},stop(){}};}
  async resume(){resumes++;this.state='running';}
 }
 const se=createBattleSe({Context:FakeAudio});se.unlock('settle');await Promise.resolve();
 assert.equal(resumes,1);assert.equal(gain,.95);assert.ok(starts>=2);
 const before=starts;se.setEnabled(false);se.play('attack');assert.equal(starts,before);
 se.setEnabled(true);se.unlock('settle');assert.ok(starts>before);
});

test('visual attack roles follow the duel, judgment and actual reversal without changing HP',()=>{
 const m=simulate([],[],{seed:42}), initial=initialPlayback(m.configs);
 const units=['white:0','black:0'];
 let state=applyFrame(initial,{kind:'event',event:{type:'duel',attacker:units[0],defender:units[1]}});
 assert.deepEqual(state.attackPair,units);
 state=applyFrame(state,{kind:'event',event:{type:'judge',units,winner:1}});
 assert.deepEqual(state.attackPair,[units[1],units[0]]);
 state=applyFrame(state,{kind:'dice',units,additional:true,faces:[null,[2]],locked:[null,[true]]});
 assert.deepEqual(state.attackPair,[units[1],units[0]]);
 state=applyFrame(state,{kind:'event',event:{type:'reversal',winner:units[0]}});
 assert.deepEqual(state.attackPair,units);
 assert.deepEqual(state.units,initial.units);
});

test('only one side rolls, waiting dice reveal no faces, every die settles with one impact cue and original timing',()=>{
 const m=simulate([],[],{seed:42});
 for(const version of [1,2]){
  let prev=null,roll=0,elapsed=0;
  const events=m.events.filter(e=>e.type==='roll');
  for(const f of frames(m,{version})){
   if(f.kind!=='dice'){prev=null;continue;}
   const e=events[roll];
   elapsed+=f.duration;
   const moving=f.faces.map((row,i)=>row?.some((n,j)=>n!==null&&!f.locked[i][j])?i:null).filter(i=>i!==null);
   assert.ok(moving.length<=1);
   if(moving.length)assert.equal(f.active,moving[0]);
   for(let i=0;i<f.faces.length;i++)f.faces[i]?.forEach((n,j)=>{if(f.locked[i][j])assert.equal(n,e.raw[i][j]);else if(i!==f.active)assert.equal(n,null);});
   const fresh=f.locked.flatMap((row,i)=>row?.map((locked,j)=>locked&&!prev?.locked[i]?.[j]?f.faces[i][j]:null).filter(n=>n!==null)??[]);
   assert.deepEqual(frameSounds(f,prev).filter(c=>['settle','critical','fumble'].includes(c)),fresh.map(n=>n===1?'critical':n===6?'fumble':'settle'));
   const done=f.locked.every(row=>!row||row.every(Boolean));
   if(done){
    const rows=e.raw.filter(Boolean),count=rows.reduce((n,r)=>n+r.length,0);
    assert.equal(elapsed,(version===2?1100:100)+rows.length*(version===2?700:200)+(count-rows.length)*(version===2?750:150)+(version===2?1500:250));
    assert.deepEqual(f.faces,e.raw);roll++;elapsed=0;prev=null;
   }else prev=f;
  }
  assert.equal(roll,events.length);
 }
});

test('winning result adds no sound after the final destruction',()=>{
 assert.deepEqual(frameSounds({kind:'finish',winner:'white'},null),[]);
 assert.deepEqual(frameSounds({kind:'finish',winner:'black'},null),[]);
 assert.deepEqual(frameSounds({kind:'event',event:{type:'destroy'}},null),['destroy']);
});

test('displayed attack power tracks settled ones, conversions, Arts and extra rolls exactly before actual attack',()=>{
 let attacks=0,extra=0,converted=0,arts=0;
 for(let seed=1;seed<=25;seed++){
  const m=simulate([],[],{seed});let state=initialPlayback(m.configs);
  for(const f of frames(m,{version:2})){
   const e=f.event;
   if(f.kind==='event'&&e.type==='attack'){
    const v=state.combatStats[e.from];
    assert.equal(v.base,e.base,'base seed '+seed);
    assert.equal(v.bonus,e.critical,'critical seed '+seed);
    attacks++;
   }
   state=applyFrame(state,f);
   if(f.kind==='event'&&e.type==='attack')assert.equal(state.combatStats[e.from].atk-e.df,e.amount);
   if(f.kind==='dice'){
    for(let i=0;i<f.units.length;i++){
     if(!f.faces[i])continue;
     const v=state.combatStats[f.units[i]];
     assert.equal(v.bonus,v.carry+50*f.faces[i].filter((n,j)=>n===1&&f.locked[i][j]).length);
    }
    if(f.additional)extra++;
   }
   if(f.kind==='event'&&e.type==='conversion')converted++;
   if(f.kind==='event'&&e.type==='ability'&&e.pilot==='arts')arts++;
  }
 }
 assert.ok(attacks>0&&extra>0&&converted>0&&arts>0);
});

test('full hit damage remains visible even when remaining HP is lower',()=>{
 for(const version of [1,2]){
  let overkill=0;
  for(let seed=1;seed<=15;seed++){
   const m=simulate([],[],{seed});let state=initialPlayback(m.configs),last=null;
   for(const f of frames(m,{version,reducedMotion:true})){
    const e=f.event;
    if(e?.type==='attack')last=e;
    if(e?.type==='damage'){
     const hp=state.units[e.to].hp,full=e.kind==='normal'?last.amount:50;
     assert.equal(displayedDamage(state,e),full);
     assert.equal(e.amount,Math.min(hp,full));
     if(full>hp)overkill++;
    }
    state=applyFrame(state,f);
    if(e?.type==='damage')assert.equal(state.units[e.to].hp,e.hp);
   }
  }
  assert.ok(overkill>0);
 }
});

test('v23 tactical CPU commits a legal speed-aware plan before combat, with old v22 intact',async()=>{
 const {completeTeam,enhanceCpuTeam,cpuSpeedRating,machineStats,normalizeCustomization,seededRandom,simulate}=await import('./engine.mjs');
 let ones=0,twos=0,threes=0,slow=0;
 for(let seed=1;seed<=240;seed++){
  const configs=completeTeam([],seededRandom(seed),{rulesVersion:23});
  const cpu=enhanceCpuTeam(configs,[],seededRandom(seed^1234),{rulesVersion:23});
  assert.deepEqual(cpu,enhanceCpuTeam(configs,[],seededRandom(seed^1234),{rulesVersion:23}));
  for(const [i,u] of cpu.entries()){
   assert.deepEqual(normalizeCustomization(u.machine,u.customization,23),u.customization??null);
   const near=cpu.slice(Math.max(0,i-1),i+2),sp=near.reduce((n,x)=>n+(x.pilot==='leader'?2:x.pilot==='mite'?1:0),0),df=near.some(x=>x.pilot==='gil')?50:0,rating=cpuSpeedRating(u,sp,df);
   const plans=u.machine==='knight'?u.formDice:[u.dice];
   for(const [j,d] of plans.entries()){
    assert.equal(d.reduce((a,b)=>a+b),10);
    if(d[0]){assert.ok(rating>=11);assert.ok(machineStats(u,j+1).attack[0]>=250);if(u.machine==='knight')assert.equal(j,1);}
    if(rating<11){slow++;assert.equal(d[0],0);}
    ones+=d[0];twos+=d[1];threes+=d[2];
   }
  }
 }
 assert.ok(ones>0&&twos>0&&threes>0&&slow>0);
 const manual=[{machine:'guard',pilot:'bull',dice:[10,0,0],customization:null,patch:null}];
 const game=simulate(manual,[],{seed:100,rulesVersion:23,blackAutoCustomize:true,blackManualSetup:true});
 assert.deepEqual(game.configs.black[0].dice,[10,0,0]);
 const old=simulate([],[],{seed:42,rulesVersion:22,blackAutoCustomize:true});
 assert.deepEqual(old,simulate([],[],{seed:42,rulesVersion:22,blackAutoCustomize:true}));
});

test('v23 tactical CPU beats the v22 generator in a mirrored seeded benchmark',async()=>{
 const {completeTeam,enhanceCpuTeam,seededRandom,simulate}=await import('./engine.mjs');
 let wins=0,losses=0,draws=0;
 const options={rulesVersion:23,blackAllowCustomization:true,whiteAllowCustomization:true,blackAllowPatches:true,whiteAllowPatches:true};
 for(let i=1;i<=160;i++){
  const config=completeTeam([],seededRandom(i^0x12768),{rulesVersion:23});
  const old=enhanceCpuTeam(config,[],seededRandom(i^0x3168),{rulesVersion:22});
  const next=enhanceCpuTeam(config,[],seededRandom(i^0x3168),{rulesVersion:23});
  for(const flip of [false,true]){
   const result=simulate(flip?old:next,flip?next:old,{...options,seed:i^0x8511});
   if(!result.winner)draws++;else if(result.winner===(flip?'white':'black'))wins++;else losses++;
  }
 }
 console.log('TACTICAL_CPU_BENCHMARK',JSON.stringify({wins,losses,draws,matches:wins+losses+draws}));
 assert.ok(wins>losses,'new CPU must beat old CPU in the mirrored benchmark');
});

test('v24 royal triples only; old rule limits and other card limits unchanged',async()=>{
 const {cardLimit,validCardCounts,completeTeam,seededRandom,ALL_MACHINES}=await import('./engine.mjs');
 const {normalizeDraft}=await import('./arena-entry.mjs');
 const {catalog,ruleSections}=await import('./reference.mjs');
 for(const id of ['knight','king','emperor']){
  assert.equal(cardLimit('machine',id,23),2);assert.equal(cardLimit('machine',id,24),3);
  const team=[{machine:id},{machine:id},{machine:id},{machine:'soldier'}];
  assert.equal(validCardCounts(team.map(x=>x.machine),'machine',24),true);
  assert.throws(()=>normalizeDraft(team,{rulesVersion:23}),/duplicate_machine/);
  assert.equal(normalizeDraft(team,{rulesVersion:24}).length,4);
  assert.equal(completeTeam(team,seededRandom(42),{rulesVersion:24}).filter(x=>x.machine===id).length,3);
  assert.equal(validCardCounts(Array(4).fill(id),'machine',24),false);
  assert.equal(catalog({rulesVersion:24}).find(x=>x.kind==='machine'&&x.id===id).limit,3);
 }
 for(const id of Object.keys(ALL_MACHINES).filter(x=>!['knight','king','emperor'].includes(x)))assert.equal(cardLimit('machine',id,24),cardLimit('machine',id,23));
 assert.equal(validCardCounts(['bull','bull'],'pilot',24),false);
 assert.match(JSON.stringify(ruleSections(24)),/騎・王・帝はそれぞれ3機まで/);
 for(let seed=1;seed<=100;seed++){const t=completeTeam([],seededRandom(seed),{rulesVersion:24});assert.ok(validCardCounts(t.map(x=>x.machine),'machine',24));}
});

test('v25 all machines can spend full HP budget; DF300 and old v24 caps',async()=>{
 const {ALL_MACHINES,attackFloors,normalizeCustomization,customizationBudget,migrateStoredTeam,patchDescription,enhanceCpuTeam,completeTeam,seededRandom,machineStats,simulate}=await import('./engine.mjs');
 const {normalizeDraft}=await import('./arena-entry.mjs');
 const {ruleSections}=await import('./reference.mjs');
 for(const [machine,m] of Object.entries(ALL_MACHINES)){
  const attack=attackFloors(machine).map(n=>-n),budget=-attack.reduce((a,b)=>a+b,0);
  for(const df of [0,300-m.df]){
   const c={attack,hp:budget-df,sp:0,df};
   assert.equal(customizationBudget(c,25),0);
   assert.deepEqual(normalizeCustomization(machine,c,25),c);
   assert.deepEqual(migrateStoredTeam([{machine,customization:c}],25)[0].customization,c);
   assert.deepEqual(normalizeDraft([{machine,customization:c},{},{},{}],{rulesVersion:25})[0].customization,c);
   assert.throws(()=>normalizeCustomization(machine,{...c,hp:c.hp+50},25),/invalid_customization_budget/);
   if(df>0)assert.throws(()=>normalizeCustomization(machine,{...c,df:df+50,hp:c.hp-50},25),/invalid_customization/);
   if(c.hp>750||m.df+df>250)assert.throws(()=>normalizeCustomization(machine,c,24),/invalid_customization/);
  }
 }
 const scholar={attack:[-250,-300,-350],hp:800,sp:0,df:100};
 assert.equal(machineStats({machine:'scholar',customization:normalizeCustomization('scholar',scholar,25)}).hp,1400);
 assert.throws(()=>normalizeCustomization('scholar',scholar,24),/invalid_customization/);
 assert.match(patchDescription('avenger',25),/機体DF300/);
 assert.match(patchDescription('avenger',24),/機体DF250/);
 assert.match(JSON.stringify(ruleSections(25)),/DF300まで/);
 for(let seed=1;seed<=100;seed++){
  const config=completeTeam([],seededRandom(seed),{rulesVersion:25});
  for(const u of enhanceCpuTeam(config,[],seededRandom(seed^1234),{rulesVersion:25}))assert.deepEqual(normalizeCustomization(u.machine,u.customization,25),u.customization??null);
 }
 const result=simulate([{machine:'scholar',customization:{attack:[-250,-300,-350],hp:750,sp:0,df:150}}],[],{seed:42,rulesVersion:25,blackAllowCustomization:true});
 assert.equal(machineStats(result.configs.black[0]).df,300);
});


test('v26 FUMBLE grows per final six and persists in battle and replay; v25 remains unchanged',async()=>{
 const {simulate}=await import('./engine.mjs');const {initialPlayback,applyFrame,frames}=await import('./playback.mjs');let gains=0,multiple=0,extra=0,attacks=0;
 for(let seed=1;seed<=80;seed++){
  const match=simulate([],[],{seed,rulesVersion:26,maxRounds:60});let pending=null;const total={};
  for(const e of match.events){if(e.type==='roll'){pending=e.discarded?null:e;}
   if(e.type==='fumble-gain'){const index=pending.units.indexOf(e.unit);assert.equal(e.gain,50*pending.values[index].filter(n=>n===6).length);total[e.unit]=(total[e.unit]??0)+e.gain;assert.equal(e.fumble,total[e.unit]);gains++;if(e.gain>50)multiple++;if(e.additional)extra++;}
   if(e.type==='attack'){assert.equal(e.fumble,total[e.from]??0);assert.equal(e.amount,Math.max(0,e.base+e.critical+(e.bull?50:0)+(e.added??0)+(e.patchAttack??0)+(e.rage??0)+e.fumble-e.df));attacks++;}}
  let state=initialPlayback(match.configs,26);for(const f of frames(match,{reducedMotion:true}))state=applyFrame(state,f);for(const [id,n] of Object.entries(total))assert.equal(state.units[id].fumble,n);
  assert.ok(!simulate([],[],{seed,rulesVersion:25,maxRounds:60}).events.some(e=>e.type==='fumble-gain'));
 }assert.ok(gains>0&&multiple>0&&extra>0&&attacks>0);
});


test('new v26 Arena uses screen 2x speed with unchanged prediction and legacy clocks',async()=>{
 const {arenaFrameDelay,HP_READOUT_MS,introDuration}=await import('./playback.mjs');
 const id='00000000-0000-4000-8000-000000000001',now=1000000;
 const seed=42,m=simulate([],[],{seed,rulesVersion:26});
 const pair={white:{owner:'white',team:m.configs.white},black:{owner:'black',team:m.configs.black}};
 const stored=buildFumblezMatch({id,pair,seed,now,players:[],rulesVersion:26});assert.ok(stored);assert.equal(stored.presentationVersion,5);assert.equal(stored.playbackSpeed,8);
 assert.equal(stored.introAt-now,Math.ceil(introDuration(5)/8));assert.equal(stored.startsAt-stored.introAt,30000);assert.ok([stored.introAt,stored.startsAt,stored.finishAt].every(Number.isSafeInteger));
 const view=publicFumblezMatch(stored,stored.startedAt);assert.equal(view.playbackSpeed,8);assert.equal(view.events.length,0);assert.equal(view.winner,undefined);
 const battle=simulate(pair.black.team,pair.white.team,{seed,rulesVersion:26,blackAllowCustomization:true,whiteAllowCustomization:true,blackAllowPatches:true,whiteAllowPatches:true});
 const v5=[...frames(battle,{version:5})],v4=[...frames(battle,{version:4})];assert.deepEqual(v5,v4);
 assert.deepEqual(stored.timeline.map(x=>x.event),battle.events);
 const ms=(fs,s,v)=>fs.reduce((n,x)=>n+arenaFrameDelay(x,s,v),0);
 assert.equal(stored.finishAt-stored.startsAt,Math.ceil(ms(v5,8,5)+225));assert.ok(ms(v5,8,5)<ms(v4,2,4));
 assert.equal(arenaFrameDelay({kind:'event',duration:1800,event:{type:'destroy'}},8,5),800);
 assert.equal(arenaFrameDelay({kind:'event',duration:1300,event:{type:'heal'}},8,5),162.5);assert.equal(HP_READOUT_MS,800);
 assert.equal(arenaFrameDelay({kind:'event',duration:1200,event:{type:'patch'}},8,5),1050);
 assert.equal(arenaFrameDelay({kind:'event',duration:1800,event:{type:'destroy'}},2,4),900);
 const old={...stored,presentationVersion:4,playbackSpeed:2};assert.equal(publicFumblezMatch(old,now).playbackSpeed,2);
});
