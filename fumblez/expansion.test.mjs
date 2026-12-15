import test from 'node:test';
import assert from 'node:assert/strict';
import {MACHINES,PILOTS,ALL_MACHINES,ALL_PILOTS,EXPANSION_MACHINES,EXPANSION_PILOTS,LOCKED_PILOTS,pilotIdentity,validCardCounts,completeTeam,seededRandom,simulate} from './engine.mjs';
import {initialPlayback,applyFrame,frames,displayedDamage} from './playback.mjs';
const rules={rulesVersion:2};
test('all additional machine stats and roster counts',()=>{
 assert.equal(Object.keys(ALL_MACHINES).length,19);assert.equal(ALL_PILOTS.length,26);
 assert.equal(EXPANSION_PILOTS.length,11);assert.equal(LOCKED_PILOTS.length,4);
 assert.deepEqual(EXPANSION_MACHINES.phantom,{hp:950,df:150,sp:1,attack:[50,100,400]});
 for(const id of ['fly','sky','castle'])assert.deepEqual(EXPANSION_MACHINES[id].attack,[250,250,250]);
 assert.deepEqual(EXPANSION_MACHINES.first.attack,[300,350,400]);
 assert.deepEqual(EXPANSION_MACHINES.second.attack,[300,350,400]);
});
test('only one royal duplicate, legacy unchanged, pilot variants cannot coexist',()=>{
 for(const id of ['knight','king','emperor']){
  assert.equal(validCardCounts([id,id],'machine',1),false);
  assert.equal(validCardCounts([id,id,...['knight','king','emperor'].filter(x=>x!==id)],'machine',2),true);
  assert.equal(validCardCounts([id,id,id],'machine',2),false);
  for(const other of ['knight','king','emperor'].filter(x=>x!==id))assert.equal(validCardCounts([id,id,other,other],'machine',2),false);
 }
 for(const id of ['bull','emperor','arkin'])assert.equal(validCardCounts([id,id+'_alt'],'pilot',2),false);
 assert.equal(pilotIdentity('arkin_alt'),'arkin');assert.equal(validCardCounts(['kur','bull_alt'],'pilot',2),true);
 assert.equal(validCardCounts(['soldier','soldier','soldier','king'],'machine',2),true);
 for(let seed=0;seed<1200;seed++){
  for(const input of [[],[{machine:'knight'},{machine:'knight'},{pilot:'arkin_alt'}],[{pilot:'bull'},{machine:'king'}]]){
   const team=completeTeam(input,seededRandom(seed),rules);
   assert.ok(validCardCounts(team.map(x=>x.machine),'machine',2));assert.ok(validCardCounts(team.map(x=>x.pilot),'pilot',2));
  }
  const allowed=ALL_PILOTS.filter(x=>!LOCKED_PILOTS.includes(x));
  const team=completeTeam([],seededRandom(seed),{...rules,allowedPilots:allowed});
  assert.ok(team.every(x=>allowed.includes(x.pilot)));
 }
 assert.throws(()=>completeTeam([{pilot:'kur'}],seededRandom(1),{...rules,allowedPilots:PILOTS}));
 assert.throws(()=>completeTeam([{machine:'knight'},{machine:'knight'},{machine:'king'},{machine:'king'}],seededRandom(1),rules));
});
test('expanded matches: ordered destroy events, fixed first elimination, self damage and interrupts',()=>{
 let bothDestroyed=0,finalBoth=0,ordered=0,mirai=0,heals=0,converted=0;
 const seen=new Set();
 for(let seed=1;seed<=1500;seed++){
  const m=simulate([],[],{...rules,seed,maxRounds:200});
  const hp=new Map(),units=new Map(),dead=new Set();
  for(const side of ['black','white'])m.configs[side].forEach((c,i)=>{
   const id=side+':'+i;
   const traam=m.configs[side].some((p,j)=>Math.abs(i-j)<=1&&p.pilot==='traam');
   hp.set(id,ALL_MACHINES[c.machine].hp+(traam?50:0));units.set(id,c);
  });
  let firstWinner=null,roll=null;
  const perRoll=new Set();
  for(let i=0;i<m.events.length;i++){
   const e=m.events[i];
   if(e.type==='roll'){roll=e;perRoll.clear();}
   if(e.type==='ability'){seen.add(e.pilot);if(e.pilot==='mirai')mirai++;if(e.pilot==='codename1')heals++;}
   if(e.type==='conversion'&&units.get(e.source).pilot==='arkin_alt')converted++;
   if(e.type==='damage'){
    if(e.kind==='ability'){
     if(e.from===e.to)assert.equal(e.resolvedAmount,50);
     else if(['carly','anna_leen','lala'].includes(units.get(e.source)?.pilot))assert.equal(e.resolvedAmount,100);
    }
    assert.ok(!dead.has(e.to));assert.equal(hp.get(e.to)-e.amount,e.hp);hp.set(e.to,e.hp);
    if(e.from===e.to){
     assert.equal(e.kind,'ability');assert.ok(e.amount<=50);assert.ok(roll);
     const key=e.source+':'+e.to;assert.ok(!perRoll.has(key));perRoll.add(key);
     const prior=m.events.slice(Math.max(0,i-12),i);
     if(prior.some(x=>x.type==='destroy'&&x.unit.split(':')[0]!==e.to.split(':')[0]))ordered++;
    }
   }
   if(e.type==='heal'){assert.ok(!dead.has(e.unit));assert.equal(hp.get(e.unit)+e.amount,e.hp);hp.set(e.unit,e.hp);}
   if(e.type==='destroy'){
    assert.equal(hp.get(e.unit),0);assert.ok(!dead.has(e.unit));dead.add(e.unit);
    const side=e.unit.split(':')[0];
    if(!firstWinner&&[0,1,2,3].every(n=>dead.has(side+':'+n)))firstWinner=side==='black'?'white':'black';
   }
  }
  if(dead.size===8)finalBoth++;
  if(m.events.some((e,i)=>e.type==='destroy'&&m.events.slice(i+1,i+6).some(x=>x.type==='destroy'&&x.unit.split(':')[0]!==e.unit.split(':')[0])))bothDestroyed++;
  assert.equal(m.winner,firstWinner);
  for(const side of ['black','white'])for(const u of m.teams[side])assert.equal(u.hp,hp.get(u.id));
 }
 assert.ok(ordered>0);assert.ok(bothDestroyed>0);assert.ok(finalBoth>0,'seeded regression must include elimination of both final units');assert.ok(mirai>0&&heals>0&&converted>0);
 console.log({ordered,bothDestroyed,finalBoth,mirai,heals,converted,seen:[...seen]});
});
test('deterministic legacy and opt-in expansion simulations',()=>{
 assert.deepEqual(simulate([],[],{seed:918}),simulate([],[],{seed:918,rulesVersion:1}));
 assert.deepEqual(simulate([],[],{seed:918,rulesVersion:2}),simulate([],[],{seed:918,rulesVersion:2}));
 assert.equal(Object.keys(MACHINES).length,8);assert.equal(PILOTS.length,12);
});

test('expansion playback follows authoritative HP and victory including ordered self-damage',()=>{
 for(let seed=1;seed<=250;seed++){
  const m=simulate([],[],{...rules,seed});let state=initialPlayback(m.configs);
  for(const frame of frames(m,{reducedMotion:true,version:2})){
   if(frame.event?.type==='damage'&&frame.event.kind==='ability')assert.equal(displayedDamage(state,frame.event),frame.event.resolvedAmount);
   state=applyFrame(state,frame);
  }
  for(const side of ['black','white'])for(const u of m.teams[side]){
   assert.equal(state.units[u.id].hp,u.hp);assert.equal(state.units[u.id].destroyed,u.hp===0);
  }
  assert.equal(state.winner,m.winner);
 }
});

test('catalog preserves original 22 pages and maps all 25 expansion cards',async()=>{
 const {catalog,cardImage}=await import('./reference.mjs');
 const legacy=catalog(),all=catalog(rules);
 assert.equal(legacy.length,22);assert.equal(all.length,47);
 assert.deepEqual(all.map(c=>c.page),Array.from({length:47},(_,i)=>i+1));
 assert.deepEqual(all.filter(c=>c.kind==='pilot'&&c.locked).map(c=>c.id).sort(),[...LOCKED_PILOTS].sort());
 for(const c of all){assert.ok(c.name);assert.ok(cardImage(c.page).endsWith(String(c.page).padStart(2,'0')+'.webp'));if(c.kind==='pilot')assert.ok(c.effect);else assert.equal(c.hp,ALL_MACHINES[c.id].hp);}
 for(const c of legacy){const next=all.find(x=>x.page===c.page);assert.equal(next.id,c.id);assert.equal(next.name,c.name);}
});

test('CHIP exchange is account-owned, idempotent, and rejects forged prices',async()=>{
 const {cardShopRequest,cardWallet}=await import('./card-shop.mjs');
 const {allowedPlayerPilots}=await import('./card-access.mjs');
 const p={id:'p',chips:200,ownedIcons:['king'],monthlyChip:{month:'2026-12',earned:300}},q={id:'q',chips:99},players=[p,q];
 let writes=0;const tx={put:async(k,v)=>{assert.equal(k,'players');assert.equal(v,players);writes++;}};
 const buy=(actor,card,extra={})=>cardShopRequest(tx,'players',players,actor,{action:'fumblez-shop',mode:'exchange',card,...extra});
 assert.equal((await buy(q,'kur')).status,409);assert.equal(q.chips,99);
 assert.equal((await buy(null,'kur')).status,403);assert.equal((await buy(p,'carly')).status,400);assert.equal((await buy(p,'kur',{price:0})).status,400);
 assert.equal((await buy(p,'kur')).status,200);assert.equal(p.chips,100);assert.ok(allowedPlayerPilots(p).includes('kur'));assert.ok(!allowedPlayerPilots(q).includes('kur'));
 assert.equal((await buy(p,'kur')).status,200);assert.equal(p.chips,100);assert.equal(writes,1);
 assert.equal((await buy(p,'arkin_alt')).status,200);assert.deepEqual(cardWallet(p),{chips:0,expect:0,owned:['arkin_alt','kur'],price:100});
 assert.equal((await buy(p,'bull_alt')).status,409);assert.equal(writes,2);assert.deepEqual(p.ownedIcons,['king']);assert.equal(p.monthlyChip.earned,300);
});
test('v2 streak entitlement and old pending replay are version-stable',async()=>{
 const {streakRequest,streakKey}=await import('./streak-service.mjs');
 const p={id:'p',chips:0},players=[p],map=new Map(),tx={get:async k=>structuredClone(map.get(k)),put:async(k,v)=>map.set(k,structuredClone(v))};
 let version=1,seed=0,n=0;
 const call=(mode,extra={})=>streakRequest(tx,players,p,{action:'fumblez-streak',mode,...extra},1000,{rulesVersion:version,random:()=>++seed,id:()=>String(++n)});
 const fixed=completeTeam([],seededRandom(123));const old=(await call('start',{team:fixed})).body;
 assert.equal(old.pending.rulesVersion,undefined);
 version=2;assert.deepEqual((await call('next')).body,old);
 const stored=map.get(streakKey(p.id));assert.equal(stored.pending.winner,simulate([],old.team,{seed:old.pending.seed}).winner);
 await call('end');
 const draft=[{machine:'knight',pilot:'kur'},{machine:'knight'},{machine:'king'},{machine:'phantom'}];
 assert.equal((await call('start',{team:draft})).body.error,'unowned_pilot');
 p.ownedFumblezCards=['kur'];const next=(await call('start',{team:draft})).body;assert.equal(next.rulesVersion,2);assert.equal(next.pending.rulesVersion,2);assert.equal(next.team[0].pilot,'kur');
 assert.equal(map.get(streakKey(p.id)).pending.winner,simulate([],next.team,{seed:next.pending.seed,rulesVersion:2,blackAllowedPilots:next.pending.cpuAllowedPilots}).winner);
 version=1;assert.deepEqual((await call('next')).body,next);
});

test('v2 ARENA validates ownership and royal counts, retains version and hides future events',async()=>{
 const {entryRequest,entryKey,selectFumblezPair}=await import('./arena-entry.mjs');
 const {buildFumblezMatch,publicFumblezMatch}=await import('./arena-match.mjs');
 const now=1000000,players=[{id:'p',name:'P',ownedFumblezCards:['kur']},{id:'q',name:'Q'}],map=new Map();
 const tx={get:async k=>structuredClone(map.get(k)),put:async(k,v)=>map.set(k,structuredClone(v))};
 const team=[{machine:'knight',pilot:'kur'},{machine:'knight'},{machine:'king'},{machine:'phantom'}];
 assert.equal((await entryRequest(tx,players[1],{mode:'enable',team},now,rules)).body.error,'unowned_pilot');
 assert.equal((await entryRequest(tx,players[0],{mode:'enable',team},now,rules)).status,200);
 assert.equal((await entryRequest(tx,players[1],{mode:'enable',team:[{machine:'king'},{machine:'king'},{machine:'emperor'},{machine:'emperor'}]},now,rules)).body.error,'duplicate_machine');
 assert.equal((await entryRequest(tx,players[1],{mode:'enable',team:[{},{},{},{}]},now,rules)).status,200);
 const entries=Object.fromEntries(players.map(p=>[p.id,map.get(entryKey(p.id))]));
 const pair=selectFumblezPair(players,{p:now,q:now},entries,now,{seed:42,...rules});
 assert.ok(pair);const sides=[pair.white,pair.black];assert.equal(sides.find(s=>s.owner==='p').team[0].pilot,'kur');
 assert.ok(sides.find(s=>s.owner==='q').team.every(u=>!LOCKED_PILOTS.includes(u.pilot)));
 let match=null;for(let seed=1;seed<=30&&!match;seed++)match=buildFumblezMatch({id:'12345678-1234-1234-1234-123456789abc',pair,now,seed,players,...rules});
 assert.ok(match);assert.equal(match.rulesVersion,2);
 const before=publicFumblezMatch(match,now);assert.equal(before.rulesVersion,2);assert.deepEqual(before.events,[]);assert.equal(before.winner,undefined);assert.equal(before.seed,undefined);
 const end=publicFumblezMatch(match,match.finishAt,Math.max(0,match.timeline.length-128));assert.equal(end.phase,'finished');assert.equal(end.winner,match.winner);
});

