import {cards} from './cards-data.mjs';
import {createMatch,advanceMatch} from './deck-play.mjs';
import {specialBossEntries,specialTrialBossDeck,specialTrialBossMachine,SPECIAL_BOSS_PILOTS} from './three-player-stages.mjs';
import {SPECIAL_PILOTS} from './deck-battle.mjs';
const skill=Object.fromEntries(Object.entries(SPECIAL_PILOTS).map(([s,p])=>[p,s]));
const rngFor=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const all=SPECIAL_BOSS_PILOTS;
for(const mode of ['normal','no-zero']){
 let seed=20270102;
 const out={mode,games:0,finished:0,wins:0,revivals:0,byRevival:{},byMachine:{},lethalReasons:{},armedBy:{},totalMs:0};
 for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++)for(let k=j+1;k<all.length;k++){
 const set=[all[i],all[j],all[k]];
 for(const order of [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]])for(let n=0;n<5;n++){
 const rng=rngFor(++seed*971);
 if(!set.includes('kul-master'))continue;
 const entries=specialBossEntries({id:'a'},cards,set[order[0]],order.slice(1).map(o=>set[o]),rng).map((p,i)=>({...p,id:'p'+i,cpu:true,deck:specialTrialBossDeck(cards,p.pilot),machine:specialTrialBossMachine(p.pilot,p.machine,rng),special:mode==='no-zero'&&p.pilot==='kul-master'?null:skill[p.pilot]}));
 const kul=entries.find(p=>p.pilot==='kul-master'),id=kul.id;
 const g=createMatch(entries,cards,0,rng,{opening:true,speedReroll:true,instantChoices:true,fastRules:true,survivalRules:true,specialTrial:true,skipBossDialogue:true});
 let count=0,now=0,lastEvents=null,armed=new Set();
 for(let step=0;g.window&&step<6000;step++){
 const w=g.window,before=g.battle.round;now=w.deadline;
 if(!advanceMatch(g,now,rng))throw Error('stuck '+w.kind);
 if(g.battle.events!==lastEvents&&['duel','speed-reroll'].includes(w.kind)){
 for(const e of g.battle.events){
 if(e.kind==='damage'&&e.id===id&&e.reason!=='attack')armed.add(e.reason);
 if(e.kind==='special-revive'&&e.id===id&&e.special==='Zero&Pain'){
 count++;out.revivals++;
 const reason=g.battle.events.findLast(x=>x.kind==='damage'&&x.id===id&&x.lethal)?.reason??'unknown';
 out.lethalReasons[reason]=(out.lethalReasons[reason]??0)+1;
 const key=[...armed].sort().join('+')||'unknown';out.armedBy[key]=(out.armedBy[key]??0)+1;
 }
 }
 if(g.battle.round!==before||g.battle.winner)armed.clear();
 }
 lastEvents=g.battle.events;
 }
 out.games++;
 if(g.window||!g.battle.winner)continue;
 out.finished++;out.totalMs+=now;const won=g.battle.winner===id;out.wins+=Number(won);
 const row=out.byRevival[count]??={games:0,wins:0};row.games++;row.wins+=Number(won);
 const m=out.byMachine[kul.machine]??={games:0,wins:0,revivals:0};m.games++;m.wins+=Number(won);m.revivals+=count;
 }
 }
 console.log('KUL_SUMMARY '+JSON.stringify(out));
}
