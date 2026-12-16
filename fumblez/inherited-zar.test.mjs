import test from 'node:test';
import assert from 'node:assert/strict';
import {simulate,restoredZarPatches,patchDescription,machineStats,normalizeKnightPriority,knightCombatForm,additionalHitDice} from './engine.mjs';
import {initialPlayback,applyFrame,displayedSpeed} from './playback.mjs';
import {specialGuideLesson, ruleSections,patchSummary} from './reference.mjs';
import {normalizeDraft} from './arena-entry.mjs';
const mk=(patches)=>['general','king','emperor','guard'].map((machine,i)=>({machine,pilot:['fan','arkin','emperor','bull'][i],patch:patches[i],...(patches[i]==='zar'?{zarTarget:(i+1)%4}:{}),dice:[0,0,10]}));
test('v19 transfer: recipient patch only; rules and four ZAR legal',()=>{
 assert.deepEqual(restoredZarPatches({patch:'booster'}),['booster']);
 assert.deepEqual(restoredZarPatches({patch:'zar'}),[]);
 assert.deepEqual(restoredZarPatches({}),[]);
 assert.match(patchDescription('zar',19),/初期HPの100％/);
 assert.equal(patchSummary('zar',19),"装備機が倒されると、指定した味方のHPに装備機の初期HPを加算。指定した味方は装備機のパイロット能力を継承し、撃破済みなら復活する。チームで1戦1回。");
 assert.match(patchDescription('zar',19),/他の味方は犠牲にならない/);
 assert.match(patchDescription('zar',19),/指定した味方が撃破済みなら、その味方がHP0から復活/);
 assert.match(JSON.stringify(ruleSections(19)),/初期HPの100％/);
 assert.doesNotMatch(JSON.stringify(ruleSections(19)),/全10パッチ/);
 assert.match(patchDescription('zar',18),/全10パッチ/);
 assert.match(patchDescription('zar',18),/最後の1機では不発/);
 assert.match(patchDescription('zar',19),/装備機が最後の生存機でも、ZARが未発動なら指定した味方が復活/);
 assert.match(JSON.stringify(ruleSections(19)),/復活処理後に生存機がいなくなった側が敗北/);
 assert.doesNotMatch(JSON.stringify(ruleSections(19)),/最後の1機では不発/);
 assert.equal(normalizeDraft(mk(['zar','zar','zar','zar']),{rulesVersion:19}).length,4);
});
test('v19 battles: transfer initial HP, retain allies, revive dead recipient, restore only its patch',()=>{
 let awakening=0,empty=0,revived=0,living=0,boosts=0,priorSpent=0,retained=0,lastRevived=0,lastContinued=0;
 for(let seed=1;seed<=180;seed++)for(const patches of [['zar','zar','zar','zar'],['zar','booster','booster','zar'],['zar','avenger','reboot','barrier'],['zar','last_stand','barrier','booster']]){
  const team=mk(patches),m=simulate(team,team,{seed,rulesVersion:19,blackAllowPatches:true,whiteAllowPatches:true});
  assert.ok(m.winner);let state=initialPlayback(m.configs,19),active=new Map(),counts=new Map(),prior=new Map(),sides=new Set();
  for(const e of m.events){
   assert.ok(!e.sacrifice);
   if(e.awakened){awakening++;const target=state.units[e.unit],trigger=state.units[e.trigger],side=e.unit.split(':')[0];assert.ok(!sides.has(side));sides.add(side);assert.equal(trigger.patch,'zar');assert.notEqual(e.unit,e.trigger);assert.equal(e.inherited,trigger.pilot);assert.equal(e.hpAdded,machineStats(trigger).hp);assert.equal(e.hp,target.hp+e.hpAdded);assert.deepEqual(e.sacrificed,[]);assert.equal(e.fromSlot,target.slot);assert.equal(e.toSlot,trigger.slot);const expected=restoredZarPatches(target);assert.deepEqual(e.inheritedPatches,expected);if(!Object.values(state.units).some(u=>u.id.startsWith(side+':')&&u.hp>0)){lastRevived++;assert.equal(target.hp,0);assert.equal(e.hp,e.hpAdded);assert.ok(m.events.slice(m.events.indexOf(e)+1).some(n=>n.type==='duel'&&(n.attacker===e.unit||n.defender===e.unit)));lastContinued++;}if(!expected.length)empty++;if(target.hp===0)revived++;else living++;if(Object.values(state.units).some(u=>u.id!==e.unit&&u.id!==e.trigger&&u.id.startsWith(side+':')&&u.hp>0))retained++;if(prior.get(e.unit))priorSpent++;active.set(e.unit,expected);counts.set(e.unit,0);}
   else if(e.type==='patch'&&e.patch==='booster'&&e.forcedExtra!==undefined){if(active.has(e.unit)){const n=counts.get(e.unit);assert.ok(n<2);assert.equal(e.forcedExtra,n===0?9:6);counts.set(e.unit,n+1);boosts++;}else prior.set(e.unit,true);}
   if(e.type==='patch'&&!e.awakened&&active.has(e.unit)&&e.patch!=='zar')assert.ok(active.get(e.unit).includes(e.patch),JSON.stringify(e));
   if(e.type==='roll'){state=applyFrame(state,{kind:'dice',units:e.units,faces:e.raw,locked:e.raw.map(a=>a?.map(()=>true)??null),additional:e.additional,discarded:e.discarded});continue;}
   state=applyFrame(state,{kind:'event',event:e});
   if(e.awakened){assert.deepEqual(state.units[e.unit].inheritedPatches,e.inheritedPatches);assert.equal(state.units[e.unit].slot,e.toSlot);assert.equal(state.units[e.trigger].slot,e.fromSlot);const side=e.unit.split(':')[0];assert.equal(new Set(Object.values(state.units).filter(u=>u.id.startsWith(side+':')).map(u=>u.slot)).size,4);}
  }
  for(const u of [...m.teams.black,...m.teams.white]){assert.equal(state.units[u.id].hp,u.hp);assert.equal(state.units[u.id].slot,u.slot);}
 }
 assert.ok(awakening&&empty&&revived&&living&&boosts&&priorSpent&&retained&&lastRevived&&lastContinued,JSON.stringify({awakening,empty,revived,living,boosts,priorSpent,retained,lastRevived,lastContinued}));
});