test('existing winning streak keeps v1 card pool until run ends, then starts v2',async()=>{
 const {streakRequest,streakKey}=await import('./streak-service.mjs');
 const p={id:'p',chips:0},players=[p],map=new Map(),tx={get:async k=>structuredClone(map.get(k)),put:async(k,v)=>map.set(k,structuredClone(v))};
 const team=completeTeam([],seededRandom(12345));
 let win=1;while(win<1000&&simulate([],team,{seed:win}).winner!=='white')win++;
 assert.ok(win<1000);
 const old={best:5,bestTeam:structuredClone(team),current:5,team:structuredClone(team),pending:{id:'old',seed:win,winner:'white',checkpoint:{cursor:17,reduced:true,version:2}},last:null};
 map.set(streakKey(p.id),structuredClone(old));
 const call=(mode,extra={})=>streakRequest(tx,players,p,{action:'fumblez-streak',mode,...extra},1000,{rulesVersion:2,random:()=>42,id:()=> 'new'});
 const resume=(await call('next')).body;
 assert.deepEqual(resume.pending,{id:'old',seed:win,checkpoint:old.pending.checkpoint});
 assert.deepEqual(map.get(streakKey(p.id)),old);
 const settled=(await call('finish',{id:'old'})).body;
 assert.equal(settled.current,6);assert.equal(settled.best,6);assert.deepEqual(settled.team,team);
 const next=(await call('next')).body;
 assert.equal(next.current,6);assert.equal(next.best,6);assert.deepEqual(next.team,team);assert.deepEqual(next.bestTeam,team);
 assert.equal(next.pending.rulesVersion,undefined);assert.equal(next.pending.seed,42);
 assert.equal(map.get(streakKey(p.id)).pending.winner,simulate([],team,{seed:42,rulesVersion:1}).winner);
 assert.deepEqual((await call('next')).body,next);
 // Finish an actual loss, preserving the best record, then begin a new run.
 let loss=1;while(loss<1000&&simulate([],team,{seed:loss}).winner!=='black')loss++;
 assert.ok(loss<1000);
 const losing=map.get(streakKey(p.id));losing.pending={id:'loss',seed:loss,winner:'black'};map.set(streakKey(p.id),losing);
 const ended=(await call('finish',{id:'loss'})).body;
 assert.equal(ended.current,0);assert.equal(ended.best,6);assert.equal(ended.team,null);
 const fresh=(await call('start',{team})).body;
 assert.equal(fresh.rulesVersion,2);assert.equal(fresh.pending.rulesVersion,2);assert.equal(fresh.best,6);
});

test('v2 Knight keeps alternate form after pilot damage, breaks only on normal damage',()=>{
 let ability=0,normal=0,self=0;
 for(let seed=1;seed<=500;seed++){
  const m=simulate([{machine:'knight',pilot:'anna_leen',forms:[0,10,0]}],[{machine:'knight',pilot:'carly',forms:[0,0,10]}],{...rules,seed});
  const forms=new Map(Object.entries(m.configs).flatMap(([side,team])=>team.map((u,i)=>[side+':'+i,1])));
  for(let i=0;i<m.events.length;i++){
   const e=m.events[i];
   if(e.type==='form'||e.type==='form-break')forms.set(e.unit,e.form);
   if(e.type==='form-break'){assert.equal(e.kind,'normal');assert.equal(m.events[i-1].type,'damage');assert.equal(m.events[i-1].to,e.unit);}
   if(e.type!=='damage'||forms.get(e.to)===1)continue;
   if(e.kind==='ability'){ability++;if(e.from===e.to)self++;assert.notEqual(m.events[i+1]?.type,'form-break');}
   else{normal++;assert.equal(m.events[i+1]?.type,'form-break');assert.equal(m.events[i+1]?.unit,e.to);}
  }
 }
 assert.ok(ability>0&&normal>0&&self>0,'must exercise all three cases');
});

test('CPU pilot access never includes variants, Kur requires ownership, and active streak pool stays fixed',async()=>{
 const {allowedCpuPilots}=await import('./card-access.mjs');
 const {streakRequest,streakKey}=await import('./streak-service.mjs');
 const {ALL_PILOTS,LOCKED_PILOTS,completeTeam,seededRandom,simulate}=await import('./engine.mjs');
 const variants=['bull_alt','emperor_alt','arkin_alt'];
 const p={id:'cpu-test',ownedFumblezCards:variants.slice()},players=[p],map=new Map(),tx={get:async k=>structuredClone(map.get(k)),put:async(k,v)=>map.set(k,structuredClone(v))};
 const pool=allowedCpuPilots(p);assert.ok(!pool.includes('kur'));for(const id of variants)assert.ok(!pool.includes(id));
 let n=0;const call=(mode,extra={})=>streakRequest(tx,players,p,{action:'fumblez-streak',mode,...extra},1000,{rulesVersion:2,random:()=>42,id:()=>String(++n)});
 const team=completeTeam([],seededRandom(123));
 const first=(await call('start',{team})).body;assert.deepEqual(first.pending.cpuAllowedPilots,pool);
 p.ownedFumblezCards.push('kur');assert.deepEqual((await call('next')).body,first);
 const stored=map.get(streakKey(p.id));stored.pending=null;map.set(streakKey(p.id),stored);
 const next=(await call('next')).body;assert.deepEqual(next.pending.cpuAllowedPilots,pool);
 await call('end');const fresh=(await call('start',{team})).body;
 assert.ok(fresh.pending.cpuAllowedPilots.includes('kur'));for(const id of variants)assert.ok(!fresh.pending.cpuAllowedPilots.includes(id));
 for(let seed=1;seed<=40;seed++){const m=simulate([],team,{seed,rulesVersion:2,blackAllowedPilots:pool});assert.ok(m.configs.black.every(c=>!LOCKED_PILOTS.includes(c.pilot)));}
});

test('v3 independently allows each royal pair, preserves v2, and limits each to two',async()=>{
 const {normalizeDraft}=await import('./arena-entry.mjs');
 const {streakRequest,streakKey}=await import('./streak-service.mjs');
 const {allowedCpuPilots}=await import('./card-access.mjs');
 const royal=['king','knight','emperor'];
 for(const a of royal)for(const b of royal.filter(x=>x!==a)){
  const draft=[a,a,b,b].map(machine=>({machine}));
  assert.equal(validCardCounts(draft.map(x=>x.machine),'machine',2),false);
  assert.equal(validCardCounts(draft.map(x=>x.machine),'machine',3),true);
  assert.deepEqual(normalizeDraft(draft,{rulesVersion:3}),draft);
  assert.throws(()=>normalizeDraft(draft,{rulesVersion:2}),/duplicate_machine/);
  const m=simulate(draft,draft,{seed:42,rulesVersion:3});
  assert.deepEqual(m.configs.white.map(x=>x.machine),[a,a,b,b]);
  assert.equal(validCardCounts([a,a,a,b],'machine',3),false);
 }
 assert.equal(validCardCounts(['soldier','soldier','soldier','king'],'machine',3),true);
 assert.equal(validCardCounts(['bull','bull_alt'],'pilot',3),false);
 for(let seed=1;seed<=500;seed++){const team=completeTeam([],seededRandom(seed),{rulesVersion:3});assert.ok(validCardCounts(team.map(x=>x.machine),'machine',3));}
 const p={id:'p'},players=[p],map=new Map(),tx={get:async k=>structuredClone(map.get(k)),put:async(k,v)=>map.set(k,structuredClone(v))};
 let v=2,seq=0;const call=(mode,extra={},client=false)=>streakRequest(tx,players,p,{action:'fumblez-streak',mode,...extra,...(client?{clientRulesVersion:3}:{})},1000,{rulesVersion:v,random:()=>42,id:()=>String(++seq),requireClientVersion:true});
 const start=await call('start',{team:[{},{},{},{}]});assert.equal(start.status,200);const old=start.body;v=3;
 assert.deepEqual((await call('next')).body,old);
 assert.equal((await call('end')).status,200);
 const draft=['king','king','emperor','emperor'].map(machine=>({machine}));
 assert.equal((await call('start',{team:draft})).body.error,'upgrade_required');
 const fresh=(await call('start',{team:draft},true)).body;assert.equal(fresh.rulesVersion,3);assert.equal(fresh.pending.rulesVersion,3);
 assert.equal((await call('next')).body.error,'upgrade_required');
 assert.deepEqual((await call('next',{},true)).body,fresh);
 assert.equal(map.get(streakKey(p.id)).pending.winner,simulate([],fresh.team,{seed:fresh.pending.seed,rulesVersion:3,blackAllowedPilots:allowedCpuPilots(p)}).winner);
});


