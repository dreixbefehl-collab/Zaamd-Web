import assert from "node:assert/strict";
import {newBattle,legal,applyBattle,advanceBattle,ranges,pu,boost,top} from "./friend-battle.mjs";
const make=(entries,units={white:"KING",black:"KNIGHT"})=>{const board=Array(35).fill(null);for(const [i,k,side] of entries)board[i]={k,side};return newBattle(board,units,1000)};
const run=(s,cmd,side=s.turn,at=s.startedAt+100)=>{const v=applyBattle(s,side,cmd,at,s.revision);assert.ok(v.state,JSON.stringify({cmd,error:v.error}));return v.state};
let s=make([[27,"king","white"],[0,"core_2","black"],[4,"core_2","black"],[30,"core_2","white"],[6,"soldier","black"],[26,"soldier","white"]]);
assert.equal(applyBattle(s,"black",{kind:"resign"},1100,99).error,"stale");
assert.equal(applyBattle(s,"black",{kind:"move",a:27,b:17},1100,0).error,"wrong_turn");
assert.equal(applyBattle(s,"white",{kind:"move",a:27,b:0},1100,0).error,"illegal");
let m=run(s,{kind:"move",a:27,b:17});assert.equal(top(m,17).k,"king");assert.equal(m.turn,"black");assert.equal(m.clock.white,899900);assert.equal(s.cells[27].length,1);
assert.equal(applyBattle(m,"white",{kind:"move",a:27,b:17},1200,0).error,"stale");
s=make([[12,"soldier","white"],[7,"soldier","white"],[0,"core_2","black"],[6,"soldier","black"],[27,"king","white"]]);s=run(s,{kind:"merge",a:12,b:7});assert.equal(boost(s,"white"),true);assert.equal(pu(s,27,top(s,27)),2);
s=make([[17,"soldier","white"],[12,"soldier","black"],[0,"core_2","black"],[6,"soldier","black"],[27,"king","white"]]);assert.ok(!legal(s).some(a=>a.kind==="shoot"&&a.a===17&&a.b===12));s=run(s,{kind:"melee",a:17,b:12});assert.equal(top(s,12).side,"white");assert.equal(s.stock.white,1);
s=make([[17,"soldier","white"],[12,"soldier","black"],[0,"core_2","black"],[6,"soldier","black"],[27,"king","white"]]);s.cells[12].unshift({k:"scholar",side:"black",original:"black",lv:1});s=run(s,{kind:"melee",a:17,b:12});assert.equal(s.cells[12].length,2);assert.equal(s.cells[12][0].side,"black");
for(const same of [false,true]){
 s=make([[17,"soldier","white"],[12,same?"king":"knight","black"],[0,"core_2","black"],[4,"core_2","black"],[6,"soldier","black"],[27,"king","white"]],{white:"KING",black:same?"KING":"KNIGHT"});
 s=run(s,{kind:"suppress",a:17,b:12});s=run(s,{kind:"move",a:6,b:11});s=run(s,{kind:"move",a:12,b:7});assert.equal(s.cells[12][0].side,same?"black":"white");assert.equal(s.score.white,same?0:1.5);
}
s=make([[17,"knight","white"],[6,"soldier","black"],[0,"core_2","black"]]);s=run(s,{kind:"transform",a:17,form:2});assert.equal(top(s,17).form,2);assert.equal([...ranges(s,17)].filter(([,v])=>v.active).length,8);
s=make([[22,"emperor","white"],[6,"soldier","black"],[0,"core_2","black"]]);const acc=legal(s).find(x=>x.kind==="accelerate"&&x.c!==null);assert.ok(acc);s=run(s,acc);assert.equal(top(s,acc.c).k,"emperor");
s=make([[30,"core_2","white"],[27,"king","white"],[0,"core_2","black"],[6,"soldier","black"]]);s=run(s,{kind:"core_level",a:30,b:27});assert.equal(top(s,27).lv,3);assert.equal(s.score.black,1.5);
s=make([[30,"core_2","white"],[27,"servant","white"],[0,"core_2","black"],[6,"soldier","black"]]);s.dead.white.push({k:"king",side:"white",original:"white",lv:3});s.score.black=1.5;s=run(s,{kind:"revive",a:30,b:31,index:0});assert.equal(top(s,31).lv,3);assert.equal(s.score.black,1.5);
s=make([[27,"king","white"],[6,"soldier","black"],[0,"core_2","black"]]);s.stock.white=1;s=run(s,{kind:"deploy",b:31});assert.equal(top(s,31).k,"soldier");assert.equal(s.stock.white,0);
s=make([[12,"king","white"],[0,"core_2","black"],[4,"core_2","black"],[13,"soldier","black"]]);top(s,12).lv=2;
const burst=legal(s).find(x=>x.kind==="burst"&&x.b===0&&x.c===4);assert.ok(burst,"burst targets");s=run(s,burst);assert.equal(s.result.winner,"white");assert.equal(s.score.white,3);
s=make([[27,"king","white"],[7,"knight","black"]]);advanceBattle(s,1000+5*90000);assert.equal(s.result.winner,"black");assert.equal(s.result.reason,"3回タイムアウト");
s=make([[27,"king","white"],[7,"knight","black"]]);s.clock.white=1000;s.deadline=2000;advanceBattle(s,2000);assert.equal(s.result.reason,"時間切れ");
console.log("FRIEND battle rule regression tests passed.");

 // Play complete simulated games across all public unit pairings with the actual server engine.
