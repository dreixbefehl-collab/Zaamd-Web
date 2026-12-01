import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { testPage } from "./friend-test-page.mjs";
import { transition } from "./friend-room.mjs";
import { matchTransition } from "./friend-match.mjs";
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:["--no-sandbox"]});
try{
const p=await browser.newPage({viewport:{width:384,height:780},isMobile:true,hasTouch:true});
let rooms={},queue=[],budget={total:0,creates:0,joins:0},n=0;
const errors=[];p.on("pageerror",e=>errors.push(e.message));
await p.route("**/*",async route=>{
 const req=route.request(),url=new URL(req.url());
 if(url.origin!=="https://split.invalid")return route.abort();
 if(url.pathname==="/test")return route.fulfill({contentType:"text/html; charset=utf-8",body:testPage});
 if(url.pathname.startsWith("/test-api/")){
  const action=url.pathname.slice(10),input=req.postDataJSON(),now=Date.now();
  const code=()=>String(200000+(++n)),token=()=>String(++n).padStart(64,"0");
  const v=["match","cancelMatch"].includes(action)?matchTransition(rooms,queue,action,input,now,budget,code,token):transition(rooms,action,input,now,code,token);
  return route.fulfill({status:v.status,contentType:"application/json",body:JSON.stringify(v.body)});
 }
 return route.abort();
});
await p.goto("https://split.invalid/test?online=1");
assert.equal(await p.locator("#status").innerText(),"「対戦相手を探す」を押してください。");
assert.equal(await p.locator("#onlineActions").isVisible(),true);
assert.equal(await p.locator("#friendActions").isVisible(),false);
await p.locator("#betaNotice summary").click();
const onlineNotes=await p.locator("#betaNotice").innerText();
assert.match(onlineNotes,/野良戦は検索/);assert.doesNotMatch(onlineNotes,/6桁の対戦コード/);
await p.goto("https://split.invalid/test");
assert.equal(await p.locator("#status").innerText(),"ルームを作成、または参加してください。");
assert.equal(await p.locator("#friendActions").isVisible(),true);
assert.equal(await p.locator("#onlineActions").isVisible(),false);
await p.locator("#betaNotice summary").click();
assert.match(await p.locator("#betaNotice").innerText(),/6桁の対戦コード/);
assert.doesNotMatch(await p.locator("#betaNotice").innerText(),/野良戦は検索/);
await p.locator("#create").click();await p.locator("#room").waitFor({state:"visible"});
assert.equal(await p.locator("#code").isVisible(),true);
assert.equal(await p.locator("#room h2").isVisible(),true);
assert.equal(await p.locator("#seat").innerText(),"ルーム作成者");
await p.locator("#leave").click();await p.waitForFunction(()=>document.getElementById("lobby").hidden===false);
await p.goto("https://split.invalid/test?online=1");
assert.equal(await p.locator("#code").isVisible(),false);
assert.equal(await p.locator("#room h2").isVisible(),false);
assert.deepEqual(errors,[]);
console.log("ONLINE-only instructions and FRIEND-only code text, privacy copy, and lobby controls pass.");
}finally{await browser.close();}