test('v4 customization conserves attack, rejects forged budgets, and leaves legacy / CPU rules unchanged',async()=>{
 const {normalizeCustomization,attackFloors,machineStats,priority,effectiveSP,completeTeam,seededRandom,simulate}=await import('./engine.mjs');
 const {normalizeDraft}=await import('./arena-entry.mjs');
 const {initialPlayback}=await import('./playback.mjs');
 const customization={attack:[100,-200,-250],hp:50,sp:1,df:50};
 const draft=[{machine:'emperor',pilot:'arts',dice:[10,0,0],customization},{},{},{}];
 assert.deepEqual(normalizeCustomization('emperor',customization),customization);
 assert.deepEqual(machineStats(draft[0]),{hp:450,df:100,sp:8,attack:[350,100,100]});
 assert.deepEqual(attackFloors('knight'),[250,300,350]);
 const knight={machine:'knight',customization:{attack:[-100,0,50],hp:0,sp:0,df:0}};
 assert.deepEqual([1,2,3].map(f=>machineStats(knight,f).attack),[[150,300,400],[400,300,150],[150,400,300]]);
 const hpKnight={machine:'knight',customization:{attack:[-100,0,0],hp:50,sp:0,df:0}};
 assert.deepEqual([1,2,3].map(f=>machineStats(hpKnight,f).attack),[[150,300,350],[350,300,150],[150,350,300]]);
 assert.deepEqual(normalizeCustomization('knight',hpKnight.customization),hpKnight.customization);
 assert.throws(()=>normalizeCustomization('knight',{attack:[-300,150,0],hp:0,sp:0,df:0}));
 for(const form of [1,2,3])assert.deepEqual(machineStats({machine:'knight',customization:{attack:[-250,-300,-350],hp:450,sp:0,df:0}},form).attack,[0,0,0]);
 for(const c of [
  {attack:[-50,0,50],hp:0,sp:0,df:0}, // obsolete 1:1 rate
  {attack:[200,-300,-100],hp:0,sp:0,df:0}, // 450 attack, balanced budget
  {attack:[0,0,-250],hp:0,sp:0,df:250}, // 300 DF, balanced budget
  {attack:[-250,-300,-400],hp:0,sp:0,df:0},
  {attack:[-100,0,0],hp:100,sp:0,df:0},
  {attack:[-100,0,0],hp:0,sp:2,df:0},
  {attack:[-50,0,0],hp:-25,sp:1,df:0},
  {attack:[-25,25,0],hp:0,sp:0,df:0},
  {attack:[0,0,0],hp:0,sp:0,df:999}
 ])assert.throws(()=>normalizeCustomization('emperor',c));
 const tank={attack:[0,0,-200],hp:0,sp:0,df:200};
 assert.deepEqual(normalizeCustomization('emperor',tank),tank);
 assert.equal(machineStats({machine:'emperor',customization:tank}).df,250);
 assert.deepEqual(normalizeCustomization('knight',{attack:[0,-100,50],hp:0,sp:0,df:0}),{attack:[0,-100,50],hp:0,sp:0,df:0});
 assert.throws(()=>normalizeDraft(draft,{rulesVersion:3}));
 assert.throws(()=>normalizeDraft([{customization},...draft.slice(1)],{rulesVersion:4}));
 assert.deepEqual(normalizeDraft(draft,{rulesVersion:4})[0].customization,customization);
 assert.throws(()=>completeTeam(draft,seededRandom(1),{rulesVersion:4}));
 assert.throws(()=>simulate(draft,[],{seed:1,rulesVersion:4,whiteAllowCustomization:true}));
 let attacks=0;
 for(let seed=1;seed<=15;seed++){
  const result=simulate([],draft,{seed,rulesVersion:4,whiteAllowCustomization:true});
  assert.ok(result.configs.black.every(c=>!c.customization));
  const initial=initialPlayback(result.configs);
  assert.equal(initial.units['white:0'].hp,450+(result.configs.white.slice(0,2).some(c=>c.pilot==='traam')?50:0));
  for(const e of result.events.filter(e=>e.type==='attack'&&e.from==='white:0')){assert.equal(e.base,350);attacks++;}
  for(const e of result.events.filter(e=>e.type==='attack'&&e.to==='white:0'))assert.ok([100,150].includes(e.df),'custom DF + pilot bonus');
  assert.deepEqual(simulate([],[],{seed,rulesVersion:4}),simulate([],[],{seed,rulesVersion:3}));
 }
 assert.ok(attacks>0);
 const a={...draft[0],side:'white',slot:0},b={machine:'general',side:'black',slot:0};
 assert.equal(priority(a,b)<0,true);assert.deepEqual(effectiveSP(a,b,50,50),[8,8]);
 assert.deepEqual(normalizeCustomization('emperor',{attack:[-250,-300,-350],hp:450,sp:0,df:0}),{attack:[-250,-300,-350],hp:450,sp:0,df:0});
});
test('v4 server protects old streak replay and validates player entry, ranked result, and broadcast customization',async()=>{
 const {entryRequest,entryKey,selectFumblezPair}=await import('./arena-entry.mjs');
 const {buildFumblezMatch,publicFumblezMatch}=await import('./arena-match.mjs');
 const {streakRequest,streakKey}=await import('./streak-service.mjs');
 const {simulate,completeTeam,seededRandom}=await import('./engine.mjs');
 const {allowedCpuPilots}=await import('./card-access.mjs');
 const p={id:'p',name:'P'},q={id:'q',name:'Q'},players=[p,q],map=new Map(),tx={get:async k=>structuredClone(map.get(k)),put:async(k,v)=>map.set(k,structuredClone(v))};
 const customization={attack:[100,-200,-250],hp:50,sp:1,df:50};
 const team=[{machine:'emperor',customization},{},{},{}],now=1000;
 const call=(mode,extra={},clientRulesVersion=4)=>streakRequest(tx,players,p,{action:'fumblez-streak',mode,clientRulesVersion,...extra},now,{rulesVersion:4,requireClientVersion:true,random:()=>42,id:()=> 'new'});
 const oldTeam=completeTeam([],seededRandom(42),{rulesVersion:3});
 map.set(streakKey(p.id),{team:oldTeam,rulesVersion:3,best:0,bestTeam:null,current:0,last:null,pending:{id:'old',seed:123,winner:'white',rulesVersion:3}});
 assert.equal((await call('next')).body.pending.rulesVersion,3);
 assert.equal((await call('next',{},3)).body.pending.id,'old');
 await call('end');
 assert.equal((await call('start',{team},3)).body.error,'upgrade_required');
 assert.equal((await call('start',{team:[{machine:'emperor',customization:{...customization,hp:999}},...team.slice(1)]})).status,400);
 const run=(await call('start',{team})).body;
 assert.equal(run.rulesVersion,4);assert.deepEqual(run.team[0].customization,customization);
 assert.equal((await call('next',{},3)).body.error,'upgrade_required');
 assert.deepEqual((await call('next')).body,run);
 assert.equal(map.get(streakKey(p.id)).pending.winner,simulate([],run.team,{seed:run.pending.seed,rulesVersion:4,whiteAllowCustomization:true,blackAllowedPilots:allowedCpuPilots(p)}).winner);
 const opts={rulesVersion:4};
 assert.equal((await entryRequest(tx,p,{mode:'save',team},now,opts)).body.error,'upgrade_required');
 assert.equal((await entryRequest(tx,p,{mode:'enable',team,clientRulesVersion:4},now,opts)).status,200);
 assert.equal((await entryRequest(tx,q,{mode:'enable',team:[{},{},{},{}],clientRulesVersion:4},now,opts)).status,200);
 const pair=selectFumblezPair(players,{p:now,q:now},Object.fromEntries(players.map(x=>[x.id,map.get(entryKey(x.id))])),now,{seed:42,rulesVersion:4});
 assert.ok(pair);
 const side=pair.white.owner==='p'?'white':'black';
 assert.deepEqual(pair[side].team[0].customization,customization);
 let match=null;for(let seed=1;seed<=30&&!match;seed++)match=buildFumblezMatch({id:'12345678-1234-1234-1234-123456789abc',pair,now,seed,players,rulesVersion:4});
 assert.ok(match);
 const pub=publicFumblezMatch(match,now);
 assert.deepEqual(pub.cards[side][0].customization,customization);
 assert.equal(pub.cards[side][0].dice,undefined);assert.equal(pub.winner,undefined);
});


test('v5 patch engine fires all ten effects, preserves unpatched combat and consumes once-per-battle effects only once',async()=>{
 const {PATCHES,validatePatches}=await import('./engine.mjs');
 assert.equal(Object.keys(PATCHES).filter(id=>id!=='zar').length,10);
 const slots=['emperor','knight','guard','king'].map(machine=>({machine,patch:'booster'}));
 assert.throws(()=>validatePatches(slots,{rulesVersion:5,allowPatches:true,ownedPatches:{booster:3}}),/unowned_patch/);
 assert.throws(()=>completeTeam(slots,seededRandom(1),{rulesVersion:4,allowPatches:true}),/invalid_patch/);
 assert.throws(()=>completeTeam(slots,seededRandom(1),{rulesVersion:5}),/invalid_patch/);
 for(let seed=1;seed<=40;seed++)assert.deepEqual(simulate([],[],{seed,rulesVersion:5}),simulate([],[],{seed,rulesVersion:4}));
 for(const patch of Object.keys(PATCHES).filter(id=>id!=='zar')){
  let fired=0;
  for(let seed=1;seed<=50;seed++){
   const m=simulate([],slots.map(s=>({...s,patch})),{seed,rulesVersion:5,whiteAllowPatches:true});
   assert.ok(m.configs.black.every(u=>!u.patch));
   const events=m.events.filter(e=>e.type==='patch');
   fired+=events.length;
   if(['booster','barrier','reboot','last_stand'].includes(patch))for(let i=0;i<4;i++)assert.ok(events.filter(e=>e.unit==='white:'+i).length<=1);
   for(const e of events){
    assert.equal(e.patch,patch);
    if(patch==='booster')assert.equal(e.sp,3);
    if(patch==='barrier')assert.ok(e.reduction>0&&e.reduction<=150);
    if(patch==='last_stand')assert.equal(e.hp,50);
    if(patch==='limit_break'&&e.attack)assert.equal(e.attack,100);
    if(patch==='berserker'){if(e.sp)assert.equal(e.sp,3);if(e.attack)assert.equal(e.attack,150);}
    if(patch==='revenge'&&e.attack)assert.equal(e.attack,50);
    if(patch==='hunter'){if(e.sp)assert.equal(e.sp,3);if(e.attack)assert.equal(e.attack,50);}
    if(patch==='combo'&&e.attack)assert.ok([50,100].includes(e.attack));
    if(patch==='avenger'){if(e.sp)assert.ok([1,2,3].includes(e.sp));if(e.attack)assert.ok([50,100,150].includes(e.attack));}
   }
   let state=initialPlayback(m.configs);
   for(const frame of frames(m,{reducedMotion:true,version:2}))state=applyFrame(state,frame);
   assert.equal(state.winner,m.winner);
   for(const side of ['white','black'])for(const u of m.teams[side])assert.equal(state.units[u.id].hp,u.hp);
  }
  assert.ok(fired>0,patch+' must activate');
 }
});

test('v5 patch shop grants exactly four gifts, then charges 50 once per purchase; inventory is authoritative',async()=>{
 const {cardShopRequest}=await import('./card-shop.mjs');
 const {normalizeDraft,entryRequest,selectFumblezPair}=await import('./arena-entry.mjs');
 const {streakRequest}=await import('./streak-service.mjs');
 const {ownedPatches}=await import('./card-access.mjs');
 const actor={id:'p',chips:150,name:'P'},other={id:'q',chips:0,name:'Q'},players=[actor,other],map=new Map(),tx={get:async k=>structuredClone(map.get(k)),put:async(k,v)=>map.set(k,structuredClone(v))};
 const buy=(card,expectedCount,free,who=actor)=>cardShopRequest(tx,'players',players,who,{action:'fumblez-shop',mode:'patch-exchange',card,expectedCount,free},{patches:true});
 const read=()=>cardShopRequest(tx,'players',players,actor,{action:'fumblez-shop',mode:'read'},{patches:true});
 assert.equal((await read()).body.freePatches,4);
 assert.equal((await buy('booster',0,false)).status,409);
 assert.equal((await buy('booster',0,true)).body.freePatches,3);
 assert.equal((await buy('booster',0,true)).body.freePatches,3);
 for(const id of ['barrier','reboot','last_stand'])assert.equal((await buy(id,0,true)).status,200);
 assert.equal((await read()).body.freePatches,0);assert.equal(actor.chips,150);
 assert.equal((await buy('berserker',0,true)).status,409);
 for(let i=1;i<4;i++)assert.equal((await buy('booster',i,false)).status,200);
 assert.equal(actor.chips,0);
 assert.equal((await buy('booster',3,false)).status,200);assert.equal(actor.chips,0);
 assert.equal((await buy('booster',4,false)).status,400);
 assert.equal((await buy('hunter',0,false)).status,409);
 assert.equal((await read()).body.patches.booster,4);
 assert.equal(ownedPatches(other).booster,0);
 const team=[{machine:'king',patch:'booster'},{machine:'emperor',patch:'booster'},{machine:'knight',patch:'reboot'},{}];
 assert.throws(()=>normalizeDraft(team,{rulesVersion:4}));
 assert.throws(()=>normalizeDraft(team,{rulesVersion:5,patchInventory:{booster:1,reboot:1}}),/unowned_patch/);
 const input={mode:'save',team,clientRulesVersion:5};
 assert.equal((await entryRequest(tx,other,input,0,{rulesVersion:5})).body.error,'unowned_patch');
 assert.equal((await entryRequest(tx,actor,{...input,clientRulesVersion:4},0,{rulesVersion:5})).body.error,'upgrade_required');
 assert.deepEqual((await entryRequest(tx,actor,input,0,{rulesVersion:5})).body.team,team);
 const call=(who,version,team)=>streakRequest(tx,players,who,{action:'fumblez-streak',mode:'start',clientRulesVersion:version,team},0,{rulesVersion:5,requireClientVersion:true,random:()=>42,id:()=> 'patch-run'});
 assert.equal((await call(other,5,team)).body.error,'unowned_patch');
 assert.equal((await call(actor,4,team)).body.error,'upgrade_required');
 const run=(await call(actor,5,team)).body;assert.equal(run.rulesVersion,5);assert.equal(run.team[0].patch,'booster');
});

test('EXPECT exchange: all item prices at 5 CHIP per EXPECT, no CHIP or reward ledger mutation',async()=>{
 const {expectPrice,exchangeIcon,spendShopPrice}=await import('../player-account.mjs');
 const {changeBackground}=await import('../rear-line-background.mjs');
 const {saveQA}=await import('../rear-line-qa.mjs');
 const {cardShopRequest}=await import('./card-shop.mjs');
 assert.deepEqual([5,10,15,30,50,100,150].map(expectPrice),[1,2,3,6,10,20,30]);
 const p={id:'p',chips:200,expect:100,ownedIcons:[],monthlyChip:{month:'2026-12',earned:500},expectChipDay:{day:'2026-12-14',used:50}},players=[p];
 const tx={put:async()=>{}},buy=(mode,card,extra)=>cardShopRequest(tx,'players',players,p,{action:'fumblez-shop',mode,card,...extra},{patches:true});
 assert.equal(exchangeIcon(p,'king','EXPECT'),null);assert.equal(p.expect,97);
 assert.equal(exchangeIcon(p,'king','EXPECT'),null);assert.equal(p.expect,97);
 assert.equal(changeBackground(p,'exchange','vault',true,'EXPECT'),null);assert.equal(p.expect,67);
 assert.equal(changeBackground(p,'exchange','hangar',true,'EXPECT'),null);assert.equal(p.expect,61);
 assert.equal(saveQA(p,[{question:'dream',answer:5},{question:'reason',answer:7}],15,'EXPECT'),null);assert.equal(p.expect,58);
 assert.equal((await buy('exchange','kur',{currency:'EXPECT'})).status,200);assert.equal(p.expect,38);
 for(const id of ['booster','barrier','reboot','last_stand'])assert.equal((await buy('patch-exchange',id,{expectedCount:0,free:true})).status,200);
 assert.equal(p.expect,38);
 assert.equal((await buy('patch-exchange','booster',{expectedCount:1,free:false,currency:'EXPECT'})).status,200);
 assert.equal(p.expect,28);
 assert.equal((await buy('patch-exchange','booster',{expectedCount:1,free:false,currency:'CHIP'})).status,200);assert.equal(p.expect,28);
 assert.equal(p.chips,200);assert.equal(p.monthlyChip.earned,500);assert.equal(p.expectChipDay.used,50);
 assert.equal(spendShopPrice(p,50,'BOTH'),'invalid_currency');assert.equal(p.chips,200);assert.equal(p.expect,28);
 const poor={chips:100,expect:2};
 assert.equal(exchangeIcon(poor,'king','EXPECT'),'insufficient_expect');assert.deepEqual(poor,{chips:100,expect:2});
 assert.equal(exchangeIcon(poor,'king'),null);assert.equal(poor.chips,85);assert.equal(poor.expect,2);
});

