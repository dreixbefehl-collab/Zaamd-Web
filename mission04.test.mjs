import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
const html=readFileSync(new URL('./mission04.html',import.meta.url),'utf8');
const source=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n');
const boot="if(progressRead('training')&&progressRead('mission01')&&progressRead('mission02')&&progressRead('mission03'))intro();else location.replace('index.html#training');";
assert.ok(source.includes(boot));
const expose=`globalThis.m={
 prepare({layout,player='white',n=1}){cells=Array.from({length:35},()=>[]);for(const [i,k,s] of layout)cells[i].push(piece(k,s));turn=player;round=n;phase='play';animating=false;stock={white:0,black:0};score={white:0,black:0};dead={white:[],black:[]};u={white:'KING',black:'KNIGHT'};},
 state(){return {turn,round,phase,cells,ally:alliesAlive(),bosses:bossesRemaining(),winner:crownWinner()}},
 end, ranges, up, kill, depart, cpuChoose, cpuCandidates, cpuApply, bossesInImmediateDanger, tacticalMap, tacticalThreats, tacticalDistance, tacticalSnapshot, tacticalReplies, tacticalApply,
 commitCpu(m){cpuApply(m)},
 remove(i){cells[i].pop()},
 placement(){phase='placement';placementPick=null}, pick(k){placementPick=k}, placeAt, placedCount, clearPlacement, confirmPlacement, finaleFormation, enemyArrival, realOpening:opening,
 finaleTestHooks(){render=()=>{};globalThis.events=[];finish=(w,why)=>{phase='end';globalThis.out={w,why}};storyLine=async(k,l)=>{globalThis.events.push([k,l]);if(k==='cannon')globalThis.events.push(['beamCount',window.beams.length])};finaleMotion=async(i,f,s)=>{globalThis.events.push([i,f,s]);return true}}, realVictory:victory, realTimeout:timeoutFinale,

 intercept(){render=()=>{};finish=(w,why)=>{phase='end';globalThis.out={w,why}};victory=(reason)=>{phase='story';globalThis.out={w:'white',reason}};opening=()=>{phase='play';globalThis.opened=true};timeoutFinale=()=>{phase='finale';globalThis.out={timeout:true}};cpuAct=()=>{}}
};`;
function fixture(layout,player='white',n=1){
 const el=()=>({textContent:'',setAttribute(){},addEventListener(){},paused:true,style:{}});
 const elements=new Map();const document={getElementById(id){if(!elements.has(id))elements.set(id,el());return elements.get(id)}};
 const window={ZaamdBattleSound:{isEnabled:()=>true},ZaamdBattleEffects:{play:async(...args)=>{window.beams.push(args.slice(1,5))}},beams:[],addEventListener(){}};
 const context=vm.createContext({document,window,console,setTimeout:fn=>{fn();return 1},clearTimeout(){},clearInterval(){},encodeURIComponent,Math});
 vm.runInContext(source.replace(boot,expose),context,{filename:'mission04-inline.js'});
 context.beams=window.beams;context.m.intercept();context.m.prepare({layout,player,n});return context;
}
const enemy=[[2,'knight','black'],...[5,6,7,8,9,1,3].map(i=>[i,'soldier','black'])];
const layout=[...enemy,[27,'king','white'],[31,'servant','white'],[32,'fighter','white'],[33,'guard','white']];