const formations={KING:["king","servant","guard","fighter"],KNIGHT:["knight","scholar","general","officer"],EMPEROR:["emperor","cannon","sword","shield"]};
function initial(w,b){const board=Array(35).fill(null);for(const side of ["white","black"]){const row=side==="white"?25:5,back=side==="white"?30:0,slots=side==="white"?[27,31,32,33]:[7,1,2,3];for(const i of [0,1,3,4])board[row+i]={k:"soldier",side};for(const i of [0,4])board[back+i]={k:"core_2",side};formations[side==="white"?w:b].forEach((k,j)=>board[slots[j]]={k,side})}return newBattle(board,{white:w,black:b},1000)}
let seed=123456789,plies=0,completed=0;
// Independent crown calculation, using the supplied app's board-based rule.
function crownFromBoard(state,side){const leader={KING:'king',KNIGHT:'knight',EMPEROR:'emperor'}[state.units[side]];const pieces=state.cells.flat();return 1.5*(2-pieces.filter(p=>p.k==='core_2'&&p.side===side).length+Number(!pieces.some(p=>p.k===leader&&p.original===side&&p.side===side)))}
function random(n){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n}
for(const w of Object.keys(formations))for(const b of Object.keys(formations)){
 for(let trial=0;trial<12;trial++){
  let state=initial(w,b);
  for(let i=0;i<240&&!state.result;i++){
   const actions=legal(state);assert.ok(actions.length,w+" / "+b+" no legal action without result");
   const aggressive=actions.filter(x=>["shoot","melee","burst","crush"].includes(x.kind));
   const pool=aggressive.length&&random(3)!==0?aggressive:actions;
   const cmd=pool[random(pool.length)],before=JSON.stringify(state),side=state.turn;
   const out=applyBattle(state,side,cmd,state.startedAt+1000,state.revision);
   assert.ok(out.state,JSON.stringify({w,b,cmd,error:out.error}));assert.equal(JSON.stringify(state),before,"input mutation");
   const next=out.state;assert.equal(next.revision,state.revision+1);
   assert.equal(next.cells.length,35);assert.ok(next.cells.every(c=>c.length<=2));
   for(const cell of next.cells)for(const piece of cell){assert.ok(["white","black"].includes(piece.side));assert.ok(piece.lv>=1&&piece.lv<=3)}
   for(const s of ["white","black"]){assert.ok(next.clock[s]>=0);assert.ok(next.stock[s]>=0);assert.ok(next.score[s]>=0)}
   assert.equal(next.score.white,crownFromBoard(next,'black'),'white crown count');assert.equal(next.score.black,crownFromBoard(next,'white'),'black crown count');assert.ok(next.round>=1&&next.round<=30);if(!next.result){assert.notEqual(next.turn,side);assert.equal(next.round,Math.floor(next.revision/2)+1)}
   state=next;plies++;
  }
  assert.ok(state.result,'30-round game must terminate without artificial resignation');assert.ok(state.revision<=60)
  assert.ok(state.result);assert.ok(["white","black"].includes(state.result.winner));assert.deepEqual(legal(state),[]);completed++;
 }
}
assert.equal(completed,108);console.log("All nine public unit pairings: "+completed+" simulated games, "+plies+" legal actions.");
// A suppressed soldier cannot be captured when the upper piece leaves.
s=make([[17,"soldier","white"],[12,"soldier","black"],[6,"soldier","black"],[27,"king","white"]]);
s=run(s,{kind:"suppress",a:17,b:12});s=run(s,{kind:"move",a:6,b:11});s=run(s,{kind:"move",a:12,b:7});assert.equal(top(s,12).side,"black");

 // A round ends only after Black's action. Normal wins take precedence.
