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
