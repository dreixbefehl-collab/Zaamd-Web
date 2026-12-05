// TEST ONLY: compare full CPU-search replay with legal CPU-move replay.
// Not imported by the Worker. The alternative does NOT prove that the
// recorded CPU move was the exact move the normal AI would have chosen.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {mission05Win} from './mission05-win-log.test.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const data=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const exact=(s,a,b)=>{assert.equal(s.split(a).length,2,a);return s.replace(a,()=>b)};
let generated=read('./mission05-replay.generated.mjs');
generated=exact(generated,'setup();\nreturn {state:',`const testOriginalChoose=cpuChoose;
let testMoves=[],testCursor=0,testReplay=false;
cpuChoose=()=>{
 if(!testReplay){
  const move=testOriginalChoose();testMoves.push(move===null?null:{...move});return move;
 }
 if(testCursor>=testMoves.length)throw Error('missing_cpu_move');
 const supplied=testMoves[testCursor++],legal=cpuCandidates();
 if(supplied===null){if(legal.length)throw Error('illegal_cpu_pass');return null}
 if(!supplied||typeof supplied!=='object'||Array.isArray(supplied))throw Error('invalid_cpu_move');
 const keys=Object.keys(supplied).sort().join(',');
 const matched=legal.find(m=>Object.keys(m).sort().join(',')===keys&&Object.keys(m).every(k=>m[k]===supplied[k]));
 if(!matched)throw Error('illegal_cpu_move');
 return matched;
};
setup();
return {testMoves:()=>structuredClone(testMoves),testUse:moves=>{testReplay=true;testMoves=structuredClone(moves);testCursor=0},testRemaining:()=>testMoves.length-testCursor,state:`);
let runtime=read('./mission02-replay.mjs');
runtime=runtime.replace(/from '(\.\/[^']+)'/g,(_,p)=>'from '+JSON.stringify(p==='./mission05-replay.generated.mjs'?data(generated):new URL(p,import.meta.url).href));
runtime=exact(runtime,'work:()=>work};','work:()=>work,cpuMoves:game.testMoves,useCpuMoves:game.testUse,remainingCpuMoves:game.testRemaining};');
const {createMissionReplay}=await import(data(runtime));
function run(moves){
 const g=createMissionReplay('mission05'),start=performance.now(),c=process.cpuUsage();
 if(moves!==undefined)g.useCpuMoves(moves);
 const states=[];
 for(const e of mission05Win){assert.equal(g.input(e),true);states.push(g.state())}
 assert.equal(g.state().winner,'white');
 if(moves!==undefined)assert.equal(g.remainingCpuMoves(),0);
 const elapsed=process.cpuUsage(c);
 return {states,moves:g.cpuMoves(),work:g.work(),wallMs:Math.round(performance.now()-start),cpuMs:Math.round((elapsed.user+elapsed.system)/1000)};
}
const full=run(),light=run(full.moves);
assert.deepEqual(light.states,full.states);
assert.ok(light.work<full.work/10,'expected major computation savings');
assert.throws(()=>run([]),/missing_cpu_move/);
assert.throws(()=>run([null,...full.moves.slice(1)]),/illegal_cpu_pass/);
assert.throws(()=>run([{i:999,j:999,kind:'move'},...full.moves.slice(1)]),/illegal_cpu_move/);
assert.throws(()=>run([...full.moves,null]),/0/);
for(const [mode,r] of [['full_cpu_search',full],['legal_cpu_moves_only',light]])console.log(JSON.stringify({test:'mission_light_comparison',mode,work:r.work,wallMs:r.wallMs,cpuMs:r.cpuMs,bytes:Buffer.byteLength(JSON.stringify({events:mission05Win,cpuMoves:r.moves}))}));
console.log('Lightweight proof prototype only: verifies legal recorded CPU actions and victory; does not prove AI choice. No production routing.');
