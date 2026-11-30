import assert from "node:assert/strict";
const base="https://zaamd-friend.zaamd-support.workers.dev";
async function post(action,data){const r=await fetch(base+"/test-api/"+action,{method:"POST",headers:{"Content-Type":"application/json",Origin:base},body:JSON.stringify(data),signal:AbortSignal.timeout(10000)});return {status:r.status,body:await r.json()}}
let host;
try{
  const a=await post("create",{});assert.equal(a.status,200);host=a.body;assert.match(host.code,/^\d{6}$/);
  const g=await post("join",{code:host.code});assert.equal(g.status,200);assert.notEqual(g.body.token,host.token);
  const h={code:host.code,token:host.token}, j={code:g.body.code,token:g.body.token};
  assert.equal((await post("ready",h)).body.hostReady,true);
  assert.equal((await post("ready",j)).body.guestReady,true);
  assert.equal((await post("status",{code:host.code,token:"f".repeat(64)})).status,404);
  assert.equal((await post("hand",{...h,round:1,value:"rock"})).status,200);
  assert.equal((await post("hand",{...j,round:1,value:"scissors"})).body.game.winner,"host");
  assert.equal((await post("unit",{...h,value:"KING"})).status,200);
  assert.equal((await post("unit",{...j,value:"KNIGHT"})).status,200);
  assert.equal((await post("side",{...h,value:"black"})).body.game.white,"guest");
  for(const [index,value] of [[27,"knight"],[31,"scholar"],[32,"general"],[33,"officer"]])assert.equal((await post("place",{...j,side:"white",index,value})).status,200);
  assert.equal((await post("confirm",{...j,side:"white"})).body.game.placing,"black");
  for(const [index,value] of [[7,"king"],[1,"servant"],[2,"guard"],[3,"fighter"]])assert.equal((await post("place",{...h,side:"black",index,value})).status,200);
  const board=(await post("confirm",{...h,side:"black"})).body.game;
  assert.equal(board.phase,"battle");assert.equal(board.battle.turn,"white");assert.equal(board.battle.round,1);assert.equal(board.board.filter(Boolean).length,20);
  const synced=(await post("status",j)).body.game;assert.deepEqual(synced.board,board.board);
  const first=synced.battle;const command=first.actions.find(x=>x.kind==="move");assert.ok(command);
  assert.equal((await post("battle",{...h,revision:first.revision,command})).body.error,"wrong_turn");
  const moved=await post("battle",{...j,revision:first.revision,command});assert.equal(moved.status,200);assert.equal(moved.body.game.battle.turn,"black");
  const second=(await post("status",h)).body.game.battle;assert.deepEqual(second.cells,moved.body.game.battle.cells);assert.equal(second.revision,1);assert.equal(second.round,1);
  const reply=second.actions.find(x=>x.kind==="move");assert.ok(reply);const afterReply=(await post("battle",{...h,revision:1,command:reply})).body.game.battle;assert.equal(afterReply.turn,"white");assert.equal(afterReply.round,2);
  const ended=(await post("battle",{...h,revision:2,command:{kind:"resign"}})).body.game.battle;assert.equal(ended.result.winner,"white");assert.equal((await post("leave",h)).status,200);host=null;
  assert.deepEqual((await post("status",j)).body.game.battle.result,ended.result);
  assert.equal((await post("leave",j)).status,200);
  console.log("Two independent sessions: join, ready exchange, unauthorized access and cleanup passed.");
}finally{if(host)await post("leave",{code:host.code,token:host.token}).catch(()=>{})}
