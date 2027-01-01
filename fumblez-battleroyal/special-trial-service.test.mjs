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
 const all=await req({mode:'start',draft,special:'GodEyez',cpuSpecials:['Zero&Pain','Anastasiz']},'all');assert.equal(all.status,200,JSON.stringify(all));
 assert.deepEqual(all.body.match.ring.map(id=>all.body.match.players[id].special).sort(),['Anastasiz','GodEyez','Zero&Pain'].sort());
 assert.equal(data.get(key).challenge.finished,true);assert.equal(data.get('players')[0].chips,30);assert.equal(data.has(cpuRunKey('a')),false);
 assert.deepEqual([...data.keys()].sort(),['players',key,specialTrialKey('a','all')].sort());
});
