import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {withMissionGrowth} from './mission-growth-client.mjs';
import {generateMissionReplay} from './mission-replay-generator.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const id=process.env.MISSION_ID||'mission08'; const raw=read('./'+id+'.html'),candidate=withMissionGrowth(raw,id),legacy=withMissionGrowth(raw,id,{legacy:true});
const prefix='zaamd-web.'+id;const key=prefix+'.growth.v1',oldCache=prefix+'.search-cache.growth-v1',newCache=prefix+'.search-cache.growth-v2-m08-focus';
assert.ok(candidate.includes('growth-v2-m08-focus'));assert.ok(!legacy.includes('growth-v2-m08-focus'));
for(const id of ['mission02','mission03','mission04']){
 const html=read('./'+id+'.html');assert.equal(withMissionGrowth(html,id),withMissionGrowth(html,id,{legacy:true}));assert.ok(!withMissionGrowth(html,id).includes('growth-v2-m08-focus'));
}
function element(){return {children:[],hidden:false,paused:true,textContent:'',style:{setProperty(){}},classList:{add(){},remove(){},contains(){return false},toggle(){}},append(...x){this.children.push(...x)},prepend(...x){this.children.unshift(...x)},replaceChildren(...x){this.children=x},setAttribute(){},removeAttribute(){},addEventListener(){},querySelectorAll(){return []},querySelector(){return null},remove(){},pause(){},load(){},play(){return Promise.resolve()}}}

function make(h,storage){
 let code=generateMissionReplay(h,id);
 const probe="lab:{opening:()=>{if(['mission06','mission07'].includes(missionGrowthId)){cells=Array.from({length:35},()=>[]);for(const [i,k] of placementSlots.map((i,n)=>[i,units.KING[n]]))cells[i]=[piece(k,'white')];if(missionGrowthId==='mission07')for(const [i,k] of whiteBase)cells[i]=[piece(k,'white')];for(const [i,k] of enemyArrival)cells[i]=[piece(k,'black')];phase='play';turn='black'}},late:()=>{round=24;turn='black'},snapshot:()=>tacticalSnapshot(),restore:s=>tacticalRestore(s),legal:()=>{turn='black';return cpuCandidates()},choose:()=>{turn='black';return growthChoose()},search:depth=>{turn='black';return growthSearch(tacticalSnapshot(),depth)},level:()=>growthLevel(),losses:()=>growthLosses,observations:()=>growthEvidence.size,finish:()=>growthFinish('white','test'),save:()=>growthMemory.save(),stats:()=>growthMemory.stats()}";
 code=code.replace('return {state:()=>({phase,turn,round,','return {'+probe+',state:()=>({phase,turn,round,');
 const fn=new Function('return '+code.slice(code.indexOf('export function ')+7).replace(/;\s*$/,''))();
 const els=new Map(),document={body:element(),getElementById(id){if(!els.has(id))els.set(id,element());return els.get(id)},createElement:element,createTextNode(s){return {textContent:s}},querySelectorAll(){return []}};
 const window={localStorage:storage,ZaamdBattleSound:{unlock(){},isEnabled(){return false},play(){}},addEventListener(){}};
 const lab=fn({document,window,setTimeout:()=>1,clearTimeout(){},clearInterval(){},confirm:()=>true,chargeWork(){}}).lab;
 lab.opening();return {lab,window};
}
const level=Number(process.env.PACKAGE_LEVEL||2),seed={version:1,losses:level-1,entries:[['prior-observation',2]]};
const values=new Map([[key,JSON.stringify(seed)],[oldCache,JSON.stringify({version:1,roots:[],evals:[['stale-eval',99999]]})]]);
const reads=[],writes=[],storage={getItem(k){reads.push(k);return values.get(k)??null},setItem(k,v){writes.push(k);values.set(k,v)}};
const {lab,window}=make(candidate,storage);
assert.equal(lab.level(),level);assert.equal(lab.observations(),1);assert.equal(lab.losses(),level-1);
assert.ok(reads.includes(key));assert.ok(reads.includes(newCache));assert.ok(!reads.includes(oldCache));assert.equal(lab.stats().evals,0);
const state=lab.snapshot(),legal=lab.legal();if(id==='mission06')assert.equal(JSON.parse(state).cells.flat().filter(p=>p.side==='white'&&p.k==='core_2').length,0);assert.ok(legal.length);
const start=performance.now(),move=lab.choose(),ms=performance.now()-start;
assert.ok(legal.some(m=>JSON.stringify(m)===JSON.stringify(move)));assert.equal(lab.snapshot(),state);
const status=window.ZaamdMissionSearchStatus();assert.equal(status.level,level);assert.ok(status.completedDepth>=1&&status.completedDepth<=6);
assert.ok(status.nodes<=(level===1?0:level===2?12001:level===3?24001:level===4?70001:120001));
if(level>1){lab.save();assert.ok(values.has(newCache));const reloaded=make(candidate,storage).lab;assert.equal(reloaded.level(),level);assert.equal(reloaded.observations(),1);assert.equal(reloaded.snapshot(),state);const r=reloaded.search(level);assert.equal(r.cacheHit,true);assert.deepEqual(r.move,move);assert.equal(reloaded.snapshot(),state)}
assert.equal(values.get(key),JSON.stringify(seed));assert.ok(!writes.includes(oldCache));
if(id==='mission06'&&level>1){lab.late();const before=lab.snapshot(),late=lab.search(level);assert.ok(late.target<=2);assert.equal(lab.snapshot(),before);assert.ok(lab.legal().some(m=>JSON.stringify(m)===JSON.stringify(late.move)))}
lab.finish();const saved=JSON.parse(values.get(key));assert.equal(saved.losses,level);assert.ok(saved.entries.some(([k,v])=>k==='prior-observation'&&v===2));assert.ok(saved.entries.length>=2);
const again=make(candidate,storage).lab;assert.equal(again.level(),Math.min(5,level+1));assert.equal(again.observations(),saved.entries.length);
console.log(JSON.stringify({mission:id,packageLevel:level,move,status,ms,learningPreserved:true,cacheSeparated:true,otherMissionsUnchanged:true,mission06NoWhiteCore:id==='mission06'}));
