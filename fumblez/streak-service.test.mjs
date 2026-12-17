import test from 'node:test';
import assert from 'node:assert/strict';
import {streakRequest,streakKey,deleteStreak,STREAK_RANK_KEY} from './streak-service.mjs';
import {completeTeam,seededRandom,simulate} from './engine.mjs';
const player={id:'p',name:'検証騎士',icon:'king',ownedIcons:['king']},other={id:'q',name:'他の騎士',icon:'guest'},players=[player,other];
function fixture(){
 const map=new Map(),tx={get:async k=>structuredClone(map.get(k)),put:async(k,v)=>map.set(k,structuredClone(v)),delete:async k=>map.delete(k)};
 const fixed=completeTeam([],seededRandom(12345));
 const wins=[],losses=[];
 for(let seed=1;seed<=100&&(wins.length<2||!losses.length);seed++){const m=simulate([],fixed,{seed});if(m.winner==='white')wins.push(seed);else if(m.winner==='black')losses.push(seed);}
 assert.ok(wins.length>=2&&losses.length);
 let now=1000,n=0,seeds=[42,wins[0],wins[1],losses[0]];
 const call=(mode,extra={},actor=player)=>streakRequest(tx,players,actor,{action:'fumblez-streak',mode,...extra},++now,{random:()=>{assert.ok(seeds.length);return seeds.shift()},id:()=>String(++n)});
 return {map,tx,fixed,call,wins,losses};
}
test('server controls random opponents, freezes complete settings, saves best and settles each battle once',async()=>{
 const {call,fixed,wins,losses,map}=fixture();
 assert.equal((await call('read',{},null)).status,403);
 assert.deepEqual((await call('ranking',{},null)).body,{top:[]});
 assert.equal((await call('start',{team:fixed},null)).status,403);
 const first=(await call('start',{team:fixed})).body;
 assert.deepEqual(first.team,fixed);assert.equal(first.pending.seed,wins[0]);assert.equal(first.pending.winner,undefined);
 assert.equal((await call('start',{team:fixed})).status,409);
 assert.equal((await call('finish',{id:first.pending.id,winner:'white'})).status,400);
 assert.equal((await call('finish',{id:'other'})).status,409);
 assert.equal((await call('finish',{id:first.pending.id},other)).status,409);
 assert.deepEqual((await call('next')).body,first);
 const one=(await call('finish',{id:first.pending.id})).body;
 assert.equal(one.current,1);assert.equal(one.best,1);assert.deepEqual(one.bestTeam,fixed);
 assert.deepEqual((await call('finish',{id:first.pending.id})).body,one);
 const second=(await call('next')).body;assert.equal(second.pending.seed,wins[1]);assert.deepEqual(second.team,fixed);
 assert.notDeepEqual(simulate([],fixed,{seed:first.pending.seed}).configs.black,simulate([],fixed,{seed:second.pending.seed}).configs.black);
 const two=(await call('finish',{id:second.pending.id})).body;assert.equal(two.current,2);assert.equal(two.best,2);
 const third=(await call('next')).body;assert.equal(third.pending.seed,losses[0]);const ended=(await call('finish',{id:third.pending.id})).body;
 assert.equal(ended.current,0);assert.equal(ended.team,null);assert.equal(ended.best,2);assert.deepEqual(ended.bestTeam,fixed);
 assert.equal((await call('next')).status,409);
 assert.equal(first.lastOpponent,undefined);assert.equal(third.pending.lossReview,undefined);
 const exact=simulate([],fixed,{seed:third.pending.seed});
 assert.deepEqual(ended.lastOpponent,{rulesVersion:1,streak:2,black:exact.configs.black,white:exact.configs.white});
 assert.deepEqual((await call('read')).body.lastOpponent,ended.lastOpponent);
 assert.equal((await call('read',{},other)).body.lastOpponent,undefined);
 assert.deepEqual((await call('finish',{id:third.pending.id})).body,ended);
 assert.deepEqual((await call('ranking',{},null)).body,{top:[{rank:1,name:player.name,icon:'king',streak:2}]});
 assert.equal(map.get(STREAK_RANK_KEY).p.best,2);
});
test('editing requires ending active run, preserves the best team and never settles abandoned rounds',async()=>{
 const {call,fixed,tx,map}=fixture();
 const start=(await call('start',{team:fixed})).body;await call('finish',{id:start.pending.id});const next=(await call('next')).body;
 const end=(await call('end')).body;assert.equal(end.current,0);assert.equal(end.team,null);assert.equal(end.pending,null);assert.equal(end.best,1);assert.deepEqual(end.bestTeam,fixed);
 assert.equal((await call('finish',{id:next.pending.id})).status,409);
 await deleteStreak(tx,player.id);assert.equal(map.has(streakKey(player.id)),false);assert.deepEqual((await call('ranking',{},null)).body,{top:[]});
});