test('v19 guided ZAR awakening names the donor and recipient, with final-unit revival',()=>{
 const lesson=specialGuideLesson({type:'patch',patch:'zar',awakened:true,trigger:'white:0',unit:'white:2',hpAdded:1000},new Set(['attack-basics']),id=>id==='white:0'?'装備機':'指定機',19);
 assert.equal(lesson[1],'ツァー発動！');assert.match(lesson[2],/装備機が倒され、指定機が覚醒/);assert.match(lesson[2],/HPが1000増え/);assert.match(lesson[2],/装備機が最後の1機でも、ZARが未発動なら指定した味方が復活/);
});

 test('v20 ZAR inherits modified initial machine SP, never ACCEL or patch bonuses; v19 remains unchanged',()=>{
  assert.match(patchSummary('zar',20),/初期HP・初期SP/);
  assert.match(patchDescription('zar',20),/改造済み初期SP/);
  assert.doesNotMatch(patchSummary('zar',19),/初期SP/);
  let awakened=0,priorAccel=0,revived=0;
  for(let seed=1;seed<=180;seed++)for(const patches of [['zar','zar','zar','zar'],['zar','last_stand','barrier','booster']]){
   const team=mk(patches);team[0].customization={hp:0,df:0,sp:2,attack:[-100,0,0]};
   const opts={seed,blackAllowPatches:true,whiteAllowPatches:true,blackAllowCustomization:true,whiteAllowCustomization:true};
   const m=simulate(team,team,{...opts,rulesVersion:20});assert.ok(m.winner);
   let s=initialPlayback(m.configs,20);
   for(const e of m.events){
    if(e.awakened){const a=s.units[e.trigger],b=s.units[e.unit];assert.equal(e.spAdded,machineStats(a).sp);assert.equal(e.spAdded,machineStats(m.configs[a.id.split(':')[0]][Number(a.id.split(':')[1])]).sp);const expected=machineStats(b).sp+e.spAdded;if(a.accel>0||b.accel>0)priorAccel++;if(b.hp===0)revived++;s=applyFrame(s,{kind:'event',event:e});assert.equal(machineStats(s.units[e.unit]).sp,expected);assert.equal(s.units[e.unit].accel,0);assert.equal(s.units[e.unit].rage,0);awakened++;continue;}
    s=applyFrame(s,e.type==='roll'?{kind:'dice',units:e.units,faces:e.raw,locked:e.raw.map(a=>a?.map(()=>true)??null),additional:e.additional,discarded:e.discarded}:{kind:'event',event:e});
   }
   for(const u of [...m.teams.black,...m.teams.white]){assert.equal(machineStats(s.units[u.id]).sp,machineStats(u).sp);assert.equal(s.units[u.id].hp,u.hp);}
   const old=simulate(team,team,{...opts,rulesVersion:19});assert.ok(old.events.every(e=>e.spAdded===undefined));assert.ok([...old.teams.black,...old.teams.white].every(u=>u.inheritedMachineSP===undefined));
  }
  assert.ok(awakened&&priorAccel&&revived,JSON.stringify({awakened,priorAccel,revived}));
 });

