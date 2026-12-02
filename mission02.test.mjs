import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
const html=readFileSync(new URL('./mission02.html',import.meta.url),'utf8');
const source=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n');
const boot="if(progressRead('training')&&progressRead('mission01'))intro();else location.replace('index.html#training');";
assert.ok(source.includes(boot));
const expose=`globalThis.m={
 prepare({layout,player='white',n=1}){cells=Array.from({length:35},()=>[]);for(const [i,k,s] of layout)cells[i].push(piece(k,s));turn=player;round=n;phase='play';animating=false;stock={white:0,black:0};score={white:0,black:0};dead={white:[],black:[]};u={white:'KING',black:'KNIGHT'};},
 state(){return {turn,round,phase,cells,ally:alliesAlive(),general:generalIndex(),winner:crownWinner()}},
 end, ranges, up, kill, depart, cpuChoose, cpuCandidates, cpuApply, generalInImmediateDanger, tacticalMap, tacticalThreats, tacticalDistance, tacticalSnapshot, tacticalReplies, tacticalApply,
 commitCpu(m){cpuApply(m)},
 remove(i){cells[i].pop()},
 intercept(){render=()=>{};finish=(w,why)=>{phase='end';globalThis.out={w,why}};victory=(reason)=>{phase='story';globalThis.out={w:'white',reason}};arriveKnightUnit=()=>{phase='arrival';globalThis.out={arrival:true}};cpuAct=()=>{}}
};`;
function fixture(layout,player='white',n=1){
 const el=()=>({textContent:'',setAttribute(){},addEventListener(){},paused:true,style:{}});
 const elements=new Map();const document={getElementById(id){if(!elements.has(id))elements.set(id,el());return elements.get(id)}};
 const window={ZaamdBattleSound:{isEnabled:()=>true},addEventListener(){}};
 const context=vm.createContext({document,window,console,setTimeout:()=>1,clearTimeout(){},clearInterval(){},encodeURIComponent,Math});
 vm.runInContext(source.replace(boot,expose),context,{filename:'mission02-inline.js'});
 context.m.intercept();context.m.prepare({layout,player,n});return context;
}
const layout=[[2,'general','black'],[6,'soldier','black'],[7,'soldier','black'],[8,'soldier','black'],[27,'king','white'],[31,'servant','white'],[32,'fighter','white'],[33,'guard','white']];
test('starting position and actual range engine',()=>{const c=fixture(layout);assert.equal(c.m.state().cells.flat().length,8);assert.equal(c.m.state().general,2);assert.equal(c.m.state().ally,true);assert.ok([...c.m.ranges(32)].some(([i,e])=>i===26&&e.active));});
test('15th player action may still win',()=>{const c=fixture(layout,'white',15);c.m.remove(2);c.m.end();assert.equal(c.out.w,'white');});
test('15th player action without victory triggers reinforcements',()=>{const c=fixture(layout,'white',15);c.m.end();assert.equal(c.out.arrival,true);});
test('one ally remains playable, all four lost fails even with soldier',()=>{const c=fixture([...layout,[30,'soldier','white']]);for(const i of [27,31,32])c.m.remove(i);assert.equal(c.m.state().ally,true);c.m.remove(33);c.m.end();assert.equal(c.out.w,'black');});
test('CPU action advances round but player action does not',()=>{const c=fixture(layout,'white',14);c.m.end();assert.equal(c.m.state().turn,'black');assert.equal(c.m.state().round,14);const d=fixture(layout,'black',14);d.m.end();assert.equal(d.m.state().turn,'white');assert.equal(d.m.state().round,15);});
test('opening and ending dialogue preserved',()=>{for(const line of ['あら、ダメじゃない。脱獄はしてはいけないって、習わなかったのかしら？','私も勉強嫌いだわ！撤退！','五番煎じだ……！','お勉強の時間はおしまいよ。','……。(もういいかそれで。)'])assert.ok(html.includes(line));});

