import assert from "node:assert/strict";
import {chromium} from "playwright-core";
import {testPage} from "./friend-test-page.mjs";
import {newBattle,legal} from "./friend-battle.mjs";
import {transition} from "./friend-room.mjs";
import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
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
  if(url.pathname.endsWith("/battle-effects.js"))return route.fulfill({contentType:"application/javascript",body:readFileSync("battle-effects.js","utf8")});
  if(url.pathname.includes("/assets/pieces/")||url.pathname.includes("/assets/pilots/")){
   const name=decodeURIComponent(url.pathname.split("/Zaamd-Web/")[1]);
   if(!assetNames.has(name))missing.add(name);
   if(assetNames.has(name))return route.fulfill({contentType:name.endsWith(".webp")?"image/webp":"image/png",body:execFileSync("unzip",["-p","Zaamd_Web_DATABASE_assets.zip",name],{maxBuffer:4*1024*1024})});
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
 const lobbyContext=await browser.newContext({viewport:{width:360,height:740},isMobile:true,hasTouch:true});
 await lobbyContext.route("**/*",route=>new URL(route.request().url()).pathname==="/test"?route.fulfill({contentType:"text/html; charset=utf-8",body:testPage}):route.abort());
 const lobby=await lobbyContext.newPage();lobby.on("pageerror",e=>errors.push(e.message));await lobby.goto("https://zaamd-ui.test/test");
 assert.ok(await lobby.locator("#create").isVisible());assert.ok(await lobby.locator("#join").isVisible());
 assert.equal(await lobby.locator("#howTo").getAttribute("open"),null);assert.equal(await lobby.locator("#betaNotice").getAttribute("open"),null);
 await lobby.locator("#howTo summary").click();assert.ok(await lobby.locator("#howTo ol").isVisible());
 await lobby.locator("#betaNotice summary").click();assert.ok(await lobby.locator("#betaNotice p").first().isVisible());assert.match(await lobby.locator("#betaNotice").textContent(),/Cloudflare/);assert.match(await lobby.locator("#betaNotice").textContent(),/60分/);
 await lobbyContext.close();
 const white=await session("host",host,360,340),black=await session("guest",guest,393,780);
 assert.equal(await white.title(),"Z_Armed FRIEND β版");
 assert.equal(await white.locator("#pboard button").count(),35);
 assert.equal(await black.locator("#pboard button").count(),35);
 for(const viewer of [white,black]){for(const i of [27,30,7,0].map(i=>viewer===white?i:34-i)){const tile=cell(viewer,i),mark=tile.locator(':scope > .piece-crown-solo');assert.equal(await mark.count(),1);assert.equal(await mark.textContent(),'♛ 1.5');const pos=await mark.evaluate(m=>{const b=m.parentElement.getBoundingClientRect(),a=m.getBoundingClientRect(),s=getComputedStyle(m);return {left:a.left-b.left,top:a.top-b.top,right:b.right-a.right,bottom:b.bottom-a.bottom,rot:s.transform,font:parseFloat(s.fontSize)}});const own=viewer===white?i>=15:i>=15;assert.ok(own?pos.left<7&&pos.top<7:pos.right<7&&pos.bottom<7,JSON.stringify(pos));assert.equal(pos.rot,own?'none':'matrix(-1, 0, 0, -1, 0, 0)');assert.ok(pos.font<=12);const label=tile.locator('.cell-label');if(!own&&await label.count()){const bounds=await mark.boundingBox(),l=await label.boundingBox();assert.ok(l.y+l.height<=bounds.y+1||l.x+l.width<=bounds.x+1,'Crown overlaps enemy label');}}}

 assert.equal(await cell(white,27).locator("img").getAttribute("alt"),"騎");
 assert.equal(await cell(black,27).locator("img").getAttribute("alt"),"王");
 assert.ok(await cell(black,27).isEnabled());
 await cell(black,7).click();assert.ok(await black.locator("#pboard .inspect-range").count()>0);assert.equal(await black.locator("#battle-actions button").count(),1);
 await black.getByRole("button",{name:"選択解除",exact:true}).click();
 await cell(white,7).click();assert.ok(await white.locator("#pboard .inspect-range").count()>0);assert.ok(await white.locator("#pboard .stage-1").count()>0);
 await white.getByRole("button",{name:"選択解除",exact:true}).click();
 assert.equal(await cell(black,7).locator("img").evaluate(e=>e.style.transform),"rotate(180deg)");
 await cell(white,27).click();
 assert.ok(await white.locator("#pboard .target").count()>0);
 assert.ok(await white.locator("#pboard .future-range").count()>0);
 assert.ok(await cell(white,27).locator(".cell-label").getByText("Pu0",{exact:true}).isVisible());
 for(const page of [white,black]){const sizing=await page.locator("#pboard").evaluate(board=>{const cell=board.querySelector("button:has(.stats)"),img=cell.querySelector("img"),label=cell.querySelector(".cell-label");const b=cell.getBoundingClientRect(),i=img.getBoundingClientRect(),l=label.getBoundingClientRect();return {board:board.getBoundingClientRect().width,viewport:innerWidth,height:innerHeight,image:i.height/b.height,label:l.height/b.height,overflow:label.scrollWidth>label.clientWidth+1}});const expected=sizing.height>=480?Math.min(sizing.viewport,sizing.height/2,480)*286/360:Math.min(sizing.viewport*.90,Math.max(210,(sizing.height-320)*5/7));assert.ok(sizing.board>=expected-2,JSON.stringify(sizing));assert.ok(sizing.image>=.90,JSON.stringify(sizing));assert.ok(sizing.label<=.25,JSON.stringify(sizing));assert.equal(sizing.overflow,false,JSON.stringify(sizing));}
 for(const p of [white,black]){assert.equal(await p.locator(".remote-audio-controls #musicToggle").count(),1);assert.equal(await p.locator(".battle-hud .hud-card").count(),9);assert.equal(await p.locator("#clockSelf").isVisible(),true);}
 assert.equal(await white.locator("#battleDialogue").getAttribute("aria-pressed"),"true");assert.equal(await black.locator("#battleDialogue").getAttribute("aria-pressed"),"true");
 await black.locator("#battleDialogue").click();assert.equal(await black.locator("#battleDialogue").getAttribute("aria-pressed"),"false");assert.equal(await white.locator("#battleDialogue").getAttribute("aria-pressed"),"true");await black.locator("#battleDialogue").click();
 const before=await white.locator("#pboard").boundingBox();
 await white.getByRole("button",{name:"変形 2式",exact:true}).click();
 await white.locator(".zaamd-pilot-dialogue").waitFor({state:"attached"});assert.equal(await white.locator(".zaamd-pilot-dialogue").count(),1);
 assert.equal(await white.locator(".zaamd-pilot-dialogue img").getAttribute("src"),"https://dreixbefehl-collab.github.io/Zaamd-Web/assets/pilots/knight.webp");
 assert.equal((await white.locator("#pboard").boundingBox()).width,before.width);
 await white.waitForFunction(()=>document.querySelector(".zaamd-pilot-line")?.textContent==="白兵戦と行こうか……。");
 await white.locator(".zaamd-transform-piece").waitFor();
 assert.match(await white.locator(".zaamd-transform-piece").getAttribute("src"),/white_knight_2\.png$/);
 await white.getByText("相手の手番",{exact:true}).waitFor();
 assert.match(await cell(white,27).locator("img").getAttribute("src"),/white_knight_2\.png$/);
 await refresh(black);await black.locator(".zaamd-pilot-dialogue").waitFor({state:"attached"});await black.waitForFunction(()=>document.querySelector(".zaamd-pilot-line")?.textContent==="白兵戦と行こうか……。");assert.equal(await black.locator(".zaamd-pilot-dialogue").evaluate(e=>getComputedStyle(e).transform),"none");await black.locator(".zaamd-transform-piece").waitFor();await black.getByText("自分の手番",{exact:true}).waitFor();
 // Record effects before the opponent acts: automatic polling can finish the animation
 // before a manual refresh returns, so transient DOM elements alone are not reliable.
 await white.evaluate(()=>{window.observedEffects=[];const play=ZaamdBattleEffects.play;ZaamdBattleEffects.play=async function(...args){observedEffects.push({kind:args[3],skill:args[5]?.skill,sourceImage:!!args[0].children[args[1]]?.querySelector("img"),ringOnly:args[5]?.ringOnly===true,revision:presentationBattle?.revision});return play.apply(this,args)}});
 await black.locator("#battleDialogue").click();assert.equal(await black.locator("#battleDialogue").getAttribute("aria-pressed"),"false");const state=rooms[code].game.battle,move=legal(state).find(a=>a.kind==="move");assert.equal(state.deadline-state.startedAt,90000);assert.ok(Date.now()>=state.startedAt);
 assert.ok(move);
 await cell(black,34-move.a).click();
 await cell(black,34-move.b).click();

 await black.waitForFunction(()=>presentationBattle?.lastAction?.kind==="move");if(rooms[code].game.battle.lastAction.dialogue){assert.equal(await black.locator(".zaamd-effect-layer").count(),0);assert.equal(await black.locator(".zaamd-pilot-dialogue").count(),0)}await black.locator(".zaamd-effect-layer").waitFor();assert.equal(await black.locator(".zaamd-pilot-dialogue").count(),0);
 await black.getByText("相手の手番",{exact:true}).waitFor();
 await white.evaluate(()=>{if(!busy&&game?.battle?.revision===1)void run("status")});await white.getByText("自分の手番",{exact:true}).waitFor();
 assert.deepEqual(await white.evaluate(()=>observedEffects.filter(x=>x.revision===2).map(x=>x.kind)),["move"],"confirmed opponent move must animate exactly once");assert.equal(rooms[code].game.battle.deadline-rooms[code].game.battle.startedAt,90000);assert.ok(Date.now()>=rooms[code].game.battle.startedAt);
 assert.equal(await white.evaluate(()=>document.getElementById("music").volume),.24);
 assert.equal(await white.evaluate(()=>document.getElementById("music").src),await black.evaluate(()=>document.getElementById("music").src),"remote clients select the same room BGM");
 assert.equal(await white.evaluate(()=>document.getElementById("music").loop),false);
 const at=page=>page.evaluate(()=>({start:musicStart,room:musicRoom,afterMute:musicAt(musicRoom,400),atStart:musicAt(musicRoom,0),count:trackDurations.length}));
 const whiteTimeline=await at(white),blackTimeline=await at(black);
 assert.deepEqual(whiteTimeline,blackTimeline);
 assert.equal(whiteTimeline.count,9);assert.equal(rooms[code].game.battle.lastAction.kind,"move");
 assert.ok(await white.getByLabel("TURN 02 / 30",{exact:true}).isVisible());
 assert.equal(await cell(white,move.b).locator("img").count(),1);
 for(const page of [white,black]){
  const fits=await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1);
  assert.ok(fits,"mobile viewport horizontal overflow");
 }
 // A new isolated scenario: select acceleration's second destination on the board.
 const emBoard=Array(35).fill(null);for(const [i,k,side] of [[22,"emperor","white"],[30,"core_2","white"],[7,"king","black"],[0,"core_2","black"]])emBoard[i]={k,side};
 const em=newBattle(emBoard,{white:"EMPEROR",black:"KING"},Date.now());em.revision=20;em.cells[10]=[{k:"cannon",side:"white",original:"white",lv:2},{k:"servant",side:"black",original:"black",lv:1}];em.cells[29]=[{k:"sword",side:"white",original:"white",lv:3},{k:"shield",side:"white",original:"white",lv:1}];rooms[code].game.battle=em;
 await refresh(white);await white.getByText("自分の手番",{exact:true}).waitFor();
 await refresh(black);await cell(black,24).locator(".under").waitFor();
 for(const [page,offset] of [[white,false],[black,true]]){for(const [i,label] of [[10,"制圧：砲 Lv2"],[29,"合流：剣 Lv3"]]){const mark=cell(page,offset?34-i:i).locator(".under");assert.equal(await mark.textContent(),label);assert.ok(await mark.isVisible());assert.ok(await mark.evaluate(e=>e.scrollWidth<=e.clientWidth+1));}}
 await cell(white,22).click();
 const acc=legal(em).find(a=>a.kind==="accelerate"&&a.c!==null);assert.ok(acc);
 await white.getByRole("button",{name:"加速",exact:true}).click();assert.ok(await white.getByText("加速：1回目の移動先を選択",{exact:true}).isVisible());await cell(white,acc.b).click();
 assert.ok(await white.getByText("加速：2回目の移動先を光っているマスから選択",{exact:true}).isVisible());
 assert.equal(rooms[code].game.battle.revision,20);
 assert.match(await cell(white,acc.c).getAttribute("class"),/target/);
 await white.getByRole("button",{name:"取消（まだ行動していません）",exact:true}).click();assert.equal(rooms[code].game.battle.revision,20);
 await cell(white,22).click();await white.getByRole("button",{name:"加速",exact:true}).click();await cell(white,acc.b).click();await cell(white,acc.c).click();
 await white.getByText("相手の手番",{exact:true}).waitFor();assert.equal(rooms[code].game.battle.cells[acc.c].at(-1).k,"emperor");
 assert.deepEqual(await white.evaluate(()=>observedEffects.filter(x=>x.revision===21).map(x=>[x.kind,x.skill,x.sourceImage,x.ringOnly])),[["move","accelerate",true,false],["move","accelerate",false,true]]);
 assert.equal(await white.locator(".zaamd-effect-layer").count(),0);
 await refresh(black);await black.getByText("自分の手番",{exact:true}).waitFor();
 // Core revival: select piece before destination; a tap alone never consumes the core.
 const rvBoard=Array(35).fill(null);for(const [i,k,side] of [[30,"core_2","white"],[34,"core_2","white"],[27,"emperor","white"],[7,"king","black"],[0,"core_2","black"]])rvBoard[i]={k,side};
 const rv=newBattle(rvBoard,{white:"EMPEROR",black:"KING"},Date.now());rv.revision=40;rv.dead.white=[{k:"cannon",side:"white",original:"white",lv:2},{k:"shield",side:"white",original:"white",lv:3}];rooms[code].game.battle=rv;
 await refresh(white);await white.getByText("自分の手番",{exact:true}).waitFor();
 await cell(white,30).click();await white.getByRole("button",{name:"核：復活",exact:true}).click();
 assert.equal(await white.locator("#pboard .target").count(),0);
 await white.getByRole("button",{name:"砲 Lv2",exact:true}).click();
 await cell(white,30).click();assert.equal(rooms[code].game.battle.revision,40);
 assert.ok(await white.getByText("復活先：使用する核の跡地",{exact:true}).isVisible());
 await cell(white,31).click();assert.equal(rooms[code].game.battle.revision,40);
 await white.getByRole("button",{name:"復活確定",exact:true}).click();
 await white.getByText("相手の手番",{exact:true}).waitFor();
 assert.equal(rooms[code].game.battle.cells[30].length,0);assert.equal(rooms[code].game.battle.cells[31].at(-1).k,"cannon");assert.equal(rooms[code].game.battle.cells[31].at(-1).lv,2);
 await refresh(black);await black.getByText("自分の手番",{exact:true}).waitFor();
 black.once("dialog",d=>d.accept());
 await black.locator("#leave").click();
 await black.getByText("ルームを作成する",{exact:true}).waitFor();
 await refresh(white);await white.locator("#resultOverlay").waitFor();
 assert.equal(await white.locator("#resultTitle").textContent(),"VICTORY");
 assert.match(await white.locator("#resultReason").textContent(),/相手退出/);
 await white.locator("#resultClose").click({timeout:4500});assert.ok(await white.locator("#resultOverlay").isHidden());
 assert.deepEqual(errors,[]);assert.deepEqual([...missing],[],"Missing deployed piece images");
 console.log("Headless Chrome: two mobile viewports, orientation, legal highlights, transform sprite, move, turn sync and exit result passed (no production network).");
}finally{await browser.close()}