test('CPU customization: legal budget, caps, seeded variety and strong dice choices',async()=>{
 const {cpuCustomization,cpuDiceAllocation,machineStats,normalizeCustomization,customizationBudget,PATCHES}=await import('./engine.mjs');
 for(const machine of Object.keys(ALL_MACHINES))for(let seed=0;seed<100;seed++){
  const c=cpuCustomization(machine,seededRandom(seed));
  assert.ok(c);assert.deepEqual(normalizeCustomization(machine,c),c);assert.ok(customizationBudget(c)===0);
  const unit={machine,customization:c};
  for(let form=1;form<=(machine==='knight'?3:1);form++){
   const stats=machineStats(unit,form);
   assert.ok(Math.max(...stats.attack)>=250);assert.ok(stats.df<=250);
   assert.ok(stats.attack.every(n=>n>=0&&n<=400));
   const d=cpuDiceAllocation(stats.attack,seededRandom(seed));assert.equal(d.reduce((a,b)=>a+b),10);assert.ok(d.every(n=>Number.isInteger(n)&&n>=0&&n<=10));
   for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(stats.attack[i]>stats.attack[j])assert.ok(d[i]>=d[j]);
  }
 }
 const seen=new Set();
 for(let seed=0;seed<100;seed++){
  const options={seed,rulesVersion:6,blackAutoCustomize:true,blackAllowedPilots:PILOTS};
  const result=simulate([],[],options);
  assert.deepEqual(result,simulate([],[],options));
  assert.ok(result.configs.black.every(x=>x.customization&&PATCHES[x.patch]&&PILOTS.includes(x.pilot)));
  assert.ok(result.configs.white.every(x=>!x.patch&&!x.customization));
  for(const x of result.configs.black)seen.add(x.patch);
 }
 assert.equal(seen.size,Object.keys(PATCHES).filter(id=>id!=='zar').length);
 const fixed=simulate([{machine:'king',dice:[0,10,0]}],[],{seed:1,rulesVersion:6,blackAutoCustomize:true});
 assert.deepEqual(fixed.configs.black[0].dice,[0,10,0]);
 assert.throws(()=>simulate([],[],{seed:1,rulesVersion:4,blackAutoCustomize:true}));
 for(let version=1;version<=5;version++){
  const base={seed:42,rulesVersion:version};assert.deepEqual(simulate([],[],base),simulate([],[],{...base,blackAutoCustomize:false}));
 }
});

test('CPU upgrade comparison against identical seeded player configurations',()=>{
 const totals={old:{black:0,white:0,draw:0},upgraded:{black:0,white:0,draw:0}};
 for(let seed=1;seed<=300;seed++){
  const white=completeTeam([],seededRandom(seed*31),{rulesVersion:5});
  const black=completeTeam([],seededRandom(seed*13),{rulesVersion:5}).map(({dice,formDice,...u})=>u);
  for(const [name,auto] of [['old',false],['upgraded',true]]){
   const match=simulate(black,white,{seed,rulesVersion:6,blackAutoCustomize:auto});
   totals[name][match.winner??'draw']++;
  }
 }
 console.log('CPU strength comparison (300 matches each): '+JSON.stringify(totals));
 assert.equal(Object.values(totals.old).reduce((a,b)=>a+b,0),300);
 assert.equal(Object.values(totals.upgraded).reduce((a,b)=>a+b,0),300);
});

test('CPU dice strategy is chosen before combat, includes extreme builds and is opponent-independent',async()=>{
 const {cpuDiceAllocation,cpuCustomization,cycle,machineStats}=await import('./engine.mjs');
 const picks=new Set(),extreme=new Set();
 for(let seed=0;seed<400;seed++){
  picks.add(cpuDiceAllocation([200,400,250],seededRandom(seed)).join(','));
  const c=cpuCustomization('king',seededRandom(seed));
  if(machineStats({machine:'king',customization:c}).attack.some(n=>n<100))extreme.add(seed);
 }
 assert.ok(picks.has('0,10,0'));assert.ok(picks.has('3,4,3'));assert.ok(picks.has('0,8,2'));assert.ok(extreme.size>0);
 const black=[{machine:'king',pilot:'bull'},{machine:'officer',pilot:'gil'},{machine:'guard',pilot:'oath'},{machine:'emperor',pilot:'arts'}];
 const whiteA=completeTeam([],seededRandom(3),{rulesVersion:6}).map(s=>({...s,...(s.machine==='knight'?{formDice:[[10,0,0],[10,0,0],[10,0,0]]}:{dice:[10,0,0]})}));
 const whiteB=whiteA.map(s=>({...s,...(s.machine==='knight'?{formDice:[[0,0,10],[0,0,10],[0,0,10]]}:{dice:[0,0,10]})}));
 for(let seed=1;seed<=50;seed++){
  const opts={seed,rulesVersion:6,blackAutoCustomize:true};
  const a=simulate(black,whiteA,opts),b=simulate(black,whiteB,opts);
  assert.deepEqual(a.configs.black,b.configs.black);
  for(let slot=0;slot<4;slot++){
   const unit=a.configs.black[slot],id='black:'+slot;
   const sequence=m=>m.events.filter(e=>e.type==='roll'&&!e.additional&&!e.rerolled&&e.units.includes(id)).map(e=>e.raw[e.units.indexOf(id)].length);
   const aa=sequence(a),bb=sequence(b),len=Math.min(aa.length,bb.length);
   assert.deepEqual(aa.slice(0,len),bb.slice(0,len));
   for(const seq of [aa,bb]){
    for(let i=0;i+10<=seq.length;i+=10){const counts=[0,0,0];for(const n of seq.slice(i,i+10))counts[n-1]++;assert.deepEqual(counts,unit.dice);}
   }
  }
 }
});

test('v6 both sides use fixed independently shuffled dice bags and preserve player settings',()=>{
 const make=seed=>completeTeam([{machine:'king'},{machine:'officer'},{machine:'guard'},{machine:'emperor'}],seededRandom(seed),{rulesVersion:6});
 const withDice=(team,dice)=>team.map(u=>({...u,dice}));
 const a=make(123),b=make(456);
 const sequence=(match,id)=>match.events.filter(e=>e.type==='roll'&&!e.additional&&!e.rerolled&&e.units.includes(id)).map(e=>e.raw[e.units.indexOf(id)].length);
 for(let seed=1;seed<=40;seed++){
  for(const side of ['black','white']){
   const options={seed,rulesVersion:6,blackAutoCustomize:false};
   const m1=side==='white'?simulate(withDice(a,[10,0,0]),b,options):simulate(a,withDice(b,[10,0,0]),options);
   const m2=side==='white'?simulate(withDice(a,[0,0,10]),b,options):simulate(a,withDice(b,[0,0,10]),options);
   assert.deepEqual(m1.configs[side],m2.configs[side]);
   for(let slot=0;slot<4;slot++){
    const id=side+':'+slot,aa=sequence(m1,id),bb=sequence(m2,id),n=Math.min(aa.length,bb.length);
    assert.deepEqual(aa.slice(0,n),bb.slice(0,n));
    for(const seq of [aa,bb])for(let i=0;i+10<=seq.length;i+=10){
     const counts=[0,0,0];for(const v of seq.slice(i,i+10))counts[v-1]++;
     assert.deepEqual(counts,m1.configs[side][slot].dice);
    }
   }
  }
 }
 const settings=[{machine:'king',dice:[1,2,7],customization:{attack:[-100,0,50],hp:0,sp:0,df:0},patch:'booster'}];
 const m=simulate([],settings,{seed:99,rulesVersion:6,blackAutoCustomize:true,whiteAllowCustomization:true,whiteAllowPatches:true});
 for(const key of ['dice','customization','patch'])assert.deepEqual(m.configs.white[0][key],settings[0][key]);
 assert.ok(m.configs.black.every(u=>u.customization&&u.patch));
 assert.throws(()=>simulate([],[],{seed:1,rulesVersion:5,blackAutoCustomize:true}));
});

test('v6 LAST STAND revives to exactly 150 HP once, including self damage; AVENGER counts actual destruction only',async()=>{
 const {patchDescription}=await import('./engine.mjs');
 const white=[{machine:'officer',pilot:'carly',patch:'last_stand',dice:[0,0,10]},{machine:'emperor',pilot:'anna_leen',patch:'last_stand',dice:[0,0,10]},{machine:'king',pilot:'lala',patch:'last_stand',dice:[0,0,10]},{machine:'guard',pilot:'arts',patch:'avenger',dice:[0,0,10]}];
 let revivals=0,self=0,external=0,low=0,avenger=0,laterDestroy=0;
 for(let seed=1;seed<=250;seed++){
  const m=simulate([],white,{seed,rulesVersion:6,blackAutoCustomize:true,whiteAllowPatches:true});
  let state=initialPlayback(m.configs);
  const destroyed=new Set(),revived=new Set(),lastDamage=new Map();
  for(const frame of frames(m,{reducedMotion:true,version:2})){
   if(frame.kind!=='event'){state=applyFrame(state,frame);continue;}
   const e=frame.event;
   if(e.type==='damage')lastDamage.set(e.to,{event:e,before:state.units[e.to].hp});
   if(e.type==='destroy'){assert.ok(!destroyed.has(e.unit));destroyed.add(e.unit);if(revived.has(e.unit))laterDestroy++;}
   if(e.type==='patch'&&e.patch==='last_stand'){
    assert.ok(e.revived);assert.equal(e.hp,150);assert.ok(!destroyed.has(e.unit));assert.ok(!revived.has(e.unit));
    const d=lastDamage.get(e.unit);assert.equal(d.event.hp,0);assert.ok(d.event.resolvedAmount>=d.before);
    assert.equal(state.units[e.unit].hp,0);assert.equal(state.units[e.unit].destroyed,false);
    revived.add(e.unit);revivals++;if(d.before<150)low++;
    if(d.event.from===d.event.to)self++;else external++;
   }
   if(e.type==='patch'&&e.patch==='avenger'){
    const lost=[...destroyed].filter(id=>id.split(':')[0]===e.unit.split(':')[0]).length;
    if(e.attack!==undefined)assert.equal(e.attack,lost*50);
    if(e.sp!==undefined)assert.equal(e.sp,lost);
    avenger++;
   }
   state=applyFrame(state,frame);
   if(e.type==='patch'&&e.revived){assert.equal(state.units[e.unit].hp,150);assert.equal(state.units[e.unit].destroyed,false);}
  }
  for(const side of ['black','white'])for(const u of m.teams[side]){assert.equal(state.units[u.id].hp,u.hp);assert.equal(state.units[u.id].destroyed,u.hp===0);}
 }
 assert.ok(revivals>0&&self>0&&external>0&&low>0&&avenger>0&&laterDestroy>0,JSON.stringify({revivals,self,external,low,avenger,laterDestroy}));
 assert.match(patchDescription('last_stand',5),/HP50/);assert.match(patchDescription('last_stand',6),/HP150/);
});

test('v7 CPU never wastes random rolls on sacrificed attacks; every machine retains a 300+ threat',async()=>{
 const {strongCpuDiceAllocation,cpuCustomization,machineStats,normalizeCustomization,customizationBudget}=await import('./engine.mjs');
 for(const machine of Object.keys(ALL_MACHINES))for(let seed=0;seed<150;seed++){
  const c=cpuCustomization(machine,seededRandom(seed),{strong:true});
  assert.deepEqual(normalizeCustomization(machine,c),c);assert.ok(customizationBudget(c)===0);
  for(let form=1;form<=(machine==='knight'?3:1);form++){
   const a=machineStats({machine,customization:c},form).attack,d=strongCpuDiceAllocation(a,seededRandom(seed));
   assert.ok(Math.max(...a)>=300);assert.equal(d.reduce((x,y)=>x+y,0),10);
   for(let i=0;i<3;i++){if(d[i])assert.ok(a[i]>=250);for(let j=0;j<3;j++)if(a[i]>a[j])assert.ok(d[i]>=d[j]);}
  }
 }
 const viable=Array.from({length:100},(_,i)=>strongCpuDiceAllocation([100,250,350],seededRandom(i)));assert.ok(viable.every(d=>d[0]===0&&d[2]>=d[1]));assert.ok(viable.some(d=>d[1]>0));assert.ok(viable.some(d=>d[2]===10));
 assert.deepEqual(strongCpuDiceAllocation([50,100,400],seededRandom(1)),[0,0,10]);
 const manual=simulate([{machine:'general',dice:[10,0,0]}],[],{seed:42,rulesVersion:7,blackAutoCustomize:true});
 assert.deepEqual(manual.configs.black[0].dice,[10,0,0]);
});
test('v7 vs v6 upgraded CPU: compare 300 identical opponents and zero-damage attacks; fixed independent dice bags',async()=>{
 const {machineStats}=await import('./engine.mjs');
 const totals={6:{win:0,zero:0,hits:0},7:{win:0,zero:0,hits:0}};
 for(let seed=1;seed<=300;seed++){
  const white=completeTeam([],seededRandom(seed*31),{rulesVersion:6});
  const black=completeTeam([],seededRandom(seed*13),{rulesVersion:6}).map(({dice,formDice,...u})=>u);
  for(const v of [6,7]){
   const m=simulate(black,white,{seed,rulesVersion:v,blackAutoCustomize:true});
   totals[v].win+=m.winner==='black'?1:0;
   for(const e of m.events)if(e.type==='attack'&&e.from.startsWith('black:')){totals[v].hits++;if(e.amount===0)totals[v].zero++;}
   if(v===7){
    for(const u of m.configs.black)for(let f=1;f<=(u.machine==='knight'?3:1);f++){
     const a=machineStats(u,f).attack,d=u.machine==='knight'?u.formDice[f-1]:u.dice;
     assert.ok(d.every((n,i)=>!n||a[i]>=250));
    }
    if(seed<=30){
     const changed=white.map(u=>u.machine==='knight'?{...u,formDice:[[10,0,0],[10,0,0],[10,0,0]]}:{...u,dice:[10,0,0]});
     const other=simulate(black,changed,{seed,rulesVersion:v,blackAutoCustomize:true});
     assert.deepEqual(other.configs.black,m.configs.black);
    }
   }
  }
 }
 console.log('CPU v6/v7 comparison: '+JSON.stringify(totals));
 assert.ok(totals[7].zero/totals[7].hits<totals[6].zero/totals[6].hits,JSON.stringify(totals));
});