test('reaching final row does not win, including all four KING majors',()=>{for(const k of ['king','servant','guard','fighter']){const c=fixture([[2,'general','black'],[0,k,'white']],'white',1);assert.equal(c.m.state().winner,null);c.m.end();assert.equal(c.m.state().turn,'black');assert.equal(c.out,undefined)}});
test('final row arrival on the last move fails if General remains',()=>{const c=fixture([[2,'general','black'],[0,'king','white']],'white',15);c.m.end();assert.equal(c.out.arrival,true)});
test('CPU considers merge and leaves board unchanged during selection',()=>{const c=fixture(layout,'black');const before=JSON.stringify(c.m.state());assert.ok(c.m.cpuCandidates().some(m=>m.kind==='merge'));const choice=c.m.cpuChoose();assert.ok(choice);assert.equal(JSON.stringify(c.m.state()),before);assert.ok(c.m.cpuCandidates().some(m=>m.i===choice.i&&m.j===choice.j&&m.kind===choice.kind))});
test('General defeat is the only victory dialogue and objective',()=>{assert.ok(html.includes('15手以内に将を倒せ'));assert.ok(!html.includes('敵陣最奥'));assert.ok(!html.includes('mission-goal'));assert.ok(!html.includes('breakthrough'));assert.ok(html.includes('私も勉強嫌いだわ！撤退！'))});

test('general must escape an immediate legal capture if safe reply exists',()=>{const c=fixture([[12,'general','black'],[6,'soldier','black'],[16,'guard','white'],[32,'fighter','white']],'black');assert.equal(c.m.generalInImmediateDanger(),true);const before=JSON.stringify(c.m.state());const m=c.m.cpuChoose();assert.ok(m);assert.equal(JSON.stringify(c.m.state()),before);c.m.cpuApply(m);assert.equal(c.m.generalInImmediateDanger(),false)});
test('friendly cover protects general from single attacks',()=>{const c=fixture([[12,'general','black'],[12,'soldier','black'],[16,'guard','white']],'black');assert.equal(c.m.generalInImmediateDanger(),false)});
test('suppressed general is immediately threatened',()=>{const c=fixture([[12,'general','black'],[12,'guard','white'],[6,'soldier','black']],'black');assert.equal(c.m.generalInImmediateDanger(),true)});

test('CPU never covers General with a soldier, including reported opening',()=>{const opening=layout.map(([i,k,s])=>[k==='king'?18:i,k,s]);for(const l of [layout,opening]){const c=fixture(l,'black');assert.ok(!c.m.cpuCandidates().some(m=>m.kind==='merge'&&m.j===2));const choice=c.m.cpuChoose();assert.ok(choice);c.m.cpuApply(choice);const stack=c.m.state().cells[c.m.state().general];assert.equal(stack.at(-1).k,'general')}});
test('soldier-to-soldier and General-to-soldier merges remain available',()=>{const c=fixture([[12,'general','black'],[21,'soldier','black'],[22,'soldier','black'],[32,'fighter','white']],'black');const m=c.m.cpuCandidates();assert.ok(m.some(x=>x.i===12&&x.j===21&&x.kind==='merge'));assert.ok(m.some(x=>x.i===21&&x.j===22&&x.kind==='merge'))});


test('CPU uses a genuine one-sided attack position against an approaching King',()=>{for(const king of [17,18]){const c=fixture(layout.map(([i,k,s])=>[k==='king'?king:i,k,s]),'black');const before=c.m.tacticalSnapshot(),m=c.m.cpuChoose();assert.equal(c.m.tacticalSnapshot(),before);c.m.commitCpu(m);const map=c.m.tacticalMap(),dest=m.kind==='shoot'||m.kind==='destroy'?m.i:m.j;assert.equal(map.whiteRange.has(dest),false);assert.ok(map.black.some(a=>a.i===dest&&a.range.has(king)));assert.equal(c.m.generalInImmediateDanger(),false);const next=c.m.cpuChoose();assert.equal(next.j,king);assert.ok(['shoot','melee'].includes(next.kind))}});
test('CPU can plan a safe approach before any immediate attack is possible',()=>{const c=fixture(layout.map(([i,k,s])=>[k==='king'?22:i,k,s]),'black');const first=c.m.cpuChoose();c.m.commitCpu(first);const next=c.m.cpuChoose();c.m.commitCpu(next);const map=c.m.tacticalMap();assert.ok(map.black.some(a=>a.range.has(22)&&!map.whiteRange.has(a.i)));assert.equal(c.m.generalInImmediateDanger(),false)});