test('checkpoint preserves pending seed and outcome, cannot rewind, cannot cross account or match',async()=>{
 const {call,fixed,map}=fixture();const first=(await call('start',{team:fixed})).body,id=first.pending.id,seed=first.pending.seed;
 const cp={id,cursor:17,reduced:true,version:2};
 assert.equal((await call('checkpoint',cp,other)).status,409);
 assert.equal((await call('checkpoint',{...cp,id:'wrong'})).status,409);
 assert.equal((await call('checkpoint',{...cp,cursor:-1})).status,400);
 assert.equal((await call('checkpoint',{...cp,cursor:1000001})).status,400);
 const saved=(await call('checkpoint',cp)).body;
 assert.deepEqual(saved.pending,{id,seed,checkpoint:{cursor:17,reduced:true,version:2}});
 assert.equal(saved.current,0);assert.equal(saved.best,0);
 assert.deepEqual((await call('checkpoint',{...cp,cursor:4})).body,saved);
 assert.equal((await call('checkpoint',{...cp,reduced:false})).status,409);
 assert.deepEqual((await call('read')).body,saved);
 assert.deepEqual((await call('next')).body,saved);
 const one=(await call('finish',{id})).body;assert.equal(one.current,1);assert.equal(one.pending,null);assert.deepEqual((await call('finish',{id})).body,one);
 const next=(await call('next')).body;assert.equal(next.pending.checkpoint,undefined);
 assert.equal((await call('checkpoint',cp)).status,409);
 assert.equal(map.get(streakKey(player.id)).pending.id,next.pending.id);
});

test('streak CHIP reward is paid only at end, once, with monthly ranking credit',async()=>{
 const {streakReward}=await import('./streak-service.mjs');
 for(const [n,amount] of [[0,0],[4,0],[5,5],[9,5],[10,10],[25,25],[100,100]])assert.equal(streakReward(n),amount);
 const p={id:'p',name:'報酬検証',chips:12},q={id:'q',chips:0},players=[p,q],map=new Map();
 const tx={get:async k=>structuredClone(map.get(k)),put:async(k,v)=>map.set(k,structuredClone(v))};
 const team=completeTeam([],seededRandom(987)),now=Date.UTC(2026,11,11);
 let n=0;const call=(mode,extra={},actor=p)=>streakRequest(tx,players,actor,{action:'fumblez-streak',mode,...extra},now,{playerKey:'players',rulesVersion:2,random:()=>42,id:()=>String(++n)});
 const fixture=(current,winner='black')=>map.set(streakKey(p.id),{best:current,bestTeam:team,current,team,pending:{id:'pending-'+(++n),seed:42,winner},last:null});
 fixture(4,'white');const pending=map.get(streakKey(p.id)).pending.id;
 const five=(await call('finish',{id:pending})).body;assert.equal(five.current,5);assert.equal(p.chips,12);assert.equal(five.reward,undefined);
 fixture(9);const id=map.get(streakKey(p.id)).pending.id;
 const loss=(await call('finish',{id})).body;assert.deepEqual(loss.reward,{streak:9,chips:5,reason:'loss'});assert.equal(p.chips,17);assert.equal(p.monthlyChip.earned,5);
 assert.deepEqual((await call('finish',{id})).body,loss);assert.deepEqual((await call('end')).body,loss);assert.equal(p.chips,17);
 fixture(25,'white');const pending2=map.get(streakKey(p.id)).pending.id;
 const end=(await call('end')).body;assert.deepEqual(end.reward,{streak:25,chips:25,reason:'end'});assert.equal(end.best,25);assert.equal(p.chips,42);assert.equal(p.monthlyChip.earned,30);
 assert.deepEqual((await call('end')).body,end);assert.equal((await call('finish',{id:pending2})).status,409);assert.equal(p.chips,42);
 assert.equal((await call('start',{team})).body.reward,undefined);assert.equal(p.chips,42);assert.equal(q.chips,0);
 fixture(4);assert.deepEqual((await call('end')).body.reward,{streak:4,chips:0,reason:'end'});assert.equal(p.chips,42);
});