test('v7 CPU target strategies are fixed before battle: random, coordinated focus and two distinct pairs',async()=>{
 const {cpuTargetPlan}=await import('./engine.mjs');
 const seen=new Set();
 for(let seed=0;seed<100;seed++){
  const p=cpuTargetPlan(seededRandom(seed));assert.equal(p.length,4);
  if(p.every(x=>x===null)){seen.add('random');continue;}
  assert.ok(p.every(x=>x.length===4&&new Set(x).size===4&&x.every(i=>i>=0&&i<4)));
  const groups=new Map();for(const x of p)groups.set(x.join(','),(groups.get(x.join(','))??0)+1);
  const sizes=[...groups.values()].sort();assert.ok(JSON.stringify(sizes)==='[4]'||JSON.stringify(sizes)==='[2,2]');seen.add(sizes.length===1?'focus':'pairs');
  if(sizes.length===2)assert.equal(new Set(p.map(x=>x[0])).size,2);
 }
 assert.equal(seen.size,3);
 const manual=[{machine:'general',target:[3,1,2,0]}];
 const m=simulate(manual,[],{seed:55,rulesVersion:7,blackAutoCustomize:true});
 assert.deepEqual(m.configs.black[0].target,manual[0].target);
 assert.deepEqual(m.configs.black,simulate(manual,[{machine:'king'}],{seed:55,rulesVersion:7,blackAutoCustomize:true}).configs.black);
});

test('v8 BOOSTER only changes useful effective SP checks, including both sides and exact thresholds',async()=>{
 const {beneficialBoosters,patchDescription}=await import('./engine.mjs');
 for(const w of [0,1])for(let a=0;a<=20;a++)for(let b=0;b<=20;b++)for(const flags of [[false,false],[true,false],[false,true],[true,true]]){
  const before=[a,b],r=beneficialBoosters(before,w,flags),l=1-w;
  let sp=before.slice(),extra=()=>Math.max(0,sp[l]-sp[w]);
  assert.equal(new Set(r.activated).size,r.activated.length);
  for(const i of r.activated){
   assert.ok(flags[i]);const old=extra();sp[i]+=3;
   assert.ok(i===w?extra()<old:extra()>old);
  }
  assert.deepEqual(r.sp,sp);assert.deepEqual(before,[a,b]);
  if(flags.filter(Boolean).length===1){
   const i=flags.indexOf(true),diff=before[l]-before[w];
   assert.equal(r.activated.includes(i),i===w?diff>0:diff+3>0);
  }
 }
 assert.deepEqual(beneficialBoosters([8,3],0,[true,false]),{sp:[8,3],activated:[]});
 assert.deepEqual(beneficialBoosters([5,7],0,[true,false]),{sp:[8,7],activated:[0]});
 assert.deepEqual(beneficialBoosters([8,6],0,[false,true]),{sp:[8,9],activated:[1]});
 assert.deepEqual(beneficialBoosters([8,5],0,[false,true]),{sp:[8,5],activated:[]});
 assert.match(patchDescription('booster',8),/有利になる時だけ/);assert.match(patchDescription('booster',7),/最初の交戦/);
});
test('v8 BOOSTER is conserved through useless duels, triggers once on a real check, and preserves v7 replay',()=>{
 const team=(machines,pilots)=>machines.map((machine,i)=>({machine,pilot:pilots[i],patch:'booster',dice:[10,0,0],target:[0,1,2,3]}));
 const black=team(['general','emperor','officer','soldier'],['bull','arts','oath','jake']);
 const white=team(['guard','king','army','scholar'],['gil','fan','ray','cannon']);
 let attack=0,defense=0,saved=0,unused=0,both=0;
 for(let seed=1;seed<=150;seed++){
  const opts={seed,blackAllowPatches:true,whiteAllowPatches:true};
  const m=simulate(black,white,{...opts,rulesVersion:8});
  const fired=new Set(),duels=new Map(),first=new Set();let pending=[];
  for(const e of m.events){
   if(e.type==='duel'){assert.equal(pending.length,0);for(const id of [e.attacker,e.defender]){duels.set(id,(duels.get(id)??0)+1);first.add(id);}}
   if(e.type==='patch'&&e.patch==='booster'){assert.ok(!fired.has(e.unit));fired.add(e.unit);assert.equal(e.sp,3);pending.push(e);}
   if(e.type==='sp-check'){
    const w=e.units.indexOf(e.winner),l=1-w,sp=e.sp.slice();
    for(const p of pending)sp[e.units.indexOf(p.unit)]-=3;
    if(pending.length===2)both++;
    for(const p of pending){const i=e.units.indexOf(p.unit),before=Math.max(0,sp[l]-sp[w]);sp[i]+=3;const after=Math.max(0,sp[l]-sp[w]);assert.ok(i===w?after<before:after>before);if(i===w)attack++;else defense++;if((duels.get(p.unit)??0)>1)saved++;}
    assert.deepEqual(sp,e.sp);assert.equal(e.extra,Math.max(0,sp[l]-sp[w]));pending=[];
   }
  }
  assert.equal(pending.length,0);
  unused+=first.size-fired.size;
  const old=simulate(black,white,{...opts,rulesVersion:7});
  const firstDuel=old.events.findIndex(e=>e.type==='duel');
  assert.ok(old.events.slice(firstDuel+1,firstDuel+4).some(e=>e.type==='patch'&&e.patch==='booster'));
  if(seed<=10)assert.deepEqual(simulate(black,white,{...opts,rulesVersion:8}),m);
 }
 console.log('BOOSTER v8 checks: '+JSON.stringify({attack,defense,saved,unused,both}));
 assert.ok(attack>0&&defense>0&&saved>0&&unused>0&&both>0);
});

test('v9 BARRIER absorbs up to 150 cumulatively, preserves v8 and never absorbs self damage',async()=>{
 const {patchDescription}=await import('./engine.mjs');
 const white=['officer','king','guard','phantom'].map((machine,i)=>({machine,pilot:['carly','anna_leen','lala','arts'][i],patch:'barrier',dice:[0,0,10]}));
 const black=['general','emperor','soldier','army'].map((machine,i)=>({machine,pilot:['sword','cannon','ray','shield'][i],dice:[0,0,10]}));
 let repeated=0,exhausted=0,self=0,partial=0;
 for(let seed=1;seed<=150;seed++){
  const options={seed,whiteAllowPatches:true};
  const m=simulate(black,white,{...options,rulesVersion:9});
  const remaining=new Map(),counts=new Map();
  for(let i=0;i<m.events.length;i++){
   const e=m.events[i];
   if(e.type==='damage'&&e.from===e.to&&e.to.startsWith('white:')){self++;assert.ok(!(m.events[i-1]?.type==='patch'&&m.events[i-1]?.patch==='barrier'&&m.events[i-1]?.unit===e.to));}
   if(e.type!=='patch'||e.patch!=='barrier')continue;
   const before=remaining.get(e.unit)??150;assert.ok(before>0&&e.reduction>0&&e.reduction<=before);
   assert.equal(e.remaining,before-e.reduction);remaining.set(e.unit,e.remaining);
   counts.set(e.unit,(counts.get(e.unit)??0)+1);
   if(e.remaining===0)exhausted++;else partial++;
   if(counts.get(e.unit)>1)repeated++;
  }
  for(const left of remaining.values())assert.ok(left>=0&&left<=150);
  let state=initialPlayback(m.configs);
  for(const frame of frames(m,{reducedMotion:true,version:2}))state=applyFrame(state,frame);
  for(const side of ['white','black'])for(const u of m.teams[side])assert.equal(state.units[u.id].hp,u.hp);
  if(seed<=20){
   const old=simulate(black,white,{...options,rulesVersion:8});
   const fired=new Set();
   for(const e of old.events.filter(e=>e.type==='patch'&&e.patch==='barrier')){assert.ok(!fired.has(e.unit));fired.add(e.unit);assert.equal(e.remaining,undefined);}
   assert.deepEqual(simulate(black,white,{...options,rulesVersion:9}),m);
   const noPatch=white.map(({patch,...u})=>u);
   assert.deepEqual(simulate(black,noPatch,{seed,rulesVersion:9}),simulate(black,noPatch,{seed,rulesVersion:8}));
  }
 }
 console.log('BARRIER v9 checks: '+JSON.stringify({repeated,exhausted,self,partial}));
 assert.ok(repeated>0&&exhausted>0&&self>0&&partial>0);
 assert.match(patchDescription('barrier',9),/累計150/);assert.match(patchDescription('barrier',8),/最初/);
});

test('local CPU manual setup honors free explicit customization, patches and stock/no patch; ranked auto is unchanged',()=>{
 const customization={attack:[0,0,-100],hp:0,sp:1,df:0};
 const black=[{machine:'king',pilot:'bull',customization,patch:'barrier',dice:[10,0,0],target:[0,1,2,3]},{machine:'emperor',pilot:'gil',customization:null,patch:null},{machine:'general',pilot:'fan'},{machine:'guard',pilot:'oath',patch:'barrier'}];
 const opts={seed:42,rulesVersion:9,blackAutoCustomize:true,blackAllowCustomization:true,blackAllowPatches:true};
 const m=simulate(black,[],{...opts,blackManualSetup:true});
 assert.deepEqual(m.configs.black[0].customization,customization);
 assert.equal(m.configs.black[0].patch,'barrier');assert.deepEqual(m.configs.black[0].dice,[10,0,0]);assert.deepEqual(m.configs.black[0].target,[0,1,2,3]);
 assert.equal(m.configs.black[1].customization,undefined);assert.equal(m.configs.black[1].patch,undefined);
 assert.ok(m.configs.black[2].patch);assert.equal(m.configs.black[3].patch,'barrier');
 const stripped=black.map(({customization,patch,...s})=>s);
 const auto=simulate(stripped,[],opts);
 assert.deepEqual(simulate(black,[],opts),auto);
 assert.deepEqual(simulate(stripped,[],{...opts,blackManualSetup:true}),auto);
 assert.deepEqual(simulate(black,[],{...opts,blackManualSetup:true}),m);
 assert.throws(()=>simulate([{machine:'king',patch:'bad'}],[],{...opts,blackManualSetup:true}),/invalid_patch/);
 assert.throws(()=>simulate([{machine:'king',customization:{...customization,sp:3}}],[],{...opts,blackManualSetup:true}),/invalid_customization_budget/);
});

