import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import * as api from './pilot-deck.mjs';
const cards=JSON.parse(readFileSync(new URL('./cards.json',import.meta.url),'utf8'));
function runCases(cards,api,check,throws){
 const {starterDeck,validateDeck,addDeckCard,removeDeckCard,shuffleDeck,createPilotDeck,drawPilot,selectSubs,activePilotCards,attackableSubs,removePilotName,publicPilotDeck}=api;
 const start=starterDeck(cards);
 check(start.length===12&&new Set(start).size===12,'starter 12 unique free cards');
 check(validateDeck(cards,start).join()===start.join(),'complete default');
 throws(()=>validateDeck(cards,start.slice(1)),'incomplete rejected');
 throws(()=>addDeckCard(cards,start,'gil'),'13th rejected');
 check(addDeckCard(cards,['bull','bull'],'bull-master',['bull-master']).length===3,'same name across variants allowed');
 throws(()=>addDeckCard(cards,[],'bull-master'),'locked rejected');
 check(addDeckCard(cards,['bull'],'bull-master',['bull-master']).length===2,'one unlock allows copies');
 check(addDeckCard(cards,['bull-master'],'bull-master',['bull-master']).length===2,'unlocked two copies');
 check(removeDeckCard(['gil','gil','bull'],1).join()==='gil,bull','remove exact instance');
 check(shuffleDeck(start,()=>0).length===12&&start[0]==='arkin','shuffle copy');
 throws(()=>shuffleDeck(start,()=>1),'invalid RNG rejected');
 // RNG near 1 preserves input order in Fisher-Yates.
 const ids=['bull','gil','bull-master','ray',...start.filter(x=>!['bull','gil','ray','arkin'].includes(x))];
 check(ids.length===12,'fixture 12');
 let s=createPilotDeck(cards,'bull-master',ids,['bull-master'],()=>0.999);
 check(s.main.pilot==='bull-master'&&s.drawPile.length===12,'main separate from deck size');
 check(!('drawPile' in publicPilotDeck(s)),'secret pile not exposed');
 s=drawPilot(cards,s).state;s=drawPilot(cards,s).state;
 check(activePilotCards(s).map(x=>x.pilot).join()==='bull-master,bull,gil','draw order active');
 s=drawPilot(cards,s).state;s=drawPilot(cards,s).state;
 check(attackableSubs(s).length===4,'all reserves attackable');
 check(activePilotCards(s).length===3,'only two subs active');
 const old=s;
 s=selectSubs(s,['sub-3','sub-1']);
 check(activePilotCards(s).map(x=>x.pilot).join()==='bull-master,ray,gil','selection order');
 check(selectSubs(s,null)===s,'keep current order');
 throws(()=>selectSubs(s,['sub-0','sub-0']),'same instance invalid');
 throws(()=>removePilotName(cards,s,'main'),'main direct target rejected');
 const res=removePilotName(cards,s,'sub-0');s=res.state;
 check(res.event.mainLost&&res.event.removed.length===3&&s.main===null,'reserve attack removes both variants and main');
 check(s.subs.length===2&&old.subs.length===4,'immutable removal');
 check(s.grave.length===3&&s.banishedNames.length===1,'grave and ban record');
 // Test a same-name card still in the pile.
 let t=createPilotDeck(cards,'gil',ids,['bull-master'],()=>0.999);
 t=drawPilot(cards,t).state;t=removePilotName(cards,t,'sub-0').state;t=drawPilot(cards,t).state;
 const blocked=drawPilot(cards,t);
 check(blocked.event.discarded&&blocked.state.subs.length===1&&blocked.state.drawPile.length===9,'banned draw uses exactly one draw');
 check(blocked.state.grave.length===2&&blocked.state.main.pilot==='gil','unrelated main protected');
 t=blocked.state;while(t.drawPile.length)t=drawPilot(cards,t).state;
 check(drawPilot(cards,t).event===null,'empty deck no draw');
 check(t.subs.length+t.grave.length===12,'card conservation');
 check(activePilotCards(t,true).length===0,'vacancies persist even after further draws');t=selectSubs(t,null);check(activePilotCards(t,true).length===2,'standby replenishes vacancies');
}
test('pilot deck construction, ordered draws, targeting and graveyard',()=>runCases(cards,api,(ok,msg)=>assert.ok(ok,msg),(f,msg)=>assert.throws(f,undefined,msg)));

