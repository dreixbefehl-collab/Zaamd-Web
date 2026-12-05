import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {createMissionReplay} from './mission02-replay.mjs';
import {mission05Win} from './mission05-win-log.test.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const source=read('./mission-replay-range-cache.mjs');
const old=JSON.parse(source.match(/^const rangeOriginal=(.*);$/m)[1]);
const cached=JSON.parse(source.match(/^const rangeCached=(.*);$/m)[1]);
const data=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
let runtime=read('./mission02-replay.mjs');
const ids=["mission02","mission03","mission04","mission05","mission06","mission07","mission08","mission08win"];
runtime=runtime.replace(/from '(\.\/[^']+)'/g,(_,p)=>{
 const s=read(p);assert.equal(s.split(cached).length,2);
 const reference=old.replace('function ranges(i){','function ranges(i){chargeWork();');
 const moduleSource=s.replace(cached,()=>reference);
 return 'from '+JSON.stringify(data(moduleSource));
});
const {createMissionReplay:uncached}=await import(data(runtime));
for(const id of ids){
 const a=createMissionReplay(id),b=uncached(id);
 const click=e=>{assert.equal(a.input(e),b.input(e),id);assert.deepEqual(a.state(),b.state(),id);assert.deepEqual(a.actions(),b.actions(),id);assert.equal(a.work(),b.work(),id)};
 if(a.state().phase==='placement'){for(const [k,i] of [27,31,32,33].entries()){click(['action',k]);click(['board',i])}click(['action',a.actions().findIndex(x=>x.text==='配置完了')])}
 if(id==='mission05'){for(const e of mission05Win)click(e);assert.equal(a.state().winner,'white');continue}
 const s=a.state();
 // Compare all selections and one actual legal opening using both engines.
 let moved=false;
 for(let i=0;i<35&&!moved;i++){
  if(s.cells[i].at(-1)?.side!=='white')continue;
  for(let j=0;j<35&&!moved;j++){
   if(s.cells[j].length)continue;
   const round=a.state().round;
   if(a.state().selection!==i)click(['board',i]);
   click(['board',j]);moved=a.state().round!==round||a.state().phase==='end';
  }
 }
 assert.ok(moved,id);
}
for(const [name,create] of [['uncached',uncached],['cached',createMissionReplay]]){
 const start=performance.now(),cpuStart=process.cpuUsage(),g=create('mission05');
 for(const e of mission05Win)assert.ok(g.input(e));
 assert.equal(g.state().winner,'white');
 console.log(JSON.stringify({test:'range_cache_benchmark',mode:name,wallMs:Math.round(performance.now()-start),work:g.work(),cpuMs:Math.round((process.cpuUsage(cpuStart).user+process.cpuUsage(cpuStart).system)/1000)}));
}
