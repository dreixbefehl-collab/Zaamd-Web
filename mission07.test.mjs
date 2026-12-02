import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
const html=readFileSync(new URL('./mission07.html',import.meta.url),'utf8');
const source=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n');
const boot="if(progressRead('training')&&progressRead('mission01')&&progressRead('mission02')&&progressRead('mission03')&&progressRead('mission04')&&progressRead('mission05')&&progressRead('mission06'))intro();else location.replace('index.html#training');";
assert.ok(source.includes(boot));
const expose=`globalThis.m={
 prepare({layout,player='white',n=1}){cells=Array.from({length:35},()=>[]);for(const [i,k,s] of layout)cells[i].push(piece(k,s));turn=player;round=n;phase='play';animating=false;stock={white:0,black:0};score={white:0,black:0};dead={white:[],black:[]};u={white:'KING',black:'EMPEROR'};},
 setStock(side,n){stock[side]=n}, setScore(n,side='white'){score[side]=n}, tacticalOutcome, hasPieceCrown,
 state(){return {turn,round,phase,cells,stock,score,ally:alliesAlive(),winner:crownWinner()}},
 end, ranges, up, kill, depart, cpuChoose, cpuCandidates, cpuApply, tacticalMap, tacticalThreats, tacticalDistance, tacticalSnapshot, tacticalReplies, tacticalApply,
 commitCpu(m){cpuApply(m)},
 remove(i){cells[i].pop()},
 placement(){phase='placement';placementPick=null},pick(k){placementPick=k},placeAt,placedCount,clearPlacement,confirmPlacement,enemyArrival,whiteBase,realOpening:opening,realFinale:finale,
 musicFirst(){musicQueue=[battleTracks[7]];lastBattle=null;return [nextBattle(),nextBattle()]},
 finaleTestHooks(){render=()=>{};globalThis.events=[];finish=(w,why)=>{phase='end';globalThis.out={w,why}};storyLine=async(k,l)=>{globalThis.events.push([k,l])};finaleMotion=async(i,f,s)=>{globalThis.events.push(['drop',i,top(i).k,top(i).side]);return true}},
 intercept(){render=()=>{};finish=(w,why)=>{phase='end';globalThis.out={w,why}};finale=(w,why)=>{phase='finale';globalThis.out={w,why}};opening=()=>{phase='play';globalThis.opened=true};cpuAct=()=>{}}
};`;
function fixture(layout,player='white',n=1){
 const el=()=>({textContent:'',setAttribute(){},addEventListener(){},paused:true,style:{}});
 const elements=new Map();const document={getElementById(id){if(!elements.has(id))elements.set(id,el());return elements.get(id)}};
 const window={ZaamdBattleSound:{isEnabled:()=>true},ZaamdBattleEffects:{play:async(...args)=>{window.beams.push(args.slice(1,5))}},beams:[],addEventListener(){}};
 const context=vm.createContext({document,window,console,setTimeout:fn=>{fn();return 1},clearTimeout(){},clearInterval(){},encodeURIComponent,Math});
 vm.runInContext(source.replace(boot,expose),context,{filename:'mission07-inline.js'});
 context.beams=window.beams;context.m.intercept();context.m.prepare({layout,player,n});return context;
}
const white=[[25,'soldier','white'],[26,'soldier','white'],[28,'soldier','white'],[29,'soldier','white'],[30,'core_2','white'],[34,'core_2','white'],[27,'king','white'],[31,'servant','white'],[32,'guard','white'],[33,'fighter','white']];
const black=[[0,'core_2','black'],[1,'cannon','black'],[2,'sword','black'],[3,'shield','black'],[4,'core_2','black'],[5,'soldier','black'],[6,'soldier','black'],[7,'emperor','black'],[8,'soldier','black'],[9,'soldier','black']];
const layout=[...white,...black];
test('free four slots Lv1',()=>{const c=fixture([]);c.m.placement();for(const [i,k] of white.slice(6)){c.m.pick(k);assert.equal(c.m.placeAt(i),true)}assert.ok(c.m.confirmPlacement());assert.ok(c.m.state().cells.flat().every(p=>p.lv===1))});
test('opening white drops first in requested order, then black, exact formation',async()=>{const c=fixture(white.slice(6));c.m.finaleTestHooks();await c.m.realOpening();assert.equal(c.m.state().phase,'play');for(const [i,k,side] of layout){assert.equal(c.m.state().cells[i][0].k,k);assert.equal(c.m.state().cells[i][0].side,side)}const drops=c.events.filter(a=>a[0]==='drop');assert.equal(drops.length,20);assert.equal(drops[0][1],25);assert.equal(drops.slice(6,10).map(a=>a[2]).join(','),'king,servant,guard,fighter');assert.equal(c.events.at(-1)[1],'FINAL BATTLE START！！')});
test('both sides have three marked crown pieces',()=>{const c=fixture(layout);assert.equal(c.m.state().cells.flat().filter(c.m.hasPieceCrown).length,6)});
test('white and black crown victory, no previous all-major condition',()=>{for(const side of ['white','black']){const c=fixture(layout);c.m.setScore(3,side);c.m.end();assert.equal(c.out.w,side)}const c=fixture(black,'white',26);assert.equal(c.m.state().winner,null);c.m.end();assert.equal(c.m.state().turn,'black')});
test('both core losses or leader and core reach 3',()=>{for(const [side,indices] of [['white',[0,7]],['black',[30,34]]]){const c=fixture(layout);for(const i of indices)c.m.kill(c.m.state().cells[i].pop());assert.equal(c.m.state().score[side],3);c.m.end();assert.equal(c.out.w,side)}});
test('CPU legal acceleration and restores state',()=>{const c=fixture(layout,'black');const before=c.m.tacticalSnapshot();const opts=c.m.cpuCandidates();assert.ok(opts.some(a=>a.kind==='accelerate'));assert.equal(c.m.tacticalSnapshot(),before);const m=c.m.cpuChoose();assert.ok(opts.some(a=>JSON.stringify(a)===JSON.stringify(m)));assert.equal(c.m.tacticalSnapshot(),before)});
test('CPU takes immediate winning crown',()=>{const c=fixture([[7,'emperor','black'],[12,'core_2','white'],[27,'king','white'],[0,'core_2','black']],'black');c.m.setScore(1.5,'black');const m=c.m.cpuChoose();assert.ok(m);c.m.cpuApply(m);assert.equal(c.m.state().winner,'black')});
test('CPU reserve and both core skills legal candidates',()=>{const c=fixture(layout,'black');c.m.setStock('black',1);c.m.setStock('white',1);assert.ok(c.m.cpuCandidates().some(a=>a.kind==='deploy'));assert.ok(c.m.cpuCandidates().some(a=>a.kind==='coreLv'));assert.ok(c.m.tacticalReplies().some(a=>a.kind==='whiteCoreLv'));assert.ok(c.m.tacticalReplies().some(a=>a.kind==='deploy'));c.m.setScore(1.5);assert.ok(!c.m.cpuCandidates().some(a=>a.kind==='coreLv'))});
test('fixed first BGM and nonrepeating next track',()=>{const c=fixture(layout);const [a,b]=c.m.musicFirst();assert.equal(a,'12Final Tactical Maneuver.mp3');assert.ok(a!==b);assert.ok(html.includes('musicQueue=[battleTracks[7]]'))});
test('both branching cutscenes restore battle state',async()=>{for(const w of ['white','black']){const c=fixture(layout);const before=c.m.tacticalSnapshot();c.m.finaleTestHooks();await c.m.realFinale(w,'test');assert.equal(c.out.w,w);assert.equal(c.m.tacticalSnapshot(),before);assert.equal(c.events.at(-1)[1],'つづく。');assert.ok(c.events.some(a=>a[1]==='FINAL WAR！！'));const drops=c.events.filter(a=>a[0]==='drop');assert.equal(drops.length,w==='white'?10:8);assert.ok(c.events.some(a=>a[1]===(w==='white'?'これで最後だ。':'追試の時間だ。')))}});
test('separate persistent branches and previous gate',()=>{assert.ok(html.includes("progressWrite(w==='white'?'mission07win':'mission07loss')"));assert.ok(html.includes("progressRead('mission06'))intro()"));assert.ok(!html.includes("progressWrite('mission06')"))});
