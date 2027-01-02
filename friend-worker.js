import {specialOwnerCpuPreviewRequest,specialUnlockedCpuRequest} from './fumblez-battleroyal/cpu-service.mjs';
import {bossTripleUnlocked} from './fumblez-battleroyal/ranking.mjs';
import {cards as specialCards} from './fumblez-battleroyal/cards-data.mjs';
import {battleRoyalShop as specialReadShop,ownedBattleRoyalPilots as specialOwned} from './fumblez-battleroyal/wallet.mjs';
import {availableCards as specialAvailable,clearedStages as specialCleared,openingDeck as specialOpeningDeck} from './fumblez-battleroyal/progress-cards.mjs';
import {profileFields as specialProfile} from './player-account.mjs';
import {specialTrialHomeLink,specialTrialAssets} from './br-special-trial-home.mjs';
import {startConnections,touchConnection,connectionDue,advanceConnections} from './friend-connection.mjs';
import {beginnerRequest} from './fumblez-battleroyal/beginner-service.mjs';
import {withNewYearSkit,withNewYearHistory} from './new-year-skit.mjs';
import {newYearActive,newYearYear,newYearPreviewActive} from './new-year-rewards.mjs';
import {arenaEnabled,expectEnabled,cpuArenaEnabled,arenaAcceptsNew,cpuArenaAcceptsNew,fumblezEnabled,fumblezAcceptsNew,fumblezLegacyClosing,legacyFumblezModeAllowed,fumblezExpansionEnabled,fumblezCustomizationEnabled,fumblezPatchesEnabled,fumblezCpuCustomizationEnabled,fumblezRulesVersion} from './arena-release.mjs';
import {entryRequest as fumblezEntryRequest} from './fumblez/arena-entry.mjs';
import {streakRequest} from './fumblez/streak-service.mjs';
import {cardShopRequest} from './fumblez/card-shop.mjs';
import {battleRoyalRequest} from './fumblez-battleroyal/api.mjs';
import {livePredictionAdmission} from './fumblez-battleroyal/prediction.mjs';
import {latestArenaReceipts} from './arena-receipts.mjs';
import {legacySettlementStatus} from './fumblez-battleroyal/legacy-migration-audit.mjs';
import {retryPendingPredictions} from './fumblez-battleroyal/prediction.mjs';
import {nextBattleRoyalDue,advanceDueBattleRoyal,BR_BROADCAST_KEY,matchKey as brMatchKey} from './fumblez-battleroyal/pvp-service.mjs';
import {tryScheduleFumblez,noteZaamdBroadcast} from './fumblez/arena-scheduler.mjs';
import {FUMBLEZ_MATCH_KEY,FUMBLEZ_LAST_MATCH_KEY,FUMBLEZ_SCHEDULE_KEY,settleFumblezMatch,publicFumblezMatch,openFumblezPrediction,closeFumblezPrediction,stakeFumblezPrediction} from './fumblez/arena-match.mjs';
import {withRefreshGuard} from './refresh-guard.mjs';
import {withScreenSettings} from './screen-settings.mjs';
import {withMenuGuide} from './menu-guide.mjs';
import {withCharacterGuide} from './rear-line-character-guide.mjs';
import {rearPausedHtml} from './rear-line-pause.mjs';
import { DurableObject } from "cloudflare:workers";
import { transition, prune, advancePlacement, nextAlarm, budgetError, passwordRoom, MATCH_MS } from "./friend-room.mjs";
import { testPage } from "./friend-test-page.mjs";
import { makeCpuPage } from "./friend-cpu-page.mjs";
import {makeArenaWatchPage,withArenaParticipantNotice} from './arena-live-page.mjs';
import {arenaEntryRequest} from './arena-entry.mjs';
import {tryScheduleArenaCpu,claimStoredArenaCpuTurn,completeStoredArenaCpuTurn,settleStoredArenaCpu,CPU_MATCH_KEY,arenaCpuDue} from './arena-cpu-scheduler.mjs';
import {VISIT_KEY} from './rear-line-presence.mjs';
import {chooseArenaGamerMove} from './arena-gamer-search.mjs';
import {makeArenaIntroPage} from './arena-intro-page.mjs';
import {connectArenaViewer,isArenaViewer,endArenaViewer,publishArenaBoards,readArenaPressure,arenaViewerCount,receiveArenaNice,canArenaView,canArenaCpuView,publishArenaCpuBoards} from './arena-live-relay.mjs';
import {NICE_KEY,recentNice} from './arena-nice.mjs';
import {fumblezNiceInfo,sendFumblezNice} from './fumblez/arena-nice.mjs';
import {admitFumblezViewer} from './fumblez/arena-view-budget.mjs';
import {EXPECT_ACTIVE_KEY,expectStateForRoom,openExpectIntro,lockExpectBeforeBoard,captureExpectFinish,EXPECT_FINISH_KEY,archiveExpectFinish,commitExpectStake,expectLedgerKey,ownExpectReceipt,expectRanking} from './arena-expect.mjs';
import {connectArenaNotice,isArenaNotice,endArenaNotice,publishArenaStart,withArenaStartNotice} from './arena-start-notice.mjs';
import {advanceArenaSlot,ARENA_SLOT_KEY,currentArenaBroadcast,arenaStartedIds,arenaBroadcastInfo,arenaProfiles,arenaCpuInfo,arenaCpuProfiles} from './arena-broadcast.mjs';
import {makeArenaPage,arenaHomeLink} from './arena-lobby.mjs';
import {makeGamerPreviewPage} from "./friend-gamer-preview-page.mjs";
import {gamerWorkerSource} from "./friend-gamer-worker-source.mjs";
import {matchTransition,pruneQueue} from "./friend-match.mjs";
import {accountPageWithBackground} from './player-page.mjs';
import {previewRoster,rearLinePreviewPage,previewBackground,previewChat,previewQA,previewLikes,previewFavorites} from './rear-line-preview.mjs';
import {rearSocial} from './rear-line-social.mjs';
import {challengeRequest} from './rear-line-challenge.mjs';
import {prepareWatch,publicMatch,watchCount,watchRequest,connectWatchViewer,isWatchViewer,endWatchViewer,liveWatchCount,publishWatchBoards} from './rear-line-spectator.mjs';
import {watchPage,liveWatchPage,missionWatchPage,withWatchAudio} from './rear-line-watch-page.mjs';
import {connectMissionHost,connectMissionViewer,relayMissionBoard,endMissionSocket,missionWatchTargets} from './rear-line-mission-relay.mjs';
import {reserveRearRequest,rearResetAt} from './rear-line-budget.mjs';
import {GUEST_KEY,guestActor} from './rear-line-guests.mjs';
import {rearHomePage,rearMissionPage,MISSION_FILES,rearHomeBack,rearInfoPage,withGoldenDayNotice} from './rear-line-home.mjs';
import homeTemplate from './index.html';
import fumblezTemplate from './fumblez/index.html';
import {fumblezPage} from './fumblez-page.mjs';
import {fumblezNews,fumblezLatest,fumblezSound} from './fumblez-release-content.mjs';
import {fumblezHomeLink,battleRoyalHomeLink,battleRoyalHomeEnabled,withFumblezCm} from './fumblez-home.mjs';
import {withChristmasSkit} from './christmas-skit.mjs';
import newsTemplate from './news.html';
import soundTemplate from './sound.html';
import novelTemplate from './novel.html';
import mission01 from './mission.html';
import mission02 from './mission02.html';
import mission03 from './mission03.html';
import mission04 from './mission04.html';
import mission05 from './mission05.html';
import {withMission05LearningV2} from './mission05-learning-v2-client.mjs';
import {withMissionGrowth} from './mission-growth-client.mjs';
import {withMissionLevelSelect} from './mission-level-select-client.mjs';
import {mission08ExportPage} from './mission08-export.mjs';
import mission06 from './mission06.html';
import mission07 from './mission07.html';
import mission08 from './mission08.html';
import mission08win from './mission08win.html';
const missionTemplates=new Map(MISSION_FILES.map((file,i)=>[file,[mission01,mission02,mission03,mission04,mission05,mission06,mission07,mission08,mission08win][i]]));
import {recordVisit,withPresence,withRewardNotice,validVisitStatus} from './rear-line-presence.mjs';
import {lessonRequest} from './fumblez-battleroyal/lesson-service.mjs';
import {analyticsOwnerId,recordActivity,readAnalytics,analyticsPage,canReadAnalytics,ownerGoldenDec21,ownerGoldenPage,withBattleRoyalAnalytics,withJourneyAnalytics} from './rear-line-analytics.mjs';
import {withAnalyticsHomeLink} from './rear-line-home.mjs';
import {playerCommunityPage} from './community-page.mjs';
import {accountRequest,correctLaunchTestLoss,correctOwnerTestChipBalance,restoreOwnerKingClear} from './player-service.mjs';
import {sessionPlayer,reservedGuestName} from './player-account.mjs';
import {PLAYER_KEY,ACCOUNT_ORIGIN,readSession,sessionCookie,accountIdentity,publicSeats,nextPurge,saveGameState,nominateInterruptedCpu,seatRewards,startGoldenRoom,touchGoldenRoom} from './player-integration.mjs';
import {verifyCpuReplay} from './friend-cpu-replay.mjs';
import {missionWinChips} from './mission-reward-config.mjs';
const missionRewardsEnabled=env=>env.MISSION_REWARDS_ENABLED==='1';
import {legal,applyBattle,ranges,top,other} from './friend-battle.mjs';
const accountActions=new Set(['register','login','profile','updateProfile','exchangeIcon','cpuTicket','cpuClaim','cpuClear','missionTicket','missionClaim','logout','delete','christmasComplete','newYear']);
const internalAccountActions=new Set([...accountActions].filter(a=>a!=='cpuClaim').concat(['cpuProofContext','cpuProofSettle']));
const RELEASE="friend-lobby-v17";
const routes=["match","cancelMatch","create","join","password","status","ready","leave","hand","unit","side","place","confirm","battle"];
const json=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const rearPublic=env=>env.REAR_SOCIAL_ENABLED==='1';

