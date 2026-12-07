// Isolated, reward-free preview of the actual practice screen.
// Production makeCpuPage and server routes are deliberately unchanged.
import {makeCpuPage} from './friend-cpu-page.mjs';
import {createGamerSearchClient} from './friend-gamer-search-client.mjs';
import {createLevelProgress,levelEvidenceKey} from './level-progress.mjs';
import {gamerEvidenceKey} from './friend-cpu-safefocus.mjs';
export function makeGamerPreviewPage({rewards=false,setup=true,levels=setup}={}){
 let html=makeCpuPage();
 const one=(a,b)=>{if(html.split(a).length!==2)throw Error('preview anchor '+a.slice(0,100));html=html.replace(a,()=>b)};
 one('const createLocalCpu=', 'const gamerClient=('+createGamerSearchClient.toString()+')();let gamerChoice=null,previewStopped=false;const createLocalCpu=');
 one('const rewardEnabled=window.parent!==window&&new URLSearchParams(location.search).get("reward")==="1";',rewards?'const rewardEnabled=window.parent!==window&&new URLSearchParams(location.search).get("reward")==="1";':'const rewardEnabled=false;');
 if(!rewards&&!setup){
  one('let localCpu=null,localDifficulty="HARD"','let localCpu=null,localDifficulty="GAMER"');
  one('<option value="HARD" selected>HARD</option><option value="GAMER">GAMER</option>','<option value="HARD">HARD</option><option value="GAMER" selected>GAMER</option>');
 }
 if(rewards){
  one('v.ticket?.difficulty===localDifficulty&&Number.isInteger(v.ticket.seed)','v.ticket?.difficulty===localDifficulty&&v.ticket.version===3&&Number.isInteger(v.ticket.seed)');
  one('rewardTicket=v.ticket;rewardStatus="勝利でチップ獲得"','rewardTicket=v.ticket;rewardStatus=localDifficulty==="GAMER"?"勝利でチップ獲得":"練習戦：勝利CHIPなし"');
  one('rewardPayload={id:rewardTicket.id,events:events.slice()};rewardTicket=null;void submitReward()','if(localDifficulty!=="GAMER"){rewardTicket=null;$("cpuRewardResult").textContent="練習戦：勝利CHIPなし";return}rewardPayload={id:rewardTicket.id,clear:true};rewardTicket=null;void submitReward()');
  one('await rewardApi("cpuClaim",rewardPayload,40000)','await rewardApi("cpuClear",{id:rewardPayload.id},4000)');
  one('function record(entry){if(!rewardTicket)return;if(entry[0]>durationLimit||events.length>=eventLimit){invalidateReward();return}events.push(entry)}','function record(entry){if(rewardTicket&&entry[1]==="request"&&entry[2]!=="status")events=[entry]}');
 }

 one('const current=++generation;clearTimeout(resultTimer);','const current=++generation;gamerClient.cancel();gamerChoice=null;previewStopped=false;clearTimeout(resultTimer);');
 one('localDifficulty,!!rewardTicket,invalidateReward);','localDifficulty,!!rewardTicket,invalidateReward,{gamerPolicy:localDifficulty==="GAMER"?b=>{if(!gamerChoice||gamerChoice.revision!==b.revision||gamerChoice.turn!==b.turn)throw Error("missing_search");return gamerChoice.move}:null});');
 one('async function cpuTick(){if(busy||!localCpu||document.hidden||game?.battle?.result)return;busy=true;let changed=false;try{const at=cpuAt(),dialogue=localDialogue(),v=localCpu.step(at,dialogue);record([at,"step",dialogue]);if(v){changed=true;controls();await cpuRender(v)}}finally{busy=false;if(changed){controls();syncMusic();showResult();finishReward()}}}', `async function cpuTick(){
 if(busy||!localCpu||document.hidden||game?.battle?.result||previewStopped)return;
 busy=true;let changed=false;const current=generation,active=localCpu;
 try{
  const at=cpuAt(),dialogue=localDialogue(),position=active.gamerPending(at);let v;
  if(position){
   const label=$("cpuLabel");label.textContent="CPU 思考中…";label.hidden=true;const board=$("pboard");if(board)board.dataset.thinking="1";controls();
   const remaining=position.deadline-at;let finishedAt=at;
   try{
    const result=await gamerClient.search(position,{timeout:Math.max(1,Math.min(85000,remaining))});
    if(current!==generation||localCpu!==active||previewStopped)return;
    const end=finishedAt=cpuAt();
    if(end<position.deadline){gamerChoice={revision:position.revision,turn:position.turn,move:result.move};v=active.step(end,dialogue)}
    else v=active.step(end,dialogue);
   }catch(e){
    if(current!==generation||previewStopped)return;
    if((finishedAt=cpuAt())>=position.deadline)v=active.step(finishedAt,dialogue);
    else{previewStopped=true;invalidateReward();rewardStatus="CPUの思考を中止しました。再戦してください。";return}
   }finally{gamerChoice=null;rewardLabel()}

  }else v=active.step(at,dialogue);
  if(v){changed=true;controls();await cpuRender(v)}
 }finally{if(current===generation){busy=false;controls();if(changed){syncMusic();showResult();finishReward()}}}
}`);
 one('setInterval(cpuTick,700);','setInterval(cpuTick,700);window.addEventListener("pagehide",()=>{previewStopped=true;generation++;gamerClient.cancel()});');
 one('</style></head>','#pboard{position:relative}#pboard[data-thinking="1"]::after{content:"CPU 思考中…";position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:30;padding:12px 20px;white-space:nowrap;background:rgba(15,23,34,.72);color:#fff6d9;border:1px solid rgba(231,209,158,.75);border-radius:7px;font-size:clamp(18px,5vw,26px);font-weight:bold;letter-spacing:.06em;text-shadow:0 1px 3px #000;pointer-events:none}</style></head>');
 one('\n const board=document.createElement("div");board.id="pboard";','\n const board=document.createElement("div");board.id="pboard";board.dataset.thinking=String(Number(!b.result&&b.turn!==side));');
 // Local CPU matches need no network clock synchronization.
 const musicStartAt=html.indexOf('function syncBattleMusic(force=false){'),musicEnd=html.indexOf('function syncMusic(){',musicStartAt);
 if(musicStartAt<0||musicEnd<0)throw Error('local music anchor');
 html=html.slice(0,musicStartAt)+
  'let cpuPlaylist=[],cpuMusicCycle=0;function nextCpuTrack(){if(!cpuPlaylist.length)cpuPlaylist=roomShuffle(musicRoom,cpuMusicCycle++,lastTrack);lastTrack=cpuPlaylist.shift();musicGeneration++;music.src=assetRoot+encodeURIComponent(tracks[lastTrack]);music.loop=false;musicLabel();}function syncBattleMusic(){if(musicScene!=="battle"||musicStart===null)return;if(lastTrack<0){cpuPlaylist=[];cpuMusicCycle=0;nextCpuTrack()}if(!musicOn){music.pause();return}void playMusic()}\n'+html.slice(musicEnd);
 one('music.addEventListener("ended",()=>syncBattleMusic(true));','music.addEventListener("ended",()=>{if(musicScene==="battle"){nextCpuTrack();if(musicOn)void playMusic()}});');
 // Keep actions close to the board, compress HUD and remove nonessential
 // explanatory rows only in the CPU battle. On a narrow short screen,
 // reserve room for three rows of large touch targets before sizing the board.
 one('</style></head>','#game.battle-active #pboard{max-width:min(100%,480px,var(--cpu-board-width,320px));margin:3px auto}#game.battle-active .battle-hud{gap:2px;margin:2px 0}#game.battle-active .hud-row{gap:3px}#game.battle-active .hud-card{padding:2px 4px;min-height:0}#game.battle-active .hud-card small{font-size:10px;line-height:1.05}#game.battle-active .hud-card strong{font-size:12px;line-height:1.15}#game.battle-active .remote-audio-controls{margin:0;gap:3px}#game.battle-active .remote-audio-controls button{margin:0;padding:4px 1px}#game.battle-active #musicName{display:none}#game.battle-active .inspect-note{display:none}#game.battle-active .piece-info{font-size:11px;line-height:1.2;margin:2px 0}#game.battle-active #battle-actions{position:sticky;bottom:0;z-index:9;background:#101620;grid-template-columns:repeat(3,minmax(0,1fr));gap:3px;padding:4px 0 max(4px,env(safe-area-inset-bottom))}#game.battle-active #battle-actions button{min-height:40px;padding:5px 2px;font-size:12px;line-height:1.15}main.in-battle #cpuRestart{margin:2px 0;padding:5px;font-size:11px}</style></head>');
 one('new ResizeObserver(reportHeight).observe(document.querySelector("main"));','function fitCpuBoard(){let h=innerHeight;try{if(parent!==window)h=parent.innerHeight-60}catch{}const w=Math.max(230,Math.min(480,Math.floor((h-270)*5/7)));document.documentElement.style.setProperty("--cpu-board-width",w+"px")}fitCpuBoard();window.addEventListener("resize",fitCpuBoard);new ResizeObserver(reportHeight).observe(document.querySelector("main"));');
 if(setup){
  const css='#cpuSetup{padding:16px 12px;margin:8px 0}#cpuSetup h2{color:#e6d4a0;text-align:center;margin:0 0 18px;font-size:20px}#cpuSetup .setup-label{display:block;color:#c9b57f;font-size:12px;margin:14px 0 4px}#cpuSetup .setup-options{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:6px}#cpuSetup button{font-size:13px;padding:12px 3px;margin:0;min-height:44px;background:#202936;border-color:#596274;color:#e4e8ed}#cpuSetup button[aria-pressed="true"]{background:#514327;border-color:#f5dc97;color:#fff4c9;box-shadow:inset 0 0 0 1px #f5dc97}#cpuSetup #cpuStart{margin-top:20px;background:#c9a95e;color:#151b23;font-weight:bold;letter-spacing:.1em;font-size:16px}';
  const group=(key,label,values)=>'<span class="setup-label">'+label+'</span><div class="setup-options" role="group" aria-label="'+label+'">'+values.map(([v,t,selected])=>'<button type="button" data-cpu-group="'+key+'" data-value="'+v+'" aria-pressed="'+Boolean(selected)+'">'+t+'</button>').join('')+'</div>';
  const panel='<section id="cpuSetup"><h2>CPU BATTLE</h2>'+group('difficulty','難易度',[['NORMAL','NORMAL'],['HARD','HARD',true],['GAMER','GAMER']])+group('playerUnit','自軍ユニット',[['KING','KING',true],['KNIGHT','KNIGHT'],['EMPEROR','EMPEROR']])+group('cpuUnit','CPUユニット',[['KING','KING'],['KNIGHT','KNIGHT'],['EMPEROR','EMPEROR',true]])+group('side','先攻・後攻',[['white','先攻 WHITE',true],['black','後攻 BLACK']])+'<button type="button" id="cpuStart">BATTLE START</button></section>';
  one('</style></head>',css+'</style></head>');
  one('<section id="room" hidden>',panel+'<section id="room" hidden>');
  one('session=localCpu.session;autoStopped=false;', 'localCpu.configure(cpuSetup,0);session=localCpu.session;autoStopped=false;');
  one('const current=++generation;', 'const current=++generation;$("cpuSetup").hidden=true;');
  one('if(game?.phase==="battle"&&!game.battle.result&&!confirm("CPU戦をやり直しますか？"))return;startCpu()', 'if(game?.phase==="battle"&&!game.battle.result&&!confirm("CPU戦をやり直しますか？"))return;openCpuSetup()');
  one('$("cpuDifficultyBar").hidden=!!liveBattle;', '$("cpuDifficultyBar").hidden=true;');
  one('$("cpuDifficultyBar").hidden=false;', '$("cpuDifficultyBar").hidden=true;');
  one('\nstartCpu();','\nconst cpuSetup={difficulty:"HARD",playerUnit:"KING",cpuUnit:"EMPEROR",side:"white"};function openCpuSetup(){gamerClient.cancel();generation++;clearTimeout(resultTimer);game=null;localCpu=null;rewardTicket=null;events=[];$("room").hidden=true;$("game").hidden=true;$("resultOverlay").hidden=true;$("cpuDifficultyBar").hidden=true;$("cpuLabel").hidden=true;$("cpuSetup").hidden=false;sendPractice("zaamd-practice-phase",{battle:false});}for(const b of document.querySelectorAll("[data-cpu-group]"))b.onclick=()=>{const key=b.dataset.cpuGroup;cpuSetup[key]=b.dataset.value;for(const x of document.querySelectorAll("[data-cpu-group]"))if(x.dataset.cpuGroup===key)x.setAttribute("aria-pressed",String(x===b))};$("cpuStart").onclick=()=>{if(starting||busy)return;localDifficulty=cpuSetup.difficulty;$("cpuDifficulty").value=localDifficulty;startCpu()};openCpuSetup();');
 }
 if(levels&&setup){
  one('const createLocalCpu=', 'const levelEvidenceKey=('+levelEvidenceKey.toString()+'),createLevelProgress=('+createLevelProgress.toString()+'),gamerEvidenceKey=('+gamerEvidenceKey.toString()+');let gamerStorage=null;try{gamerStorage=localStorage}catch{}let gamerProgress=createLevelProgress(gamerStorage,"zaamd.gamer.levels.v2.guest"),activeGamerLevel=1,serverGamerCleared=null,gamerTrace=[],gamerWinRecorded=false,gamerProfileReady=!rewardEnabled,gamerProfileLoading=false;const createLocalCpu=');
  one('gamerProfileReady=!rewardEnabled','gamerProfileReady=false');
  one('gamerClient.search(position,{timeout:Math.max(1,Math.min(85000,remaining))})','gamerClient.search(position,{timeout:Math.max(1,Math.min(85000,remaining)),level:activeGamerLevel,evidence:[...gamerProgress.evidence(activeGamerLevel)],variety:true})');
  one('v=active.step(end,dialogue)}','v=active.step(end,dialogue);if(v?.status===200&&v.body.game?.battle?.revision>position.revision&&gamerTrace.length<200)gamerTrace.push(gamerEvidenceKey(position,result.move))}');
  one('const current=++generation;$("cpuSetup").hidden=true;','const current=++generation;gamerTrace=[];gamerWinRecorded=false;activeGamerLevel=cpuSetup.level;$("cpuSetup").hidden=true;');
  one('function finishReward(finalGame=game){const b=finalGame?.battle;','function finishReward(finalGame=game){const b=finalGame?.battle;if(localDifficulty==="GAMER"&&b?.result&&b.result.winner===(finalGame.white==="host"?"white":"black")&&!gamerWinRecorded&&serverGamerCleared===null){gamerWinRecorded=true;gamerProgress.win(activeGamerLevel,gamerTrace)}');
  if(rewards){
   one('rewardApi("cpuTicket",{difficulty:localDifficulty})','rewardApi("cpuTicket",{difficulty:localDifficulty,...(localDifficulty==="GAMER"?{level:activeGamerLevel}:{})})');
   one('rewardTicket=v.ticket;rewardStatus=','rewardTicket=v.ticket;if(localDifficulty==="GAMER"&&Number.isInteger(v.ticket.cleared)){serverGamerCleared=v.ticket.cleared;gamerProgress.syncCleared(serverGamerCleared)}rewardStatus=');
   one('if(v.ok&&Number.isInteger(v.receipt?.awarded)){$("cpuRewardResult").textContent=', 'if(v.ok&&Number.isInteger(v.receipt?.awarded)){if(localDifficulty==="GAMER"&&!gamerWinRecorded&&Number.isInteger(v.receipt.cleared)){gamerWinRecorded=true;gamerProgress.win(activeGamerLevel,gamerTrace);serverGamerCleared=v.receipt.cleared;gamerProgress.syncCleared(serverGamerCleared)}$("cpuRewardResult").textContent=');
   one('"+"+v.receipt.awarded+" CHIP 獲得！　所持 "+v.receipt.chips+" CHIP"','v.receipt.awarded?("+"+v.receipt.awarded+" CHIP 獲得！　所持 "+v.receipt.chips+" CHIP"):"CLEAR・報酬受取済"');
  }
  one('<span class="setup-label">自軍ユニット</span>','<div id="gamerLevelSelect" hidden><span class="setup-label">CPU LEVEL</span><div class="setup-options" id="gamerLevelButtons"></div></div><span class="setup-label">自軍ユニット</span>');
  one('</style></head>','#gamerLevelButtons button{min-height:48px}#gamerLevelButtons small{display:block;font-size:9px;line-height:1.1}#gamerLevelButtons button:disabled{opacity:.4}</style></head>');
  one('const cpuSetup={difficulty:"HARD",playerUnit:"KING",cpuUnit:"EMPEROR",side:"white"};','const cpuSetup={difficulty:"HARD",playerUnit:"KING",cpuUnit:"EMPEROR",side:"white",level:1};function renderGamerLevels(){const panel=$("gamerLevelSelect"),box=$("gamerLevelButtons"),isGamer=cpuSetup.difficulty==="GAMER",cleared=serverGamerCleared??gamerProgress.status().cleared,unlocked=Math.min(5,cleared+1);panel.hidden=!isGamer;cpuSetup.level=Math.min(cpuSetup.level,unlocked);box.replaceChildren();for(let lv=1;lv<=5;lv++){const b=document.createElement("button");b.type="button";b.disabled=lv>unlocked||gamerProfileLoading;b.dataset.level=String(lv);b.setAttribute("aria-pressed",String(cpuSetup.level===lv));b.textContent="Lv."+lv;const tag=document.createElement("small");tag.textContent=lv<=cleared?"CLEAR":lv>unlocked?"LOCK":"";b.append(tag);b.onclick=()=>{cpuSetup.level=lv;renderGamerLevels()};box.append(b)}$("cpuStart").disabled=isGamer&&gamerProfileLoading}async function loadGamerProgress(){if(gamerProfileReady||gamerProfileLoading)return;gamerProfileReady=true;if(!rewardEnabled)return;gamerProfileLoading=true;renderGamerLevels();try{const v=await rewardApi("profile",{});if(v.ok&&Number.isInteger(v.levelProgress?.gamer)&&typeof v.progressOwner==="string"){serverGamerCleared=v.levelProgress.gamer;gamerProgress=createLevelProgress(gamerStorage,"zaamd.gamer.levels.v2."+v.progressOwner);gamerProgress.syncCleared(serverGamerCleared)}}catch{}finally{gamerProfileLoading=false;cpuSetup.level=Math.min(5,(serverGamerCleared??gamerProgress.status().cleared)+1);renderGamerLevels()}}');
  one('$("cpuSetup").hidden=false;sendPractice', '$("cpuSetup").hidden=false;cpuSetup.level=Math.min(5,(serverGamerCleared??gamerProgress.status().cleared)+1);renderGamerLevels();sendPractice');
  one('String(x===b))};$("cpuStart").onclick=', 'String(x===b));renderGamerLevels();if(key==="difficulty"&&cpuSetup.difficulty==="GAMER")void loadGamerProgress()};$("cpuStart").onclick=');
  one('if(starting||busy)return;localDifficulty=cpuSetup.difficulty;', 'if(starting||busy||gamerProfileLoading&&cpuSetup.difficulty==="GAMER")return;localDifficulty=cpuSetup.difficulty;');
 }
 return html;
}
