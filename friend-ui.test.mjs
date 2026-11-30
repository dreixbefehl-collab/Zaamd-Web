import assert from "node:assert/strict";
import {chromium} from "playwright-core";
import {testPage} from "./friend-test-page.mjs";
import {newBattle,legal} from "./friend-battle.mjs";
import {transition} from "./friend-room.mjs";
import {execFileSync} from "node:child_process";
const assetNames=new Set(execFileSync("unzip",["-Z1","Zaamd_Web_DATABASE_assets.zip"],{encoding:"utf8"}).trim().split(/\r?\n/).map(p=>p.replace(/^\.\//,"")));
const board=Array(35).fill(null);
for(const [i,k,side] of [[27,"knight","white"],[26,"soldier","white"],[30,"core_2","white"],[7,"king","black"],[6,"soldier","black"],[0,"core_2","black"]])board[i]={k,side};
const code="123456",host="a".repeat(64),guest="b".repeat(64),now=Date.now();
const rooms={[code]:{host,guest,hostReady:true,guestReady:true,expiresAt:now+3600000,game:{phase:"battle",round:1,hands:{},units:{host:"KNIGHT",guest:"KING"},white:"host",board,battle:newBattle(board,{white:"KNIGHT",black:"KING"},now)}}};
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||"/usr/bin/google-chrome",headless:true,args:["--no-sandbox"]});
const errors=[],missing=new Set();
async function session(seat,token,width,height){
 const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true});
 await context.addInitScript(({code,token,seat})=>sessionStorage.setItem("zaamd-friend-session",JSON.stringify({code,token,seat})),{code,token,seat});
 await context.route("**/*",async route=>{
  const url=new URL(route.request().url());
  if(url.origin==="https://zaamd-ui.test"){
   if(url.pathname==="/test")return route.fulfill({contentType:"text/html; charset=utf-8",body:testPage});
   if(url.pathname.startsWith("/test-api/")){
    const r=transition(rooms,url.pathname.slice(10),route.request().postDataJSON(),Date.now());
    return route.fulfill({status:r.status,contentType:"application/json",body:JSON.stringify(r.body)});
   }
  }
  if(url.pathname.includes("/assets/pieces/")){
   const name=decodeURIComponent(url.pathname.split("/Zaamd-Web/")[1]);
   if(!assetNames.has(name))missing.add(name);
   if(assetNames.has(name))return route.fulfill({contentType:"image/png",body:execFileSync("unzip",["-p","Zaamd_Web_DATABASE_assets.zip",name],{maxBuffer:4*1024*1024})});
  }
  return route.abort();
 });
 const page=await context.newPage();page.on("pageerror",e=>errors.push(e.message));
 await page.goto("https://zaamd-ui.test/test");await page.locator("#pboard button").nth(34).waitFor();
 return page;
}
const cell=(page,i)=>page.locator("#pboard button").nth(i);
const refresh=page=>page.locator("#refresh").click();
try{
 const white=await session("host",host,360,740),black=await session("guest",guest,393,780);
 assert.equal(await white.locator("#pboard button").count(),35);
 assert.equal(await black.locator("#pboard button").count(),35);
 assert.equal(await cell(white,27).locator("img").getAttribute("alt"),"騎");
 assert.equal(await cell(black,27).locator("img").getAttribute("alt"),"王");
 assert.ok(await cell(black,27).isDisabled());
 assert.equal(await cell(black,7).locator("img").evaluate(e=>e.style.transform),"rotate(180deg)");
 await cell(white,27).click();
 assert.ok(await white.locator("#pboard .target").count()>0);
 await white.getByRole("button",{name:"変形 2式",exact:true}).click();
 await white.getByText("相手の手番",{exact:true}).waitFor();
 assert.match(await cell(white,27).locator("img").getAttribute("src"),/white_knight_2\.png$/);
 await refresh(black);await black.getByText("自分の手番",{exact:true}).waitFor();
 const state=rooms[code].game.battle,move=legal(state).find(a=>a.kind==="move");
 assert.ok(move);
 await cell(black,34-move.a).click();
 await cell(black,34-move.b).click();
 await black.getByRole("button",{name:"移動",exact:true}).click();
 await black.getByText("相手の手番",{exact:true}).waitFor();
 await refresh(white);await white.getByText("自分の手番",{exact:true}).waitFor();
 assert.ok(await white.getByText("TURN 02 / 30",{exact:true}).isVisible());
 assert.equal(await cell(white,move.b).locator("img").count(),1);
 for(const page of [white,black]){
  const fits=await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1);
  assert.ok(fits,"mobile viewport horizontal overflow");
 }
 black.once("dialog",d=>d.accept());
 await black.locator("#leave").click();
 await black.getByText("ルームを作成する",{exact:true}).waitFor();
 await refresh(white);await white.locator("#resultOverlay").waitFor();
 assert.equal(await white.locator("#resultTitle").textContent(),"VICTORY");
 assert.match(await white.locator("#resultReason").textContent(),/相手退出/);
 assert.deepEqual(errors,[]);assert.deepEqual([...missing],[],"Missing deployed piece images");
 console.log("Headless Chrome: two mobile viewports, orientation, legal highlights, transform sprite, move, turn sync and exit result passed (no production network).");
}finally{await browser.close()}
