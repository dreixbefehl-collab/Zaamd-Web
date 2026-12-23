import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fourPreviewOwner,fourPreviewAsset,fourPreviewFetch} from './four-preview-gate.mjs';
const now=Date.parse('2026-12-23T00:00:00Z'),id='a'.repeat(32),other='b'.repeat(32),token='c'.repeat(64),otherToken='d'.repeat(64),expired='e'.repeat(64);
const session=(t,expiresAt=now+1000)=>({hash:createHash('sha256').update(t).digest('hex'),expiresAt});
const players=[{id,name:'renamed',lastActive:now,sessions:[session(token),session(expired,now)]},{id:other,name:'Zar1.',lastActive:now,sessions:[session(otherToken)]}];
const storage=pin=>({transaction:fn=>fn({get:async key=>key==='players-v2'?players:pin})});
test('only the authenticated pinned immutable owner, not name or expired cookie',async()=>{
 assert.equal(await fourPreviewOwner(storage({id}),token,now),true);
 for(const t of [null,otherToken,expired,'bad'])assert.equal(await fourPreviewOwner(storage({id}),t,now),false);
 assert.equal(await fourPreviewOwner(storage(undefined),token,now),false);
 assert.equal(await fourPreviewOwner(storage({id:null}),token,now),false);
});
test('owner gate covers every allowed asset, not just HTML',async()=>{
 const base='https://preview.example',prefix='/fumblez-preview/';
 const files=['fumblez-four-unit/index.html','fumblez-four-unit/app.mjs','fumblez-four-unit/style.css','fumblez/engine.mjs','fumblez-battleroyal/card-back.webp','fumblez-battleroyal/cards/pilots/bull-master.jpg'];
 let reads=0;const env={FOUR_PREVIEW_ENABLED:'1',BR_ASSETS:{fetch:async req=>{reads++;assert.ok(new URL(req.url).pathname.startsWith(prefix));return new Response('asset',{headers:{ETag:'cacheable'}});}}};
 for(const file of files){
  assert.equal(fourPreviewAsset(prefix+file),file);
  const req=new Request(base+prefix+file);
  assert.equal((await fourPreviewFetch(req,env,async()=>false)).status,403);
  const response=await fourPreviewFetch(req,env,async()=>true);
  assert.equal(response.status,200);assert.match(response.headers.get('Cache-Control'),/no-store/);assert.equal(response.headers.get('ETag'),null);
 }
 assert.equal(reads,files.length);
 for(const file of ['fumblez-four-unit/rules.test.mjs','fumblez-battleroyal/online.mjs','%2e%2e/secret','fumblez-four-unit/DESIGN.md'])assert.equal(fourPreviewAsset(prefix+file),null);
 const root=new Request(base+'/fumblez-preview');
 assert.equal((await fourPreviewFetch(root,env,async()=>false)).status,403);
 assert.equal((await fourPreviewFetch(root,env,async()=>true)).headers.get('Location'),prefix+'fumblez-four-unit/index.html');
 assert.equal((await fourPreviewFetch(root,{...env,FOUR_PREVIEW_ENABLED:'0'},async()=>true)).status,404);
 assert.equal((await fourPreviewFetch(root,env,async()=>{throw Error('offline');})).status,503);
 assert.equal((await fourPreviewFetch(new Request(root,{method:'POST'}),env,async()=>true)).status,405);
});
