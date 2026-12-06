import assert from 'node:assert/strict';
import {adversarialSearch,createThirdTryLearner,withMission05LearningV2,createMissionSearchMemory,missionSupplyCycleCost} from './mission05-learning-v2-client.mjs';
import {readFileSync} from 'node:fs';
// Greedy move A appears attractive, but opponent can force the bad leaf.
// The engine must choose B when reading the opponent's strongest reply.
const tree={root:{a:'A',b:'B'},A:{x:'AX',y:'AY'},B:{x:'BX',y:'BY'},AX:{z:'AXZ'},AY:{z:'AYZ'},BX:{z:'BXZ'},BY:{z:'BYZ'}};
const v={root:0,A:20,B:5,AX:10,AY:-30,BX:4,BY:3,AXZ:100,AYZ:-100,BXZ:8,BYZ:7};
const api={now:()=>0,terminal:s=>!tree[s],evaluate:s=>v[s],key:s=>s,children:s=>Object.entries(tree[s]||{}).map(([move,state])=>({id:move,move,state}))};
assert.equal(adversarialSearch('root',1,api).move,'a');
const deep=adversarialSearch('root',3,api);assert.equal(deep.move,'b');assert.equal(deep.completedDepth,3);
const bounded=adversarialSearch('root',5,api,{budget:15,maxMs:100});assert.ok(bounded.completedDepth<5);assert.ok(bounded.move);assert.equal(bounded.limited,true);
const m=new Map(),l=createThirdTryLearner({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)});
const cells=Array.from({length:35},()=>[]);cells[7]=[{k:'cannon',side:'black',lv:1}];cells[27]=[{k:'knight',side:'white',lv:1,form:2}];const snap=JSON.stringify({cells,stock:{black:0,white:0}}),id=JSON.stringify({i:7,j:12,kind:'move'});
function end(w){l.record({stateKey:'1:'+snap,round:1,chosen:id,base:id,eligible:[id]});l.after(snap,1);l.finish(w,'終了',25,true)}
l.begin();assert.equal(l.searchDepth(),1);end('white');l.begin();assert.equal(l.searchDepth(),2);end('black');l.begin();assert.equal(l.searchDepth(),2);end('white');l.begin();assert.equal(l.searchDepth(),3);end('white');l.begin();assert.equal(l.searchDepth(),4);end('white');l.begin();assert.equal(l.searchDepth(),5);end('white');l.begin();assert.equal(l.searchDepth(),5);
assert.ok(withMission05LearningV2(readFileSync('mission05.html','utf8')).includes('missionAdversarial(initial,targetDepth)'));
console.log('Adversarial minimax, actual completed depth, bounded fallback and loss-only depth progression passed');

// The browser receives the same implementation, not the bundler's toString output.
const browser=withMission05LearningV2(readFileSync('mission05.html','utf8'));
assert.ok(browser.includes(adversarialSearch.toString()));assert.ok(!browser.includes('__name('));

// Device speed must not influence the chosen move or completed depth.
let ticks=0;const fast=adversarialSearch('root',5,{...api,now:()=>0},{budget:15});
const slow=adversarialSearch('root',5,{...api,now:()=>++ticks*100000},{budget:15});
assert.deepEqual(slow,fast);assert.equal(ticks,0);
console.log('Identical node budget yields identical move on simulated slow and fast devices');

const cacheStorage=new Map(),store={getItem:k=>cacheStorage.get(k)??null,setItem:(k,v)=>cacheStorage.set(k,v)};
const cm=createMissionSearchMemory(store);let evalCalls=0;const compute=()=>{evalCalls++;return 42};
assert.equal(cm.evaluate('full-board|black|3',compute),42);assert.equal(cm.evaluate('full-board|black|3',compute),42);assert.equal(evalCalls,1);
const rootResult={move:{i:7,j:12,kind:'move'},score:42,completedDepth:5,target:5,nodes:1000,limited:false};cm.setRoot('full-board|3|5',rootResult);cm.save();
const reopened=createMissionSearchMemory(store);assert.equal(reopened.evaluate('full-board|black|3',compute),42);assert.equal(evalCalls,1);assert.deepEqual(reopened.getRoot('full-board|3|5',()=>true),rootResult);assert.equal(reopened.getRoot('full-board|3|5',()=>false),null);assert.equal(reopened.getRoot('full-board|4|5',()=>true),null);assert.equal(reopened.evaluate('full-board|white|3',compute),42);assert.equal(evalCalls,2);assert.ok([...cacheStorage.values()][0].length<=262144);
console.log('Persistent evaluation and root cache, legality, side/round/depth separation passed');

// A proven win cannot be rejected just because the route lost before.
const rootPenalty=id=>id==='a'?200:0;
assert.equal(adversarialSearch('root',1,{...api,rootPenalty}).move,'b');
const winApi={...api,evaluate:s=>s==='A'?100010:v[s]};
assert.equal(adversarialSearch('root',1,{...winApi,rootPenalty}).move,'a');
const early=createThirdTryLearner({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)});early.begin();
assert.ok(early.failureCost('1:'+snap,id)>0);assert.equal(early.failureCost('1:'+snap,JSON.stringify({i:7,j:8,kind:'move'})),0);
console.log('Repeated-loss evidence influences uncertain root choice without overriding proved wins');

// The repeated supply exchange changes stock and rounds, not major positions.
const board=(stock,whiteAt)=>{const b=JSON.parse(snap);b.stock={black:stock,white:stock};b.cells[whiteAt]=[{k:'soldier',side:'white',lv:1}];return JSON.stringify(b)};
const supplyTrace=[{round:12,stateKey:'12:'+board(6,20),chosen:JSON.stringify({i:16,j:16,kind:'deploy'})},{round:13,stateKey:'13:'+board(5,16),chosen:JSON.stringify({i:7,j:16,kind:'shoot'})},{round:14,stateKey:'14:'+board(5,20),chosen:JSON.stringify({i:16,j:16,kind:'deploy'})},{round:15,stateKey:'15:'+board(4,16),chosen:JSON.stringify({i:7,j:16,kind:'shoot'})}];
const supplyNow=board(4,20);
assert.equal(missionSupplyCycleCost(supplyTrace,supplyNow,{kind:'deploy',i:16,j:16}),260);
assert.equal(missionSupplyCycleCost(supplyTrace,supplyNow,{kind:'shoot',i:7,j:20}),0);
assert.equal(missionSupplyCycleCost(supplyTrace.slice(-2),supplyNow,{kind:'deploy'}),0);
const changed=JSON.parse(supplyNow);changed.cells[8]=changed.cells[7];changed.cells[7]=[];
assert.equal(missionSupplyCycleCost(supplyTrace,JSON.stringify(changed),{kind:'deploy'}),0);
const penalty=id=>missionSupplyCycleCost(supplyTrace,supplyNow,{kind:id==='a'?'deploy':'move'});
assert.equal(adversarialSearch('root',1,{...api,rootPenalty:penalty}).move,'b');
assert.equal(adversarialSearch('root',1,{...winApi,rootPenalty:penalty}).move,'a');
console.log('Repeated supply exchange discouraged, normal deployment and proved wins preserved');
