import test from 'node:test';import assert from 'node:assert/strict';
import {newPrediction,placePrediction,settlePrediction,predictionReceipt} from './prediction.mjs';
import {expectWallet} from '../arena-expect.mjs';
const now=1000,player=(id,chips=100,expect=0)=>({id,chips,expect});
test('two to six public seats are stable; own match predictions are allowed; no private account ids in receipts',()=>{
 for(let n=2;n<=6;n++){
  const ring=Array.from({length:n},(_,i)=>'private-'+i),l=newPrediction('broadcast',ring.reverse());
  assert.equal(l.seats['seat-1'],'private-0');
  const a=player('private-0'),r=placePrediction(l,a,{seat:'seat-1',amount:20},now,{active:true});
  assert.equal(r.ok,true);assert.equal(r.player.chips,80);assert.equal(expectWallet(r.player,now).chipAllowance,30);
  assert.equal(placePrediction(r.ledger,r.player,{seat:'seat-2',amount:1},now,{active:true}).error,'already_predicted');
  assert.doesNotMatch(JSON.stringify(predictionReceipt(r.ledger,r.player,now)),/private-/);
 }
});
test('no private target ids, arbitrary result, closed match, invalid amount or daily limit',()=>{
 const l=newPrediction('broadcast',['a','b']),p={...player('viewer'),expectChipDay:{day:0,used:40}};
 for(const input of [{seat:['seat-1'],amount:1},{seat:{toString:'seat-1'},amount:1},{seat:null,amount:1},{seat:'a',amount:1},{seat:'seat-3',amount:1},{seat:'seat-1',amount:0},{seat:'seat-1',amount:-1},{seat:'seat-1',amount:1.5},{seat:'seat-1',amount:1,winner:'a'}])assert.equal(placePrediction(l,p,input,now,{active:true}).ok,false);
 assert.equal(placePrediction(l,p,{seat:'seat-1',amount:11},now,{active:true}).error,'chip_daily_limit');
 assert.equal(placePrediction(l,p,{seat:'seat-1',amount:1},now).error,'closed');
 assert.equal(settlePrediction(l,[p],{winner:'viewer',finishedAt:now}).error,'invalid_result');
 assert.equal(p.chips,100);
});
test('correct prediction returns CHIP and same EXPECT, wrong loses stake; settlement once',()=>{
 let l=newPrediction('broadcast',['a','b','c']),players=[player('a'),player('viewer'),player('c')];
 for(const [i,seat] of [[0,'seat-1'],[1,'seat-2']]){const r=placePrediction(l,players[i],{seat,amount:20},now,{active:true});l=r.ledger;players[i]=r.player;}
 const r=settlePrediction(l,players,{winner:'a',finishedAt:now+100});assert.equal(r.ok,true);
 assert.deepEqual(r.players.map(p=>[p.chips,p.expect]),[[100,20],[80,0],[100,0]]);
 assert.deepEqual(predictionReceipt(r.ledger,r.players[0],now+100).credit,{chip:20,expect:20});
 assert.equal(predictionReceipt(r.ledger,r.players[1],now+100).outcome,'INCORRECT');
 const retry=settlePrediction(r.ledger,r.players,{winner:'a',finishedAt:now+100});assert.equal(retry.alreadySettled,true);assert.deepEqual(retry.players,r.players);
 assert.equal(players[0].chips,80);assert.equal(players[0].expect,0);
});
test('cancellation refunds, missing accounts or overflow never silently lose a stake',()=>{
 const l=newPrediction('broadcast',['a','b']),p=player('viewer'),r=placePrediction(l,p,{seat:'seat-1',amount:50},now,{active:true});
 const cancelled=settlePrediction(r.ledger,[r.player],{winner:null,cancelled:true,finishedAt:now+1});assert.equal(cancelled.players[0].chips,100);assert.equal(cancelled.players[0].expect,0);
 assert.equal(settlePrediction(r.ledger,[],{winner:'a',finishedAt:now+1}).error,'missing_account');
 assert.equal(settlePrediction(r.ledger,[{...r.player,expect:Number.MAX_SAFE_INTEGER}],{winner:'a',finishedAt:now+1}).error,'balance_limit');
 assert.equal(r.ledger.settled,null);
});
