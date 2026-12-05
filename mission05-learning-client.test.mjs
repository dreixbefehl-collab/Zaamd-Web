import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
import {withMission05Learning} from './mission05-learning-client.mjs';
import {rearMissionPage} from './rear-line-home.mjs';
const original=readFileSync('mission05.html','utf8');
const candidate=withMission05Learning(original);
assert.notEqual(candidate,original);
assert.ok(candidate.includes('window.ZaamdMissionLearning'));
assert.ok(!candidate.includes('window.learningTest'));
assert.ok(candidate.includes("if(why==='投了')learningLife.abandon()"));
assert.ok(candidate.includes('learningTrace.some(x=>x.changed)'));
assert.throws(()=>withMission05Learning(original.replace('function cpuChoose(){','function renamed(){')));
const source=candidate.match(/<head><script>([\s\S]*?)<\/script>/)[1];
const window={};new Script(source).runInNewContext({window,TextEncoder,structuredClone});
assert.equal(typeof window.ZaamdMissionLearning.createWinAwareLearner,'function');
for(const rewards of [false,true])for(const watch of [false,true]){
 const page=rearMissionPage(candidate,'https://example.invalid/rear-mission/mission05.html',rewards,watch);
 assert.ok(page.includes('window.ZaamdMissionLearning'));
 assert.equal(page.includes('missionRewardClient.start();'),rewards);
 assert.equal(page.includes('missionWatchClient.changed();'),watch);
 for(const [,script] of page.matchAll(/<script>([\s\S]*?)<\/script>/g))new Script(script);
}
console.log('Candidate template compiles with every reward/watch combination; no test hooks; surrender exclusion and one change per match present.');

 // Directly test the shipped browser learner, not a separately copied algorithm.
 const factory=window.ZaamdMissionLearning.createWinAwareLearner;
 const makeTrace=n=>Array.from({length:n},(_,i)=>({stateKey:(i+1)+':synthetic',base:'original',chosen:'original',eligible:['original','alternative'],changed:false,trial:false}));
 const pendingRound=n=>{const l=factory();l.observe({winner:'white',trace:makeTrace(n)});const p=l.snapshot().core.pending;assert.equal(p.length,1);return Number(p[0][0].split(':')[0])};
 assert.equal(pendingRound(4),2);
 assert.equal(pendingRound(6),2);
 assert.equal(pendingRound(7),4);
 assert.equal(pendingRound(9),4);
 const existing={core:{accepted:[['2:synthetic',['original']]],pending:[],history:[['2:synthetic',['alternative']]]},evidence:[]};
 const restored=factory(existing);assert.equal(JSON.stringify(restored.snapshot()),JSON.stringify(existing));
 assert.equal(restored.memory().get('2:synthetic')[0],'original');
 console.log('Actual candidate: short-loss priority, normal-loss priority, existing confirmed learning retained.');

 // Actual shipped lifecycle and storage, including a previous unreadable record.
 const {createLearningStore,createLearningLifecycle,createWinAwareLearner}=window.ZaamdMissionLearning;
 const raw=new Map(),key='zaamd-web.mission05.learning.v1';
 const storage={getItem:k=>raw.get(k)??null,setItem:(k,v)=>raw.set(k,v)};
 const make=()=>createLearningLifecycle({store:createLearningStore(storage),createLearner:createWinAwareLearner});
 const recordLoss=l=>{l.begin();for(const x of makeTrace(4))l.record(x);return l.finish('white')};
 let life=make();assert.equal(recordLoss(life),true);
 assert.equal(life.diagnostics().read,'empty');assert.equal(life.diagnostics().write,'ok');
 const saved=raw.get(key);assert.equal(JSON.parse(saved).state.core.pending.length,1);
 life=make();life.begin();assert.equal(life.diagnostics().read,'ok');
 assert.equal(raw.get(key),saved,'reload alone never rewrites');
 for(const bad of ['{broken',JSON.stringify({version:2,state:{}}),'x'.repeat(65537)]){
  raw.set(key,bad);life=make();assert.equal(recordLoss(life),false);
  assert.equal(life.diagnostics().write,'preserved_unreadable');assert.equal(raw.get(key),bad);
 }
 raw.set(key,saved);
 const denied=createLearningLifecycle({store:createLearningStore({getItem:()=>saved,setItem(){throw Error('quota')}}),createLearner:createWinAwareLearner});
 assert.equal(recordLoss(denied),false);assert.equal(denied.diagnostics().write,'unavailable');
 assert.equal(raw.get(key),saved);
 // Deliberately fill a valid near-limit v1 record. Preserve its schema and enforce the
 // actual serialized byte ceiling after a completed battle.
 const nearly={core:{accepted:[],pending:[],history:[]},evidence:Array.from({length:5},(_,i)=>[i+':'+ 'x'.repeat(12900),{wins:0,losses:1}])};
 raw.set(key,JSON.stringify({version:1,state:nearly}));
 life=make();assert.equal(recordLoss(life),true);
 assert.ok(new TextEncoder().encode(raw.get(key)).length<=65536);
 console.log('Shipped learning diagnostics: reload, invalid record preservation, denied storage and serialized capacity checked.');
