import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {createMissionReplay,verifyMissionReplay,MISSION_MAX_RANGE_WORK} from './mission02-replay.mjs';
import {mission05Win} from './mission05-win-log.test.mjs';
const ids=["mission02","mission03","mission04","mission05","mission06","mission07","mission08","mission08win"];
for(const id of ids){
 const g=createMissionReplay(id);const events=[];
 const click=(kind,i)=>{assert.equal(g.input([kind,i]),true,id);events.push([kind,i])};
 if(g.state().phase==='placement'){
  for(const [k,i] of [27,31,32,33].entries()){click('action',k);click('board',i)}
  click('action',g.actions().findIndex(a=>a.text==='配置完了'));
 }
 const s=g.state();assert.equal(s.phase,'play');
 // Try a first legal move in each mission, without setting any state.
 let move=null;
 for(let i=0;i<35&&!move;i++){
  if(s.cells[i].at(-1)?.side!=='white')continue;
  for(let j=0;j<35&&!move;j++){
   if(s.cells[j].length)continue;
   const trial=createMissionReplay(id);
   for(const e of events)trial.input(e);
   trial.input(['board',i]);trial.input(['board',j]);
   if(trial.state().round!==s.round||trial.state().phase==='end')move=[i,j];
  }
 }
 assert.ok(move,id+' has at least one legal opening move');
 const t=performance.now();click('board',move[0]);click('board',move[1]);
 console.log(JSON.stringify({test:'mission_opening_work',mission:id,work:g.work(),wallMs:Math.round(performance.now()-t)}));
 assert.ok(g.work()>0&&g.work()<=MISSION_MAX_RANGE_WORK);
}
const g=createMissionReplay('mission05'),started=performance.now();
for(const e of mission05Win)assert.equal(g.input(e),true);
assert.equal(g.state().winner,'white');
const work=g.work();assert.ok(work>1&&work<MISSION_MAX_RANGE_WORK);
assert.deepEqual(verifyMissionReplay('mission05',mission05Win,work),{verified:true,mission:'mission05',version:1,won:true});
assert.deepEqual(verifyMissionReplay('mission05',mission05Win,work-1),{verified:false,reason:'work_limit'});
console.log(JSON.stringify({test:'mission_full_win_work',mission:'mission05',work,wallMs:Math.round(performance.now()-started),ceiling:MISSION_MAX_RANGE_WORK}));