test('v21 knight uses both advanced forms, alternates, and resets after form one',()=>{
 assert.deepEqual(normalizeKnightPriority([1]),[2,3,1]);
 assert.deepEqual(normalizeKnightPriority([3,1]),[3,2,1]);
 for(const preferred of [2,3]){
  let f=1;const seen=[];
  for(const [a,b] of [[8,2],[8,2],[8,2],[3,3],[8,2],[2,8],[8,2]]){f=knightCombatForm(a,b,f,preferred);seen.push(f);}
  assert.deepEqual(seen,[preferred,5-preferred,preferred,1,preferred,1,preferred]);
 }
 const team=mk(['zar','last_stand','barrier','booster']);team[0].machine='knight';team[0].formOrder=[3,1];
 assert.deepEqual(normalizeDraft(team,{rulesVersion:21})[0].formOrder,[3,2,1]);
 let two=0,three=0,one=0;
 for(let seed=1;seed<=100;seed++){
  const m=simulate(team,team,{seed,rulesVersion:21,blackAllowPatches:true,whiteAllowPatches:true});assert.ok(m.winner);
  let state=initialPlayback(m.configs,21);
  for(const e of m.events){
   assert.notEqual(e.type,'form-break');assert.notEqual(e.type,'form-clash');
   if(e.type==='form'){const old=state.units[e.unit].form;assert.notEqual(old,e.form);if(e.form===2)two++;if(e.form===3)three++;if(e.form===1)one++;}
   state=applyFrame(state,e.type==='roll'?{kind:'dice',units:e.units,faces:e.raw,locked:e.raw.map(a=>a?.map(()=>true)??null),additional:e.additional,discarded:e.discarded}:{kind:'event',event:e});
  }
  for(const u of [...m.teams.black,...m.teams.white]){assert.deepEqual(u.lostForms,[]);assert.equal(state.units[u.id].form,u.form);}
 }
 assert.ok(two&&three&&one);
 assert.match(JSON.stringify(ruleSections(21)),/形態は壊れない/);
});