test('version 6 CPU upgrades reproduce on resume and version 5 streaks remain frozen',async()=>{
 const map=new Map(),tx={get:async k=>structuredClone(map.get(k)),put:async(k,v)=>map.set(k,structuredClone(v))};
 let n=0;const call=(mode,extra={},version=6,client=6)=>streakRequest(tx,players,player,{action:'fumblez-streak',mode,clientRulesVersion:client,...extra},1000,{rulesVersion:version,requireClientVersion:true,random:()=>42,id:()=>String(++n)});
 const team=Array.from({length:4},()=>({}));
 assert.equal((await call('start',{team},6,5)).body.error,'upgrade_required');
 const first=(await call('start',{team})).body;assert.equal(first.rulesVersion,6);assert.equal(first.pending.rulesVersion,6);
 const replay=p=>simulate([],first.team,{seed:p.seed,rulesVersion:p.rulesVersion,whiteAllowCustomization:true,whiteAllowPatches:true,blackAutoCustomize:p.rulesVersion>=6,blackAllowedPilots:p.cpuAllowedPilots});
 const result=replay(first.pending);assert.ok(result.configs.black.every(x=>x.customization&&x.patch));
 assert.equal(map.get(streakKey(player.id)).pending.winner,result.winner);
 const next=(await call('next')).body;assert.deepEqual(next.pending,first.pending);assert.deepEqual(replay(next.pending),result);
 await call('end');
 const old=(await call('start',{team},5,5)).body;assert.equal(old.rulesVersion,5);
 const resumed=(await call('next',{},6,6)).body;assert.equal(resumed.pending.rulesVersion,5);assert.deepEqual(resumed.pending,old.pending);
 const legacy=simulate([],resumed.team,{seed:resumed.pending.seed,rulesVersion:5,whiteAllowCustomization:true,whiteAllowPatches:true,blackAllowedPilots:resumed.pending.cpuAllowedPilots});
 assert.ok(legacy.configs.black.every(x=>!x.patch&&!x.customization));
 assert.equal(map.get(streakKey(player.id)).pending.winner,legacy.winner);
});

test('v7 upgrade preserves v6 pending fights and authoritatively computes new v7 fights',async()=>{
 const map=new Map(),tx={get:async k=>structuredClone(map.get(k)),put:async(k,v)=>map.set(k,structuredClone(v))};
 let n=0;const call=(mode,extra={},version=7,client=7)=>streakRequest(tx,players,player,{action:'fumblez-streak',mode,clientRulesVersion:client,...extra},1000,{rulesVersion:version,requireClientVersion:true,random:()=>42,id:()=>String(++n)});
 const team=Array.from({length:4},()=>({}));
 const old=(await call('start',{team},6,6)).body;
 assert.deepEqual((await call('next',{},7,6)).body.pending,old.pending); // a v6 client can still resume its frozen v6 run
 const resumed=(await call('next')).body;assert.equal(resumed.pending.rulesVersion,6);assert.deepEqual(resumed.pending,old.pending);
 await call('end');
 assert.equal((await call('start',{team},7,6)).body.error,'upgrade_required');
 const fresh=(await call('start',{team})).body;assert.equal(fresh.rulesVersion,7);assert.equal(fresh.pending.rulesVersion,7);
 const p=fresh.pending,m=simulate([],fresh.team,{seed:p.seed,rulesVersion:7,whiteAllowCustomization:true,whiteAllowPatches:true,blackAutoCustomize:true,blackAllowedPilots:p.cpuAllowedPilots});
 assert.equal(map.get(streakKey(player.id)).pending.winner,m.winner);assert.deepEqual((await call('next')).body.pending,p);
});

test('v8 new streaks use beneficial BOOSTER while existing v7 runs preserve their exact pending fight',async()=>{
 const map=new Map(),tx={get:async k=>structuredClone(map.get(k)),put:async(k,v)=>map.set(k,structuredClone(v))};
 let n=0;const call=(mode,extra={},version=8,client=8)=>streakRequest(tx,players,player,{action:'fumblez-streak',mode,clientRulesVersion:client,...extra},1000,{rulesVersion:version,requireClientVersion:true,random:()=>42,id:()=>String(++n)});
 const team=Array.from({length:4},()=>({}));
 const old=(await call('start',{team},7,7)).body;const result=structuredClone(map.get(streakKey(player.id)).pending);
 assert.equal(old.rulesVersion,7);assert.deepEqual((await call('next')).body.pending,old.pending);assert.deepEqual(map.get(streakKey(player.id)).pending,result);
 await call('end');assert.equal((await call('start',{team},8,7)).body.error,'upgrade_required');
 const fresh=(await call('start',{team})).body;assert.equal(fresh.rulesVersion,8);const p=fresh.pending;
 const m=simulate([],fresh.team,{seed:p.seed,rulesVersion:8,whiteAllowCustomization:true,whiteAllowPatches:true,blackAutoCustomize:true,blackAllowedPilots:p.cpuAllowedPilots});
 assert.equal(map.get(streakKey(player.id)).pending.winner,m.winner);assert.deepEqual((await call('next')).body.pending,p);
});

