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
 end, ranges, up, kill, depart,
 remove(i){cells[i].pop()},
 intercept(){render=()=>{};finish=(w,why)=>{phase='end';globalThis.out={w,why}};victory=()=>{phase='story';globalThis.out={w:'white'}};arriveKnightUnit=()=>{phase='arrival';globalThis.out={arrival:true}};cpuAct=()=>{}}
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
test('20th player action may still win',()=>{const c=fixture(layout,'white',20);c.m.remove(2);c.m.end();assert.equal(c.out.w,'white');});
test('20th player action without victory triggers reinforcements',()=>{const c=fixture(layout,'white',20);c.m.end();assert.equal(c.out.arrival,true);});
test('one ally remains playable, all four lost fails even with soldier',()=>{const c=fixture([...layout,[30,'soldier','white']]);for(const i of [27,31,32])c.m.remove(i);assert.equal(c.m.state().ally,true);c.m.remove(33);c.m.end();assert.equal(c.out.w,'black');});
test('CPU action advances round but player action does not',()=>{const c=fixture(layout,'white',19);c.m.end();assert.equal(c.m.state().turn,'black');assert.equal(c.m.state().round,19);const d=fixture(layout,'black',19);d.m.end();assert.equal(d.m.state().turn,'white');assert.equal(d.m.state().round,20);});
test('opening and ending dialogue preserved',()=>{for(const line of ['あら、ダメじゃない。脱獄はしてはいけないって、習わなかったのかしら？','私も勉強嫌いだわ！撤退！','五番煎じだ……！','お勉強の時間はおしまいよ。','……。(もういいかそれで。)'])assert.ok(html.includes(line));});
