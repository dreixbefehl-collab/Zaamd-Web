import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import * as e from './deck-battle.mjs';
const cards=JSON.parse(readFileSync(new URL('./cards.json',import.meta.url),'utf8'));
function setup(pilot=false){const machine=cards.machines[0].name;let s=e.newBattle(['a','b','c'].map(id=>({id,machine,pilot:'bull'})),cards,()=>.9999);s=e.drawTurn(s,cards);s=e.chooseOpponent(s,cards,'b');s=e.chooseAttackTarget(s,pilot?{kind:'pilot',key:'sub-0'}:{kind:'machine'});s.players.a.sp=1;s.players.b.sp=8;s.players.b.df=100;return s;}
test('machine attack uses printed SP gap in groups 3,3,1 and constant DF',()=>{const s=setup(),groups=[];const out=e.beginUnifiedDuel(s,'b',[2,3],[2],cards,n=>{groups.push(n);return Array(n).fill(2)});assert.deepEqual(groups,[3,3,1]);assert.equal(out.events.find(x=>x.kind==='attack-result').defense,e.stats(s,'b').df);});
test('additional fumble cancels machine attack and counterattack',()=>{const s=setup(),out=e.beginUnifiedDuel(s,'b',[2,3],[2],cards,n=>[6,...Array(n-1).fill(2)]);assert.ok(out.events.some(x=>x.kind==='extra-miss'&&x.noCounterattack));assert.ok(!out.events.some(x=>x.kind==='attack-result'));assert.equal(out.players.a.hp,s.players.a.hp);});
test('sub pilot strike ignores high SP and DF',()=>{const s=setup(true);s.players.b.df=9999;const out=e.beginUnifiedDuel(s,'b',[2,3],[2],cards,()=>{throw Error('unexpected extra roll')});assert.ok(out.events.some(x=>x.kind==='pilot-attack'));assert.equal(out.players.b.hp,s.players.b.hp);assert.ok(!out.events.some(x=>x.kind==='attack-result'));});
test('failed sub strike permits machine counterattack with normal machine DF',()=>{const s=setup(true);s.players.a.df=100;const out=e.beginUnifiedDuel(s,'b',[2],[2,3],cards,()=>{throw Error('high SP requires no extra roll')});assert.equal(out.events.find(x=>x.kind==='attack-result').id,'b');assert.ok(!out.events.some(x=>x.kind==='pilot-attack'));});

test('Arts bonus from hit-check criticals is announced without counting damage twice',()=>{
 const s=setup();s.players.a.deck.main.pilot='arts';s.players.a.deck.subs=[];s.players.b.deck.subs=[];s.players.b.deck.main.pilot='bull';
 s.players.b.sp=4;s.players.b.df=0;
 const ordinary=e.beginUnifiedDuel(s,'b',[2,3],[2],cards,n=>Array(n).fill(2));
 const critical=e.beginUnifiedDuel(s,'b',[2,3],[2],cards,n=>[1,1,2]);
 const activations=critical.events.filter(x=>x.kind==='pilot-activation'&&x.pilot==='arts'&&x.additional===true);
 assert.equal(activations.length,1);assert.equal(activations[0].bonus,100);assert.equal(activations[0].cardKey,s.players.a.deck.main.key);
 assert.ok(critical.events.indexOf(activations[0])>critical.events.findIndex(x=>x.kind==='extra-roll'));
 assert.equal(critical.events.find(x=>x.kind==='attack-result').attack-ordinary.events.find(x=>x.kind==='attack-result').attack,200);
});
