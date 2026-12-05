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
