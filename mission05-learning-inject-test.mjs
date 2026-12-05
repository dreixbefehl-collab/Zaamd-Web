// Test-only injection into an existing M05 HTML response (including Worker overlays).
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
const exact=(s,a,b)=>{assert.equal(s.split(a).length,2,a.slice(0,90));return s.replace(a,()=>b)};
export function injectMissionLearning(html){
const learner=read('mission05-learning-browser-experiment.mjs').replaceAll('export function ','function ');
const storage=read('mission05-learning-storage-experiment.mjs').replaceAll('export function ','function ').replaceAll('export const ','const ');
html=exact(html,'function cpuChoose(){',`let learningStorage=null;try{learningStorage=window.localStorage}catch{}\nconst learningStore=createLearningStore(learningStorage);
const learningLife=createLearningLifecycle({store:learningStore,createLearner:createWinAwareLearner});
let learningMemory=new Map(),learningTrace=[];
function cpuChoose(){`);
html=exact(html,'let best=null,bestKey=null;\n try{for(const m of options){','let best=null,bestKey=null;const ranked=[];\n try{for(const m of options){');
html=exact(html,'if(!bestKey||tacticalCompare(key,bestKey)>0){best=m;bestKey=key}','ranked.push({m,key});if(!bestKey||tacticalCompare(key,bestKey)>0){best=m;bestKey=key}');
html=exact(html,' return best\n}\nfunction cpuAct()',` if(!best)return best;
 const stateKey=round+":"+initial,id=m=>JSON.stringify(m);
 const eligible=ranked.filter(x=>x.key.slice(0,6).every((v,i)=>v===bestKey[i])&&x.key.at(-2)>=bestKey.at(-2)&&x.key.at(-1)>=bestKey.at(-1)).sort((a,b)=>-tacticalCompare(a.key,b.key));
 const used=learningMemory.get(stateKey)||[],isTrial=learningMemory.trialKeys?.has(stateKey)||false;
 const blocked=isTrial&&learningTrace.some(x=>x.trial);
 const pick=!blocked&&used.includes(id(best))?eligible.find(x=>!used.includes(id(x.m))):null;
 const chosen=pick?.m||best;
 const decision={stateKey,chosen:id(chosen),base:id(best),eligible:eligible.map(x=>id(x.m)),changed:!!pick,trial:isTrial&&!!pick};
 learningTrace.push(decision);learningLife.record(decision);return chosen
}
function cpuAct()`);
html=exact(html,'function setup(){','function setup(){learningMemory=learningLife.begin();learningTrace=[];');
html=exact(html,'function finish(w,why){','function finish(w,why){learningLife.finish(w);');
const boot="if(progressRead('training')&&progressRead('mission01')&&progressRead('mission02')&&progressRead('mission03')&&progressRead('mission04'))intro();else location.replace('index.html#training');";
html=exact(html,boot,`window.learningTest={state:()=>({phase,round,turn,animating}),trace:()=>learningTrace,read:()=>learningStore.read(),key:LEARNING_KEY,chooseReply:()=>{
 const choices=tacticalReplies().filter(m=>['move','merge','melee','shoot','suppress','transform','destroy','deploy'].includes(m.kind));
 const ranked=choices.map(m=>{const before=tacticalSnapshot();try{tacticalApply(m);if(!alliesAlive())return {m,score:-100000};if(!bossesRemaining())return {m,score:100000};const map=tacticalMap(),k=knightIndex(),dist=i=>Math.abs(i%5-k%5)+Math.abs(Math.floor(i/5)-Math.floor(k/5));return {m,score:-1000*map.black.filter(x=>x.range.has(k)).length+12*Math.min(12,...map.black.map(x=>dist(x.i)))+5*Math.min(12,...map.black.filter(x=>x.p.k==='cannon').map(x=>dist(x.i)))+7*(cells.flat().filter(p=>p.side==='white').length-cells.flat().filter(p=>p.side==='black').length)+3*stock.white+Number(cells[k].length===2)*8}}finally{tacticalRestore(before)}}).sort((a,b)=>b.score-a.score);return ranked[0]?.m||null
 }};window.addEventListener('pagehide',()=>learningLife.abandon());`+boot);
// Separate test-only script before original inline IIFE, avoid global collision.
html=exact(html,'<script>','<script>\n'+learner+'\n'+storage+'\n</script><script>');
return html;
}
