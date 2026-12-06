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

// A real two-step crown plan: advance the cannon into its actual dual-core
// position, then take whichever core remains open after the defender responds.
// The defender has two soldiers, each able to merge with one core, and a reserve.
const staged=make([[0,piece('core_2','black')],[4,piece('core_2','black')],
 [17,piece('cannon','black',2)],[30,piece('core_2','white')],[34,piece('core_2','white')],
 [31,piece('soldier','white')],[33,piece('soldier','white')]],{white:0,black:0},{white:1,black:0});
const stagedPlan=lab.plan(staged,'black',{plies:4,budget:40000});
assert.equal(stagedPlan.proof.status,'proved',JSON.stringify(stagedPlan.proof));
assert.equal(stagedPlan.proof.move.i,17);
assert.equal(stagedPlan.proof.move.j,22);
const advanced=lab.engine.step(staged,'black',stagedPlan.proof.move);
const defender=lab.engine.legal(advanced,'white');
assert.ok(defender.some(m=>m.kind==='merge'&&m.j===30));
assert.ok(defender.some(m=>m.kind==='merge'&&m.j===34));
assert.ok(defender.some(m=>m.kind==='deploy'));
const selection=lab.chooseBlack(staged,2,1,{plies:4,budget:40000});
assert.ok(lab.engine.legal(staged,'black').some(m=>JSON.stringify(m)===JSON.stringify(selection.move)));
assert.equal(lab.engine.snapshot(),original);
console.log(JSON.stringify({stagedProof:stagedPlan.proof,defenderReplies:defender.length,selected:selection.move,baseline:selection.base.move,restored:true}));

// Golden-square frontage and actual soldier counterplay, in both colors.
const initialWhite=lab.candidates(original,'white');
const scholarGoal=initialWhite.find(x=>x.k==='scholar'&&x.at===12&&x.placement==='vacant');
assert.ok(scholarGoal);
assert.equal(scholarGoal.frontage.find(x=>x.relation==='front').initial,'emperor');
assert.equal(scholarGoal.frontage.find(x=>x.relation==='front').initialEnemySoldier,false);
const cannonGoal=initialCandidates.find(x=>x.k==='cannon'&&x.at===22&&x.placement==='vacant');
assert.equal(cannonGoal.frontage.find(x=>x.relation==='front').initial,'knight');
const placed=lab.engine.step(staged,'black',stagedPlan.proof.move);
const counters=lab.soldierCounters(placed,22,'black');
assert.ok(counters.some(c=>c.move.kind==='deploy'&&c.at===21),JSON.stringify(counters));
assert.ok(counters.some(c=>c.move.kind==='deploy'&&c.at===23),JSON.stringify(counters));
assert.ok(counters.some(c=>c.move.kind==='deploy'&&c.at===27),JSON.stringify(counters));
const counter=counters.find(c=>c.move.kind==='deploy'&&c.at===21);
const pressured=lab.engine.step(placed,'white',counter.move);
const shot=lab.engine.legal(pressured,'black').find(m=>m.i===22&&m.j===30&&m.kind==='shoot');
assert.ok(shot);
const afterShot=lab.engine.step(pressured,'black',shot);
assert.equal(lab.api.score(afterShot).black,1.5);
const retaliation=lab.engine.legal(afterShot,'white').find(m=>m.i===21&&m.j===22&&m.kind==='shoot');
assert.ok(retaliation);
const defended=lab.engine.step(afterShot,'white',retaliation);
assert.ok(!JSON.parse(defended).cells[22].length);
assert.equal(lab.api.score(defended).black,1.5);
assert.ok(JSON.parse(defended).cells[34].some(p=>p.k==='core_2'));
const one=lab.prove(pressured,'black',{gain:1.5,plies:2,budget:12000});
const two=lab.prove(pressured,'black',{gain:3,plies:3,budget:40000});
assert.equal(one.status,'proved',JSON.stringify(one));
assert.equal(two.status,'refuted',JSON.stringify(two));
assert.equal(lab.engine.snapshot(),original);
console.log(JSON.stringify({frontage:scholarGoal.frontage,soldierCounters:counters,one,two,retaliation,restored:true}));

// Multi-piece sacrifice: cannon threatens the two cores. If the knight
// takes it, the sword can capture the knight instead. No scripted move
// choice: both the baseline and planner must select from the real engine.
const baitPieces=[[0,piece('core_2','black')],[4,piece('core_2','black')],
 [12,piece('cannon','black',2)],[11,piece('sword','black',3)],
 [27,piece('knight','white')],[30,piece('core_2','white')],[34,piece('core_2','white')]];
const bait=make(baitPieces);
const offer=lab.engine.legal(bait,'black').find(m=>m.i===12&&m.j===22&&m.kind==='move');
assert.ok(offer);
const opts={plies:4,budget:40000};
const audit=lab.audit(bait,'black',offer,opts);
assert.equal(audit.status,'proved',JSON.stringify(audit));
assert.equal(audit.complete,true);
assert.ok(audit.branches.some(b=>b.loss.destroyed.includes('black:cannon')&&b.proof.move?.i===11));
assert.ok(audit.branches.some(b=>b.loss.disabled.includes('black:cannon')&&b.proof.move?.i===11));
assert.ok(audit.branches.some(b=>!b.loss.destroyed.length&&!b.loss.disabled.length));
const bad=make(baitPieces.filter(([i])=>i!==11));
const badAudit=lab.audit(bad,'black',offer,opts);
assert.equal(badAudit.status,'refuted',JSON.stringify(badAudit));
assert.ok(badAudit.branches.some(b=>b.loss.destroyed.includes('black:cannon')&&b.proof.status==='refuted'));
const chosen=lab.chooseBlack(bait,2,1,opts);
assert.deepEqual(chosen.roles.retain,['black:cannon']);
assert.equal(chosen.move.i,11,JSON.stringify(chosen));
assert.notEqual(chosen.move.j,22);
const reckless=lab.audit(bait,'black',offer,{...opts,retain:chosen.roles.retain});
assert.equal(reckless.status,'refuted',JSON.stringify(reckless));
assert.equal(chosen.audit.status,'proved');
assert.equal(chosen.alternative.status,'refuted');
assert.equal(lab.audit(bait,'black',offer,{plies:4,budget:1}).status,'unknown');
assert.equal(lab.engine.snapshot(),original);
console.log(JSON.stringify({sacrifice:true,move:chosen.move,baseline:chosen.base.move,baselineAudit:chosen.alternative.status,roles:chosen.roles,oldOfferRetainingFinisher:reckless.status,selectedLossBranches:chosen.audit.lossBranches,replies:audit.branches.length,lossBranches:audit.lossBranches,lossDetails:audit.branches.filter(b=>b.loss.destroyed.length||b.loss.disabled.length),noSupport:badAudit.status,nodes:audit.nodes,restored:true}));

// Finisher selection must follow the actual available role, not cannon's name.
const whiteRoles=lab.candidates(original,'white');
assert.ok(whiteRoles.some(h=>h.k==='scholar'&&h.at===12));
const withoutCannon=make(baitPieces.filter(([i])=>i!==12));
const changed=lab.chooseBlack(withoutCannon,2,1,{plies:2,budget:4000});
assert.ok(!changed.roles.retain.includes('black:cannon'));
assert.equal(lab.engine.snapshot(),original);