test('legal 12-card batch draw sends one defeated colour variant to grave, never to reserve',()=>{
 const {createPilotDeck,drawPilotBatch,removePilotName,publicPilotDeck,starterDeck,validateDeck}=api;
 const ids=['bull','ray','gil','bull-master','oath','fan',...starterDeck(cards).filter(id=>!['bull','ray','gil','oath','fan','arkin'].includes(id))];
 assert.equal(ids.length,12);
 assert.deepEqual(validateDeck(cards,ids,['bull-master']),ids);
 const initial=createPilotDeck(cards,'arkin',ids,['bull-master'],()=>.9999,{constructionOrder:true});
 const first=drawPilotBatch(cards,initial,3).state;
 const removed=removePilotName(cards,first,'sub-0').state;
 const {state,event}=drawPilotBatch(cards,removed,3);
 assert.deepEqual(event.cards.map(c=>[c.card.pilot,c.discarded,c.slot]),[['bull-master',true,'grave'],['oath',false,'reserve'],['fan',false,'reserve']]);
 assert.deepEqual(publicPilotDeck(state).subs.map(c=>c.pilot),['ray','gil','oath','fan']);
 assert.deepEqual(state.grave.map(c=>c.pilot),['bull','bull-master']);
 assert.equal(state.drawPile.length,6);
 assert.deepEqual(state.activeSubKeys,[null,'sub-1']);
});

test('one-card draws preserve defeated names and refill vacancies only at standby',()=>{
 const {createPilotDeck,drawPilotBatch,removePilotName,activeSubSlots,selectSubs,starterDeck,validateDeck}=api;
 const ids=['bull','ray','bull-master','oath','gil','fan',...starterDeck(cards).filter(id=>!['bull','ray','gil','oath','fan','arkin'].includes(id))];
 assert.deepEqual(validateDeck(cards,ids,['bull-master']),ids);
 let s=createPilotDeck(cards,'arkin',ids,['bull-master'],()=>.9999,{constructionOrder:true});
 for(const id of ['bull','ray']){const r=drawPilotBatch(cards,s);s=r.state;assert.deepEqual(r.event.cards.map(x=>[x.card.pilot,x.slot]),[[id,'sub']]);}
 s=removePilotName(cards,s,'sub-0').state;
 let r=drawPilotBatch(cards,s);s=r.state;assert.deepEqual(r.event.cards.map(x=>[x.card.pilot,x.slot]),[['bull-master','grave']]);assert.deepEqual(activeSubSlots(s).map(x=>x?.pilot??null),[null,'ray']);
 r=drawPilotBatch(cards,s);s=r.state;assert.deepEqual(r.event.cards.map(x=>[x.card.pilot,x.slot]),[['oath','reserve']]);
 assert.deepEqual(activeSubSlots(s).map(x=>x?.pilot??null),[null,'ray']);
 s=selectSubs(s,null,{constructionOrder:true});assert.deepEqual(activeSubSlots(s).map(x=>x?.pilot??null),['oath','ray']);assert.equal(s.drawPile.length,8);
});

test('a full single-name deck loses active, reserve and subsequent draws on one hit',()=>{
 const ids=Array(12).fill('gil');
 const locked=Array(12).fill('kul-master');
 assert.throws(()=>api.validateDeck(cards,locked),/pilot_locked/);
 assert.deepEqual(api.validateDeck(cards,locked,['kul-master']),locked);
 assert.throws(()=>api.addDeckCard(cards,ids,'gil'),/invalid_deck_size/);
 let deck=api.createPilotDeck(cards,'bull',ids,[],()=>.5,{constructionOrder:true});
 deck=api.drawPilotBatch(cards,deck,3).state;
 assert.equal(api.activeSubCards(deck).length,2);
 deck=api.removePilotName(cards,deck,deck.subs[0].key).state;
 assert.equal(deck.subs.length,0);
 assert.equal(deck.main.pilot,'bull');
 for(let i=0;i<9;i++)deck=api.drawPilot(cards,deck).state;
 assert.equal(deck.grave.length,12);
 assert.equal(deck.subs.length,0);
});
