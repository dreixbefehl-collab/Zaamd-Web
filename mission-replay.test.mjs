import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {generateMissionReplay} from './mission-replay-generator.mjs';
import {createMissionReplay,verifyMissionReplay} from './mission02-replay.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const ids=["mission03","mission04","mission05","mission06","mission07","mission08","mission08win"];
const placed=new Set(['mission03','mission04','mission06','mission07']);
for(const id of ids){
 assert.equal(read('./'+id+'-replay.generated.mjs'),generateMissionReplay(read('./'+id+'.html'),id));
 const g=createMissionReplay(id),events=[];
 const apply=e=>{assert.equal(g.input(e),true,id+' '+JSON.stringify(e));events.push(e)};
 const before=g.state();
 assert.equal(before.phase,placed.has(id)?'placement':'play',id);
 assert.equal(before.round,1);assert.equal(before.turn,'white');
 if(placed.has(id)){
  const blocked=g.actions().findIndex(a=>a.text==='配置完了');assert.ok(blocked>=0);assert.equal(g.input(['action',blocked]),false);
  for(const [k,i] of [27,31,32,33].entries()){apply(['action',k]);apply(['board',i])}
  assert.deepEqual([27,31,32,33].map(i=>g.state().cells[i][0]?.k),['king','servant','guard','fighter']);
  apply(['action',g.actions().findIndex(a=>a.text==='配置完了')]);
 }
 const ready=g.state();
 assert.equal(ready.phase,'play',id);assert.equal(ready.round,1);assert.equal(ready.turn,'white');
 const expected={mission03:8,mission04:12,mission05:8,mission06:14,mission07:20,mission08:20,mission08win:20};
 assert.equal(ready.cells.flat().length,expected[id],id+' starting piece count');
 const second=createMissionReplay(id);
 for(const e of events)assert.equal(second.input(e),true);
 assert.deepEqual(second.state(),ready,id+' deterministic placement');
 assert.equal(verifyMissionReplay(id,events.length?events:[['board',32]]).verified,false);
 const resign=g.actions().findIndex(a=>a.text==='投了');assert.ok(resign>=0,id+' resign button');
 apply(['action',resign]);assert.deepEqual(verifyMissionReplay(id,events),{verified:true,mission:id,version:1,won:false},id);
 assert.deepEqual(verifyMissionReplay(id,[...events,['board',0]]),{verified:false,reason:'after_result'});
}
assert.equal(verifyMissionReplay('mission',[['board',0]]).verified,false);
assert.equal(verifyMissionReplay('__proto__',[['board',0]]).verified,false);
console.log('All mission replay adapters: source parity, actual deployment, branch formations, deterministic placement, no reward on surrender, and invalid input passed');
