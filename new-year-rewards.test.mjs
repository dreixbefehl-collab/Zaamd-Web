import test from 'node:test';
import assert from 'node:assert/strict';
import {newYearActive,newYearGift,drawOmikuji,openOmamori,privateOmikujiHistory,selectFortune,PREVIEW_KEY,reverseNewYearPreview,retainCompleted2027Preview} from './new-year-rewards.mjs';
import {paidPilots as LOCKED_PILOTS} from './fumblez-battleroyal/wallet.mjs';
import {PROFILE_ICONS} from './player-account.mjs';
const now=Date.parse('2027-01-01T00:00:00+09:00');
const p={id:'p',chips:0,ownedIcons:[],monthlyChip:{month:'2027-01',earned:7}};
test('JST January only, repeats annually',()=>{assert.equal(newYearActive(now-1),false);assert.equal(newYearActive(now),true);assert.equal(newYearActive(Date.parse('2027-02-01T00:00:00+09:00')),false);assert.equal(newYearActive(Date.parse('2028-01-01T00:00:00+09:00')),true);});
test('exact probabilities',()=>{const counts={};for(let i=0;i<100;i++){const l=selectFortune(()=>(i+.5)/100).label;counts[l]=(counts[l]??0)+1;}assert.deepEqual(counts,{'大吉':15,'吉':40,'凶':40,'大凶':5});});
test('one gift and draw per year, no monthly credit, no duplicate rewards or re-equip',()=>{
 const a=newYearGift(p,now);assert.equal(a.player.chips,10);assert.deepEqual(a.player.monthlyChip,p.monthlyChip);assert.equal(newYearGift(a.player,now).player.chips,10);
 const b=drawOmikuji(a.player,now,()=>0);assert.equal(b.player.chips,0);assert.equal(drawOmikuji(b.player,now,()=>.99).receipt.draw.label,'大吉');
 const c=openOmamori(b.player,now,'2027',()=>0);assert.equal(c.receipt.reward.card,LOCKED_PILOTS[0]);assert.equal(c.receipt.reward.displayCard,c.receipt.reward.card);assert.equal(c.player.icon,PROFILE_ICONS[0]);assert.equal(c.player.ownedIcons.length,1);
 const changed={...c.player,icon:'guest'};assert.equal(openOmamori(changed,now,'2027',()=>.99).player.icon,'guest');
 assert.equal(privateOmikujiHistory(c.player,now).length,1);assert.equal(privateOmikujiHistory(c.player,Date.parse('2028-01-01T00:00:00+09:00')).length,0);
 assert.equal(newYearGift(c.player,Date.parse('2028-01-01T00:00:00+09:00')).player.chips,10);
});
test('all cards owned and existing icon',()=>{const a=drawOmikuji({...p,chips:10,ownedBattleRoyalPilots:[...LOCKED_PILOTS],ownedIcons:[PROFILE_ICONS[0]],expect:3},now,()=>.99);const b=openOmamori(a.player,now,'2027',()=>0);assert.equal(b.player.expect,53);assert.equal(b.receipt.reward.card,null);assert.equal(b.receipt.reward.displayCard,LOCKED_PILOTS[0]);assert.deepEqual(b.player.ownedBattleRoyalPilots,a.player.ownedBattleRoyalPilots);assert.equal(openOmamori(b.player,now,'2027',()=>.99).receipt.reward.displayCard,LOCKED_PILOTS[0]);assert.equal(b.player.icon,PROFILE_ICONS[0]);assert.equal(b.player.ownedIcons.length,1);assert.equal(openOmamori(b.player,now,'2027',()=>0).player.expect,53);});

test('all five currently sold BattleRoyal cards eligible, never legacy ownership',()=>{assert.deepEqual(LOCKED_PILOTS,['kul-master','emperor-master','arkin-master','bull-master','inma']);const a=drawOmikuji({...p,chips:10,ownedFumblezCards:['kur','bull_alt','emperor_alt','arkin_alt']},now,()=>0);const b=openOmamori(a.player,now,'2027',()=>.999);assert.equal(b.receipt.reward.card,'inma');assert.deepEqual(b.player.ownedBattleRoyalPilots,['inma']);assert.deepEqual(b.player.ownedFumblezCards,a.player.ownedFumblezCards);});