test('v10 Berserker activates once at surviving HP <=200, persists through healing, and randomizes targets',async()=>{
 const {patchDescription,machineStats}=await import('./engine.mjs');
 const {initialPlayback,applyFrame,frames}=await import('./playback.mjs');
 const target=[1,0,2,3],white=[{machine:'knight',pilot:'bull_alt',forms:[0,0,10],formDice:[[0,0,10],[10,0,0],[0,10,0]],target,patch:'berserker',customization:{attack:[-250,-300,-50],hp:0,sp:5,df:100}},{machine:'knight',pilot:'kur',forms:[0,0,10],formDice:[[0,0,10],[10,0,0],[0,10,0]],target,patch:'berserker',customization:{attack:[-250,-300,-50],hp:0,sp:5,df:100}},{machine:'emperor',pilot:'codename1',dice:[10,0,0],target,patch:'reboot'},{machine:'emperor',pilot:'emperor_alt',dice:[10,0,0],target,patch:'reboot'}];
 const opts={whiteAllowPatches:true,whiteAllowCustomization:true,blackAutoCustomize:true};
 let activations=0,healed=0,boostAfterHeal=0,randomized=0;
 for(let seed=1;seed<=150;seed++){
  const m=simulate([],white,{...opts,seed,rulesVersion:10}),old=simulate([],white,{...opts,seed,rulesVersion:9});
  assert.deepEqual(m,simulate([],white,{...opts,seed,rulesVersion:10}));
  assert.ok(old.events.every(e=>!e.berserkStarted));
  const active=new Set(),hp=Object.fromEntries([...m.configs.white.map((u,i)=>['white:'+i,machineStats(u).hp]),...m.configs.black.map((u,i)=>['black:'+i,machineStats(u).hp])]);
  for(const e of m.events){
   if(e.type==='damage')hp[e.to]=e.hp;
   if(e.type==='heal'){hp[e.unit]=e.hp;if(active.has(e.unit)&&e.hp>200)healed++;}
   if(e.type==='patch'&&e.berserkStarted){assert.ok(hp[e.unit]>0&&hp[e.unit]<=200);assert.ok(!active.has(e.unit));assert.equal(e.attack,150);assert.equal(e.sp,3);active.add(e.unit);activations++;}
   if(e.type==='patch'&&e.revived)hp[e.unit]=e.hp;
   if(e.type==='destroy')hp[e.unit]=0;
   if(e.type==='attack'&&active.has(e.from)&&hp[e.from]>200){assert.equal(e.patchAttack,150);boostAfterHeal++;}
   if(e.type==='duel'&&active.has(e.attacker)&&e.attacker.startsWith('white:')){const preferred=target.map(i=>'black:'+i).find(id=>hp[id]>0);if(preferred&&e.defender!==preferred)randomized++;}
  }
  let state=initialPlayback(m.configs);for(const f of frames(m,{reducedMotion:true}))state=applyFrame(state,f);
  for(const id of active)assert.equal(state.units[id].berserk,true);
 }
 assert.ok(activations>0&&healed>0&&boostAfterHeal>0&&randomized>0);
 assert.match(patchDescription('berserker',9),/HP100/);assert.match(patchDescription('berserker',10),/HP200.*解除されない/);
});


test('v11 ZAR sacrifice, revival and AVENGER four stages',async()=>{
 const {simulate,patchIds,validatePatches}=await import('./engine.mjs');
 assert.equal(patchIds(10).includes('zar'),false);assert.equal(patchIds(11).includes('zar'),true);
 assert.throws(()=>validatePatches([{machine:'knight',patch:'zar'}],{rulesVersion:10,allowPatches:true}),/invalid_patch/);
 const k={machine:'knight',forms:[0,0,10],formDice:[[0,0,10],[10,0,0],[0,10,0]],target:[1,0,2,3],patch:'zar',customization:{attack:[-250,-300,-50],hp:0,sp:6,df:0}};
 const w=[{...k,pilot:'bull_alt'},{...k,pilot:'kur'},{machine:'emperor',pilot:'codename1',patch:'avenger',dice:[10,0,0],customization:{attack:[-50,-300,-350],hp:0,sp:5,df:200}},{machine:'emperor',pilot:'emperor_alt',patch:'zar',dice:[5,5,0],customization:{attack:[100,-50,-350],hp:0,sp:2,df:0}}];
 let awaken=0,stage4=0;
 for(let seed=1;seed<=200;seed++){
  const m=simulate([],w,{seed,rulesVersion:11,whiteAllowPatches:true,whiteAllowCustomization:true,blackAutoCustomize:true});
  const a=m.events.filter(e=>e.type==='patch'&&e.zar&&e.unit.startsWith('white:'));
  assert.ok(a.length<=1);
  if(a.length){awaken++;const z=a[0];assert.equal(z.sacrificed.length,2);assert.equal(z.attack,150);assert.equal(z.sp,5);assert.equal(z.df,250);assert.equal(z.hp,z.unit==='white:3'?600:700);assert.deepEqual(z.lostForms,[]);for(const id of z.sacrificed)assert.ok(m.events.some(e=>e.type==='destroy'&&e.unit===id&&e.sacrifice));}
  if(m.events.some(e=>e.type==='attack'&&e.from==='white:2'&&e.patchAttack===200))stage4++;
 }
 assert.ok(awaken>0);assert.ok(stage4>0);
});


test('v12 auto CPU has viable 1/2/3-dice builds and actual roll diversity',async()=>{
 const {simulate,machineStats,normalizeCustomization}=await import('./engine.mjs');
 const counts=[0,0,0],primary=[0,0,0];let allThreeOnly=0;
 for(let seed=1;seed<=300;seed++){
  const opts={seed,rulesVersion:12,blackAutoCustomize:true};const m=simulate([],[],opts);
  if(seed<=5)assert.deepEqual(m,simulate([],[],opts));
  for(const u of m.configs.black){if(u.customization)normalizeCustomization(u.machine,u.customization);const ds=u.machine==='knight'?u.formDice:[u.dice];for(let j=0;j<ds.length;j++){const a=machineStats(u,j+1).attack;const d=ds[j];for(let i=0;i<3;i++){if(d[i])assert.ok(a[i]>=250,JSON.stringify({u,a,d}));}primary[d.indexOf(Math.max(...d))]++;}}
  const used=new Set();for(const e of m.events)if(e.type==='roll'&&!e.additional&&!e.discarded)for(let i=0;i<e.units.length;i++)if(e.units[i].startsWith('black:')&&e.raw[i]){const n=e.raw[i].length;counts[n-1]++;used.add(n);}
  if(used.size===1&&used.has(3))allThreeOnly++;
 }
 const total=counts.reduce((a,b)=>a+b,0);assert.ok(counts.every(n=>n/total>.18),JSON.stringify(counts));assert.ok(primary.every(n=>n>150),JSON.stringify(primary));assert.ok(allThreeOnly<18,String(allThreeOnly));
 const explicit=simulate([{machine:'general',dice:[10,0,0]}],[],{seed:42,rulesVersion:12,blackAutoCustomize:true});assert.deepEqual(explicit.configs.black[0].dice,[10,0,0]);
});


test('v12 streak uses new CPU setup for new runs and preserves pending v11 battle and score',async()=>{
 const {streakRequest,streakKey}=await import('./streak-service.mjs');
 const {simulate,completeTeam,seededRandom}=await import('./engine.mjs');
 const {allowedCpuPilots}=await import('./card-access.mjs');
 const p={id:'p',name:'P'},map=new Map(),tx={get:async k=>structuredClone(map.get(k)),put:async(k,v)=>map.set(k,structuredClone(v))};
 const team=completeTeam([],seededRandom(42),{rulesVersion:11});const old={team,rulesVersion:11,best:17,bestTeam:team,bestRulesVersion:11,current:5,last:null,cpuAllowedPilots:allowedCpuPilots(p),pending:{id:'old',seed:123,winner:'white',rulesVersion:11,cpuAllowedPilots:allowedCpuPilots(p),checkpoint:{cursor:8,reduced:true,version:2}}};map.set(streakKey(p.id),structuredClone(old));
 const call=(mode,extra={},clientRulesVersion=12)=>streakRequest(tx,[p],p,{action:'fumblez-streak',mode,clientRulesVersion,...extra},1000,{rulesVersion:12,requireClientVersion:true,random:()=>42,id:()=> 'new'});
 const resumed=await call('next');assert.equal(resumed.status,200);assert.equal(resumed.body.pending.rulesVersion,11);assert.deepEqual(resumed.body.pending.checkpoint,old.pending.checkpoint);assert.deepEqual(map.get(streakKey(p.id)),old);
 assert.equal((await call('finish',{id:'old'})).body.current,6);assert.equal((await call('next')).body.pending.rulesVersion,11);
 await call('end');assert.equal((await call('start',{team},11)).body.error,'upgrade_required');
 const fresh=await call('start',{team});assert.equal(fresh.status,200);assert.equal(fresh.body.rulesVersion,12);assert.equal(fresh.body.pending.rulesVersion,12);assert.equal(fresh.body.best,17);assert.equal(fresh.body.bestRulesVersion,11);
 const saved=map.get(streakKey(p.id));assert.equal(saved.pending.winner,simulate([],saved.team,{seed:saved.pending.seed,rulesVersion:12,blackAutoCustomize:true,whiteAllowCustomization:true,whiteAllowPatches:true,blackAllowedPilots:saved.pending.cpuAllowedPilots}).winner);
 assert.deepEqual((await call('next')).body,fresh.body);
});

test('v13 dice tiers, equal customization, and legacy customization migration',async()=>{
 const {judge,normalizeCustomization,migrateCustomization,machineStats,cpuCustomization,beneficialBoosters}=await import('./engine.mjs');
 assert.equal(judge([2],[2,3,4],12).winner,0);
 assert.equal(judge([2],[2,3,4],13).winner,1);
 assert.equal(judge([2],[2,3,6],13).winner,0);
 assert.deepEqual(beneficialBoosters([1,10],0,[true,true],13).activated,[]);
 assert.deepEqual(beneficialBoosters([4,5],0,[false,true],13).activated,[1]);
 assert.doesNotThrow(()=>normalizeCustomization('king',{attack:[-50,0,0],hp:0,sp:1,df:0},13));
 assert.throws(()=>normalizeCustomization('king',{attack:[-50,0,0],hp:0,sp:1,df:0},12));
 for(const machine of Object.keys(ALL_MACHINES))for(let seed=1;seed<=30;seed++){
  const old=cpuCustomization(machine,seededRandom(seed),{strong:true,diverse:true,rulesVersion:12});
  const upgraded=migrateCustomization(machine,old);
  const a=machineStats({machine,customization:old}),b=machineStats({machine,customization:upgraded});
  assert.equal(a.hp,b.hp);assert.equal(a.sp,b.sp);assert.equal(a.df,b.df);
  assert.ok(b.attack.every((v,i)=>v>=a.attack[i]));
  normalizeCustomization(machine,upgraded,13);
 }
});

test('v13 battle events preserve caps and replay HP, RAGE and ACCEL',async()=>{
 const {displayedSpeed}=await import('./playback.mjs');let accel=0,rage=0,self=0,zar=0;
 for(let seed=1;seed<=200;seed++){
  const opts={seed,rulesVersion:13,blackAutoCustomize:true},m=simulate([],[],opts);
  assert.ok(m.winner);
  if(seed<=5)assert.deepEqual(m,simulate([],[],opts));
  let state=initialPlayback(m.configs,13);
  for(const f of frames(m,{reducedMotion:true,version:2})){
   const ev=f.event;
   if(ev?.type==='sp-check')assert.ok([0,3,6].includes(ev.extra));
   if(ev?.type==='duel')assert.ok(ev.actions>=1&&ev.actions<=3&&ev.step<ev.actions);
   if(ev?.type==='accel'){assert.equal(ev.gain,2);accel++;}
   if(ev?.type==='rage-gain'){assert.ok(ev.gain>0);rage++;if(ev.self)self++;}
   if(ev?.zar){assert.equal(ev.attack,100);assert.equal(ev.sp,3);assert.equal(ev.df,250);assert.ok(ev.sacrificed.length<=1);zar++;}
   state=applyFrame(state,f);
   for(const u of Object.values(state.units))assert.ok(Number.isFinite(displayedSpeed(state,u.id)));
  }
  for(const u of Object.values(m.teams).flat()){
   assert.equal(state.units[u.id].hp,u.hp);
   assert.equal(state.units[u.id].accel??0,u.accel);
   assert.equal(state.units[u.id].rage??0,u.rage);
  }
 }
 assert.ok(accel>0&&rage>0&&self>0&&zar>0);
});

test('v13 ZAR inherits TRAAM HP for newly covered living neighbors and replays it',async()=>{
 const {machineStats}=await import('./engine.mjs');
 const white=[{machine:'general',pilot:'leader',patch:'zar',dice:[0,0,10]},{machine:'king',pilot:'jake',dice:[10,0,0]},{machine:'emperor',pilot:'bull',dice:[10,0,0]},{machine:'castle',pilot:'traam',dice:[10,0,0]}];
 let covered=0;
 for(let seed=1;seed<=400&&covered<5;seed++){
  const m=simulate([],white,{seed,rulesVersion:13,whiteAllowPatches:true,blackAutoCustomize:true});
  const index=m.events.findIndex(e=>e.type==='patch'&&e.zar&&e.unit==='white:0'&&e.inherited==='traam');
  if(index<0)continue;
  const z=m.events[index];assert.deepEqual(z.sacrificed,['white:3']);assert.equal(z.hp,machineStats(m.configs.white[0]).hp+150);
  assert.deepEqual(m.events[index+1],{type:'destroy',unit:'white:3',sacrifice:true});
  const h=m.events.slice(index+2).find(e=>e.type==='heal'&&e.unit==='white:1'&&e.source==='white:3');assert.ok(h);assert.equal(h.amount,50);covered++;
  let s=initialPlayback(m.configs,13);for(const frame of frames(m,{reducedMotion:true,version:2}))s=applyFrame(s,frame);
  for(const u of Object.values(m.teams).flat())assert.equal(s.units[u.id].hp,u.hp);
 }
 assert.ok(covered>0,'TRAAM inheritance must be observed');
});

