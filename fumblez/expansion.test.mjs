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
 assert.equal(Object.keys(PATCHES).length,10);
 const slots=['emperor','knight','guard','king'].map(machine=>({machine,patch:'booster'}));
 assert.throws(()=>validatePatches(slots,{rulesVersion:5,allowPatches:true,ownedPatches:{booster:3}}),/unowned_patch/);
 assert.throws(()=>completeTeam(slots,seededRandom(1),{rulesVersion:4,allowPatches:true}),/invalid_patch/);
 assert.throws(()=>completeTeam(slots,seededRandom(1),{rulesVersion:5}),/invalid_patch/);
 for(let seed=1;seed<=40;seed++)assert.deepEqual(simulate([],[],{seed,rulesVersion:5}),simulate([],[],{seed,rulesVersion:4}));
 for(const patch of Object.keys(PATCHES)){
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
