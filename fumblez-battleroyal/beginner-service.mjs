import {cards} from './cards-data.mjs';
import {beginnerClearKey, beginnerGilKey, cpuRequest} from './cpu-service.mjs';
import {availableCards, openingDeck} from './progress-cards.mjs';

const ok=body=>({status:200,body});
const bad={status:400,body:{error:'invalid_input'}};
const starter={machine:'士',pilot:'arts',counts:[3,3,3],formCounts:[3,3,3],defenseCount:5};

export async function beginnerRequest(tx, actor, action, input, now, newId){
 if(!input||typeof input!=='object'||Array.isArray(input))return bad;
 const clear=await tx.get(beginnerClearKey(actor.id))??0;
 const access=availableCards(clear,[],await tx.get(beginnerGilKey(actor.id)));
 if(action==='shop'){
  if(Object.keys(input).length!==1)return bad;
  if(input.mode==='read')return ok({self:actor.id,chips:0,owned:[],access,godEyesEnabled:true});
  if(input.mode==='deck-read')return ok({deck:openingDeck()});
  return bad;
 }
 if(action!=='cpu')return bad;
 const request=input.mode==='start'&&clear===0?{...input,draft:{...starter,deck:openingDeck()}}:input;
 const response=await cpuRequest(tx,actor,request,now,{
  cards,allowedPilots:access.pilots,playerKey:'players-v2',newId,
  threePlayerEnabled:true,challengeEnabled:true,beginner:true,godEyesEnabled:true,
 });
 if(response.status!==200)return response;
 const {match}=response.body;
 const names=(match?.ring??[]).filter(id=>id!==actor.id).sort((a,b)=>
  (match.players[b].spBase??match.players[b].sp)-(match.players[a].spBase??match.players[a].sp)||a.localeCompare(b));
 const profiles=Object.fromEntries(names.map((id,i)=>[id,{name:'CPU'+(i+1),icon:'guest'}]));
 profiles[actor.id]={name:actor.name,icon:'guest'};
 return ok({...response.body,self:actor.id,profiles,serverNow:now});
}
