import {stageCpuDeck,specialTrialBossDeck,specialTrialBossMachine} from './three-player-stages.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cards} from './cards-data.mjs';
import {specialOwnerCpuPreviewRequest,specialUnlockedCpuRequest,specialTrialKey,cpuRunKey,cpuRequest} from './cpu-service.mjs';
const expectedTrialDecks={
 inma:{'kul-master':4,jake:4,arts:4},
 'kul-master':{'bull-master':4,'emperor-master':4,'arkin-master':4},
 'arkin-master':{inma:4,gil:4,cannon:4},
 'bull-master':{inma:4,emperor:4,'kul-master':4},
 'emperor-master':{'kul-master':4,cannon:4,shield:4}
};
const expectedPublicDecks={
 inma:{gil:8,oath:4},
 'kul-master':{'kul-master':6,gil:6},
 'arkin-master':{arts:3,jake:3,gil:3,'kul-master':3},
 'bull-master':{gil:8,'kul-master':4},
 'emperor-master':{cannon:6,'kul-master':6}
};
const expand=composition=>Object.entries(composition).flatMap(([id,n])=>Array(n).fill(id)).sort();
test('trial boss compositions are distinct from unchanged public decks',()=>{
 for(const [i,pilot] of Object.keys(expectedTrialDecks).entries()){
  const original=stageCpuDeck(cards,pilot,7+i);
  assert.deepEqual([...original].sort(),expand(expectedPublicDecks[pilot]));
  assert.deepEqual([...(specialTrialBossDeck(cards,pilot)??original)].sort(),expand(expectedTrialDecks[pilot]));
 }
 assert.equal(specialTrialBossDeck(cards,'arts'),null);
});
test('trial Kul alone can use each of three machines',()=>{
 for(const [i,machine] of ['騎','帝','王'].entries()){
  assert.equal(specialTrialBossMachine('kul-master','騎',()=>(i+.5)/3),machine);
  for(const pilot of ['inma','arkin-master','bull-master','emperor-master'])assert.equal(specialTrialBossMachine(pilot,'fixed',()=>{throw Error('non-Kul must not consume randomness');}),'fixed');
 }
});
test('special trial keeps separate state, rewards and skill-bearing boss stages',async()=>{
 const data=new Map([['players',[{id:'a',chips:30}]]]),tx={get:async k=>structuredClone(data.get(k)),put:async(k,v)=>data.set(k,structuredClone(v)),delete:async k=>data.delete(k)};
 const actor={id:'a'},draft={machine:'士',pilot:'arts',deck:Array(12).fill('arts'),counts:[3,3,3],formCounts:[3,3,3],defenseCount:5};
 let n=0;const options={cards,allowedPilots:['arts'],playerKey:'players',random:()=>.4,newId:()=> 'm'+ ++n,ownerId:'a',specialMode:'challenge'};
 const req=(input,mode='challenge')=>specialOwnerCpuPreviewRequest(tx,actor,input,n,{...options,specialMode:mode});
 assert.equal((await specialOwnerCpuPreviewRequest(tx,{id:'b'},{mode:'read'},0,options)).status,403);
 assert.equal((await cpuRequest(tx,actor,{mode:'start',draft,special:'Zhift'},0,{...options,specialMode:null})).status,400);
 let r=await req({mode:'start',draft,special:'Zhift'});assert.equal(r.status,200,JSON.stringify(r));
 const key=specialTrialKey('a','challenge');
 for(let stage=1;stage<=11;stage++){
  assert.equal(r.body.stage,stage);
  assert.equal(r.body.match.players.a.special,'Zhift');
  const skills=r.body.match.ring.filter(id=>id!=='a').map(id=>r.body.match.players[id].special).filter(Boolean);
  assert.deepEqual(skills,stage>=7?[['GodEyez','Zero&Pain','ZechsFever','Zhift','Anastasiz'][stage-7]]:[]);
  const stored=data.get(key);stored.match.state.battle.winner='a';stored.match.state.battle.phase='finished';stored.match.state.window=null;data.set(key,stored);
  if(stage>=7){const boss=Object.values(stored.match.state.battle.players).find(p=>p.cpu&&Object.hasOwn(expectedTrialDecks,p.deck.main.pilot));assert.ok(boss);if(stage===8)assert.equal(boss.machine,'帝');assert.deepEqual(boss.deck.drawPile.map(c=>c.pilot).sort(),expand(expectedTrialDecks[boss.deck.main.pilot]));}
  const matchId=r.body.matchId;r=await req({mode:'read'});assert.equal(r.status,200,JSON.stringify(r));assert.equal(r.body.last.chips,0);
  if(stage<11){r=await req({mode:'next',matchId});assert.equal(r.status,200,JSON.stringify(r));}
 }
 assert.equal(r.body.challenge.finished,true);
 const invalid=await req({mode:'start',draft,special:'GodEyez',cpuSpecials:['Zero&Pain','Anastasiz'],selfBoss:null,cpuBosses:['arts','inma']},'all');assert.equal(invalid.status,400);
 const all=await req({mode:'start',draft,special:'GodEyez',cpuSpecials:['Zero&Pain','Anastasiz'],selfBoss:'arkin-master',cpuBosses:['inma','emperor-master']},'all');assert.equal(all.status,200,JSON.stringify(all));
 assert.deepEqual(all.body.match.ring.map(id=>all.body.match.players[id].special).sort(),['Anastasiz','GodEyez','Zero&Pain'].sort());
 const g=data.get(specialTrialKey('a','all')).match.state;
 assert.equal(g.battle.players.a.deck.main.pilot,'arkin-master');
 assert.equal(g.battle.players.a.machine,'王');
 assert.deepEqual(g.battle.players.a.deck.drawPile.map(c=>c.pilot).sort(),expand(expectedTrialDecks['arkin-master']));
 assert.equal(g.battle.players['bot-1'].deck.main.pilot,'inma');
 assert.equal(g.battle.players['bot-1'].special,'Zero&Pain');
 assert.equal(g.battle.players['bot-2'].deck.main.pilot,'emperor-master');
 assert.equal(g.battle.players['bot-2'].special,'Anastasiz');
 assert.deepEqual(g.bossIds,['bot-1','bot-2']);
 assert.equal(g.inmaId,undefined);
 const bosses=[['inma','騎',7],['kul-master','帝',8],['arkin-master','王',9],['bull-master','騎',10],['emperor-master','帝',11]];
 for(const first of bosses)for(const second of bosses){
  const r=await req({mode:'start',draft,special:'Zhift',cpuSpecials:['Anastasiz','GodEyez'],selfBoss:null,cpuBosses:[first[0],second[0]]},'all');assert.equal(r.status,200,JSON.stringify(r));
  const state=data.get(specialTrialKey('a','all')).match.state;
  assert.equal(state.bossIds.length,2);assert.equal(state.inmaId,undefined);
  assert.equal(state.battle.players.a.deck.main.pilot,'arts');
  for(const [i,expected] of [first,second].entries()){
   const p=state.battle.players['bot-'+(i+1)];
   assert.equal(p.special,['Anastasiz','GodEyez'][i]);assert.equal(p.deck.main.pilot,expected[0]);assert.equal(p.machine,expected[1]);
   assert.deepEqual(p.deck.drawPile.map(c=>c.pilot).sort(),expand(expectedTrialDecks[expected[0]]));
  }
 }
 assert.equal(data.get(key).challenge.finished,true);assert.equal(data.get('players')[0].chips,30);assert.equal(data.has(cpuRunKey('a')),false);
 assert.deepEqual([...data.keys()].sort(),['players',key,specialTrialKey('a','all')].sort());
});

 test('all-special self CPU is opt-in, uses boss AI, advances without human choices and stays isolated',async()=>{
 const data=new Map([['players',[{id:'a',chips:30}]]]),tx={get:async k=>structuredClone(data.get(k)),put:async(k,v)=>data.set(k,structuredClone(v)),delete:async k=>data.delete(k)};
 const actor={id:'a'},draft={machine:'士',pilot:'arts',deck:Array(12).fill('arts'),counts:[3,3,3],formCounts:[3,3,3],defenseCount:5};
 let seed=91,now=0,n=0;const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const opts={cards,allowedPilots:['arts'],playerKey:'players',random,newId:()=> 'm'+ ++n,ownerId:'a',specialMode:'all'};
 const req=(input,mode='all')=>specialOwnerCpuPreviewRequest(tx,actor,input,now,{...opts,specialMode:mode});
 const start={mode:'start',draft,special:'ZechsFever',cpuSpecials:['Zero&Pain','Anastasiz'],selfBoss:'arkin-master',cpuBosses:['inma','emperor-master']};
 assert.equal((await req({...start,selfCpu:'true'})).status,400);
 assert.equal((await req({mode:'start',draft,special:'Zhift',selfCpu:true},'challenge')).status,400);
 let r=await req({...start,selfCpu:true});assert.equal(r.status,200,JSON.stringify(r));
 const key=specialTrialKey('a','all');let state=data.get(key).match.state;
 assert.deepEqual(state.bossIds,['a','bot-1','bot-2']);assert.equal(state.inmaId,undefined);
 assert.equal(state.battle.players.a.deck.main.pilot,'arkin-master');assert.equal(state.battle.players.a.special,'ZechsFever');
 assert.ok(r.body.match.ring.every(id=>r.body.match.players[id].cpu));
 let choices=0,finished=false;
 for(let i=0;i<4000;i++){
  state=data.get(key).match.state;const w=state.window;
  if(!w){assert.ok(state.battle.winner);finished=true;break;}
  assert.deepEqual(r.body.match.window.options,{});
  if(Object.keys(w.options).length){choices++;for(const [id,fields] of Object.entries(w.options))for(const field of Object.keys(fields))assert.ok(Object.hasOwn(w.fixed[id],field));}
  now=w.deadline;r=await req({mode:'read'});assert.equal(r.status,200,JSON.stringify(r));
 }
 assert.ok(choices>0);assert.ok(finished,'all CPUs must reach the final result');assert.equal(r.body.last.chips,0);
 r=await req({...start,selfCpu:false});assert.equal(r.body.match.players.a.cpu,false);
 r=await req({...start,selfBoss:null,selfCpu:true});assert.equal(r.body.match.players.a.cpu,true);assert.equal(r.body.match.players.a.pilot,'arts');assert.deepEqual(data.get(key).match.state.bossIds,['bot-1','bot-2']);
 assert.deepEqual([...data.keys()].sort(),['players',key].sort());assert.equal(data.get('players')[0].chips,30);
 });