test('v9 new streaks use cumulative BARRIER while existing v8 runs preserve their exact pending fight',async()=>{
 const map=new Map(),tx={get:async k=>structuredClone(map.get(k)),put:async(k,v)=>map.set(k,structuredClone(v))};
 let n=0;const call=(mode,extra={},version=9,client=9)=>streakRequest(tx,players,player,{action:'fumblez-streak',mode,clientRulesVersion:client,...extra},1000,{rulesVersion:version,requireClientVersion:true,random:()=>42,id:()=>String(++n)});
 const team=Array.from({length:4},()=>({}));
 const old=(await call('start',{team},8,8)).body;const result=structuredClone(map.get(streakKey(player.id)).pending);
 assert.equal(old.rulesVersion,8);assert.deepEqual((await call('next')).body.pending,old.pending);assert.deepEqual(map.get(streakKey(player.id)).pending,result);
 await call('end');assert.equal((await call('start',{team},9,8)).body.error,'upgrade_required');
 const fresh=(await call('start',{team})).body;assert.equal(fresh.rulesVersion,9);const p=fresh.pending;
 const m=simulate([],fresh.team,{seed:p.seed,rulesVersion:9,whiteAllowCustomization:true,whiteAllowPatches:true,blackAutoCustomize:true,blackAllowedPilots:p.cpuAllowedPilots});
 assert.equal(map.get(streakKey(player.id)).pending.winner,m.winner);assert.deepEqual((await call('next')).body.pending,p);
});


test('v16 client resumes v15 streak without changing seed, outcome, or original rules',async()=>{
 const map=new Map(),tx={get:async k=>structuredClone(map.get(k)),put:async(k,v)=>map.set(k,structuredClone(v))};let n=0;
 const call=(mode,extra={},version=16,client=16)=>streakRequest(tx,players,player,{action:'fumblez-streak',mode,clientRulesVersion:client,...extra},1000,{rulesVersion:version,requireClientVersion:true,random:()=>42,id:()=>String(++n)});
 const team=Array.from({length:4},()=>({}));const old=(await call('start',{team},15,15)).body;assert.equal(old.rulesVersion,15);const stored=structuredClone(map.get(streakKey(player.id)));const resumed=(await call('next')).body;assert.deepEqual(resumed,old);assert.deepEqual(map.get(streakKey(player.id)),stored);
 await call('end');assert.equal((await call('start',{team},16,15)).body.error,'upgrade_required');const fresh=(await call('start',{team})).body;assert.equal(fresh.rulesVersion,16);assert.equal(fresh.pending.rulesVersion,16);assert.deepEqual((await call('next')).body,fresh);
});


test('modern last CPU snapshot retains full upgraded configuration and permits fresh-seed exact practice',async()=>{
 const team=completeTeam([],seededRandom(541),{rulesVersion:23,allowCustomization:true,allowPatches:true});
 let chosen;for(let seed=1;seed<=100;seed++){const match=simulate([],team,{seed,rulesVersion:23,blackAutoCustomize:true,whiteAllowCustomization:true,whiteAllowPatches:true});if(match.winner==='black'){chosen={seed,match};break;}}
 assert.ok(chosen);
 const map=new Map(),tx={get:async k=>structuredClone(map.get(k)),put:async(k,v)=>map.set(k,structuredClone(v))};
 map.set(streakKey(player.id),{best:23,bestTeam:team,current:23,team,rulesVersion:23,pending:{id:'old',seed:chosen.seed,winner:'black',rulesVersion:23},last:null});
 const call=(mode,extra={})=>streakRequest(tx,players,player,{action:'fumblez-streak',mode,clientRulesVersion:23,...extra},1,{rulesVersion:23,random:()=>42,id:()=> 'new'});
 const settled=(await call('finish',{id:'old'})).body,review=settled.lastOpponent;
 assert.equal(review.rulesVersion,23);assert.equal(review.streak,23);assert.deepEqual(review.black,chosen.match.configs.black);assert.deepEqual(review.white,chosen.match.configs.white);
 const rematch=simulate(review.black,review.white,{seed:444,rulesVersion:23,blackAllowCustomization:true,whiteAllowCustomization:true,blackAllowPatches:true,whiteAllowPatches:true});
 assert.deepEqual(rematch.configs.black,review.black);assert.deepEqual(rematch.configs.white,review.white);
 assert.deepEqual((await call('read')).body,settled);
 assert.deepEqual((await call('start',{team})).body.lastOpponent,review);
 assert.deepEqual((await call('end')).body.lastOpponent,review);
});
