import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
const html=readFileSync(new URL('./mission08win.html',import.meta.url),'utf8');
const source=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n');
const boot="if(progressRead('training')&&progressRead('mission01')&&progressRead('mission02')&&progressRead('mission03')&&progressRead('mission04')&&progressRead('mission05')&&progressRead('mission06')&&progressRead(routeKey))intro();else location.replace('index.html#training');";
assert.ok(source.includes(boot));
const expose=`globalThis.m={
 prepare({layout,player='white',n=1}){cells=Array.from({length:35},()=>[]);for(const [i,k,s] of layout)cells[i].push(piece(k,s));turn=player;round=n;phase='play';animating=false;stock={white:0,black:0};score={white:0,black:0};dead={white:[],black:[]};u={white:whiteUnit,black:blackUnit};},
 setStock(side,n){stock[side]=n}, setScore(n,side='white'){score[side]=n}, tacticalOutcome, hasPieceCrown,
 state(){return {turn,round,phase,cells,stock,score,winner:crownWinner()}},
 end, ranges, up, kill, depart, cpuChoose, cpuCandidates, cpuApply, tacticalMap, tacticalThreats, tacticalDistance, tacticalSnapshot, tacticalReplies, tacticalApply,
 commitCpu(m){cpuApply(m)},
 remove(i){cells[i].pop()},
 initialBoard,whiteUnit,blackUnit,routeKey,clearKey, realIntro:intro, realFinish:finish, enableRender(){render=this.restoreRender},
 musicFirst(){musicQueue=['STREET FLOWER2.mp3'];lastBattle=null;return [nextBattle(),nextBattle()]},
 restoreRender:render, intercept(){render=()=>{};finish=(w,why)=>{phase='end';globalThis.out={w,why}};cpuAct=()=>{}}
};`;
function fixture(layout,player='white',n=1){
 const el=()=>({textContent:'',children:[],setAttribute(){},addEventListener(){},append(...a){this.children.push(...a)},replaceChildren(...a){this.children=a},remove(){},removeAttribute(){},load(){},pause(){this.paused=true},play(){this.paused=false;return Promise.resolve()},paused:true,style:{setProperty(){}},classList:{add(){},remove(){},toggle(){},contains(){return true}}});
 const elements=new Map();const document={body:el(),createElement:el,querySelectorAll(){return []},getElementById(id){if(!elements.has(id))elements.set(id,el());return elements.get(id)}};
 const window={localStorage:{data:new Map(),setItem(k,v){this.data.set(k,v)},getItem(k){return this.data.get(k)}},ZaamdBattleSound:{isEnabled:()=>true,unlock(){},play(){}},ZaamdBattleEffects:{play:async(...args)=>{window.beams.push(args.slice(1,5))}},beams:[],addEventListener(){}};
 const context=vm.createContext({document,window,console,setTimeout:fn=>{fn();return 1},clearTimeout(){},clearInterval(){},encodeURIComponent,Math});
 vm.runInContext(source.replace(boot,expose),context,{filename:'mission08win-inline.js'});
 context.beams=window.beams;context.m.intercept();context.m.prepare({layout,player,n});return context;
}
const expected=html.includes("routeKey='mission07loss'")?['KNIGHT','EMPEROR','mission07loss','mission08']:['KING','KNIGHT','mission07win','mission08win'];
const layout=()=>fixture([]).m.initialBoard().flatMap((a,i)=>a.map(p=>[i,p.k,p.side]));
test('branch identity and fresh fixed 20-piece formation',()=>{const c=fixture([]);assert.equal([c.m.whiteUnit,c.m.blackUnit,c.m.routeKey,c.m.clearKey].join(','),expected.join(','));const b=c.m.initialBoard();assert.equal(b.flat().length,20);assert.ok(b.flat().every(p=>p.lv===1));assert.equal(b[27][0].k,expected[0]==='KING'?'king':'knight');assert.equal(b[7][0].k,expected[1]==='KNIGHT'?'knight':'emperor');assert.ok([0,4,30,34].every(i=>b[i][0].k==='core_2'));assert.equal(b.flat().filter(c.m.hasPieceCrown).length,6)});
test('only two intro lines and no story or pilot dialogue',()=>{assert.ok(html.includes('これが本当に最後の戦いだ。'));assert.ok(html.includes('幸運を祈る。'));assert.ok(!html.includes('function storyLine'));assert.ok(!html.includes('ZaamdPilotDialogue.run'));assert.ok(!html.includes('function renderPlacement'))});
test('special first song followed by normal shuffle',()=>{const c=fixture([]);const [a,b]=c.m.musicFirst();assert.equal(a,'STREET FLOWER2.mp3');assert.ok(a!==b);assert.ok(html.includes("?'STREET FLOWER':battleTitles"))});
test('both crown victory conditions and no turn limit',()=>{for(const side of ['white','black']){const c=fixture(layout());c.m.setScore(3,side);c.m.end();assert.equal(c.out.w,side)}const c=fixture(layout(),'white',100);c.m.end();assert.equal(c.m.state().turn,'black')});
test('legal CPU skill and reserve actions; no mutation during search',()=>{const c=fixture(layout(),'black');c.m.setStock('black',1);const before=c.m.tacticalSnapshot();const opts=c.m.cpuCandidates();assert.ok(opts.some(a=>a.kind==='deploy'));assert.ok(opts.some(a=>a.kind==='coreLv'));assert.ok(opts.some(a=>a.kind===(expected[1]==='KNIGHT'?'transform':'accelerate')));const m=c.m.cpuChoose();assert.ok(opts.some(a=>JSON.stringify(a)===JSON.stringify(m)));assert.equal(c.m.tacticalSnapshot(),before)});
test('player legal skill and core replies',()=>{const c=fixture(layout(),'black');const a=c.m.tacticalReplies();assert.ok(a.some(m=>m.kind==='whiteCoreLv'));if(expected[0]==='KNIGHT')assert.ok(a.some(m=>m.kind==='transform'));assert.ok(!a.some(m=>[30,34].includes(m.i)&&['move','melee','shoot'].includes(m.kind)))});
test('CPU immediately takes winning crown',()=>{const c=fixture([[7,'cannon','black'],[12,'core_2','white'],[27,'knight','white'],[0,'core_2','black']],'black');c.m.setScore(1.5,'black');const m=c.m.cpuChoose();c.m.cpuApply(m);assert.equal(c.m.state().winner,'black')});
test('route unlock only and clear saved only on victory',()=>{assert.ok(html.includes("&&progressRead(routeKey))intro()"));assert.ok(html.includes("if(w==='white')progressWrite(clearKey)"));assert.ok(!html.includes("progressWrite('mission07')"))});

test('start button boots full board and plays special first track; finish saves only victory',()=>{const c=fixture([]);c.m.enableRender();c.m.realIntro();c.document.getElementById('missionStart').onclick();assert.equal(c.m.state().cells.flat().length,20);assert.equal(c.document.getElementById('lcBoard').children.length,35);assert.equal(c.document.getElementById('bgm').src,'STREET%20FLOWER2.mp3');c.m.realFinish('black','test');assert.equal(c.window.localStorage.getItem('zaamd-web.progress.v1.'+c.m.clearKey),undefined);c.m.realFinish('white','test');assert.equal(c.window.localStorage.getItem('zaamd-web.progress.v1.'+c.m.clearKey),'1')});