const missionWatchEnabled=env=>rearPublic(env)&&env.REAR_MISSION_WATCH_ENABLED==='1';
// Best-effort isolate cache: the authoritative limit remains in the DO.
let rearPausedUntil=0;
function rearLimit(resetAt){
 const response=json({error:'rear_daily_limit',resetAt},429);
 response.headers.set('Retry-After',String(Math.max(1,Math.ceil((resetAt-Date.now())/1000))));
 return response;
}
async function forwardRear(stub,headers,body){
 if(Date.now()<rearPausedUntil)return rearLimit(rearPausedUntil);
 const r=await stub.fetch('https://internal/rear-social',{method:'POST',headers,body:JSON.stringify(body)});
 if(r.status===429){
  const b=await r.clone().json().catch(()=>null);
  if(b?.error==='rear_daily_limit'&&b.resetAt===rearResetAt(Date.now()))rearPausedUntil=b.resetAt;
 }
 return r;
}
function rearLimitPage(resetAt){
 return new Response(withRefreshGuard(rearPausedHtml(resetAt)),{status:429,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Retry-After':String(Math.max(1,Math.ceil((resetAt-Date.now())/1000))),'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-ancestors 'self'"}});
}
const rearGuestCookie='__Host-zaamd-rear-guest';
const prologueGuestCookie='__Host-zaamd-br-prologue';
const guestSawPrologue=request=>(request.headers.get('Cookie')||'').split(';').some(x=>x.trim()===prologueGuestCookie+'=1');
function rearGuestToken(request){
 const values=(request.headers.get('Cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(rearGuestCookie+'='));
 return values.length===1&&/^[a-f0-9]{64}$/.test(values[0].slice(rearGuestCookie.length+1))?values[0].slice(rearGuestCookie.length+1):null;
}
const rearGuestHeader=token=>rearGuestCookie+'='+token+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=86400';
const hasAccountCookie=request=>(request.headers.get('Cookie')||'').split(';').some(x=>x.trim().startsWith('__Host-zaamd-player='));
const socialPaths=new Map([['/rear-presence','pulse'],['/rear-likes','likes'],['/rear-chat','chat'],['/rear-qa','qa'],['/rear-background','background'],['/rear-favorites','favorites'],['/rear-challenge','challenge'],['/rear-watch-api','watch'],['/arena-api','arena']]);
export class FriendRoom extends DurableObject {
  async fetch(request){
    const path=new URL(request.url).pathname;
    if(path==="/health"&&request.method==="GET"){if(!this.launchCorrectionChecked){await this.ctx.blockConcurrencyWhile(async()=>{if(!this.launchCorrectionChecked){await correctLaunchTestLoss(this.ctx.storage);this.ownerBalanceCorrection=await correctOwnerTestChipBalance(this.ctx.storage);this.ownerKingRestore=await restoreOwnerKingClear(this.ctx.storage);this.launchCorrectionChecked=true;}});}return json({roomBackend:"ready",release:RELEASE,accountApi:true,ownerBalanceCorrection:this.ownerBalanceCorrection,ownerKingRestore:this.ownerKingRestore,...(fumblezLegacyClosing(this.env)?{legacyFumblezSettled:(await this.ctx.storage.transaction(tx=>legacySettlementStatus(tx))).ready}:{})});}
    if(request.method==='GET'&&path==='/arena-notice-socket'){
      if(!arenaEnabled(this.env)||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return json({error:'not_found'},404);
      const session=readSession(request),guest=rearGuestToken(request),now=Date.now();
      if(!session&&hasAccountCookie(request))return json({error:'invalid_credential'},401);
      return this.ctx.blockConcurrencyWhile(async()=>{
        if((await readArenaPressure(this.ctx.storage,now)).cap===0)return json({error:'arena_protection'},429);
        const gate=await reserveRearRequest(this.ctx.storage,now);if(!gate.allowed)return rearLimit(gate.resetAt);
        const players=await this.ctx.storage.get(PLAYER_KEY)??[],actor=session?sessionPlayer(players,session,now,false):await guestActor(await this.ctx.storage.get(GUEST_KEY),guest,now);
        if(!actor)return json({error:'invalid_credential'},401);
        const [client,server]=Object.values(new WebSocketPair()),error=await connectArenaNotice(this.ctx,actor.id,server,now);
        if(error)return json({error},429);
        return new Response(null,{status:101,webSocket:client});
      });
    }
    if(request.method==='GET'&&path==='/rear-watch-socket'){
      if(!rearPublic(this.env)||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return json({error:'not_found'},404);
      const session=readSession(request),guest=rearGuestToken(request),now=Date.now(),params=new URL(request.url).searchParams;
      if(!session&&hasAccountCookie(request))return json({error:'invalid_credential'},401);
      if([...params.keys()].length!==1||!params.has('id'))return json({error:'invalid_input'},400);
      return this.ctx.blockConcurrencyWhile(async()=>{
        const pressure=await readArenaPressure(this.ctx.storage,now);
        if(pressure.cap===0)return json({error:'arena_protection'},429);
        const gate=await reserveRearRequest(this.ctx.storage,now);if(!gate.allowed)return rearLimit(gate.resetAt);
        const actor=session?sessionPlayer(await this.ctx.storage.get(PLAYER_KEY)??[],session,now,false):await guestActor(await this.ctx.storage.get(GUEST_KEY),guest,now);
        if(!actor)return json({error:'invalid_credential'},401);
        const rooms=await this.ctx.storage.get('rooms')??{},[client,server]=Object.values(new WebSocketPair());
        const error=await connectWatchViewer(this.ctx,rooms,actor.id,params.get('id'),now,server,pressure.cap,async room=>{
          if(arenaEnabled(this.env)&&session&&room.arenaBroadcast)await this.ctx.storage.transaction(tx=>lockExpectBeforeBoard(tx,room,actor.id));
        });
        if(error)return json({error},error==='participant'?403:error==='invalid_input'?400:error==='unavailable'?404:429);
        return new Response(null,{status:101,webSocket:client});
      });
    }
    if(request.method==='GET'&&path==='/arena-socket'){
      if(!arenaEnabled(this.env)||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return json({error:'not_found'},404);
      const session=readSession(request),guest=rearGuestToken(request),now=Date.now(),params=new URL(request.url).searchParams;
      if(!session&&hasAccountCookie(request))return json({error:'invalid_credential'},401);
      if([...params.keys()].length!==1||!params.has('id'))return json({error:'invalid_input'},400);
      return this.ctx.blockConcurrencyWhile(async()=>{
        if((await readArenaPressure(this.ctx.storage,now)).cap===0)return json({error:'arena_protection'},429);
        const gate=await reserveRearRequest(this.ctx.storage,now);
        if(!gate.allowed)return rearLimit(gate.resetAt);
        const players=await this.ctx.storage.get(PLAYER_KEY)??[],actor=session?sessionPlayer(players,session,now,false):await guestActor(await this.ctx.storage.get(GUEST_KEY),guest,now);
        if(!actor)return json({error:'invalid_credential'},401);
        const rooms=await this.ctx.storage.get('rooms')??{},[client,server]=Object.values(new WebSocketPair());
        const cpu=cpuArenaEnabled(this.env)?await this.ctx.storage.get(CPU_MATCH_KEY):null;
        const error=await connectArenaViewer(this.ctx,rooms,players,actor.id,params.get('id'),now,server,cpu);
        if(error)return json({error},['watch_capacity','watch_duplicate','arena_protection'].includes(error)?429:error==='participant'?403:error==='invalid_input'?400:404);
        return new Response(null,{status:101,webSocket:client});
      });
    }
    if(request.method==='GET'&&path==='/rear-mission-socket'){
      if(!missionWatchEnabled(this.env)||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return json({error:'not_found'},404);
      const session=readSession(request),guest=rearGuestToken(request),now=Date.now();
      if(!session&&hasAccountCookie(request))return json({error:'invalid_credential'},401);
      const params=new URL(request.url).searchParams,role=params.get('role');
      if(!['host','viewer'].includes(role))return json({error:'invalid_input'},400);
      return this.ctx.blockConcurrencyWhile(async()=>{
        const gate=await reserveRearRequest(this.ctx.storage,now);
        if(!gate.allowed)return rearLimit(gate.resetAt);
        const actor=session?sessionPlayer(await this.ctx.storage.get(PLAYER_KEY)??[],session,now,false):await guestActor(await this.ctx.storage.get(GUEST_KEY),guest,now);
        if(!actor)return json({error:'invalid_credential'},401);
        const [client,server]=Object.values(new WebSocketPair());
        const error=role==='host'?connectMissionHost(this.ctx,actor.id,params.get('mission'),server):connectMissionViewer(this.ctx,actor.id,params.get('id'),(params.get('progress')??'').split(',').filter(Boolean),server);
        if(error)return json({error},error==='watch_capacity'?429:error==='mission_locked'?403:404);
        return new Response(null,{status:101,webSocket:client});
      });
    }
    if(request.method==='POST'&&path==='/battleroyal-special-preview-api'){
      if(this.env.BR_SPECIAL_TRIAL_ENABLED!=='1'&&this.env.BR_BOSS_TRIPLE_ENABLED!=='1')return json({error:'not_found'},404);
      const session=readSession(request);if(!session)return json({error:'invalid_credential'},401);
      const input=await smallBody(request,2048);
      if(!input||Object.keys(input).sort().join(',')!=='action,input'||!input.input||typeof input.input!=='object'||Array.isArray(input.input))return json({error:'invalid_input'},400);
      return this.ctx.blockConcurrencyWhile(async()=>{
        const now=Date.now();
        const result=await this.ctx.storage.transaction(async tx=>{
          const players=await tx.get(PLAYER_KEY)??[],actor=sessionPlayer(players,session,now,false),ownerId=await analyticsOwnerId(tx,players);
          const owner=this.env.BR_SPECIAL_TRIAL_ENABLED==='1'&&actor?.id===ownerId&&!!actor;
          const unlocked=this.env.BR_BOSS_TRIPLE_ENABLED==='1'&&await bossTripleUnlocked(tx,actor);
          if(!owner&&!unlocked)return {status:403,body:{error:'forbidden'}};
          if(!owner&&!['shop','special-all'].includes(input.action))return {status:403,body:{error:'forbidden'}};
          const access=specialAvailable(await specialCleared(tx,actor,null),specialOwned(actor),actor.brGilMachines);
          if(input.action==='shop'){
            if(!['read','deck-read'].includes(input.input.mode)||Object.keys(input.input).length!==1)return {status:403,body:{error:'preview_read_only'}};
            const r=await specialReadShop(tx,PLAYER_KEY,players,actor,input.input);
            if(r.status!==200)return r;
            if(input.input.mode==='deck-read'&&r.body.deck.some(id=>!access.pilots.includes(id)))r.body.deck=specialOpeningDeck();
            return {...r,body:{...r.body,self:actor.id,access,preview:true}};
          }
          if(!['cpu','special-all'].includes(input.action))return {status:403,body:{error:'preview_cpu_only'}};
          if(input.input.draft&&!access.machines.includes(input.input.draft.machine))return {status:400,body:{error:'invalid_draft'}};
          const r=await (owner?specialOwnerCpuPreviewRequest:specialUnlockedCpuRequest)(tx,actor,input.input,now,{ownerId,enabled:unlocked,specialMode:input.action==='special-all'?'all':'challenge',cards:specialCards,allowedPilots:access.pilots,playerKey:PLAYER_KEY,newId:()=>crypto.randomUUID()});
          if(r.status!==200)return r;
          const ring=r.body.match?.ring??[],mp=r.body.match?.players??{},cpuIds=ring.filter(id=>mp[id]?.cpu).sort((a,b)=>(mp[b].spBase??mp[b].sp)-(mp[a].spBase??mp[a].sp)||a.localeCompare(b));
          const profiles=Object.fromEntries(ring.map(id=>[id,id===actor.id?{name:actor.name,icon:specialProfile(actor).icon,comment:specialProfile(actor).comment}:{name:'CPU'+(cpuIds.indexOf(id)+1),icon:'guest',comment:''}]));
          return {status:200,body:{...r.body,self:actor.id,serverNow:now,preview:true,profiles}};
        });
        return json(result.body,result.status);
      });
    }
    if(request.method==="POST"&&path==="/battleroyal-api"){
      if(this.env.BATTLEROYAL_ENABLED!=='1')return json({error:'not_found'},404);
      const session=readSession(request),guest=rearGuestToken(request);
      if(!session&&(!guest||hasAccountCookie(request)))return json({error:'invalid_credential'},401);
      const input=await smallBody(request,2048);
      if(!input)return json({error:'invalid_input'},400);
      return this.ctx.blockConcurrencyWhile(async()=>{
        const now=Date.now();
        const result=await this.ctx.storage.transaction(async tx=>{
          const players=await tx.get(PLAYER_KEY)??[],actor=session?sessionPlayer(players,session,now,false):await guestActor(await tx.get(GUEST_KEY),guest,now);
          if(!actor)return {status:403,body:{error:'forbidden'}};
          const prologueReleased=this.env.BATTLEROYAL_PROLOGUE_ENABLED==='1';
          if(input.action==='guide'&&String(input.input?.mode).startsWith('lesson-')){
            if(!prologueReleased&&(!session||actor.guest||actor.id!==await analyticsOwnerId(tx,players)))return {status:404,body:{error:'not_found'}};
            const result=await lessonRequest(tx,PLAYER_KEY,actor,input.input,now,()=>crypto.randomUUID(),{released:prologueReleased});
            if(prologueReleased&&result.status===200&&input.input.mode==='lesson-start')await recordActivity(tx,now,actor.guest?'guest':'member',{play:'guide',actorId:actor.id,players});
            return result;
          }
          if(prologueReleased&&input.action==='guide')return {status:404,body:{error:'not_found'}};
          if(typeof input.action==='string'&&input.action.startsWith('beginner-')){
            if(prologueReleased)return {status:404,body:{error:'not_found'}};
            if(!session||actor.guest||actor.id!==await analyticsOwnerId(tx,players))return {status:404,body:{error:'not_found'}};
            return beginnerRequest(tx,actor,input.action.slice('beginner-'.length),input.input,now,()=>crypto.randomUUID());
          }
          const {cap}=await readArenaPressure(tx,now);
          if(cap===0&&!['read','ranking','leave','ack','end'].includes(input.input?.mode))return {status:429,body:{error:'arena_protection'}};
          const broadcastEnabled=this.env.BATTLEROYAL_ARENA_ENABLED==='1'&&arenaAcceptsNew(this.env)&&cap>0;
          const checkStart=broadcastEnabled&&input.action==='pvp';
          const prior=checkStart?await tx.get(ARENA_SLOT_KEY):null;
          const predictionAdmission=this.env.BATTLEROYAL_PREDICTION_ENABLED==='1'?livePredictionAdmission:null;
          const response=await battleRoyalRequest(tx,PLAYER_KEY,players,actor,input,now,{broadcastEnabled,predictionAdmission,christmasEvent:this.env.CHRISTMAS_EVENT_ENABLED==='1',speedFlowEnabled:this.env.BATTLEROYAL_SPEED_FLOW_ENABLED==='1',threePlayerEnabled:this.env.BATTLEROYAL_THREE_PLAYER_ENABLED==='1',challengeEnabled:true,progression:this.env.BATTLEROYAL_CARD_PROGRESSION_ENABLED==='1',godEyesEnabled:this.env.BATTLEROYAL_GOD_EYES_ENABLED==='1',bossTripleEnabled:this.env.BR_BOSS_TRIPLE_ENABLED==='1'});
          if(checkStart){const slot=await tx.get(ARENA_SLOT_KEY);if(slot?.kind==='BATTLEROYAL'&&slot.id!==prior?.id){const broadcast=await tx.get(BR_BROADCAST_KEY);if(broadcast?.id===slot.id){const match=await tx.get(brMatchKey(broadcast.matchId));return {...response,arenaStart:{slot,match,players}};}}}
          return response;
        });
        if(result.arenaStart)try{const {slot,match,players}=result.arenaStart;publishArenaStart(this.ctx,{},now,slot,match,players)}catch(e){console.warn('BattleRoyal notice failed',String(e))}
        const due=await nextBattleRoyalDue(this.ctx.storage),old=await this.ctx.storage.getAlarm();
        if(Number.isFinite(due)&&(old===null||old>due))await this.ctx.storage.setAlarm(Math.max(now+1,due));
        return json(result.body,result.status);
      });
    }
    if(path==="/rear-golden-dec21"&&["GET","POST"].includes(request.method)){
      if(!rearPublic(this.env)||this.env.CHRISTMAS_EVENT_ENABLED!=='1')return json({error:'not_found'},404);
      const result=await ownerGoldenDec21(this.ctx.storage,readSession(request),request.method==="POST");
      if(!result)return json({error:'forbidden'},403);
      if(request.method==="POST")return Response.json(result,{headers:{"Cache-Control":"no-store"}});
      return new Response(withRefreshGuard(withRewardNotice(ownerGoldenPage(result.paid))),{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"}});
    }
    if(request.method==='GET'&&path==='/battleroyal-special-access'){
      const session=readSession(request);
      if(!session)return json({error:'invalid_credential'},401);
      const players=await this.ctx.storage.get(PLAYER_KEY)??[],actor=sessionPlayer(players,session,Date.now(),false);
      if(!actor)return json({error:'forbidden'},403);
      const owner=this.env.BR_SPECIAL_TRIAL_ENABLED==='1'&&await canReadAnalytics(this.ctx.storage,session);
      const unlocked=this.env.BR_BOSS_TRIPLE_ENABLED==='1'&&await bossTripleUnlocked(this.ctx.storage,actor);
      return new Response(null,{status:owner||unlocked?204:403,headers:{'Cache-Control':'no-store','X-Br-Special-Role':owner?'owner':unlocked?'unlocked':'none'}});
    }
    if(request.method==="GET"&&path==="/rear-analytics-access"){
      if(!rearPublic(this.env))return json({error:"not_found"},404);
      const allowed=await canReadAnalytics(this.ctx.storage,readSession(request));
      return new Response(null,{status:allowed?204:403,headers:{"Cache-Control":"no-store"}});
    }
    if(request.method==="GET"&&path==="/rear-analytics"){
      if(!rearPublic(this.env))return json({error:"not_found"},404);
      const data=await readAnalytics(this.ctx.storage,readSession(request));
      if(!data)return json({error:"forbidden"},403);
      return new Response(withRefreshGuard(analyticsPage(data)),{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"}});
    }
    if(request.method==="POST"&&path==="/rear-social"){
      if(!rearPublic(this.env))return json({error:"forbidden"},403);
      const session=readSession(request);
      if(!session&&hasAccountCookie(request))return json({error:"invalid_credential"},401);
      const input=await request.json(),now=Date.now();
      if(this.rearPausedUntil>now)return rearLimit(this.rearPausedUntil);
      const gate=await reserveRearRequest(this.ctx.storage,now);
      if(!gate.allowed){this.rearPausedUntil=gate.resetAt;return rearLimit(gate.resetAt)}
      if(input.action==='arena')return this.ctx.blockConcurrencyWhile(async()=>{
        if(!arenaEnabled(this.env))return json({error:'not_found'},404);
        if(!input.input||!['current','intro','stake','receipt','latest-receipts','ranking','cpu-entry','fumblez-entry','fumblez-view','fumblez-nice','fumblez-skip','fumblez-streak','fumblez-shop'].includes(input.input.action))return json({error:'invalid_input'},400);
        const action=input.input.action;
        if(!legacyFumblezModeAllowed(this.env,action,input.input.mode))return json({error:'legacy_closing'},409);
        if(action==='fumblez-shop'){
          if(!fumblezExpansionEnabled(this.env))return json({error:'not_found'},404);
          if(!session)return json({error:'forbidden'},403);
          const result=await this.ctx.storage.transaction(async tx=>{
            const players=await tx.get(PLAYER_KEY)??[],actor=sessionPlayer(players,session,now,false);
            if(!actor)return {status:403,body:{error:'forbidden'}};
            if(['exchange','patch-exchange'].includes(input.input.mode)){const {cap}=await readArenaPressure(tx,now);if(cap===0)return {status:429,body:{error:'arena_protection'}};}
            return cardShopRequest(tx,PLAYER_KEY,players,actor,input.input,{patches:fumblezPatchesEnabled(this.env),rulesVersion:fumblezRulesVersion(this.env),closing:fumblezLegacyClosing(this.env)});
          });
          return json(result.body,result.status);
        }
        if(action==='fumblez-streak'){
          if(!fumblezEnabled(this.env))return json({error:'not_found'},404);
          const result=await this.ctx.storage.transaction(async tx=>{
            const players=await tx.get(PLAYER_KEY)??[];
            const actor=session?sessionPlayer(players,session,now,false):null;
            if(session&&!actor)return {status:403,body:{error:'forbidden'}};
            if(!actor&&!await guestActor(await tx.get(GUEST_KEY),rearGuestToken(request),now))return {status:403,body:{error:'forbidden'}};
            const {cap}=await readArenaPressure(tx,now);
            if(cap===0&&!['read','ranking','finish','end','checkpoint'].includes(input.input.mode))return {status:429,body:{error:'arena_protection'}};
            return streakRequest(tx,players,actor,input.input,now,{rulesVersion:fumblezRulesVersion(this.env),playerKey:PLAYER_KEY,requireClientVersion:true});
          });
          return json(result.body,result.status);
        }
        if(action==='fumblez-entry'){
          if(!fumblezEnabled(this.env))return json({error:'not_found'},404);
          if(!session)return json({error:'forbidden'},403);
          const {action:ignored,...entry}=input.input;
          const result=await this.ctx.storage.transaction(async tx=>{
            const player=sessionPlayer(await tx.get(PLAYER_KEY)??[],session,now,false);
            if(!player)return {status:403,body:{error:'forbidden'}};
            const {cap}=await readArenaPressure(tx,now);
            if(cap===0&&!['read','disable'].includes(entry.mode))return {status:429,body:{error:'arena_protection'}};
            return fumblezEntryRequest(tx,player,entry,now,{rulesVersion:fumblezRulesVersion(this.env)});
          });
          return json(result.body,result.status);
        }
        if(action==='cpu-entry'){
          if(!expectEnabled(this.env)||!session)return json({error:'forbidden'},403);
          const result=await this.ctx.storage.transaction(async tx=>{const player=sessionPlayer(await tx.get(PLAYER_KEY)??[],session,now,false);if(!player)return {status:403,body:{error:'forbidden'}};const {cap}=await readArenaPressure(tx,now);if(cap===0&&input.input.mode!=='disable')return {status:429,body:{error:'arena_protection'}};return arenaEntryRequest(tx,player,input.input,now)});
          return json(result.body,result.status);
        }
        const keys=action==='fumblez-view'?['action','id','cursor']:action==='stake'?['action','id','currency','side','amount']:['intro','receipt','fumblez-nice','fumblez-skip'].includes(action)?['action','id']:['action'];
        if(Object.keys(input.input).length!==keys.length||keys.some(k=>!Object.hasOwn(input.input,k)))return json({error:'invalid_input'},400);
        if(['stake','receipt','latest-receipts','ranking'].includes(action)&&!expectEnabled(this.env))return json({error:'not_found'},404);
        const result=await this.ctx.storage.transaction(async tx=>{
          const players=await tx.get(PLAYER_KEY)??[];
          const actor=session?sessionPlayer(players,session,now,false):await guestActor(await tx.get(GUEST_KEY),rearGuestToken(request),now);
          if(!actor)return {status:403,body:{error:'forbidden'}};
          if(action==='latest-receipts'){
            if(!session)return {status:403,body:{error:'forbidden'}};
            return {status:200,body:await latestArenaReceipts(tx,actor,now)};
          }
          if(action==='receipt'){
            if(!session)return {status:403,body:{error:'forbidden'}};
            const id=input.input.id;if(typeof id!=='string'||!/^[0-9a-f-]{36}$/.test(id))return {status:400,body:{error:'invalid_input'}};
            const ledger=await tx.get(expectLedgerKey(id));
            return {status:200,body:ownExpectReceipt(ledger,actor,Date.now())};
          }
          const {cap}=await readArenaPressure(tx,now);
          if(cap===0)return {status:429,body:{error:'arena_protection'}};
          if(action==='ranking')return {status:200,body:expectRanking(players,now,session?actor.id:null)};
          if(action==='current'&&this.env.BATTLEROYAL_ENABLED==='1'&&this.env.BATTLEROYAL_ARENA_ENABLED==='1'){
            const slot=await tx.get(ARENA_SLOT_KEY),broadcast=await tx.get(BR_BROADCAST_KEY);
            if(slot?.kind==='BATTLEROYAL'&&broadcast?.id===slot.id){const m=await tx.get(brMatchKey(broadcast.matchId));if(m?.broadcastId===slot.id&&m.state.window&&m.finishedAt===null)return {status:200,body:{active:true,id:slot.id,kind:'BATTLEROYAL'}};}
          }
          if(fumblezEnabled(this.env)){
            const fm=await tx.get(FUMBLEZ_MATCH_KEY);
            if(action==='current'&&fm&&now<fm.finishAt)return {status:200,body:{active:true,id:fm.id,kind:'FUMBLEZ'}};
            if(action==='fumblez-skip'){
              if(!fm||fm.id!==input.input.id)return {status:404,body:{error:'not_found'}};
              if(!session)return {status:403,body:{error:'forbidden'}};
              const ok=await closeFumblezPrediction(tx,actor,fm.id);
              return {status:ok?200:409,body:{ok}};
            }
            if(action==='fumblez-nice'){
              if(!fm||fm.id!==input.input.id)return {status:404,body:{error:'not_found'}};
              const result=await sendFumblezNice(tx,fm,actor,now,crypto.randomUUID());
              return {status:200,body:result};
            }
            if(action==='fumblez-view'){
              if(typeof input.input.id!=='string'||!/^[0-9a-f-]{36}$/.test(input.input.id)||!Number.isSafeInteger(input.input.cursor)||input.input.cursor<0)return {status:400,body:{error:'invalid_input'}};
              const match=fm?.id===input.input.id?fm:await tx.get(FUMBLEZ_LAST_MATCH_KEY);
              if(!match||match.id!==input.input.id)return {status:404,body:{error:'not_found'}};
              const admitted=await admitFumblezViewer(tx,{id:match.id,actor:actor.id,now,cap});
              if(!admitted.ok)return {status:429,body:{error:admitted.error}};
              return {status:200,body:{...publicFumblezMatch(match,now,input.input.cursor),nice:fumblezNiceInfo(await tx.get(NICE_KEY),match,actor,now)}};
            }
            if(fm?.id===input.input.id&&['intro','stake'].includes(action)){
              if(action==='stake'){
                if(!session)return {status:403,body:{error:'forbidden'}};
                const placed=await stakeFumblezPrediction(tx,PLAYER_KEY,actor,fm.id,input.input,Date.now());
                return placed.ok?{status:200,body:{accepted:true,stake:placed.stake,wallet:placed.wallet}}:{status:409,body:{error:placed.error}};
              }
              const prediction=await openFumblezPrediction(tx,session?actor:null,fm.id,now);
              const ledger=await tx.get(EXPECT_ACTIVE_KEY);
              return {status:200,body:{...publicFumblezMatch(fm,now,0),prediction:{...prediction,enabled:true,receipt:session?ownExpectReceipt(ledger,actor,now):null}}};
            }
          }
          if(['fumblez-view','fumblez-nice','fumblez-skip'].includes(action))return {status:404,body:{error:'not_found'}};
          const rooms=await tx.get('rooms')??{};
          const cpu=cpuArenaEnabled(this.env)?await tx.get(CPU_MATCH_KEY):null,activeCpu=cpu&&!cpu.finish?cpu:null;
          const room=currentArenaBroadcast(rooms,now),info=activeCpu?arenaCpuInfo(activeCpu):arenaBroadcastInfo(room,now);
          if(input.input.action==='current')return {status:200,body:info};
          const error=activeCpu?canArenaCpuView(rooms,activeCpu,actor.id,input.input.id,now):canArenaView(rooms,actor.id,input.input.id,now);
          if(error)return {status:error==='participant'?403:error==='invalid_input'?400:404,body:{error}};
          const stored=await tx.get(EXPECT_ACTIVE_KEY),state=activeCpu?stored:expectStateForRoom(stored,room);
          if(activeCpu&&(state?.id!==activeCpu.id||state.kind!=='CPU'||!state.transactional||state.finish))return {status:409,body:{error:'ledger_mismatch'}};
          if(action==='stake'){
            if(!session)return {status:403,body:{error:'forbidden'}};
            const placed=await commitExpectStake(tx,PLAYER_KEY,players,state,actor,input.input,Date.now());
            return placed.ok?{status:200,body:{accepted:true,stake:placed.stake,wallet:placed.wallet}}:{status:409,body:{error:placed.error}};
          }
          const opened=openExpectIntro(state,session?actor:null,now);
          if(session&&opened.state!==stored)await tx.put(EXPECT_ACTIVE_KEY,opened.state);
          return {status:200,body:{...info,profiles:activeCpu?arenaCpuProfiles(activeCpu,players):arenaProfiles(room,players),prediction:{eligible:opened.eligible,remainingMs:opened.remainingMs,wallet:opened.wallet??null,receipt:session&&state.transactional?ownExpectReceipt(state,actor,now):null,enabled:expectEnabled(this.env)&&state.transactional===true}}};
        });
        return json(result.body,result.status);
      });
      if(input.action==='watch')return this.ctx.blockConcurrencyWhile(async()=>{
        const result=await this.ctx.storage.transaction(async tx=>{
          const actor=session?sessionPlayer(await tx.get(PLAYER_KEY)??[],session,now,false):await guestActor(await tx.get(GUEST_KEY),rearGuestToken(request),now);
          const state=await tx.get('rear-watch-leases-v1')??{},rooms=await tx.get('rooms')??{};
          const result=watchRequest(state,rooms,actor?.id,input.input,now);
          if(result.status===200){await tx.put('rear-watch-leases-v1',state);if(arenaEnabled(this.env)&&session&&input.input.action==='read'){const room=Object.values(rooms).find(r=>r.spectatorId===input.input.id&&r.arenaBroadcast&&!r.game?.battle?.result);if(room)await lockExpectBeforeBoard(tx,room,actor.id)}}
          return result;
        });
        return json(result.body,result.status);
      });
      if(input.action==='challenge')return this.ctx.blockConcurrencyWhile(async()=>{
        const result=await challengeRequest(this.ctx.storage,session,rearGuestToken(request),input.input,Date.now());
        if(Number.isFinite(result.roomExpiresAt)){
          const old=await this.ctx.storage.getAlarm();
          if(old===null||old>result.roomExpiresAt)await this.ctx.storage.setAlarm(result.roomExpiresAt);
        }
        return json(result.body,result.status);
      });
      const result=await rearSocial(this.ctx.storage,session,rearGuestToken(request),input,now,true,missionWatchEnabled(this.env)?missionWatchTargets(this.ctx):[],this.env.LEVEL_SELECT_ENABLED==='1',this.env.CHRISTMAS_EVENT_ENABLED==='1');
      if((cpuArenaEnabled(this.env)||fumblezEnabled(this.env))&&session&&input.action==='pulse'&&result.status===200){try{await this.ctx.blockConcurrencyWhile(()=>this.maybeStartArenaBroadcast(Date.now()))}catch(e){console.warn('arena cpu schedule failed',String(e))}}
      const response=json({...result.body,...(input.action==='pulse'&&result.status===200?{pollMs:gate.pollMs}:{})},result.status);
      if(result.guestToken)response.headers.set("Set-Cookie",rearGuestHeader(result.guestToken));
      return response;
    }
    if(request.method==="POST"&&path==="/rear-presence"){
      const {status}=await request.json(),session=readSession(request);
      const result=await recordVisit(this.ctx.storage,session,Date.now(),status,false,false,null,this.env.CHRISTMAS_EVENT_ENABLED==='1');
      const roster=result.status===200&&status==='waiting'?await previewRoster(this.ctx.storage,session):null;
      const chat=roster===null?null:await previewChat(this.ctx.storage,session,{action:'read'});
      const likes=result.status===200&&status!=='pvp'?await previewLikes(this.ctx.storage,session,{action:'read'}):null;
      return json({ok:result.status===200,...(result.goldenReward?{goldenReward:result.goldenReward}:{}),...(roster===null?{}:{roster}),...(chat?.status===200?{chat:chat.body}:{}),...(likes?.status===200?{likes:likes.body}: {})},result.status);
    }
    if(request.method==="POST"&&path==="/rear-favorites"){
      const session=readSession(request),input=await request.json(),result=await previewFavorites(this.ctx.storage,session,input);
      const roster=result.status===200?await previewRoster(this.ctx.storage,session):null;
      return json({...result.body,...(roster?{roster}:{})},result.status);
    }
    if(request.method==="POST"&&path==="/rear-likes"){
      const session=readSession(request),input=await request.json(),result=await previewLikes(this.ctx.storage,session,input);
      const roster=result.status===200&&input.action==='send'?await previewRoster(this.ctx.storage,session):null;
      return json({...result.body,...(roster?{roster}:{})},result.status);
    }
    if(request.method==="POST"&&path==="/rear-qa"){
      const session=readSession(request),input=await request.json(),result=await previewQA(this.ctx.storage,session,input);
      const roster=result.status===200&&input.action==='save'?await previewRoster(this.ctx.storage,session):null;
      return json({...result.body,...(roster?{roster}:{})},result.status);
    }
    if(request.method==="POST"&&path==="/rear-chat"){
      const result=await previewChat(this.ctx.storage,readSession(request),await request.json());
      return json(result.body,result.status);
    }
    if(request.method==="POST"&&path==="/rear-background"){
      const result=await previewBackground(this.ctx.storage,readSession(request),await request.json());
      return json(result.body,result.status);
    }
    if(request.method==="POST"&&path==="/rear-line-preview"){
      const roster=await previewRoster(this.ctx.storage,readSession(request));
      return roster===null?json({error:"not_found"},404):json({roster});
    }
    // Internal DO-only route, not exposed in the HTTP router.
    if(request.method==="POST"&&path==="/guest-name-check"){
      const input=await request.json();
      if(typeof input.name!=="string"||input.name.length>20)return json({error:"invalid"},400);
      return this.ctx.blockConcurrencyWhile(async()=>{
        const now=Date.now(),day=Math.floor(now/86400000);
        let b=await this.ctx.storage.get("guest-name-budget");
        if(!b||b.day!==day)b={day,total:0};
        if(b.total>=500)return json({error:"account_limit"},429);
        b.total++;await this.ctx.storage.put("guest-name-budget",b);
        const players=await this.ctx.storage.get(PLAYER_KEY)??[];
        return json({reserved:reservedGuestName(players,input.name,now)});
      });
    }
    if(request.method==="POST"&&path.startsWith("/account/")){
      const action=path.slice(9);
      if(!internalAccountActions.has(action)&&action!=="ranking")return json({error:"not_found"},404);
      let input;try{input=await request.json()}catch{return json({error:"invalid_input"},400)}
      return this.ctx.blockConcurrencyWhile(async()=>{
        const now=Date.now(),result=await accountRequest(this.ctx.storage,action,input,now,readSession(request),{lightCpu:this.env.GAMER_SAFEFOCUS_ENABLED==='1',levelSelect:this.env.LEVEL_SELECT_ENABLED==='1',arenaExpect:expectEnabled(this.env),guestToken:rearGuestToken(request),christmasEvent:this.env.CHRISTMAS_EVENT_ENABLED==='1'});
        if(action==="register"&&result.status===200)await this.schedulePurge(now);
        const response=json(result.body,result.status);
        if(result.session)response.headers.set("Set-Cookie",sessionCookie(result.session));
        if(result.clearSession||(action==="profile"&&result.status===401))response.headers.set("Set-Cookie",sessionCookie("",true));
        return response;
      });
    }
    if(request.method!=="POST"||!routes.includes(path.slice(1)))return json({error:"not_found"},404);
    let input;try{input=await request.json()}catch{return json({error:"invalid_input"},400)}
    return this.ctx.blockConcurrencyWhile(async()=>{
      const now=Date.now(),day=Math.floor(now/86400000);
      let budget=await this.ctx.storage.get("budget");
      if(!budget||budget.day!==day)budget={day,total:0,creates:0,joins:0};
      const action=path.slice(1);
      const rooms=await this.ctx.storage.get("rooms")??{};
      const admissionAction=action==='password'?(passwordRoom(rooms,input.password,now)?'join':'create'):action;
      const blocked=budgetError(budget,admissionAction,rooms,now);
      if(blocked)return json({error:blocked},429);
      budget.total++;if(admissionAction==="create")budget.creates++;if(admissionAction==="join")budget.joins++;
      await this.ctx.storage.put("budget",budget);
      const before=JSON.stringify(rooms),previous={...rooms},arenaBefore=arenaEnabled(this.env)?arenaStartedIds(rooms):null;
      let extra={}, playerId=null,rearActorId=null;
      if(rearPublic(this.env)&&['create','join','password','match'].includes(action)&&(action!=='match'||input.token===undefined)){
        const session=readSession(request);
        if(session)rearActorId=accountIdentity(await this.ctx.storage.get(PLAYER_KEY)??[],session,now);
        else if(!hasAccountCookie(request))rearActorId=(await guestActor(await this.ctx.storage.get(GUEST_KEY),rearGuestToken(request),now))?.id??null;
      }
      advanceConnections(rooms,now);
      let result;
      if(action==="match"||action==="cancelMatch"){
        prune(rooms,now);advancePlacement(rooms,now);
        const queue=await this.ctx.storage.get("matchQueue")??[];
        const beforeQueue=JSON.stringify(queue);
        if(action==="match"&&input.token===undefined){
          const cookie=readSession(request);
          if(cookie){
            const players=await this.ctx.storage.get(PLAYER_KEY)??[];
            playerId=accountIdentity(players,cookie,now);
            if(!playerId){const response=json({error:"login_expired"},401);response.headers.set("Set-Cookie",sessionCookie("",true));return response;}
            // Only touch authenticated accounts on genuine search start, not polling.
            sessionPlayer(players,cookie,now);
            await this.ctx.storage.put(PLAYER_KEY,players);
          }
        }
        result=matchTransition(rooms,queue,action,input,now,budget,undefined,undefined,playerId,rearActorId);
        if(beforeQueue!==JSON.stringify(queue))extra.matchQueue=queue;
        extra.budget=budget;
      }else{
        if(action==='ready'){
          const r=rooms[input.code],seat=r&&typeof input.token==='string'?(input.token===r.host?'host':input.token===r.guest?'guest':null):null;
          if(seat&&r.expiresAt>now)nominateInterruptedCpu(r,seat,input.interruptedCpuTicket);
        }
        const wasGame=rooms[input.code]?.game;
        if(this.env.CHRISTMAS_EVENT_ENABLED==='1')touchGoldenRoom(rooms[input.code],input.token,action,now);
        if(action!=='leave')touchConnection(rooms[input.code],input.token,now);
        const privateRoom=action==='password'?passwordRoom(rooms,input.password,now)?.[1]:null;
        if(rearActorId&&privateRoom?.rearActorIds?.host===rearActorId)return json({error:'account_busy'},409);
        result=transition(rooms,action,input,now);
        if(this.env.CHRISTMAS_EVENT_ENABLED==='1'&&action==='ready'&&result.status===200&&!wasGame)startGoldenRoom(rooms[input.code],now);
        if(action==='ready'&&result.status===200&&!wasGame&&rooms[input.code]?.rearChallenge&&rooms[input.code].game){rooms[input.code].expiresAt=now+MATCH_MS;result.body.expiresAt=now+MATCH_MS;}
        if(result.status===200&&rearActorId&&['create','join','password'].includes(action)){
          const room=rooms[result.body.code],seat=result.body.seat;
          if(room&&['host','guest'].includes(seat)){room.rearActorIds??={};room.rearActorIds[seat]=rearActorId;}
        }
      }
      startConnections(rooms,now);
      if(rearPublic(this.env)&&result.status===200&&result.body.code&&rooms[result.body.code])prepareWatch(rooms[result.body.code],now);
      if(arenaBefore){for(const room of Object.values(rooms))prepareWatch(room,now);await this.updateArenaReservation(rooms,now,arenaBefore,extra);}
      if(before!==JSON.stringify(rooms)||Object.keys(extra).length)await this.save(rooms,previous,now,extra);
      if(result.status===200&&result.body.code&&result.body.seat&&(rooms[result.body.code]?.autoMatch||rooms[result.body.code]?.rearChallenge)){
        const r=rooms[result.body.code];
        const players=r.playerIds?(await this.ctx.storage.get(PLAYER_KEY)??[]):[];
        result.body.players=publicSeats(r,players,now);
        result.body.rewards=seatRewards(r,result.body.seat);
      }
      if(rearPublic(this.env)&&result.status===200&&result.body.seat&&publicMatch(rooms[result.body.code])){
        const r=rooms[result.body.code];
        if(r.game?.phase==='battle'&&!r.game.battle.result&&r.spectatorId){
          const state=await this.ctx.storage.get('rear-watch-leases-v1');
          result.body.watch={count:watchCount(state,r,now)+liveWatchCount(this.ctx,r.spectatorId)+(arenaEnabled(this.env)&&r.arenaBroadcast?arenaViewerCount(this.ctx,r.spectatorId):0),...(arenaEnabled(this.env)&&r.arenaBroadcast?{arena:true,arenaId:r.spectatorId,nice:recentNice(await this.ctx.storage.get(NICE_KEY),r.spectatorId,now)}:{})};
        }
      }
      if(result.body.game?.battle&&rooms[result.body.code]?.game?.battle)result.body.game.battle.specialBgm=rooms[result.body.code].game.battle.specialBgm===true;
      const response=json(result.body,result.status);
      if(playerId&&result.status===200)response.headers.set('Set-Cookie',sessionCookie(readSession(request)));
      return response;
    });
  }
  webSocketMessage(ws,message){
    if(isWatchViewer(ws)){try{ws.close(1008,'read_only')}catch{}return}
    if(isArenaViewer(ws)){if(!arenaEnabled(this.env)){try{ws.close(1000,'disabled')}catch{}return}return this.ctx.blockConcurrencyWhile(async()=>{try{await receiveArenaNice(this.ctx,ws,message,Date.now())}catch(e){console.warn('arena nice failed',String(e))}})}
    if(isArenaNotice(ws)){try{ws.close(1008,'read_only')}catch{}return}
    if(!missionWatchEnabled(this.env)){try{ws.close(1000,'disabled')}catch{}return}
    relayMissionBoard(this.ctx,ws,message);
  }
  webSocketClose(ws,code,reason){
    if(isWatchViewer(ws))endWatchViewer(ws);else if(isArenaNotice(ws))endArenaNotice(ws);else if(isArenaViewer(ws))endArenaViewer(this.ctx,ws);else endMissionSocket(this.ctx,ws);
    try{if(code>=1000&&code<5000&&![1004,1005,1006,1015].includes(code))ws.close(code,reason);else ws.close()}catch{}
  }
  webSocketError(ws){if(isWatchViewer(ws))endWatchViewer(ws);else if(isArenaNotice(ws))endArenaNotice(ws);else if(isArenaViewer(ws))endArenaViewer(this.ctx,ws);else endMissionSocket(this.ctx,ws);try{ws.close(1011,'connection_error')}catch{}}
  async schedulePurge(now){
    const old=await this.ctx.storage.getAlarm(),due=nextPurge(now);
    if(old===null||old>due)await this.ctx.storage.setAlarm(due);
  }
  async save(rooms,previous,now,extra={}){
    if(arenaEnabled(this.env)){const stored=await this.ctx.storage.get(EXPECT_ACTIVE_KEY),next=captureExpectFinish(stored,rooms,previous,now);if(next!==stored){extra[EXPECT_ACTIVE_KEY]=next;const journal=await this.ctx.storage.get(EXPECT_FINISH_KEY),archived=archiveExpectFinish(journal,next);if(archived!==journal)extra[EXPECT_FINISH_KEY]=archived}}
    const count=await saveGameState(this.ctx.storage,rooms,previous,now,extra,expectEnabled(this.env)?{nextRoom:currentArenaBroadcast(rooms,now)}:null,this.env.CHRISTMAS_EVENT_ENABLED==='1');
    if(rearPublic(this.env))try{publishWatchBoards(this.ctx,rooms,now)}catch(e){console.warn('rear watch push failed',String(e))}
    if(arenaEnabled(this.env))try{publishArenaBoards(this.ctx,rooms,now);if(extra[ARENA_SLOT_KEY]?.kind==='HUMAN')publishArenaStart(this.ctx,rooms,now,extra[ARENA_SLOT_KEY],null,await this.ctx.storage.get(PLAYER_KEY)??[])}catch(e){console.warn('arena push failed',String(e))}
    const cpuDue=cpuArenaEnabled(this.env)?arenaCpuDue(await this.ctx.storage.get(CPU_MATCH_KEY)):Infinity;
    const fm=await this.ctx.storage.get(FUMBLEZ_MATCH_KEY);
    const fumblezDue=fm?Math.max(now+1000,fm.finishAt>now?fm.finishAt:now+60000):Infinity;
    const brDue=this.env.BATTLEROYAL_ENABLED==='1'?await nextBattleRoyalDue(this.ctx.storage):Infinity;
    const due=Math.min(nextAlarm(rooms),connectionDue(rooms),count?nextPurge(now):Infinity,cpuDue,fumblezDue,Math.max(now+1,brDue));
    if(Number.isFinite(due)){if(await this.ctx.storage.getAlarm()!==due)await this.ctx.storage.setAlarm(due)}
    else if(await this.ctx.storage.getAlarm()!==null)await this.ctx.storage.deleteAlarm();
  }
  async updateArenaReservation(rooms,now,before,extra){
    const stored=await this.ctx.storage.get(ARENA_SLOT_KEY)??null;
    const newStart=Object.entries(rooms).some(([code,r])=>!before.has(code)&&publicMatch(r)&&r.game?.phase==='battle'&&!r.game.battle.result);
    const allow=arenaAcceptsNew(this.env)&&(!newStart||(await readArenaPressure(this.ctx.storage,now)).cap>0);
    // Only at a genuinely new human battle, with no existing reservation,
    // give the alternating Fumblez candidate its turn. The human game still
    // starts normally; never queue or retroactively acquire an older game.
    if(!stored&&newStart&&allow&&fumblezAcceptsNew(this.env)){
      const scheduled=await this.ctx.storage.transaction(async tx=>{
        const meta=await tx.get(FUMBLEZ_SCHEDULE_KEY)??{};
        if(meta.lastKind!=='ZAAMD')return {started:false};
        const players=await tx.get(PLAYER_KEY)??[],visits=(await tx.get(VISIT_KEY))?.visits??{};
        const {cap}=await readArenaPressure(tx,now);
        return tryScheduleFumblez(tx,{rooms,players,visits,now,id:crypto.randomUUID(),seed:crypto.getRandomValues(new Uint32Array(1))[0],pressureCap:cap,rulesVersion:fumblezRulesVersion(this.env),zaamdAvailable:true});
      });
      if(scheduled.started){await this.scheduleFumblezFinish(scheduled.match);return;}
    }
    const next=advanceArenaSlot(rooms,now,allow?before:null,stored);
    if(JSON.stringify(stored)!==JSON.stringify(next)){
      extra[ARENA_SLOT_KEY]=next;
      if(fumblezEnabled(this.env)&&next?.kind==='HUMAN'){const meta=await this.ctx.storage.get(FUMBLEZ_SCHEDULE_KEY)??{};extra[FUMBLEZ_SCHEDULE_KEY]={...meta,lastKind:'ZAAMD'};}
    }
  }
  async maybeStartArenaBroadcast(now){
    if(!fumblezEnabled(this.env))return this.maybeStartArenaCpu(now);
    const meta=await this.ctx.storage.get(FUMBLEZ_SCHEDULE_KEY)??{};
    const current=await this.ctx.storage.get(FUMBLEZ_MATCH_KEY);
    if(current)return {started:false,reason:'occupied'};
    // On ordinary presence pulses, alternate with eligible GAMER broadcasts.
    // A newly starting human broadcast already reserves the existing shared slot.
    const fumblez=async(zaamdAvailable)=>this.ctx.storage.transaction(async tx=>{
      if(!fumblezAcceptsNew(this.env))return {started:false,reason:'paused'};
      const rooms=await tx.get('rooms')??{},players=await tx.get(PLAYER_KEY)??[],visits=(await tx.get(VISIT_KEY))?.visits??{};
      const {cap}=await readArenaPressure(tx,now);
      const zaamdReady=zaamdAvailable&&(await tryScheduleArenaCpu(tx,{rooms,players,visits,now,pressureCap:cap,probe:true})).available===true;
      return tryScheduleFumblez(tx,{rooms,players,visits,now,id:crypto.randomUUID(),seed:crypto.getRandomValues(new Uint32Array(1))[0],pressureCap:cap,rulesVersion:fumblezRulesVersion(this.env),zaamdAvailable:zaamdReady});
    });
    let result;
    if(meta.lastKind==='ZAAMD'){
      result=await fumblez(cpuArenaAcceptsNew(this.env));
      if(result.started){await this.scheduleFumblezFinish(result.match);return result;}
    }
    if(cpuArenaEnabled(this.env)){
      result=await this.maybeStartArenaCpu(now);
      if(result.started)return result;
    }
    result=await fumblez(false);
    if(result.started)await this.scheduleFumblezFinish(result.match);
    return result;
  }
  async scheduleFumblezFinish(match){
    const old=await this.ctx.storage.getAlarm();
    if(old===null||old>match.finishAt)await this.ctx.storage.setAlarm(match.finishAt);
    try{publishArenaStart(this.ctx,{},Date.now(),{kind:'FUMBLEZ',id:match.id},match)}catch(e){console.warn('fumblez notice failed',String(e))}
  }
  async maybeStartArenaCpu(now){
    const result=await this.ctx.storage.transaction(async tx=>{
      const current=await tx.get(CPU_MATCH_KEY);
      if(current?.finish){
        const settled=await settleStoredArenaCpu(tx,PLAYER_KEY,now,{retry:true});
        return {started:false,reason:settled.settled?'settled':'settlement_pending'};
      }
      if(!cpuArenaAcceptsNew(this.env))return {started:false,reason:'paused'};
      const rooms=await tx.get('rooms')??{},players=await tx.get(PLAYER_KEY)??[],visits=(await tx.get(VISIT_KEY))?.visits??{};
      const {cap}=await readArenaPressure(tx,now);
      const result=await tryScheduleArenaCpu(tx,{rooms,players,visits,now,id:crypto.randomUUID(),seed:crypto.getRandomValues(new Uint32Array(1))[0],pressureCap:cap});
      if(result.started&&fumblezEnabled(this.env))await noteZaamdBroadcast(tx);
      return result;
    });
    const match=result.started?result.match:await this.ctx.storage.get(CPU_MATCH_KEY);
    if(match&&!match.finish){const due=arenaCpuDue(match),old=await this.ctx.storage.getAlarm();if(old===null||old>due)await this.ctx.storage.setAlarm(due)}
    if(result.started)try{publishArenaStart(this.ctx,{},now,{kind:'CPU',id:match.id},match,await this.ctx.storage.get(PLAYER_KEY)??[])}catch(e){console.warn('arena cpu notice failed',String(e))}
    return result;
  }
  async alarm(){
    const work=await this.ctx.blockConcurrencyWhile(async()=>{
      const rooms=await this.ctx.storage.get('rooms')??{},previous={...rooms},now=Date.now(),arenaBefore=arenaEnabled(this.env)?arenaStartedIds(rooms):null,extra={};
      advanceConnections(rooms,now);prune(rooms,now);advancePlacement(rooms,now);startConnections(rooms,now);if(rearPublic(this.env))for(const room of Object.values(rooms))prepareWatch(room,now);if(arenaBefore)await this.updateArenaReservation(rooms,now,arenaBefore,extra);
      let claimed=null,token=null;
      if(cpuArenaEnabled(this.env)){
        token=crypto.randomUUID();claimed=await this.ctx.storage.transaction(tx=>claimStoredArenaCpuTurn(tx,now,token));
        if(claimed?.match.finish){await this.ctx.storage.transaction(tx=>settleStoredArenaCpu(tx,PLAYER_KEY,now));publishArenaCpuBoards(this.ctx,claimed.match,now)}
      }
      const fm=await this.ctx.storage.get(FUMBLEZ_MATCH_KEY);
      if(fm&&now>=fm.finishAt)await this.ctx.storage.transaction(tx=>settleFumblezMatch(tx,PLAYER_KEY,now));
      if(this.env.BATTLEROYAL_ENABLED==='1'&&await nextBattleRoyalDue(this.ctx.storage)<=now)await this.ctx.storage.transaction(tx=>advanceDueBattleRoyal(tx,PLAYER_KEY,now,()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296,this.env.CHRISTMAS_EVENT_ENABLED==='1'));
      if(this.env.BATTLEROYAL_ENABLED==='1')await this.ctx.storage.transaction(tx=>retryPendingPredictions(tx,PLAYER_KEY,now));
      await this.save(rooms,previous,now,extra);
      return claimed?.request?{id:claimed.match.id,token,request:claimed.request}:null;
    });
    if(!work)return;
    // Await the isolated search OUTSIDE the shared room/account lock.
    let move=null;
    try{const stub=this.env.CPU_VERIFY.get(this.env.CPU_VERIFY.idFromName('arena-search-runtime-v1'));
      const r=await stub.fetch('https://internal/arena-search',{method:'POST',body:JSON.stringify(work.request)});if(r.ok)move=(await r.json()).move??null;
    }catch(e){console.warn('arena cpu search failed',String(e))}
    await this.ctx.blockConcurrencyWhile(async()=>{
      const now=Date.now();const result=await this.ctx.storage.transaction(tx=>completeStoredArenaCpuTurn(tx,work.id,work.token,move,now));
      if(result?.match.finish)await this.ctx.storage.transaction(tx=>settleStoredArenaCpu(tx,PLAYER_KEY,now));
      if(result?.match)publishArenaCpuBoards(this.ctx,result.match,now);
      const rooms=await this.ctx.storage.get('rooms')??{};await this.save(rooms,rooms,now);
    });
  }
}
async function smallBody(request,limit=512){
  if(!request.body)return null;
  const reader=request.body.getReader(),parts=[];let total=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>limit){await reader.cancel();return null}parts.push(value)}}finally{reader.releaseLock()}
  const data=new Uint8Array(total);let i=0;for(const p of parts){data.set(p,i);i+=p.length}
  try{const v=JSON.parse(new TextDecoder().decode(data));return v&&typeof v==="object"&&!Array.isArray(v)?v:null}catch{return null}
}
// Separate Durable Object: expensive replays do not occupy the shared room/account object.
export class CpuReplayVerifier extends DurableObject {
 async fetch(request){
  const path=new URL(request.url).pathname;
  // Internal-only isolated computation; public Worker has no route to it.
  // Use a different DO instance from room/account and normal replay tickets.
  if(request.method==='POST'&&path==='/arena-search'){
   if(!expectEnabled(this.env))return json({error:'not_found'},404);
   const input=await smallBody(request,131072);
   if(!input||Object.keys(input).sort().join(',')!=='entry,position'||!input.position||!input.entry)return json({error:'invalid_input'},400);
   try{
    const result=chooseArenaGamerMove(input.position,input.entry);
    return json({move:result.move,depth:result.completedDepth,nodes:result.nodes});
   }catch{return json({error:'search_failed'},409)}
  }
  if(request.method!=='POST'||path!=='/verify')return json({error:'not_found'},404);
  const body=await smallBody(request,262144);if(!body)return json({verified:false,reason:'invalid_input'},400);
  return json(verifyCpuReplay({transition,legal,applyBattle,ranges,top,other,advancePlacement},body.ticket,body.events));
 }
}
// Social participation must never prevent a game page from loading.
async function presencePage(request,env,html,headers){
 const enabled=rearPublic(env),page=enabled&&env.REAR_HOME_PREVIEW==='1'?rearHomeBack(html,request.url):html;
 let content=withPresence(enabled&&env.REAR_HOME_PREVIEW==='1'?withMenuGuide(page,request.url):page,enabled);
 if(arenaEnabled(env)){content=withArenaStartNotice(content);headers={...headers,'Content-Security-Policy':headers['Content-Security-Policy'].replace("connect-src 'self';","connect-src 'self' wss: ws:;")}}
 const path=new URL(request.url).pathname;
 if(env.CHRISTMAS_EVENT_ENABLED==='1'&&path==='/rear-home')content=withGoldenDayNotice(content);
 if(env.CHRISTMAS_EVENT_ENABLED==='1'&&['/rear-home','/rear-info/news.html'].includes(path)){content=withChristmasSkit(content,path==='/rear-home'?'home':'news');headers={...headers,'Content-Security-Policy':headers['Content-Security-Policy'].replace('img-src https:','img-src \'self\' https:')};}
 if(enabled&&path==='/rear-home'&&battleRoyalHomeEnabled(env))content=withFumblezCm(content);
 if(enabled&&path==='/rear-home'&&battleRoyalHomeEnabled(env)&&request.headers.get('X-Zaamd-Static-Check')!=='1')content=withJourneyAnalytics(content,'home');
 if(enabled&&['/rear-home','/rear-info/news.html'].includes(path)){
  const session=readSession(request);let owner=false;
  if(session)try{
   const ip=request.headers.get('CF-Connecting-IP')||'unknown';
   if((await env.TEST_LIMIT.limit({key:'rear-analytics-link:'+ip})).success){
    const stub=env.ROOMS.get(env.ROOMS.idFromName('connection-test-v1'));
    const access=await stub.fetch('https://internal/rear-analytics-access',{headers:{Cookie:'__Host-zaamd-player='+session}});
    if(access.status===204){owner=true;if(path==='/rear-home'){content=withAnalyticsHomeLink(content,new URL(request.url).origin);if(env.BR_SPECIAL_TRIAL_ENABLED==='1')content=specialTrialHomeLink(content,new URL(request.url).origin);}}
   }
  }catch{}
  const now=Date.now(),preview=owner&&newYearPreviewActive(now);
  if(preview||newYearActive(now))content=withNewYearSkit(content,path==='/rear-home'?'home':'news',{preview,date:(preview?'2027':newYearYear(now))+'-01-01'});
 }
 if(enabled&&path==='/player'){content=withNewYearHistory(content);headers={...headers,'Content-Security-Policy':headers['Content-Security-Policy'].replace('img-src https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-icons/;','img-src https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-icons/ https://dreixbefehl-collab.github.io/Zaamd-Web/new-year-shrine.webp;')};}
 if(['/rear-home','/test','/practice','/arena','/arena-intro'].includes(path)||path.startsWith('/rear-mission/'))content=withScreenSettings(content);
 const response=new Response(withRefreshGuard(content),{headers});
 // Static release probes opt out of even provisional guest credentials. This header grants no access.
 if(!enabled||hasAccountCookie(request)||request.headers.get('X-Zaamd-Static-Check')==='1')return response;
 try{
  const ip=request.headers.get('CF-Connecting-IP')||'unknown';
  if(!(await env.TEST_LIMIT.limit({key:'rear-page:'+ip})).success)return response;
  const guest=rearGuestToken(request),stub=env.ROOMS.get(env.ROOMS.idFromName('connection-test-v1'));
  const joined=await forwardRear(stub,{'Content-Type':'application/json',Cookie:guest?rearGuestCookie+'='+guest:''},{action:'join'});
  const cookie=joined.headers.get('Set-Cookie');
  if(joined.ok&&cookie)response.headers.set('Set-Cookie',cookie);
 }catch{}
 return response;
}
export default {
  async fetch(request,env){
    const url=new URL(request.url), path=url.pathname;
    if(/^\/(?:battleroyal-original-preview|battleroyal-preview|fumblez-preview)(?:\/|$|-api$|-access$)/.test(path))return json({error:'not_found'},404);
    if(path==='/battleroyal-special-preview'||path.startsWith('/battleroyal-special-preview/')){
      if((env.BR_SPECIAL_TRIAL_ENABLED!=='1'&&env.BR_BOSS_TRIPLE_ENABLED!=='1')||!env.BR_ASSETS)return json({error:'not_found'},404);
      const session=readSession(request);if(!session)return json({error:'invalid_credential'},401);
      if(!['GET','HEAD'].includes(request.method))return json({error:'method_not_allowed'},405);
      const root=path==='/battleroyal-special-preview'||path==='/battleroyal-special-preview/',file=root?'online.html':path.slice('/battleroyal-special-preview/'.length);
      if(!specialTrialAssets(file))return json({error:'not_found'},404);
      try{
        const stub=env.ROOMS.get(env.ROOMS.idFromName('connection-test-v1'));
        const check=await stub.fetch('https://internal/battleroyal-special-access',{headers:{Cookie:'__Host-zaamd-player='+session}});
        if(check.status!==204)return json({error:'forbidden'},403);
        if(root)return new Response(null,{status:302,headers:{Location:new URL('/battleroyal-special-preview/online.html',url).href,'Cache-Control':'private, no-store',Vary:'Cookie'}});
        const asset=await env.BR_ASSETS.fetch(new Request(new URL('/'+file,url),{method:request.method}));
        const headers=new Headers(asset.headers);
        headers.set('Cache-Control','private, no-store');headers.set('Vary','Cookie');headers.set('X-Robots-Tag','noindex, nofollow, noarchive');headers.set('X-Content-Type-Options','nosniff');headers.set('Referrer-Policy','no-referrer');headers.delete('ETag');headers.delete('Last-Modified');
        if(file.endsWith('.html'))headers.set('Content-Security-Policy',"default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; media-src https://dreixbefehl-collab.github.io/Zaamd-Web/; img-src 'self' data: https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-icons/; base-uri 'none'; frame-ancestors 'none'");
        if(file==='online.html'&&request.method==='GET'&&asset.ok){const html=(await asset.text()).replace('<body>',check.headers.get('X-Br-Special-Role')==='unlocked'?'<body class="br-prologue-release br-special-trial br-special-unlocked">':'<body class="br-prologue-release br-special-trial">');headers.delete('Content-Length');headers.delete('Content-Encoding');return new Response(withRefreshGuard(html),{status:asset.status,headers});}
        if(file==='deck-rules.html'&&request.method==='GET'&&asset.ok){const html=(await asset.text()).replace('<a href="./prologue.html">プロローグ</a> ／ ','');headers.delete('Content-Length');headers.delete('Content-Encoding');return new Response(html,{status:asset.status,headers});}
        return new Response(asset.body,{status:asset.status,headers});
      }catch{return json({error:'unavailable'},503);}
    }
    if(path==='/battleroyal-special-preview-api'){
      if(env.BR_SPECIAL_TRIAL_ENABLED!=='1'&&env.BR_BOSS_TRIPLE_ENABLED!=='1')return json({error:'not_found'},404);
      if(request.method!=='POST'||request.headers.get('Origin')!==url.origin||!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))return json({error:'forbidden'},403);
      const session=readSession(request);if(!session)return json({error:'invalid_credential'},401);
      try{
        const body=await smallBody(request,2048);if(!body)return json({error:'invalid_input'},400);
        const ip=request.headers.get('CF-Connecting-IP')||'unknown';
        if(!(await env.BR_IP_LIMIT.limit({key:'br-special-ip:'+ip})).success)return json({error:'rate_limit'},429);
        const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(session)),sessionKey=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
        if(!(await env.BR_SESSION_LIMIT.limit({key:'br-special-session:'+sessionKey})).success)return json({error:'rate_limit'},429);
        const stub=env.ROOMS.get(env.ROOMS.idFromName('connection-test-v1'));
        return await stub.fetch('https://internal/battleroyal-special-preview-api',{method:'POST',headers:{'Content-Type':'application/json',Cookie:'__Host-zaamd-player='+session},body:JSON.stringify(body)});
      }catch{return json({error:'unavailable'},503);}
    }
    if(path==='/battleroyal'||path.startsWith('/battleroyal/')){
      if(env.BATTLEROYAL_ENABLED!=='1'||!env.BR_ASSETS)return json({error:'not_found'},404);
      if(!['GET','HEAD'].includes(request.method))return json({error:'method_not_allowed'},405);
      if(path==='/battleroyal'||path==='/battleroyal/')return Response.redirect(new URL('/battleroyal/online.html'+url.search,url),302);
      const file=path.slice('/battleroyal/'.length),prologueReleased=env.BATTLEROYAL_PROLOGUE_ENABLED==='1';
      const lessonAssets=['new-guide.html','lesson-entry.mjs','inma-lesson.mjs','lesson-client.mjs','lesson-battle.mjs','lesson.css'];
      const publicLesson=prologueReleased&&(file==='prologue.html'||lessonAssets.includes(file));
      const privateLesson=!prologueReleased&&['beginner.html',...lessonAssets].includes(file);
      const redirectPrologue=()=>new Response(null,{status:302,headers:{Location:new URL('/battleroyal/prologue.html',url).href,'Cache-Control':'private, no-store',Vary:'Cookie'}});
      let lessonOwner=false;
      const session=readSession(request),guest=rearGuestToken(request);
      if(prologueReleased&&file==='beginner.html')return json({error:'not_found'},404);
      if(prologueReleased&&['new-guide.html','deck-practice.html','practice.html'].includes(file))return redirectPrologue();
      if(prologueReleased&&file==='online.html'&&request.method==='GET'&&!url.searchParams.has('broadcast')&&request.headers.get('X-Zaamd-Static-Check')!=='1'){
        if(!session&&!hasAccountCookie(request)&&!guestSawPrologue(request)&&!guest)return redirectPrologue();
        if(session||guest&&!guestSawPrologue(request)){
          try{
            const stub=env.ROOMS.get(env.ROOMS.idFromName('connection-test-v1'));
            const check=await stub.fetch('https://internal/battleroyal-api',{method:'POST',headers:{'Content-Type':'application/json',Cookie:session?'__Host-zaamd-player='+session:rearGuestCookie+'='+guest},body:JSON.stringify({action:'guide',input:{mode:'lesson-entry'}})});
            if(check.ok&&(await check.json()).first===true)return redirectPrologue();
            if(!session&&!check.ok&&!guestSawPrologue(request))return redirectPrologue();
          }catch{return json({error:'unavailable'},503);}
        }
      }
      if(!prologueReleased&&session&&(file==='online.html'||privateLesson)){
        try{
          const stub=env.ROOMS.get(env.ROOMS.idFromName('connection-test-v1'));
          const access=await stub.fetch('https://internal/rear-analytics-access',{headers:{Cookie:'__Host-zaamd-player='+session}});
          lessonOwner=access.status===204;
        }catch{}
      }
      if(privateLesson&&!lessonOwner)return json({error:'not_found'},404);
      // Only the staged public client files and validated card images.
      if(!privateLesson&&!publicLesson&&!/^(?:(?:online|practice|deck-practice|deck-rules)\.html|(?:preview|deck-editor|deck-view-parts)\.css|cards\.json|asset-index\.json|card-back\.webp|(?:online|remote-client|battle-view|play|battle|core|dice|layout|guide|session|pilot-basics|card-picker|bgm|se|practice|deck-editor|pilot-deck|deck-battle|deck-play|deck-battle-view|deck-view-parts|deck-visuals|deck-practice|public-guide-client|deck-guide|three-player-stages|eleven-stage-challenge|inma-dialogue|pilot-marks|password-code)\.mjs|cards\/(?:machines|pilots)\/[a-z0-9-]+\.(?:png|jpg|webp))$/.test(file))return json({error:'not_found'},404);
      const assetUrl=new URL('/'+(file==='beginner.html'?'online.html':file==='prologue.html'?'new-guide.html':file),url);const asset=await env.BR_ASSETS.fetch(new Request(assetUrl,{method:request.method}));
      const headers=new Headers(asset.headers);
      headers.set('X-Content-Type-Options','nosniff');headers.set('Referrer-Policy','no-referrer');
      if(file.endsWith('.html')){headers.set('Cache-Control','no-store');headers.set('Content-Security-Policy',"default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; media-src https://dreixbefehl-collab.github.io/Zaamd-Web/; img-src 'self' data: https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-icons/; base-uri 'none'; frame-ancestors 'none'");}
      if(privateLesson||publicLesson||file==='online.html'){
        headers.set('Cache-Control','private, no-store');headers.set('Vary','Cookie');
        headers.delete('ETag');headers.delete('Last-Modified');
      }
      if(file.endsWith('.html')&&request.method==='GET'&&asset.ok){
        let html=await asset.text();
        if(prologueReleased&&file==='online.html')html=html.replace('<body>','<body class="br-prologue-release">').replace('<a id="openGuide" class="practice-link" href="./deck-practice.html">初心者ガイド｜カードを選んで戦ってみよう。</a>','<a id="openGuide" class="practice-link" href="./prologue.html">プロローグ</a>');
        if(prologueReleased&&file==='prologue.html')html=html.replace('Fumblez 新ガイド','Fumblez プロローグ').replace('<h1>新ガイド</h1>','<h1>プロローグ</h1>').replace('>ガイド終了<','>プロローグ終了<');
        if(file==='online.html'&&lessonOwner&&!url.searchParams.has('broadcast')){
          html=html.replace('<a id="openGuide"', '<a id="newGuide" class="practice-link" href="./new-guide.html">新ガイド</a><a id="beginnerTrial" class="practice-link" href="./beginner.html">初心者試遊モード</a><a id="openGuide"');
        }
        if(file==='beginner.html')html=html.replace('href="/rear-home">ホームへ戻る','href="./online.html">Fumblezメニューへ戻る');
        if(file==='online.html'&&env.CHRISTMAS_EVENT_ENABLED==='1')html=withRewardNotice(html);
        if(!privateLesson&&rearPublic(env)&&request.headers.get('X-Zaamd-Static-Check')!=='1'){html=withBattleRoyalAnalytics(html,file);if(file==='online.html'&&!url.searchParams.has('broadcast'))html=withJourneyAnalytics(html,'menu');}
        headers.delete('Content-Length');headers.delete('Content-Encoding');headers.delete('ETag');
        const response=new Response(withRefreshGuard(html),{status:asset.status,headers});
        if(['online.html','deck-practice.html','deck-rules.html','practice.html','prologue.html'].includes(file)&&!hasAccountCookie(request)&&request.headers.get('X-Zaamd-Static-Check')!=='1')try{
          const ip=request.headers.get('CF-Connecting-IP')||'unknown';
          if((await env.TEST_LIMIT.limit({key:'br-guest-page:'+ip})).success){const guest=rearGuestToken(request),stub=env.ROOMS.get(env.ROOMS.idFromName('connection-test-v1'));const joined=await forwardRear(stub,{'Content-Type':'application/json',Cookie:guest?rearGuestCookie+'='+guest:''},{action:'join'});const cookie=joined.headers.get('Set-Cookie');if(joined.ok&&cookie)response.headers.set('Set-Cookie',cookie);}
        }catch{}
        return response;
      }
      return new Response(asset.body,{status:asset.status,headers});
    }
    if(path==='/battleroyal-api'){
      if(env.BATTLEROYAL_ENABLED!=='1')return json({error:'not_found'},404);
      if(request.method!=='POST'||request.headers.get('Origin')!==url.origin||!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))return json({error:'forbidden'},403);
      const session=readSession(request),guest=rearGuestToken(request);if(!session&&(!guest||hasAccountCookie(request)))return json({error:'invalid_credential'},401);
      try{
        const body=await smallBody(request,2048);if(!body)return json({error:'invalid_input'},400);
        // Keep BattleRoyal traffic independent of existing account/game buckets.
        // Deadline-driven reads, choices and ONLINE heartbeat share a session
        // budget; the broader IP gate also bounds random invalid session abuse.
        const ip=request.headers.get('CF-Connecting-IP')||'unknown';
        if(!(await env.BR_IP_LIMIT.limit({key:'br-ip:'+ip})).success)return json({error:'rate_limit'},429);
        const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(session??guest));
        const sessionKey=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
        if(!(await env.BR_SESSION_LIMIT.limit({key:'br-session:'+sessionKey})).success)return json({error:'rate_limit'},429);
        const stub=env.ROOMS.get(env.ROOMS.idFromName('connection-test-v1'));
        const result=await stub.fetch('https://internal/battleroyal-api',{method:'POST',headers:{'Content-Type':'application/json',Cookie:session?'__Host-zaamd-player='+session:rearGuestCookie+'='+guest},body:JSON.stringify(body)});
        if(!session&&result.ok&&env.BATTLEROYAL_PROLOGUE_ENABLED==='1'&&body.action==='guide'&&body.input?.mode==='lesson-start'){
          const response=new Response(result.body,result);response.headers.append('Set-Cookie',prologueGuestCookie+'=1; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=31536000');return response;
        }
        return result;
      }catch{return json({error:'unavailable'},503);}
    }

    if(request.method==='GET'&&path==='/arena-notice-socket'){
      if(!arenaEnabled(env))return json({error:'not_found'},404);
      if(request.headers.get('Origin')!==url.origin||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return json({error:'forbidden'},403);
      if(url.search||(!readSession(request)&&!rearGuestToken(request)))return json({error:'invalid_input'},400);
      try{
        if(!(await env.TEST_LIMIT.limit({key:'arena-notice:'+(request.headers.get('CF-Connecting-IP')||'unknown')})).success)return json({error:'rate_limit'},429);
        const stub=env.ROOMS.get(env.ROOMS.idFromName('connection-test-v1'));
        return await stub.fetch(new Request('https://internal/arena-notice-socket',request));
      }catch{return json({error:'unavailable'},503)}
    }
    if(request.method==='GET'&&path==='/rear-watch-socket'){
      if(!rearPublic(env))return json({error:'not_found'},404);
      if(request.headers.get('Origin')!==url.origin||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return json({error:'forbidden'},403);
      if(url.search.length>128||(!readSession(request)&&!rearGuestToken(request)))return json({error:'invalid_input'},400);
      try{
        if(!(await env.TEST_LIMIT.limit({key:'rear-watch:'+(request.headers.get('CF-Connecting-IP')||'unknown')})).success)return json({error:'rate_limit'},429);
        const stub=env.ROOMS.get(env.ROOMS.idFromName('connection-test-v1'));
        return await stub.fetch(new Request('https://internal/rear-watch-socket'+url.search,request));
      }catch{return json({error:'unavailable'},503)}
    }
    if(request.method==='GET'&&path==='/arena-socket'){
      if(!arenaEnabled(env))return json({error:'not_found'},404);
      if(request.headers.get('Origin')!==url.origin||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return json({error:'forbidden'},403);
      if(url.search.length>128||(!readSession(request)&&!rearGuestToken(request)))return json({error:'invalid_input'},400);
      try{
        if(!(await env.TEST_LIMIT.limit({key:'arena-watch:'+(request.headers.get('CF-Connecting-IP')||'unknown')})).success)return json({error:'rate_limit'},429);
        const stub=env.ROOMS.get(env.ROOMS.idFromName('connection-test-v1'));
        return await stub.fetch(new Request('https://internal/arena-socket'+url.search,request));
      }catch{return json({error:'unavailable'},503)}
    }
    if(request.method==='GET'&&path==='/rear-mission-socket'){
      if(!missionWatchEnabled(env))return json({error:'not_found'},404);
      if(request.headers.get('Origin')!==url.origin||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return json({error:'forbidden'},403);
      if(url.search.length>512||(!readSession(request)&&!rearGuestToken(request)))return json({error:'invalid_input'},400);
      try{
        if(!(await env.TEST_LIMIT.limit({key:'mission-watch:'+ (request.headers.get('CF-Connecting-IP')||'unknown')})).success)return json({error:'rate_limit'},429);
        const stub=env.ROOMS.get(env.ROOMS.idFromName('connection-test-v1'));
        return await stub.fetch(new Request('https://internal/rear-mission-socket'+url.search,request));
      }catch{return json({error:'unavailable'},503)}
    }
    if(path==="/rear-golden-dec21"&&["GET","POST"].includes(request.method)){
      if(!rearPublic(env)||env.CHRISTMAS_EVENT_ENABLED!=='1')return json({error:'not_found'},404);
      const session=readSession(request);if(!session)return json({error:'forbidden'},403);
      if(request.method==="POST"&&(request.headers.get("Origin")!==url.origin||!request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json")))return json({error:'forbidden'},403);
      try{
        const ip=request.headers.get("CF-Connecting-IP")||"unknown";
        if(!(await env.TEST_LIMIT.limit({key:"rear-golden-dec21:"+ip})).success)return json({error:'rate_limit'},429);
        const stub=env.ROOMS.get(env.ROOMS.idFromName("connection-test-v1"));
        return await stub.fetch("https://internal/rear-golden-dec21",{method:request.method,headers:{Cookie:"__Host-zaamd-player="+session}});
      }catch{return json({error:'unavailable'},503)}
    }
    if(request.method==="GET"&&path==="/rear-analytics"){
      if(!rearPublic(env))return json({error:"not_found"},404);
      const session=readSession(request);if(!session)return json({error:"forbidden"},403);
      try{
        const ip=request.headers.get("CF-Connecting-IP")||"unknown";
        if(!(await env.TEST_LIMIT.limit({key:"rear-analytics:"+ip})).success)return json({error:"rate_limit"},429);
        const stub=env.ROOMS.get(env.ROOMS.idFromName("connection-test-v1"));
        return await stub.fetch("https://internal/rear-analytics",{headers:{Cookie:"__Host-zaamd-player="+session}});
      }catch{return json({error:"unavailable"},503)}
    }
    if(request.method==="GET"&&path==="/rear-home-ready"){
      const ready=rearPublic(env)&&env.REAR_HOME_PREVIEW==='1'&&env.REAR_HOME_LAUNCH==='1';
      return Response.json({ready},{status:ready?200:503,headers:{"Cache-Control":"no-store","Access-Control-Allow-Origin":ACCOUNT_ORIGIN,"X-Content-Type-Options":"nosniff"}});
    }
    if(request.method==="GET"&&path==="/rear-novel-ready"){
      const ready=rearPublic(env)&&env.REAR_HOME_PREVIEW==='1';
      return Response.json({ready},{status:ready?200:503,headers:{"Cache-Control":"no-store","Access-Control-Allow-Origin":ACCOUNT_ORIGIN,"X-Content-Type-Options":"nosniff"}});
    }
    if(request.method==="GET"&&path==="/rear-info/novel.html"){
      if(!rearPublic(env)||env.REAR_HOME_PREVIEW!=='1')return json({error:"not_found"},404);
      return presencePage(request,env,rearInfoPage(novelTemplate,url.href),{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; base-uri https://dreixbefehl-collab.github.io; style-src 'unsafe-inline'; script-src 'unsafe-inline' https://dreixbefehl-collab.github.io/Zaamd-Web/novel-reader.mjs https://dreixbefehl-collab.github.io/Zaamd-Web/novel-catalog.mjs https://dreixbefehl-collab.github.io/Zaamd-Web/novel-music.mjs; connect-src 'self'; img-src https://dreixbefehl-collab.github.io/Zaamd-Web/ data:; media-src https://dreixbefehl-collab.github.io/Zaamd-Web/; frame-ancestors 'none'","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"});
    }
    if(request.method==="GET"&&['/rear-info/news.html','/rear-info/sound.html'].includes(path)){
      if(!rearPublic(env)||env.REAR_HOME_PREVIEW!=='1')return json({error:"not_found"},404);
      const launched=fumblezEnabled(env),template=path.endsWith('/news.html')?(launched?fumblezNews(newsTemplate,env.FUMBLEZ_RELEASE_DATE,url.origin):newsTemplate):fumblezSound(soundTemplate,launched);
      return presencePage(request,env,rearInfoPage(template,url.href),{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; base-uri https://dreixbefehl-collab.github.io; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; img-src https://dreixbefehl-collab.github.io/Zaamd-Web/ data:; media-src https://dreixbefehl-collab.github.io/Zaamd-Web/; frame-ancestors 'none'","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"});
    }
    if(request.method==="GET"&&path==="/cpu-lab-export"){
      return new Response(withRefreshGuard(mission08ExportPage()),{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"}});
    }
    if(request.method==="GET"&&path.startsWith("/rear-mission/")){
      if(!rearPublic(env)||env.REAR_HOME_PREVIEW!=='1')return json({error:"not_found"},404);
      const template=missionTemplates.get(path.slice('/rear-mission/'.length));
      if(!template)return json({error:"not_found"},404);
      let pageTemplate=template;
      // Mission05 adaptive goals: reconsider each reply, with an explicit environment rollback switch.
      if(env.MISSION05_LEARNING_ENABLED!=='0'&&path==='/rear-mission/mission05.html')try{pageTemplate=withMission05LearningV2(template)}catch{}
      else if(env.MISSION_GROWTH_ENABLED!=='0')try{pageTemplate=withMissionGrowth(template,path.split('/').at(-1).replace(/\.html$/,''))}catch{}
      const missionPage=(env.LEVEL_SELECT_ENABLED==='1'&&pageTemplate!==template?withMissionLevelSelect(rearMissionPage(pageTemplate,url.href,missionRewardsEnabled(env)&&Boolean(readSession(request)),missionWatchEnabled(env),env.CHRISTMAS_EVENT_ENABLED==='1'&&Date.now()<Date.parse('2027-01-01T00:00:00+09:00')),path.split('/').at(-1).replace(/\.html$/,''),{rewards:missionRewardsEnabled(env)&&Boolean(readSession(request))}):rearMissionPage(pageTemplate,url.href,missionRewardsEnabled(env)&&Boolean(readSession(request)),missionWatchEnabled(env),env.CHRISTMAS_EVENT_ENABLED==='1'&&Date.now()<Date.parse('2027-01-01T00:00:00+09:00')));
      const guidedPage=path==='/rear-mission/mission03.html'?withCharacterGuide(missionPage,'mission03'):missionPage;
      return presencePage(request,env,guidedPage,{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; base-uri https://dreixbefehl-collab.github.io; style-src 'unsafe-inline'; script-src 'unsafe-inline' https://dreixbefehl-collab.github.io/Zaamd-Web/battle-effects.js; connect-src 'self' wss: ws:; img-src https://dreixbefehl-collab.github.io/Zaamd-Web/ data:; media-src https://dreixbefehl-collab.github.io/Zaamd-Web/; frame-ancestors 'none'","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"});
    }
    if(request.method==="GET"&&path==="/rear-home"){
      if(!rearPublic(env)||env.REAR_HOME_PREVIEW!=='1')return json({error:"not_found"},404);
      try{
        return presencePage(request,env,(battleRoyalHomeEnabled(env)?battleRoyalHomeLink(arenaEnabled(env)?arenaHomeLink(rearHomePage(homeTemplate,url.href,fumblezSound(soundTemplate,false)),url.href):rearHomePage(homeTemplate,url.href,fumblezSound(soundTemplate,false)),url.href):fumblezEnabled(env)?fumblezHomeLink(arenaHomeLink(rearHomePage(fumblezLatest(homeTemplate,env.FUMBLEZ_RELEASE_DATE),url.href,soundTemplate),url.href),url.href):(arenaEnabled(env)?arenaHomeLink(rearHomePage(homeTemplate,url.href,fumblezSound(soundTemplate,false)),url.href):rearHomePage(homeTemplate,url.href,fumblezSound(soundTemplate,false)))),{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; base-uri https://dreixbefehl-collab.github.io; style-src 'unsafe-inline'; script-src 'unsafe-inline' https://dreixbefehl-collab.github.io/Zaamd-Web/battle-effects.js; connect-src 'self'; img-src https://dreixbefehl-collab.github.io/Zaamd-Web/ data:; media-src https://dreixbefehl-collab.github.io/Zaamd-Web/; frame-src 'self' https://www.youtube-nocookie.com; frame-ancestors 'none'","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"});
      }catch{return json({error:"unavailable"},503)}
    }
    if(path==='/arena-api'&&!arenaEnabled(env))return json({error:'not_found'},404);
    if(rearPublic(env)&&((request.method==="POST"&&socialPaths.has(path))||(request.method==="GET"&&path==="/rear-line"))){
      const ip=request.headers.get("CF-Connecting-IP")||"unknown";
      const account=readSession(request),guest=rearGuestToken(request);
      if(!account&&hasAccountCookie(request))return json({error:"invalid_credential"},401);
      const headers={'Content-Type':'application/json',Cookie:[account?'__Host-zaamd-player='+account:'',guest?rearGuestCookie+'='+guest:''].filter(Boolean).join('; ')};
      try{
        if(!(await env.TEST_LIMIT.limit({key:"rear-social:"+ip+":"+path})).success)return json({error:"rate_limit"},429);
        const stub=env.ROOMS.get(env.ROOMS.idFromName("connection-test-v1"));
        const forward=body=>forwardRear(stub,headers,body);
        if(request.method==="GET"){
          const joined=await forward({action:'join'});
          if(joined.status===429){const b=await joined.clone().json().catch(()=>null);if(b?.error==='rear_daily_limit')return rearLimitPage(b.resetAt)}
          if(!joined.ok)return new Response('REAR LINE — PLAYERへ戻ってログインを確認してください。',{status:joined.status,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}});
          const data=await joined.json(),setCookie=joined.headers.get('Set-Cookie');
          if(setCookie){const issued=setCookie.split(';')[0];headers.Cookie=[account?'__Host-zaamd-player='+account:'',issued].filter(Boolean).join('; ')}
          // A GET only supplies the roster and credential. Browser presence performs the first visit.
          const result=await forward({action:'roster'});
          if(result.status===429){const b=await result.clone().json().catch(()=>null);if(b?.error==='rear_daily_limit')return rearLimitPage(b.resetAt)}
          if(!result.ok)return json({error:"unavailable"},503);
          const state=await result.json();
          if(!Array.isArray(state.roster))return json({error:"unavailable"},503);
          const rearHtml=withPresence(rearLinePreviewPage(state.roster,{guest:data.guest,guide:true,embedded:url.searchParams.get('embedded')==='1'}),true);
          const page=new Response(withRefreshGuard(arenaEnabled(env)?withArenaStartNotice(rearHtml):rearHtml),{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'"+(arenaEnabled(env)?" wss: ws:":"")+"; img-src https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-icons/ https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-backgrounds/; base-uri 'none'; frame-ancestors 'self'","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"}});
          if(setCookie)page.headers.set('Set-Cookie',setCookie);
          return page;
        }
        if(request.headers.get("Origin")!==url.origin||!request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json"))return json({error:"forbidden"},403);
        if(!account&&!guest)return json({error:"invalid_credential"},401);
        const input=await smallBody(request,path==='/arena-api'&&expectEnabled(env)&&account?65536:2048);if(!input)return json({error:"invalid_input"},400);
        const action=socialPaths.get(path);
        if(action==='pulse'&&Object.keys(input).some(k=>!['status','rosterTag','chatTag','pageView'].includes(k)))return json({error:"invalid_input"},400);
        return await forward(action==='pulse'?{...input,action,status:input.status??'away'}:{action,input});
      }catch{return json({error:"unavailable"},503)}
    }
    if(request.method==="POST"&&path==="/rear-favorites"){
      if(request.headers.get("Origin")!==url.origin||!request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json"))return json({error:"forbidden"},403);
      const cookie=readSession(request);if(!cookie)return json({error:"invalid_credential"},401);
      try{
        const ip=request.headers.get("CF-Connecting-IP")||"unknown";
        if(!(await env.TEST_LIMIT.limit({key:"rear-favorites:"+ip})).success)return json({error:"rate_limit"},429);
        const input=await smallBody(request,256);if(!input)return json({error:"invalid_input"},400);
        const stub=env.ROOMS.get(env.ROOMS.idFromName("connection-test-v1"));
        return await stub.fetch("https://internal/rear-favorites",{method:"POST",body:JSON.stringify(input),headers:{Cookie:"__Host-zaamd-player="+cookie}});
      }catch{return json({error:"unavailable"},503)}
    }
    if(request.method==="POST"&&path==="/rear-likes"){
      if(request.headers.get("Origin")!==url.origin||!request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json"))return json({error:"forbidden"},403);
      const cookie=readSession(request);if(!cookie)return json({error:"invalid_credential"},401);
      try{
        const ip=request.headers.get("CF-Connecting-IP")||"unknown";
        if(!(await env.TEST_LIMIT.limit({key:"rear-likes:"+ip})).success)return json({error:"rate_limit"},429);
        const input=await smallBody(request,512);if(!input||!['send','read','ack'].includes(input.action)||Object.keys(input).some(k=>!['action','target','requestId','id'].includes(k)))return json({error:"invalid_input"},400);
        const stub=env.ROOMS.get(env.ROOMS.idFromName("connection-test-v1"));
        return await stub.fetch("https://internal/rear-likes",{method:"POST",body:JSON.stringify(input),headers:{Cookie:"__Host-zaamd-player="+cookie}});
      }catch{return json({error:"unavailable"},503)}
    }
    if(request.method==="POST"&&path==="/rear-qa"){
      if(request.headers.get("Origin")!==url.origin||!request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json"))return json({error:"forbidden"},403);
      const cookie=readSession(request);if(!cookie)return json({error:"invalid_credential"},401);
      try{
        const ip=request.headers.get("CF-Connecting-IP")||"unknown";
        if(!(await env.TEST_LIMIT.limit({key:"rear-qa:"+ip})).success)return json({error:"rate_limit"},429);
        const input=await smallBody(request,1024);if(!input||!['read','save'].includes(input.action)||Object.keys(input).some(k=>!['action','selected','maxCost','currency'].includes(k)))return json({error:"invalid_input"},400);
        const stub=env.ROOMS.get(env.ROOMS.idFromName("connection-test-v1"));
        return await stub.fetch("https://internal/rear-qa",{method:"POST",body:JSON.stringify(input),headers:{Cookie:"__Host-zaamd-player="+cookie}});
      }catch{return json({error:"unavailable"},503)}
    }
    if(request.method==="POST"&&path==="/rear-chat"){
      if(request.headers.get("Origin")!==url.origin||!request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json"))return json({error:"forbidden"},403);
      const cookie=readSession(request);if(!cookie)return json({error:"invalid_credential"},401);
      try{
        const ip=request.headers.get("CF-Connecting-IP")||"unknown";
        if(!(await env.TEST_LIMIT.limit({key:"rear-chat:"+ip})).success)return json({error:"rate_limit"},429);
        const input=await smallBody(request,1024);if(!input||!['read','post','delete'].includes(input.action)||Object.keys(input).some(k=>!['action','text','id'].includes(k)))return json({error:"invalid_input"},400);
        const stub=env.ROOMS.get(env.ROOMS.idFromName("connection-test-v1"));
        return await stub.fetch("https://internal/rear-chat",{method:"POST",body:JSON.stringify(input),headers:{Cookie:"__Host-zaamd-player="+cookie}});
      }catch{return json({error:"unavailable"},503)}
    }
    if(request.method==="POST"&&path==="/rear-background"){
      if(request.headers.get("Origin")!==url.origin||!request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json"))return json({error:"forbidden"},403);
      const cookie=readSession(request);if(!cookie)return json({error:"invalid_credential"},401);
      try{
        const ip=request.headers.get("CF-Connecting-IP")||"unknown";
        if(!(await env.TEST_LIMIT.limit({key:"background:"+ip})).success)return json({error:"rate_limit"},429);
        const input=await smallBody(request,256);if(!input||!['read','exchange','equip'].includes(input.action)||Object.keys(input).some(k=>!['action','id','currency'].includes(k)))return json({error:"invalid_input"},400);
        const stub=env.ROOMS.get(env.ROOMS.idFromName("connection-test-v1"));
        return await stub.fetch("https://internal/rear-background",{method:"POST",body:JSON.stringify(input),headers:{Cookie:"__Host-zaamd-player="+cookie}});
      }catch{return json({error:"unavailable"},503)}
    }
    if(request.method==="POST"&&path==="/rear-presence"){
      if(request.headers.get("Origin")!==url.origin||!request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json"))return json({error:"forbidden"},403);
      const cookie=readSession(request);if(!cookie)return json({error:"invalid_credential"},401);
      try{
        const ip=request.headers.get("CF-Connecting-IP")||"unknown";
        if(!(await env.TEST_LIMIT.limit({key:"presence:"+ip})).success)return json({error:"rate_limit"},429);
        const input=await smallBody(request,128);if(!input||Object.keys(input).some(k=>k!=='status')||!validVisitStatus(input.status??'away'))return json({error:"invalid_input"},400);
        const stub=env.ROOMS.get(env.ROOMS.idFromName("connection-test-v1"));
        return await stub.fetch("https://internal/rear-presence",{method:"POST",body:JSON.stringify({status:input.status??'away'}),headers:{Cookie:"__Host-zaamd-player="+cookie}});
      }catch{return json({error:"unavailable"},503)}
    }
    if(request.method==="GET"&&path==="/rear-line"){
      const cookie=readSession(request);
      const headers={"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; img-src https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-icons/ https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-backgrounds/; base-uri 'none'; frame-ancestors 'none'","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"};
      const closed=()=>new Response('<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>REAR LINE</title><h1>REAR LINE</h1><p>COMING SOON</p><a href="/player">PLAYER</a> <a href="/rear-line">再確認</a></html>',{status:403,headers});
      if(!cookie)return closed();
      try{
        const ip=request.headers.get("CF-Connecting-IP")||"unknown";
        if(!(await env.TEST_LIMIT.limit({key:ip})).success)return json({error:"rate_limit"},429);
        const stub=env.ROOMS.get(env.ROOMS.idFromName("connection-test-v1"));
        const r=await stub.fetch("https://internal/rear-line-preview",{method:"POST",headers:{Cookie:"__Host-zaamd-player="+cookie}});
        if(r.status===404)return closed();
        if(!r.ok)return json({error:"unavailable"},503);
        const data=await r.json();
        if(!Array.isArray(data.roster))return json({error:"unavailable"},503);
        return new Response(withRefreshGuard(withPresence(rearLinePreviewPage(data.roster))),{headers:{...headers,'Content-Security-Policy':headers['Content-Security-Policy']+"; script-src 'unsafe-inline'; connect-src 'self'"}});
      }catch{return json({error:"unavailable"},503)}
    }
    if(request.method==="GET"&&path==="/community")return presencePage(request,env,playerCommunityPage,{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; media-src https://dreixbefehl-collab.github.io/Zaamd-Web/community-bgm/; img-src https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-icons/; base-uri 'none'; frame-ancestors 'none'; form-action 'none'","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"});
    if(request.method==="POST"&&path.startsWith("/community-api/")){
      const action=path.slice(15);
      if(!['list','read','create','post','report'].includes(action))return json({error:"missing"},404);
      if(request.headers.get("Origin")!==url.origin||!request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json"))return json({error:"forbidden"},403);
      try{
        const input=await smallBody(request,4096);if(!input)return json({error:"invalid"},400);
        const ip=request.headers.get("CF-Connecting-IP")||"unknown";
        let verifiedName=null,verifiedIcon=null,refreshCookie=null;
        if(['create','post'].includes(action)){
          const cookie=readSession(request);
          if(cookie){
            if(!(await env.TEST_LIMIT.limit({key:ip})).success)return json({error:"rate"},429);
            const stub=env.ROOMS.get(env.ROOMS.idFromName("connection-test-v1"));
            const r=await stub.fetch("https://internal/account/profile",{method:"POST",body:"{}",headers:{Cookie:"__Host-zaamd-player="+cookie}});
            if(!r.ok){const response=json({error:r.status===401?"login_expired":"unavailable"},r.status);if(r.status===401)response.headers.set("Set-Cookie",sessionCookie("",true));return response;}
            const player=(await r.json()).player;verifiedName=player.name;verifiedIcon=player.icon;refreshCookie=r.headers.get("Set-Cookie");
          }
        }
        const r=await env.COMMUNITY_BRIDGE.access(action,input,ip,verifiedName,verifiedIcon);
        const response=json(r.body,r.status);if(refreshCookie)response.headers.set("Set-Cookie",refreshCookie);return response;
      }catch{return json({error:"unavailable"},503)}
    }
    if(request.method==="GET"&&path==="/player")return presencePage(request,env,accountPageWithBackground(rearPublic(env)),{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; img-src https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-icons/; base-uri 'none'; frame-ancestors 'none'; form-action 'self'","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"});
    if(request.method==="GET"&&path==="/account-ranking"){
      try{
        const ip=request.headers.get("CF-Connecting-IP")||"unknown";
        if(!(await env.TEST_LIMIT.limit({key:ip})).success)return json({error:"rate_limit"},429);
        const stub=env.ROOMS.get(env.ROOMS.idFromName("connection-test-v1"));
        const r=await stub.fetch("https://internal/account/ranking",{method:"POST",body:"{}"});
        const response=new Response(r.body,r);
        response.headers.set("Access-Control-Allow-Origin",ACCOUNT_ORIGIN);
        if(r.ok)response.headers.set("Cache-Control","public, max-age=60");
        return response;
      }catch{return json({error:"unavailable"},503)}
    }
    if(request.method==="POST"&&path.startsWith("/account-api/")){
      const action=path.slice(13);
      if(!accountActions.has(action))return json({error:"not_found"},404);
      if(action==='christmasComplete'&&env.CHRISTMAS_EVENT_ENABLED!=='1')return json({error:'not_found'},404);
      if(['missionTicket','missionClaim'].includes(action)&&!missionRewardsEnabled(env))return json({error:'not_found'},404);
      if(request.headers.get("Origin")!==url.origin||!request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json"))return json({error:"forbidden"},403);
      try{
        const ip=request.headers.get("CF-Connecting-IP")||"unknown";
        if(!(await env.TEST_LIMIT.limit({key:ip})).success)return json({error:"rate_limit"},429);
        if(['register','login','delete'].includes(action)&&!(await env.ATTEMPT_LIMIT.limit({key:ip})).success)return json({error:"rate_limit"},429);
        const cookie=readSession(request);
        if(['cpuTicket','cpuClaim','cpuClear','missionTicket','missionClaim'].includes(action)&&!cookie)return json({error:'invalid_credential'},401);
        const body=await smallBody(request,action==='cpuClaim'?240000:2048);if(!body)return json({error:"invalid_input"},400);
        const stub=env.ROOMS.get(env.ROOMS.idFromName("connection-test-v1"));
        const headers={"Content-Type":"application/json"};
        if(cookie)headers.Cookie="__Host-zaamd-player="+cookie;
        if(action==="register"){const guest=rearGuestToken(request);if(guest&&!cookie)headers.Cookie=rearGuestCookie+"="+guest;}
        if(action==='missionTicket'){
          if(Object.keys(body).some(k=>!['mission','level','alreadyCleared'].includes(k))||(Object.hasOwn(body,'alreadyCleared')&&(env.CHRISTMAS_EVENT_ENABLED!=='1'||body.mission!=='mission'||body.alreadyCleared!==true))||(!missionWinChips(body.mission)&&!(env.CHRISTMAS_EVENT_ENABLED==='1'&&body.mission==='mission'))||(body.level!==undefined&&(!Number.isInteger(body.level)||body.level<1||body.level>5)))return json({error:'invalid_input'},400);
        }
        if(action==='missionClaim'){
          if(Object.keys(body).some(k=>k!=='id'&&k!=='won')||(Object.hasOwn(body,'won')&&(env.CHRISTMAS_EVENT_ENABLED!=='1'||body.won!==false))||typeof body.id!=='string'||!/^[a-f0-9]{32}$/.test(body.id))return json({error:'invalid_input'},400);
        }
        if(action==='cpuClear'&&(Object.keys(body).some(k=>k!=='id'&&k!=='won')||(Object.hasOwn(body,'won')&&(env.CHRISTMAS_EVENT_ENABLED!=='1'||typeof body.won!=='boolean'))||typeof body.id!=='string'||!/^[a-f0-9]{32}$/.test(body.id)))return json({error:'invalid_input'},400);
        if(action==='cpuClaim'){
          if(!cookie)return json({error:'invalid_credential'},401);
          if(typeof body.id!=='string'||!/^[a-f0-9]{32}$/.test(body.id)||!Array.isArray(body.events)||!body.events.length||body.events.length>5000)return json({error:'invalid_input'},400);
          const internal=(name,data)=>stub.fetch("https://internal/account/"+name,{method:"POST",body:JSON.stringify(data),headers});
          const ctx=await internal('cpuProofContext',{id:body.id});
          if(!ctx.ok)return ctx;
          const context=await ctx.json();
          if(context.receipt)return json({receipt:context.receipt});
          if(!context.ticket||!context.lease)return json({error:'unavailable'},503);
          const verifier=env.CPU_VERIFY.get(env.CPU_VERIFY.idFromName(context.ticket.id));
          const proof=await verifier.fetch("https://internal/verify",{method:"POST",body:JSON.stringify({ticket:context.ticket,events:body.events})});
          if(!proof.ok)return json({error:'unavailable'},503);
          const verdict=await proof.json();
          return await internal('cpuProofSettle',{id:body.id,lease:context.lease,verdict});
        }
        return await stub.fetch("https://internal/account/"+action,{method:"POST",body:JSON.stringify(body),headers});
      }catch{return json({error:"unavailable"},503)}
    }
    if(request.method==="GET"&&path==="/gamer-search-worker.js"&&env.GAMER_SAFEFOCUS_ENABLED==="1")return new Response(gamerWorkerSource,{headers:{"Content-Type":"application/javascript; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; connect-src 'none'","X-Content-Type-Options":"nosniff"}});
    if(request.method==="GET"&&["/fumblez","/fumblez-watch"].includes(path)){
      if(path==="/fumblez"&&battleRoyalHomeEnabled(env))return new Response(null,{status:302,headers:{Location:new URL("/battleroyal",url).href,"Cache-Control":"no-store"}});
      if(!fumblezEnabled(env))return json({error:'not_found'},404);
      const {page,headers}=fumblezPage(fumblezTemplate,url.href,{streak:true,closing:fumblezLegacyClosing(env),expansion:fumblezExpansionEnabled(env),royalPairs:fumblezExpansionEnabled(env),customization:fumblezCustomizationEnabled(env),patches:fumblezPatchesEnabled(env),cpuCustomization:fumblezCpuCustomizationEnabled(env)?(fumblezRulesVersion(env)>=26?21:fumblezRulesVersion(env)>=25?20:fumblezRulesVersion(env)>=24?19:fumblezRulesVersion(env)>=23?18:fumblezRulesVersion(env)>=22?17:fumblezRulesVersion(env)>=21?16:fumblezRulesVersion(env)>=20?15:fumblezRulesVersion(env)>=19?14:fumblezRulesVersion(env)>=18?13:fumblezRulesVersion(env)>=17?12:fumblezRulesVersion(env)>=16?11:fumblezRulesVersion(env)>=15?10:fumblezRulesVersion(env)>=14?9:fumblezRulesVersion(env)>=13?8:fumblezRulesVersion(env)>=12?7:fumblezRulesVersion(env)>=11?6:fumblezRulesVersion(env)>=10?5:fumblezRulesVersion(env)>=9?4:fumblezRulesVersion(env)>=8?3:fumblezRulesVersion(env)>=7?2:1):false});
      return presencePage(request,env,page,headers);
    }
    if(request.method==="GET"&&path==="/arena"){
      if(!arenaEnabled(env))return json({error:"not_found"},404);
      return presencePage(request,env,makeArenaPage(),{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; frame-src 'self'; frame-ancestors 'none'; base-uri 'none'","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"});
    }
    if(request.method==="GET"&&path==="/practice")return presencePage(request,env,env.GAMER_SAFEFOCUS_ENABLED==="1"?makeGamerPreviewPage({rewards:true,levels:env.LEVEL_SELECT_ENABLED==='1',arenaSync:expectEnabled(env)}):makeCpuPage(),{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline' https://dreixbefehl-collab.github.io/Zaamd-Web/battle-effects.js; connect-src 'self'; worker-src 'self'; img-src https://dreixbefehl-collab.github.io; media-src https://dreixbefehl-collab.github.io; base-uri 'none'; frame-ancestors 'self'","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"});
    if(request.method==="GET"&&path==="/rear-mission-watch"){
      if(!missionWatchEnabled(env))return json({error:"not_found"},404);
      return new Response(withRefreshGuard(withScreenSettings(missionWatchPage,'watch')),{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline' https://dreixbefehl-collab.github.io/Zaamd-Web/battle-effects.js; connect-src 'self' wss: ws:; img-src https://dreixbefehl-collab.github.io/Zaamd-Web/assets/pieces/ https://dreixbefehl-collab.github.io/Zaamd-Web/assets/pilots/; media-src https://dreixbefehl-collab.github.io/Zaamd-Web/; frame-ancestors 'none'; base-uri 'none'","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"}});
    }
    if(request.method==="GET"&&path==="/arena-intro"){
      if(!arenaEnabled(env))return json({error:'not_found'},404);
      return presencePage(request,env,makeArenaIntroPage(),{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; img-src https://dreixbefehl-collab.github.io/Zaamd-Web/assets/; frame-ancestors 'none'; base-uri 'none'","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"});
    }
    if(request.method==="GET"&&path==="/arena-watch"){
      if(!arenaEnabled(env))return json({error:'not_found'},404);
      return new Response(withRefreshGuard(withScreenSettings(withWatchAudio(makeArenaWatchPage()),'watch')),{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline' https://dreixbefehl-collab.github.io/Zaamd-Web/battle-effects.js; connect-src 'self' wss: ws:; img-src https://dreixbefehl-collab.github.io/Zaamd-Web/assets/; media-src https://dreixbefehl-collab.github.io/Zaamd-Web/; frame-ancestors 'none'; base-uri 'none'","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"}});
    }
    if(request.method==="GET"&&path==="/rear-watch"){
      if(!rearPublic(env))return json({error:"not_found"},404);
      return new Response(withRefreshGuard(withScreenSettings(withWatchAudio(liveWatchPage()),'watch')),{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline' https://dreixbefehl-collab.github.io/Zaamd-Web/battle-effects.js; connect-src 'self' wss: ws:; img-src https://dreixbefehl-collab.github.io/Zaamd-Web/assets/pieces/ https://dreixbefehl-collab.github.io/Zaamd-Web/assets/pilots/; media-src https://dreixbefehl-collab.github.io/Zaamd-Web/; frame-ancestors 'none'; base-uri 'none'","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"}});
    }
    if(request.method==="GET"&&path==="/test")return presencePage(request,env,arenaEnabled(env)?withArenaParticipantNotice(testPage):testPage,{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline' https://dreixbefehl-collab.github.io/Zaamd-Web/battle-effects.js; connect-src 'self'; img-src https://dreixbefehl-collab.github.io; media-src https://dreixbefehl-collab.github.io; base-uri 'none'; frame-src 'self'; frame-ancestors 'none'","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"});
    if((request.method==="GET"||request.method==="HEAD")&&(path==="/"||path==="/health")){
      if(request.method==="HEAD")return new Response(null,{headers:{"Cache-Control":"no-store"}});
      if(path==="/")return json({service:"zaamd-friend",status:"ready",matchmaking:true,connectionTest:true});
      try{const check=await env.ROOMS.get(env.ROOMS.idFromName("connection-test-v1")).fetch("https://internal/health");const result=await check.json();const ready=check.ok&&result.roomBackend==="ready"&&result.release===RELEASE;return json({service:"zaamd-friend",status:ready?"ready":"unavailable",roomBackend:ready?"ready":"unavailable",release:typeof result.release==="string"?result.release:null,accountApi:ready&&result.accountApi===true,ownerBalanceCorrection:result.ownerBalanceCorrection,ownerKingRestore:result.ownerKingRestore,...(fumblezLegacyClosing(env)?{legacyFumblezSettled:ready&&result.legacyFumblezSettled===true}:{}),matchmaking:true,connectionTest:true},ready?200:503)}catch{return json({status:"unavailable"},503)}
    }
    const action=path.startsWith("/test-api/")?path.slice(10):"";
    if(request.method!=="POST"||!routes.includes(action))return json({error:"not_found"},404);
    if(request.headers.get("Origin")!==url.origin||!request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json"))return json({error:"forbidden"},403);
    try{
      const ip=request.headers.get("CF-Connecting-IP")||"unknown";
      const gate=await env.TEST_LIMIT.limit({key:ip});
      if(!gate.success)return json({error:"rate_limit"},429);
      const body=await smallBody(request);if(!body)return json({error:"invalid_input"},400);
      if(action==="create"||action==="join"||action==="password"||(action==="match"&&body.token===undefined)){const attempt=await env.ATTEMPT_LIMIT.limit({key:ip});if(!attempt.success)return json({error:"rate_limit"},429)}
      const stub=env.ROOMS.get(env.ROOMS.idFromName("connection-test-v1"));
      const headers={"Content-Type":"application/json"};
      if((action==="match"&&body.token===undefined)||(rearPublic(env)&&['create','join','password'].includes(action))){
        const session=readSession(request),guest=rearPublic(env)?rearGuestToken(request):null;
        if(session)headers.Cookie="__Host-zaamd-player="+session;
        else if(guest&&!hasAccountCookie(request))headers.Cookie=rearGuestCookie+"="+guest;
      }
      return await stub.fetch("https://internal/"+action,{method:"POST",body:JSON.stringify(body),headers});
    }catch{return json({error:"unavailable"},503)}
  }
};
