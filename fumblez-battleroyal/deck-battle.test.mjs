import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import * as engine from './deck-battle.mjs';
const cards=JSON.parse(readFileSync(new URL('./cards.json',import.meta.url),'utf8'));
function checks(e,cards,assert,throws){
 const start=cards.pilots.filter(p=>p.chipPrice===0).map(p=>p.id);const ordered=['gil','gil',...start.filter(x=>x!=='gil'&&x!=='ray')];const machine=cards.machines[0].name;
 const make=(n=3)=>e.newBattle(Array.from({length:n},(_,i)=>({id:'p'+i,machine,pilot:i===0?'gil':'bull',deck:i===0?ordered:start})),cards,()=>0.9999);
 let m=make();const a=m.turn,b=m.ring[1],ring=m.ring.join();assert(m.players[a].deck.drawPile.length===12,'initial deck');
 m=e.drawTurn(m,cards);assert(m.players[a].deck.drawPile.length===11,'draw once');throws(()=>e.drawTurn(m,cards),'no duplicate turn draw');
 m=e.chooseOpponent(m,cards,b);assert(m.players[b].deck.drawPile.length===11,'target draw');throws(()=>e.chooseOpponent(m,cards,b),'no duplicate target draw');
 assert(!('drawPile' in e.publicDeckCombat(m).players[a].deck),'private draw pile');
 const x=m.players[a];x.deck.subs.push(x.deck.drawPile.shift());assert(e.pilotIds(m,a).join()==='gil,gil,gil','triple gil');assert(e.stats(m,a).df===x.df+150,'triple defense');
 assert(e.pilotOrder(m,a,b).filter(q=>q.user===a).map(q=>q.cardKey).join()==='main,sub-0,sub-1','card effect order');
 x.deck.subs.push(x.deck.drawPile.shift());m=e.chooseSubPilots(m,a,['sub-2','sub-1']);assert(e.pilotIds(m,a).join()==='gil,arkin,gil','standby selection');
 const removed=e.removeTargetPilot(m,cards,a,'sub-0');assert(removed.players[a].deck.main===null,'main removed through reserve');assert(removed.players[a].deck.grave.length===3,'all same-name cards removed');throws(()=>e.declareStance(removed,a,'sp'),'SP unavailable without main');assert(removed.ring.join()===ring,'fixed seating');
 let n=make();n=e.drawTurn(n,cards);n=e.chooseOpponent(n,cards,n.ring[1]);let t=n.turn,u=n.deckTarget;n.players[u].hp=1;const deckBefore=JSON.stringify(n.players[u].deck);n=e.declareStance(n,t,'attack');n=e.declareStance(n,u,'attack');n=e.beginStanceDuel(n,u,[2,3],[2]);assert(n.phase==='ready'&&n.ring.join()===ring&&n.turn===u,'KO skips hunt and proceeds fixed order');assert(JSON.stringify(n.players[u].deck)===deckBefore,'respawn deck persists');assert(n.players[u].hp===n.players[u].maxHp,'HP restored');
 let two=make(2);two=e.drawTurn(two,cards);two=e.chooseOpponent(two,cards,two.ring[1]);let v=two.turn,w=two.deckTarget;two.players[w].hp=1;two=e.declareStance(two,v,'attack');two=e.declareStance(two,w,'attack');two=e.beginStanceDuel(two,w,[2,3],[2]);assert(two.winner===v,'1v1 knockout ends match');
}
test('deck combat foundation',()=>checks(engine,cards,(ok,msg)=>assert.ok(ok,msg),(fn,msg)=>assert.throws(fn,undefined,msg)));
