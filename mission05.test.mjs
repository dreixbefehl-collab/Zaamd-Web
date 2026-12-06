import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
const html=readFileSync(new URL('./mission05.html',import.meta.url),'utf8');
const source=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n');
const boot="if(progressRead('training')&&progressRead('mission01')&&progressRead('mission02')&&progressRead('mission03')&&progressRead('mission04'))intro();else location.replace('index.html#training');";
assert.ok(source.includes(boot));
const expose=`globalThis.m={
 prepare({layout,player='white',n=1}){cells=Array.from({length:35},()=>[]);for(const [i,k,s] of layout)cells[i].push(piece(k,s));turn=player;round=n;phase='play';animating=false;stock={white:0,black:0};score={white:0,black:0};dead={white:[],black:[]};u={white:'KNIGHT',black:'EMPEROR'};},
 setStock(side,n){stock[side]=n}, tacticalOutcome,
 state(){return {turn,round,phase,cells,stock,ally:alliesAlive(),bosses:bossesRemaining(),winner:crownWinner()}},
 end, ranges, up, kill, depart, cpuChoose, cpuCandidates, cpuApply, bossesInImmediateDanger, tacticalMap, tacticalThreats, tacticalDistance, tacticalSnapshot, tacticalReplies, tacticalApply,
 commitCpu(m){cpuApply(m)},
 remove(i){cells[i].pop()},
 initialLayout, knightIndex, realVictory:victory,
 finaleTestHooks(){render=()=>{};globalThis.events=[];finish=(w,why)=>{phase='end';globalThis.out={w,why}};storyLine=async(k,l)=>{globalThis.events.push([k,l])};finaleMotion=async(i,f,s)=>{globalThis.events.push([i,f,s]);return true}},
 intercept(){render=()=>{};finish=(w,why)=>{phase='end';globalThis.out={w,why}};victory=(why)=>{phase='finale';globalThis.out={w:'white',why}};cpuAct=()=>{}}
};`;
function fixture(layout,player='white',n=1){
 const el=()=>({textContent:'',setAttribute(){},addEventListener(){},paused:true,style:{}});
 const elements=new Map();const document={getElementById(id){if(!elements.has(id))elements.set(id,el());return elements.get(id)}};
 const window={ZaamdBattleSound:{isEnabled:()=>true},ZaamdBattleEffects:{play:async(...args)=>{window.beams.push(args.slice(1,5))}},beams:[],addEventListener(){}};
 const context=vm.createContext({document,window,console,setTimeout:fn=>{fn();return 1},clearTimeout(){},clearInterval(){},encodeURIComponent,Math});
 vm.runInContext(source.replace(boot,expose),context,{filename:'mission05-inline.js'});
 context.beams=window.beams;context.m.intercept();context.m.prepare({layout,player,n});return context;
}
const layout=[[2,'soldier','black'],[6,'soldier','black'],[7,'cannon','black'],[8,'soldier','black'],[26,'soldier','white'],[27,'knight','white'],[28,'soldier','white'],[32,'soldier','white']];
test('exact initial formation and white knight',()=>{const c=fixture(layout);assert.equal(JSON.stringify(c.m.initialLayout),JSON.stringify(layout));assert.ok(html.includes("for(const [i,k,side] of initialLayout)cells[i]=[piece(k,side)]"));assert.equal(c.m.state().turn,'white');assert.equal(c.m.state().cells[27][0].k,'knight')});
test('cannon defeat wins immediately',()=>{const c=fixture(layout);c.m.remove(7);c.m.end();assert.equal(c.out.w,'white');assert.equal(c.out.why,'砲を倒した')});
test('knight loss fails even with soldiers',()=>{const c=fixture(layout,'black',10);c.m.remove(27);c.m.end();assert.equal(c.out.w,'black')});
test('twenty-five complete rounds including final CPU action',()=>{const c=fixture(layout,'white',24);c.m.end();assert.equal(c.m.state().turn,'black');c.m.end();assert.equal(c.m.state().round,25);c.m.end();assert.equal(c.m.state().turn,'black');assert.equal(c.out,undefined);c.m.end();assert.equal(c.out.w,'white');assert.equal(c.out.why,'25ターン生存した')});
test('knight forms simulated as legal replies',()=>{const c=fixture(layout,'black');const options=c.m.tacticalReplies().filter(m=>m.kind==='transform');assert.equal(options.map(m=>m.form).join(','),'2,3');c.m.tacticalApply(options[0]);assert.equal(c.m.state().cells[27][0].form,2);assert.equal(c.m.tacticalReplies().filter(m=>m.kind==='transform').map(m=>m.form).join(','),'1,3')});
test('CPU legal and restores state for search',()=>{for(const pos of [12,17,22,27]){const c=fixture(layout.map(([i,k,s])=>[k==='knight'?pos:i,k,s]),'black');const before=c.m.tacticalSnapshot();const m=c.m.cpuChoose();assert.ok(m);assert.equal(c.m.tacticalSnapshot(),before);assert.ok(c.m.cpuCandidates().some(a=>JSON.stringify(a)===JSON.stringify(m)))}});
test('CPU takes immediate knight defeat',()=>{const c=fixture([[7,'cannon','black'],[12,'knight','white'],[26,'soldier','white']],'black');const m=c.m.cpuChoose();assert.ok(m);c.m.cpuApply(m);assert.equal(c.m.state().ally,false)});
test('CPU recognizes safe pursuit of knight',()=>{const c=fixture([[7,'cannon','black'],[22,'knight','white']],'black');const m=c.m.cpuChoose();assert.ok(m);c.m.cpuApply(m);assert.ok(c.m.state().bosses>0)});
test('escape animation preserves other pieces and exact dialogue',async()=>{const c=fixture(layout);c.m.finaleTestHooks();await c.m.realVictory('25ターン生存した');assert.equal(c.out.w,'white');assert.equal(c.m.state().cells[27].length,0);assert.equal(c.m.state().cells[7][0].k,'cannon');assert.equal(c.events[0][1],'そろそろ頃合だな……。');assert.ok(c.events[1][1][1].transform.includes('120vw'));assert.equal(c.events[2][1],'キー！！ナンダトイウンダ！！');assert.equal(c.events[3][1],'つづく。')});
test('escape after cannon destroyed and covered knight remains valid',async()=>{const c=fixture([...layout,[27,'soldier','white']]);c.m.remove(7);c.m.finaleTestHooks();await c.m.realVictory('砲を倒した');assert.equal(c.out.w,'white');assert.equal(c.m.state().cells[27][0].k,'soldier')});
test('mission progress and unlock',()=>{assert.ok(html.includes('孤高の騎士'));assert.ok(html.includes("progressWrite('mission05')"));assert.ok(html.includes("progressRead('mission04'))intro()"));assert.ok(!html.includes("progressWrite('mission04')"))});

