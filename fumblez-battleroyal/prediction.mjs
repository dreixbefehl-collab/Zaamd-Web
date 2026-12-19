// Pure candidate for multiplayer CHIP predictions. Existing arena CHIP allowance
// and payout are preserved. No client can provide a winner or a wallet balance.
// A future caller must commit ledger + players + notice in one transaction.
import {expectWallet,CHIP_DAILY_LIMIT} from '../arena-expect.mjs';
const fail=error=>({ok:false,error});
const valid=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(id)&&!['__proto__','prototype','constructor'].includes(id);
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const dayAt=now=>Math.floor(now/86400000);
const add=(a,b)=>{if(!integer(a)||!integer(b)||!integer(a+b))throw Error('balance_limit');return a+b;};
export function newPrediction(id,ring){
 if(!valid(id)||!Array.isArray(ring)||ring.length<2||ring.length>6||ring.some(x=>!valid(x))||new Set(ring).size!==ring.length)throw Error('invalid_prediction');
 return {id,seats:Object.fromEntries([...ring].sort().map((x,i)=>['seat-'+(i+1),x])),entries:{},settled:null};
}
// Eligibility is supplied only by the authoritative match state: an actual
// official live broadcast, not an arbitrary private battle or finished game.
// Participants may predict their own match, as explicitly requested.
export function placePrediction(ledger,player,input,now,{active=false}={}){
 if(!ledger||ledger.settled||!active||!valid(player?.id)||!integer(now))return fail('closed');
 if(Object.hasOwn(ledger.entries,player.id))return fail('already_predicted');
 if(!input||Object.keys(input).sort().join(',')!=='amount,seat'||typeof input.seat!=='string'||!Object.hasOwn(ledger.seats,input.seat)||!integer(input.amount)||input.amount===0)return fail('invalid_input');
 const {amount,seat}=input,wallet=expectWallet(player,now);
 if(amount>wallet.chips)return fail('insufficient_balance');
 if(amount>wallet.chipAllowance)return fail('chip_daily_limit');
 if(!integer(wallet.expect+amount))return fail('balance_limit');
 const nextPlayer={...player,chips:wallet.chips-amount,expectChipDay:{day:dayAt(now),used:CHIP_DAILY_LIMIT-wallet.chipAllowance+amount}};
 const stake={seat,amount,currency:'CHIP'};
 return {ok:true,ledger:{...ledger,entries:{...ledger.entries,[player.id]:stake}},player:nextPlayer,stake};
}
// Winner must come from the server's finished match. No client result accepted.
// No extra participant EXPECT award is introduced here. Deleted accounts may
// only be skipped when explicitly marked by the account removal transaction.
export function settlePrediction(ledger,players,{winner,finishedAt,cancelled=false}={}){
 if(!ledger)return fail('invalid_prediction');
 if(ledger.settled)return {ok:true,alreadySettled:true,ledger,players};
 if(!integer(finishedAt)||(!cancelled&&!Object.values(ledger.seats).includes(winner))||(cancelled&&winner!==null))return fail('invalid_result');
 const winningSeat=cancelled?null:Object.keys(ledger.seats).find(x=>ledger.seats[x]===winner);
 const next=structuredClone(players),credits={};
 try{
  for(const [id,stake] of Object.entries(ledger.entries)){
   const p=next.find(x=>x.id===id);
   if(!p){if(ledger.deletedAccounts?.includes(id))continue;return fail('missing_account');}
   const correct=stake.seat===winningSeat,chip=cancelled||correct?stake.amount:0,expect=!cancelled&&correct?stake.amount:0;
   const wallet=expectWallet(p,finishedAt);p.chips=add(wallet.chips,chip);p.expect=add(wallet.expect,expect);
   credits[id]={outcome:cancelled?'NO_CONTEST':correct?'CORRECT':'INCORRECT',chip,expect};
  }
 }catch(e){if(e.message==='balance_limit')return fail('balance_limit');throw e;}
 return {ok:true,ledger:{...ledger,settled:{winningSeat,finishedAt,credits}},players:next};
}
export function predictionReceipt(ledger,player,now){
 const stake=ledger&&valid(player?.id)&&Object.hasOwn(ledger.entries,player.id)?ledger.entries[player.id]:null;
 const credit=stake?ledger.settled?.credits[player.id]:null;
 return {accepted:!!stake,...(stake?{stake:{...stake},outcome:credit?.outcome??'ACTIVE',credit:{chip:credit?.chip??0,expect:credit?.expect??0}}:{}),wallet:expectWallet(player,now)};
}
