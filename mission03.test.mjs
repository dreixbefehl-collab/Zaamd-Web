import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
const html=readFileSync(new URL('./mission03.html',import.meta.url),'utf8');
const source=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n');
const boot="if(progressRead('training')&&progressRead('mission01')&&progressRead('mission02'))intro();else location.replace('index.html#training');";
assert.ok(source.includes(boot));
const expose=`globalThis.m={
 prepare({layout,player='white',n=1}){cells=Array.from({length:35},()=>[]);for(const [i,k,s] of layout)cells[i].push(piece(k,s));turn=player;round=n;phase='play';animating=false;stock={white:0,black:0};score={white:0,black:0};dead={white:[],black:[]};u={white:'KING',black:'KNIGHT'};},
 state(){return {turn,round,phase,cells,ally:alliesAlive(),bosses:bossesRemaining(),winner:crownWinner()}},
 end, ranges, up, kill, depart, cpuChoose, cpuCandidates, cpuApply, bossesInImmediateDanger, tacticalMap, tacticalThreats, tacticalDistance, tacticalSnapshot, tacticalReplies, tacticalApply,
 commitCpu(m){cpuApply(m)},
 remove(i){cells[i].pop()},
 placement(){phase='placement';placementPick=null}, pick(k){placementPick=k}, placeAt, placedCount, clearPlacement, confirmPlacement,

 intercept(){render=()=>{};finish=(w,why)=>{phase='end';globalThis.out={w,why}};victory=(reason)=>{phase='story';globalThis.out={w:'white',reason}};opening=()=>{phase='play';globalThis.opened=true};cpuAct=()=>{}}
};`;
function fixture(layout,player='white',n=1){
 const el=()=>({textContent:'',setAttribute(){},addEventListener(){},paused:true,style:{}});
 const elements=new Map();const document={getElementById(id){if(!elements.has(id))elements.set(id,el());return elements.get(id)}};
 const window={ZaamdBattleSound:{isEnabled:()=>true},addEventListener(){}};
 const context=vm.createContext({document,window,console,setTimeout:()=>1,clearTimeout(){},clearInterval(){},encodeURIComponent,Math});
 vm.runInContext(source.replace(boot,expose),context,{filename:'mission03-inline.js'});
 context.m.intercept();context.m.prepare({layout,player,n});return context;
}
const enemy=[[2,'scholar','black'],[6,'soldier','black'],[7,'officer','black'],[8,'soldier','black']];
const layout=[...enemy,[27,'king','white'],[31,'servant','white'],[32,'fighter','white'],[33,'guard','white']];
test('exact initial layout and four allowed player positions',()=>{assert.ok(html.includes("cells[2]=[piece('scholar','black')];cells[7]=[piece('officer','black')];for(const i of [6,8])cells[i]=[piece('soldier','black')]"));const c=fixture(enemy);c.m.placement();assert.equal(c.m.placedCount(),0);assert.equal(c.m.confirmPlacement(),false);c.m.pick('king');for(let i=0;i<35;i++)if(![27,31,32,33].includes(i))assert.equal(c.m.placeAt(i),false);assert.equal(c.m.placeAt(27),true);for(const [i,k] of [[31,'servant'],[32,'guard'],[33,'fighter']]){c.m.pick(k);assert.equal(c.m.placeAt(i),true)}assert.equal(c.m.placedCount(),4);assert.equal(c.m.confirmPlacement(),true);assert.equal(c.opened,true);assert.equal(c.m.state().turn,'white')});
test('initial placement swaps pieces without duplication and permits reset',()=>{const c=fixture(enemy);c.m.placement();c.m.pick('king');c.m.placeAt(27);c.m.pick('fighter');c.m.placeAt(31);c.m.pick('king');c.m.placeAt(31);assert.equal(c.m.state().cells[31][0].k,'king');assert.equal(c.m.state().cells[27][0].k,'fighter');assert.equal(c.m.placedCount(),2);c.m.clearPlacement();assert.equal(c.m.placedCount(),0);assert.equal(c.m.state().bosses,2)});
test('either boss alone is insufficient to clear; both required',()=>{for(const i of [2,7]){const c=fixture(layout);c.m.remove(i);c.m.end();assert.equal(c.m.state().winner,null);assert.equal(c.m.state().bosses,1);assert.equal(c.m.state().turn,'black');c.m.remove(i===2?7:2);c.m.end();assert.equal(c.out.w,'white')}});
test('all four KING lost fails even if soldier survives',()=>{const c=fixture([...enemy,[27,'soldier','white']]);c.m.end();assert.equal(c.out.w,'black')});
test('no turn limit or enemy reinforcement',()=>{const c=fixture(layout,'white',99);c.m.end();assert.equal(c.m.state().turn,'black');c.m.end();assert.equal(c.m.state().round,100);assert.equal(c.out,undefined)});
test('CPU legal action and no simulation mutation',()=>{for(const pos of [17,18,22,27]){const c=fixture(layout.map(([i,k,s])=>[k==='king'?pos:i,k,s]),'black');const before=c.m.tacticalSnapshot();const m=c.m.cpuChoose();assert.ok(m);assert.ok(c.m.cpuCandidates().some(a=>a.i===m.i&&a.j===m.j&&a.kind===m.kind));assert.equal(c.m.tacticalSnapshot(),before);c.m.cpuApply(m);assert.ok(c.m.state().bosses>0)}});
test('no soldier covers either enemy boss',()=>{const c=fixture(layout,'black');assert.ok(!c.m.cpuCandidates().some(m=>m.kind==='merge'&&[2,7].includes(m.j)&&c.m.state().cells[m.i].at(-1).k==='soldier'))});
test('safe one-sided attack positioning retained',()=>{const c=fixture([[2,'scholar','black'],[6,'officer','black'],[8,'soldier','black'],[18,'king','white']],'black');const m=c.m.cpuChoose();c.m.cpuApply(m);const map=c.m.tacticalMap();assert.ok(map.black.some(a=>a.range.has(18)&&!map.whiteRange.has(a.i)));assert.equal(c.m.bossesInImmediateDanger(),0)});
test('CPU can eliminate a threat to either boss',()=>{const c=fixture([[2,'scholar','black'],[7,'officer','black'],[8,'soldier','black'],[18,'king','white']],'black');assert.equal(c.m.bossesInImmediateDanger(),1);const m=c.m.cpuChoose();c.m.cpuApply(m);assert.equal(c.m.bossesInImmediateDanger(),0)});
test('scripted lines and progress key',()=>{for(const line of ['好きな場所に駒を配置しろ。','(☆マークの場所しか選べない)','やれやれ、今度は我々の番か。','強そうなのが2人もいるぅ(涙)','いいから行け！','みんなで行くよ！(笑)','ピクニックだぜ！','こんなバカの相手なのか……。','全滅せずに、官と博を倒せ。幸運を祈る。',"progressWrite('mission03')"])assert.ok(html.includes(line));assert.ok(!html.includes("progressWrite('mission02')"))});
