import assert from "node:assert/strict";
import {forum} from "./community-store.mjs";
import {page,playerCommunityPage} from "./community-page.mjs";
const store=new Map(),storage={get:async k=>structuredClone(store.get(k)),put:async(k,v)=>store.set(k,structuredClone(v)),delete:async k=>store.delete(k)};
let next=0;const call=(a,d={},admin=false,enabled=true)=>forum(storage,a,d,Date.now(),admin,enabled,()=>String(++next).padStart(24,"0"));
assert.equal((await call("create",{title:"test",body:"hello"},false,false)).status,503);
const c=await call("create",{title:"ツァームドの用語作ろうぜ",body:"自由に語ろう！",name:""});assert.equal(c.status,200);const id=c.data.id;
assert.equal((await call("post",{id,body:">>1\n<script>alert(1)</script>"})).status,200);
const t=(await call("read",{id})).data.thread;assert.equal(t.posts[0].name,"名無しの騎士");assert.equal(t.posts[1].n,2);
assert.equal((await call("post",{id,body:"x".repeat(301)})).status,400);
assert.equal((await call("report",{id,n:2,reason:"確認"})).status,200);
assert.equal((await call("reports")).status,403);assert.equal((await call("reports",{},true)).data.reports.length,1);
assert.equal((await call("deletePost",{id,n:2})).status,403);
assert.equal((await call("deletePost",{id,n:2},true)).status,200);
assert.equal((await call("read",{id})).data.thread.posts[1].deleted,true);
assert.equal((await call("reports",{},true)).data.reports.length,0);
await call("lock",{id},true);assert.equal((await call("post",{id,body:"test"})).status,409);
await call("lock",{id},true);assert.equal((await call("post",{id,body:"再開"})).status,200);
await call("deleteThread",{id},true);assert.equal((await call("read",{id})).status,404);
assert.equal((await call("list")).data.threads.length,0);
assert.ok(page.includes("遊び方・ルール"));assert.ok(page.includes("textContent"));assert.ok(!page.includes("innerHTML"));
new Function(page.match(/<script>([\s\S]*?)<\/script>/)[1]);
console.log("Community tests passed: closed posting, thread creation, reply, limits, report, admin deletion, lock, text-only UI.");

const fake=await call("create",{title:"認証テスト",body:"ゲスト",name:"アーキン",registered:true,verifiedName:"管理者"});
assert.equal(fake.status,200);
assert.equal((await call("read",{id:fake.data.id})).data.thread.posts[0].registered,undefined);
const verified=await forum(storage,"post",{id:fake.data.id,body:"本人",name:"偽名",registered:false},Date.now(),false,true,undefined,"アーキン");
assert.equal(verified.status,200);
const saved=(await call("read",{id:fake.data.id})).data.thread.posts;
assert.equal(saved[1].name,"アーキン");
assert.equal(saved[1].registered,true);
assert.equal(saved[1].verifiedName,undefined);
await call("deletePost",{id:fake.data.id,n:2},true);
assert.equal((await call("read",{id:fake.data.id})).data.thread.posts[1].registered,undefined);

for(const html of [page,playerCommunityPage]){const main=html.match(/<main>([\s\S]*?)<\/main>/)[1];const links=[...main.matchAll(/<a class="home-link" href="https:\/\/dreixbefehl-collab\.github\.io\/Zaamd-Web\/">← 公式サイトへ戻る<\/a>/g)];assert.equal(links.length,2);assert.ok(links[0].index<main.indexOf("<h1>"));assert.ok(links[1].index>main.indexOf('id="threadView"'));for(const script of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(script[1]);}
console.log("Both public and legacy COMMUNITY views have top/bottom home links");
