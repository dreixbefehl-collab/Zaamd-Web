import {cards} from './cards-data.mjs';
import {newBattle,beginStanceDuel,resolveSpeedReroll} from './deck-battle.mjs';
import {anastasizRerollDecision} from './deck-play.mjs';
const unlocked=cards.pilots.filter(p=>p.chipPrice>0).map(p=>p.id);
const entry=(id,machine,pilot,special)=>({id,machine,pilot,special,deck:Array(12).fill('arts'),unlocked,cpu:true});
for(const aSubs of [['cannon','kul-master'],['shield','kul-master'],['kul-master','cannon'],['kul-master','kul-master']])for(const bSubs of [['kul-master','kul-master'],['inma','kul-master'],['cannon','kul-master']]){
 const b=newBattle([entry('a','帝','emperor-master','Anastasiz'),entry('b','王','arkin-master','ZechsFever'),entry('c','騎','bull-master','Zhift')],cards,()=>.4,{fastRules:true,survivalRules:true,spRerollRules:true,specialTrial:true,adaptiveBossTrial:true,tacticalBossTrial:true});
 b.turn='a';b.deckTarget='b';b.turnDrawn=true;b.attackTarget={kind:'machine'};
 for(const [id,subs,stance] of [['a',aSubs,'sp'],['b',bSubs,'defense']]){const p=b.players[id];p.stance=stance;p.stanceDeclared=true;p.deck.subs=subs.map((pilot,i)=>({pilot,key:'sub-'+i,deckIndex:i}));p.deck.activeSubKeys=['sub-0','sub-1'];}
 const before=beginStanceDuel(b,'b',[6],[5],cards,{speedReroll:true,rng:()=>.5});
 if(before.phase!=='speed-reroll'){console.log('NO_PENDING',aSubs,bSubs);continue;}
 const evaluate=next=>{const own=next.players.a,enemy=next.players.b,revived=next.events.some(e=>e.kind==='special-revive'&&e.id==='a'),healed=before.players.a.specialHealed||next.events.some(e=>e.kind==='heal'&&e.id==='a'&&e.amount>0)||revived,saved=own.deck.subs.length+Number(!!own.deck.main)*3,removed=enemy.deck.subs.length+Number(!!enemy.deck.main)*3;return 100000*Number(own.hp>0)+15000*Number(enemy.hp===0)+2000*Number(healed&&own.hp>0)+own.hp*3-enemy.hp+75*(saved-removed);};
 const options={};for(const side of ['keep','a','b']){const outcomes=(side==='keep'?[null]:[1,2,3,4,5,6]).map(n=>{const x=resolveSpeedReroll(before,'a',side,n===null?null:[n],cards,()=>.5);return {n,hp:[x.players.a.hp,x.players.b.hp],healed:x.events.some(e=>e.kind==='heal'&&e.id==='a'),revive:x.events.some(e=>e.kind==='special-revive'&&e.id==='a'),winner:x.events.findLast(e=>e.kind==='normal-roll')?.winner,score:evaluate(x)};});options[side]={mean:outcomes.reduce((s,x)=>s+x.score,0)/outcomes.length,outcomes};}
 console.log('REROLL_AUDIT '+JSON.stringify({aSubs,bSubs,hp:[before.players.a.hp,before.players.b.hp],choice:anastasizRerollDecision(before,'a',cards),options}));
}
