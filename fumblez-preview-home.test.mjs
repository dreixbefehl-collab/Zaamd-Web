import {test} from 'node:test';
import assert from 'node:assert/strict';
import {withOwnerPreviewHome} from './fumblez-preview-home.mjs';
const html='<main><a id="battleRoyalEntrance">old</a><!-- LATEST_NEWS_START --></main>';
const request=new Request('https://example.test/rear-home');
function env(status=204,flags={}){
 let reads=0;
 return {FOUR_PREVIEW_ENABLED:'1',BATTLEROYAL_OWNER_PREVIEW_ENABLED:'1',BR_ASSETS:{},TEST_LIMIT:{limit:async()=>({success:true})},ROOMS:{idFromName:n=>n,get:()=>({fetch:async(url,opts)=>{reads++;assert.equal(opts.headers.Cookie,'__Host-zaamd-player=owner-session');return new Response(null,{status});}})},reads:()=>reads,...flags};
}
test('only the authenticated pinned account sees the entries, old public menu stays',async()=>{
 const e=env(),out=await withOwnerPreviewHome(html,request,e,'owner-session');
 assert.match(out,/id="fourPreviewEntrance" href="https:\/\/example.test\/fumblez-preview\/"/);
 assert.match(out,/id="royalPreviewEntrance" href="https:\/\/example.test\/battleroyal-preview\/"/);
 assert.match(out,/id="battleRoyalEntrance"/);
 assert.match(out,/zaamd-web\.fumblez-menu-handoff\.v1/);
 assert.equal(e.reads(),1);
 assert.equal(await withOwnerPreviewHome(out,request,e,'owner-session'),out);
 assert.equal(await withOwnerPreviewHome(html,request,e,null),html);
 assert.equal(await withOwnerPreviewHome(html,request,env(403),'owner-session'),html);
 assert.equal(await withOwnerPreviewHome(html,request,env(204,{TEST_LIMIT:{limit:async()=>({success:false})}}),'owner-session'),html);
 assert.equal(await withOwnerPreviewHome(html,request,env(204,{ROOMS:{idFromName(){throw Error('offline')}}}),'owner-session'),html);
});
test('disabled modes are absent independently, both disabled skip authorization',async()=>{
 const e=env(204,{FOUR_PREVIEW_ENABLED:'0',BATTLEROYAL_OWNER_PREVIEW_ENABLED:'0'});
 assert.equal(await withOwnerPreviewHome(html,request,e,'owner-session'),html);assert.equal(e.reads(),0);
 const one=await withOwnerPreviewHome(html,request,env(204,{FOUR_PREVIEW_ENABLED:'0'}),'owner-session');
 assert.doesNotMatch(one,/id="fourPreviewEntrance"/);assert.match(one,/id="royalPreviewEntrance"/);
});
