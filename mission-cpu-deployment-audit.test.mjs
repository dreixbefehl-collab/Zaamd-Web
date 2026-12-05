// Offline CPU reserve audit. Published sources are not modified.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const mod=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const exact=(s,a,b)=>{assert.equal(s.split(a).length,2,a.slice(0,90));return s.replace(a,()=>b)};
const ids=['02','03','04','05','06','07','08','08win'];
async function make(id,enabled){
 const file='mission'+id+'-replay.generated.mjs';
 let s=read(file);
 if(enabled&&['02','03','04'].includes(id)){
  const start=s.indexOf('function cpuCandidates()'),end=s.indexOf('function cpuApply(',start);
  assert.ok(start>=0&&end>start);
  s=s.slice(0,start)+exact(s.slice(start,end),' return options}'," if(stock.black>0)for(let j=0;j<20;j++)if(!top(j))options.push({i:j,j,kind:'deploy'});\n return options}")+s.slice(end);
  const sig=id==='04'?'function cpuApply({i,j,kind,form}){':'function cpuApply({i,j,kind}){';
  s=exact(s,sig,sig+"if(kind==='deploy'){cells[j].push(piece('soldier','black'));stock.black--;return}");
  const act="const m=cpuChoose();if(!m){cpuNote='CPU 待機';end();return}";
  s=exact(s,act,act+"if(m.kind==='deploy'){cpuNote='兵：投入';window.ZaamdBattleSound.play('deploy');cpuApply(m);end();return}");
 }
 if(enabled==='guarded'){
  // Rank every ordinary action exactly as before. A deployment may replace
  // the best ordinary move only if its tactical safety improves, or the
  // same safety is accompanied by strictly stronger immediate threats.
  s=exact(s,'let best=null,bestKey=null;','let best=null,bestKey=null,deployBest=null,deployKey=null;');
  s=exact(s,'if(!bestKey||tacticalCompare(key,bestKey)>0){best=m;bestKey=key}',"if(m.kind==='deploy'){if(!deployKey||tacticalCompare(key,deployKey)>0){deployBest=m;deployKey=key}}else if(!bestKey||tacticalCompare(key,bestKey)>0){best=m;bestKey=key}");
  s=exact(s,' return best\n}\nfunction cpuAct()', " if(!best)return deployBest;\n if(deployBest){const a=tacticalCompare(deployKey.slice(0,4),bestKey.slice(0,4)),b=tacticalCompare(deployKey.slice(4,7),bestKey.slice(4,7));if(a>0||(a===0&&b>0))return deployBest;}\n return best\n}\nfunction cpuAct()");
 }
 s=exact(s,'function cpuChoose(){','let deployTrace=[];\nfunction originalCpuChoose(){');
 s=exact(s,'function cpuAct(){',"function cpuChoose(){const count=cpuCandidates().filter(m=>m.kind==='deploy').length,before=stock.black;const m=originalCpuChoose();deployTrace.push({round,stock:before,candidates:count,chosen:m?.kind??null});return m}\nfunction cpuAct(){");
 const hooks=[
  ",cpuAct,board,actions,",
  "testTrace:()=>deployTrace,testOptions:()=>tacticalReplies(),",
  "testPreview:m=>{const snap=tacticalSnapshot();try{tacticalApply(m);const v=tacticalOutcome(),map=tacticalMap();return -100000*v[0]-10000*v[1]+50*map.white.length-25*map.black.length+12*map.whiteRange.size-10*map.blackRange.size+20*stock.white}finally{tacticalRestore(snap)}},",
  "testDeploy:()=>{const snap=tacticalSnapshot();try{stock.black=0;assertLocal(cpuCandidates().filter(m=>m.kind==='deploy').length===0);stock.black=1;const choices=cpuCandidates().filter(m=>m.kind==='deploy'),expected=cells.slice(0,20).flatMap((a,i)=>a.length?[]:[i]);if(choices.length){assertLocal(JSON.stringify(choices.map(m=>m.j))===JSON.stringify(expected));for(const m of choices){const prev=tacticalSnapshot();cpuApply(m);assertLocal(stock.black===0&&top(m.j).k==='soldier'&&top(m.j).side==='black');assertLocal(cpuCandidates().filter(a=>a.kind==='deploy').length===0);tacticalRestore(prev)}}return {count:choices.length,expected:expected.length}}finally{tacticalRestore(snap)}}};"
 ].join('\n');
 s=exact(s,',cpuAct,board,actions};',hooks);
 s="const assertLocal=v=>{if(!v)throw Error('deployment invariant')};\n"+s;
 let runtime=read('mission02-replay.mjs').replace(/from '(\.\/[^']+)'/g,(all,path)=>'from '+JSON.stringify(path==='./'+file?mod(s):new URL(path,import.meta.url).href));
 runtime=exact(runtime,'return {state,input,actions:()=>game.actions.children.map(e=>({text:e.textContent,disabled:e.disabled})),work:()=>work};','return {state,input,actions:()=>game.actions.children.map(e=>({text:e.textContent,disabled:e.disabled})),work:()=>work,trace:game.testTrace,options:game.testOptions,preview:game.testPreview,deploy:game.testDeploy};');
 return (await import(mod(runtime))).createMissionReplay;
}
function run(make,id,seed,limit,layout,probe=false){
 const g=make('mission'+id);let rng=seed;
 const click=(k,i)=>assert.ok(g.input([k,i]),'illegal input '+k+':'+i);
 const action=t=>{const i=g.actions().findIndex(a=>!a.disabled&&(typeof t==='string'?a.text===t:t.test(a.text)));assert.ok(i>=0,'missing action '+t);click('action',i)};
 if(g.state().phase==='placement'){for(const [k,i] of layout.entries()){click('action',k);click('board',i)}action('配置完了')}
 if(probe)return g.deploy();
 try{
 for(let n=0;n<limit&&g.state().phase==='play';n++){
 const moves=g.options().filter(m=>['move','merge','melee','shoot','suppress','destroy','deploy','burst','transform'].includes(m.kind)).map(m=>({m,score:g.preview(m)})).sort((a,b)=>b.score-a.score);
 if(!moves.length)break;
 rng=(Math.imul(rng,1664525)+1013904223)>>>0;
 const m=moves[Math.floor(rng/4294967296*Math.min(3,moves.length))].m;
 if(m.kind==='deploy'){action(/^兵投入 /);click('board',m.j);continue}
 click('board',m.i);
 if(m.kind==='destroy'){action('制圧破壊');continue}
 if(m.kind==='transform'){action('変形 '+m.form);continue}
 if(m.kind==='burst'){action('連射');click('board',m.j);if(g.state().phase!=='end'&&g.state().mode==='連射2')click('board',m.k);continue}
 click('board',m.j);if(m.kind!=='move')action({merge:'合流',melee:'格闘',shoot:'射撃',suppress:'制圧'}[m.kind]);
 }
 }catch(e){if(e.message!=='work_limit')throw e;return {complete:false,reason:'work_limit',trace:g.trace(),work:g.work()}}
 const s=g.state();return {complete:s.phase==='end',winner:s.winner,round:s.round,trace:g.trace(),work:g.work()};
}
const results=[];
for(const id of ids){
 const early=['02','03','04'].includes(id),base=await make(id,false),variants=early?[[false,base],[true,await make(id,true)],['guarded',await make(id,'guarded')]]:[[false,base]];
 for(const [enabled,create] of variants){
  const probe=run(create,id,7,0,[27,31,32,33],true);
  assert.equal(probe.count,early&&!enabled?0:probe.expected);
  const rows=[];
  // First verify 02–06 in natural play. Later missions receive candidate probes.
  if(['02','03','04','05','06'].includes(id))for(const [seed,layout] of [[7,[27,31,32,33]],[61,[31,27,33,32]],[311,[32,33,27,31]],[113,[33,32,31,27]],[197,[27,32,31,33]],[27011,[31,33,32,27]],[27019,[32,31,33,27]],[27031,[33,27,32,31]]]){
   const a=run(create,id,seed,id==='05'?10:id==='06'?25:20,layout);
   rows.push({seed,complete:a.complete,winner:a.winner,round:a.round,work:a.work,reserveTurns:a.trace.filter(t=>t.stock>0).length,eligibleTurns:a.trace.filter(t=>t.candidates>0).length,deploys:a.trace.filter(t=>t.chosen==='deploy').length});
  }
  results.push({mission:id,enabled,probe,rows});
 }
}
console.log(JSON.stringify({experiment:'cpu_reserve_deployment_audit',results,note:'Synthetic stock probes 02–08; natural restricted legal player policy 02–06; incomplete matches not scored. Experimental additions only.'}));
