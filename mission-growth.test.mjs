import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {withMissionGrowth} from './mission-growth-client.mjs';
import {withMissionRewardClient} from './mission-reward-client.mjs';
import {withMission05LearningV2} from './mission05-learning-v2-client.mjs';
import {generateMission02} from './mission02-replay-generator.mjs';
import {generateMissionReplay} from './mission-replay-generator.mjs';
const read=id=>readFileSync(new URL('./'+id+'.html',import.meta.url),'utf8');
const ids=['mission02','mission03','mission04','mission06','mission07','mission08','mission08win'];
function element(){
 const classes=new Set();
 return {children:[],hidden:false,disabled:false,paused:true,textContent:'',style:{setProperty(){}},
 classList:{add(...xs){xs.forEach(x=>classes.add(x))},remove(...xs){xs.forEach(x=>classes.delete(x))},contains(x){return classes.has(x)},toggle(x,v){if(v===undefined)v=!classes.has(x);if(v)classes.add(x);else classes.delete(x);return v}},
 append(...xs){this.children.push(...xs)},prepend(...xs){this.children.unshift(...xs)},replaceChildren(...xs){this.children=xs},
 setAttribute(){},removeAttribute(){},addEventListener(){},querySelectorAll(){return []},querySelector(){return null},remove(){},pause(){},load(){},play(){return Promise.resolve()},onclick:null};
}
const store=new Map();
const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
for(const id of ids){
 const html=withMissionGrowth(read(id),id);
 assert.ok(html.includes('const missionGrowthId='+JSON.stringify(id)));
 assert.ok(html.includes('data-thinking'));
 assert.equal(html.split('function growthBaselineChoose(){').length,2);
 const member=withMissionRewardClient(html,id);assert.ok(member.includes('missionRewardClient.wait(cpuAct)'));
 for(const script of member.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(script[1]);
 let code=(id==='mission02'?generateMission02(html):generateMissionReplay(html,id));
 const probe=`probe:(level,black,white)=>{const saved=tacticalSnapshot(),t=turn,r=round;try{
 cells=Array.from({length:35},()=>[]);cells[7]=[piece(black,'black')];cells[27]=[piece(white,'white')];cells[12]=[piece('soldier','black')];cells[22]=[piece('soldier','white')];stock={white:0,black:0};score={white:0,black:0};dead={white:[],black:[]};round=3;turn='black';
 missionGrowthSync(level);const before=tacticalSnapshot(),legal=cpuCandidates().map(m=>JSON.stringify(m)),move=cpuChoose();if(tacticalSnapshot()!==before||turn!=='black')throw Error('search failed to restore board');if(!move||!legal.includes(JSON.stringify(move)))throw Error('illegal CPU choice');return {move,search:window.ZaamdMissionSearchStatus()};
 }finally{tacticalRestore(saved);turn=t;round=r}},finishGrowth:(w)=>growthFinish(w,'test'),beginGrowth:()=>growthBegin(),level:()=>growthLevel(),`;
 code=code.replace('return {state:()=>({phase,turn,round,','return {'+probe+'state:()=>({phase,turn,round,');
 assert.ok(code.includes('probe:(level'));
 const fn=new Function('return '+code.slice(code.indexOf('export function ')+7).replace(/;\s*$/,''))();
 const elements=new Map(),document={body:element(),getElementById(id){if(!elements.has(id))elements.set(id,element());return elements.get(id)},createElement:element,createTextNode(s){return {textContent:s}},querySelectorAll(){return []}};
 const window={localStorage:storage,sessionStorage:storage,ZaamdBattleSound:{unlock(){},isEnabled(){return false},play(){}},addEventListener(){}};
 let work=0;const g=fn({document,window,setTimeout:()=>1,clearTimeout(){},clearInterval(){},confirm:()=>true,chargeWork(){if(++work>24000000)throw Error('test budget exceeded')}});
 assert.equal(g.level(),1);
 const black={mission02:'general',mission03:'officer',mission04:'knight',mission06:'knight',mission07:'emperor',mission08:'emperor',mission08win:'knight'}[id];
 for(const level of [1,2,3,4,5]){const p=g.probe(level,black,'king');assert.equal(p.search.level,level);assert.ok(p.search.completedDepth>=1&&p.search.completedDepth<=level);console.log(JSON.stringify({mission:id,level,depth:p.search.completedDepth,nodes:p.search.nodes,move:p.move}));}
 const again=g.probe(5,black,'king');assert.ok(again.search.cacheHit,'exact repeat must use memory');
 g.finishGrowth('black');g.beginGrowth();assert.equal(g.level(),1,'CPU wins must not write new learning');
 g.probe(1,black,'king');g.finishGrowth('white');g.beginGrowth();assert.equal(g.level(),2,'CPU defeat must advance only this mission');
 assert.equal(window.ZaamdMissionGrowthStatus().observations>0,true);
}
assert.equal(withMissionGrowth(read('mission'), 'mission'),read('mission'));
const tuned=withMission05LearningV2(read('mission05'));assert.ok(tuned.includes('function missionGrowthSync(level)'));assert.ok(!tuned.includes(' ｜ 実探索 '));
console.log('All seven other missions: injected actual rules, legal moves, restored boards, independent growth, loss-only and search reuse passed');
