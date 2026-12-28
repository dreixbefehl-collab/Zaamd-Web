import {sessionPlayer,chipFields,expectBalance} from './player-account.mjs';
import {analyticsOwnerId} from './rear-line-analytics.mjs';
import {newYearActive,newYearYear,newYearPreviewActive,PREVIEW_KEY,newYearGift,drawOmikuji,openOmamori,privateOmikujiHistory,retainCompleted2027Preview} from './new-year-rewards.mjs';
const KEY='players-v2';
const ok=body=>({status:200,body}),fail=(status,error)=>({status,body:{error}});
const modes=['status','gift','draw','open','history'];
const publicReceipt=r=>r?{giftAt:r.giftAt??null,draw:r.draw??null,reward:r.reward??null}:null;
// The session is authenticated against current stored accounts in the same transaction as all changes.
export async function newYearRequest(storage,input,now,session,rng=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296){
 if(!input||typeof input!=='object'||Object.keys(input).length!==1||!modes.includes(input.mode))return fail(400,'invalid_input');
 return storage.transaction(async tx=>{
  const players=await tx.get(KEY)??[];let p=sessionPlayer(players,session,now,false);
  if(session&&!p)return fail(401,'invalid_credential');
  // Only the authenticated pinned owner accepted the existing 2027 result.
  const owner=!!p&&(newYearPreviewActive(now)||!!p.newYearEvents?.[PREVIEW_KEY])&&p.id===await analyticsOwnerId(tx,players);
  if(owner){const kept=retainCompleted2027Preview(p,now);if(kept!==p){players[players.indexOf(p)]=kept;await tx.put(KEY,players);p=kept;}}
  const preview=owner&&newYearPreviewActive(now),active=newYearActive(now),year=preview?PREVIEW_KEY:active?newYearYear(now):null;
  if(input.mode==='history'){
   if(!p)return fail(401,'invalid_credential');
   const history=privateOmikujiHistory(p,now).map(entry=>preview&&entry.year==='2027'&&p.newYearEvents?.['2027']?.retainedFromPreview?{...entry,preview:true}:entry);
   if(preview&&p.newYearEvents?.[PREVIEW_KEY]?.draw&&!p.newYearEvents[PREVIEW_KEY].promotedAt)history.unshift({year:'2027',preview:true,draw:p.newYearEvents[PREVIEW_KEY].draw,reward:p.newYearEvents[PREVIEW_KEY].reward??null});
   return ok({history});
  }
  if(!year)return fail(404,'not_found');
  const view=player=>({preview,member:!!player,name:player?.name??'名無しの騎士',receipt:publicReceipt(player?.newYearEvents?.[year]),chips:player?chipFields(player).chips:0,expect:player?expectBalance(player):0,icon:player?.icon??'guest'});
  if(input.mode==='status')return ok(view(p));
  if(!p)return fail(401,'invalid_credential');
  const opts={preview},result=input.mode==='gift'?newYearGift(p,now,opts):input.mode==='draw'?drawOmikuji(p,now,rng,opts):openOmamori(p,now,year,rng,opts);
  if(!result.ok)return fail(409,result.error);
  const saved=owner?retainCompleted2027Preview(result.player,now):result.player;
  if(saved!==p){players[players.indexOf(p)]=saved;await tx.put(KEY,players);}
  return ok(view(saved));
 });
}
