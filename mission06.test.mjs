import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
const html=readFileSync(new URL('./mission06.html',import.meta.url),'utf8');
const source=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n');
const boot="if(progressRead('training')&&progressRead('mission01')&&progressRead('mission02')&&progressRead('mission03')&&progressRead('mission04')&&progressRead('mission05'))intro();else location.replace('index.html#training');";
assert.ok(source.includes(boot));
const expose=`globalThis.m={
 prepare({layout,player='white',n=1}){cells=Array.from({length:35},()=>[]);for(const [i,k,s] of layout)cells[i].push(piece(k,s));turn=player;round=n;phase='play';animating=false;stock={white:0,black:0};score={white:0,black:0};dead={white:[],black:[]};u={white:'KING',black:'KNIGHT'};},
 setStock(side,n){stock[side]=n}, setScore(n){score.white=n}, tacticalOutcome, hasPieceCrown,
 state(){return {turn,round,phase,cells,stock,score,ally:alliesAlive(),winner:crownWinner()}},
 end, ranges, up, kill, depart, cpuChoose, cpuCandidates, cpuApply, tacticalMap, tacticalThreats, tacticalDistance, tacticalSnapshot, tacticalReplies, tacticalApply,
 commitCpu(m){cpuApply(m)},
 remove(i){cells[i].pop()},
 placement(){phase='placement';placementPick=null},pick(k){placementPick=k},placeAt,placedCount,clearPlacement,confirmPlacement,enemyArrival,realOpening:opening,realResult:lessonResult,
 finaleTestHooks(){render=()=>{};globalThis.events=[];finish=(w,why)=>{phase='end';globalThis.out={w,why}};storyLine=async(k,l)=>{globalThis.events.push([k,l])};finaleMotion=async(i,f,s)=>{globalThis.events.push([i,f,s]);return true}},
 intercept(){render=()=>{};finish=(w,why)=>{phase='end';globalThis.out={w,why}};lessonResult=(pass)=>{phase='finale';globalThis.out={w:pass?'white':'black',pass}};opening=()=>{phase='play';globalThis.opened=true};cpuAct=()=>{}}
};`;
function fixture(layout,player='white',n=1){
 const el=()=>({textContent:'',setAttribute(){},addEventListener(){},paused:true,style:{}});
 const elements=new Map();const document={getElementById(id){if(!elements.has(id))elements.set(id,el());return elements.get(id)}};
 const window={ZaamdBattleSound:{isEnabled:()=>true},ZaamdBattleEffects:{play:async(...args)=>{window.beams.push(args.slice(1,5))}},beams:[],addEventListener(){}};
 const context=vm.createContext({document,window,console,setTimeout:fn=>{fn();return 1},clearTimeout(){},clearInterval(){},encodeURIComponent,Math});
 vm.runInContext(source.replace(boot,expose),context,{filename:'mission06-inline.js'});
 context.beams=window.beams;context.m.intercept();context.m.prepare({layout,player,n});return context;
}
const enemy=[[0,'core_2','black'],[1,'officer','black'],[2,'scholar','black'],[3,'general','black'],[4,'core_2','black'],[5,'soldier','black'],[6,'soldier','black'],[7,'knight','black'],[8,'soldier','black'],[9,'soldier','black']];
const layout=[...enemy,[27,'king','white'],[31,'servant','white'],[32,'guard','white'],[33,'fighter','white']];
test('free placement only four slots, all start Lv1',()=>{const c=fixture([]);c.m.placement();c.m.pick('king');assert.equal(c.m.placeAt(0),false);assert.equal(c.m.placeAt(27),true);assert.equal(c.m.confirmPlacement(),false);for(const [i,k] of [[31,'servant'],[32,'guard'],[33,'fighter']]){c.m.pick(k);assert.equal(c.m.placeAt(i),true)}assert.equal(c.m.confirmPlacement(),true);assert.ok(c.m.state().cells.flat().every(p=>p.lv===1))});
test('exact black formation and opening dialogue',async()=>{const c=fixture(layout.filter(a=>a[2]==='white'));c.m.finaleTestHooks();await c.m.realOpening();for(const [i,k,s] of enemy){assert.equal(c.m.state().cells[i][0].k,k);assert.equal(c.m.state().cells[i][0].side,s)}assert.equal(c.m.state().phase,'play');assert.ok(c.events.some(a=>a[1]==='試験範囲広くないでつか～！？'))});
test('only three original black crown pieces show marker',()=>{const c=fixture(layout);assert.equal(c.m.state().cells.flat().filter(c.m.hasPieceCrown).length,3);assert.ok([0,4,7].every(i=>c.m.hasPieceCrown(c.m.state().cells[i][0])))});
test('two cores worth 3 crowns, others not scored',()=>{const c=fixture(layout);c.m.kill(c.m.state().cells[1].pop());assert.equal(c.m.state().score.white,0);c.m.kill(c.m.state().cells[0].pop());assert.equal(c.m.state().score.white,1.5);assert.equal(c.m.state().winner,null);c.m.kill(c.m.state().cells[4].pop());c.m.end();assert.equal(c.out.w,'white')});
test('capturing knight plus one core clears',()=>{const c=fixture([[7,'knight','black'],[7,'king','white'],[0,'core_2','black']]);c.m.depart(7,12);assert.equal(c.m.state().score.white,1.5);c.m.kill(c.m.state().cells[0].pop());c.m.end();assert.equal(c.out.w,'white')});
test('no white crowns necessary, all four lost fails even with soldier',()=>{const c=fixture([...enemy,[27,'soldier','white']]);c.m.end();assert.equal(c.out.w,'black')});
test('25th player move win before timeout',()=>{const c=fixture(layout,'white',25);c.m.end();assert.equal(c.out.pass,false);const d=fixture(layout,'white',25);d.m.setScore(3);d.m.end();assert.equal(d.out.pass,true)});
test('legal CPU transforms, reserve deployment, and no core movement',()=>{const c=fixture(layout,'black');c.m.setStock('black',1);const options=c.m.cpuCandidates();assert.ok(options.some(a=>a.kind==='transform'));assert.ok(options.some(a=>a.kind==='deploy'));assert.ok(options.filter(a=>[0,4].includes(a.i)).every(a=>['coreLv','coreRevive'].includes(a.kind)));const before=c.m.tacticalSnapshot();const m=c.m.cpuChoose();assert.ok(m);assert.ok(options.some(a=>JSON.stringify(a)===JSON.stringify(m)));assert.equal(c.m.tacticalSnapshot(),before)});
test('CPU protects crowns against immediate loss',()=>{const c=fixture([[0,'core_2','black'],[1,'soldier','black'],[5,'king','white'],[27,'guard','white']],'black');c.m.setScore(1.5);const m=c.m.cpuChoose();assert.ok(m);c.m.cpuApply(m);assert.ok(c.m.tacticalOutcome()[1]);assert.ok(!c.m.tacticalReplies().some(a=>a.j===0&&['shoot','melee'].includes(a.kind)))});
test('CPU captures soldier gains stock and can deploy',()=>{const c=fixture([[7,'scholar','black'],[17,'soldier','white'],[32,'king','white'],[0,'core_2','black'],[4,'core_2','black']],'black');const m=c.m.cpuCandidates().find(a=>a.i===7&&a.j===17&&a.kind==='shoot');assert.ok(m);c.m.cpuApply(m);assert.equal(c.m.state().stock.black,1);const d=c.m.cpuCandidates().find(a=>a.kind==='deploy');assert.ok(d);c.m.cpuApply(d);assert.equal(c.m.state().stock.black,0)});
test('pass and timeout dialogue exact order',async()=>{for(const passed of [true,false]){const c=fixture(layout);c.m.finaleTestHooks();await c.m.realResult(passed);assert.equal(c.out.w,passed?'white':'black');assert.ok(c.events.some(a=>a[1]===(passed?'フッ、全員合格だ。':'全員赤点だ。')));assert.equal(c.events.at(-1)[1],passed?'……。':'それだけかいッ！！')}});
test('title and progress gate',()=>{assert.ok(html.includes('四天王の試験'));assert.ok(html.includes("progressWrite('mission06')"));assert.ok(html.includes("progressRead('mission05'))intro()"));assert.ok(!html.includes("progressWrite('mission04')"))});
