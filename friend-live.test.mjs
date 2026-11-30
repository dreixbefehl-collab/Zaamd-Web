import assert from "node:assert/strict";
const base="https://zaamd-friend.zaamd-support.workers.dev";
async function post(action,data){const r=await fetch(base+"/test-api/"+action,{method:"POST",headers:{"Content-Type":"application/json",Origin:base},body:JSON.stringify(data),signal:AbortSignal.timeout(10000)});return {status:r.status,body:await r.json()}}
let host;
try{
  const a=await post("create",{});assert.equal(a.status,200);host=a.body;assert.match(host.code,/^\d{6}$/);
  const g=await post("join",{code:host.code});assert.equal(g.status,200);assert.notEqual(g.body.token,host.token);
  const h={code:host.code,token:host.token}, j={code:g.body.code,token:g.body.token};
  assert.equal((await post("join",{code:host.code})).status,404);
  assert.equal((await post("ready",h)).body.hostReady,true);
  assert.equal((await post("status",j)).body.hostReady,true);
  assert.equal((await post("ready",j)).body.guestReady,true);
  assert.equal((await post("status",h)).body.guestReady,true);
  assert.equal((await post("status",{code:host.code,token:"f".repeat(64)})).status,404);
  assert.equal((await post("hand",{...h,round:1,value:"rock"})).status,200);
  assert.equal((await post("status",j)).body.game.last,null);
  assert.equal((await post("hand",{...j,round:1,value:"scissors"})).body.game.winner,"host");
  assert.equal((await post("unit",{...j,value:"KNIGHT"})).status,409);
  assert.equal((await post("unit",{...h,value:"KING"})).status,200);
  assert.equal((await post("status",j)).body.game.units.host,"KING");
  assert.equal((await post("unit",{...j,value:"KNIGHT"})).status,200);
  assert.equal((await post("side",{...h,value:"black"})).body.game.white,"guest");
  assert.equal((await post("status",j)).body.game.phase,"placement_pending");
  assert.equal((await post("leave",h)).status,200);host=null;
  console.log("Two independent sessions: join, ready exchange, unauthorized access and cleanup passed.");
}finally{if(host)await post("leave",{code:host.code,token:host.token}).catch(()=>{})}
