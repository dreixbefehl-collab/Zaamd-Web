import assert from 'node:assert/strict';
import {test} from 'node:test';
import {cards} from './cards-data.mjs';
import * as api from './versioned-play.mjs';
function integration(api,cards,check,variant='shield'){
 const config={machine:'将',pilot:'bull',counts:[3,3,3],formCounts:[3,3,3],deck:['oath','oath','inma','inma',variant,variant,'gil','gil','emperor','emperor','arkin','fan']};
 let seed=271;const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};let steps=0,wins=0,hits=0;
 for(const size of [2,3,4,5,6]){
 let g=api.createMatch(api.cpuEntries(size,{id:'me',...config},cards,rng),cards,0,rng,{opening:true});
 check(g.rulesVersion===2,'new version');check(g.battle.players.me.deck.main.pilot==='bull','main Bull');check(g.battle.players.me.deck.drawPile.length===12,'full deck');
 check(g.battle.players.me.deck.drawPile.map(x=>x.pilot).sort().join()===config.deck.slice().sort().join(),'exact player deck');
 let guard=0;while(g.window&&guard++<4000){const w=g.window;for(const [field,values] of Object.entries(w.options.me??{})){const value=field==='subs'?values.slice(0,2):field==='attack'?(rng()<.25?values.at(-1):'machine'):values[Math.floor(rng()*values.length)];api.choose(g,'me',w.id,field,value,w.openedAt+(w.attentionMs??0));}api.advanceMatch(g,g.window.deadline,rng);steps++;const view=api.publicMatch(g,null);if(Object.values(view.players).some(p=>'drawPile' in p.deck))throw Error('private pile exposed');if(view.window&&Object.keys(view.window.options).length)throw Error('spectator choices');if(g.window?.kind==='result'&&g.battle.events.some(e=>e.kind==='pilot-attack'))hits++;if(guard%13===0)g=JSON.parse(JSON.stringify(g));}
 check(!!g.battle.winner,'match completes');if(g.battle.winner==='me')wins++;
 }
 const {deck:ignored,...old}=config;let legacy=api.createMatch([{id:'a',...old},{id:'b',...old}],cards,0,rng);check(api.publicMatch(legacy,'a').rulesVersion===1,'old version');check(!legacy.battle.players.a.deck,'legacy saved state untouched');api.advanceMatch(legacy,legacy.window.deadline,rng);check(api.publicMatch(legacy,'a').rulesVersion===1,'legacy advance');
 const mixed=api.createMatch([{id:'a',...config},{id:'b',...old}],cards,0,rng);check(mixed.rulesVersion===2,'mixed version');check(mixed.battle.players.b.deck.drawPile.length<=12&&mixed.battle.players.b.deck.drawPile.length+mixed.battle.players.b.deck.subs.length===12,'mixed starter');
 return {steps,wins,hits};
}
test('versioned play: exact deck, all CPU sizes, old saves and mixed lobby',()=>integration(api,cards,(ok,msg)=>assert.ok(ok,msg)));

test('versioned play: Bull main and two Kul alternative deck',()=>integration(api,cards,(ok,msg)=>assert.ok(ok,msg),'kul-master'));
