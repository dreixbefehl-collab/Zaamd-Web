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
s=make([[30,"core_2","white"],[27,"servant","white"],[0,"core_2","black"],[6,"soldier","black"]]);s.dead.white.push({k:"king",side:"white",original:"white",lv:3});s.score.black=1.5;s=run(s,{kind:"revive",a:30,b:31,index:0});assert.equal(top(s,31).lv,1);assert.equal(s.score.black,1.5);
s=make([[27,"king","white"],[6,"soldier","black"],[0,"core_2","black"]]);s.stock.white=1;s=run(s,{kind:"deploy",b:31});assert.equal(top(s,31).k,"soldier");assert.equal(s.stock.white,0);
s=make([[12,"king","white"],[0,"core_2","black"],[4,"core_2","black"],[13,"soldier","black"]]);top(s,12).lv=2;
const burst=legal(s).find(x=>x.kind==="burst"&&x.b===0&&x.c===4);assert.ok(burst,"burst targets");s=run(s,burst);assert.equal(s.result.winner,"white");assert.equal(s.score.white,3);
s=make([[27,"king","white"],[7,"knight","black"]]);advanceBattle(s,1000+5*90000);assert.equal(s.result.winner,"black");assert.equal(s.result.reason,"3回タイムアウト");
s=make([[27,"king","white"],[7,"knight","black"]]);s.clock.white=1000;s.deadline=2000;advanceBattle(s,2000);assert.equal(s.result.reason,"時間切れ");
console.log("FRIEND battle rule regression tests passed.");
