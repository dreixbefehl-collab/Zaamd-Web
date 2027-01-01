import {stageCpuDeck} from './three-player-stages.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cards} from './cards-data.mjs';
import {specialOwnerCpuPreviewRequest,specialTrialKey,cpuRunKey,cpuRequest} from './cpu-service.mjs';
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
 assert.equal(g.battle.players['bot-1'].deck.main.pilot,'inma');
 assert.equal(g.battle.players['bot-1'].special,'Zero&Pain');
 assert.equal(g.battle.players['bot-2'].deck.main.pilot,'emperor-master');
 assert.equal(g.battle.players['bot-2'].special,'Anastasiz');
 assert.deepEqual(g.bossIds,['bot-1','bot-2']);
 assert.equal(g.inmaId,undefined);
 const bosses=[['inma','騎',7],['kul-master','騎',8],['arkin-master','王',9],['bull-master','騎',10],['emperor-master','帝',11]];
 for(const first of bosses)for(const second of bosses){
  const r=await req({mode:'start',draft,special:'Zhift',cpuSpecials:['Anastasiz','GodEyez'],selfBoss:null,cpuBosses:[first[0],second[0]]},'all');assert.equal(r.status,200,JSON.stringify(r));
  const state=data.get(specialTrialKey('a','all')).match.state;
  assert.equal(state.bossIds.length,2);assert.equal(state.inmaId,undefined);
  assert.equal(state.battle.players.a.deck.main.pilot,'arts');
  for(const [i,expected] of [first,second].entries()){
   const p=state.battle.players['bot-'+(i+1)];
   assert.equal(p.special,['Anastasiz','GodEyez'][i]);assert.equal(p.deck.main.pilot,expected[0]);assert.equal(p.machine,expected[1]);
   assert.deepEqual(p.deck.drawPile.map(c=>c.pilot).sort(),stageCpuDeck(cards,expected[0],expected[2]).sort());
  }
 }
 assert.equal(data.get(key).challenge.finished,true);assert.equal(data.get('players')[0].chips,30);assert.equal(data.has(cpuRunKey('a')),false);
 assert.deepEqual([...data.keys()].sort(),['players',key,specialTrialKey('a','all')].sort());
});