test('v14 ZAR preserves broken Knight forms while v13 restores them',async()=>{
 const {patchDescription}=await import('./engine.mjs');
 assert.match(patchDescription('zar',14),/復活しない/);
 assert.match(patchDescription('zar',13),/全形態復活/);
 let witnessed=0,legacy=0;
 for(const form of [2,3])for(let seed=1;seed<=500;seed++){
  const white=[{machine:'knight',pilot:'bull',patch:'zar',forms:form===2?[0,10,0]:[0,0,10],formDice:[[0,0,10],[0,0,10],[0,0,10]]},{machine:'king',pilot:'jake'},{machine:'emperor',pilot:'oath'},{machine:'castle',pilot:'gil'}];
  const opts={seed,whiteAllowPatches:true,blackAutoCustomize:true};
  for(const rulesVersion of [13,14]){
   const m=simulate([],white,{...opts,rulesVersion});
   const i=m.events.findIndex(e=>e.type==='patch'&&e.zar&&e.unit==='white:0');
   if(i<0)continue;
   const lost=m.events.slice(0,i).filter(e=>e.type==='form-break'&&e.unit==='white:0').map(e=>e.lost);
   if(!lost.length)continue;
   const z=m.events[i];assert.deepEqual(z.lostForms,rulesVersion===14?lost:[]);
   if(rulesVersion===13){legacy++;continue;}
   witnessed++;
   assert.ok(!m.events.slice(i+1).some(e=>e.type==='form'&&e.unit==='white:0'&&lost.includes(e.form)));
   let s=initialPlayback(m.configs,rulesVersion);
   for(const frame of frames(m,{reducedMotion:true,version:2})){
    s=applyFrame(s,frame);
    if(frame.event===z)assert.deepEqual(s.units['white:0'].lostForms,lost);
   }
   for(const u of Object.values(m.teams).flat())assert.deepEqual(s.units[u.id].lostForms,u.lostForms);
  }
  if(witnessed>=20&&legacy>=20)break;
 }
 assert.ok(witnessed>0);assert.ok(legacy>0);
});

test('v13 TRAAM own ZAR awakening preserves adjacent HP until final defeat',()=>{
 const white=[{machine:'general',pilot:'traam',patch:'zar',dice:[0,0,10]},{machine:'king',pilot:'jake',patch:'barrier',dice:[10,0,0]},{machine:'emperor',pilot:'bull',dice:[10,0,0]},{machine:'castle',pilot:'oath',dice:[10,0,0]}];
 let awaken=0,finalLoss=0;
 for(let seed=1;seed<=500;seed++){
  const m=simulate([],white,{seed,rulesVersion:13,whiteAllowPatches:true,blackAutoCustomize:true});
  const i=m.events.findIndex(e=>e.type==='patch'&&e.zar&&e.unit==='white:0');
  if(i<0)continue;
  awaken++;assert.deepEqual(m.events[i].sacrificed,['white:3']);
  const j=m.events.findIndex((e,k)=>k>i&&e.type==='destroy'&&e.unit==='white:0');
  const isLoss=e=>e.type==='damage'&&e.kind==='traam-loss'&&e.to==='white:1';
  const isGrant=e=>e.type==='heal'&&e.unit==='white:1'&&e.source==='white:0';
  assert.ok(!m.events.slice(0,j<0?undefined:j).some(e=>isLoss(e)||isGrant(e)),'TRAAM awakening must not cycle adjacent HP');
  let s=initialPlayback(m.configs,13);
  for(const frame of frames(m,{reducedMotion:true,version:2})){
   const e=frame.event;
   if(e===m.events[i]){const hp=s.units['white:1'].hp;s=applyFrame(s,frame);assert.equal(s.units['white:1'].hp,hp);continue;}
   if(j>=0&&e===m.events[j]&&s.units['white:1'].hp>0){
    assert.ok(m.events.slice(j+1).some(isLoss));finalLoss++;
   }
   s=applyFrame(s,frame);
  }
  for(const u of Object.values(m.teams).flat())assert.equal(s.units[u.id].hp,u.hp);
 }
 assert.ok(awaken>0);assert.ok(finalLoss>0);
});

test('v13 TRAAM loss is a non-attack HP reduction, lethal effects resolve and replay agrees',()=>{
 let losses=0,lethal=0,revived=0;
 const white=[{machine:'general',pilot:'traam',dice:[0,0,10]},{machine:'king',pilot:'jake',patch:'last_stand',dice:[10,0,0]},{machine:'emperor',pilot:'bull',patch:'avenger',dice:[10,0,0]},{machine:'castle',pilot:'oath',dice:[10,0,0]}];
 for(let seed=1;seed<=500;seed++){
  const m=simulate([],white,{seed,rulesVersion:13,whiteAllowPatches:true,blackAutoCustomize:true});
  let s=initialPlayback(m.configs,13);
  for(const frame of frames(m,{reducedMotion:true,version:2})){
   const e=frame.event;
   if(e?.type==='damage'&&e.kind==='traam-loss'){
    assert.equal(e.from,e.to);assert.equal(e.resolvedAmount,50);assert.equal(e.amount,Math.min(50,s.units[e.to].hp));assert.equal(e.hp,Math.max(0,s.units[e.to].hp-50));losses++;
    const i=m.events.indexOf(e),next=m.events[i+1];
    assert.notEqual(next?.type,'rage-gain');
    if(e.hp===0){lethal++;assert.ok(next?.type==='destroy'||next?.type==='patch');if(next?.revived&&!next?.zar)revived++;}
   }
   s=applyFrame(s,frame);
  }
  for(const u of Object.values(m.teams).flat()){assert.equal(s.units[u.id].hp,u.hp);assert.equal(s.units[u.id].rage??0,u.rage);}
 }
 assert.ok(losses>0);assert.ok(lethal>0);
});

test('v13 invalid saved customization permits recovery without touching the original on read',async()=>{
 const {entryRequest,entryKey,selectFumblezPair}=await import('./arena-entry.mjs');
 const p={id:'p',name:'P'},q={id:'q',name:'Q'},key=entryKey(p.id);
 const invalid={version:1,ready:true,team:[{machine:'king',pilot:'leader',customization:{attack:[-50,0,0],hp:999,sp:0,df:0}},{machine:'general'},{},{}],revision:4,updatedAt:1};
 const map=new Map([[key,structuredClone(invalid)]]),tx={get:async k=>structuredClone(map.get(k)),put:async(k,v)=>map.set(k,structuredClone(v))};
 const call=(mode,extra={})=>entryRequest(tx,p,{mode,clientRulesVersion:13,...extra},10,{rulesVersion:13});
 const read=await call('read');assert.equal(read.status,200);assert.equal(read.body.recoveryRequired,true);assert.equal(read.body.ready,false);
 assert.deepEqual(read.body.team,[{machine:'king',pilot:'leader'},{machine:'general'},{},{}]);assert.deepEqual(map.get(key),invalid);
 assert.equal(selectFumblezPair([p,q],{p:10,q:10},{p:invalid,q:{version:1,ready:true,revision:1,team:[{},{},{},{}]}},10,{rulesVersion:13}),null);
 assert.equal((await call('enable')).status,409);assert.deepEqual(map.get(key),invalid);
 const disabled=await call('disable');assert.equal(disabled.status,200);assert.deepEqual(map.get(key).team,invalid.team);assert.equal(map.get(key).ready,false);
 const restored=await call('save',{team:read.body.team});assert.equal(restored.status,200);assert.equal(restored.body.recoveryRequired,undefined);assert.equal(restored.body.ready,false);assert.deepEqual(map.get(key).team,read.body.team);
 assert.equal((await call('enable')).body.ready,true);
 map.set(key,{...invalid,team:null});const malformed=await call('read');assert.equal(malformed.status,200);assert.equal(malformed.body.recoveryRequired,true);assert.deepEqual(malformed.body.team,[{},{},{},{}]);assert.equal(map.get(key).team,null);
 assert.equal((await call('save',{team:[{machine:'king',customization:invalid.team[0].customization},{},{},{}]})).status,400);assert.equal(map.get(key).team,null);
});

test('v13 free practice and owned arena entry, shop prices and old pending protection',async()=>{
 const {streakRequest,streakKey}=await import('./streak-service.mjs');
 const {entryRequest}=await import('./arena-entry.mjs');
 const {cardShopRequest,cardWallet}=await import('./card-shop.mjs');
 const {allowedCpuPilots}=await import('./card-access.mjs');
 const p={id:'p',name:'P',chips:200,expect:100,fumblezFreePatchesUsed:4},players=[p],map=new Map(),tx={get:async k=>structuredClone(map.get(k)),put:async(k,v)=>map.set(k,structuredClone(v))};
 const team=[{machine:'king',pilot:'kur',patch:'zar',customization:{attack:[-50,0,0],hp:0,sp:1,df:0}},{},{},{}];
 const call=(mode,extra={})=>streakRequest(tx,players,p,{action:'fumblez-streak',mode,clientRulesVersion:13,...extra},100,{rulesVersion:13,requireClientVersion:true,random:()=>42,id:()=> 'new'});
 const fresh=await call('start',{team});assert.equal(fresh.status,200);assert.equal(fresh.body.team[0].pilot,'kur');assert.equal(fresh.body.team[0].patch,'zar');assert.deepEqual(fresh.body.pending.cpuAllowedPilots,ALL_PILOTS);
 const entry=()=>entryRequest(tx,p,{mode:'save',team,clientRulesVersion:13},100,{rulesVersion:13});
 assert.equal((await entry()).status,400);
 const oldTeam=completeTeam([],seededRandom(1),{rulesVersion:12}),pool=allowedCpuPilots(p,12);
 const old={team:oldTeam,rulesVersion:12,best:7,bestTeam:oldTeam,bestRulesVersion:12,current:4,last:null,cpuAllowedPilots:pool,pending:{id:'old',seed:12,winner:'white',rulesVersion:12,cpuAllowedPilots:pool,checkpoint:{cursor:5,reduced:true,version:2}}};
 map.set(streakKey(p.id),structuredClone(old));const next=await call('next');assert.equal(next.body.pending.id,'old');assert.deepEqual(map.get(streakKey(p.id)),old);
 const buy=(mode,card,extra={},versioned=true)=>cardShopRequest(tx,'players',players,p,{action:'fumblez-shop',mode,card,...extra,...(versioned?{clientRulesVersion:13}:{})},{patches:true,rulesVersion:13});
 assert.equal(cardWallet(p,{rulesVersion:13}).price,50);assert.equal(cardWallet(p,{rulesVersion:13}).expectPrice,10);assert.equal(cardWallet(p,{rulesVersion:13}).patchExpectPrice,10);
 p.expect=9;assert.equal((await buy('exchange','kur',{currency:'EXPECT'})).status,409);assert.equal(p.expect,9);assert.equal((await buy('patch-exchange','zar',{expectedCount:0,free:false,currency:'EXPECT'})).status,409);assert.equal(p.expect,9);p.expect=100;
 assert.equal((await buy('exchange','kur',{currency:'EXPECT'},false)).status,409);assert.equal(p.expect,100);
 assert.equal((await buy('exchange','kur',{currency:'EXPECT'})).status,200);assert.equal(p.expect,90);
 assert.equal((await buy('patch-exchange','zar',{expectedCount:0,free:false,currency:'EXPECT'})).status,200);assert.equal(p.expect,80);
 assert.equal((await buy('patch-exchange','zar',{expectedCount:1,free:false,currency:'CHIP'})).status,200);assert.equal(p.chips,150);
 assert.equal((await entry()).status,200);
});

test('v14 patch upgrades have consistent replay, bounded charges and visible rule text',async()=>{
 const {PATCHES,patchDescription,machineStats}=await import('./engine.mjs');
 const roster=['emperor','knight','guard','king'];
 for(const patch of Object.keys(PATCHES)){
  assert.ok(patchDescription(patch,14).length>0);
  let observed=0;
  for(let seed=1;seed<=60;seed++){
   const m=simulate([],roster.map(machine=>({machine,patch})),{seed,rulesVersion:14,whiteAllowPatches:true,blackAutoCustomize:true});
   const events=m.events.filter(e=>e.type==='patch'&&e.patch===patch&&e.unit.startsWith('white:'));
   observed+=events.length;
   for(let i=0;i<4;i++){
    const id='white:'+i,es=events.filter(e=>e.unit===id);
    if(patch==='barrier')assert.ok(es.reduce((sum,e)=>sum+(e.reduction??0),0)<=500);
    if(patch==='reboot')assert.ok(es.filter(e=>e.discarded).length<=2);
    if(patch==='booster'){const used=es.filter(e=>e.forcedExtra).map(e=>e.forcedExtra);assert.deepEqual(used,[9,6].slice(0,used.length));}
    if(patch==='last_stand')for(const e of es.filter(e=>e.revived))assert.equal(e.hp,Math.ceil(machineStats(m.configs.white[i]).hp/100)*50);
    if(patch==='berserker')for(const e of es.filter(e=>e.berserkStarted)){assert.ok(e.hp<=300);assert.equal(e.attack,250);assert.equal(e.sp,5);}
    if(patch==='limit_break')for(const e of es.filter(e=>e.attack))assert.equal(e.attack%150,0);
    if(patch==='combo')for(const e of es.filter(e=>e.attack))assert.equal(e.attack%100,0);
    if(patch==='hunter')for(const e of es){if(e.sp)assert.equal(e.sp,10);if(e.attack)assert.equal(e.attack,150);}
   }
   let state=initialPlayback(m.configs,14);
   for(const frame of frames(m,{reducedMotion:true,version:2}))state=applyFrame(state,frame);
   for(const u of Object.values(m.teams).flat())assert.equal(state.units[u.id].hp,u.hp);
  }
  assert.ok(observed>0,patch+' must activate');
 }
});

