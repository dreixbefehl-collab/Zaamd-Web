// Authenticated, feature-gated API dispatcher. All mutations happen inside
// the existing account DO transaction. Never accept actor, seed or reward from a client.
import {cpuRequest} from './cpu-service.mjs';
import {pvpRequest} from './pvp-service.mjs';
import {spectatorRequest} from './spectator-service.mjs';
import {battleRoyalShop,allowedBattleRoyalPilots} from './wallet.mjs';
import {cards} from './cards-data.mjs';
import {profileFields} from '../player-account.mjs';
import {retryPendingPredictions,predictionReadRequest,predictionStakeRequest} from './prediction.mjs';
export async function battleRoyalRequest(tx,playerKey,players,actor,input,now,{random=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296,newId=()=>crypto.randomUUID(),broadcastEnabled=false,predictionAdmission=null,christmasEvent=false}={}){
 let account=actor&&players.find(p=>p.id===actor.id);
 if(!account)return {status:403,body:{error:'forbidden'}};
 // Resolve ownership from the transaction's account, not a stale caller snapshot.
 actor=account;
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).sort().join(',')!=='action,input'||!['cpu','pvp','shop','spectate','prediction'].includes(input.action)||!input.input||typeof input.input!=='object'||Array.isArray(input.input))return {status:400,body:{error:'invalid_input'}};
 // Retry only on authenticated, structurally valid requests. Refresh the
 // account array if credits changed, so a later shop save cannot erase them.
 if(await retryPendingPredictions(tx,playerKey,now)){
  players=await tx.get(playerKey)??[];account=players.find(p=>p.id===actor.id);
  if(!account)return {status:403,body:{error:'forbidden'}};
  actor=account;
 }
 if(input.action==='prediction')return input.input.mode==='stake'?predictionStakeRequest(tx,playerKey,actor,input.input,now,predictionAdmission):predictionReadRequest(tx,actor,input.input,now,predictionAdmission);
 if(input.action==='spectate')return spectatorRequest(tx,players,actor,input.input,now);
 const allowedPilots=allowedBattleRoyalPilots(actor,cards);
 if(input.action==='shop')return battleRoyalShop(tx,playerKey,players,actor,input.input);
 const opts={cards,allowedPilots,playerKey,random,newId,broadcastEnabled,christmasEvent};
 const response=await (input.action==='cpu'?cpuRequest(tx,actor,input.input,now,opts):pvpRequest(tx,actor,input.input,now,opts));
 if(response.status!==200)return response;
 const ring=response.body.match?.ring??[];
 const profiles=Object.fromEntries(ring.map((id,i)=>{
  const p=players.find(x=>x.id===id);
  return [id,p?{name:p.name,icon:profileFields(p).icon,comment:profileFields(p).comment}:{name:'CPU '+(i+1),icon:'guest',comment:''}];
 }));
 return {status:200,body:{...response.body,self:actor.id,serverNow:now,...(ring.length?{profiles}:{})}};
}
