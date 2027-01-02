import {ownedSpecials} from './special-info.mjs';
// Authenticated, feature-gated API dispatcher. All mutations happen inside
// the existing account DO transaction. Never accept actor, seed or reward from a client.
import {availableCards, clearedStages, openingDeck} from './progress-cards.mjs';
import {cpuRequest, cpuRunKey,bossRewardRequest} from './cpu-service.mjs';
import {guideRequest} from './guide-service.mjs';
import {pvpRequest} from './pvp-service.mjs';
import {spectatorRequest} from './spectator-service.mjs';
import {battleRoyalShop,allowedBattleRoyalPilots,ownedBattleRoyalPilots} from './wallet.mjs';
import {cards} from './cards-data.mjs';
import {guestProfiles,guestBattleRoyalShop} from './guest-service.mjs';
import {profileFields,chipFields} from '../player-account.mjs';
import {goldenTime} from '../christmas-rewards.mjs';
import {recordActivity,validJourney,validProgress,recordJourneyProgress} from '../rear-line-analytics.mjs';
import {retryPendingPredictions,predictionReadRequest,predictionStakeRequest} from './prediction.mjs';
// Account-owned earned days survive match cleanup, lost responses, and device changes.
// No notice operation can mint CHIP or mark an unearned day as paid.
const fumblezGoldenDay=day=>typeof day==='string'&&/^2026-12-\d{2}$/.test(day)&&goldenTime(Date.parse(day+'T19:00:00+09:00'))?.day===day&&goldenTime(Date.parse(day+'T19:00:00+09:00'))?.game==='fumblez';
const paidDays=p=>[...new Set((Array.isArray(p?.christmasPlayDays2026)?p.christmasPlayDays2026:[]).filter(fumblezGoldenDay))].sort();
const noticeDays=p=>paidDays(p).filter(day=>Array.isArray(p?.christmasFumblezEarnedNoticeDays2026)&&p.christmasFumblezEarnedNoticeDays2026.includes(day)&&(!Array.isArray(p?.christmasFumblezNoticeDays2026)||!p.christmasFumblezNoticeDays2026.includes(day)));
const noticeView=p=>({self:p.id,goldenNotices:noticeDays(p),goldenBalance:chipFields(p).chips});
export async function battleRoyalRequest(tx,playerKey,players,actor,input,now,{random=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296,newId=()=>crypto.randomUUID(),broadcastEnabled=false,predictionAdmission=null,christmasEvent=false,speedFlowEnabled=false,threePlayerEnabled=false,challengeEnabled=false,progression=false,godEyesEnabled=false,publicSpecials=false}={}){
 let account=actor&&players.find(p=>p.id===actor.id);
 const guest=actor?.guest===true?(await guestProfiles(tx,now)).find(g=>g.id===actor.id):null;
 if(!account&&!guest)return {status:403,body:{error:'forbidden'}};
 // Resolve ownership from the transaction's account, not a stale caller snapshot.
 actor=account??guest;
 const publicSkills=publicSpecials&&threePlayerEnabled&&challengeEnabled;
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).sort().join(',')!=='action,input'||!['cpu','pvp','shop','spectate','prediction','golden','guide','view','journey','boss'].includes(input.action)||!input.input||typeof input.input!=='object'||Array.isArray(input.input))return {status:400,body:{error:'invalid_input'}};
 if(input.action==='journey'){
  const q=input.input;if(validProgress(q)){await recordJourneyProgress(tx,now,guest?'guest':'member',q,actor.id,players);return {status:200,body:{ok:true}};}
  if(Object.keys(q).length!==1||!validJourney(q.event))return {status:400,body:{error:'invalid_input'}};
  await recordActivity(tx,now,guest?'guest':'member',{journey:q.event,actorId:actor.id,players});
  return {status:200,body:{ok:true}};
 }
 if(input.action==='view'){
  const q=input.input;if(Object.keys(q).length!==1||!['fumblez','brGuide','brRules','brWatch'].includes(q.page))return {status:400,body:{error:'invalid_input'}};
  await recordActivity(tx,now,guest?'guest':'member',{page:q.page,actorId:actor.id,players});
  return {status:200,body:{ok:true}};
 }
 if(guest){
  if(input.action==='shop'&&!progression&&!godEyesEnabled)return guestBattleRoyalShop(tx,guest,input.input,now);
  if(!['cpu','pvp','guide','shop','boss'].includes(input.action))return {status:409,body:{error:'registration_required'}};
 }
 if(input.action==='golden'){
  if(!christmasEvent)return {status:404,body:{error:'not_found'}};
  const q=input.input;
  if(q.mode!=='ack'||Object.keys(q).sort().join(',')!=='day,mode'||!paidDays(actor).includes(q.day))return {status:400,body:{error:'invalid_input'}};
  if(noticeDays(actor).includes(q.day)){
   actor.christmasFumblezNoticeDays2026=[...new Set([...(Array.isArray(actor.christmasFumblezNoticeDays2026)?actor.christmasFumblezNoticeDays2026:[]).filter(fumblezGoldenDay),q.day])];
   await tx.put(playerKey,players);
  }
  return {status:200,body:{ok:true}};
 }
 // Retry only on authenticated, structurally valid requests. Refresh the
 // account array if credits changed, so a later shop save cannot erase them.
 if(!guest&&await retryPendingPredictions(tx,playerKey,now)){
  players=await tx.get(playerKey)??[];account=players.find(p=>p.id===actor.id);
  if(!account)return {status:403,body:{error:'forbidden'}};
  actor=account;
 }
 if(input.action==='guide'){if(!threePlayerEnabled)return {status:404,body:{error:'not_found'}};const result=await guideRequest(tx,playerKey,actor,input.input,now,{cards,random,newId});if(result.status===200&&input.input.mode==='start')await recordActivity(tx,now,guest?'guest':'member',{play:'guide',actorId:actor.id,players});return result;}
 if(input.action==='prediction')return input.input.mode==='stake'?predictionStakeRequest(tx,playerKey,actor,input.input,now,predictionAdmission):predictionReadRequest(tx,actor,input.input,now,predictionAdmission);
 if(input.action==='spectate')return spectatorRequest(tx,players,actor,input.input,now);
 const q=input.input;
 const enforce=progression&&threePlayerEnabled&&challengeEnabled&&(
  input.action==='shop'||input.action==='cpu'&&q.mode==='start'||input.action==='pvp'&&q.mode==='join');
 let access=null;
 if(enforce){
  const run=await tx.get(cpuRunKey(actor.id));
  access=availableCards(await clearedStages(tx,actor,run?.challenge),ownedBattleRoyalPilots(actor),actor.brGilMachines);
 }
 const allowedPilots=access?.pilots??allowedBattleRoyalPilots(actor,cards);
 if(access&&q.draft&&!access.machines.includes(q.draft.machine))return {status:400,body:{error:'invalid_draft'}};
 if(input.action==='shop'){
  if(access&&q.mode==='deck-save'&&(!Array.isArray(q.deck)||q.deck.some(id=>!allowedPilots.includes(id))))return {status:400,body:{error:'invalid_draft'}};
  const response=guest?await guestBattleRoyalShop(tx,guest,q,now):await battleRoyalShop(tx,playerKey,players,actor,q);
  if(access&&response.status===200){
   if(q.mode==='read')response.body.access=access;
   if(q.mode==='deck-read'&&(!actor.battleRoyalDeck||response.body.deck.some(id=>!allowedPilots.includes(id))))response.body.deck=openingDeck();
  }
  if(response.status===200&&q.mode==='read'&&godEyesEnabled&&!publicSkills)response.body.godEyesEnabled=true;
  if(response.status===200&&q.mode==='read'&&publicSkills){response.body.publicSpecials=true;response.body.specials=ownedSpecials(actor.brSpecials);response.body.bossPlay=actor.brBossPlay===true;}
  if(guest)return response;
  return response.status===200?{...response,body:{...response.body,self:actor.id,...(christmasEvent?noticeView(actor):{})}}:response;
 }
 const opts={cards,allowedPilots,playerKey,random,newId,broadcastEnabled,christmasEvent:christmasEvent&&(!guest||input.action==='pvp'),speedFlowEnabled:speedFlowEnabled===true,threePlayerEnabled:threePlayerEnabled===true,challengeEnabled:challengeEnabled===true,progression,godEyesEnabled,publicSpecials:publicSkills,analytics:true};
 if(input.action==='boss'&&!publicSkills)return {status:404,body:{error:'not_found'}};
 const response=await (input.action==='boss'?bossRewardRequest(tx,actor,input.input,now,opts):input.action==='cpu'?cpuRequest(tx,actor,input.input,now,opts):pvpRequest(tx,actor,input.input,now,opts));
 if(response.status!==200)return response;
 if(input.action==='cpu'&&['start','next','continue'].includes(input.input.mode)&&response.body.match)await recordActivity(tx,now,guest?'guest':'member',{play:'cpu',actorId:actor.id,players});
 const mayHaveSettled=response.body.last?.goldenReward===5||response.body.goldenReward===5||input.action==='pvp'&&input.input.mode==='ack'||input.action==='cpu'&&input.input.mode==='end';
 const currentAccount=christmasEvent&&!guest?(mayHaveSettled?(await tx.get(playerKey)??[]).find(p=>p.id===actor.id):actor):null;
 const ring=response.body.match?.ring??[],guests=ring.length?await guestProfiles(tx,now):[];
 // CPU numbers are identities, not seats. The ring may be shuffled.
 const matchPlayers=response.body.match?.players??{};
 // Rank by intrinsic machine SP, not temporary SP exhaustion or seat.
 const baseSp=id=>matchPlayers[id].spBase??cards.machines.find(m=>m.name===matchPlayers[id].machine)?.sp??matchPlayers[id].sp??0;
 const cpuIds=ring.filter(id=>matchPlayers[id]?.cpu).sort((a,b)=>baseSp(b)-baseSp(a)||a.localeCompare(b));
 const profiles=Object.fromEntries(ring.map((id,i)=>{
  if(cpuIds.includes(id))return [id,{name:'CPU'+(cpuIds.indexOf(id)+1),icon:'guest',comment:''}];
  const p=players.find(x=>x.id===id);
  return [id,p?{name:p.name,icon:profileFields(p).icon,comment:profileFields(p).comment}:guests.some(g=>g.id===id)?{name:'名無しの騎士',icon:'guest',comment:''}:{name:'CPU '+(i+1),icon:'guest',comment:''}];
 }));
 return {status:200,body:{...response.body,self:actor.id,serverNow:now,...(currentAccount?noticeView(currentAccount):{}),...(ring.length?{profiles}:{})}};
}