test('v14 ZAR inherits donor action-order SP including ACCEL and AVENGER, legacy fixed SP retained',async()=>{
 const {machineStats,patchDescription}=await import('./engine.mjs');
 const {displayedSpeed}=await import('./playback.mjs');
 const white=[{machine:'knight',pilot:'bull',patch:'zar',dice:[0,0,10]},{machine:'king',pilot:'jake',dice:[10,0,0]},{machine:'emperor',pilot:'oath',dice:[10,0,0]},{machine:'general',pilot:'gil',patch:'avenger',dice:[0,0,10],customization:{attack:[-250,-300,50],hp:0,sp:10,df:0}}];
 let seen=0,accelerated=0,legacy=0;
 assert.match(patchDescription('zar',14),/生贄の現在SP/);
 for(let seed=1;seed<=250;seed++){
  for(const rulesVersion of [13,14]){
   const m=simulate([],white,{seed,rulesVersion,whiteAllowPatches:true,whiteAllowCustomization:true,blackAutoCustomize:true});
   let state=initialPlayback(m.configs,rulesVersion),awakened=false;
   for(const frame of frames(m,{reducedMotion:true,version:2})){
    const e=frame.event;
    if(e?.type==='patch'&&e.zar&&e.unit==='white:0'){
     const donor=state.units[e.sacrificed[0]];assert.equal(donor.id,'white:3');
     const old=displayedSpeed(state,e.unit);
     if(rulesVersion===14){
      const expected=displayedSpeed(state,donor.id)+3;
      assert.equal(e.sp,expected);assert.equal(e.sacrificeSP,expected);seen++;
      if(donor.accel>0)accelerated++;
     }else{assert.equal(e.sp,3);assert.equal(e.sacrificeSP,undefined);legacy++;}
     state=applyFrame(state,frame);
     assert.equal(displayedSpeed(state,e.unit),old+e.sp);
     awakened=true;
    }else state=applyFrame(state,frame);
   }
   if(awakened)for(const u of Object.values(m.teams).flat())assert.equal(state.units[u.id].hp,u.hp);
  }
  if(seen>=10&&accelerated>=3&&legacy>=10)break;
 }
 assert.ok(seen>0&&accelerated>0&&legacy>0,'must witness accelerated donor and legacy awakening');
});

test('v15 BOOSTER forces checks on dice loss regardless of SP or Fumble, never on a win; v14 unchanged',async()=>{
 const {patchDescription}=await import('./engine.mjs');
 assert.match(patchDescription('booster',15),/SP差やFumbleに関係なく/);
 assert.match(patchDescription('booster',14),/通常追加ロール/);
 const white=['king','knight','emperor','guard'].map(machine=>({machine,patch:'booster',dice:[10,0,0]}));
 const black=['general','king','emperor','guard'].map(machine=>({machine,dice:[0,0,10]}));
 let lower=0,higher=0,equal=0,fumble=0,second=0,legacy=0;
 for(let seed=1;seed<=200;seed++){
  for(const rulesVersion of [14,15]){
   const m=simulate(black,white,{seed,rulesVersion,whiteAllowPatches:true});
   const used=new Map();let lastRoll=null;
   for(let i=0;i<m.events.length;i++){
    const e=m.events[i];
    if(e.type==='duel')lastRoll=null;
    if(e.type==='roll'&&!e.additional)lastRoll=e;
    if(e.type!=='patch'||e.patch!=='booster'||e.forcedExtra===undefined)continue;
    const n=used.get(e.unit)??0;assert.ok(n<2);assert.equal(e.forcedExtra,n?6:9);used.set(e.unit,n+1);
    const check=m.events[i+1];assert.equal(check.type,'sp-check');assert.notEqual(check.winner,e.unit);assert.equal(check.extra,e.forcedExtra);
    const k=check.units.indexOf(e.unit),gap=check.sp[k]-check.sp[1-k];
    if(rulesVersion===14){assert.ok(gap>0);legacy++;continue;}
    if(gap<0)lower++;else if(gap===0)equal++;else higher++;
    if(n===1)second++;
    if(lastRoll?.values?.[k]?.includes(6))fumble++;
   }
   if(rulesVersion===15){let state=initialPlayback(m.configs,15);for(const frame of frames(m,{reducedMotion:true,version:2}))state=applyFrame(state,frame);for(const u of Object.values(m.teams).flat())assert.equal(state.units[u.id].hp,u.hp);}
  }
  if(lower&&higher&&equal&&fumble&&second&&legacy)break;
 }
 assert.ok(lower&&higher&&equal&&fumble&&second&&legacy,JSON.stringify({lower,higher,equal,fumble,second,legacy}));
});

test('v15 BOOSTER duel with both equipped activates only the dice loser regardless of SP, slot or side',()=>{
 const white=['king','knight','emperor','guard'].map(machine=>({machine,patch:'booster',dice:[10,0,0]}));
 const black=white.map(u=>({...u}));
 let both=0,lower=0,higher=0,equal=0,second=0,exhausted=0,whiteUsed=0,blackUsed=0;
 for(let seed=1;seed<=100;seed++){
  const m=simulate(black,white,{seed,rulesVersion:15,blackAllowPatches:true,whiteAllowPatches:true,blackManualSetup:true});
  const used=new Map();let judge=null,pending=null;
  for(const e of m.events){
   if(e.type==='duel'){assert.equal(pending,null);judge=null;}
   if(e.type==='judge')judge=e;
   if(e.type==='patch'&&e.patch==='booster'&&e.forcedExtra!==undefined){assert.equal(pending,null);assert.ok(judge&&judge.winner!==null);pending=e;}
   if(e.type!=='sp-check')continue;
   const w=e.units.indexOf(e.winner),loser=1-w;
   assert.ok(w===0||w===1);
   assert.equal(judge?.winner,w);
   const id=e.units[loser],n=used.get(id)??0;
   if(n<2){
    assert.ok(pending,'dice loser with charges must activate');
    assert.equal(pending.unit,id);
    assert.equal(pending.forcedExtra,n?6:9);
    assert.equal(e.extra,pending.forcedExtra);
    if((used.get(e.units[w])??0)<2){both++;const gap=e.sp[loser]-e.sp[w];if(gap<0)lower++;else if(gap>0)higher++;else equal++;}
    if(n===1)second++;
    if(id.startsWith('white:'))whiteUsed++;else blackUsed++;
    used.set(id,n+1);
   }else{assert.equal(pending,null);exhausted++;}
   pending=null;
  }
  assert.equal(pending,null);
  if(both&&lower&&higher&&equal&&second&&exhausted&&whiteUsed&&blackUsed)break;
 }
 assert.ok(both&&lower&&higher&&equal&&second&&exhausted&&whiteUsed&&blackUsed,JSON.stringify({both,lower,higher,equal,second,exhausted,whiteUsed,blackUsed}));
});


test('v15 detailed RULE documents current mechanics and Fumble BOOSTER exception',async()=>{
 const {ruleSections}=await import('./reference.mjs');const {patchIds,patchDescription}=await import('./engine.mjs');
 const sections=ruleSections(15),all=JSON.stringify(sections);
 for(const term of ['Fumble負けも対象','追加ロール中は発動せず','トラームのHP＋50','覚醒前の撃破','通常ダイスだけでなく追加ロールでも発動','色違いを含む','5連勝ごとに5 CHIP','騎・王・帝はそれぞれ2機まで'])assert.ok(all.includes(term),term);
 for(const id of patchIds(15))assert.ok(all.includes(patchDescription(id,15)),id);
 assert.ok(!all.includes('敗北（追加命中判定なし）'));
 assert.ok(!all.includes('全形態復活'));
 assert.ok(!JSON.stringify(ruleSections(14)).includes('Fumble負けも対象'));
});


test('v16 ZAR restores Knight forms and original allocation; v15 remains unchanged',async()=>{
 const {patchDescription}=await import('./engine.mjs');const {ruleSections}=await import('./reference.mjs');assert.match(patchDescription('zar',16),/全形態復活/);assert.match(patchDescription('zar',15),/復活しない/);assert.ok(JSON.stringify(ruleSections(16)).includes(patchDescription('zar',16)));
 for(const form of [2,3]){let observed=0,reused=0;for(let seed=1;seed<=500;seed++){
 const white=[{machine:'knight',pilot:'bull',patch:'zar',forms:form===2?[0,10,0]:[0,0,10],formDice:[[0,0,10],[0,0,10],[0,0,10]]},{machine:'king',pilot:'jake'},{machine:'emperor',pilot:'oath'},{machine:'castle',pilot:'gil'}];const opts={seed,whiteAllowPatches:true,blackAutoCustomize:true};
 const m=simulate([],white,{...opts,rulesVersion:16});const z=m.events.find(e=>e.type==='patch'&&e.zar&&e.unit==='white:0');if(!z)continue;const index=m.events.indexOf(z);const lost=m.events.slice(0,index).filter(e=>e.type==='form-break'&&e.unit==='white:0').map(e=>e.lost);if(!lost.includes(form))continue;
 const old=simulate([],white,{...opts,rulesVersion:15});const oz=old.events.find(e=>e.type==='patch'&&e.zar&&e.unit==='white:0');assert.ok(oz);assert.deepEqual(oz.lostForms,lost);assert.deepEqual(z.lostForms,[]);for(const key of ['hp','attack','sp','df','sacrificeSP','sacrificed','inherited'])assert.deepEqual(z[key],oz[key],key);
 let playback=initialPlayback(m.configs,16);for(const frame of frames(m,{reducedMotion:true,version:2})){playback=applyFrame(playback,frame);if(frame.event===z)assert.deepEqual(playback.units['white:0'].lostForms,[]);}for(const u of Object.values(m.teams).flat())assert.deepEqual(playback.units[u.id].lostForms,u.lostForms);
 const next=m.events.slice(index+1).find(e=>e.type==='form'&&e.unit==='white:0');if(next){assert.equal(next.form,form);reused++;}observed++;if(observed>=10&&reused>=3)break;
 }assert.ok(observed>0,'awakening after loss of form '+form);assert.ok(reused>0,'restored form used '+form);}
});


test('all rulebook versions describe game-item access without implying real-money payment',async()=>{
 const {ruleSections}=await import('./reference.mjs');for(let version=1;version<=16;version++)assert.doesNotMatch(JSON.stringify(ruleSections(version)),/無料|有料|購入|課金/,'rulebook version '+version);
 const text=JSON.stringify(ruleSections(16));assert.match(text,/ゲーム内の50 CHIPまたは10 EXPECT/);assert.match(text,/ゲーム内で獲得するポイント/);
});

test('dice guide explicitly names the compared values and both teams in either event order',async()=>{
 const {diceGuideResult}=await import('./reference.mjs');const name=id=>id.startsWith('black:')?'黒の将':'白の騎';
 const expected='黒の将は3＋5＋3＝11、白の騎は2＋5＋2＝9。出目の合計が小さい白の騎が勝ったよ。';
 assert.equal(diceGuideResult([[3,5,3],[2,5,2]],['black:1','white:3'],1,false,name)[1],expected);
 assert.equal(diceGuideResult([[2,5,2],[3,5,3]],['white:3','black:1'],0,false,name)[1],expected);
 assert.match(diceGuideResult([[1],[2,3]],['black:1','white:3'],1,false,name)[1],/黒の将は1個、白の騎は2個。.*サイコロの個数が多い白の騎/);
 assert.match(diceGuideResult([[2,6],[1]],['black:1','white:3'],1,true,name)[1],/黒の将が6を出したので、白の騎/);
 assert.match(diceGuideResult([[6],[6]],['black:1','white:3'],null,false,name)[1],/黒と白の両方が6/);
});

test('guided battle only explains special effects during their actual event',async()=>{
 const {specialGuideLesson}=await import('./reference.mjs');const seen=new Set(['start','duel-basics','dice-basics']);const name=id=>id==='white:0'?'白の王':'黒の将';
 const reboot={type:'patch',patch:'reboot',unit:'white:0'},ability={type:'ability',pilot:'jake',unit:'white:0',source:'white:1'};
 assert.equal(specialGuideLesson(reboot,seen,name,16),null);assert.equal(specialGuideLesson(ability,seen,name,16),null);
 for(const key of ['result-basics','attack-basics','speed','reversal','form','break','accel','rage','destroy'])seen.add(key);
 assert.equal(specialGuideLesson({type:'duel'},seen,name,16),null);
 const first=specialGuideLesson(reboot,seen,name,16);assert.equal(first[0],'patch-reboot');assert.match(first[2],/機体の持ち物.*パイロットとは別の効果.*今は白の王.*REBOOT.*6が出ると.*1戦2回まで/);seen.add(first[0]);
 const second=specialGuideLesson(ability,seen,name,16);assert.equal(second[0],'ability');assert.match(second[2],/上下の仲間.*ジェイク.*白の王/);seen.add(second[0]);
 assert.equal(specialGuideLesson(reboot,seen,name,16),null);assert.equal(specialGuideLesson({type:'attack'},seen,name,16),null);
 const barrier=specialGuideLesson({type:'patch',patch:'barrier',unit:'black:0'},seen,name,16);assert.equal(barrier[0],'patch-barrier');assert.match(barrier[2],/今は黒の将.*500/);assert.doesNotMatch(barrier[2],/機体の持ち物/);
});
