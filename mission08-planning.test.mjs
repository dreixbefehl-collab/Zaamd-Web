import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {proveCrownGain} from './mission08-planning.mjs';
import {makePlanningLab} from './mission08-planning-lab.mjs';

const graph={
 root:{s:{white:0,black:0},black:[['stage','fork']]},
 fork:{s:{white:0,black:0},white:[['capture','lossOfPiece'],['ignore','clearBlocker']]},
 lossOfPiece:{s:{white:0,black:0},black:[['secondPiece','gain']]},
 clearBlocker:{s:{white:0,black:0},black:[['removeBlocker','gain']]},
 gain:{s:{white:0,black:1.5},white:[['reply','held']]},
 held:{s:{white:0,black:1.5}},
 escape:{s:{white:0,black:0},black:[['noGain','heldBack']]},
 heldBack:{s:{white:0,black:0},white:[['reply','root']]},
 enemyWin:{s:{white:3,black:1.5},winner:'white'},
 traded:{s:{white:1.5,black:1.5},white:[['reply','tradeHeld']]},
 tradeHeld:{s:{white:1.5,black:1.5}}
};
const fake={
 key:s=>s,score:s=>graph[s].s,winner:s=>graph[s].winner,
 *children(s,side){for(const [move,state] of graph[s][side]||[])yield {move,state}}
};
assert.equal(proveCrownGain(fake,'root','black',{plies:4}).status,'proved');
graph.fork.white.push(['thirdReply','escape']);
assert.equal(proveCrownGain(fake,'root','black',{plies:4}).status,'refuted');
graph.fork.white.pop();
graph.gain.white.push(['counterWin','enemyWin']);
assert.equal(proveCrownGain(fake,'root','black',{plies:4}).status,'refuted');
graph.gain.white.pop();
graph.lossOfPiece.black=[['trade','traded']];
assert.equal(proveCrownGain(fake,'root','black',{plies:4}).status,'refuted');
graph.lossOfPiece.black=[['secondPiece','gain']];
assert.equal(proveCrownGain(fake,'root','black',{plies:4,budget:1}).status,'unknown');
assert.equal(proveCrownGain(fake,'root','black',{plies:2}).status,'refuted');
console.log('AND/OR: sacrifice branches, third reply, counter-win, crown trade, budget and horizon passed');

const html=readFileSync(new URL('./mission08.html',import.meta.url),'utf8');
const lab=makePlanningLab(html),original=lab.engine.snapshot();
const piece=(k,side,lv=1)=>({k,side,original:side,lv});
const make=(placements,score={white:0,black:0},stock={white:0,black:0})=>{
 const s=JSON.parse(original);s.cells=Array.from({length:35},()=>[]);
 for(const [i,p] of placements)s.cells[i].push(p);
 s.score=score;s.stock=stock;s.dead={white:[],black:[]};return JSON.stringify(s);
};
const base=[[0,piece('core_2','black')],[4,piece('core_2','black')],[30,piece('core_2','white')],[34,piece('core_2','white')],[12,piece('scholar','white',2)],[24,piece('soldier','black')]];
const state=make(base,{white:1.5,black:0});
const c=lab.candidates(state,'white').find(x=>x.k==='scholar'&&x.at===12&&x.placement==='current');
assert.ok(c&&c.currentLevelRange&&c.immediate.includes(0)&&c.immediate.includes(4),JSON.stringify(c));
const proof=lab.plan(state,'white',{plies:2,budget:2000}).proof;
assert.equal(proof.status,'proved',JSON.stringify(proof));assert.ok(proof.move);
assert.equal(lab.api.winner(lab.engine.step(state,'white',proof.move)),'white');
const shielded=make([...base,[0,piece('soldier','black')],[4,piece('soldier','black')]],{white:1.5,black:0});
const blocked=lab.candidates(shielded,'white').find(x=>x.k==='scholar'&&x.at===12&&x.placement==='current');
assert.ok(blocked&&blocked.currentLevelRange&&blocked.immediate.length===0,JSON.stringify(blocked));
const noImmediate=lab.prove(shielded,'white',{plies:1,budget:4000});
assert.notEqual(noImmediate.status,'proved',JSON.stringify(noImmediate));
const initialCandidates=lab.candidates(original,'black');
assert.ok(initialCandidates.some(x=>x.k==='cannon'&&x.at===22),JSON.stringify(initialCandidates));
assert.equal(lab.engine.snapshot(),original,'planner mutated actual board');
console.log(JSON.stringify({actualRules:true,scholar:c,shielded:blocked,proof,noImmediate,initialCannon:initialCandidates.filter(x=>x.k==='cannon'),restored:true}));