test('v21 hit dice thresholds and BOOSTER uses both nine, preserve old rules',()=>{
 for(const [gap,n] of [[0,0],[1,3],[3,3],[4,6],[6,6],[7,9],[20,9]])assert.equal(additionalHitDice(gap,21),n);
 assert.equal(additionalHitDice(7,20),6);
 const team=mk(['booster','booster','booster','booster']);let second=0,naturalNine=0;
 for(let seed=1;seed<=100;seed++){
  const m=simulate(team,team,{seed,rulesVersion:21,blackAllowPatches:true,whiteAllowPatches:true});const uses=new Map();
  for(const e of m.events){
   if(e.type==='patch'&&e.patch==='booster'&&e.forcedExtra!==undefined){assert.equal(e.forcedExtra,9);const n=(uses.get(e.unit)??0)+1;uses.set(e.unit,n);assert.ok(n<=2);if(n===2)second++;}
  }
  const unpatched=mk([null,null,null,null]).map(({patch,...u})=>u);
  const n=simulate(unpatched,unpatched,{seed,rulesVersion:21});
  for(const e of n.events)if(e.type==='sp-check'){const gap=e.sp[e.units.indexOf(e.winner)===0?1:0]-e.sp[e.units.indexOf(e.winner)];assert.equal(e.extra,additionalHitDice(gap,21));if(e.extra===9)naturalNine++;}
 }
 assert.ok(second&&naturalNine,JSON.stringify({second,naturalNine}));
 assert.match(JSON.stringify(ruleSections(21)),/差7以上なら9個/);assert.match(patchDescription('booster',21),/1戦2回まで/);
 assert.doesNotMatch(JSON.stringify(ruleSections(21)),/2回目6個/);
});

test('v21 manually chosen knight defaults to the same priority shown in editor',()=>{const team=mk([null,null,null,null]).map(({patch,...u})=>u);team[0].machine='knight';for(let seed=1;seed<=12;seed++){const m=simulate(team,team,{seed,rulesVersion:21});assert.deepEqual(m.configs.white[0].formOrder,[2,3,1]);assert.deepEqual(m.configs.black[0].formOrder,[2,3,1]);}});


test('v22 knight form uses the same effective SP as hit checks, including DF; v21 replay remains unchanged',()=>{
 const mkSide=high=>['knight','guard','scholar','army'].map((machine,i)=>({machine,pilot:['bull','fan','arkin','emperor'][i],dice:[10,0,0],...(i===0?{formOrder:[2,1],formDice:[[10,0,0],[10,0,0],[10,0,0]],...(high?{customization:{hp:0,sp:0,df:50,attack:[-50,0,0]}}:{})}:{})}));
 let confirmed=0;
 for(let seed=1;seed<=40;seed++){
  const opts={seed,blackAllowCustomization:true,whiteAllowCustomization:true};
  for(const version of [21,22]){
   const m=simulate(mkSide(false),mkSide(true),{...opts,rulesVersion:version});
   const i=m.events.findIndex(e=>e.type==='duel');const duel=m.events[i];assert.equal(duel.attacker,'white:0');assert.equal(duel.defender,'black:0');
   const end=m.events.findIndex((e,j)=>j>i&&e.type==='roll');const forms=m.events.slice(i,end).filter(e=>e.type==='form');
   assert.deepEqual(forms.map(e=>[e.unit,e.form]),version===22?[['black:0',2]]:[]);
   if(version===22){const next=m.events.findIndex((e,j)=>j>i&&e.type==='duel');const check=m.events.slice(i,next<0?undefined:next).find(e=>e.type==='sp-check');if(check){assert.deepEqual(check.sp,[3,4]);if(check.winner==='white:0'){assert.equal(check.extra,3);confirmed++;}}}
  }
 }
 assert.ok(confirmed>0);assert.match(JSON.stringify(ruleSections(22)),/命中判定と同じ実効SP/);assert.match(JSON.stringify(ruleSections(21)),/DF差による命中補正や一時的な命中補正は含めない/);
});
