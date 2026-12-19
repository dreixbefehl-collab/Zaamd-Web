import test from 'node:test';import assert from 'node:assert/strict';
import {fumblezEnabled,fumblezAcceptsNew,legacyFumblezModeAllowed} from '../arena-release.mjs';
import {cardShopRequest} from '../fumblez/card-shop.mjs';
const live={REAR_SOCIAL_ENABLED:'1',REAR_HOME_PREVIEW:'1',GAMER_SAFEFOCUS_ENABLED:'1',LEVEL_SELECT_ENABLED:'1',ARENA_RELEASE_ENABLED:'1',FUMBLEZ_RELEASE_ENABLED:'1'};
test('legacy closing stops new broadcasts and transactions but leaves settlement and read paths available',()=>{
 const closing={...live,FUMBLEZ_LEGACY_CLOSING:'1'};
 assert.equal(fumblezAcceptsNew(live),true);assert.equal(fumblezEnabled(closing),true);assert.equal(fumblezAcceptsNew(closing),false);
 for(const [action,allowed,blocked] of [['fumblez-shop',['read'],['exchange','patch-exchange']],['fumblez-streak',['read','ranking','finish','end','checkpoint'],['start','next']],['fumblez-entry',['read','disable'],['save','enable']]]){
  for(const mode of allowed)assert.equal(legacyFumblezModeAllowed(closing,action,mode),true);
  for(const mode of blocked){assert.equal(legacyFumblezModeAllowed(closing,action,mode),false);assert.equal(legacyFumblezModeAllowed(live,action,mode),true);}
 }
 for(const action of ['current','intro','stake','receipt','fumblez-view','cpu-entry'])assert.equal(legacyFumblezModeAllowed(closing,action,undefined),true);
});
test('frozen legacy shop rejects all exchanges, including free patches, without a write',async()=>{
 const p={id:'p',chips:100,expect:50},players=[p],before=structuredClone(players),tx={put:async()=>assert.fail('unexpected write')};
 for(const input of [{action:'fumblez-shop',mode:'exchange',card:'kur',clientRulesVersion:26},{action:'fumblez-shop',mode:'patch-exchange',card:'reboot',expectedCount:0,free:true,clientRulesVersion:26},{action:'fumblez-shop',mode:'patch-exchange',card:'reboot',expectedCount:0,free:false,currency:'EXPECT',clientRulesVersion:26}]){
  const result=await cardShopRequest(tx,'players',players,p,input,{patches:true,rulesVersion:26,closing:true});assert.equal(result.status,409);assert.equal(result.body.error,'legacy_closing');
 }
 assert.deepEqual(players,before);
 assert.equal((await cardShopRequest(tx,'players',players,p,{action:'fumblez-shop',mode:'read'},{patches:true,rulesVersion:26,closing:true})).status,200);
});