import {CHALLENGE_RANK_KEY,bossTripleUnlockKey,bossTripleUnlocked} from './ranking.mjs';
test('boss triple unlock denies direct calls, is not top-six limited, preserves owner-only challenge and is rewardless',async()=>{const data=new Map([['players',[{id:'a',chips:30},{id:'b',chips:30}]]]),tx={get:async k=>structuredClone(data.get(k)),put:async(k,v)=>data.set(k,structuredClone(v)),delete:async k=>data.delete(k)};let n=0;const opts={cards,allowedPilots:['arts'],playerKey:'players',random:()=>.4,newId:()=> 'u'+ ++n,enabled:true,specialMode:'all'};const actor={id:'a'},draft={machine:'士',pilot:'arts',deck:Array(12).fill('arts'),counts:[3,3,3],formCounts:[3,3,3],defenseCount:5};const start={mode:'start',draft,special:'GodEyez',cpuSpecials:['Zhift','Anastasiz']};const req=(input,o={})=>specialUnlockedCpuRequest(tx,actor,input,100,{...opts,...o});assert.equal((await req(start)).status,403);data.set(CHALLENGE_RANK_KEY,Object.fromEntries([...Array.from({length:7},(_,i)=>['p'+i,{continues:0,completedAt:i}]),['a',{continues:0,completedAt:99}],['b',{continues:1,completedAt:1}]]));assert.equal(await bossTripleUnlocked(tx,{id:'b'}),false);assert.equal((await req(start,{enabled:false})).status,403);assert.equal((await req(start,{specialMode:'challenge'})).status,403);const r=await req(start);assert.equal(r.status,200);assert.equal(data.get(bossTripleUnlockKey('a')),true);assert.equal(data.has(cpuRunKey('a')),false);assert.equal(data.has(specialTrialKey('a','challenge')),false);await tx.delete(CHALLENGE_RANK_KEY);assert.equal((await req({mode:'end'})).status,200);assert.equal(await bossTripleUnlocked(tx,actor),true);assert.equal(data.get('players')[0].chips,30);assert.equal((await specialOwnerCpuPreviewRequest(tx,actor,{mode:'read'},100,{...opts,ownerId:'b'})).status,403);});