for(const [white,black,winner,reason] of [[0,0,"black","平行線"],[1.5,0,"white","30往復・王冠差"],[0,1.5,"black","30往復・王冠差"],[1.5,1.5,"black","平行線"]]){
 let x=make([[27,"king","white"],[7,"knight","black"],[30,"core_2","white"],[0,"core_2","black"]]);
 x.round=30;x.score={white,black};
 x=run(x,legal(x).find(a=>a.kind==="move"));assert.equal(x.result,null);assert.equal(x.turn,"black");assert.equal(x.round,30);
 x=run(x,legal(x).find(a=>a.kind==="move"));assert.equal(x.result.winner,winner);assert.equal(x.result.reason,reason);
}
let x=make([[27,"king","white"],[7,"knight","black"]]);assert.equal(x.round,1);x=run(x,legal(x).find(a=>a.kind==="move"));assert.equal(x.round,1);x=run(x,legal(x).find(a=>a.kind==="move"));assert.equal(x.round,2);
x=make([[27,"king","white"],[7,"knight","black"]]);x.round=30;x.turn="black";advanceBattle(x,x.deadline);assert.deepEqual(x.result,{winner:"black",reason:"平行線"});
console.log("30-round limit, crown comparison, Black tie-break and timeout pass tests passed.");

 // Match the supplied Build 596 source: union soldier ranges, original ownership, core safety and revival level.
s=make([[12,"soldier","white"],[27,"king","white"],[6,"soldier","black"]]);s.cells[12].unshift({k:"soldier",side:"white",original:"white",lv:1});assert.equal([...ranges(s,12)].filter(([,v])=>v.active).length,12);
s=make([[17,"soldier","white"],[12,"scholar","black"],[27,"king","white"],[0,"core_2","black"]]);s.cells[12][0].original="white";s.cells[12][0].lv=3;s=run(s,{kind:"melee",a:17,b:12});assert.equal(s.dead.white[0].side,"white");assert.equal(s.dead.white[0].lv,3);assert.equal(s.dead.black.length,0);
s=make([[30,"core_2","white"],[27,"king","white"],[6,"soldier","black"]]);s.score.black=1.5;assert.ok(!legal(s).some(a=>a.kind==="core_level"));s.dead.white.push({k:"scholar",side:"white",original:"white",lv:2});assert.ok(!legal(s).some(a=>a.kind==="revive"));
s=make([[30,"core_2","white"],[27,"king","white"],[6,"soldier","black"]]);s.cells[27].unshift({k:"servant",side:"white",original:"white",lv:2});s=run(s,{kind:"core_level",a:30,b:27,index:0});assert.equal(s.cells[27][0].lv,3);
s=make([[30,"core_2","white"],[27,"king","white"],[6,"soldier","black"]]);s.dead.white.push({k:"scholar",side:"white",original:"white",lv:2});s=run(s,{kind:"revive",a:30,b:30,index:0});assert.equal(top(s,30).lv,2);assert.equal(top(s,30).k,"scholar");
console.log("Build 596 core and soldier regressions passed.");

 // In the supplied app, simultaneous crown defeat awards Black the win,
 // and acceleration stops immediately if the first move wins by capture.
s=make([[17,"emperor","white"],[0,"core_2","black"],[6,"soldier","black"]],{white:"EMPEROR",black:"KING"});s.cells[17].unshift({k:"king",side:"black",original:"black",lv:1});s.score.white=1.5;
const finAcc=legal(s).filter(a=>a.kind==="accelerate");assert.ok(finAcc.length);assert.ok(finAcc.every(a=>a.c===null));s=run(s,finAcc[0]);assert.deepEqual(s.result,{winner:"white",reason:"王冠3"});
s=make([[17,"emperor","white"],[6,"soldier","black"]],{white:"EMPEROR",black:"KING"});s.score={white:3,black:3};s=run(s,legal(s).find(a=>a.kind==="move"));assert.deepEqual(s.result,{winner:"black",reason:"王冠3"});
console.log("Immediate acceleration victory and simultaneous defeat tests passed.");
