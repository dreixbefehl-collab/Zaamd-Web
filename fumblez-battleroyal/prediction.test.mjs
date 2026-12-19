import test from 'node:test';import assert from 'node:assert/strict';
import {newPrediction,placePrediction,settlePrediction,predictionReceipt,predictionKey,commitPredictionStake,settleMatchPrediction,retryPendingPredictions,PREDICTION_PENDING_KEY,markDeletedPredictionAccount} from './prediction.mjs';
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

import {ARENA_SLOT_KEY} from '../arena-broadcast.mjs';
function transactionFixture(){
 const m={id:'match',broadcastId:'broadcast',finishedAt:null,state:{window:{id:1},battle:{ring:['a','b'],winner:null}}};
 const data=new Map([['players',[{...player('a'),name:'Alice'},{...player('b'),name:'Bob'}]],['br:v1:broadcast',{id:'broadcast',matchId:'match'}],[ARENA_SLOT_KEY,{kind:'BATTLEROYAL',id:'broadcast'}],['br:v1:match:match',m]]);
 const tx={get:async k=>structuredClone(data.get(k)),put:async(k,v)=>data.set(k,structuredClone(v)),delete:async k=>data.delete(k)};
 const stake=(id='a',input={seat:'seat-1',amount:20},admissionOpen=true)=>commitPredictionStake(tx,'players',id,'broadcast',input,now,{admissionOpen});
 return {data,tx,stake};
}
test('transaction candidate commits canonical wallet, separate ledger and notice together; retry cannot debit twice',async()=>{
 const {data,stake}=transactionFixture();
 assert.equal((await stake('a',{seat:'seat-1',amount:20},false)).error,'closed');
 assert.equal(data.has(predictionKey('broadcast')),false);
 assert.equal((await stake()).ok,true);
 assert.equal(data.get('players')[0].chips,80);
 assert.equal(data.get('br:v1:match:match').state.social.pending[0].targetName,'Alice');
 assert.equal((await stake()).error,'already_predicted');
 assert.equal(data.get('players')[0].chips,80);
 assert.equal(data.get('br:v1:match:match').state.social.pending.length,1);
});
test('settlement uses stored finish, survives slot replacement, credits exactly once',async()=>{
 const {data,tx,stake}=transactionFixture();
 await stake();
 assert.equal((await settleMatchPrediction(tx,'players','match')).error,'invalid_result');
 const m=data.get('br:v1:match:match');m.state.window=null;m.state.battle.winner='a';m.finishedAt=now+100;
 data.set(ARENA_SLOT_KEY,{kind:'BATTLEROYAL',id:'different'});
 assert.equal((await stake('b')).error,'closed');
 assert.equal((await settleMatchPrediction(tx,'players','match')).ok,true);
 assert.deepEqual(data.get('players').map(p=>[p.chips,p.expect]),[[100,20],[100,0]]);
 assert.equal((await settleMatchPrediction(tx,'players','match')).alreadySettled,true);
 assert.deepEqual(data.get('players').map(p=>[p.chips,p.expect]),[[100,20],[100,0]]);
});

test('failed payout is indexed and can recover after match removal without duplicate credit',async()=>{
 const {data,tx,stake}=transactionFixture();await stake();
 const saved=data.get('players');data.set('players',saved.filter(p=>p.id!=='a'));
 const m=data.get('br:v1:match:match');m.state.window=null;m.state.battle.winner='a';m.finishedAt=now+100;
 assert.equal((await settleMatchPrediction(tx,'players','match')).finishRecorded,true);
 assert.equal((await settleMatchPrediction(tx,'players','match')).finishRecorded,true);
 assert.deepEqual(data.get(PREDICTION_PENDING_KEY),['broadcast']);
 assert.equal(predictionReceipt(data.get(predictionKey('broadcast')),saved[0],now+100).outcome,'PENDING');
 data.delete('br:v1:match:match');data.set('players',saved);
 assert.equal(await retryPendingPredictions(tx,'players',now+200),1);
 assert.equal(data.get('players')[0].chips,100);assert.equal(data.get('players')[0].expect,20);
 assert.deepEqual(data.get(PREDICTION_PENDING_KEY),[]);
 assert.equal(await retryPendingPredictions(tx,'players',now+60200),0);
 assert.equal(data.get('players')[0].expect,20);
});
test('retry is throttled and rotates unresolved records instead of starving later liabilities',async()=>{
 const {data,tx}=transactionFixture();const ids=['x','y','z'];
 for(const id of ids){
  const r=placePrediction(newPrediction(id,['a','b']),player(id),{seat:'seat-1',amount:1},now,{active:true});
  data.set(predictionKey(id),{...r.ledger,finish:{winner:'a',finishedAt:now+1},pendingReason:'missing_account'});
 }
 data.set(PREDICTION_PENDING_KEY,ids);data.set('players',[{...player('z',99),name:'Z'}]);
 assert.equal(await retryPendingPredictions(tx,'players',now+2),0);
 assert.deepEqual(data.get(PREDICTION_PENDING_KEY),['z','x','y']);
 assert.equal(await retryPendingPredictions(tx,'players',now+3),0);
 assert.equal(await retryPendingPredictions(tx,'players',now+60002),1);
 assert.equal(data.get('players')[0].chips,100);assert.equal(data.get('players')[0].expect,1);
 assert.deepEqual(data.get(PREDICTION_PENDING_KEY),['y','x']);
});

test('confirmed deletion marks only affected unsettled active or pending stakes',async()=>{
 const {data,tx,stake}=transactionFixture();await stake('a');await stake('b');
 const active=data.get(predictionKey('broadcast'));
 const old={...active,id:'old',finish:{winner:'a',finishedAt:now+1},pendingReason:'missing_account'};
 data.set(predictionKey('old'),old);data.set(PREDICTION_PENDING_KEY,['old']);
 await markDeletedPredictionAccount(tx,'a');await markDeletedPredictionAccount(tx,'a');await markDeletedPredictionAccount(tx,'unknown');
 for(const id of ['broadcast','old'])assert.deepEqual(data.get(predictionKey(id)).deletedAccounts,['a']);
 data.set('players',data.get('players').filter(p=>p.id!=='a'));
 assert.equal(await retryPendingPredictions(tx,'players',now+2),1);
 assert.equal(data.get('players')[0].chips,100);assert.equal(data.get('players')[0].expect,20);
 assert.equal(data.get(predictionKey('old')).settled.credits.a,undefined);
});