test('preview mutates actual balance but never uses production receipt',()=>{const at=now-86400000,options={preview:true};const a=newYearGift(p,at,options);assert.equal(a.player.chips,10);const b=drawOmikuji(a.player,at,()=>0,options);const c=openOmamori(b.player,at,PREVIEW_KEY,()=>0,options);assert.equal(c.player.chips,0);assert.deepEqual(c.player.ownedBattleRoyalPilots,[LOCKED_PILOTS[0]]);assert.equal(c.receipt.previewLedger.giftChips,10);assert.equal(c.receipt.previewLedger.spentChips,10);assert.equal(c.receipt.previewLedger.addedCard,LOCKED_PILOTS[0]);assert.equal(c.receipt.previewLedger.addedIcon,PROFILE_ICONS[0]);assert.equal(c.receipt.draw.drawnAt,at);assert.equal(newYearGift(c.player,now,options).ok,false);assert.equal(newYearGift(c.player,now).player.chips,10);assert.equal(privateOmikujiHistory(c.player,at).length,0);assert.equal(drawOmikuji(c.player,at,()=>.99,options).receipt.draw.label,'大吉');});

test('manual preview reversal preserves later wallet activity, other items and January eligibility',()=>{
 const at=now-86400000,opts={preview:true};
 const a=newYearGift({...p,chips:25,ownedBattleRoyalPilots:[LOCKED_PILOTS[4]],ownedIcons:[PROFILE_ICONS[4]],icon:PROFILE_ICONS[4]},at,opts);
 const b=drawOmikuji(a.player,at,()=>0,opts),c=openOmamori(b.player,at,PREVIEW_KEY,()=>0,opts);
 const changed={...c.player,chips:42,expect:7,ownedIcons:[...c.player.ownedIcons,PROFILE_ICONS[3]],ownedBattleRoyalPilots:[...c.player.ownedBattleRoyalPilots,LOCKED_PILOTS[2]],icon:PROFILE_ICONS[3],wins:8};
 assert.equal(reverseNewYearPreview(changed,at+1).error,'card_conflict');
 assert.equal(reverseNewYearPreview({...changed,battleRoyalDeck:[c.receipt.reward.card]},at+1,{verifiedCard:true,verifiedIcon:true}).error,'card_conflict');
 const result=reverseNewYearPreview(changed,at+1,{verifiedCard:true,verifiedIcon:true});assert.equal(result.ok,true);assert.equal(result.player.chips,42);assert.equal(result.player.expect,7);assert.equal(result.player.icon,PROFILE_ICONS[3]);assert.equal(result.player.wins,8);assert.deepEqual(result.player.ownedBattleRoyalPilots,[LOCKED_PILOTS[2],LOCKED_PILOTS[4]]);
 assert.equal(result.player.ownedIcons.includes(c.receipt.reward.icon),false);
 assert.equal(reverseNewYearPreview(result.player,at+2).player,result.player);assert.equal(newYearGift(result.player,at+3,opts).ok,false);assert.equal(newYearGift(result.player,now).player.chips,52);
});

test('retaining completed preview only changes receipt metadata; cannot reverse after acceptance',()=>{
 const at=now-86400000,opts={preview:true};const a=newYearGift({...p,expect:25,ownedBattleRoyalPilots:[...LOCKED_PILOTS]},at,opts),b=drawOmikuji(a.player,at,()=>0,opts);assert.equal(retainCompleted2027Preview(b.player,at),b.player);const c=openOmamori(b.player,at,PREVIEW_KEY,()=>0,opts);const kept=retainCompleted2027Preview(c.player,at+1);const {newYearEvents:old,...before}=c.player,{newYearEvents:events,...after}=kept;assert.deepEqual(after,before);assert.deepEqual(events['2027'].draw,c.receipt.draw);assert.deepEqual(events['2027'].reward,c.receipt.reward);assert.equal(retainCompleted2027Preview(kept,at+2),kept);assert.equal(reverseNewYearPreview(kept,at+2,{verifiedCard:true,verifiedIcon:true}).error,'retained_as_2027');
});