test('empty initial board and exact ordered reinforcements',async()=>{const c=fixture([]);assert.ok(html.includes("cells=Array.from({length:35},()=>[]);placementPick=null"));c.m.finaleTestHooks();await c.m.realOpening();assert.equal(c.m.state().cells.flat().length,8);assert.equal(c.m.state().cells[2][0].k,'knight');assert.equal(c.m.state().cells.filter(a=>a[0]?.k==='soldier').length,7);assert.equal(c.events.slice(0,8).map(a=>a[0]).join(','),'5,6,7,8,9,1,3,2');assert.equal(c.m.state().phase,'play')});
test('only four allowed placements, unique pieces, start after all placed',()=>{const c=fixture([]);c.m.placement();c.m.pick('king');assert.equal(c.m.placeAt(0),false);assert.equal(c.m.placeAt(27),true);assert.equal(c.m.confirmPlacement(),false);for(const [i,k] of [[31,'servant'],[32,'fighter'],[33,'guard']]){c.m.pick(k);assert.equal(c.m.placeAt(i),true)}assert.equal(c.m.confirmPlacement(),true);assert.equal(c.opened,true)});
test('only knight defeat wins; all KING lost fails',()=>{const c=fixture(layout);c.m.remove(5);assert.equal(c.m.state().winner,null);c.m.remove(2);c.m.end();assert.equal(c.out.w,'white');const d=fixture([...enemy,[27,'soldier','white']]);d.m.end();assert.equal(d.out.w,'black')});
test('20 turns, victory takes priority',()=>{const c=fixture(layout,'white',20);c.m.end();assert.equal(c.out.timeout,true);const d=fixture(layout,'white',20);d.m.remove(2);d.m.end();assert.equal(d.out.w,'white')});
test('transform candidates are legal, simulation reversible, action changes form only',()=>{const c=fixture(layout,'black');const before=c.m.tacticalSnapshot();const forms=c.m.cpuCandidates().filter(m=>m.kind==='transform');assert.equal(forms.map(m=>m.form).join(','),'2,3');const m=c.m.cpuChoose();assert.ok(m);assert.equal(c.m.tacticalSnapshot(),before);assert.ok(c.m.cpuCandidates().some(a=>JSON.stringify(a)===JSON.stringify(m)));c.m.cpuApply(forms[0]);assert.equal(c.m.state().cells[2][0].form,2);assert.equal(c.m.state().cells.flat().length,12);assert.equal(c.m.cpuCandidates().filter(m=>m.kind==='transform').map(m=>m.form).join(','),'1,3')});
test('CPU selects a tactically advantageous transformation in at least one position',()=>{let chosen=false;for(const i of [6,7,8,11,12,13,16,17,18]){for(const j of [20,21,22,23,24,25,26,27,28,29]){const c=fixture([[i,'knight','black'],[j,'king','white']],'black');const before=c.m.tacticalSnapshot();const m=c.m.cpuChoose();assert.equal(c.m.tacticalSnapshot(),before);if(m?.kind==='transform'){chosen=true;break}}if(chosen)break}assert.ok(chosen)});
test('no soldier covers knight, no illegal shooting in clash',()=>{const c=fixture(layout,'black');assert.ok(!c.m.cpuCandidates().some(m=>m.kind==='merge'&&m.j===2));for(const m of c.m.cpuCandidates().filter(m=>m.kind==='shoot'))assert.ok(!c.m.ranges(m.j).get(m.i)?.active)});
test('victory dialogue, transform, two suppression effects and final tableau',async()=>{const c=fixture(layout);c.m.finaleTestHooks();await c.m.realVictory();assert.equal(c.out.w,'white');assert.equal(c.m.state().cells[17].map(p=>p.k).join(','),'cannon,knight');assert.equal(c.m.state().cells[17][1].form,2);assert.equal(c.m.state().cells[17][1].storySuppress,true);assert.equal(c.m.state().cells[7][0].k,'fighter');assert.equal(c.beams.map(a=>a[2]).join(','),'transform,suppress,suppress');assert.ok(c.events.some(a=>a[1]==='急げ！！親衛隊が駆けつけるぞ！！'));assert.ok(c.events.some(a=>a[1]==='つづく。'))});
test('timeout cannon dialogue then every white square shot',async()=>{const c=fixture(layout,'white',20);c.m.finaleTestHooks();await c.m.realTimeout();assert.equal(c.out.w,'black');assert.equal(c.beams.length,4);assert.equal(c.events[1][1],'サァ！！ショータイム！！');assert.equal(c.events[2][1],0);assert.equal(c.m.state().cells.flat().filter(p=>p.side==='white').length,0)});
test('title and unlock progress keys',()=>{assert.ok(html.includes('騎士の真意'));assert.ok(html.includes("progressWrite('mission04')"));assert.ok(!html.includes("progressWrite('mission03')"));assert.ok(html.includes("progressRead('mission03'))intro()"))});