test('safe cannon attack on soldier earns reserve and grows level',()=>{const c=fixture([[7,'cannon','black'],[17,'soldier','white'],[32,'knight','white']],'black');const m=c.m.cpuChoose();assert.ok(m);assert.equal(m.i,7);assert.equal(m.j,17);assert.ok(['shoot','melee'].includes(m.kind));c.m.cpuApply(m);assert.equal(c.m.state().stock.black,1);assert.equal(c.m.state().cells.flat().find(p=>p.k==='cannon').lv,2)});
test('CPU deploy candidates only in empty own four rows when stock exists',()=>{const c=fixture(layout,'black');assert.equal(c.m.cpuCandidates().filter(m=>m.kind==='deploy').length,0);c.m.setStock('black',1);const d=c.m.cpuCandidates().filter(m=>m.kind==='deploy');assert.equal(d.length,16);assert.ok(d.every(m=>m.j<20&&!c.m.state().cells[m.j].length));const before=c.m.tacticalSnapshot();c.m.cpuChoose();assert.equal(c.m.tacticalSnapshot(),before);c.m.cpuApply(d[0]);assert.equal(c.m.state().stock.black,0);assert.equal(c.m.state().cells[d[0].j][0].k,'soldier');assert.equal(c.m.state().cells[d[0].j][0].side,'black')});
test('deploy conserves total soldier resources and can improve pursuit',()=>{const c=fixture([[7,'cannon','black'],[32,'knight','white']],'black');c.m.setStock('black',1);const before=c.m.tacticalOutcome()[2];const m=c.m.cpuCandidates().find(a=>a.kind==='deploy'&&a.j===19);c.m.cpuApply(m);assert.equal(c.m.tacticalOutcome()[2],before);let selected=false;for(const pos of [22,23,24,27,28,29,32,33,34]){const d=fixture([[0,'cannon','black'],[pos,'knight','white']],'black');d.m.setStock('black',1);if(d.m.cpuChoose()?.kind==='deploy'){selected=true;break}}assert.ok(selected)});
