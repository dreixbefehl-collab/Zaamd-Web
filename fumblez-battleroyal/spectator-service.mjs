// Read-only official broadcast projection and authenticated NICE admission.
// A server-owned reservation is required. Match IDs are not spectator credentials.
// This module never joins/leaves a match, advances it, or modifies any wallet.
import {matchKey} from './pvp-service.mjs';
import {publicMatch} from './versioned-play.mjs';
import {addNice,socialInfo} from './social-notices.mjs';
import {profileFields} from '../player-account.mjs';
import {predictionOpeningBoard,hasViewedPredictionBoard} from './prediction.mjs';
export const BR_BROADCAST_KEY='br:v1:broadcast';
const bad=(status,error)=>({status,body:{error}});
const validId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(id)&&!['constructor','prototype','__proto__'].includes(id);
// IDs stay stable for the whole broadcast, even after seating changes.
// Remap all references in the public board/events, never expose server account IDs.
function spectatorBoard(m){
 const p=publicMatch(m.state,null),ids=new Map([...p.ring].sort().map((id,i)=>[id,'seat-'+(i+1)]));
 const id=x=>ids.get(x)??x;
 const board=b=>({...b,ring:b.ring.map(id),...(b.survivalRules?{eliminated:(b.eliminated??[]).map(id)}:{}),players:Object.fromEntries(b.ring.map(k=>[id(k),{...b.players[k],id:id(k)}])),scores:Object.fromEntries(b.ring.map(k=>[id(k),b.scores[k]])),turn:id(b.turn),winner:id(b.winner),...(Object.hasOwn(b,'target')?{target:id(b.target)}:{})});
 const refs=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,['id','turn','target','winner','killer','victim','credit','defender','attacker','owner','source','player','user','other'].includes(k)?id(v):['ids','order'].includes(k)&&Array.isArray(v)?v.map(id):k==='changes'&&Array.isArray(v)?v.map(change=>({...change,id:id(change.id)})):v]));
 const w=p.window;
 const match={...board(p),events:p.events.map(refs),window:w?{...w,target:id(w.target),...(w.before?{before:board(w.before)}:{}),...(w.transformation?{transformation:refs(w.transformation)}:{}),...(w.showcase&&w.kind!=='social-notice'?{showcase:refs(w.showcase)}:{})}:null};
 return {match,ids};
}
export async function spectatorRequest(tx,players,actor,input,now){
 const mode=input?.mode;
 if(!['read','nice'].includes(mode)||Object.keys(input).sort().join(',')!=='id,mode'||!validId(input.id))return bad(400,'invalid_input');
 const slot=await tx.get(BR_BROADCAST_KEY);
 if(!slot||slot.id!==input.id||!validId(slot.matchId))return bad(404,'broadcast_unavailable');
 const m=await tx.get(matchKey(slot.matchId));
 if(!m||m.broadcastId!==slot.id)return bad(404,'broadcast_unavailable');
 const active=!!m.state.window&&!m.state.battle.winner&&m.finishedAt===null;
 let accepted=false,dirty=false;
 if(mode==='nice'){
  if(!active)return bad(409,'broadcast_finished');
  const result=addNice(m.state.social,actor.id,{name:actor.name},now);
  if(result){m.state.social=result.state;dirty=true;accepted=true;}
 }
 // Lock the account before returning any live board, even via a direct API call.
 if(active&&!hasViewedPredictionBoard(m,actor.id)){m.predictionViewed={...m.predictionViewed,[actor.id]:true};dirty=true;}
 if(dirty)await tx.put(matchKey(m.id),m);
 const {match,ids}=spectatorBoard(m);
 const profiles=Object.fromEntries([...ids].map(([key,alias])=>{const p=players.find(p=>p.id===key);return [alias,p?{name:p.name,icon:profileFields(p).icon,comment:profileFields(p).comment}:{name:'PLAYER',icon:'guest',comment:''}];}));
 const predictionBoard=predictionOpeningBoard(m);
 const info=socialInfo(m.state.social,actor.id,now);
 return {status:200,body:{kind:'spectate',id:slot.id,match,profiles,predictionBoard,self:null,serverNow:now,finished:m.finishedAt!==null,niceRemaining:active?info.remaining:0,cooldownMs:active?info.cooldownMs:0,nicePending:active&&info.pending,...(mode==='nice'?{accepted}:{})}};
}
